import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { createVersionedIndexedDB } from "../test-support/fakeVersionedIndexedDb.js";

// Lot F3-6 (take-initiative-vtt, docs/PIANO_FASE_3.md): the file of lot F3-5 back into a room and a browser. The same
// tests in the two versions (npm test and npm run test:vtt).
mock.module("@owlbear-rodeo/sdk", {
  exports: { default: {
    onReady: () => {},
    room: { id: "", getMetadata: async () => ({}), setMetadata: async () => {} },
    notification: { show: async () => {} },
    broadcast: { sendMessage: async () => {}, onMessage: () => () => {} },
    scene: { items: { getItems: async () => [], onChange: () => () => {}, updateItems: async () => {} } },
  } },
});

const { ID } = await import("../src/constants.js");
const core = await import("../src/campaignImportCore.js");
const { exportCampaignData } = await import("../src/campaignTransfer.js");
const { prepareCampaignImport, applyCampaignImport } = await import("../src/campaignImport.js");
const { createActorArchiveStore } = await import("../src/actorArchiveStore.js");
const { COMBAT_LOG_DATABASE_NAME } = await import("../src/combatLog.js");
const { FIVE_TOOLS_ARCHIVE_DB_NAME } = await import("../src/fiveToolsArchiveStore.js");
const { CONTENT_LIBRARY_SPACE } = await import("../src/contentLibraryCore.js");
const { CAMPAIGN_DATABASES } = await import("../src/campaignTransferCore.js");
const { packInitiativeCardRegistryForRoom, unpackInitiativeCardRegistryFromRoom } = await import("../src/initiativeCardRegistryCore.js");
const { ACTOR_ARCHIVE_SERVER_KEY, ROOM_CARDS_BUDGET_WITH_SERVER_BYTES } = await import("../src/actorArchiveConfig.js");
const { ROOM_METADATA_DOMAIN_MAX_BYTES, compactOwnedRoomMetadata } = await import("../src/roomMetadataBudget.js");
const { ownedRoomMetadataBudgetEntries } = await import("../src/roomMetadataBudgetEntries.js");

const ROOM = "stanza-di-owlbear";
const ASSET = "f086298b-3843-4c98-a4d3-0963f976ef87";
const OWLBEAR = `https://images.owlbear.rodeo/11111111-2222-3333-4444-555555555555/items/${ASSET}.png`;
const REMOTE = "https://raw.githubusercontent.com/esempio/token/goblin.webp";
const FILE_A = "/files/aaaa";
const FILE_B = "/files/bbbb";
const FACTIONS = `${ID}/factionRegistry`;
const HP = `${ID}/hpMemory`;
const CARDS = `${ID}/initiativeCards`;
const VITALS = `${ID}/actorVitals`;

function memoryStorage(entries = {}) {
  const map = new Map(Object.entries(entries));
  return {
    map,
    get length() { return map.size; },
    key: (index) => [...map.keys()][index] ?? null,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
  };
}

function fileText(content) {
  return JSON.stringify({ format: "take-initiative/campaign-data", version: 1, exportedAt: "2026-12-02T10:00:00.000Z", roomId: ROOM, plugin: {}, room: {}, local: {}, actorArchive: null, databases: {}, ...content });
}

test("F3-6: il file si legge; un altro file, uno più nuovo e le chiavi segrete restano fuori", () => {
  assert.equal(core.parseCampaignFile("non json").ok, false);
  assert.equal(core.parseCampaignFile(JSON.stringify({ format: "altro", version: 1 })).ok, false);
  assert.match(core.parseCampaignFile(fileText({ version: 2 })).error, /più nuova/);
  const parsed = core.parseCampaignFile(fileText({
    room: { [FACTIONS]: {}, "altra/chiave": 1 },
    local: { [`${ID}/options-local`]: "{}", [ACTOR_ARCHIVE_SERVER_KEY]: "{\"key\":\"segreta\"}" },
    databases: { [COMBAT_LOG_DATABASE_NAME]: { version: 2, stores: { sessions: [{ id: "s1" }], estranei: [{}] } }, "altro-db": { stores: {} } },
  }));
  assert.equal(parsed.ok, true);
  assert.deepEqual(Object.keys(parsed.content.room), [FACTIONS]);
  assert.deepEqual(Object.keys(parsed.content.local), [`${ID}/options-local`]);
  assert.deepEqual(Object.keys(parsed.content.databases), [COMBAT_LOG_DATABASE_NAME]);
  assert.deepEqual(Object.keys(parsed.content.databases[COMBAT_LOG_DATABASE_NAME].stores), ["sessions", "events"]);
});

