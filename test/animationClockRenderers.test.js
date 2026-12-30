// AN-1 of the VTT (docs/STUDIO_ANIMAZIONI_INCANTESIMI.md): with the host's common clock (#platform hostClock), the
// animations' events carry the cast's instant, each local item says when it plays and is made ahead of it, and a clip
// over already is not drawn. The SDK's stub is the one of embersMatchedVisualSceneEpoch.test.js.
import assert from "node:assert/strict";
import test, { mock } from "node:test";
import {
  createVersionedIndexedDB,
  versionedKeyRange,
} from "../test-support/fakeVersionedIndexedDb.js";
import {
  createSceneEpochController,
  currentSceneEpoch,
  invalidateSceneEpoch,
  markSceneEpochReady,
} from "../src/sceneEpoch.js";
import {
  buildMatchedVisualEvent, EMBERS_MATCHED_VISUAL_CHANNEL,
} from "../src/embersMatchedVisualCore.js";

globalThis.indexedDB = createVersionedIndexedDB();
globalThis.IDBKeyRange = versionedKeyRange;

const clone = (value) => (value === undefined ? undefined : structuredClone(value));

const localState = {
  items: [],
};

const localCalls = {
  getItems: [],
  addItems: [],
  deleteItems: [],
  updateItems: [],
};

const localHooks = {
  onAddItems: null,
  onDeleteItems: null,
};

function resetLocal() {
  localState.items = [];
  localCalls.getItems = [];
  localCalls.addItems = [];
  localCalls.deleteItems = [];
  localCalls.updateItems = [];
  localHooks.onAddItems = null;
  localHooks.onDeleteItems = null;
}

const broadcastListeners = new Map();

const sceneItemsState = [
  {
    id: "caster-1",
    name: "Caster",
    position: { x: 100, y: 100 },
    metadata: {},
  },
  {
    id: "target-1",
    name: "Target",
    position: { x: 250, y: 250 },
    metadata: {},
  },
];

const sceneMetadataState = {};

const sdkStub = {
  onReady() {},
  player: { getRole: async () => "GM" },
  room: { id: "epoch-test-room", getMetadata: async () => ({}) },
  scene: {
    isReady: async () => true,
    onReadyChange() {
      return () => {};
    },
    getMetadata: async () => clone(sceneMetadataState),
    setMetadata: async (update) => {
      Object.assign(sceneMetadataState, clone(update));
    },
    grid: {
      getDpi: async () => 150,
      getScale: async () => ({ parsed: { multiplier: 1.5, unit: "m" } }),
    },
    items: {
      getItems: async (ids) => {
        if (typeof ids === "function") {
          return sceneItemsState.filter(ids).map(clone);
        }
        const wanted = Array.isArray(ids) ? new Set(ids) : null;
        return sceneItemsState.filter((item) => !wanted || wanted.has(item.id)).map(clone);
      },
      getItemBounds: async () => ({
        min: { x: 0, y: 0 },
        max: { x: 150, y: 150 },
        width: 150,
        height: 150,
      }),
      updateItems: async (ids, updater) => {
        const wanted = new Set(Array.isArray(ids) ? ids : []);
        const drafts = sceneItemsState.filter((item) => wanted.has(item.id)).map(clone);
        await updater(drafts);
        const byId = new Map(drafts.map((item) => [item.id, item]));
        for (let i = 0; i < sceneItemsState.length; i++) {
          if (byId.has(sceneItemsState[i].id)) {
            sceneItemsState[i] = clone(byId.get(sceneItemsState[i].id));
          }
        }
      },
      deleteItems: async (ids) => {
        const toDelete = new Set(Array.isArray(ids) ? ids : []);
        for (let i = sceneItemsState.length - 1; i >= 0; i--) {
          if (toDelete.has(sceneItemsState[i].id)) sceneItemsState.splice(i, 1);
        }
      },
      addItems: async (items) => {
        sceneItemsState.push(...items.map(clone));
      },
    },
    local: {
      getItems: async (predicate) => {
        localCalls.getItems.push(predicate ? "predicate" : "all");
        if (typeof predicate === "function") {
          return localState.items.filter(predicate).map(clone);
        }
        return localState.items.map(clone);
      },
      addItems: async (items) => {
        localCalls.addItems.push(items.map((it) => it?.id));
        if (typeof localHooks.onAddItems === "function") {
          await localHooks.onAddItems(items);
        }
        localState.items.push(...items.map(clone));
      },
      deleteItems: async (ids) => {
        localCalls.deleteItems.push(clone(ids));
        if (typeof localHooks.onDeleteItems === "function") {
          await localHooks.onDeleteItems(ids);
        }
        const toDelete = new Set(Array.isArray(ids) ? ids : []);
        localState.items = localState.items.filter((it) => !toDelete.has(it.id));
      },
      updateItems: async (items, updater) => {
        localCalls.updateItems.push(items.map((it) => it?.id ?? it));
        // Ids or items, as the SDK.
        await updater(items.map((it) => (typeof it === "string" ? localState.items.find((item) => item.id === it) : it)).filter(Boolean));
      },
    },
  },
  broadcast: {
    onMessage(channel, listener) {
      const listeners = broadcastListeners.get(channel) || new Set();
      listeners.add(listener);
      broadcastListeners.set(channel, listeners);
      return () => listeners.delete(listener);
    },
    async sendMessage(channel, data) {
      for (const listener of [...(broadcastListeners.get(channel) || [])]) {
        await listener({ data: clone(data) });
      }
    },
  },
};

