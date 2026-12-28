import { getEffectiveConditionInstances, conditionKey } from "./conditionRulesCore.js";
import { ID } from "./constants.js";

export const sickness = "phb2014-raggio-di-infermita";

// The spell may be recorded even when immunity prevented its condition.
// Removing the condition alone must also remove the lingering sign.
export function rayPoisoned(conditions, instanceId) {
  return !!instanceId && getEffectiveConditionInstances(conditions?.instances ?? conditions)
    .some(c => c.parentEffectId === instanceId && conditionKey(c) === "avvelenato"
      && (!c.spellId || c.spellId === sickness));
}

export function holdsPoison(token, instanceId) {
  const meta = token?.metadata?.[ID + "/meta"];
  return meta?.[ID + "/spells"]?.some(s => s?.active !== false && s?.instanceId === instanceId &&
    s.spellId === sickness) && rayPoisoned(meta.conditions,instanceId);
}
