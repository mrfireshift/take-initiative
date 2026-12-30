import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { setImmediate as tick } from "node:timers/promises";
import { SPELL_AREA_PLACEMENT_CHANNEL as channel } from "../src/spellAreaPlacementCore.js";

const modes = new Map(), listeners = new Map(), live = new Set(), messages = [], warnings = [];
let onReady, requestId, counter = 0, pending, updates = 0;
const noop = async () => {};
const point = (x, y) => ({ x, y });
const origin = point(13, -7);
const dpi = 100;
const event = (x, y) => ({ pointerPosition: point(x, y) });
const builder = type => () => {
  const item = { type, id: ++counter };
  const chain = new Proxy({}, {
    get: (_, key) => key === "build" ? () => item : value => { item[key] = value; return chain; },
  });
  return chain;
};

// Only the map and its local SDK interactions are simulated. Exercise the registered tool and its real rules.
const sdk = {
  onReady: callback => { onReady = callback; },
  player: { getRole: async () => "GM" },
  contextMenu: { create: noop, remove: noop },
  notification: { show: async text => { warnings.push(text); } },
  tool: {
    createMode: async mode => modes.set(mode.id.split("/").at(-1), mode),
    create: noop, remove: noop, removeMode: noop, createAction: noop, removeAction: noop, onToolChange: noop,
    setMetadata: noop, getActiveTool: noop, getActiveToolMode: noop, activateTool: noop, activateMode: noop,
  },
  broadcast: {
    onMessage: (id, callback) => listeners.set(id, callback),
    sendMessage: async (id, data, options) => { messages.push({ id, data, options }); },
  },
  scene: {
    grid: {
      getScale: async () => ({ parsed: { multiplier: 1.5, unit: "m" } }),
      getDpi: async () => dpi,
      snapPosition: async ({ x, y }) => point(
        Math.round((x - origin.x) / dpi) * dpi + origin.x,
        Math.round((y - origin.y) / dpi) * dpi + origin.y,
      ),
    },
    items: {
      getItems: async ids => Array.isArray(ids) ? [{ id: "mage", name: "Mage" }] : [],
      getItemBounds: async () => ({ min: origin, max: point(113, 93), center: point(63, 43) }),
    },
  },
  interaction: {
    async startItemInteraction(items) {
      if (items[0].type === "IMAGE" && pending) await pending;
      const preview = structuredClone(items);
      live.add(preview);
      return [apply => { updates++; apply(preview); }, () => { live.delete(preview); }];
    },
  },
};
mock.module("@owlbear-rodeo/sdk", { exports: {
  default: sdk, buildImage: builder("IMAGE"), buildPath: builder("PATH"), buildText: builder("TEXT"),
  buildLabel: builder("LABEL"), buildShape: builder("SHAPE"), Command: { MOVE: 0, LINE: 1, CUBIC: 4, CLOSE: 5 },
} });
mock.module("../src/sceneItemEvents.js", { exports: { subscribeSceneItemChanges: noop } });
await import("../src/aoeTargetTool.js");
await import("../src/spellBoardToken.js");
await onReady();
const tool = modes.get("aoe-target-square");
const send = (type, options = {}) => listeners.get(channel)({ data: { type, requestId, ...options } });
const result = () => messages.find(m => m.data.type === "result")?.data;
const previews = () => [...live].filter(items => items[0].type === "IMAGE");
async function start(id, context) {
  assert.equal(live.size, 0);
  messages.length = warnings.length = updates = 0;
  requestId = "r-" + ++counter;
  send("start", { ruleId: id + ":board-token", casterId: "mage", context });
  await tick();
  assert.equal(live.size, 1, "only the casting range");
}
async function close(status = "confirmed") {
  send(status === "confirmed" ? "confirm" : "cancel");
  await tick();
  assert.equal(result()?.status, status);
  assert.equal(live.size, 0);
  assert.ok(messages.every(m => m.id === channel && m.options.destination === "LOCAL"));
  return result().preview;
}
function check(x, y, cells, index = 0) {
  const [image, path] = previews()[index];
  assert.deepEqual(image.position, point(x, y));
  assert.equal(image.scale.x, cells);
  assert.equal(path.type, "PATH");
  assert.equal(path.layer, "DRAWING");
  assert.ok(path.metadata["com.thebigpicture.initiative/aoePreview"]);
  assert.ok(path.strokeWidth > 0 && path.strokeOpacity > 0);
  assert.ok([image, path].every(item => item.locked && item.disableHit));
  const h = cells * dpi / 2;
  assert.deepEqual(path.commands, [[0, x-h, y-h], [1, x+h, y-h], [1, x+h, y+h], [1, x-h, y+h], [5]]);
}

