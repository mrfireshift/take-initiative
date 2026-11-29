import assert from "node:assert/strict";
import test from "node:test";
import { mock } from "node:test";
import { classifySceneItemChanges } from "../src/sceneItemChangeDispatcherCore.js";

const sdkStub = {
  onReady: () => {},
  room: { getMetadata: async () => ({}) },
  scene: {
    items: {
      getItems: async () => [],
      onChange: () => () => {},
      updateItems: async () => {},
    },
  },
};
mock.module("@owlbear-rodeo/sdk", {
  exports: { default: sdkStub },
});

const { createActorVitalsStore, ACTOR_VITALS_ROOM_KEY } =
  await import("../src/actorVitalsStore.js");

class Storage {
  constructor(value = null) {
    this.value = value;
    this.writes = 0;
  }

  getItem() {
    return this.value;
  }

  setItem(_key, value) {
    this.writes += 1;
    this.value = value;
  }
}

class RoomHarness {
  constructor(metadata = {}) {
    this.metadata = structuredClone(metadata);
    this.setCalls = [];
    this.pending = [];
    this.listeners = new Set();
  }

  api() {
    return {
      getMetadata: async () => structuredClone(this.metadata),
      setMetadata: (update) => new Promise((resolve) => {
        const operation = { update: structuredClone(update), resolve };
        this.pending.push(operation);
        this.setCalls.push(operation.update);
      }),
      onMetadataChange: (listener) => {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
      },
    };
  }

  commitNext() {
    const operation = this.pending.shift();
    if (!operation) throw new Error("no pending operation");
    this.metadata = { ...this.metadata, ...structuredClone(operation.update) };
    operation.resolve();
    for (const listener of this.listeners) listener(structuredClone(this.metadata));
  }

  emit(metadata = this.metadata) {
    this.metadata = structuredClone(metadata);
    for (const listener of this.listeners) listener(structuredClone(this.metadata));
  }
}

function alwaysCurrent() {
  return true;
}

async function flush() {
  await new Promise((resolve) => setImmediate(resolve));
  await Promise.resolve();
}

function actorToken(id, hp = 10, hpMax = 10, actorProfileId = "actor-a") {
  const actor = {
    id,
    layer: "CHARACTER",
    metadata: {
      "com.thebigpicture.initiative/meta": { actorProfileId },
    },
  };
  if (hp !== null) actor.metadata["com.thebigpicture.initiative/meta"].hp = hp;
  if (hpMax !== null) actor.metadata["com.thebigpicture.initiative/meta"].hpMax = hpMax;
  return actor;
}

function actorRegistry(hp = 10, hpMax = 10, updatedAt = 1, revision = 1) {
  return {
    [ACTOR_VITALS_ROOM_KEY]: {
      schemaVersion: 1,
      actors: { "actor-a": { hp, hpMax, updatedAt, revision } },
    },
  };
}

async function settleRoomTask(room, task) {
  await flush();
  if (room.pending.length) room.commitNext();
  return task;
}

async function createEventHarness({
  sceneItems,
  roomMetadata = actorRegistry(),
  storage = new Storage(),
  currentEpoch = () => 1,
  isCurrent = (epoch) => Number(epoch) === Number(currentEpoch()),
  api = null,
  logger = console,
} = {}) {
  const room = api ? null : new RoomHarness(roomMetadata);
  let items = sceneItems;
  let itemHandler = null;
  let updateCalls = 0;
  const store = createActorVitalsStore({
    api: api || room.api(),
    itemsApi: {
      getItems: async () => items,
      updateItems: async (ids, updater) => {
        updateCalls += 1;
        updater(items.filter((item) => ids.includes(item.id)));
      },
    },
    storage,
    getSceneEpoch: currentEpoch,
    isSceneEpochCurrent: isCurrent,
    subscribeItems: (handler) => {
      itemHandler = handler;
      return () => { itemHandler = null; };
    },
    subscribeEpoch: () => () => {},
    logger,
  });
  await store.start();
  return {
    room,
    store,
    getItems: () => items,
    setItems: (next) => { items = next; },
    dispatch: (event) => itemHandler(event),
    updateCalls: () => updateCalls,
  };
}

test("una lettura del registry non scrive metadata Room", async () => {
  const room = new RoomHarness({ [ACTOR_VITALS_ROOM_KEY]: { actors: {} } });
  const store = createActorVitalsStore({
    api: room.api(),
    storage: new Storage(),
    getSceneEpoch: () => 1,
    isSceneEpochCurrent: alwaysCurrent,
    subscribeItems: () => () => {},
    subscribeEpoch: () => () => {},
  });
  await store.read();
  assert.equal(room.setCalls.length, 0);
});

test("il writer key-scoped conserva metadata Room estranei", async () => {
  const room = new RoomHarness({ other: { keep: true } });
  const store = createActorVitalsStore({
    api: room.api(),
    storage: new Storage(),
    getSceneEpoch: () => 1,
    isSceneEpochCurrent: alwaysCurrent,
    subscribeItems: () => () => {},
    subscribeEpoch: () => () => {},
  });
  const write = store.write({ schemaVersion: 1, actors: {
    actor: { hp: 8, hpMax: 10, updatedAt: 1, revision: 1 },
  } }, { sceneEpoch: 1 });
  await flush();
  assert.deepEqual(Object.keys(room.setCalls[0]), [ACTOR_VITALS_ROOM_KEY]);
  room.commitNext();
  await write;
  assert.deepEqual(room.metadata.other, { keep: true });
});

test("la coda serializza aggiornamenti concorrenti e conserva entrambi", async () => {
  const room = new RoomHarness();
  const store = createActorVitalsStore({
    api: room.api(),
    storage: new Storage(),
    getSceneEpoch: () => 1,
    isSceneEpochCurrent: alwaysCurrent,
    subscribeItems: () => () => {},
    subscribeEpoch: () => () => {},
  });
  const first = store.saveCanonicalHP("actor-a", 4, 10, { sceneEpoch: 1 });
  const second = store.saveCanonicalHP("actor-b", 7, 12, { sceneEpoch: 1 });
  await flush();
  room.commitNext();
  await flush();
  room.commitNext();
  await Promise.all([first, second]);
  const snapshot = store.getSnapshot();
  assert.equal(snapshot.actors["actor-a"].hp, 4);
  assert.equal(snapshot.actors["actor-b"].hp, 7);
});

