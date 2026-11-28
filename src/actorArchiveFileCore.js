// Archivio degli attori (docs/PIANO_ARCHIVIO_ATTORI.md), lotto A6: the archive of a room in a file, and back. Pure: the
// panel (actorArchivePanel.js) reads and writes the store.
//
// The file holds what the room's working archive holds, record by record: its kind, id, name and the value of each
// section. Never the server's revisions nor the outbox (they belong to one room on one computer), never the server's
// address nor its key (they are not in the archive's records).
//
// Decision G1: at the import, section by section, the newer one stays, with the dates the plugin already orders by:
// the card's (entry.updatedAt, lot A3), the hit points' registry order (lot A4), the play state's updatedAt (lot A5).
import {
  ACTOR_ARCHIVE_KIND_ACTOR,
  ACTOR_ARCHIVE_KIND_CARD_KEY,
  actorArchiveSectionNames,
} from "./actorArchiveCore.js";
import { actorProfileIdFromRegistryEntry, normalizeActorProfileId } from "./actorIdentityCore.js";
import {
  isAbsentActorVitalsRecord,
  isValidActorVitalsRecord,
  normalizeActorVitalsRecord,
} from "./actorVitalsCore.js";
import { actorVitalsArchiveAccepts } from "./actorVitalsArchiveCore.js";
import { normalizeActorStateValue } from "./actorStateArchiveCore.js";

export const ACTOR_ARCHIVE_FILE_FORMAT = "take-initiative/actor-archive";
export const ACTOR_ARCHIVE_FILE_VERSION = 1;
export const ACTOR_ARCHIVE_FILE_MAX_BYTES = 5 * 1024 * 1024;
const MAX_RECORDS = 5000;
const MAX_CARD_KEYS = 12;
const MAX_ID_LENGTH = 1024;
const MAX_NAME_LENGTH = 120;

function plainObject(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function text(value, maxLength) {
  return String(value ?? "").trim().slice(0, maxLength);
}

function timestamp(value) {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) && number > 0 ? number : 0;
}

// JSON with the object keys sorted: two values that differ only in key order are the same value.
function stableJson(value) {
  return JSON.stringify(value ?? null, (key, candidate) => (
    plainObject(candidate)
      ? Object.fromEntries(Object.keys(candidate).sort().map((name) => [name, candidate[name]]))
      : candidate
  ));
}

function jsonClone(value) {
  return value === undefined ? null : JSON.parse(JSON.stringify(value));
}

function pad(number) {
  return String(number).padStart(2, "0");
}

// take-initiative-archivio-AAAA-MM-GG.json, with this computer's date.
export function actorArchiveFileName(now = Date.now()) {
  const date = new Date(Number(now) || 0);
  return `take-initiative-archivio-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.json`;
}

// The room's records in the file: [{ kind, id, name, sections: { card?, vitals?, state? } }], by kind and id. A section
// emptied on purpose (null) and a record left with none are not written.
export function actorArchiveFileContent(records, { roomId = "", now = Date.now() } = {}) {
  const entries = [];
  for (const record of Array.isArray(records) ? records : []) {
    if (!plainObject(record)) continue;
    const sections = {};
    for (const name of actorArchiveSectionNames(record.kind)) {
      const value = record.sections?.[name]?.value;
      if (value !== null && value !== undefined) sections[name] = jsonClone(value);
    }
    if (!Object.keys(sections).length) continue;
    entries.push({ kind: record.kind, id: String(record.id || ""), name: String(record.name || ""), sections });
  }
  entries.sort((left, right) => left.kind.localeCompare(right.kind) || left.id.localeCompare(right.id));
  return {
    format: ACTOR_ARCHIVE_FILE_FORMAT,
    version: ACTOR_ARCHIVE_FILE_VERSION,
    exportedAt: timestamp(now),
    roomId: String(roomId || ""),
    records: entries,
  };
}

