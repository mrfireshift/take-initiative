import { surgeSize } from "./wildMagicSize.js";
import { ID } from "./constants.js";
import { activeTransformation } from "./transformationFormsCore.js";
import { normalizeMonsterSize, MONSTER_TOKEN_SIZES } from "./tokenSizeCore.js";

import { HUNTER } from "./rangerHunterIds.js";
export { HUNTER, UA_HUNTER, hunterId } from "./rangerHunterIds.js";
export const PREY=HUNTER+"-preda-del-cacciatore";
export const HORDE=PREY+"-devastatore-dell-orda";
export const GIANT_KILLER=PREY+"-uccisore-di-giganti";

export function giantSize(item) {
  const meta=item?.metadata?.[ID+"/meta"];
  const raw=activeTransformation(meta)?.form?.size || meta?.initiativeCard?.monster?.tokenSize;
  const size=MONSTER_TOKEN_SIZES[surgeSize(meta,normalizeMonsterSize(raw))];
  return size ? size.cells>=2 : null;
}

export function hordeAttack(attack,state,last,targetId) {
  if (state.horde) return {reason:"Devastatore dell’Orda già usato in questo turno."};
  if (!last?.targetId || last.turnKey!==state.turnKey || last.quickActionId!==attack.id ||
      attack.spellAttack || !["hit","critical","miss"].includes(last.outcome))
    return {reason:"Serve un attacco con la stessa arma in questo turno."};
  if (!targetId || targetId===last.targetId) return {reason:"Scegli un bersaglio diverso dal primo."};
  return {label:"Devastatore dell’Orda · colpo aggiuntivo",next:{...state,horde:true}};
}

export function hordeDistance(source,first,target,attack,adjacent,range) {
  const gap=first && adjacent(first,target);
  if (!Number.isFinite(gap) || gap>1.5) throw new Error("Devastatore dell’Orda richiede un bersaglio entro 1,5 m dal primo.");
  const max=attack.range==="melee"?attack.reachFeet || 5:attack.rangeFeet?.long || attack.rangeFeet?.normal;
  if (!max) return;
  const distance=range(source,target);
  if (!Number.isFinite(distance) || distance>max*0.3) throw new Error("Il secondo bersaglio è fuori portata dell’arma.");
}
