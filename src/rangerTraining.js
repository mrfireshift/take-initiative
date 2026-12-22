import { DEFT, DRUIDIC_WARRIOR, druidicChoices } from "./rangerOptions.js";
import { CREATURE_TYPES, creatureTypeOf } from "./transformationFormsCore.js";

import { abilityModifier } from "./abilityModifiersCore.js";

export const GLAMOUR="ranger-viandante-fatato-fascino-ultraterreno";
export const feySkills={inganno:"Inganno",intrattenere:"Intrattenere",persuasione:"Persuasione"};
export const UA_FAVORED="ranger-revised-nemico-prescelto";
export const UA_GREATER=UA_FAVORED+"-migliorato";
export const revisedTypes=[
  ["beast","fey","humanoid","monstrosity","undead"],
  ["aberration","celestial","construct","dragon","elemental","fiend","giant"],
];

export const FAVORED="ranger-nemico-prescelto";
export const NATURAL="ranger-esploratore-nato";
export const terrains={arctic:"Artico",coast:"Costa",desert:"Deserto",forest:"Foresta",
  grassland:"Prateria",mountain:"Montagna",swamp:"Palude",underdark:"Sottosuolo"};
export const enemyLevels=[1,6,14],terrainLevels=[1,6,10];
const clean=s=>typeof s==="string"?s.trim().slice(0,64):"";
const normalize=s=>clean(s).toLocaleLowerCase("it");
const three=value=>Array.isArray(value)?value.slice(0,3):[];

// Keep slot positions, including unfinished choices and higher levels temporarily out of reach.
export function sanitizeRangerTraining(value) {
  // Slots are deliberately independent of PHB enemies, including after a class change.
  const revised=revisedTypes.map((types,i)=>{
    const row=value?.revised?.[i],language=clean(row?.language);
    const type=types.includes(row?.type)?row.type:"";
    return type || language?{type,...(language?{language}:{})}:null;
  });
  const regions=three(value?.terrains).map(id=>typeof id==="string" && Object.hasOwn(terrains,id)?id:"");
  const enemies=three(value?.enemies).map(e=>{
    if (typeof e?.type!=="string" || !Object.hasOwn(CREATURE_TYPES,e.type)) return null;
    const language=clean(e.language);
    return {type:e.type,...(language?{language}:{}),
      ...(e.type==="humanoid"?{first:clean(e.first),second:clean(e.second)}:{})};
  });
  const languages=three(value?.languages).slice(0,2).map(clean);
  const cantrips=druidicChoices(value);
  const feySkill=typeof value?.feySkill==="string" && Object.hasOwn(feySkills,value.feySkill)?value.feySkill:"";
  return {...(revised.some(Boolean)?{revised}:{}),...(feySkill?{feySkill}:{}),...(cantrips.length?{cantrips}:{}),...(languages.some(Boolean)?{languages}:{}),...(regions.some(Boolean)?{terrains:regions}:{}),...(enemies.some(Boolean)?{enemies}:{})};
}

export function revisedTraining(card,features,saved=sanitizeRangerTraining(card?.rangerTraining)) {
  const level=card?.characterBuild?.find?.(c=>c.classId==="ranger-revised")?.level;
  if (!level) return;
  const enabled=[UA_FAVORED,UA_GREATER].map((id,i)=>level>=(i?6:1) && features.some(f=>f.id===id));
  if (!enabled.some(Boolean)) return;
  const slots=enabled.map((on,i)=>on?saved.revised?.[i]:null);
  const enemies=slots.filter(e=>e?.type);
  return {enabled,enemies,greater:slots[1]?.type || "",bonus:enabled[1]?4:2};
}

