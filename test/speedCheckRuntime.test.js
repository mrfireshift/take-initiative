import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { mock } from "node:test";
import { importBossActionHTML } from "../src/bossActionProfileCore.js";
import { bossProfileAuras } from "../src/bossAuraCore.js";
import { createSceneItemBoundsCache } from "../src/sceneItemBoundsCache.js";
import {
  classifySceneItemSnapshots,
  createSceneItemsSnapshot,
} from "../src/sceneItemChangeDispatcherCore.js";

const META_KEY = "com.thebigpicture.initiative/meta";
const STATE_KEY = "com.thebigpicture.initiative/state";
const clone = (value) => structuredClone(value);
const turn = { order: ["hero", "ally"], current: 0, round: 1 };
const deferred = () => {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
};
async function until(predicate) {
  for (let i = 0; i < 100; i += 1) {
    if (predicate()) return;
    await new Promise((resolve) => setImmediate(resolve));
  }
  throw new Error("Diagnostic did not settle");
}
function token(id = "hero", x = 0, speed = 9) {
  return {
    id, name: id, position: { x, y: 0 },
    metadata: { [META_KEY]: { attitude: "pc", initiativeCard: { speed } } },
  };
}
let env;
let moduleSequence = 0;
const sdk = {
  scene: {
    getMetadata: async () => ({ [STATE_KEY]: clone(env.turn) }),
    items: {
      async getItems(ids) {
        env.reads += 1;
        if (env.failReadOnce) { env.failReadOnce = false; throw new Error("diagnostic-transient-item-read"); }
        const captured = env.captureReadBeforeDelay ? clone(env.items) : null;
        if (env.readGate) await env.readGate.promise;
        return (captured || env.items).filter((item) => !ids || (typeof ids === "function" ? ids(item) : ids.includes(item.id))).map(clone);
      },
      async updateItems(ids, update) {
        env.updateCalls += 1;
        if (env.writeGate) await env.writeGate.promise;
        const drafts = env.items.filter((item) => ids.includes(item.id)).map(clone);
        update(drafts);
        env.writes.push(clone(drafts));
        for (const item of drafts) env.items[env.items.findIndex((entry) => entry.id === item.id)] = item;
      },
    },
    grid: {
      getScale: async () => ({ parsed: { multiplier: 1.5 } }),
      getDpi: async () => 1,
      snapPosition: async (position) => clone(position),
      async getDistance(a, b) {
        env.distanceReads += 1;
        if (env.distanceGate) await env.distanceGate.promise;
        return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
      },
    },
  },
  broadcast: {
    onMessage: (channel, listener) => { env.messageListeners.set(channel, listener); return () => {}; },
    sendMessage: async (channel, data, options) => { env.broadcasts.push({ channel, data: clone(data), destination: options?.destination }); },
  },
};
mock.module("@owlbear-rodeo/sdk", { defaultExport: sdk });
function stub(path, namedExports) {
  mock.module(new URL(path, import.meta.url).href, { namedExports });
}
stub("../src/initiativeCards.js", {
  getInitiativeCard: (item) => item.metadata?.[META_KEY]?.initiativeCard || {},
  async loadInitiativeCard(item) {
    if (env.profileGate) await env.profileGate.promise;
    return env.registryCard || item.metadata?.[META_KEY]?.initiativeCard || {};
  },
});
// A card may name its features for a test (Mobile, lot F2-1 of docs/STUDIO_TALENTI.md); none by default.
stub("../src/classFeatureCatalog.js", { getEnabledClassFeatures: (card) => card?.diagnosticFeatures || [] });
stub("../src/classFeatureCore.js", { classFeaturePassiveMovementMechanics: () => null, activeClassFeatureInstances: () => [] });
stub("../src/conditions.js", { getConditionInstances: (conditions) => conditions?.instances || [] });
stub("../src/sceneItemEvents.js", {
  readSceneItemsSnapshot: () => ({ items: clone(env.items), complete: true, sceneEpoch: env.epoch }),
  subscribeSceneItemChanges: (handler) => { env.itemListener = handler; return () => {}; },
});
stub("../src/spatialSceneSnapshot.js", {
  getSpatialSceneSnapshotService: () => env.spatialService || ({
    mount() {},
    getSnapshot: async () => ({ items: clone(env.items), complete: true, sceneEpoch: env.epoch,
      dpiValue: 1, scale: { parsed: { multiplier: 1.5, unit: "m" } } }),
    isCurrent: (snapshot) => env.ready && snapshot.sceneEpoch === env.epoch,
    ensureBounds: async (_snapshot, items) => ({ complete: true, boundsById: new Map(items.map((item) => [item.id, {
      min: { x: item.position.x - 0.5, y: item.position.y - 0.5 },
      max: { x: item.position.x + 0.5, y: item.position.y + 0.5 },
    }])) }),
  }),
});
stub("../src/sceneEpoch.js", {
  currentSceneEpoch: () => env.epoch,
  isCurrentSceneEpoch: (epoch) => env.ready && epoch === env.epoch,
  subscribeSceneEpoch: (listener) => { env.sceneListener = listener; return () => {}; },
});
stub("../src/history.js", { suppressMovementHistory: () => {} });
stub("../src/spellStaticZoneCore.js", {
  SPELL_STATIC_ZONE_META_KEY: "diagnostic/zone", translatedZoneArea: () => null,
});
stub("../src/options/optionsRuntime.js", {
  runtimeOptionsService: { get: () => true }, startRuntimeOptions: async () => {},
});
stub("../src/options/optionsSelectors.js", { selectMovementReminderEnabled: () => true });
stub("../src/metadataKeyScoped.js", {
  METADATA_OWNERSHIP: { SPEED_CHECK_CONTROL: { key: "diagnostic/control" } },
  writeRoomMetadataKey: async () => {},
});

// Keep the real cache/invalidation lifecycle for the terrain integration regressions.
const { createSpatialSceneSnapshotService } = await import("../src/spatialSceneSnapshot.js?terrain-regression");
function realTerrainSpatialService() {
  return createSpatialSceneSnapshotService({
    readItemsSnapshot: () => ({ items: clone(env.items), complete: true, generation: env.spatialGeneration || 0 }),
    readSceneMetadata: () => ({ [STATE_KEY]: clone(env.turn) }),
    readGridDpi: () => 1,
    readGridScale: () => ({ parsed: { multiplier: 1.5, unit: "m" } }),
    isSceneReady: () => env.ready,
    getSceneEpoch: () => env.epoch,
    isCurrentEpoch: (epoch) => env.ready && epoch === env.epoch,
    boundsCache: createSceneItemBoundsCache(async (id) => {
      const item = env.items.find((entry) => entry.id === id);
      return { min: { x: item.position.x - 0.5, y: item.position.y - 0.5 },
        max: { x: item.position.x + 0.5, y: item.position.y + 0.5 } };
    }),
    subscribeItems: (handler) => { env.spatialItemListener = handler; return () => { env.spatialItemListener = null; }; },
    subscribeGrid: () => () => {}, subscribeSceneReady: () => () => {},
    subscribeSceneMetadata: () => () => {}, subscribeEpoch: () => () => {},
  });
}