function buildLocalItemMock(props, meta) {
  const item = {
    id: `local-item-${Math.random().toString(36).slice(2, 8)}`,
    ...props,
    metadata: {},
  };
  const builder = {
    scale: (s) => { item.scale = s; return builder; },
    position: (p) => { item.position = p; return builder; },
    rotation: (r) => { item.rotation = r; return builder; },
    disableHit: (dh) => { item.disableHit = dh; return builder; },
    locked: (l) => { item.locked = l; return builder; },
    layer: (ly) => { item.layer = ly; return builder; },
    disableAutoZIndex: (d) => { item.disableAutoZIndex = d; return builder; },
    visible: (v) => { item.visible = v; return builder; },
    zIndex: (z) => { item.zIndex = z; return builder; },
    metadata: (m) => { item.metadata = { ...item.metadata, ...m }; return builder; },
    name: (n) => { item.name = n; return builder; },
    attachedTo: (a) => { item.attachedTo = a; return builder; },
    build: () => item,
  };
  return builder;
}

mock.module("@owlbear-rodeo/sdk", {
  exports: {
    default: sdkStub,
    buildLabel: (...args) => ({
      type: "LABEL",
      args,
      build: () => ({ id: "mock-label" }),
      text: () => ({ build: () => ({ id: "mock-label" }) }),
    }),
    buildText: (...args) => ({ type: "TEXT", args }),
    buildShape: (...args) => ({ type: "SHAPE", args }),
    buildImage: (props, meta) => buildLocalItemMock(props, meta),
    buildPath: () => {
      const pathObj = { id: `path-${Math.random().toString(36).slice(2, 8)}`, style: {} };
      const builder = {
        commands: () => builder,
        fillRule: () => builder,
        fillColor: () => builder,
        fillOpacity: () => builder,
        strokeColor: () => builder,
        strokeOpacity: () => builder,
        strokeWidth: () => builder,
        position: (p) => { pathObj.position = p; return builder; },
        scale: (s) => { pathObj.scale = s; return builder; },
        layer: () => builder,
        locked: () => builder,
        disableHit: () => builder,
        disableAutoZIndex: () => builder,
        visible: () => builder,
        zIndex: (z) => { pathObj.zIndex = z; return builder; },
        metadata: (m) => { pathObj.metadata = { ...pathObj.metadata, ...m }; return builder; },
        name: () => builder,
        build: () => pathObj,
      };
      return builder;
    },
    Command: { MOVE: 0, LINE: 1, CUBIC: 2, CLOSE: 3 },
  },
});

// The host's clock: the test moves it.
let clockOffset = 0;
const platform = await import("#platform");
// AN-4: what the renderers ask of the host's animation.
const reactions = [];
mock.module("#platform", { exports: { ...platform, hostClock: () => () => Date.now() + clockOffset, hostAnimation: () => ({
  hit: (tokenId, options) => { reactions.push(["hit", tokenId, options]); return true; },
  shake: (options) => { reactions.push(["shake", options]); return true; },
}) } });

