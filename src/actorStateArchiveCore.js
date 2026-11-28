// Archivio degli attori (docs/PIANO_ARCHIVIO_ATTORI.md), lotto A5: the play state that follows a character from one
// scene to the next (decision D3), as the `state` section of its actor's record holds it:
// { resources, tempHp, deathSaves, updatedAt }
// - resources: classFeatureState.resources of the token (spell slots, Pact slots, class and feat resources);
// - tempHp: the temporary hit points (meta.tempHp);
// - deathSaves: the death save tally (meta.deathSaves);
// - attitude: the character's faction, only PG («pc») or ally (lot S1 of docs/STUDIO_COSA_SEGUE_IL_PERSONAGGIO.md).
//   A token that turns neutral or an enemy in a scene keeps that change in the scene; the archive keeps PG or ally, and
//   gives it only to a token that appears in a scene or gets linked (restore option `appeared`);
// - carriedPills: the character's Aid and Heroes' Feast pills (lot S4), a closed list, copied without anything of the
//   scene they come from. A state without this list (written before S4, or with the first S4 list, `carriedPills`, which
//   did not recognize the Aid of a cast) leaves the pills alone until it gets one.
// The features switched on (classFeatureState.instances), the pills, concentration and the active spells stay with the
// scene's token. Pure: reading and writing the archive and the tokens is actorStateArchive.js.
import { CLASS_FEATURE_STATE_FIELD, CLASS_FEATURE_STATE_VERSION, normalizeClassFeatureState } from "./classFeatureCore.js";
import { DEATH_SAVES_FIELD, readDeathSaves } from "./deathSaveCore.js";
import { transformationHpPill, transformationNormalHp } from "./transformationHpCore.js";
import { maxHpBaseValues, maxHpEffectiveValues, maxHpModifierOf } from "./maxHpModifierCore.js";

export const ACTOR_STATE_ARCHIVE_SECTION = "state";
// The fields of the token's plugin metadata whose change may change the state.
export const ACTOR_STATE_META_FIELDS = Object.freeze([CLASS_FEATURE_STATE_FIELD, "tempHp", DEATH_SAVES_FIELD, "attitude", "conditions"]);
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

// Lot S4 (docs/STUDIO_COSA_SEGUE_IL_PERSONAGGIO.md): the pills that follow the character, by the effect they count as
// (their maxHp stack): Aid and Heroes' Feast. The copy keeps what the pill does and says, and drops what ties it to the
// scene it comes from (who cast it, the spell it ends on removal, its rounds).
export const CARRIED_MAX_HP_STACKS = Object.freeze(["aid", "heroes-feast"]);
// The effect a pill counts as (its maxHp stack) for each of them: a cast's Aid has no spellId and counts as its effect,
// «aid-vitality» (room test of S4, 28/11); Heroes' Feast says «heroes-feast».
const CARRIED_KEY_BY_STACK = new Map([
  ["aid", "aid"], ["aid-vitality", "aid"],
  ["heroes-feast", "heroes-feast"], ["heroes-feast-benefits", "heroes-feast"],
]);
const CARRIED_PILL_FIELDS = Object.freeze(["condition", "type", "spellId", "effectId", "effectKind", "summaryParts",
  "displayLabel", "effectDetail", "theme", "magical", "mechanics", "sourceName"]);

function conditionInstancesOf(meta) {
  const value = meta?.conditions;
  return Array.isArray(value) ? value : Array.isArray(value?.instances) ? value.instances : [];
}

export function carriedPillKey(instance) {
  const modifier = maxHpModifierOf(instance);
  return modifier ? CARRIED_KEY_BY_STACK.get(modifier.stack) || "" : "";
}

export function carriedPillCopy(instance) {
  const key = carriedPillKey(instance);
  if (!key) return null;
  const copy = {};
  for (const field of CARRIED_PILL_FIELDS) {
    if (instance[field] !== undefined) copy[field] = JSON.parse(JSON.stringify(instance[field]));
  }
  return { ...copy, id: `carried-${key}`, active: true, expiry: { mode: "manual" }, manualRemoval: true };
}

