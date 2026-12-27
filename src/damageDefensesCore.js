// Damage-type defenses stored in the Actor Profile (initiativeCard.damageDefenses).
// Pure data + arithmetic: no SDK, no metadata writes.
import { STARRY, FULL_OF_STARS } from "./druidOptions.js";
import { GRAVE_PATH, graveSide, FORGE_SAINT } from "./clericOptions.js";
import { PROTECTORS } from "./ancestralGuardian.js";
import { scaledQuickHPAmount } from "./quickHpCore.js";
import { classFeatureEffectPlan, sanitizeCharacterBuild } from "./classFeatureCore.js";
import { emissaryProtects } from "./redemptionEmissary.js";
import { CLASS_FEATURE_BY_ID, CLASS_FEATURES, classFeatureAvailableForBuild, getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { featFeaturesForProfile, sanitizeFeats } from "./featCatalog.js";
import { SPECIES_FIELD, speciesDamageDefenses } from "./speciesTraitCore.js";
import { speciesConditionImmunities } from "./speciesConditionImmunityCore.js";

export const DAMAGE_DEFENSES_FIELD = "damageDefenses";

export const DAMAGE_TYPES = Object.freeze([
  Object.freeze({ id: "acid", label: "acido" }),
  Object.freeze({ id: "bludgeoning", label: "contundenti" }),
  Object.freeze({ id: "cold", label: "freddo" }),
  Object.freeze({ id: "fire", label: "fuoco" }),
  Object.freeze({ id: "force", label: "forza" }),
  Object.freeze({ id: "lightning", label: "fulmine" }),
  Object.freeze({ id: "necrotic", label: "necrotici" }),
  Object.freeze({ id: "piercing", label: "perforanti" }),
  Object.freeze({ id: "poison", label: "veleno" }),
  Object.freeze({ id: "psychic", label: "psichici" }),
  Object.freeze({ id: "radiant", label: "radiosi" }),
  Object.freeze({ id: "slashing", label: "taglienti" }),
  Object.freeze({ id: "thunder", label: "tuono" }),
]);
const TYPE_IDS = new Set(DAMAGE_TYPES.map((type) => type.id));
// Precedence when a type is listed twice: immunity wins, then resistance, then vulnerability.
const DEFENSE_LISTS = Object.freeze([
  ["immunities", "immunity"],
  ["resistances", "resistance"],
  ["vulnerabilities", "vulnerability"],
]);
// Resistance and vulnerability to the same type from two sources (a tiefling under the Tomb of Levistus, lotto M6): both
// count, as the PHB 2014 says, halved and then doubled. Immunity still wins over both.
export const RESISTANCE_VULNERABILITY = "resistance-vulnerability";
export const DAMAGE_DEFENSE_LABELS = Object.freeze({ immunity: "Imm.", resistance: "Res.", vulnerability: "Vuln.", [RESISTANCE_VULNERABILITY]: "Res. e Vuln." });

export function damageTypeLabel(type) {
  return DAMAGE_TYPES.find((entry) => entry.id === type)?.label || String(type || "");
}

// both: a type keeps its resistance and its vulnerability together (the defenses a creature has from all its sources);
// without it, as the sheet stores them, one defense for each type.
function cleanDamageDefenses(value, { both = false } = {}) {
  const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const seen = new Set();
  const result = {};
  for (const [list] of DEFENSE_LISTS) {
    const listed = new Set();
    result[list] = (Array.isArray(source[list]) ? source[list] : [])
      .map((type) => String(type || "").trim().toLowerCase())
      .filter((type) => TYPE_IDS.has(type) && !listed.has(type) && listed.add(type)
        && (!seen.has(type) || (both && list === "vulnerabilities" && !result.immunities.includes(type))))
      .sort((left, right) => DAMAGE_TYPES.findIndex((entry) => entry.id === left) - DAMAGE_TYPES.findIndex((entry) => entry.id === right));
    for (const type of result[list]) seen.add(type);
  }
  return result;
}

export function sanitizeDamageDefenses(value) {
  return cleanDamageDefenses(value);
}

export function hasDamageDefenses(value) {
  const defenses = sanitizeDamageDefenses(value);
  return DEFENSE_LISTS.some(([list]) => defenses[list].length > 0);
}

export function damageDefenseFor(defenses, type) {
  const clean = cleanDamageDefenses(defenses, { both: true });
  if (clean.immunities.includes(type)) return "immunity";
  const resisted = clean.resistances.includes(type);
  const vulnerable = clean.vulnerabilities.includes(type);
  return resisted && vulnerable ? RESISTANCE_VULNERABILITY : resisted ? "resistance" : vulnerable ? "vulnerability" : null;
}

// Order follows the 2024 rules: other modifiers (save halving) first, then resistance, then vulnerability.
// Every step uses the shared floor policy, so UI previews and commits always agree.
export function componentDamageAfterDefense(inputAmount, outcomeFactor, defense) {
  const afterOutcome = scaledQuickHPAmount(inputAmount, outcomeFactor);
  if (defense === "immunity") return 0;
  if (defense === "resistance") return scaledQuickHPAmount(afterOutcome, "half");
  if (defense === "vulnerability") return scaledQuickHPAmount(afterOutcome, "double");
  if (defense === RESISTANCE_VULNERABILITY) return scaledQuickHPAmount(scaledQuickHPAmount(afterOutcome, "half"), "double");
  return afterOutcome;
}

// A passive class feature gives its defense while the card's class and level enable it, as a species' trait does (Purity
// of Body, Soul of the Forge): passiveMechanics.damageDefenses in the catalog, never written on the card. One that depends
// on an option the sheet saves (Storm Soul's environment, the genie's kind) is in passiveMechanics.damageDefensesByOption,
// keyed by the option's feature id. Two more hold only against some damage: nonmagicalDamageDefenses against nonmagical
// weapons or attacks (Avatar of Battle; Saint of Forge and Fire, its heavy armor taken as worn), and spellDamageResistance
// against the damage of spells (the Abjurer's Spell Resistance). conditionImmunities are the conditions it keeps away (Purity
// of Body: Avvelenato), evasion the rogue's, the monk's and the hunter's Evasion. The catalog is read at call time only: the
// modules import each other.
const PASSIVE_DEFENSE_FIELDS = Object.freeze(["damageDefenses", "damageDefensesByOption", "nonmagicalDamageDefenses", "spellDamageResistance",
  "conditionImmunities", "diseaseImmunity", "evasion"]);
let passiveDefenseFeatures = null;
// A feat's passive defenses (Infernal Constitution, lot F7-1 of docs/STUDIO_TALENTI.md) count as a class feature's, the feat
// on the card being enough.
const hasPassiveDefense = (feature) => PASSIVE_DEFENSE_FIELDS.some((field) => feature.passiveMechanics?.[field]);
function classFeaturePassiveProfile(card) {
  const build = sanitizeCharacterBuild(card?.characterBuild);
  const feats = featFeaturesForProfile(card).filter(hasPassiveDefense);
  passiveDefenseFeatures ??= CLASS_FEATURES.filter(hasPassiveDefense);
  const classes = build.length > 0 && passiveDefenseFeatures.some((feature) => classFeatureAvailableForBuild(feature, build));
  if (!classes && !feats.length) return null;
  const enabled = classes ? new Set(getEnabledClassFeatures(card).map((feature) => feature.id)) : new Set();
  const features = [...passiveDefenseFeatures.filter((feature) => enabled.has(feature.id)), ...feats];
  return {
    defenses: mergeDamageDefenses(...features.flatMap((feature) => [
      feature.passiveMechanics.damageDefenses,
      ...Object.entries(feature.passiveMechanics.damageDefensesByOption || {})
        .filter(([optionId]) => enabled.has(optionId))
        .map(([, defenses]) => defenses),
    ])),
    nonmagical: mergeDamageDefenses(...features
      .filter(feature=>feature.id!==FORGE_SAINT || card.barbarianEquipment==="heavy")
      .map(feature=>feature.passiveMechanics.nonmagicalDamageDefenses)),
    spellResistance: features.some((feature) => feature.passiveMechanics.spellDamageResistance === true),
    conditionImmunities: [...new Set(features.flatMap((feature) => feature.passiveMechanics.conditionImmunities || []))],
    diseaseImmune: features.some(feature => feature.passiveMechanics.diseaseImmunity === true),
    evasion: features.some((feature) => feature.passiveMechanics.evasion === true),
  };
}
export function classFeaturePassiveDamageDefenses(card) {
  return classFeaturePassiveProfile(card)?.defenses ?? null;
}
export function classFeatureNonmagicalDamageDefenses(card) {
  return classFeaturePassiveProfile(card)?.nonmagical ?? null;
}
export function diseaseImmune(card) {
  return classFeaturePassiveProfile(card)?.diseaseImmune === true;
}
export function classFeatureConditionImmunities(card) {
  return classFeaturePassiveProfile(card)?.conditionImmunities ?? [];
}
// The conditions a creature is immune to from its card: its species' (a yuan-ti) and its class features' (a monk of 10th
// level), never written on the card. The effects engine never adds them, whatever their source.
export function creatureConditionImmunities(card) {
  return [...new Set([...speciesConditionImmunities(card?.[SPECIES_FIELD]), ...classFeatureConditionImmunities(card)])];
}

// The Actor Profile's own defenses plus the passive ones of its species (a dragonborn's ancestry resistance) and of its
// class features. A defense against nonmagical damage only counts here like any other, as a monster's does: spells and the GM
// get through it (nonmagicalDefenseMarker).
export function profileDamageDefenses(card) {
  const passive = classFeaturePassiveProfile(card);
  return mergeDamageDefenses(card?.[DAMAGE_DEFENSES_FIELD], speciesDamageDefenses(card?.[SPECIES_FIELD]),
    passive?.defenses, passive?.nonmagical);
}

export function profileDamageDefensesForItem(item, metaKey) {
  return profileDamageDefenses(item?.metadata?.[metaKey]?.initiativeCard);
}

// A class feature's pill keeps no defense in the token (the user's choice, 06/11): while it is active, its defense is read
// from the catalog, in effectPlan.damageDefenses of its feature (of the chosen option, if any). An aura's member reads the
// damageDefenses of the targetEffect whose condition it bears, since its pill does not say the option. Neither field
// reaches a pill: classFeatureEffectProjection copies only the plan's mechanics. The pill types and the aura's effect id
// are those of classFeatureAuraCore.js (CLASS_FEATURE_AREA_EFFECT_TYPE, classFeatureAuraEffectId), not imported so that
// this module does not load the areas. The catalog is read at call time only: the modules import each other.
const CLASS_FEATURE_PILL_TYPE = "class-feature";
const CLASS_FEATURE_AREA_PILL_TYPE = "class-feature-area";
const CLASS_FEATURE_AREA_SUFFIX = ":area";
// The catalog's effect behind a pill: the plan of its feature, or the aura's target effect (with damageDefenses or
// spellDamageResistance, the Aura of Warding's) whose condition the member bears.
function classFeaturePillCatalogEffect(instance) {
  const effectId = String(instance?.effectId || "").trim();
  if (instance?.type === CLASS_FEATURE_PILL_TYPE) {
    const feature = CLASS_FEATURE_BY_ID.get(effectId);
    return feature ? classFeatureEffectPlan(feature, instance.choiceId) : null;
  }
  if (instance?.type !== CLASS_FEATURE_AREA_PILL_TYPE || !effectId.endsWith(CLASS_FEATURE_AREA_SUFFIX)) return null;
  const feature = CLASS_FEATURE_BY_ID.get(effectId.slice(0, -CLASS_FEATURE_AREA_SUFFIX.length));
  const condition = String(instance.condition || "").trim();
  const options = Array.isArray(feature?.choiceOptions) ? feature.choiceOptions : [];
  return [feature?.effectPlan, ...options.map((option) => option?.effectPlan)]
    .map((plan) => plan?.targetEffect)
    .find((effect) => (effect?.damageDefenses || effect?.spellDamageResistance) && effect.conditionName === condition) ?? null;
}
export function classFeaturePillDamageDefenses(instance) {
  return classFeaturePillCatalogEffect(instance)?.damageDefenses ?? null;
}

function activeConditionInstances(item, metaKey) {
  const value = item?.metadata?.[metaKey]?.conditions;
  const instances = Array.isArray(value) ? value : Array.isArray(value?.instances) ? value.instances : [];
  return instances.filter((instance) => instance && instance.active !== false);
}

// Resistance to the damage of spells (the Abjurer's Spell Resistance, the Aura of Warding): every type, but only the damage
// of a spell reads it (magicalDamageDefensesForItem, the attack console's spells). From the profile or from an active pill.
export const SPELL_DAMAGE_RESISTANCE = Object.freeze({ resistances: Object.freeze(DAMAGE_TYPES.map((type) => type.id)) });
export function spellDamageResistanceForItem(item, metaKey) {
  if (classFeaturePassiveProfile(item?.metadata?.[metaKey]?.initiativeCard)?.spellResistance) return true;
  return activeConditionInstances(item, metaKey)
    .some((instance) => classFeaturePillCatalogEffect(instance)?.spellDamageResistance === true);
}
// Ancestral Protectors affects only attacks against someone other than the guardian.
export function protectedByAncestors(attacker,target,metaKey) {
  return !!target?.id && activeConditionInstances(attacker,metaKey).some(c=>
    c.effectId===PROTECTORS && c.sourceId && c.sourceId!==target.id);
}

function graveCurses(attacker,target,metaKey) {
  if (!attacker?.id) return [];
  const side=graveSide(attacker.metadata?.[metaKey]?.attitude);
  return activeConditionInstances(target,metaKey).filter(c=>c.effectId===GRAVE_PATH && c.sourceId &&
    (c.sourceId===attacker.id || (side && side===c.mechanics?.graveSide)));
}
export const graveAttack=(attacker,target,key)=>graveCurses(attacker,target,key).length>0;
export function graveHit(attacker,target,key,outcome) {
  if (!["hit","critical"].includes(outcome)) return [];
  const removals=graveCurses(attacker,target,key).map(c=>({itemId:target.id,instanceId:c.id}));
  return removals.length ? [{type:"condition:remove-instances",removals}] : [];
}

export const GRAVE_VULNERABILITY=Object.freeze({vulnerabilities:Object.freeze(DAMAGE_TYPES.map(t=>t.id))});

export function attackDefensesFor(defenses,attacker,target,metaKey,bypassedPhysical=[],source=attacker) {
  const ward=protectedByAncestors(attacker,target,metaKey) || emissaryProtects(target,source);
  const cursed=graveAttack(attacker,target,metaKey);
  if (!ward && !cursed) return defenses;
  // Bypass only the original nonmagical defenses, before adding effects of this attack.
  const keep=t=>!bypassedPhysical.includes(t);
  const base=bypassedPhysical.length ? {...defenses,immunities:(defenses.immunities || []).filter(keep),
    resistances:(defenses.resistances || []).filter(keep)} : defenses;
  return mergeDamageDefenses(base,ward ? SPELL_DAMAGE_RESISTANCE : {},
    cursed ? GRAVE_VULNERABILITY : {});
}

// The defenses against a spell's damage: a creature that resists spells resists every type, unless it is immune.
export function withSpellDamageResistance(defenses, item, metaKey) {
  return spellDamageResistanceForItem(item, metaKey) ? mergeDamageDefenses(defenses, SPELL_DAMAGE_RESISTANCE) : defenses;
}

// Active effects (species traits, consumables, buffs) may grant defenses through
// instance.mechanics.damageDefenses, the same shape as the Actor Profile field; a class feature's pill, from the catalog.
export function effectDamageDefensesForItem(item, metaKey) {
  const card=item?.metadata?.[metaKey]?.initiativeCard;
  const heavy = card?.barbarianEquipment === "heavy";
  const instances=activeConditionInstances(item, metaKey);
  // One form, including its passive defenses. Keep reading the separate effect in older saves.
  const mantle=instances.some(c=>c.type===CLASS_FEATURE_PILL_TYPE && c.effectId===STARRY)
    ? getEnabledClassFeatures(card).find(f=>f.id===FULL_OF_STARS)?.effectPlan?.damageDefenses : null;
  return mergeDamageDefenses(mantle,...instances
    .filter(instance => !heavy || instance.type !== CLASS_FEATURE_PILL_TYPE || instance.effectId !== "barbaro-ira")
    .flatMap((instance) => [instance.mechanics?.[DAMAGE_DEFENSES_FIELD], classFeaturePillDamageDefenses(instance)]));
}

// Union of several defense sets: immunity wins; a resistance and a vulnerability to the same type both stay (lotto M6).
export function mergeDamageDefenses(...sets) {
  const lists = { immunities: [], resistances: [], vulnerabilities: [] };
  for (const set of sets) {
    const clean = cleanDamageDefenses(set, { both: true });
    for (const [list] of DEFENSE_LISTS) lists[list].push(...clean[list]);
  }
  return cleanDamageDefenses(lists, { both: true });
}

// Lot F7-2 of docs/STUDIO_TALENTI.md (decisions D12, N1, N2): the resistances an attacker's damage ignores, not the immunity
// nor the vulnerability. Elemental Adept: the type chosen for each copy of the feat, on a spell's damage; Poisoner: poison,
// on any damage the character deals. [{ type, source }], one per type, the first source kept.
export const ELEMENTAL_ADEPT_SOURCE = "Adepto Elementale";
export const POISONER_SOURCE = "Maestria dei Veleni";
export function featResistanceBypass(card, { spell = false } = {}) {
  const feats = sanitizeFeats(card?.feats);
  const rows = [
    ...(spell ? feats.filter((entry) => entry.id === "adepto-elementale" && TYPE_IDS.has(entry.choice?.damageType))
      .map((entry) => ({ type: entry.choice.damageType, source: ELEMENTAL_ADEPT_SOURCE })) : []),
    ...(feats.some((entry) => entry.id === "maestria-dei-veleni") ? [{ type: "poison", source: POISONER_SOURCE }] : []),
  ];
  return rows.filter((row, index) => rows.findIndex((other) => other.type === row.type) === index);
}
export function featResistanceBypassForItem(item, metaKey, options = {}) {
  return featResistanceBypass(item?.metadata?.[metaKey]?.initiativeCard, options);
}
// The defenses with those resistances taken away: immunity stays; a type both resisted and vulnerable stays vulnerable.
// bypassed: the types whose resistance alone went (struck through in view, N1), with their source; kept: the types the GM
// applies again to this damage.
export function withResistanceBypass(defenses, bypass = [], kept = []) {
  const clean = cleanDamageDefenses(defenses, { both: true });
  const again = new Set(Array.isArray(kept) ? kept : []);
  const rows = (Array.isArray(bypass) ? bypass : []).filter((row) => row && TYPE_IDS.has(row.type) && !again.has(row.type)
    && clean.resistances.includes(row.type) && !clean.immunities.includes(row.type));
  if (!rows.length) return defenses;
  const types = new Set(rows.map((row) => row.type));
  return {
    immunities: [...clean.immunities],
    resistances: clean.resistances.filter((type) => !types.has(type)),
    vulnerabilities: [...clean.vulnerabilities],
    bypassed: rows.filter((row) => !clean.vulnerabilities.includes(row.type)).map((row) => ({ type: row.type, source: row.source })),
  };
}

// Lot F7-3 of docs/STUDIO_TALENTI.md (rule R3 of §7.30, decisions D11, N4, N5): Heavy Armor Master. The bludgeoning,
// piercing and slashing damage a creature with the feat takes from a nonmagical weapon is 3 less, on their sum, never below
// 0, cut from the first of them: before the reactions and the defenses (PHB 2014: resistance after every other modifier).
// The heavy armor is taken as worn; the GM takes the row off for one attack with its chip: HEAVY_ARMOR_DEFENSE among the
// ignored defenses, as Evasion. weapon: the attack is a nonmagical weapon's (the caller knows). inputs as written (numbers or
// strings, null for a miss); returns them reduced, whether the feat applies, and { before, after, amount } when there was
// something to reduce.
export const HEAVY_ARMOR_DEFENSE = "heavy-armor-master";
export const HEAVY_ARMOR_MASTER_NAME = "Maestro delle Armature Pesanti";
export const HEAVY_ARMOR_REDUCTION = 3;
const HEAVY_ARMOR_TYPES = new Set(["bludgeoning", "piercing", "slashing"]);
export function heavyArmorMasterForItem(item, metaKey) {
  return sanitizeFeats(item?.metadata?.[metaKey]?.initiativeCard?.feats).some((entry) => entry.id === "maestro-delle-armature-pesanti");
}
export function heavyArmorInputs(components = [], inputs = {}, { item = null, metaKey = "", weapon = false, ignoredTypes = [] } = {}) {
  const applies = weapon === true && heavyArmorMasterForItem(item, metaKey);
  const off = (Array.isArray(ignoredTypes) ? ignoredTypes : []).includes(HEAVY_ARMOR_DEFENSE);
  if (!applies || off) return { inputs, applies, off: applies && off, reduction: null };
  const written = (value) => value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value));
  const ids = (Array.isArray(components) ? components : [])
    .filter((component) => HEAVY_ARMOR_TYPES.has(component?.type) && written(inputs?.[component.id])).map((component) => component.id);
  if (!ids.length) return { inputs, applies, off: false, reduction: null };
  const next = { ...inputs };
  let left = HEAVY_ARMOR_REDUCTION;
  let before = 0;
  for (const id of ids) {
    const value = Math.max(0, Math.floor(Number(inputs[id])));
    const cut = Math.min(left, value);
    before += value;
    left -= cut;
    next[id] = typeof inputs[id] === "string" ? String(value - cut) : value - cut;
  }
  const amount = HEAVY_ARMOR_REDUCTION - left;
  return { inputs: next, applies, off: false, reduction: { before, after: before - amount, amount } };
}