async function runtime({ items = [token(), token("ally")], readGate, profileGate, failReadOnce = false, captureReadBeforeDelay = false } = {}) {
  env = {
    turn: clone(turn), items: clone(items), readGate, profileGate, failReadOnce, captureReadBeforeDelay,
    reads: 0, distanceReads: 0, writes: [], broadcasts: [], snapshot: null,
    epoch: 0, ready: true, updateCalls: 0, messageListeners: new Map(),
  };
  const api = await import(new URL(`../src/speedCheck.js?regression=${++moduleSequence}`, import.meta.url));
  api.subscribeSpeedCheckState((snapshot) => { env.snapshot = clone(snapshot); });
  api.setSpeedCheckEnabled(true);
  api.syncSpeedCheckTurn(env.turn);
  api.enableSpeedCheckProcessor();
  await until(() => env.reads > 0);
  return api;
}
async function ready() {
  await until(() => env.snapshot?.available || env.snapshot?.disabled);
  await new Promise((resolve) => setImmediate(resolve));
}
function move(api, from, to, extra = {}) {
  const beforePosition = typeof from === "number" ? { x: from, y: 0 } : from;
  const afterPosition = typeof to === "number" ? { x: to, y: 0 } : to;
  env.items.find((item) => item.id === (extra.id || "hero")).position = clone(afterPosition);
  return api.queueSpeedCheckMovements([{ id: "hero", beforePosition, afterPosition, ...extra }]);
}

function metadataEdit(edit) {
  const before = createSceneItemsSnapshot(clone(env.items));
  edit(env.items[0].metadata[META_KEY]);
  return env.itemListener({
    ...classifySceneItemSnapshots(before, createSceneItemsSnapshot(env.items)),
    sceneEpoch: env.epoch,
  });
}

test("plugin: raffica con svolte, ritorno e diagonale mentre la prima misura è in attesa", async () => {
  const api = await runtime();
  await ready();
  env.distanceGate = deferred();
  const path = [[0, 0], [1, 0], [2, 0], [2, 1], [1, 1], [1, 0], [0, 1]]
    .map(([x, y]) => ({ x, y }));
  const moves = path.slice(1).map((point, index) => move(api, path[index], point));
  await until(() => env.distanceReads > 0);
  env.distanceGate.resolve();
  await Promise.all(moves);
  assert.equal(env.snapshot.totalMeters, 9);
  await move(api, path.at(-1), path.at(-2), { undo: true });
  assert.equal(env.snapshot.totalMeters, 7.5);
});

test("Primal Blizzard charges inside movement, follows disabling the aura and preserves Undo", async () => {
  const profile = await importBossActionHTML(readFileSync(new URL("fixtures/boss-actions/auril-phase-3.html", import.meta.url), "utf8"));
  const auril = token("auril");
  auril.metadata[META_KEY].attitude = "enemy";
  auril.metadata[META_KEY].customAuras = bossProfileAuras(profile);
  const api = await runtime({ items: [token(), token("ally"), auril] });
  await ready();
  await move(api, 0, 1);
  assert.equal(env.snapshot.totalMeters, 3, "1.5 m inside the blizzard costs 3 m");
  await move(api, 1, 0, { undo: true });
  assert.equal(env.snapshot.totalMeters, 0);
  const before = createSceneItemsSnapshot(env.items);
  env.items[2].metadata[META_KEY].customAuras.forEach((aura) => { aura.enabled = false; });
  await env.itemListener({ ...classifySceneItemSnapshots(before, createSceneItemsSnapshot(env.items)), sceneEpoch: env.epoch });
  await move(api, 0, 1);
  assert.equal(env.snapshot.totalMeters, 1.5, "a disabled aura leaves the normal movement cost");
});

test("Primal Blizzard refreshes the real spatial cache when its radius or source position changes", async () => {
  const profile = await importBossActionHTML(readFileSync(new URL("fixtures/boss-actions/auril-phase-3.html", import.meta.url), "utf8"));
  const auril = token("auril");
  auril.metadata[META_KEY] = { attitude: "enemy", customAuras: bossProfileAuras(profile) };
  const api = await runtime({ items: [token(), token("ally"), auril] });
  await ready();
  env.spatialService = realTerrainSpatialService();
  const editAura = (edit) => {
    edit(env.items[2]);
    env.spatialGeneration = (env.spatialGeneration || 0) + 1;
    env.spatialItemListener?.({});
  };
  try {
    await move(api, 0, 1);
    assert.equal(env.snapshot.totalMeters, 3);
    editAura((source) => { source.metadata[META_KEY].customAuras.find((aura) => aura.id.endsWith(":primal-blizzard")).radiusMeters = 1.5; });
    await move(api, 1, 2);
    assert.equal(env.snapshot.totalMeters, 4.5, "the next segment is outside the reduced aura");
    editAura((source) => { source.metadata[META_KEY].customAuras.find((aura) => aura.id.endsWith(":primal-blizzard")).radiusMeters = 9; });
    await move(api, 2, 3);
    assert.equal(env.snapshot.totalMeters, 7.5, "the enlarged aura doubles the cost again");
    editAura((source) => { source.position.x = 100; });
    await move(api, 3, 4);
    assert.equal(env.snapshot.totalMeters, 9, "moving Auril moves the terrain away");
    editAura((source) => { source.position.x = 0; });
    await move(api, 4, 5);
    assert.equal(env.snapshot.totalMeters, 12, "moving Auril back restores terrain at the live position");
  } finally {
    env.spatialService.unmount();
  }
});

test("Primal Blizzard charges a crossing only inside and respects the actor's movement immunity", async () => {
  const profile = await importBossActionHTML(readFileSync(new URL("fixtures/boss-actions/auril-phase-3.html", import.meta.url), "utf8"));
  const auril = token("auril");
  auril.metadata[META_KEY] = { attitude: "enemy", customAuras: bossProfileAuras(profile) };
  const api = await runtime({ items: [token("hero", 5), token("ally"), auril] });
  await ready();
  await move(api, 5, 8);
  assert.equal(env.snapshot.totalMeters, 6, "1 cell inside at double cost + 2 cells outside at normal cost");
  await metadataEdit((meta) => { meta.conditions = { instances: [{ id: "terrain-immunity", active: true,
    condition: "Libertà di movimento", mechanics: { movement: { ignoreDifficultTerrain: true } } }] }; });
  await move(api, 8, 0);
  assert.equal(env.snapshot.totalMeters, 18, "8 cells cost 12 m with difficult terrain immunity");
});

test("first segment delivered after initialization corrects a late baseline", async () => {
  const readGate = deferred();
  const api = await runtime({ readGate });
  env.items[0].position.x = 1;
  readGate.resolve();
  await ready();
  await move(api, 0, 1);
  assert.equal(env.snapshot.totalMeters, 1.5);
  assert.equal(env.items[0].metadata[META_KEY].speedCheckMovement.startPosition.x, 0);
  api.resetSpeedCheckMovement();
  await api.queueSpeedCheckMovements([]);
  assert.equal(env.items[0].position.x, 0);
});

test("a rejected delayed first segment preserves its corrected reset origin", async () => {
  const api = await runtime({ items: [token("hero", 7), token("ally")] });
  await ready();
  api.setSpeedCheckMovementLimit(true);
  await move(api, 0, 7);
  assert.equal(env.items[0].position.x, 0);
  assert.equal(env.items[0].metadata[META_KEY].speedCheckMovement.startPosition.x, 0);
  assert.equal(env.snapshot.totalMeters, 0);
});

test("real profile change records can enable an initially disabled actor", async () => {
  await runtime({ items: [token("hero", 0, 0), token("ally")] });
  await ready();
  await metadataEdit((meta) => { meta.initiativeCard.speed = 9; });
  await until(() => env.snapshot?.available);
  assert.equal(env.snapshot.speedMeters, 9);
});

test("profile changes during initialization replace the pending profile read", async () => {
  const profileGate = deferred();
  const api = await runtime({ profileGate });
  await new Promise((resolve) => setImmediate(resolve));
  await metadataEdit((meta) => { meta.initiativeCard.speed = 12; });
  profileGate.resolve();
  await ready();
  assert.equal(env.snapshot.speedMeters, 12);
  await move(api, 0, 1);
  assert.equal(env.snapshot.totalMeters, 1.5);
});

