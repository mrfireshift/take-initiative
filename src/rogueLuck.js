import { DUELIST } from "./rogueOptions.js";
import { ID } from "./constants.js";
import { getEnabledClassFeatures, CLASS_FEATURE_RESOURCE_POOL_BY_ID } from "./classFeatureCatalog.js";
import { classFeatureResourceEntries, planClassFeatureResourceAdjustment } from "./classFeatureCore.js";

export const STROKE="ladro-colpo-di-fortuna";
export const duelistAvailable=(item,state)=>strokeAvailable(item,state,DUELIST);
export function strokeAvailable(item,state,featureId=STROKE) {
  const meta=item?.metadata?.[ID+"/meta"];
  const card=meta?.initiativeCard;
  if (!card?.characterBuild?.some(c=>c.classId==="ladro" && c.level>=(featureId===DUELIST?17:20))) return false;
  const feature=getEnabledClassFeatures(card).find(f=>f.id===featureId);
  if (!feature) return false;
  const [uses]=classFeatureResourceEntries(state ?? meta.classFeatureState,[feature],CLASS_FEATURE_RESOURCE_POOL_BY_ID,card.characterBuild);
  return uses?.current>0;
}

export function strokeError(stroke,item,target,action,spellId,outcome,roll) {
  if (!stroke) return "";
  return roll && outcome==="hit" && stroke.targetId===target?.id && stroke.actionId===action?.id
    && stroke.spellId===(spellId || "") && strokeAvailable(item) ? "" : "Colpo di Fortuna non disponibile per questo attacco.";
}

export function duelistError(retry,item,target,action,spellId,outcome,roll) {
  if (!retry) return "";
  return roll && ["miss","hit","critical"].includes(outcome) && retry.targetId===target?.id && retry.actionId===action?.id
    && retry.spellId===(spellId || "") && duelistAvailable(item) ? "" : "Maestro Duellante non disponibile per questo attacco.";
}

export const spendDuelist=(item,state)=>spendStroke(item,state,DUELIST);
export function spendStroke(item,state,featureId=STROKE) {
  if (!strokeAvailable(item,state,featureId)) throw new Error(featureId===DUELIST?"Maestro Duellante esaurito.":"Colpo di Fortuna esaurito.");
  const meta=item.metadata[ID+"/meta"];
  return planClassFeatureResourceAdjustment(state ?? meta.classFeatureState,CLASS_FEATURE_RESOURCE_POOL_BY_ID.get(featureId+"-usi"),
    meta.initiativeCard.characterBuild,{delta:-1}).state;
}

// The value already counted for the d20 may include Reliable Talent. Keep every other bonus.
export function strokeCheck({total,dc,roll}) {
  if(![total,dc,roll].every(Number.isInteger) || total>=dc || roll<1 || roll>20)
    throw new Error("Indica il totale della prova fallita, la CD e il valore del d20 conteggiato.");
  return total+20-roll;
}
