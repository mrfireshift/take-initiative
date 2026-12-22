import { NIMBUS } from "./paladinAura.js";
import { ID } from "./constants.js";
import { activeTransformation, creatureTypeOf } from "./transformationFormsCore.js";

export const PURITY="paladino-giuramento-di-devozione-purezza-di-spirito";
const protectedTypes=new Set(["aberration","celestial","elemental","fey","fiend","undead"]);
const protectedConditions=new Set(["spaventato","affascinato","posseduto","possessione"]);
const metaOf=item=>item?.metadata?.[ID+"/meta"];

export function hasPurity(card) {
  return Array.isArray(card?.characterBuild) && card.characterBuild.some(row=>row?.classId==="paladino" &&
    row.subclassId==="paladino-giuramento-di-devozione" && row.level>=15) &&
    (!card.classFeaturesConfigured || card.enabledClassFeatureIds?.includes(PURITY)===true);
}

export function wardSource(meta) {
  const type=activeTransformation(meta)?.form.type ||
    creatureTypeOf(meta?.creatureType || meta?.creatureTypeName || meta?.creatureTypeLabel || meta?.initiativeCard?.monster?.type).type;
  return type ? protectedTypes.has(type) : null;
}

function wardName(purity,conditions) {
  if (purity) return "Purezza di Spirito";
  const list=conditions?.instances ?? conditions;
  return Array.isArray(list) && list.some(c=>c?.active!==false && c?.effectId==="protection-from-evil-and-good-ward")
    ? "Protezione dal Bene e dal Male" : "";
}

export function wardBlocks(purity,conditions,sourceIsProtectedType,condition) {
  return sourceIsProtectedType===true && protectedConditions.has(String(condition || "").trim().toLowerCase())
    && !!wardName(purity,conditions);
}

export function wardNote(target,source,saveCondition=null) {
  const meta=metaOf(target);
  const ward=wardName(hasPurity(meta?.initiativeCard),meta?.conditions);
  if (!ward || (saveCondition!==null && !protectedConditions.has(String(saveCondition).trim().toLowerCase()))) return "";
  const applies=wardSource(metaOf(source));
  if (applies===null) return ward+" · verifica il tipo della creatura al tavolo.";
  if (!applies) return "";
  return (saveCondition===null?"Svantaggio al tiro per colpire":"Vantaggio al nuovo TS")+" · "+ward;
}

export function nimbusSaveNote(target,source) {
  const active=metaOf(target)?.classFeatureState?.instances;
  if (!Array.isArray(active) || !active.some(i=>i.featureId===NIMBUS && i.active!==false)) return "";
  const meta=metaOf(source);
  const type=activeTransformation(meta)?.form.type ||
    creatureTypeOf(meta?.creatureType || meta?.creatureTypeName || meta?.creatureTypeLabel || meta?.initiativeCard?.monster?.type).type;
  if (!type) return "Nube Sacra · verifica se l’incantatore è un immondo o un non morto.";
  return ["fiend","undead"].includes(type) ? "Vantaggio al TS · Nube Sacra" : "";
}
