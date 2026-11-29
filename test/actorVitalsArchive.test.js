import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { createVersionedIndexedDB } from "../test-support/fakeVersionedIndexedDb.js";
import { createArchiveServerReference } from "../test-support/archiveServerReference.js";

// Archivio degli attori (docs/PIANO_ARCHIVIO_ATTORI.md), lotto A4: the hit points go through the room's working archive
// (the `vitals` section), and between the GM's two computers through the archive server.
mock.module("@owlbear-rodeo/sdk", {
  exports: { default: {
    onReady: () => {},
    room: { id: "", getMetadata: async () => ({}), setMetadata: async () => {} },
    notification: { show: async () => {} },
    scene: { items: { getItems: async () => [], onChange: () => () => {}, updateItems: async () => {} } },
  } },
});

const { ACTOR_ARCHIVE_FLAG_KEY, createActorArchiveStore, notifyActorArchiveDirty } = await import("../src/actorArchiveStore.js");
const { withServerActorArchiveSection } = await import("../src/actorArchiveCore.js");
const { createActorArchiveSync } = await import("../src/actorArchiveSync.js");
const {
  actorVitalsArchiveAccepts,
  actorVitalsArchivePrefersLocal,
  actorVitalsArchiveWrites,
  actorVitalsRegistryFromArchive,
} = await import("../src/actorVitalsArchiveCore.js");
const {
  ACTOR_ARCHIVE_VITALS_QUIET_MS,
  actorArchiveConflictNotice,
  actorArchivePrefersLocal,
  mountActorArchiveSync,
} = await import("../src/actorArchiveSyncRuntime.js");
const { ACTOR_ARCHIVE_SERVER_KEY } = await import("../src/actorArchiveConfig.js");
const { ACTOR_VITALS_LOCAL_KEY, ACTOR_VITALS_ROOM_KEY, createActorVitalsArchive, createActorVitalsStore } =
  await import("../src/actorVitalsStore.js");

const ROOM = "stanza-1";
const KEY = "chiave-di-prova-lunga-almeno-trentadue-caratteri";
const SERVER = { url: "https://archivio.test/archivio.php", key: KEY };
const META = "com.thebigpicture.initiative/meta";
const vitals = (hp, hpMax, updatedAt, revision = 1) => ({ hp, hpMax, updatedAt, revision });
const registry = (actors) => ({ schemaVersion: 1, actors });
const actorRecord = (id, value, kind = "actor") => ({ kind, id, sections: { vitals: { rev: 1, at: 1, value } } });

class Storage {
  constructor(values = {}) { this.values = new Map(Object.entries(values)); }
  getItem(key) { return this.values.get(key) ?? null; }
  setItem(key, value) { this.values.set(key, String(value)); }
  removeItem(key) { this.values.delete(key); }
}

function token(id, actorProfileId, hp, hpMax) {
  return { id, layer: "CHARACTER", metadata: { [META]: { actorProfileId, hp, hpMax } } };
}

// The GM's background on one computer: the store of hit points with the working archive switched on (or not).
function harness({ items = [], room = {}, local = null, enabled = true, now = () => 1000, wrapStore = (store) => store } = {}) {
  let metadata = structuredClone(room);
  let sceneItems = items;
  const indexedDB = createVersionedIndexedDB();
  const archiveStore = createActorArchiveStore({ indexedDB });
  const counters = { opened: 0, dirty: 0, failures: [] };
  const storage = new Storage(local ? { [ACTOR_VITALS_LOCAL_KEY]: JSON.stringify(local) } : {});
  const archive = createActorVitalsArchive({
    enabled: () => enabled,
    getRoomId: () => ROOM,
    createStore: () => { counters.opened += 1; return wrapStore(archiveStore); },
    notifyDirty: () => { counters.dirty += 1; },
    notifyFailure: (message) => { counters.failures.push(message); },
    logger: null,
  });
  const store = createActorVitalsStore({
    api: {
      getMetadata: async () => structuredClone(metadata),
      setMetadata: async (update) => { metadata = { ...metadata, ...structuredClone(update) }; },
    },
    itemsApi: {
      getItems: async () => sceneItems,
      updateItems: async (ids, updater) => updater(sceneItems.filter((item) => ids.includes(item.id))),
    },
    storage,
    now,
    getSceneEpoch: () => 1,
    isSceneEpochCurrent: () => true,
    subscribeItems: () => () => {},
    subscribeEpoch: () => () => {},
    logger: null,
    archive,
  });
  return {
    store,
    archiveStore,
    counters,
    storage,
    room: () => metadata[ACTOR_VITALS_ROOM_KEY],
    local: () => JSON.parse(storage.getItem(ACTOR_VITALS_LOCAL_KEY) || "{}"),
    archived: async (id) => (await archiveStore.get(ROOM, "actor", id))?.sections.vitals || null,
    setItems: (next) => { sceneItems = next; },
  };
}