test("review holds a 3×3 piece on cell centres after confirmation until its own panel releases it", async () => {
  await start("xanathar-drago-illusorio", { holdBoardPreview: true });
  tool.onToolClick({}, event(235, 205));
  await tick();
  check(263, 243, 3);
  send("confirm");
  await tick();
  assert.equal(result().status, "confirmed");
  assert.equal(live.size, 1);
  assert.match(result().preview.reviewKey, /^[0-9a-f]{32}$/);
  assert.equal(previews()[0][0].metadata["com.thebigpicture.initiative/spellBoardToken"].reviewKey,
    result().preview.reviewKey + ".0");
  send("cancel", { requestId: "another-panel" });
  tool.onToolMove({}, event(12, 12));
  check(263, 243, 3);
  send("cancel");
  assert.equal(live.size, 0);
});

test("review owns every member of an animated batch, even when the tool is deactivated", async () => {
  await start("animate-objects", { holdBoardPreview: true, batch: { objects: [{id:"tiny"}, {id:"huge"}] } });
  tool.onToolClick({}, event(225, 203));
  await tick();
  tool.onToolClick({}, event(632, 210));
  await tick();
  send("confirm");
  await tick();
  tool.onDeactivate();
  assert.equal(live.size, 2);
  assert.deepEqual(previews().map(([token])=>token.metadata["com.thebigpicture.initiative/spellBoardToken"].reviewKey),
    [0,1].map(n=>result().preview.reviewKey+"."+n));
  check(213, 193, 0.5);
  check(663, 243, 3, 1);
  send("cancel");
  assert.equal(live.size, 0);
});

test("Arcane Hand follows hover, freezes at click, and confirms only that 2×2 footprint", async () => {
  await start("arcane-hand");
  tool.onToolMove({}, event(218, 210));
  await tick();
  check(213, 193, 2);
  send("confirm");
  assert.ok(!result());
  assert.equal(warnings.length, 1);
  const previous = updates;
  tool.onToolMove({}, event(222, 220));
  assert.equal(updates, previous);
  assert.equal(tool.onToolClick({}, event(322, 304)), false);
  tool.onToolMove({}, event(1013, 493));
  check(313, 293, 2);
  assert.deepEqual((await close()).position, point(313, 293));
});

test("Spiritual Weapon follows a long drag from outside range without counting the hover as a try", async () => {
  await start("spiritual-weapon");
  tool.onToolMove({}, event(2601, 2001));
  await tick();
  check(2563, 2043, 1);
  assert.deepEqual(warnings, []);
  tool.onToolDragStart({}, event(2600, 1990));
  tool.onToolDragMove({}, event(170, 241));
  check(163, 243, 1);
  tool.onToolDragEnd({}, event(-377, -314));
  tool.onToolMove({}, event(-88, -90));
  check(-337, -357, 1);
  assert.deepEqual(warnings, []);
  assert.deepEqual((await close()).position, point(-337, -357));
});

test("a fresh click needs no prior hover and an invalid replacement cannot confirm a stale preview", async () => {
  await start("spiritual-weapon");
  assert.equal(tool.onToolClick({}, event(100, 42)), false);
  await tick();
  check(63, 43, 1);
  tool.onToolClick({}, event(2400, 33));
  await tick();
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /portata/);
  send("confirm");
  await tick();
  assert.equal(result(), undefined);
  tool.onToolClick({}, event(304, 232));
  await tick();
  check(263, 243, 1);
  assert.deepEqual((await close()).position, point(263, 243));
});

test("slow interaction setup keeps the final drop and discards a late preview after cancellation", async () => {
  for (const cancel of [false, true]) {
    await start("arcane-sword");
    let release;
    pending = new Promise(resolve => { release = resolve; });
    tool.onToolMove({}, event(235, 205));
    await tick();
    tool.onToolDragStart({}, event(107, 85));
    tool.onToolDragEnd({}, event(466, 36));
    if (cancel) await close("cancelled");
    release();
    pending = null;
    await tick();
    if (cancel) assert.equal(live.size, 0);
    else {
      check(463, 43, 1);
      assert.deepEqual((await close()).position, point(463, 43));
    }
  }
});

