import { ID } from "./constants.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { FUNGAL_BODY } from "./druidOptions.js";

export const FUNGAL_HIT="Corpo Fungino · colpo normale. Usa i dadi di un colpo non critico.";
export function fungalCriticalGuard(target) {
  const meta=target?.metadata?.[ID+"/meta"];
  const card=meta?.initiativeCard;
  if (!card?.characterBuild?.some(c=>c.classId==="druido" && c.subclassId==="druido-circolo-delle-spore" && c.level>=14)) return false;
  return !hasEffectiveCondition(meta.conditions?.instances ?? meta.conditions,"Incapacitato")
    && getEnabledClassFeatures(card).some(f=>f.id===FUNGAL_BODY);
}
