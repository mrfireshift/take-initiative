import { abilityModifier, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";
import { INVOCATIONS } from "./warlockOptions.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { FEATS_FIELD, sanitizeFeats } from "./featCatalog.js";

export function hasEldritchSpear(card) {
  return getEnabledClassFeatures(card || {}).some(f => (f.sourceFeatureId || f.id) === INVOCATIONS + "-lancia-occulta");
}

export function spellRangeForCaster(spellId, meters, card) {
  if (spellId !== "eldritch-blast" || !card || !(meters > 0)) return meters;
  const base = hasEldritchSpear(card) ? 90 : meters;
  return sanitizeFeats(card[FEATS_FIELD]).some(f => f.id === "cecchino-magico") ? base * 2 : base;
}

export function invocationChecks(features, profile) {
  const ids = new Set(features.map(f => f.sourceFeatureId || f.id));
  const has = key => ids.has(INVOCATIONS + "-" + key);
  const proficiency = proficiencyBonusForLevel(totalCharacterLevel(profile.characterBuild));
  const charisma = abilityModifier(profile.abilityModifiers, "cha");
  const social = has("influenza-seducente");
  return {
    social,
    socialBonus: social && proficiency !== null && charisma !== null ? proficiency + charisma : null,
    readWriting: has("occhi-del-custode-delle-rune"),
    witchSight: has("vista-stregata"),
  };
}

export function witchSightResult(meters) {
  if (!Number.isFinite(meters) || meters < 0) return "Distanza non misurabile. Verifica i 9 m e la linea di vista.";
  const distance = meters.toLocaleString("it-IT") + " m · ";
  return distance + (meters > 9 ? "fuori dai 9 m di Vista Stregata."
    : "entro 9 m. Verifica la linea di vista e la presenza di un mutaforma o di una creatura celata da illusione o trasmutazione.");
}
