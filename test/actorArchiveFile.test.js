import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { createVersionedIndexedDB } from "../test-support/fakeVersionedIndexedDb.js";
import { createArchiveServerReference } from "../test-support/archiveServerReference.js";

// Archivio degli attori (docs/PIANO_ARCHIVIO_ATTORI.md), lotto A6: the room's archive to a file and back, and the
// notices the Options keep.
mock.module("@owlbear-rodeo/sdk", {
  exports: { default: {
    onReady: () => {},
    room: { id: "", getMetadata: async () => ({}), setMetadata: async () => {} },
    notification: { show: async () => {} },
    scene: { items: { getItems: async () => [], onChange: () => () => {}, updateItems: async () => {} } },
  } },
});

const { ACTOR_ARCHIVE_FLAG_KEY, createActorArchiveStore, notifyActorArchiveDirty } = await import("../src/actorArchiveStore.js");
const { createActorArchiveSync } = await import("../src/actorArchiveSync.js");
const {
  ACTOR_ARCHIVE_FILE_FORMAT,
  actorArchiveContentCounts,
  actorArchiveFileContent,
  actorArchiveFileName,
  actorArchiveImportPlan,
  parseActorArchiveFile,
} = await import("../src/actorArchiveFileCore.js");
const {
  actorArchiveCountsText,
  actorArchiveImportText,
  actorArchiveStatusText,
  exportActorArchiveRoomFile,
  importActorArchiveRoomFile,
} = await import("../src/actorArchivePanel.js");
const { actorArchivePrefersLocal, mountActorArchiveSync } = await import("../src/actorArchiveSyncRuntime.js");
const { ACTOR_ARCHIVE_SERVER_KEY, ACTOR_ARCHIVE_STATUS_KEY } = await import("../src/actorArchiveConfig.js");

const ROOM_A = "stanza-a";
const ROOM_B = "stanza-b";
const KEY = "chiave-di-prova-lunga-almeno-trentadue-caratteri";
const SERVER = { url: "https://archivio.test/archivio.php", key: KEY };
const card = (name, updatedAt, keys = [`name:${name.toLowerCase()}`]) => ({
  entry: { actorProfileId: `actor-${name.toLowerCase()}`, name, profile: { ac: 15 }, updatedAt },
  keys,
});
const monster = (name, updatedAt) => ({ entry: { name, profile: { ac: 12 }, updatedAt } });
const vitals = (hp, hpMax, updatedAt, revision = 1) => ({ hp, hpMax, updatedAt, revision });
const state = (slot, tempHp, updatedAt) => ({
  resources: { "spell-slot-1": { current: slot, maximum: 2, unlimited: false } },
  tempHp,
  deathSaves: { successes: 0, failures: 0 },
  updatedAt,
});

function newStore() {
  return createActorArchiveStore({ indexedDB: createVersionedIndexedDB() });
}

async function seedBrina(store, room = ROOM_A, { cardAt = 100, vitalsAt = 100, stateAt = 100 } = {}) {
  await store.writeSection(room, "actor", "actor-brina", "card", card("Brina", cardAt), { name: "Brina" });
  await store.writeSection(room, "actor", "actor-brina", "vitals", vitals(12, 27, vitalsAt));
  await store.writeSection(room, "actor", "actor-brina", "state", state(1, 5, stateAt));
}

function withLocalStorage(values, run) {
  const previous = globalThis.localStorage;
  Object.defineProperty(globalThis, "localStorage", { configurable: true, writable: true,
    value: { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)), removeItem: (key) => values.delete(key) } });
  return Promise.resolve().then(run).finally(() => {
    Object.defineProperty(globalThis, "localStorage", { configurable: true, writable: true, value: previous });
  });
}

