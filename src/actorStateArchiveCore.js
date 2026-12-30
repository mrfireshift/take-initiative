// Archivio degli attori (docs/PIANO_ARCHIVIO_ATTORI.md), lotto A5: the play state that follows a character from one
// scene to the next (decision D3), as the `state` section of its actor's record holds it:
// { resources, tempHp, deathSaves, updatedAt }
// - resources: classFeatureState.resources of the token (spell slots, Pact slots, class and feat resources);
// - tempHp: the temporary hit points (meta.tempHp);
// - phantomTrinkets: individual soul trinkets, including those left behind. An empty list means all are gone.
// - instinctiveCharmExcluded: attackers who saved against this wizard until its next long rest;
// - commandUndeadExcluded: undead that resisted this wizard, including across long rests;
// - hypnoticGazeExcluded: targets already chosen by this wizard until its next long rest;
// - readThoughtsExcluded: successful saves against this cleric until its next long rest;
// - redemptionExcluded: creatures excluded from Emissary of Redemption until a long rest;
// - rageSaveDC: the DC reached after using Relentless Rage, until the next rest;
// - deathSaves: the death save tally (meta.deathSaves);
// - attitude: the character's faction, only PG («pc») or ally (lot S1 of docs/STUDIO_COSA_SEGUE_IL_PERSONAGGIO.md).
//   A token that turns neutral or an enemy in a scene keeps that change in the scene; the archive keeps PG or ally, and
//   gives it only to a token that appears in a scene or gets linked (restore option `appeared`);
// - carriedEffects: the character's Aid and Heroes' Feast (lot S4), a closed list: [{ key, pill, spell }], the pill and,
//   for Aid, the record of the spell the target holds (the tracker's «Aiuto (M) ×» chip), copied without anything of the
//   scene they come from. A state without this list (written before S4, or with the earlier lists `maxHpPills` and
//   `carriedPills`) leaves them alone until it gets one, from the character's token.
// The features switched on (classFeatureState.instances), the pills, concentration and the active spells stay with the
// scene's token. Pure: reading and writing the archive and the tokens is actorStateArchive.js.
import { CLASS_FEATURE_STATE_FIELD, CLASS_FEATURE_STATE_VERSION, normalizeClassFeatureState } from "./classFeatureCore.js";
import { DEATH_SAVES_FIELD, readDeathSaves } from "./deathSaveCore.js";
import { transformationHpPill, transformationNormalHp } from "./transformationHpCore.js";
import { maxHpBaseValues, maxHpEffectiveValuesWithin, maxHpModifierOf } from "./maxHpModifierCore.js";
import { ID } from "./constants.js";

export const ACTOR_STATE_ARCHIVE_SECTION = "state";
// The active spells a token holds, inside its plugin metadata (spells.js).
const SPELLS_FIELD = `${ID}/spells`;
// The fields of the token's plugin metadata whose change may change the state.
export const ACTOR_STATE_META_FIELDS = Object.freeze([CLASS_FEATURE_STATE_FIELD, "phantomTrinkets", "rangerCompanion", "summonBonds", "redemptionExcluded", "readThoughtsExcluded", "commandUndeadExcluded", "hypnoticGazeExcluded", "instinctiveCharmExcluded", "rageSaveDC", "tempHp", DEATH_SAVES_FIELD, "attitude", "conditions",
  SPELLS_FIELD]);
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

// The spell record a target holds for Aid, as the tracker shows it («Aiuto (M) ×»): its name, its spell, its duration
// and its chips, without the caster's token (not in the other scene) and without the cast's instance.
const CARRIED_SPELL_FIELDS = Object.freeze(["name", "spellId", "turns", "casterName", "expiry", "summaryParts"]);

export function carriedSpellCopy(spell) {
  if (!plainObject(spell) || !String(spell.name || "").trim()) return null;
  const copy = {};
  for (const field of CARRIED_SPELL_FIELDS) {
    if (spell[field] !== undefined) copy[field] = JSON.parse(JSON.stringify(spell[field]));
  }
  return { ...copy, conc: false };
}

function spellsOf(meta) {
  const value = meta?.[SPELLS_FIELD];
  return Array.isArray(value) ? value : [];
}

// One per effect, the strongest (decision M2 of CAP-MAXHP), with the spell record its pill hangs on, when there is one.
function carriedEffectsOf(meta) {
  const spells = spellsOf(meta);
  const byKey = new Map();
  for (const instance of conditionInstancesOf(meta)) {
    const pill = carriedPillCopy(instance);
    if (!pill) continue;
    const key = carriedPillKey(pill);
    const current = byKey.get(key);
    if (current && Math.abs(maxHpModifierOf(pill).amount) <= Math.abs(maxHpModifierOf(current.pill).amount)) continue;
    const parent = String(instance.parentEffectId || "").trim();
    const record = parent ? spells.find((spell) => String(spell?.instanceId || "") === parent) : null;
    byKey.set(key, { key, pill, spell: carriedSpellCopy(record) });
  }
  return [...byKey.keys()].sort().map((key) => byKey.get(key));
}

