import { invincibleConqueror } from "./paladinConquest.js";
import { ID } from "./constants.js";
import { abilityModifier, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";
import { quickHPStateOf } from "./quickHpCore.js";
import { activeTransformation } from "./transformationFormsCore.js";
import { INDOMITABLE } from "./classProgression.js";
import { getEnabledClassFeatures, getClassFeatureResourcePool, classFeatureResourceStatus } from "./classFeatureCatalog.js";

const CHAMPION="guerriero-campione-";
const metaOf=item=>item?.metadata?.[ID+"/meta"] || {};
function activeConditions(meta) {
  const values=meta.conditions?.instances ?? meta.conditions;
  return Array.isArray(values) ? values.filter(c=>c && c.active!==false) : [];
}

export function weaponCritical(item,attack,target) {
  const cursed=item?.id && activeConditions(metaOf(target)).some(c=>
    c.sourceId===item.id && c.condition==="Maledizione della Lama del Sortilegio");
  const conqueror=attack?.range==="melee" && !attack.spellAttack && !attack.spell && !attack.cantrip
    && !attack.save && !attack.mode && (!attack.source || attack.source==="weapon") && invincibleConqueror(item);
  const minimum=cursed || conqueror ? 19 : 20;
  const card=metaOf(item).initiativeCard;
  if (!attack || attack.spell || attack.cantrip || attack.source || attack.save || attack.mode ||
      !card?.characterBuild?.some(c=>c.subclassId==="guerriero-campione")) return minimum;
  const features=getEnabledClassFeatures(card);
  if (features.some(f=>f.id===CHAMPION+"critico-superiore")) return 18;
  return features.some(f=>f.id===CHAMPION+"critico-migliorato") ? 19 : minimum;
}

export function physicalChecks(card,features=getEnabledClassFeatures(card)) {
  const athlete=features.some(f=>f.id===CHAMPION+"atleta-straordinario");
  const jack=features.some(f=>f.id==="bardo-factotum");
  const proficiency=proficiencyBonusForLevel(totalCharacterLevel(card.characterBuild));
  if ((!athlete && !jack) || proficiency===null) return null;
  const str=abilityModifier(card.abilityModifiers,"str");
  const bonus=athlete?Math.ceil(proficiency/2):Math.floor(proficiency/2);
  const checks=Object.fromEntries(["str","dex","con","int","wis","cha"].map((key,i)=>{
    const modifier=abilityModifier(card.abilityModifiers,key);
    return [key, modifier===null || (i>=3 && !jack) ? null : modifier+(i<3?bonus:Math.floor(proficiency/2))];
  }));
  return {...checks,bonus,jack,jumpMeters:athlete && str!==null ? str*3/10 : null};
}

// Only forward boundaries identified by the tracker. Apply successive starts to the new HP, then write once.
export function survivorUpdates(items,boundaries,targetIds) {
  const seen=new Set(), updates=new Map();
  const byId=new Map(items.map(item=>[item.id,item]));
  for (const boundary of boundaries) {
    const {actorId,turnKey,phase}=boundary || {};
    if (phase!=="start" || !turnKey || seen.has(turnKey) || !targetIds.includes(actorId)) continue;
    seen.add(turnKey);
    const item=byId.get(actorId), meta=metaOf(item), card=meta.initiativeCard;
    if (item?.layer!=="CHARACTER" || item.attachedTo || !Array.isArray(card?.characterBuild) ||
        !card.characterBuild.some(c=>c?.subclassId==="guerriero-campione" && c.level>=18)) continue;
    const previous=updates.get(actorId);
    const {hp,hpMax,tempHp}=previous || quickHPStateOf(meta);
    if (!hp || hp*2>hpMax || activeTransformation(meta) ||
        activeConditions(meta).some(c=>Array.isArray(c.summaryParts) && c.summaryParts.some(p=>p?.id==="no-healing"))) continue;
    if (!getEnabledClassFeatures(card).some(f=>f.id===CHAMPION+"sopravvissuto")) continue;
    const con=abilityModifier(card.abilityModifiers,"con");
    if (con===null || 5+con<=0) continue;
    const next=Math.min(hpMax,hp+5+con);
    updates.set(actorId,{itemId:actorId,hp:next,hpMax,tempHp,hpIntent:{mode:"heal",
      amount:(previous?.hpIntent.amount || 0)+next-hp,eventId:"sopravvissuto-"+turnKey}});
  }
  return [...updates.values()];
}

export function indomitableSpend(item) {
  const {initiativeCard:card,classFeatureState} = item?.metadata?.[ID+"/meta"] || {};
  const feature = card && getEnabledClassFeatures(card).find(f=>f.id===INDOMITABLE);
  if (!feature || !classFeatureResourceStatus(feature,card,classFeatureState).ready) return null;
  return {type:"class-feature:adjust-resource",sourceId:item.id,operationId:INDOMITABLE+"-"+item.id,
    pool:getClassFeatureResourcePool(feature.resourceCosts[0].poolId),characterBuild:card.characterBuild,
    adjustment:{delta:-1},requireAvailable:true};
}