test("A4 traduttore: dall'archivio al registro dei PF, record assente compreso", () => {
  const result = actorVitalsRegistryFromArchive([
    actorRecord("actor-a", vitals(12, 27, 20)),
    actorRecord("actor-b", { hpState: "absent", updatedAt: 30, revision: 2 }),
    actorRecord("actor-c", { hp: "niente" }),
    actorRecord("asset:x", vitals(1, 1, 1), "card-key"),
    { kind: "actor", id: "actor-d", sections: { card: { rev: 1, at: 1, value: {} } } },
  ]);
  assert.deepEqual(result, registry({
    "actor-a": vitals(12, 27, 20),
    "actor-b": { hpState: "absent", updatedAt: 30, revision: 2 },
  }));
});

test("A4 traduttore: si scrivono i record cambiati e quelli della stanza che l'archivio non ha", () => {
  const previous = registry({ "actor-a": vitals(10, 10, 1), "actor-room": vitals(5, 8, 2), "actor-other": vitals(3, 3, 3) });
  const next = registry({ ...previous.actors, "actor-a": vitals(4, 10, 9, 2) });
  const writes = actorVitalsArchiveWrites(previous, next, {
    archiveRegistry: registry({ "actor-a": vitals(10, 10, 1) }),
    roomRegistry: registry({ "actor-a": vitals(10, 10, 1), "actor-room": vitals(5, 8, 2) }),
  });
  // actor-other is only in the old local copy (another campaign): it stays out.
  assert.deepEqual(writes, [
    { id: "actor-a", value: vitals(4, 10, 9, 2) },
    { id: "actor-room", value: vitals(5, 8, 2) },
  ]);
  assert.deepEqual(actorVitalsArchiveWrites(next, next, { archiveRegistry: next, roomRegistry: next }), [], "nothing new");
});

test("A4 traduttore: l'archivio non torna a PF più vecchi, e nel conflitto vince il valore più recente (F2)", () => {
  assert.equal(actorVitalsArchiveAccepts(null, vitals(4, 10, 9)), true);
  assert.equal(actorVitalsArchiveAccepts(vitals(4, 10, 9), vitals(6, 10, 5)), false, "older than the archive's");
  assert.equal(actorVitalsArchiveAccepts(vitals(4, 10, 9), vitals(6, 10, 12)), true);
  assert.equal(actorVitalsArchiveAccepts(vitals(4, 10, 9), { hp: "x" }), false);
  assert.equal(actorVitalsArchivePrefersLocal("vitals", vitals(4, 10, 300), vitals(6, 10, 200)), true);
  assert.equal(actorVitalsArchivePrefersLocal("vitals", vitals(4, 10, 100), vitals(6, 10, 200)), false);
  assert.equal(actorVitalsArchivePrefersLocal("state", vitals(4, 10, 300), vitals(6, 10, 200)), false, "E4 for the play state");
  assert.equal(actorArchivePrefersLocal("vitals", vitals(4, 10, 300), vitals(6, 10, 200)), true);
  assert.equal(actorArchivePrefersLocal("card", { entry: { updatedAt: 3 } }, { entry: { updatedAt: 2 } }), true, "the cards' rule stays");
});