test("attitude edits no longer switch the tracking: the speed on the card is what counts", async () => {
  await runtime();
  await ready();
  for (const attitude of ["enemy", "pc"]) {
    await metadataEdit((meta) => { meta.attitude = attitude; });
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(env.snapshot.available, true, attitude);
  }
});

// Velocità dei mostri, lotto 2: the engine opened to non-PCs, with the stat block's other speeds.
function creature({ speed = 12, speeds, attitude = "enemy" } = {}) {
  const item = token("hero", 0, speed);
  item.metadata[META_KEY].attitude = attitude;
  if (speeds) item.metadata[META_KEY].initiativeCard.monster = { source: "5etools", speeds };
  return item;
}
const nextRoundTurn = async (api) => {
  env.turn.current = 1;
  api.syncSpeedCheckTurn(env.turn);
  await until(() => env.snapshot.itemId === "ally" && env.snapshot.available);
  env.turn = { ...env.turn, current: 0, round: env.turn.round + 1 };
  api.syncSpeedCheckTurn(env.turn);
  await until(() => env.snapshot.itemId === "hero" && env.snapshot.available);
};

test("a non-PC with a speed is tracked like a PC, and its moves are charged", async () => {
  const api = await runtime({ items: [creature(), token("ally")] });
  await ready();
  assert.equal(env.snapshot.available, true);
  assert.equal(env.snapshot.speedMeters, 12);
  await move(api, 0, 1);
  assert.equal(env.snapshot.totalMeters, 1.5);
  assert.equal(env.items[0].metadata[META_KEY].speedCheckMovement.totalMeters, 1.5);
});

test("a non-PC without a speed stays off, its token free; a speed on the card turns it on", async () => {
  const api = await runtime({ items: [creature({ speed: null }), token("ally")] });
  await ready();
  assert.equal(env.snapshot.disabled, true);
  const writes = env.writes.length;
  await move(api, 0, 1);
  assert.equal(env.items[0].position.x, 1, "no rollback");
  assert.equal(env.writes.length, writes, "nothing written on the token");
  await metadataEdit((meta) => { meta.initiativeCard.speed = 9; });
  await until(() => env.snapshot?.available);
  assert.equal(env.snapshot.speedMeters, 9);
});

test("Limita movimento rolls a non-PC back as it does a PC (D3)", async () => {
  const api = await runtime({ items: [creature({ speed: 3 }), token("ally")] });
  await ready();
  api.setSpeedCheckMovementLimit(true);
  await move(api, 0, 2);
  assert.equal(env.snapshot.totalMeters, 3);
  await move(api, 2, 3);
  assert.equal(env.items[0].position.x, 2, "back where it was");
  assert.equal(env.snapshot.totalMeters, 3);
});

test("a creature that does not walk starts in its first mode, with no walking mode to fall into", async () => {
  const api = await runtime({ items: [creature({ speed: null, speeds: { swim: 6, fly: 12 } }), token("ally")] });
  await ready();
  assert.equal(env.snapshot.available, true);
  assert.equal(env.snapshot.activeMode, "fly");
  assert.equal(env.snapshot.speedMeters, 12);
  assert.deepEqual(env.snapshot.movementModes.map(({ id }) => id), ["fly", "swim"]);
  await move(api, 0, 1);
  assert.equal(env.items[0].position.x, 1, "not rejected as a creature at 0 m");
  assert.equal(env.snapshot.totalMeters, 1.5);
});

test("the stat block's modes can be chosen, and a condition applies to each of them", async () => {
  const api = await runtime({ items: [creature({ speeds: { fly: 24, burrow: 6 } }), token("ally")] });
  await ready();
  assert.deepEqual(env.snapshot.movementModes.map(({ id, label, speedMeters }) => [id, label, speedMeters]),
    [["walk", "Camminare", 12], ["fly", "Volare", 24], ["burrow", "Scavare", 6]]);
  assert.equal(env.snapshot.activeMode, "walk");
  api.setSpeedCheckMovementMode("burrow");
  await api.queueSpeedCheckMovements([]);
  assert.deepEqual([env.snapshot.activeModeLabel, env.snapshot.speedMeters], ["Scavare", 6]);
  await metadataEdit((meta) => { meta.conditions = { instances: [{ id: "grappled", active: true, condition: "Afferrato" }] }; });
  await until(() => env.snapshot.blocked);
  assert.deepEqual(env.snapshot.movementModes.map(({ speedMeters }) => speedMeters), [0, 0, 0]);
  await move(api, 0, 1);
  assert.equal(env.items[0].position.x, 0, "held in place, as a PC is");
});

test("a non-PC keeps the mode of its last turn, with a new turn's budget (D4)", async () => {
  const api = await runtime({ items: [creature({ speeds: { fly: 24 } }), token("ally")] });
  await ready();
  assert.equal(env.snapshot.activeMode, "walk", "its first turn: walking");
  api.setSpeedCheckMovementMode("fly");
  await move(api, 0, 1);
  await nextRoundTurn(api);
  assert.deepEqual([env.snapshot.activeMode, env.snapshot.speedMeters, env.snapshot.totalMeters], ["fly", 24, 0]);
});

test("a Paragon's extra turn is a turn of the same token, with a budget of its own; a virtual entry tracks nothing", async () => {
  const api = await runtime({ items: [creature({ speeds: { fly: 24 } }), token("ally")] });
  await ready();
  api.setSpeedCheckMovementMode("fly");
  await move(api, 0, 1);
  env.turn = { order: ["hero", "hero::p1", "__LAIR__", "ally"], current: 1, round: 1 };
  api.syncSpeedCheckTurn(env.turn);
  await until(() => env.snapshot.turnKey === "1:1:hero::p1" && env.snapshot.available);
  assert.deepEqual([env.snapshot.itemId, env.snapshot.activeMode, env.snapshot.totalMeters], ["hero", "fly", 0]);
  env.turn.current = 2;
  api.syncSpeedCheckTurn(env.turn);
  await until(() => env.snapshot.turnKey === "1:2:__LAIR__" && env.snapshot.disabled);
  const writes = env.writes.length;
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(env.writes.length, writes);
});

test("a PC still starts each turn on foot, whatever it did on the last one", async () => {
  const api = await runtime({ items: [creature({ attitude: "pc", speeds: { fly: 24 } }), token("ally")] });
  await ready();
  api.setSpeedCheckMovementMode("fly");
  await move(api, 0, 1);
  assert.equal(env.items[0].metadata[META_KEY].speedCheckMovement.activeMode, "fly");
  await nextRoundTurn(api);
  assert.equal(env.snapshot.activeMode, "walk");
});

test("a speed taken off the card mid-turn turns the tracking off, it does not freeze the token", async () => {
  const api = await runtime({ items: [creature(), token("ally")] });
  await ready();
  await move(api, 0, 1);
  await metadataEdit((meta) => { meta.initiativeCard.speed = null; });
  await until(() => env.snapshot?.disabled);
  await move(api, 1, 2);
  assert.equal(env.items[0].position.x, 2, "no rollback");
  await metadataEdit((meta) => { meta.initiativeCard.speed = 12; });
  await until(() => env.snapshot?.available);
  assert.equal(env.snapshot.totalMeters, 1.5, "what it had used this turn is still there");
});