test("la hydration GM di una nuova scena ripristina HP da un record valido", async () => {
  const room = new RoomHarness({
    [ACTOR_VITALS_ROOM_KEY]: {
      schemaVersion: 1,
      actors: { "actor-a": { hp: 12, hpMax: 27, updatedAt: 20, revision: 4 } },
    },
  });
  const item = {
    id: "scene-b-token",
    name: "Aria cambiata",
    metadata: {
      "com.thebigpicture.initiative/meta": {
        actorProfileId: "actor-a",
        hp: 3,
        hpMax: 27,
      },
    },
  };
  const itemsApi = {
    getItems: async () => [item],
    updateItems: async (_ids, updater) => updater([item]),
  };
  const store = createActorVitalsStore({
    api: room.api(),
    itemsApi,
    storage: new Storage(),
    getSceneEpoch: () => 2,
    isSceneEpochCurrent: alwaysCurrent,
    subscribeItems: () => () => {},
    subscribeEpoch: () => () => {},
  });
  await store.reconcileCurrentScene(2);
  assert.equal(item.metadata["com.thebigpicture.initiative/meta"].hp, 12);
  assert.equal(item.metadata["com.thebigpicture.initiative/meta"].hpMax, 27);
});

test("un evento Room dopo la baseline aggiorna la cache ma non riscrive gli HP", async () => {
  const room = new RoomHarness({
    [ACTOR_VITALS_ROOM_KEY]: {
      schemaVersion: 1,
      actors: { "actor-a": { hp: 12, hpMax: 27, updatedAt: 20, revision: 4 } },
    },
  });
  const item = {
    id: "scene-token",
    metadata: {
      "com.thebigpicture.initiative/meta": {
        actorProfileId: "actor-a",
        hp: 12,
        hpMax: 27,
      },
    },
  };
  let updateCalls = 0;
  const store = createActorVitalsStore({
    api: room.api(),
    itemsApi: {
      getItems: async () => [item],
      updateItems: async () => { updateCalls += 1; },
    },
    storage: new Storage(),
    getSceneEpoch: () => 1,
    isSceneEpochCurrent: alwaysCurrent,
    subscribeItems: () => () => {},
    subscribeEpoch: () => () => {},
  });
  await store.start();
  item.metadata["com.thebigpicture.initiative/meta"].hp = 5;

  room.emit({
    [ACTOR_VITALS_ROOM_KEY]: {
      schemaVersion: 1,
      actors: { "actor-a": { hp: 7, hpMax: 27, updatedAt: 30, revision: 5 } },
    },
  });
  await flush();

  assert.equal(item.metadata["com.thebigpicture.initiative/meta"].hp, 5);
  assert.equal(store.getSnapshot().actors["actor-a"].hp, 7);
  assert.equal(updateCalls, 0);
  store.stop();
});

test("un evento Room di altro attore o metadata estranei non ripristina HP obsoleti", async () => {
  const room = new RoomHarness({
    [ACTOR_VITALS_ROOM_KEY]: {
      schemaVersion: 1,
      actors: { "actor-a": { hp: 12, hpMax: 27, updatedAt: 20, revision: 4 } },
    },
  });
  const item = {
    id: "scene-token",
    metadata: {
      "com.thebigpicture.initiative/meta": {
        actorProfileId: "actor-a",
        hp: 12,
        hpMax: 27,
      },
    },
  };
  let updateCalls = 0;
  const store = createActorVitalsStore({
    api: room.api(),
    itemsApi: {
      getItems: async () => [item],
      updateItems: async () => { updateCalls += 1; },
    },
    storage: new Storage(),
    getSceneEpoch: () => 1,
    isSceneEpochCurrent: alwaysCurrent,
    subscribeItems: () => () => {},
    subscribeEpoch: () => () => {},
  });
  await store.start();
  item.metadata["com.thebigpicture.initiative/meta"].hp = 5;

  room.emit({
    otherRoomState: { keep: true },
    [ACTOR_VITALS_ROOM_KEY]: {
      schemaVersion: 1,
      actors: {
        "actor-a": { hp: 12, hpMax: 27, updatedAt: 20, revision: 4 },
        "actor-b": { hp: 3, hpMax: 9, updatedAt: 31, revision: 1 },
      },
    },
  });
  await flush();

  assert.equal(item.metadata["com.thebigpicture.initiative/meta"].hp, 5);
  assert.equal(store.getSnapshot().actors["actor-b"].hp, 3);
  assert.equal(updateCalls, 0);
  store.stop();
});

test("una modifica token piÃ¹ recente dello snapshot di hydration vince", async () => {
  const room = new RoomHarness({
    [ACTOR_VITALS_ROOM_KEY]: {
      schemaVersion: 1,
      actors: { "actor-a": { hp: 12, hpMax: 27, updatedAt: 20, revision: 4 } },
    },
  });
  const item = {
    id: "scene-token",
    metadata: {
      "com.thebigpicture.initiative/meta": {
        actorProfileId: "actor-a",
        hp: 5,
        hpMax: 27,
      },
    },
  };
  let reads = 0;
  let updateCalls = 0;
  const store = createActorVitalsStore({
    api: room.api(),
    itemsApi: {
      getItems: async () => {
        reads += 1;
        if (reads === 2) item.metadata["com.thebigpicture.initiative/meta"].hp = 3;
        return [item];
      },
      updateItems: async () => { updateCalls += 1; },
    },
    storage: new Storage(),
    getSceneEpoch: () => 1,
    isSceneEpochCurrent: alwaysCurrent,
    subscribeItems: () => () => {},
    subscribeEpoch: () => () => {},
  });
  const hydration = store.reconcileCurrentScene(1);
  await flush();
  room.commitNext();
  await hydration;

  assert.equal(item.metadata["com.thebigpicture.initiative/meta"].hp, 3);
  assert.equal(store.getSnapshot().actors["actor-a"].hp, 3);
  assert.equal(updateCalls, 0);
});

test("un record actorVitals parziale non blocca l'inizializzazione canonica", async () => {
  const room = new RoomHarness({
    [ACTOR_VITALS_ROOM_KEY]: {
      schemaVersion: 1,
      actors: { "actor-a": { hp: 2, future: "keep" } },
    },
  });
  const item = {
    id: "scene-token",
    metadata: {
      "com.thebigpicture.initiative/meta": {
        actorProfileId: "actor-a",
        hp: 8,
        hpMax: 10,
      },
    },
  };
  const store = createActorVitalsStore({
    api: room.api(),
    itemsApi: {
      getItems: async () => [item],
      updateItems: async () => {},
    },
    storage: new Storage(),
    getSceneEpoch: () => 1,
    isSceneEpochCurrent: alwaysCurrent,
    subscribeItems: () => () => {},
    subscribeEpoch: () => () => {},
  });
  const reconcile = store.reconcileCurrentScene(1);
  await flush();
  room.commitNext();
  await reconcile;
  assert.equal(store.getSnapshot().actors["actor-a"].hp, 8);
  assert.equal(store.getSnapshot().actors["actor-a"].future, "keep");
});

