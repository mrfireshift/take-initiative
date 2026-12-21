import { ID } from "./constants.js";
import { getEnabledClassFeatures, CLASS_FEATURE_RESOURCE_POOL_BY_ID } from "./classFeatureCatalog.js";
import { classFeatureResourceEntries, planClassFeatureResourceAdjustment } from "./classFeatureCore.js";

export const STROKE="ladro-colpo-di-fortuna";
export function strokeAvailable(item,state) {
  const meta=item?.metadata?.[ID+"/meta"];
  const card=meta?.initiativeCard;
  if (!card?.characterBuild?.some(c=>c.classId==="ladro" && c.level>=20)) return false;
  const feature=getEnabledClassFeatures(card).find(f=>f.id===STROKE);
  if (!feature) return false;
  const [uses]=classFeatureResourceEntries(state ?? meta.classFeatureState,[feature],CLASS_FEATURE_RESOURCE_POOL_BY_ID,card.characterBuild);
  return uses?.current>0;
}

export function strokeError(stroke,item,target,action,spellId,outcome,roll) {
  if (!stroke) return "";
  return roll && outcome==="hit" && stroke.targetId===target?.id && stroke.actionId===action?.id
    && stroke.spellId===(spellId || "") && strokeAvailable(item) ? "" : "Colpo di Fortuna non disponibile per questo attacco.";
}

export function spendStroke(item,state) {
  if (!strokeAvailable(item,state)) throw new Error("Colpo di Fortuna esaurito.");
  const meta=item.metadata[ID+"/meta"];
  return planClassFeatureResourceAdjustment(state ?? meta.classFeatureState,CLASS_FEATURE_RESOURCE_POOL_BY_ID.get(STROKE+"-usi"),
    meta.initiativeCard.characterBuild,{delta:-1}).state;
}