const {
  emitMatchedClassFeatureVisual,
  emitMatchedSpellVisual,
  mountEmbersMatchedVisualRenderer,
  unmountEmbersMatchedVisualRenderer,
} = await import("../src/embersMatchedVisualRenderer.js");
const {
  emitFireballVisual,
  mountFireballVisualRenderer,
  unmountFireballVisualRenderer,
} = await import("../src/fireballVisualRenderer.js");
const { EMBERS_ZONE_VISUAL_KEY } = await import("../src/embersVisualRehydrationCore.js");
const { SPELL_STATIC_ZONE_META_KEY } = await import("../src/spellStaticZoneCore.js");
const { ANIMATION_META_KEY, PREPARE_AHEAD_MS } = await import("../src/animationClockCore.js");
const { FIREBALL_EXPLOSION_DELAY_MS, FIREBALL_VISUAL_CHANNEL } = await import("../src/fireballVisualCore.js");

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
const timingOf = (item) => item?.metadata?.[ANIMATION_META_KEY];

test("Le nove evocazioni su pedina sono sospese al tavolo, Guardiani spirituali resta attivo", async t => {
  const { SPELL_BOARD_TOKEN_RULES } = await import("../src/spellBoardTokenCore.js");
  const send = t.mock.method(sdkStub.broadcast, "sendMessage", async () => {});
  const cast = (spellId,mode) => emitMatchedSpellVisual({spellId,mode,casterId:"caster-1",
    targetIds:["caster-1"],eventId:"policy-"+spellId+mode,sceneEpoch:currentSceneEpoch()});
  for (const id of Object.keys(SPELL_BOARD_TOKEN_RULES)) {
    for (const mode of ["start","end"]) assert.equal((await cast(id,mode)).sent,false);
  }
  assert.equal(send.mock.callCount(),0);
  assert.equal((await cast("spirit-guardians","start")).sent,true);
});

test("A7: only a complete public broadcast returns a local impact time, never an audio field on the wire", async t => {
  const messages = [];
  t.mock.method(sdkStub.broadcast, "sendMessage", async (channel, event, { destination }) => {
    if ([FIREBALL_VISUAL_CHANNEL, EMBERS_MATCHED_VISUAL_CHANNEL].includes(channel)) messages.push({ event: clone(event), destination });
  });
  t.after(() => {
    delete sceneItemsState[0].visible;
    delete sceneItemsState[1].visible;
  });
  const matched = () => emitMatchedSpellVisual({ spellId: "hold-person", casterId: "caster-1", targetIds: ["target-1"],
    impactIds: ["target-1"], facts: { outcomes: { "target-1": "failed" } }, sceneEpoch: currentSceneEpoch() });
  const preview = { start: { x: 500, y: 500 }, end: { x: 500, y: 500 }, radius: 600, dpi: 150 };
  let burst;
  const fireball = () => emitFireballVisual({ preview, casterId: "caster-1", sceneEpoch: currentSceneEpoch(),
    onExplosion: (_url, at, accent) => { burst = at + accent; } });
  const cast = await matched();
  assert.ok(cast.publicImpactAt >= cast.startAt);
  const armour = await emitMatchedSpellVisual({ spellId: "phb2014-armatura-di-agathys", casterId: "caster-1",
    targetIds: ["caster-1"], impactIds: [], sceneEpoch: currentSceneEpoch() });
  assert.equal(armour.publicActorsOnly, true);
  const area = await fireball();
  assert.equal(area.publicImpactAt, burst);
  assert.equal(area.publicActorsOnly, undefined);
  assert.ok(Number.isFinite(burst));
  sceneItemsState[1].visible = false;
  assert.equal((await matched()).publicImpactAt, undefined);
  sceneItemsState[0].visible = false;
  assert.equal((await fireball()).publicImpactAt, undefined);
  assert.deepEqual(messages.map(message => message.destination), ["ALL", "ALL", "ALL", "LOCAL", "LOCAL"]);
  for (const { event } of messages) {
    assert.equal("publicImpactAt" in event, false);
    assert.equal("publicActorsOnly" in event, false);
  }
});

