import { abilityModifier } from "./abilityModifiersCore.js";
import { spellActiveResolutionDamageFormula, spellActiveResolutionCriticalFormula } from "./spellActiveResolutionCore.js";
import { maximum } from "./wildMagicCast.js";

// An active action has its own dice. The slot and choice came from the cast, never a new use.
export function activeDamageMaximum(payload,outcome,card) {
  if (payload?.castContext?.overchannel!==true || !payload.action?.damage?.formula ||
      !(payload.slotLevel>=1 && payload.slotLevel<=5) || outcome==="miss") return null;
  const {action,slotLevel}=payload;
  if (action.resolutionKind==="single-attack" && !["hit","critical"].includes(outcome)) return null;
  const dice=outcome==="critical" ? spellActiveResolutionCriticalFormula({action,slotLevel}) :
    spellActiveResolutionDamageFormula({action,slotLevel}).scaledFormula;
  const amount=maximum(dice);
  if (action.id!=="arcane-hand-crush" || amount===null) return amount;
  const int=abilityModifier(card?.abilityModifiers,"int");
  return int===null ? null : Math.max(0,amount+int);
}
