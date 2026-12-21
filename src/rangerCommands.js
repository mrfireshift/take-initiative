import { ID } from "./constants.js";
import { COMPANION, companionOf, companionDodge, TRAINING, FURY } from "./rangerCompanion.js";
import { PRIMAL_BEAST,keepPrimalField } from "./rangerCompanionLink.js";
import { classActionTurn, monkAttackLimit } from "./monkTurn.js";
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

const incapacitated=m=>(m.hp!=null && Number(m.hp)<=0) || hasEffectiveCondition(conditions(m),"Incapacitato");

function sacrificeAttack(old,ranger) {
  const limit=monkAttackLimit(meta(ranger).initiativeCard,ranger);
  if (!old.actionFeature && old.attacks<limit && !["flurry","arc"].includes(old.bonus))
    return {...old,attacks:old.attacks+1,allAstral:false,immediate:false};
  if (old.surge && !old.surgeFeature && (old.surgeAttacks || 0)<limit)
    return {...old,surgeAttacks:(old.surgeAttacks || 0)+1,surgeAstral:false,immediate:false};
  throw new Error("Non resta un attacco nell’azione Attacco.");
}

export function companionCommandPlan({ranger,beast,target,turn,bond,enabled,request,eventId,distance}) {
  const {kind,bonus=false,sacrifice=false,mode=""}=request;
  const primal=bond.featureId===PRIMAL_BEAST;
  const feature=primal?PRIMAL_BEAST:COMPANION;
  const owner=meta(ranger),pet=meta(beast);
  const pill=companionOf(pet);
  const turnKey=currentInitiativeTurnKey(turn);
  if (!pill || pill.sourceId!==ranger.id || pill.parentEffectId!==bond.instanceId || pill.effectId!==feature || !enabled.has(feature))
    throw new Error("Verifica il legame con la bestia.");
  if (!turnKey || initiativeTurnCreatureId(turn)!==ranger.id) throw new Error("Serve il turno del Ranger.");
  if (!["attack","dash","disengage","help"].includes(kind) && !(primal && ["hide","ready","stabilize","other"].includes(kind)))
    throw new Error("Ordine non valido.");
  const autonomous=primal && incapacitated(owner);
  if (incapacitated(pet) || !primal && incapacitated(owner))
    throw new Error("Ranger o compagno incapacitato. Se il Ranger è assente o incapacitato la bestia agisce da sola.");
  const old=turnOf(owner,turnKey);
  const petTurn=turnOf(pet,turnKey);
  if (old.rangerOrder || petTurn.beastOrder) throw new Error("La bestia ha già ricevuto un ordine.");
  if (sacrifice && (!primal || kind!=="attack" || bonus)) throw new Error("Si può cedere un attacco solo per l’ordine di Attacco.");
  if (primal && autonomous===(bonus || sacrifice)) throw new Error(autonomous?
    "Il Ranger è incapacitato. Seleziona l’azione autonoma della bestia.":"Scegli azione bonus o cedi un attacco.");
  if (!primal && bonus && (!enabled.has(TRAINING) || kind==="attack"))
    throw new Error("Addestramento Straordinario dal 7° livello solo per Scatto, Disimpegno o Aiutare.");
  if (bonus && old.bonus) throw new Error("Azione bonus già usata.");
  if (kind==="help" && mode==="attack" && distance!=null && distance>1.5)
    throw new Error("Il nemico deve trovarsi entro 1,5 m dalla bestia.");
  const next=autonomous?{...old}:bonus?{...old,bonus:feature,immediate:false}:
    sacrifice?sacrificeAttack(old,ranger):classActionTurn(ranger,turn,feature);
  const attack=kind==="attack";
  next.rangerOrder={kind,beastId:beast.id,instanceId:bond.instanceId,
    weapon:!primal && attack && [...enabled].some(id=>id.endsWith("-attacco-extra"))};
  const multi=request.multiattack;
  if (multi!==undefined && (primal || !attack || !enabled.has(FURY) || !pet.initiativeCard?.monster?.multiattack ||
    !Number.isSafeInteger(multi) || multi<1)) throw new Error("Verifica Multiattacco nella scheda della bestia e indica il numero di attacchi.");
  const beastOrder={kind,ownerId:ranger.id,instanceId:bond.instanceId,
    limit:multi ?? (attack?(enabled.has(FURY)?2:1):0),...(multi?{multiattack:true}:{})};
  const action=attack || kind==="other"?null:buildPcTurnActionMutation({kind,stealth:request.stealth,sourceItem:beast,commanderId:ranger.id,
    turnState:turn,mode,targetItem:target,attackInstanceId:eventId});
  const operations=action?.operations || [];
  const dodge=companionDodge(pill,2);
  if (conditions(pet).some(c=>c.id===dodge.id)) operations.push({type:"condition:remove-instances",
    removals:[{itemId:beast.id,instanceId:dodge.id}]});
  operations.push({type:"condition:add-instances",instancesByTarget:{[beast.id]:[dodge]}});
  const patches=action?.options.metadataPatches || [];
  const dash=patches.find(p=>p.id===beast.id)?.fields.pcAttackState?.value;
  const patch=(item,m,monkTurn,base)=>({id:item.id,fields:{
    hp:assertField(m,"hp"),initiativeCard:assertField(m,"initiativeCard"),conditions:assertField(m,"conditions"),
    ...(item===ranger?{classFeatureState:assertField(m,"classFeatureState")}:{}),
    ...(item===ranger && primal && m.rangerCompanion?.replacementReady?{rangerCompanion:keepPrimalField(m)}:{}),
    pcAttackState:{mode:"set",expected:bossMetadataSnapshot(m,"pcAttackState"),
      value:{...(base || m.pcAttackState),version:1,monkTurn}}
  }});
  const cost=autonomous?"autonoma":bonus?"bonus":sacrifice?"un attacco":"azione";
  const name=multi?"Multiattacco ×"+multi:attack?"Attacco":kind==="other"?"Altra azione":pcTurnActionLabel(kind);
  const label=(autonomous?"":"Ordine a ")+beast.name+" · "+name+" ("+cost+")";
  const targetIds=[...new Set([ranger.id,beast.id,...(action?.options.targetIds || [])])];
  return {operations,options:{kind:"class-feature",sourceId:autonomous?beast.id:ranger.id,commandId:eventId,label,targetIds,
    metadataPatches:[patch(ranger,owner,next),patch(beast,pet,{...petTurn,beastOrder},dash),
      ...patches.filter(p=>p.id!==beast.id)],
    sceneMetadataPreconditions:["round","current","order"].map(field=>({key:ID+"/state",field,value:turn[field]}))}};
}
