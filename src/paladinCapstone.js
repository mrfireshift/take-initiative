import { ID } from "./constants.js";
import { LEGEND, MORTAL_BULWARK } from "./paladinGlory.js";
import { activeClassFeatureInstances } from "./classFeatureCore.js";
import { classFeatureResourceStatus, getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { spellSlotStatus } from "./spellSlotCore.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { initiativeTurnCreatureId, planReactionSpend } from "./reactionTrackerCore.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";

const meta=item=>item?.metadata?.[ID+"/meta"] || {};
const disabled=item=>hasEffectiveCondition(meta(item).conditions?.instances ?? meta(item).conditions,"Incapacitato");
export const oathCapstone=id=>id===LEGEND || id===MORTAL_BULWARK;
export const fifthSlot=slots=>slots?.find(s=>!s.pact && s.level===5 && s.current>0);

// Spending a spell slot always needs an explicit choice, including after a refresh of an old form.
export function capstoneUse(feature,item,slotLevel,round) {
  const {initiativeCard:card,classFeatureState:state}=meta(item);
  if (disabled(item)) throw new Error("Un Paladino incapacitato non può usare l’azione bonus.");
  if (activeClassFeatureInstances(state,round).some(i=>i.featureId===feature.id))
    throw new Error(feature.name+" è già attiva.");
  const daily=classFeatureResourceStatus(feature,card,state).ready;
  if (daily && slotLevel==null) return feature;
  const slot=fifthSlot(spellSlotStatus(card.characterBuild,state?.resources));
  if (daily || slotLevel!==5 || !slot)
    throw new Error(daily?"È disponibile l’uso giornaliero. Riapri la capacità.":"Per riutilizzare "+feature.name+" scegli uno slot di 5° disponibile.");
  return {...feature,resourceCosts:[{poolId:slot.poolId,amount:1}]};
}

export function oathActive(item,id,round) {
  const {initiativeCard:card,classFeatureState:state}=meta(item);
  return !!state?.instances?.some(i=>i?.featureId===id) &&
    activeClassFeatureInstances(state,round).some(i=>i.featureId===id) && getEnabledClassFeatures(card).some(f=>f.id===id);
}

export function legendReaction(item,turn) {
  if (!oathActive(item,LEGEND,turn?.round) || disabled(item)) return null;
  const spend=planReactionSpend({casterId:item.id,casterName:item.name,conditions:meta(item).conditions,initiativeState:turn});
  return spend.applies && !spend.alreadyUsed?spend:null;
}

export function legendHit(item,turn,attack) {
  if (!item || !attack || attack.kind!=="attack" || attack.spellAttack || attack.source || attack.save ||
      attack.spell || attack.cantrip || attack.mode || initiativeTurnCreatureId(turn)!==item.id ||
      !oathActive(item,LEGEND,turn?.round) || disabled(item)) return "";
  const key=currentInitiativeTurnKey(turn);
  return meta(item).pcAttackState?.riderUses?.some(u=>u.riderId===LEGEND && u.turnKey===key)?"":key;
}

export function legendError(use,item,turn,attack,target,outcome) {
  return use?.legend && outcome==="hit" && use.actionId===attack?.id && use.targetId===target?.id &&
    use.legend===legendHit(item,turn,attack)?"":"Leggenda Vivente richiede un’arma e un mancato nel tuo turno, una sola volta.";
}