test("A6 esporta: le voci della stanza, senza revisioni, coda, indirizzo e chiave", async () => {
  const store = newStore();
  await seedBrina(store);
  await store.writeSection(ROOM_A, "card-key", "asset:goblin.png", "card", monster("Goblin", 50), { name: "Goblin" });
  await store.writeSection(ROOM_A, "card-key", "name:vuota", "card", null);
  await store.writeSection(ROOM_B, "actor", "actor-altra", "card", card("Altra", 10), { name: "Altra" });

  const file = await exportActorArchiveRoomFile({ store, roomId: ROOM_A, now: () => new Date(2026, 10, 28, 21, 3).getTime() });
  assert.equal(file.name, "take-initiative-archivio-2026-11-28.json");
  assert.deepEqual(file.counts, { actors: 1, hpOnly: 0, cards: 2 });
  const content = JSON.parse(file.json);
  assert.equal(content.format, ACTOR_ARCHIVE_FILE_FORMAT);
  assert.equal(content.version, 1);
  assert.equal(content.roomId, ROOM_A);
  assert.deepEqual(content.records.map((record) => [record.kind, record.id]), [
    ["actor", "actor-brina"],
    ["card-key", "asset:goblin.png"],
  ], "the other room's record and the emptied card stay out");
  assert.deepEqual(content.records[0], {
    kind: "actor",
    id: "actor-brina",
    name: "Brina",
    sections: { card: card("Brina", 100), vitals: vitals(12, 27, 100), state: state(1, 5, 100) },
  });
  for (const word of ["\"rev\"", "\"dirty\"", "\"at\"", KEY, "archivio.test"]) {
    assert.equal(file.json.includes(word), false, word);
  }
  assert.equal(actorArchiveFileName(new Date(2026, 0, 5).getTime()), "take-initiative-archivio-2026-01-05.json");
  assert.deepEqual(actorArchiveContentCounts([]), { actors: 0, hpOnly: 0, cards: 0 });
  // An actor with hit points only (a token whose card was never saved) is not counted as a character.
  assert.deepEqual(actorArchiveContentCounts([
    { kind: "actor", id: "actor-a", sections: { card: { value: card("Brina", 1) }, vitals: { value: vitals(1, 2, 3) } } },
    { kind: "actor", id: "actor-b", sections: { vitals: { value: vitals(4, 5, 6) } } },
    { kind: "actor", id: "actor-c", sections: { card: { value: null }, state: { value: state(0, 0, 1) } } },
  ]), { actors: 1, hpOnly: 2, cards: 0 });
});

test("A6 file: un file che non è un archivio non scrive niente, le voci rotte si saltano", () => {
  const head = { format: ACTOR_ARCHIVE_FILE_FORMAT, version: 1, roomId: ROOM_A, exportedAt: 1 };
  assert.match(parseActorArchiveFile("non json").error, /non è un archivio/);
  assert.match(parseActorArchiveFile(JSON.stringify({ format: "altro", version: 1, records: [] })).error, /non è un archivio/);
  assert.match(parseActorArchiveFile(JSON.stringify({ ...head, version: 2, records: [] })).error, /versione più nuova/);
  assert.match(parseActorArchiveFile("x".repeat(5 * 1024 * 1024 + 1)).error, /troppo grande/);

  const parsed = parseActorArchiveFile(JSON.stringify({ ...head, records: [
    { kind: "actor", id: "actor-brina", name: "Brina", sections: {
      card: card("Brina", 100),
      vitals: vitals(12, 27, 100),
      state: state(1, 5, 100),
      altro: { x: 1 },
    } },
    // A card of another identity, hit points that are not, a kind the archive does not know, a repeated record.
    { kind: "actor", id: "actor-tobia", sections: { card: card("Brina", 100), vitals: { hp: "molti" } } },
    { kind: "mostro", id: "x", sections: { card: monster("X", 1) } },
    { kind: "actor", id: "actor-brina", sections: { vitals: vitals(1, 27, 900) } },
    { kind: "card-key", id: "asset:goblin.png", sections: { card: monster("Goblin", 50), vitals: vitals(7, 7, 1) } },
  ] }));
  assert.equal(parsed.ok, true);
  assert.equal(parsed.roomId, ROOM_A);
  assert.deepEqual(parsed.records.map((record) => [record.kind, record.id, Object.keys(record.sections)]), [
    ["actor", "actor-brina", ["card", "vitals", "state"]],
    ["card-key", "asset:goblin.png", ["card"]],
  ]);
  assert.deepEqual([parsed.skippedRecords, parsed.skippedSections], [3, 4]);
});

test("A6 regole (G1): per ogni sezione resta la più recente; quella che manca entra sempre", () => {
  const room = [{ kind: "actor", id: "actor-brina", name: "Brina", sections: {
    card: { rev: 3, at: 1, value: card("Brina", 200, ["asset:brina-vecchia.png"]) },
    vitals: { rev: 2, at: 1, value: vitals(5, 27, 300) },
    state: { rev: 1, at: 1, value: state(2, 0, 300) },
  } }];
  const file = [
    { kind: "actor", id: "actor-brina", name: "Brina", sections: {
      card: card("Brina", 250, ["asset:brina.png"]),
      vitals: vitals(12, 27, 100),
      state: state(2, 0, 300),
    } },
    { kind: "actor", id: "actor-tobia", name: "Tobia", sections: { vitals: vitals(30, 30, 1) } },
    { kind: "card-key", id: "asset:goblin.png", name: "Goblin", sections: { card: monster("Goblin", 50) } },
  ];
  const plan = actorArchiveImportPlan(room, file);
  assert.deepEqual(plan.writes.map((write) => [write.id, write.section]), [
    ["actor-brina", "card"],
    ["actor-tobia", "vitals"],
    ["asset:goblin.png", "card"],
  ]);
  assert.deepEqual([plan.actors, plan.hpOnly, plan.cards, plan.older, plan.same], [1, 1, 1, 1, 1],
    "Brina's older hit points stay; her play state is the same; Tobia has hit points only");
});

