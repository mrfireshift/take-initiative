import OBR from "@owlbear-rodeo/sdk";
import { blessedCantrips } from "./paladinOptions.js";
import { sanitizeRangerTraining } from "./rangerTraining.js";
import { sanitizeExpertise } from "./classExpertise.js";
import { zealotDamage } from "./zealot.js";
import defaults from "./initiative-cards.json" with { type: "json" };
import { ID } from "./constants.js";
import {
  requireAppliedEffectsMutation,
  runEffectsMutation,
} from "./effectsMutations.js";
import { normalizeSpeedMeters } from "./speedCheckCore.js";
import {
  getConditionInstances,
  getExhaustionContributionLevel,
  getExhaustionLevel,
  reconcileExhaustionCondition,
  refreshConditionLabels,
} from "./conditions.js";
import { shouldRoomInitiativeCardWin } from "./initiativeCardConflict.js";
import {
  decodeInitiativeCardRegistryFromRoom,
  encodeInitiativeCardRegistryForRoom,
  findInitiativeCardRegistryEntry,
  initiativeCardQuickActionMemoryEligibleItems,
  initiativeCardQuickActionMemoryCandidates,
  initiativeCardRegistryKeys,
  mergeInitiativeCardRegistries,
  normalizeInitiativeCardRegistry,
  retainInitiativeCardRegistryWithinByteBudget,
  droppedInitiativeCardRegistryNames,
  resolveInitiativeCardActorMatch,
  roomScopedInitiativeCardRegistry,
  packInitiativeCardRegistryForRoom,
} from "./initiativeCardRegistryCore.js";
import {
  ACTOR_PROFILE_ID_FIELD,
  actorProfileIdFromItem,
  actorProfileIdForCardSave,
  actorProfileIdFromProfile,
  actorProfileIdFromRegistryEntry,
  createActorProfileId,
  isActorIdentityCandidate,
  FOLLOWS_CHARACTER_FIELD,
  isLegacyActorMigrationEligible,
  normalizeActorProfileId,
} from "./actorIdentityCore.js";
import { sanitizeQuickActions } from "./quickActionsCore.js";
import { sanitizeBossActionBinding } from "./bossActionProfileCore.js";
import { DAMAGE_DEFENSES_FIELD, sanitizeDamageDefenses, hasDamageDefenses } from "./damageDefensesCore.js";
import { ABILITY_MODIFIERS_FIELD, sanitizeAbilityModifiers, hasAbilityModifiers } from "./abilityModifiersCore.js";
import { SPECIES_FIELD, SPECIES_SPELL_ABILITY_FIELD, SUPERNATURAL_GIFT_FIELD, sanitizeSpecies, sanitizeSpeciesSpellAbility, sanitizeSupernaturalGift } from "./speciesTraitCore.js";
import { SPELLBOOK_FIELD, hasSpellbook, sanitizeSpellbook } from "./spellbookCore.js";
import { MONSTER_PROFILE_FIELD, isMonsterProfileCard, sanitizeMonsterProfile } from "./monsterProfileCore.js";
import { FEATS_FIELD, hasFeats, sanitizeFeats } from "./featCatalog.js";
import { TRANSFORMATION_FORMS_FIELD, sanitizeTransformationForms } from "./transformationFormsCore.js";
import { sanitizeBarbarianScores, sanitizeBarbarianEquipment, sanitizeMonkEquipment, OTHER_BONUSES_FIELD, sanitizeOtherBonuses, withDerivedCharacterStats } from "./characterDerivedStatsCore.js";
import { SENSES_CARD_FIELD, sanitizeSensesCorrection } from "./tokenSensesCorrectionCore.js";
import {
  sanitizeCharacterBuild,
  sanitizeEnabledClassFeatureIds,
} from "./classFeatureCore.js";
import {
  METADATA_OWNERSHIP,
  writeRoomMetadataKey,
} from "./metadataKeyScoped.js";
import { ACTOR_ARCHIVE_KIND_ACTOR, withLocalActorArchiveSection } from "./actorArchiveCore.js";
import { ACTOR_STATE_ARCHIVE_SECTION, rememberedActorAttitude } from "./actorStateArchiveCore.js";
import { actorIdentityMergedRegistry } from "./actorIdentityMergeCore.js";
import { actorArchiveEnabled, createActorArchiveStore, notifyActorArchiveDirty } from "./actorArchiveStore.js";
import { readActorArchiveServer, roomCardsBudgetBytes } from "./actorArchiveConfig.js";
import { droppedRoomCardsNoticeText, initiativeCardArchiveWrites, initiativeCardRegistryFromArchive } from "./initiativeCardArchiveCore.js";

const META_KEY = `${ID}/meta`;
const ROOM_CARD_KEY = `${ID}/initiativeCards`;
const LOCAL_CARD_KEY = `${ID}/initiativeCards/local`;
let initiativeCardWriteQueue = Promise.resolve();
let initiativeCardHydrationQueue = Promise.resolve();
const initiativeCardHydrationCompleted = new Set();
const initiativeCardHydrationInFlight = new Map();
export const INITIATIVE_CARD_FIELD = "initiativeCard";
export const SAVE_KEYS = ["str", "dex", "con", "int", "wis", "cha"];
// Insight and Investigation, passive (docs/STUDIO_INFO_RAPIDE_PG.md, D5): typed or imported like the passive Perception,
// optional like the defenses: a card without them keeps its shape.
export const PASSIVE_SKILL_FIELDS = Object.freeze(["passiveInsight", "passiveInvestigation"]);

export function initiativeCardNameKey(name) {
  return String(name || "")
    .replace(/^(\(\d+\)\s*)+/, "")
    .trim()
    .toLocaleLowerCase("it");
}

function optionalInteger(value, min, max) {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  return Math.max(min, Math.min(max, Math.round(number)));
}

function shortText(value, maxLength = 280) {
  return String(value ?? "")
    .replace(/\r\n?/g, "\n")
    .trim()
    .slice(0, maxLength);
}

export function sanitizeInitiativeCard(value) {
  const source = value && typeof value === "object" ? value : {};
  const saves = source.savingThrows && typeof source.savingThrows === "object"
    ? source.savingThrows
    : {};
  const normalized = {
    armorClass: optionalInteger(source.armorClass, 0, 99),
    passivePerception: optionalInteger(source.passivePerception, 0, 99),
    speed: normalizeSpeedMeters(source.speed),
    spellSaveDC: optionalInteger(source.spellSaveDC, 0, 99),
    spellAttackBonus: optionalInteger(source.spellAttackBonus, -99, 99),
    notes: shortText(source.notes),
    exhaustion: optionalInteger(source.exhaustion, 0, 5) ?? 0,
    quickActions: sanitizeQuickActions(source.quickActions),
    characterBuild: sanitizeCharacterBuild(source.characterBuild),
    enabledClassFeatureIds: sanitizeEnabledClassFeatureIds(source.enabledClassFeatureIds),
    classFeaturesConfigured: source.classFeaturesConfigured === true,
    savingThrows: Object.fromEntries(
      SAVE_KEYS.map((key) => [key, optionalInteger(saves[key], -99, 99)])
    ),
  };
  if (Object.hasOwn(source, "bossActionBinding")) normalized.bossActionBinding = sanitizeBossActionBinding(source.bossActionBinding);
  // Optional like the boss binding: profiles without defenses keep their previous shape.
  if (Object.hasOwn(source, DAMAGE_DEFENSES_FIELD)) normalized[DAMAGE_DEFENSES_FIELD] = sanitizeDamageDefenses(source[DAMAGE_DEFENSES_FIELD]);
  // Opzionale come le difese: i profili senza modificatori mantengono la forma precedente.
  if (Object.hasOwn(source, ABILITY_MODIFIERS_FIELD)) normalized[ABILITY_MODIFIERS_FIELD] = sanitizeAbilityModifiers(source[ABILITY_MODIFIERS_FIELD]);
  // Opzionale come le difese: null cancella la specie, i profili senza specie restano invariati.
  if (Object.hasOwn(source, SPECIES_FIELD)) normalized[SPECIES_FIELD] = sanitizeSpecies(source[SPECIES_FIELD]);
  // Come la specie: null cancella il dono soprannaturale, i profili senza dono restano invariati.
  if (Object.hasOwn(source, SUPERNATURAL_GIFT_FIELD)) normalized[SUPERNATURAL_GIFT_FIELD] = sanitizeSupernaturalGift(source[SUPERNATURAL_GIFT_FIELD]);
  // Come il dono: la caratteristica degli incantesimi di specie, solo se scelta o già presente.
  if (Object.hasOwn(source, SPECIES_SPELL_ABILITY_FIELD)) normalized[SPECIES_SPELL_ABILITY_FIELD] = sanitizeSpeciesSpellAbility(source[SPECIES_SPELL_ABILITY_FIELD]);
  // Opzionale come la specie: i profili senza incantesimi mantengono la forma precedente.
  if (Object.hasOwn(source, SPELLBOOK_FIELD)) normalized[SPELLBOOK_FIELD] = sanitizeSpellbook(source[SPELLBOOK_FIELD]);
  // Come la specie: null toglie lo statblock del mostro, le schede senza restano invariate.
  if (Object.hasOwn(source, MONSTER_PROFILE_FIELD)) normalized[MONSTER_PROFILE_FIELD] = sanitizeMonsterProfile(source[MONSTER_PROFILE_FIELD]);
  // «PNG ricorrente» (docs/STUDIO_RIUNIRE_IDENTITA.md): only on the cards that have it.
  if (Object.hasOwn(source, FOLLOWS_CHARACTER_FIELD)) normalized[FOLLOWS_CHARACTER_FIELD] = source[FOLLOWS_CHARACTER_FIELD] === true;
  // Come la specie: i talenti (featCatalog.js), solo se scelti o già presenti; un id sconosciuto resta.
  if (Object.hasOwn(source, FEATS_FIELD)) normalized[FEATS_FIELD] = sanitizeFeats(source[FEATS_FIELD]);
  // Come i talenti: le forme rapide di Forma Selvatica (transformationFormsCore.js, G37), solo se salvate o già presenti.
  if (Object.hasOwn(source, TRANSFORMATION_FORMS_FIELD)) {
    normalized[TRANSFORMATION_FORMS_FIELD] = sanitizeTransformationForms(source[TRANSFORMATION_FORMS_FIELD]);
  }
  // «Altri bonus» of the DC, the spell attack and the saves (characterDerivedStatsCore.js), only when given or present.
  if (Object.hasOwn(source,"monkKensei")) {
    const {weapons,brush} = source.monkKensei || {};
    normalized.monkKensei = {weapons:Array.isArray(weapons) ? weapons.slice(0,5).map(w=>shortText(w,60)) : [],
      brush:["painter","calligrapher"].includes(brush) ? brush : ""};
  }
  if (Object.hasOwn(source,"blessedCantrips")) normalized.blessedCantrips=blessedCantrips(source.blessedCantrips);
  if (Object.hasOwn(source,"rangerTraining")) normalized.rangerTraining=sanitizeRangerTraining(source.rangerTraining);
  if (Object.hasOwn(source,"classExpertise")) normalized.classExpertise=sanitizeExpertise(source.classExpertise);
  if (Object.hasOwn(source,"zealotDamage")) normalized.zealotDamage=zealotDamage(source.zealotDamage);
  if (Object.hasOwn(source,"barbarianScores")) normalized.barbarianScores=sanitizeBarbarianScores(normalized,source.barbarianScores);
  if (Object.hasOwn(source, "barbarianEquipment")) normalized.barbarianEquipment = sanitizeBarbarianEquipment(source.barbarianEquipment);
  if (Object.hasOwn(source, "monkEquipment")) normalized.monkEquipment = sanitizeMonkEquipment(source.monkEquipment);
  if (Object.hasOwn(source, OTHER_BONUSES_FIELD)) normalized[OTHER_BONUSES_FIELD] = sanitizeOtherBonuses(source[OTHER_BONUSES_FIELD]);
  // FV-8 of the VTT: the GM's correction of the senses, only when given or already there; null takes it away.
  if (Object.hasOwn(source, SENSES_CARD_FIELD)) normalized[SENSES_CARD_FIELD] = sanitizeSensesCorrection(source[SENSES_CARD_FIELD]);
  for (const field of PASSIVE_SKILL_FIELDS) {
    if (Object.hasOwn(source, field)) normalized[field] = optionalInteger(source[field], 0, 99);
  }
  const actorProfileId = actorProfileIdFromProfile(source);
  if (actorProfileId) normalized[ACTOR_PROFILE_ID_FIELD] = actorProfileId;
  // The DC, the spell attack and the saves the class tables give, never the typed ones (28/11).
  return withDerivedCharacterStats(normalized);
}

