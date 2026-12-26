import { abilityModifier, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";
import { circleOfMortality } from "./clericGrave.js";
import { INVOCATIONS } from "./warlockOptions.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { FEATS_FIELD, sanitizeFeats } from "./featCatalog.js";

export function hasEldritchSpear(card) {
  return getEnabledClassFeatures(card || {}).some(f => (f.sourceFeatureId || f.id) === INVOCATIONS + "-lancia-occulta");
}

export function spellRangeForCaster(spellId, meters, card) {
  if (spellId==="spare-the-dying" && circleOfMortality(card)) return Math.max(9,Number(meters) || 0);
  if (spellId !== "eldritch-blast" || !card || !(meters > 0)) return meters;
  const base = hasEldritchSpear(card) ? 90 : meters;
  return sanitizeFeats(card[FEATS_FIELD]).some(f => f.id === "cecchino-magico") ? base * 2 : base;
}

export function invocationChecks(features, profile) {
  const ids = new Set(features.map(f => f.sourceFeatureId || f.id));
  const has = key => ids.has(INVOCATIONS + "-" + key);
  const proficiency = proficiencyBonusForLevel(totalCharacterLevel(profile.characterBuild));
  const charisma = abilityModifier(profile.abilityModifiers, "cha");
  const level = profile.characterBuild?.find(row => row.classId === "warlock")?.level || 0;
  const social = has("influenza-seducente");
  return {
    awakenedMind: ids.has("warlock-il-grande-antico-mente-risvegliata"),
    increases: ids.has("warlock-aumento-dei-punteggi-di-caratteristica") ? [4,8,12,16,19].filter(n => n <= level) : [],
    social,
    socialBonus: social && proficiency !== null && charisma !== null ? proficiency + charisma : null,
    readWriting: has("occhi-del-custode-delle-rune"),
    witchSight: has("vista-stregata"),
  };
}

export function awakenedMindResult(meters) {
  if (!Number.isFinite(meters) || meters < 0) return "Distanza non misurabile. Verifica i 9 m.";
  return meters.toLocaleString("it-IT") + " m · " + (meters > 9 ? "fuori dai 9 m."
    : "puoi parlarle mentalmente se la vedi e comprende almeno una lingua. Gestisci il messaggio al tavolo.");
}

// The profile stores modifiers, not scores. Ask for the score to preserve its parity.
export function increasePlan(rows, modifiers) {
  if (![1,2].includes(rows.length)) return null;
  const result = {};
  for (const {key,score} of rows) {
    const next = score + (rows.length === 1 ? 2 : 1);
    if (!["str","dex","con","int","wis","cha"].includes(key) || key in result ||
        !Number.isInteger(score) || score < 1 || next > 20 || Math.floor((score - 10) / 2) !== abilityModifier(modifiers,key)) return null;
    result[key] = Math.floor((next - 10) / 2);
  }
  return result;
}

export function witchSightResult(meters) {
  if (!Number.isFinite(meters) || meters < 0) return "Distanza non misurabile. Verifica i 9 m e la linea di vista.";
  const distance = meters.toLocaleString("it-IT") + " m · ";
  return distance + (meters > 9 ? "fuori dai 9 m di Vista Stregata."
    : "entro 9 m. Verifica la linea di vista e la presenza di un mutaforma o di una creatura celata da illusione o trasmutazione.");
}
