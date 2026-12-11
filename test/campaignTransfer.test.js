import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { createVersionedIndexedDB } from "../test-support/fakeVersionedIndexedDb.js";

// Lotto F3-5 (take-initiative-vtt, docs/PIANO_FASE_3.md): i dati di Take Initiative in un file, per portare la campagna
// nel VTT. Le stesse prove nelle due versioni (npm test e npm run test:vtt).
mock.module("@owlbear-rodeo/sdk", {
  exports: { default: {
    onReady: () => {},
    room: { id: "", getMetadata: async () => ({}), setMetadata: async () => {} },
    notification: { show: async () => {} },
    scene: { items: { getItems: async () => [], onChange: () => () => {}, updateItems: async () => {} } },
  } },
});

const { ID } = await import("../src/constants.js");
const core = await import("../src/campaignTransferCore.js");
const { exportCampaignData, readDatabase } = await import("../src/campaignTransfer.js");
const { createActorArchiveStore } = await import("../src/actorArchiveStore.js");
const { COMBAT_LOG_DATABASE_NAME } = await import("../src/combatLog.js");
const { HISTORY_LOCAL_DB_NAME } = await import("../src/historyLocalStore.js");
const { FIVE_TOOLS_ARCHIVE_DB_NAME } = await import("../src/fiveToolsArchiveStore.js");
const { MONSTER_STATBLOCK_TEXT_DB_NAME } = await import("../src/monsterStatblockTextStore.js");
const { PRIVATE_PACKS_DB_NAME } = await import("../src/privatePackStore.js");
const { MONSTER_MODEL_DB_NAME } = await import("../src/monsterModelStore.js");
const { ACTOR_ARCHIVE_SERVER_KEY, ACTOR_ARCHIVE_STATUS_KEY } = await import("../src/actorArchiveConfig.js");
const { CONTENT_LIBRARY_SPACE } = await import("../src/contentLibraryCore.js");

const ROOM = "stanza-di-owlbear";

function memoryStorage(entries) {
  const map = new Map(Object.entries(entries));
  return {
    get length() { return map.size; },
    key: (index) => [...map.keys()][index] ?? null,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
  };
}

test("F3-5: i nomi dei database sono quelli dei loro moduli", () => {
  assert.deepEqual(core.CAMPAIGN_DATABASES.map((database) => database.name),
    [COMBAT_LOG_DATABASE_NAME, HISTORY_LOCAL_DB_NAME, FIVE_TOOLS_ARCHIVE_DB_NAME, MONSTER_STATBLOCK_TEXT_DB_NAME, PRIVATE_PACKS_DB_NAME, MONSTER_MODEL_DB_NAME]);
  assert.equal(core.CAMPAIGN_ROOM_KEYS.length, 8);
});

test("F3-5: entrano le chiavi locali con dati; restano fuori server d'archivio, stato, posizioni, sonde", () => {
  const local = core.campaignLocalEntries([
    [`${ID}/options-local`, "{}"],
    [`${ID}/customAuraPresets`, "[]"],
    ["com.thebigpicture.initiative/bossActionProfiles/v1", "{\"version\":1}"],
    [`${ID}/pc-attack-last-entry/token-1`, "\"spada\""],
    [`${ID}/pc-attack-last-entry/`, "x"],
    [`${ID}/actor-archive`, "1"],
    [ACTOR_ARCHIVE_SERVER_KEY, "{\"url\":\"https://archivio.test\",\"key\":\"segreta\"}"],
    [ACTOR_ARCHIVE_STATUS_KEY, "{}"],
    [`${ID}/tracker-compact-position`, "{}"],
    [`${ID}/statblock-popouts/${ROOM}`, "{}"],
    [`${ID}/perf-probe`, "1"],
    [`${ID}/initiative-card-context-menu/abc`, "{}"],
    ["altra-estensione/dati", "{}"],
  ]);
  assert.deepEqual(Object.keys(local), [
    `${ID}/actor-archive`, `${ID}/customAuraPresets`, `${ID}/options-local`, `${ID}/pc-attack-last-entry/token-1`,
    "com.thebigpicture.initiative/bossActionProfiles/v1",
  ].sort((a, b) => a.localeCompare(b)));
  assert.equal(core.isCampaignLocalKey(ACTOR_ARCHIVE_SERVER_KEY), false);
});

test("F3-5: dei database legati alla stanza entrano i record della stanza, un evento con la sua sessione", () => {
  const [combat, history, fiveTools] = core.CAMPAIGN_DATABASES;
  const combatRecords = core.campaignDatabaseRecords(combat, {
    sessions: [{ id: "s1", roomId: ROOM }, { id: "s2", roomId: "altra" }, { id: "s3" }],
    events: [{ id: "e1", sessionId: "s1" }, { id: "e2", sessionId: "s2" }],
  }, ROOM);
  assert.deepEqual(combatRecords.sessions.map((session) => session.id), ["s1"]);
  assert.deepEqual(combatRecords.events.map((event) => event.id), ["e1"]);
  const historyRecords = core.campaignDatabaseRecords(history, { historyStores: [{ storeId: "h1", roomId: ROOM }, { storeId: "h2", roomId: "altra" }] }, ROOM);
  assert.deepEqual([historyRecords.historyStores.length, historyRecords.recoveryStores.length], [1, 0]);
  assert.equal(core.campaignDatabaseRecords(fiveTools, { bookInfo: [{ key: "mm" }], bookData: [{ key: "mm", data: {} }] }, ROOM).bookData.length, 1);
  // Senza id della stanza, nessun record di una stanza.
  assert.equal(core.campaignDatabaseRecords(combat, { sessions: [{ id: "s1", roomId: ROOM }] }, "").sessions.length, 0);
});

