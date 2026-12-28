// The spells a species casts without a slot (an innate spell: a tiefling's Hellish Rebuke, a githyanki's Misty Step),
// cast from the spell panel: the trait's use is spent in the spell's own command (one Undo gives both back) and the
// save DC is the trait's, 8 + proficiency + its casting ability, not the one of the character's class.
// The trait reaches the panel as the quick action "species-spell:<trait id>", like the breath ("breath:<trait id>").
// Pure: no SDK, DOM or runtime state.
import { abilityModifier, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";
import { characterClassLevel, classFeatureResourceEntries } from "./classFeatureCore.js";
import { CLASS_FEATURE_BY_ID, CLASS_FEATURE_RESOURCE_POOL_BY_ID, getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { spellSlotMaximums } from "./spellSlotCore.js";
import { planSpellCastCost } from "./spellSlotSpendCore.js";
import { getSpellDefinition } from "./spells-srd.js";
// Class sources share the grant route with innate spells.
import { TELEKINETIC_MASTER, DICE } from "./psiWarrior.js";
import { SHAPECHANGER } from "./wizardOptions.js";
import { DREAM_WALKER, dreamScrying, STAR_MAP, THOUSAND_FORMS } from "./druidOptions.js";
import { CONSULT, consultation } from "./ancestralGuardian.js";
import { ARC, EMPTY_BODY, SHADOW_ARTS, monkSpellFeature } from "./monkOptions.js";
import { ARCANUM, arcanumSpellFeature, isWarlockSpell } from "./warlockOptions.js";
import {
  SPECIES_SPELL_ABILITY_FIELD,
  sanitizeSpeciesSpellAbility,
  speciesFeaturesForProfile,
} from "./speciesTraitCore.js";
// Lot F3a of docs/STUDIO_TALENTI.md: a feat's own spells (Fey Touched's Misty Step, Drow High Magic's) are cast the same
// way, with the feat's use and its ability.
import { featFeaturesForProfile, featSpellAbility } from "./featCatalog.js";

export const SPECIES_SPELL_ACTION_PREFIX = "species-spell:";

const ABILITY_LABELS = Object.freeze({ str: "Forza", dex: "Destrezza", con: "Costituzione", int: "Intelligenza", wis: "Saggezza", cha: "Carisma" });
const CHOICE_ABILITIES = Object.freeze(["int", "wis", "cha"]);

export function speciesSpellActionId(featureId) {
  return `${SPECIES_SPELL_ACTION_PREFIX}${String(featureId || "")}`;
}

export function speciesSpellFeatureId(actionId) {
  const value = String(actionId || "");
  return value.startsWith(SPECIES_SPELL_ACTION_PREFIX) ? value.slice(SPECIES_SPELL_ACTION_PREFIX.length) : "";
}

export function getSpeciesSpellFeature(featureId) {
  const feature = CLASS_FEATURE_BY_ID.get(String(featureId || ""));
  return feature?.innateSpell || feature?.id === ARCANUM || feature?.id === EMPTY_BODY || feature?.id === SHADOW_ARTS || feature?.id===CONSULT || feature?.id===DREAM_WALKER ? feature : null;
}

// The casting ability: the trait's, or for "a scelta" the one stored on the card, else the highest of Intelligence,
// Wisdom and Charisma (the first of them on a tie). A feat's "feat": the ability its half feat raises.
export function speciesSpellAbility(feature, card = {}) {
  if (feature?.featId) return featSpellAbility(feature, card);
  return speciesChosenAbility(feature?.innateSpell?.ability, card);
}

// An ability of the species: itself, or for "choice" the card's speciesSpellAbility, else the highest of Int, Wis, Cha.
function speciesChosenAbility(ability, card = {}) {
  if (!ability) return "";
  if (ability !== "choice") return ability;
  const chosen = sanitizeSpeciesSpellAbility(card?.[SPECIES_SPELL_ABILITY_FIELD]);
  if (chosen) return chosen;
  return CHOICE_ABILITIES.reduce((best, key) => {
    const value = abilityModifier(card?.abilityModifiers, key);
    const bestValue = abilityModifier(card?.abilityModifiers, best);
    return value !== null && (bestValue === null || value > bestValue) ? key : best;
  }, CHOICE_ABILITIES[0]);
}

// 8 + proficiency + the casting ability's modifier; null without the level or the modifier on the card.
export function speciesSpellSaveDC(feature, card = {}) {
  const proficiency = proficiencyBonusForLevel(totalCharacterLevel(card?.characterBuild));
  const modifier = abilityModifier(card?.abilityModifiers, speciesSpellAbility(feature, card));
  return proficiency === null || modifier === null ? null : 8 + proficiency + modifier;
}

// The save a species trait forces (speciesSave: Daunting Roar, Taunt): { ability, abilityLabel, dc, dcAbility, label },
// or null. The DC is 8 + proficiency + the modifier of its ability ("choice": as for the innate spells).
export function speciesTraitSave(feature, card = {}) {
  const save = feature?.speciesSave;
  if (!save) return null;
  const dcAbility = speciesChosenAbility(save.dc, card);
  const proficiency = proficiencyBonusForLevel(totalCharacterLevel(card?.characterBuild));
  const modifier = abilityModifier(card?.abilityModifiers, dcAbility);
  const dc = proficiency === null || modifier === null ? null : 8 + proficiency + modifier;
  return { ability: save.ability, abilityLabel: ABILITY_LABELS[save.ability] || "", dc, dcAbility,
    label: `TS ${ABILITY_LABELS[save.ability] || ""}${dc !== null ? ` CD ${dc} (${ABILITY_LABELS[dcAbility]})` : ""}` };
}

// The trait's use: { pool, current, maximum, unlimited }, or null.
export function speciesSpellUses(feature, card = {}, resources = {}) {
  const [entry] = classFeatureResourceEntries({ version: 1, resources: resources || {}, instances: [] }, [feature], CLASS_FEATURE_RESOURCE_POOL_BY_ID,
    card?.characterBuild, card?.abilityModifiers);
  return entry ? { pool: entry.pool, current: entry.current, maximum: entry.maximum, unlimited: entry.unlimited === true } : null;
}

/**
 * The innate spell a quick action id names, for this character and this spell: the trait (available for the card's
 * species, option and level), its ability, DC and uses, and the panel's line. null when the id is not a species spell,
 * the trait is not the character's, or the spell is another.
 */
export function speciesSpellCast({ actionId = "", card = {}, resources = {}, spellId = "", slotLevel } = {}) {
  const origin = getSpeciesSpellFeature(speciesSpellFeatureId(actionId));
  const arcanum = origin?.id === ARCANUM;
  const monk = origin?.id === EMPTY_BODY || origin?.id === SHADOW_ARTS || origin?.innateSpell?.elemental;
  const spirits=origin?.id===CONSULT;
  const feature = origin?.id===DREAM_WALKER ? dreamScrying(origin,spellId)
    : spirits ? consultation(origin,spellId) : monk ? monkSpellFeature(origin, spellId, characterClassLevel(card.characterBuild,"monaco"), slotLevel) : arcanum ? arcanumSpellFeature(origin, spellId, getSpellDefinition(spellId)?.level, card, id => getSpellDefinition(id)?.level) : origin;
  if (!feature) return null;
  if (spellId && feature.innateSpell.spellId !== spellId) return null;
  const level = totalCharacterLevel(card?.characterBuild);
  const invocation = isWarlockSpell(feature);
  const psi=feature.id===TELEKINETIC_MASTER;
  const ranger=feature.innateSpell.rangerFreeCast;
  const druid=feature.id===STAR_MAP || feature.id===THOUSAND_FORMS || feature.id===DREAM_WALKER;
  const available = feature.id===SHAPECHANGER || druid || ranger || invocation || monk || psi || spirits ? getEnabledClassFeatures(card)
    : feature.featId ? featFeaturesForProfile(card) : speciesFeaturesForProfile(card, level);
  if (!available.some((entry) => entry.id === feature.id)) return null;
  const ability = speciesSpellAbility(feature, card);
  const dc = speciesSpellSaveDC(feature, card);
  let uses = speciesSpellUses(feature, card, resources);
  if (psi && !uses?.current) uses=speciesSpellUses({resourceCosts:[{poolId:DICE,amount:1}]},card,resources);
  const total = arcanum ? speciesSpellUses(origin, card, resources) : null;
  const kind = feature.id===SHAPECHANGER ? "Mago" : druid ? "Druido" : ranger ? "Ranger" : spirits ? "Barbaro" : psi ? "Guerriero" : monk ? "Monaco" : arcanum ? "Arcano" : invocation ? "Supplica" : feature.featId ? "Incantesimo di talento" : "Incantesimo di specie";
  const usesText = uses && !uses.unlimited && uses.current !== null && uses.maximum !== null ? ` · usi ${uses.current}/${uses.maximum}` : "";
  return {
    feature,
    spellId: feature.innateSpell.spellId,
    slotLevel: castingLevel(feature.innateSpell, card),
    self: feature.innateSpell.self,
    ability,
    abilityLabel: ABILITY_LABELS[ability] || "",
    ...(psi?{psiCost:uses?.pool?.id===DICE?"1 dado psionico":"Uso gratuito",
      modifier:abilityModifier(card.abilityModifiers,"int")} : {}),
    dc,
    uses,
    ...(total ? { total } : {}),
    label: `${kind}: ${feature.name}${dc !== null ? ` · CD ${dc} (${ABILITY_LABELS[ability]})` : ""}${usesText}`,
  };
}

/**
 * The cost of the cast: one use of the trait, spent in the spell's command as the quick actions' own uses are
 * (spellSlotSpendCore.js). Returns { operation, spent, exhausted, message, slotLevel } like planSpellCastCost.
 */
export function planSpeciesSpellCost({ cast, sourceId = "", card = {}, resources = {}, phase = "cast" } = {}) {
  const nothing = { operation: null, spent: "", exhausted: false, message: "", slotLevel: null };
  const castPhase = String(phase || "cast").trim().toLowerCase();
  if (!cast || (castPhase !== "cast" && castPhase !== "prepare")) return nothing;
  const spell = cast.feature.innateSpell;
  if (cast.feature.id===THOUSAND_FORMS) {
    const live=speciesSpellCast({actionId:speciesSpellActionId(THOUSAND_FORMS),card,resources,spellId:cast.spellId});
    if (!live) return {...nothing,exhausted:true,message:"Mille Forme non disponibile."};
    return {...nothing,slotLevel:live.slotLevel,castContext:{sourceFeatureId:THOUSAND_FORMS,spellcastingAbility:"wis"}};
  }
  if (spell.rangerFreeCast || cast.feature.id===STAR_MAP || cast.feature.id===SHAPECHANGER) {
    const live=speciesSpellCast({actionId:speciesSpellActionId(cast.feature.id),card,resources,spellId:cast.spellId});
    if (!live?.uses?.current || !cast.uses?.current) return {...nothing,exhausted:true,
      message:"Uso gratuito non disponibile. Per spendere uno slot, lancia l’incantesimo dal libro."};
    return {...nothing,slotLevel:live.slotLevel,spent:live.feature.name,castContext:{sourceFeatureId:live.feature.id,spellcastingAbility:live.feature.id===SHAPECHANGER?"int":"wis"},
      operation:{type:"class-feature:adjust-resource",sourceId,operationId:"primal:"+live.feature.id+":"+Date.now().toString(36),
        abilityModifiers:card.abilityModifiers,
        pool:live.uses.pool,characterBuild:card.characterBuild,adjustment:{delta:-1},requireAvailable:true}};
  }
  if (cast.feature.id===CONSULT || cast.feature.id===DREAM_WALKER) {
    const featureId=cast.feature.id;
    const live=speciesSpellCast({actionId:speciesSpellActionId(featureId),card,resources,spellId:cast.spellId});
    if (!live?.uses?.current || !cast.uses?.current)
      return {...nothing,exhausted:true,message:cast.feature.name+" non disponibile. Verifica gli usi e il riposo."};
    return {...nothing,slotLevel:live.slotLevel,spent:live.feature.name,castContext:{sourceFeatureId:featureId,spellcastingAbility:"wis"},
      operation:{type:"class-feature:adjust-resource",sourceId,operationId:(featureId===CONSULT?"consult:":"dream:")+Date.now().toString(36),
        pool:live.uses.pool,characterBuild:card.characterBuild,adjustment:{delta:-1},requireAvailable:true}};
  }
  if (cast.feature.id===TELEKINETIC_MASTER) {
    const live=speciesSpellCast({actionId:speciesSpellActionId(TELEKINETIC_MASTER),card,resources,spellId:cast.spellId});
    if (!live || !live.uses?.current || live.uses.pool.id!==cast.uses?.pool?.id)
      return {...nothing,exhausted:true,message:"Verifica gli usi e i dadi psionici per Telecinesi."};
    return {...nothing,slotLevel:5,spent:live.psiCost,castContext:{sourceFeatureId:TELEKINETIC_MASTER,spellcastingAbility:"int"},
      operation:{type:"class-feature:adjust-resource",sourceId,operationId:"psi-spell:"+Date.now().toString(36),
        pool:live.uses.pool,characterBuild:card.characterBuild,adjustment:{delta:-1},requireAvailable:true}};
  }
  if (Number.isInteger(spell.ki)) {
    const current = Math.min(cast.uses?.current ?? 0, speciesSpellUses(cast.feature, card, resources)?.current ?? 0);
    const ki = spell.ki;
    const result = {...nothing, slotLevel:cast.slotLevel};
    if (!ki) return result;
    if (ki > current) return {...result, exhausted:true, message:"Ki insufficiente per " + cast.feature.name + "."};
    return {...result, operation:{type:"class-feature:adjust-resource",operationId:"monk-spell:" + Date.now().toString(36),
      sourceId, pool:cast.uses.pool,characterBuild:card.characterBuild,adjustment:{delta:-ki},requireAvailable:true,
      ...(cast.feature.id === ARC ? {kiBonus:ARC} : spell.elemental || cast.feature.id === SHADOW_ARTS ? {kiAction:true} : {})},
      spent:cast.feature.name + " · " + ki + " ki"};
  }
  if (cast.feature.featId) {
    // A changed choice may reuse the same pool. Check the actual grant before charging it.
    const live=speciesSpellCast({actionId:speciesSpellActionId(cast.feature.id),spellId:cast.spellId,card,resources});
    if (!live || live.ability!==cast.ability || live.dc!==cast.dc || live.slotLevel!==cast.slotLevel)
      return {...nothing,exhausted:true,message:"Talento cambiato. Riapri la capacità."};
    // Do not turn a depleted preview into a fresh use when the caller supplied only the cast.
    if (cast.uses?.current!==0) cast=live;
  }
  if (cast.feature.speciesId || cast.feature.featId || isWarlockSpell(cast.feature)) nothing.slotLevel = cast.slotLevel;
  if (!cast.uses) return nothing;
  const { pool, current, maximum, unlimited } = cast.uses;
  if (spell.arcanum && (!cast.total || cast.total.current < 1)) {
    return { ...nothing, exhausted: true, message: "Nessun Arcano rimasto prima del riposo lungo." };
  }
  if (!unlimited && current !== null && current < 1) {
    return { ...nothing, exhausted: true, message: `Nessun uso rimasto per ${cast.feature.name} (0/${maximum}).` };
  }
  // Both debits travel in the same cast command. Do not spend one without the other.
  const pact = spell.pact ? planSpellCastCost({ sourceId, source: "pact", characterBuild: card.characterBuild,
    resources, spellLevel: spell.slotLevel, phase }) : null;
  if (pact && !pact.operation) {
    return { ...nothing, exhausted: true, message: cast.feature.featId ? "Nessuno slot del Patto disponibile." : pact.message || "Nessuno slot del Patto disponibile." };
  }
  const spend = resource => ({
    type: "class-feature:adjust-resource",
    operationId: `species-spell-use:${resource.id}:${Date.now().toString(36)}`,
    sourceId: String(sourceId || "").trim(),
    pool: resource,
    characterBuild: card?.characterBuild,
    abilityModifiers: card?.abilityModifiers || null,
    adjustment: { delta: -1 },
    requireAvailable: true,
  });
  return {
    ...nothing,
    ...(pact ? { slotOperation: { ...pact.operation, requireAvailable: true }, slotLevel: pact.slotLevel } : {}),
    ...(spell.arcanum ? { counterOperation: spend(cast.total.pool) } : {}),
    operation: spend(pool),
    spent: `uso di ${cast.feature.name}${!unlimited && current !== null ? ` (${current - 1}/${maximum})` : ""}${pact ? " + " + pact.spent : ""}`,
  };
}

// The request that opens the spell panel on the trait's spell (the tracker's panel channel, or openCardSpellsPopup):
// no slot, the level it is cast at, the character as target of a spell cast on itself.
function castingLevel(spell, card) {
  return spell.pact ? spellSlotMaximums(card?.characterBuild).pact?.level || spell.slotLevel : spell.slotLevel ?? getSpellDefinition(spell.spellId)?.level;
}

export function speciesSpellOpenRequest(feature, sourceId = "", card = {}) {
  const id = String(sourceId || "").trim();
  const spell = feature?.innateSpell;
  if (!spell || !id) return null;
  return {
    intent: "spell-cast",
    sourceId: id,
    casterId: id,
    spellId: spell.spellId,
    slotSource: spell.pact ? "pact" : "none",
    ...(spell.slotLevel ? { slotLevel: castingLevel(spell, card) } : {}),
    ...(spell.self ? { targetIds: [id] } : {}),
    quickActionId: speciesSpellActionId(feature.id),
    origin: "quick-action",
  };
}
