import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { FIRE_SPIRIT, wildfireSource } from "./druidOptions.js";
import { resolveWildfireDamage } from "./druidWildfire.js";
import { pcTurnActionBlocker } from "./pcAttackTurnActionCore.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { reactionDistanceFunction } from "./reactionSceneContext.js";
import { endsInside } from "./ghostTerrain.js";
import { readAbsoluteElevation } from "./distance3d.js";
import { speciesTeleportRuleId } from "./speciesTeleportCore.js";
import { currentSceneEpoch, isCurrentSceneEpoch } from "./sceneEpoch.js";
import { askGame } from "./gameQuestion.js";
import { runEffectsMutation, requireAppliedEffectsMutation } from "./effectsMutations.js";
import { emitMatchedClassFeatureVisual } from "./embersMatchedVisualRenderer.js";

export function wildfireBurns(mutation, updates) {
  if (mutation?.status !== "applied" || mutation.duplicate || mutation.commitResult?.sideEffectsPending?.length) return [];
  const changes = mutation.changes || mutation.commitResult?.changes || [];
  return [...new Set(updates.map(update => update.itemId))].filter(id => {
    const change = changes.find(row => row.id === id);
    const before = change?.beforeMetadata?.hp, after = change?.afterMetadata?.hp;
    return before?.present && after?.present && Number.isFinite(before.value) && Number.isFinite(after.value)
      && after.value < before.value;
  });
}

const key=ID+"/meta", stateKey=ID+"/state", meta=i=>i?.metadata?.[key];
const expected=(data,k)=>Object.hasOwn(data,k)?{present:true,value:data[k]}:{present:false};
const nearby=(items,origin,distance)=>items.filter(i=>i.id!==origin.id && i.layer==="CHARACTER" &&
  i.type==="IMAGE" && i.position && !i.attachedTo && meta(i) && (distance(i,origin)??Infinity)<=1.5);

function projected(items,moves,grid,distance) {
  const after=items.map(i=>moves.has(i.id)?{...i,position:moves.get(i.id)}:i);
  for (const item of after) {
    if (!moves.has(item.id)) continue;
    const before=items.find(i=>i.id===item.id);
    const meters=distance(before,item);
    if (!Number.isFinite(meters) || meters>4.5 || meters<=0 ||
        endsInside(after,item,grid.dpi,readAbsoluteElevation)) throw new Error("Scegli caselle libere entro 4,5 m.");
  }
  return after;
}

