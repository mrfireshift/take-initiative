import { ID } from "./constants.js";
import { characterClassLevel } from "./classFeatureCore.js";
import { LIGHT_OFF, BOLT, STILLNESS, DIAMOND, PERFECT, LUCK } from "./monkOptions.js";
import { conditionKey } from "./conditionRulesCore.js";
import { CLASS_FEATURE_RESOURCE_POOL_BY_ID, getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { ZONE_FALL_EFFECT_ID } from "./zoneLandingCore.js";
import { abilityModifier, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { KI_POOL, monkSummary } from "./monkCore.js";
import { reactionConditionOptions, initiativeTurnCreatureId, hasReactionUsed, reactionBlocked } from "./reactionTrackerCore.js";

const meta = item => item?.metadata?.[ID + "/meta"] || {};
function active(item) {
  const conditions = meta(item).conditions;
  return (Array.isArray(conditions) ? conditions : conditions?.instances || []).filter(c => c?.active !== false);
}
function levelFor(item, featureId) {
  const card = meta(item).initiativeCard || {};
  return getEnabledClassFeatures(card).some(f => f.id === featureId) ? characterClassLevel(card.characterBuild,"monaco") : 0;
}

export const sunShieldOff = item => active(item).find(c=>conditionKey(c)===conditionKey(LIGHT_OFF));

export function stillnessChoices(item) {
  return active(item).filter(c => c.id && ["affascinato","spaventato"].includes(conditionKey(c)));
}

export function monkHighLevelOperation(item, featureId, instanceId) {
  if (!levelFor(item,featureId)) return null;
  if (featureId === STILLNESS) {
    if (!stillnessChoices(item).some(c => c.id === instanceId)) return null;
    return {type:"condition:remove-instances",targetIds:[item.id],removals:[{itemId:item.id,instanceId}]};
  }
  const {initiativeCard:profile,classFeatureState} = meta(item);
  const {current} = monkSummary(profile,classFeatureState);
  const regain = featureId === PERFECT;
  const cost = featureId === LUCK ? 2 : 1;
  if (regain ? current !== 0 : ![DIAMOND,LUCK].includes(featureId) || current < cost) return null;
  return {type:"class-feature:adjust-resource",sourceId:item.id,operationId:featureId+"-"+item.id,
    pool:CLASS_FEATURE_RESOURCE_POOL_BY_ID.get(KI_POOL),characterBuild:profile.characterBuild,
    adjustment:{delta:regain ? 4 : -cost},...(regain ? {requireEmpty:true} : {requireAvailable:true})};
}

export function slowFallReduction(item, instanceId) {
  if (!instanceId || !active(item).some(c => c.id === instanceId && c.effectId === ZONE_FALL_EFFECT_ID)
    || hasReactionUsed(meta(item).conditions) || reactionBlocked(meta(item).conditions)) return 0;
  return 5 * levelFor(item,"monaco-caduta-lenta");
}

const DEFLECT = "monaco-deviare-proiettili";
const PROJECTILE = "monk-projectile-";
export const isMissileReturn = id => String(id || "").startsWith("missile:");
export const rangedWeapon = action => action?.id !== BOLT && action?.range === "ranged" && !action.spellAttack && !action.spell
  && !action.cantrip && !action.source && !action.save && !action.mode;

export function missileBonus(item) {
  const level = levelFor(item, DEFLECT);
  const dex = abilityModifier(meta(item).initiativeCard?.abilityModifiers, "dex");
  return level && dex !== null ? level + dex : null;
}

// Re-read the sheet and the actual reduction. A defense that subsequently cancels damage cannot grant a catch.
export function deflectOperations(plan, reactions, item, reaction, turn, eligibleId) {
  if (reaction.reactionId !== "deflect-missiles") return [];
  const record = plan.options.history.payload.damageReactions?.find(r =>
    r.reactionId === reaction.reactionId && r.id === eligibleId && r.reactorId === eligibleId);
  if (!record || eligibleId !== item.id || reaction.featureId !== DEFLECT || !levelFor(item, DEFLECT)
    || reactions.filter(r => r.reactorId === item.id && r.reactionId!=="bastion-law").length !== 1)
    throw new Error("Deviare Proiettili richiede un colpo con arma a distanza contro il Monaco.");
  const bonus = missileBonus(item);
  if (bonus !== null && (!Number.isInteger(reaction.die) || reaction.die < 1 || reaction.die > 10
    || Math.max(0, reaction.die + bonus) !== reaction.amount))
    throw new Error("Verifica il d10 e il modificatore di Deviare Proiettili.");
  if (!record.caughtType || !reaction.catchMissile) return [];
  const appliedAt = reactionConditionOptions(turn).appliedAt;
  return [{ type:"condition:add", targetIds:[item.id], conditionName:"Proiettile afferrato",
    options:{type:"automatic", manualRemoval:true, effectId:PROJECTILE + record.caughtType,
      sourceId:initiativeTurnCreatureId(turn) || plan.options.sourceId, appliedAt,
      expiry:{mode:"turn-end", actor:"source", remaining:1}, effectDetail:"Rilancio immediato in Attacchi · 1 ki · 6/18 m."} }];
}

export function missileReturn(item, turn) {
  const key = currentInitiativeTurnKey(turn);
  const pill = key && active(item).find(c => c.appliedAt?.turnKey === key && c.effectId?.startsWith(PROJECTILE));
  if (!pill || !levelFor(item, DEFLECT)) return null;
  const { initiativeCard:card, classFeatureState } = meta(item);
  const monk = monkSummary(card, classFeatureState);
  if (!monk?.current) return null;
  const dex = abilityModifier(card.abilityModifiers,"dex");
  const martial = card.monkEquipment === "martial" && getEnabledClassFeatures(card).some(f => f.id === "monaco-arti-marziali");
  const formula = martial && dex !== null ? monk.die + (dex ? (dex > 0 ? "+" : "") + dex : "") : "";
  return { instanceId:pill.id, action:{kind:"attack",id:"missile:" + pill.id,label:"Rilancio · 1 ki · 6/18 m",
    range:"ranged",rangeFeet:{normal:20,long:60},monkWeapon:"weapon",targetMode:"selection",
    ...(dex !== null ? {attackBonus:proficiencyBonusForLevel(totalCharacterLevel(card.characterBuild)) + dex} : {}),
    components:[{id:"c1",type:pill.effectId.slice(PROJECTILE.length),...(formula ? {formula} : {})}]} };
}