test("console: no clip required, one hit per target including the caster, manual HP writes are silent", async () => {
  resetLocal();
  await unmountEmbersMatchedVisualRenderer();
  mountEmbersMatchedVisualRenderer();
  reactions.length = 0;
  try {
    await sdkStub.scene.items.updateItems(["target-1"], ([item]) => { item.metadata.hp = 5; });
    await sleep(20);
    assert.deepEqual(reactions, []);
    const impactIds = ["target-1", "caster-1", "target-1"];
    await emitMatchedSpellVisual({ spellId: "no-clip", impactIds });
    await sleep(30);
    assert.deepEqual(reactions.map(r => r[1]), ["target-1", "caster-1"]);
    assert.equal(reactions[0][2].at, reactions[1][2].at);
    reactions.length = 0;
    await emitMatchedSpellVisual({ spellId: "banishment", casterId: "caster-1", targetIds: ["target-1"],
      impactIds: ["target-1"], eventId: "unique-hit" });
    await sleep(130);
    assert.deepEqual(reactions.map(r => r[1]), ["target-1"]);
  } finally {
    await unmountEmbersMatchedVisualRenderer();
  }
});

test("AN-1: a matched spell's layers say when they play, on the cast's instant plus their delay", async (t) => {
  t.after(() => unmountEmbersMatchedVisualRenderer());
  resetLocal();
  clockOffset = 0;
  await unmountEmbersMatchedVisualRenderer();
  mountEmbersMatchedVisualRenderer();
  const before = Date.now();
  // Hold Person starts on frame 2, the loop on frame 18.
  await emitMatchedSpellVisual({ spellId: "hold-person", casterId: "caster-1", targetIds: ["target-1"],
    facts: { outcomes: { "target-1": "failed" } }, sceneEpoch: currentSceneEpoch() });
  await sleep(150);
  const first = localState.items.map(timingOf).filter(Boolean);
  assert.ok(first.length >= 2, `items with a timing at once: ${JSON.stringify(localState.items.map((it) => it.metadata))}`);
  const starts = first.map((timing) => timing.startAt).sort((a, b) => a - b);
  assert.ok(starts[0] >= before && starts[0] <= Date.now(), "the clamp opens after two frames");
  assert.ok(starts.at(-1) > starts[0] && starts.at(-1) - starts[0] < PREPARE_AHEAD_MS, "the lock is made ahead");
  // AN-2: the clips that are a light carry one, of their colour.
  assert.ok(Math.abs(starts[1] - starts[0] - 16000 / 30) < 1);
  await emitMatchedSpellVisual({ spellId: "cure-wounds", casterId: "caster-1", targetIds: ["target-1"], facts: { healed: ["target-1"] }, sceneEpoch: currentSceneEpoch() });
  await sleep(100);
  assert.ok(localState.items.map(timingOf).filter(Boolean).some((timing) => /^#[0-9a-f]{6}$/.test(timing.light?.color ?? "")), JSON.stringify(first));
  await unmountEmbersMatchedVisualRenderer();
});

test("AN-1: Fireball's ray at the cast, its explosion after its delay; a window that is late skips what is over", async () => {
  resetLocal();
  clockOffset = 0;
  await unmountFireballVisualRenderer();
  mountFireballVisualRenderer();
  const preview = { start: { x: 500, y: 500 }, end: { x: 500, y: 500 }, radius: 600, dpi: 150 };
  // The clock jumps ahead before this window draws: as if the event reached it late, near the explosion.
  reactions.length = 0;
  const sent = emitFireballVisual({ preview, casterId: "caster-1", eventId: "an1-fireball", sceneEpoch: currentSceneEpoch(), targetIds: ["goblin-1", "caster-1", "goblin-2"] });
  await sent;
  await sleep(250);
  const timings = localState.items.map(timingOf).filter(Boolean).map((timing) => timing.startAt).sort((a, b) => a - b);
  assert.equal(timings.length, 2, `ray and explosion made at once: ${JSON.stringify(localState.items.map((it) => it.metadata))}`);
  assert.ok(Math.abs(timings[1] - timings[0] - FIREBALL_EXPLOSION_DELAY_MS) < 1, "the explosion plays its delay after the ray");
  // AN-2: the explosion lights the room in orange, the ball in flight does not.
  const lights = localState.items.map(timingOf).filter(Boolean).map((timing) => timing.light?.color ?? null).sort();
  assert.deepEqual(lights, ["#ff9a4a", null].sort(), JSON.stringify(localState.items.map(timingOf)));
  // AN-3: the explosion stops at the walls as Fireball does (around corners); the ball in flight is whole.
  const clips = localState.items.map(timingOf).filter(Boolean).map((timing) => timing.clip?.block ?? null).sort();
  assert.deepEqual(clips, ["spread", null].sort());
  // AN-4: as its fire reaches the edge, the explosion tints the creatures it takes (not the caster) in orange and shakes the window.
  const burst = timings[1];
  assert.deepEqual(reactions.filter(([kind]) => kind === "hit").map(([, id, options]) => [id, options.color, Math.round(options.at - burst)]),
    [["goblin-1", "#ff9a4a", 333], ["goblin-2", "#ff9a4a", 333]], JSON.stringify(reactions));
  assert.deepEqual(reactions.filter(([kind]) => kind === "shake").map(([, options]) => [options.strength, Math.round(options.at - burst)]), [[0.8, 333]]);
  await unmountFireballVisualRenderer();
});

test("AN-1: Fireball over already in a late window: nothing drawn", async () => {
  resetLocal();
  clockOffset = 0;
  await unmountFireballVisualRenderer();
  mountFireballVisualRenderer();
  const preview = { start: { x: 500, y: 500 }, end: { x: 500, y: 500 }, radius: 600, dpi: 150 };
  await emitFireballVisual({ preview, casterId: "caster-1", eventId: "an1-fireball-late", sceneEpoch: currentSceneEpoch() });
  clockOffset = 60_000;
  await sleep(250);
  assert.equal(localState.items.length, 0, JSON.stringify(localState.items.map((it) => it.metadata)));
  await unmountFireballVisualRenderer();
});

test("Gathered Swarm: the window draws the token on its way until the scene's own has landed", async (t) => {
  t.after(async () => { delete sdkStub.interaction; await unmountEmbersMatchedVisualRenderer(); });
  resetLocal();
  clockOffset = 0;
  await unmountEmbersMatchedVisualRenderer();
  mountEmbersMatchedVisualRenderer();
  const drawn = [], foreign = [];
  let open = 0, landed = null, taken = 0;
  // The VTT's host: the drafts are its own objects, and the map leaves at 0,0 an item whose position another window made.
  sdkStub.interaction = { startItemInteraction: async (base) => {
    let current = clone(base);
    open++;
    taken = Date.now();
    return [(updater) => {
      const draft = clone(current), positions = draft.map((item) => item.position);
      current = updater(draft) ?? draft;
      foreign.push(...current.filter((item, index) => item.position !== positions[index]).map((item) => item.id));
      drawn.push([current.length, current[0].id, Math.round(current[0].position.x), Math.round(current[0].position.y)]);
    }, () => { open--; landed = sceneItemsState.find((item) => item.id === "target-1").position.x; }];
  } };
  const start = { x: 250, y: 250 }, goal = { x: 700, y: 250 };
  const { startAt } = await emitMatchedClassFeatureVisual({
    featureId: "ranger-custode-degli-sciami-sciame-riunito-spostare-il-bersaglio", casterId: "caster-1", targetIds: ["target-1"],
    preview: { start: goal, origin: start, destination: goal, type: "circle" }, sceneEpoch: currentSceneEpoch(),
  });
  for (let wait = 0; wait < 200 && drawn.at(-1)?.[2] !== goal.x; wait++) await sleep(20);
  assert.deepEqual(drawn.at(-1), [1, "target-1", 700, 250], "there");
  assert.ok(drawn.some(([, , x]) => x > 300 && x < 650), "by degrees");
  assert.deepEqual(foreign, [], "moved in the host's own objects");
  assert.ok(taken - startAt > 480 && taken - startAt < 900, `taken at the clip's own frame 15, not while it is being made ready: ${taken - startAt}`);
  assert.equal(open, 1, "held until the scene's token is there");
  await sdkStub.scene.items.updateItems(["target-1"], ([item]) => { item.position = goal; });
  for (let wait = 0; wait < 50 && open; wait++) await sleep(20);
  assert.deepEqual([open, landed], [0, 700]);
  assert.ok(localState.items.length && localState.items.every((item) => !item.disableAttachmentBehavior?.length), "its clips follow it by themselves again");
  await sdkStub.scene.items.updateItems(["target-1"], ([item]) => { item.position = start; });
});

test("Gathered Swarm: a window that comes late, with the token there already, does not carry it again", async (t) => {
  const start = { x: 250, y: 250 }, goal = { x: 700, y: 250 };
  t.after(async () => {
    delete sdkStub.interaction;
    await sdkStub.scene.items.updateItems(["target-1"], ([item]) => { item.position = start; });
    await unmountEmbersMatchedVisualRenderer();
  });
  resetLocal();
  clockOffset = 0;
  await unmountEmbersMatchedVisualRenderer();
  mountEmbersMatchedVisualRenderer();
  let open = 0;
  sdkStub.interaction = { startItemInteraction: async () => { open++; return [() => {}, () => {}]; } };
  await emitMatchedClassFeatureVisual({
    featureId: "ranger-custode-degli-sciami-sciame-riunito-spostare-il-bersaglio", casterId: "caster-1", targetIds: ["target-1"],
    preview: { start: goal, origin: start, destination: goal, type: "circle" }, sceneEpoch: currentSceneEpoch(),
  });
  await sdkStub.scene.items.updateItems(["target-1"], ([item]) => { item.position = goal; });
  await sleep(1500);
  assert.ok(localState.items.length, "its clips play");
  assert.equal(open, 0, "the token stays where the scene has it");
});

// ---- The fire that lasts (fireScores.js): how it goes out, in this window.
const clipOf = (item) => item.image?.url?.split("/").pop() || item.url?.split("/").pop() || "";
const shown = () => localState.items.map(clipOf).sort();
const zoneRoot = (instanceId, spellId, position = { x: 0, y: 0 }) => ({ id: instanceId + "-root", position, metadata: {
  [SPELL_STATIC_ZONE_META_KEY]: { role: "root", instanceId, spellId, casterId: "caster-1" },
  [EMBERS_ZONE_VISUAL_KEY]: { preview: { type: "square", start: { x: 300, y: 300 }, end: { x: 450, y: 450 }, dpi: 150 }, zonePosition: { x: 0, y: 0 } } } });
async function withRenderer(t, run) {
  resetLocal();
  clockOffset = 0;
  await unmountEmbersMatchedVisualRenderer();
  mountEmbersMatchedVisualRenderer();
  t.after(() => unmountEmbersMatchedVisualRenderer());
  return run();
}

test("T03 · la stessa istanza cambia solo ciclo e Annulla ripristina la costellazione", async t => {
  const featureId = "druido-circolo-delle-stelle-forma-siderale";
  const instance = { featureId, instanceId: "stars", choiceId: "drago", targetIds: ["caster-1"] };
  const caster = sceneItemsState[0];
  const original = caster.metadata;
  let notify;
  sdkStub.scene.items.onChange = listener => { notify = listener; return () => {}; };
  caster.metadata = { "com.thebigpicture.initiative/meta": { classFeatureState: { instances: [instance] } } };
  t.after(() => { caster.metadata = original; delete sdkStub.scene.items.onChange; });
  await withRenderer(t, async () => {
    await emitMatchedClassFeatureVisual({ featureId, casterId: caster.id, targetIds: [caster.id],
      eventId: "stars", lifecycleId: instance.instanceId, facts: { element: "drago", renewed: true }, sceneEpoch: currentSceneEpoch() });
    await sleep(180);
    assert.deepEqual(shown(), ["f-starry-dragon-held-A.webm"]);
    for (const [choice, clip] of [["arciere", "archer"], ["calice", "chalice"], ["arciere", "archer"], ["drago", "dragon"]]) {
      instance.choiceId = choice;
      notify(clone(sceneItemsState));
      await sleep(420);
      assert.deepEqual(shown(), [`f-starry-${clip}-held-A.webm`]);
    }
  });
});

test("what overlaps is drawn at the same heights at every cast, the later phase above", (t) => withRenderer(t, async () => {
  const drawn = async (eventId) => {
    resetLocal();
    await emitMatchedClassFeatureVisual({ featureId: "monaco-colpo-stordente", casterId: "caster-1", targetIds: ["target-1"], eventId, sceneEpoch: currentSceneEpoch() });
    // Inspect the overlap before the 37-frame palm strike has expired.
    await sleep(1100);
    return localState.items.map((item) => [clipOf(item), item.zIndex]).sort(([, a], [, b]) => a - b);
  };
  const first = await drawn("stun-1"), second = await drawn("stun-2");
  assert.deepEqual(first.map(([clip]) => clip), ["f-monk-vertigine-A.webm", "f-monk-capogiro-A.webm", "f-monk-palmo-dolore-A.webm"]);
  assert.equal(new Set(first.map(([, z]) => z)).size, 3);
  assert.deepEqual(first, second);
}));

test("a zone's fire goes out where it burned, under its last clip; nothing is left after it", (t) => withRenderer(t, async () => {
  const root = zoneRoot("fire-zone", "xanathar-creare-falo");
  sceneItemsState.push(root);
  await emitMatchedSpellVisual({ spellId: "xanathar-creare-falo", casterId: "caster-1", eventId: "falo", lifecycleId: "fire-zone", zoneId: root.id,
    preview: root.metadata[EMBERS_ZONE_VISUAL_KEY].preview, sceneEpoch: currentSceneEpoch() });
  clockOffset = 3000;
  await sleep(300);
  assert.ok(shown().includes("fire-falo-ciclo-A.webm"), JSON.stringify(shown()));
  const loop = localState.items.find((item) => clipOf(item) === "fire-falo-ciclo-A.webm");
  sceneItemsState.splice(sceneItemsState.findIndex(({ id }) => id === root.id), 1);
  await emitMatchedSpellVisual({ spellId: "xanathar-creare-falo", casterId: "caster-1", targetIds: [], eventId: "falo:end", lifecycleId: "fire-zone", mode: "end", sceneEpoch: currentSceneEpoch() });
  await sleep(120);
  const last = localState.items.find((item) => clipOf(item) === "fire-falo-fine-A.webm");
  assert.ok(last, JSON.stringify(shown()));
  assert.deepEqual(last.position, loop.position);
  assert.equal(last.layer, "DRAWING");
  assert.ok(shown().includes("fire-falo-ciclo-A.webm"), "the loop stays until its last clip plays");
  await sleep(700);
  assert.ok(!shown().includes("fire-falo-ciclo-A.webm"), JSON.stringify(shown()));
  assert.equal(localState.items.filter((item) => clipOf(item) === "fire-falo-fine-A.webm").length, 1, "once");
}));

test("a creature's fire goes out only where this window shows it", (t) => withRenderer(t, async () => {
  const end = (lifecycleId) => emitMatchedSpellVisual({ spellId: "heat-metal", casterId: "caster-1", targetIds: ["target-1"], eventId: lifecycleId + ":end", lifecycleId, mode: "end", sceneEpoch: currentSceneEpoch() });
  await end("cold");
  await sleep(60);
  assert.deepEqual(shown(), [], "it never burned here");
  await emitMatchedSpellVisual({ spellId: "heat-metal", casterId: "caster-1", targetIds: ["target-1"], eventId: "hot", lifecycleId: "hot", sceneEpoch: currentSceneEpoch() });
  clockOffset = 3000;
  await sleep(300);
  assert.ok(shown().includes("fire-metallo-ciclo-A.webm"), JSON.stringify(shown()));
  await end("hot");
  await sleep(120);
  assert.deepEqual(["fire-metallo-ciclo-A.webm", "fire-metallo-fine-A.webm"].map((clip) => shown().includes(clip)), [true, true], "both, while the last clip is made ready");
  await sleep(900);
  assert.ok(!shown().includes("fire-metallo-ciclo-A.webm"), JSON.stringify(shown()));
}));

test("Melf's embers: the one that faces the point leaves, the others stay", (t) => withRenderer(t, async () => {
  const spellId = "xanathar-minuscole-meteore-di-melf";
  await emitMatchedSpellVisual({ spellId, casterId: "caster-1", targetIds: [], eventId: "melf", lifecycleId: "melf", facts: { embers: 3 }, sceneEpoch: currentSceneEpoch() });
  clockOffset = 3000;
  await sleep(300);
  const loops = () => localState.items.filter((item) => clipOf(item) === "fire-melf-brace-ciclo-A.webm");
  assert.equal(loops().length, 3, JSON.stringify(shown()));
  await emitMatchedSpellVisual({ spellId, casterId: "caster-1", targetIds: [], eventId: "melf:1", lifecycleId: "melf:1", persistent: false,
    preview: { type: "circle", start: { x: 700, y: 100 }, end: { x: 850, y: 100 }, radius: 150, dpi: 150 }, facts: { cue: "meteor", of: "melf" }, sceneEpoch: currentSceneEpoch() });
  await sleep(700);
  assert.equal(loops().length, 2, JSON.stringify(shown()));
}));
