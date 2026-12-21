import { abilityModifier, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";

export const KNOWLEDGE="barbaro-primal-knowledge";
export const POUNCE="barbaro-instinctive-pounce";
const optional={
  classId:"barbaro",subclassId:"",defaultEnabled:false,source:"tasha",
  sourceLabel:"Calderone Omnicomprensivo di Tasha · opzionale",
  trackingMode:"instant",targetMode:"self",activation:{primary:"passiva"},automationLevel:"assistita",
  runtimeSupport:{status:"not-automated",adapter:null,reason:"adapter-not-implemented"},
  resourceCosts:[],collection:"privilegi",minimumLevel:3,
};
const skills=[
  ["addestrare","Addestrare Animali","wis"],["atletica","Atletica","str"],
  ["intimidire","Intimidire","cha"],["natura","Natura","int"],
  ["percezione","Percezione","wis"],["sopravvivenza","Sopravvivenza","wis"],
].map(([key,name,ability])=>({...optional,id:KNOWLEDGE+"-"+key,name,ability,parentFeatureId:KNOWLEDGE,
  collection:"opzioni",description:"Competenza in "+name+". Scegli un’abilità che non possiedi già."}));

export const optionalBarbarianFeatures=[
  {...optional,id:KNOWLEDGE,name:"Conoscenza Primordiale",
    description:"Scegli una competenza dal 3° livello da Barbaro e una seconda dal 10°. Verifica al tavolo le competenze già possedute."},
  ...skills,
  {...optional,id:POUNCE,name:"Balzo Istintivo",minimumLevel:7,activation:{primary:"ingresso_in_ira"},
    description:"Quando entri in Ira puoi muoverti subito fino a metà velocità come parte della stessa azione bonus. Il contatore del turno include questo movimento."},
];

export function primalSkillIds(card) {
  const level=card?.characterBuild?.find(c=>c.classId==="barbaro")?.level;
  const ids=card?.enabledClassFeatureIds;
  if (!card?.classFeaturesConfigured || !ids?.includes(KNOWLEDGE) || !(level>=3)) return [];
  return skills.filter(s=>ids.includes(s.id)).slice(0,level>=10?2:1).map(s=>s.id);
}

export function primalSkills(card) {
  return primalSkillIds(card).map(id=>{
    const {name,ability}=skills.find(s=>s.id===id);
    const mod=abilityModifier(card.abilityModifiers,ability);
    const bonus=mod===null?null:mod+proficiencyBonusForLevel(totalCharacterLevel(card.characterBuild));
    return {id,name,bonus,passive:id===KNOWLEDGE+"-percezione" && bonus!==null ? 10+bonus : null,
      label:name+" "+(bonus===null?"(competente)":(bonus>=0?"+":"")+bonus)};
  });
}