test("il Player legge la cache ma non scrive nÃ© token nÃ© Room", async () => {
  const room = new RoomHarness({
    [ACTOR_VITALS_ROOM_KEY]: {
      schemaVersion: 1,
      actors: { "actor-a": { hp: 8, hpMax: 10, updatedAt: 1, revision: 1 } },
    },
  });
  let updateCalls = 0;
  const store = createActorVitalsStore({
    authority: "PLAYER",
    api: room.api(),
    itemsApi: {
      getItems: async () => [{
        id: "player-token",
        metadata: {
          "com.thebigpicture.initiative/meta": {
            actorProfileId: "actor-a",
            hp: 2,
            hpMax: 10,
          },
        },
      }],
      updateItems: async () => { updateCalls += 1; },
    },
    storage: new Storage(),
    getSceneEpoch: () => 1,
    isSceneEpochCurrent: alwaysCurrent,
    subscribeItems: () => () => {},
    subscribeEpoch: () => () => {},
  });

  await store.start();
  await store.saveCanonicalHP("actor-a", 2, 10, { sceneEpoch: 1 });
  await store.write({
    schemaVersion: 1,
    actors: { "actor-a": { hp: 2, hpMax: 10 } },
  }, { sceneEpoch: 1 });

  assert.equal(store.getState().authority, "PLAYER");
  assert.equal(store.getState().canWrite, false);
  assert.equal(updateCalls, 0);
  assert.equal(room.setCalls.length, 0);
  assert.equal(store.getSnapshot().actors["actor-a"].hp, 8);
  store.stop();
});

test("due token attivi con lo stesso actorProfileId usano il primario deterministico", async () => {
  const room = new RoomHarness();
  const first = {
    id: "a-token",
    metadata: { "com.thebigpicture.initiative/meta": { actorProfileId: "actor-a", hp: 5, hpMax: 10 } },
  };
  const second = {
    id: "b-token",
    metadata: { "com.thebigpicture.initiative/meta": { actorProfileId: "actor-a", hp: 9, hpMax: 10 } },
  };
  const itemsApi = {
    getItems: async () => [first, second],
    updateItems: async (_ids, updater) => updater([first, second]),
  };
  const store = createActorVitalsStore({
    api: room.api(),
    itemsApi,
    storage: new Storage(),
    getSceneEpoch: () => 1,
    isSceneEpochCurrent: alwaysCurrent,
    subscribeItems: () => () => {},
    subscribeEpoch: () => () => {},
  });
  const reconcile = store.reconcileSceneItems([second, first], 1);
  await flush();
  room.commitNext();
  await reconcile;
  assert.equal(store.getSnapshot().actors["actor-a"].hp, 5);
  assert.equal(second.metadata["com.thebigpicture.initiative/meta"].hp, 5);
});

test("il batch actor è invariabile per permutazioni di due o tre duplicati", async () => {
  async function persistedFor(order, hpById = { a: 7, b: 7, c: 7 }) {
    const baseline = [actorToken("a"), actorToken("b"), actorToken("c")];
    const harness = await createEventHarness({ sceneItems: baseline });
    const current = [
      actorToken("a", hpById.a),
      actorToken("b", hpById.b),
      actorToken("c", hpById.c),
    ];
    const byId = new Map(current.map((item) => [item.id, item]));
    harness.setItems(current);
    const task = harness.dispatch({
      sceneEpoch: 1,
      revision: 2,
      items: order.map((id) => byId.get(id)),
      allItems: [...current].reverse(),
      flags: { hpBars: true },
    });
    await settleRoomTask(harness.room, task);
    const hp = harness.store.getSnapshot().actors["actor-a"].hp;
    harness.store.stop();
    return hp;
  }

  assert.equal(await persistedFor(["a", "b"]), 7);
  assert.equal(await persistedFor(["b", "a"]), 7);
  assert.equal(await persistedFor(["c", "b", "a"]), 7);
  assert.equal(await persistedFor(["b", "a", "c"]), 7);
  assert.equal(await persistedFor(["c", "b", "a"], { a: 6, b: 9, c: 3 }), 6);
});

test("evento solo primario persiste; evento solo duplicato legge sempre il primario", async () => {
  const primaryHarness = await createEventHarness({
    sceneItems: [actorToken("a"), actorToken("b")],
  });
  let current = [actorToken("a", 7), actorToken("b", 7)];
  primaryHarness.setItems(current);
  await settleRoomTask(primaryHarness.room, primaryHarness.dispatch({
    sceneEpoch: 1,
    revision: 2,
    items: [current[0]],
    allItems: current,
    flags: { hpBars: true },
  }));
  assert.equal(primaryHarness.store.getSnapshot().actors["actor-a"].hp, 7);
  primaryHarness.store.stop();

  const duplicateHarness = await createEventHarness({
    sceneItems: [actorToken("a"), actorToken("b")],
  });
  current = [actorToken("a", 10), actorToken("b", 4)];
  duplicateHarness.setItems(current);
  await duplicateHarness.dispatch({
    sceneEpoch: 1,
    revision: 2,
    items: [current[1]],
    allItems: current,
    flags: { hpBars: true },
  });
  assert.equal(duplicateHarness.store.getSnapshot().actors["actor-a"].hp, 10);
  assert.equal(duplicateHarness.room.setCalls.length, 0);
  duplicateHarness.store.stop();
});

test("aggiunta e rimozione di duplicati mantengono il primario deterministico", async () => {
  const addedHarness = await createEventHarness({
    sceneItems: [actorToken("a", 8)],
    roomMetadata: actorRegistry(8),
  });
  let current = [actorToken("b", 3), actorToken("a", 8)];
  addedHarness.setItems(current);
  await addedHarness.dispatch({
    sceneEpoch: 1,
    revision: 2,
    items: [current[0]],
    allItems: current,
    flags: { added: true, hpBars: true },
  });
  assert.equal(current[0].metadata["com.thebigpicture.initiative/meta"].hp, 8);
  assert.equal(addedHarness.store.getSnapshot().actors["actor-a"].hp, 8);
  addedHarness.store.stop();

  const removedPrimary = actorToken("a", 5);
  const removalHarness = await createEventHarness({
    sceneItems: [removedPrimary, actorToken("b", 9)],
    roomMetadata: actorRegistry(5),
  });
  current = [actorToken("b", 9)];
  removalHarness.setItems(current);
  await settleRoomTask(removalHarness.room, removalHarness.dispatch({
    sceneEpoch: 1,
    revision: 2,
    items: [],
    removedItems: [removedPrimary],
    allItems: current,
    flags: { removed: true, hpBars: true },
  }));
  assert.equal(removalHarness.store.getSnapshot().actors["actor-a"].hp, 9);
  removalHarness.store.stop();
});

test("assenza esplicita del primario invalida e resta stabile al reconcile", async () => {
  const before = actorToken("a", 7);
  const harness = await createEventHarness({
    sceneItems: [before],
    roomMetadata: actorRegistry(7),
  });
  const after = actorToken("a", null, null);
  harness.setItems([after]);
  const event = classifySceneItemChanges([before], [after]);
  Object.assign(event, { sceneEpoch: 1, revision: 2 });
  await settleRoomTask(harness.room, harness.dispatch(event));

  const absentRecord = harness.store.getSnapshot().actors["actor-a"];
  assert.equal(absentRecord.hpState, "absent");
  assert.equal(absentRecord.revision, 2);
  assert.ok(absentRecord.updatedAt > 1);
  assert.equal(Object.hasOwn(absentRecord, "hp"), false);
  assert.equal(Object.hasOwn(absentRecord, "hpMax"), false);
  await harness.store.reconcileCurrentScene(1);
  assert.equal(Object.hasOwn(after.metadata["com.thebigpicture.initiative/meta"], "hp"), false);
  assert.equal(Object.hasOwn(after.metadata["com.thebigpicture.initiative/meta"], "hpMax"), false);
  assert.equal(harness.updateCalls(), 0);
  harness.store.stop();
});

