// L1b-3 of the VTT's docs/PIANO_FASE_5.md (F5-D6, F5-D13–F5-D15 (a)): the records Take Initiative already has in the
// browser of the VTT, brought to the server once per browser. The GM's window does it the first time it opens each
// database: of the campaign's databases the records of this campaign (the filter of the campaign's file, phase 3), of
// the library's all of them. A record the server lacks is added; one it has stays, but for the actor archive, where
// the newer section stays (decision G1 of the archive's file). The browser's copy is left as it is.
import { ID } from "../../constants.js";
import { CAMPAIGN_DATABASES, campaignDatabaseRecords } from "../../campaignTransferCore.js";
import { actorArchiveImportAccepts } from "../../actorArchiveFileCore.js";
import { mergeIntoArchive } from "./recordDatabase.js";

const ACTOR_ARCHIVE = `${ID}.actor-archive`;
// DG-4 of the VTT's docs/STUDIO_DATI_DI_GIOCO.md: the monsters' models are the library's too (DG-D7 (a)).
const LIBRARY_DATABASES = new Set(["fivetools-archive", "monster-statblocks", "private-packs", "monster-models"]);
export const RECORDS_MOVED_KEY = "take-initiative-vtt/records-moved";
export const RECORDS_MOVED_NOTICE = "Dati del browser portati sul server.";

// Where a database of Take Initiative lives in the VTT: the library's (the same for every campaign) or the campaign's.
export function recordDatabasePlace(name) {
  return LIBRARY_DATABASES.has(String(name).split(".").pop()) ? "library" : "campaign";
}

// The mark, in this browser, that a database was brought: once for the library's, once per campaign for the others.
export function recordsMovedKey(name, place, roomId) {
  return `${RECORDS_MOVED_KEY}/${place === "library" ? "library" : roomId}/${name}`;
}

const names = (list) => Array.from({ length: list?.length ?? 0 }, (_, index) => list.item ? list.item(index) : list[index]);

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("indexeddb-request-failed"));
  });
}

// A database of the browser, with its stores' key paths and indexes, or null when the browser does not have it (it is
// not made by asking).
export async function readBrowserDatabase(indexedDB, name) {
  if (typeof indexedDB?.open !== "function") return null;
  if (typeof indexedDB.databases === "function") {
    const list = await indexedDB.databases().catch(() => null);
    if (Array.isArray(list) && !list.some((entry) => entry?.name === name)) return null;
  }
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open(name);
    let created = false;
    request.onupgradeneeded = (event) => {
      if (!event.oldVersion) { created = true; request.transaction?.abort(); }
    };
    request.onsuccess = () => {
      if (created) { request.result.close(); resolve(null); } else resolve(request.result);
    };
    request.onerror = () => (created ? resolve(null) : reject(request.error || new Error("indexeddb-open-failed")));
  });
  if (!db) return null;
  try {
    const stores = {};
    for (const storeName of names(db.objectStoreNames)) {
      const store = db.transaction(storeName, "readonly").objectStore(storeName);
      const indexes = {};
      for (const indexName of names(store.indexNames)) {
        const index = store.index(indexName);
        indexes[indexName] = { keyPath: index.keyPath, unique: !!index.unique };
      }
      stores[storeName] = { keyPath: store.keyPath ?? null, indexes, records: await requestResult(store.getAll()) };
    }
    return { version: db.version, stores };
  } finally {
    db.close();
  }
}

// The records of a database that go to this campaign's server (F5-D13 (a)). null for a database not known here.
export function recordsForServer(name, stores, roomId) {
  if (recordDatabasePlace(name) === "library") return stores;
  const room = String(roomId || "");
  if (!room) return null;
  if (name === ACTOR_ARCHIVE) {
    const ofRoom = (records) => (Array.isArray(records) ? records : []).filter((record) => record?.roomId === room);
    return Object.fromEntries(Object.entries(stores).map(([store, records]) => [store, ofRoom(records)]));
  }
  const database = CAMPAIGN_DATABASES.find((entry) => entry.name === name);
  if (!database) return null;
  return campaignDatabaseRecords({ ...database, stores: Object.keys(stores) }, stores, room);
}

// An actor's record the server already has (F5-D15 (a)): each section of the browser's that the archive's file would
// take (the newer one), in place of the server's. undefined when the server's stays whole.
export function chooseActorRecord(held, incoming) {
  if (!held || typeof held !== "object" || !incoming || typeof incoming !== "object") return undefined;
  let changed = false;
  const sections = { ...(held.sections || {}) };
  for (const [section, entry] of Object.entries(incoming.sections || {})) {
    if (!actorArchiveImportAccepts(section, held.sections?.[section]?.value ?? null, entry?.value ?? null)) continue;
    sections[section] = entry;
    changed = true;
  }
  return changed ? { ...held, sections } : undefined;
}

/**
 * Brings a database of the browser to its archive on the server, once per browser (F5-D14 (a)). Runs inside the
 * archive's exclusive turn, before a page reads it. { moved, added, replaced } or { skipped: reason }.
 */
export async function moveBrowserRecords({ name, archive, roomId, indexedDB = globalThis.indexedDB, storage = globalThis.localStorage } = {}) {
  const place = recordDatabasePlace(name);
  if (place === "campaign" && !roomId) return { skipped: "no-room" };
  const mark = recordsMovedKey(name, place, roomId);
  try {
    if (storage?.getItem(mark)) return { skipped: "done" };
  } catch {
    return { skipped: "no-storage" };
  }
  const browser = await readBrowserDatabase(indexedDB, name);
  let result = { moved: false, added: 0, replaced: 0 };
  if (browser) {
    const records = recordsForServer(name, Object.fromEntries(Object.entries(browser.stores).map(([store, value]) => [store, value.records])), roomId);
    if (records) {
      const source = {
        version: browser.version,
        stores: Object.fromEntries(Object.entries(browser.stores).map(([store, value]) => [store, { ...value, records: records[store] || [] }])),
      };
      const choose = name === ACTOR_ARCHIVE ? (store, held, incoming) => (store === "records" ? chooseActorRecord(held, incoming) : undefined) : undefined;
      const merged = await mergeIntoArchive(archive, source, choose ? { choose } : {});
      result = { moved: merged.added + merged.replaced > 0, ...merged };
    }
  }
  try { storage?.setItem(mark, new Date().toISOString()); } catch { /* the next start asks again, and adds nothing twice */ }
  return result;
}
