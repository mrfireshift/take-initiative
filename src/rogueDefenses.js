import { ID } from "./constants.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { characterClassLevel } from "./classFeatureCore.js";

export const ELUSIVE_NOTE="Inafferrabile · il tiro per colpire non può avere vantaggio.";

export function elusive(item) {
  const meta=item?.metadata?.[ID+"/meta"];
  const card=meta?.initiativeCard;
  if (!card || characterClassLevel(card.characterBuild,"ladro")<18) return false;
  if (card.classFeaturesConfigured && !card.enabledClassFeatureIds?.includes("ladro-inafferrabile")) return false;
  const conditions=meta.conditions?.instances ?? meta.conditions;
  return !hasEffectiveCondition(conditions,"Incapacitato") && !hasEffectiveCondition(conditions,"Morto")
    && !(Number.isFinite(meta.hp) && meta.hp<=0);
}