test("un'assenza versionata rimuove HP obsoleti durante la hydration di un'altra scena", async () => {
  const stale = actorToken("new-scene", 7, 10);
  const harness = await createEventHarness({
    sceneItems: [stale],
    roomMetadata: {
      [ACTOR_VITALS_ROOM_KEY]: {
        schemaVersion: 1,
        actors: {
          "actor-a": { hpState: "absent", updatedAt: 20, revision: 4 },
        },
      },
    },
  });
  assert.equal(Object.hasOwn(stale.metadata["com.thebigpicture.initiative/meta"], "hp"), false);
  assert.equal(Object.hasOwn(stale.metadata["com.thebigpicture.initiative/meta"], "hpMax"), false);
  assert.equal(harness.updateCalls(), 1);
  assert.equal(harness.store.getSnapshot().actors["actor-a"].hpState, "absent");
  assert.equal(harness.room.setCalls.length, 0);
  harness.store.stop();
});

test("la memoria inter-scena valida idrata HP mancanti e zero resta assegnabile", async () => {
  const missing = actorToken("new-scene", null, null);
  const harness = await createEventHarness({
    sceneItems: [missing],
    roomMetadata: actorRegistry(6, 10, 5, 3),
  });
  assert.equal(missing.metadata["com.thebigpicture.initiative/meta"].hp, 6);
  assert.equal(missing.metadata["com.thebigpicture.initiative/meta"].hpMax, 10);

  const before = structuredClone(missing);
  const zero = actorToken("new-scene", 0, 10);
  harness.setItems([zero]);
  const event = classifySceneItemChanges([before], [zero]);
  Object.assign(event, { sceneEpoch: 1, revision: 4 });
  await settleRoomTask(harness.room, harness.dispatch(event));
  assert.equal(harness.store.getSnapshot().actors["actor-a"].hp, 0);
  harness.store.stop();
});

test("revision ed epoch stale non possono invalidare actorVitals", async () => {
  let epoch = 1;
  const before = actorToken("a", 7);
  const harness = await createEventHarness({
    sceneItems: [before],
    roomMetadata: actorRegistry(7),
    currentEpoch: () => epoch,
  });
  const newer = actorToken("a", 8);
  harness.setItems([newer]);
  await settleRoomTask(harness.room, harness.dispatch({
    ...classifySceneItemChanges([before], [newer]),
    sceneEpoch: 1,
    revision: 5,
  }));
  assert.equal(harness.store.getSnapshot().actors["actor-a"].hp, 8);

  const absent = actorToken("a", null, null);
  harness.setItems([absent]);
  await harness.dispatch({
    ...classifySceneItemChanges([newer], [absent]),
    sceneEpoch: 1,
    revision: 4,
  });
  assert.equal(harness.store.getSnapshot().actors["actor-a"].hp, 8);

  epoch = 2;
  await harness.dispatch({
    ...classifySceneItemChanges([newer], [absent]),
    sceneEpoch: 1,
    revision: 6,
  });
  await harness.store.reconcileSceneItems([absent], 1);
  assert.equal(harness.store.getSnapshot().actors["actor-a"].hp, 8);
  assert.equal(Object.hasOwn(absent.metadata["com.thebigpicture.initiative/meta"], "hp"), false);
  harness.store.stop();
});

test("fallback locale conserva l'invalidazione contro write Room fallita ed evento ritardato", async () => {
  const storage = new Storage();
  let listener = null;
  const oldRoom = actorRegistry(7, 10, 1, 1);
  const api = {
    getMetadata: async () => structuredClone(oldRoom),
    setMetadata: async () => { throw new Error("room-write-failed"); },
    onMetadataChange: (next) => { listener = next; return () => { listener = null; }; },
  };
  const before = actorToken("a", 7);
  const harness = await createEventHarness({
    sceneItems: [before],
    storage,
    api,
    logger: { warn() {} },
  });
  const absent = actorToken("a", null, null);
  harness.setItems([absent]);
  await harness.dispatch({
    ...classifySceneItemChanges([before], [absent]),
    sceneEpoch: 1,
    revision: 2,
  });
  assert.equal(harness.store.getSnapshot().actors["actor-a"].hpState, "absent");

  listener(structuredClone(oldRoom));
  assert.equal(harness.store.getSnapshot().actors["actor-a"].hpState, "absent");
  await harness.store.reconcileCurrentScene(1);
  assert.equal(Object.hasOwn(absent.metadata["com.thebigpicture.initiative/meta"], "hp"), false);
  harness.store.stop();
});

test("un token aggiunto dopo la baseline viene idratato una sola volta", async () => {
  const room = new RoomHarness({
    [ACTOR_VITALS_ROOM_KEY]: {
      schemaVersion: 1,
      actors: { "actor-a": { hp: 12, hpMax: 27, updatedAt: 20, revision: 4 } },
    },
  });
  const item = {
    id: "added-token",
    metadata: {
      "com.thebigpicture.initiative/meta": {
        actorProfileId: "actor-a",
        hp: 4,
        hpMax: 27,
      },
    },
  };
  let sceneItems = [];
  let itemHandler = null;
  let updateCalls = 0;
  const store = createActorVitalsStore({
    api: room.api(),
    itemsApi: {
      getItems: async () => sceneItems,
      updateItems: async (_ids, updater) => {
        updateCalls += 1;
        updater([item]);
      },
    },
    storage: new Storage(),
    getSceneEpoch: () => 1,
    isSceneEpochCurrent: alwaysCurrent,
    subscribeItems: (handler) => {
      itemHandler = handler;
      return () => { itemHandler = null; };
    },
    subscribeEpoch: () => () => {},
  });

  await store.start();
  sceneItems = [item];
  const addedEvent = {
    sceneEpoch: 1,
    revision: 1,
    items: [item],
    allItems: [item],
    flags: { added: true },
    domains: ["tracker"],
  };
  await itemHandler(addedEvent);
  await itemHandler(addedEvent);

  assert.equal(item.metadata["com.thebigpicture.initiative/meta"].hp, 12);
  assert.equal(updateCalls, 1);
  assert.equal(room.setCalls.length, 0);
  store.stop();
});

