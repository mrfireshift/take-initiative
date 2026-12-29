import { ID } from "./constants.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { BLADE } from "./revArmsFacts.js";

const key=ID+"/meta", spells=ID+"/spells";
const away="shadowBladeAway";
const valid=v=>v && Number.isFinite(v.x) && Number.isFinite(v.y);

export function bladeState(item, actionId) {
  const meta=item?.metadata?.[key], records=meta?.[spells];
  if (!Array.isArray(records)) return;
  const active=records.find(r=>r.active!==false && r.spellId===BLADE && r.instanceId &&
    ["spell-grant:"+r.instanceId,"spell-grant:"+r.instanceId+":throw"].includes(actionId));
  if (!active) return;
  const record=meta[away];
  return {id:active.instanceId,thrown:actionId.endsWith(":throw"),
    cast:record?.id===active.instanceId ? record : null};
}

// Only an attack committed with the thrown weapon can put it out of hand.
// One guarded field is changed in the same mutation as the attack and its History.
export async function throwBlade(api,scope,target,actionId,attackId,outcome,patches,snapshot,distance) {
  const state=bladeState(scope.item,actionId);
  if (!state) return;
  if (state.cast) throw Error("Richiama prima la Lama d’Ombra con un’azione bonus.");
  const meta=scope.item.metadata[key];
  const fields={ [spells]:{mode:"assert",expected:snapshot(meta,spells)},[away]:{mode:"assert",expected:snapshot(meta,away)} };
  if (state.thrown) {
    const [dpi,scale]=await Promise.all([api.scene.grid.getDpi(),api.scene.grid.getScale()]);
    const meters=distance({dpi,scale})(scope.item,target);
    if (!scope.isCurrent() || !Number.isFinite(meters) || meters>18 || !valid(target.position) || !valid(scope.item.position))
      throw Error("Lama d’Ombra richiede un bersaglio entro 18 m.");
    fields[away]={expected:snapshot(meta,away),value:{id:state.id,attackId,turn:currentInitiativeTurnKey(scope.turnState),
      from:{...scope.item.position},to:{...target.position},miss:outcome==="miss"}};
  }
  patches.push({id:scope.item.id,fields});
}

export function recallAllowed(record,turn,actorId) {
  const now=currentInitiativeTurnKey(turn);
  return !!record && (!now || (now!==record.turn && turn?.order?.[turn.current]===actorId));
}
export async function recallBlade({session,runMutation,requireApplied,snapshot,animateCantrip},sourceId,actionId,attackId) {
  const scope=await session(sourceId), state=bladeState(scope.item,actionId);
  if (!attackId || state?.cast?.attackId!==attackId || !recallAllowed(state.cast,scope.turnState,sourceId))
    throw Error("Il richiamo richiede un turno successivo del portatore e la stessa lama.");
  const meta=scope.item.metadata[key],label="Richiama Lama d’Ombra · azione bonus",commandId=attackId+":recall";
  const result=await runMutation([],{
    commandId,correlationId:attackId,kind:"spell-active-resolution",sourceId,targetIds:[sourceId],label,
    sceneEpoch:scope.epoch,sceneIdentity:scope.scene.sceneIdentity,
    ...(currentInitiativeTurnKey(scope.turnState)?{sceneMetadataPreconditions:["round","current","order"].map(field=>
      ({key:ID+"/state",field,value:scope.turnState[field]}))}:{}),
    metadataPatches:[{id:sourceId,fields:{[spells]:{mode:"assert",expected:snapshot(meta,spells)},
      [away]:{value:null,expected:snapshot(meta,away)}}}],
    history:{kind:"spell-active-resolution",label,payload:{spellId:BLADE,casterId:sourceId,instanceId:state.id,actionId:"shadow-recall"}},
  });
  requireApplied(result);
  if (!result.duplicate) animateCantrip({spellId:BLADE,casterId:sourceId,targetIds:[sourceId],eventId:commandId,
    lifecycleId:state.id,facts:{active:true},scope});
}

export function heldBlade(meta,id,turn) {
  const cast=meta?.[away];
  if (cast?.id!==id || !cast.turn || currentInitiativeTurnKey(turn)!==cast.turn ||
      !valid(cast.from) || !valid(cast.to)) return;
  return cast;
}