test("the other speeds come from the card the speed came from: a namesake's is in the room's registry", async () => {
  const namesake = token("hero", 0, 0);
  delete namesake.metadata[META_KEY].initiativeCard;
  const api = await runtime({ items: [namesake, token("ally")] });
  await ready();
  assert.equal(env.snapshot.disabled, true);
  env.registryCard = { speed: 12, monster: { source: "5etools", speeds: { fly: 24 } } };
  await metadataEdit((meta) => { meta.attitude = "enemy"; });
  await until(() => env.snapshot?.available);
  assert.deepEqual(env.snapshot.movementModes.map(({ id }) => id), ["walk", "fly"]);
  await metadataEdit((meta) => { meta.conditions = { instances: [{ id: "prone", active: true, condition: "Prono" }] }; });
  await until(() => env.snapshot.prone);
  assert.deepEqual(env.snapshot.movementModes.map(({ id }) => id), ["walk", "fly"], "still there on a later refresh");
  api.setSpeedCheckMovementMode("fly");
  await api.queueSpeedCheckMovements([]);
  assert.equal(env.snapshot.speedMeters, 24);
});

// Velocità dei mostri, lotto 3: what the table sees of a non-PC, and what a non-PC no longer writes.
const stateMessages = (destination) => env.broadcasts
  .filter((entry) => entry.data?.type === "speed-state" && entry.destination === destination)
  .map((entry) => entry.data.snapshot);
const warningDestinations = () => env.broadcasts
  .filter((entry) => entry.data?.type === "show-speed-warning")
  .map((entry) => entry.destination);
const writesOf = (id) => env.writes.flat().filter((item) => item.id === id);
function itemEdit(edit) {
  const before = createSceneItemsSnapshot(env.items);
  edit(env.items[0]);
  return env.itemListener({
    ...classifySceneItemSnapshots(before, createSceneItemsSnapshot(env.items)),
    sceneEpoch: env.epoch,
  });
}
const nothingToShow = (snapshot) => [snapshot.disabled, snapshot.available, snapshot.name, snapshot.itemId, snapshot.movementModes, snapshot.totalMeters];

test("the players see nothing of an enemy's or a neutral's movement, visible as it is; the GM sees all of it", async () => {
  for (const attitude of ["enemy", "neutral", ""]) {
    const item = creature({ speeds: { fly: 24 } });
    if (attitude) item.metadata[META_KEY].attitude = attitude;
    else delete item.metadata[META_KEY].attitude;
    const api = await runtime({ items: [item, token("ally")] });
    await ready();
    await move(api, 0, 1);
    assert.equal(env.snapshot.totalMeters, 1.5, "the GM's own tracker");
    assert.deepEqual(stateMessages("LOCAL").at(-1).movementModes.map(({ id }) => id), ["walk", "fly"], "the GM's compact tab");
    assert.equal(stateMessages("ALL").filter((snapshot) => snapshot.name).length, 0, attitude);
    const told = stateMessages("REMOTE");
    assert.ok(told.length, attitude);
    for (const snapshot of told) assert.deepEqual(nothingToShow(snapshot), [true, false, "", "", [], 0], attitude);
  }
});

test("a faction edited during the turn: the table follows", async () => {
  await runtime({ items: [creature(), token("ally")] });
  await ready();
  assert.deepEqual(nothingToShow(stateMessages("REMOTE").at(-1)), [true, false, "", "", [], 0]);
  env.broadcasts.length = 0;
  await metadataEdit((meta) => { meta.attitude = "ally"; });
  assert.equal(stateMessages("ALL").at(-1).name, "hero");
  env.broadcasts.length = 0;
  await metadataEdit((meta) => { meta.attitude = "neutral"; });
  assert.deepEqual(nothingToShow(stateMessages("REMOTE").at(-1)), [true, false, "", "", [], 0]);
  assert.equal(stateMessages("LOCAL").at(-1).name, "hero");
});

test("a token hidden by the GM stays with the GM even when it is an ally: the others hear only that there is nothing to show", async () => {
  const hidden = creature({ attitude: "ally", speeds: { fly: 24 } });
  hidden.visible = false;
  const api = await runtime({ items: [hidden, token("ally")] });
  api.mountSpeedCheckStateBroadcast();
  await ready();
  await move(api, 0, 1);
  assert.equal(env.snapshot.totalMeters, 1.5, "the GM's own tracker");
  assert.deepEqual([stateMessages("LOCAL").at(-1).name, stateMessages("LOCAL").at(-1).totalMeters], ["hero", 1.5], "the GM's compact tab");
  assert.equal(stateMessages("ALL").filter((snapshot) => snapshot.name).length, 0);
  const told = stateMessages("REMOTE");
  assert.ok(told.length);
  for (const snapshot of told) assert.deepEqual(nothingToShow(snapshot), [true, false, "", "", [], 0]);
  assert.equal(told.at(-1).turnKey, "1:0:hero", "the player knows the turn it is about");
  // A player who asks for it, opening the tracker in the middle of the turn.
  env.broadcasts.length = 0;
  env.messageListeners.get("com.thebigpicture.initiative/speed-state")({ data: { type: "request-speed-state", turnKey: "" } });
  assert.deepEqual(nothingToShow(stateMessages("REMOTE").at(-1)), [true, false, "", "", [], 0]);
});

test("shown or hidden by the GM during its turn, the table follows the token", async () => {
  await runtime({ items: [creature({ attitude: "ally" }), token("ally")] });
  await ready();
  assert.equal(stateMessages("ALL").at(-1).name, "hero");
  env.broadcasts.length = 0;
  await itemEdit((item) => { item.visible = false; });
  assert.deepEqual(nothingToShow(stateMessages("REMOTE").at(-1)), [true, false, "", "", [], 0]);
  assert.equal(stateMessages("LOCAL").at(-1).name, "hero");
  assert.equal(stateMessages("ALL").length, 0);
  env.broadcasts.length = 0;
  await itemEdit((item) => { item.visible = true; });
  assert.equal(stateMessages("ALL").at(-1).name, "hero");
  assert.equal(stateMessages("REMOTE").length, 0);
});

test("a visible ally shows its movement and the mode it uses, not the other modes of its stat block", async () => {
  const api = await runtime({ items: [creature({ attitude: "ally", speeds: { fly: 24, burrow: 6 } }), token("ally")] });
  await ready();
  assert.deepEqual(stateMessages("LOCAL").at(-1).movementModes.map(({ id }) => id), ["walk", "fly", "burrow"], "the GM chooses among them");
  const told = stateMessages("REMOTE").at(-1);
  assert.deepEqual([told.name, told.available, told.speedMeters, told.movementModes.map(({ id }) => id)], ["hero", true, 12, ["walk"]]);
  api.setSpeedCheckMovementMode("fly");
  await move(api, 0, 1);
  const flying = stateMessages("REMOTE").at(-1);
  assert.deepEqual([flying.activeMode, flying.speedMeters, flying.totalMeters, flying.movementModes.map(({ id }) => id)], ["fly", 24, 1.5, ["fly"]]);
});

test("a PC shows all of it to the table, as before", async () => {
  await runtime({ items: [creature({ attitude: "pc", speeds: { fly: 24 } }), token("ally")] });
  await ready();
  assert.deepEqual(stateMessages("ALL").at(-1).movementModes.map(({ id }) => id), ["walk", "fly"]);
  assert.equal(stateMessages("REMOTE").length + stateMessages("LOCAL").length, 0, "one message, as before");
});

test("a non-PC's or a hidden token's warnings go only to the GM, a PC's to the whole table", async () => {
  for (const [attitude, visible, expected] of [["enemy", true, "LOCAL"], ["ally", true, "LOCAL"], ["pc", true, "ALL"], ["pc", false, "LOCAL"]]) {
    const item = creature({ speed: 3, attitude });
    item.visible = visible;
    const api = await runtime({ items: [item, token("ally")] });
    await ready();
    await move(api, 0, 3);
    assert.ok(warningDestinations().length, attitude);
    assert.ok(warningDestinations().every((destination) => destination === expected), `${attitude} ${visible}`);
  }
});

