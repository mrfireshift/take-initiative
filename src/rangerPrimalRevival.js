import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { currentSceneEpoch,isCurrentSceneEpoch } from "./sceneEpoch.js";
import { ANIMAL, animalLink } from "./revisedBond.js";
import { PRIMAL_BEAST,companionOf } from "./rangerCompanionLink.js";
import { planStabilizeTarget } from "./stabilizeSpellRules.js";
import { primalDead } from "./rangerPrimalDeath.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { spellSlotStatus } from "./spellSlotCore.js";
import { getInitiativeCard } from "./initiativeCards.js";
import { getEnabledClassFeatures,CLASS_FEATURE_RESOURCE_POOL_BY_ID } from "./classFeatureCatalog.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { reactionDistanceFunction } from "./reactionSceneContext.js";
import { classActionTurn } from "./monkTurn.js";
import { bossMetadataSnapshot } from "./bossActionExecutionCore.js";
import { QUICK_HP_MODES,calculateQuickHPChange } from "./quickHpCore.js";
import { requireAppliedEffectsMutation,runEffectsMutation } from "./effectsMutations.js";

export const REVIVAL="ranger-primal-revival";
const meta=item=>item?.metadata?.[ID+"/meta"];
const pills=item=>meta(item)?.conditions?.instances ?? meta(item)?.conditions ?? [];
const dead=item=>primalDead(meta(item));
const snapshot=(item,key)=>bossMetadataSnapshot(meta(item),key);
const guard=(item,keys)=>({id:item.id,fields:Object.fromEntries(keys.map(k=>[k,{mode:"assert",expected:snapshot(item,k)}]))});

export function primalRecovery(pet,pending) {
  const data=meta(pet),link=companionOf(data),summon=data?.rangerSummon;
  if (!pending || pending.effectId!==REVIVAL || !summon || pending.sourceId!==summon.sourceId ||
    link?.effectId!==PRIMAL_BEAST || link.parentEffectId!==summon.instanceId ||
    pending.mechanics?.primalBond!==summon.instanceId || !dead(pet) || !(data.hpMax>0)) return [];
  return companionRecovery(pet,pending.id);
}

function companionRecovery(pet,eventId) {
  const data=meta(pet);
  const back=planStabilizeTarget({spellId:"revivify",item:pet});
  if (back.error) return [];
  const operations=[];
  if (back.removeInstanceIds.length) operations.push({type:"condition:remove-instances",
    removals:back.removeInstanceIds.map(instanceId=>({itemId:pet.id,instanceId}))});
  const amount=data.hpMax;
  const change=calculateQuickHPChange({mode:QUICK_HP_MODES.HEAL,value:amount,hp:data.hp,hpMax:amount,tempHp:data.tempHp});
  if (change.changed) operations.push({type:"hp:set",updates:[{
    itemId:pet.id,hp:change.afterHP,hpMax:change.hpMax,tempHp:change.afterTempHp,
    hpIntent:{mode:QUICK_HP_MODES.HEAL,amount,eventId},
    expectedHP:snapshot(pet,"hp"),expectedHPMax:snapshot(pet,"hpMax"),
  }]});
  return operations;
}

export async function reviveAnimal(sourceId,instanceId,confirmed) {
  const sceneEpoch=currentSceneEpoch();
  if (!confirmed || await OBR.player.getRole()!=="GM") throw new Error("Conferma il rituale UA come GM.");
  const items=await OBR.scene.items.getItems();
  const ranger=items.find(i=>i.id===sourceId);
  const bond=meta(ranger)?.classFeatureState?.instances?.find(i=>i.featureId===ANIMAL && i.instanceId===instanceId);
  const pet=items.find(i=>i.id===bond?.targetIds?.[0]),link=animalLink(meta(pet));
  if (!isCurrentSceneEpoch(sceneEpoch) || !bond || !pet || link?.sourceId!==sourceId || link.parentEffectId!==instanceId ||
    !getEnabledClassFeatures(getInitiativeCard(ranger)).some(f=>f.id===ANIMAL) || !dead(pet) || !(meta(pet)?.hpMax>0))
    throw new Error("Verifica il legame UA e la morte della bestia.");
  const operations=companionRecovery(pet,instanceId+":return:"+Date.now());
  if (!operations.length) throw new Error("Verifica i PF della bestia.");
  requireAppliedEffectsMutation(await runEffectsMutation(operations,{sceneEpoch,kind:"class-feature",sourceId,
    targetIds:[sourceId,pet.id],label:"Compagno UA · ritorno in vita",
    metadataPatches:[guard(ranger,["classFeatureState","initiativeCard"]),guard(pet,["conditions","initiativeCard"])]}));
}

