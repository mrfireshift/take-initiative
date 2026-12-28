import OBR, { buildImage } from "@owlbear-rodeo/sdk";
import { monsterTokenImage } from "#platform";
import { ID } from "./constants.js";
import { SHADOW_HOUND } from "./sorcererOptions.js";
import { sanitizeInitiativeCard } from "./initiativeCards.js";
import { projectOnFloor, readAbsoluteElevation, readElevation } from "./distance3d.js";
import { placementFloor } from "./classPlacementFloor.js";
import { reactionDistanceFunction } from "./reactionSceneContext.js";
import { endsInside } from "./ghostTerrain.js";

const key=ID+"/meta",meta=item=>item?.metadata?.[key];
const label="Segugio dei Presagi Nefasti";

function matches(item,pill,targetId) {
  const link=meta(item)?.shadowHound;
  return !!pill?.parentEffectId && item?.id===pill.mechanics?.houndId && item.layer==="CHARACTER" &&
    link?.targetId===targetId && link.sourceId===pill.sourceId && link.instanceId===pill.parentEffectId;
}

export function houndToken(source,profile,target,pill,position,makeImage=buildImage) {
  const level=profile.characterBuild.find(c=>c.classId==="stregone")?.level;
  if (!(level>=6) || !pill?.parentEffectId || !target?.id || target.id===source.id || meta(target)?.hp===0 ||
      ![position?.x,position?.y].every(Number.isFinite)) throw new Error("Scegli una preda e uno spazio libero entro 9 m da lei.");
  const abilityModifiers={str:3,dex:2,con:2,int:-4,wis:1,cha:-2};
  const initiativeCard=sanitizeInitiativeCard({armorClass:14,speed:15,abilityModifiers,savingThrows:{...abilityModifiers},
    passivePerception:13,monster:{source:"manual",tokenSize:"medium",hitPoints:{value:37}},
    quickActions:[{id:"shadow-hound-bite",kind:"attack",label:"Morso",range:"melee",attackBonus:5,reachFeet:5,
      onHit:{save:{ability:"str",dc:13,onFail:{condition:"Prono"}}},
      components:[{type:"piercing",formula:"2d6+3"}]}],
    notes:"Insegue e attacca solo la preda. Udito e olfatto acuti, Tattiche di Branco. Morso · TS Forza CD 13 o Prono. Attraversa creature e oggetti come terreno difficile. Se conclude il turno dentro un oggetto subisce 5 danni da forza."});
  const image=monsterTokenImage(label),id=crypto.randomUUID();
  const data={shadowHound:{sourceId:source.id,targetId:target.id,instanceId:pill.parentEffectId},
    inInitiative:true,initTouched:false,attitude:"ally",creatureType:"mostruosità",hp:37,hpMax:37,tempHp:Math.floor(level/2),initiativeCard,elevation:readElevation(target)};
  pill.mechanics={...pill.mechanics,houndId:id};
  const item=makeImage(image,{dpi:Math.max(image.width,image.height),offset:{x:image.width/2,y:image.height/2}})
    .id(id).name(label).plainText(label).position({x:position.x,y:position.y}).layer("CHARACTER")
    .visible(source.visible!==false).metadata({[key]:data}).build();
  return {type:"hound:create",sourceId:source.id,targetId:target.id,item,floorId:placementFloor(target.id)};
}

// Recheck the link and both distances against the current scene before spending the bonus action.
export async function prepareHounds(plan,descriptors) {
  const items=await OBR.scene.items.getItems(),prepared=[];
  for (const change of plan.changes) {
    if (!change.fields?.conditions) continue;
    for (const old of change.before?.conditions || []) {
      if (old.effectId!==SHADOW_HOUND || !old.mechanics?.houndId) continue;
      if (change.after?.conditions?.some(c=>c.active!==false && c.parentEffectId===old.parentEffectId && c.effectId===SHADOW_HOUND)) continue;
      const item=items.find(i=>i.id===old.mechanics.houndId);
      if (!item) continue;
      if (!matches(item,old,change.id)) throw new Error("Legame del Segugio cambiato.");
      prepared.push({type:"hound:remove",item});
    }
  }
  for (const {sourceId,targetId,item,floorId} of descriptors.filter(d=>d?.type==="hound:create")) {
    const source=items.find(i=>i.id===sourceId),target=items.find(i=>i.id===targetId);
    const change=plan.changes.find(c=>c.id===targetId);
    const pill=change?.after?.conditions?.find(c=>c.effectId===SHADOW_HOUND && c.sourceId===sourceId &&
      c.active!==false && matches(item,c,targetId));
    const owner=plan.changes.find(c=>c.id===sourceId);
    const instance=owner?.afterMetadata?.classFeatureState?.value?.instances?.find(i=>i.instanceId===pill?.parentEffectId);
    if (!source || !target || meta(target)?.hp===0 || !pill || !item?.id || instance?.featureId!==SHADOW_HOUND ||
        instance.sourceId!==sourceId || !instance.targetIds?.includes(targetId) || items.some(i=>i.id===item.id))
      throw new Error("Evocazione del Segugio non più valida.");
    const [dpi,scale]=await Promise.all([OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);
    placementFloor(targetId,floorId);
    const probe=projectOnFloor(item,targetId);
    const distance=reactionDistanceFunction({dpi,scale}),range=distance(source,target),gap=distance(target,probe);
    if (readElevation(item)!==readElevation(target) || !Number.isFinite(range) || range>36 ||
        !Number.isFinite(gap) || gap>9 || endsInside(items,probe,dpi,readAbsoluteElevation))
      throw new Error("Scegli una preda entro 36 m e uno spazio libero entro 9 m da lei.");
    prepared.push({type:"hound:create",item,floorId,referenceId:targetId});
  }
  return prepared;
}
