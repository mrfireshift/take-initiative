import OBR, { buildImage } from "@owlbear-rodeo/sdk";
import { monsterTokenImage } from "#platform";
import { ID } from "./constants.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { FIRE_SPIRIT, WILDFIRE_DODGE } from "./druidOptions.js";
import { sanitizeInitiativeCard } from "./initiativeCards.js";
import { askGame } from "./gameQuestion.js";
import { calculateQuickHPChange } from "./quickHpCore.js";
import { takesDeathSaveDamage } from "./deathSaveCore.js";
import { absorbWard } from "./wizardWardDamage.js";
import { wardState } from "./wizardWard.js";
import { componentDamageAfterDefense, damageDefenseFor, damageDefensesForItem } from "./damageDefensesCore.js";
import { classSpellDC, abilityModifier, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";
import { projectOnFloor, readAbsoluteElevation, readElevation } from "./distance3d.js";
import { placementFloor } from "./classPlacementFloor.js";
import { reactionDistanceFunction } from "./reactionSceneContext.js";
import { endsInside } from "./ghostTerrain.js";

const key=ID+"/meta",meta=item=>item?.metadata?.[key];
const label="Spirito della Fiamma";
const owns=(item,pill)=>item?.id===pill.mechanics?.wildfireId && item.layer==="CHARACTER" &&
  meta(item)?.wildfireSpirit?.sourceId===pill.sourceId && meta(item)?.wildfireSpirit?.instanceId===pill.parentEffectId;

const unable=item=>hasEffectiveCondition(meta(item)?.conditions?.instances ?? meta(item)?.conditions ?? [],"Incapacitato");

export function wildfireDodgeAtStart(items,spirit,start) {
  const link=meta(spirit)?.wildfireSpirit;
  const druid=items.find(i=>i.id===link?.sourceId);
  if (!start?.turnKey || !druid || unable(druid) || unable(spirit)) return null;
  const linked=meta(druid)?.conditions?.instances?.some(c=>c.active!==false && c.effectId===FIRE_SPIRIT &&
    c.sourceId===druid.id && owns(spirit,c));
  if (!linked) return null;
  const order=meta(druid)?.pcAttackState?.monkTurn;
  if (order?.bonus==="wildfire" && order.wildfireOrder===link.instanceId &&
      order.turnKey?.split(":")[0]===start.turnKey.split(":")[0] && order.turnKey.split(":").slice(2).join(":")===druid.id) return null;
  return {type:"condition:add",targetIds:[spirit.id],conditionName:"Schivata",
    instanceIds:{[spirit.id]:"wildfire:"+start.turnKey},options:{type:"automatic",manualRemoval:true,
      effectId:WILDFIRE_DODGE,sourceId:spirit.id,sourceName:spirit.name,
      effectDetail:"Spirito della Fiamma senza ordini.",
      expiry:{mode:"turn-start",actor:"target",actorId:spirit.id,remaining:1}}};
}

function stats(profile) {
  const build=profile.characterBuild;
  const level=build?.find(r=>r.classId==="druido" && r.subclassId==="druido-circolo-della-fiamma")?.level;
  const bonus=proficiencyBonusForLevel(totalCharacterLevel(build));
  const wis=abilityModifier(profile.abilityModifiers,"wis");
  const attackBonus=build?.length===1 && Number.isInteger(profile.spellAttackBonus) ? profile.spellAttackBonus :
    wis===null ? null : wis+bonus+(profile.otherBonuses?.spellAttackBonus || 0);
  if (!(level>=2) || attackBonus===null) throw new Error("Controlla il livello e la Saggezza del Druido.");
  const hpMax=5+level*5;
  const abilityModifiers={str:0,dex:2,con:2,int:1,wis:2,cha:0};
  const card=sanitizeInitiativeCard({armorClass:13,speed:9,abilityModifiers,savingThrows:{...abilityModifiers},
    passivePerception:12,senses:{darkvision:18},damageDefenses:{immunities:["fire"]},
    monster:{source:"manual",speeds:{fly:9},hover:true,tokenSize:"small",hitPoints:{value:hpMax},
      conditionImmunities:["affascinato","spaventato","afferrato","prono","trattenuto"]},
    quickActions:[{id:"flame-seed",kind:"attack",label:"Seme di Fiamma",range:"ranged",
      rangeFeet:{normal:60},attackBonus,components:[{type:"fire",formula:"1d6+"+bonus}]}],
    notes:"Può fluttuare. Comprende le lingue del Druido."});
  return {hpMax,card};
}

export function wildfireToken(source,profile,pill,position,makeImage=buildImage) {
  if (!pill?.parentEffectId || ![position?.x,position?.y].every(Number.isFinite))
    throw new Error("Scegli uno spazio libero entro 9 m.");
  const {hpMax,card}=stats(profile);
  const image=monsterTokenImage(label),id=crypto.randomUUID();
  const data={wildfireSpirit:{sourceId:source.id,instanceId:pill.parentEffectId},attitude:"ally",creatureType:"elementale",
    hp:hpMax,hpMax,initiativeCard:card,elevation:readElevation(source)};
  pill.mechanics={...pill.mechanics,wildfireId:id};
  const item=makeImage(image,{dpi:Math.max(image.width,image.height),offset:{x:image.width/2,y:image.height/2}})
    .id(id).name(label).plainText(label).position({x:position.x,y:position.y}).layer("CHARACTER")
    .visible(source.visible!==false).metadata({[key]:data}).build();
  return {type:"wildfire:create",sourceId:source.id,item,floorId:placementFloor(source.id)};
}


// The roll belongs to the table. Preserve the affected group across the question
// and recheck it in the coordinator while the previous spirit is still present.
function arrivalTargets(items,sourceId,spirit,grid) {
  const probe=projectOnFloor(spirit,sourceId);
  const distance=reactionDistanceFunction(grid);
  const source=items.find(i=>i.id===sourceId);
  const previous=meta(source)?.conditions?.instances?.find(c=>c.effectId===FIRE_SPIRIT && c.active!==false &&
    c.sourceId===sourceId)?.mechanics?.wildfireId;
  return items.filter(i=>i.id!==sourceId && i.id!==previous && i.type==="IMAGE" && i.layer==="CHARACTER" &&
    !i.attachedTo && i.position && meta(i) && (distance(probe,i)??Infinity)<=3);
}

const guard=targets=>targets.map(item=>{
  const data=meta(item);
  return [item.id,data.hp,data.hpMax,data.tempHp,damageDefenseFor(damageDefensesForItem(item,key),"fire"),wardState(item)?.current];
}).sort(([a],[b])=>a.localeCompare(b));

export async function wildfireArrival(descriptor,profile,ask) {
  const {item,sourceId}=descriptor;
  const [items,dpi,scale]=await Promise.all([OBR.scene.items.getItems(),OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);
  const targets=arrivalTargets(items,sourceId,item,{dpi,scale});
  descriptor.arrival=guard(targets);
  return resolveWildfireDamage({item,sourceId,profile,targets,ask});
}

export async function resolveWildfireDamage({item,sourceId,profile,targets,ask,travel=false}) {
  const result={ids:[],updates:[],warnings:[],wards:[]};
  if (!targets.length) return result;
  const dc=classSpellDC(profile,"wis");
  const bonus=travel?proficiencyBonusForLevel(totalCharacterLevel(profile.characterBuild)):0;
  const dice=travel?"1d6 + "+bonus:"2d6";
  const request={actorId:sourceId,targetIds:targets.map(t=>t.id),title:travel?"Teletrasporto Infuocato":"Spirito della Fiamma",
    subject:"TS Destrezza"+(dc?" CD "+dc:"")+(travel?" · seleziona chi ha fallito entro 1,5 m dalla partenza.":" · seleziona chi ha fallito entro 3 m."),
    action:"Applica",alternate:"Nessun danno",field:{checks:targets.map(t=>({value:t.id,label:t.name || "Creatura"})),
      label:travel?"Fuoco · 1d6 (aggiungo +"+bonus+")":"Fuoco · 2d6",integer:true,min:travel?1:2,max:travel?6:12}};
  const choice=ask ? await ask(request) : await askGame(OBR,request);
  if (choice===false) return result;
  if (!choice) throw new Error(travel?"Teletrasporto annullato.":"Evocazione annullata.");
  const {ids,roll}=choice;
  if (!Array.isArray(ids) || !ids.length || new Set(ids).size!==ids.length || !Number.isInteger(roll) || roll<request.field.min || roll>request.field.max)
    throw new Error("Verifica i bersagli e il tiro di "+dice+".");
  for (const id of ids) {
    const target=targets.find(t=>t.id===id),data=meta(target);
    if (!data || !Number.isFinite(data.hp) || !(data.hpMax>0)) throw new Error("Verifica i bersagli e i loro PF.");
    result.ids.push(id);
    const ward=absorbWard(target,roll+bonus);
    if (ward) result.wards.push(ward.operation);
    const value=componentDamageAfterDefense(ward?.remaining ?? roll+bonus,"full",damageDefenseFor(damageDefensesForItem(target,key),"fire"));
    if (!value) continue;
    const change=calculateQuickHPChange({value,hp:data.hp,hpMax:data.hpMax,tempHp:data.tempHp,deathSaveDamage:takesDeathSaveDamage(data)});
    if (!change.changed) continue;
    result.updates.push({itemId:id,hp:change.afterHP,hpMax:change.hpMax,tempHp:change.afterTempHp,
      expectedHP:{present:true,value:data.hp},expectedHPMax:{present:true,value:data.hpMax},
      hpIntent:{mode:"damage",amount:value,eventId:item.id}});
    result.warnings.push({itemId:id,damage:value});
  }
  return result;
}

// The exact parent and token must agree. Removing the parent by death, expiry or
// dismissal goes through the same item history as replacing it on a new cast.
export async function prepareWildfire(plan,descriptors) {
  const items=await OBR.scene.items.getItems(),prepared=[],removed=new Set();
  for (const change of plan.changes) {
    if (!change.fields?.conditions) continue;
    for (const old of change.before?.conditions || []) {
      if (old.effectId!==FIRE_SPIRIT || old.sourceId!==change.id || !old.mechanics?.wildfireId) continue;
      if (change.after?.conditions?.some(c=>c.active!==false && c.parentEffectId===old.parentEffectId && c.effectId===FIRE_SPIRIT)) continue;
      const item=items.find(i=>i.id===old.mechanics.wildfireId);
      if (!item || removed.has(item.id)) continue;
      if (!old.parentEffectId || item.id===change.id || !owns(item,old)) throw new Error("Legame dello spirito cambiato.");
      removed.add(item.id);
      prepared.push({type:"wildfire:remove",item});
    }
  }
  for (const {sourceId,item,arrival,floorId} of descriptors.filter(d=>d?.type==="wildfire:create")) {
    const source=items.find(i=>i.id===sourceId);
    const change=plan.changes.find(c=>c.id===sourceId);
    const pill=change?.after?.conditions?.find(c=>c.effectId===FIRE_SPIRIT && c.sourceId===sourceId && c.active!==false && owns(item,c));
    const instance=change?.afterMetadata?.classFeatureState?.value?.instances?.find(i=>i.instanceId===pill?.parentEffectId);
    if (!source || !pill || !item?.id || instance?.featureId!==FIRE_SPIRIT || instance.sourceId!==sourceId ||
        items.some(i=>i.id===item.id)) throw new Error("Evocazione dello spirito non più valida.");
    const [dpi,scale]=await Promise.all([OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);
    placementFloor(sourceId,floorId);
    const probe=projectOnFloor(item,sourceId);
    const distance=reactionDistanceFunction({dpi,scale})(source,probe);
    if (readElevation(item)!==readElevation(source) || !Number.isFinite(distance) || distance>9 ||
        endsInside(items.filter(i=>!removed.has(i.id)),probe,dpi,readAbsoluteElevation))
      throw new Error("Scegli uno spazio libero entro 9 m.");
    if (JSON.stringify(arrival)!==JSON.stringify(guard(arrivalTargets(items,sourceId,item,{dpi,scale}))))
      throw new Error("Bersagli dello spirito cambiati. Riprova.");
    prepared.push({type:"wildfire:create",item,floorId,referenceId:sourceId});
  }
  return prepared;
}
