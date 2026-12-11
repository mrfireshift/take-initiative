// Lot F3-6 (docs/PIANO_FASE_3.md of take-initiative-vtt): the file of Take Initiative's data (lot F3-5) back into a room
// and a browser. Pure: what the file holds, how it meets what is already there, and what the import would change.
//
// The rules, section by section (as lot A6, decision G1: the newer one stays):
// - the room's registries made of dated entries (factions, memory by name, cards, actors' hit points) are merged entry
//   by entry, the newer entry staying; an entry the room has not is added. The other registries (options of the room,
//   shared interface, speed check, players assigned) carry no date: the file's value is taken, as the GM asked for it;
// - the local keys the same way: the local copies of the registries merged, the others taken from the file;
// - the actor archive through lot A6 (actorArchiveFileCore.js); the content library element by element, the newer one
//   staying, with the date the library orders by (contentLibraryDate);
// - the databases record by record: a record the browser has not is added; one it has stays, unless the file's is newer
//   (updatedAt, touchedAt). The records bound to a room pass to the open room when the file is of another one.
// In the VTT the keys made with a picture's address (factions, cards, the memory by name, the archive's card keys) pass
// to the address the picture has in the VTT (rekeyCampaignImages), from the sources the host gives (imageSources).
import { ID } from "./constants.js";
import { canonicalImageUrl } from "./factionRegistryCore.js";
import {
  ROOM_CARD_ALIAS_FIELD,
  isPackedInitiativeCardRegistry,
  packInitiativeCardRegistryForRoom,
  unpackInitiativeCardRegistryFromRoom,
} from "./initiativeCardRegistryCore.js";
import { compactOwnedRoomMetadata } from "./roomMetadataBudget.js";
import { ownedRoomMetadataBudgetEntries } from "./roomMetadataBudgetEntries.js";
import { roomBudgetPrunedText } from "./roomBudgetNoticeCore.js";
import { ACTOR_ARCHIVE_KIND_ACTOR, ACTOR_ARCHIVE_KIND_CARD_KEY, actorArchiveSectionNames } from "./actorArchiveCore.js";
import { CONTENT_LIBRARY_SECTION, contentLibraryDate } from "./contentLibraryCore.js";
import { actorArchiveImportPlan, parseActorArchiveFile } from "./actorArchiveFileCore.js";
import {
  CAMPAIGN_DATABASES,
  CAMPAIGN_FILE_FORMAT,
  CAMPAIGN_FILE_VERSION,
  campaignLocalEntries,
  campaignRoomMetadata,
} from "./campaignTransferCore.js";

const isObject = (value) => !!value && typeof value === "object" && !Array.isArray(value);
const number = (value) => (Number.isFinite(Number(value)) ? Math.max(0, Number(value)) : 0);

// JSON with the object keys sorted: two values that differ only in key order are the same value.
function stableJson(value) {
  return JSON.stringify(value ?? null, (key, candidate) => (
    isObject(candidate) ? Object.fromEntries(Object.keys(candidate).sort().map((name) => [name, candidate[name]])) : candidate
  ));
}

const clone = (value) => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));

// The date of an entry or a record, for "the newer one stays": the cards' and factions' updatedAt, the memory by name's
// t and tAtt, the recovery journal's touchedAt.
export function campaignEntryTime(entry) {
  return Math.max(number(entry?.updatedAt), number(entry?.t), number(entry?.tAtt), number(entry?.touchedAt));
}

// ---- The file ----

const NOT_A_FILE = "Il file non è un file dei dati di Take Initiative.";

