import { ID } from "./constants.js";
import { COMPANION, companionOf, rememberedBeast, companionDodge, TRAINING, FURY } from "./rangerCompanion.js";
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

// The sheet and the attack console present the same orders. Validation stays in the mutation plan.
export function companionOrdersFor(primal,fury) {
  const orders=[["attack","Attacco"],["dash","Scatto"],["disengage","Disimpegno"],
    ["help-check","Aiutare · prova"],["help-attack","Aiutare · attacco"]];
  if (primal) orders.push(["hide","Nascondersi"],["ready","Preparare"],["stabilize-success","Stabilizzare · riuscita"],
    ["stabilize-fail","Stabilizzare · fallita"],["stabilize-kit","Stabilizzare · kit"],["other","Altra azione al tavolo"]);
  else if (fury) orders.push(["attack-multi","Multiattacco · come da scheda"]);
  return orders;
}

export function recallableCompanion(ranger,items,id) {
  const saved=meta(ranger).rangerCompanion,primal=id===PRIMAL_BEAST;
  if (!saved?.key || !!saved.form!==primal || incapacitated(meta(ranger))) return null;
  const beast=rememberedBeast(items,ranger);
  if (!beast || incapacitated(meta(beast))) return null;
  const pill=companionOf(meta(beast)),summon=meta(beast).rangerSummon;
  if (primal && (!summon || summon.instanceId!==saved.key || summon.form!==saved.form ||
      pill?.effectId!==id || pill.sourceId!==summon.sourceId || pill.parentEffectId!==saved.key ||
      pill.mechanics?.companion?.form!==saved.form)) return null;
  if (!primal && (summon || pill && pill.effectId!==id)) return null;
  return beast;
}

export function orderCostBlock(item,turn,feature,cost) {
  const prior=turnOf(meta(item),currentInitiativeTurnKey(turn));
  try {
    if (cost==="bonus" && prior.bonus) return "Azione bonus già usata.";
    if (cost==="attack") sacrificeAttack(prior,item);
    if (cost==="action") classActionTurn(item,turn,feature);
    return "";
  } catch (error) {return error.message;}
}

export function companionLinkValid(ranger,beast,bond) {
  const saved=meta(ranger).rangerCompanion,pet=meta(beast),pill=companionOf(pet);
  if (!beast || beast.id===ranger.id || beast.attachedTo || beast.layer!=="CHARACTER" || !pill ||
      bond.sourceId!==ranger.id || bond.targetIds?.length!==1 || bond.targetIds[0]!==beast.id ||
      pill.sourceId!==ranger.id || pill.parentEffectId!==bond.instanceId || pill.effectId!==bond.featureId ||
      !saved?.key || saved.key!==pill.mechanics?.companion?.key) return false;
  if (bond.featureId===COMPANION) return !saved.form;
  const summon=pet.rangerSummon;
  return bond.featureId===PRIMAL_BEAST && !!saved.form && saved.form===pill.mechanics.companion.form &&
    saved.key===bond.instanceId && summon?.sourceId===ranger.id && summon.instanceId===saved.key && summon.form===saved.form;
}

export function companionOrderBlock(ranger,beast,turn,primal) {
  const key=currentInitiativeTurnKey(turn);
  if (incapacitated(meta(beast))) return "Compagno a terra o incapacitato.";
  if (!primal && incapacitated(meta(ranger))) return "Ranger incapacitato. La bestia agisce da sola.";
  if (!key || initiativeTurnCreatureId(turn)!==ranger.id) return "Serve il turno del Ranger.";
  if (turnOf(meta(ranger),key).rangerOrder || turnOf(meta(beast),key).beastOrder)
    return "La bestia ha già ricevuto un ordine.";
  return "";
}

export const autonomousCompanion=(ranger,primal)=>primal && incapacitated(meta(ranger));

export function companionCommandPlan({ranger,beast,target,turn,bond,enabled,request,eventId,distance}) {
  const {kind,bonus=false,sacrifice=false,mode=""}=request;
  const primal=bond.featureId===PRIMAL_BEAST;
  const feature=primal?PRIMAL_BEAST:COMPANION;
  const owner=meta(ranger),pet=meta(beast);
  const pill=companionOf(pet);
  const turnKey=currentInitiativeTurnKey(turn);
  if (!companionLinkValid(ranger,beast,bond) || !enabled.has(feature) ||
      request.featureId!==undefined && request.featureId!==feature ||
      request.beastId!==undefined && request.beastId!==beast.id ||
      request.companionKey!==undefined && request.companionKey!==owner.rangerCompanion.key)
    throw new Error("Verifica il legame con la bestia.");
  if (request.expectedTurn!==undefined && request.expectedTurn!==turnKey) throw new Error("Turno cambiato.");
  if (request.replacementReady!==undefined && request.replacementReady!==!!owner.rangerCompanion.replacementReady)
    throw new Error("Scelta dopo il riposo cambiata. Ricontrolla il compagno.");
  const blocked=companionOrderBlock(ranger,beast,turn,primal);
  if (blocked) throw new Error(blocked);
  if (!["attack","dash","disengage","help"].includes(kind) && !(primal && ["hide","ready","stabilize","other"].includes(kind)))
    throw new Error("Ordine non valido.");
  const autonomous=autonomousCompanion(ranger,primal);
  const old=turnOf(owner,turnKey);
  const petTurn=turnOf(pet,turnKey);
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
    ...(item===ranger?{classFeatureState:assertField(m,"classFeatureState"),
      rangerCompanion:primal && m.rangerCompanion.replacementReady?keepPrimalField(m):assertField(m,"rangerCompanion")}
      :primal?{rangerSummon:assertField(m,"rangerSummon")}:{}),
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
