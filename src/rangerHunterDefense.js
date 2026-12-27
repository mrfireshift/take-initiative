import { hearsCountercharm, countercharmNote } from "./bardSongs.js";
import { HUNTER, UA_HUNTER, hunterId } from "./rangerHunterIds.js";
import { ID } from "./constants.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { classSpellDC } from "./abilityModifiersCore.js";

const key=ID+"/meta";
const STEEL=HUNTER+"-tattiche-difensive-volonta-di-acciaio";
const ESCAPE=HUNTER+"-tattiche-difensive-sfuggire-all-orda";
const hasTactic=(card,id)=>!!card?.characterBuild?.some?.(c=>[HUNTER,UA_HUNTER].includes(c.subclassId) && c.level>=7)
  && getEnabledClassFeatures(card).some(f=>f.id===hunterId(card,id));
export const escapeHorde=item=>hasTactic(item?.metadata?.[key]?.initiativeCard,ESCAPE);
export const steelWill=meta=>hasTactic(meta?.initiativeCard,STEEL);
export const steelNote="Volontà di Acciaio · vantaggio al TS contro Spaventato.";

export function rangerSpellDC(profile) {
  return classSpellDC(profile,"wis");
}
export const TWIST="ranger-viandante-fatato-scambio-seducente";
export function beguiling(meta) {
  const card=meta?.initiativeCard;
  return !!card?.characterBuild?.some?.(c=>c.subclassId==="ranger-viandante-fatato" && c.level>=7) &&
    getEnabledClassFeatures(card).some(f=>f.id===TWIST);
}
export function psychicDefenses(meta) {
  const card=meta?.initiativeCard;
  return !!card?.characterBuild?.some?.(c=>c.subclassId==="stregone-mente-aberrante" && c.level>=6) &&
    getEnabledClassFeatures(card).some(f=>f.id==="stregone-mente-aberrante-difese-psichiche");
}
const psychicNote="Difese Psichiche · vantaggio al TS.";
const twistNote="Scambio Seducente · vantaggio al TS contro Affascinato o Spaventato.";
export function fearHint(item,effect) {
  const conditions=Array.isArray(effect)?effect.map(e=>e.condition):[effect?.condition,...(effect?.also || [])];
  if (conditions.some(c=>c==="Affascinato" || c==="Spaventato") && psychicDefenses(item?.metadata?.[key])) return psychicNote;
  if (conditions.some(c=>c==="Affascinato" || c==="Spaventato") && beguiling(item?.metadata?.[key])) return twistNote;
  if (conditions.some(c=>c==="Affascinato" || c==="Spaventato") && hearsCountercharm(item?.metadata?.[key])) return countercharmNote;
  return conditions.includes("Spaventato") && steelWill(item?.metadata?.[key]) ? steelNote : "";
}
export function fearSpellHint(id) {
  if (["fear","weird","xanathar-incuti-paura","xanathar-drago-illusorio","phantasmal-killer","phb2014-punizione-collerica"].includes(id)) return steelNote;
  return ["antipathy-sympathy","eyebite","symbol"].includes(id) ? "Solo se l’effetto spaventa. "+steelNote : "";
}
export function beguilingSpellHint(id) {
  if (["charm-person","xanathar-charme-sui-mostri","hypnotic-pattern","dominate-person","dominate-beast",
    "dominate-monster","animal-friendship","modify-memory","geas","phb2014-corona-di-follia"].includes(id)) return twistNote;
  return fearSpellHint(id).replace(steelNote,twistNote);
}
export function psychicSpellHint(id) {
  return beguilingSpellHint(id).replace(twistNote,psychicNote);
}
export function countercharmSpellHint(id) {
  return beguilingSpellHint(id).replace(twistNote,countercharmNote);
}
const defense=HUNTER+"-tattiche-difensive-difesa-dal-multiattacco";

export function hunterDefenseAgainst(meta,attackerId) {
  const conditions=meta?.conditions?.instances ?? meta?.conditions;
  return !!attackerId && Array.isArray(conditions) && conditions.some(p=>p?.active!==false &&
    p?.mechanics?.hunterDefense===attackerId);
}

export function hunterDefenseNote(source,target) {
  return hunterDefenseAgainst(target?.metadata?.[key],source?.id)?"Difesa dal Multiattacco · CA +4 contro questo attaccante":"";
}

// The expiry follows the creature whose turn is in progress, even for an off-turn hit.
export function hunterDefenseOperations(source,target,turn,outcome,instanceId) {
  if (!turn?.actorId || !source?.id || !target?.id || source.id===target.id || !["hit","critical"].includes(outcome)) return [];
  const meta=target.metadata?.[key];
  const card=meta?.initiativeCard;
  if (!hasTactic(card,defense) || hunterDefenseAgainst(meta,source.id)) return [];
  const name=source.name || source.id;
  return [{type:"condition:add",targetIds:[target.id],conditionName:"Difesa dal Multiattacco",
    instanceIds:{[target.id]:instanceId+":defense:"+target.id},
    options:{type:"automatic",sourceId:source.id,sourceName:name,manualRemoval:true,appliedAt:turn,
      displayLabel:"CA +4 contro "+name,mechanics:{hunterDefense:source.id},
      expiry:{mode:"turn-end",actor:"source",actorId:turn.actorId,remaining:1}}}];
}
