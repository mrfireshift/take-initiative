import { animalStats } from "./revisedBond.js";
import { actorProfileIdFromItem, isActorIdentityCandidate } from "./actorIdentityCore.js";
import { ID } from "./constants.js";

import { COMPANION, companionOf, companionFeature } from "./rangerCompanionLink.js";
export { COMPANION, companionOf };

const subclass="ranger-signore-delle-bestie-";
export const TRAINING=subclass+"addestramento-straordinario";
export const FURY=subclass+"furia-bestiale";

export function companionDodge(pill,remaining=1) {
  return {id:pill.id+":dodge",type:"class-feature",condition:"Schivata",
    targetId:pill.targetId,sourceId:pill.sourceId,sourceName:pill.sourceName,parentEffectId:pill.parentEffectId,
    active:false,activation:{mode:"turn-end",actor:"source",actorId:pill.sourceId,remaining},
    effectDetail:"Compagno del Ranger · Schivata in assenza di ordini."};
}

export function withCompanionRules(feature) {
  if (feature.id!==COMPANION) return feature;
  return {...feature,activation:{primary:"scelta"},effectPlan:{...feature.effectPlan,
    detail:"Scegli una bestia fino a taglia Media e GS 1/4. Se muore, dopo 8 ore di legame con una bestia non ostile puoi sostituirla. Nel terreno prescelto, da solo con la bestia, puoi muoverti furtivamente a passo normale."}};
}

// Only the saving throws printed in the monster block. Without a monster profile
// use the same proficiency threshold as the party overview, never a fallback ability.
export function companionSave(meta,key,save) {
  const stats=companionOf(meta)?.mechanics?.companion;
  if (stats?.form) return save; // Primal saves already include proficiency on the generated card.
  const bonus=stats?.bonus;
  const card=meta?.initiativeCard;
  const mod=card?.abilityModifiers?.[key];
  const ua=animalStats(meta);
  if (ua && Number.isFinite(mod)) return mod+ua.bonus+(ua.change[key]||0);
  if (!bonus || !Number.isFinite(save) || !Number.isFinite(card?.savingThrows?.[key])) return save;
  return (Number.isFinite(mod)?card.savingThrows[key]-mod>=2:!!card.monster) ? save+bonus : save;
}

// A single roll, including attacks made as reactions. The shared block stays unchanged.
export function companionStrike(attack,item) {
  if (!attack || attack.save || attack.area || attack.source || attack.cantrip || attack.spell || attack.mode) return attack;
  const ua=animalStats(item?.metadata?.[ID+"/meta"]);
  if (ua && !attack.spellAttack && !attack.companionBonus && attack.components?.length)
    return {...attack,companionBonus:ua.damage,uaDelta:ua.attackDelta,
      ...(Number.isInteger(attack.attackBonus)?{attackBonus:attack.attackBonus+ua.attackDelta}:{})};
  const stats=companionOf(item?.metadata?.[ID+"/meta"])?.mechanics?.companion;
  if (!stats?.bonus || !attack.components?.length || attack.companionBonus) return attack;
  if (stats.form && !attack.id?.startsWith("primal-"+stats.form+"-")) return attack;
  return {...attack,companionBonus:stats.bonus,
    ...(stats.form==="sea"?{onHit:{...attack.onHit,grapple:{escapeDC:stats.dc,bindingStrike:true}}}:{}),
    ...(!stats.form && Number.isInteger(attack.attackBonus)?{attackBonus:attack.attackBonus+stats.bonus}:{}),
    ...(stats.magical?{magical:true,companionMagic:true}:{})};
}

// The full stat block remains in the GM’s browser. Only the derived mechanics
// of the bond travel with the condition.
export async function companionView(item,api) {
  const meta=item?.metadata?.[ID+"/meta"];
  const monster=meta?.initiativeCard?.monster;
  if (!monster?.ref || await api.player.getRole()!=="GM") return null;
  const {monsterStatblockTextRef}=await import("./monsterStatblockTextCore.js");
  const ref=monsterStatblockTextRef({isGM:true,attitude:meta.attitude,card:meta.initiativeCard});
  if (!ref) return null;
  const {createMonsterStatblockTextLoader}=await import("./monsterStatblockTextLoader.js");
  return createMonsterStatblockTextLoader().view(ref,{itemId:meta.assetMonster?item.id:"",
    fromArchive:monster.source==="5etools",revision:JSON.stringify(monster)}).catch(()=>null);
}

export function companionChecks(view,meta) {
  const {bonus,form}=companionOf(meta)?.mechanics?.companion || {};
  if (form) return "Legame Primordiale · +"+bonus+" alle prove di caratteristica. Già incluso nei TS.";
  const skills=view?.header?.find(row=>row.label==="Skills")?.text;
  const ua=animalStats(meta);
  if (ua) return "Competenze UA · "+ua.config.trained.join(", ")+". Altre abilità già competenti · correggi i valori stampati di "+(ua.bonus-ua.config.base)+".";
  if (!bonus || !skills) return "";
  return skills.split(",").flatMap(entry=>{
    const match=entry.trim().match(/^(.+?)\s+([+−-]?\d+)$/u);
    if (!match) return [];
    const score=Number(match[2].replace("−","-"))+bonus;
    return [match[1]+" "+(score>=0?"+":"")+score];
  }).join(", ");
}

export function companionIdentity(beast,key) {
  return {key,name:String(beast.name||"Bestia").slice(0,120),
    actorProfileId:isActorIdentityCandidate(beast)?actorProfileIdFromItem(beast):""};
}


// Includes the off-initiative beast and any duplicate identity that would prevent a safe recall.
export function companionSceneItems(items,owner) {
  const saved=owner.rangerCompanion;
  const ids=new Set(owner.classFeatureState?.instances?.filter(i=>companionFeature(i.featureId)).flatMap(i=>i.targetIds) || []);
  if (!saved?.key && !ids.size) return [];
  return items.filter(item=>{
    const data=item.metadata?.[ID+"/meta"];
    return ids.has(item.id) || saved?.key && data && (data.rangerCompanion?.key===saved.key ||
      companionOf(data)?.mechanics?.companion?.key===saved.key ||
      saved.actorProfileId && actorProfileIdFromItem(item)===saved.actorProfileId);
  });
}

// A copied bond or an individual recurring character, never a stat block or a name.
export function rememberedBeast(items,ranger) {
  const meta=i=>i.metadata?.[ID+"/meta"];
  const saved=meta(ranger)?.rangerCompanion;
  if (!saved?.key || items.some(i=>i.id!==ranger.id && meta(i)?.rangerCompanion?.key===saved.key)) return null;
  const matches=items.filter(i=>i.id!==ranger.id && meta(i) && !i.attachedTo && i.layer==="CHARACTER" &&
    (companionOf(meta(i))?.mechanics?.companion?.key===saved.key ||
      saved.actorProfileId && isActorIdentityCandidate(i) && actorProfileIdFromItem(i)===saved.actorProfileId));
  if (matches.length!==1) return null;
  const previous=companionOf(meta(matches[0]));
  if (previous && (previous.mechanics?.companion?.key!==saved.key ||
    previous.sourceId!==ranger.id && items.some(i=>i.id===previous.sourceId))) return null;
  return matches[0];
}
