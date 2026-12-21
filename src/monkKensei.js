import { ID } from "./constants.js";
import { characterClassLevel, classFeatureConditionInstance, planClassFeatureDeactivation } from "./classFeatureCore.js";
import { getClassFeatureDefinition, getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { initiativeTurnCreatureId } from "./reactionTrackerCore.js";
import { DEDICATED, WEAPONS, SHOT, PARRY, SHARPEN, ACCURACY, BRUSH } from "./monkOptions.js";

const meta = item => item?.metadata?.[ID+"/meta"] || {};
const name = value => String(value || "").trim().slice(0,60);
const key = value => name(value).toLocaleLowerCase("it");
const has = (card,id) => getEnabledClassFeatures(card || {}).some(f=>f.id===id);
const active = (item,id) => {
  const conditions = meta(item).conditions;
  return (Array.isArray(conditions)?conditions:conditions?.instances || []).find(c=>c.active!==false && c.effectId===id);
};

export function kenseiTraining(card) {
  const level = characterClassLevel(card?.characterBuild,"monaco");
  const limit = level>=3 && has(card,WEAPONS) ? 2 + [6,11,17].filter(n=>level>=n).length : 0;
  const data = card?.monkKensei || {};
  const weapons = (data.weapons || []).slice(0,limit).map(name).filter(Boolean);
  return {limit,weapons:[...new Map(weapons.map(w=>[key(w),w])).values()],
    brush:has(card,BRUSH) ? data.brush || "" : ""};
}

export function kenseiWeapon(attack,card) {
  if (!attack?.kenseiWeapon || attack.monkWeapon==="unarmed" || attack.spell || attack.cantrip || attack.save || attack.source) return false;
  return kenseiTraining(card).weapons.some(w=>key(w)===key(attack.kenseiWeapon));
}

export function kenseiBonus(item,attack) {
  const boost = active(item,SHARPEN)?.mechanics?.kensei;
  if (!boost || ![1,2,3].includes(boost.bonus) || boost.actionId!==attack?.id || attack.kenseiFixed) return 0;
  const card = meta(item).initiativeCard;
  return has(card,SHARPEN) && kenseiWeapon(attack,card) ? boost.bonus : 0;
}

export function sharpenFeature(feature,card,weaponId,bonus) {
  const weapon = card.quickActions?.find(a=>a.id===weaponId);
  if (!weapon || weapon.kenseiFixed || !kenseiWeapon(weapon,card)) throw new Error("Scegli un’arma da kensei senza bonus magico a tiro e danni.");
  if (![1,2,3].includes(bonus)) throw new Error("Scegli da 1 a 3 ki.");
  return {...feature,resourceCosts:[{poolId:"monaco-punti-ki",amount:bonus}],
    effectPlan:{kind:"condition",conditionName:feature.name,displayLabel:weapon.label+" +"+bonus,
      detail:"+"+bonus+" al tiro per colpire e ai danni con "+weapon.label+" per 1 minuto.",
      mechanics:{kensei:{actionId:weaponId,bonus}}}};
}

export function replaceSharpen(state) {
  const ids = (state?.instances || []).filter(i=>i.featureId===SHARPEN).map(i=>i.instanceId);
  for (const id of ids) state = planClassFeatureDeactivation(state,id).state;
  return {state,operations:ids.length ? [{type:"condition:remove-parent-effects",conditionTypes:["class-feature"],parentEffectIds:ids}] : []};
}

export function kenseiShot(item,attack) {
  return attack?.range==="ranged" && !!active(item,SHOT) && has(meta(item).initiativeCard,SHOT)
    && kenseiWeapon(attack,meta(item).initiativeCard);
}

export function parryWeapons(item) {
  const card = meta(item).initiativeCard;
  if (!has(card,PARRY) || active(item,PARRY)) return [];
  return (card.quickActions || []).filter(a=>a.range==="melee" && kenseiWeapon(a,card));
}

export function accuracyAvailable(item,attack,turn) {
  if (!item || item.id!==initiativeTurnCreatureId(turn) || !currentInitiativeTurnKey(turn)) return false;
  const card=meta(item).initiativeCard;
  const stored=meta(item).pcAttackState?.monkTurn;
  return !(stored?.turnKey===currentInitiativeTurnKey(turn) && stored.accuracy)
    && has(card,ACCURACY) && (attack?.monkWeapon==="weapon" || (attack?.monkWeapon==="dedicated" && has(card,DEDICATED)) || kenseiWeapon(attack,card));
}

export function kenseiAttack(item,attack,turn,mode,outcome,{shotRoll,parryId,accuracy}={}) {
  if (accuracy && !accuracyAvailable(item,attack,turn)) return {reason:"Precisione Infallibile non disponibile."};
  let parry;
  if (parryId) {
    if (mode!=="attack" || attack.monkWeapon!=="unarmed" || !parryWeapons(item).some(a=>a.id===parryId))
      return {reason:"Parata Agile richiede un colpo senz’armi e un’arma da kensei da mischia impugnata."};
    parry = getClassFeatureDefinition(PARRY);
  }
  const shot = ["critical","hit"].includes(outcome) && kenseiShot(item,attack);
  const dice = outcome==="critical"?2:1;
  if (shot && (!Number.isInteger(shotRoll) || shotRoll<dice || shotRoll>dice*4))
    return {reason:"Indica "+dice+"d4 per Tiro del Kensei."};
  if (!shot && shotRoll!=null) return {reason:"Tiro del Kensei non applicabile."};
  return {parry,added:shotRoll || 0,bonus:kenseiBonus(item,attack)};
}

export function parryInstance(item,feature,id,turn) {
  return classFeatureConditionInstance(feature,{sourceId:item.id,instanceId:id+"-parry",
    startedRound:turn.round,startedTurnKey:turn.turnKey},item.id,item.name,meta(item).initiativeCard.characterBuild);
}
