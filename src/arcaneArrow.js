import { ID } from "./constants.js";
import { BEGUILE, BRAMBLES, WEAKEN } from "./classProgression.js";
import { normalizeClassFeatureState, planClassFeatureDeactivation } from "./classFeatureCore.js";

// A new use ends all the shooter's brambles, even on the same target.
export function replaceBrambles(state) {
  const prior=normalizeClassFeatureState(state).instances.filter(c=>c.featureId===BRAMBLES);
  for (const mark of prior) state=planClassFeatureDeactivation(state,mark.instanceId).state;
  return {state,operations:prior.length?[{type:"condition:remove-parent-effects",conditionTypes:["class-feature"],
    parentEffectIds:prior.map(c=>c.instanceId)}]:[]};
}

export function beguileEnds(target,actorId) {
  const conditions=target?.metadata?.[ID+"/meta"]?.conditions;
  const list=Array.isArray(conditions)?conditions:conditions?.instances;
  if (!actorId || !Array.isArray(list)) return [];
  return list.filter(c=>c?.active!==false && c?.id && c.effectId===BEGUILE && c.mechanics?.charmedBy===actorId)
    .map(c=>({itemId:target.id,instanceId:c.id,featureId:BEGUILE,reason:"L’alleato ha attaccato, inflitto danni o imposto un TS."}));
}

export function weakenedWeapon(item,attack) {
  if (!attack || attack.spellAttack || attack.cantrip || attack.spell || attack.breath || attack.mode || attack.save) return false;
  const value=item?.metadata?.[ID+"/meta"]?.conditions;
  const list=Array.isArray(value)?value:value?.instances;
  return Array.isArray(list) && list.some(c=>c?.active!==false && c?.effectId===WEAKEN);
}
