// L3-2 of take-initiative-vtt (docs/PIANO_FASE_5.md, contract 1.26): in the VTT the host marks the item changes its own
// Undo and Redo wrote ({ origin }), and the History reads the mark instead of Owlbear's canRedo. Runs in the VTT version
// (npm run test:vtt); in the Owlbear one the platform has no capability and the file has nothing to test.
import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { platformName } from "#platform";
import {
  createVersionedIndexedDB,
  versionedKeyRange,
} from "../test-support/fakeVersionedIndexedDb.js";

const previousIndexedDB = globalThis.indexedDB;
const previousKeyRange = globalThis.IDBKeyRange;
globalThis.indexedDB = createVersionedIndexedDB();
globalThis.IDBKeyRange = versionedKeyRange;
const previousWindow = globalThis.window;
globalThis.window = { __tivttHost: { contractVersion: "1.26", capabilities: { changeOrigin: true }, sdk: {} } };
const skip = platformName === "vtt" ? false : "solo nella versione per il VTT";

const META_KEY = "com.thebigpicture.initiative/meta";
const HISTORY_KEY = "com.thebigpicture.initiative/history";
const HISTORY_CONTROL_CHANNEL = "com.thebigpicture.initiative/history-control";
const clone = (value) => structuredClone(value);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const sceneState = {
  ready: true,
  metadata: {},
  items: [{
    id: "token-movement",
    name: "Token movimento",
    layer: "CHARACTER",
    position: { x: 0, y: 0 },
    metadata: { [META_KEY]: { hp: 10, hpMax: 10 } },
  }],
};
const itemListeners = new Set();
const readyListeners = new Set();
const broadcastListeners = new Map();
const readyCallbacks = [];
let droppedHistoryUndoSuppressions = 0;
let gridDpi = 1;
let gridDistanceAvailable = true;

function currentItems(selector) {
  if (typeof selector === "function") return sceneState.items.filter(selector).map(clone);
  const wanted = Array.isArray(selector) ? new Set(selector) : null;
  return sceneState.items
    .filter((item) => !wanted || wanted.has(item.id))
    .map(clone);
}

async function emitItems(source = null) {
  const snapshot = currentItems();
  for (const listener of [...itemListeners]) await listener(snapshot, source);
}

const sdkStub = {
  onReady(callback) {
    readyCallbacks.push(callback);
  },
  player: { getRole: async () => "GM" },
  room: { id: "history-movement-room", getMetadata: async () => ({}) },
  scene: {
    isReady: async () => sceneState.ready,
    onReadyChange(listener) {
      readyListeners.add(listener);
      return () => readyListeners.delete(listener);
    },
    getMetadata: async () => clone(sceneState.metadata),
    setMetadata: async (update) => {
      sceneState.metadata = { ...sceneState.metadata, ...clone(update) };
    },
    items: {
      onChange(listener) {
        itemListeners.add(listener);
        return () => itemListeners.delete(listener);
      },
      getItems: async (selector) => currentItems(selector),
      updateItems: async (ids, updater) => {
        const wanted = new Set(ids || []);
        const drafts = sceneState.items.filter((item) => wanted.has(item.id)).map(clone);
        await updater(drafts);
        const replacements = new Map(drafts.map((item) => [item.id, clone(item)]));
        sceneState.items = sceneState.items.map((item) => replacements.get(item.id) || item);
        await emitItems();
      },
      addItems: async (items) => {
        sceneState.items.push(...clone(items || []));
        await emitItems();
      },
      deleteItems: async (ids) => {
        const wanted = new Set(ids || []);
        sceneState.items = sceneState.items.filter((item) => !wanted.has(item.id));
        await emitItems();
      },
    },
    grid: {
      getDpi: async () => gridDpi,
      getScale: async () => ({ parsed: { multiplier: 1, unit: "m" } }),
      getDistance: async (from, to) => {
        if (!gridDistanceAvailable) throw new Error("grid-distance-unavailable");
        return Math.hypot(to.x - from.x, to.y - from.y) / gridDpi;
      },
    },
    // L3-2: canRedo says yes all the time; with the host's mark it must not count.
    history: { canRedo: async () => true },
  },
  broadcast: {
    onMessage(channel, listener) {
      const listeners = broadcastListeners.get(channel) || new Set();
      listeners.add(listener);
      broadcastListeners.set(channel, listeners);
      return () => listeners.delete(listener);
    },
    async sendMessage(channel, data) {
      const dispatch = async () => {
        for (const listener of [...(broadcastListeners.get(channel) || [])]) {
          await listener({ data: clone(data) });
        }
      };
      if (channel === HISTORY_CONTROL_CHANNEL && data?.type === "suppress-history-undo") {
        if (droppedHistoryUndoSuppressions > 0) {
          droppedHistoryUndoSuppressions -= 1;
          return;
        }
        setTimeout(() => { void dispatch(); }, 25);
        return;
      }
      await dispatch();
    },
  },
};