// Select passengers at departure. Recompute the area around the vacated square
// using each final position, even for passengers who moved only one square.
export async function teleportWildfire({sourceId,expectedTurn,choose,current=()=>true,ask}) {
  const sceneEpoch=currentSceneEpoch();
  const valid=()=>current() && isCurrentSceneEpoch(sceneEpoch);
  const [items,scene,dpi,scale,role]=await Promise.all([OBR.scene.items.getItems(),OBR.scene.getMetadata(),
    OBR.scene.grid.getDpi(),OBR.scene.grid.getScale(),OBR.player.getRole()]);
  const turnState=scene[stateKey],spirit=items.find(i=>i.id===sourceId),data=meta(spirit);
  const owner=items.find(i=>i.id===wildfireSource(data));
  if (!valid() || role!=="GM" || !expectedTurn || currentInitiativeTurnKey(turnState)!==expectedTurn ||
      !owner || !meta(owner)?.conditions?.instances?.some(c=>c.effectId===FIRE_SPIRIT && c.sourceId===owner.id &&
        c.active!==false && c.parentEffectId===data.wildfireSpirit.instanceId && c.mechanics?.wildfireId===sourceId))
    throw new Error("Verifica lo spirito e il turno.");
  const blocker=pcTurnActionBlocker({kind:"wildfire",sourceItem:spirit,turnState});
  if (blocker) throw new Error(blocker);
  const grid={dpi,scale},distance=reactionDistanceFunction(grid);
  const adjacent=nearby(items,spirit,distance);
  const prompt=ask || (q=>askGame(OBR,{...q,current:valid}));
  const passengers=adjacent.length ? await prompt({actorId:sourceId,targetIds:adjacent.map(i=>i.id),
    title:"Teletrasporto Infuocato",subject:"Quali creature consenzienti viaggiano con lo spirito?",
    action:"Prosegui",alternate:"Solo lo spirito",field:{checks:adjacent.map(i=>({value:i.id,label:i.name || "Creatura"}))}}) : false;
  const ids=passengers===false?[]:passengers;
  if (!Array.isArray(ids) || new Set(ids).size!==ids.length || ids.some(id=>!adjacent.some(i=>i.id===id)))
    throw new Error("Teletrasporto annullato.");
  const moves=new Map();
  for (const id of [sourceId,...ids]) {
    const actor=items.find(i=>i.id===id);
    const position=valid() && await choose(id,{ruleId:speciesTeleportRuleId({speciesTeleport:{rangeFeet:15}}),
      meters:4.5,prompt:(actor.name || "Creatura")+" · scegli una casella libera entro 4,5 m."});
    if (![position?.x,position?.y].every(Number.isFinite)) throw new Error("Teletrasporto annullato.");
    moves.set(id,{x:position.x,y:position.y});
  }
  const after=projected(items,moves,grid,distance);
  const targets=nearby(after,spirit,distance);
  const commandId=crypto.randomUUID();
  const fire=await resolveWildfireDamage({sourceId:owner.id,item:{id:commandId},profile:meta(owner).initiativeCard,
    targets,ask:prompt,travel:true});
  if (fire.updates.some(({itemId,hpIntent})=>hpIntent?.mode!=="damage" || hpIntent.eventId!==commandId ||
      !(hpIntent.amount>0) || !targets.some(target=>target.id===itemId)))
    throw new Error("Danni del teletrasporto non validi.");
  const [live,latest]=await Promise.all([OBR.scene.items.getItems(),OBR.scene.getMetadata()]);
  const relevant=new Set([sourceId,owner.id,...ids,...targets.map(i=>i.id)]);
  const snapshot=list=>list.filter(i=>relevant.has(i.id)).map(i=>[i.id,i.position,meta(i)]).sort(([a],[b])=>a.localeCompare(b));
  const liveTargets=nearby(projected(live,moves,grid,distance),spirit,distance);
  if (!valid() || currentInitiativeTurnKey(latest[stateKey])!==expectedTurn ||
      JSON.stringify(snapshot(live))!==JSON.stringify(snapshot(items)) ||
      liveTargets.length!==targets.length || liveTargets.some(i=>!targets.some(t=>t.id===i.id)))
    throw new Error("Turno o bersagli cambiati. Riprova.");
  const previous=data.pcAttackState?.monkTurn;
  const monkTurn={...(previous?.turnKey===expectedTurn?previous:{turnKey:expectedTurn,attacks:0}),actionFeature:"wildfire"};
  const operations=[...fire.wards];
  if (fire.updates.length) operations.push({type:"hp:set",updates:fire.updates});
  const result=requireAppliedEffectsMutation(await runEffectsMutation(operations,{
    commandId,sceneEpoch,kind:"class-feature",sourceId,targetIds:[...relevant],label:"Teletrasporto Infuocato",
    sceneMetadataPreconditions:["round","current"].map(field=>({key:stateKey,field,value:turnState[field]})),
    metadataPatches:[{id:sourceId,fields:{
      pcAttackState:{value:{...data.pcAttackState,version:1,monkTurn},expected:expected(data,"pcAttackState")},
      conditions:{mode:"assert",expected:expected(data,"conditions")},
      wildfireSpirit:{mode:"assert",expected:expected(data,"wildfireSpirit")}}}],
    sideEffects:[...moves].map(([targetId,position])=>({type:"token:teleport",targetId,position,
      skipAnimation:true,wildfireOrigin:items.find(i=>i.id===targetId).position,operationId:commandId+"-"+targetId})),
  }));
  // The damage resolver has already checked the vacated square against each final position.
  const burned = wildfireBurns(result,fire.updates);
  if (burned.length && valid()) {
    void emitMatchedClassFeatureVisual({featureId:FIRE_SPIRIT,casterId:sourceId,targetIds:burned,
      eventId:commandId+":burns",lifecycleId:commandId+":burns",sceneEpoch,persistent:false,
      facts:{travel:true,damaged:burned}}).catch(error=>console.warn("[druido] teletrasporto",error));
  }
  if (fire.warnings.length && !result.duplicate && valid()) {
    const {broadcastConcentrationSaveWarnings}=await import("./concentrationSaveReminder.js");
    if (valid()) await broadcastConcentrationSaveWarnings(fire.warnings,{sceneEpoch,eventId:commandId})
      .catch(error=>console.warn("[druido] concentrazione",error));
  }
  return {historyEntryId:result.historyEntry?.id,turnAction:{kind:"wildfire"},
    undoAvailable:!result.historyPending && !result.historySkipped && !!result.historyEntry?.id};
}