test("subscription Room riallinea il token e un evento riflesso non crea un loop", async () => {
  const room = new RoomHarness();
  const item = {
    id: "scene-token",
    metadata: {
      "com.thebigpicture.initiative/meta": {
        actorProfileId: "actor-a",
        hp: 4,
        hpMax: 10,
      },
    },
  };
  let itemHandler = null;
  let sceneItems = [];
  const itemsApi = {
    getItems: async () => sceneItems,
    updateItems: async (_ids, updater) => updater([item]),
  };
  const store = createActorVitalsStore({
    api: room.api(),
    itemsApi,
    storage: new Storage(),
    getSceneEpoch: () => 1,
    isSceneEpochCurrent: alwaysCurrent,
    subscribeItems: (handler) => {
      itemHandler = handler;
      return () => { itemHandler = null; };
    },
    subscribeEpoch: () => () => {},
  });
  await store.start();
  sceneItems = [item];

  const firstEvent = itemHandler({
    sceneEpoch: 1,
    revision: 1,
    items: [item],
    allItems: [item],
    flags: { hpBars: true },
    domains: ["hp"],
  });
  await flush();
  room.commitNext();
  await firstEvent;
  const writesAfterFirstHP = room.setCalls.length;

  await itemHandler({
    sceneEpoch: 1,
    revision: 2,
    items: [item],
    allItems: [item],
    flags: { hpBars: true },
    domains: ["hp"],
  });
  await flush();
  assert.equal(room.setCalls.length, writesAfterFirstHP);
  store.stop();
});

test("un evento di una scena precedente viene scartato dall'epoch guard", async () => {
  const room = new RoomHarness();
  let currentEpoch = 2;
  const store = createActorVitalsStore({
    api: room.api(),
    storage: new Storage(),
    getSceneEpoch: () => currentEpoch,
    isSceneEpochCurrent: (epoch) => Number(epoch) === currentEpoch,
    subscribeItems: () => () => {},
    subscribeEpoch: () => () => {},
  });
  await store.saveCanonicalHP("actor-old", 2, 10, { sceneEpoch: 1 });
  assert.equal(room.setCalls.length, 0);
  currentEpoch = 1;
  const save = store.saveCanonicalHP("actor-current", 8, 10, { sceneEpoch: 1 });
  await flush();
  room.commitNext();
  await save;
  assert.equal(store.getSnapshot().actors["actor-current"].hp, 8);
});

// Decision D1 of the bugfix pass: a monster's card (an imported stat block) that is not a PC's is never an ActorVitals
// actor, even when namesakes already share an actorProfileId.
const MONSTER_CARD = { monster: { source: "manual" } };
function monsterToken(id, hp, { attitude = "enemy", card = MONSTER_CARD } = {}) {
  const token = actorToken(id, hp, 7);
  Object.assign(token.metadata["com.thebigpicture.initiative/meta"], {
    attitude,
    ...(card ? { initiativeCard: card } : {}),
  });
  return token;
}

test("D1: i mostri omonimi con lo stesso actorProfileId tengono i propri PF al cambio scena e al collegamento", async () => {
  const sceneItems = [
    monsterToken("goblin-1", 7),
    monsterToken("goblin-2", 3),
    monsterToken("goblin-3", 0, { attitude: "neutral" }),
    monsterToken("wolf-ally", 5, { attitude: "ally" }),
  ];
  const harness = await createEventHarness({ sceneItems, roomMetadata: actorRegistry(0, 7) });
  await harness.store.reconcileCurrentScene(1);
  const hp = () => harness.getItems().map((item) => item.metadata["com.thebigpicture.initiative/meta"].hp);
  assert.deepEqual(hp(), [7, 3, 0, 5], "the record of actor-a writes none of them");

  const before = structuredClone(harness.getItems());
  const linked = [...before.map((item) => structuredClone(item)), monsterToken("goblin-4", 2)];
  harness.setItems(linked);
  await harness.dispatch({
    ...classifySceneItemChanges(before, linked),
    sceneEpoch: 1,
    revision: 2,
    allItems: linked,
    items: [linked[4]],
  });
  assert.equal(linked[4].metadata["com.thebigpicture.initiative/meta"].hp, 2, "an added namesake keeps its own");
  assert.equal(harness.updateCalls(), 0);
  assert.equal(harness.room.setCalls.length, 0, "no record is written for a monster");
  harness.store.stop();
});

test("D1: un PG con uno statblock e un boss nemico senza statblock vengono ancora idratati dal loro record", async () => {
  for (const token of [monsterToken("pc-1", 3, { attitude: "pc" }), monsterToken("boss-1", 3, { card: null })]) {
    const harness = await createEventHarness({ sceneItems: [token], roomMetadata: actorRegistry(6, 7) });
    await harness.store.reconcileCurrentScene(1);
    assert.equal(harness.getItems()[0].metadata["com.thebigpicture.initiative/meta"].hp, 6, token.id);
    harness.store.stop();
  }
});

// Lot L7 of the bugfix pass (HP-04): a restore from another scene wrote only hp and hpMax: Privo di sensi and the
// death save tally of the scene where the character was dying stayed.
test("L7: il ripristino tra scene sopra 0 PF chiude il conteggio dei TS contro la morte e riallinea Privo di sensi", async () => {
  const room = new RoomHarness(actorRegistry(12, 27));
  const item = actorToken("aria", 0, 27);
  Object.assign(item.metadata["com.thebigpicture.initiative/meta"], { attitude: "pc", deathSaves: { successes: 1, failures: 2 } });
  const reconciled = [];
  const store = createActorVitalsStore({
    api: room.api(),
    itemsApi: { getItems: async () => [item], updateItems: async (_ids, updater) => updater([item]) },
    storage: new Storage(),
    getSceneEpoch: () => 2,
    isSceneEpochCurrent: alwaysCurrent,
    subscribeItems: () => () => {},
    subscribeEpoch: () => () => {},
    reconcileZeroHP: async (ids, options) => { reconciled.push({ ids, sceneEpoch: options.sceneEpoch }); },
  });
  await store.reconcileCurrentScene(2);
  const meta = item.metadata["com.thebigpicture.initiative/meta"];
  assert.equal(meta.hp, 12);
  assert.equal(meta.deathSaves, undefined);
  assert.deepEqual(reconciled, [{ ids: ["aria"], sceneEpoch: 2 }]);
});

