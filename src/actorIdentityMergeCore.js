// Riunire due identità dello stesso personaggio (docs/STUDIO_RIUNIRE_IDENTITA.md), lotto R2: what «Riunisci» writes,
// computed here without the SDK. `intoId` is the identity that stays (A), `fromId` the other one (B), which becomes a
// reference to A in the archive: { mergedInto: A }, with no card and no keys.
import { ACTOR_PROFILE_ID_FIELD, actorProfileIdFromRegistryEntry, normalizeActorProfileId } from "./actorIdentityCore.js";
import { ID } from "./constants.js";
import { normalizePlayerAssignmentMemory, playerMemoryKeyOfItem } from "./playerAssignmentMemoryCore.js";

function plainObject(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function updatedAtOf(entry) {
  return Math.max(0, Number(entry?.updatedAt) || 0);
}

// The card value a reference holds in the archive (lot R2): read by R1's list, the archive's counts and R3.
export function actorIdentityMergedInto(cardValue) {
  return plainObject(cardValue) ? normalizeActorProfileId(cardValue.mergedInto) : "";
}

export function actorIdentityReferenceCard(intoId) {
  return { mergedInto: normalizeActorProfileId(intoId) };
}

// A registry entry (or the card on a token) with the identity A: at its top and in its profile, when it has one.
export function withActorIdentity(entry, intoId) {
  if (!plainObject(entry)) return entry;
  const next = { ...entry, [ACTOR_PROFILE_ID_FIELD]: intoId };
  if (plainObject(entry.profile)) next.profile = { ...entry.profile, [ACTOR_PROFILE_ID_FIELD]: intoId };
  return next;
}

/**
 * The card registry after the merge: every key whose entry has A's or B's identity, and every key of B's archive record
 * (fromKeys), leads to one entry: the newer of the two characters' (decision R3), with A's identity, dated now so it
 * beats the older copies. Returns { registry, entry } (entry null: no card of either, the registry as it was).
 */
export function actorIdentityMergedRegistry(registry = {}, { fromId, intoId, fromKeys = [], now = Date.now } = {}) {
  const from = normalizeActorProfileId(fromId);
  const into = normalizeActorProfileId(intoId);
  const source = plainObject(registry) ? registry : {};
  const extraKeys = new Set((Array.isArray(fromKeys) ? fromKeys : []).map(String));
  const keys = Object.keys(source).filter((key) => {
    const owner = actorProfileIdFromRegistryEntry(source[key]);
    return owner === from || owner === into || extraKeys.has(key);
  });
  if (!from || !into || from === into || !keys.length) return { registry: source, entry: null };
  const newest = keys.map((key) => source[key])
    .filter(plainObject)
    .reduce((best, entry) => (!best || updatedAtOf(entry) > updatedAtOf(best) ? entry : best), null);
  if (!newest) return { registry: source, entry: null };
  const entry = { ...withActorIdentity(newest, into), updatedAt: Math.max(Math.floor(Number(now()) || 0), updatedAtOf(newest) + 1) };
  const next = { ...source };
  for (const key of keys) next[key] = entry;
  return { registry: next, entry };
}

/**
 * The archive's sections of A after the merge: its hit points and play state, or B's when A has none (with their date).
 * Returns { vitals, state }: the value to write in each section of A, or null to leave it.
 */
export function actorIdentityMergedSections(intoRecord, fromRecord) {
  const has = (record, section) => plainObject(record?.sections?.[section]?.value);
  return {
    vitals: !has(intoRecord, "vitals") && has(fromRecord, "vitals") ? structuredClone(fromRecord.sections.vitals.value) : null,
    state: !has(intoRecord, "state") && has(fromRecord, "state") ? structuredClone(fromRecord.sections.state.value) : null,
  };
}

// The tokens of the open scene with B's identity, and the metadata each takes: A's identity, also in its card.
export function actorIdentityMergedTokenMeta(meta, intoId) {
  if (!plainObject(meta)) return meta;
  const next = { ...meta, [ACTOR_PROFILE_ID_FIELD]: intoId };
  if (plainObject(meta.initiativeCard)) next.initiativeCard = withActorIdentity(meta.initiativeCard, intoId);
  return next;
}

// The players' memory (GA2–GA4): the player remembered for B goes to A, when A has none.
export function actorIdentityMergedPlayerMemory(memory, { fromId, intoId } = {}) {
  const current = normalizePlayerAssignmentMemory(memory);
  const keyOf = (id) => playerMemoryKeyOfItem({ metadata: { [`${ID}/meta`]: { [ACTOR_PROFILE_ID_FIELD]: id } } });
  const fromKey = keyOf(fromId);
  const intoKey = keyOf(intoId);
  if (!fromKey || !intoKey || fromKey === intoKey || !current[fromKey]) return current;
  const next = { ...current };
  if (!next[intoKey]) next[intoKey] = next[fromKey];
  delete next[fromKey];
  return next;
}

// Lot R3: the room archive's references (an identity merged into another), as a map from the identity taken away to
// the one that stays, along chains (B → A → C gives B → C) and stopping at a loop. records: the room's archive records.
export function actorIdentityMergeMap(records = []) {
  const next = new Map();
  for (const record of Array.isArray(records) ? records : []) {
    if (record?.kind !== "actor") continue;
    const from = normalizeActorProfileId(record.id);
    const into = actorIdentityMergedInto(record?.sections?.card?.value);
    if (from && into && from !== into) next.set(from, into);
  }
  const resolved = new Map();
  for (const from of next.keys()) {
    const seen = new Set([from]);
    let into = next.get(from);
    while (next.has(into) && !seen.has(into)) {
      seen.add(into);
      into = next.get(into);
    }
    if (!seen.has(into)) resolved.set(from, into);
  }
  return resolved;
}