test("F3-5: il file intero da stanza, browser e database; un database che non c'è non viene creato", async () => {
  const fake = createVersionedIndexedDB();
  fake.seed(COMBAT_LOG_DATABASE_NAME, { version: 2, stores: {
    sessions: { keyPath: "id", records: [{ id: "s1", roomId: ROOM, startedAt: 1 }, { id: "s2", roomId: "altra" }] },
    events: { keyPath: "id", records: [{ id: "e1", sessionId: "s1", sequence: 1 }, { id: "e2", sessionId: "s2", sequence: 1 }] },
  } });
  fake.seed(FIVE_TOOLS_ARCHIVE_DB_NAME, { version: 1, stores: {
    bookInfo: { keyPath: "key", records: [{ key: "mm", name: "Monster Manual" }] },
    bookData: { keyPath: "key", records: [{ key: "mm", data: { monster: [] } }] },
  } });
  const seeded = [COMBAT_LOG_DATABASE_NAME, FIVE_TOOLS_ARCHIVE_DB_NAME];
  const indexedDB = { open: fake.open.bind(fake), databases: async () => seeded.map((name) => ({ name })) };
  // L'archivio degli attori: una voce della stanza, una della libreria, una di un'altra stanza.
  const actorStore = createActorArchiveStore({ indexedDB: fake });
  await actorStore.update(ROOM, "actor", "eroe", (record) => ({ ...record, name: "Eroe", sections: { vitals: { rev: 3, at: 5, value: { hp: 7, hpMax: 10 } } } }));
  await actorStore.update(CONTENT_LIBRARY_SPACE, "statblock", "goblin", (record) => ({ ...record, name: "Goblin", sections: { item: { rev: 1, at: 5, value: { name: "Goblin" } } } }));
  await actorStore.update("altra", "actor", "altro", (record) => ({ ...record, name: "Altro", sections: { vitals: { rev: 1, at: 5, value: { hp: 1 } } } }));

  const obr = { room: { id: ROOM, getMetadata: async () => ({ [`${ID}/hpMemory`]: { a: 1 }, [`${ID}/options-room`]: { x: 1 }, "altra/chiave": 1 }) } };
  const storage = memoryStorage({ [`${ID}/customBuffPresets`]: "[]", [ACTOR_ARCHIVE_SERVER_KEY]: "{\"key\":\"segreta\"}" });
  const file = await exportCampaignData({ obr, storage, indexedDB, actorStore, plugin: { version: "2.0.0", commit: "abc", platform: "obr" }, now: () => Date.UTC(2026, 11, 2) });

  assert.equal(file.name, "take-initiative-dati-2026-12-02.json");
  const content = JSON.parse(file.json);
  assert.deepEqual([content.format, content.version, content.roomId, content.plugin.platform], [core.CAMPAIGN_FILE_FORMAT, 1, ROOM, "obr"]);
  assert.deepEqual(Object.keys(content.room).sort(), [`${ID}/hpMemory`, `${ID}/options-room`]);
  assert.deepEqual(Object.keys(content.local), [`${ID}/customBuffPresets`]);
  assert.equal(file.json.includes("segreta"), false);
  assert.deepEqual(content.actorArchive.room.records.map((record) => record.id), ["eroe"]);
  assert.deepEqual(content.actorArchive.room.records[0].sections, { vitals: { hp: 7, hpMax: 10 } });
  assert.deepEqual(content.actorArchive.library.records.map((record) => record.id), ["goblin"]);
  assert.deepEqual(Object.keys(content.databases), [COMBAT_LOG_DATABASE_NAME, FIVE_TOOLS_ARCHIVE_DB_NAME]);
  assert.deepEqual(content.databases[COMBAT_LOG_DATABASE_NAME].stores.events.map((event) => event.id), ["e1"]);
  assert.equal(content.databases[COMBAT_LOG_DATABASE_NAME].version, 2);
  assert.deepEqual(file.counts.databases[FIVE_TOOLS_ARCHIVE_DB_NAME], { bookInfo: 1, bookData: 1 });
  assert.match(core.campaignCountsText(file.counts), /2 registri della stanza, 1 chiavi locali, 1 voci dell'archivio degli attori, 1 della libreria, 1 sessioni del registro dei combattimenti/);

  // I database che non c'erano non ci sono neanche dopo.
  const opened = await new Promise((resolve) => {
    const request = fake.open(PRIVATE_PACKS_DB_NAME, 1);
    request.onupgradeneeded = (event) => resolve(event.oldVersion);
    request.onsuccess = () => resolve("c'era");
  });
  assert.equal(opened, 0);
  assert.equal(await readDatabase({ open: fake.open.bind(fake), databases: async () => [] }, core.CAMPAIGN_DATABASES[4]), null);
});
