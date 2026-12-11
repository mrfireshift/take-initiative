// Archivio degli attori (docs/PIANO_ARCHIVIO_ATTORI.md), lotto A3: where the archive server is and its key, kept in this
// browser's localStorage (decision D1 of the study: the key never goes into the Room's metadata nor into the
// repository). Each of the GM's computers has its own copy. Also the last synchronization's outcome, which the
// background writes and the Options panel shows.
import { ID } from "./constants.js";
import { actorArchiveEnabled, actorArchiveExternalServerAllowed } from "./actorArchiveStore.js";

export const ACTOR_ARCHIVE_SERVER_KEY = `${ID}/actor-archive/server`;
export const ACTOR_ARCHIVE_STATUS_KEY = `${ID}/actor-archive/status`;
export const ACTOR_ARCHIVE_MIN_KEY_LENGTH = 32;

function storage() {
  try {
    const candidate = globalThis.localStorage;
    return candidate && typeof candidate.getItem === "function" ? candidate : null;
  } catch {
    return null;
  }
}

// The address as the plugin calls it: https only (plain http on this computer alone, for the development server),
// without credentials or a fragment. "" for anything else.
export function normalizeActorArchiveUrl(value) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  let url = null;
  try { url = new URL(text); } catch { return ""; }
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) return "";
  if (url.username || url.password) return "";
  url.hash = "";
  return url.toString();
}

// { url, key } when both are usable, else null.
export function normalizeActorArchiveServer(value) {
  const url = normalizeActorArchiveUrl(value?.url);
  const key = String(value?.key ?? "").trim();
  return url && key.length >= ACTOR_ARCHIVE_MIN_KEY_LENGTH ? { url, key } : null;
}

// DG-0 of the VTT (docs/STUDIO_DATI_DI_GIOCO.md, DG-D6 (a)): null where the platform uses no outside server, so the
// archive's synchronization and the library never start there; what this browser stored stays, for Owlbear.
export function readActorArchiveServer() {
  if (!actorArchiveExternalServerAllowed()) return null;
  try {
    return normalizeActorArchiveServer(JSON.parse(storage()?.getItem(ACTOR_ARCHIVE_SERVER_KEY) || "null"));
  } catch {
    return null;
  }
}

// Stores the server, or forgets it with null. false when it is not usable or the browser cannot store it.
export function writeActorArchiveServer(value) {
  const store = storage();
  if (!store) return false;
  try {
    if (value === null) {
      store.removeItem(ACTOR_ARCHIVE_SERVER_KEY);
      return true;
    }
    const server = normalizeActorArchiveServer(value);
    if (!server) return false;
    store.setItem(ACTOR_ARCHIVE_SERVER_KEY, JSON.stringify(server));
    return true;
  } catch {
    return false;
  }
}

// The last synchronization: { at, ok, error, pending, pulled, pushed, roomId, conflict? }, or null. Never the key.
// conflict (lot A6): { at, text } of the last conflict in that room.
export function readActorArchiveStatus() {
  try {
    const value = JSON.parse(storage()?.getItem(ACTOR_ARCHIVE_STATUS_KEY) || "null");
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

export function writeActorArchiveStatus(status) {
  try {
    storage()?.setItem(ACTOR_ARCHIVE_STATUS_KEY, JSON.stringify(status));
  } catch {}
}

// Lot A7c of docs/PIANO_ARCHIVIO_ATTORI.md (H1-H5): with the actor archive on and a server set in this browser, the room's copies become a duplicate of
// what goes through the server: the hit points' copy is no longer written (and is taken away once), and its space goes
// to the card registry. Without a server the room stays the way the two computers share hit points and cards.
export function actorArchiveServerSyncOn({ enabled = actorArchiveEnabled, server = readActorArchiveServer } = {}) {
  return !!enabled() && !!server();
}

// The room card registry's budget: its own plus the hit points' copy's (ROOM_METADATA_DOMAIN_MAX_BYTES), with A7c on.
export const ROOM_CARDS_BUDGET_WITH_SERVER_BYTES = 4_450 + 2_500;

export function roomCardsBudgetBytes(on = actorArchiveServerSyncOn()) {
  return on ? ROOM_CARDS_BUDGET_WITH_SERVER_BYTES : undefined;
}