// One per effect, the strongest (decision M2 of CAP-MAXHP), by effect.
function carriedPillsOf(instances) {
  const byKey = new Map();
  for (const instance of Array.isArray(instances) ? instances : []) {
    const copy = carriedPillCopy(instance);
    if (!copy) continue;
    const key = carriedPillKey(copy);
    const current = byKey.get(key);
    if (!current || Math.abs(maxHpModifierOf(copy).amount) > Math.abs(maxHpModifierOf(current).amount)) byKey.set(key, copy);
  }
  return [...byKey.keys()].sort().map((key) => byKey.get(key));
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
    carriedPills: carriedPillsOf(conditionInstancesOf(source)),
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
    conditions: Array.isArray(value.carriedPills) ? value.carriedPills : [],
  });
  // Lot S4: a state written before has no list, which is not «no pills».
  if (!Array.isArray(value.carriedPills)) delete state.carriedPills;
  return { ...state, updatedAt: nonNegativeInteger(value.updatedAt) };
}

// The same play state, whatever the dates.
export function sameActorState(left, right) {
  const a = normalizeActorStateValue(left);
  const b = normalizeActorStateValue(right);
  if (!a || !b) return a === b;
  return JSON.stringify([a.resources, a.tempHp, a.deathSaves, a.attitude || "", a.carriedPills ?? null])
    === JSON.stringify([b.resources, b.tempHp, b.deathSaves, b.attitude || "", b.carriedPills ?? null]);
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

  // Lot S4: Aid and Heroes' Feast. A pill the token lacks comes as a detached copy, one the archive no longer holds goes,
  // one it has stays as it is; a token in a form is left alone while the form lasts (decision S4-D3). The maximum and
  // the hit points move with them, by decision M0 of CAP-MAXHP: from the token's base (its maximum without its pills
  // before) to the maximum with its pills after; the hit points do not go up again (decision S4-D2).
  if (Array.isArray(target.carriedPills) && !transformationHpPill(source.conditions)) {
    const instances = conditionInstancesOf(source);
    const wanted = new Map(target.carriedPills.map((pill) => [carriedPillKey(pill), pill]));
    const present = new Set(instances.map(carriedPillKey).filter(Boolean));
    const kept = instances.filter((instance) => {
      const key = carriedPillKey(instance);
      return !key || wanted.has(key);
    });
    const added = [...wanted].filter(([key]) => key && !present.has(key)).map(([, pill]) => JSON.parse(JSON.stringify(pill)));
    if (kept.length !== instances.length || added.length) {
      const nextInstances = [...kept, ...added];
      const nextConditions = Array.isArray(source.conditions)
        ? nextInstances
        : { version: 2, ...(plainObject(source.conditions) ? source.conditions : {}), instances: nextInstances };
      next.conditions = nextConditions;
      const hp = Number(source.hp);
      const hpMax = Number(source.hpMax);
      if (Number.isFinite(hp) && Number.isFinite(hpMax) && hpMax > 0) {
        const base = maxHpBaseValues({ hp, hpMax }, source);
        const effective = maxHpEffectiveValues(base, { conditions: nextConditions });
        next.hp = effective.hp;
        next.hpMax = effective.hpMax;
      }
      changed = true;
    }
  }

  return changed ? next : null;
}

// What the restore compares before writing a token: the fields it may change, as they were when it was planned.
export function actorStateFieldsSnapshot(meta = {}) {
  const source = plainObject(meta) ? meta : {};
  return JSON.stringify([...ACTOR_STATE_META_FIELDS, "tempHpSource", "hp", "hpMax"].map((field) => (
    Object.hasOwn(source, field) ? [field, source[field]] : [field]
  )));
}
