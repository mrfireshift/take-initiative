import { ID } from "./constants.js";
import { getClassFeatureResourcePool, getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { COUNTERCHARM, silenced } from "./bardSongs.js";
import { classActionTurn, monkBonusPlan } from "./monkTurn.js";

export const INSPIRATION="bardo-ispirazione-bardica";
export const SUPERIOR_INSPIRATION="bardo-ispirazione-superiore";
const poolId=INSPIRATION+"-usi";
const data=item=>item?.metadata?.[ID+"/meta"] || {};

export function countercharmBlocker(item,turn) {
  const {conditions}=data(item);
  const effects=conditions?.instances ?? conditions;
  if (silenced(effects)) return "Non puoi esibirti nel silenzio.";
  if (hasEffectiveCondition(effects,"Incapacitato")) return "Non puoi agire mentre sei incapacitato.";
  try { classActionTurn(item,turn,COUNTERCHARM); }
  catch (error) { return error.message; }
  return "";
}

export function unsettlingBlocker(item,turn) {
  const {conditions}=data(item);
  if (hasEffectiveCondition(conditions?.instances ?? conditions,"Accecato")) return "Devi vedere il bersaglio.";
  return inspirationBlocker(item,turn);
}

export function inspirationBlocker(item,turn) {
  const {conditions,classFeatureState}=data(item);
  if (hasEffectiveCondition(conditions?.instances ?? conditions,"Incapacitato")) return "Non puoi ispirare mentre sei incapacitato.";
  if (classFeatureState?.resources?.[poolId]?.current===0) return "Nessuna Ispirazione Bardica rimasta.";
  return monkBonusPlan(item,turn,INSPIRATION)?.reason || "";
}

// The initiative prompt confirms a new roll, never an automatic recovery on a round change.
export function superiorInspiration(item) {
  const {initiativeCard:card,classFeatureState}=data(item);
  if (!card || classFeatureState?.resources?.[poolId]?.current!==0) return null;
  const enabled=getEnabledClassFeatures(card);
  if (![INSPIRATION,SUPERIOR_INSPIRATION].every(id=>enabled.some(f=>f.id===id))) return null;
  return {type:"class-feature:adjust-resource",sourceId:item.id,operationId:SUPERIOR_INSPIRATION+"-"+item.id,
    pool:getClassFeatureResourcePool(poolId),characterBuild:card.characterBuild,abilityModifiers:card.abilityModifiers,
    adjustment:{delta:1},requireEmpty:true};
}