test("Animate Objects keeps each footprint and stops offering previews once every object has a place", async () => {
  await start("animate-objects", { batch: { objects: [{ id: "tiny" }, { id: "large" }] } });
  tool.onToolClick({}, event(225, 203));
  await tick();
  check(213, 193, 0.5);
  tool.onToolMove({}, event(497, 192));
  await tick();
  check(513, 193, 2, 1);
  tool.onToolClick({}, event(614, 192));
  tool.onToolMove({}, event(777, 316));
  tool.onToolClick({}, event(823, 287));
  await tick();
  assert.equal(previews().length, 2);
  check(213, 193, 0.5);
  check(613, 193, 2, 1);
  const { positions } = await close();
  assert.deepEqual(positions.map(o => [o.objectSize, o.position]),
    [["tiny", point(213, 193)], ["large", point(613, 193)]]);
});

test("escape removes the current hover and its range, then the ordinary tool ignores hover and click", async () => {
  await start("xanathar-drago-illusorio");
  tool.onToolMove({}, event(425, 266));
  await tick();
  check(463, 243, 3);
  tool.onKeyDown({}, { key: "Escape" });
  await tick();
  assert.equal(result()?.status, "cancelled");
  assert.equal(result()?.reason, "escape");
  tool.onToolMove({}, event(215, 280));
  assert.equal(tool.onToolClick({}, event(220, 280)), undefined);
  await tick();
  assert.equal(live.size, 0);
});

test("the other one-cell board spells take a direct click and keep the preview until confirmation", async () => {
  for (const id of ["faithful-hound", "phb2014-rampicante-afferrante",
    "tasha-lama-del-disastro", "xanathar-stretta-della-terra-di-maximilian"]) {
    await start(id);
    tool.onToolClick({}, event(217, 101));
    await tick();
    check(263, 143, 1);
    assert.deepEqual((await close()).position, point(263, 143), id);
  }
});

test("an out-of-range override still takes two deliberate choices on the same spot", async t => {
  let now = 1000;
  t.mock.method(Date, "now", () => now);
  await start("spiritual-weapon");
  const choice = event(2211, 200);
  tool.onToolMove({}, choice);
  await tick();
  now += 1000;
  tool.onToolClick({}, choice);
  await tick();
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /portata/);
  now += 1000;
  tool.onToolClick({}, choice);
  await tick();
  check(2163, 243, 1);
  assert.equal((await close()).rangeOverride, true);
});

test("E3 · forma, taglia, chiave e posa dello spirito restano stabili fino al lancio",async()=>{
  for (const [spell,form,cells] of [["tasha-evocare-bestia","water",1],["tasha-evoca-celestiale","bow",2]]) {
    requestId="spirit-"+(++counter);
    messages.length=0;
    send("start",{ruleId:spell+":spirit:"+form,casterId:"mage",context:{holdBoardPreview:true}});
    await tick();
    tool.onToolClick({}, event(235,205));
    await tick();
    const [image]=previews()[0];
    assert.equal(image.scale.x,cells);
    assert.equal(image.metadata["com.thebigpicture.initiative/meta"],undefined);
    send("confirm");
    await tick();
    assert.equal(live.size,1);
    assert.deepEqual(result().preview.position,image.position);
    assert.equal(image.metadata["com.thebigpicture.initiative/spellBoardToken"].reviewKey,result().preview.reviewKey+".0");
    send("cancel");
    assert.equal(live.size,0);
  }
});

test("the panel can hold every board spell through review and unloading releases even an abandoned cast", async () => {
  const { SPELL_BOARD_TOKEN_RULES } = await import("../src/spellBoardTokenCore.js");
  const { invalidateSceneEpoch, markSceneEpochReady } = await import("../src/sceneEpoch.js");
  for (const id of Object.keys(SPELL_BOARD_TOKEN_RULES)) {
    const batch = id === "animate-objects" ? { objects: [{id:"medium"}] } : undefined;
    await start(id, { holdBoardPreview: true, batch });
    tool.onToolClick({}, event(217,101));
    await tick();
    send("confirm");
    await tick();
    assert.equal(result()?.status, "confirmed", id);
    assert.equal(previews().length, 1, id);
    if (id === "arcane-hand") {
      invalidateSceneEpoch("another-map");
      markSceneEpochReady("another-map");
    } else send("cancel");
    assert.equal(live.size, 0, id);
  }
});
