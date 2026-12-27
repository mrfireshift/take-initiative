import { characterClassLevel, normalizeClassFeatureState, planClassFeatureDeactivation } from "./classFeatureCore.js";
import { ID } from "./constants.js";
import { surgeVeil } from "./wildMagicInvisibility.js";
import { TRANQUILITY, PALM, CLOAK } from "./monkOptions.js";

import { TRICKERY_CLOAK } from "./clericOptions.js";

export function monkCastEnds(item, hostile) {
  const conditions = item?.metadata?.[ID + "/meta"]?.conditions;
  const pills = Array.isArray(conditions) ? conditions : conditions?.instances || [];
  const removals = pills.filter(c=>c.active!==false && (surgeVeil(c) || c.effectId===CLOAK || c.effectId===TRICKERY_CLOAK || (hostile && c.effectId===TRANQUILITY)))
    .map(c=>({itemId:item.id,instanceId:c.id}));
  return removals.length ? [{type:"condition:remove-instances",removals}] : [];
}

export function tranquilityRest(sourceId, conditions, enabled) {
  const pills = Array.isArray(conditions) ? conditions : conditions?.instances || [];
  const removals = pills.filter(c=>c.effectId===TRANQUILITY).map(c=>({itemId:sourceId,instanceId:c.id}));
  return [
    ...(removals.length ? [{type:"condition:remove-instances",removals}] : []),
    ...(enabled ? [{type:"condition:add",targetIds:[sourceId],conditionName:"Tranquillità",
      options:{type:"automatic",effectId:TRANQUILITY,sourceId,manualRemoval:true,expiry:{mode:"manual"},
        effectDetail:"Santuario fino al prossimo riposo lungo. Termina con un attacco, un incantesimo su un nemico o danni a un’altra creatura."}}] : []),
  ];
}

export function wholenessAmount(profile) {
  return 3 * characterClassLevel(profile.characterBuild,"monaco");
}

// A new target supersedes the old mark. Removing the old pill and changing the monk's ledger share one Undo.
export function replacePalm(state, featureId, targetId) {
  if (featureId !== PALM) return {state,operations:[]};
  const previous = normalizeClassFeatureState(state).instances.filter(c=>c.featureId===PALM && !c.targetIds?.includes(targetId));
  if (!previous.length) return {state,operations:[]};
  for (const mark of previous) state = planClassFeatureDeactivation(state,mark.instanceId).state;
  return {state,operations:[{type:"condition:remove-parent-effects",conditionTypes:["class-feature"],
    parentEffectIds:previous.map(c=>c.instanceId)}]};
}