// Lot V1 of docs/STUDIO_VALORI_VECCHI_IN_STANZA.md (C1): a token dropped while the store is still restoring another one
// is already in the store's last list (a live read), but the event says it was not there before.
function raceHarness(actors, { logger = null } = {}) {
  const META = "com.thebigpicture.initiative/meta";
  let metadata = { [ACTOR_VITALS_ROOM_KEY]: { schemaVersion: 1, actors: structuredClone(actors) } };
  const scene = { items: [] };
  let handler = null;
  const store = createActorVitalsStore({
    api: {
      getMetadata: async () => structuredClone(metadata),
      setMetadata: async (update) => { metadata = { ...metadata, ...structuredClone(update) }; },
    },
    itemsApi: {
      getItems: async () => structuredClone(scene.items),
      updateItems: async (ids, updater) => updater(scene.items.filter((item) => ids.includes(item.id))),
    },
    storage: new Storage(),
    now: () => 5000,
    getSceneEpoch: () => 1,
    isSceneEpochCurrent: alwaysCurrent,
    subscribeItems: (listener) => { handler = listener; return () => {}; },
    subscribeEpoch: () => () => {},
    logger,
  });
  const token = (id, actorProfileId, hp, hpMax) => ({
    id, layer: "CHARACTER", metadata: { [META]: { actorProfileId, attitude: "pc", hp, hpMax } },
  });
  const addedEvent = (added) => ({
    sceneEpoch: 1,
    flags: { added: true },
    items: structuredClone(added),
    removedItems: [],
    allItems: structuredClone(scene.items),
    changedRecords: added.map((item) => ({ before: null, after: { id: item.id, item: structuredClone(item) } })),
  });
  return {
    store, scene, token, addedEvent,
    deliver: (event) => handler(event),
    hpOf: (id) => {
      const meta = scene.items.find((item) => item.id === id)?.metadata?.[META] || {};
      return `${meta.hp}/${meta.hpMax}`;
    },
    room: () => metadata[ACTOR_VITALS_ROOM_KEY]?.actors || {},
  };
}

test("V1: un token trascinato mentre il precedente si ripristina prende i PF del registro, non resta a 0/0", async () => {
  const h = raceHarness({
    "actor-a": { hp: 20, hpMax: 36, updatedAt: 1000, revision: 1 },
    "actor-b": { hp: 11, hpMax: 40, updatedAt: 1000, revision: 1 },
  });
  await h.store.start({ authority: "GM" });
  const a = h.token("a", "actor-a", 35, 36);
  h.scene.items.push(a);
  const eventA = h.addedEvent([a]);
  const b = h.token("b", "actor-b", 0, 0);
  h.scene.items.push(b);
  const eventB = h.addedEvent([b]);
  await h.deliver(eventA);
  await h.deliver(eventB);
  assert.equal(h.hpOf("a"), "20/36");
  assert.equal(h.hpOf("b"), "11/40");
  // A second event for B does not restore it twice.
  await h.deliver(eventB);
  assert.equal(h.hpOf("b"), "11/40");
});

test("V1: i PF vecchi dell'asset di un token trascinato durante la gara non battono il registro", async () => {
  const h = raceHarness({
    "actor-a": { hp: 20, hpMax: 36, updatedAt: 1000, revision: 1 },
    "actor-b": { hp: 11, hpMax: 40, updatedAt: 1000, revision: 1 },
  });
  await h.store.start({ authority: "GM" });
  const a = h.token("a", "actor-a", 35, 36);
  h.scene.items.push(a);
  const eventA = h.addedEvent([a]);
  const b = h.token("b", "actor-b", 40, 40);
  h.scene.items.push(b);
  const eventB = h.addedEvent([b]);
  await h.deliver(eventA);
  await h.deliver(eventB);
  assert.equal(h.hpOf("b"), "11/40");
  assert.equal(h.room()["actor-b"].hp, 11);
});

test("V0: una riga per ogni token agganciato comparso, con l'esito del ripristino", async () => {
  const lines = [];
  const h = raceHarness({ "actor-a": { hp: 20, hpMax: 36, updatedAt: 1000, revision: 1 } }, {
    logger: { info: (...args) => lines.push(args), warn: () => {} },
  });
  await h.store.start({ authority: "GM" });
  const a = h.token("a", "actor-a", 0, 0);
  a.name = "Karmakar";
  h.scene.items.push(a);
  await h.deliver(h.addedEvent([a]));
  await h.deliver(h.addedEvent([a]));
  const outcomes = lines.filter(([label]) => label === "[actorVitals] token comparsi").map(([, rows]) => rows);
  assert.deepEqual(outcomes, [
    [{ nome: "Karmakar", pfAllArrivo: "0/0", esito: "ripristinato" }],
    [{ nome: "Karmakar", pfAllArrivo: "20/36", esito: "già ripristinato" }],
  ]);
});

// Lots V2, N4 and V4 of docs/STUDIO_VALORI_VECCHI_IN_STANZA.md: a store whose room read can be held, whose item writes
// can fail or be crossed by another writer, and whose timers the test runs.
function waitingHarness(actors, { items = [], failUpdates = 0, crossOnce = null } = {}) {
  const META = "com.thebigpicture.initiative/meta";
  let metadata = { [ACTOR_VITALS_ROOM_KEY]: { schemaVersion: 1, actors: structuredClone(actors) } };
  const scene = { items: structuredClone(items) };
  let handler = null;
  let release = null;
  let gate = null;
  let failures = failUpdates;
  let cross = crossOnce;
  const timers = [];
  const store = createActorVitalsStore({
    api: {
      getMetadata: async () => {
        if (gate) await gate;
        return structuredClone(metadata);
      },
      setMetadata: async (update) => { metadata = { ...metadata, ...structuredClone(update) }; },
    },
    itemsApi: {
      getItems: async () => structuredClone(scene.items),
      updateItems: async (ids, updater) => {
        if (failures > 0) { failures -= 1; throw new Error("owlbear-refused"); }
        if (cross) { cross(scene.items); cross = null; }
        const drafts = structuredClone(scene.items.filter((item) => ids.includes(item.id)));
        updater(drafts);
        scene.items = scene.items.map((item) => drafts.find((draft) => draft.id === item.id) || item);
      },
    },
    storage: new Storage(),
    now: () => 5000,
    getSceneEpoch: () => 1,
    isSceneEpochCurrent: alwaysCurrent,
    subscribeItems: (listener) => { handler = listener; return () => {}; },
    subscribeEpoch: () => () => {},
    logger: null,
    setTimer: (fn) => { timers.push(fn); },
  });
  const token = (id, actorProfileId, hp, hpMax) => ({
    id, layer: "CHARACTER", metadata: { [META]: { actorProfileId, attitude: "pc", hp, hpMax } },
  });
  return {
    store, scene, token, timers,
    hold: () => { gate = new Promise((resolve) => { release = resolve; }); },
    release: () => { gate = null; release?.(); },
    deliver: (event) => handler(event),
    addedEvent: (added) => ({
      sceneEpoch: 1,
      flags: { added: true },
      items: structuredClone(added),
      removedItems: [],
      allItems: structuredClone(scene.items),
      changedRecords: added.map((item) => ({ before: null, after: { id: item.id, item: structuredClone(item) } })),
    }),
    changedEvent: (id) => {
      const item = scene.items.find((entry) => entry.id === id);
      return {
        sceneEpoch: 1,
        flags: {},
        items: structuredClone([item]),
        removedItems: [],
        allItems: structuredClone(scene.items),
        changedRecords: [{ before: { id, item: structuredClone(item) }, after: { id, item: structuredClone(item) } }],
      };
    },
    runTimer: async (until) => {
      timers.shift()();
      for (let turn = 0; turn < 100 && !until(); turn += 1) await new Promise((resolve) => setImmediate(resolve));
    },
    hpOf: (id) => {
      const meta = scene.items.find((item) => item.id === id)?.metadata?.[META] || {};
      return `${meta.hp}/${meta.hpMax}`;
    },
    room: () => metadata[ACTOR_VITALS_ROOM_KEY]?.actors || {},
  };
}

