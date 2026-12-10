// L1b of the VTT (docs/PIANO_FASE_5.md, F5-D11 (a)): the record database of src/platform/vtt/recordDatabase.js, the
// part of IndexedDB Take Initiative's stores use, on the host's memory. The stores' own tests run on it too with
// TI_RECORD_DATABASE=memory (test-support/fakeVersionedIndexedDb.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRecordDatabase } from "../src/platform/vtt/recordDatabase.js";
import { createMemoryStub } from "../test-support/memoryRecordDatabase.js";

const range = (lower, upper, lowerOpen = false, upperOpen = false) => ({ lower, upper, lowerOpen, upperOpen });

function result(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function done(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error("aborted"));
  });
}

function open(database, name, version, upgrade = () => {}) {
  const request = database.open(name, version);
  request.onupgradeneeded = (event) => upgrade(request.result, event, request);
  return result(request);
}

const schema = (db) => {
  const events = db.createObjectStore("events", { keyPath: "id" });
  events.createIndex("bySession", "sessionId");
  events.createIndex("bySequence", ["sessionId", "sequence"]);
  db.createObjectStore("sessions", { keyPath: "id" });
};

test("L1b: a database is made by its upgrade, kept in one archive, and found again by another page", async () => {
  const memory = createMemoryStub();
  const first = createRecordDatabase(memory);
  const seen = [];
  const db = await open(first, "ti.combat-log", 2, (made, event) => { seen.push([event.oldVersion, event.newVersion]); schema(made); });
  assert.deepEqual(seen, [[0, 2]]);
  assert.equal(db.version, 2);
  assert.deepEqual([...db.objectStoreNames], ["events", "sessions"]);
  const tx = db.transaction(["events", "sessions"], "readwrite");
  const finished = done(tx);
  for (const id of [10, 9, 100]) tx.objectStore("sessions").put({ id, name: `s${id}` });
  tx.objectStore("events").put({ id: "e1", sessionId: "a", sequence: 2 });
  await finished;
  // Both stores in one write, all or none.
  assert.equal(memory.writes.filter((write) => write.name === "ti.combat-log").length, 2);
  // Another page of the window, another connection: the same records; numbers in IndexedDB's order, not the text's.
  const again = await open(createRecordDatabase(memory), "ti.combat-log");
  assert.equal(again.version, 2);
  const read = again.transaction("sessions");
  assert.deepEqual((await result(read.objectStore("sessions").getAll())).map((session) => session.id), [9, 10, 100]);
  assert.deepEqual(await result(read.objectStore("sessions").get(10)), { id: 10, name: "s10" });
  assert.equal(await result(read.objectStore("sessions").count(range(9, 100, true, true))), 1);
  assert.equal(memory.archive("campaign", "ti.combat-log").get("schema").version, 2);
});

test("L1b: indexes on a path and on a list of paths, ranges, cursors forward and back, delete under a cursor", async () => {
  const database = createRecordDatabase(createMemoryStub());
  const db = await open(database, "ti.log", 1, schema);
  const write = db.transaction("events", "readwrite");
  const written = done(write);
  for (const [id, sessionId, sequence] of [["a1", "a", 1], ["a3", "a", 3], ["a2", "a", 2], ["b1", "b", 1]]) {
    write.objectStore("events").add({ id, sessionId, sequence });
  }
  await written;
  const read = db.transaction("events");
  const index = read.objectStore("events").index("bySequence");
  assert.deepEqual((await result(index.getAll(range(["a", 2], ["a", Number.MAX_SAFE_INTEGER])))).map((event) => event.id), ["a2", "a3"]);
  assert.equal(await result(read.objectStore("events").index("bySession").count("a")), 3);
  const backwards = await new Promise((resolve, reject) => {
    const ids = [];
    const request = index.openCursor(range(["a", 0], ["a", 9]), "prev");
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor || ids.length === 2) { resolve(ids); return; }
      ids.push(cursor.value.id);
      cursor.continue();
    };
    request.onerror = () => reject(request.error);
  });
  assert.deepEqual(backwards, ["a3", "a2"]);
  const removal = db.transaction("events", "readwrite");
  const removed = done(removal);
  const cursorRequest = removal.objectStore("events").index("bySession").openCursor(range("a", "a"));
  cursorRequest.onsuccess = () => {
    const cursor = cursorRequest.result;
    if (!cursor) return;
    cursor.delete();
    cursor.continue();
  };
  await removed;
  const after = db.transaction("events");
  assert.deepEqual(await result(after.objectStore("events").getAllKeys()), ["b1"]);
});

test("L1b: add of a key already there fails its request; prevented, the transaction goes on and completes", async () => {
  const database = createRecordDatabase(createMemoryStub());
  const db = await open(database, "ti.log", 1, schema);
  const first = db.transaction("sessions", "readwrite");
  const firstDone = done(first);
  first.objectStore("sessions").add({ id: "s", n: 1 });
  await firstDone;
  const tx = db.transaction("sessions", "readwrite");
  const finished = done(tx);
  const names = [];
  const duplicate = tx.objectStore("sessions").add({ id: "s", n: 2 });
  duplicate.onerror = (event) => {
    names.push(duplicate.error.name);
    event.preventDefault();
    tx.objectStore("sessions").add({ id: "t", n: 3 });
  };
  await finished;
  assert.deepEqual(names, ["ConstraintError"]);
  const read = db.transaction("sessions");
  assert.deepEqual(await result(read.objectStore("sessions").getAll()), [{ id: "s", n: 1 }, { id: "t", n: 3 }]);
  // Not prevented: the transaction is aborted with the request's error, and nothing of it is kept.
  const aborted = db.transaction("sessions", "readwrite");
  const abortedDone = done(aborted);
  aborted.objectStore("sessions").put({ id: "u" });
  aborted.objectStore("sessions").add({ id: "s" });
  await assert.rejects(abortedDone, (error) => error.name === "ConstraintError");
  const check = db.transaction("sessions");
  assert.deepEqual(await result(check.objectStore("sessions").getAllKeys()), ["s", "t"]);
});