export async function revivePrimal({sourceId,instanceId,poolId,withinHour,elapsed=false}) {
  const sceneEpoch=currentSceneEpoch();
  if (await OBR.player.getRole()!=="GM") throw new Error("Operazione riservata al GM.");
  const [items,scene,dpi,scale]=await Promise.all([OBR.scene.items.getItems(),OBR.scene.getMetadata(),
    OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);
  if (!isCurrentSceneEpoch(sceneEpoch)) throw new Error("Scena cambiata.");
  const ranger=items.find(i=>i.id===sourceId),owner=meta(ranger);
  const bond=owner?.classFeatureState?.instances?.find(i=>i.featureId===PRIMAL_BEAST && i.instanceId===instanceId);
  const pet=items.find(i=>i.id===bond?.targetIds?.[0]),data=meta(pet);
  const link=companionOf(data);
  if (!bond || !pet || link?.sourceId!==sourceId || link.parentEffectId!==instanceId ||
    data.rangerSummon?.instanceId!==instanceId || data.rangerSummon.sourceId!==sourceId ||
    !getEnabledClassFeatures(getInitiativeCard(ranger)).some(f=>f.id===PRIMAL_BEAST))
    throw new Error("Legame primordiale cambiato.");
  if (!dead(pet)) throw new Error("La bestia non è morta.");
  const back=planStabilizeTarget({spellId:"revivify",item:pet});
  if (back.error) throw new Error(back.error);
  const pending=pills(pet).find(c=>c.effectId===REVIVAL);
  const turn=scene[ID+"/state"],turnKey=currentInitiativeTurnKey(turn);
  const source=guard(ranger,["classFeatureState","initiativeCard","conditions","hp"]);
  const target=guard(pet,["rangerSummon","conditions","initiativeCard"]);
  const options={sceneEpoch,kind:"class-feature",sourceId,targetIds:[sourceId,pet.id],metadataPatches:[source,target],
    sceneMetadataPreconditions:["round","current","order"].map(field=>({key:ID+"/state",field,value:turn?.[field]}))};
  if (elapsed) {
    if (turnKey || !pending) throw new Error("Solo fuori iniziativa dopo un minuto di attesa.");
    const recovery=primalRecovery(pet,pending);
    if (!recovery.length) throw new Error("Verifica la bestia e i suoi PF.");
    requireAppliedEffectsMutation(await runEffectsMutation([...recovery,
      {type:"condition:remove-instances",removals:[{itemId:pet.id,instanceId:pending.id}]}],
      {...options,label:"Ritorno in vita di "+pet.name}));
    return;
  }
  if (pending) throw new Error("Ritorno in vita già avviato.");
  if (!withinHour) throw new Error("Conferma la morte entro l’ultima ora.");
  if (owner.hp===0 || dead(ranger) || hasEffectiveCondition(pills(ranger),"Incapacitato")) throw new Error("Ranger incapacitato.");
  const distance=reactionDistanceFunction({dpi,scale,squares:true})(ranger,pet);
  if (!Number.isFinite(distance) || distance>1.5) throw new Error("Serve il contatto con la bestia entro 1,5 m.");
  const characterBuild=getInitiativeCard(ranger).characterBuild;
  const slot=spellSlotStatus(characterBuild,owner.classFeatureState.resources).find(s=>s.poolId===poolId && s.level>=1 && s.current>0);
  if (!slot) throw new Error("Scegli uno slot disponibile.");
  const next=classActionTurn(ranger,turn,REVIVAL);
  if (next) source.fields.pcAttackState={mode:"set",expected:snapshot(ranger,"pcAttackState"),
    value:{...owner.pcAttackState,version:1,monkTurn:next}};
  target.fields.hp={mode:"assert",expected:snapshot(pet,"hp")};
  const eventId=crypto.randomUUID();
  const operations=[
    {type:"class-feature:adjust-resource",sourceId,operationId:eventId,pool:CLASS_FEATURE_RESOURCE_POOL_BY_ID.get(poolId),
      characterBuild,adjustment:{delta:-1},requireAvailable:true},
    {type:"condition:add",targetIds:[pet.id],instanceIds:{[pet.id]:eventId},conditionName:"Ritorno in vita",options:{
      type:"class-feature",sourceId,sourceName:ranger.name,effectId:REVIVAL,mechanics:{primalBond:instanceId},
      expiry:{mode:"turn-start",actor:"source",actorId:sourceId,remaining:10,anchor:"next-turn"},
      ...(turnKey?{appliedAt:{turnKey,round:turn.round}}:{}),
      effectDetail:"Dopo 1 minuto torna in vita con tutti i PF. Fuori iniziativa conferma il tempo dalla scheda del Ranger.",
    }},
  ];
  requireAppliedEffectsMutation(await runEffectsMutation(operations,{...options,label:"Rianima "+pet.name+" · slot di "+slot.level+"°"}));
}