const defaultsByName = new Map(
  Object.entries(defaults || {}).map(([name, value]) => [
    initiativeCardNameKey(name),
    value,
  ])
);

function mergeProfile(base, value) {
  if (!value || typeof value !== "object") return sanitizeInitiativeCard(base);
  const cleanBase = sanitizeInitiativeCard(base);
  const cleanValue = sanitizeInitiativeCard(value);
  const merged = {
    armorClass: value.armorClass !== undefined ? cleanValue.armorClass : cleanBase.armorClass,
    passivePerception: value.passivePerception !== undefined
      ? cleanValue.passivePerception
      : cleanBase.passivePerception,
    speed: value.speed !== undefined ? cleanValue.speed : cleanBase.speed,
    spellSaveDC: value.spellSaveDC !== undefined
      ? cleanValue.spellSaveDC
      : cleanBase.spellSaveDC,
    spellAttackBonus: value.spellAttackBonus !== undefined
      ? cleanValue.spellAttackBonus
      : cleanBase.spellAttackBonus,
    notes: value.notes !== undefined ? cleanValue.notes : cleanBase.notes,
    exhaustion: value.exhaustion !== undefined ? cleanValue.exhaustion : cleanBase.exhaustion,
    quickActions: value.quickActions !== undefined
      ? cleanValue.quickActions
      : cleanBase.quickActions,
    characterBuild: value.characterBuild !== undefined
      ? cleanValue.characterBuild
      : cleanBase.characterBuild,
    enabledClassFeatureIds: value.enabledClassFeatureIds !== undefined
      ? cleanValue.enabledClassFeatureIds
      : cleanBase.enabledClassFeatureIds,
    classFeaturesConfigured: value.classFeaturesConfigured !== undefined
      ? cleanValue.classFeaturesConfigured
      : cleanBase.classFeaturesConfigured,
    savingThrows: Object.fromEntries(SAVE_KEYS.map((key) => [
      key,
      value.savingThrows?.[key] !== undefined
        ? cleanValue.savingThrows[key]
        : cleanBase.savingThrows[key],
    ])),
  };
  if (Object.hasOwn(value, "bossActionBinding") || Object.hasOwn(base || {}, "bossActionBinding")) {
    merged.bossActionBinding = value.bossActionBinding !== undefined ? cleanValue.bossActionBinding : cleanBase.bossActionBinding;
  }
  if (Object.hasOwn(value, DAMAGE_DEFENSES_FIELD) || Object.hasOwn(base || {}, DAMAGE_DEFENSES_FIELD)) {
    merged[DAMAGE_DEFENSES_FIELD] = value[DAMAGE_DEFENSES_FIELD] !== undefined ? cleanValue[DAMAGE_DEFENSES_FIELD] : cleanBase[DAMAGE_DEFENSES_FIELD];
  }
  if (Object.hasOwn(value, ABILITY_MODIFIERS_FIELD) || Object.hasOwn(base || {}, ABILITY_MODIFIERS_FIELD)) {
    merged[ABILITY_MODIFIERS_FIELD] = value[ABILITY_MODIFIERS_FIELD] !== undefined ? cleanValue[ABILITY_MODIFIERS_FIELD] : cleanBase[ABILITY_MODIFIERS_FIELD];
  }
  if (Object.hasOwn(value, SPECIES_FIELD) || Object.hasOwn(base || {}, SPECIES_FIELD)) {
    merged[SPECIES_FIELD] = value[SPECIES_FIELD] !== undefined ? cleanValue[SPECIES_FIELD] : cleanBase[SPECIES_FIELD];
  }
  if (Object.hasOwn(value, SUPERNATURAL_GIFT_FIELD) || Object.hasOwn(base || {}, SUPERNATURAL_GIFT_FIELD)) {
    merged[SUPERNATURAL_GIFT_FIELD] = value[SUPERNATURAL_GIFT_FIELD] !== undefined ? cleanValue[SUPERNATURAL_GIFT_FIELD] : cleanBase[SUPERNATURAL_GIFT_FIELD];
  }
  if (Object.hasOwn(value, SPECIES_SPELL_ABILITY_FIELD) || Object.hasOwn(base || {}, SPECIES_SPELL_ABILITY_FIELD)) {
    merged[SPECIES_SPELL_ABILITY_FIELD] = value[SPECIES_SPELL_ABILITY_FIELD] !== undefined ? cleanValue[SPECIES_SPELL_ABILITY_FIELD] : cleanBase[SPECIES_SPELL_ABILITY_FIELD];
  }
  if (Object.hasOwn(value, SPELLBOOK_FIELD) || Object.hasOwn(base || {}, SPELLBOOK_FIELD)) {
    merged[SPELLBOOK_FIELD] = value[SPELLBOOK_FIELD] !== undefined ? cleanValue[SPELLBOOK_FIELD] : cleanBase[SPELLBOOK_FIELD];
  }
  if (Object.hasOwn(value, MONSTER_PROFILE_FIELD) || Object.hasOwn(base || {}, MONSTER_PROFILE_FIELD)) {
    merged[MONSTER_PROFILE_FIELD] = value[MONSTER_PROFILE_FIELD] !== undefined ? cleanValue[MONSTER_PROFILE_FIELD] : cleanBase[MONSTER_PROFILE_FIELD];
  }
  if (Object.hasOwn(value, FOLLOWS_CHARACTER_FIELD) || Object.hasOwn(base || {}, FOLLOWS_CHARACTER_FIELD)) {
    merged[FOLLOWS_CHARACTER_FIELD] = value[FOLLOWS_CHARACTER_FIELD] !== undefined ? cleanValue[FOLLOWS_CHARACTER_FIELD] : cleanBase[FOLLOWS_CHARACTER_FIELD];
  }
  if (Object.hasOwn(value, FEATS_FIELD) || Object.hasOwn(base || {}, FEATS_FIELD)) {
    merged[FEATS_FIELD] = value[FEATS_FIELD] !== undefined ? cleanValue[FEATS_FIELD] : cleanBase[FEATS_FIELD];
  }
  if (Object.hasOwn(value, TRANSFORMATION_FORMS_FIELD) || Object.hasOwn(base || {}, TRANSFORMATION_FORMS_FIELD)) {
    merged[TRANSFORMATION_FORMS_FIELD] = value[TRANSFORMATION_FORMS_FIELD] !== undefined
      ? cleanValue[TRANSFORMATION_FORMS_FIELD] : cleanBase[TRANSFORMATION_FORMS_FIELD];
  }
  if (Object.hasOwn(value, SENSES_CARD_FIELD) || Object.hasOwn(base || {}, SENSES_CARD_FIELD)) {
    merged[SENSES_CARD_FIELD] = value[SENSES_CARD_FIELD] !== undefined ? cleanValue[SENSES_CARD_FIELD] : cleanBase[SENSES_CARD_FIELD];
  }
  if (Object.hasOwn(value,"monkKensei") || Object.hasOwn(base || {},"monkKensei")) {
    merged.monkKensei = value.monkKensei !== undefined ? cleanValue.monkKensei : cleanBase.monkKensei;
  }
  if (Object.hasOwn(value,"blessedCantrips") || Object.hasOwn(base || {},"blessedCantrips"))
    merged.blessedCantrips=value.blessedCantrips!==undefined ? cleanValue.blessedCantrips : cleanBase.blessedCantrips;
  if (Object.hasOwn(value,"rangerTraining") || Object.hasOwn(base || {},"rangerTraining"))
    merged.rangerTraining=value.rangerTraining!==undefined ? cleanValue.rangerTraining : cleanBase.rangerTraining;
  if (Object.hasOwn(value,"classExpertise") || Object.hasOwn(base || {},"classExpertise"))
    merged.classExpertise=value.classExpertise!==undefined ? cleanValue.classExpertise : cleanBase.classExpertise;
  if (Object.hasOwn(value,"zealotDamage") || Object.hasOwn(base || {},"zealotDamage"))
    merged.zealotDamage=value.zealotDamage!==undefined ? cleanValue.zealotDamage : cleanBase.zealotDamage;
  if (Object.hasOwn(value,"barbarianScores") || Object.hasOwn(base || {},"barbarianScores")) {
    merged.barbarianScores=sanitizeBarbarianScores(merged,value.barbarianScores!==undefined ? value.barbarianScores : cleanBase.barbarianScores);
  }
  if (Object.hasOwn(value, "barbarianEquipment") || Object.hasOwn(base || {}, "barbarianEquipment")) {
    merged.barbarianEquipment = value.barbarianEquipment !== undefined ? cleanValue.barbarianEquipment : cleanBase.barbarianEquipment;
  }
  if (Object.hasOwn(value, "monkEquipment") || Object.hasOwn(base || {}, "monkEquipment")) {
    merged.monkEquipment = value.monkEquipment !== undefined ? cleanValue.monkEquipment : cleanBase.monkEquipment;
  }
  if (Object.hasOwn(value, OTHER_BONUSES_FIELD) || Object.hasOwn(base || {}, OTHER_BONUSES_FIELD)) {
    merged[OTHER_BONUSES_FIELD] = value[OTHER_BONUSES_FIELD] !== undefined ? cleanValue[OTHER_BONUSES_FIELD] : cleanBase[OTHER_BONUSES_FIELD];
  }
  for (const field of PASSIVE_SKILL_FIELDS) {
    if (Object.hasOwn(value, field) || Object.hasOwn(base || {}, field)) {
      merged[field] = value[field] !== undefined ? cleanValue[field] ?? null : cleanBase[field] ?? null;
    }
  }
  const actorProfileId = actorProfileIdFromProfile(value) || actorProfileIdFromProfile(base);
  if (actorProfileId) merged[ACTOR_PROFILE_ID_FIELD] = actorProfileId;
  // The merged classes, modifiers and feats decide, as in sanitizeInitiativeCard.
  return withDerivedCharacterStats(merged);
}

