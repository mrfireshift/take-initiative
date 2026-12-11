// Lot F3-5 (docs/PIANO_FASE_3.md of take-initiative-vtt): the file of Take Initiative's data, to move a campaign from
// one host to the other (Owlbear → the VTT, and back: decision F3-D6). Pure: what goes into the file, and what stays out.
//
// What goes in (decision F3-D5: everything that carries data):
// - the room's registries (TAKE_INITIATIVE_ROOM_METADATA_KEYS), as Owlbear holds them;
// - the local keys that carry data (options, presets, boss profiles, the local copies of the registries, the
//   archive's switches), raw, as the browser holds them;
// - the actor archive of the room and the content library, in the format of lot A6 (actorArchiveFileCore.js);
// - the other five databases: the records of the room where they are bound to one (Combat Log, history and recovery),
//   all of them where they are the browser's (5eTools archive, stat block texts, private packs).
// What stays out: the archive server's address and key, the archive's status, the places of the panels, diagnostics and
// probes, the payloads of menus in flight. The scenes' metadata stay out too: the backup of the scenes carries them.
import { ID } from "./constants.js";
import { TAKE_INITIATIVE_ROOM_METADATA_KEYS } from "./roomMetadataBudget.js";

export const CAMPAIGN_FILE_FORMAT = "take-initiative/campaign-data";
export const CAMPAIGN_FILE_VERSION = 1;

export const CAMPAIGN_ROOM_KEYS = TAKE_INITIATIVE_ROOM_METADATA_KEYS;

// The local keys that carry data, by name.
export const CAMPAIGN_LOCAL_KEYS = Object.freeze([
  `${ID}/options-local`,
  `${ID}/customAuraPresets`,
  `${ID}/customBuffPresets`,
  "com.thebigpicture.initiative/bossActionProfiles/v1",
  `${ID}/hpMemory/local`,
  `${ID}/initiativeCards/local`,
  `${ID}/factionRegistry/local`,
  `${ID}/actorVitals/local`,
  `${ID}/player-assignments/local`,
  `${ID}/statblock-import-prefs`,
  `${ID}/reference-rules-hidden-sources`,
  `${ID}/aoe-style`,
  `${ID}/party-glance/sort`,
  // The switches of the actor archive, of the content library and of the local history store: where the data are read.
  `${ID}/actor-archive`,
  `${ID}/content-library`,
  `${ID}/history-local-store`,
]);

// The local keys that carry data, by the start of their name (the rest of the name is a token's id).
export const CAMPAIGN_LOCAL_PREFIXES = Object.freeze([
  `${ID}/pc-attack-last-entry/`,
]);

// Never in the file, whatever the lists above say: the archive server's address and key.
export const CAMPAIGN_SECRET_KEYS = Object.freeze([
  `${ID}/actor-archive/server`,
]);

export function isCampaignLocalKey(key) {
  const name = String(key || "");
  if (!name || CAMPAIGN_SECRET_KEYS.includes(name)) return false;
  return CAMPAIGN_LOCAL_KEYS.includes(name) || CAMPAIGN_LOCAL_PREFIXES.some((prefix) => name.startsWith(prefix) && name.length > prefix.length);
}

// The databases read whole or by room. The actor archive is apart: it goes in the format of lot A6.
export const CAMPAIGN_DATABASES = Object.freeze([
  Object.freeze({ name: `${ID}.combat-log`, scope: "room", stores: Object.freeze(["sessions", "events"]) }),
  Object.freeze({ name: `${ID}.history-store`, scope: "room", stores: Object.freeze(["historyStores", "recoveryStores"]) }),
  Object.freeze({ name: `${ID}.fivetools-archive`, scope: "browser", stores: Object.freeze(["bookInfo", "bookData"]) }),
  Object.freeze({ name: `${ID}.monster-statblocks`, scope: "browser", stores: Object.freeze(["statblocks"]) }),
  Object.freeze({ name: `${ID}.private-packs`, scope: "browser", stores: Object.freeze(["packInfo", "packData"]) }),
  // DG-4 of the VTT: the monsters' models (the rooms' adoption marks stay in this browser).
  Object.freeze({ name: `${ID}.monster-models`, scope: "browser", stores: Object.freeze(["models"]) }),
]);