test("F3-6: l'indirizzo di un'immagine nel VTT, dall'id dell'asset di Owlbear o dall'indirizzo remoto", () => {
  assert.equal(core.owlbearAssetId(OWLBEAR), ASSET);
  assert.equal(core.owlbearAssetId(`assets/images/items/${ASSET}.webp`), ASSET);
  assert.equal(core.owlbearAssetId(`https://altro.example/items/${ASSET}.png`), "");
  assert.equal(core.campaignImageResolver({ items: [], library: [] }), null);
  const resolve = core.campaignImageResolver({
    items: [{ from: `assets/images/items/${ASSET}.webp`, to: FILE_A }, { from: REMOTE, to: FILE_B }],
    library: [{ id: "99999999-8888-7777-6666-555555555555", to: "/files/cccc" }],
  });
  // Another owner, another extension: the same asset.
  assert.equal(resolve(OWLBEAR), FILE_A);
  assert.equal(resolve(`${REMOTE}?v=2`), FILE_B);
  assert.equal(resolve("https://images.owlbear.rodeo/x/items/99999999-8888-7777-6666-555555555555.jpg"), "/files/cccc");
  assert.equal(resolve("https://images.owlbear.rodeo/x/items/00000000-0000-0000-0000-000000000000.jpg"), null);
});

test("F3-6: le chiavi fatte con un indirizzo passano all'indirizzo del VTT, nella stanza, nel browser e nell'archivio", () => {
  const resolve = core.campaignImageResolver({ items: [{ from: `assets/images/items/${ASSET}.webp`, to: FILE_A }, { from: REMOTE, to: FILE_B }] });
  const cards = { [`asset:${OWLBEAR}`]: { name: "Eroe", updatedAt: 5 }, eroe: { sameAs: `asset:${OWLBEAR}`, updatedAt: 5 } };
  const { content, moved, missing } = core.rekeyCampaignImages({
    room: {
      [FACTIONS]: { [OWLBEAR]: { attitude: "pc", updatedAt: 1 }, "name:goblin": { attitude: "enemy", updatedAt: 1 }, "https://altrove.example/x.png": { attitude: "ally", updatedAt: 1 } },
      [HP]: { [`Eroe||${OWLBEAR}`]: { hp: 7, t: 3 } },
      [CARDS]: packInitiativeCardRegistryForRoom(cards),
    },
    local: { [`${FACTIONS}/local`]: JSON.stringify({ [REMOTE]: { attitude: "enemy", updatedAt: 2 } }), [`${ID}/options-local`]: "{}" },
    actorArchive: {
      room: { records: [
        { kind: "actor", id: "eroe", sections: { card: { entry: {}, keys: [`asset:${OWLBEAR}`, "eroe"] } } },
        { kind: "card-key", id: `asset:${REMOTE}`, sections: {} },
      ] },
      library: null,
    },
    databases: {},
  }, resolve);
  assert.deepEqual(Object.keys(content.room[FACTIONS]).sort(), [FILE_A, "https://altrove.example/x.png", "name:goblin"].sort());
  assert.deepEqual(Object.keys(content.room[HP]), [`Eroe||${FILE_A}`]);
  const unpacked = unpackInitiativeCardRegistryFromRoom(content.room[CARDS]);
  assert.deepEqual(Object.keys(unpacked).sort(), [`asset:${FILE_A}`, "eroe"]);
  assert.equal(unpacked.eroe.sameAs, `asset:${FILE_A}`);
  assert.deepEqual(Object.keys(JSON.parse(content.local[`${FACTIONS}/local`])), [FILE_B]);
  assert.deepEqual(content.actorArchive.room.records[0].sections.card.keys, [`asset:${FILE_A}`, "eroe"]);
  assert.equal(content.actorArchive.room.records[1].id, `asset:${FILE_B}`);
  assert.equal(moved, 7);
  assert.deepEqual(missing, ["https://altrove.example/x.png"]);
});