test("V2: un token trascinato mentre la scena fa il primo ripristino lo prende appena finisce, e i PF dell'asset non battono il registro", async () => {
  const h = waitingHarness({ "actor-b": { hp: 11, hpMax: 40, updatedAt: 1000, revision: 1 } });
  h.hold();
  const started = h.store.start({ authority: "GM" });
  const b = h.token("b", "actor-b", 40, 40);
  h.scene.items.push(b);
  await new Promise((resolve) => setImmediate(resolve));
  await h.deliver(h.addedEvent([b]));
  assert.equal(h.hpOf("b"), "40/40");
  assert.equal(h.room()["actor-b"].hp, 11, "the asset's hit points are not saved while it waits");
  h.release();
  await started;
  assert.equal(h.hpOf("b"), "11/40");
  assert.equal(h.room()["actor-b"].hp, 11);
});

test("V2: un primo ripristino della scena fallito si riprova una volta", async () => {
  const h = waitingHarness({ "actor-a": { hp: 20, hpMax: 36, updatedAt: 1000, revision: 1 } }, {
    failUpdates: 1,
  });
  h.scene.items.push(h.token("a", "actor-a", 35, 36));
  await assert.rejects(h.store.start({ authority: "GM" }));
  assert.equal(h.hpOf("a"), "35/36");
  assert.equal(h.timers.length, 1);
  await h.runTimer(() => h.hpOf("a") === "20/36");
  assert.equal(h.hpOf("a"), "20/36");
  // The scene is restored now: a token dropped later takes its hit points at once.
  const b = h.token("b", "actor-a", 0, 0);
  h.scene.items.push(b);
  await h.deliver(h.addedEvent([b]));
  assert.equal(h.hpOf("b"), "20/36");
});

test("N4: un token appena comparso cambiato tra piano e scrittura non salva i suoi PF e si ripristina di nuovo", async () => {
  const h = waitingHarness({ "actor-b": { hp: 11, hpMax: 40, updatedAt: 1000, revision: 1 } }, {
    // The memory by name writes its old hit points just before the store's write.
    crossOnce: (items) => {
      const meta = items.find((item) => item.id === "b").metadata["com.thebigpicture.initiative/meta"];
      meta.hp = 35;
      meta.hpMax = 36;
    },
  });
  await h.store.start({ authority: "GM" });
  const b = h.token("b", "actor-b", 0, 0);
  h.scene.items.push(b);
  await h.deliver(h.addedEvent([b]));
  assert.equal(h.hpOf("b"), "35/36");
  assert.equal(h.room()["actor-b"].hp, 11, "the crossing write is not saved as the newest");
  // Its change event comes while it waits: still not saved.
  await h.deliver(h.changedEvent("b"));
  assert.equal(h.room()["actor-b"].hp, 11);
  assert.equal(h.timers.length, 1);
  await h.runTimer(() => h.hpOf("b") === "11/40");
  assert.equal(h.hpOf("b"), "11/40");
  assert.equal(h.room()["actor-b"].hp, 11);
  // Restored: from now on its changes are saved as ever.
  h.scene.items.find((item) => item.id === "b").metadata["com.thebigpicture.initiative/meta"].hp = 7;
  await h.deliver(h.changedEvent("b"));
  assert.equal(h.room()["actor-b"].hp, 7);
});

test("V4: i PF salvati come seme hanno la data più vecchia possibile", async () => {
  const h = waitingHarness({});
  await h.store.start({ authority: "GM" });
  await h.store.saveCanonicalHP("actor-x", 35, 36, { force: true, seed: true });
  assert.deepEqual([h.room()["actor-x"].hp, h.room()["actor-x"].updatedAt], [35, 1]);
  await h.store.saveCanonicalHP("actor-y", 20, 36, { force: true });
  assert.equal(h.room()["actor-y"].updatedAt, 5000);
});

test("29/11: il ripristino dello stato riceve i PF del registro, per Aiuto che arriva dopo il ripristino dei PF", async () => {
  const calls = [];
  const items = [{ id: "t1", layer: "CHARACTER", metadata: { "com.thebigpicture.initiative/meta": { actorProfileId: "actor-ez", attitude: "ally", hp: 0, hpMax: 0 } } }];
  const store = createActorVitalsStore({
    api: { getMetadata: async () => ({ [ACTOR_VITALS_ROOM_KEY]: { schemaVersion: 1, actors: { "actor-ez": { hp: 87, hpMax: 82, updatedAt: 9, revision: 1 } } } }), setMetadata: async () => {} },
    itemsApi: { getItems: async () => structuredClone(items), updateItems: async (ids, updater) => updater(items.filter((item) => ids.includes(item.id))) },
    storage: new Storage(),
    getSceneEpoch: () => 1,
    isSceneEpochCurrent: alwaysCurrent,
    subscribeItems: () => () => {},
    subscribeEpoch: () => () => {},
    logger: null,
    setTimer: () => {},
    restoreState: async (ids, options) => { calls.push({ ids, vitals: options.vitals?.actors?.["actor-ez"] }); return []; },
  });
  await store.start({ authority: "GM" });
  assert.deepEqual(items[0].metadata["com.thebigpicture.initiative/meta"].hp, 82, "no Aid yet: cut to the maximum");
  assert.deepEqual(calls.map((call) => [call.ids, call.vitals?.hp, call.vitals?.hpMax]), [[["t1"], 87, 82]]);
});

// Lot Q3 of docs/STUDIO_VALORI_VECCHI_IN_STANZA.md (29/11): another page's write sent back a token's old metadata and
// wiped its identity; the memory by name wrote its hit points. When the token takes its identity again, it is restored
// again from the registry, and its hit points of the meantime are not saved as the newest.
test("Q3: un token che perde l'identità e la riprende viene ripristinato di nuovo", async () => {
  const META = "com.thebigpicture.initiative/meta";
  const h = waitingHarness({ "actor-b": { hp: 11, hpMax: 40, updatedAt: 1000, revision: 1 } });
  await h.store.start({ authority: "GM" });
  const b = h.token("b", "actor-b", 0, 0);
  h.scene.items.push(b);
  await h.deliver(h.addedEvent([b]));
  assert.equal(h.hpOf("b"), "11/40");
  const record = (before, after) => ({ sceneEpoch: 1, flags: {}, items: [structuredClone(after)], removedItems: [],
    allItems: structuredClone(h.scene.items), changedRecords: [{ before: { id: "b", item: structuredClone(before) }, after: { id: "b", item: structuredClone(after) } }] });
  // Lost: no identity, the memory by name's 35/36.
  const linked = structuredClone(h.scene.items[0]);
  const bare = structuredClone(linked);
  delete bare.metadata[META].actorProfileId;
  bare.metadata[META].hp = 35;
  bare.metadata[META].hpMax = 36;
  h.scene.items[0] = structuredClone(bare);
  await h.deliver(record(linked, bare));
  // Taken again (the tracker gives it back), still with 35/36 on the token.
  const relinked = structuredClone(bare);
  relinked.metadata[META].actorProfileId = "actor-b";
  h.scene.items[0] = structuredClone(relinked);
  await h.deliver(record(bare, relinked));
  assert.equal(h.hpOf("b"), "11/40");
  assert.equal(h.room()["actor-b"].hp, 11);
});