// A7a of docs/PIANO_ARCHIVIO_ATTORI.md (29/11): with the archive read, the old local copy, shared by every room, is not
// written any more.
test("A4: un colpo scrive la sezione dei PF e la stanza, senza i PF delle altre stanze; la vecchia copia non più (A7a)", async () => {
  const { store, counters, room, local, archived } = harness({
    room: { [ACTOR_VITALS_ROOM_KEY]: registry({ "actor-a": vitals(10, 10, 1), "actor-room": vitals(5, 8, 2) }) },
    local: registry({ "actor-other": vitals(3, 3, 3) }),
  });
  await store.saveCanonicalHP("actor-a", 4, 10, { sceneEpoch: 1 });
  assert.deepEqual(await archived("actor-a").then((section) => [section.value.hp, section.dirty]), [4, true]);
  assert.equal((await archived("actor-room")).value.hp, 5, "the Room's actor comes in");
  assert.equal(await archived("actor-other"), null, "another room's stays out");
  assert.equal(room().actors["actor-a"].hp, 4, "the Room is written as before");
  assert.equal(local().actors["actor-a"], undefined, "A7a: the old local copy is not written any more");
  assert.equal(counters.dirty, 1);
  // The same hit points again write nothing anywhere.
  await store.saveCanonicalHP("actor-a", 4, 10, { sceneEpoch: 1 });
  assert.equal(counters.dirty, 1);
});

test("A4: un personaggio che è solo nell'archivio torna sul token all'apertura della scena", async () => {
  const item = token("token-b", "actor-a", 3, 27);
  const { store, archiveStore } = harness({ items: [item] });
  await archiveStore.update(ROOM, "actor", "actor-a", (record) => withServerActorArchiveSection(record, "vitals",
    { rev: 4, at: 50, value: vitals(12, 27, 50) }).record);
  await store.reconcileCurrentScene(1);
  assert.deepEqual([item.metadata[META].hp, item.metadata[META].hpMax], [12, 27]);
});

test("A4: PF arrivati dal server riallineano il token, ma non un token colpito dopo", async () => {
  const item = token("token-a", "actor-a", 10, 10);
  let clock = 1000;
  const { store, archiveStore } = harness({ items: [item], now: () => clock });
  await store.reconcileCurrentScene(1);
  const pulled = (hp, updatedAt, rev) => archiveStore.update(ROOM, "actor", "actor-a", (record) =>
    withServerActorArchiveSection(record, "vitals", { rev, at: updatedAt, value: vitals(hp, 10, updatedAt, rev) }).record);

  await pulled(6, 2000, 2);
  await store.realignActors(["actor-a"], 1);
  assert.equal(item.metadata[META].hp, 6, "the other computer's hit points reach the token");

  // A hit here, then older hit points from the server: the hit stays.
  item.metadata[META].hp = 2;
  clock = 5000;
  await store.saveCanonicalHP("actor-a", 2, 10, { sceneEpoch: 1 });
  await pulled(9, 3000, 3);
  await store.realignActors(["actor-a"], 1);
  assert.equal(item.metadata[META].hp, 2);
  assert.equal(await store.realignActors(["actor-nessuno"], 1).then(() => item.metadata[META].hp), 2, "no token: nothing");
});

test("A4: con l'interruttore spento l'archivio non viene nemmeno aperto", async () => {
  const item = token("token-a", "actor-a", 3, 10);
  const { store, counters, room } = harness({ items: [item], enabled: false,
    room: { [ACTOR_VITALS_ROOM_KEY]: registry({ "actor-a": vitals(8, 10, 5) }) } });
  await store.reconcileCurrentScene(1);
  assert.equal(item.metadata[META].hp, 8, "the Room's hit points, as before");
  await store.saveCanonicalHP("actor-a", 4, 10, { sceneEpoch: 1 });
  assert.equal(room().actors["actor-a"].hp, 4);
  assert.deepEqual([counters.opened, counters.dirty], [0, 0]);
});

