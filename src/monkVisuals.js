import { ARMS, BODY, BOLT, FANGS, HARM } from "./monkOptions.js";
import { DEFLECT, FLURRY, STUN } from "./monkScores.js";

// Una sola mano per attacco, anche con più modificatori. La posa segreta del Palmo non ha regia.
export function monkStrikes({ actionId, outcome, mode, activations = [], onId, returning, fiery, hits }) {
  if (outcome !== "hit" && outcome !== "critical") return [];
  const stun = activations.some(a=>a.featureId===STUN && a.effect?.applied);
  if (activations.some(a=>a.featureId===HARM))
    return [{featureId:HARM,onId,...(stun ? {accentOnly:true,element:"accent"} : {})}];
  if (stun) return [];
  if (returning) return [{featureId:DEFLECT,onId,element:"return"}];
  if (actionId===BOLT) return [{featureId:BOLT,onId}];
  if (fiery || activations.some(a=>a.featureId===FANGS)) return [{featureId:FANGS,onId,cue:"hit"}];
  if (mode==="flurry") return [{featureId:FLURRY,onId,element:hits && hits%2===0 ? "second" : "first"}];
  return actionId===ARMS ? [{featureId:ARMS,onId,cue:"hit"}] : [];
}

export function monkReactions(records, attackerId, commandId) {
  if (!commandId || !Array.isArray(records)) return [];
  return records.flatMap(r=>{
    const energy = r?.reactionId==="deflect-energy";
    if ((!energy && r?.reactionId!=="deflect-missiles") || !r?.reactorId || !(r.amount>0)) return [];
    return [{featureId:energy ? BODY : DEFLECT,casterId:r.reactorId,
      targetIds:attackerId && attackerId!==r.reactorId ? [attackerId] : [],
      eventId:commandId+":"+r.reactionId+":"+r.reactorId,
      facts:energy ? {cue:"parry"} : {element:r.caught && r.caughtType ? "catch" : "deflect"}}];
  });
}
