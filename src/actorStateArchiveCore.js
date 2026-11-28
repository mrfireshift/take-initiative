// Archivio degli attori (docs/PIANO_ARCHIVIO_ATTORI.md), lotto A5: the play state that follows a character from one
// scene to the next (decision D3), as the `state` section of its actor's record holds it:
// { resources, tempHp, deathSaves, updatedAt }
// - resources: classFeatureState.resources of the token (spell slots, Pact slots, class and feat resources);
// - tempHp: the temporary hit points (meta.tempHp);
// - deathSaves: the death save tally (meta.deathSaves);
// - attitude: the character's faction, only PG («pc») or ally (lot S1 of docs/STUDIO_COSA_SEGUE_IL_PERSONAGGIO.md).
//   A token that turns neutral or an enemy in a scene keeps that change in the scene; the archive keeps PG or ally, and
//   gives it only to a token that appears in a scene or gets linked (restore option `appeared`).
// The features switched on (classFeatureState.instances), the pills, concentration and the active spells stay with the
// scene's token. Pure: reading and writing the archive and the tokens is actorStateArchive.js.
import { CLASS_FEATURE_STATE_FIELD, CLASS_FEATURE_STATE_VERSION, normalizeClassFeatureState } from "./classFeatureCore.js";
import { DEATH_SAVES_FIELD, readDeathSaves } from "./deathSaveCore.js";
import { transformationNormalHp } from "./transformationHpCore.js";

export const ACTOR_STATE_ARCHIVE_SECTION = "state";
// The fields of the token's plugin metadata whose change may change the state.
export const ACTOR_STATE_META_FIELDS = Object.freeze([CLASS_FEATURE_STATE_FIELD, "tempHp", DEATH_SAVES_FIELD, "attitude"]);
// Lot S1: the factions the archive remembers for a character.
const REMEMBERED_ATTITUDES = new Set(["pc", "ally"]);

export function rememberedActorAttitude(value) {
  const attitude = String(value ?? "").trim().toLowerCase();
  return REMEMBERED_ATTITUDES.has(attitude) ? attitude : "";
}

function plainObject(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function nonNegativeInteger(value) {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) && number > 0 ? number : 0;
}

function sortedResources(resources) {
  return Object.fromEntries(Object.keys(resources).sort().map((poolId) => [poolId, resources[poolId]]));
}

function tally(value) {
  const { successes, failures } = readDeathSaves({ [DEATH_SAVES_FIELD]: value });
  return { successes, failures };
}

function emptyTally(value) {
  return !value.successes && !value.failures;
}

// The state of a token, from its plugin metadata (without updatedAt).
export function actorStateFromMeta(meta = {}) {
  const source = plainObject(meta) ? meta : {};
  const attitude = rememberedActorAttitude(source.attitude);
  return {
    resources: sortedResources(normalizeClassFeatureState(source[CLASS_FEATURE_STATE_FIELD]).resources),
    tempHp: nonNegativeInteger(source.tempHp),
    deathSaves: tally(source[DEATH_SAVES_FIELD]),
    ...(attitude ? { attitude } : {}),
  };
}

// A stored state as this module writes it; null for anything that is not one.
export function normalizeActorStateValue(value) {
  if (!plainObject(value)) return null;
  const state = actorStateFromMeta({
    [CLASS_FEATURE_STATE_FIELD]: { resources: plainObject(value.resources) ? value.resources : {} },
    tempHp: value.tempHp,
    [DEATH_SAVES_FIELD]: value.deathSaves,
    attitude: value.attitude,
  });
  return { ...state, updatedAt: nonNegativeInteger(value.updatedAt) };
}

// The same play state, whatever the dates.
export function sameActorState(left, right) {
  const a = normalizeActorStateValue(left);
  const b = normalizeActorStateValue(right);
  if (!a || !b) return a === b;
  return JSON.stringify([a.resources, a.tempHp, a.deathSaves, a.attitude || ""])
    === JSON.stringify([b.resources, b.tempHp, b.deathSaves, b.attitude || ""]);
}

/**
 * The token's plugin metadata with the archive's state, or null when it already has it. Only the three fields change:
 * - the resources are the archive's map, whole (a pool it does not hold is full, as on a new token); the features
 *   switched on stay;
 * - temporary hit points that change lose their source (tempHpSource): they come without the pill that gave them;
 * - the death save tally comes only to a token at 0 hit points (read after the hit points' restore); above 0 it goes;
 * - the faction (lot S1) comes only to a token that appeared in the scene or got linked (`appeared`): the tokens already
 *   in a scene keep theirs, so a change made in a scene stays there.
 */
export function actorStateRestoreMeta(meta = {}, value = null, { appeared = false } = {}) {
  const source = plainObject(meta) ? meta : {};
  const target = normalizeActorStateValue(value);
  if (!target) return null;
  const current = actorStateFromMeta(source);
  const next = { ...source };
  let changed = false;

  if (JSON.stringify(current.resources) !== JSON.stringify(target.resources)) {
    const previous = plainObject(source[CLASS_FEATURE_STATE_FIELD]) ? source[CLASS_FEATURE_STATE_FIELD] : null;
    if (previous || Object.keys(target.resources).length) {
      next[CLASS_FEATURE_STATE_FIELD] = {
        version: CLASS_FEATURE_STATE_VERSION,
        instances: [],
        ...(previous || {}),
        resources: target.resources,
      };
      changed = true;
    }
  }

  if (current.tempHp !== target.tempHp) {
    if (target.tempHp > 0) next.tempHp = target.tempHp;
    else delete next.tempHp;
    delete next.tempHpSource;
    changed = true;
  }

  const ownHp = Number(transformationNormalHp(source)?.hp);
  const dying = Number.isFinite(ownHp) && ownHp <= 0;
  const wanted = dying && !emptyTally(target.deathSaves) ? target.deathSaves : null;
  const present = Object.hasOwn(source, DEATH_SAVES_FIELD);
  if (wanted && (!present || JSON.stringify(current.deathSaves) !== JSON.stringify(wanted))) {
    next[DEATH_SAVES_FIELD] = { ...(plainObject(source[DEATH_SAVES_FIELD]) ? source[DEATH_SAVES_FIELD] : {}), ...wanted };
    changed = true;
  } else if (!wanted && present) {
    delete next[DEATH_SAVES_FIELD];
    changed = true;
  }

  if (appeared && target.attitude && source.attitude !== target.attitude) {
    next.attitude = target.attitude;
    changed = true;
  }

  return changed ? next : null;
}

// What the restore compares before writing a token: the fields it may change, as they were when it was planned.
export function actorStateFieldsSnapshot(meta = {}) {
  const source = plainObject(meta) ? meta : {};
  return JSON.stringify([...ACTOR_STATE_META_FIELDS, "tempHpSource", "hp"].map((field) => (
    Object.hasOwn(source, field) ? [field, source[field]] : [field]
  )));
}
