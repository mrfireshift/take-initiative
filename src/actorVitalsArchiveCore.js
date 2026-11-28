// Archivio degli attori (docs/PIANO_ARCHIVIO_ATTORI.md), lotto A4: between the hit points registry (actorVitalsCore.js)
// and the archive's records. The `vitals` section of an actor's record holds the registry's record as it is:
// { hp, hpMax, updatedAt, revision } or { hpState: "absent", updatedAt, revision }. Pure: reading and writing the store is
// actorVitalsStore.js.
import { ACTOR_ARCHIVE_KIND_ACTOR } from "./actorArchiveCore.js";
import {
  ACTOR_VITALS_SCHEMA_VERSION,
  compareActorVitalsRecords,
  isAbsentActorVitalsRecord,
  isValidActorVitalsRecord,
  normalizeActorVitalsRecord,
  normalizeActorVitalsRegistry,
} from "./actorVitalsCore.js";

export const ACTOR_VITALS_ARCHIVE_SECTION = "vitals";

function plainObject(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function stableJson(value) {
  return JSON.stringify(value ?? null, (key, candidate) => (
    plainObject(candidate)
      ? Object.fromEntries(Object.keys(candidate).sort().map((name) => [name, candidate[name]]))
      : candidate
  ));
}

// A record the registry can use: hit points, or their explicit absence.
function usableRecord(value) {
  if (!plainObject(value)) return null;
  const record = normalizeActorVitalsRecord(value);
  return isValidActorVitalsRecord(record) || isAbsentActorVitalsRecord(record) ? record : null;
}

// The registry the archive's records of one room give.
export function actorVitalsRegistryFromArchive(records) {
  const actors = {};
  for (const record of Array.isArray(records) ? records : []) {
    if (record?.kind !== ACTOR_ARCHIVE_KIND_ACTOR) continue;
    const value = usableRecord(record?.sections?.[ACTOR_VITALS_ARCHIVE_SECTION]?.value);
    if (value && record.id) actors[record.id] = value;
  }
  return normalizeActorVitalsRegistry({ schemaVersion: ACTOR_VITALS_SCHEMA_VERSION, actors });
}

/**
 * What a registry write asks of the archive: [{ id, value }]. `previous` is the merged registry the write started from,
 * `next` what it left; `archiveRegistry` and `roomRegistry` are the archive's and the Room's parts of `previous`.
 * Written: the records the write changed, and the ones the Room holds that the archive does not have yet (the rule of
 * lot A1: the archive of a room holds the actors of that room, never the other campaigns' of the old local copy).
 */
export function actorVitalsArchiveWrites(previous, next, { archiveRegistry = {}, roomRegistry = {} } = {}) {
  const before = normalizeActorVitalsRegistry(previous).actors;
  const after = normalizeActorVitalsRegistry(next).actors;
  const archive = normalizeActorVitalsRegistry(archiveRegistry).actors;
  const room = normalizeActorVitalsRegistry(roomRegistry).actors;
  const writes = [];
  for (const [id, candidate] of Object.entries(after)) {
    const value = usableRecord(candidate);
    if (!value) continue;
    const changed = stableJson(value) !== stableJson(before[id]);
    const missing = Object.hasOwn(room, id) && !Object.hasOwn(archive, id);
    if (!changed && !missing) continue;
    if (Object.hasOwn(archive, id) && stableJson(archive[id]) === stableJson(value)) continue;
    writes.push({ id, value });
  }
  return writes.sort((left, right) => left.id.localeCompare(right.id));
}

// Inside the store's transaction: the archive takes the record only when it holds none, or an older one. A write that
// started from a stale read never puts back hit points older than the ones the server already brought.
export function actorVitalsArchiveAccepts(currentValue, value) {
  const incoming = usableRecord(value);
  if (!incoming) return false;
  const current = usableRecord(currentValue);
  return !current || compareActorVitalsRecords(incoming, current) > 0;
}

// Decision F2 of lot A4: in a conflict between the two computers the hit points written later stay, as for the cards
// (initiativeCardArchivePrefersLocal) and as the registry already orders them. true: the local ones are the newer.
export function actorVitalsArchivePrefersLocal(section, localValue, serverValue) {
  if (section !== ACTOR_VITALS_ARCHIVE_SECTION) return false;
  const local = usableRecord(localValue);
  const server = usableRecord(serverValue);
  return !!local && (!server || compareActorVitalsRecords(local, server) > 0);
}
