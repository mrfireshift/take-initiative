import { derivedCharacterStats } from "./characterDerivedStatsCore.js";
import { challengeRatingValue } from "./transformationFormsCore.js";
import { TRANSMUTER_STONE } from "./wizardOptions.js";

export function stoneProficiency(meta) {
  const effects=meta?.conditions?.instances ?? meta?.conditions;
  return Array.isArray(effects) && effects.some(c=>c?.active!==false &&
    c?.effectId===TRANSMUTER_STONE && c.choiceId==="constitution");
}

// Add only a missing proficiency. Read the original save before temporary
// bonuses (auras, runes, cover). Never write back to the bearer’s sheet.
export function stoneSave(meta,key,value,card=meta?.initiativeCard) {
  if (key!=="con" || !Number.isFinite(value) || !stoneProficiency(meta)) return value;
  const stats=derivedCharacterStats(card);
  if (stats) return stats.proficientSaves.includes("con") ? value : value+stats.proficiency;
  const cr=challengeRatingValue(card?.monster?.cr ?? meta.challengeRating);
  if (cr===null || !card?.monster || card.abilityModifiers?.con!==value) return value;
  return value+Math.max(2,Math.ceil(cr/4)+1);
}
