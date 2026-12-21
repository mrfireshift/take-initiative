import { rollsDeathSaves } from "./hpConditionRulesCore.js";
import { isDeadByDeathSaves } from "./deathSaveCore.js";

// A recurring ally uses the same death saves as a PC. A summoned
// non-recurring beast normally dies at zero without a Morto pill.
export function primalDead(meta={}) {
  const pills=Array.isArray(meta?.conditions)?meta.conditions:meta?.conditions?.instances;
  return isDeadByDeathSaves(pills || []) || (meta?.hp===0 && meta.hpMax>0 && !rollsDeathSaves(meta));
}