// An actor's record with a card: a character the GM knows by name. One without (hit points, play state) is a token's
// actor whose card was never saved: counted apart (found in the room test of lot A6, 18 of the campaign's 21).
function hasCard(record) {
  const value = record?.sections?.card?.value;
  return value !== null && value !== undefined;
}

// How many characters, actors with hit points only and cards without a character a room's archive holds.
export function actorArchiveContentCounts(records) {
  let actors = 0;
  let hpOnly = 0;
  let cards = 0;
  for (const record of Array.isArray(records) ? records : []) {
    if (!plainObject(record?.sections) || !Object.keys(record.sections).length) continue;
    if (record.kind === ACTOR_ARCHIVE_KIND_ACTOR) {
      // Lot R2 of docs/STUDIO_RIUNIRE_IDENTITA.md: an identity merged into another is a reference, not a character.
      if (plainObject(record.sections.card?.value) && record.sections.card.value.mergedInto) continue;
      if (hasCard(record)) actors += 1;
      else hpOnly += 1;
    } else if (record.kind === ACTOR_ARCHIVE_KIND_CARD_KEY) cards += 1;
  }
  return { actors, hpOnly, cards };
}

function cardEntry(value) {
  return plainObject(value) && plainObject(value.entry) ? value.entry : null;
}

function cardKeys(value) {
  return [...new Set((Array.isArray(value?.keys) ? value.keys : [])
    .filter((key) => typeof key === "string")
    .map((key) => key.trim().slice(0, MAX_ID_LENGTH))
    .filter(Boolean))].slice(0, MAX_CARD_KEYS);
}

// A section of the file as the archive holds it, or null when it is not one.
function importedSection(kind, id, section, value) {
  if (section === "card") {
    const entry = cardEntry(value);
    if (!entry) return null;
    if (kind === ACTOR_ARCHIVE_KIND_CARD_KEY) return { entry: jsonClone(entry) };
    // An actor's card is its own: an entry of another identity is not.
    const entryId = actorProfileIdFromRegistryEntry(entry);
    if (entryId && entryId !== id) return null;
    const keys = cardKeys(value);
    return keys.length ? { entry: jsonClone(entry), keys } : null;
  }
  if (section === "vitals") {
    if (!plainObject(value)) return null;
    const record = normalizeActorVitalsRecord(value);
    return isValidActorVitalsRecord(record) || isAbsentActorVitalsRecord(record) ? record : null;
  }
  if (section === "state") return normalizeActorStateValue(value);
  return null;
}

/**
 * Reads a file's text. { ok: true, roomId, exportedAt, records, skippedRecords, skippedSections } or
 * { ok: false, error } with what the GM reads. Records and sections that cannot be read are skipped and counted.
 */
export function parseActorArchiveFile(content) {
  const source = String(content ?? "");
  if (source.length > ACTOR_ARCHIVE_FILE_MAX_BYTES) return { ok: false, error: "Il file è troppo grande (più di 5 MB)." };
  let data = null;
  try { data = JSON.parse(source); } catch { return { ok: false, error: "Il file non è un archivio del plugin." }; }
  if (!plainObject(data) || data.format !== ACTOR_ARCHIVE_FILE_FORMAT || !Array.isArray(data.records)) {
    return { ok: false, error: "Il file non è un archivio del plugin." };
  }
  const version = Math.floor(Number(data.version));
  if (!Number.isFinite(version) || version < 1) return { ok: false, error: "Il file non è un archivio del plugin." };
  if (version > ACTOR_ARCHIVE_FILE_VERSION) {
    return { ok: false, error: "Il file viene da una versione più nuova del plugin: aggiorna il plugin e riprova." };
  }
  if (data.records.length > MAX_RECORDS) return { ok: false, error: "Il file ha troppe voci." };

  const records = [];
  const seen = new Set();
  let skippedRecords = 0;
  let skippedSections = 0;
  for (const candidate of data.records) {
    const kind = candidate?.kind;
    const id = kind === ACTOR_ARCHIVE_KIND_ACTOR ? normalizeActorProfileId(candidate?.id)
      : kind === ACTOR_ARCHIVE_KIND_CARD_KEY ? text(candidate?.id, MAX_ID_LENGTH) : "";
    if (!id || !plainObject(candidate?.sections) || seen.has(`${kind}|${id}`)) {
      skippedRecords += 1;
      continue;
    }
    const sections = {};
    for (const [section, value] of Object.entries(candidate.sections)) {
      const imported = actorArchiveSectionNames(kind).includes(section) ? importedSection(kind, id, section, value) : null;
      if (imported) sections[section] = imported;
      else skippedSections += 1;
    }
    if (!Object.keys(sections).length) {
      skippedRecords += 1;
      continue;
    }
    seen.add(`${kind}|${id}`);
    records.push({ kind, id, name: text(candidate.name, MAX_NAME_LENGTH), sections });
  }
  return {
    ok: true,
    roomId: String(data.roomId || ""),
    exportedAt: timestamp(data.exportedAt),
    records,
    skippedRecords,
    skippedSections,
  };
}

