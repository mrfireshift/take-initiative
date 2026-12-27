import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { ID } from "./constants.js";
import { astralState } from "./monkAstral.js";
import { monkBonusPlan } from "./monkTurn.js";
import { UNEARTHLY_RECOVERY } from "./sorcererOptions.js";

// The table confirms the spell, the healer's distance and the physical dice.
// This can happen in another creature's turn, without spending a reaction.
export function empoweredHealing(item,turn) {
  if (astralState(item).blocked) return {reason:"Sei incapacitato."};
  const turnKey=currentInitiativeTurnKey(turn);
  if (!turnKey) return {};
  const actions=item.metadata?.[ID+"/meta"]?.pcAttackState?.turnActions;
  const current=actions?.turnKey===turnKey ? actions : {turnKey};
  return current.empoweredHealing ? {reason:"Guarigione Potenziata già usata in questo turno."}
    : {next:{...current,empoweredHealing:true}};
}

export function unearthlyRecovery(item,turn) {
  const {hp,hpMax}=item?.metadata?.[ID+"/meta"] || {};
  if (!Number.isFinite(hp) || !Number.isFinite(hpMax) || hp<=0 || hp*2>=hpMax)
    return {reason:"Serve meno della metà dei PF massimi."};
  if (astralState(item).blocked) return {reason:"Non puoi agire mentre sei incapacitato."};
  const reason=monkBonusPlan(item,turn,UNEARTHLY_RECOVERY)?.reason;
  return reason ? {reason} : {amount:Math.floor(hpMax/2)};
}