test("A4: un archivio che non si legge lascia i PF come oggi, con un avviso solo", async () => {
  const { store, counters, room } = harness({ wrapStore: (archiveStore) => ({ ...archiveStore,
    list: async () => { throw new Error("rotto"); } }) });
  await store.saveCanonicalHP("actor-a", 4, 10, { sceneEpoch: 1 });
  await store.saveCanonicalHP("actor-a", 3, 10, { sceneEpoch: 1 });
  assert.equal(room().actors["actor-a"].hp, 3);
  assert.equal(counters.failures.length, 1);
  assert.match(counters.failures[0], /Archivio dei PF non disponibile/);
});

// The two computers and the server, as in test/actorArchiveSync.test.js.
function computer(server) {
  const store = createActorArchiveStore({ indexedDB: createVersionedIndexedDB() });
  const sync = createActorArchiveSync({ store, fetch: server.fetch, preferLocal: actorArchivePrefersLocal });
  const archive = createActorVitalsArchive({ enabled: () => true, getRoomId: () => ROOM, createStore: () => store,
    notifyDirty: () => {}, notifyFailure: () => {}, logger: null });
  return {
    store,
    sync: () => sync.sync(ROOM, SERVER),
    hit: (value) => store.writeSection(ROOM, "actor", "actor-a", "vitals", value, { name: "Brina" }),
    read: async () => (await archive.read()).actors["actor-a"],
  };
}

test("A4: i PF salgono e scendono; nel conflitto resta il valore più recente e si avvisa solo quando perde quello locale", async () => {
  const server = createArchiveServerReference({ key: KEY });
  const workstation = computer(server);
  const laptop = computer(server);
  await workstation.hit(vitals(20, 27, 100));
  assert.equal((await workstation.sync()).pushed, 1);
  const pulled = await laptop.sync();
  assert.deepEqual(pulled.pulledSections, [{ kind: "actor", id: "actor-a", name: "Brina", section: "vitals" }]);
  assert.deepEqual(await laptop.read(), vitals(20, 27, 100));

  // The laptop writes offline; the workstation writes later and syncs first: the laptop's gives way, with a notice.
  await laptop.hit(vitals(15, 27, 200));
  await workstation.hit(vitals(10, 27, 300));
  await workstation.sync();
  const lost = await laptop.sync();
  assert.deepEqual(lost.conflicts.map((conflict) => conflict.section), ["vitals"]);
  assert.equal(actorArchiveConflictNotice(lost.conflicts), "Archivio: su un altro computer ci sono PF più recenti per Brina. Uso quelli.");
  assert.deepEqual(await laptop.read(), vitals(10, 27, 300));

  // Now the laptop's write is the newer one: it stays, goes up over the server's and reaches the workstation.
  await workstation.hit(vitals(8, 27, 400));
  await laptop.hit(vitals(5, 27, 500));
  await workstation.sync();
  const kept = await laptop.sync();
  assert.deepEqual([kept.conflicts.length, kept.pending], [0, 0]);
  await workstation.sync();
  assert.deepEqual(await workstation.read(), vitals(5, 27, 500));
});

