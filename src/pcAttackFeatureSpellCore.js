import { ARC } from "./monkOptions.js";
import { TELEKINETIC_MASTER } from "./psiWarrior.js";
import { getClassFeatureDefinition } from "./classFeatureCatalog.js";
import { speciesSpellActionId, speciesSpellCast, speciesSpellOpenRequest, planSpeciesSpellCost } from "./speciesInnateSpellCore.js";
import { spellbookSpell } from "./spellbookCatalog.js";

// The grant is identified by its feature, even when the book contains the same spell.
function supportsSpell(feature) {
  return !!feature?.innateSpell && (feature.speciesId || feature.id === TELEKINETIC_MASTER || feature.innateSpell.rangerFreeCast || feature.innateSpell.elemental
    || (feature.classId==="warlock" && !feature.innateSpell.pact));
}

export function pcAttackFeatureSpellRequest({sourceId, featureId, spellId, card, resources} = {}) {
  const feature = getClassFeatureDefinition(featureId);
  if (!sourceId || !spellId || !supportsSpell(feature)) return {error:"Lancio non disponibile."};
  const cast = speciesSpellCast({actionId:speciesSpellActionId(featureId), spellId, card, resources});
  if (!cast) return {error:"Capacità non più disponibile per questo personaggio."};
  const cost = planSpeciesSpellCost({cast, sourceId, card, resources});
  if (cost.exhausted) return {error:cost.message, cast};
  return {request:speciesSpellOpenRequest(cast.feature, sourceId, card), cast};
}

export function pcAttackFeatureSpellForm(feature, {sourceId, card, resources}) {
  if (!supportsSpell(feature)) return null;
  const spellId = feature.innateSpell.spellId;
  const {cast, error} = pcAttackFeatureSpellRequest({sourceId, featureId:feature.id, spellId, card, resources});
  const uses = cast?.uses;
  const remaining = uses && !uses.unlimited && uses.current != null ? uses.current+"/"+uses.maximum : "";
  const spell = cast?.feature.innateSpell || feature.innateSpell;
  const cost = Number.isInteger(spell.ki) ? spell.ki+" ki" : cast?.psiCost || (spell.rangerFreeCast ? "Uso gratuito" : "senza slot");
  const note = [spellbookSpell(spellId).label, cast?.slotLevel && cast.slotLevel+"°", cost, remaining,
    cast?.abilityLabel, cast?.dc != null && "CD "+cast.dc, feature.id===ARC && "Subito dopo l’azione Attacco"].filter(Boolean).join(" · ");
  return {kind:"feature-spell", label:"Lancia", fields:[], spellId, self:cast?.self, note, disabledReason:error};
}
