// La libreria dei contenuti (docs/STUDIO_LIBRERIA_CONTENUTI.md), lotti L2 e L5: what the GM prepares once and uses in
// every room, kept on the archive server in a space of its own, «~libreria», which no Owlbear room can be. This module
// holds its names, its switch, its status and the pure half of the mirror of the monsters' stat blocks: which go up to
// the server and which come down into this browser. Nothing here touches a scene, a room or a token.
import { ID } from "./constants.js";
import { isMonsterStatblockTextRecord } from "./monsterStatblockTextCore.js";

export const CONTENT_LIBRARY_SPACE = "~libreria";
export const CONTENT_LIBRARY_SECTION = "item";
export const CONTENT_LIBRARY_KIND_STATBLOCK = "statblock";
// Decision L-D5: off until the library is proved; "1" in this browser turns it on, as the actors' archive.
export const CONTENT_LIBRARY_FLAG_KEY = `${ID}/content-library`;
export const CONTENT_LIBRARY_STATUS_KEY = `${ID}/content-library/status`;
export const CONTENT_LIBRARY_CHANNEL = `${ID}/content-library`;

export function contentLibraryEnabled(storage = globalThis.localStorage) {
  try {
    return !!storage && typeof storage.getItem === "function" && storage.getItem(CONTENT_LIBRARY_FLAG_KEY) === "1";
  } catch {
    return false;
  }
}

// The date an element of the library carries: savedAt for a stat block, updatedAt for buffs and auras (lot L3). 0 when
// it has none.
export function contentLibraryDate(value) {
  const date = Math.floor(Number(value?.savedAt ?? value?.updatedAt));
  return Number.isFinite(date) && date > 0 ? date : 0;
}

// Rule 2 and decision L-D2: between two versions of an element the newer one stays; at the same date the server's.
export function contentLibraryPrefersLocal(section, localValue, serverValue) {
  return section === CONTENT_LIBRARY_SECTION && contentLibraryDate(localValue) > contentLibraryDate(serverValue);
}

// What the GM reads of a failed round. An old script (protocol 1) does not know the library's space.
export function contentLibraryErrorText(error) {
  const text = String(error || "");
  if (!text) return "";
  if (/stanza non valida|tipo o sezione non validi/.test(text)) return "Il server dell'archivio va aggiornato: reinstalla lo script.";
  if (/-401\b|chiave mancante o sbagliata/.test(text)) return "La chiave del server non è quella giusta.";
  if (/-413\b/.test(text)) return "Uno statblock è troppo grande per il server.";
  if (/fetch|network|Load failed|NetworkError/i.test(text)) return "Server non raggiungibile.";
  return text.replace(/^actor-archive-server-/, "Errore del server ");
}

function libraryValues(records, kind) {
  const values = new Map();
  for (const record of Array.isArray(records) ? records : []) {
    if (record?.kind !== kind) continue;
    const section = record.sections?.[CONTENT_LIBRARY_SECTION];
    if (section) values.set(String(record.id), section.value);
  }
  return values;
}

// Lot L5: the stat blocks of this browser that the library lacks or holds older, to go into its outbox.
export function statblocksToSend(localRecords, libraryRecords) {
  const library = libraryValues(libraryRecords, CONTENT_LIBRARY_KIND_STATBLOCK);
  return (Array.isArray(localRecords) ? localRecords : []).filter((record) => isMonsterStatblockTextRecord(record)
    && (!library.has(record.key) || contentLibraryDate(record) > contentLibraryDate(library.get(record.key))));
}

// Lot L5: the library's stat blocks this browser lacks or holds older, to keep here. Only valid records come down.
export function statblocksToKeep(libraryRecords, localRecords) {
  const local = new Map((Array.isArray(localRecords) ? localRecords : []).filter(isMonsterStatblockTextRecord).map((record) => [record.key, record]));
  return [...libraryValues(libraryRecords, CONTENT_LIBRARY_KIND_STATBLOCK)].filter(([key, value]) => isMonsterStatblockTextRecord(value)
    && value.key === key && (!local.has(key) || contentLibraryDate(local.get(key)) < contentLibraryDate(value))).map(([, value]) => value);
}

export function readContentLibraryStatus(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem?.(CONTENT_LIBRARY_STATUS_KEY) || "null");
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

export function writeContentLibraryStatus(status, storage = globalThis.localStorage) {
  try { storage?.setItem?.(CONTENT_LIBRARY_STATUS_KEY, JSON.stringify(status)); } catch {}
}

// A page that changed a deposit of the library tells the GM's background: a native BroadcastChannel (same origin, no
// Owlbear broadcast, no network). Without one the background finds the change at its next round anyway.
let contentLibraryChannel = null;
export function openContentLibraryChannel() {
  if (typeof globalThis.BroadcastChannel !== "function") return null;
  try {
    const channel = new globalThis.BroadcastChannel(CONTENT_LIBRARY_CHANNEL);
    // Node (the tests): an open channel must not keep the process alive.
    channel.unref?.();
    return channel;
  } catch {
    return null;
  }
}

export function notifyContentLibraryDirty(type = "dirty") {
  try {
    contentLibraryChannel ||= openContentLibraryChannel();
    contentLibraryChannel?.postMessage({ type });
  } catch {}
}