test("an attitude edited during the turn changes who hears of the next warning", async () => {
  const api = await runtime({ items: [creature({ speed: 3 }), token("ally")] });
  await ready();
  await metadataEdit((meta) => { meta.attitude = "pc"; });
  await move(api, 0, 3);
  assert.deepEqual([...new Set(warningDestinations())], ["ALL"]);
});

test("a non-PC writes nothing at the start of its turn, only once it moves", async () => {
  const api = await runtime({ items: [creature({ speeds: { fly: 24 } }), token("ally")] });
  await ready();
  assert.equal(writesOf("hero").length, 0);
  assert.equal(env.items[0].metadata[META_KEY].speedCheckMovement, undefined);
  await move(api, 0, 1);
  const written = env.items[0].metadata[META_KEY].speedCheckMovement;
  assert.deepEqual([written.turnKey, written.totalMeters, written.startPosition], ["1:0:hero", 1.5, { x: 0, y: 0 }]);
  // Its next turn, standing still: the record of the last one stays as it is, with the mode it keeps.
  api.setSpeedCheckMovementMode("fly");
  await api.queueSpeedCheckMovements([]);
  await nextRoundTurn(api);
  const writes = writesOf("hero").length;
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(writesOf("hero").length, writes);
  assert.equal(env.items[0].metadata[META_KEY].speedCheckMovement.turnKey, "1:0:hero");
  assert.deepEqual([env.snapshot.activeMode, env.snapshot.totalMeters], ["fly", 0]);
  await move(api, 1, 2);
  assert.deepEqual([env.items[0].metadata[META_KEY].speedCheckMovement.turnKey, env.snapshot.totalMeters], ["2:0:hero", 1.5]);
});

test("a monster that has not moved can still be reset, and its first move undone", async () => {
  const api = await runtime({ items: [creature(), token("ally")] });
  await ready();
  api.resetSpeedCheckMovement();
  await api.queueSpeedCheckMovements([]);
  assert.equal(env.items[0].position.x, 0, "the reset is an order of the GM: it writes");
  assert.equal(env.items[0].metadata[META_KEY].speedCheckMovement.totalMeters, 0);
  await move(api, 0, 2);
  assert.equal(env.snapshot.totalMeters, 3);
  await move(api, 2, 0, { undo: true });
  assert.equal(env.snapshot.totalMeters, 0);
});

test("a non-PC's turn reloaded by a new page keeps what it used and where it started; before any move there is nothing to keep", async () => {
  const api = await runtime({ items: [creature({ speeds: { fly: 24 } }), token("ally")] });
  await ready();
  api.setSpeedCheckMovementMode("fly");
  await move(api, 0, 2);
  const moved = await runtime({ items: clone(env.items) });
  await ready();
  assert.deepEqual([env.snapshot.totalMeters, env.snapshot.activeMode, env.snapshot.speedMeters], [3, "fly", 24]);
  moved.resetSpeedCheckMovement();
  await moved.queueSpeedCheckMovements([]);
  assert.equal(env.items[0].position.x, 0, "the origin of its first move");
  const untouched = creature();
  untouched.position.x = 5;
  const fresh = await runtime({ items: [untouched, token("ally")] });
  await ready();
  await move(fresh, 5, 6);
  assert.equal(env.items[0].metadata[META_KEY].speedCheckMovement.startPosition.x, 5);
});

test("under Libertà di movimento a non-PC is written at the start of its turn: the reminder spends on that record", async () => {
  const item = creature();
  item.metadata[META_KEY].conditions = { instances: [{ id: "freedom", active: true, condition: "Libertà di movimento",
    mechanics: { movement: { escape: { costMeters: 1.5, conditions: ["Afferrato", "Trattenuto"] } } } }] };
  await runtime({ items: [item, token("ally")] });
  await ready();
  await until(() => env.items[0].metadata[META_KEY].speedCheckMovement);
  assert.equal(env.items[0].metadata[META_KEY].speedCheckMovement.turnKey, "1:0:hero");
  await metadataEdit((meta) => { meta.speedCheckMovement = { ...meta.speedCheckMovement, totalMeters: 1.5 }; });
  await until(() => env.snapshot.totalMeters === 1.5);
});

test("the zones that ask for a mode see the stat block's, as long as it can use it", async () => {
  const { itemHasEffectiveMovementMode } = await import("../src/movementProfileItemCore.js");
  const flyer = creature({ speeds: { fly: 24 } });
  assert.equal(itemHasEffectiveMovementMode(flyer, "fly"), true);
  assert.equal(itemHasEffectiveMovementMode(creature(), "fly"), false);
  flyer.metadata[META_KEY].conditions = { instances: [{ id: "grappled", active: true, condition: "Afferrato" }] };
  assert.equal(itemHasEffectiveMovementMode(flyer, "fly"), false);
});

test("a queued first movement survives a profile refresh during initialization", async () => {
  const profileGate = deferred();
  const api = await runtime({ profileGate });
  const movement = move(api, 0, 1);
  await new Promise((resolve) => setImmediate(resolve));
  await metadataEdit((meta) => { meta.initiativeCard.speed = 12; });
  profileGate.resolve();
  await movement;
  await ready();
  assert.equal(env.snapshot.speedMeters, 12);
  assert.equal(env.snapshot.totalMeters, 1.5);
  assert.equal(env.items[0].metadata[META_KEY].speedCheckMovement.startPosition.x, 0);
});

test("synthetic drag counts its first segment once and cancel retreats it", async () => {
  const api = await runtime({ items: [token("hero", 1), token("ally")] });
  await ready();
  const listener = [...env.messageListeners].find(([channel]) => channel.endsWith("/speed-drag"))?.[1];
  assert.ok(listener);
  const drag = { itemId: "hero", dragId: "first-drag" };
  listener({ data: { ...drag, type: "start" } });
  listener({ data: { ...drag, type: "segment", beforePosition: { x: 0, y: 0 },
    afterPosition: { x: 1, y: 0 }, beforeCell: { x: 0, y: 0 }, afterCell: { x: 1, y: 0 } } });
  await api.queueSpeedCheckMovements([]);
  assert.equal(env.snapshot.totalMeters, 1.5);
  await move(api, 0, 1);
  assert.equal(env.snapshot.totalMeters, 1.5);
  listener({ data: { ...drag, type: "cancel" } });
  await api.queueSpeedCheckMovements([]);
  assert.equal(env.snapshot.totalMeters, 0);
  assert.equal(env.items[0].metadata[META_KEY].speedCheckMovement.startPosition.x, 0);
});

test("late initialization counts first movement and persists its original reset position", async () => {
  const readGate = deferred();
  const api = await runtime({ readGate });
  const movement = move(api, 0, 1);
  readGate.resolve();
  await movement;
  assert.equal(env.snapshot.totalMeters, 1.5);
  assert.equal(env.items[0].metadata[META_KEY].speedCheckMovement.startPosition.x, 0);
  api.resetSpeedCheckMovement();
  await api.queueSpeedCheckMovements([]);
  assert.equal(env.items[0].position.x, 0);
  assert.equal(env.snapshot.totalMeters, 0);
});

function unload() {
  env.epoch += 1;
  env.ready = false;
  env.sceneListener?.({ phase: "unload", epoch: env.epoch });
}
function reload(api, items = [token("hero", 10), token("ally")]) {
  env.items = clone(items);
  env.ready = true;
  env.sceneListener?.({ phase: "ready", epoch: env.epoch });
  api.syncSpeedCheckTurn(env.turn);
}