function profileWithDefaults(name, value) {
  const base = defaultsByName.get(initiativeCardNameKey(name)) || {};
  return mergeProfile(base, value);
}

function roomEntryProfile(entry) {
  if (!entry || typeof entry !== "object") return null;
  return entry.profile && typeof entry.profile === "object" ? entry.profile : entry;
}

// Lot A7 of docs/PIANO_ARCHIVIO_ATTORI.md (G1, G3): with this room's actor archive in use (on, the room known), the old copy of the browser, shared by every
// room, is neither read nor written: a newer card of another room no longer wins here. Archive off: as before.
// Only after the archive was read: with IndexedDB unavailable or failing, the old copy stays the safety net (A1).
let initiativeCardArchiveReadOk = false;
function oldLocalCardCopyRetired() {
  return initiativeCardArchiveReadOk && !!initiativeCardArchive();
}

function readLocalInitiativeCards() {
  if (oldLocalCardCopyRetired()) return {};
  return readOldLocalInitiativeCardCopy();
}

// The old copy as the browser holds it, retired or not: for DG-0 of the VTT, which brings its monsters into the archive.
function readOldLocalInitiativeCardCopy() {
  try {
    if (typeof localStorage === "undefined") return {};
    return normalizeInitiativeCardRegistry(
      JSON.parse(localStorage.getItem(LOCAL_CARD_KEY) || "{}")
    );
  } catch {
    return {};
  }
}

function profileWithConditionFallback(name, value, conditions) {
  const profile = profileWithDefaults(name, value);
  const hasStoredExhaustion = Object.prototype.hasOwnProperty.call(value || {}, "exhaustion");
  if (!hasStoredExhaustion) {
    profile.exhaustion = getExhaustionLevel(conditions);
  } else {
    profile.exhaustion = Math.min(
      5,
      Math.max(0, Number(profile.exhaustion) || 0) + getExhaustionContributionLevel(conditions),
    );
  }
  return profile;
}

function profileForStorage(name, value, conditions) {
  const profile = profileWithConditionFallback(name, value, conditions);
  const normalized = {
    ...profile,
    exhaustion: Math.max(
      0,
      Number(profile.exhaustion || 0) - getExhaustionContributionLevel(conditions),
    ),
  };
  return normalized;
}

const INITIATIVE_CARD_KNOWN_FIELDS = new Set([
  "armorClass",
  "passivePerception",
  "speed",
  "spellSaveDC",
  "spellAttackBonus",
  "notes",
  "exhaustion",
  "quickActions",
  "bossActionBinding",
  DAMAGE_DEFENSES_FIELD,
  ABILITY_MODIFIERS_FIELD,
  SPECIES_FIELD,
  SUPERNATURAL_GIFT_FIELD,
  SPECIES_SPELL_ABILITY_FIELD,
  SPELLBOOK_FIELD,
  MONSTER_PROFILE_FIELD,
  FEATS_FIELD,
  TRANSFORMATION_FORMS_FIELD,
  OTHER_BONUSES_FIELD,
  "blessedCantrips",
  "rangerTraining",
  "classExpertise",
  "zealotDamage",
  "barbarianScores",
  "barbarianEquipment",
  "monkEquipment",
  "monkKensei",
  SENSES_CARD_FIELD,
  ...PASSIVE_SKILL_FIELDS,
  "characterBuild",
  "enabledClassFeatureIds",
  "classFeaturesConfigured",
  "savingThrows",
  ACTOR_PROFILE_ID_FIELD,
  "updatedAt",
]);

function preserveCardProfileUnknowns(...values) {
  const unknown = {};
  for (const value of values) {
    if (!value || typeof value !== "object" || Array.isArray(value)) continue;
    for (const [key, candidate] of Object.entries(value)) {
      if (!INITIATIVE_CARD_KNOWN_FIELDS.has(key)) unknown[key] = candidate;
    }
  }
  return unknown;
}

// DG-4b of the VTT (docs/STUDIO_DATI_DI_GIOCO.md, DG4-D5 (a)): the card the sheet's Salva makes from the editor's
// fields, as saveInitiativeCard merges them, without a token: a monster's model edited in the sheet.
export function mergeInitiativeCardFields(base, value) {
  return mergeStoredCardProfile(base, value);
}

function mergeStoredCardProfile(base, value) {
  const merged = mergeProfile(base, value);
  const actorProfileId = actorProfileIdFromProfile(merged)
    || actorProfileIdFromProfile(value)
    || actorProfileIdFromProfile(base);
  return {
    ...preserveCardProfileUnknowns(base, value),
    ...merged,
    ...(actorProfileId ? { [ACTOR_PROFILE_ID_FIELD]: actorProfileId } : {}),
  };
}

function sameInitiativeCardSemanticValue(left, right) {
  if (Object.is(left, right)) return true;
  if (!left || !right || typeof left !== "object" || typeof right !== "object") return false;
  if (Array.isArray(left) || Array.isArray(right)) {
    return Array.isArray(left)
      && Array.isArray(right)
      && left.length === right.length
      && left.every((entry, index) => sameInitiativeCardSemanticValue(entry, right[index]));
  }
  const leftKeys = Object.keys(left).filter((key) => key !== "updatedAt").sort();
  const rightKeys = Object.keys(right).filter((key) => key !== "updatedAt").sort();
  return leftKeys.length === rightKeys.length
    && leftKeys.every((key, index) => (
      key === rightKeys[index]
      && sameInitiativeCardSemanticValue(left[key], right[key])
    ));
}

function sameInitiativeCardStoredProfile(left, right) {
  return sameInitiativeCardSemanticValue(left, right);
}

function isAmbiguousInitiativeCardTransportError(error) {
  return error?.name === "BackgroundTransportError";
}

function hasLegacyQuickActionStorage(value) {
  return Array.isArray(value?.quickActions)
    && value.quickActions.some((action) => (
      action?.kind === "spell"
      && !Object.prototype.hasOwnProperty.call(action, "launchMode")
    ));
}

function storageQuickActions(cleanProfile, sourceProfile) {
  return hasLegacyQuickActionStorage(sourceProfile)
    ? sourceProfile.quickActions
    : cleanProfile.quickActions;
}

function storageQuickActionsForHydration(...profiles) {
  const sources = profiles.filter((value) => value && typeof value === "object");
  const legacySource = sources.find((source) => (
    hasLegacyQuickActionStorage(source)
    && source.quickActions.length > 0
  ));
  if (legacySource) return legacySource.quickActions;

  for (const source of sources) {
    const actions = sanitizeQuickActions(source.quickActions);
    if (actions.length) return actions;
  }

  const explicitEmpty = sources.find((source) => (
    Object.prototype.hasOwnProperty.call(source, "quickActions")
  ));
  return explicitEmpty ? sanitizeQuickActions(explicitEmpty.quickActions) : [];
}

// Opening a sheet: the winning copy (the newer one) decides its quick actions when it carries them, an empty list
// included. That list is a deletion: an older copy (a token left in another scene) must not bring the actions back.
function winnerQuickActionsForHydration(winner, tokenRaw, roomProfile) {
  if (winner && typeof winner === "object" && Object.hasOwn(winner, "quickActions")
    && !hasLegacyQuickActionStorage(winner)) {
    return sanitizeQuickActions(winner.quickActions);
  }
  return storageQuickActionsForHydration(winner, tokenRaw, roomProfile);
}

function writeLocalInitiativeCards(registry) {
  if (oldLocalCardCopyRetired()) return false;
  try {
    if (typeof localStorage === "undefined") return false;
    localStorage.setItem(
      LOCAL_CARD_KEY,
      JSON.stringify(normalizeInitiativeCardRegistry(registry))
    );
    return true;
  } catch {
    return false;
  }
}

// Archivio degli attori (docs/PIANO_ARCHIVIO_ATTORI.md), lotto A1: with the archive switched on in this browser
// (decision E9, off by default), the cards used in this room are also kept in its working archive, in IndexedDB: one
// record per actor or per key, each written in its own transaction, so two pages saving two characters no longer
// cancel each other. The old local copy is still read and written while the archive is on trial.
let initiativeCardArchiveStore = null;
let initiativeCardArchiveFailureTold = false;

function initiativeCardArchive() {
  if (!actorArchiveEnabled()) return null;
  let roomId = "";
  try { roomId = String(OBR.room.id || ""); } catch {}
  if (!roomId) return null;
  initiativeCardArchiveStore ||= createActorArchiveStore();
  return { store: initiativeCardArchiveStore, roomId };
}

// The archive could not be read or written: the old local copy and the Room go on answering. Told once per page.
function noticeInitiativeCardArchiveFailure(error) {
  console.warn("[initiative-card] archivio di lavoro:", error?.message || error);
  if (initiativeCardArchiveFailureTold) return;
  initiativeCardArchiveFailureTold = true;
  void (async () => {
    try {
      if (await OBR.player.getRole() !== "GM") return;
      await OBR.notification.show("Archivio delle schede non disponibile in questo browser: uso la copia di prima.", "WARNING");
    } catch {}
  })();
}

// This room's cards in the working archive, as a registry; {} with the archive off or unreadable.
async function readArchiveInitiativeCards() {
  const archive = initiativeCardArchive();
  if (!archive) {
    initiativeCardArchiveReadOk = false;
    return {};
  }
  try {
    const registry = initiativeCardRegistryFromArchive(await archive.store.list(archive.roomId));
    initiativeCardArchiveReadOk = true;
    return registry;
  } catch (error) {
    initiativeCardArchiveReadOk = false;
    noticeInitiativeCardArchiveFailure(error);
    return {};
  }
}