const isObject = (value) => !!value && typeof value === "object" && !Array.isArray(value);

// The records of a database's stores that belong in the file: the room's for a database bound to rooms (a Combat Log
// event goes with its session), all for one of the browser's. { store: records }.
export function campaignDatabaseRecords(database, stores, roomId) {
  const out = {};
  const room = String(roomId || "");
  if (database.scope !== "room") {
    for (const store of database.stores) out[store] = Array.isArray(stores?.[store]) ? stores[store] : [];
    return out;
  }
  const ofRoom = (records) => (Array.isArray(records) ? records : []).filter((record) => isObject(record) && !!room && record.roomId === room);
  if (database.name === `${ID}.combat-log`) {
    out.sessions = ofRoom(stores?.sessions);
    const sessions = new Set(out.sessions.map((session) => session.id));
    out.events = (Array.isArray(stores?.events) ? stores.events : []).filter((event) => isObject(event) && sessions.has(event.sessionId));
    return out;
  }
  for (const store of database.stores) out[store] = ofRoom(stores?.[store]);
  return out;
}

// The room's registries among the room's metadata.
export function campaignRoomMetadata(metadata) {
  const out = {};
  for (const key of CAMPAIGN_ROOM_KEYS) if (isObject(metadata) && metadata[key] !== undefined) out[key] = metadata[key];
  return out;
}

// The local keys that carry data among those of the browser: { key: raw string }.
export function campaignLocalEntries(entries) {
  const out = {};
  for (const [key, value] of entries || []) if (isCampaignLocalKey(key) && typeof value === "string") out[key] = value;
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
}

export function campaignFileName(now = Date.now()) {
  const day = new Date(now).toISOString().slice(0, 10);
  return `take-initiative-dati-${day}.json`;
}

export function campaignFileContent({
  roomId = "", plugin = {}, now = Date.now(), room = {}, local = {}, actorArchive = null, databases = {},
} = {}) {
  return {
    format: CAMPAIGN_FILE_FORMAT,
    version: CAMPAIGN_FILE_VERSION,
    exportedAt: new Date(now).toISOString(),
    roomId: String(roomId || ""),
    plugin: {
      version: String(plugin.version || ""),
      commit: String(plugin.commit || ""),
      platform: String(plugin.platform || ""),
    },
    room,
    local,
    actorArchive,
    databases,
  };
}

// What the file holds, in numbers: for the message after the export and for the plan of the import.
export function campaignContentCounts(content) {
  const databases = {};
  for (const [name, database] of Object.entries(content?.databases || {})) {
    databases[name] = Object.fromEntries(Object.entries(database?.stores || {}).map(([store, records]) => [store, Array.isArray(records) ? records.length : 0]));
  }
  return {
    room: Object.keys(content?.room || {}).length,
    local: Object.keys(content?.local || {}).length,
    actorRecords: (content?.actorArchive?.room?.records?.length || 0),
    libraryRecords: (content?.actorArchive?.library?.records?.length || 0),
    databases,
  };
}

// The counts in words, for the GM.
export function campaignCountsText(counts) {
  const sum = (name) => Object.values(counts.databases?.[name] || {}).reduce((total, value) => total + value, 0);
  const sessions = counts.databases?.[`${ID}.combat-log`]?.sessions || 0;
  const parts = [
    `${counts.room} registri della stanza`,
    `${counts.local} chiavi locali`,
    `${counts.actorRecords} voci dell'archivio degli attori`,
    `${counts.libraryRecords} della libreria`,
    `${sessions} sessioni del registro dei combattimenti`,
    `${sum(`${ID}.history-store`)} cronologie`,
    `${counts.databases?.[`${ID}.fivetools-archive`]?.bookInfo || 0} libri 5eTools`,
    `${counts.databases?.[`${ID}.monster-statblocks`]?.statblocks || 0} statblock`,
    `${counts.databases?.[`${ID}.private-packs`]?.packInfo || 0} pacchetti privati`,
    `${counts.databases?.[`${ID}.monster-models`]?.models || 0} modelli di mostri`,
  ];
  return parts.join(", ");
}
