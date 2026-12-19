import { ID } from "./constants.js";
import { getConditionInstances } from "./conditions.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";

// Shared by the GM's recorded cast and the attack console. Never apply a save or damage here.
export function mockeryFacts(target, outcome) {
  if (!target?.id) return {};
  const conditions = getConditionInstances(target.metadata?.[ID + "/meta"]?.conditions);
  return { outcomes: { [target.id]: hasEffectiveCondition(conditions, "Assordato") ? "immune" : outcome } };
}
