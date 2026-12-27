import { ID } from "./constants.js";
import { mayUseMetamagic, metamagicOffers, addRollMetamagic, EMPOWERED } from "./metamagicCast.js";

import { reminderCastingId } from "./metamagicEligibility.js";
export { reminderCastingId };

function castingFor(resolution,items) {
  const instanceId=reminderCastingId(resolution);
  const casterId=resolution?.source?.id || resolution?.activation?.casterId;
  const caster=items.find(item=>item.id===casterId);
  if (!instanceId || !mayUseMetamagic(caster)) return null;
  const meta=caster.metadata[ID+"/meta"];
  const holders=items.filter(item=>item.id===casterId || item.id===resolution.target?.id);
  const active=[...Object.values(meta[ID+"/concentration"] || {}),
    ...holders.flatMap(item=>(item.metadata?.[ID+"/meta"]?.[ID+"/spells"] || [])
      .filter(spell=>spell?.casterId===casterId))].filter(spell=>spell?.instanceId===instanceId);
  const spellId=active[0]?.spellId;
  const expected=resolution.effect?.spellId || resolution.activation?.spellId;
  if (!spellId || (expected && spellId!==expected) ||
      active.some(entry=>entry.spellId!==spellId || entry.castContext?.empoweredSpell)) return null;
  return {caster,instanceId,spellId,slotLevel:active[0].castContext?.slotLevel};
}

export function reminderEmpoweredOffers(resolution,items,state) {
  const cast=castingFor(resolution,items);
  return cast ? metamagicOffers(cast.caster,{id:cast.spellId},state,cast,{rollOption:EMPOWERED}) : [];
}

// The save and any Evasion are known only after the outcome click. No damage roll, no expense.
export function empowerReminder(plan,resolution,items,state,choice,commandId) {
  if (!choice || plan.status!=="ready" || !["full","half"].includes(plan.damage?.factor)) return plan;
  const cast=castingFor(resolution,items);
  if (!cast || !reminderEmpoweredOffers(resolution,items,state).some(o=>o.value===choice))
    return {status:"stale",message:"Incantesimo Potenziato non più disponibile. Verifica il lancio e i punti."};
  const {caster,instanceId,spellId}=cast;
  const payment=addRollMetamagic(null,caster,{id:spellId},state,cast,choice,commandId,EMPOWERED);
  return {...plan,
    operations:[{type:"spell:use-roll-metamagic",casterId:caster.id,instanceId,spellId,field:"empoweredSpell"},
      payment.pointCost,...plan.operations],
    metadataPatches:[...plan.metadataPatches,payment.patch],
    targetIds:[...new Set([...plan.targetIds,caster.id])],
  };
}
