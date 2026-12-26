import { abilityModifier, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { reactionDistanceFunction } from "./reactionSceneContext.js";
import { ID } from "./constants.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { ANIMATE_ITEM, DANCING_DODGE, dancingSource } from "./bardOptions.js";
import { activeTransformation, transformationPillParts } from "./transformationFormsCore.js";

const meta=item=>item?.metadata?.[ID+"/meta"];
const unable=item=>hasEffectiveCondition(meta(item)?.conditions?.instances ?? meta(item)?.conditions ?? [],"Incapacitato");

const dance=ANIMATE_ITEM+"-danza";
const pills=item=>meta(item)?.conditions?.instances ?? meta(item)?.conditions ?? [];

// The offer belongs to the opening of this turn, even if the creatures move afterwards.
export async function danceAtStart(items,start,grid) {
  const target=items.find(i=>i.id===start?.actorId);
  if (!target?.position || start?.phase!=="start" || !start.turnKey) return null;
  const dancers=items.filter(i=>i.position && dancingSource(meta(i)) && !unable(i));
  if (!dancers.length || !grid?.getDpi || !grid.getScale) return null;
  const [dpi,scale]=await Promise.all([grid.getDpi(),grid.getScale()]).catch(()=>[]);
  if (!(dpi>0 && scale?.parsed?.multiplier>0)) return null;
  const distance=reactionDistanceFunction({dpi,scale});
  const ids=dancers.filter(i=>i.id===target.id || (distance(i,target) ?? Infinity)<=3).map(i=>i.id);
  return ids.length?{ids,actorId:target.id,turnKey:start.turnKey}:null;
}

export function danceChoice(items,turn,instanceId) {
  const key=currentInitiativeTurnKey(turn);
  if (!key) return null;
  for (const object of items) {
    if (!dancingSource(meta(object))) continue;
    const link=pills(object).find(c=>c.effectId===ANIMATE_ITEM && c.parentEffectId===instanceId && c.active!==false);
    const offer=link?.mechanics?.dance;
    if (offer?.turnKey!==key || unable(object)) continue;
    const target=items.find(i=>i.id===offer.actorId);
    if (!target || (Array.isArray(pills(target)) && pills(target).some(c=>c.active!==false && c.effectId===dance))) return null;
    return {target,object,key,sourceId:link.sourceId};
  }
  return null;
}

export function danceOperation({target,object,key},meters) {
  if (![3,-3].includes(meters)) throw new Error("Scegli +3 m o −3 m.");
  return {type:"condition:add",targetIds:[target.id],conditionName:"Danza",
    instanceIds:{[target.id]:"dance-speed:"+key},options:{type:"automatic",manualRemoval:true,
      effectId:dance,sourceId:object.id,sourceName:object.name,
      mechanics:{movement:{addMeters:meters,appliesTo:["walk"],label:"Danza"},magical:true},
      effectDetail:"Velocità a piedi "+(meters>0?"+3":"−3")+" m fino alla fine del turno.",
      expiry:{mode:"turn-end",actor:"target",actorId:target.id,remaining:1}}};
}

export function dancingDodgeAtStart(items,start) {
  if (start?.phase!=="start" || !start.turnKey) return null;
  const object=items.find(i=>i.id===start.actorId);
  const owner=dancingSource(meta(object));
  if (!owner || unable(object)) return null;
  const bard=items.find(i=>i.id===owner);
  if (!bard || unable(bard)) return null;
  const order=meta(bard)?.pcAttackState?.monkTurn;
  if (order?.bonus==="dance" && order.turnKey?.split(":")[0]===start.turnKey.split(":")[0]
      && order.turnKey.split(":").slice(2).join(":")===owner) return null;
  return {type:"condition:add",targetIds:[object.id],conditionName:"Schivata",
    instanceIds:{[object.id]:"dance:"+start.turnKey},options:{type:"automatic",manualRemoval:true,
      effectId:DANCING_DODGE,sourceId:object.id,sourceName:object.name,
      effectDetail:"Oggetto Danzante senza ordini.",
      expiry:{mode:"turn-start",actor:"target",actorId:object.id,remaining:1}}};
}

// Keep the token, its appearance and its card. The existing form restores the object's own HP on exit.
export function animateObject(pill,profile,data) {
  const shape=activeTransformation(data);
  if (!pill || data?.initiativeCard?.bossActionBinding || data?.initiativeCard?.monster ||
      (shape && shape.instance.effectId!==ANIMATE_ITEM))
    throw new Error("Scegli una pedina libera per l’oggetto da animare.");
  const build=profile.characterBuild;
  const level=build.find(row=>row.classId==="bardo").level;
  const bonus=proficiencyBonusForLevel(totalCharacterLevel(build));
  const cha=abilityModifier(profile.abilityModifiers,"cha");
  const attackBonus=build.length===1 && Number.isInteger(profile.spellAttackBonus)?profile.spellAttackBonus
    :cha===null?null:cha+bonus+(profile.otherBonuses?.spellAttackBonus || 0);
  const form={
    name:"Oggetto Danzante",type:"construct",hitPoints:{average:10+5*level},armorClass:16,
    abilities:{str:18,dex:14,con:16,int:4,wis:10,cha:6},speeds:{walk:9,fly:9},hover:true,
    conditionImmunities:["Affascinato","Spaventato","Avvelenato","Indebolimento"],
    damageDefenses:{immunities:["poison","psychic"]},passivePerception:10,
    notes:"Scurovisione 18 m. Forma immutabile. Colpisce un bersaglio visibile entro 1,5 m.",
    actions:[{id:"slam",label:"Schianto di Forza",kind:"attack",range:"melee",attackBonus,
      components:[{id:"force",type:"force",formula:"1d10+"+bonus}]}]
  };
  const {mechanics}=transformationPillParts({form,label:"Creazione Animata",
    template:{kind:"monster-form",keepsMind:false,keepsFeatures:false,canCast:false}});
  pill.mechanics={...pill.mechanics,...mechanics,conditionImmunities:form.conditionImmunities};
}
