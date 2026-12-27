import { DREAM_WALKER } from "./druidOptions.js";
import { CONSULT, spiritSpells } from "./ancestralGuardian.js";
import { ARC, EMPTY_BODY, SHADOW_ARTS, shadowSpells } from "./monkOptions.js";
import { ARCANUM, arcanumLevels, chosenArcanum } from "./warlockOptions.js";
import { spellSlotStatus } from "./spellSlotCore.js";
import { getSpellDefinition } from "./spells-srd.js";
import { getSpeciesSpellFeature, speciesSpellActionId, speciesSpellCast, speciesSpellOpenRequest, planSpeciesSpellCost } from "./speciesInnateSpellCore.js";
import { adeptWarnings } from "./classChoiceCore.js";
import { featBorrowedWarnings } from "./classFeatureCatalog.js";
import { spellbookSpell } from "./spellbookCatalog.js";

// The grant is identified by its feature, even when the book contains the same spell.
function supportsSpell(feature) {
  return !!feature && !!getSpeciesSpellFeature(feature.id);
}

export function pcAttackFeatureSpellRequest({sourceId, featureId, spellId, card, resources} = {}) {
  const feature = getSpeciesSpellFeature(featureId);
  if (!String(sourceId || "").trim() || typeof spellId !== "string" || !spellId || !supportsSpell(feature)) return {error:"Lancio non disponibile."};
  const cast = speciesSpellCast({actionId:speciesSpellActionId(featureId), spellId, card, resources});
  if (!cast) return {error:"Capacità non più disponibile per questo personaggio."};
  const cost = planSpeciesSpellCost({cast, sourceId, card, resources});
  if (cost.exhausted) return {error:cost.message, cast};
  return {request:speciesSpellOpenRequest(cast.feature, sourceId, card), cast};
}

function spellOptions(feature, card) {
  if (feature.id===ARCANUM) {
    const choices = [], missing = [];
    for (const level of arcanumLevels(card?.characterBuild)) {
      const value = chosenArcanum(card,level,id=>getSpellDefinition(id)?.level);
      if (value) choices.push({value,label:level+"° · "+spellbookSpell(value).label});
      else missing.push(level+"°");
    }
    if (missing.length) choices.push({value:"configure",label:"Configura in scheda · "+missing.join(", ")});
    return choices;
  }
  const ids = feature.id===DREAM_WALKER ? ["scrying"] : feature.id===CONSULT ? spiritSpells : feature.id===SHADOW_ARTS ? shadowSpells
    : feature.id===EMPTY_BODY ? ["astral-projection"] : [];
  const options = ids.map(value=>({value,label:spellbookSpell(value).label}));
  if (feature.id===DREAM_WALKER) options.unshift({value:"effect",label:"Sogno o Cerchio · al tavolo"});
  if (feature.id===EMPTY_BODY) options.unshift({value:"effect",label:"Corpo Vuoto · 4 ki"});
  return options;
}

export function pcAttackFeatureSpellForm(feature, {sourceId, card, resources, grantSpell}) {
  if (!supportsSpell(feature)) return null;
  const options = spellOptions(feature,card);
  const fields = options.length ? [{id:"grantSpell",type:"select",label:feature.id===ARCANUM?"Arcano":"Modalità",options}] : [];
  const spellId = feature.innateSpell?.spellId ?? grantSpell ?? options[0]?.value;
  if ((feature.id===EMPTY_BODY || feature.id===DREAM_WALKER) && spellId==="effect") return {kind:"effect",fields};
  if (feature.id===ARCANUM && (!options.length || options[0].value==="configure" ||
      (spellId==="configure" && options.some(o=>o.value===spellId)))) {
    return {kind:"sheet",label:"Configura in scheda",configureFeatureId:feature.id,
      fields:options.length>1 ? fields : [],note:"Scegli l’Arcano appreso per ogni livello disponibile."};
  }
  if (options.length && !options.some(o=>o.value===spellId)) {
    options.unshift({value:"",label:"Scegli di nuovo…"});
    return {kind:"feature-spell",label:"Lancia",fields,disabledReason:"Seleziona un incantesimo disponibile."};
  }
  const {cast, error} = pcAttackFeatureSpellRequest({sourceId, featureId:feature.id, spellId, card, resources});
  const uses = cast?.uses;
  const remaining = uses && !uses.unlimited && uses.current != null ? uses.current+"/"+uses.maximum : "";
  const spell = cast?.feature.innateSpell || feature.innateSpell || {};
  const pact = spell.pact && spellSlotStatus(card?.characterBuild, resources).find(row=>row.pact);
  const cost = spell.pact ? "1 uso + slot del Patto"+(pact ? " ("+pact.current+"/"+pact.maximum+")" : "")
    : Number.isInteger(spell.ki) ? spell.ki+" ki"
    : feature.featId ? (uses ? "Uso del talento" : spell.note ? "Senza slot" : "A volontà")
    : cast?.psiCost || (spell.rangerFreeCast ? "Uso gratuito" : "senza slot");
  const adept=feature.featId==="adepto-occulto" && card?.feats?.find(entry=>entry.id===feature.featId);
  const warnings=adept?[...featBorrowedWarnings(adept,card.characterBuild),...adeptWarnings(adept,card)]:[];
  const total = cast?.total ? "Totale "+cast.total.current+"/"+cast.total.maximum : "";
  const note = [spellbookSpell(spellId).label, cast?.slotLevel ? cast.slotLevel+"°" : "", cost, remaining, total,
    cast?.abilityLabel, cast?.dc != null && "CD "+cast.dc, spell.slots && feature.featId && "Per usare uno slot apri Incantesimi.", adept && spell.note, ...warnings, feature.id===ARC && "Subito dopo l’azione Attacco"].filter(Boolean).join(" · ");
  return {kind:"feature-spell", label:"Lancia", fields, spellId, self:cast?.self, note, disabledReason:error};
}