test("scene reload with identical IDs discards the old baseline", async () => {
  const api = await runtime();
  await ready();
  await move(api, 0, 1);
  unload();
  reload(api);
  await ready();
  await move(api, 10, 11);
  assert.equal(env.snapshot.totalMeters, 1.5);
  assert.equal(env.items[0].metadata[META_KEY].speedCheckMovement.startPosition.x, 10);
});

test("an old initialization read cannot persist into a new scene", async () => {
  const readGate = deferred();
  const api = await runtime({ readGate, captureReadBeforeDelay: true });
  unload();
  reload(api);
  readGate.resolve();
  await ready();
  assert.equal(env.snapshot.totalMeters, 0);
  assert.equal(env.items[0].metadata[META_KEY].speedCheckMovement.startPosition.x, 10);
});

test("an already submitted delayed write cannot overwrite the new scene baseline", async () => {
  const api = await runtime();
  await ready();
  const beforeCalls = env.updateCalls;
  env.writeGate = deferred();
  const pending = move(api, 0, 1);
  await until(() => env.updateCalls > beforeCalls);
  unload();
  reload(api);
  await ready();
  env.writeGate.resolve();
  await pending;
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(env.items[0].metadata[META_KEY].speedCheckMovement.totalMeters, 0);
  assert.equal(env.items[0].metadata[META_KEY].speedCheckMovement.startPosition.x, 10);
});

test("a movement waiting for grid distance is discarded on scene unload", async () => {
  const api = await runtime();
  await ready();
  env.distanceGate = deferred();
  const pending = move(api, 0, 1);
  await until(() => env.distanceReads > 0);
  unload();
  reload(api);
  await ready();
  env.distanceGate.resolve();
  await pending;
  assert.equal(env.snapshot.totalMeters, 0);
  assert.equal(env.items[0].metadata[META_KEY].speedCheckMovement.totalMeters, 0);
});

test("turn navigation preserves an already processing outgoing movement", async () => {
  const api = await runtime();
  await ready();
  env.distanceGate = deferred();
  const pending = move(api, 0, 1);
  await until(() => env.distanceReads > 0);
  env.turn.current = 1;
  api.syncSpeedCheckTurn(env.turn);
  await until(() => env.snapshot.itemId === "ally" && env.snapshot.available);
  env.distanceGate.resolve();
  await pending;
  assert.equal(env.items[0].metadata[META_KEY].speedCheckMovement.totalMeters, 1.5);
  assert.equal(env.snapshot.totalMeters, 0);
});

test("combat clear removes only movement data and a rebuilt first turn starts fresh", async () => {
  const api = await runtime();
  await ready();
  await move(api, 0, 1);
  env.items[0].metadata[META_KEY].hp = 7;
  env.items[0].metadata.foreign = { preserve: true };
  const position = clone(env.items[0].position);
  env.turn = { order: [], current: 0, round: 1 };
  await api.clearSpeedCheckCombatMovement(["hero", "ally"]);
  assert.equal(env.items[0].metadata[META_KEY].speedCheckMovement, undefined);
  assert.equal(env.items[0].metadata[META_KEY].hp, 7);
  assert.deepEqual(env.items[0].metadata.foreign, { preserve: true });
  assert.deepEqual(env.items[0].position, position);
  env.turn = clone(turn);
  api.syncSpeedCheckTurn(env.turn);
  await ready();
  assert.equal(env.snapshot.totalMeters, 0);
  await move(api, 1, 2);
  assert.equal(env.snapshot.totalMeters, 1.5);
});

test("the clear-initiative button drains and clears movement after the scene state reset", async () => {
  const api = await runtime();
  await ready();
  await move(api, 0, 1);
  // Hero was removed individually; its previous movement still needs clearing.
  env.items[1].metadata[META_KEY].inInitiative = true;
  let click;
  const button = { style: {}, dataset: {}, addEventListener: (name, handler) => { click = handler; } };
  const source = readFileSync(new URL("../src/initiativeList.js", import.meta.url), "utf8");
  const start = source.indexOf("function makeClearInitiativeBtn()");
  const body = source.slice(start, source.indexOf("let __historyUndoShortcutMounted", start));
  const dependencies = {
    document: { createElement: () => button }, OBR: sdk, META_KEY, setIconContent: () => button,
    currentSceneEpoch: () => env.epoch, __isCurrentSceneOperation: (epoch) => epoch === env.epoch && env.ready,
    async resetTrackerState() { env.turn = { order: [], current: 0, round: 1 }; api.syncSpeedCheckTurn(env.turn); },
    clearSpeedCheckCombatMovement: api.clearSpeedCheckCombatMovement,
    renderAll: async () => {},
    // The "Annulla" toast (decision D3) is not part of this check.
    getSceneState: async () => env.turn,
    clearedInitiativeSnapshot: () => null,
    showUndoToast: () => null,
    __undoClearInitiative: async () => {},
  };
  const create = new Function("dependencies", `const { ${Object.keys(dependencies).join(", ")} } = dependencies;
    ${body}\nreturn makeClearInitiativeBtn();`);
  create(dependencies);
  await click({ stopPropagation() {} });
  assert.equal(env.items[0].metadata[META_KEY].inInitiative, undefined);
  assert.equal(env.items[0].metadata[META_KEY].speedCheckMovement, undefined);
  assert.equal(env.items[1].metadata[META_KEY].inInitiative, undefined);
  assert.equal(button.disabled, false);
});

test("prewarming the current turn cannot discard its pending first-movement origin", async () => {
  const readGate = deferred();
  const api = await runtime({ readGate });
  const pending = move(api, 0, 1);
  await new Promise((resolve) => setImmediate(resolve));
  api.prewarmSpeedCheckTurn(env.turn);
  readGate.resolve();
  await pending;
  assert.equal(env.snapshot.totalMeters, 1.5);
});

test("a reset waiting in the movement queue cannot reset a new scene", async () => {
  const api = await runtime();
  await ready();
  env.distanceGate = deferred();
  const pending = move(api, 0, 1);
  await until(() => env.distanceReads > 0);
  api.resetSpeedCheckMovement();
  unload();
  reload(api);
  await ready();
  api.adjustSpeedCheckDash(1);
  env.distanceGate.resolve();
  await pending;
  await api.queueSpeedCheckMovements([]);
  assert.equal(env.snapshot.dashCount, 1);
});

test("late initialization retains every segment of a mixed path", async () => {
  const readGate = deferred();
  const api = await runtime({ readGate });
  void move(api, 0, 1);
  const movement = move(api, { x: 1, y: 0 }, { x: 1, y: 1 });
  readGate.resolve();
  await movement;
  assert.equal(env.snapshot.totalMeters, 3);
});

test("late initialization enforces the first movement allowance", async () => {
  const readGate = deferred();
  const api = await runtime({ readGate });
  api.setSpeedCheckMovementLimit(true);
  const movement = move(api, 0, 7);
  readGate.resolve();
  await movement;
  assert.equal(env.items[0].position.x, 0);
  assert.equal(env.snapshot.totalMeters, 0);
  assert.equal(env.broadcasts.filter((entry) => entry.channel.endsWith("/speed-warning")).length, 1);
});

test("late initialization warns after exceeding speed with limiting disabled", async () => {
  const readGate = deferred();
  const api = await runtime({ readGate });
  const movement = move(api, 0, 7);
  readGate.resolve();
  await movement;
  assert.equal(env.snapshot.totalMeters, 10.5);
  assert.equal(env.items[0].position.x, 7);
  assert.equal(env.broadcasts.filter((entry) => entry.channel.endsWith("/speed-warning")).length, 1);
});