function normalizeCarriedEffects(entries) {
  const byKey = new Map();
  for (const entry of Array.isArray(entries) ? entries : []) {
    const pill = carriedPillCopy(entry?.pill);
    if (!pill) continue;
    const key = carriedPillKey(pill);
    if (!byKey.has(key)) byKey.set(key, { key, pill, spell: carriedSpellCopy(entry?.spell) });
  }
  return [...byKey.keys()].sort().map((key) => byKey.get(key));
}

// What a token gets of one of them: the pill and its spell record under an instance of this token alone, so the
// tracker's × on the chip ends this copy and nothing of the cast or of the other tokens.
function carriedEffectOnToken(entry, tokenId) {
  const id = `carried-${entry.key}${tokenId ? `:${tokenId}` : ""}`;
  const spell = entry.spell ? { ...JSON.parse(JSON.stringify(entry.spell)), instanceId: id } : null;
  const pill = { ...JSON.parse(JSON.stringify(entry.pill)), id, ...(spell ? { parentEffectId: id, endsParentOnRemoval: true } : {}) };
  return { pill, spell };
}

function archivedTrinkets(entries) {
  const ids=new Set();
  const tokens=[];
  for (const token of entries) {
    if (typeof token?.id!=="string" || !token.id || ids.has(token.id)
      || typeof token.spirit!=="string" || !token.spirit.trim()) continue;
    ids.add(token.id);
    tokens.push({id:token.id,spirit:token.spirit.trim().slice(0,80),carried:token.carried===true});
  }
  return tokens;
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

// A named bond can follow the Ranger. Never archive token ids, combat effects or monster data.
function archivedCompanion(value) {
  if (value===null) return {rangerCompanion:null};
  if (!plainObject(value) || typeof value.key!=="string" || !value.key.trim() || value.key.length>160) return {};
  const name=typeof value.name==="string" ? value.name.slice(0,120) : "";
  const actorProfileId=typeof value.actorProfileId==="string" && value.actorProfileId.length<=160 ? value.actorProfileId : "";
  const form=["sky","land","sea"].includes(value.form)?value.form:"";
  return {rangerCompanion:{key:value.key,name,actorProfileId,...(form?{form}:{}),
    ...(form && value.replacementReady===true?{replacementReady:true}:{})}};
}

function archivedBonds(bonds){
  if(!plainObject(bonds))return {};
  const summonBonds={};
  for(const key of ["familiar","steed","homunculus"]){
    const row=bonds[key];
    if(row===null){summonBonds[key]=null;continue;}
    if(!plainObject(row) || !["present","away","fallen"].includes(row.status) ||
      ![row.spellId,row.actorProfileId,row.instanceId,row.ref,row.nature].every(v=>typeof v==="string" && v && v.length<=160) ||
      !(row.hpMax>0) || !Number.isFinite(row.hpMax) || !Number.isFinite(row.hp))continue;
    const {status,spellId,instanceId,actorProfileId,ref,nature,hp,hpMax}=row;
    summonBonds[key]={status,spellId,instanceId,actorProfileId,name:String(row.name || "").slice(0,120),ref,nature,hp,hpMax};
  }
  return {summonBonds};
}

// The state of a token, from its plugin metadata (without updatedAt).
export function actorStateFromMeta(meta = {}) {
  const source = plainObject(meta) ? meta : {};
  const attitude = rememberedActorAttitude(source.attitude);
  const resisted=Array.isArray(source.instinctiveCharmExcluded) ? source.instinctiveCharmExcluded
    .filter(id=>typeof id==="string" && /^(actor|token):.+/.test(id)) : [];
  const repelled=Array.isArray(source.commandUndeadExcluded) ? source.commandUndeadExcluded
    .filter(id=>typeof id==="string" && /^(actor|token):.+/.test(id)) : [];
  const gazed=Array.isArray(source.hypnoticGazeExcluded) ? source.hypnoticGazeExcluded
    .filter(id=>typeof id==="string" && /^(actor|token):.+/.test(id)) : [];
  const saved=Array.isArray(source.readThoughtsExcluded) ? source.readThoughtsExcluded
    .filter(id=>typeof id==="string" && /^(actor|token):.+/.test(id)) : [];
  const excluded=Array.isArray(source.redemptionExcluded) ? source.redemptionExcluded
    .filter(id=>typeof id==="string" && /^(actor|token):.+/.test(id)) : [];
  return {
    resources: sortedResources(normalizeClassFeatureState(source[CLASS_FEATURE_STATE_FIELD]).resources),
    ...archivedCompanion(source.rangerCompanion),
    ...archivedBonds(source.summonBonds),
    ...(resisted.length?{instinctiveCharmExcluded:[...new Set(resisted)].sort()}:{}),
    ...(repelled.length?{commandUndeadExcluded:[...new Set(repelled)].sort()}:{}),
    ...(gazed.length?{hypnoticGazeExcluded:[...new Set(gazed)].sort()}:{}),
    ...(saved.length?{readThoughtsExcluded:[...new Set(saved)].sort()}:{}),
    ...(excluded.length?{redemptionExcluded:[...new Set(excluded)].sort()}:{}),
    ...(Array.isArray(source.phantomTrinkets)?{phantomTrinkets:archivedTrinkets(source.phantomTrinkets)}:{}),
    ...(Number.isSafeInteger(source.rageSaveDC) && source.rageSaveDC>10 && source.rageSaveDC%5===0 ? {rageSaveDC:source.rageSaveDC} : {}),
    tempHp: nonNegativeInteger(source.tempHp),
    deathSaves: tally(source[DEATH_SAVES_FIELD]),
    ...(attitude ? { attitude } : {}),
    carriedEffects: carriedEffectsOf(source),
  };
}

// A stored state as this module writes it; null for anything that is not one.
export function normalizeActorStateValue(value) {
  if (!plainObject(value)) return null;
  const state = actorStateFromMeta({
    [CLASS_FEATURE_STATE_FIELD]: { resources: plainObject(value.resources) ? value.resources : {} },
    rangerCompanion: value.rangerCompanion,
    summonBonds:value.summonBonds,
    phantomTrinkets: value.phantomTrinkets,
    redemptionExcluded: value.redemptionExcluded,
    instinctiveCharmExcluded: value.instinctiveCharmExcluded,
    commandUndeadExcluded: value.commandUndeadExcluded,
    hypnoticGazeExcluded: value.hypnoticGazeExcluded,
    readThoughtsExcluded: value.readThoughtsExcluded,
    rageSaveDC: value.rageSaveDC,
    tempHp: value.tempHp,
    [DEATH_SAVES_FIELD]: value.deathSaves,
    attitude: value.attitude,
  });
  // Lot S4: a state written before has no list, which is not «none».
  if (Array.isArray(value.carriedEffects)) state.carriedEffects = normalizeCarriedEffects(value.carriedEffects);
  else delete state.carriedEffects;
  return { ...state, updatedAt: nonNegativeInteger(value.updatedAt) };
}

// The same play state, whatever the dates.
export function sameActorState(left, right) {
  const a = normalizeActorStateValue(left);
  const b = normalizeActorStateValue(right);
  if (!a || !b) return a === b;
  if(JSON.stringify(a.summonBonds)!==JSON.stringify(b.summonBonds))return false;
  return JSON.stringify([a.resources, archivedCompanion(a.rangerCompanion), a.phantomTrinkets, a.redemptionExcluded, a.readThoughtsExcluded, a.commandUndeadExcluded, a.hypnoticGazeExcluded, a.instinctiveCharmExcluded, a.rageSaveDC, a.tempHp, a.deathSaves, a.attitude || "", a.carriedEffects ?? null])
    === JSON.stringify([b.resources, archivedCompanion(b.rangerCompanion), b.phantomTrinkets, b.redemptionExcluded, b.readThoughtsExcluded, b.commandUndeadExcluded, b.hypnoticGazeExcluded, b.instinctiveCharmExcluded, b.rageSaveDC, b.tempHp, b.deathSaves, b.attitude || "", b.carriedEffects ?? null]);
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
// vitals (29/11): the character's hit points in the registry ({ hp, hpMax }, as maxHpBaseValues keeps them). When Aid or
// Heroes' Feast arrives or goes, the token's hit points come from them, not from the token's own, which the hit points'
// restore has just cut to the maximum without the pill.
export function actorStateRestoreMeta(meta = {}, value = null, { appeared = false, tokenId = "", vitals = null } = {}) {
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

  if (target.rangerCompanion!==undefined && JSON.stringify(current.rangerCompanion)!==JSON.stringify(target.rangerCompanion)) {
    next.rangerCompanion=target.rangerCompanion;
    changed=true;
  }
  if(target.summonBonds!==undefined && JSON.stringify(current.summonBonds)!==JSON.stringify(target.summonBonds)){
    next.summonBonds=target.summonBonds;
    changed=true;
  }
  if (target.phantomTrinkets && JSON.stringify(current.phantomTrinkets)!==JSON.stringify(target.phantomTrinkets)) {
    next.phantomTrinkets=target.phantomTrinkets;
    changed=true;
  }
  if (JSON.stringify(current.instinctiveCharmExcluded)!==JSON.stringify(target.instinctiveCharmExcluded)) {
    if (target.instinctiveCharmExcluded) next.instinctiveCharmExcluded=target.instinctiveCharmExcluded;
    else delete next.instinctiveCharmExcluded;
    changed=true;
  }
  if (JSON.stringify(current.commandUndeadExcluded)!==JSON.stringify(target.commandUndeadExcluded)) {
    if (target.commandUndeadExcluded) next.commandUndeadExcluded=target.commandUndeadExcluded;
    else delete next.commandUndeadExcluded;
    changed=true;
  }
  if (JSON.stringify(current.hypnoticGazeExcluded)!==JSON.stringify(target.hypnoticGazeExcluded)) {
    if (target.hypnoticGazeExcluded) next.hypnoticGazeExcluded=target.hypnoticGazeExcluded;
    else delete next.hypnoticGazeExcluded;
    changed=true;
  }
  if (JSON.stringify(current.readThoughtsExcluded)!==JSON.stringify(target.readThoughtsExcluded)) {
    if (target.readThoughtsExcluded) next.readThoughtsExcluded=target.readThoughtsExcluded;
    else delete next.readThoughtsExcluded;
    changed=true;
  }
  if (JSON.stringify(current.redemptionExcluded)!==JSON.stringify(target.redemptionExcluded)) {
    if (target.redemptionExcluded) next.redemptionExcluded=target.redemptionExcluded;
    else delete next.redemptionExcluded;
    changed=true;
  }
  if (current.rageSaveDC !== target.rageSaveDC) {
    if (target.rageSaveDC) next.rageSaveDC = target.rageSaveDC;
    else delete next.rageSaveDC;
    changed = true;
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

  // Lot S4: Aid and Heroes' Feast. One the token lacks comes as a detached copy (the pill and, for Aid, the spell record
  // the tracker shows, under an instance of this token: `tokenId`), one the archive no longer holds goes with its spell
  // record on this token, one it has stays as it is; a token in a form is left alone while the form lasts (S4-D3). The
  // maximum and the hit points move with them, by decision M0 of CAP-MAXHP: from the token's base (its maximum without its
  // pills before) to the maximum with its pills after; the hit points do not go up again (decision S4-D2).
  if (Array.isArray(target.carriedEffects) && !transformationHpPill(source.conditions)) {
    const instances = conditionInstancesOf(source);
    const spells = spellsOf(source);
    const wanted = new Map(target.carriedEffects.map((entry) => [entry.key, entry]));
    const present = new Set(instances.map(carriedPillKey).filter(Boolean));
    const removedParents = new Set();
    const kept = instances.filter((instance) => {
      const key = carriedPillKey(instance);
      if (!key || wanted.has(key)) return true;
      const parent = String(instance.parentEffectId || "").trim();
      if (parent) removedParents.add(parent);
      return false;
    });
    const added = [...wanted].filter(([key]) => !present.has(key)).map(([, entry]) => carriedEffectOnToken(entry, tokenId));
    if (kept.length !== instances.length || added.length) {
      const nextInstances = [...kept, ...added.map((effect) => effect.pill)];
      const nextConditions = Array.isArray(source.conditions)
        ? nextInstances
        : { version: 2, ...(plainObject(source.conditions) ? source.conditions : {}), instances: nextInstances };
      next.conditions = nextConditions;
      // This token's record of a spell whose pill goes, and the copies' records; the caster's own record is not here.
      const keptSpells = spells.filter((spell) => !removedParents.has(String(spell?.instanceId || "")));
      const addedSpells = added.map((effect) => effect.spell).filter(Boolean);
      if (keptSpells.length !== spells.length || addedSpells.length) next[SPELLS_FIELD] = [...keptSpells, ...addedSpells];
      const hp = Number(source.hp);
      const hpMax = Number(source.hpMax);
      if (Number.isFinite(hp) && Number.isFinite(hpMax) && hpMax > 0) {
        const registered = plainObject(vitals) && Number.isFinite(Number(vitals.hp)) && Number(vitals.hpMax) > 0
          ? { hp: Math.max(0, Math.floor(Number(vitals.hp))), hpMax: Math.floor(Number(vitals.hpMax)) }
          : null;
        const base = registered || maxHpBaseValues({ hp, hpMax }, source);
        const effective = maxHpEffectiveValuesWithin(base, { conditions: nextConditions });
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