test("L1b: abort() keeps nothing; a write the server refuses aborts with its reason; a readonly write throws", async () => {
  const memory = createMemoryStub();
  const database = createRecordDatabase(memory);
  const db = await open(database, "ti.history", 1, (made) => made.createObjectStore("stores", { keyPath: "storeId" }));
  const tx = db.transaction("stores", "readwrite");
  const finished = done(tx);
  tx.objectStore("stores").put({ storeId: "x" }).onsuccess = () => tx.abort();
  await assert.rejects(finished);
  memory.refuseNext("Il record «x» supera 32 MB.");
  const refused = db.transaction("stores", "readwrite", { durability: "strict" });
  const refusedDone = done(refused);
  refused.objectStore("stores").put({ storeId: "y" });
  await assert.rejects(refusedDone, /supera 32 MB/);
  const read = db.transaction("stores");
  assert.deepEqual(await result(read.objectStore("stores").getAll()), []);
  assert.throws(() => read.objectStore("stores").put({ storeId: "z" }), (error) => error.name === "ReadOnlyError");
  // Values travel as JSON, as the server keeps them.
  const typed = db.transaction("stores", "readwrite");
  assert.throws(() => typed.objectStore("stores").put({ storeId: "f", run: () => 1, big: 10n }), (error) => error.name === "DataCloneError");
});

test("L1b: an upgrade aborted makes nothing (how the campaign's file asks whether a database is there)", async () => {
  const memory = createMemoryStub();
  const database = createRecordDatabase(memory);
  const request = database.open("ti.private-packs");
  request.onupgradeneeded = (event) => { if (!event.oldVersion) request.transaction.abort(); };
  await assert.rejects(result(request), (error) => error.name === "AbortError");
  assert.equal(memory.archive("campaign", "ti.private-packs").get("schema"), undefined);
  // A lower version than the one kept is refused.
  await open(database, "ti.log", 3, schema);
  await assert.rejects(open(database, "ti.log", 2), (error) => error.name === "VersionError");
});

test("L1b: transactions of two pages on one database run one at a time; the library's databases go to the library", async () => {
  const memory = createMemoryStub();
  const placeOf = (name) => (name.endsWith(".fivetools-archive") ? "library" : "campaign");
  const one = await open(createRecordDatabase(memory, { placeOf }), "ti.fivetools-archive", 1, (db) => db.createObjectStore("bookInfo", { keyPath: "key" }));
  const two = await open(createRecordDatabase(memory, { placeOf }), "ti.fivetools-archive", 1);
  assert.ok(memory.archive("library", "ti.fivetools-archive").get("schema"));
  // Read, then write what was read plus one: both pages at once, no increment lost.
  const increment = (db) => {
    const tx = db.transaction("bookInfo", "readwrite");
    const finished = done(tx);
    const store = tx.objectStore("bookInfo");
    const read = store.get("counter");
    read.onsuccess = () => store.put({ key: "counter", n: (read.result?.n ?? 0) + 1 });
    return finished;
  };
  await Promise.all([increment(one), increment(two), increment(one), increment(two)]);
  const check = one.transaction("bookInfo");
  assert.deepEqual(await result(check.objectStore("bookInfo").get("counter")), { key: "counter", n: 4 });
});

test("L1b: the platform gives the record database only in a window whose host offers serverStorage and memory", async () => {
  const memory = createMemoryStub();
  const browser = { open() { return "browser"; } };
  const previous = { window: globalThis.window, indexedDB: globalThis.indexedDB };
  globalThis.indexedDB = browser;
  try {
    const platform = await import("../src/platform/vtt/index.js");
    assert.equal(platform.recordDatabase(), browser);
    const host = { contractVersion: "1.22", sdk: {}, capabilities: { serverStorage: true }, memory };
    globalThis.window = { __tivttHost: host };
    globalThis.window.top = globalThis.window;
    const database = platform.recordDatabase();
    assert.notEqual(database, browser);
    assert.equal(platform.recordDatabase(), database);
    await open(database, "com.example.fivetools-archive", 1, (db) => db.createObjectStore("bookInfo", { keyPath: "key" }));
    await open(database, "com.example.combat-log", 1, (db) => db.createObjectStore("sessions", { keyPath: "id" }));
    assert.ok(memory.archive("library", "com.example.fivetools-archive").get("schema"));
    assert.ok(memory.archive("campaign", "com.example.combat-log").get("schema"));
    const obr = await import("../src/platform/obr/index.js");
    assert.equal(obr.recordDatabase(), browser);
  } finally {
    globalThis.window = previous.window;
    globalThis.indexedDB = previous.indexedDB;
  }
});
