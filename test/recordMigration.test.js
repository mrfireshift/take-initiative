// L1b-3 of the VTT (docs/PIANO_FASE_5.md, F5-D6 and F5-D13–F5-D15 (a)): the records the browser of the VTT already
// has go to the server once per browser: this campaign's of the campaign's databases, all of the library's; what the
// server has stays, but an actor's newer section; the browser keeps its copy.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRecordDatabase } from "../src/platform/vtt/recordDatabase.js";
import { moveBrowserRecords, recordDatabasePlace, recordsMovedKey } from "../src/platform/vtt/recordMigration.js";
import { createMemoryStub } from "../test-support/memoryRecordDatabase.js";

const ID = "com.thebigpicture.initiative";
const COMBAT_LOG = `${ID}.combat-log`;
const HISTORY = `${ID}.history-store`;
const ACTORS = `${ID}.actor-archive`;
const BOOKS = `${ID}.fivetools-archive`;

function result(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function open(database, name, version, upgrade = () => {}) {
  const request = database.open(name, version);
  request.onupgradeneeded = (event) => upgrade(request.result, event);
  return result(request);
}

async function fill(database, name, version, upgrade, records) {
  const db = await open(database, name, version, upgrade);
  const tx = db.transaction(Object.keys(records), "readwrite");
  const done = new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onabort = () => reject(tx.error); });
  for (const [store, list] of Object.entries(records)) for (const record of list) tx.objectStore(store).put(record);
  await done;
  db.close();
}

async function all(database, name, store, index, query) {
  const db = await open(database, name);
  const source = db.transaction(store).objectStore(store);
  return result(index ? source.index(index).getAll(query) : source.getAll());
}

function storage() {
  const values = new Map();
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)), values };
}

const card = (updatedAt, name) => ({ value: { entry: { name, updatedAt }, keys: [] } });

// The browser of the VTT: its own IndexedDB, as Take Initiative made it before L1b.
async function browserWithRecords() {
  const browser = createRecordDatabase(createMemoryStub());
  await fill(browser, COMBAT_LOG, 3, (db) => {
    db.createObjectStore("sessions", { keyPath: "id" });
    const events = db.createObjectStore("events", { keyPath: "id" });
    events.createIndex("sessionId", "sessionId");
    events.createIndex("sessionSequence", ["sessionId", "sequence"]);
  }, {
    sessions: [{ id: "s-a", roomId: "room-a", name: "Alfa" }, { id: "s-b", roomId: "room-b", name: "Beta" }],
    events: [{ id: "e1", sessionId: "s-a", sequence: 1 }, { id: "e2", sessionId: "s-a", sequence: 2 }, { id: "e3", sessionId: "s-b", sequence: 1 }],
  });
  await fill(browser, HISTORY, 2, (db) => {
    db.createObjectStore("historyStores", { keyPath: "storeId" });
    db.createObjectStore("recoveryStores", { keyPath: "scopeId" });
  }, {
    historyStores: [{ storeId: "scene-a", roomId: "room-a", rev: 4 }, { storeId: "scene-b", roomId: "room-b", rev: 1 }],
    recoveryStores: [{ scopeId: "scene-a", roomId: "room-a", records: [] }],
  });
  await fill(browser, ACTORS, 2, (db) => {
    db.createObjectStore("records", { keyPath: "key" }).createIndex("roomId", "roomId");
    db.createObjectStore("rooms", { keyPath: "roomId" });
  }, {
    records: [
      { key: "room-a|actor|x", roomId: "room-a", kind: "actor", id: "x", sections: { card: card(200, "x nuovo") } },
      { key: "room-a|actor|y", roomId: "room-a", kind: "actor", id: "y", sections: { card: card(200, "y vecchio") } },
      { key: "room-b|actor|z", roomId: "room-b", kind: "actor", id: "z", sections: { card: card(200, "z") } },
    ],
    rooms: [{ roomId: "room-a", since: 7 }, { roomId: "room-b", since: 1 }],
  });
  await fill(browser, BOOKS, 1, (db) => {
    db.createObjectStore("bookInfo", { keyPath: "key" });
    db.createObjectStore("bookData", { keyPath: "key" });
  }, { bookInfo: [{ key: "MM", title: "Mostri" }], bookData: [{ key: "MM", data: { monsters: 3 } }] });
  return browser;
}

function server(memory, browser, local, roomId = "room-a") {
  return createRecordDatabase(memory, {
    placeOf: recordDatabasePlace,
    prepare: (name, archive) => moveBrowserRecords({ name, archive, roomId, indexedDB: browser, storage: local }),
  });
}

