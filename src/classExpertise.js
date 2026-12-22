import { DEFT } from "./rangerOptions.js";
import { rangerTrainingView } from "./rangerTraining.js";
import { EAR } from "./rogueOptions.js";
import { abilityModifier, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";

export const expertiseSkills=[
  ["acrobazia","Acrobazia","dex"],["addestrare","Addestrare Animali","wis"],["arcano","Arcano","int"],
  ["atletica","Atletica","str"],["furtivita","Furtività","dex"],["indagare","Indagare","int","passiveInvestigation"],
  ["inganno","Inganno","cha"],["intimidire","Intimidire","cha"],["intrattenere","Intrattenere","cha"],
  ["intuizione","Intuizione","wis","passiveInsight"],["medicina","Medicina","wis"],["natura","Natura","int"],
  ["percezione","Percezione","wis","passivePerception"],["persuasione","Persuasione","cha"],
  ["rapidita","Rapidità di Mano","dex"],["religione","Religione","int"],
  ["sopravvivenza","Sopravvivenza","wis"],["storia","Storia","int"],["arnesi","Arnesi da scasso","dex"],
].map(([id,name,ability,field])=>({id,name,ability,field}));
const byId=new Map(expertiseSkills.map(s=>[s.id,s]));
export const WHISPERS="ladro-fantasma-sussurri-dei-morti";
export const scoutTraining="ladro-esploratore-survivalista";
export const expertiseClasses={ladro:"Ladro",bardo:"Bardo",ranger:"Ranger"};

export function sanitizeExpertise(value) {
  const clean={};
  for (const key of Object.keys(expertiseClasses)) {
    if (!Array.isArray(value?.[key])) continue;
    const ids=value[key].filter(id=>byId.has(id) && (key==="ladro" || id!=="arnesi"));
    if (ids.length) clean[key]=[...new Set(ids)].slice(0,key==="ranger"?1:4);
  }
  const skill=value?.whisper?.skill,tool=value?.whisper?.tool;
  if (byId.has(skill)) clean.whisper={skill};
  else if (skill==="tool" && typeof tool==="string" && tool.trim()) clean.whisper={skill,tool:tool.trim().slice(0,64)};
  const intrigue={};
  for (const key of ["language1","language2","game"]) {
    const raw=value?.intrigue?.[key];
    if (typeof raw==="string" && raw.trim()) intrigue[key]=raw.trim().slice(0,64);
  }
  if (Object.keys(intrigue).length) clean.intrigue=intrigue;
  return clean;
}

// The sheet confirms prior proficiency. Choices above a class threshold stay saved but dormant.
export function expertiseView(card,features) {
  const ids=new Set(features.map(f=>f.id));
  const level=key=>ids.has(key+"-maestria") ? card.characterBuild?.find(c=>c.classId===key)?.level || 0 : 0;
  const limits={ladro:level("ladro")>=6?4:level("ladro")>=1?2:0,bardo:level("bardo")>=10?4:level("bardo")>=3?2:0};
  const proficiency=proficiencyBonusForLevel(totalCharacterLevel(card.characterBuild));
  if (ids.has(DEFT)) limits.ranger=1;
  const saved=sanitizeExpertise(card.classExpertise);
  const training=rangerTrainingView(card,features);
  const choices=[],warnings=[];
  const add=(id,source,simple=false)=>{
    const skill=id==="tool"?{id,name:saved.whisper.tool}:byId.get(id);
    const prev=choices.find(r=>r.id===id);
    if (prev) {
      warnings.push(skill.name+" già coperta da "+prev.source+". Scegli un’altra competenza.");
      return;
    }
    const mod=skill.ability?abilityModifier(card.abilityModifiers,skill.ability):null;
    const extra=skill.ability==="cha" && training.glamour?training.glamour.bonus:0;
    const bonus=mod===null || !proficiency || extra===null ? null : mod+(simple?1:2)*proficiency+extra;
    choices.push({...skill,source,bonus,...(simple?{simple:true}:{}),passive:bonus!==null && skill.field?10+bonus:null});
  };
  if (ids.has(scoutTraining)) for (const id of ["natura","sopravvivenza"]) add(id,"Survivalista");
  for (const [key,label] of Object.entries(expertiseClasses)) {
    if (!limits[key]) continue;
    const active=(saved[key]||[]).slice(0,limits[key]);
    if (active.length<limits[key]) warnings.push(label+" · Maestria "+active.length+"/"+limits[key]);
    for (const id of active) add(id,label);
  }
  const fey=training.glamour?.skill;
  if (fey && !choices.some(c=>c.id===fey)) add(fey,"Fascino Ultraterreno",true);
  if (ids.has(WHISPERS)) {
    if (saved.whisper) add(saved.whisper.skill,"Sussurri dei Morti",true);
    else warnings.push("Sussurri dei Morti · scegli una competenza dopo il riposo breve o lungo.");
  }
  return {limits,choices,warnings,proficiency,training,ear:ids.has(EAR),reliable:ids.has("ladro-dote-affidabile")};
}

export function proficientCheck(card,view,{roll,ability,expert,lie=false,terrain="",enemy="",secondRoll=null}) {
  let die=Number(roll);
  const mod=abilityModifier(card.abilityModifiers,ability);
  if (!Number.isInteger(die) || die<1 || die>20 || mod===null || !view.proficiency) return null;
  if (expert && expert!=="none" && !view.choices.some(r=>r.id===expert)) return null;
  if (enemy) {
    const second=Number(secondRoll);
    if (!view.training.revised?.enemies.some(e=>e.type===enemy) || !["wis","int"].includes(ability) || lie ||
        (expert && expert!=="none" && (ability==="wis" ? expert!=="sopravvivenza" :
          !view.choices.some(c=>c.id===expert && c.ability==="int"))) ||
        !Number.isInteger(second) || second<1 || second>20) return null;
    die=Math.max(die,second);
  }
  const minimum=lie && view.ear && ability==="wis" && (!expert || ["none","intuizione"].includes(expert)) ? 8 : 1;
  const used=Math.max(die,view.reliable && expert!=="none"?10:minimum);
  const simple=!expert || view.choices.some(c=>c.id===expert && c.simple);
  const native=["wis","int"].includes(ability) && !["arnesi","tool"].includes(expert) && view.training?.terrains.includes(terrain);
  const extra=ability==="cha" && view.training?.glamour?view.training.glamour.bonus:0;
  if (extra===null) return null;
  const bonus=mod+view.proficiency*(expert==="none"?0:simple && !native?1:2)+extra;
  return {used,bonus,total:used+bonus};
}