test("reload of a persisted turn retains its consumed movement and start position", async () => {
  const item = token("hero", 2);
  item.metadata[META_KEY].speedCheckMovement = {
    turnKey: "1:0:hero", totalMeters: 3, startPosition: { x: 0, y: 0 },
    startCell: { x: 0, y: 0 }, lastCell: { x: 2, y: 0 }, startElevation: 0,
  };
  const readGate = deferred();
  const api = await runtime({ items: [item, token("ally")], readGate });
  const movement = move(api, 2, 3);
  readGate.resolve();
  await movement;
  assert.equal(env.snapshot.totalMeters, 4.5);
  assert.equal(env.items[0].metadata[META_KEY].speedCheckMovement.startPosition.x, 0);
});

test("slow profile, normal movement and Undo retain their current semantics", async () => {
  const profileGate = deferred();
  const api = await runtime({ profileGate });
  const movement = move(api, 0, 2);
  profileGate.resolve();
  await movement;
  assert.equal(env.snapshot.totalMeters, 3);
  await move(api, 2, 0, { undo: true });
  assert.equal(env.snapshot.totalMeters, 0);
  await move(api, 0, 1, { id: "ally" });
  assert.equal(env.snapshot.totalMeters, 0);
});

test("a transient first read failure is retried in the same turn", async () => {
  const api = await runtime({ failReadOnce: true });
  await new Promise((resolve) => setImmediate(resolve));
  await move(api, 0, 1);
  assert.equal(env.snapshot.totalMeters, 1.5);
  assert.equal(env.reads, 2);
});

test("a disabled initial speed can be enabled by editing the card in the same turn", async () => {
  const api = await runtime({ items: [token("hero", 0, 0), token("ally")] });
  await ready();
  env.items[0].metadata[META_KEY].initiativeCard.speed = 9;
  await env.itemListener({ items: clone(env.items), flags: { tracker: true }, changedRecords: [] });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(env.snapshot.available, true);
  await move(api, 0, 1);
  assert.equal(env.snapshot.totalMeters, 1.5);
});

test("editing base speed preserves consumed distance, dash and bonus", async () => {
  const api = await runtime();
  await ready();
  await move(api, 0, 3);
  api.adjustSpeedCheckDash(1);
  api.adjustSpeedCheckBonus(1.5);
  env.items[0].metadata[META_KEY].initiativeCard.speed = 12;
  await env.itemListener({ items: clone(env.items), flags: { tracker: true }, changedRecords: [] });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(env.snapshot.speedMeters, 12);
  assert.equal(env.snapshot.totalMeters, 4.5);
  assert.equal(env.snapshot.remainingMeters, 21);
});

test("condition-only refresh charges standing once without reloading the card", async () => {
  const item = token();
  item.metadata[META_KEY].conditions = { instances: [{ condition: "Prono", active: true }] };
  const api = await runtime({ items: [item, token("ally")] });
  await ready();
  await move(api, 0, 1);
  assert.equal(env.snapshot.totalMeters, 3);
  env.items[0].metadata[META_KEY].conditions.instances = [];
  const event = { items: clone(env.items), flags: { conditions: true }, changedRecords: [] };
  await env.itemListener(event);
  await env.itemListener(event);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(env.snapshot.totalMeters, 7.5);
});

// Mano arcana: the caster's hand moves on the caster's turn with its own 18 m, flying or not.
function hand(casterId = "hero", x = 20) {
  return {
    id: `hand-${casterId}`, name: `Mano arcana (${casterId})`, layer: "PROP", position: { x, y: 0 },
    metadata: {
      [META_KEY]: { hp: 45, hpMax: 45, attitude: "pc" },
      "com.thebigpicture.initiative/spellBoardToken": {
        kind: "spell-board-token", spellId: "arcane-hand", instanceId: `cast-${casterId}`, casterId,
      },
    },
  };
}
const speedWarnings = () => env.broadcasts.filter((entry) => entry.channel.endsWith("/speed-warning"));

test("Mano arcana: 18 m of its own on its caster's turn, apart from the caster's movement", async () => {
  const api = await runtime({ items: [token(), token("ally"), hand()] });
  await ready();
  await move(api, 20, 32, { id: "hand-hero" });
  assert.equal(speedWarnings().length, 0, "12 squares are its 18 m");
  assert.equal(env.snapshot.totalMeters, 0, "the caster's own movement is untouched");
  assert.equal(env.items.find((item) => item.id === "hand-hero").metadata[META_KEY].speedCheckMovement.totalMeters, 18);
  assert.equal(env.items.find((item) => item.id === "hand-hero").metadata[META_KEY].speedCheckMovement.activeMode, "fly",
    "the hand flies: its vertical moves share the same 18 m");
  await move(api, 32, 33, { id: "hand-hero" });
  const [warning] = speedWarnings();
  assert.equal(warning.data.name, "Mano arcana (hero)");
  assert.equal(warning.data.speedMeters, 18);
  await move(api, 0, 2);
  assert.equal(env.snapshot.totalMeters, 3, "the caster still has its own 9 m");
});

test("Mano arcana: the movement limit rolls the hand back past its 18 m, and another caster's hand is ignored", async () => {
  const api = await runtime({ items: [token(), token("ally"), hand(), hand("ally", 40)] });
  await ready();
  api.setSpeedCheckMovementLimit(true);
  await move(api, 20, 33, { id: "hand-hero" });
  assert.equal(env.items.find((item) => item.id === "hand-hero").position.x, 20, "19,5 m: back to its start");
  await move(api, 40, 70, { id: "hand-ally" });
  assert.equal(env.items.find((item) => item.id === "hand-ally").position.x, 70, "not the turn's caster: untracked");
  assert.equal(speedWarnings().length, 1);
});

// Lot L26 of the bugfix pass (MP-02): a teleport and its Undo gave movement back as if the creature had walked back.
test("L26: un teletrasporto e il suo Annulla non danno né tolgono movimento; il passo dopo parte da dove è atterrato", async () => {
  const api = await runtime();
  await ready();
  await move(api, 0, 2);
  assert.equal(env.snapshot.totalMeters, 3);
  await move(api, 2, 6, { relocation: true });
  assert.equal(env.snapshot.totalMeters, 3, "Passo velato: nothing charged, nothing given back");
  await move(api, 6, 7);
  assert.equal(env.snapshot.totalMeters, 4.5, "the next step is measured from the landing cell");
  await move(api, 7, 3, { relocation: true });
  assert.equal(env.snapshot.totalMeters, 4.5, "the teleport's Undo gives nothing back either");
  await move(api, 3, 2, { undo: true });
  assert.equal(env.snapshot.totalMeters, 3, "an Undo of a walk still gives its movement back");
});

// Lot L26 of the bugfix pass (MP-08): climbing multiplied the other costs instead of adding to them.
test("L26: Prono e scalata si sommano: 1,5 m costano 4,5 m, non 6", async () => {
  const hero = token();
  Object.assign(hero.metadata[META_KEY], { climbing: true, conditions: { instances: [{ id: "prone", condition: "Prono", active: true }] } });
  const api = await runtime({ items: [hero, token("ally")] });
  await ready();
  await move(api, 0, 1);
  assert.equal(env.snapshot.totalMeters, 4.5);
});

