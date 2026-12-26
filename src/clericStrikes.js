import { BLESSED_STRIKES } from "./clericOptions.js";
import { initiativeTurnMark,initiativeTurnMarkOrdinal } from "./turnBoundaryCore.js";

// A reaction before the cleric's turn refreshes this round. A reaction after it waits for the next round.
export function blessedSpent(meta,actorId,state) {
  return spentUntilTurn(meta?.pcAttackState?.blessedStrike,actorId,state);
}

export const soulSpent=(meta,actorId,state)=>spentUntilTurn(meta?.pcAttackState?.graveSoul,actorId,state);

function spentUntilTurn(mark,actorId,state) {
  const now=initiativeTurnMark(state);
  if (!mark || !now) return false;
  const order=state.order;
  const index=order.indexOf(actorId);
  const used=initiativeTurnMarkOrdinal(mark,order);
  const current=initiativeTurnMarkOrdinal(now,order);
  if (used>current) return false;
  if (index<0) return mark.round===now.round;
  const next=(Math.floor(used/order.length)+(index<=used%order.length?1:0))*order.length+index;
  return current<next;
}

export function blessedState(meta,actorId,state,riders) {
  const used=riders.some(r=>r.id===BLESSED_STRIKES);
  const mark=used ? initiativeTurnMark(state) : blessedSpent(meta,actorId,state) && meta.pcAttackState.blessedStrike;
  return {...(mark ? {blessedStrike:mark} : {}),
    ...(soulSpent(meta,actorId,state) ? {graveSoul:meta.pcAttackState.graveSoul} : {})};
}

export const blessedDamageError="Colpi Benedetti richiede danni dal trucchetto o dall’arma.";
export function blessedRollError(value,critical=false) {
  const dice=critical?2:1;
  return Number.isInteger(Number(value)) && Number(value)>=dice && Number(value)<=dice*8
    ? "" : "Colpi Benedetti · inserisci il risultato di "+dice+"d8.";
}

// Area cantrips roll once, but only one creature takes the extra damage.
export function blessedComponents(components,bonus,id) {
  return !bonus || bonus.targetId===id ? components : components.filter(c=>c.id!=="r:"+BLESSED_STRIKES);
}