// Effective defenses: the Actor Profile plus every active effect. The profile itself is never rewritten.
export function damageDefensesForItem(item, metaKey) {
  return mergeDamageDefenses(profileDamageDefensesForItem(item, metaKey), effectDamageDefensesForItem(item, metaKey));
}

// Defenses that matter for these components, minus the ones the GM chose to ignore for this resolution.
export function relevantDamageDefenses(defenses, components = [], ignoredTypes = []) {
  const ignored = new Set(Array.isArray(ignoredTypes) ? ignoredTypes : []);
  return components
    .map((component) => ({ type: component.type, defense: damageDefenseFor(defenses, component.type) }))
    .filter((row, index, rows) => row.defense && rows.findIndex((other) => other.type === row.type) === index)
    .map((row) => ({ ...row, ignored: ignored.has(row.type) }));
}

// Evasion is a defense the Actor Profile derives from the class build: the class features with passiveMechanics.evasion in
// the catalog (the rogue's and the monk's Evasion at 7th level, enabled by default; the hunter's Superior Hunter's Defense at
// 15th, when Evasion is its option), as getEnabledClassFeatures enables them. A monster has it from its card (monster.evasion).
// It applies to any effect whose DEX save halves the damage: success → no damage, failure → half.
export const EVASION_DEFENSE = "evasion";
export const EVASION_FEATURE = Object.freeze({ id: "ladro-elusione", classId: "ladro", minimumLevel: 7 });
export function actorHasEvasion(card) {
  return classFeaturePassiveProfile(card)?.evasion === true;
}
export function creatureHasEvasion(card) {
  return actorHasEvasion(card) || card?.monster?.evasion === true;
}
export function evasionForItem(item, metaKey) {
  return creatureHasEvasion(item?.metadata?.[metaKey]?.initiativeCard);
}
export function evasionAppliesTo(execution) {
  return execution?.save?.ability === "dex" && execution?.success === "half";
}
export function evasionFactor(factor) {
  return factor === "full" ? "half" : factor === "half" ? "zero" : factor;
}