export function rangerTrainingView(card,features,{tableChoices=true}={}) {
  const level=card?.characterBuild?.find?.(c=>c?.classId==="ranger")?.level || 0;
  const count=(id,levels)=>level && features.some(f=>f.id===id)?levels.filter(n=>level>=n).length:0;
  const enemyCount=count(FAVORED,enemyLevels),terrainCount=count(NATURAL,terrainLevels);
  const saved=sanitizeRangerTraining(card?.rangerTraining);
  const regions=[...new Set((saved.terrains||[]).slice(0,terrainCount).filter(Boolean))];
  const seen=new Set(),enemies=[],warnings=[];
  for (const e of (saved.enemies||[]).slice(0,enemyCount)) {
    if (!e) continue;
    const ids=e.type==="humanoid"?[e.first,e.second].map(normalize).map(name=>name?"humanoid:"+name:""):[e.type];
    if (new Set(ids).size<ids.length || ids.some(id=>!id || seen.has(id))) continue;
    for (const id of ids) seen.add(id);
    enemies.push(e);
  }
  if (enemyCount>enemies.length) warnings.push("Nemico Prescelto · scegli tipi distinti o due stirpi umanoidi diverse per scelta.");
  if (terrainCount>regions.length) warnings.push("Esploratore Nato · scegli "+terrainCount+" ambienti distinti.");
  const explorer=level>0 && features.some(f=>f.id===DEFT);
  const languages=explorer?(saved.languages || []).filter(Boolean):[];
  if (tableChoices && explorer && new Set(languages.map(normalize)).size<2) warnings.push("Esploratore Esperto · scegli due lingue diverse.");
  const druidic=features.some(f=>f.id===DRUIDIC_WARRIOR);
  if (druidic && saved.cantrips?.length!==2) warnings.push("Guerriero Druidico · scegli due trucchetti diversi.");
  const glamour=features.some(f=>f.id===GLAMOUR);
  const wis=abilityModifier(card?.abilityModifiers,"wis");
  if (tableChoices && glamour && !saved.feySkill) warnings.push("Fascino Ultraterreno · scegli una competenza.");
  if (tableChoices && glamour && wis===null) warnings.push("Fascino Ultraterreno · indica la Saggezza.");
  const revised=revisedTraining(card,features,saved);
  if (revised) {
    if (revised.enemies.length<revised.enabled.filter(Boolean).length) warnings.push("Nemico Prescelto UA · completa i tipi di nemico.");
    if (tableChoices && revised.enemies.some(e=>!e.language)) warnings.push("Indica una lingua a scelta per ogni nemico UA.");
  }
  const explorerUA=features.some(f=>f.id==="ranger-revised-esploratore-nato");
  return {...(explorerUA?{explorerUA}:{}),...(revised?{revised}:{}),enemyCount,terrainCount,enemies,terrains:regions,warnings,
    ...(glamour?{glamour:{skill:saved.feySkill,bonus:wis===null?null:Math.max(1,wis)}}:{}),...(druidic?{cantrips:saved.cantrips || []}:{}),...(explorer?{languages}:{})};
}

export function enemyLabel(e) {
  return e.type==="humanoid"?e.first+" e "+e.second:CREATURE_TYPES[e.type];
}

// null means that the table needs to identify the creature, including untranslated ancestry labels.
export function enemyMatch(data,meta) {
  const raw=meta?.creatureType || meta?.creatureTypeName || meta?.creatureTypeLabel || meta?.initiativeCard?.monster?.type;
  const {type}=creatureTypeOf(raw);
  if (!type || !Object.hasOwn(CREATURE_TYPES,type)) return null;
  const same=data.enemies.filter(e=>e.type===type);
  if (!same.length) return data.enemyCount>data.enemies.length?null:false;
  if (type!=="humanoid") return true;
  const tags=typeof raw==="string"?raw.match(/\(([^()]*)\)/u)?.[1]?.split(","):raw?.tags;
  if (!Array.isArray(tags)) return null;
  return same.some(e=>[e.first,e.second].some(s=>tags.some(t=>normalize(t)===normalize(s)))) || null;
}