mock.module("@owlbear-rodeo/sdk", {
  exports: {
    default: sdkStub,
    buildLabel: (...args) => ({ type: "LABEL", args }),
    buildImage: (...args) => ({ type: "IMAGE", args }),
    buildPath: (...args) => ({ type: "PATH", args }),
    buildText: (...args) => ({ type: "TEXT", args }),
    buildShape: (...args) => ({ type: "SHAPE", args }),
    Command: class Command {},
  },
});

const effects = await import("../src/effectsMutations.js");
const history = await import("../src/history.js");
const historyOwner = await import("../src/historyOwner.js");
const combatLog = await import("../src/combatLog.js");
const { currentSceneEpoch, invalidateSceneEpoch, markSceneEpochReady } = await import("../src/sceneEpoch.js");

test.before(async () => {
  if (skip) return;
  await historyOwner.mountHistoryOwner();
  await effects.mountEffectsMutationCoordinatorService();
  for (const callback of readyCallbacks) callback();
  await wait(0);
  await history.mountMovementHistoryWatcher();
  await history.mountSceneHistoryWatcher();
  await wait(100);
});

test.after(() => {
  if (!skip) {
    effects.unmountEffectsMutationCoordinatorService();
    historyOwner.unmountHistoryOwner();
  }
  globalThis.indexedDB = previousIndexedDB;
  globalThis.IDBKeyRange = previousKeyRange;
  globalThis.window = previousWindow;
});

async function moveTo(position, source = null) {
  sceneState.items = sceneState.items.map((item) => item.id === "token-movement" ? { ...clone(item), position: clone(position) } : item);
  await emitItems(source);
  await wait(450);
}
const moves = async () => (await history.getHistoryEntries()).filter((entry) => entry.kind === "move");

test("a move is a move even while canRedo says yes; the host's Undo is an Undo; its Redo a new move (F5-D20 (a))", { skip }, async () => {
  const segments = [];
  const unsubscribe = history.subscribeMovementSegments((changes) => { segments.push(...clone(changes)); });
  try {
    await moveTo({ x: 3, y: 0 });
    assert.equal((await moves()).length, 1, "a move from another window, with something to redo here");
    assert.equal(segments.at(-1).undo, undefined);

    await moveTo({ x: 0, y: 0 }, { origin: "undo" });
    assert.equal((await moves()).length, 1, "the Undo is not a new move");
    assert.equal(segments.at(-1).undo, true);
    const data = await combatLog.getActiveCombatLogData({ sceneEpoch: currentSceneEpoch() });
    assert.ok(data.events.some((event) => event?.action === "move-undo"), "the Combat Log takes the squares back");

    await moveTo({ x: 3, y: 0 }, { origin: "redo" });
    assert.equal((await moves()).length, 2, "the Redo is a new move");
    assert.equal(segments.at(-1).undo, undefined);
  } finally {
    unsubscribe();
  }
});

test("the height the host's Undo gives back is not a move", { skip }, async () => {
  const before = (await moves()).length;
  sceneState.items[0].metadata[META_KEY].elevation = 6;
  await emitItems({ origin: "undo" });
  await wait(450);
  assert.equal((await moves()).length, before);
  sceneState.items[0].metadata[META_KEY].elevation = 0;
  await emitItems();
  await wait(450);
  assert.equal((await moves()).length, before + 1, "without the mark it is a climb");
});

test("a token the host's Undo takes away or puts back is not a new entry of the scene", { skip }, async () => {
  const sceneEntries = async () => (await history.getHistoryEntries()).filter((entry) => entry.kind !== "move").length;
  const goblin = { id: "goblin-l3", name: "Goblin", layer: "CHARACTER", position: { x: 9, y: 9 }, metadata: { [META_KEY]: { hp: 7, hpMax: 7, inInitiative: true } } };
  sceneState.items.push(clone(goblin));
  await emitItems();
  await wait(300);
  const added = await sceneEntries();
  assert.ok(added >= 1, "added by hand: an entry");
  sceneState.items = sceneState.items.filter((item) => item.id !== goblin.id);
  await emitItems({ origin: "undo" });
  await wait(300);
  assert.equal(await sceneEntries(), added, "taken away by the host's Undo: no entry");
  sceneState.items.push(clone(goblin));
  await emitItems({ origin: "undo" });
  await wait(300);
  assert.equal(await sceneEntries(), added, "put back by the host's Undo: no entry");
});