// Verifica dei ripristini (29/11): Vàlaxir, linked by the tracker at the entry, had no hit points two seconds later,
// while the registry held 44/44: another write on the token sent back its metadata read before the restore.
test("Verifica: un ripristino dei PF annullato da un'altra scrittura viene rifatto una volta", async () => {
  const META = "com.thebigpicture.initiative/meta";
  const h = waitingHarness({ "actor-v": { hp: 44, hpMax: 44, updatedAt: 1000, revision: 1 } });
  await h.store.start({ authority: "GM" });
  const bare = { id: "v", name: "Vàlaxir", layer: "CHARACTER", metadata: { [META]: { actorProfileId: "actor-v", attitude: "pc", inInitiative: true } } };
  h.scene.items.push(structuredClone(bare));
  await h.deliver(h.addedEvent([bare]));
  assert.equal(h.hpOf("v"), "44/44");
  assert.equal(h.timers.length, 1, "the check");
  // Another page sends back the token without hit points.
  h.scene.items[0] = structuredClone(bare);
  await h.runTimer(() => h.hpOf("v") === "44/44");
  assert.equal(h.hpOf("v"), "44/44");
  assert.equal(h.timers.length, 0, "not checked again");
  // A token changed by the GM after the restore is not touched by the check.
  const b = h.token("b", "actor-v", 10, 44);
  h.scene.items.push(b);
  await h.deliver(h.addedEvent([b]));
  h.scene.items.find((item) => item.id === "b").metadata[META].hp = 30;
  await h.runTimer(() => true);
  assert.equal(h.hpOf("b"), "30/44");
});

// Lot A7a of docs/PIANO_ARCHIVIO_ATTORI.md (G1): with the actor archive on, the old copy of the browser, shared by every
// room (P7), is neither read nor written: newer hit points written in another room no longer win in this one (C4).
test("A7a: con l'archivio acceso la vecchia copia del browser non vince e non si scrive; spento, come prima", async () => {
  const META = "com.thebigpicture.initiative/meta";
  const previousStorage = globalThis.localStorage;
  const run = async (archiveOn) => {
    globalThis.localStorage = { getItem: (key) => (archiveOn && key === "com.thebigpicture.initiative/actor-archive" ? "1" : null), setItem() {}, removeItem() {} };
    const local = new Storage(JSON.stringify({ schemaVersion: 1, actors: { "actor-a": { hp: 35, hpMax: 36, updatedAt: 2000, revision: 3 } } }));
    let metadata = { [ACTOR_VITALS_ROOM_KEY]: { schemaVersion: 1, actors: { "actor-a": { hp: 20, hpMax: 36, updatedAt: 1000, revision: 1 } } } };
    const items = [{ id: "t", layer: "CHARACTER", metadata: { [META]: { actorProfileId: "actor-a", hp: 20, hpMax: 36 } } }];
    const store = createActorVitalsStore({
      api: { getMetadata: async () => structuredClone(metadata), setMetadata: async (update) => { metadata = { ...metadata, ...structuredClone(update) }; } },
      itemsApi: { getItems: async () => structuredClone(items), updateItems: async (ids, updater) => updater(items.filter((item) => ids.includes(item.id))) },
      storage: local,
      archive: { read: async () => (archiveOn ? { schemaVersion: 1, actors: {} } : null), write: async () => {} },
      getSceneEpoch: () => 1,
      isSceneEpochCurrent: alwaysCurrent,
      subscribeItems: () => () => {},
      subscribeEpoch: () => () => {},
      logger: null,
      setTimer: () => {},
    });
    await store.start({ authority: "GM" });
    await store.saveCanonicalHP("actor-a", 18, 36, { force: true });
    return { hp: `${items[0].metadata[META].hp}/${items[0].metadata[META].hpMax}`, localWrites: local.writes };
  };
  try {
    assert.deepEqual(await run(true), { hp: "20/36", localWrites: 0 });
    const off = await run(false);
    assert.equal(off.hp, "35/36", "archive off: the old copy's newer value still wins, as before");
    assert.ok(off.localWrites > 0);
  } finally {
    globalThis.localStorage = previousStorage;
  }
});

// Lot A7c of docs/PIANO_ARCHIVIO_ATTORI.md (H1-H5): with the archive on and a server set, the room's copy of the hit
// points is no longer written (they go through the archive and the server); without, as before.
test("A7c: con archivio e server la copia dei PF nella stanza non si scrive; senza, come prima", async () => {
  const { actorArchiveServerSyncOn, roomCardsBudgetBytes, ROOM_CARDS_BUDGET_WITH_SERVER_BYTES } = await import("../src/actorArchiveConfig.js");
  assert.equal(actorArchiveServerSyncOn({ enabled: () => true, server: () => ({ url: "https://x" }) }), true);
  assert.equal(actorArchiveServerSyncOn({ enabled: () => true, server: () => null }), false);
  assert.equal(actorArchiveServerSyncOn({ enabled: () => false, server: () => ({ url: "https://x" }) }), false);
  assert.equal(roomCardsBudgetBytes(true), ROOM_CARDS_BUDGET_WITH_SERVER_BYTES);
  assert.equal(roomCardsBudgetBytes(false), undefined);
  const run = async (retired) => {
    let roomWrites = 0;
    const archived = [];
    const actors = {};
    const store = createActorVitalsStore({
      api: { getMetadata: async () => ({}), setMetadata: async () => { roomWrites += 1; } },
      itemsApi: { getItems: async () => [], updateItems: async () => {} },
      storage: new Storage(),
      archive: {
        read: async () => ({ schemaVersion: 1, actors: structuredClone(actors) }),
        write: async (writes) => { archived.push(...writes); for (const write of writes) actors[write.id] = write.value; },
      },
      getSceneEpoch: () => 1,
      isSceneEpochCurrent: alwaysCurrent,
      subscribeItems: () => () => {},
      subscribeEpoch: () => () => {},
      logger: null,
      setTimer: () => {},
      roomCopyRetired: () => retired,
    });
    await store.start({ authority: "GM" });
    await store.saveCanonicalHP("actor-a", 18, 36, { force: true });
    return { roomWrites, archived: archived.length, read: (await store.read()).actors["actor-a"]?.hp };
  };
  assert.deepEqual(await run(true), { roomWrites: 0, archived: 1, read: 18 });
  const off = await run(false);
  assert.ok(off.roomWrites > 0);
});