// A monster's defense that holds only against nonmagical weapons (card.monster.nonmagicalDefenses) is an ordinary entry of
// its damage defenses, as Stoneskin's is: it counts unless ignored. This only says so on the rows that show it.
const NONMAGICAL_MATERIAL_LABELS = Object.freeze({ silvered: "d'argento", adamantine: "di adamantio" });
export function nonmagicalDefenseText(except = []) {
  const materials = (Array.isArray(except) ? except : []).map((material) => NONMAGICAL_MATERIAL_LABELS[material]).filter(Boolean);
  return ["non magici", ...materials].join(" né ");
}
// The types whose defense holds only against nonmagical damage ({ types, except }): a monster's, as its card says, or a
// character's from a class feature (Avatar of Battle), unless another of its sources resists or ignores the type as well.
// covering: the defenses of its active effects (Rage's resistance holds against magic too).
export function nonmagicalDefenseMarker(card, covering = null) {
  const monster = card?.monster?.nonmagicalDefenses;
  if (Array.isArray(monster?.types) && monster.types.length) return monster;
  const passive = classFeaturePassiveProfile(card);
  if (!passive) return null;
  const limited = passive.nonmagical;
  const others = mergeDamageDefenses(card?.[DAMAGE_DEFENSES_FIELD], speciesDamageDefenses(card?.[SPECIES_FIELD]), passive.defenses, covering);
  const types = DEFENSE_LISTS.flatMap(([list]) => limited[list])
    .filter((type) => !["immunity", "resistance", RESISTANCE_VULNERABILITY].includes(damageDefenseFor(others, type)));
  return types.length ? { types, except: [] } : null;
}
export function nonmagicalDefenseMarkerForItem(item, metaKey) {
  return nonmagicalDefenseMarker(item?.metadata?.[metaKey]?.initiativeCard, effectDamageDefensesForItem(item, metaKey));
}
export function markNonmagicalDefenses(rows, card) {
  const marker = nonmagicalDefenseMarker(card);
  if (!Array.isArray(marker?.types) || !marker.types.length) return rows;
  return rows.map((row) => (marker.types.includes(row.type) ? { ...row, nonmagical: nonmagicalDefenseText(marker.except) } : row));
}

// short: the words of a chip on one line, "non magici" without its materials (its tooltip says them).
export function damageDefenseTag({ type, defense, nonmagical = "", short = false }) {
  const limit = !nonmagical ? "" : short ? " non magici" : ` (${nonmagical})`;
  return `${DAMAGE_DEFENSE_LABELS[defense] || defense} ${damageTypeLabel(type)}${limit}`;
}

// The same tag with what the defense did to the damage typed ("Res. taglienti: 10 → 5"): the tag alone while nothing is
// typed, or when the GM ignores it.
export function damageDefenseCount({ before = 0, after = 0, ignored = false, ...row }) {
  const tag = damageDefenseTag(row);
  return before > 0 && !ignored ? `${tag}: ${before} → ${after}` : tag;
}