test("A6 importa in un'altra stanza: le sezioni vanno in coda, salgono al server e arrivano all'altro computer", async () => {
  const source = newStore();
  await seedBrina(source);
  await source.writeSection(ROOM_A, "card-key", "asset:goblin.png", "card", monster("Goblin", 50), { name: "Goblin" });
  const file = await exportActorArchiveRoomFile({ store: source, roomId: ROOM_A });

  const server = createArchiveServerReference({ key: KEY });
  const laptop = newStore();
  const dirty = [];
  const result = await importActorArchiveRoomFile({ store: laptop, roomId: ROOM_B, text: file.json,
    notifyDirty: (type) => dirty.push(type) });
  assert.deepEqual(result, { ok: true, actors: 1, hpOnly: 0, cards: 1, older: 0, same: 0, skipped: 0, sameRoom: false });
  assert.deepEqual(dirty, ["imported"], "the background synchronizes and relinks the open scene (A6 bis)");
  assert.equal(actorArchiveImportText(result),
    "Importati 1 personaggio e 1 scheda senza personaggio. I token della scena aperta li prendono adesso, quelli delle altre scene alla loro apertura.");
  const pending = await laptop.listPending(ROOM_B);
  assert.deepEqual(pending.map((entry) => [entry.record.id, entry.record.name, entry.pending.map((section) => section.section)]), [
    ["actor-brina", "Brina", ["card", "vitals", "state"]],
    ["asset:goblin.png", "Goblin", ["card"]],
  ]);

  const sync = (store) => createActorArchiveSync({ store, fetch: server.fetch, preferLocal: actorArchivePrefersLocal }).sync(ROOM_B, SERVER);
  assert.equal((await sync(laptop)).pushed, 4);
  const workstation = newStore();
  await sync(workstation);
  const arrived = await workstation.get(ROOM_B, "actor", "actor-brina");
  assert.deepEqual(arrived.sections.state.value, state(1, 5, 100));
  assert.deepEqual(arrived.sections.vitals.value, vitals(12, 27, 100));

  // The same file again: nothing new. After a newer hit here, the file's older hit points are left alone.
  const again = await importActorArchiveRoomFile({ store: laptop, roomId: ROOM_B, text: file.json, notifyDirty: (type) => dirty.push(type) });
  assert.equal(actorArchiveImportText(again), "Niente di nuovo da importare.");
  assert.deepEqual(dirty, ["imported", "imported"], "also an import that took nothing relinks the open scene");
  await laptop.writeSection(ROOM_B, "actor", "actor-brina", "vitals", vitals(3, 27, 500));
  const older = await importActorArchiveRoomFile({ store: laptop, roomId: ROOM_B, text: file.json, notifyDirty: () => {} });
  assert.equal(older.older, 1);
  assert.equal((await laptop.get(ROOM_B, "actor", "actor-brina")).sections.vitals.value.hp, 3);
  assert.equal(actorArchiveImportText(older), "Niente di nuovo da importare. 1 sezione più vecchia di quelle di questa stanza lasciata stare.");

  // Into the room it came from, the tokens take it at the next scene opening.
  const back = newStore();
  const same = await importActorArchiveRoomFile({ store: back, roomId: ROOM_A, text: file.json, notifyDirty: () => {} });
  assert.match(actorArchiveImportText(same), /alla loro apertura\.$/);
  assert.equal((await importActorArchiveRoomFile({ store: back, roomId: ROOM_A, text: "{}" })).ok, false);
});

test("A6 testi: lo stato della stanza aperta, l'ultimo conflitto, quanto c'è nell'archivio", () => {
  const at = new Date(2026, 10, 28, 21, 3).getTime();
  assert.match(actorArchiveStatusText({ enabled: true, server: null }), /restano solo in questo browser\. Esporta un file/);
  assert.equal(actorArchiveStatusText({ enabled: true, server: SERVER, roomId: ROOM_B, status: { ok: true, at, roomId: ROOM_A, pending: 0 } }),
    "Server impostato: la prima sincronizzazione di questa stanza parte tra poco.");
  assert.equal(actorArchiveStatusText({ enabled: true, server: SERVER, roomId: ROOM_A, status: {
    ok: true, at, roomId: ROOM_A, pending: 0,
    conflict: { at, text: "Archivio: su un altro computer lo stato di gioco di Brina è più recente. Uso quello." },
  } }), "Ultima sincronizzazione alle 21:03: a posto. Niente in coda. Ultimo conflitto alle 21:03: su un altro computer lo stato di gioco di Brina è più recente. Uso quello.");
  assert.equal(actorArchiveCountsText({ actors: 0, cards: 0 }), "In questa stanza l'archivio è vuoto.");
  assert.equal(actorArchiveCountsText({ actors: 6, cards: 1 }), "In questa stanza: 6 personaggi e 1 scheda senza personaggio.");
  assert.equal(actorArchiveCountsText({ actors: 3, hpOnly: 18, cards: 0 }), "In questa stanza: 3 personaggi, 18 con i soli PF e 0 schede senza personaggio.");
  assert.equal(actorArchiveImportText({ ok: true, actors: 3, hpOnly: 18, cards: 0, sameRoom: false }),
    "Importati 3 personaggi e 18 con i soli PF. I token della scena aperta li prendono adesso, quelli delle altre scene alla loro apertura.");
  assert.equal(actorArchiveImportText({ ok: true, actors: 2, cards: 0, older: 3, skipped: 2, sameRoom: true }),
    "Importati 2 personaggi. 3 sezioni più vecchie di quelle di questa stanza lasciate stare. 2 voci non leggibili saltate. I token della scena aperta li prendono adesso, quelli delle altre scene alla loro apertura.");
});

