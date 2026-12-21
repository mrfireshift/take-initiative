import { ID } from "./constants.js";
import { COMPANION, companionOf, companionDodge, TRAINING, FURY } from "./rangerCompanion.js";
import { classActionTurn } from "./monkTurn.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { initiativeTurnCreatureId } from "./reactionTrackerCore.js";
import { buildPcTurnActionMutation, pcTurnActionLabel } from "./pcAttackTurnActionCore.js";
import { bossMetadataSnapshot } from "./bossActionExecutionCore.js";

const meta=item=>item?.metadata?.[ID+"/meta"] || {};
const conditions=m=>Array.isArray(m.conditions)?m.conditions:m.conditions?.instances || [];
const assertField=(m,field)=>({mode:"assert",expected:bossMetadataSnapshot(m,field)});
function turnOf(m,turnKey) {
  const prior=m.pcAttackState?.monkTurn;
  return prior?.turnKey===turnKey ? prior : {turnKey,attacks:0};
}

export function companionCommandPlan({ranger,beast,target,turn,bond,enabled,request,eventId,distance}) {
  const {kind,bonus=false,mode=""}=request;
  const owner=meta(ranger),pet=meta(beast);
  const pill=companionOf(pet);
  const turnKey=currentInitiativeTurnKey(turn);
  if (!pill || pill.sourceId!==ranger.id || pill.parentEffectId!==bond.instanceId || !enabled.has(COMPANION))
    throw new Error("Verifica il legame con la bestia.");
  if (!turnKey || initiativeTurnCreatureId(turn)!==ranger.id) throw new Error("Serve il turno del Ranger.");
  if (!["attack","dash","disengage","help"].includes(kind)) throw new Error("Ordine non valido.");
  if ([owner,pet].some(m=>(m.hp!=null && Number(m.hp)<=0) || hasEffectiveCondition(conditions(m),"Incapacitato")))
    throw new Error("Ranger o compagno incapacitato. Se il Ranger è assente o incapacitato la bestia agisce da sola.");
  const old=turnOf(owner,turnKey);
  const petTurn=turnOf(pet,turnKey);
  if (old.rangerOrder || petTurn.beastOrder) throw new Error("La bestia ha già ricevuto un ordine.");
  if (bonus && (!enabled.has(TRAINING) || kind==="attack"))
    throw new Error("Addestramento Straordinario dal 7° livello solo per Scatto, Disimpegno o Aiutare.");
  if (bonus && old.bonus) throw new Error("Azione bonus già usata.");
  if (kind==="help" && mode==="attack" && distance!=null && distance>1.5)
    throw new Error("Il nemico deve trovarsi entro 1,5 m dalla bestia.");
  const next=bonus?{...old,bonus:COMPANION,immediate:false}:classActionTurn(ranger,turn,COMPANION);
  const attack=kind==="attack";
  next.rangerOrder={kind,beastId:beast.id,instanceId:bond.instanceId,
    weapon:attack && [...enabled].some(id=>id.endsWith("-attacco-extra"))};
  const multi=request.multiattack;
  if (multi!==undefined && (!attack || !enabled.has(FURY) || !pet.initiativeCard?.monster?.multiattack ||
    !Number.isSafeInteger(multi) || multi<1)) throw new Error("Verifica Multiattacco nella scheda della bestia e indica il numero di attacchi.");
  const beastOrder={kind,ownerId:ranger.id,instanceId:bond.instanceId,
    limit:multi ?? (attack?(enabled.has(FURY)?2:1):0),...(multi?{multiattack:true}:{})};
  const action=attack?null:buildPcTurnActionMutation({kind,sourceItem:beast,commanderId:ranger.id,
    turnState:turn,mode,targetItem:target,attackInstanceId:eventId});
  const operations=action?.operations || [];
  const dodge=companionDodge(pill,2);
  if (conditions(pet).some(c=>c.id===dodge.id)) operations.push({type:"condition:remove-instances",
    removals:[{itemId:beast.id,instanceId:dodge.id}]});
  operations.push({type:"condition:add-instances",instancesByTarget:{[beast.id]:[dodge]}});
  const dash=action?.options.metadataPatches?.find(p=>p.id===beast.id)?.fields.pcAttackState?.value;
  const patch=(item,m,monkTurn,base)=>({id:item.id,fields:{
    hp:assertField(m,"hp"),initiativeCard:assertField(m,"initiativeCard"),
    ...(item===ranger?{classFeatureState:assertField(m,"classFeatureState")}:{}),
    pcAttackState:{mode:"set",expected:bossMetadataSnapshot(m,"pcAttackState"),
      value:{...(base || m.pcAttackState),version:1,monkTurn}}
  }});
  const label="Ordine a "+beast.name+" · "+(multi?"Multiattacco ×"+multi:attack?"Attacco":pcTurnActionLabel(kind))+(bonus?" (bonus)":" (azione)");
  const targetIds=[...new Set([ranger.id,beast.id,...(action?.options.targetIds || [])])];
  return {operations,options:{kind:"class-feature",sourceId:ranger.id,commandId:eventId,label,targetIds,
    metadataPatches:[patch(ranger,owner,next),patch(beast,pet,{...petTurn,beastOrder},dash)],
    sceneMetadataPreconditions:["round","current","order"].map(field=>({key:ID+"/state",field,value:turn[field]}))}};
}