// Azioni → Scatto (pcAttackTurnActionCore.js, lot T1 of docs/STUDIO_AZIONI_DI_TURNO.md): the attack console's dashes of
// the turn, in the actor's console state, count with the panel's own, and in the limit; the state put back by a History
// Undo takes them away; another turn's count is none.
test("the attack console's dashes count in the movement panel and go with their Undo", async () => {
  const api = await runtime();
  await ready();
  const speed = env.snapshot.allowanceMeters;
  assert.equal(env.snapshot.dashCount, 0);
  await metadataEdit((meta) => { meta.pcAttackState = { version: 1, turnActions: { turnKey: "1:0:hero", dashes: 1 } }; });
  await until(() => env.snapshot.dashCount === 1);
  assert.equal(env.snapshot.allowanceMeters, speed * 2, "one more speed in the allowance");
  api.adjustSpeedCheckDash(1);
  assert.equal(env.snapshot.dashCount, 2, "the panel's ＋ adds its own");
  api.adjustSpeedCheckDash(-1);
  api.adjustSpeedCheckDash(-1);
  assert.equal(env.snapshot.dashCount, 1, "its − never takes the console's away");
  await metadataEdit((meta) => { delete meta.pcAttackState.turnActions; });
  await until(() => env.snapshot.dashCount === 0);
  await metadataEdit((meta) => { meta.pcAttackState.turnActions = { turnKey: "2:0:hero", dashes: 3 }; });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(env.snapshot.dashCount, 0, "another turn's dashes");
});

// Mobile (lot F2-1 of docs/STUDIO_TALENTI.md, decision M3): after a Dash in the turn, the panel's or the console's,
// difficult terrain costs no extra movement, the creature's own (a web) and the map's (Primal Blizzard); the steps
// before the Dash stay charged, and without the feat a Dash changes no cost.
const WEB = { id: "web", active: true, condition: "Terreno difficile / Ragnatela", mechanics: { movement: { costMultiplier: 2 } } };
function mobileHero(features = [{ id: "talento-mobilita" }], x = 0) {
  const hero = token("hero", x);
  hero.metadata[META_KEY].initiativeCard.diagnosticFeatures = features;
  hero.metadata[META_KEY].conditions = { instances: [clone(WEB)] };
  return hero;
}
test("Mobile: after the panel's Dash the creature's own difficult terrain costs no extra, from the Dash on", async () => {
  const api = await runtime({ items: [mobileHero(), token("ally")] });
  await ready();
  await move(api, 0, 3);
  assert.equal(env.snapshot.totalMeters, 9, "3 cells in the web before the Dash: double cost");
  api.adjustSpeedCheckDash(1);
  await move(api, 3, 6);
  assert.equal(env.snapshot.totalMeters, 13.5, "3 cells more after the Dash: 4,5 m");
  api.adjustSpeedCheckDash(-1);
  await move(api, 6, 7);
  assert.equal(env.snapshot.totalMeters, 16.5, "the Dash taken back: double cost again");
});

test("Mobile: the attack console's Dash counts too; without the feat a Dash changes no cost", async () => {
  const api = await runtime({ items: [mobileHero(), token("ally")] });
  await ready();
  await metadataEdit((meta) => { meta.pcAttackState = { version: 1, turnActions: { turnKey: "1:0:hero", dashes: 1 } }; });
  await until(() => env.snapshot.dashCount === 1);
  await move(api, 0, 3);
  assert.equal(env.snapshot.totalMeters, 4.5);
  const plain = await runtime({ items: [mobileHero([]), token("ally")] });
  await ready();
  plain.adjustSpeedCheckDash(1);
  await move(plain, 0, 3);
  assert.equal(env.snapshot.totalMeters, 9, "no Mobile: the web costs double with the Dash too");
});

test("Mobile: after a Dash the map's difficult terrain (Primal Blizzard) costs no extra either", async () => {
  const profile = await importBossActionHTML(readFileSync(new URL("fixtures/boss-actions/auril-phase-3.html", import.meta.url), "utf8"));
  const auril = token("auril");
  auril.metadata[META_KEY] = { attitude: "enemy", customAuras: bossProfileAuras(profile) };
  const hero = mobileHero([{ id: "talento-mobilita" }], 5);
  hero.metadata[META_KEY].conditions = { instances: [] };
  const api = await runtime({ items: [hero, token("ally"), auril] });
  await ready();
  api.adjustSpeedCheckDash(1);
  await move(api, 5, 8);
  assert.equal(env.snapshot.totalMeters, 4.5, "1 cell inside the blizzard + 2 outside, none at double cost");
});

test("R6b · il compagno si muove nel turno del Ranger, con Scatto proprio e senza usare metri del Ranger",async()=>{
  const pet=token("wolf",20);
  pet.metadata[META_KEY].conditions={instances:[{id:"bond",condition:"Compagno del Ranger",
    effectId:"ranger-signore-delle-bestie-compagno-del-ranger",sourceId:"hero",active:true}]};
  const api=await runtime({items:[token(),token("ally"),pet]});
  await ready();
  await move(api,20,24,{id:"wolf"});
  assert.equal(env.items[2].metadata[META_KEY].speedCheckMovement?.totalMeters,6);
  env.items[2].metadata[META_KEY].pcAttackState={turnActions:{turnKey:"1:0:hero",dashes:1}};
  await env.itemListener({items:clone(env.items),flags:{tracker:true},changedRecords:[]});
  api.setSpeedCheckMovementLimit(true);
  await move(api,24,32,{id:"wolf"});
  assert.equal(env.items[2].position.x,32);
  assert.equal(env.items[2].metadata[META_KEY].speedCheckMovement.totalMeters,18);
  await move(api,32,33,{id:"wolf"});
  assert.equal(env.items[2].position.x,32);
  assert.equal(env.snapshot.totalMeters,0);
  assert.equal(env.snapshot.speedMeters,9);
});

test("R7a · Imboscata al primo turno del Ranger, anche in prelettura. Nessun doppione con il comando del GM",async()=>{
  const hero=token();
  const id="ranger-cacciatore-delle-tenebre-imboscata-terrificante";
  hero.metadata[META_KEY].initiativeCard.diagnosticFeatures=[{id,name:"Imboscata Terrificante"}];
  const api=await runtime({items:[hero,token("ally")]});
  await ready();
  assert.equal(env.snapshot.speedMeters,12);
  await metadataEdit(meta=>{meta.conditions={instances:[{id:"dread",effectId:id,condition:"Imboscata Terrificante",
    mechanics:{movement:{addMeters:3}}}]};});
  assert.equal(env.snapshot.speedMeters,12);
  await metadataEdit(meta=>{meta.conditions={instances:[]};});
  assert.equal(env.snapshot.speedMeters,12);
  const next={...turn,round:2};
  api.prewarmSpeedCheckTurn(next);
  env.turn=next;
  api.syncSpeedCheckTurn(next);
  await until(()=>env.snapshot?.speedMeters===9);
});

test("R8e · Passo Etereo ignora il terreno, paga due volte la quota e non concede volo permanente", async () => {
  const hero = mobileHero([]);
  hero.metadata[META_KEY].conditions.instances.push({
    active: true, id: "step", effectId: "ranger-viandante-dell-orizzonte-passo-etereo", condition: "Forma Eterea",
  });
  const api = await runtime({ items: [hero, token("ally")] });
  await ready();
  await move(api, 0, 1);
  assert.equal(env.snapshot.totalMeters, 1.5);
  await metadataEdit(meta => { meta.elevation = 1.5; });
  await api.queueSpeedCheckMovements([]);
  assert.equal(env.snapshot.totalMeters, 4.5);
  await metadataEdit(meta => { meta.conditions.instances.pop(); });
  await move(api, 1, 2);
  assert.equal(env.snapshot.totalMeters, 7.5);
  await metadataEdit(meta => { meta.elevation = 0; });
  await api.queueSpeedCheckMovements([]);
  assert.equal(env.snapshot.totalMeters, 7.5);
});
