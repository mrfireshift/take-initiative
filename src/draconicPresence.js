import { classSpellDC } from "./abilityModifiersCore.js";
import { ID } from "./constants.js";
import { DRAGON_PRESENCE } from "./sorcererOptions.js";

const key=ID+"/meta";
const immunity=DRAGON_PRESENCE+":immune";
const influence=DRAGON_PRESENCE+":influence";
function effects(item) {
  const conditions=item?.metadata?.[key]?.conditions;
  return Array.isArray(conditions) ? conditions : conditions?.instances || [];
}
export function immuneToPresence(item,sourceId) {
  return effects(item).some(c=>c.active!==false && c.effectId===immunity && c.sourceId===sourceId);
}
export function presenceSave(trigger,aura,source) {
  const condition=aura.activation.choiceId==="venerazione" ? "Affascinato" : "Spaventato";
  const dc=classSpellDC(source?.metadata?.[key]?.initiativeCard,"cha");
  return {...trigger,resolution:"manual-save",ability:"wis",...(dc?{dc}:{}),
    failureEffect:condition+" fino alla fine dell’aura",
    failureCondition:{condition,options:{type:"spell",effectId:influence,displayLabel:condition+" · Presenza Draconica",
      expiry:{mode:"manual"},manualRemoval:true,effectDetail:"Fino alla fine della Presenza Draconica, anche fuori dall’aura."}},
    success:{actions:[{kind:"condition",action:"apply",name:"Immunità a Presenza Draconica",options:{
      type:"automatic",effectId:immunity,sourceId:aura.sourceId,sourceName:source?.name,
      manualRemoval:true,expiry:{mode:"manual"},effectDetail:"Immune per 24 ore di gioco alla Presenza Draconica di "+(source?.name || "questo Stregone")+"."}}]}};
}
export function presenceActive(source,instanceId) {
  const meta=source?.metadata?.[key];
  return meta?.classFeatureState?.instances?.some(c=>c.instanceId===instanceId && c.featureId===DRAGON_PRESENCE)
    && Object.values(meta[ID+"/concentration"] || {}).some(c=>c.instanceId===instanceId);
}
export function affectedByPresence(item,instanceId) {
  return effects(item).some(c=>c.active!==false && c.effectId===influence && c.parentEffectId===instanceId);
}
