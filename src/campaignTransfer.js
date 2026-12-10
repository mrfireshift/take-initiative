// Lot F3-5: Take Initiative's data to a file (the rules are in campaignTransferCore.js). The same code in the two
// versions (decision F3-D6): the room's metadata through the SDK, the local keys and the databases of this browser.
import OBR from "@owlbear-rodeo/sdk";
import { platformName, recordDatabase } from "#platform";
import { BUILD_INFO } from "./buildInfo.js";
import { createActorArchiveStore } from "./actorArchiveStore.js";
import { actorArchiveFileContent } from "./actorArchiveFileCore.js";
import { CONTENT_LIBRARY_SPACE } from "./contentLibraryCore.js";
import {
  CAMPAIGN_DATABASES,
  campaignContentCounts,
  campaignDatabaseRecords,
  campaignFileContent,
  campaignFileName,
  campaignLocalEntries,
  campaignRoomMetadata,
} from "./campaignTransferCore.js";

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("indexeddb-request-failed"));
  });
}

// Whether a database exists, without creating it: opening one that does not exist would make an empty one, and the
// module that owns it would then find no stores. Browsers without indexedDB.databases() are asked by opening, and an
// open that would create the database is stopped.
async function databaseExists(indexedDB, name) {
  if (typeof indexedDB.databases === "function") {
    const list = await indexedDB.databases().catch(() => null);
    if (Array.isArray(list)) return list.some((entry) => entry?.name === name);
  }
  return null;
}

// Every record of the named stores of a database, or null when the database is not there. { version, stores }.
export async function readDatabase(indexedDB, database) {
  if (typeof indexedDB?.open !== "function") return null;
  if (await databaseExists(indexedDB, database.name) === false) return null;
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open(database.name);
    let created = false;
    request.onupgradeneeded = (event) => {
      // Not there before: this open would create it. Stop it.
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
    for (const store of database.stores) {
      stores[store] = db.objectStoreNames.contains(store)
        ? await requestResult(db.transaction(store, "readonly").objectStore(store).getAll())
        : [];
    }
    return { version: db.version, stores };
  } finally {
    db.close();
  }
}

// The file of Take Initiative's data for the open room. { name, json, counts, content }.
export async function exportCampaignData({
  obr = OBR,
  storage = globalThis.localStorage,
  indexedDB = recordDatabase(),
  actorStore = createActorArchiveStore({ indexedDB }),
  plugin = { version: BUILD_INFO.version, commit: BUILD_INFO.commit, platform: platformName },
  now = Date.now,
} = {}) {
  const roomId = String(obr.room.id || "");
  const at = now();
  const room = campaignRoomMetadata(await obr.room.getMetadata());
  const entries = [];
  for (let index = 0; index < (storage?.length || 0); index += 1) {
    const key = storage.key(index);
    if (key !== null) entries.push([key, storage.getItem(key)]);
  }
  const local = campaignLocalEntries(entries);
  // The actor archive in the format of lot A6: the room's, and the content library's.
  const archive = async (space) => actorArchiveFileContent(await actorStore.list(space).catch(() => []), { roomId: space, now: at });
  const actorArchive = { room: await archive(roomId), library: await archive(CONTENT_LIBRARY_SPACE) };
  const databases = {};
  for (const database of CAMPAIGN_DATABASES) {
    const read = await readDatabase(indexedDB, database);
    if (!read) continue;
    databases[database.name] = { version: read.version, scope: database.scope, stores: campaignDatabaseRecords(database, read.stores, roomId) };
  }
  const content = campaignFileContent({ roomId, plugin, now: at, room, local, actorArchive, databases });
  return { name: campaignFileName(at), json: JSON.stringify(content), counts: campaignContentCounts(content), content };
}
