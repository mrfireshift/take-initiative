import { ID } from "./constants.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";

export function faithfulTrigger(source) {
  const meta=source?.metadata?.[ID+"/meta"];
  const list=meta?.conditions?.instances ?? meta?.conditions;
  if (!meta || hasEffectiveCondition(list,"Morto")) return false;
  return meta.hp===0 || hasEffectiveCondition(list,"Incapacitato");
}