test("F3-6: un registro con date si unisce voce per voce, la più recente resta; senza date vince il file", () => {
  const merged = core.mergeCampaignRegistry(FACTIONS,
    { a: { attitude: "pc", updatedAt: 5 }, b: { attitude: "enemy", updatedAt: 9 }, c: { attitude: "ally", updatedAt: 1 } },
    { a: { attitude: "ally", updatedAt: 7 }, b: { attitude: "pc", updatedAt: 2 }, d: { attitude: "neutral", updatedAt: 1 }, c: { attitude: "ally", updatedAt: 1 } });
  assert.equal(merged.status, "merged");
  assert.deepEqual([merged.added, merged.replaced, merged.older, merged.same], [1, 1, 1, 1]);
  assert.deepEqual(Object.fromEntries(Object.entries(merged.value).map(([key, entry]) => [key, entry.attitude])), { a: "ally", b: "enemy", c: "ally", d: "neutral" });
  // The registry of the actors' hit points: the map is in `actors`.
  const vitals = core.mergeCampaignRegistry(VITALS, { schemaVersion: 2, actors: { x: { hp: 1, updatedAt: 9 } } }, { schemaVersion: 2, actors: { x: { hp: 5, updatedAt: 3 }, y: { hp: 2, updatedAt: 3 } } });
  assert.deepEqual(vitals.value.actors, { x: { hp: 1, updatedAt: 9 }, y: { hp: 2, updatedAt: 3 } });
  // The cards, compressed in the room, stay compressed.
  const cards = core.mergeCampaignRegistry(CARDS, packInitiativeCardRegistryForRoom({ a: { updatedAt: 1 } }), packInitiativeCardRegistryForRoom({ b: { updatedAt: 1 } }));
  assert.deepEqual(Object.keys(unpackInitiativeCardRegistryFromRoom(cards.value)).sort(), ["a", "b"]);
  // No date: the file's value. Not there: the file's.
  assert.deepEqual(core.mergeCampaignRegistry(`${ID}/options-room`, { x: 1 }, { x: 2 }), { value: { x: 2 }, status: "replaced", added: 0, replaced: 1, older: 0, same: 0 });
  assert.equal(core.mergeCampaignRegistry(`${ID}/ui`, undefined, { x: 2 }).status, "new");
  assert.equal(core.mergeCampaignRegistry(`${ID}/ui`, { x: 2 }, { x: 2 }).status, "same");
  // F3-7, A3 on Owlbear: Take Initiative rewrites the options and the shared interface with a new stamp when a room
  // loads. A value that differs only in its stamp is the same; one that differs in something else comes from the file.
  assert.equal(core.mergeCampaignRegistry(`${ID}/options-room`, { x: 1, updatedAt: 9 }, { x: 1, updatedAt: 3 }).status, "same");
  assert.equal(core.mergeCampaignRegistry(`${ID}/ui`, { open: true, at: 9 }, { open: true, at: 3 }).status, "same");
  assert.deepEqual(core.mergeCampaignRegistry(`${ID}/options-room`, { x: 1, updatedAt: 9 }, { x: 2, updatedAt: 3 }).value, { x: 2, updatedAt: 3 });
  const local = core.planCampaignImport(
    { roomId: ROOM, room: {}, local: { [`${ID}/options-local`]: JSON.stringify({ scale: 0.9, updatedAt: 3 }), [`${ID}/presets`]: JSON.stringify({ a: 1, updatedAt: 3 }) }, actorArchive: {}, databases: {} },
    { roomId: ROOM, roomMetadata: {}, local: { [`${ID}/options-local`]: JSON.stringify({ updatedAt: 9, scale: 0.9 }), [`${ID}/presets`]: JSON.stringify({ a: 2, updatedAt: 9 }) } },
  );
  assert.deepEqual([local.local.same, local.local.replaced], [1, 1]);
  assert.deepEqual(Object.keys(local.local.writes), [`${ID}/presets`]);
});

test("F3-7: un registro più grande dello spazio della stanza entra con le voci più recenti, come all'avvio", () => {
  const big = Object.fromEntries(Array.from({ length: 80 }, (_, index) => [`https://images.owlbear.rodeo/x/items/${index}.png`, { attitude: "pc", name: "Un nome abbastanza lungo", updatedAt: index + 1 }]));
  const content = { roomId: ROOM, room: { [FACTIONS]: big, [`${ID}/ui`]: { open: true } }, local: {}, actorArchive: {}, databases: {} };
  const plan = core.planCampaignImport(content, { roomId: ROOM, roomMetadata: {} });
  assert.deepEqual(Object.keys(plan.room.writes).sort(), [FACTIONS, `${ID}/ui`].sort());
  const kept = Object.values(plan.room.writes[FACTIONS]).map((entry) => entry.updatedAt);
  assert.ok(kept.length > 0 && kept.length < 80);
  assert.equal(Math.min(...kept), 80 - kept.length + 1); // the newest ones
  // What the background would do at start-up: nothing more.
  assert.equal(compactOwnedRoomMetadata(plan.room.writes, ownedRoomMetadataBudgetEntries()).pruned, false);
  assert.equal(plan.room.rows.find((row) => row.key === FACTIONS).trimmed, true);
  assert.match(plan.warnings.join(" "), new RegExp(`restano solo in questo browser: ${80 - kept.length} fazioni ricordate\\.`));
  assert.match(core.campaignImportPlanLines(plan).join("\n"), /fazioni: dal file \(non tutto entra nella stanza\)/);
});

