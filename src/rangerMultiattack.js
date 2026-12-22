const prefix="ranger-cacciatore-multiattacco-";
export const VOLLEY=prefix+"raffica";
export const WHIRLWIND=prefix+"attacco-turbinante";
export const hunterModes=["whirlwind","volley","whirlwind-surge","volley-surge"];
export const multiKey=mode=>mode.endsWith("-surge")?"hunterSurge":"hunterMulti";

export function hunterAttack(mode,attack,state,targetId,enabled,mapId=id=>id) {
  const surge=mode.endsWith("-surge"),volley=mode.startsWith("volley");
  const feature=mapId(volley?VOLLEY:WHIRLWIND);
  if (!enabled(feature) || !targetId || attack.spellAttack || attack.range!==(volley?"ranged":"melee"))
    return {reason:volley?"Raffica richiede un attacco a distanza.":"Attacco Turbinante richiede un attacco in mischia."};
  const field=multiKey(mode),used=state[field],action=surge?"surgeFeature":"actionFeature";
  if ((surge && !state.surge) || (surge?state.surgeAttacks:state.attacks) || (state[action] && state[action]!==feature))
    return {reason:"Serve un’azione libera per Multiattacco."};
  const targets=used?.targets || [];
  if (targets.includes(targetId)) return {reason:"Bersaglio già attaccato con questo Multiattacco."};
  return {label:(volley?"Raffica":"Attacco Turbinante")+(surge?" · Azione Impetuosa":"")+" · bersaglio "+(targets.length+1),
    next:{...state,[action]:feature,[field]:{...used,targets:[...targets,targetId]},immediate:false}};
}

export function volleyPoint(prior,requested) {
  if (prior && requested && (prior.x!==requested.x || prior.y!==requested.y))
    throw new Error("Non puoi cambiare il centro di Raffica.");
  const center=prior || requested;
  if (!Number.isFinite(center?.x) || !Number.isFinite(center?.y)) throw new Error("Scegli il centro di Raffica sulla mappa.");
  return {x:center.x,y:center.y};
}
