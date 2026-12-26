import { ID } from "./constants.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { canSeeForDodge } from "./tokenSensesCore.js";
import { silenced } from "./bardSongs.js";
import { pcAttackTargetConditionImmune } from "./pcAttackCore.js";

const lore="bardo-collegio-della-sapienza-";
export const CUTTING=lore+"parole-taglienti";
export const PEERLESS=lore+"abilita-impareggiabile";
const effects=item=>{
  const c=item?.metadata?.[ID+"/meta"]?.conditions;
  return c?.instances ?? c;
};

// The GM confirms actual sight and hearing. Blindness with another sense is not automatically conclusive.
export function cuttingBlocker(bard,roller) {
  if (!canSeeForDodge(bard)) return "Devi vedere chi tira.";
  if (silenced(effects(bard))) return "Nel silenzio non puoi farti sentire.";
  if (roller && (silenced(effects(roller)) || hasEffectiveCondition(effects(roller),"Assordato")))
    return "Chi tira deve sentirti.";
  if (roller && pcAttackTargetConditionImmune(roller,"Affascinato",bard)) return "Chi tira è immune ad Affascinato.";
  return "";
}