test("A4 servizio: i PF partono dopo due secondi di quiete, una scheda non aspetta, e i PF arrivati riallineano i token", async () => {
  const server = createArchiveServerReference({ key: KEY });
  const other = computer(server);
  await other.hit(vitals(9, 27, 100));
  await other.sync();

  const values = new Map([[ACTOR_ARCHIVE_FLAG_KEY, "1"], [ACTOR_ARCHIVE_SERVER_KEY, JSON.stringify(SERVER)]]);
  const previousStorage = globalThis.localStorage;
  Object.defineProperty(globalThis, "localStorage", { configurable: true, writable: true,
    value: { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)), removeItem: (key) => values.delete(key) } });
  let clock = 10_000;
  const timers = [];
  const callbacks = [];
  const realigned = [];
  const settle = () => new Promise((resolve) => setTimeout(resolve, 30));
  const runtime = mountActorArchiveSync({
    obr: { room: { id: ROOM }, notification: { show: async () => {} } },
    store: createActorArchiveStore({ indexedDB: createVersionedIndexedDB() }),
    fetch: server.fetch,
    onVitalsPulled: async (ids) => { realigned.push(ids); },
    host: null,
    setTimer: (callback, delay) => { timers.push(delay); callbacks.push(callback); return timers.length; },
    clearTimer: () => {},
    now: () => clock,
  });
  const message = async (type) => {
    notifyActorArchiveDirty(type);
    await settle();
  };
  try {
    assert.deepEqual(timers, [0], "the start-up round");
    callbacks[0]();
    await settle();
    assert.deepEqual(realigned, [["actor-a"]], "hit points arrived: their tokens are realigned");

    timers.length = 0;
    await message("vitals");
    clock += 500;
    await message("vitals");
    assert.deepEqual(timers, [ACTOR_ARCHIVE_VITALS_QUIET_MS, ACTOR_ARCHIVE_VITALS_QUIET_MS], "every hit starts the quiet again");
    await message("dirty");
    await message("vitals");
    assert.deepEqual(timers.slice(2), [400], "a card does not wait, and a hit does not put it off");
  } finally {
    runtime.stop();
    Object.defineProperty(globalThis, "localStorage", { configurable: true, writable: true, value: previousStorage });
  }
});

// Room test of lot A6: tokens put in a new room before the import seeded the registry with the hit points their assets
// carried, dated the moment they appeared, and the import found them «newer». A seed is now dated the oldest possible.
test("A6 prova in stanza: i PF che un token porta in una stanza nuova cedono a quelli veri, dal file o dall'altro computer", async () => {
  const { importActorArchiveRoomFile } = await import("../src/actorArchivePanel.js");
  const { actorArchiveFileContent } = await import("../src/actorArchiveFileCore.js");
  const item = token("token-k", "actor-k", 35, 36);
  const { store, archiveStore, room, archived } = harness({ items: [item], now: () => 5_000 });
  await store.reconcileCurrentScene(1);
  assert.deepEqual(room().actors["actor-k"], vitals(35, 36, 1), "the token's hit points, dated the oldest possible");
  assert.equal((await archived("actor-k")).value.updatedAt, 1);

  const file = JSON.stringify(actorArchiveFileContent([
    { kind: "actor", id: "actor-k", name: "Karmakar", sections: { vitals: { rev: 3, at: 1, value: vitals(21, 36, 100, 97) } } },
  ], { roomId: "stanza-campagna", now: 6_000 }));
  const result = await importActorArchiveRoomFile({ store: archiveStore, roomId: ROOM, text: file, notifyDirty: () => {} });
  assert.deepEqual([result.actors, result.hpOnly, result.older], [0, 1, 0], "the file's hit points are taken (no card: hit points only)");
  await store.realignActors(["actor-k"], 1);
  assert.deepEqual([item.metadata[META].hp, item.metadata[META].hpMax], [21, 36]);

  // The same between the two computers: a stale token seeds on the laptop, the workstation has the real ones.
  const server = createArchiveServerReference({ key: KEY });
  const workstation = computer(server);
  await workstation.hit(vitals(21, 36, 100));
  await workstation.sync();
  const laptopItem = token("token-k2", "actor-a", 35, 36);
  const laptop = harness({ items: [laptopItem], now: () => 9_000 });
  await laptop.store.reconcileCurrentScene(1);
  const laptopSync = createActorArchiveSync({ store: laptop.archiveStore, fetch: server.fetch, preferLocal: actorArchivePrefersLocal });
  const summary = await laptopSync.sync(ROOM, SERVER);
  assert.equal(summary.pending, 0);
  await laptop.store.realignActors(["actor-a"], 1);
  assert.equal(laptopItem.metadata[META].hp, 21, "the real hit points of the other computer win over the stale token");
  assert.equal((await workstation.read()).hp, 21, "and the seed never reached the server over them");
});
