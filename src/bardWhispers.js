import { ID } from "./constants.js";
import { initiativeTurnCreatureId } from "./reactionTrackerCore.js";

export const WHISPERS_COLLEGE="bardo-collegio-dei-sussurri";
export const WHISPER_BLADES=WHISPERS_COLLEGE+"-lame-psichiche";

export function whisperFeature(feature) {
  if (feature.id===WHISPER_BLADES) return {...feature,description:"Una volta per round nel tuo turno, quando colpisci con un’arma, spendi un’Ispirazione per danni psichici extra. In Attacchi usa il dado sul colpo o registra solo la spesa se hai risolto i danni al tavolo."};
  return feature;
}

export function whisperBladeBlock(item,state,attack=null) {
  if (state?.order?.length) {
    if (initiativeTurnCreatureId(state)!==item.id) return "Lame Psichiche solo nel tuo turno.";
    const last=item.metadata?.[ID+"/meta"]?.pcAttackState?.whisperBladesRound;
    if (last===Math.max(1,Math.floor(Number(state.round)||1))) return "Lame Psichiche già usate in questo round.";
  }
  if (attack && (attack.monkWeapon==="unarmed" || attack.spellAttack || attack.breath || attack.source))
    return "Lame Psichiche richiede un colpo con arma.";
  return "";
}