test("F3-7: le schede entrano nello spazio che hanno con il server dell'archivio; senza, il piano dice chi resta fuori", () => {
  // Cards that do not compress: a long sheet each.
  let seed = 7;
  const noise = (length) => Array.from({ length }, () => { seed = (seed * 1103515245 + 12345) % 2147483648; return (seed >>> 8).toString(36).slice(-1); }).join("");
  const cards = Object.fromEntries(Array.from({ length: 6 }, (_, index) => [`pg${index}`, { name: `PG ${index}`, updatedAt: index + 1, notes: noise(900) }]));
  const packed = packInitiativeCardRegistryForRoom(cards);
  const bytes = JSON.stringify(packed).length;
  assert.ok(bytes > ROOM_METADATA_DOMAIN_MAX_BYTES["initiative-cards"] && bytes < ROOM_CARDS_BUDGET_WITH_SERVER_BYTES, String(bytes));
  const content = { roomId: ROOM, room: { [CARDS]: packed }, local: {}, actorArchive: {}, databases: {} };

  const without = core.planCampaignImport(content, { roomId: ROOM, roomMetadata: {} });
  const kept = Object.keys(unpackInitiativeCardRegistryFromRoom(without.room.writes[CARDS]));
  assert.ok(kept.length < 6 && kept.includes("pg5"));
  assert.match(without.warnings.join(" "), /restano solo in questo browser: (la scheda|le schede) di PG 0/);
  assert.match(without.warnings.join(" "), /imposta il server in Dati → Fonti e scegli di nuovo il file/);
  // The same file again into the room as the import left it: nothing to write, the plan still says who stays out.
  const again = core.planCampaignImport(content, { roomId: ROOM, roomMetadata: without.room.writes });
  assert.deepEqual(again.room.writes, {});
  assert.equal(again.writesSomething, false);
  assert.match(core.campaignImportPlanLines(again).join(" "), /schede: niente da cambiare \(non tutto entra nella stanza\)/);

  const withServer = core.planCampaignImport(content, { roomId: ROOM, roomMetadata: {} }, { cardsBudgetBytes: ROOM_CARDS_BUDGET_WITH_SERVER_BYTES });
  assert.deepEqual(withServer.room.writes[CARDS], packed);
  assert.equal(withServer.room.rows[0].trimmed, false);
  assert.deepEqual(withServer.warnings, []);
});

test("F3-6: i record: nuovi aggiunti, più recenti presi, gli altri lasciati; da un'altra stanza passano a questa", () => {
  const [combat, history, fiveTools] = CAMPAIGN_DATABASES;
  const moved = core.mergeCampaignDatabase(combat,
    { sessions: [{ id: "s1", roomId: "altra", updatedAt: 5 }], events: [{ id: "e1", sessionId: "s1" }] },
    { sessions: [], events: [] }, { roomId: ROOM, moveRoom: true });
  assert.equal(moved.writes.sessions[0].roomId, ROOM);
  assert.deepEqual(moved.writes.events, [{ id: "e1", sessionId: "s1" }]);
  const recovery = core.mergeCampaignDatabase(history,
    { historyStores: [{ storeId: "h1", roomId: ROOM, updatedAt: 9 }, { storeId: "h2", roomId: ROOM, updatedAt: 1 }], recoveryStores: [{ scopeId: "r1", roomId: ROOM, touchedAt: 4 }] },
    { historyStores: [{ storeId: "h1", roomId: ROOM, updatedAt: 3 }, { storeId: "h2", roomId: ROOM, updatedAt: 2 }], recoveryStores: [{ scopeId: "r1", roomId: ROOM, touchedAt: 4 }] },
    { roomId: ROOM });
  assert.deepEqual([recovery.added, recovery.replaced, recovery.kept, recovery.same], [0, 1, 1, 1]);
  assert.deepEqual(recovery.writes, { historyStores: [{ storeId: "h1", roomId: ROOM, updatedAt: 9 }] });
  // A book the browser already has, different and without a date, stays the browser's.
  const books = core.mergeCampaignDatabase(fiveTools, { bookInfo: [{ key: "mm", name: "file" }], bookData: [] }, { bookInfo: [{ key: "mm", name: "browser" }], bookData: [] });
  assert.equal(books.kept, 1);
  assert.deepEqual(books.writes, {});
});