test("A6 servizio (G4): lo stato ricorda l'ultimo conflitto della stanza finché non ne arriva un altro", async () => {
  const server = createArchiveServerReference({ key: KEY });
  const other = newStore();
  await other.writeSection(ROOM_A, "actor", "actor-brina", "state", state(2, 0, 300), { name: "Brina" });
  await createActorArchiveSync({ store: other, fetch: server.fetch, preferLocal: actorArchivePrefersLocal }).sync(ROOM_A, SERVER);

  const values = new Map([[ACTOR_ARCHIVE_FLAG_KEY, "1"], [ACTOR_ARCHIVE_SERVER_KEY, JSON.stringify(SERVER)]]);
  await withLocalStorage(values, async () => {
    const store = newStore();
    await store.writeSection(ROOM_A, "actor", "actor-brina", "state", state(1, 0, 200), { name: "Brina" });
    const notices = [];
    let clock = 1000;
    const runtime = mountActorArchiveSync({
      obr: { room: { id: ROOM_A }, notification: { show: async (text) => { notices.push(text); } } },
      store,
      fetch: server.fetch,
      host: null,
      setTimer: () => 1,
      clearTimer: () => {},
      now: () => clock,
    });
    try {
      await runtime.syncNow();
      const first = JSON.parse(values.get(ACTOR_ARCHIVE_STATUS_KEY));
      assert.deepEqual(first.conflict, { at: 1000, text: "Archivio: su un altro computer lo stato di gioco di Brina è più recente. Uso quello." });
      assert.deepEqual(notices, [first.conflict.text]);
      clock = 2000;
      await runtime.syncNow();
      const second = JSON.parse(values.get(ACTOR_ARCHIVE_STATUS_KEY));
      assert.equal(second.at, 2000);
      assert.deepEqual(second.conflict, first.conflict, "a round without conflicts keeps the last one");
      // Another room's status does not carry it.
      values.set(ACTOR_ARCHIVE_STATUS_KEY, JSON.stringify({ ...second, roomId: ROOM_B }));
      await runtime.syncNow();
      assert.equal(JSON.parse(values.get(ACTOR_ARCHIVE_STATUS_KEY)).conflict, undefined);
    } finally {
      runtime.stop();
    }
  });
});

test("A6 bis: il messaggio «imported» sincronizza subito e chiede allo sfondo di riagganciare la scena aperta (H1)", async () => {
  const values = new Map([[ACTOR_ARCHIVE_FLAG_KEY, "1"], [ACTOR_ARCHIVE_SERVER_KEY, JSON.stringify(SERVER)]]);
  await withLocalStorage(values, async () => {
    const timers = [];
    let relinked = 0;
    const runtime = mountActorArchiveSync({
      obr: { room: { id: ROOM_A }, notification: { show: async () => {} } },
      store: newStore(),
      fetch: createArchiveServerReference({ key: KEY }).fetch,
      onImported: async () => { relinked += 1; },
      host: null,
      setTimer: (callback, delay) => { timers.push(delay); return timers.length; },
      clearTimer: () => {},
    });
    try {
      timers.length = 0;
      notifyActorArchiveDirty("imported");
      // Wait for the BroadcastChannel delivery, which can take longer than a timer under load.
      for (let n=0; n<200 && !relinked; n++) await new Promise(resolve=>setTimeout(resolve,10));
      assert.equal(relinked, 1);
      assert.deepEqual(timers, [0], "a round at once, as «sync-now»");
      notifyActorArchiveDirty("dirty");
      for (let n=0; n<200 && timers.length<2; n++) await new Promise(resolve=>setTimeout(resolve,10));
      assert.equal(timers.length,2);
      assert.equal(relinked, 1, "only an import relinks");
    } finally {
      runtime.stop();
    }
  });
});
