import { ID } from "./constants.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { activeClassFeatureInstances } from "./classFeatureCore.js";
import { SYMBIOSIS } from "./druidOptions.js";

export function symbiosisOf(item,round) {
  const meta=item?.metadata?.[ID+"/meta"];
  if (!meta?.tempHpSource || !(meta.tempHp>0)) return null;
  const list=meta.conditions?.instances ?? meta.conditions;
  const pill=Array.isArray(list) && list.find(c=>c.id===meta.tempHpSource && c.effectId===SYMBIOSIS &&
    c.sourceId===item.id && c.active!==false);
  if (!pill || !getEnabledClassFeatures(meta.initiativeCard).some(f=>f.id===SYMBIOSIS)) return null;
  return activeClassFeatureInstances(meta.classFeatureState,round)
    .find(i=>i.instanceId===pill.parentEffectId && i.featureId===SYMBIOSIS) || null;
}

export function symbioticHit(item,attack,outcome,round) {
  if (!["hit","critical"].includes(outcome) || attack?.range!=="melee" || attack.spellAttack ||
      attack.spell || attack.cantrip || attack.save || attack.area) return null;
  const instance=symbiosisOf(item,round);
  return instance ? {id:instance.instanceId,count:outcome==="critical" ? 2 : 1} : null;
}

export function symbioticDamage(item,attack,outcome,round,roll) {
  const hit=symbioticHit(item,attack,outcome,round);
  if (!hit) return roll ? {reason:"Entità Simbiotica non applicabile."} : {};
  if (roll?.id!==hit.id || !Number.isInteger(roll.amount) || roll.amount<hit.count || roll.amount>hit.count*6)
    return {reason:`Entità Simbiotica · indica i danni necrotici (${hit.count}d6).`};
  return {component:{id:"symbiosis",type:"necrotic",source:{kind:"class-feature",featureId:SYMBIOSIS,
    name:"Entità Simbiotica"}},amount:roll.amount};
}
