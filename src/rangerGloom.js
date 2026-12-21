export const GLOOM="ranger-cacciatore-delle-tenebre";
export const DREAD=GLOOM+"-imboscata-terrificante";
export const STALKER=GLOOM+"-raffica-del-cacciatore";

export function withGloomRules(feature) {
  if (feature.id!==DREAD) return feature;
  const plan=feature.effectPlan;
  return {...feature,effectPlan:{...plan,mechanics:{...plan.mechanics,movement:{addMeters:3,appliesTo:["walk"]}}}};
}

// The GM may still mark a late entrant's first turn. Older saved effects
// predate the restriction to walking. Never stack a mark and the automatic bonus.
export function ambushMovement(instances,features,id,turnKey="") {
  const hasMark=p=>p?.active!==false && (p.effectId===DREAD || p.condition==="Imboscata Terrificante");
  const rule={addMeters:3,appliesTo:["walk"]};
  if (instances.some(hasMark)) return instances.map(p=>hasMark(p)
    ? {...p,mechanics:{...p.mechanics,movement:rule}} : p);
  if (!turnKey.startsWith("1:") || turnKey.split(":").slice(2).join(":")!==id ||
    !features.some(f=>f.id===DREAD)) return instances;
  return [...instances,{id:"passive:"+DREAD,condition:"Imboscata Terrificante",effectId:DREAD,
    sourceId:id,mechanics:{movement:rule}}];
}

export const dreadMode=mode=>mode==="dread" || mode==="dread-surge";

export function gloomAttack(mode,state,turnState,meta,enabled) {
  if (mode==="stalker") {
    const last=meta.pcAttackState?.lastAttack;
    if (!enabled(STALKER) || state.stalker || !last?.stalkerMiss || last.turnKey!==state.turnKey)
      return {reason:"Raffica del Cacciatore richiede un mancato con arma in questo turno."};
    return {label:"Raffica del Cacciatore · altro attacco",next:{...state,stalker:true}};
  }
  const surge=mode==="dread-surge";
  const used=surge?"dreadSurge":"dread";
  const pills=Array.isArray(meta.conditions)?meta.conditions:meta.conditions?.instances;
  const marked=pills?.some(p=>p.active!==false && (p.effectId===DREAD || p.condition==="Imboscata Terrificante"));
  const manual=meta.pcAttackState?.riderUses?.some(u=>u.riderId===DREAD && u.turnKey===state.turnKey && !u.dreadMode);
  if (!enabled(DREAD) || (turnState.round!==1 && !marked) || state[used] || manual ||
    !(surge?state.surge && state.surgeAttacks:state.attacks) || ["flurry","arc"].includes(state.bonus))
    return {reason:"Imboscata Terrificante richiede un’azione Attacco nel primo turno."};
  return {label:"Imboscata Terrificante · "+(surge?"Azione Impetuosa":"attacco aggiuntivo")+" +1d8",
    next:{...state,[used]:true,immediate:true}};
}

export function dreadDamage(mode,outcome,riders) {
  if (!dreadMode(mode) || !["hit","critical"].includes(outcome)) return "";
  const extra=riders.find(r=>r.id===DREAD);
  if (!extra) return "Applica Imboscata Terrificante all’attacco aggiuntivo.";
  const n=outcome==="critical"?2:1;
  const total=Number(extra.amount);
  return Number.isInteger(total) && total>=n && total<=n*8 ? "" : "Imboscata Terrificante · verifica "+n+"d8.";
}
