import { ID } from "./constants.js";
import { classFeatureResourceEntries } from "./classFeatureCore.js";
import { bladesongBonus, POWER_SURGE, powerSurgeLevel, surgePool } from "./wizardOptions.js";
import { CLASS_FEATURE_RESOURCE_POOL_BY_ID, getClassFeatureDefinition, classFeatureAvailableForBuild } from "./classFeatureCatalog.js";
import { protectedSave } from "./paladinAura.js";
import { activeTransformation } from "./transformationFormsCore.js";

export function powerSurgeBalance(meta) {
  const card=meta?.initiativeCard;
  if (!powerSurgeLevel(card)) return null;
  const [entry]=classFeatureResourceEntries(meta.classFeatureState,[getClassFeatureDefinition(POWER_SURGE)],
    CLASS_FEATURE_RESOURCE_POOL_BY_ID,card.characterBuild,card.abilityModifiers);
  return entry;
}

export function powerSurgeOffer(meta,turnKey) {
  const balance=powerSurgeBalance(meta);
  if (!(balance?.current>0) || activeTransformation(meta)?.template?.keepsFeatures===false ||
      (turnKey && meta.pcAttackState?.riderUses?.some?.(r=>r.turnKey===turnKey && r.riderId===POWER_SURGE))) return null;
  return {damage:Math.floor(powerSurgeLevel(meta.initiativeCard)/2),current:balance.current};
}

export function powerSurgeCost(item,eventId) {
  const meta=item.metadata[ID+"/meta"],{characterBuild,abilityModifiers}=meta.initiativeCard;
  return {type:"class-feature:adjust-resource",sourceId:item.id,pool:surgePool,characterBuild,abilityModifiers,
    operationId:eventId+":power-surge",requireAvailable:true,
    expectedSurges:meta.classFeatureState?.resources?.[surgePool.id]?.current ?? 1,adjustment:{delta:-1}};
}

// Keep the gain with the interruption so that a cancelled or undone spell grants nothing.
export function gainPowerSurges(caster,count) {
  if (!Number.isInteger(count) || count<1) return null;
  const meta=caster?.metadata?.[ID+"/meta"];
  const balance=powerSurgeBalance(meta);
  if (!balance || !balance.maximum || balance.current>=balance.maximum) return null;
  const {characterBuild,abilityModifiers}=meta.initiativeCard;
  return {type:"class-feature:adjust-resource",sourceId:caster.id,pool:surgePool,characterBuild,abilityModifiers,
    operationId:"power-surge:"+caster.id+":"+Date.now().toString(36),
    expectedSurges:meta.classFeatureState?.resources?.[surgePool.id]?.current ?? 1,
    adjustment:{delta:Math.min(count,balance.maximum-balance.current)}};
}

const DURABLE="mago-magia-della-guerra-magia-durevole";

// Concentration on class features (Favored Foe, etc.) shares the spell registry.
// Older spells may carry only a name and an instance reference.
export function durableMagic(meta) {
  const concentration=meta?.[ID+"/concentration"];
  if (!concentration || typeof concentration!=="object" || Array.isArray(concentration)) return 0;
  const card=meta.initiativeCard;
  if (!Array.isArray(card?.characterBuild) ||
      (card.classFeaturesConfigured===true && !card.enabledClassFeatureIds?.includes(DURABLE)) ||
      !classFeatureAvailableForBuild(getClassFeatureDefinition(DURABLE),card.characterBuild) ||
      activeTransformation(meta)?.template?.keepsFeatures===false) return 0;
  return Object.entries(concentration).some(([key,entry])=>
    String(entry?.instanceId || key).trim() && !getClassFeatureDefinition(entry?.spellId || key)) ? 2 : 0;
}

export function durableDefense(meta,value) {
  return Number.isFinite(value) ? value+durableMagic(meta) : value;
}

export function wizardArmorClass(meta,value) {
  return Number.isFinite(value) ? durableDefense(meta,value)+bladesongBonus(meta) : value;
}

export function defensiveSave(meta,value) {
  return durableDefense(meta,protectedSave(meta,value));
}
