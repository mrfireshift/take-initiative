// Lot F3-6: the file of Take Initiative's data into the open room and this browser (the rules are in
// campaignImportCore.js). The same code in the two versions (decision F3-D6); in the VTT the keys made with a picture's
// address follow the picture, from the sources the host gives.
import OBR from "@owlbear-rodeo/sdk";
import { imageSources, recordDatabase } from "#platform";
import { roomCardsBudgetBytes } from "./actorArchiveConfig.js";
import { roomStorageUnlimited } from "./roomMetadataSpace.js";
import { createActorArchiveStore } from "./actorArchiveStore.js";
import { importActorArchiveRoomFile } from "./actorArchivePanel.js";
import { CONTENT_LIBRARY_SECTION, CONTENT_LIBRARY_SPACE, notifyContentLibraryDirty } from "./contentLibraryCore.js";
import { withLocalActorArchiveSection } from "./actorArchiveCore.js";
import { COMBAT_LOG_DATABASE_NAME, openCombatLogDatabase } from "./combatLog.js";
import { HISTORY_LOCAL_DB_NAME, createLocalHistoryDatabase } from "./historyLocalStore.js";
import { FIVE_TOOLS_ARCHIVE_DB_NAME, createFiveToolsArchiveStore } from "./fiveToolsArchiveStore.js";
import { MONSTER_STATBLOCK_TEXT_DB_NAME, createMonsterStatblockTextStore } from "./monsterStatblockTextStore.js";
import { PRIVATE_PACKS_DB_NAME, createPrivatePackStore } from "./privatePackStore.js";
import { exportCampaignData } from "./campaignTransfer.js";
import { CAMPAIGN_DATABASES } from "./campaignTransferCore.js";
import {
  campaignImageResolver,
  campaignImportPlanLines,
  parseCampaignFile,
  planCampaignImport,
  rekeyCampaignImages,
} from "./campaignImportCore.js";

// Each database opened by its own module, which makes it with its stores and indexes when it is not there: the import
// then writes into it without knowing its shape.
const DATABASE_OPENERS = Object.freeze({
  [COMBAT_LOG_DATABASE_NAME]: () => openCombatLogDatabase(),
  [HISTORY_LOCAL_DB_NAME]: ({ indexedDB }) => createLocalHistoryDatabase({ indexedDB }).get("~"),
  [FIVE_TOOLS_ARCHIVE_DB_NAME]: ({ indexedDB }) => createFiveToolsArchiveStore({ indexedDB }).list(),
  [MONSTER_STATBLOCK_TEXT_DB_NAME]: ({ indexedDB }) => createMonsterStatblockTextStore({ indexedDB }).list(),
  [PRIVATE_PACKS_DB_NAME]: ({ indexedDB }) => createPrivatePackStore({ indexedDB }).list(),
});

async function writeDatabase(indexedDB, name, writes) {
  await DATABASE_OPENERS[name]?.({ indexedDB });
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open(name);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("indexeddb-open-failed"));
  });
  try {
    const stores = Object.keys(writes).filter((store) => db.objectStoreNames.contains(store));
    if (!stores.length) return 0;
    const tx = db.transaction(stores, "readwrite");
    const done = new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error("indexeddb-write-failed"));
      tx.onabort = () => reject(tx.error || new Error("indexeddb-write-aborted"));
    });
    let written = 0;
    for (const store of stores) {
      for (const record of writes[store]) { tx.objectStore(store).put(record); written += 1; }
    }
    await done;
    return written;
  } finally {
    db.close();
  }
}

function safetyName(now) {
  return `take-initiative-dati-${new Date(now).toISOString().slice(0, 10)}-prima-dell-importazione.json`;
}

/**
 * Reads the file and plans the import, writing nothing: { ok: true, plan, lines, content, safety } or { ok: false,
 * error }. safety is the file of the data as they are now, for the GM to keep before the import writes.
 */
export async function prepareCampaignImport({
  text,
  obr = OBR,
  storage = globalThis.localStorage,
  indexedDB = recordDatabase(),
  actorStore = createActorArchiveStore({ indexedDB }),
  sources = undefined,
  cardsBudgetBytes = roomCardsBudgetBytes(),
  now = Date.now,
} = {}) {
  const parsed = parseCampaignFile(text);
  if (!parsed.ok) return parsed;
  const imageSourceList = sources === undefined ? await imageSources() : sources;
  const resolve = imageSourceList ? campaignImageResolver(imageSourceList) : null;
  const moved = imageSourceList ? rekeyCampaignImages(parsed.content, resolve) : { content: parsed.content, moved: 0, missing: [] };
  const content = moved.content;
  const roomId = String(obr.room.id || "");
  // What the room and the browser hold now: the same reading as the export, which is also the safety copy.
  const before = await exportCampaignData({ obr, storage, indexedDB, actorStore, now });
  const current = {
    roomId,
    roomMetadata: await obr.room.getMetadata(),
    local: before.content.local,
    databases: before.content.databases,
    actorRecords: await actorStore.list(roomId).catch(() => []),
    libraryRecords: await actorStore.list(CONTENT_LIBRARY_SPACE).catch(() => []),
  };
  const plan = planCampaignImport(content, current, { cardsBudgetBytes, roomUnlimited: roomStorageUnlimited() });
  const images = imageSourceList ? { moved: moved.moved, missing: moved.missing } : null;
  return {
    ok: true,
    plan,
    images,
    lines: campaignImportPlanLines(plan, images),
    content,
    safety: { name: safetyName(now()), json: before.json },
  };
}

/**
 * Writes a prepared import: the room's registries, the local keys, the actor archive and the library (lot A6), the
 * databases. { room, local, archive, library, records } in numbers.
 */
export async function applyCampaignImport(prepared, {
  obr = OBR,
  storage = globalThis.localStorage,
  indexedDB = recordDatabase(),
  actorStore = createActorArchiveStore({ indexedDB }),
  notifyDirty = undefined,
  notifyLibrary = notifyContentLibraryDirty,
  now = Date.now,
} = {}) {
  const { plan, content } = prepared;
  const result = { room: 0, local: 0, archive: null, library: 0, records: 0 };
  const roomWrites = plan.room.writes;
  if (Object.keys(roomWrites).length) {
    await obr.room.setMetadata(roomWrites);
    result.room = Object.keys(roomWrites).length;
  }
  for (const [key, text] of Object.entries(plan.local.writes)) {
    storage.setItem(key, text);
    result.local += 1;
  }
  const roomId = String(obr.room.id || "");
  const archiveOptions = notifyDirty ? { notifyDirty } : {};
  if (plan.archive.room?.ok && plan.archive.room.writes) {
    result.archive = await importActorArchiveRoomFile({ store: actorStore, roomId, text: JSON.stringify(content.actorArchive.room), ...archiveOptions });
  }
  // The library's elements, each a write of this computer (it goes to the server with the library on).
  for (const write of plan.archive.library?.writes || []) {
    let changed = false;
    await actorStore.update(CONTENT_LIBRARY_SPACE, write.kind, write.id, (record) => {
      const next = withLocalActorArchiveSection(record, CONTENT_LIBRARY_SECTION, write.value, { name: write.name || undefined, now });
      changed = next.changed;
      return next.changed ? next.record : record;
    });
    if (changed) result.library += 1;
  }
  if (result.library) notifyLibrary("imported");
  for (const database of CAMPAIGN_DATABASES) {
    const writes = plan.databases[database.name]?.writes;
    if (writes && Object.keys(writes).length) result.records += await writeDatabase(indexedDB, database.name, writes);
  }
  return result;
}
