import { ID } from "./constants.js";

export const COMPANION="ranger-signore-delle-bestie-compagno-del-ranger";

export function withCompanionRules(feature) {
  if (feature.id!==COMPANION) return feature;
  return {...feature,activation:{primary:"scelta"},effectPlan:{...feature.effectPlan,
    detail:"Scegli una bestia fino a taglia Media e GS 1/4. Se muore, dopo 8 ore di legame con una bestia non ostile puoi sostituirla. Nel terreno prescelto, da solo con la bestia, puoi muoverti furtivamente a passo normale."}};
}

export function companionOf(meta) {
  const pills=Array.isArray(meta?.conditions)?meta.conditions:meta?.conditions?.instances;
  return Array.isArray(pills) ? pills.find(c=>c?.active!==false && c?.effectId===COMPANION) : null;
}

// Only the saving throws printed in the monster block. Without a monster profile
// use the same proficiency threshold as the party overview, never a fallback ability.
export function companionSave(meta,key,save) {
  const bonus=companionOf(meta)?.mechanics?.companion?.bonus;
  const card=meta?.initiativeCard;
  const mod=card?.abilityModifiers?.[key];
  if (!bonus || !Number.isFinite(save) || !Number.isFinite(card?.savingThrows?.[key])) return save;
  return (Number.isFinite(mod)?card.savingThrows[key]-mod>=2:!!card.monster) ? save+bonus : save;
}

// A single roll, including attacks made as reactions. The shared block stays unchanged.
export function companionStrike(attack,item) {
  if (!attack || attack.save || attack.area || attack.source || attack.cantrip || attack.spell || attack.mode) return attack;
  const stats=companionOf(item?.metadata?.[ID+"/meta"])?.mechanics?.companion;
  if (!stats?.bonus || !attack.components?.length || attack.companionBonus) return attack;
  return {...attack,companionBonus:stats.bonus,
    ...(Number.isInteger(attack.attackBonus)?{attackBonus:attack.attackBonus+stats.bonus}:{}),
    ...(stats.level>=7?{magical:true,companionMagic:true}:{})};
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
  const bonus=companionOf(meta)?.mechanics?.companion?.bonus;
  const skills=view?.header?.find(row=>row.label==="Skills")?.text;
  if (!bonus || !skills) return "";
  return skills.split(",").flatMap(entry=>{
    const match=entry.trim().match(/^(.+?)\s+([+−-]?\d+)$/u);
    if (!match) return [];
    const score=Number(match[2].replace("−","-"))+bonus;
    return [match[1]+" "+(score>=0?"+":"")+score];
  }).join(", ");
}
