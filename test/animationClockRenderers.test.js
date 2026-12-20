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
  buildMatchedVisualEvent,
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
const { ANIMATION_META_KEY, PREPARE_AHEAD_MS } = await import("../src/animationClockCore.js");
const { FIREBALL_EXPLOSION_DELAY_MS } = await import("../src/fireballVisualCore.js");

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
const timingOf = (item) => item?.metadata?.[ANIMATION_META_KEY];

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
  await emitMatchedSpellVisual({ spellId: "hold-person", casterId: "caster-1", targetIds: ["target-1"], sceneEpoch: currentSceneEpoch() });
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
  clockOffset = FIREBALL_EXPLOSION_DELAY_MS - 500;
  await sleep(250);
  const timings = localState.items.map(timingOf).filter(Boolean).map((timing) => timing.startAt).sort((a, b) => a - b);
  assert.equal(timings.length, 2, `ray and explosion made at once: ${JSON.stringify(localState.items.map((it) => it.metadata))}`);
  assert.equal(timings[1] - timings[0], FIREBALL_EXPLOSION_DELAY_MS, "the explosion plays its delay after the ray");
  // AN-2: the explosion lights the room in orange, the ball in flight does not.
  const lights = localState.items.map(timingOf).filter(Boolean).map((timing) => timing.light?.color ?? null).sort();
  assert.deepEqual(lights, ["#ff8a3d", null].sort(), JSON.stringify(localState.items.map(timingOf)));
  // AN-3: the explosion stops at the walls as Fireball does (around corners); the ball in flight is whole.
  const clips = localState.items.map(timingOf).filter(Boolean).map((timing) => timing.clip?.block ?? null).sort();
  assert.deepEqual(clips, ["spread", null].sort());
  // AN-4: as it bursts, the explosion tints the creatures it takes (not the caster) in orange and shakes the window.
  const burst = timings[1];
  assert.deepEqual(reactions.filter(([kind]) => kind === "hit").map(([, id, options]) => [id, options.color, options.at - burst]),
    [["goblin-1", "#ff8a3d", 120], ["goblin-2", "#ff8a3d", 120]], JSON.stringify(reactions));
  assert.deepEqual(reactions.filter(([kind]) => kind === "shake").map(([, options]) => [options.strength, options.at - burst]), [[0.8, 120]]);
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
  let open = 0, landed = null;
  // The VTT's host: the drafts are its own objects, and the map leaves at 0,0 an item whose position another window made.
  sdkStub.interaction = { startItemInteraction: async (base) => {
    let current = clone(base);
    open++;
    return [(updater) => {
      const draft = clone(current), positions = draft.map((item) => item.position);
      current = updater(draft) ?? draft;
      foreign.push(...current.filter((item, index) => item.position !== positions[index]).map((item) => item.id));
      drawn.push([current.length, current[0].id, Math.round(current[0].position.x), Math.round(current[0].position.y)]);
    }, () => { open--; landed = sceneItemsState.find((item) => item.id === "target-1").position.x; }];
  } };
  const start = { x: 250, y: 250 }, goal = { x: 700, y: 250 };
  await emitMatchedClassFeatureVisual({
    featureId: "ranger-custode-degli-sciami-sciame-riunito-spostare-il-bersaglio", casterId: "caster-1", targetIds: ["target-1"],
    preview: { start: goal, origin: start, destination: goal, type: "circle" }, sceneEpoch: currentSceneEpoch(),
  });
  for (let wait = 0; wait < 200 && drawn.at(-1)?.[2] !== goal.x; wait++) await sleep(20);
  assert.deepEqual(drawn.at(-1), [1, "target-1", 700, 250], "there");
  assert.ok(drawn.some(([, , x]) => x > 300 && x < 650), "by degrees");
  assert.deepEqual(foreign, [], "moved in the host's own objects");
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
