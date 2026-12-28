import OBR,{buildImage} from "@owlbear-rodeo/sdk";
import { monsterTokenImage } from "#platform";
import { ID } from "./constants.js";
import { currentSceneEpoch,isCurrentSceneEpoch } from "./sceneEpoch.js";
import { getInitiativeCard,sanitizeInitiativeCard } from "./initiativeCards.js";
import { getEnabledClassFeatures,CLASS_FEATURE_RESOURCE_POOL_BY_ID } from "./classFeatureCatalog.js";
import { classFeatureConditionInstancesForActivation,planClassFeatureActivation,planClassFeatureDeactivation } from "./classFeatureCore.js";
import { bossMetadataSnapshot } from "./bossActionExecutionCore.js";
import { maxHpEffectiveValuesWithin } from "./maxHpModifierCore.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { reactionDistanceFunction } from "./reactionSceneContext.js";
import { projectOnFloor,readAbsoluteElevation,readElevation } from "./distance3d.js";
import { placementFloor } from "./classPlacementFloor.js";
import { gridFootprintSize } from "./distance3dCore.js";
import { endsInside } from "./ghostTerrain.js";
import { primalDead } from "./rangerPrimalDeath.js";
import { grappleReleaseRemovals } from "./conditionAutomationCore.js";
import { companionDodge } from "./rangerCompanion.js";
import { PRIMAL_BEAST,companionFeature,companionOf,keepPrimalField } from "./rangerCompanionLink.js";
import { primalBeast,primalLink,primalForms } from "./rangerPrimalBeast.js";
import { runEffectsMutation,requireAppliedEffectsMutation } from "./effectsMutations.js";

const key=ID+"/meta",meta=item=>item?.metadata?.[key];
const assertField=(item,field)=>({mode:"assert",expected:bossMetadataSnapshot(meta(item),field)});
const field=(item,id,value)=>({mode:"set",expected:bossMetadataSnapshot(meta(item),id),value});
const checkScene=epoch=>{if (!isCurrentSceneEpoch(epoch)) throw new Error("Scena cambiata.");};
const bondOf=(ranger,id)=>meta(ranger)?.classFeatureState?.instances?.find(i=>i.instanceId===id && i.featureId===PRIMAL_BEAST);

function nearby(ranger,pet,items,dpi,scale) {
  const distance=reactionDistanceFunction({dpi,scale,squares:true});
  const probe=projectOnFloor(pet,ranger.id);
  const meters=distance(ranger,probe);
  return Number.isFinite(meters) && meters<=1.5 && !endsInside(items,probe,dpi,readAbsoluteElevation);
}