// Decision G1: does the archive take the file's section over the one it holds? A section it does not hold, always.
export function actorArchiveImportAccepts(section, currentValue, value) {
  if (value === null || value === undefined) return false;
  if (currentValue === null || currentValue === undefined) return true;
  if (section === "card") return timestamp(cardEntry(value)?.updatedAt) > timestamp(cardEntry(currentValue)?.updatedAt);
  if (section === "vitals") return actorVitalsArchiveAccepts(currentValue, value);
  if (section === "state") {
    const current = normalizeActorStateValue(currentValue);
    return !current || timestamp(value?.updatedAt) > current.updatedAt;
  }
  return false;
}

// The value the archive writes for a section it takes: an actor's card keeps the registry keys it already answers to,
// after the file's.
export function actorArchiveImportedValue(section, kind, currentValue, value) {
  if (section !== "card" || kind !== ACTOR_ARCHIVE_KIND_ACTOR) return jsonClone(value);
  return { entry: jsonClone(value.entry), keys: [...new Set([...cardKeys(value), ...cardKeys(currentValue)])].slice(0, MAX_CARD_KEYS) };
}

/**
 * What the import does to a room's archive: { writes: [{ kind, id, name, section, value }], actors, hpOnly, cards, older,
 * same }. actors, hpOnly, cards: how many characters (with a card, in the file or in the room), actors with hit points
 * only and cards without a character take something; older: sections left alone because
 * the room's is newer; same: sections the room already has.
 */
export function actorArchiveImportPlan(currentRecords, fileRecords) {
  const current = new Map((Array.isArray(currentRecords) ? currentRecords : [])
    .filter((record) => plainObject(record))
    .map((record) => [`${record.kind}|${record.id}`, record]));
  const writes = [];
  const actors = new Set();
  const hpOnly = new Set();
  const cards = new Set();
  let older = 0;
  let same = 0;
  for (const record of Array.isArray(fileRecords) ? fileRecords : []) {
    const held = current.get(`${record.kind}|${record.id}`);
    for (const [section, value] of Object.entries(record.sections || {})) {
      const currentValue = held?.sections?.[section]?.value ?? null;
      const next = actorArchiveImportedValue(section, record.kind, currentValue, value);
      if (currentValue !== null && stableJson(currentValue) === stableJson(next)) {
        same += 1;
        continue;
      }
      if (!actorArchiveImportAccepts(section, currentValue, value)) {
        older += 1;
        continue;
      }
      writes.push({ kind: record.kind, id: record.id, name: record.name, section, value: jsonClone(value) });
      if (record.kind !== ACTOR_ARCHIVE_KIND_ACTOR) cards.add(record.id);
      else if (hasCard({ sections: record.sections }) || hasCard(held)) actors.add(record.id);
      else hpOnly.add(record.id);
    }
  }
  return { writes, actors: actors.size, hpOnly: hpOnly.size, cards: cards.size, older, same };
}
