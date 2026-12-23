import { LAST_STAND } from "./classProgression.js";
import { canDelay } from "./samuraiTurn.js";
import { tokenPortraitUrl } from "./tokenPortraitCore.js";
import { ID } from "./constants.js";
import { CLASS_FEATURE_RESOURCE_POOL_BY_ID, getEnabledClassFeatures } from "./classFeatureCatalog.js";
import {
  activeClassFeatureInstances,
  CLASS_FEATURE_STATE_FIELD,
  classFeatureResourceEntries,
} from "./classFeatureCore.js";
import { speciesHpTargetDead } from "./speciesHpTraitCore.js";

const META_KEY = `${ID}/meta`;

export const RELENTLESS_RAGE_FEATURE_ID = "barbaro-ira-implacabile";
export const RAGE_FEATURE_ID = "barbaro-ira";

function itemMeta(item) {
  return item?.metadata?.[META_KEY] || {};
}

function initiativeCardProfile(item) {
  const profile = itemMeta(item).initiativeCard;
  return profile && typeof profile === "object" ? profile : {};
}

function hpValue(item) {
  const value = Number(itemMeta(item).hp);
  return Number.isFinite(value) ? value : null;
}

function portraitUrl(item) {
  return tokenPortraitUrl(item).slice(0, 2048);
}

export function isZeroHPTransition(beforeItem, afterItem) {
  const beforeHP = hpValue(beforeItem);
  const afterHP = hpValue(afterItem);
  return beforeHP !== null && beforeHP > 0
    && afterHP !== null && afterHP <= 0;
}

export function relentlessRageIsEnabled(item) {
  const enabled = getEnabledClassFeatures(initiativeCardProfile(item));
  return enabled.some((feature) => feature.id === RELENTLESS_RAGE_FEATURE_ID);
}

export function rageIsActive(item, currentRound = null) {
  const state = itemMeta(item)[CLASS_FEATURE_STATE_FIELD];
  return activeClassFeatureInstances(state, currentRound)
    .some((instance) => instance.featureId === RAGE_FEATURE_ID);
}

export function shouldAnnounceRelentlessRage({
  beforeItem,
  afterItem,
  currentRound = null,
} = {}) {
  return isZeroHPTransition(beforeItem, afterItem)
    && !speciesHpTargetDead(itemMeta(afterItem))
    && relentlessRageIsEnabled(afterItem)
    && rageIsActive(afterItem, currentRound);
}

// Relentless Endurance (half-orc, orc): the enabled trait with its use left, or null.
export function relentlessEnduranceFeature(item) {
  const profile = initiativeCardProfile(item);
  return getEnabledClassFeatures(profile).find(feature=>{
    if (feature.hpTrait?.kind!=="relentless") return false;
    const [entry] = classFeatureResourceEntries(itemMeta(item)[CLASS_FEATURE_STATE_FIELD], [feature],
      CLASS_FEATURE_RESOURCE_POOL_BY_ID, profile.characterBuild, profile.abilityModifiers);
    return !entry || entry.unlimited || entry.current===null || entry.current>=1;
  }) || null;
}

export function shouldAnnounceRelentlessEndurance({ beforeItem, afterItem } = {}) {
  return isZeroHPTransition(beforeItem, afterItem)
    && !speciesHpTargetDead(itemMeta(afterItem))
    && !!relentlessEnduranceFeature(afterItem);
}

export function samuraiNotice(before,item,activationId,turnKey) {
  if (!turnKey || !isZeroHPTransition(before,item) || !canDelay(item)) return null;
  const profile=initiativeCardProfile(item);
  const feature=getEnabledClassFeatures(profile).find(f=>f.id===LAST_STAND);
  if (!feature) return null;
  const [pool]=classFeatureResourceEntries(itemMeta(item)[CLASS_FEATURE_STATE_FIELD],[feature],
    CLASS_FEATURE_RESOURCE_POOL_BY_ID,profile.characterBuild,profile.abilityModifiers);
  if (!(pool?.current>0)) return null;
  return {activationId,turnKey,timing:"damage",kind:"effect-reminder",effectName:feature.name,eyebrow:feature.name,
    instruction:"A 0 PF puoi reagire. In Capacità scegli «Inizia turno extra» prima di proseguire.",
    target:{id:item.id,name:String(item.name || "Samurai").slice(0,100),portrait:portraitUrl(item)}};
}

export function relentlessEnduranceNotice({
  item,
  activationId,
  turnKey = "",
} = {}) {
  const id = String(item?.id || "").trim();
  const noticeId = String(activationId || "").trim();
  if (!id || !noticeId) return null;
  const name = String(item?.name || "Token").trim() || "Token";
  const available=relentlessEnduranceFeature(item)?.name || "Tenacia implacabile";
  return {
    activationId: noticeId,
    ...(String(turnKey || "").trim() ? { turnKey: String(turnKey).trim() } : {}),
    timing: "damage",
    effectName: available,
    kind: "effect-reminder",
    eyebrow: available,
    instruction: "In Attacchi → Capacità, «Resta a 1 PF» spende un uso se sei sceso a 0 PF senza morire sul colpo.",
    target: {
      id,
      name: name.slice(0, 100),
      portrait: portraitUrl(item),
    },
  };
}

export function rageSaveDC(item) {
  const dc=itemMeta(item).rageSaveDC;
  return Number.isSafeInteger(dc) && dc>=10 && dc%5===0 ? dc : 10;
}

export function relentlessRageNotice({
  item,
  activationId,
  turnKey = "",
} = {}) {
  const id = String(item?.id || "").trim();
  const noticeId = String(activationId || "").trim();
  if (!id || !noticeId) return null;
  const name = String(item?.name || "Token").trim() || "Token";
  return {
    activationId: noticeId,
    ...(String(turnKey || "").trim() ? { turnKey: String(turnKey).trim() } : {}),
    timing: "damage",
    effectName: "Ira Implacabile",
    saveLabel: "TS Costituzione CD "+rageSaveDC(item),
    kind: "effect-reminder",
    eyebrow: "Ira Implacabile",
    instruction: "In Attacchi → Capacità registra l’esito del TS o la rinuncia. Se riesce resti a 1 PF. Ogni tiro aumenta la CD di 5 fino al riposo."
      +(relentlessEnduranceFeature(item)?" Puoi anche scegliere "+relentlessEnduranceFeature(item).name+" per restare a 1 PF senza tiro.":""),
    target: {
      id,
      name: name.slice(0, 100),
      portrait: portraitUrl(item),
    },
  };
}
