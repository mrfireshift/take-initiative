import { wardAdjustment, wardState } from "./wizardWard.js";
import { calculateQuickHPChange, QUICK_HP_FACTORS, QUICK_HP_MODES, scaledQuickHPAmount } from "./quickHpCore.js";

// Input is the damage after the save, before the protected creature's own defenses.
export function absorbWard(item,amount) {
  if (!(amount>0)) return null;
  const ward=wardState(item);
  if (!(ward?.current>0)) return null;
  const absorbed=Math.min(ward.current,amount);
  const after=ward.current-absorbed;
  return {before:ward.current,after,absorbed,remaining:amount-absorbed,
    operation:wardAdjustment(item,ward,after,"absorb")};
}

// The Effects console's manual multiplier or save determines the incoming amount.
// Only excess counts as damage for concentration, Warding Bond and death saves.
export function quickWardChange(item,options) {
  const ward=options.mode===QUICK_HP_MODES.DAMAGE && absorbWard(item,scaledQuickHPAmount(options.value,options.factor));
  if (!ward) return calculateQuickHPChange(options);
  const change=calculateQuickHPChange({...options,value:ward.remaining,factor:QUICK_HP_FACTORS.FULL});
  return {...change,changed:true,ward};
}