test("L1b-3: the campaign's databases bring this campaign's records, the library's all, with their stores and indexes", async () => {
  const browser = await browserWithRecords();
  const memory = createMemoryStub();
  const local = storage();
  const database = server(memory, browser, local);
  assert.deepEqual((await all(database, COMBAT_LOG, "sessions")).map((session) => session.id), ["s-a"]);
  assert.deepEqual((await all(database, COMBAT_LOG, "events", "sessionSequence", { lower: ["s-a", 2], upper: ["s-a", 9] })).map((event) => event.id), ["e2"]);
  assert.deepEqual((await all(database, HISTORY, "historyStores")).map((store) => store.storeId), ["scene-a"]);
  assert.deepEqual((await all(database, HISTORY, "recoveryStores")).map((store) => store.scopeId), ["scene-a"]);
  assert.deepEqual((await all(database, ACTORS, "records")).map((record) => record.id), ["x", "y"]);
  assert.deepEqual(await all(database, ACTORS, "rooms"), [{ roomId: "room-a", since: 7 }]);
  assert.deepEqual(await all(database, BOOKS, "bookData"), [{ key: "MM", data: { monsters: 3 } }]);
  // The places, and the version of each database kept.
  assert.equal(memory.archive("campaign", COMBAT_LOG).get("schema").version, 3);
  assert.equal(memory.archive("library", BOOKS).get("schema").version, 1);
  assert.equal(memory.archive("campaign", BOOKS).has("schema"), false);
  // The mark: per campaign for the campaign's, once for the library's.
  assert.ok(local.getItem(recordsMovedKey(COMBAT_LOG, "campaign", "room-a")));
  assert.ok(local.getItem(recordsMovedKey(BOOKS, "library", "room-a")));
  assert.equal(recordsMovedKey(BOOKS, "library", "room-a"), recordsMovedKey(BOOKS, "library", "room-b"));
  // The browser keeps its copy.
  assert.deepEqual((await all(browser, COMBAT_LOG, "sessions")).map((session) => session.id), ["s-a", "s-b"]);
});

test("L1b-3: once per browser: a record deleted on the server does not come back on the next start", async () => {
  const browser = await browserWithRecords();
  const memory = createMemoryStub();
  const local = storage();
  const first = server(memory, browser, local);
  const db = await open(first, COMBAT_LOG);
  const tx = db.transaction("sessions", "readwrite");
  const done = new Promise((resolve) => { tx.oncomplete = resolve; });
  tx.objectStore("sessions").delete("s-a");
  await done;
  const again = server(memory, browser, local);
  assert.deepEqual(await all(again, COMBAT_LOG, "sessions"), []);
});

test("L1b-3: a second browser adds what the server lacks; the server's records stay, but an actor's newer section", async () => {
  const memory = createMemoryStub();
  // The first browser, already brought: a session, an actor x with an older card, an actor y with a newer one.
  const other = createRecordDatabase(createMemoryStub());
  await fill(other, COMBAT_LOG, 3, (db) => {
    db.createObjectStore("sessions", { keyPath: "id" });
    db.createObjectStore("events", { keyPath: "id" }).createIndex("sessionId", "sessionId");
  }, { sessions: [{ id: "s-a", roomId: "room-a", name: "Alfa dal server" }], events: [] });
  await fill(other, ACTORS, 2, (db) => {
    db.createObjectStore("records", { keyPath: "key" }).createIndex("roomId", "roomId");
    db.createObjectStore("rooms", { keyPath: "roomId" });
  }, {
    records: [
      { key: "room-a|actor|x", roomId: "room-a", kind: "actor", id: "x", sections: { card: card(100, "x vecchio") } },
      { key: "room-a|actor|y", roomId: "room-a", kind: "actor", id: "y", sections: { card: card(300, "y nuovo") } },
    ],
    rooms: [],
  });
  const firstServer = server(memory, other, storage());
  await all(firstServer, COMBAT_LOG, "sessions");
  await all(firstServer, ACTORS, "records");
  // The second browser.
  const browser = await browserWithRecords();
  const database = server(memory, browser, storage());
  const sessions = await all(database, COMBAT_LOG, "sessions");
  assert.deepEqual(sessions, [{ id: "s-a", roomId: "room-a", name: "Alfa dal server" }]);
  assert.deepEqual((await all(database, COMBAT_LOG, "events")).map((event) => event.id), ["e1", "e2"]);
  const actors = Object.fromEntries((await all(database, ACTORS, "records")).map((record) => [record.id, record.sections.card.value.entry.name]));
  assert.deepEqual(actors, { x: "x nuovo", y: "y nuovo" });
  // The index the first browser's database did not have stays out; the server's schema stays.
  const db = await open(database, COMBAT_LOG);
  assert.deepEqual([...db.transaction("events").objectStore("events").indexNames], ["sessionId"]);
});

test("L1b-3: a browser without the database, or a campaign without a room, brings nothing and opens as before", async () => {
  const memory = createMemoryStub();
  const local = storage();
  const empty = createRecordDatabase(createMemoryStub());
  const database = server(memory, empty, local);
  const db = await open(database, HISTORY, 2, (made) => made.createObjectStore("historyStores", { keyPath: "storeId" }));
  assert.equal(db.version, 2);
  assert.ok(local.getItem(recordsMovedKey(HISTORY, "campaign", "room-a")));
  const archive = createMemoryStub().archive("campaign", HISTORY);
  assert.deepEqual(await moveBrowserRecords({ name: HISTORY, archive, roomId: "", indexedDB: await browserWithRecords(), storage: storage() }), { skipped: "no-room" });
  assert.deepEqual(archive.keys(), []);
});