// The file's text as the import reads it: { ok: true, content } or { ok: false, error } in the GM's words. What is not
// one of the file's sections is left out (secret keys too, whatever the file says).
export function parseCampaignFile(text) {
  let data = null;
  try { data = JSON.parse(String(text ?? "")); } catch { return { ok: false, error: NOT_A_FILE }; }
  if (!isObject(data) || data.format !== CAMPAIGN_FILE_FORMAT) return { ok: false, error: NOT_A_FILE };
  const version = Math.floor(Number(data.version));
  if (!Number.isFinite(version) || version < 1) return { ok: false, error: NOT_A_FILE };
  if (version > CAMPAIGN_FILE_VERSION) {
    return { ok: false, error: "Il file viene da una versione più nuova del plugin: aggiorna il plugin e riprova." };
  }
  const databases = {};
  for (const database of CAMPAIGN_DATABASES) {
    const read = data.databases?.[database.name];
    if (!isObject(read) || !isObject(read.stores)) continue;
    const stores = {};
    for (const store of database.stores) stores[store] = (Array.isArray(read.stores[store]) ? read.stores[store] : []).filter(isObject);
    databases[database.name] = { version: Math.floor(number(read.version)), scope: database.scope, stores };
  }
  const archive = (value) => (isObject(value) ? value : null);
  return {
    ok: true,
    content: {
      roomId: String(data.roomId || ""),
      exportedAt: String(data.exportedAt || ""),
      plugin: {
        version: String(data.plugin?.version || ""),
        commit: String(data.plugin?.commit || ""),
        platform: String(data.plugin?.platform || ""),
      },
      room: campaignRoomMetadata(data.room),
      local: campaignLocalEntries(Object.entries(isObject(data.local) ? data.local : {})),
      actorArchive: { room: archive(data.actorArchive?.room), library: archive(data.actorArchive?.library) },
      databases,
    },
  };
}

// ---- The pictures' addresses (in the VTT) ----

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const OWLBEAR_ITEM = new RegExp(`(?:^|/)items/(${UUID})(?:\\.[a-z0-9]+)?$`, "i");
const PACKAGE_PREFIX = "assets/images/items/";

