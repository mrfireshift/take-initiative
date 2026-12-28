import { ID } from "./constants.js";
import { getConditionInstances } from "./conditions.js";
import { conditionKey } from "./conditionRulesCore.js";
import { isDiseaseInstance, planCleanseTarget } from "./cleanseSpellRules.js";
import { planMaxHpChange } from "./maxHpModifierCore.js";
import { calculateQuickHPChange, QUICK_HP_MODES, quickHPStateOf } from "./quickHpCore.js";
import { creatureIsDead, planStabilizeTarget, returnFromDeathCondition } from "./stabilizeSpellRules.js";
import { activeTransformation } from "./transformationFormsCore.js";

// Keep the removal of the stone, the action and all effects on its recipient
// in the same mutation. A refused revival never consumes the stone.
export function masterHealing(item,choice,eventId,expectation) {
  const meta=item.metadata?.[ID+"/meta"] || {};
  if (!Number.isFinite(meta.hp) || !(meta.hpMax>0)) throw new Error("Servono i PF della creatura.");
  const panacea=choice==="heal";
  if (panacea && creatureIsDead(meta)) throw new Error("Panacea richiede una creatura viva.");
  const effects=getConditionInstances(meta.conditions || {});
  const plan=panacea ? planCleanseTarget({spellId:"remove-curse",item}) : planStabilizeTarget({spellId:"raise-dead",item});
  if (plan.error) throw new Error(plan.error);
  const removed=new Set(plan.removeInstanceIds || []);
  if (panacea) for (const effect of effects) {
    if (effect.active!==false && (isDiseaseInstance(effect) || conditionKey(effect)==="avvelenato"))
      removed.add(effect.id);
  }
  const operations=[];
  if (removed.size) operations.push({type:"condition:remove-instances",
    removals:[...removed].map(instanceId=>({itemId:item.id,instanceId}))});
  for (const ended of plan.endSpells || [])
    operations.push({type:"spell:remove-requested",targetIds:[item.id],instanceId:ended.instanceId});
  if (plan.returnPenalty) operations.push({type:"condition:add",targetIds:[item.id],
    ...returnFromDeathCondition(plan.returnPenalty)});

  // Harm's disease can depress the maximum. Restore it before filling the
  // creature's HP, without changing the stash of a transformed creature.
  const restored=panacea && removed.size && !activeTransformation(meta) && planMaxHpChange({
    beforeInstances:effects,afterInstances:effects.filter(e=>!removed.has(e.id)),state:quickHPStateOf(meta)});
  const hpMax=restored?.hpMax ?? meta.hpMax;
  const amount=panacea ? hpMax : plan.healing;
  if (amount>0) {
    const change=calculateQuickHPChange({mode:QUICK_HP_MODES.HEAL,value:amount,hp:meta.hp,hpMax,tempHp:meta.tempHp});
    if (change.changed || restored) operations.push({type:"hp:set",updates:[{
      itemId:item.id,hp:change.afterHP,hpMax,tempHp:change.afterTempHp,
      expectedHP:expectation(meta,"hp"),expectedHPMax:expectation(meta,"hpMax"),
      hpIntent:{mode:QUICK_HP_MODES.HEAL,amount,eventId},
    }]});
  }
  return {operations,restored:!!restored};
}