export async function summonPrimal({sourceId,form,name,replaceId="",makeImage=buildImage,sceneEpoch=currentSceneEpoch()}) {
  if (await OBR.player.getRole()!=="GM") throw new Error("Evocazione riservata al GM.");
  const [items,dpi,scale,scene]=await Promise.all([OBR.scene.items.getItems(),OBR.scene.grid.getDpi(),
    OBR.scene.grid.getScale(),OBR.scene.getMetadata()]);
  checkScene(sceneEpoch);
  const ranger=items.find(i=>i.id===sourceId),state=meta(ranger)?.classFeatureState;
  if (!ranger?.position || ranger.layer!=="CHARACTER" || !meta(ranger) || !(dpi>0 && scale?.parsed?.multiplier>0))
    throw new Error("Verifica il Ranger e la scala della mappa.");
  if (primalDead(meta(ranger))) throw new Error("Il Ranger è morto.");
  const saved=meta(ranger).rangerCompanion;
  const previous=replaceId && bondOf(ranger,replaceId);
  if (replaceId && (!previous || saved?.key!==replaceId || !saved.replacementReady))
    throw new Error("Cambio disponibile al termine di un riposo lungo.");
  if (state?.instances?.some(i=>companionFeature(i.featureId) && i!==previous) ||
      items.some(i=>companionOf(meta(i))?.sourceId===sourceId && i.id!==previous?.targetIds?.[0]))
    throw new Error("Termina il legame precedente prima di evocare la bestia.");
  const profile=getInitiativeCard(ranger),features=getEnabledClassFeatures(profile),ids=features.map(f=>f.id);
  const stats=primalBeast(profile,form,new Set(ids));
  const feature=features.find(f=>f.id===PRIMAL_BEAST);
  const instanceId=crypto.randomUUID(),petId=crypto.randomUUID(),turn=scene[ID+"/state"];
  const plan=planClassFeatureActivation({state:previous?planClassFeatureDeactivation(state,replaceId).state:state,
    feature,poolsById:CLASS_FEATURE_RESOURCE_POOL_BY_ID,
    characterBuild:profile.characterBuild,sourceId,targetIds:[petId],currentRound:turn?.round,
    currentTurnKey:currentInitiativeTurnKey(turn),instanceId,enabledFeatureIds:ids});
  if (!plan.ok) throw new Error("Verifica il legame con la bestia.");
  const [link]=classFeatureConditionInstancesForActivation(feature,plan.instance,ranger.name,profile.characterBuild);
  primalLink(link,stats,instanceId);
  const label=String(name || "").trim().slice(0,60) || primalForms[form].name;
  const image=monsterTokenImage(label);
  const generated={rangerSummon:{sourceId,instanceId,form},attitude:"ally",creatureType:"bestia",
    hp:stats.hpMax,hpMax:stats.hpMax,initiativeCard:sanitizeInitiativeCard(stats.card),
    elevation:readElevation(ranger),conditions:{version:2,instances:[link,companionDodge(link)]}};
  const pet=makeImage(image,{dpi:Math.max(image.width,image.height),offset:{x:image.width/2,y:image.height/2}})
    .id(petId).name(label).plainText(label).position(ranger.position).layer("CHARACTER")
    .visible(ranger.visible!==false).metadata({[key]:generated}).build();
  const floorId=placementFloor(sourceId);
  const size=gridFootprintSize(ranger,dpi);
  const spot=[[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[-1,-1],[1,-1]]
    .map(([dx,dy])=>({x:ranger.position.x+dx*(size.width+dpi)/2,y:ranger.position.y+dy*(size.height+dpi)/2}))
    .find(position=>nearby(ranger,{...pet,position},items,dpi,scale));
  if (!spot) throw new Error("Nessuno spazio libero entro 1,5 m.");
  const removals=previous?grappleReleaseRemovals(items,previous.targetIds,item=>meta(item)?.conditions?.instances ?? meta(item)?.conditions):[];
  const targetIds=[...new Set([sourceId,...removals.map(r=>r.itemId)])];
  const operations=removals.length?[{type:"condition:remove-instances",removals}]:[];
  const result=await runEffectsMutation(operations,{sceneEpoch,kind:"class-feature",sourceId,targetIds,
    label:previous?"Sostituisci "+saved.name+" con "+label:"Evoca "+label,metadataPatches:[{id:sourceId,fields:{
      initiativeCard:assertField(ranger,"initiativeCard"),conditions:assertField(ranger,"conditions"),hp:assertField(ranger,"hp"),
      classFeatureState:field(ranger,"classFeatureState",plan.state),
      rangerCompanion:field(ranger,"rangerCompanion",{key:instanceId,name:label,form,actorProfileId:""}),
    }}],sideEffects:[{type:"ranger-beast:create",sourceId,instanceId,floorId,item:{...pet,position:spot}},
      ...(previous?[{type:"ranger-beast:remove",sourceId,instanceId:replaceId}]:[])]});
  requireAppliedEffectsMutation(result);
  return plan;
}

export async function dismissPrimal(ranger,bond,sceneEpoch,automatic=false,remember=null) {
  checkScene(sceneEpoch);
  if (await OBR.player.getRole()!=="GM") throw new Error("Operazione riservata al GM.");
  checkScene(sceneEpoch);
  const sourceId=ranger.id,instanceId=bond.instanceId;
  const plan=planClassFeatureDeactivation(meta(ranger).classFeatureState,instanceId);
  const items=await OBR.scene.items.getItems();
  checkScene(sceneEpoch);
  const removals=grappleReleaseRemovals(items,bond.targetIds,item=>meta(item)?.conditions?.instances ?? meta(item)?.conditions);
  const targetIds=[...new Set([sourceId,...removals.map(r=>r.itemId)])];
  const operations=removals.length?[{type:"condition:remove-instances",removals}]:[];
  requireAppliedEffectsMutation(await runEffectsMutation(operations,{sceneEpoch,kind:"class-feature",sourceId,targetIds,
    label:"Fine del legame primordiale",
    ...(automatic?{history:{kind:"class-feature",label:"Fine del legame primordiale",payload:{automaticConsequence:true}}}:{}),
    metadataPatches:[{id:sourceId,fields:{conditions:assertField(ranger,"conditions"),hp:assertField(ranger,"hp"),
      classFeatureState:field(ranger,"classFeatureState",plan.state),
      rangerCompanion:field(ranger,"rangerCompanion",remember)}}],
    sideEffects:[{type:"ranger-beast:remove",sourceId,instanceId}]}));
  return plan;
}

// The coordinator checks the exact source, instance and creature before any write.
// Only a token created by this feature can disappear with its bond.
export async function preparePrimalChange(descriptor,plan) {
  const {sourceId,instanceId,type}=descriptor;
  const change=plan.changes.find(c=>c.id===sourceId);
  const after=change?.afterMetadata?.classFeatureState?.value?.instances?.find(i=>i.instanceId===instanceId);
  const items=await OBR.scene.items.getItems();
  const ranger=items.find(i=>i.id===sourceId),previous=bondOf(ranger,instanceId);
  const creation=type==="ranger-beast:create";
  const bond=creation?after:previous;
  if (!instanceId || !ranger || !change || bond?.featureId!==PRIMAL_BEAST || bond.sourceId!==sourceId ||
      (creation?previous:after)) throw new Error("Legame primordiale cambiato.");
  const id=bond.targetIds[0],existing=items.find(i=>i.id===id);
  if (!creation && !existing) return null;
  const item=creation?descriptor.item:existing;
  const generated=meta(item)?.rangerSummon,link=companionOf(meta(item));
  if (!id || id===sourceId || item?.id!==id || item.layer!=="CHARACTER" || generated?.sourceId!==sourceId ||
      generated.instanceId!==instanceId || link?.parentEffectId!==instanceId || link.sourceId!==sourceId)
    throw new Error("Identità del compagno non verificata.");
  if (creation) {
    const [dpi,scale]=await Promise.all([OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);
    const floorId=placementFloor(sourceId,descriptor.floorId);
    if (existing || readElevation(item)!==readElevation(ranger) || !nearby(ranger,item,items,dpi,scale)) throw new Error("Spazio occupato.");
    return {type,item,floorId,referenceId:sourceId};
  }
  return {type,item};
}

export async function syncPrimal(ranger,beast,bond,profile,enabled,sceneEpoch) {
  checkScene(sceneEpoch);
  const pet=meta(beast),generated=pet?.rangerSummon,link=companionOf(pet);
  if (!generated || generated.instanceId!==bond.instanceId || generated.sourceId!==ranger.id ||
      link?.parentEffectId!==bond.instanceId || link.sourceId!==ranger.id || link.targetId!==beast.id) return false;
  const stats=primalBeast(profile,generated.form,enabled);
  const updated=structuredClone(link);
  primalLink(updated,stats,bond.instanceId);
  if (JSON.stringify(updated.mechanics)===JSON.stringify(link.mechanics)) return false;
  const current=pet.initiativeCard,derived=sanitizeInitiativeCard(stats.card);
  const next={...current,armorClass:derived.armorClass,savingThrows:derived.savingThrows,
    monster:{...current.monster,hitPoints:derived.monster.hitPoints},
    quickActions:[...derived.quickActions,...(current.quickActions || []).filter(a=>!a.id.startsWith("primal-"+generated.form+"-"))]};
  const conditions=(pet.conditions.instances ?? pet.conditions).map(c=>c.id===link.id?updated:c);
  const {hp,hpMax}=maxHpEffectiveValuesWithin({hp:pet.hp,hpMax:stats.hpMax},pet);
  requireAppliedEffectsMutation(await runEffectsMutation([
    {type:"condition:set-instances",instancesByTarget:{[beast.id]:conditions}},
  ],{sceneEpoch,kind:"class-feature",label:"Aggiorna il Compagno Primordiale",targetIds:[ranger.id,beast.id],
    metadataPatches:[
      {id:ranger.id,fields:{initiativeCard:assertField(ranger,"initiativeCard"),classFeatureState:assertField(ranger,"classFeatureState")}},
      {id:beast.id,maxHpAware:true,fields:{hp:field(beast,"hp",hp),hpMax:field(beast,"hpMax",hpMax),
        initiativeCard:field(beast,"initiativeCard",next),conditions:assertField(beast,"conditions"),
        rangerSummon:assertField(beast,"rangerSummon")}},
    ]}));
  return true;
}

export async function setPrimalMovement(sourceId,instanceId,mode) {
  const sceneEpoch=currentSceneEpoch();
  if (await OBR.player.getRole()!=="GM") throw new Error("Movimento riservato al GM.");
  const items=await OBR.scene.items.getItems();
  checkScene(sceneEpoch);
  const ranger=items.find(i=>i.id===sourceId),bond=bondOf(ranger,instanceId);
  const pet=items.find(i=>i.id===bond?.targetIds?.[0]),link=companionOf(meta(pet));
  const form=link?.mechanics?.companion?.form;
  if (!bond || !form || link.sourceId!==sourceId || link.parentEffectId!==instanceId ||
    meta(pet)?.rangerSummon?.instanceId!==instanceId || !Object.hasOwn(primalForms,form))
    throw new Error("Verifica il legame con la bestia.");
  if (mode!=="walk" && !Object.hasOwn(primalForms[form].speeds,mode)) throw new Error("Movimento non disponibile.");
  const previous=meta(pet).speedCheckMovement;
  if ((previous?.activeMode || "walk")===mode) return;
  const label={walk:"Passo",swim:"Nuoto",fly:"Volo",climb:"Scalata"}[mode];
  const next={version:2,...previous,activeMode:mode};
  requireAppliedEffectsMutation(await runEffectsMutation([],{sceneEpoch,kind:"class-feature",sourceId,targetIds:[sourceId,pet.id],
    label:pet.name+" · "+label,metadataPatches:[
      {id:sourceId,fields:{classFeatureState:assertField(ranger,"classFeatureState")}},
      {id:pet.id,fields:{rangerSummon:assertField(pet,"rangerSummon"),conditions:assertField(pet,"conditions"),
        speedCheckMovement:field(pet,"speedCheckMovement",next)}},
    ]}));
}

// Reconnect a copied token, never regenerate the creature from the archive.
// Its HP and other conditions stay on the token, including a pending revival.
export async function restorePrimal(ranger,beast,previous,profile,sceneEpoch) {
  checkScene(sceneEpoch);
  const owner=meta(ranger),pet=meta(beast),saved=owner.rangerCompanion;
  const summon=pet.rangerSummon,old=companionOf(pet);
  if (!summon || summon.instanceId!==saved.key || summon.form!==saved.form ||
      old?.effectId!==PRIMAL_BEAST || old.sourceId!==summon.sourceId || old.parentEffectId!==saved.key ||
      old.mechanics?.companion?.key!==saved.key || old.mechanics.companion.form!==saved.form) return false;
  const features=getEnabledClassFeatures(profile),feature=features.find(f=>f.id===PRIMAL_BEAST);
  const state=previous?planClassFeatureDeactivation(owner.classFeatureState,previous.instanceId).state:owner.classFeatureState;
  const plan=planClassFeatureActivation({state,feature,poolsById:CLASS_FEATURE_RESOURCE_POOL_BY_ID,
    characterBuild:profile.characterBuild,sourceId:ranger.id,targetIds:[beast.id],instanceId:saved.key,
    enabledFeatureIds:features.map(f=>f.id)});
  if (!plan.ok) return false;
  const instances=(pet.conditions.instances ?? pet.conditions).map(c=>{
    if (c.sourceId!==summon.sourceId || (c.parentEffectId!==saved.key && c.mechanics?.primalBond!==saved.key)) return c;
    const updated={...c,sourceId:ranger.id,sourceName:ranger.name,targetId:beast.id};
    for (const timing of ["activation","expiry"]) if (c[timing]?.actorId===summon.sourceId)
      updated[timing]={...c[timing],actorId:ranger.id};
    return updated;
  });
  requireAppliedEffectsMutation(await runEffectsMutation([
    {type:"condition:set-instances",instancesByTarget:{[beast.id]:instances}},
  ],{sceneEpoch,kind:"class-feature",sourceId:ranger.id,targetIds:[ranger.id,beast.id],
    label:"Ricollega il Compagno Primordiale",metadataPatches:[
      {id:ranger.id,fields:{initiativeCard:assertField(ranger,"initiativeCard"),rangerCompanion:assertField(ranger,"rangerCompanion"),
        classFeatureState:field(ranger,"classFeatureState",plan.state)}},
      {id:beast.id,fields:{conditions:assertField(beast,"conditions"),
        rangerSummon:field(beast,"rangerSummon",{...summon,sourceId:ranger.id})}},
    ]}));
  return true;
}

export async function keepPrimal(sourceId,instanceId) {
  const sceneEpoch=currentSceneEpoch();
  if (await OBR.player.getRole()!=="GM") throw new Error("Operazione riservata al GM.");
  const [ranger]=await OBR.scene.items.getItems([sourceId]);
  checkScene(sceneEpoch);
  const owner=meta(ranger);
  if (!bondOf(ranger,instanceId) || !owner.rangerCompanion?.replacementReady || owner.rangerCompanion.key!==instanceId)
    throw new Error("Legame primordiale cambiato.");
  requireAppliedEffectsMutation(await runEffectsMutation([],{sceneEpoch,kind:"class-feature",sourceId,targetIds:[sourceId],
    label:"Mantieni "+owner.rangerCompanion.name,metadataPatches:[{id:sourceId,fields:{
      classFeatureState:assertField(ranger,"classFeatureState"),rangerCompanion:keepPrimalField(owner),
    }}]}));
}