// The id of Owlbear's asset in one of its addresses (https://images.owlbear.rodeo/<owner>/items/<id>.<ext>) or in a path
// of a backup's package (assets/images/items/<id>.<ext>): the same id in both (esito di F3-3), "" otherwise.
export function owlbearAssetId(url) {
  const raw = String(url ?? "").trim().split(/[?#]/, 1)[0];
  let path = raw;
  if (/^https?:\/\//i.test(raw)) {
    try {
      const parsed = new URL(raw);
      if (!/(^|\.)owlbear\.rodeo$/i.test(parsed.hostname)) return "";
      path = parsed.pathname;
    } catch {
      return "";
    }
  } else if (!raw.startsWith(PACKAGE_PREFIX)) return "";
  const match = OWLBEAR_ITEM.exec(path);
  return match ? match[1].toLowerCase() : "";
}

// An address the data were written with outside the VTT: a remote one, or a path of a backup.
const isForeignAddress = (url) => /^https?:\/\//i.test(url) || url.startsWith(PACKAGE_PREFIX);

// From the host's sources, the function that gives a picture's address in the VTT for its address in the data, or null
// when it is not in the VTT. null when the host gave nothing to go by.
export function campaignImageResolver(sources) {
  const exact = new Map();
  const byAsset = new Map();
  for (const entry of Array.isArray(sources?.items) ? sources.items : []) {
    const from = String(entry?.from || "").trim();
    const to = String(entry?.to || "").trim();
    if (!from || !to) continue;
    const canonical = canonicalImageUrl(from);
    if (/^https?:\/\//i.test(canonical) && !exact.has(canonical)) exact.set(canonical, to);
    const id = owlbearAssetId(from);
    if (id && !byAsset.has(id)) byAsset.set(id, to);
  }
  for (const entry of Array.isArray(sources?.library) ? sources.library : []) {
    const id = String(entry?.id || "").trim().toLowerCase();
    const to = String(entry?.to || "").trim();
    if (id && to && !byAsset.has(id)) byAsset.set(id, to);
  }
  if (!exact.size && !byAsset.size) return null;
  return (url) => {
    const raw = String(url ?? "").trim();
    if (!raw) return null;
    const hit = exact.get(canonicalImageUrl(raw));
    if (hit) return hit;
    const id = owlbearAssetId(raw);
    return (id && byAsset.get(id)) || null;
  };
}

const ROOM_FACTIONS = `${ID}/factionRegistry`;
const ROOM_HP_MEMORY = `${ID}/hpMemory`;
const ROOM_CARDS = `${ID}/initiativeCards`;
const ROOM_VITALS = `${ID}/actorVitals`;
const ROOM_PLAYERS = `${ID}/playerAssignments`;

// Two entries under the same key once moved: the newer stays.
function renamedKeys(map, rename) {
  if (!isObject(map)) return map;
  const out = {};
  for (const [key, entry] of Object.entries(map)) {
    const next = rename(key);
    if (!(next in out) || campaignEntryTime(entry) > campaignEntryTime(out[next])) out[next] = entry;
  }
  return out;
}

function parsedJson(text) {
  try { return JSON.parse(text); } catch { return undefined; }
}

/**
 * The file's content with the keys made of a picture's address moved to the address the picture has in the VTT.
 * { content, moved, missing }: how many keys moved, and the addresses not found in the VTT (their keys stay as they
 * are: a token with that picture would never have them anyway).
 */
export function rekeyCampaignImages(content, resolve) {
  const next = clone(content);
  let moved = 0;
  const missing = new Set();
  const move = (url) => {
    if (typeof resolve !== "function" || !isForeignAddress(url)) return url;
    const to = resolve(url);
    if (to) { moved += 1; return to; }
    missing.add(canonicalImageUrl(url));
    return url;
  };
  const factionKey = (key) => (key.startsWith("name:") ? key : move(key));
  const assetKey = (key) => (key.startsWith("asset:") ? `asset:${move(key.slice(6))}` : key);
  const hpKey = (key) => {
    const at = key.indexOf("||");
    return at < 0 ? key : `${key.slice(0, at)}||${move(key.slice(at + 2))}`;
  };
  const cards = (value) => {
    const packed = isPackedInitiativeCardRegistry(value);
    const registry = renamedKeys(packed ? unpackInitiativeCardRegistryFromRoom(value) : value, assetKey);
    if (!isObject(registry)) return value;
    for (const entry of Object.values(registry)) {
      if (isObject(entry) && typeof entry[ROOM_CARD_ALIAS_FIELD] === "string") entry[ROOM_CARD_ALIAS_FIELD] = assetKey(entry[ROOM_CARD_ALIAS_FIELD]);
    }
    return packed ? packInitiativeCardRegistryForRoom(registry) : registry;
  };
  const rooms = [
    [ROOM_FACTIONS, (value) => renamedKeys(value, factionKey)],
    [ROOM_HP_MEMORY, (value) => renamedKeys(value, hpKey)],
    [ROOM_CARDS, cards],
  ];
  for (const [key, change] of rooms) {
    if (next.room?.[key] !== undefined) next.room[key] = change(next.room[key]);
    const local = `${key}/local`;
    if (typeof next.local?.[local] === "string") {
      const value = parsedJson(next.local[local]);
      if (value !== undefined) next.local[local] = JSON.stringify(change(value));
    }
  }
  for (const file of [next.actorArchive?.room, next.actorArchive?.library]) {
    for (const record of Array.isArray(file?.records) ? file.records : []) {
      if (record?.kind === ACTOR_ARCHIVE_KIND_CARD_KEY && typeof record.id === "string") record.id = assetKey(record.id);
      const card = record?.sections?.card;
      if (isObject(card) && Array.isArray(card.keys)) card.keys = card.keys.map((key) => (typeof key === "string" ? assetKey(key) : key));
    }
  }
  return { content: next, moved, missing: [...missing].sort() };
}

// ---- Merging ----

// The registries merged entry by entry: dated (the newer stays) or not (the file's stays); field: where the map is.
const REGISTRY_RULES = Object.freeze({
  [ROOM_FACTIONS]: { dated: true },
  [ROOM_HP_MEMORY]: { dated: true },
  [ROOM_CARDS]: { dated: true },
  [ROOM_VITALS]: { dated: true, field: "actors" },
  [ROOM_PLAYERS]: { dated: false },
  [`${ROOM_FACTIONS}/local`]: { dated: true },
  [`${ROOM_HP_MEMORY}/local`]: { dated: true },
  [`${ROOM_CARDS}/local`]: { dated: true },
  [`${ROOM_VITALS}/local`]: { dated: true, field: "actors" },
});

function mergeEntries(current, incoming, dated) {
  const value = { ...(isObject(current) ? current : {}) };
  const counts = { added: 0, replaced: 0, older: 0, same: 0 };
  for (const [key, entry] of Object.entries(isObject(incoming) ? incoming : {})) {
    if (!(key in value)) { value[key] = entry; counts.added += 1; continue; }
    if (stableJson(value[key]) === stableJson(entry)) { counts.same += 1; continue; }
    if (!dated || campaignEntryTime(entry) > campaignEntryTime(value[key])) { value[key] = entry; counts.replaced += 1; continue; }
    counts.older += 1;
  }
  return { value, ...counts };
}

const entriesCount = (value, field) => {
  const map = field ? value?.[field] : value;
  return isObject(map) ? Object.keys(map).length : 1;
};

/**
 * One registry of the room (or its local copy) with the file's: { value, status, added, replaced, older, same }.
 * status: "new" (not there), "same", "merged" (entry by entry), "replaced" (the file's value taken).
 */
// The stamps Take Initiative puts on a whole value it rewrites (options, shared interface): a value that differs from
// another only in them is the same value. Take Initiative rewrites them when a room loads (esito di F3-7, A3).
const VALUE_STAMPS = Object.freeze(["updatedAt", "at"]);

function withoutStamps(value) {
  if (!isObject(value)) return value;
  const rest = { ...value };
  for (const field of VALUE_STAMPS) delete rest[field];
  return rest;
}

// True when the two values differ at most in their stamps.
export function sameCampaignValue(current, incoming) {
  return stableJson(withoutStamps(current)) === stableJson(withoutStamps(incoming));
}

export function mergeCampaignRegistry(key, current, incoming) {
  const rule = REGISTRY_RULES[key];
  if (current === undefined || current === null) {
    const count = rule ? entriesCount(isPackedInitiativeCardRegistry(incoming) ? unpackInitiativeCardRegistryFromRoom(incoming) : incoming, rule.field) : 1;
    return { value: clone(incoming), status: "new", added: count, replaced: 0, older: 0, same: 0 };
  }
  if (stableJson(current) === stableJson(incoming)) return { value: current, status: "same", added: 0, replaced: 0, older: 0, same: 1 };
  if (!rule || !isObject(current) || !isObject(incoming)) {
    if (sameCampaignValue(current, incoming)) return { value: current, status: "same", added: 0, replaced: 0, older: 0, same: 1 };
    return { value: clone(incoming), status: "replaced", added: 0, replaced: 1, older: 0, same: 0 };
  }
  const packed = isPackedInitiativeCardRegistry(current) || isPackedInitiativeCardRegistry(incoming);
  const plainCurrent = isPackedInitiativeCardRegistry(current) ? unpackInitiativeCardRegistryFromRoom(current) : current;
  const plainIncoming = isPackedInitiativeCardRegistry(incoming) ? unpackInitiativeCardRegistryFromRoom(incoming) : incoming;
  const merged = rule.field
    ? mergeEntries(plainCurrent?.[rule.field], plainIncoming?.[rule.field], rule.dated)
    : mergeEntries(plainCurrent, plainIncoming, rule.dated);
  let value = rule.field ? { ...clone(plainIncoming), ...clone(plainCurrent), [rule.field]: merged.value } : merged.value;
  if (packed) value = packInitiativeCardRegistryForRoom(value);
  const changed = merged.added + merged.replaced > 0;
  return {
    value: changed ? clone(value) : current,
    status: changed ? "merged" : "same",
    added: merged.added,
    replaced: merged.replaced,
    older: merged.older,
    same: merged.same,
  };
}

// The key of each store's records (the keyPath its module creates it with).
export const CAMPAIGN_DATABASE_KEY_PATHS = Object.freeze({
  sessions: "id",
  events: "id",
  historyStores: "storeId",
  recoveryStores: "scopeId",
  bookInfo: "key",
  bookData: "key",
  statblocks: "key",
  packInfo: "key",
  packData: "key",
});

// The records of a database bound to rooms that carry the room's id.
const ROOM_BOUND_STORES = new Set(["sessions", "historyStores", "recoveryStores"]);

// One database's records with the browser's: { writes: { store: records }, added, replaced, kept, same }.
export function mergeCampaignDatabase(database, incomingStores, currentStores, { roomId = "", moveRoom = false } = {}) {
  const writes = {};
  const counts = { added: 0, replaced: 0, kept: 0, same: 0 };
  for (const store of database.stores) {
    const keyPath = CAMPAIGN_DATABASE_KEY_PATHS[store];
    const held = new Map((Array.isArray(currentStores?.[store]) ? currentStores[store] : [])
      .filter((record) => isObject(record) && record[keyPath] !== undefined)
      .map((record) => [stableJson(record[keyPath]), record]));
    const out = [];
    for (const raw of Array.isArray(incomingStores?.[store]) ? incomingStores[store] : []) {
      if (!isObject(raw) || raw[keyPath] === undefined || raw[keyPath] === null) continue;
      const record = clone(raw);
      if (moveRoom && database.scope === "room" && ROOM_BOUND_STORES.has(store) && roomId) record.roomId = roomId;
      const current = held.get(stableJson(record[keyPath]));
      if (!current) { out.push(record); counts.added += 1; continue; }
      if (stableJson(current) === stableJson(record)) { counts.same += 1; continue; }
      if (campaignEntryTime(record) > campaignEntryTime(current)) { out.push(record); counts.replaced += 1; continue; }
      counts.kept += 1;
    }
    if (out.length) writes[store] = out;
  }
  return { writes, ...counts };
}

// The content library's elements of the file (stat blocks, boss profiles, buffs, auras) with the library's:
// { writes: [{ kind, id, name, value }], added, newer, older, same }.
export function libraryImportPlan(currentRecords, file) {
  const held = new Map((Array.isArray(currentRecords) ? currentRecords : [])
    .filter((record) => isObject(record))
    .map((record) => [`${record.kind}|${record.id}`, record.sections?.[CONTENT_LIBRARY_SECTION]?.value ?? null]));
  const plan = { writes: [], added: 0, newer: 0, older: 0, same: 0 };
  for (const record of Array.isArray(file?.records) ? file.records : []) {
    const kind = String(record?.kind || "");
    const id = String(record?.id || "");
    const value = record?.sections?.[CONTENT_LIBRARY_SECTION];
    if (!id || kind === ACTOR_ARCHIVE_KIND_ACTOR || kind === ACTOR_ARCHIVE_KIND_CARD_KEY
      || !actorArchiveSectionNames(kind).includes(CONTENT_LIBRARY_SECTION) || !isObject(value)) continue;
    const current = held.get(`${kind}|${id}`) ?? null;
    if (current === null) plan.added += 1;
    else if (stableJson(current) === stableJson(value)) { plan.same += 1; continue; }
    else if (contentLibraryDate(value) > contentLibraryDate(current)) plan.newer += 1;
    else { plan.older += 1; continue; }
    plan.writes.push({ kind, id, name: String(record.name || ""), value: clone(value) });
  }
  return plan;
}

// ---- The plan ----

/**
 * What the import would do, from the file's content (already moved to the VTT's addresses) and what the room and the
 * browser hold now. current: { roomId, roomMetadata (all of the room's), local: { key: text }, databases: { name:
 * { stores } }, actorRecords, libraryRecords }. cardsBudgetBytes: the cards' space in the room, as the background
 * reckons it (roomCardsBudgetBytes; undefined for the default one).
 *
 * The room's registries fit its space the way the GM's background fits them at start-up: what the import writes is
 * what stays. The entries that do not fit stay in this browser's copies, which the file fills too. Since lot L1a of the
 * VTT's docs/PIANO_FASE_5.md, a room without a ceiling (roomUnlimited, the VTT's host) takes them whole.
 */
export function planCampaignImport(content, current, { cardsBudgetBytes, roomUnlimited = false } = {}) {
  const roomId = String(current?.roomId || "");
  const sameRoom = !!content.roomId && content.roomId === roomId;
  const warnings = [];

  // The room's registries.
  const roomWrites = {};
  const roomRows = [];
  const roomNow = isObject(current?.roomMetadata) ? current.roomMetadata : {};
  for (const [key, incoming] of Object.entries(content.room || {})) {
    const merged = mergeCampaignRegistry(key, roomNow[key], incoming);
    const row = { key, status: merged.status, added: merged.added, replaced: merged.replaced, older: merged.older, same: merged.same, trimmed: false };
    if (merged.status !== "same") roomWrites[key] = merged.value;
    roomRows.push(row);
  }
  let roomTooBig = false;
  let roomTrimmed = "";
  // Lot L1a of the VTT's docs/PIANO_FASE_5.md: a room without a ceiling (roomUnlimited) takes the registries whole.
  if (Object.keys(roomWrites).length && !roomUnlimited) {
    const fitted = compactOwnedRoomMetadata({ ...roomNow, ...roomWrites }, ownedRoomMetadataBudgetEntries({ cardsBudgetBytes }));
    if (!fitted.fitsHard) {
      roomTooBig = true;
      for (const key of Object.keys(roomWrites)) delete roomWrites[key];
      warnings.push("I registri non entrano nello spazio della stanza: la stanza resta com'è.");
    } else if (fitted.pruned) {
      // A registry of the room's own may shrink to make space for the file's: it is written shrunk now rather than at
      // the next start-up.
      for (const [key, value] of Object.entries(fitted.updates)) {
        roomWrites[key] = value;
        const row = roomRows.find((entry) => entry.key === key);
        if (row) row.trimmed = true;
      }
      // What fits may be what the room already holds (the same file again): nothing to write.
      for (const row of roomRows) {
        if (!Object.hasOwn(roomWrites, row.key) || JSON.stringify(roomWrites[row.key]) !== JSON.stringify(roomNow[row.key])) continue;
        delete roomWrites[row.key];
        Object.assign(row, { status: "same", added: 0, replaced: 0 });
      }
      roomTrimmed = roomBudgetPrunedText(fitted);
      if (roomTrimmed) {
        const cardsShort = Object.hasOwn(fitted.updates, ROOM_CARDS) && cardsBudgetBytes === undefined;
        warnings.push(`Non entrano nello spazio della stanza, e restano solo in questo browser: ${roomTrimmed}.`
          + (cardsShort ? " Con l'archivio degli attori acceso e il server impostato, le schede hanno più spazio: imposta il server in Dati → Fonti e scegli di nuovo il file." : ""));
      }
    }
  }

  // The local keys.
  const localWrites = {};
  const local = { added: 0, replaced: 0, merged: 0, same: 0 };
  const localNow = isObject(current?.local) ? current.local : {};
  for (const [key, text] of Object.entries(content.local || {})) {
    const held = localNow[key];
    if (held === undefined || held === null) { localWrites[key] = text; local.added += 1; continue; }
    if (held === text) { local.same += 1; continue; }
    if (REGISTRY_RULES[key]) {
      const currentValue = parsedJson(held);
      const incomingValue = parsedJson(text);
      if (currentValue !== undefined && incomingValue !== undefined) {
        const merged = mergeCampaignRegistry(key, currentValue, incomingValue);
        if (merged.status === "same") local.same += 1;
        else { localWrites[key] = JSON.stringify(merged.value); local.merged += 1; }
        continue;
      }
    }
    const currentValue = parsedJson(held);
    const incomingValue = parsedJson(text);
    if (currentValue !== undefined && incomingValue !== undefined && sameCampaignValue(currentValue, incomingValue)) { local.same += 1; continue; }
    localWrites[key] = text;
    local.replaced += 1;
  }

  // The actor archive and the content library (lot A6).
  const archivePlan = (file, records) => {
    if (!file) return null;
    const parsed = parseActorArchiveFile(JSON.stringify(file));
    if (!parsed.ok) return { ok: false, error: parsed.error };
    const plan = actorArchiveImportPlan(records, parsed.records);
    return { ok: true, writes: plan.writes.length, actors: plan.actors, hpOnly: plan.hpOnly, cards: plan.cards, older: plan.older, same: plan.same };
  };
  const archive = {
    room: archivePlan(content.actorArchive?.room, current?.actorRecords),
    library: content.actorArchive?.library ? libraryImportPlan(current?.libraryRecords, content.actorArchive.library) : null,
  };
  if (archive.room && !archive.room.ok) warnings.push(`Archivio degli attori: ${archive.room.error}`);

  // The databases.
  const databases = {};
  for (const database of CAMPAIGN_DATABASES) {
    const incoming = content.databases?.[database.name];
    if (!incoming) continue;
    databases[database.name] = mergeCampaignDatabase(database, incoming.stores, current?.databases?.[database.name]?.stores, {
      roomId, moveRoom: !sameRoom,
    });
  }

  if (!sameRoom && content.roomId) warnings.push("Il file viene da un'altra stanza: i dati della stanza passano a questa.");
  const writesSomething = Object.keys(roomWrites).length > 0 || Object.keys(localWrites).length > 0
    || (archive.room?.ok && archive.room.writes > 0) || (archive.library?.writes.length ?? 0) > 0
    || Object.values(databases).some((plan) => Object.keys(plan.writes).length > 0);
  return {
    roomId: content.roomId,
    currentRoomId: roomId,
    sameRoom,
    exportedAt: content.exportedAt,
    plugin: content.plugin,
    room: { writes: roomWrites, rows: roomRows, tooBig: roomTooBig, trimmed: roomTrimmed },
    local: { writes: localWrites, ...local },
    archive,
    databases,
    warnings,
    writesSomething,
  };
}

// ---- In words ----

const REGISTRY_LABELS = Object.freeze({
  [ROOM_FACTIONS]: "fazioni",
  [ROOM_HP_MEMORY]: "PF per nome",
  [ROOM_CARDS]: "schede",
  [ROOM_VITALS]: "PF dei personaggi",
  [ROOM_PLAYERS]: "giocatori assegnati",
  [`${ID}/options-room`]: "opzioni della stanza",
  [`${ID}/ui`]: "interfaccia condivisa",
  [`${ID}/speed-check-control`]: "controllo della velocità",
});

export function registryLabel(key) {
  return REGISTRY_LABELS[key] || key;
}

const DATABASE_LABELS = Object.freeze({
  [`${ID}.combat-log`]: "registro dei combattimenti",
  [`${ID}.history-store`]: "Cronologia",
  [`${ID}.fivetools-archive`]: "archivio 5eTools",
  [`${ID}.monster-statblocks`]: "testi degli statblock",
  [`${ID}.private-packs`]: "pacchetti privati",
});

// "1 voce", "2 voci": the count with its word.
const count = (value, one, many) => `${value} ${value === 1 ? one : many}`;

function registryRowText(row) {
  const label = registryLabel(row.key);
  const short = row.trimmed ? " (non tutto entra nella stanza)" : "";
  if (row.status === "same") return `${label}: niente da cambiare${short}`;
  if (row.status === "new") return `${label}: dal file${short}`;
  if (row.status === "replaced") return `${label}: dal file, al posto di quello della stanza${short}`;
  const parts = [];
  if (row.added) parts.push(count(row.added, "voce nuova", "voci nuove"));
  if (row.replaced) parts.push(count(row.replaced, "più recente", "più recenti"));
  if (row.older) parts.push(count(row.older, "più vecchia lasciata", "più vecchie lasciate"));
  return `${label}: ${parts.join(", ")}${short}`;
}

// The plan in lines, for the GM.
export function campaignImportPlanLines(plan, images = null) {
  const lines = [];
  const day = plan.exportedAt ? plan.exportedAt.slice(0, 10) : "?";
  lines.push(`File esportato il ${day} da Take Initiative ${plan.plugin?.version || "?"} (${plan.plugin?.platform === "vtt" ? "VTT" : "Owlbear"}).`);
  if (plan.room.rows.length) lines.push(`Registri della stanza: ${plan.room.rows.map(registryRowText).join("; ")}.`);
  const local = plan.local;
  if (local.added + local.replaced + local.merged + local.same) {
    lines.push(`Chiavi del browser: ${count(local.added, "nuova", "nuove")}, ${local.replaced} dal file, ${count(local.merged, "unita", "unite")}, ${count(local.same, "uguale", "uguali")}.`);
  }
  const archiveText = (label, plan) => {
    if (!plan?.ok) return null;
    if (!plan.writes) return `${label}: niente da prendere (${count(plan.same, "sezione uguale", "sezioni uguali")}, ${count(plan.older, "più vecchia lasciata", "più vecchie lasciate")}).`;
    return `${label}: ${count(plan.writes, "sezione", "sezioni")} da prendere (${count(plan.actors, "personaggio", "personaggi")}, ${plan.hpOnly} solo PF, ${count(plan.cards, "scheda", "schede")} senza personaggio); ${count(plan.older, "più vecchia lasciata", "più vecchie lasciate")}.`;
  };
  const archive = archiveText("Archivio degli attori", plan.archive.room);
  if (archive) lines.push(archive);
  const library = plan.archive.library;
  if (library && library.added + library.newer + library.older + library.same) {
    lines.push(`Libreria: ${count(library.added, "elemento nuovo", "elementi nuovi")}, ${count(library.newer, "più recente", "più recenti")}, ${count(library.older, "più vecchio lasciato", "più vecchi lasciati")}, ${count(library.same, "uguale", "uguali")}.`);
  }
  const databaseParts = Object.entries(plan.databases).map(([name, merged]) => {
    const parts = [];
    if (merged.added) parts.push(count(merged.added, "nuovo", "nuovi"));
    if (merged.replaced) parts.push(count(merged.replaced, "più recente", "più recenti"));
    if (merged.kept) parts.push(count(merged.kept, "lasciato", "lasciati"));
    if (merged.same) parts.push(count(merged.same, "uguale", "uguali"));
    return `${DATABASE_LABELS[name] || name} ${parts.length ? parts.join(", ") : "vuoto"}`;
  });
  if (databaseParts.length) lines.push(`Record: ${databaseParts.join("; ")}.`);
  if (images) {
    lines.push(images.missing.length
      ? `Immagini: ${count(images.moved, "chiave passa", "chiavi passano")} all'indirizzo del VTT; ${images.missing.length === 1 ? "1 immagine non è nel VTT, le sue chiavi restano" : `${images.missing.length} immagini non sono nel VTT, le loro chiavi restano`} come sono.`
      : `Immagini: ${count(images.moved, "chiave passa", "chiavi passano")} all'indirizzo del VTT.`);
  }
  lines.push(...plan.warnings);
  if (!plan.writesSomething) lines.push("Niente da importare: la stanza e il browser hanno già tutto.");
  return lines;
}