// A room and a browser of their own: the SDK's room, the local keys, the databases.
function place(roomId, metadata = {}) {
  const fake = createVersionedIndexedDB();
  const room = { ...metadata };
  const obr = { room: {
    id: roomId,
    getMetadata: async () => JSON.parse(JSON.stringify(room)),
    setMetadata: async (update) => { Object.assign(room, JSON.parse(JSON.stringify(update))); },
  } };
  // Without indexedDB.databases(): the export asks by opening, and an open that would create a database is stopped.
  const indexedDB = { open: fake.open.bind(fake) };
  return { fake, room, obr, indexedDB, storage: memoryStorage(), actorStore: createActorArchiveStore({ indexedDB: fake }) };
}

test("F3-6: esporta → importa in una stanza vuota → esporta dà lo stesso file; reimportare non cambia niente", async () => {
  const now = () => Date.UTC(2026, 11, 2);
  const from = place(ROOM, {
    [FACTIONS]: { "name:goblin": { attitude: "enemy", name: "Goblin", updatedAt: 3 } },
    [CARDS]: packInitiativeCardRegistryForRoom({ eroe: { name: "Eroe", updatedAt: 4 } }),
    [`${ID}/options-room`]: { reminders: true },
    "altra/estensione": { x: 1 },
  });
  from.storage.setItem(`${ID}/customBuffPresets`, "[{\"id\":\"b\"}]");
  from.storage.setItem(ACTOR_ARCHIVE_SERVER_KEY, "{\"key\":\"segreta\"}");
  from.fake.seed(COMBAT_LOG_DATABASE_NAME, { version: 2, stores: {
    sessions: { keyPath: "id", records: [{ id: "s1", roomId: ROOM, startedAt: 1 }] },
    events: { keyPath: "id", records: [{ id: "e1", sessionId: "s1", sequence: 1 }] },
  } });
  from.fake.seed(FIVE_TOOLS_ARCHIVE_DB_NAME, { version: 1, stores: {
    bookInfo: { keyPath: "key", records: [{ key: "mm", code: "MM", name: "Monster Manual" }] },
    bookData: { keyPath: "key", records: [{ key: "mm", data: { monster: [] } }] },
  } });
  await from.actorStore.update(ROOM, "actor", "eroe", (record) => ({ ...record, name: "Eroe", sections: { vitals: { rev: 3, at: 5, value: { hp: 7, hpMax: 10, updatedAt: 5 } } } }));
  await from.actorStore.update(CONTENT_LIBRARY_SPACE, "statblock", "goblin", (record) => ({ ...record, name: "Goblin", sections: { item: { rev: 1, at: 5, value: { name: "Goblin" } } } }));
  const exported = await exportCampaignData({ ...from, plugin: { version: "2.0.0", commit: "abc", platform: "obr" }, now });

  const to = place(ROOM);
  globalThis.indexedDB = to.indexedDB; // the combat log opens its database through the global
  const prepared = await prepareCampaignImport({ text: exported.json, ...to, sources: null, now });
  assert.equal(prepared.ok, true);
  assert.equal(prepared.plan.writesSomething, true);
  assert.equal(prepared.images, null);
  assert.equal(prepared.safety.name, "take-initiative-dati-2026-12-02-prima-dell-importazione.json");
  assert.match(prepared.lines.join("\n"), /Registri della stanza: schede: dal file; fazioni: dal file; opzioni della stanza: dal file/);
  assert.match(prepared.lines.join("\n"), /Libreria: 1 elemento nuovo/);
  const result = await applyCampaignImport(prepared, { ...to, notifyDirty: () => {}, notifyLibrary: () => {} });
  assert.deepEqual([result.room, result.local, result.records, result.library], [3, 1, 4, 1]);
  assert.equal(to.room["altra/estensione"], undefined);
  assert.equal(to.storage.getItem(ACTOR_ARCHIVE_SERVER_KEY), null);

  const again = await exportCampaignData({ ...to, plugin: { version: "2.0.0", commit: "abc", platform: "obr" }, now });
  assert.deepEqual(JSON.parse(again.json), JSON.parse(exported.json));

  // The same file once more: nothing to import.
  const twice = await prepareCampaignImport({ text: exported.json, ...to, sources: null, now });
  assert.equal(twice.plan.writesSomething, false);
  assert.match(twice.lines.at(-1), /Niente da importare/);
});
