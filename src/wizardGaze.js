import { classSpellDC } from "./abilityModifiersCore.js";
import { classActionTurn } from "./monkTurn.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { HYPNOTIC_GAZE } from "./wizardEnchantment.js";

export function gazeSave(card) {
  const dc=classSpellDC(card,"int");
  return "TS Saggezza"+(dc!=null?" · CD "+dc:"")+" · Entro 1,5 m. Devi vedere il bersaglio, che deve vederti o sentirti.";
}

export function canMaintainGaze(item,turn,instance) {
  if (!item || !instance) return false;
  const key=currentInitiativeTurnKey(turn);
  if (key && instance.startedTurnKey===key) return false;
  try { classActionTurn(item,turn,HYPNOTIC_GAZE); return true; }
  catch { return false; }
}