// What a registry write changed goes to the archive's records. true when the archive took it (or had nothing to take).
async function writeArchiveInitiativeCards(previous, next, archiveRegistry, roomRegistry) {
  const archive = initiativeCardArchive();
  if (!archive) return false;
  try {
    const writes = initiativeCardArchiveWrites(previous, next, { archiveRegistry, roomRegistry });
    for (const write of writes) {
      await archive.store.update(archive.roomId, write.kind, write.id, (record) => {
        const value = write.update(record.sections.card?.value ?? null);
        // A record that keeps other sections (hit points, play state: later lots) only loses its card.
        if (value === null && Object.keys(record.sections).every((section) => section === "card")) return null;
        const written = withLocalActorArchiveSection(record, "card", value, { name: write.name });
        return written.changed ? written.record : record;
      });
    }
    // Lot A3: the GM's background sends the outbox to the archive server, when one is configured.
    if (writes.length) notifyActorArchiveDirty();
    return true;
  } catch (error) {
    noticeInitiativeCardArchiveFailure(error);
    return false;
  }
}

// DG-0 of the VTT (docs/STUDIO_DATI_DI_GIOCO.md, DG-D6 (a)): where the archive is always on, the old copy of the browser
// is retired (A7) and its monsters' cards, which never go to the Room, would no longer be found by name. They come into
// this room's archive once (bringLocalMonsterCards of the platform keeps the mark): a card the archive lacks, or holds
// older, is written; a newer one in the archive stays. Characters' cards stay out: the copy holds every room's, and this
// room's are in the Room. Gives how many; fails when the archive cannot be read or written, to be tried again.
export async function adoptLocalMonsterCardsIntoArchive() {
  const adopt = async () => {
    if (!initiativeCardArchive()) return 0;
    const monsters = Object.entries(readOldLocalInitiativeCardCopy())
      .filter(([, entry]) => isMonsterProfileCard(entry?.profile));
    if (!monsters.length) return 0;
    const archiveRegistry = await readArchiveInitiativeCards();
    if (!initiativeCardArchiveReadOk) throw new Error("initiative-card-archive-unreadable");
    const next = { ...archiveRegistry };
    let adopted = 0;
    for (const [key, entry] of monsters) {
      const current = archiveRegistry[key];
      if (current && Number(current.updatedAt || 0) >= Number(entry.updatedAt || 0)) continue;
      next[key] = entry;
      adopted += 1;
    }
    if (!adopted) return 0;
    if (!await writeArchiveInitiativeCards(archiveRegistry, next, archiveRegistry, {})) {
      throw new Error("initiative-card-archive-unwritable");
    }
    return adopted;
  };
  // In the registry's write queue, so no page's save runs in the middle of it.
  initiativeCardWriteQueue = initiativeCardWriteQueue.then(adopt, adopt);
  return initiativeCardWriteQueue;
}

// Il catalogo è grande: le pagine che non lo usano già lo caricano soltanto
// quando leggono o scrivono il registry Room.
async function roomClassFeatureDefaults() {
  const { getEnabledClassFeatures } = await import("./classFeatureCatalog.js");
  return (characterBuild) => getEnabledClassFeatures({ characterBuild }).map((feature) => feature.id);
}

// Exported for the player assignment memory (lots GA2 and GA4 of docs/STUDIO_GIOCO_ONLINE.md), which loads it lazily.
export async function readInitiativeCardRegistry() {
  const classFeatureDefaults = await roomClassFeatureDefaults();
  const metadata = await OBR.room.getMetadata().catch(() => ({}));
  const room = decodeInitiativeCardRegistryFromRoom(metadata?.[ROOM_CARD_KEY], classFeatureDefaults);
  const archive = await readArchiveInitiativeCards();
  // A7a: read after the archive, which says whether the old copy is still needed.
  const local = readLocalInitiativeCards();
  // `room`: this Room's cards alone (the local copy holds every room's), for the «Giocatori» panel (GA4).
  return { metadata, room, registry: mergeInitiativeCardRegistries(local, archive, room) };
}

// Lot GA4 of docs/STUDIO_GIOCO_ONLINE.md (P4): a character taken out of this Room's card registry from the «Giocatori»
// panel. Its keys leave the Room, with no tombstone: a tombstone newer than a token's card would empty that card at the
// next opening of its sheet. The tokens keep their cards, this browser keeps its copy (whose keys every room shares),
// and saving the card again puts it back in the Room. By identity; a card without one, by its name. Returns how many.
export async function forgetInitiativeCardRegistryCharacter({ actorProfileId = "", name = "" } = {}) {
  const actorId = String(actorProfileId || "");
  const nameKey = initiativeCardNameKey(name);
  if (!actorId && !nameKey) return 0;
  const { room } = await readInitiativeCardRegistry();
  const keys = Object.entries(room || {}).filter(([, entry]) => {
    if (!entry || typeof entry !== "object") return false;
    const entryActorId = actorProfileIdFromRegistryEntry(entry);
    return actorId ? entryActorId === actorId : !entryActorId && initiativeCardNameKey(entry.name) === nameKey;
  }).map(([key]) => key);
  if (!keys.length) return 0;
  await updateRoomCards((next) => {
    for (const key of keys) delete next[key];
    return next;
  }, { roomOnly: true });
  return keys.length;
}

// D9: the characters the Room budget left out, told to the GM once per set (every sheet opening writes the registry).
// Studio registro schede, D4: the set is remembered per room in this browser, so a reload of the GM's page does not
// tell it again (the cards are still in this browser's copy). Without localStorage the memory of the page is used.
const DROPPED_ROOM_CARDS_NOTICE_KEY = `${ID}/initiativeCards/droppedNotice`;
const DROPPED_ROOM_CARDS_NOTICE_ROOMS = 20;
let lastDroppedRoomCardsNotice = "";

function droppedRoomCardsNoticeRoomId() {
  try { return String(OBR.room.id || ""); } catch { return ""; }
}

