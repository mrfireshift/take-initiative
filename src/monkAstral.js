import { ID } from "./constants.js";
import { activeClassFeatureInstances } from "./classFeatureCore.js";
import { abilityModifier, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { ARMS, VISAGE, BODY, AWAKENED } from "./monkOptions.js";
import { initiativeTurnCreatureId } from "./reactionTrackerCore.js";
import { monkSummary } from "./monkCore.js";

const meta = item=>item?.metadata?.[ID+"/meta"] || {};

export function astralState(item,round=null) {
  const {conditions,initiativeCard:card,hp} = meta(item);
  const pills = (Array.isArray(conditions)?conditions:conditions?.instances || []).filter(c=>c?.active!==false);
  const blocked = hp===0 || hasEffectiveCondition(pills,"Incapacitato") || hasEffectiveCondition(pills,"Morto");
  const enabled = new Set(getEnabledClassFeatures(card || {}).map(f=>f.id));
  const instances = meta(item).classFeatureState?.instances;
  const live = instances && Number.isFinite(round) ? activeClassFeatureInstances(meta(item).classFeatureState,round) : null;
  const active = id=>!blocked && enabled.has(id) && (!live || live.some(i=>i.featureId===id)) && pills.some(c=>c.effectId===id && c.sourceId===item.id);
  const awake = active(AWAKENED);
  const arms = awake || active(ARMS), visage = awake || active(VISAGE);
  return {arms,visage,awake,blocked,body:arms && visage && enabled.has(BODY)};
}

export function astralFist(item,turn) {
  if (!astralState(item,turn?.round).arms) return null;
  const card = meta(item).initiativeCard;
  const wis = abilityModifier(card.abilityModifiers,"wis");
  if (wis===null) return null;
  const die = card.monkEquipment==="martial" ? monkSummary(card).die : "1";
  const formula = die+(wis?(wis>0?"+":"")+wis:"");
  return {id:ARMS,kind:"attack",targetMode:"selection",label:"Braccia astrali",monkWeapon:"unarmed",
    attackBonus:proficiencyBonusForLevel(totalCharacterLevel(card.characterBuild))+wis,
    range:"melee",magical:true,reachFeet:initiativeTurnCreatureId(turn)===item.id?10:5,
    components:[{id:"c1",formula,type:"force"}]};
}

export function validEnergy(item,reaction,round) {
  if (!astralState(item,round).body) return false;
  const wis = abilityModifier(meta(item).initiativeCard.abilityModifiers,"wis");
  const {die,amount} = reaction;
  return wis===null ? Number.isInteger(amount) && amount>0 : Number.isInteger(die) && die>=1 && die<=10
    && amount===Math.max(1,die+wis);
}
