import { ID } from "./constants.js";
import { activeTurnCreatureId, reactionTurnKey } from "./opportunityAttackCore.js";
import { resolveItemMovementProfile } from "./movementProfileItemCore.js";

export function scoutTurnMatches(state,expected) {
  return !!expected?.moverId && expected.moverId===activeTurnCreatureId(state) &&
    expected.entryId===state?.order?.[state.current] && expected.turn===reactionTurnKey(state);
}

export function isScout(item) {
  const build=item?.metadata?.[ID+"/meta"]?.initiativeCard?.characterBuild;
  return Array.isArray(build) && build.some(c=>c?.subclassId==="ladro-esploratore" && c.level>=3);
}

export function scoutMovement(item) {
  const profile=resolveItemMovementProfile(item);
  if (!profile.hasMovementModes) return "Metà velocità";
  return profile.movementModes.filter(m=>m.speedMeters>0)
    .map(m=>m.label+" "+(m.speedMeters/2).toLocaleString("it")+" m").join(" · ");
}

// L8b. The GM chooses when the enemy is done, even if it stood still.
// Hostility, enabled features and reaction availability belong to the prompt engine.
export function scoutEvent(items,state,distance) {
  const moverId=activeTurnCreatureId(state);
  const mover=items.find(item=>item.id===moverId);
  if (!mover?.position) return null;
  const movement=Object.create(null);
  for (const item of items) {
    if (!isScout(item) || !item.position || moverId===item.id) continue;
    const meters=distance(item,mover);
    if (!Number.isFinite(meters) || meters<0 || meters>1.5) continue;
    const limit=scoutMovement(item);
    if (limit) movement[item.id]=limit;
  }
  const reactorIds=Object.keys(movement);
  return reactorIds.length?{trigger:"turn-end-near",moverId,reactorIds,movement}:null;
}