function readDroppedRoomCardsNotices() {
  try {
    if (typeof localStorage === "undefined") return null;
    const value = JSON.parse(localStorage.getItem(DROPPED_ROOM_CARDS_NOTICE_KEY) || "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return null;
  }
}

// Returns false when the browser cannot remember it: the page's memory decides alone.
function rememberDroppedRoomCardsNotice(roomId, signature) {
  const notices = readDroppedRoomCardsNotices();
  if (!notices || !roomId) return false;
  delete notices[roomId];
  if (signature) notices[roomId] = signature;
  const kept = Object.fromEntries(Object.entries(notices).slice(-DROPPED_ROOM_CARDS_NOTICE_ROOMS));
  try {
    localStorage.setItem(DROPPED_ROOM_CARDS_NOTICE_KEY, JSON.stringify(kept));
    return true;
  } catch {
    return false;
  }
}

async function noticeDroppedRoomCards(names, { archived = false } = {}) {
  const signature = JSON.stringify(names);
  const roomId = droppedRoomCardsNoticeRoomId();
  if (!names.length) {
    lastDroppedRoomCardsNotice = "";
    if (readDroppedRoomCardsNotices()?.[roomId]) rememberDroppedRoomCardsNotice(roomId, "");
    return;
  }
  if (signature === lastDroppedRoomCardsNotice) return;
  lastDroppedRoomCardsNotice = signature;
  if (roomId && readDroppedRoomCardsNotices()?.[roomId] === signature) return;
  rememberDroppedRoomCardsNotice(roomId, signature);
  try {
    if (await OBR.player.getRole() !== "GM") return;
    const server = archived && !!readActorArchiveServer();
    await OBR.notification.show(droppedRoomCardsNoticeText(names, { archived, server }), server ? "INFO" : "WARNING");
  } catch {}
}

// `roomOnly` (GA4, P4): the Room alone is written; the local copy, which holds every room's cards, stays as it is.
async function updateRoomCards(updater, { isCurrent = () => true, roomOnly = false } = {}) {
  const write = async () => {
    if (!isCurrent()) return null;
    const classFeatureDefaults = await roomClassFeatureDefaults();
    const metadata = await OBR.room.getMetadata().catch(() => ({}));
    if (!isCurrent()) return null;
    const roomRegistry = decodeInitiativeCardRegistryFromRoom(metadata?.[ROOM_CARD_KEY], classFeatureDefaults);
    const archiveRegistry = await readArchiveInitiativeCards();
    if (!isCurrent()) return null;
    const previous = mergeInitiativeCardRegistries(readLocalInitiativeCards(), archiveRegistry, roomRegistry);
    const next = normalizeInitiativeCardRegistry(updater({ ...previous }) || previous);
    const oldLocalWritten = roomOnly ? false : writeLocalInitiativeCards(next);
    // A1: the working archive of this room, when it is on; the old local copy is written too while it is on trial.
    const archiveWritten = roomOnly ? false : await writeArchiveInitiativeCards(previous, next, archiveRegistry, roomRegistry);
    const localWritten = oldLocalWritten || archiveWritten;
    let droppedNames = [];
    try {
      if (!isCurrent()) return next;
      await writeRoomMetadataKey(
        OBR.room,
        METADATA_OWNERSHIP.INITIATIVE_CARDS,
        // Only this Room's cards (studio registro schede, D1): the local copy keeps every room's.
        // Compressed (seconda parte dello studio, C1–C5): the retain below measures and keeps it compressed.
        packInitiativeCardRegistryForRoom(
          encodeInitiativeCardRegistryForRoom(roomScopedInitiativeCardRegistry(next, previous, roomRegistry), classFeatureDefaults),
        ),
        {
          runtime: "initiativeCards",
          roomBudget: {
            // Lot A7c of docs/PIANO_ARCHIVIO_ATTORI.md (H1-H5), A7c-3: with the archive on and a server set, the space of the hit points' copy too.
            domainMaxBytes: roomCardsBudgetBytes(),
            // The last pass decides what the Room keeps (a safe budget first, a hard one after).
            retain: (value, maxBytes) => {
              const retained = retainInitiativeCardRegistryWithinByteBudget(value, maxBytes);
              droppedNames = droppedInitiativeCardRegistryNames(value, retained);
              return retained;
            },
          },
          // A read-through that finds the Room already aligned writes nothing (every GM sheet opening).
          skipUnchanged: true,
        },
      );
    } catch (error) {
      if (!localWritten) throw error;
    }
    void noticeDroppedRoomCards(droppedNames, { archived: archiveWritten });
    return next;
  };
  initiativeCardWriteQueue = initiativeCardWriteQueue.then(write, write);
  return initiativeCardWriteQueue;
}

async function writeTokenProfile(
  itemId,
  storedProfile,
  actorProfileId = "",
  {
    isCurrent = () => true,
    commandId = "",
    sceneIdentity = null,
    transportTimeoutMs = undefined,
    deferRecoveryHistory = false,
    // false: a realignment at the opening of a scene (lot R1b) writes no History entry.
    history = undefined,
  } = {},
) {
  if (!isCurrent()) throw new Error("scene-stale-before-card-token-write");
  const normalizedActorProfileId = normalizeActorProfileId(
    actorProfileId || actorProfileIdFromProfile(storedProfile),
  );
  const fields = {
    [INITIATIVE_CARD_FIELD]: { mode: "set", value: storedProfile },
  };
  if (normalizedActorProfileId) {
    fields[ACTOR_PROFILE_ID_FIELD] = {
      mode: "set",
      value: normalizedActorProfileId,
    };
  }
  const mutation = await runEffectsMutation([{
    type: "condition:reconcile-exhaustion",
    targetIds: [itemId],
    level: storedProfile?.exhaustion,
  }], {
    kind: "initiative-card",
    label: "Scheda personaggio aggiornata",
    targetIds: [itemId],
    metadataPatches: [{
      id: itemId,
      fields,
    }],
    ...(commandId ? { commandId } : {}),
    ...(sceneIdentity ? { sceneIdentity } : {}),
    ...(transportTimeoutMs !== undefined ? { transportTimeoutMs } : {}),
    // A save from the sheet: answered once the token write is journaled, the History follows (effectsRecovery.js).
    ...(deferRecoveryHistory ? { deferRecoveryHistory: true } : {}),
    ...(history === false ? { history: false } : {}),
  });
  if (!isCurrent()) throw new Error("scene-stale-after-card-token-write");
  requireAppliedEffectsMutation(mutation);
  const conditionsChanged = mutation.changes.some((change) => change.fields?.conditions);
  if (conditionsChanged) {
    await refreshConditionLabels([itemId]);
    if (!isCurrent()) throw new Error("scene-stale-after-card-condition-refresh");
  }
}

async function removeTokenProfile(itemId) {
  const mutation = await runEffectsMutation([{
    type: "condition:reconcile-exhaustion",
    targetIds: [itemId],
    level: 0,
  }], {
    kind: "initiative-card",
    label: "Scheda personaggio rimossa",
    targetIds: [itemId],
    metadataPatches: [{
      id: itemId,
      fields: {
        [INITIATIVE_CARD_FIELD]: { mode: "delete" },
      },
    }],
  });
  requireAppliedEffectsMutation(mutation);
  const conditionsChanged = mutation.changes.some((change) => change.fields?.conditions);
  if (conditionsChanged) await refreshConditionLabels([itemId]);
}

export function getInitiativeCard(item) {
  const storedRaw = item?.metadata?.[META_KEY]?.[INITIATIVE_CARD_FIELD];
  const conditions = item?.metadata?.[META_KEY]?.conditions;
  const profile = profileWithConditionFallback(item?.name, storedRaw, conditions);
  const actorProfileId = actorProfileIdFromItem(item)
    || actorProfileIdFromProfile(storedRaw)
    || actorProfileIdFromProfile(profile);
  if (actorProfileId) profile[ACTOR_PROFILE_ID_FIELD] = actorProfileId;
  return profile;
}

// The writes of a GM hydration: awaited, or with deferWrites left running after the profile is returned, so the
// character sheet draws first. A deferred failure is a warning: the next opening tries again.
async function runInitiativeCardHydrationWrites(writes, deferWrites) {
  if (!deferWrites) return writes();
  void Promise.resolve()
    .then(writes)
    .catch((error) => console.warn("[initiative-card] hydration:", error?.message || error));
  return undefined;
}

// Lot SB2: the registry's card of a monster for one of its namesakes, without the identity of the token it was saved
// from and with this token's own exhaustion (its stored base, else none: its conditions give it).
function namesakeRegistryProfile(winner, tokenRaw) {
  const { [ACTOR_PROFILE_ID_FIELD]: _identity, exhaustion: _exhaustion, ...rest } = winner;
  return tokenRaw && typeof tokenRaw === "object" && Object.hasOwn(tokenRaw, "exhaustion")
    ? { ...rest, exhaustion: tokenRaw.exhaustion }
    : rest;
}

// Studio archivio attori (docs/STUDIO_ARCHIVIO_ATTORI.md), lotto R1: the registry's card of this token when it is
// strictly newer than the token's own (a token prepared earlier in another scene); else null. A token without a card
// keeps its own path (the sheet's opening, the entry into the initiative). Never a deletion, never a monster's stat
// block for one of its namesakes, never the card of another actor.
// sameActorOnly (R1b): only for a token and an entry that carry the same actorProfileId.
function newerRegistryCardProfile(item, tokenRaw, registry, { sameActorOnly = false } = {}) {
  if (!tokenRaw || typeof tokenRaw !== "object") return null;
  const entry = findInitiativeCardRegistryEntry(registry, item);
  const profile = roomEntryProfile(entry);
  if (!profile || entry.deleted === true) return null;
  if (!isActorIdentityCandidate(item, tokenRaw) || !isActorIdentityCandidate(item, profile)) return null;
  const tokenActorId = actorProfileIdFromItem(item) || actorProfileIdFromProfile(tokenRaw);
  const entryActorId = actorProfileIdFromRegistryEntry(entry);
  if (sameActorOnly ? !tokenActorId || tokenActorId !== entryActorId : tokenActorId && entryActorId && tokenActorId !== entryActorId) return null;
  if (Math.max(0, Number(entry.updatedAt) || 0) <= Math.max(0, Number(tokenRaw.updatedAt) || 0)) return null;
  return profile;
}

// recordHistory false: the token's realignment writes no History entry (lot R1b).
// monsterModels (DG-4d): the library's index (monsterModelLookup.js); read for a GM's hydration when not given, never
// for a reading without hydration (a player's).
export async function loadInitiativeCard(item, { hydrate = false, registry, deferWrites = false, recordHistory = true, monsterModels } = {}) {
  if (item?.metadata?.[META_KEY]?.sceneClone) return getInitiativeCard(item);
  const resolvedRegistry = registry === undefined
    ? (await readInitiativeCardRegistry()).registry
    : registry;
  const keys = initiativeCardRegistryKeys(item);
  const registryEntry = findInitiativeCardRegistryEntry(resolvedRegistry, item);
  // DG-4d: a token without a card takes its monster's model; a token with a card keeps it against a monster's entry
  // the library has (DG4-D2, DG4-D6 and DG4-D7, all (a)).
  // Loaded only here (monsterModelLookup.js): its core would bring the spell catalog to the light pages.
  const lookup = hydrate || monsterModels
    ? await import("./monsterModelLookup.js").catch(() => null)
    : null;
  const modelIndex = monsterModels !== undefined
    ? monsterModels
    : hydrate && lookup ? await lookup.readMonsterModelIndex() : null;
  const registryProfile = roomEntryProfile(registryEntry);
  const cardOfToken = item?.metadata?.[META_KEY]?.[INITIATIVE_CARD_FIELD];
  const { entry: roomEntry, source: roomSource } = !lookup ? { entry: registryEntry, source: "registry" } : lookup.monsterModelRegistryEntry({
    index: modelIndex,
    item,
    entry: registryEntry,
    hasTokenCard: !!(cardOfToken && typeof cardOfToken === "object"),
    entryIsMonster: !!registryProfile && registryEntry?.deleted !== true && isMonsterProfileCard(registryProfile)
      && !isActorIdentityCandidate(item, registryProfile),
  });
  const roomProfile = roomEntryProfile(roomEntry);
  const roomDeleted = roomEntry?.deleted === true;
  const hasRoomVersion = !!roomProfile || roomDeleted;
  const roomUpdatedAt = Math.max(0, Number(roomEntry?.updatedAt) || 0);
  const tokenRaw = item?.metadata?.[META_KEY]?.[INITIATIVE_CARD_FIELD];
  const tokenConditions = item?.metadata?.[META_KEY]?.conditions;
  const legacyExhaustion = getExhaustionLevel(tokenConditions);
  const hasTokenProfile = !!(tokenRaw && typeof tokenRaw === "object");
  const tokenUpdatedAt = Math.max(0, Number(tokenRaw?.updatedAt) || 0);
  const legacyActorMatch = resolveInitiativeCardActorMatch(resolvedRegistry, item);
  // A monster's namesake finds the same registry entry by name: the identity comes from the registry only for an actor.
  const inheritsRegistryIdentity = isActorIdentityCandidate(item, tokenRaw) && isActorIdentityCandidate(item, roomProfile);
  let actorProfileId = actorProfileIdFromItem(item)
    || actorProfileIdFromProfile(tokenRaw)
    || (inheritsRegistryIdentity
      ? actorProfileIdFromRegistryEntry(roomEntry) || legacyActorMatch.actorProfileId
      : "");
  const roomHasValues = !roomDeleted && !!roomProfile &&
    hasInitiativeCardValues(sanitizeInitiativeCard(roomProfile));
  const tokenHasValues = hasTokenProfile &&
    hasInitiativeCardValues(sanitizeInitiativeCard(tokenRaw));

  // Tra una copia compilata e una vuota preserviamo sempre quella compilata:
  // così una nuova scena non azzera il registro e una vecchia scena può anche
  // ripararlo. Tra copie equivalenti, e per le cancellazioni esplicite, resta
  // determinante il timestamp.
  const roomWins = !item?.metadata?.[META_KEY]?.linkedMonster && shouldRoomInitiativeCardWin({
    hasRoomVersion,
    hasTokenProfile,
    roomDeleted,
    roomHasValues,
    tokenHasValues,
    roomUpdatedAt,
    tokenUpdatedAt,
  });
  const winner = roomWins ? (roomDeleted ? null : roomProfile) : (hasTokenProfile ? tokenRaw : null);
  // Lot SB2 of docs/STUDIO_GIOCO_ONLINE.md: a monster's namesake found in the registry takes the stat block, never the
  // identity nor the exhaustion of the token whose card it was (decision D1 of the bugfix pass). Hydrated, it gets an
  // identity of its own, as the namesakes the sheet's Salva reaches: hpMemory keeps skipping it, ActorVitals ignores it.
  const namesakeFromRegistry = roomWins && !!winner && !inheritsRegistryIdentity;
  const ownWinner = namesakeFromRegistry ? namesakeRegistryProfile(winner, tokenRaw) : winner;
  if (namesakeFromRegistry && !actorProfileId && hydrate) actorProfileId = createActorProfileId();
  const winnerWithIdentity = ownWinner && actorProfileId
    ? { ...ownWinner, [ACTOR_PROFILE_ID_FIELD]: actorProfileId }
    : ownWinner;
  const profile = profileWithConditionFallback(item?.name, winnerWithIdentity, tokenConditions);
  if (actorProfileId) profile[ACTOR_PROFILE_ID_FIELD] = actorProfileId;
  const hydrationQuickActions = roomWins && roomDeleted
    ? []
    : winnerQuickActionsForHydration(winner, tokenRaw, roomProfile);
  if (hydrationQuickActions.length) {
    profile.quickActions = sanitizeQuickActions(hydrationQuickActions);
  }
  const hasLegacyQuickActions = [winner, tokenRaw, roomProfile]
    .some((candidate) => hasLegacyQuickActionStorage(candidate));

  // La lettura di una quick action spell v1 deve restare read-only: la
  // normalizzazione vive nel profilo restituito e viene persistita solo da
  // saveInitiativeCard dopo un salvataggio esplicito della scheda.
  // An explicit library instance already has a complete card. Reading it must not
  // write a registry alias or a second mutation after the VTT's undoable placement.
  if (hydrate && !(item?.metadata?.[META_KEY]?.assetMonster === true && hasTokenProfile && !roomWins)
    && keys.length && !hasLegacyQuickActions
    && (hasRoomVersion || hasTokenProfile || legacyExhaustion > 0)) {
    const updatedAt = roomWins
      ? (roomUpdatedAt || Date.now())
      : (tokenUpdatedAt || Date.now());
    if (roomWins && roomDeleted) {
      if (hasTokenProfile) await runInitiativeCardHydrationWrites(() => removeTokenProfile(item.id), deferWrites);
      return profile;
    }
    const cleanWinner = sanitizeInitiativeCard(
      profileForStorage(item?.name, winnerWithIdentity, tokenConditions)
    );
    const storedQuickActions = winnerQuickActionsForHydration(
      winner,
      tokenRaw,
      roomProfile,
    );
    const storedProfile = {
      // La normalizzazione conosce soltanto i campi del contratto corrente,
      // ma una hydrate esplicita non deve scartare estensioni future già
      // persistite nel profilo vincente o nelle copie legacy.
      ...preserveCardProfileUnknowns(winner, roomProfile, tokenRaw),
      ...cleanWinner,
      quickActions: storedQuickActions.length
        ? storedQuickActions
        : storageQuickActions(cleanWinner, winner),
      ...(actorProfileId ? { [ACTOR_PROFILE_ID_FIELD]: actorProfileId } : {}),
      updatedAt,
    };
    const storedProfileWithoutTimestamp = { ...storedProfile };
    delete storedProfileWithoutTimestamp.updatedAt;
    const tokenProfileComparable = sanitizeInitiativeCard(tokenRaw);
    if (actorProfileId) tokenProfileComparable[ACTOR_PROFILE_ID_FIELD] = actorProfileId;
    tokenProfileComparable.quickActions = storedProfile.quickActions;
    // The DC, the spell attack and the saves the class tables give (characterDerivedStatsCore.js): a card saved with the
    // typed ones is written once with the computed ones, which the readers of the token's metadata read.
    const derivedStatsDrift = ["spellSaveDC", "spellAttackBonus"].some((key) => (tokenRaw?.[key] ?? null) !== storedProfile[key])
      || SAVE_KEYS.some((key) => (tokenRaw?.savingThrows?.[key] ?? null) !== (storedProfile.savingThrows?.[key] ?? null));
    const needsTokenSync = !hasTokenProfile || tokenUpdatedAt !== updatedAt || derivedStatsDrift ||
      JSON.stringify(tokenProfileComparable) !==
        JSON.stringify(storedProfileWithoutTimestamp);
    const desiredConditions = reconcileExhaustionCondition(
      tokenConditions,
      cleanWinner.exhaustion,
      item.id
    );
    const needsConditionSync = JSON.stringify(tokenConditions || null) !==
      JSON.stringify(desiredConditions);

    // Read-through migration: ogni apertura GM riallinea chiave asset, fallback
    // nome, metadata stanza e backup locale, anche per schede legacy.
    await runInitiativeCardHydrationWrites(async () => {
      // An entry the library makes ignored is left as it is.
      if (roomSource !== "ignored") await updateRoomCards((next) => {
        const previousEntry = roomEntry && typeof roomEntry === "object" ? roomEntry : {};
        const entry = {
          ...previousEntry,
          name: String(item?.name || ""),
          profile: storedProfileWithoutTimestamp,
          updatedAt,
        };
        if (actorProfileId) entry[ACTOR_PROFILE_ID_FIELD] = actorProfileId;
        delete entry.deleted;
        for (const key of keys) next[key] = entry;
        return next;
      });
      if (needsTokenSync || needsConditionSync || !!actorProfileId && actorProfileIdFromItem(item) !== actorProfileId) {
        await writeTokenProfile(item.id, storedProfile, actorProfileId, recordHistory ? {} : { history: false });
      }
    }, deferWrites);
  }

  return profile;
}

async function initiativeCardHydrationIsGM(options = {}) {
  if (options.isGM === false) return false;
  if (options.isGM === true) return true;
  const getRole = OBR?.player?.getRole;
  if (typeof getRole !== "function") return true;
  const role = await getRole.call(OBR.player).catch(() => "PLAYER");
  return String(role || "").toUpperCase() === "GM";
}

function hydrationKey(sceneEpoch, sceneIdentity, generation, itemId) {
  return [
    sceneIdentity || `epoch:${sceneEpoch ?? "unknown"}`,
    generation ?? "legacy",
    itemId,
  ].join("|");
}

export function restoreInitiativeCardQuickActionsFromMemory(itemIds) {
  const options = arguments[1] && typeof arguments[1] === "object"
    ? arguments[1]
    : {};
  const ids = Array.from(new Set((itemIds || []).filter(Boolean).map(String)));
  if (!ids.length) return Promise.resolve([]);

  const keys = ids.map((itemId) => hydrationKey(
    options.sceneEpoch,
    options.sceneIdentity,
    options.generation,
    itemId,
  ));
  const pendingIds = ids.filter((itemId, index) => {
    const key = keys[index];
    return !initiativeCardHydrationCompleted.has(key) && !initiativeCardHydrationInFlight.has(key);
  });
  if (!pendingIds.length) return Promise.resolve([]);

  const restore = async () => {
    if (!await initiativeCardHydrationIsGM(options)) {
      throw new Error("initiative-card-hydration-requires-gm");
    }
    if (typeof options.isCurrent === "function" && !options.isCurrent()) {
      throw new Error("scene-stale-before-card-hydration");
    }
    const suppliedItems = Array.isArray(options.items) ? options.items : [];
    const itemsById = new Map(suppliedItems
      .filter((item) => item?.id && pendingIds.includes(String(item.id)))
      .map((item) => [String(item.id), item]));
    const missingIds = pendingIds.filter((itemId) => !itemsById.has(itemId));
    if (missingIds.length) {
      const loadedItems = await OBR.scene.items.getItems(missingIds);
      if (typeof options.isCurrent === "function" && !options.isCurrent()) {
        throw new Error("scene-stale-after-card-item-read");
      }
      for (const item of loadedItems) itemsById.set(String(item.id), item);
    }
    const items = pendingIds.map((itemId) => itemsById.get(itemId)).filter(Boolean);
    if (!items.length) return [];
    const eligible = initiativeCardQuickActionMemoryEligibleItems(items, {
      metadataKey: META_KEY,
      profileField: INITIATIVE_CARD_FIELD,
    });
    if (!eligible.length) return [];
    const { registry } = await readInitiativeCardRegistry();
    if (typeof options.isCurrent === "function" && !options.isCurrent()) {
      throw new Error("scene-stale-after-card-registry-read");
    }
    const registryCandidates = initiativeCardQuickActionMemoryCandidates(eligible, registry, {
      metadataKey: META_KEY,
      profileField: INITIATIVE_CARD_FIELD,
    });
    // DG-4d: a token without a card whose name has a monster in the library takes its card too (DG4-D6 (a)).
    const lookup = await import("./monsterModelLookup.js").catch(() => null);
    const monsterModels = lookup ? await lookup.readMonsterModelIndex() : null;
    if (typeof options.isCurrent === "function" && !options.isCurrent()) {
      throw new Error("scene-stale-after-card-models-read");
    }
    const candidates = [...registryCandidates, ...eligible.filter((item) => !registryCandidates.includes(item)
      && !item.metadata?.[META_KEY]?.[INITIATIVE_CARD_FIELD]
      && !!lookup?.monsterModelForItem(monsterModels, item))];
    const restoredIds = [];
    for (const item of candidates) {
      if (typeof options.isCurrent === "function" && !options.isCurrent()) {
        throw new Error("scene-stale-before-card-hydrate");
      }
      const profile = await loadInitiativeCard(item, { hydrate: true, registry, monsterModels });
      if (typeof options.isCurrent === "function" && !options.isCurrent()) {
        throw new Error("scene-stale-after-card-hydrate");
      }
      if (profile.quickActions.length) restoredIds.push(item.id);
    }
    // Lot SB3b of docs/STUDIO_GIOCO_ONLINE.md: a monster's card brings the import's hit points, size and Legendary too.
    // The planner keeps only the monsters' tokens; a failure there never undoes the cards just written.
    if (candidates.length) {
      try {
        const { applyHydratedMonsterExtras } = await import("./monsterHydrationExtras.js");
        await applyHydratedMonsterExtras({
          hydratedIds: candidates.map((item) => item.id),
          isCurrent: typeof options.isCurrent === "function" ? options.isCurrent : () => true,
        });
      } catch (error) {
        console.warn("[initiative-card] monster hydration extras:", error?.message || error);
      }
    }
    return restoredIds;
  };

  const queued = initiativeCardHydrationQueue.then(restore, restore);
  for (const key of keys.filter((_, index) => pendingIds.includes(ids[index]))) {
    initiativeCardHydrationInFlight.set(key, queued);
  }
  const settled = queued.then((result) => {
    for (const key of keys.filter((_, index) => pendingIds.includes(ids[index]))) {
      initiativeCardHydrationCompleted.add(key);
      initiativeCardHydrationInFlight.delete(key);
    }
    return result;
  }, (error) => {
    for (const key of keys.filter((_, index) => pendingIds.includes(ids[index]))) {
      initiativeCardHydrationInFlight.delete(key);
    }
    throw error;
  });
  initiativeCardHydrationQueue = settled.catch(() => {});
  return settled;
}

export function hasInitiativeCardValues(profile) {
  return profile?.armorClass !== null ||
    profile?.passivePerception !== null ||
    PASSIVE_SKILL_FIELDS.some((field) => Number.isFinite(profile?.[field])) ||
    profile?.speed !== null ||
    profile?.spellSaveDC !== null ||
    profile?.spellAttackBonus !== null ||
    Boolean(profile?.notes) ||
    Boolean(profile?.bossActionBinding) ||
    hasDamageDefenses(profile?.[DAMAGE_DEFENSES_FIELD]) ||
    hasAbilityModifiers(profile?.[ABILITY_MODIFIERS_FIELD]) ||
    Boolean(sanitizeSpecies(profile?.[SPECIES_FIELD])) ||
    Boolean(sanitizeSupernaturalGift(profile?.[SUPERNATURAL_GIFT_FIELD])) ||
    hasSpellbook(profile?.[SPELLBOOK_FIELD]) ||
    Boolean(sanitizeMonsterProfile(profile?.[MONSTER_PROFILE_FIELD])) ||
    hasFeats(profile?.[FEATS_FIELD]) ||
    Array.isArray(profile?.[TRANSFORMATION_FORMS_FIELD]) && profile[TRANSFORMATION_FORMS_FIELD].length > 0 ||
    Number(profile?.exhaustion) > 0 ||
    Array.isArray(profile?.quickActions) && profile.quickActions.length > 0 ||
    Array.isArray(profile?.characterBuild) && profile.characterBuild.length > 0 ||
    Array.isArray(profile?.enabledClassFeatureIds) && profile.enabledClassFeatureIds.length > 0 ||
    SAVE_KEYS.some((key) => profile?.savingThrows?.[key] !== null);
}

// The exhaustion base the sheet stores: without the levels other effects add (Frenzy, Sickening Radiance), which the
// effective level shown by getInitiativeCard includes (capped at 5).
export function initiativeCardBaseExhaustion(item) {
  const raw = item?.metadata?.[META_KEY]?.[INITIATIVE_CARD_FIELD];
  return Object.hasOwn(raw || {}, "exhaustion")
    ? sanitizeInitiativeCard(raw).exhaustion
    : getExhaustionLevel({ instances: getConditionInstances(item?.metadata?.[META_KEY]?.conditions)
      .filter(instance => instance.exhaustionContribution !== true) });
}

export async function saveInitiativeCard(
  itemId,
  name,
  value,
  {
    isCurrent = () => true,
    commandId = "",
    sceneIdentity = null,
    transportTimeoutMs = undefined,
    preserveExhaustion = false,
    // The exhaustion base to store as it is (the sheet's − and +), instead of the effective level minus contributions.
    baseExhaustion = undefined,
    // Lot SB1 of docs/STUDIO_GIOCO_ONLINE.md: the name the sheet is about to give the token (a monster's stat block),
    // for the registry's keys; the token itself is renamed by the sheet after the save.
    registryName = "",
    spellbookCurrent = null,
  } = {},
) {
  if (!isCurrent()) throw new Error("scene-stale-before-card-save");
  const [sourceItem] = await OBR.scene.items.getItems([itemId]).catch(() => []);
  if (!isCurrent()) throw new Error("scene-stale-after-card-read");
  const sourceRawProfile = sourceItem?.metadata?.[META_KEY]?.[INITIATIVE_CARD_FIELD];
  const sceneClone = sourceItem?.metadata?.[META_KEY]?.sceneClone;
  const registry = sceneClone ? {} : (await readInitiativeCardRegistry()).registry;
  if (!isCurrent()) throw new Error("scene-stale-after-card-registry-read");
  // Lot R1a: a save starts from the newer of the token's card and the registry's. Started from an old token (group
  // rest, the console's «Usa e salva») it wrote the old card over the newer one of the registry, stamped as newest.
  const newerRegistryProfile = sourceItem ? newerRegistryCardProfile(sourceItem, sourceRawProfile, registry) : null;
  const profile = mergeStoredCardProfile(newerRegistryProfile || sourceRawProfile, value);
  const legacyMatch = resolveInitiativeCardActorMatch(
    registry,
    sourceItem || { name },
  );
  const actorProfileId = sceneClone ? actorProfileIdFromItem(sourceItem) : actorProfileIdForCardSave({
    item: sourceItem,
    existingProfile: sourceRawProfile,
    value,
    // A monster's namesake (the shared stat block) never takes the identity of the card it was found by.
    registryMatch: isActorIdentityCandidate(sourceItem || {}, profile) ? legacyMatch : null,
    create: createActorProfileId,
  });
  profile[ACTOR_PROFILE_ID_FIELD] = actorProfileId;
  const contributionLevel = getExhaustionContributionLevel(
    sourceItem?.metadata?.[META_KEY]?.conditions
  );
  const storedBaseProfile = {
    ...profile,
    // A partial profile update can preserve the stored base, even when effective
    // exhaustion has reached its cap or contributions changed during the workflow.
    exhaustion: Number.isFinite(Number(baseExhaustion)) && baseExhaustion !== null && baseExhaustion !== ""
      ? Math.max(0, Math.min(5, Math.floor(Number(baseExhaustion))))
      : preserveExhaustion
        // R1a: with a newer card in the registry, the base it stores is the one to keep, not the old token's.
        ? (newerRegistryProfile && Object.hasOwn(newerRegistryProfile, "exhaustion")
          ? sanitizeInitiativeCard(newerRegistryProfile).exhaustion
          : initiativeCardBaseExhaustion(sourceItem))
        : Math.max(0, Number(profile.exhaustion || 0) - contributionLevel),
  };
  // Lot SB1: a monster's card goes into the registry under the stat block's name, so a token named so finds it on
  // another map and a token still named as before does not.
  const finalName = String(registryName || "").trim();
  const identity = finalName ? { ...(sourceItem || {}), name: finalName } : (sourceItem || { name });
  const keys = initiativeCardRegistryKeys(identity);
  // A scene clone owns its book. Other cards need the latest registry when their queued write starts.
  function checkSpellbook(latestRegistry) {
    if (!spellbookCurrent) return;
    const current = latestRegistry && sourceItem && newerRegistryCardProfile(sourceItem, sourceRawProfile, latestRegistry);
    if (!spellbookCurrent(sanitizeInitiativeCard(current || sourceRawProfile))) {
      throw new Error("Libro modificato. Riapri la scheda prima di salvare.");
    }
  }
  if (sceneClone && actorProfileId) {
    checkSpellbook();
    await writeTokenProfile(itemId,{...storedBaseProfile,updatedAt:Date.now(),followsCharacter:false},actorProfileId,
      {isCurrent,commandId,sceneIdentity,transportTimeoutMs});
    return profile;
  }
  if (!keys.length) throw new Error("Identità del personaggio non valida");
  const updatedAt = Date.now();
  const storedProfile = { ...storedBaseProfile, updatedAt };

  const roomResult = await updateRoomCards((next) => {
    checkSpellbook(next);
    for (const key of keys) {
      const previousEntry = next[key] && typeof next[key] === "object" ? next[key] : {};
      const previousProfile = roomEntryProfile(previousEntry) || {};
      const entry = {
        ...previousEntry,
        [ACTOR_PROFILE_ID_FIELD]: actorProfileId,
        name: String(identity?.name || name || ""),
        profile: {
          ...mergeStoredCardProfile(previousProfile, storedBaseProfile),
          [ACTOR_PROFILE_ID_FIELD]: actorProfileId,
        },
        updatedAt,
      };
      delete entry.deleted;
      next[key] = entry;
    }
    return next;
  }, { isCurrent });
  if (!roomResult || !isCurrent()) throw new Error("scene-stale-after-card-room-write");
  if (!sameInitiativeCardStoredProfile(sourceRawProfile, storedBaseProfile)) {
    try {
      await writeTokenProfile(itemId, storedProfile, actorProfileId, {
        isCurrent,
        commandId,
        sceneIdentity,
        transportTimeoutMs,
        deferRecoveryHistory: true,
      });
    } catch (error) {
      if (!isAmbiguousInitiativeCardTransportError(error)) throw error;
      const [canonicalItem] = await OBR.scene.items.getItems([itemId]).catch(() => []);
      if (!isCurrent()) throw new Error("scene-stale-after-card-ack-reread");
      const canonicalProfile = canonicalItem?.metadata?.[META_KEY]?.[INITIATIVE_CARD_FIELD];
      if (!sameInitiativeCardStoredProfile(canonicalProfile, storedBaseProfile)) throw error;
      console.debug("[initiative-card] canonical save confirmed after lost coordinator ACK", {
        itemId,
        commandId,
      });
    }
  }
  if (!isCurrent()) throw new Error("scene-stale-after-card-save");
  return profile;
}

// Lot R1b of docs/STUDIO_ARCHIVIO_ATTORI.md: at the opening of a scene the GM's background realigns the tokens whose card
// is older than the registry's (a scene prepared before a level up). Until now only opening the sheet did it: a token
// with quick actions is skipped by the restore at the entry into the initiative. Only a token that already has a card
// and the same actorProfileId as the registry's entry; the write is the sheet opening's own, without a History entry.
// Returns the ids of the realigned tokens.
export async function realignStaleInitiativeCards(items = [], { isCurrent = () => true } = {}) {
  const tokenCard = (item) => item?.metadata?.[META_KEY]?.[INITIATIVE_CARD_FIELD];
  const candidates = (Array.isArray(items) ? items : []).filter((item) => (
    item?.id
    && item.layer === "CHARACTER"
    && !item.attachedTo
    && tokenCard(item) && typeof tokenCard(item) === "object"
    && !!(actorProfileIdFromItem(item) || actorProfileIdFromProfile(tokenCard(item)))
  ));
  if (!candidates.length || !isCurrent() || !await initiativeCardHydrationIsGM()) return [];
  const { registry } = await readInitiativeCardRegistry();
  const realignedIds = [];
  for (const item of candidates) {
    if (!isCurrent()) break;
    if (!newerRegistryCardProfile(item, tokenCard(item), registry, { sameActorOnly: true })) continue;
    await loadInitiativeCard(item, { hydrate: true, registry, recordHistory: false });
    realignedIds.push(item.id);
  }
  return realignedIds;
}

/*
 * Collega token legacy a una scheda soltanto quando il risultato è
 * inequivocabile. È una migrazione esplicita del runtime, non una lettura:
 * l'ID viene generato qui e mai in una funzione read-only.
 */
// Lot N5 of docs/STUDIO_VALORI_VECCHI_IN_STANZA.md (I4): for tokens without an identity (an asset dragged from Owlbear's
// bar holds none of the plugin's data), the faction their character keeps in the actor archive, PG or alleato, when
// name and image lead to one card with an identity. Read by the tracker's «+» before it makes them enemies. An empty map
// with the archive off or unreadable.
export async function rememberedActorAttitudesForItems(items = []) {
  const result = new Map();
  const archive = initiativeCardArchive();
  if (!archive) return result;
  const bare = (Array.isArray(items) ? items : []).filter((item) => item?.id && !actorProfileIdFromItem(item));
  if (!bare.length) return result;
  try {
    const { registry } = await readInitiativeCardRegistry();
    const actorByItem = new Map();
    for (const item of bare) {
      const match = resolveInitiativeCardActorMatch(registry, item);
      if (match.status === "matched" && match.actorProfileId) actorByItem.set(item.id, String(match.actorProfileId));
    }
    if (!actorByItem.size) return result;
    const records = await archive.store.list(archive.roomId);
    const attitudeByActor = new Map(records
      .filter((record) => record?.kind === ACTOR_ARCHIVE_KIND_ACTOR)
      .map((record) => [String(record.id), rememberedActorAttitude(record.sections?.[ACTOR_STATE_ARCHIVE_SECTION]?.value?.attitude)]));
    for (const [itemId, actorProfileId] of actorByItem) {
      const attitude = attitudeByActor.get(actorProfileId);
      if (attitude) result.set(itemId, attitude);
    }
  } catch (error) {
    console.warn("[initiative-card] fazione ricordata:", error?.message || error);
  }
  return result;
}

// Lot R2 of docs/STUDIO_RIUNIRE_IDENTITA.md («Riunisci»): the keys of the identity fromId, and every entry with it or with
// intoId, lead to the newer card of the two with the identity intoId, dated now; in the Room, the old local copy and the
// archive, by the registry's usual write (and its room budget). Returns the entry written, or null (no card of either).
export async function mergeInitiativeCardActorIdentity({ fromId, intoId, fromKeys = [] } = {}) {
  let written = null;
  await updateRoomCards((registry) => {
    const { registry: next, entry } = actorIdentityMergedRegistry(registry, { fromId, intoId, fromKeys });
    written = entry;
    return next;
  });
  return written;
}

// extraEligibleIds (docs/STUDIO_CARICAMENTO_FUORI_INIZIATIVA.md, K1): bare tokens the actor archive remembers as PC or
// ally (bareActorRelinkIds); they are linked only to an identity that exists already, never to a new one.
export async function migrateInitiativeCardActorIdentities(
  items = [],
  { isCurrent = () => true, extraEligibleIds = null } = {},
) {
  const extra = extraEligibleIds instanceof Set ? extraEligibleIds : new Set();
  const candidates = (Array.isArray(items) ? items : []).filter((item) => (
    item?.id
    && !actorProfileIdFromItem(item)
    && (isLegacyActorMigrationEligible(item) || extra.has(item.id))
  ));
  if (!candidates.length || !isCurrent()) return { changedIds: [], ambiguousIds: [], links: [] };

  const { registry } = await readInitiativeCardRegistry();
  if (!isCurrent()) return { changedIds: [], ambiguousIds: [], links: [] };
  const decisions = [];
  const ambiguousIds = [];
  for (const item of candidates) {
    const match = resolveInitiativeCardActorMatch(registry, item);
    if (match.status === "ambiguous" || match.status === "none") {
      if (match.status === "ambiguous") ambiguousIds.push(item.id);
      continue;
    }
    // A bare token takes an identity the archive already knows, never a new one.
    if (!isLegacyActorMigrationEligible(item) && !match.actorProfileId) continue;
    decisions.push({ item, match });
  }

  // Lo stesso asset/nome presente in più token non identifica un singolo
  // personaggio. Anche se la scheda è una sola, la migrazione resta sospesa.
  const byMatch = new Map();
  for (const decision of decisions) {
    const matchKey = decision.match.actorProfileId
      ? `actor:${decision.match.actorProfileId}`
      : `legacy:${decision.match.keys.map((key) => key).sort().join("\u001f")}`;
    const group = byMatch.get(matchKey) || [];
    group.push(decision);
    byMatch.set(matchKey, group);
  }

  const links = [];
  for (const group of byMatch.values()) {
    if (group.length !== 1) {
      ambiguousIds.push(...group.map(({ item }) => item.id));
      continue;
    }
    const [{ item, match }] = group;
    links.push({
      item,
      match,
      actorProfileId: match.actorProfileId || createActorProfileId(),
    });
  }
  if (!links.length || !isCurrent()) {
    return { changedIds: [], ambiguousIds: Array.from(new Set(ambiguousIds)), links: [] };
  }

  await updateRoomCards((next) => {
    for (const link of links) {
      for (const key of link.match.keys) {
        const previousEntry = next[key];
        if (!previousEntry || typeof previousEntry !== "object") continue;
        const previousProfile = roomEntryProfile(previousEntry) || {};
        next[key] = {
          ...previousEntry,
          [ACTOR_PROFILE_ID_FIELD]: link.actorProfileId,
          profile: {
            ...previousProfile,
            [ACTOR_PROFILE_ID_FIELD]: link.actorProfileId,
          },
        };
      }
    }
    return next;
  }, { isCurrent });
  if (!isCurrent()) return { changedIds: [], ambiguousIds: Array.from(new Set(ambiguousIds)), links: [] };

  const linksById = new Map(links.map((link) => [link.item.id, link]));
  await OBR.scene.items.updateItems([...linksById.keys()], (drafts) => {
    if (!isCurrent()) return;
    for (const item of drafts) {
      const link = linksById.get(item.id);
      if (!link) continue;
      const meta = { ...(item.metadata?.[META_KEY] || {}) };
      meta[ACTOR_PROFILE_ID_FIELD] = link.actorProfileId;
      if (meta[INITIATIVE_CARD_FIELD] && typeof meta[INITIATIVE_CARD_FIELD] === "object") {
        meta[INITIATIVE_CARD_FIELD] = {
          ...meta[INITIATIVE_CARD_FIELD],
          [ACTOR_PROFILE_ID_FIELD]: link.actorProfileId,
        };
      }
      item.metadata = { ...(item.metadata || {}), [META_KEY]: meta };
    }
  });
  if (!isCurrent()) return { changedIds: [], ambiguousIds: Array.from(new Set(ambiguousIds)), links: [] };
  return {
    changedIds: [...linksById.keys()],
    ambiguousIds: Array.from(new Set(ambiguousIds)),
    links: links.map(({ item, actorProfileId }) => ({
      itemId: item.id,
      actorProfileId,
    })),
  };
}

// «Salva gli attori della scena» (docs/STUDIO_SALVA_ATTORI_SCENA.md), lot SA2: the cards the plan chose (missing from
// the registry, or older than the token's) go to the registry with the token's own date, never now, and the tokens are
// not written. Even with no card to write, the registry's write brings to the archive the Room's entries it lacks.
// writes: [{ itemId, keys, updatedAt }] (actorSceneSavePlan). Returns how many cards it wrote.
export async function saveSceneCardsToRegistry(writes = []) {
  const list = (Array.isArray(writes) ? writes : []).filter((write) => write?.itemId && Array.isArray(write.keys) && write.keys.length);
  const items = list.length ? await OBR.scene.items.getItems(list.map((write) => write.itemId)) : [];
  const itemsById = new Map(items.map((item) => [item.id, item]));
  let written = 0;
  await updateRoomCards((next) => {
    for (const write of list) {
      const item = itemsById.get(write.itemId);
      if (item?.metadata?.[META_KEY]?.sceneClone) continue;
      const raw = item?.metadata?.[META_KEY]?.[INITIATIVE_CARD_FIELD];
      if (!item || !raw || typeof raw !== "object") continue;
      const actorProfileId = actorProfileIdFromItem(item) || actorProfileIdFromProfile(raw);
      const profile = profileForStorage(
        item.name,
        { ...raw, ...(actorProfileId ? { [ACTOR_PROFILE_ID_FIELD]: actorProfileId } : {}) },
        item.metadata?.[META_KEY]?.conditions
      );
      const storedProfile = {
        ...mergeStoredCardProfile(raw, profile),
        quickActions: storageQuickActions(profile, raw),
        ...(actorProfileId ? { [ACTOR_PROFILE_ID_FIELD]: actorProfileId } : {}),
      };
      for (const key of write.keys) {
        const previousEntry = next[key] && typeof next[key] === "object" ? next[key] : {};
        // A newer entry under this key (written meanwhile) stays.
        if (Math.max(0, Number(previousEntry.updatedAt) || 0) >= write.updatedAt
          && actorProfileIdFromRegistryEntry(previousEntry) === actorProfileId) continue;
        const entry = {
          ...previousEntry,
          ...(actorProfileId ? { [ACTOR_PROFILE_ID_FIELD]: actorProfileId } : {}),
          name: String(item.name || ""),
          profile: storedProfile,
          updatedAt: write.updatedAt,
        };
        delete entry.deleted;
        next[key] = entry;
      }
      written += 1;
    }
    return next;
  });
  return written;
}

export async function syncInitiativeCardRegistryFromItems(itemIds) {
  const ids = Array.from(new Set((itemIds || []).filter(Boolean)));
  if (!ids.length) return;
  const items = await OBR.scene.items.getItems(ids);
  if (!items.length) return;
  const stampById = new Map();

  await updateRoomCards((next) => {
    let offset = 0;
    for (const item of items) {
      const keys = initiativeCardRegistryKeys(item);
      if (!keys.length) continue;
      const raw = item.metadata?.[META_KEY]?.[INITIATIVE_CARD_FIELD];
      const actorProfileId = actorProfileIdFromItem(item)
        || actorProfileIdFromProfile(raw);
      if (!raw || typeof raw !== "object") {
        for (const key of keys) {
          const previousEntry = next[key] && typeof next[key] === "object" ? next[key] : {};
          const entry = {
            ...previousEntry,
            ...(actorProfileId ? { [ACTOR_PROFILE_ID_FIELD]: actorProfileId } : {}),
            name: String(item.name || ""),
            deleted: true,
            updatedAt: Date.now() + offset++,
          };
          next[key] = entry;
        }
        continue;
      }
      const updatedAt = Date.now() + offset++;
      const profile = profileForStorage(
        item.name,
        { ...raw, ...(actorProfileId ? { [ACTOR_PROFILE_ID_FIELD]: actorProfileId } : {}) },
        item.metadata?.[META_KEY]?.conditions
      );
      const previousProfiles = keys
        .map((key) => roomEntryProfile(next[key]))
        .filter((value) => value && typeof value === "object");
      const preservedQuickActions = storageQuickActionsForHydration(
        raw,
        ...previousProfiles,
      );
      const storedProfile = {
        ...mergeStoredCardProfile(raw, profile),
        quickActions: preservedQuickActions.length
          ? preservedQuickActions
          : storageQuickActions(profile, raw),
        ...(actorProfileId ? { [ACTOR_PROFILE_ID_FIELD]: actorProfileId } : {}),
      };
      for (const key of keys) {
        const previousEntry = next[key] && typeof next[key] === "object" ? next[key] : {};
        const entry = {
          ...previousEntry,
          ...(actorProfileId ? { [ACTOR_PROFILE_ID_FIELD]: actorProfileId } : {}),
          name: String(item.name || ""),
          profile: storedProfile,
          updatedAt,
        };
        delete entry.deleted;
        next[key] = entry;
      }
      stampById.set(item.id, { ...storedProfile, updatedAt });
    }
    return next;
  });

  if (stampById.size) {
    await OBR.scene.items.updateItems([...stampById.keys()], (drafts) => {
      for (const item of drafts) {
        const stored = stampById.get(item.id);
        if (!stored) continue;
        const meta = { ...(item.metadata?.[META_KEY] || {}) };
        meta[INITIATIVE_CARD_FIELD] = stored;
        item.metadata = { ...(item.metadata || {}), [META_KEY]: meta };
      }
    });
  }
}
