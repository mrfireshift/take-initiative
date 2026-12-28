import { appendUtilityControls } from "./utilityControls.js";
import { appendSourceControls } from "./sourceControls.js";
import { confirmedVisual, manualVisuals } from "./partySecondary.js";
import { askGame, quickQuestions } from "./gameQuestion.js";
import { askValue, askDiscard, dismissQuestion } from "./pluginDialog.js";
import { paintIcons, setIconContent, setPicture } from "./iconGlyph.js";
import OBR from "@owlbear-rodeo/sdk";
import {
  ID,
  TRACKER_PANEL_REQUEST_CHANNEL,
} from "./constants.js";
import {
  SAVE_KEYS,
  PASSIVE_SKILL_FIELDS,
  getInitiativeCard,
  loadInitiativeCard,
  hasInitiativeCardValues,
  initiativeCardBaseExhaustion,
  mergeInitiativeCardFields,
  saveInitiativeCard,
} from "./initiativeCards.js";
import { MONSTER_MODEL_EDITOR_ID, MONSTER_MODEL_NEW, monsterModelAfterSave, monsterModelSaveChoice, monsterModelTokenHasCard, monsterModelTokenTargets } from "./monsterModelCore.js";
import {
  APPLICABLE_CONDITION_LIST,
  formatConditionName,
  getConditionInstances,
} from "./conditions.js";
import {
  getSpellDefinition,
  getQuickActionSpellOptions,
} from "./spells-srd.js";
import { getSpellsFromItem } from "./spells.js";
import { statblockAbilityScores } from "./pcAttackStatblockCore.js";
import { DAMAGE_TYPES, DAMAGE_DEFENSES_FIELD, sanitizeDamageDefenses, damageDefenseFor, damageDefenseTag, hasDamageDefenses, markNonmagicalDefenses, profileDamageDefenses } from "./damageDefensesCore.js";
import {
  SPECIES, SPECIES_FIELD, SUPERNATURAL_GIFTS, SUPERNATURAL_GIFT_FIELD, getSpecies, sanitizeSpecies, sanitizeSupernaturalGift,
  SPECIES_SPELL_ABILITY_FIELD, sanitizeSpeciesSpellAbility, speciesHasSpellAbilityChoice,
  speciesDisplayName, speciesOptionMissing, supernaturalGiftDisplayName,
} from "./speciesTraitCore.js";
import { ABILITY_KEYS, ABILITY_MODIFIERS_FIELD, proficiencyBonusForLevel, totalCharacterLevel, abilityModifier, sanitizeAbilityModifiers, hasAbilityModifiers, weaponAttackBonusSuggestion } from "./abilityModifiersCore.js";
import { PRIMAL_CHAMPION, barbarianScoreView, OTHER_BONUSES_FIELD, derivedCharacterStats, barbarianAC, draconicAC, monkStats, sanitizeOtherBonuses } from "./characterDerivedStatsCore.js";
import { SENSE_RANGES, SENSES_CARD_FIELD, sanitizeSensesCorrection } from "./tokenSensesCorrectionCore.js";
import {
  MAX_QUICK_ACTIONS,
  MAX_QUICK_ACTION_ATTACKS,
  MAX_QUICK_ACTION_ATTACK_COMPONENTS,
  MAX_QUICK_ACTION_USES,
  quickActionRechargeState,
  quickActionUsesLeft,
  findQuickAction,
  isAttackQuickAction,
  parseQuickActionAttackImport,
  quickActionAttackFieldsWithBonus,
  quickActionMonsterAttackFields,
  sanitizeQuickActions,
} from "./quickActionsCore.js";
import {
  MAX_SPELLBOOK_PINNED,
  MAX_SPELLBOOK_SPELLS,
  SPELLBOOK_FIELD,
  hasSpellbook,
  isSpellbookQuickAction,
  sanitizeSpellbook,
} from "./spellbookCore.js";
import {
  spellbookActiveSpellIds,
  spellbookAttackActionFor,
  spellbookAttackWaitsForCast,
  spellbookGroups,
  spellbookGroupsForProfile,
  spellbookPreparation, wizardSchoolBook,
  spellbookQuickAction,
  spellbookRitualCastable,
  spellbookSearchOptions,
  spellbookSpell,
  spellbookSpellDetails,
  spellbookSpellReferenceLoaded,
  loadSpellbookSpellReference,
} from "./spellbookCatalog.js";
import { theftProfile, theftNote } from "./spellTheft.js";
import { subclassGrantedSpells, subclassSuggestedSpells, divineMagicGrant, sorcererOriginSpells, originSpellChoices, replaceOriginSpell } from "./subclassSpellsCatalog.js";
import { PROTECT, INVEST, REBUKE } from "./warlockLinks.js";
import { renderPactEditor } from "./warlockPactEditor.js";
import { monkSummary } from "./monkCore.js";
import { invocationChecks, witchSightResult, awakenedMindResult, increasePlan } from "./warlockChecks.js";
import { reactionDistanceFunction } from "./reactionSceneContext.js";
import { classFeatureDescription, classFeatureMissingText, classFeatureTableText, loadClassFeatureDescriptions } from "./classFeatureDescriptions.js";
import { spellbookCasters, spellSlotStatus } from "./spellSlotCore.js";
import {
  SHEET_IMPORT_LIST_SECTIONS,
  SHEET_IMPORT_SECTIONS,
  mergeImportedSpellbook,
  parseCharacterSheetImport,
  sheetImportSectionSummary,
} from "./characterSheetImportCore.js";
import { MONSTER_PROFILE_FIELD, MONSTER_PROFILE_STATBLOCK_FIELDS, monsterProfileWithImportChoices, monsterSpeedsText, sanitizeMonsterProfile } from "./monsterProfileCore.js";
import { FOLLOWS_CHARACTER_FIELD } from "./actorIdentityCore.js";
import { fiveToolsCollection, fiveToolsImportSummary, fiveToolsMonsterLabel, fiveToolsMonsterToStatblock, fiveToolsMonsters, fiveToolsSearch, isFiveToolsData }
  from "./fiveToolsMonsterCore.js";
import { createFiveToolsArchivePanel } from "./fiveToolsArchivePanel.js";
import { monsterStatblockOf, monsterStatblockSectionsToClear, monsterStatblockTargets, sameMonsterStatblock } from "./monsterStatblockShareCore.js";
import { setTokenDisplayName, statblockReplacesHitPoints, statblockTokenName } from "./tokenNameCore.js";
import { setTokenPortrait, tokenPortraitUrl } from "./tokenPortraitCore.js";
import { sheetLinks, claimSheetEditor, spatial, hasCapability, portraitAddress, sharedPortrait, words as platformWords } from "#platform";
import { MONSTER_TOKEN_SIZES, monsterTokenSizeText, planMonsterTokenSize } from "./tokenSizeCore.js";
import { fiveToolsTokenUrl } from "./fiveToolsArchiveCore.js";
import { fiveToolsBase, fiveToolsFallbackBases, loadFiveToolsSource } from "./fiveToolsSource.js";
import { monsterStatblockTextRecord, monsterStatblockTextRef } from "./monsterStatblockTextCore.js";
import { createMonsterStatblockTextLoader } from "./monsterStatblockTextLoader.js";
import { monsterLegendarySummary, planMonsterLegendary, setMonsterLegendary } from "./monsterLegendaryCore.js";
import { PC_ATTACK_MONSTER_GROUP_TITLES, legendaryActionCost, pcAttackMonsterTraitEntries } from "./pcAttackMonsterTraitsCore.js";
import { createLocalOptionsStore } from "./options/localOptionsStore.js";
import { hasCanonicalHitPoints, monsterHitPointsSummary, monsterNamesakes } from "./monsterHitPointsImportCore.js";
import { openPcAttackConsoleOnEntry, openPcAttackPopover } from "./pcAttackLauncher.js";
import { pcAttackBreathActionId } from "./pcAttackBreathId.js";
import { PC_ATTACK_CANTRIPS } from "./pcAttackCantripCatalog.js";
import { PC_ATTACK_SPELLS } from "./pcAttackSpellCatalog.js";
import { executeDirectQuickAction } from "./quickActionExecution.js";
import { isCounterspell } from "./counterspellCore.js";
import { openCounterspellPopover } from "./counterspellLauncher.js";
import { openTrackedPopover } from "./popoverDragHost.js";
import { WILD_MAGIC_SURGE_POPOVER_HEIGHT } from "./wildMagicSurgeCore.js";
import { getEffectsMutationSceneContext } from "./effectsMutations.js";
import { createSceneLifecycleAdapter } from "./sceneLifecycle.js";
import {
  CLASS_FEATURE_BY_ID,
  TECHNIQUES,
  CLASS_FEATURE_CLASSES,
  CLASS_FEATURE_RESOURCE_POOL_BY_ID,
  classFeatureBuildLabel,
  classFeatureDisplayNameWithParent,
  orderClassFeaturesByParent,
  classFeatureTargeting,
  classFeatureTargetMode,
  getAvailableClassFeatures,
  getAdditionalSubclassSpellEntries,
  getClassFeatureSubclasses,
  getEnabledClassFeatures,
  featBorrowedCandidates,
  featBorrowedWarnings,
} from "./classFeatureCatalog.js";
import { SOUL_POWER, SOUL_DICE, KNACK, soulDie, PSYCHIC_WHISPERS, VEIL, whisperPartners, GUIDED, REND, PSI_TELEPORT, psychicDestination } from "./soulknife.js";
import { GHOST_WALK, ghostPool, TRINKETS, COMPANION, soulTrinkets, trinketLimit } from "./phantom.js";
import { MANIPULATOR } from "./rogueOptions.js";
import { KNOW, RELENTLESS, comparisons, mentalComparisons, compareEnemy, maneuverForm, relentlessOperation } from "./battleMaster.js";
import { STROKE, strokeAvailable } from "./rogueLuck.js";
import { revisedFeatureNote } from "./rangerRevisedNotes.js";
import { revisedPerception } from "./rangerCamouflage.js";
import { FERAL, UA_FERAL, invisibleLocations } from "./rangerSenses.js";
import { layOnHandsChoices } from "./paladinCleanse.js";
import { graveReportText, DIVINE_SENSE } from "./paladinSense.js";
import { PRIMEVAL } from "./rangerAwareness.js";
import { rangerTrainingView, terrains } from "./rangerTraining.js";
import { rangerReplacedIds, TIRELESS as RANGER_TIRELESS } from "./rangerOptions.js";
import { rangerEditor } from "./rangerTrainingControls.js";
import { knackControls, explorerInitiative } from "./classExpertiseControls.js";
import { defenseAC, fightingStyles, styleOptions } from "./fightingStyle.js";
import { ANIMAL } from "./revisedBond.js";
import { animalEditor } from "./revisedBondEditor.js";
import { starChangeTurn } from "./druidStars.js";
import { changeConstellation, syncRangerCompanion } from "./classFeatureRuntime.js";
import { UA_AWARE, awarenessPanel } from "./rangerRevisedAwareness.js";
import { revisedAwarenessReport } from "./classFeatureRuntime.js";
import { rangerSpellStatus, revisedSpellChange } from "./rangerSpells.js";
import { forgeOptions } from "./clericForge.js";
import { soulSpent } from "./clericStrikes.js";
import { NIGHT_STEPS, BALM, ORDER_DEMAND, orderSave, GRAVE_SOUL, GRAVE_EYES, FORGE_BLESSING, FORGE_SAINT, CORONA, DAWN, WAR_PRIEST, MOVE_COPY, DUPLICITY, NATURE_MASTER, CHARM_NATURE, natureSave, READ_THOUGHTS, thoughtSave, VISIONS, visionFocus, PRESERVE_LIFE, CLERIC_HARNESS, INTERVENTION, automaticIntervention } from "./clericOptions.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { faithfulTrigger } from "./druidFaithful.js";
import { BLAZING_REVIVAL, revivalParent, CAUTERIZING_FLAMES, FIRE_SPIRIT, FULL_OF_STARS, COSMIC_OMEN, STARRY, INFEST, SPREAD, FAITHFUL_SUMMONS, GUARDIAN_SPIRIT, UNICORN_SPIRIT, MIGHTY_SUMMONER, SPIRIT_TOTEM, DREAM_WALKER, dreamScrying, HIDDEN_PATHS, NATURAL_RECOVERY, SUMMER_BALM, STAR_MAP, THOUSAND_FORMS, wildForm } from "./druidOptions.js";
import { stoneSave } from "./wizardStoneSave.js";
import { surgePool, shroudTrigger, ARCANE_DEFLECTION, stoneBlocker, transmutations, SHAPECHANGER, TRANSMUTER_STONE, THRALLS, harvestSpent, ARCANE_RECOVERY, ARCANE_WARD, DURABLE_SUMMONS, PORTENT, TRANSPOSITION, portentSpent } from "./wizardOptions.js";
import { unearthlyRecovery, empoweredHealing } from "./sorcererDivine.js";
import { CAVALCADE, cavalcadeOffer, TRANCE, tranceOffer, BASTION, bastionOptions, BALANCE, IMPLOSION, implosionOffer, REVELATION, revelationBenefits, TELEPATHIC_SPEECH, WIND_SOUL, STORM_HEART, stormHeartNote, TEMPEST_FLIGHT, UMBRAL_FORM, SHADOW_WALK, SHADOW_HOUND, GRAVE_STRENGTH, BEND_LUCK, EMPOWERED_HEALING, FAVORED, UNEARTHLY_RECOVERY, MAGICAL_GUIDANCE, DIVINE_WINGS, DRAGON_WINGS, DRAGON_PRESENCE, ANCESTOR, AFFINITY, ancestryTypes, draconicElement } from "./sorcererOptions.js";
import { sorcerySlotOptions } from "./sorcererFont.js";
import { sorcererSpellStatus, replaceDivineSpell } from "./sorcererSpells.js";
import { wizardSpellStatus, wizardBookFields, wizardFormulas, changeWizardCantrip } from "./wizardSpells.js";
import { druidSpellStatus } from "./druidSpells.js";
import { clericSpellStatus } from "./clericSpells.js";
import { bardSpellStatus } from "./bardSpells.js";
import { paladinSpellStatus } from "./paladinSpells.js";
import { thirdCasterStatus } from "./thirdCaster.js";
import { MIGHTY, PUSH_SWARM, STEP_SWARM, DISPERSE } from "./rangerSwarm.js";
import { MISTY_WANDERER } from "./rangerFeyMagic.js";
import { TWIST, rangerSpellDC } from "./rangerHunterDefense.js";
import { coverSave, BULWARK, POWER, MIND, LEAP, MOVING, leapRange } from "./psiWarrior.js";
import { initiativeCheck } from "./classInitiative.js";
import { rageSavePending } from "./hpConditionRulesCore.js";
import { rageSaveDC, RELENTLESS_RAGE_FEATURE_ID } from "./classFeatureReminderCore.js";
import { CONSULT, consultation, spiritSpells } from "./ancestralGuardian.js";
import { wildWeapons } from "./wildWeapon.js";
import { wildSaveControl, wildSpiritControl, wildDiceControl } from "./barbarianWildControls.js";
import { UNSTABLE, CONTROLLED, WILD_SURGE, AWARENESS, BOLSTER, bolsterChoice, bolsterOptions, bolstered, bolsteredTotal } from "./barbarianWild.js";
import { SOUL, ADAPTATIONS, soulName } from "./beastForm.js";
import { POUNCE } from "./barbarianOptions.js";
import { BEYOND, beyondDeath, DIVINE_FURY, WARRIOR_GODS, FANATIC, ZEALOUS, fanaticAvailable } from "./zealot.js";
import { STORM_AURA, STORM_SOUL, STORM_FURY, stormEnvironment, stormSoulNotes, stormFuryRule } from "./stormHerald.js";
import { stormPulseControl } from "./stormHeraldControls.js";
import { PRESENCE, presenceNote } from "./berserker.js";
import { primalMaximum, totemAspectNotes } from "./barbarianCore.js";
import { HUNTER_SENSE } from "./rangerHunterSense.js";
import { PORTAL, detectPortal, ETHEREAL, RETURN as ETHEREAL_RETURN } from "./rangerHorizon.js";
import { IRON_MIND } from "./rangerGloom.js";
import { PRIMAL_BEAST } from "./rangerCompanionLink.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { primalForms } from "./rangerPrimalBeast.js";
import { primalDead } from "./rangerPrimalDeath.js";
import { companionOrdersFor, autonomousCompanion } from "./rangerCommands.js";
import { companionSave, COMPANION as RANGER_COMPANION, TRAINING as BEAST_TRAINING, FURY as BEAST_FURY } from "./rangerCompanion.js";
import { HYPNOTIC_GAZE, INSTINCTIVE_CHARM } from "./wizardEnchantment.js";
import { charmSaveLabel } from "./wizardCharm.js";
import { commandSave } from "./wizardThralls.js";
import { canMaintainGaze, gazeSave } from "./wizardGaze.js";
import { classActionTurn, wildfireOrderPlan, dancingOrderPlan, monkBonusPlan } from "./monkTurn.js";
import { bendLuckBlocker, creatureCanReact } from "./reactionCandidatesCore.js";
import { oathCapstone, fifthSlot, legendReaction } from "./paladinCapstone.js";
import { unsettlingBlocker } from "./bardInspiration.js";
import { danceChoice } from "./bardDancingItem.js";
import { MOTE, ANIMATE_ITEM, creationMinimum, CREATE_ITEM, creationSlots, creationPayment } from "./bardOptions.js";
import { WHISPER_MANTLE, shadowCount, shadowPool, TERROR, SHADOW_LORE, whisperNote } from "./bardWhispers.js";
import { GUARD as SWORD_GUARD } from "./bardSwords.js";
import { silenced, bardSpellDC, COMBAT_INSPIRATION, COUNTERCHARM, MANTLE, MAJESTY, UNBREAKABLE, PERFORMANCE, performanceNote } from "./bardSongs.js";
import { countercharmBlocker, inspirationBlocker, SUPERIOR_INSPIRATION, superiorInspiration } from "./bardInspiration.js";
import { VIGILANT } from "./paladinWatchers.js";
import { vigilantRebuke, legendReroll } from "./classFeatureRuntime.js";
import { INSPIRING, ALACRITY, ATHLETE, GLORIOUS, LEGEND, MORTAL_BULWARK } from "./paladinGlory.js";
import { BLESSED, blessedCantrips, clericCantrips, HARNESS, recoverableSlots } from "./paladinOptions.js";
import { CONQUERING } from "./paladinConquest.js";
import { ABJURE } from "./paladinVengeance.js";
import { VINES } from "./paladinAncients.js";
import { DESTROY_UNDEAD } from "./clericOptions.js";
import { turningNote, paladinSpellDC } from "./paladinTurning.js";
import { TABLE_WEAPON, sacredWeaponOptions } from "./sacredWeapon.js";
import { scribeLabel, scribeAction, MANIFEST_MIND, mindPool } from "./wizardScribe.js";
import { isOffTurn } from "./reactionTrackerCore.js";
import { bladesongBonus, WARD_HP } from "./wizardOptions.js";
import { defensiveSave, durableMagic, powerSurgeOffer } from "./wizardWarMagic.js";
import { COLOSSUS, STORM, STONE, GIANT, FIRE, runeActive, frostBonus } from "./runeKnight.js";
import { canDelay, samuraiMarker } from "./samuraiTurn.js";
import { LAST_STAND, TIRELESS, COURT, MAGIC_ARROW, EVER_READY, BOND, bondedWeapons, SECOND_WIND, SURGE, INDOMITABLE, increaseMilestones, UNARMED_STYLE, TECHNIQUE, TECHNIQUE_PREFIX } from "./classProgression.js";
import { rangerExpansionCoverage } from "./rangerCoverage.js";
import { rogueExpansionCoverage, rogueContest } from "./rogueCoverage.js";
import { barbarianExpansionCoverage } from "./barbarianCoverage.js";
import { fighterExpansionCoverage } from "./fighterCoverage.js";
import { monkExpansionCoverage } from "./monkCoverage.js";
import { phbCoverage } from "./phbCoverage.js";
import { classChoiceStatus, sheetFeatureOption, adeptWarnings } from "./classChoiceCore.js";
import {
  MAX_CHARACTER_CLASSES,
  activeClassFeatureInstances,
  classFeatureAutoActivateParentFeatureId,
  classFeatureChoiceOptions,
  classFeatureDisplayName,
  classFeatureDurationParentFeatureId,
  classFeatureDurationTiming,
  classFeatureEffectProjection,
  CLASS_FEATURE_MAX_VISIBLE_DURATION_ROUNDS,
  classFeatureIsReferenceOnly,
  classFeatureParentFeatureId,
  classFeatureRequiredActiveFeatureId,
  classFeatureRuntimeSupport,
  classFeatureTheme,
  classFeatureRemainingRounds,
  classFeatureResourceEntries,
  classFeatureRequiresActivationChoice,
  classFeatureSpecialRefresh,
  classFeatureTemporaryHpAmount,
  classFeatureTemporaryHpDie,
  classFeatureTwinnedSpellCost,
  purifyingSpellSelectionOptions,
  resolvePurifyingSpellChoice,
  resolveClassFeatureResourceMaximum,
  resolveClassFeatureResourceDie,
  sanitizeCharacterBuild,
  resolveClassFeatureProgressionValue,
} from "./classFeatureCore.js";
import {
  activateClassFeature,
  divineSenseReport,
  primevalReport,
  moveDuplicate, commandNature, commandCompanion, commandWildfire, commandDancingItem, applyDancingSpeed,
  magicSchoolsNearby,
  infuseWildWeapon,
  markWizardThralls, markShepherdSummons,
  protectWizardSummons,
  useClassFeatureReaction,
  resolvePactIntervention,
  useMercy,
  toggleSunShield,
  usePsiPower,
  applyPrimalMaximum,
  bestialAdaptation,
  resolveRelentlessRage,
  regainSuperiority,
  resolveMonkPrivilege,
  applyMonkDiscipline,
  applyEldritchMaster,
  adjustClassFeatureResource,
  convertClassFeatureSpellSlot,
  createClassFeatureSpellSlot,
  deactivateClassFeature,
  resolveEtherealReturn,
  finishSamuraiTurn,
  useStormOmen,
  useStormSoul,
  resolveStormFury,
  getClassFeatureState,
  applyLayOnHands,
  applySpeciesHpTrait,
  applySpeciesTeleport,
  previewSpeciesHpTrait,
  purifyClassFeatureSpell,
  restoreWildMagicTidesOfChaos,
  resetClassFeatureResources,
  chooseRestRecovery,
  shortRestClassFeatureResources,
  harvestSpellKill, keepGraveSoul, spendPowerSurge, resolveDeflectingShroud, resolveStormHeart, showClassFeatureVisual,
  placeClassFeatureVisual,
  useWizardTransposition,
  keepClassFeatureVisual,
  placeTargetIds,
  burstPlacedFeature,
  useFeatureStay,
  spendBardicInspirationDie,
  KEPT_DIE_SPENT_LABELS,
  changeTrinket,
  unarmedGrapple,
} from "./classFeatureRuntime.js";
import { wizard } from "./wizardScores.js";
import { visualButtons, activationVisualHint, featurePassedByLabel, featureVisualElements, featureVisualHint, isManualFeatureVisual, keptFeatureVisual, placeRangeFeet, placedFeatureVisuals, stayingFeatureVisual, repeatedFeatureVisual } from "./featureScores.js";
import { WIZARD_WARD_META_KEY, FEATURE_KEPT_META_KEY, FEATURE_PLACE_META_KEY, activeFeatureStays } from "./embersVisualRehydrationCore.js";
import { damageTypeLabel } from "./damageDefensesCore.js";
import { pcMonsterAreaRuleId } from "./pcAttackBreathId.js";
import { speciesHealDice, speciesHpTraitAmount, speciesHpTraitAmountLabel, speciesReductionHint } from "./speciesHpTraitCore.js";
import { speciesSpellCast, speciesSpellActionId, speciesSpellOpenRequest, speciesTraitSave } from "./speciesInnateSpellCore.js";
import { ADEPT_ABILITIES } from "./featCatalog.js";
import { sunShieldOff, stillnessChoices, monkHighLevelOperation } from "./monkDefenseCore.js";
import { kenseiTraining, kenseiWeapon } from "./monkKensei.js";
import { mercyChoices } from "./monkMercy.js";
import { astralState } from "./monkAstral.js";
import { ARMS, VISAGE, BODY, AWAKENED, HEALING, ULTIMATE, HARM, TOUCH, BOLT, BURST, SHIELD, PARRY, SHARPEN, WEAPONS, LUCK, QUICK_HEAL, DEDICATED, STILLNESS, DIAMOND, PERFECT, EMPTY_BODY, SHADOW_ARTS, shadowSpells, monkSpellFeature, WHIP, AIR_FIST } from "./monkOptions.js";
import { ARCANUM, MASTER, arcanumLevels, chosenArcanum, isWarlockSpell, invocationRuleId } from "./warlockOptions.js";
import { perfBootPage } from "./perfProbe.js";
import { rulesTextBlock } from "./rulesTextView.js";
import { privateTextMissingNote } from "./privatePackCore.js";
import {
  FEATS, FEATS_FIELD, FEAT_ABILITY_LABELS, FEAT_BOOK_SOURCES, FEAT_DAMAGE_TYPES, MAX_FEATS,
  FEAT_CANTRIPS, FEAT_CLASS_LABELS, featChoiceSlots, featDisplayName, featPluginLine, featWarnings, getFeat, sanitizeFeats,
  MAX_FEAT_RITUALS, FEAT_LONG_REACH_METERS,
} from "./featCatalog.js";

perfBootPage(OBR);

import { requestSpellAreaPlacement } from "./spellAreaPlacementClient.js";
import { spellTeleportDestinationPosition } from "./spellTeleportCore.js";
import { speciesTeleportInfo, speciesTeleportRuleId } from "./speciesTeleportCore.js";
import { speciesNaturalWeaponAction, speciesNaturalWeaponState } from "./speciesNaturalWeaponCore.js";
import { readableResourceExpression } from "./resourceExpressionText.js";
import { transformationArmorClassView, transformationTemplateOf } from "./transformationFormsCore.js";

// The icons the page writes in its HTML (data-icon), as masks of the text's colour (docs/ICONE.md, IC-D7).
paintIcons(document);

const META_KEY = `${ID}/meta`;
// DG-4b of the VTT (docs/STUDIO_DATI_DI_GIOCO.md, DG4-D5 (a)): the sheet opened on a monster's model of the GM's library
// (?model=<ref>, or ?model=new for a new one), without a token: the same editor and import, Salva writes the model.
const modelSearch = new URLSearchParams(window.location.search).get("model");
const modelMode = modelSearch !== null;
let monsterModel = null;
let editorSession = null;
let actorSession = null;
let libraryMode = "";
let libraryOperation = "";
function showModelDestination(mode) {
  libraryMode = mode;
  libraryOperation = crypto.randomUUID();
  $("modelIdentity").hidden = false;
  $("modelName").required = true;
  $("modelVariant").hidden = mode !== "edit";
  $("modelDestination").textContent = ({
    edit:"Salva aggiorna il modello e tutti i suoi collegamenti.",
    new:"Crea un modello nei Dati. Puoi compilare i campi o importare una scheda.",
    variant:"Salva crea un modello indipendente. L’originale resta invariato.",
    book:"Salva collega la versione di gioco a questo libro.",
  })[mode];
  $("saveAll").textContent = mode === "variant" ? "Salva variante" : "Salva";
}
// A monster's block applied in the editor since it was opened: the model is the import's, not a correction.
let modelImportApplied = false;
let linkedDraft = null;
import { listenForFeature, otherSheetId, sheetId } from "./featureSheetLink.js";
const initiativeCardSearchParams = new URLSearchParams(window.location.search);
const sourceId = initiativeCardSearchParams.get("source") || "";
const parallelSheet = sourceId && initiativeCardSearchParams.get("parallel")==="1";
const MODAL_ID = modelMode ? MONSTER_MODEL_EDITOR_ID : parallelSheet ? otherSheetId(sourceId) : sheetId;
if (parallelSheet) document.querySelector("[data-popover-id]").dataset.popoverId=MODAL_ID;
const TRACKER_POPOVER_TOGGLE_CHANNEL = ID + "/tracker-popover-toggle";
const sceneLifecycle = createSceneLifecycleAdapter({ obr: OBR });

// Changes typed in the editor and not saved (lot L19): closing asks first instead of dropping them.
let editorChanged = false;
async function closeInitiativeCardPopover() {
  if (editing && editorChanged && !await askDiscard($("title").textContent)) return;
  void OBR.broadcast.sendMessage(TRACKER_POPOVER_TOGGLE_CHANNEL, {
    type: "closed",
    id: MODAL_ID,
  }, { destination: "LOCAL" }).catch(() => {});
  void OBR.popover.close(MODAL_ID);
}
const requestedQuickActionId = initiativeCardSearchParams.get("quickAction") || "";
let requestedQuickActionHandled = false;
const labels = { str: "FOR", dex: "DES", con: "COS", int: "INT", wis: "SAG", cha: "CAR" };
const DEFENSE_CHOICES = [["", "—"], ["resistance", "Res."], ["immunity", "Imm."], ["vulnerability", "Vuln."]];
const DEFENSE_LIST_BY_KIND = { resistance: "resistances", immunity: "immunities", vulnerability: "vulnerabilities" };
const $ = (id) => document.getElementById(id);

let item = null;
let profile = null;
let isGM = false;
let viewerId = "";
let exhaustionSaving = false;
// The exhaustion level being saved, shown at once; null when no save runs.
let exhaustionPending = null;
let quickActionLaunching = false;
let classFeatureMutating = false;
let currentRoundValue = 1;
let featureTurn = null;
let draftBlessed=[];
let rangerDraft=null;
let summonDraft=null;
let beastOrderDraft=null;
let draftEnabledFeatureIds = new Set();
let draftKnownAvailableFeatureIds = new Set();
let requestedFeature = initiativeCardSearchParams.get("feature") || "";
let activeCardTab = requestedFeature ? "class-features" : "stats";
let editing = false;
// The spellbook being edited: rebuilt from the profile each time the editor opens, saved with Salva.
let draftSpellbook = sanitizeSpellbook(null);
// The card's monster profile (a stat block's source and Multiattack): undefined until the card has one or a monster's
// block is applied, so a character's card keeps its shape.
let draftMonsterProfile;
// Prepara mode (renderSpellPreparation): the spells left unprepared while the GM ticks, null outside it.
let spellPreparationDraft = null;
let preparationCantrip = null;
// The spell of the book whose details are open (one at a time), "" when none is.
let expandedSpellbookSpellId = "";
// After a long rest from the card, a character who prepares spells is reminded to review them, until Prepara.
let spellPreparationReminder = false;
// Spell slot pips: the values the GM clicked and not yet stored (poolId → current, poolId → name), shown at once;
// spellSlotWriting while one write runs, the next one taking the latest click.
const spellSlotPending = new Map();
const spellSlotPendingNames = new Map();
let spellSlotWriting = false;

const spellOptions = getQuickActionSpellOptions();

const BARDIC_INSPIRATION_FEATURE_ID = "bardo-ispirazione-bardica";
const SORCERY_POINTS_POOL_ID = "stregone-punti-stregoneria";
const WILD_MAGIC_SURGE_FEATURE_ID = "stregone-magia-selvaggia-impulso-di-magia-selvaggia";
const WILD_MAGIC_TIDES_FEATURE_ID = "stregone-magia-selvaggia-onde-di-caos";
const WILD_MAGIC_TIDES_POOL_ID = "stregone-magia-selvaggia-onde-di-caos-usi";
const WILD_MAGIC_CONTROLLED_FEATURE_ID = "stregone-magia-selvaggia-caos-controllato";
const TWINNED_SPELL_FEATURE_ID = "stregone-metamagia-incantesimo-raddoppiato";
// Twinned Spell, the sorcerer's or a feat's (lot F9-2 of docs/STUDIO_TALENTI.md: Metamagic Adept's card, spending the
// feat's points): the pool its cost names.
const isTwinnedSpell = (feature) => feature?.id === TWINNED_SPELL_FEATURE_ID || feature?.sourceFeatureId === TWINNED_SPELL_FEATURE_ID;
const twinnedSpellPoolId = (feature) => feature?.resourceCosts?.find((cost) => cost?.poolId)?.poolId || "stregone-punti-stregoneria";
const SPELL_THIEF_FEATURE_ID = "ladro-mistificatore-arcano-ladro-di-incantesimi";
const UNSETTLING_WORDS_FEATURE_ID = "bardo-collegio-dell-eloquenza-parole-inquietanti";
const UNIVERSAL_SPEECH_FEATURE_ID = "bardo-collegio-dell-eloquenza-linguaggio-universale";
const CONTAGIOUS_INSPIRATION_FEATURE_ID = "bardo-collegio-dell-eloquenza-ispirazione-contagiosa";

const WILD_MAGIC_GUIDANCE = Object.freeze({
  "01-02": { where: "Sullo Stregone", duration: "1 minuto; nuovo tiro all'inizio di ogni suo turno", resolve: "Tiro sulla tabella manuale; ignora 01-02 nei tiri successivi." },
  "03-04": { where: "Sullo Stregone", duration: "1 minuto", resolve: "Linea di vista e applicazione del senso speciale al tavolo." },
  "05-06": { where: "Spazio libero entro 1,5 m dallo Stregone", duration: "Scompare dopo 1 minuto", resolve: "Il DM sceglie il modron; nessun token o stat block creato." },
  "07-08": { where: "Centrato sullo Stregone", duration: "Istantanea", resolve: "Risolvi danni e TS con il tavolo; il link all'incantesimo è consultivo." },
  "09-10": { where: "Bersagli scelti al tavolo", duration: "Istantanea", resolve: "Risolvi il lancio di 5° livello manualmente; nessun danno automatico." },
  "11-12": { where: "Sullo Stregone", duration: "Finché il tavolo non ripristina l'altezza", resolve: "Tira d10 e misura manualmente; nessun token scalato." },
  "13-14": { where: "Centrato sullo Stregone", duration: "1 minuto completo, senza concentrazione", resolve: "TS e area al tavolo; il link all'incantesimo non crea concentrazione." },
  "15-16": { where: "Sullo Stregone", duration: "1 minuto", resolve: "Ricorda 5 PF all'inizio del turno; non mutare i PF automaticamente." },
  "17-18": { where: "Sullo Stregone", duration: "Fino allo starnuto", resolve: "Promemoria cosmetico; fine manuale." },
  "19-20": { where: "Centrato sullo Stregone", duration: "1 minuto", resolve: "Link all'incantesimo consultivo; nessuna zona o TS automatici." },
  "21-22": { where: "Creature contro il prossimo incantesimo idoneo", duration: "Primo incantesimo con TS entro 1 minuto", resolve: "Ricorda il prossimo TS; fine manuale." },
  "23-24": { where: "Sullo Stregone", duration: "Fino a Rimuovi Maledizione", resolve: "Promemoria cosmetico; terminazione manuale." },
  "25-26": { where: "Sulla fronte dello Stregone", duration: "1 minuto", resolve: "Vantaggio alla Percezione visiva resta un promemoria." },
  "27-28": { where: "Incantesimi dello Stregone", duration: "1 minuto", resolve: "Ricorda il nuovo tempo di lancio; non modificare il cast." },
  "29-30": { where: "Spazio libero visibile entro 18 m", duration: "Istantanea", resolve: "Destinazione e movimento restano manuali." },
  "31-32": { where: "Stregone sul Piano Astrale", duration: "Fino alla fine del suo turno successivo", resolve: "Ricorda il ritorno; nessun token rimosso." },
  "33-34": { where: "Prossimo incantesimo dannoso dello Stregone", duration: "Primo incantesimo idoneo o 1 minuto", resolve: "Massimizzazione dei danni al tavolo; nessun calcolo automatico." },
  "35-36": { where: "Sullo Stregone", duration: "Indefinita", resolve: "Tira d10 e aggiorna età manualmente." },
  "37-38": { where: "Spazi liberi entro 18 m", duration: "Scompaiono dopo 1 minuto", resolve: "Numero, token e stat block dei flumph restano manuali." },
  "39-40": { where: "Sullo Stregone", duration: "Istantanea", resolve: "Tiro 2d10 e modifica i PF manualmente." },
  "41-42": { where: "Sullo Stregone", duration: "Fino all'inizio del turno successivo", resolve: "Ricorda incapacità e vulnerabilità; nessun watcher dei PF." },
  "43-44": { where: "Sullo Stregone", duration: "1 minuto", resolve: "Riuso come azione bonus e distanza restano manuali." },
  "45-46": { where: "Sullo Stregone", duration: "10 minuti completi, senza concentrazione", resolve: "Link all'incantesimo consultivo; TS e movimento restano al tavolo." },
  "47-48": { where: "Spazio entro 1,5 m dallo Stregone", duration: "Scompare dopo 1 minuto", resolve: "Nessun token o stat block creato." },
  "49-50": { where: "Sullo Stregone", duration: "1 minuto", resolve: "Promemoria sulla voce; fine manuale." },
  "51-52": { where: "Accanto allo Stregone", duration: "1 minuto", resolve: "Non mutare CA e non applicare immunità automaticamente." },
  "53-54": { where: "Sullo Stregone", duration: "5d6 giorni", resolve: "Tiro della durata e fine manuali." },
  "55-56": { where: "Sullo Stregone", duration: "Ricrescono in 24 ore", resolve: "Promemoria cosmetico; fine manuale." },
  "57-58": { where: "Oggetti infiammabili toccati", duration: "1 minuto", resolve: "Nessun oggetto modificato automaticamente." },
  "59-60": { where: "Slot incantesimo dello Stregone", duration: "Istantanea", resolve: "Ripristina lo slot speso di livello più basso dai pallini della scheda Incantesimi." },
  "61-62": { where: "Sullo Stregone", duration: "1 minuto", resolve: "Promemoria sul modo di parlare." },
  "63-64": { where: "Centrata sullo Stregone", duration: "1 ora completa, senza concentrazione", resolve: "Link all'incantesimo consultivo; nessuna zona automatica." },
  "65-66": { where: "Fino a tre creature scelte entro 9 m", duration: "Istantanea", resolve: "Scelta, tiro 4d10 e danni al tavolo." },
  "67-68": { where: "Sullo Stregone e creatura più vicina", duration: "Fino alla fine del suo turno successivo", resolve: "Scegli la creatura e gestisci eventuali parità al tavolo." },
  "69-70": { where: "Fotografia iniziale delle creature entro 9 m", duration: "1 minuto; fine individuale ad attacco o incantesimo", resolve: "Non è un'aura dinamica; nessuna etichetta automatica." },
  "71-72": { where: "Sullo Stregone", duration: "1 minuto", resolve: "Resistenza a tutti i danni resta un promemoria." },
  "73-74": { where: "Una creatura casuale entro 18 m", duration: "1d4 ore", resolve: "Bersaglio e durata sono tirati al tavolo." },
  "75-76": { where: "Luce intensa entro 9 m dallo Stregone", duration: "1 minuto; Accecato fino al turno successivo", resolve: "Innesco di fine turno; non applicare Accecato automaticamente." },
  "77-78": { where: "Sullo Stregone", duration: "1 ora completa, senza concentrazione", resolve: "TS e forma di pecora al tavolo; nessuno stat block copiato." },
  "79-80": { where: "Entro 3 m dallo Stregone", duration: "1 minuto", resolve: "Effetto cosmetico; nessuna aura con etichette." },
  "81-82": { where: "Sullo Stregone", duration: "Istantanea", resolve: "Azione aggiuntiva da gestire manualmente." },
  "83-84": { where: "Ogni creatura entro 9 m", duration: "Istantanea", resolve: "Bersagli, 1d10, danni e cura restano manuali; non mutare i PF." },
  "85-86": { where: "Sullo Stregone", duration: "1 minuto", resolve: "Link all'incantesimo consultivo; risoluzione manuale." },
  "87-88": { where: "Una creatura casuale entro 18 m", duration: "10 minuti completi, senza concentrazione", resolve: "Bersaglio casuale e durata completa al tavolo." },
  "89-90": { where: "Sullo Stregone", duration: "1 minuto; fine ad attacco o incantesimo", resolve: "Promemoria con fine anticipata manuale." },
  "91-92": { where: "Sullo Stregone", duration: "Finestra di 1 minuto o innesco", resolve: "Nessun watcher morte/PF e nessun incantesimo automatico." },
  "93-94": { where: "Sullo Stregone", duration: "1 minuto", resolve: "Promemoria; non scalare il token." },
  "95-96": { where: "Fotografia iniziale dello Stregone e creature entro 9 m", duration: "1 minuto", resolve: "Non è un'aura dinamica; vulnerabilità resta manuale." },
  "97-98": { where: "Attorno allo Stregone", duration: "1 minuto", resolve: "Promemoria cosmetico." },
  "99-00": { where: "Pool Punti Stregoneria dello Stregone", duration: "Istantanea", resolve: "Dopo conferma può ripristinare il pool; annullabile dalla cronologia." },
});

function requestPopoverHeight(height) {
  void OBR.broadcast.sendMessage(TRACKER_POPOVER_TOGGLE_CHANNEL, {
    type: "resize",
    id: MODAL_ID,
    height,
  }, { destination: "LOCAL" }).catch(() => {});
}

function syncCardTabs() {
  const spellbookActive = activeCardTab === "spellbook";
  const quickActionsActive = activeCardTab === "quick-actions";
  // Attacks (weapons and cantrips) are a GM tool: their tab is the GM's only.
  const attacksActive = isGM && activeCardTab === "attacks";
  const classFeaturesActive = activeCardTab === "class-features";
  const statsActive = !spellbookActive && !quickActionsActive && !attacksActive && !classFeaturesActive;
  $("statsTab").setAttribute("aria-selected", statsActive ? "true" : "false");
  $("spellbookTab").setAttribute("aria-selected", spellbookActive ? "true" : "false");
  $("quickActionsTab").setAttribute("aria-selected", quickActionsActive ? "true" : "false");
  $("attacksTab").setAttribute("aria-selected", attacksActive ? "true" : "false");
  $("classFeaturesTab").setAttribute("aria-selected", classFeaturesActive ? "true" : "false");
  $("attacksTab").hidden = !isGM;
  $("statsTab").tabIndex = statsActive ? 0 : -1;
  $("spellbookTab").tabIndex = spellbookActive ? 0 : -1;
  $("quickActionsTab").tabIndex = quickActionsActive ? 0 : -1;
  $("attacksTab").tabIndex = attacksActive ? 0 : -1;
  $("classFeaturesTab").tabIndex = classFeaturesActive ? 0 : -1;
  $("view").hidden = editing || !statsActive;
  $("spellbookView").hidden = editing || !spellbookActive;
  $("quickActionsView").hidden = editing || !quickActionsActive;
  $("attacksView").hidden = editing || !attacksActive;
  $("classFeaturesView").hidden = editing || !classFeaturesActive;
  $("statsEditPane").hidden = !editing || !statsActive;
  $("spellbookEditPane").hidden = !editing || !spellbookActive;
  $("quickActionsEditPane").hidden = !editing || !quickActionsActive;
  $("attacksEditPane").hidden = !editing || !attacksActive;
  $("classFeaturesEditPane").hidden = !editing || !classFeaturesActive;
  $("form").classList.toggle("active", editing);
  // Lotto BA3: the weapons' suggested bonus follows the modifiers and classes edited in the other tabs.
  if (editing && attacksActive) refreshAttackBonusSuggestions();
  $("edit").style.display = isGM && !editing ? "inline-block" : "none";
  $("sheetImportToggle").hidden = !isGM || !editing;
  requestPopoverHeight(editing
    ? (classFeaturesActive ? 760 : spellbookActive || quickActionsActive || attacksActive ? 680 : 640)
    : (classFeaturesActive || spellbookActive ? 680 : 560));
}

function setCardTab(tab) {
  activeCardTab = tab === "spellbook" || tab === "quick-actions" || tab === "attacks" || tab === "class-features"
    ? tab
    : "stats";
  syncCardTabs();
}

function focusFeature(id) {
  if (!sceneLifecycle.isReady() || !isGM || classFeatureMutating || quickActionLaunching) return "busy";
  if (editing || spellPreparationDraft) return "editing";
  const article=()=>Array.from($("classFeatureList").children).find(el=>el.dataset.featureId===id);
  if (!article()) {
    setCardTab("class-features");
    const status=$("classFeatureRunStatus");
    status.textContent="Capacità non più disponibile.";
    status.dataset.tone="error";
    status.scrollIntoView({block:"center"});
    return "missing";
  }
  if (id===BOND) setEditing(true);
  const tab=id===BOND?"attacks":"class-features";
  setCardTab(tab);
  requestAnimationFrame(()=>{
    if (activeCardTab!==tab || editing!==(id===BOND)) return;
    const card=id===BOND
      ? Array.from($("attackEditorList").querySelectorAll("[data-quick-action-field='bondedWeapon']")).find(box=>!box.closest("[hidden]")) || $("attackAdd")
      : article();
    if (!card) return;
    const companion=[RANGER_COMPANION,PRIMAL_BEAST].includes(id);
    const active=companion && Array.from($("classFeatureActive").children).find(row=>row.dataset.companionId===id);
    const shape=card.querySelector('select[aria-label="Forma del compagno"]');
    const revival=active && active.querySelector("[data-revival]");
    if (revival && !shape) {
      // Details load asynchronously. Never move focus again after a tab change or user input.
      void OBR.scene.items.getItems([revival.dataset.revival]).then(([pet])=>{
        if (!revival.isConnected || document.activeElement!==active || activeCardTab!==tab) return;
        const data=pet?.metadata?.[META_KEY];
        if (data?.hp===0 || data && primalDead(data)) {
          revival.open=true;
          revival.querySelector("summary").focus();
          revival.scrollIntoView({block:"center"});
        }
      }).catch(()=>{});
    }
    const transmit=id===CONTAGIOUS_INSPIRATION_FEATURE_ID && $("classFeatureActive").querySelector("[data-transmit]");
    const control=transmit || shape || active ||
      card.querySelector('input[placeholder="Totale Atletica"], select[aria-label="Aspetto da confrontare 1"]')
      || (id===STORM_SOUL && card.querySelector(".class-feature-controls button")) || card;
    if (control===active || control.tagName==="ARTICLE") control.tabIndex=-1;
    control.focus({preventScroll:true});
    control.style.outline="2px solid currentColor";
    control.addEventListener("blur",()=>control.style.removeProperty("outline"),{once:true});
    control.scrollIntoView({block:"center"});
  });
  return "focused";
}

function valueText(value, suffix = "") {
  return value === null || value === undefined ? "-" : `${value}${suffix}`;
}

function signedText(value) {
  if (value === null || value === undefined) return "-";
  return value >= 0 ? `+${value}` : String(value);
}

function quickActionId() {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return `quick-${globalThis.crypto.randomUUID()}`;
  }
  return `quick-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function selectControl(options, value = "") {
  const select = document.createElement("select");
  for (const [optionValue, label] of options) {
    const option = document.createElement("option");
    option.value = optionValue;
    option.textContent = label;
    select.appendChild(option);
  }
  select.value = value;
  return select;
}

function quickActionReference(action) {
  if (action?.kind === "spell") {
    const spell = getSpellDefinition(action.spellId);
    return spell?.catalogLabel || spell?.displayName || spell?.name || action.spellId || "";
  }
  if (action?.kind === "feature") {
    const feature = CLASS_FEATURE_BY_ID.get(action.featureId);
    return feature ? classFeatureDisplayName(feature) : action.featureId || "";
  }
  if (action?.kind === "attack") return "";
  return action?.conditionName || "";
}

function quickActionSummary(action) {
  const target = action.targetMode === "self" ? "su di sé" : "selezione corrente";
  if (action.kind === "condition") {
    return `${action.conditionName} · ${target}`;
  }
  if (action.kind === "feature") {
    const feature = CLASS_FEATURE_BY_ID.get(action.featureId);
    return `${feature ? classFeatureDisplayName(feature) : "Capacità"} · ${target}`;
  }
  if (action.kind === "attack" && action.source?.kind === "cantrip") {
    const known = action.source.spellIds || [];
    return known.length
      ? `Trucchetto · ${known.map((spellId) => PC_ATTACK_CANTRIPS.find((cantrip) => cantrip.spellId === spellId)?.name || spellId).join(", ")}`
      : "Trucchetto · scegli al lancio";
  }
  if (action.kind === "attack" && action.source?.kind === "spell") {
    const known = action.source.spellIds || [];
    return known.length
      ? `Incantesimo d'attacco · ${known.map((spellId) => PC_ATTACK_SPELLS.find((spell) => spell.spellId === spellId)?.name || spellId).join(", ")}`
      : "Incantesimo d'attacco · scegli al lancio";
  }
  if (action.kind === "attack") {
    const types = (action.components || [])
      .map((component) => DAMAGE_TYPES.find((type) => type.id === component.type)?.label || component.type);
    return `Attacco · ${action.range === "ranged" ? "distanza" : "mischia"} · ${types.join(" + ")}`;
  }
  const launch = action.launchMode === "review" ? "revisione" : "lancio rapido";
  // The cost of the cast: the uses left of its own counter, or free; a spell slot is the default.
  const uses = item ? quickActionUsesLeft(action, getClassFeatureState(item).resources) : null;
  const cost = uses ? ` · ${uses.current}/${uses.maximum} usi` : action.cost === "free" ? " · gratuito" : "";
  // A monster's innate spell with a recharge: its recharge, used when the cast spent it.
  const recharge = action.recharge ? quickActionRechargeState(action, item ? getClassFeatureState(item).resources : {}) : null;
  const rechargeText = recharge ? ` · ricarica ${recharge.recharge === 6 ? "6" : `${recharge.recharge}–6`}${recharge.ready ? "" : " usata"}` : "";
  return `Incantesimo · ${launch} · ${target}${cost}${rechargeText}`;
}

function classFeatureChoiceControl(feature, { compact = false, label = "", defaultValue = "", enabledFeatureIds = [] } = {}) {
  if (feature?.id==="paladino-giuramento-di-devozione-incanalare-divinita-arma-consacrata") {
    const weapon=document.createElement("select");
    weapon.className=compact?"class-feature-choice class-feature-choice-compact":"class-feature-choice";
    weapon.setAttribute("aria-label","Arma da consacrare");
    for (const action of sacredWeaponOptions(profile)) weapon.add(new Option(action.label,action.id));
    weapon.add(new Option("Arma al tavolo",TABLE_WEAPON));
    return weapon;
  }
  if (!classFeatureRequiresActivationChoice(feature, enabledFeatureIds, CLASS_FEATURE_BY_ID)) return null;
  const options = classFeatureChoiceOptions(feature);
  if (!options.length) return null;
  const select = document.createElement("select");
  select.className = compact
    ? "class-feature-choice class-feature-choice-compact"
    : "class-feature-choice";
  select.title = label || `Variante di ${feature?.name || "capacità"}`;
  select.setAttribute("aria-label", select.title);
  // A rolled outcome (Wild Surge's d8, rolled at the table each time Rage starts) starts empty: no outcome by default.
  if (feature?.choiceMode === "roll") {
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Esito tirato…";
    select.appendChild(placeholder);
    select.dataset.rolled = "1";
  }
  for (const optionValue of options) {
    const option = document.createElement("option");
    option.value = optionValue.id;
    option.textContent = optionValue.label;
    select.appendChild(option);
  }
  if (defaultValue && options.some((opt) => opt.id === defaultValue)) {
    select.value = defaultValue;
  }
  return select;
}

function classFeatureAutoChoiceControls(feature, { compact = false, enabledFeatureIds = [] } = {}) {
  const controls = new Map();
  const enabledList = enabledFeatureIds.length
    ? enabledFeatureIds
    : (profile ? getEnabledClassFeatures(profile).map((entry) => entry.id) : []);
  const enabledIds = new Set(enabledList);
  for (const childId of Array.isArray(feature?.autoActivateFeatureIds)
    ? feature.autoActivateFeatureIds
    : []) {
    if (!enabledIds.has(childId)) continue;
    const child = CLASS_FEATURE_BY_ID.get(childId);
    if (!child || !classFeatureRequiresActivationChoice(child, enabledList, CLASS_FEATURE_BY_ID)) continue;
    const control = classFeatureChoiceControl(child, {
      compact,
      label: `Esito automatico: ${child.name}`,
      enabledFeatureIds: enabledList,
    });
    if (control) controls.set(child.id, control);
  }
  return controls;
}

function classFeatureChoiceSelection(control) {
  return control ? String(control.value || "").trim() : "";
}

// Each roll belongs to one dropdown. Ordinary choices and rebuilt cards have no pending dice.
const diceForChoice = new WeakMap();
async function directChoiceRoll(feature,choiceId) {
  if (feature?.choiceMode!=="roll" || !choiceId) return {};
  const values=await promptAutoChoiceDieValues({[feature.id]:choiceId},[item.id]);
  return values[feature.id]==null ? {} : {value:values[feature.id]};
}

// A rolled outcome still empty (Wild Surge's d8): its control, so that the activation waits for the roll.
function classFeatureUnrolledControl(controls) {
  return [...controls].find((control) => control?.dataset?.rolled === "1" && !classFeatureChoiceSelection(control)) || null;
}

function classFeatureAutoChoiceSelection(controls) {
  return Object.fromEntries(
    [...(controls instanceof Map ? controls.entries() : [])]
      .map(([featureId, control]) => [featureId, classFeatureChoiceSelection(control)])
      .filter(([, choiceId]) => choiceId),
  );
}

// An automatic choice whose temporary hit points take a die rolled at the table (Wild Surge's Shadowy Tendrils on
// entering Rage, CAP-TEMP): the roll, asked before the activation, by child feature. Cancelling cancels the activation.
async function askFeature(title, label, targetIds, options = {}) {
  const result = await askGame(OBR, {
    actorId: item.id, targetIds, checkSelection: true, title, action: "Continua",
    field: { label, integer: true, ...options },
  });
  if (result === null) throw { cancelled: true };
  return result;
}

function askTempHp(title, die, targetIds) {
  const max = Number(die.split("d").pop());
  return askFeature(title, `PF temporanei · ${die} (1–${max})`, targetIds, { min: 1, max });
}

async function promptAutoChoiceDieValues(autoChoiceIds = {}, targetIds) {
  const values = {};
  for (const [childId, choiceId] of Object.entries(autoChoiceIds || {})) {
    const child = CLASS_FEATURE_BY_ID.get(childId);
    const die = classFeatureTemporaryHpDie(child, choiceId);
    if (!die) continue;
    const label = classFeatureChoiceOptions(child).find((option) => option.id === choiceId)?.label || child.name;
    const raw = await askTempHp(label, die, targetIds);
    const faces = Number(die.slice(2));
    const roll = Number(String(raw).trim());
    if (!Number.isInteger(roll) || roll < 1 || roll > faces) throw new Error(`${label}: inserisci il ${die} tirato (1–${faces}).`);
    values[childId] = roll;
  }
  return values;
}

function classFeatureSelectionTargetIds(feature) {
  return classFeatureTargetMode(feature, profile?.characterBuild) === "selection"
    ? OBR.player.getSelection().catch(() => [])
    : undefined;
}

function classFeatureResourceRemaining(feature, state = getClassFeatureState(item)) {
  const cost = Array.isArray(feature?.resourceCosts) ? feature.resourceCosts[0] : null;
  if (!cost?.poolId) return null;
  const entry = classFeatureResourceEntries(
    state,
    [feature],
    CLASS_FEATURE_RESOURCE_POOL_BY_ID,
    profile?.characterBuild,
    profile?.abilityModifiers,
  ).find((value) => value.pool.id === cost.poolId);
  return entry?.unlimited ? null : entry?.current ?? null;
}

function showPurifyingSpellSelectionModal(spells, resolvedIds) {
  return new Promise((resolve, reject) => {
    const options = purifyingSpellSelectionOptions(spells);
    if (!options.length) {
      reject(new Error("Il bersaglio non ha incantesimi attivi da terminare."));
      return;
    }

    const backdrop = document.createElement("div");
    backdrop.className = "purifying-spell-modal-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-labelledby", "purifying-touch-modal-title");

    const dialog = document.createElement("div");
    dialog.className = "purifying-spell-dialog";

    const header = document.createElement("div");
    header.className = "purifying-spell-header";

    const title = document.createElement("div");
    title.id = "purifying-touch-modal-title";
    title.className = "purifying-spell-title";
    title.textContent = "Tocco Purificatore";

    const subtitle = document.createElement("div");
    subtitle.className = "purifying-spell-subtitle";
    subtitle.textContent = "Quale effetto vuoi terminare?";

    header.append(title, subtitle);

    const list = document.createElement("div");
    list.className = "purifying-spell-list";
    list.setAttribute("role", "listbox");
    list.setAttribute("tabindex", "0");

    let selectedIndex = 0;
    const cardElements = [];

    const updateSelection = (index) => {
      selectedIndex = Math.max(0, Math.min(index, options.length - 1));
      cardElements.forEach((card, i) => {
        const isSelected = i === selectedIndex;
        card.setAttribute("aria-selected", isSelected ? "true" : "false");
        card.dataset.selected = isSelected ? "1" : "0";
      });
      confirmButton.disabled = selectedIndex < 0 || selectedIndex >= options.length;
    };

    options.forEach((opt, index) => {
      const card = document.createElement("div");
      card.className = "purifying-spell-card";
      card.setAttribute("role", "option");
      card.setAttribute("aria-selected", index === 0 ? "true" : "false");

      const topRow = document.createElement("div");
      topRow.className = "purifying-spell-card-top";

      const name = document.createElement("span");
      name.className = "purifying-spell-name";
      name.textContent = opt.name;
      topRow.appendChild(name);

      if (opt.isConcentration) {
        const concBadge = document.createElement("span");
        concBadge.className = "purifying-spell-conc-badge";
        concBadge.textContent = "Concentrazione";
        topRow.appendChild(concBadge);
      }

      card.appendChild(topRow);

      const casterRow = document.createElement("div");
      casterRow.className = "purifying-spell-caster";
      casterRow.textContent = opt.subtitle || "Origine sconosciuta";
      card.appendChild(casterRow);

      card.addEventListener("click", () => {
        updateSelection(index);
      });

      cardElements.push(card);
      list.appendChild(card);
    });

    const actions = document.createElement("div");
    actions.className = "purifying-spell-actions";

    const cancelButton = document.createElement("button");
    cancelButton.type = "button";
    cancelButton.className = "edit";
    cancelButton.textContent = "Annulla";

    const confirmButton = document.createElement("button");
    confirmButton.type = "button";
    confirmButton.className = "primary";
    confirmButton.textContent = "Termina effetto";

    actions.append(cancelButton, confirmButton);
    dialog.append(header, list, actions);
    backdrop.appendChild(dialog);

    const cleanup = () => {
      window.removeEventListener("keydown", onKeyDown);
      backdrop.remove();
    };

    const handleConfirm = () => {
      const selected = options[selectedIndex];
      if (!selected) {
        cleanup();
        reject({ cancelled: true });
        return;
      }
      cleanup();
      resolve({
        targetIds: resolvedIds,
        spellInstanceId: selected.instanceId,
        spellName: selected.name,
      });
    };

    const handleCancel = () => {
      cleanup();
      reject({ cancelled: true });
    };

    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        handleCancel();
      } else if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        handleConfirm();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        updateSelection(selectedIndex + 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        updateSelection(selectedIndex - 1);
      }
    };

    cancelButton.addEventListener("click", handleCancel);
    confirmButton.addEventListener("click", handleConfirm);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) handleCancel();
    });
    window.addEventListener("keydown", onKeyDown);

    document.body.appendChild(backdrop);
    updateSelection(0);
    list.focus();
  });
}

export async function choosePurifyingSpell(targetIds, { promptModal = showPurifyingSpellSelectionModal } = {}) {
  const ids = Array.isArray(targetIds) && targetIds.length
    ? targetIds
    : await OBR.player.getSelection().catch(() => []);
  const resolvedIds = ids.length ? ids : [item.id];
  const [target] = await OBR.scene.items.getItems(resolvedIds).catch(() => []);
  const spells = getSpellsFromItem(target).filter((spell) =>
    spell?.castContext?.staticZoneOwner !== true
  );
  if (!spells.length) throw new Error("Il bersaglio non ha incantesimi attivi da terminare.");
  if (spells.length === 1) {
    return {
      targetIds: resolvedIds,
      spellInstanceId: spells[0].instanceId,
      spellName: spells[0].name,
    };
  }
  return promptModal(spells, resolvedIds);
}

async function launchSpecialClassFeature(feature, targetIds) {
  const adapter = String(feature?.runtimeSupport?.adapter || "").trim();
  if (adapter === "lay-on-hands") {
    const rawValue = await askFeature(feature.name, "Punti da spendere", targetIds, { min: 1, value: "1" });
    await applyLayOnHands({
      sourceId: item.id,
      featureId: feature.id,
      targetIds,
      value: rawValue,
      mode: "heal",
    });
    return;
  }
  if (adapter === "purifying-touch") {
    const selected = await choosePurifyingSpell(targetIds);
    await purifyClassFeatureSpell({ sourceId: item.id, featureId: feature.id, ...selected });
  }
}

// A species trait that changes hit points, from a quick action: the roll it needs is asked here, the runtime writes
// the HP and spends the use in one command.
async function launchSpeciesHpTrait(feature, targetIds) {
  const spec = feature.hpTrait;
  const ask = (label, options) => askFeature(feature.name, label, targetIds, options);
  if (spec.kind === "shift") {
    const value = spec.bonusDie ? await askTempHp(feature.name, spec.bonusDie, targetIds) : "";
    await activateClassFeature({ sourceId: item.id, featureId: feature.id, value });
    return;
  }
  let value = "";
  let damage = "";
  let hit = true;
  let hitDice = "";
  let expectedDamage;
  const dice = spec.kind === "heal" ? speciesHealDice(spec, profile) : null;
  if (dice) value = await ask(`Totale di ${dice.label} (${dice.min}–${dice.max})`, { min: dice.min, max: dice.max });
  // Lot F5-2 of docs/STUDIO_TALENTI.md: Healer's cure, the target's Hit Dice when its sheet has none.
  if (spec.kind === "heal" && spec.plusTargetHitDice) hitDice = await ask("Dadi Vita del bersaglio (facoltativo)", { optional: true });
  if (spec.kind === "temp" && spec.onHit) {
    hit = await askGame(OBR, { actorId: item.id, targetIds, checkSelection: true, title: "Il morso ha colpito?",
      subject: feature.name, alternate: "Mancato", action: "Colpito" });
    if (hit === null) throw { cancelled: true };
  }
  if (spec.kind === "reduce") {
    const { lastDamage, revision, corrected } = await previewSpeciesHpTrait({ sourceId: item.id, featureId: feature.id });
    if(corrected) throw new Error("Riduzione già registrata su questo danno.");
    expectedDamage=revision;
    value = await ask((lastDamage?"Cronologia · "+lastDamage.amount+" danni. ":"")+`Totale tirato (${speciesReductionHint(spec, profile)})`);
    if (!lastDamage || lastDamage.needsTotal) damage = await ask("Danni subiti prima del limite a 0 PF");
  }
  await applySpeciesHpTrait({ sourceId: item.id, featureId: feature.id, targetIds, value, damage, hit, hitDice, expectedDamage });
}

// The list a launch starts from and its status line: the spellbook, the quick actions or the attacks.
function quickActionSurface(action) {
  if (isSpellbookQuickAction(action)) return { listId: "spellbookList", statusId: "spellbookRunStatus" };
  return isAttackQuickAction(action)
    ? { listId: "attacks", statusId: "attackRunStatus" }
    : { listId: "quickActions", statusId: "quickActionRunStatus" };
}

async function launchQuickAction(action, choiceId = "", autoChoiceIds = {}, surface = quickActionSurface(action)) {
  // The commands go to the Effects coordinator, which only the GM's browser runs: a player's click waited 2 × 8 s
  // for nothing (audit online, ON-09). The list stays readable, its buttons are off.
  if (!isGM) return;
  const operation = sceneLifecycle.capture({ operationId: `initiative-quick-action:${action?.id || "unknown"}:${Date.now().toString(36)}` });
  if (!sceneLifecycle.isCurrent(operation) || !item || quickActionLaunching) return;
  quickActionLaunching = true;
  const status = $(surface.statusId);
  const setStatus = (message, tone = "") => {
    status.textContent = message;
    status.dataset.tone = tone;
  };
  const setButtonsDisabled = (disabled) => {
    $(surface.listId).querySelectorAll("button").forEach((button) => {
      button.disabled = disabled || button.dataset.unsupportedFeature === "1" || button.dataset.gmOnly === "1";
    });
  };
  const sceneStillCurrent = () => {
    if (sceneLifecycle.isCurrent(operation)) return true;
    quickActionLaunching = false;
    setButtonsDisabled(false);
    setStatus("Scena cambiata: riapri la scheda.", "error");
    return false;
  };
  setButtonsDisabled(true);
  setStatus(`Esecuzione: ${action.label}…`);
  try {
    if (action.kind === "attack") {
      if (!isGM) throw new Error("Solo il GM può registrare un attacco.");
      await openPcAttackPopover(item.id, action.id, action.launchSpellId || "");
      if (!sceneStillCurrent()) return;
      closeInitiativeCardPopover();
      return;
    }
    // A species teleport: its destination is picked on the map, then the move goes with the use.
    if (action.kind === "feature" && CLASS_FEATURE_BY_ID.get(action.featureId)?.speciesTeleport) {
      if (!isGM) throw new Error("Solo il GM può attivare una capacità.");
      await teleportWithSpeciesTrait(CLASS_FEATURE_BY_ID.get(action.featureId));
      if (!sceneStillCurrent()) return;
      setStatus(`Eseguita: ${action.label}.`, "success");
      quickActionLaunching = false;
      setButtonsDisabled(false);
      return;
    }
    if (action.kind === "feature" && CLASS_FEATURE_BY_ID.get(action.featureId)?.innateSpell) {
      if (!isGM) throw new Error("Solo il GM può lanciare un incantesimo.");
      await openSpeciesSpell(CLASS_FEATURE_BY_ID.get(action.featureId));
      if (!sceneStillCurrent()) return;
      closeInitiativeCardPopover();
      return;
    }
    if (action.kind === "feature" && CLASS_FEATURE_BY_ID.get(action.featureId)?.breath) {
      if (!isGM) throw new Error("Solo il GM può registrare un attacco.");
      await openPcAttackPopover(item.id, pcAttackBreathActionId(action.featureId));
      if (!sceneStillCurrent()) return;
      closeInitiativeCardPopover();
      return;
    }
    if (action.kind === "feature") {
      if (!isGM) throw new Error("Solo il GM può attivare una capacità.");
      const feature = CLASS_FEATURE_BY_ID.get(action.featureId);
      const targetIds = await classFeatureSelectionTargetIds(feature);
      if (!sceneStillCurrent()) return;
      if (feature?.hpTrait) {
        await launchSpeciesHpTrait(feature, targetIds);
      } else if (["lay-on-hands", "purifying-touch"].includes(feature?.runtimeSupport?.adapter)) {
        await launchSpecialClassFeature(feature, targetIds);
      } else {
        let resourceValues = {};
        if (isTwinnedSpell(feature)) {
          const rawLevel = await askFeature(feature.name, "Livello dell’incantesimo (0–9)", targetIds, { value: "0", max: 9 });
          const cost = classFeatureTwinnedSpellCost(rawLevel);
          if (cost === null) throw new Error("Inserisci un livello di incantesimo tra 0 e 9.");
          resourceValues = { [twinnedSpellPoolId(feature)]: cost };
        }
        // Fey Gift's Hospitality: the d6 of its temporary hit points, rolled at the table.
        const dieOption = speciesChoiceDieOption(feature, choiceId);
        let value;
        if (dieOption) {
          value = await askTempHp(feature.name, dieOption.temporaryHp.bonusDie, targetIds);
        }
        const autoChoiceValues = await promptAutoChoiceDieValues(autoChoiceIds, targetIds);
        const directRoll=await directChoiceRoll(feature,choiceId);
        await activateClassFeature({
          ...directRoll,
          sourceId: item.id,
          featureId: action.featureId,
          targetIds,
          choiceId,
          autoChoiceIds,
          autoChoiceValues,
          resourceValues,
          ...(dieOption ? { value } : {}),
        });
      }
      if (!sceneStillCurrent()) return;
      await refreshClassFeatureItem();
      if (!sceneStillCurrent()) return;
      setStatus(`Applicata: ${action.label}.`, "success");
      quickActionLaunching = false;
      setButtonsDisabled(false);
      return;
    }
    // Counterspell names what it counters in its own popup, which casts it with the slot and the reaction.
    if (action?.kind === "spell" && isCounterspell(action.spellId)) {
      await openCounterspellPopover({ sourceId: item.id, quickActionId: action.id });
      setStatus("Controincantesimo: scegli nel popup cosa viene annullato.");
      quickActionLaunching = false;
      setButtonsDisabled(false);
      return;
    }
    const result = await executeDirectQuickAction({
      action,
      sourceItem: item,
      ...quickQuestions(OBR),
    });
    if (!sceneStillCurrent()) return;
    if (result.mode === "executed") {
      // The token changed while the launch held the renders back: the slot pips and the uses read it again
      // (the quick action list first: rebuilding it clears its status line).
      if (result.spellCost) {
        await refreshClassFeatureItem();
        if (!sceneStillCurrent()) return;
        renderSpellSlots();
        renderQuickActions();
      }
      setStatus(`${result.recorded ? "Lancio registrato" : "Applicata"}: ${action.label}${result.spellCost ? ` · speso: ${result.spellCost}` : ""}.`, "success");
      quickActionLaunching = false;
      setButtonsDisabled(false);
      return;
    }
    if (result.mode === "cancelled") {
      setStatus(`Annullata: ${action.label}.`);
      quickActionLaunching = false;
      setButtonsDisabled(false);
      return;
    }

    if (result.mode === "invalid") {
      throw new Error(result.reason || "quick-action-invalid");
    }
    // A spell is reviewed in the spell panel, never in the Conditions one: its own route, or the spell on this caster.
    const routeRequest = action.kind === "spell"
      ? result.route?.request || {
        intent: "spell-cast",
        sourceId: item.id,
        casterId: item.id,
        spellId: action.spellId,
        origin: "quick-action",
        quickActionId: action.id,
        ...(action.cost === "free" ? { slotSource: "none" } : {}),
      }
      : null;
    await OBR.broadcast.sendMessage(TRACKER_PANEL_REQUEST_CHANNEL, {
      type: "open",
      ...(routeRequest || {
        panel: "conditions",
        sourceId: item.id,
        quickActionId: action.id,
      }),
    }, { destination: "LOCAL" });
    if (!sceneStillCurrent()) return;
    closeInitiativeCardPopover();
  } catch (error) {
    console.warn("[initiative-card] quick action:", error?.message || error);
    setStatus(`Applicazione non riuscita: ${action.label}.`, "error");
    quickActionLaunching = false;
    setButtonsDisabled(false);
  }
}

async function runRequestedQuickActionOnce() {
  if (requestedQuickActionHandled || !requestedQuickActionId || !profile || !isGM) return;
  const action = findQuickAction(profile, requestedQuickActionId);
  if (!action || action.kind !== "feature") {
    requestedQuickActionHandled = true;
    return;
  }
  requestedQuickActionHandled = true;
  setCardTab("quick-actions");
  await launchQuickAction(action);
}

// Quick actions and attacks share the profile's quickActions; each has its own tab, list and status line.
function renderQuickActions() {
  const stored = Array.isArray(profile?.quickActions) ? profile.quickActions : [];
  const actions = stored
    .filter((action) => !isAttackQuickAction(action) && (isGM || action?.kind !== "feature"));
  const attacks = isGM ? stored.filter(isAttackQuickAction) : [];
  for (const id of ["quickActionRunStatus", "attackRunStatus"]) {
    $(id).textContent = "";
    $(id).dataset.tone = "";
  }
  renderQuickActionList($("quickActions"), actions, "Nessuna azione rapida configurata.");
  renderQuickActionList($("attacks"), attacks, "Nessun attacco configurato.");
}

function renderQuickActionList(list, actions, emptyText) {
  list.replaceChildren();
  if (!actions.length) {
    const empty = document.createElement("div");
    empty.className = "quick-actions-empty";
    empty.textContent = emptyText;
    list.appendChild(empty);
    return;
  }

  // The profile's enabled features, as the feature cards pass them (renderClassFeatures): a variant the profile fixes
  // shows no dropdown here either, since the activation applies it whatever the dropdown says.
  const enabledFeatureIds = profile && actions.some((action) => action.kind === "feature")
    ? getEnabledClassFeatures(profile).map((entry) => entry.id)
    : [];
  for (const action of actions) {
    const actionEntry = document.createElement("div");
    actionEntry.className = "quick-action-entry";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "quick-action";
    button.title = `Precompila ${action.label}`;
    const icon = document.createElement("span");
    icon.className = "quick-action-icon";
    const feature = action.kind === "feature"
      ? CLASS_FEATURE_BY_ID.get(action.featureId)
      : null;
    const featureSupport = feature ? classFeatureRuntimeSupport(feature) : null;
    if (featureSupport && !featureSupport.ready) {
      button.disabled = true;
      button.dataset.unsupportedFeature = "1";
      button.title = "Questa capacità non è ancora automatizzata";
    } else if (!isGM) {
      button.disabled = true;
      button.dataset.gmOnly = "1";
      button.title = "Le azioni rapide le usa il GM";
    }
    icon.textContent = action.kind === "condition"
      ? "C"
      : feature
        ? classFeatureTheme(feature).emoji
        : action.kind === "attack"
          ? (action.source?.kind === "cantrip" ? "✧" : action.source?.kind === "spell" ? "✶" : "⚔")
          : "✦";
    const copy = document.createElement("span");
    copy.className = "quick-action-copy";
    const label = document.createElement("strong");
    label.textContent = action.label;
    const summary = document.createElement("small");
    summary.textContent = featureSupport && !featureSupport.ready
      ? `${quickActionSummary(action)} · non automatizzata`
      : quickActionSummary(action);
    copy.append(label, summary);
    button.append(icon, copy);
    const choiceControl = feature ? classFeatureChoiceControl(feature, { compact: true, enabledFeatureIds }) : null;
    const autoChoiceControls = feature
      ? classFeatureAutoChoiceControls(feature, { compact: true, enabledFeatureIds })
      : new Map();
    button.addEventListener("click", () => {
      // A rolled outcome left empty: said on the bar's status line, and nothing is launched.
      const unrolled = classFeatureUnrolledControl([choiceControl, ...autoChoiceControls.values()]);
      if (unrolled) {
        const status = $(quickActionSurface(action).statusId);
        status.textContent = `Indica l'esito tirato (${unrolled.title}).`;
        status.dataset.tone = "error";
        return;
      }
      void launchQuickAction(
        action,
        classFeatureChoiceSelection(choiceControl),
        classFeatureAutoChoiceSelection(autoChoiceControls),
      );
    });
    actionEntry.appendChild(button);
    if (choiceControl) actionEntry.appendChild(choiceControl);
    for (const control of autoChoiceControls.values()) actionEntry.appendChild(control);
    list.appendChild(actionEntry);
  }
}

// The action that records this attack cantrip or leveled attack spell (lotto L4) in the console: the card's own, else the one
// built from the book. Vampiric Touch goes to the panel until it is cast, then the console records its touches.
function spellbookCantripAttack(spellId) {
  if (!isGM || spellbookAttackWaitsForCast(spellId, spellbookActiveSpellIds(item?.metadata?.[META_KEY]))) return null;
  return spellbookAttackActionFor(theftProfile(profile,item), spellId);
}

function spellbookSpellSummary(spell, cantripAttack) {
  // A wizard casts the rituals of its book even when it has not prepared them.
  if (!spell.prepared) return spellbookRitualCastable(profile, spell) ? "Non preparato · lanciabile come rituale" : "Non preparato";
  // A spell of the subclass (subclassSpellsCatalog.js): always prepared, never counted. A ritual of Ritual Caster's book
  // (lot F3b-4) is cast only as a ritual.
  if (spell.granted) return spell.ritualOnly ? `🔒 ${spell.granted} · solo come rituale` : `🔒 ${spell.granted}`;
  if (cantripAttack) return "Attacco · console attacchi";
  if (!spell.launchable) return "Solo riferimento";
  // The plugin records the cast and the slot it spends; the table resolves the spell. An attack cantrip deals its
  // damage in the attack console.
  if (spell.recordOnly) {
    if (!spell.attackCantrip && !spell.attackSpell) return "Registra il lancio";
    return isGM ? `Registra il lancio · danni: aggiungi ${spell.attackCantrip ? "il trucchetto" : "l'incantesimo"} negli Attacchi` : "Registra il lancio · danni dal GM";
  }
  const parts = [spell.area ? "Area" : spell.automated ? "Automatizzato" : "Solo tracciamento"];
  if (spell.concentration) parts.push("concentrazione");
  if (spell.targetMode === "self") parts.push("su di sé");
  return parts.join(" · ");
}

// Spell slots: one row of pips per level, Pact Magic last. A filled pip is an available slot; the GM clicks a
// pip to spend from it onward or to restore up to it, through the class-feature resources (History, Undo).
function renderSpellSlots() {
  const rows = item && profile ? spellSlotStatus(profile.characterBuild, getClassFeatureState(item).resources) : [];
  const block = $("spellSlots");
  block.hidden = rows.length === 0;
  block.replaceChildren(...rows.map((stored) => {
    // A click not yet stored is drawn at once, marked until the write ends.
    const pending = spellSlotPending.has(stored.poolId) && spellSlotPending.get(stored.poolId) !== stored.current;
    const row = pending ? { ...stored, current: spellSlotPending.get(stored.poolId) } : stored;
    const line = document.createElement("div");
    if (pending) line.dataset.pending = "1";
    line.className = "spell-slot-row";
    const label = document.createElement("span");
    label.textContent = row.pact ? `Patto ${row.level}°` : `${row.level}° livello`;
    const pips = document.createElement("span");
    pips.className = "spell-slot-pips";
    const name = row.pact ? `slot del Patto (${row.level}°)` : `slot di ${row.level}° livello`;
    // Slots created with Font of Magic stand after the maximum, dashed, until spent or the long rest.
    for (let index = 0; index < Math.max(row.maximum, row.current); index += 1) {
      const available = index < row.current;
      const pip = document.createElement(isGM ? "button" : "span");
      pip.className = "spell-slot-pip";
      pip.dataset.available = available ? "1" : "0";
      if (row.pact) pip.dataset.pact = "1";
      if (index >= row.maximum) pip.dataset.temporary = "1";
      if (isGM) {
        const next = available ? index : index + 1;
        pip.type = "button";
        // Locked only while another change of the card runs; a slot write in progress takes the new click.
        pip.disabled = classFeatureMutating && !spellSlotWriting;
        pip.title = `${available ? "Spendi" : "Ripristina"}: ${name}, ne restano ${next}` + (row.maximum ? ` su ${row.maximum}` : "");
        pip.setAttribute("aria-label", pip.title);
        pip.addEventListener("click", () => void setSpellSlotCurrent(row.poolId, next, name));
      }
      pips.appendChild(pip);
    }
    const count = document.createElement("span");
    count.textContent = row.maximum===0 ? `+${row.current}` : `${row.current}/${row.maximum}`;
    if (row.temporary) count.title = `${row.temporary} ${row.temporary === 1 ? "slot creato" : "slot creati"} con Fonte di Magia`;
    line.append(label, pips, count);
    return line;
  }));
  if (rows.length && isGM) block.appendChild(buildRestActions("spellbookRunStatus"));
}

// Short and long rest (GM): the class-feature resources the rest restores, spell slots and the uses of the
// quick actions included, in one command with Undo. statusId is the status line of the tab the GM is on.
function buildRestActions(statusId) {
  const box = document.createElement("div");
  box.className = "rest-actions";
  const meditation = document.createElement("input");
  meditation.type = "checkbox";
  if (monkSummary(profile)?.maximum) {
    const label = document.createElement("label");
    label.append(meditation, " Meditazione di almeno 30 minuti per il ki");
    box.append(label);
  }
  for (const [shortRest, label, title] of [
    [true, "Riposo breve", "Ripristina le risorse che tornano con un riposo breve (slot del Patto, ki, Incanalare Divinità…)"],
    [false, "Riposo lungo", "Ripristina tutte le risorse, gli slot e gli usi delle azioni rapide"],
  ]) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.title = title;
    button.disabled = classFeatureMutating;
    button.addEventListener("click", () => void takeRest(shortRest, statusId, meditation.checked));
    box.appendChild(button);
  }
  return box;
}

async function takeRest(shortRest, statusId, meditated) {
  const sceneOperation = sceneLifecycle.capture({ operationId: `initiative-rest:${Date.now().toString(36)}` });
  if (!sceneLifecycle.isCurrent(sceneOperation) || !isGM || !item || classFeatureMutating) return;
  classFeatureMutating = true;
  const status = $(statusId);
  status.textContent = "Aggiornamento…";
  status.dataset.tone = "";
  try {
    const sourceId=item.id;
    const choices=shortRest ? await chooseRestRecovery([sourceId],()=>sceneLifecycle.isCurrent(sceneOperation) && item?.id===sourceId) : {};
    if (!choices) { status.textContent=""; return; }
    await (shortRest ? shortRestClassFeatureResources : resetClassFeatureResources)(sourceId, { meditated, longRest:!shortRest, naturalRecovery:choices.naturalRecovery?.[sourceId], arcaneRecovery:choices.arcaneRecovery?.[sourceId] });
    if (!sceneLifecycle.isCurrent(sceneOperation)) throw new Error("Scena cambiata: riapri la scheda.");
    await refreshClassFeatureItem();
    if (!sceneLifecycle.isCurrent(sceneOperation)) throw new Error("Scena cambiata: riapri la scheda.");
    classFeatureMutating = false;
    const reviewPreparation = !shortRest && spellbookPreparation(profile).preparing;
    if (reviewPreparation) spellPreparationReminder = true;
    // The book shows the reminder on its preparation bar; it redraws the slots too.
    if (reviewPreparation) renderSpellbook();
    else renderSpellSlots();
    renderClassFeatures();
    renderQuickActions();
    status.textContent = shortRest
      ? "Riposo breve: risorse ripristinate."
      : `Riposo lungo: risorse ripristinate.${reviewPreparation ? " Rivedi gli incantesimi preparati." : ""}`;
    if (!meditated && monkSummary(profile)?.maximum) status.textContent += " Ki invariato.";
    status.dataset.tone = "success";
  } catch (error) {
    console.warn("[initiative-card] rest:", error?.message || error);
    status.textContent = error?.message || "Riposo non riuscito.";
    status.dataset.tone = "error";
  } finally {
    classFeatureMutating = false;
  }
}

// A pip click: shown at once, stored by one write at a time. Clicks during a write only move the value the next
// write stores, so a burst of clicks costs at most two commands (History, Undo).
function setSpellSlotCurrent(poolId, current, name) {
  if (!sceneLifecycle.isReady() || !isGM || !item || (classFeatureMutating && !spellSlotWriting)) return;
  spellSlotPending.set(poolId, current);
  spellSlotPendingNames.set(poolId, name);
  renderSpellSlots();
  if (!spellSlotWriting) void writeSpellSlots();
}

function storedSpellSlotCurrent(poolId) {
  return spellSlotStatus(profile?.characterBuild, getClassFeatureState(item).resources)
    .find((row) => row.poolId === poolId)?.current;
}

async function writeSpellSlots() {
  const sceneOperation = sceneLifecycle.capture({ operationId: `initiative-spell-slot:${Date.now().toString(36)}` });
  if (!sceneLifecycle.isCurrent(sceneOperation)) return;
  spellSlotWriting = true;
  classFeatureMutating = true;
  // The faded row already says the write is running: no "Aggiornamento…" over the pips.
  const status = $("spellbookRunStatus");
  status.textContent = "";
  status.dataset.tone = "";
  const names = [];
  let stored = false;
  try {
    for (;;) {
      const next = [...spellSlotPending].find(([poolId, value]) => value !== storedSpellSlotCurrent(poolId));
      if (!next) break;
      const [poolId, value] = next;
      await adjustClassFeatureResource(item.id, poolId, { current: value });
      if (!sceneLifecycle.isCurrent(sceneOperation)) throw new Error("Scena cambiata: riapri la scheda.");
      await refreshClassFeatureItem();
      if (!sceneLifecycle.isCurrent(sceneOperation)) throw new Error("Scena cambiata: riapri la scheda.");
      // Written: a value the rules adjust is not written again; a newer click stays pending.
      if (spellSlotPending.get(poolId) === value) spellSlotPending.delete(poolId);
      const name = spellSlotPendingNames.get(poolId);
      if (name && !names.includes(name)) names.push(name);
    }
    stored = true;
    status.textContent = names.length ? `Aggiornato: ${names.join(", ")}.` : "";
    status.dataset.tone = names.length ? "success" : "";
  } catch (error) {
    console.warn("[initiative-card] spell slot:", error?.message || error);
    status.textContent = error?.message || "Aggiornamento non riuscito.";
    status.dataset.tone = "error";
  } finally {
    // What is not stored goes back to the stored value.
    spellSlotPending.clear();
    spellSlotPendingNames.clear();
    spellSlotWriting = false;
    classFeatureMutating = false;
    if (sceneLifecycle.isReady()) {
      // One full render at the end of the burst: it also records the token, so its echo does not redraw again.
      if (stored && !editing) {
        const message = [status.textContent, status.dataset.tone];
        renderView();
        [status.textContent, status.dataset.tone] = message;
      } else {
        renderSpellSlots();
      }
    }
  }
}

async function choosePreparationCantrip(choices) {
  const draft=spellPreparationDraft, actorId=item.id;
  const current=()=>isGM && item?.id===actorId && draft===spellPreparationDraft && !preparationCantrip;
  const options=ids=>ids.map(id=>({value:id,label:spellbookSpell(id).label}))
    .sort((a,b)=>a.label.localeCompare(b.label,"it"));
  const from=choices.from.length===1 ? choices.from[0] : await askGame(OBR,{
    actorId,current,title:"Cambia trucchetto",action:"Continua",
    field:{label:"Trucchetto da sostituire",value:choices.from[0],options:options(choices.from)},
  });
  if (!from || !current()) return;
  const replacement=options(choices.to);
  const to=await askGame(OBR,{actorId,current,title:"Sostituisci "+spellbookSpell(from).label,
    subject:"Dopo il riposo lungo e la consultazione del libro",action:"Sostituisci",
    field:{label:"Nuovo trucchetto",value:replacement[0].value,options:replacement}});
  if (!to || !current() || !changeWizardCantrip(profile,from,to)) return;
  preparationCantrip={from,to};
  renderSpellbook();
}

// The spells prepared today, for a character who prepares them (spellPreparationCore.js): the count against the
// limit, and for the GM the Prepara mode, where ticks choose the prepared spells and Salva preparazione stores
// them in one write (the book's unpreparedIds).
function renderSpellPreparation(preparation) {
  const bar = $("spellbookPreparation");
  bar.hidden = !preparation.preparing;
  if (!preparation.preparing) return;
  const over = preparation.over || (preparation.limit !== null && preparation.prepared > preparation.limit);
  bar.dataset.over = over ? "1" : "0";
  const count = document.createElement("span");
  count.append("Preparati ");
  const value = document.createElement("strong");
  value.textContent = preparation.limit === null ? String(preparation.prepared) : `${preparation.prepared}/${preparation.limit}`;
  count.appendChild(value);
  count.title = preparation.classes
    .map((entry) => `${entry.label} ${entry.level}: ${entry.limit === null ? "manca il modificatore" : entry.limit}`)
    .join(" · ");
  const parts = [count];
  if (preparation.unassigned || (preparation.unassigned===0 && preparation.classes.length>1)) {
    const detail=document.createElement("small");
    detail.textContent=preparation.classes.map(entry=>entry.label+" "+entry.prepared+"/"+(entry.limit??"?"))
      .concat(preparation.unassigned?["Da assegnare "+preparation.unassigned]:[]).join(" · ");
    parts.push(detail);
  }
  if (spellPreparationReminder && isGM && !spellPreparationDraft) {
    const hint = document.createElement("small");
    hint.className = "spellbook-preparation-reminder";
    hint.textContent = "Riposo lungo: rivedi gli incantesimi preparati.";
    parts.push(hint);
  } else if (preparation.limit === null) {
    const hint = document.createElement("small");
    hint.textContent = "Per il limite servono i modificatori di caratteristica.";
    parts.push(hint);
  } else if (over) {
    const hint = document.createElement("small");
    hint.textContent = "Oltre il limite.";
    parts.push(hint);
  }
  if (isGM) {
    const actions = document.createElement("div");
    actions.className = "rest-actions";
    const button = (label, title, onClick) => {
      const control = document.createElement("button");
      control.type = "button";
      control.textContent = label;
      control.title = title;
      control.addEventListener("click", onClick);
      return control;
    };
    if (spellPreparationDraft) {
      const choices=wizardFormulas(profile);
      if (preparationCantrip) {
        actions.append(button("Ripristina trucchetto","Ripristina "+spellbookSpell(preparationCantrip.from).label,()=>{
          preparationCantrip=null;
          renderSpellbook();
        }));
      } else if (choices) {
        actions.append(button("Cambia trucchetto","Formule per Trucchetti",()=>void choosePreparationCantrip(choices)));
      }
      actions.append(
        button("Annulla", "Lascia la preparazione com'era", () => {
          spellPreparationDraft = null;
          preparationCantrip = null;
          renderSpellbook();
        }),
        button("Salva preparazione", "Conserva gli incantesimi spuntati come preparati", () => void saveSpellPreparation()),
      );
    } else {
      const prepare = button("Prepara", "Scegli gli incantesimi preparati oggi", () => {
        spellPreparationReminder = false;
        preparationCantrip = null;
        spellPreparationDraft = new Set(sanitizeSpellbook(wizardSchoolBook(profile)).unpreparedIds || []);
        renderSpellbook();
      });
      if (spellPreparationReminder) prepare.dataset.attention = "1";
      actions.append(prepare);
    }
    parts.push(actions);
  }
  bar.replaceChildren(...parts);
}

async function saveSpellPreparation() {
  const operation = sceneLifecycle.capture({ operationId: `initiative-spell-preparation:${Date.now().toString(36)}` });
  if (!sceneLifecycle.isCurrent(operation) || !isGM || !item || !spellPreparationDraft) return;
  const status = $("spellbookRunStatus");
  const change=preparationCantrip;
  const base=sanitizeSpellbook(profile?.[SPELLBOOK_FIELD]);
  const book=change ? changeWizardCantrip(profile,change.from,change.to) : base;
  if (!book) {
    status.textContent="Il trucchetto non è più disponibile.";
    status.dataset.tone="error";
    return;
  }
  const next=sanitizeSpellbook({...wizardSchoolBook(profile,book),unpreparedIds:[...spellPreparationDraft]});
  try {
    const ownerSceneContext = await getEffectsMutationSceneContext({ commandId: operation.operationId });
    if (!sceneLifecycle.isCurrent(operation)) return;
    // A partial update: the other fields of the card stay as stored, the exhaustion base included.
    await saveInitiativeCard(item.id, item.name, { [SPELLBOOK_FIELD]: next }, {
      spellbookCurrent:change ? current=>
        JSON.stringify(sanitizeSpellbook(current.spellbook))===JSON.stringify(base) &&
        !!changeWizardCantrip(current,change.from,change.to) : null,
      isCurrent: () => sceneLifecycle.isCurrent(operation),
      commandId: ownerSceneContext.commandId,
      sceneIdentity: ownerSceneContext.sceneIdentity,
      preserveExhaustion: true,
    });
    if (!sceneLifecycle.isCurrent(operation)) return;
    [item] = await OBR.scene.items.getItems([item.id]);
    if (!sceneLifecycle.isCurrent(operation)) return;
    profile = getInitiativeCard(item);
    spellPreparationDraft = null;
    preparationCantrip = null;
    renderSpellbook();
    status.textContent = "Preparazione salvata.";
    status.dataset.tone = "success";
  } catch (error) {
    console.warn("[initiative-card] spell preparation:", error?.message || error);
    status.textContent = error?.message || "Preparazione non salvata.";
    status.dataset.tone = "error";
  }
}

let visualRevision = 0;
function appendVisualChoices(list, caster) {
  const version = ++visualRevision;
  appendUtilityControls(list, caster, () => isGM && item?.id === caster.id && version === visualRevision);
  void appendSourceControls(list, caster, () => isGM && item?.id === caster.id && version === visualRevision)
    .catch(error => console.warn("[spell] source", error));
  for (const choice of manualVisuals(caster)) {
    const row = document.createElement("div");
    row.className = "rest-actions";
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.spellCue = choice.spellId;
    button.textContent = choice.label;
    const hint = document.createElement("small");
    hint.textContent = choice.name + " · Solo animazione" + (choice.when === "outline" ? " · Seleziona un oggetto tondo del cubo" : choice.select ? " · Seleziona una creatura" : "");
    button.addEventListener("click", async () => {
      const op = sceneLifecycle.capture({ operationId: "spell-cue:" + crypto.randomUUID() });
      button.disabled = true;
      try {
        const ids = choice.select ? await OBR.player.getSelection() : choice.targets;
        if (ids?.length !== 1) throw Error("Seleziona un solo bersaglio.");
        const { emitMatchedSpellVisual } = await import("./embersMatchedVisualRenderer.js");
        const items = await OBR.scene.items.getItems([...new Set([caster.id, ids[0]])]);
        const event = confirmedVisual(items.find(t => t.id === caster.id), choice.instanceId,
          items.find(t => t.id === ids[0]), op.operationId, choice.when);
        if (!event) throw Error("Verifica l’effetto attivo e il bersaglio.");
        if (await OBR.player.getRole() !== "GM" || !sceneLifecycle.isCurrent(op)) return;
        const result = await emitMatchedSpellVisual(event);
        if (!result?.sent) throw Error("Animazione non disponibile.");
        hint.textContent = "Solo animazione · " + items.find(t => t.id === ids[0]).name;
      } catch (error) {
        hint.textContent = error.message;
      } finally {
        button.disabled = false;
      }
    });
    row.append(button, hint);
    list.appendChild(row);
  }
}

function renderSpellbook() {
  const spellbook = sanitizeSpellbook(profile?.[SPELLBOOK_FIELD]);
  renderSpellSlots();
  $("spellbookSaveDC").textContent = valueText(profile?.spellSaveDC);
  $("spellbookAttackBonus").textContent = signedText(profile?.spellAttackBonus);
  $("spellbookRunStatus").textContent = "";
  $("spellbookRunStatus").dataset.tone = "";
  // In the Prepara mode the ticks in progress, otherwise what the card stores.
  const changed=spellPreparationDraft && preparationCantrip
    ? changeWizardCantrip(profile,preparationCantrip.from,preparationCantrip.to) : null;
  const shownProfile = spellPreparationDraft
    ? { ...profile, [SPELLBOOK_FIELD]: { ...wizardSchoolBook(profile,changed || spellbook), unpreparedIds: [...spellPreparationDraft] } }
    : profile;
  renderSpellPreparation(spellbookPreparation(shownProfile));
  const list = $("spellbookList");
  list.replaceChildren();
  if (isGM && item) appendVisualChoices(list, item);
  const groups = spellbookGroupsForProfile(theftProfile(shownProfile,item));
  if (!groups.length) {
    const empty = document.createElement("div");
    empty.className = "quick-actions-empty";
    empty.style.marginTop = "9px";
    empty.textContent = isGM
      ? "Nessun incantesimo: premi Modifica per aggiungerli."
      : "Nessun incantesimo.";
    list.appendChild(empty);
    return;
  }
  for (const group of groups) {
    const title = document.createElement("span");
    title.className = "section-title";
    title.textContent = group.title;
    const spells = document.createElement("div");
    spells.className = "quick-actions-list";
    for (const spell of group.spells) spells.appendChild(buildSpellbookEntry(spell));
    list.append(title, spells);
  }
}

function buildSpellbookEntry(spell) {
  const entry = document.createElement("div");
  entry.className = "spellbook-entry";
  // Prepara mode: a tick per spell (cantrips and the subclass's spells are always ready), nothing to launch.
  if (spellPreparationDraft && spell.level && !spell.granted && !spell.known && !spell.signature) {
    const row = document.createElement("label");
    row.className = "quick-action";
    row.dataset.preparing = "1";
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = spell.prepared;
    box.addEventListener("change", () => {
      if (box.checked) spellPreparationDraft.delete(spell.id);
      else spellPreparationDraft.add(spell.id);
      renderSpellbook();
    });
    const copy = document.createElement("span");
    copy.className = "quick-action-copy";
    const label = document.createElement("strong");
    label.textContent = spell.label;
    const summary = document.createElement("small");
    summary.textContent = [spell.prepared ? "Preparato" : "Non preparato", spell.manual ? "✎ Aggiunto manualmente" : ""]
      .filter(Boolean).join(" · ");
    copy.append(label, summary);
    row.append(box, copy);
    entry.appendChild(row);
    return entry;
  }
  const cantripAttack = spell.attackCantrip || spell.attackSpell ? spellbookCantripAttack(spell.id) : null;
  // A spell not prepared today stays in the book as a reference.
  const pendingCantrip=spellPreparationDraft && preparationCantrip?.to===spell.id;
  const runnable = !pendingCantrip && spell.prepared && (!!cantripAttack || spell.launchable);
  // A spell the card cannot launch stays a reference: no button, nothing to press.
  const main = document.createElement(runnable ? "button" : "div");
  main.className = "quick-action";
  // A ritual of Ritual Caster's book (lot F3b-4): cast as a ritual, no slot, from the button and from ⚙.
  const cost = spell.ritualOnly ? "free" : "slot";
  if (runnable) {
    main.type = "button";
    main.title = cantripAttack ? `Attacco con ${spell.label}`
      : spell.ritualOnly ? `Lancia ${spell.label} come rituale: nessuno slot, 10 minuti in più` : `Lancia ${spell.label}`;
    if (!isGM) {
      main.disabled = true;
      main.title = "Il lancio viene registrato dal GM";
    }
    main.addEventListener("click", () => void launchSpellbookSpell(spell.id, "auto", { cost }));
  } else {
    main.dataset.reference = "1";
  }
  const icon = document.createElement("span");
  icon.className = "quick-action-icon";
  icon.textContent = spell.pinned ? "★" : cantripAttack ? "✧" : "✦";
  if (spell.pinned) icon.title = "Tra i preferiti del menu 🪄";
  const copy = document.createElement("span");
  copy.className = "quick-action-copy";
  const label = document.createElement("strong");
  label.textContent = spell.label;
  if (spell.ritual) {
    const ritual = document.createElement("span");
    ritual.className = "spellbook-ritual-badge";
    ritual.textContent = "R";
    ritual.title = "Rituale";
    label.appendChild(ritual);
  }
  const summary = document.createElement("small");
  // "Aggiunto manualmente": only a label, the spell is prepared and counted like the others.
  summary.textContent = pendingCantrip ? "Al posto di "+spellbookSpell(preparationCantrip.from).label : [spell.signature ? "Personale · sempre preparato" : spell.mastery ? "Maestria" : "",
    spellbookSpellSummary(spell, cantripAttack), spell.manual ? "✎ Aggiunto manualmente" : ""]
    .filter(Boolean).join(" · ");
  copy.append(label, summary);
  main.append(icon, copy);
  entry.appendChild(main);
  const details = spellbookSpellDetails(spell.id);
  // Every catalog spell has a text: the SRD ones arrive with the reference, loaded on the first expansion.
  const hasDetails = !!details || (spell.level !== null && !spellbookSpellReferenceLoaded());
  const expanded = hasDetails && expandedSpellbookSpellId === spell.id;
  // On an attack spell too: the panel's cast without a slot (a scroll), Magic Missile's darts all at once.
  if (!pendingCantrip && spell.prepared && spell.launchable) {
    const panel = document.createElement("button");
    panel.type = "button";
    panel.className = "spellbook-panel";
    setIconContent(panel, "options.svg");
    panel.title = `Apri ${spell.label} nel pannello incantesimi: slot, bersagli e scelte`;
    panel.setAttribute("aria-label", panel.title);
    if (!isGM) {
      panel.disabled = true;
      panel.title = "Solo il GM può registrare un lancio";
      panel.setAttribute("aria-label", panel.title);
    }
    panel.addEventListener("click", () => void launchSpellbookSpell(spell.id, "review", { cost }));
    entry.appendChild(panel);
  }
  if (hasDetails) {
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "spellbook-panel spellbook-toggle";
    setIconContent(toggle, expanded ? "chevron-down.svg" : "chevron-right.svg");
    toggle.title = expanded ? "Nascondi i dettagli" : `Dettagli di ${spell.label}`;
    toggle.setAttribute("aria-label", toggle.title);
    toggle.setAttribute("aria-expanded", String(expanded));
    toggle.addEventListener("click", () => {
      expandedSpellbookSpellId = expanded ? "" : spell.id;
      renderSpellbook();
    });
    entry.appendChild(toggle);
  }
  if (expanded && details) entry.appendChild(buildSpellbookDetails(spell, details));
  else if (expanded) entry.appendChild(buildSpellbookDetailsLoading());
  return entry;
}

// The first expansion loads the Italian reference, then draws the book again.
function buildSpellbookDetailsLoading() {
  const block = document.createElement("div");
  block.className = "spellbook-details";
  const text = document.createElement("small");
  text.textContent = "Caricamento…";
  block.appendChild(text);
  loadSpellbookSpellReference()
    .catch((error) => {
      // Closed again: a failed load is not retried in a loop, the next click tries again.
      console.warn("[initiative-card] spell reference:", error?.message || error);
      expandedSpellbookSpellId = "";
    })
    .finally(() => {
      if (sceneLifecycle.isReady() && !editing) renderSpellbook();
    });
  return block;
}

// The rules text of an expanded spell, and the ritual cast when the character can cast it as a ritual.
function buildSpellbookDetails(spell, details) {
  const block = document.createElement("div");
  block.className = "spellbook-details";
  const facts = document.createElement("dl");
  for (const [name, value] of [
    ["Tempo di lancio", details.castingTime],
    ["Gittata", details.range],
    ["Componenti", details.components],
    ["Durata", details.duration],
  ]) {
    if (!value) continue;
    const term = document.createElement("dt");
    term.textContent = name;
    const description = document.createElement("dd");
    description.textContent = value;
    facts.append(term, description);
  }
  const school = [details.school, spell.ritual ? "rituale" : ""].filter(Boolean).join(" · ");
  if (school) {
    const line = document.createElement("small");
    line.textContent = school;
    block.appendChild(line);
  }
  block.appendChild(facts);
  if (details.description) block.appendChild(rulesTextBlock(details.description));
  if (details.missingText) {
    const note = document.createElement("small");
    note.textContent = privateTextMissingNote(details.missingText);
    block.appendChild(note);
  }
  if (details.higherLevels) {
    const higher = document.createElement("p");
    const title = document.createElement("strong");
    title.textContent = "A livelli superiori. ";
    higher.append(title, details.higherLevels);
    block.appendChild(higher);
  }
  // The rituals of Ritual Caster's book (lot F3b-4) are cast as rituals by the row's own button.
  if (isGM && spellbookRitualCastable(profile, spell) && !spell.ritualOnly) {
    const actions = document.createElement("div");
    actions.className = "rest-actions";
    const ritual = document.createElement("button");
    ritual.type = "button";
    ritual.textContent = "Lancia come rituale";
    ritual.title = "Nessuno slot speso; il lancio richiede 10 minuti in più";
    ritual.addEventListener("click", () => void launchSpellbookSpell(spell.id, "auto", { cost: "free" }));
    actions.appendChild(ritual);
    block.appendChild(actions);
  }
  return block;
}

// A spellbook spell runs through the quick action path: "auto" applies it when nothing needs the GM,
// "review" opens the spell panel. Its main button on an attack cantrip or spell opens the attack console instead; ⚙ the panel.
async function launchSpellbookSpell(spellId, launchMode, { cost = "slot" } = {}) {
  const surface = { listId: "spellbookList", statusId: "spellbookRunStatus" };
  const entry = spellbookSpell(spellId);
  const cantripAttack = launchMode !== "review" && (entry.attackCantrip || entry.attackSpell) ? spellbookCantripAttack(spellId) : null;
  if (cantripAttack) {
    // The console opens on this spell.
    await launchQuickAction({ ...cantripAttack, launchSpellId: spellId }, "", {}, surface);
    return;
  }
  const action = spellbookQuickAction(spellId, { launchMode, cost });
  if (action) await launchQuickAction(action, "", {}, surface);
}

function classFeatureActivationLabel(feature) {
  if (feature.classId==="mago" && feature.activation?.primary==="passiva_o_non_specificata")
    return "Passiva";
  if (feature.id===STORM_FURY && stormEnvironment(getEnabledClassFeatures(profile || {}))==="tundra")
    return "Attivazione dell’aura";
  const labelsById = {
    azione: "Azione",
    azione_bonus: "Azione bonus",
    azione_attacco: "Primo attacco",
    reazione: "Reazione",
    innesco: "Innesco",
    scelta: "Scelta",
  };
  const activation = String(feature?.activation?.primary || "non_specificata");
  return labelsById[activation]
    || activation.replaceAll("_", " ").replace(/^./, (value) => value.toUpperCase());
}

function classFeatureMetaText(feature) {
  const targeting = classFeatureTargeting(feature, profile?.characterBuild);
  const currentDie = resolveClassFeatureProgressionValue(feature, profile?.characterBuild);
  const parts = [
    classFeatureActivationLabel(feature),
    // A feat has no level of its own.
    feature.featId ? "Talento" : `liv. ${feature.minimumLevel}`,
    // A species or gift trait, or a feat, shows its page, to check it on the manual.
    (feature.speciesId || feature.giftId || feature.featId) && feature.page ? `${feature.sourceLabel} p. ${feature.page}` : feature.sourceLabel,
    currentDie ? `dado corrente ${currentDie}` : "",
    targeting.rangeMeters
      ? `${targeting.mode === "aura" ? "area" : "portata"} ${targeting.rangeMeters} m`
      : "",
  ];
  return parts.filter(Boolean).join(" · ");
}

function classFeatureInstanceDisplayName(feature, instance) {
  const base = classFeatureDisplayNameWithParent(feature, instance?.choiceId);
  if (feature?.id === UNSETTLING_WORDS_FEATURE_ID) {
    const value = String(instance?.choiceId || "").match(/^value-(\d+)$/u)?.[1];
    if (value) return `${base} −${value}`;
  }
  if (feature?.id !== SPELL_THIEF_FEATURE_ID || !instance?.choiceId) return base;
  const spell = getSpellDefinition(instance.choiceId);
  const spellName = spell?.catalogLabel || spell?.displayName || spell?.name || instance.choiceId;
  return `${base} · ${spellName}`;
}

function classFeatureEmpty(message) {
  const empty = document.createElement("div");
  empty.className = "class-feature-empty";
  empty.textContent = message;
  return empty;
}

async function refreshClassFeatureItem() {
  const [items, sceneMetadata] = await Promise.all([
    OBR.scene.items.getItems([item.id]),
    OBR.scene.getMetadata().catch(() => ({})),
  ]);
  item = items[0] || item;
  profile = getInitiativeCard(item);
  featureTurn=sceneMetadata?.[`${ID}/state`] ?? null;
  currentRoundValue = Math.max(
    1,
    Math.floor(Number(sceneMetadata?.[`${ID}/state`]?.round) || 1)
  );
}

async function runClassFeatureMutation(operation, successMessage) {
  const sceneOperation = sceneLifecycle.capture({ operationId: `initiative-class-feature:${Date.now().toString(36)}` });
  if (!sceneLifecycle.isCurrent(sceneOperation) || !isGM || !item || classFeatureMutating) return;
  classFeatureMutating = true;
  const status = $("classFeatureRunStatus");
  status.textContent = "Aggiornamento…";
  status.dataset.tone = "";
  renderClassFeatures();
  try {
    const result=await operation();
    if (!sceneLifecycle.isCurrent(sceneOperation)) {
      status.textContent = "Scena cambiata: riapri la scheda.";
      status.dataset.tone = "error";
      return;
    }
    await refreshClassFeatureItem();
    if (!sceneLifecycle.isCurrent(sceneOperation)) {
      status.textContent = "Scena cambiata: riapri la scheda.";
      status.dataset.tone = "error";
      return;
    }
    status.textContent = result?.rangerReport || (result?.checkResult!=null ? result.feature.name+" · totale "+result.checkResult : successMessage);
    status.dataset.tone = "success";
  } catch (error) {
    console.warn("[initiative-card] class feature:", error?.message || error);
    status.textContent = error?.cancelled
      ? "Attivazione annullata."
      : error?.message || "Operazione non riuscita.";
    status.dataset.tone = error?.cancelled ? "" : "error";
  } finally {
    classFeatureMutating = false;
    if (sceneLifecycle.isReady()) {
      // The update emitted while the command was running skipped renderView. Keep the
      // signature aligned with the displayed state so Undo can return to the previous one.
      if (!editing && !quickActionLaunching && sourceItemSignature(item)!==renderedItemSignature) renderView();
      else {
        renderClassFeatures();
        // A feature may change the spell slots too (Font of Magic).
        renderSpellSlots();
      }
    }
  }
}

function buildClassFeatureResourceRow(entry) {
  const row = document.createElement("div");
  row.className = "class-feature-resource";
  const copy = document.createElement("div");
  copy.className = "class-feature-resource-copy";
  const name = document.createElement("strong");
  name.textContent = entry.pool.name;
  const refresh = document.createElement("small");
  const refreshEvents = (Array.isArray(entry.refreshEvents) && entry.refreshEvents.length
    ? entry.refreshEvents
    : Array.isArray(entry.pool.refresh) ? entry.pool.refresh : [])
    .map((value) => typeof value === "string" ? value : value?.event)
    .filter(Boolean)
    .map((value) => String(value).replaceAll("_", " "));
  refresh.textContent = refreshEvents.length
    ? `Recupero: ${refreshEvents.join(", ")}`
    : "Recupero manuale";
  copy.append(name, refresh);
  if (entry.die) {
    const die = document.createElement("small");
    die.textContent = `Dado corrente: ${entry.die}`;
    copy.insertBefore(die, refresh);
  }
  const expression = String(entry.pool.capacity?.expression || "").trim();
  if (expression) {
    const maximum = document.createElement("small");
    maximum.textContent = `Massimo: ${readableResourceExpression(expression)}`;
    copy.insertBefore(maximum, refresh);
  }
  const special = classFeatureSpecialRefresh(
    entry.pool,
    profile?.characterBuild,
    "riposo_breve",
  );
  if (entry.pool.id===surgePool.id) {
    refresh.textContent="Riposo lungo → 1 · Breve → 1 solo se a zero";
  } else if (special) {
    const specialLabel = document.createElement("small");
    specialLabel.textContent = `Recupero speciale: +${special.amount} con riposo breve (liv. ${special.minClassLevel})`;
    copy.appendChild(specialLabel);
  }
  const value = document.createElement("span");
  value.className = "class-feature-resource-value";
  const resolvedMaximum = entry.unlimited
    ? null
    : resolveClassFeatureResourceMaximum(entry.pool, profile?.characterBuild, profile?.abilityModifiers).maximum;
  const maximumEditable = !entry.unlimited
    && entry.pool.capacity?.type === "formula"
    && resolvedMaximum === null;
  if (entry.unlimited) {
    value.textContent = "∞";
  } else {
    const current = document.createElement("span");
    current.textContent = String(entry.current ?? "–");
    const slash = document.createElement("span");
    slash.textContent = "/";
    value.append(current, slash);
    const maximum = document.createElement("span");
    maximum.textContent = String(entry.maximum ?? "–");
    if (maximumEditable && isGM) {
      maximum.className = "class-feature-resource-maximum-editable";
      maximum.title = "Clicca per modificare il massimo degli usi";
      maximum.setAttribute("role", "button");
      maximum.tabIndex = 0;
      const startMaximumEdit = (event) => {
        event?.preventDefault();
        event?.stopPropagation();
        if (classFeatureMutating || maximum.nextSibling) return;

        const maximumInput = document.createElement("input");
        maximumInput.type = "number";
        maximumInput.className = "class-feature-resource-maximum-input";
        maximumInput.min = "0";
        maximumInput.max = "9999";
        maximumInput.step = "1";
        maximumInput.inputMode = "numeric";
        maximumInput.value = entry.maximum === null ? "" : String(entry.maximum);
        maximumInput.placeholder = "max";
        maximumInput.title = "Imposta il massimo degli usi";
        maximumInput.setAttribute("aria-label", `Massimo usi di ${entry.pool.name}`);
        let editFinished = false;
        const restoreDisplay = () => {
          if (maximumInput.isConnected) maximumInput.replaceWith(maximum);
        };
        const cancelMaximum = () => {
          if (editFinished) return;
          editFinished = true;
          restoreDisplay();
        };
        const commitMaximum = () => {
          if (editFinished || classFeatureMutating) return;
          if (!maximumInput.value.trim()) {
            cancelMaximum();
            return;
          }
          if (!maximumInput.checkValidity()) {
            maximumInput.setCustomValidity("Inserisci un numero intero tra 0 e 9999.");
            maximumInput.reportValidity();
            return;
          }
          editFinished = true;
          void runClassFeatureMutation(
            () => adjustClassFeatureResource(item.id, entry.pool.id, {
              maximum: Number(maximumInput.value),
            }),
            `${entry.pool.name} aggiornata.`,
          );
        };
        maximumInput.addEventListener("input", () => maximumInput.setCustomValidity(""));
        maximumInput.addEventListener("blur", commitMaximum);
        maximumInput.addEventListener("keydown", (keyEvent) => {
          if (keyEvent.key === "Escape") {
            keyEvent.preventDefault();
            cancelMaximum();
          } else if (keyEvent.key === "Enter") {
            keyEvent.preventDefault();
            commitMaximum();
          }
        });
        maximum.replaceWith(maximumInput);
        maximumInput.focus({ preventScroll: true });
        maximumInput.select();
      };
      maximum.addEventListener("click", startMaximumEdit);
      maximum.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        startMaximumEdit(event);
      });
    }
    value.appendChild(maximum);
  }
  row.append(copy, value);

  if (isGM && !entry.unlimited) {
    const controls = document.createElement("div");
    controls.className = "class-feature-resource-controls";
    for (const [label, title, adjustment] of [
      ["minus.svg", "Consuma un uso", { delta: -1 }],
      ["plus.svg", "Recupera un uso", { delta: 1 }],
      ["reset.svg", "Ripristina", { reset: true }],
    ]) {
      const button = document.createElement("button");
      button.type = "button";
      setIconContent(button, label, { label: title });
      button.title = title;
      button.disabled = classFeatureMutating;
      button.addEventListener("click", () => void runClassFeatureMutation(
        () => adjustClassFeatureResource(item.id, entry.pool.id, adjustment),
        `${entry.pool.name} aggiornata.`,
      ));
      controls.appendChild(button);
    }
    row.appendChild(controls);
  }
  return row;
}

function classFeatureButton(label, title, operation, message, disabled = false) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.title = title;
  button.disabled = classFeatureMutating || disabled;
  button.addEventListener("click", () => void runClassFeatureMutation(operation, message));
  return button;
}

function canSuggest(actor,turn) {
  if (!actor || astralState(actor).blocked) return false;
  try { classActionTurn(actor,turn,READ_THOUGHTS); return true; }
  catch { return false; }
}

function danceControls(copy,instance) {
  let signature="",revision=0;
  const refresh=async items=>{
    const stamp=++revision;
    const actors=items || await OBR.scene.items.getItems().catch(()=>[]);
    if (stamp!==revision || !copy.isConnected) return;
    const choice=danceChoice(actors,featureTurn,instance.instanceId);
    const next=choice ? choice.key+":"+choice.target.name : "";
    if (signature===next) return;
    signature=next;
    copy.querySelector("[data-dance]")?.remove();
    if (!choice) return;
    const group=document.createElement("div");
    group.dataset.dance="1";
    group.append("Danza · "+choice.target.name+" ");
    for (const meters of [-3,3]) group.append(classFeatureButton(meters>0?"+3 m":"−3 m",
      "Velocità a piedi fino alla fine del turno.",
      ()=>applyDancingSpeed(item.id,instance.instanceId,choice.key,meters),"Danza applicata."));
    copy.append(group);
  };
  copy.refreshDance=refresh;
  void refresh();
}

function primalRevivalControls(ranger,instance) {
  const box=document.createElement("details"),title=document.createElement("summary"),body=document.createElement("div");
  box.dataset.revival=instance.targetIds[0];
  title.textContent="Ritorno in vita della bestia";
  box.append(title,body);
  const show=async()=>{
    body.textContent="Verifica della bestia…";
    const [{revivePrimal,REVIVAL},[pet],scene]=await Promise.all([
      import("./rangerPrimalRevival.js"),OBR.scene.items.getItems(instance.targetIds),OBR.scene.getMetadata()
    ]);
    if (!box.open || !box.isConnected) return;
    const data=pet?.metadata?.[META_KEY];
    if (data?.rangerSummon?.instanceId!==instance.instanceId) throw new Error("Verifica il legame con la bestia.");
    if (!primalDead(data)) {body.textContent="La bestia è viva.";return;}
    const request={sourceId:ranger.id,instanceId:instance.instanceId};
    const pending=(data.conditions?.instances ?? data.conditions ?? []).find(c=>c.effectId===REVIVAL);
    if (pending) {
      body.textContent="Ritorno in vita in corso · "+pending.expiry.remaining+" turni del Ranger rimasti.";
      if (!scene[ID+"/state"]?.order?.length)
        body.append(classFeatureButton("È passato un minuto","Ripristina tutti i PF della bestia.",
          ()=>revivePrimal({...request,elapsed:true}),"Bestia tornata in vita."));
      return;
    }
    const slot=document.createElement("select"),confirm=document.createElement("input"),line=document.createElement("label");
    slot.setAttribute("aria-label","Slot per rianimare la bestia");
    for (const row of spellSlotStatus(profile.characterBuild,getClassFeatureState(ranger).resources)) {
      if (row.current>0) slot.add(new Option((row.pact?"Patto · ":"Slot · ")+row.level+"° ("+row.current+")",row.poolId));
    }
    if (!slot.length) {body.textContent="Nessuno slot disponibile.";return;}
    confirm.type="checkbox";
    line.append(confirm," La bestia è morta entro l’ultima ora e la tocco.");
    body.textContent="Un’azione e uno slot. La bestia torna a tutti i PF dopo un minuto.";
    const start=classFeatureButton("Rianima la bestia","Spendi l’azione e lo slot scelto.",
      ()=>revivePrimal({...request,withinHour:confirm.checked,poolId:slot.value}),"Ritorno in vita avviato.",true);
    confirm.addEventListener("change",()=>{start.disabled=classFeatureMutating || !confirm.checked;});
    body.append(slot,line,start);
  };
  box.addEventListener("toggle",()=>{
    if (box.open) void show().catch(error=>{body.textContent=error.message;});
  });
  return box;
}

function companionOrders(ranger,instance,enabled) {
  const box=document.createElement("details"),title=document.createElement("summary");
  const primal=instance.featureId===PRIMAL_BEAST;
  const meta=ranger.metadata[META_KEY];
  const autonomous=autonomousCompanion(ranger,primal);
  title.textContent=autonomous?"Azioni autonome del compagno":"Ordini al compagno";
  const note=document.createElement("small");
  const extra=enabled.some(f=>f.id.endsWith("-attacco-extra"));
  const fury=enabled.some(f=>f.id===BEAST_FURY);
  note.textContent="Muovi la bestia liberamente. Senza ordini Schiva. Reazioni indipendenti. "+
    (fury?(primal?"Due attacchi. ":"Due attacchi o Multiattacco. "):"Un attacco. ")+
    (autonomous?"Il Ranger è incapacitato. ":primal?"Per l’ordine di Attacco puoi cedere un tuo attacco al posto del bonus. ":
      extra?"Con l’ordine di Attacco puoi attaccare anche tu una volta. ":"")+
    "Per Aiutare seleziona un alleato per la prova o un nemico entro 1,5 m per l’attacco.";
  const list=document.createElement("select"),cost=document.createElement("select");
  list.setAttribute("aria-label","Ordine del Ranger");
  cost.setAttribute("aria-label","Costo dell’ordine");
  for (const [kind,label] of companionOrdersFor(primal,fury)) list.add(new Option(label,kind));
  const count=document.createElement("input");
  count.type="number"; count.min="1"; count.placeholder="Numero di attacchi";
  count.setAttribute("aria-label","Numero di attacchi del Multiattacco");
  const stealth=document.createElement("input");
  stealth.type="number"; stealth.min="0"; stealth.placeholder="Totale di Furtività";
  stealth.setAttribute("aria-label","Furtività della bestia");
  if (primal) {
    if (autonomous) cost.add(new Option("Azione autonoma","free"));
    else {
      cost.add(new Option("Azione bonus","bonus"));
      cost.add(new Option("Cedi un attacco","attack"));
    }
  } else {
    cost.add(new Option("Azione","action"));
  }
  const training=enabled.some(f=>f.id===BEAST_TRAINING);
  if (!primal && training) cost.add(new Option("Azione bonus","bonus"));
  const syncCost=()=>{
    count.hidden=list.value!=="attack-multi";
    stealth.hidden=list.value!=="hide";
    if (primal) {
      cost.disabled=autonomous || list.value!=="attack";
      if (cost.disabled) cost.value=autonomous?"free":"bonus";
      return;
    }
    cost.disabled=!training || list.value.startsWith("attack");
    if (cost.disabled) cost.value="action";
  };
  const orderKey=JSON.stringify([ranger.id,instance.instanceId,autonomous,training,fury]);
  if (beastOrderDraft?.key===orderKey) {
    list.value=beastOrderDraft.kind;
    cost.value=beastOrderDraft.cost;
    count.value=beastOrderDraft.count;
    stealth.value=beastOrderDraft.stealth;
    box.open=true;
  }
  list.addEventListener("change",syncCost);
  syncCost();
  const rememberOrder=()=>{beastOrderDraft={key:orderKey,kind:list.value,cost:cost.value,count:count.value,stealth:stealth.value};};
  list.addEventListener("change",rememberOrder);
  cost.addEventListener("change",rememberOrder);
  count.addEventListener("input",rememberOrder);
  stealth.addEventListener("input",rememberOrder);
  box.addEventListener("toggle",()=>{if (!box.open && box.isConnected && beastOrderDraft?.key===orderKey) beastOrderDraft=null;});
  const order=classFeatureButton(autonomous?"Registra azione":"Dai ordine",autonomous?"La bestia agisce da sola.":"Registra anche la spesa del Ranger.",async()=>{
    const [kind,mode]=list.value.split("-");
    let targetId;
    if (kind==="help" || kind==="stabilize") {
      const ids=await OBR.player.getSelection();
      if (ids?.length!==1) throw new Error("Seleziona un solo bersaglio sulla mappa.");
      targetId=ids[0];
    }
    await commandCompanion(ranger.id,{instanceId:instance.instanceId,kind,mode,targetId,
      sacrifice:cost.value==="attack",stealth:kind==="hide" && stealth.value?Number(stealth.value):null,
      ...(mode==="multi"?{multiattack:Number(count.value)}:{}),bonus:cost.value==="bonus"});
    beastOrderDraft=null;
  },"Ordine registrato.");
  const open=classFeatureButton("Attacchi della bestia","Apri la console del compagno.",
    async()=>{
      const [beast]=await OBR.scene.items.getItems(instance.targetIds);
      const entry=beast?.metadata?.[META_KEY]?.initiativeCard?.quickActions?.find(a=>a.kind==="attack" && !a.save && !a.source);
      if (!entry) throw new Error("Aggiungi un attacco alla scheda del compagno.");
      await openPcAttackConsoleOnEntry(beast.id,entry.id);
    },"Console del compagno aperta.");
  box.append(title,note);
  const form=meta.rangerCompanion?.form;
  if (primal && Object.hasOwn(primalForms,form)) {
    const shape=primalForms[form];
    const label={walk:"Passo",swim:"Nuoto",fly:"Volo",climb:"Scalata"};
    for (const [mode,speed] of Object.entries({walk:shape.speed,...shape.speeds})) {
      const text=label[mode]+" · "+speed.toLocaleString("it")+" m";
      box.append(classFeatureButton(text,"Cambia movimento della bestia. I metri già percorsi restano conteggiati.",
        async()=>{
          const {setPrimalMovement}=await import("./rangerPrimalSummon.js");
          await setPrimalMovement(ranger.id,instance.instanceId,mode);
        },"Movimento della bestia · "+text+(mode==="fly"?" · Sorvolo attivo.":".")));
    }
  }
  box.append(list,count,stealth,cost,order,open);
  return box;
}

function appendTrinketControls(item,profile,append) {
  const tokens=soulTrinkets(item.metadata?.[META_KEY]),limit=trinketLimit(profile);
  const note=document.createElement("small");
  note.textContent=tokens.length+" su "+limit+" pegni. Conferma la morte in vista entro 9 m e una mano libera.";
  append(note);
  const spirit=document.createElement("input");
  spirit.placeholder="Nome se fuori mappa";
  spirit.maxLength=80;
  spirit.setAttribute("aria-label","Spirito fuori mappa");
  append(spirit);
  append(classFeatureButton("Reazione · Crea pegno","Seleziona il defunto sulla mappa. Se manca il token, indica il nome e verifica la distanza.",async()=>{
    const ids=(await OBR.player.getSelection() || []).filter(id=>id!==item.id);
    if (ids.length>1) throw new Error("Seleziona solo la creatura morta.");
    if (ids.length && spirit.value.trim()) throw new Error("Per uno spirito fuori mappa togli la selezione.");
    return changeTrinket(item.id,{action:"capture",targetId:ids[0],spirit:spirit.value});
  },"Pegno creato.",tokens.length>=limit));
  for (const {id,spirit,carried} of tokens) {
    const row=document.createElement("div");
    const name=document.createElement("strong");
    name.textContent=spirit+(carried?" · con te":" · distante");
    row.append(name,classFeatureButton(carried?"Lascia":"Riprendi","Aggiorna il possesso del pegno.",
      ()=>changeTrinket(item.id,{action:carried?"leave":"carry",id}),"Possesso aggiornato."),
      classFeatureButton("Azione · Distruggi e interroga","Una domanda. Lo spirito può mentire e parla una lingua che conosceva.",
        ()=>changeTrinket(item.id,{action:"ask",id}),"Pegno distrutto. Rivolgi una domanda allo spirito."));
    append(row);
  }
}

function wildMagicGuidance(row) {
  return WILD_MAGIC_GUIDANCE[row?.d100] || {
    where: "Bersagli e posizione indicati nell'effetto",
    duration: "Vedi effetto; fine manuale al tavolo",
    resolve: "Tiri, bersagli e conseguenze restano manuali.",
  };
}

function wildMagicField(label, value) {
  const field = document.createElement("div");
  field.className = "class-feature-wild-magic-field";
  const title = document.createElement("strong");
  title.textContent = label;
  const copy = document.createElement("span");
  copy.textContent = value;
  field.append(title, copy);
  return field;
}

function wildMagicOutcomeView(row, { onRestorePoints = null } = {}) {
  const outcome = document.createElement("div");
  outcome.className = "class-feature-wild-magic-outcome";
  const guidance = wildMagicGuidance(row);
  const effect = document.createElement("div");
  effect.className = "class-feature-wild-magic-effect";
  const effectLabel = document.createElement("strong");
  effectLabel.textContent = `Risultato ${row.d100}`;
  const effectText = document.createElement("span");
  effectText.textContent = row.effect || classFeatureTableText(WILD_MAGIC_SURGE_FEATURE_ID, row.d100) || privateTextMissingNote("phb2014");
  effect.append(effectLabel, effectText);
  outcome.append(
    effect,
    wildMagicField("Dove", guidance.where),
    wildMagicField("Durata/Fine", guidance.duration),
    wildMagicField("Da risolvere al tavolo", guidance.resolve),
  );
  if (row.spellId) {
    const spell = getSpellDefinition(row.spellId);
    if (spell) {
      const link = document.createElement("button");
      link.type = "button";
      link.className = "class-feature-spell-link";
      link.textContent = `Record Incantesimi: ${spell.displayName || spell.catalogLabel || spell.name}`;
      link.title = `Consultazione di ${spell.id}; il lancio resta manuale`;
      link.dataset.spellId = spell.id;
      link.addEventListener("click", () => void askValue({
        title: spell.displayName || spell.name, subject: spell.description || "Consulta Incantesimi.",
        notice: true, action: "Chiudi",
      }));
      outcome.appendChild(link);
    }
  }
  if (row.noConcentration) {
    const rule = document.createElement("small");
    rule.className = "class-feature-wild-magic-rule";
    rule.textContent = "Questo esito ignora la concentrazione e resta attivo per la durata completa.";
    outcome.appendChild(rule);
  }
  if (row.d100 === "99-00" && typeof onRestorePoints === "function") {
    const restore = document.createElement("button");
    restore.type = "button";
    restore.textContent = "Conferma recupero punti stregoneria";
    restore.title = "Ripristina il pool punti (annullabile dalla cronologia)";
    restore.disabled = classFeatureMutating;
    restore.addEventListener("click", () => void onRestorePoints());
    outcome.appendChild(restore);
  }
  return outcome;
}

function buildWildMagicViewer({ recoverTides = false } = {}) {
  const feature = CLASS_FEATURE_BY_ID.get(WILD_MAGIC_SURGE_FEATURE_ID);
  const rows = Array.isArray(feature?.wildMagicTable) ? feature.wildMagicTable : [];
  const viewer = document.createElement("div");
  viewer.className = "class-feature-wild-magic-viewer";
  if (!rows.length) {
    viewer.textContent = "Tabella Impulsi non disponibile.";
    return viewer;
  }
  const heading = document.createElement("strong");
  heading.textContent = recoverTides
    ? "Impulso richiesto dal DM: inserisci il d100"
    : "Consulta risultato Impulsi di Magia Selvaggia";
  viewer.appendChild(heading);
  const controlled = getEnabledClassFeatures(profile)
    .some((entry) => entry.id === WILD_MAGIC_CONTROLLED_FEATURE_ID);
  const controls = document.createElement("div");
  controls.className = "class-feature-wild-magic-controls";
  const options = rows.map((row) => [row.d100, row.d100]);
  let firstSelect = null;
  let secondSelect = null;
  let choiceSelect = null;
  if (controlled) {
    const firstLabel = document.createElement("label");
    firstLabel.textContent = "Risultato manuale A";
    firstSelect = selectControl([["", "Scegli A"], ...options]);
    firstLabel.appendChild(firstSelect);
    const secondLabel = document.createElement("label");
    secondLabel.textContent = "Risultato manuale B";
    secondSelect = selectControl([["", "Scegli B"], ...options]);
    secondLabel.appendChild(secondSelect);
    const choiceLabel = document.createElement("label");
    choiceLabel.textContent = "Scelta finale"
    choiceSelect = selectControl([["A", "Usa A"], ["B", "Usa B"]]);
    choiceLabel.appendChild(choiceSelect);
    controls.append(firstLabel, secondLabel, choiceLabel);
  } else {
    const label = document.createElement("label");
    label.textContent = "Risultato d100 tirato al tavolo";
    firstSelect = selectControl([["", "Scegli intervallo"], ...options]);
    label.appendChild(firstSelect);
    controls.appendChild(label);
  }
  const result = document.createElement("div");
  result.className = "class-feature-wild-magic-result";
  result.hidden = true;
  const restoreTides = document.createElement("button");
  restoreTides.type = "button";
  restoreTides.textContent = "Conferma Impulso richiesto dal DM";
  restoreTides.title = "Recupera Onde di Caos solo dopo conferma";
  restoreTides.hidden = !recoverTides;
  restoreTides.disabled = true;
  restoreTides.addEventListener("click", async () => {
    if (!await askGame(OBR, { actorId: item.id, title: "Il GM ha richiesto l’Impulso?",
      action: "Recupera Onde di Caos" })) return;
    void runClassFeatureMutation(
      () => restoreWildMagicTidesOfChaos(item.id),
      "Onde di Caos recuperate.",
    );
  });
  const renderSelectedResult = () => {
    const range = controlled
      ? (choiceSelect?.value === "B" ? secondSelect?.value : firstSelect?.value)
      : firstSelect?.value;
    const row = rows.find((entry) => entry.d100 === range);
    if (!row) {
      result.replaceChildren();
      result.hidden = true;
      restoreTides.disabled = true;
      return;
    }
    result.replaceChildren(wildMagicOutcomeView(row, {
      onRestorePoints: row.d100 === "99-00"
        ? async () => {
          if (!await askGame(OBR, { actorId: item.id, title: "Recuperare tutti i punti stregoneria?",
            action: "Recupera" })) return;
          void runClassFeatureMutation(
            () => adjustClassFeatureResource(item.id, SORCERY_POINTS_POOL_ID, { reset: true }),
            "Punti stregoneria ripristinati.",
          );
        }
        : null,
    }));
    result.hidden = false;
    restoreTides.disabled = false;
  };
  for (const select of [firstSelect, secondSelect, choiceSelect]) {
    select?.addEventListener("change", renderSelectedResult);
  }
  viewer.append(controls, result, restoreTides);
  return viewer;
}

function buildWildMagicSurgeControls() {
  const controls = document.createElement("div");
  controls.className = "class-feature-special-controls class-feature-wild-magic-controls-wrap";
  // The d100 engine (wild-magic-surge.html) applies the outcome; the viewer below only reads the table.
  if (isGM) {
    const engine = document.createElement("button");
    engine.type = "button";
    engine.textContent = "Tira l'Impulso";
    engine.title = "Scrivi il d100: il motore applica l'esito dove può";
    engine.addEventListener("click", () => void openTrackedPopover({
      id: `${ID}/wild-magic-surge`,
      url: `/wild-magic-surge.html?source=${encodeURIComponent(item.id)}`,
      width: 420,
      height: WILD_MAGIC_SURGE_POPOVER_HEIGHT,
      anchorReference: "POSITION",
      anchorPosition: { left: 120, top: 80 },
      anchorOrigin: { horizontal: "LEFT", vertical: "TOP" },
      transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
      disableClickAway: true,
      hidePaper: true,
    }).catch(() => {}));
    controls.appendChild(engine);
  }
  const viewer = buildWildMagicViewer();
  controls.appendChild(viewer);
  return controls;
}

function buildWildMagicTidesControls() {
  const entry = classFeatureResourceEntries(
    getClassFeatureState(item),
    [CLASS_FEATURE_BY_ID.get(WILD_MAGIC_TIDES_FEATURE_ID)],
    CLASS_FEATURE_RESOURCE_POOL_BY_ID,
    profile?.characterBuild,
    profile?.abilityModifiers,
  ).find((value) => value.pool.id === WILD_MAGIC_TIDES_POOL_ID);
  const current = entry?.current ?? 0;
  const button = classFeatureButton(
    "Attiva",
    "Consuma l'unico uso e applica vantaggio al tiro fisico scelto",
    () => activateClassFeature({
      sourceId: item.id,
      featureId: WILD_MAGIC_TIDES_FEATURE_ID,
    }),
    "Onde di Caos attivate.",
    current <= 0,
  );
  button.className = "class-feature-tides-button";
  return button;
}

function buildArcanumControls(state) {
  const controls = document.createElement("div");
  controls.className = "class-feature-special-controls";
  const known = (profile?.spellbook?.spellIds || []).map(spellbookSpell);
  for (const level of arcanumLevels(profile.characterBuild)) {
    const chosen = chosenArcanum(profile, level, id => spellbookSpell(id).level);
    const spells = known.filter(spell => spell.id === chosen);
    if (!spells.length) {
      const note = document.createElement("small");
      note.textContent = `Scegli in Modifica → Incantesimi l’Arcano di ${level}°.`;
      controls.append(note);
      continue;
    }
    for (const spell of spells) {
      const cast = speciesSpellCast({ actionId: speciesSpellActionId(ARCANUM), card: profile,
        spellId: spell.id, resources: state?.resources });
      if (!cast) continue;
      const button = document.createElement("button");
      button.type = "button";
      button.disabled = classFeatureMutating || !cast.uses?.current || !cast.total?.current;
      button.textContent = `${level}° · ${spell.label}`;
      button.title = "Lancia come Arcano senza slot. Scegli solo l’incantesimo appreso per questo livello.";
      button.addEventListener("click", async () => {
        await openSpeciesSpell(cast.feature);
        closeInitiativeCardPopover();
      });
      controls.append(button);
    }
  }
  return controls;
}

function buildEldritchMasterControls(feature, state) {
  const slot = spellSlotStatus(profile.characterBuild, state?.resources).find(row => row.pact);
  const [uses] = classFeatureResourceEntries(state, [feature], CLASS_FEATURE_RESOURCE_POOL_BY_ID, profile.characterBuild);
  return classFeatureButton("Dopo 1 minuto · Recupera slot del Patto",
    "Conferma di aver trascorso un minuto a invocare il patrono. Consuma l’uso e ripristina gli slot del Patto.",
    () => applyEldritchMaster(item.id), "Slot del Patto recuperati.",
    !slot || slot.current >= slot.maximum || !uses?.current);
}

function buildSorcerySourceControls(feature, state) {
  const level=profile.characterBuild.find(c=>c.classId==="stregone")?.level;
  const choices=sorcerySlotOptions(feature,level,classFeatureResourceRemaining(feature,state),
    spellSlotStatus(profile.characterBuild,state.resources));
  if (!choices.length) return null;
  const controls=document.createElement("div");
  controls.className="class-feature-special-controls class-feature-sorcery-source-controls";
  const select=document.createElement("select");
  select.setAttribute("aria-label","Fonte di Magia");
  for (const choice of choices) select.add(new Option(choice.label,choice.value));
  const selected=()=>choices.find(c=>c.value===select.value);
  const button=classFeatureButton("Conferma","Azione bonus · Fonte di Magia",()=>{
    const choice=selected();
    if (!choice) throw new Error("Scegli l’operazione.");
    const params={sourceId:item.id,featureId:feature.id,slotLevel:choice.slotLevel};
    return choice.create ? createClassFeatureSpellSlot(params)
      : convertClassFeatureSpellSlot({...params,slotPact:choice.slotPact});
  },"Fonte di Magia applicata.");
  const updateLabel=()=>{button.textContent=selected()?.create?"Crea slot":"Converti slot";};
  select.addEventListener("change",updateLabel);
  updateLabel();
  controls.append(select,button);
  return controls;
}

function buildTwinnedSpellControls(feature) {
  const controls = document.createElement("div");
  controls.className = "class-feature-special-controls";
  const label = document.createElement("label");
  label.textContent = "Livello dell'incantesimo (0–9)";
  const input = document.createElement("input");
  input.type = "number";
  input.min = "0";
  input.max = "9";
  input.step = "1";
  input.value = "0";
  label.appendChild(input);
  const button = classFeatureButton(
    "Registra uso",
    "Costo: 1 per trucchetto, altrimenti pari al livello dell'incantesimo",
    () => {
      const cost = classFeatureTwinnedSpellCost(input.value);
      if (cost === null) throw new Error("Inserisci un livello di incantesimo tra 0 e 9.");
      return activateClassFeature({
        sourceId: item.id,
        featureId: feature.id,
        resourceValues: { [twinnedSpellPoolId(feature)]: cost },
      });
    },
    "Incantesimo Raddoppiato confermato.",
  );
  controls.append(label, button);
  return controls;
}

// A species teleport (speciesTeleportCore.js): the creatures selected first (the season's, or Spring's willing one),
// then the card folds to its header while the GM picks the free cell within range on the map (the boss's teleport
// tool), then one command moves the token, spends the use and applies the season or the resistance.
async function teleportWithSpeciesTrait(feature) {
  if (!item || classFeatureMutating) return;
  const sourceId = item.id;
  const targetIds = (await OBR.player.getSelection().catch(() => []) || []).filter((id) => id !== sourceId);
  const position = await pickFeatureCell(sourceId, speciesTeleportRuleId(feature));
  if (!position) return;
  await runClassFeatureMutation(
    () => applySpeciesTeleport({ sourceId, featureId: feature.id, targetIds, position }),
    `${feature.name}: teletrasporto eseguito.`,
  );
}

// The card folds to its header while the GM picks a cell on the map; null, with the reason on the card, when none is picked.
async function pickFeatureCell(sourceId, ruleId, { cancelled = "Teletrasporto annullato.", spiritOrigin, flame = false } = {}) {
  return spellTeleportDestinationPosition(await pickFeatureArea(sourceId, ruleId, { cancelled,
    context: { pointSelection: true, directPointSelection: true, autoConfirmPoint: true, ...(flame?{cauterizingFlames:true}:{}), ...(spiritOrigin?{spiritOrigin}:{}) } }));
}
// The area the GM draws, as the tool's preview (a cube: a feature swept across it).
async function pickFeatureArea(sourceId, ruleId, { cancelled, context = {}, guide = "Scegli sulla mappa la casella di arrivo; Esc annulla." } = {}) {
  const status = $("classFeatureRunStatus");
  status.textContent = guide;
  status.dataset.tone = "";
  const popoverId = MODAL_ID;
  let height = 0;
  try {
    height = Number(await OBR.popover.getHeight(popoverId)) || 560;
    await OBR.popover.setHeight(popoverId, 48);
  } catch {}
  let result;
  try {
    result = await requestSpellAreaPlacement({ ruleId, casterId: sourceId,
      context: { phase: "species-trait", ...context } },
    { broadcast: OBR.broadcast, windowRef: window });
  } catch (error) {
    result = { status: "error", error: String(error?.message || error) };
  }
  try {
    if (height) await OBR.popover.setHeight(popoverId, height);
  } catch {}
  const preview = result?.status === "confirmed" ? result.preview : null;
  if (!preview) {
    status.textContent = result?.status === "cancelled" ? cancelled : `Destinazione non scelta${result?.error ? `: ${result.error}` : ""}.`;
  }
  return preview;
}

// A feature used at a cell chosen on the map: the leap moves the token there, the swarm carries a creature or the Ranger; the
// Wild Surge's spirit waits on it until the turn ends, or until it is made to burst here.
function buildRepeatedVisualControls(score, { over = false } = {}) {
  if (!score.place) return buildManualVisualControls(score);
  // during: a point to choose only while the feature is active.
  if (score.during && !getClassFeatureState(item).instances.some((entry) => entry.featureId === score.id)) return null;
  const controls = document.createElement("div");
  controls.className = "class-feature-special-controls";
  const note = document.createElement("small");
  const leap = score.place === "leap";
  const totem=score.id===SPIRIT_TOTEM;
  const previous=(totem || score.id===MANIFEST_MIND) && activeFeatureStays(item).find(s=>s.featureId===score.id);
  if (totem && (astralState(item).blocked || previous && monkBonusPlan(item,featureTurn,SPIRIT_TOTEM)?.reason)) return null;
  const implosion=score.id===IMPLOSION ? implosionOffer(item.metadata[META_KEY]) : null;
  if (implosion) {
    if (!implosion.available || astralState(item).blocked ||
        hasEffectiveCondition(getConditionInstances(item.metadata[META_KEY]?.conditions || {}),"Accecato")) return null;
    try { classActionTurn(item,featureTurn,IMPLOSION); } catch { return null; }
  }
  const transpose=score.id===TRANSPOSITION;
  if (transpose) {
    if (classFeatureResourceRemaining(CLASS_FEATURE_BY_ID.get(TRANSPOSITION))===0 || astralState(item).blocked) return null;
    try { classActionTurn(item,featureTurn,TRANSPOSITION); } catch { return null; }
  }
  const shadow=score.id===SHADOW_WALK;
  const tempest=score.id===TEMPEST_FLIGHT;
  if ((shadow || tempest) && (astralState(item).blocked || monkBonusPlan(item,featureTurn,score.id)?.reason)) return null;
  const pathOther=score.id===HIDDEN_PATHS+"-alleato";
  const path=pathOther || score.id===HIDDEN_PATHS;
  if (path) {
    if (classFeatureResourceRemaining(CLASS_FEATURE_BY_ID.get(HIDDEN_PATHS))===0 || astralState(item).blocked) return null;
    if (pathOther) {
      try { classActionTurn(item,featureTurn,HIDDEN_PATHS); } catch { return null; }
    } else if (monkBonusPlan(item,featureTurn,HIDDEN_PATHS)?.reason) return null;
  }
  const flight=score.id===LEAP;
  const walk=flight && item?.metadata?.[META_KEY]?.initiativeCard?.speed==null ? document.createElement("input") : null;
  if (walk) {
    walk.type="number";walk.min="0";walk.step="0.5";walk.placeholder="Camminare (m)";
    walk.setAttribute("aria-label","Velocità di camminare in metri");
  }
  const spirit=item?.metadata?.[META_KEY]?.wildSpirit;
  const waiting = score.place === "wisp" && Boolean(item?.metadata?.[FEATURE_PLACE_META_KEY]);
  note.textContent = score.placeHint ? score.placeHint : leap ? "Fino a 9 m: scegli la casella sulla mappa e la pedina si sposta lì."
    : waiting ? score.waitingNote || "Lo spirito aspetta sulla mappa e scoppia a fine turno." : "Fino a 9 m: scegli la casella dello spirito. Solo animazione: danni al tavolo.";
  const place = document.createElement("button");
  place.type = "button";
  place.textContent = leap ? "Teletrasporta" : score.placeLabel || (score.place === "wisp" ? "Evoca lo spirito" : "Sposta");
  if (tempest) note.textContent="";
  if (implosion) {
    note.textContent=implosion.label;
    place.textContent="Teletrasportati";
  }
  if (shadow || transpose) {
    note.textContent="";
    place.textContent="Teletrasportati";
  }
  if (path) {
    note.textContent=pathOther?"Seleziona la creatura consenziente a contatto.":"";
    place.textContent=pathOther?"Altra creatura · azione":"Teletrasportati · bonus";
  }
  if (totem) {
    note.textContent="";
    place.textContent=previous?"Sposta spirito · bonus":"Posiziona spirito";
  }
  let prone;
  if (score.id===PUSH_SWARM || score.id===STEP_SWARM) {
    const mighty=getEnabledClassFeatures(profile).some(f=>f.id===MIGHTY);
    const start="Una volta nel tuo turno dopo un colpo, in alternativa alle altre opzioni dello sciame. ";
    if (score.id===PUSH_SWARM) {
      note.textContent=start+"Seleziona il bersaglio. TS Forza CD "+(rangerSpellDC(profile) ?? "da verificare")+". Se fallisce scegli una casella entro 4,5 m in orizzontale.";
      place.textContent="TS fallito · sposta";
      if (mighty) {
        const label=document.createElement("label");
        prone=document.createElement("input");
        prone.type="checkbox";
        label.append(prone," Anche Prono se il TS fallisce");
        controls.append(label);
      }
    } else note.textContent=start+"Spostati in orizzontale fino a 1,5 m."+
      (mighty?" Mezza copertura fino all’inizio del prossimo turno.":"");
  }
  let externalDispersal=false;
  if (score.id===DISPERSE) {
    const meta=item?.metadata?.[META_KEY];
    const pending=(meta?.conditions?.instances ?? meta?.conditions ?? []).some(c=>c.effectId===DISPERSE && c.active!==false);
    externalDispersal=!pending;
    note.textContent=(pending?"Resistenza già applicata. ":"Per danni risolti al tavolo applica resistenza solo a quei danni. ")+
      "Scegli uno spazio libero visibile entro 9 m.";
    place.textContent=pending?"Completa teletrasporto":"Reazione e uso · teletrasporta";
  }
  if (score.id===MISTY_WANDERER) {
    note.textContent="Solo per un lancio già risolto al tavolo. Sposta le pedine senza spendere usi o slot. Il passeggero selezionato resta sullo stesso lato.";
    place.textContent="Solo spostamento · 9 m";
  }
  if (score.id===WILD_SURGE+"-risultato-3") note.textContent="Scegli un punto entro 1,5 m da una creatura visibile entro 9 m. Dopo il primo uso serve un’azione bonus.";
  if (score.id===WILD_SURGE+"-risultato-2") note.textContent="Spazio libero visibile entro 9 m. Dopo il primo uso serve un’azione bonus.";
  place.disabled = classFeatureMutating || (score.id===WILD_SURGE+"-risultato-3" && !!spirit);
  place.addEventListener("click", async () => {
    if (!item || classFeatureMutating) return;
    const sourceId = item.id;
    const placement=transpose ? sceneLifecycle.capture({operationId:"transposition:"+sourceId}) : null;
    const expectedTurn=transpose || implosion || path || totem || shadow || tempest?currentInitiativeTurnKey(featureTurn):undefined;
    const expectedSpirit=totem?previous?.instanceId || getClassFeatureState(item).instances.find(i=>i.featureId===SPIRIT_TOTEM)?.instanceId:undefined;
    // Read before the point is chosen: a click on the map may change the selection.
    let targetIds;
    try { targetIds = await placeTargetIds(sourceId, score.id); } catch (error) {
      $("classFeatureRunStatus").textContent = error.message;
      $("classFeatureRunStatus").dataset.tone = "error";
      return;
    }
    const manualSpeed=walk?.value;
    const knockDown=!!prone?.checked;
    const rangeFeet=score.id===MANIFEST_MIND && !previous ? 60 : score.id===WILD_SURGE+"-risultato-3" ? 35 : flight ? Math.ceil(leapRange(item.metadata[META_KEY].initiativeCard,manualSpeed)/0.3) : placeRangeFeet(score);
    if (flight && !rangeFeet) {
      $("classFeatureRunStatus").textContent="Indica la velocità di camminare.";
      walk?.focus();
      return;
    }
    if (score.place === "cube") {
      const area = await pickFeatureArea(sourceId, pcMonsterAreaRuleId({ shape: "cube", sizeFeet: rangeFeet }, "force"), { cancelled: `${score.name}: annullato.`,
        guide: "Trascina il cubo sulla mappa da una casella accanto al personaggio, poi conferma con ✓." });
      if (area) await runClassFeatureMutation(() => placeClassFeatureVisual({ sourceId, featureId: score.id, area, targetIds }), `${score.name}: fatto.`);
      return;
    }
    const position = await pickFeatureCell(score.place === "push" ? targetIds[0] : sourceId, speciesTeleportRuleId({ speciesTeleport: { rangeFeet } }), { cancelled: `${score.name}: annullato.`,spiritOrigin:previous?.point,flame:score.id===CAUTERIZING_FLAMES });
    if (transpose) {
      if (position && item?.id===sourceId && sceneLifecycle.isCurrent(placement))
        await runClassFeatureMutation(()=>useWizardTransposition({sourceId,position,expectedTurn}),"Trasposizione Benevola completata.");
      return;
    }
    if (position) await runClassFeatureMutation(() => placeClassFeatureVisual({ sourceId, featureId: score.id, position, targetIds, manualSpeed, prone:knockDown, externalDispersal, expectedTurn, expectedSpirit, expectedPoints:implosion?.points }), `${score.name}: fatto.`);
  });
  const placedCube=score.id===SPREAD && activeFeatureStays(item).some(s=>s.featureId===SPREAD);
  if (!placedCube && note.textContent) controls.append(note);
  if (walk) controls.append(walk);
  if (!placedCube && !over) controls.append(place);
  if (score.id===PUSH_SWARM) controls.append(classFeatureButton("TS superato","Registra l’uso in turno senza spostare il bersaglio.",async()=>{
    const sourceId=item.id;
    const targetIds=await placeTargetIds(sourceId,PUSH_SWARM);
    await placeClassFeatureVisual({sourceId,featureId:PUSH_SWARM,targetIds,trackOnly:true});
  },"Sciame Riunito · TS superato."));
  if (!over && (flight || score.id===MOVING)) {
    controls.append(classFeatureButton(flight?"Attiva volo · bonus":"Oggetto Minuscolo · mano",
      "Registra l’uso senza spostare una pedina",
      ()=>placeClassFeatureVisual({sourceId:item.id,featureId:score.id,trackOnly:true,manualSpeed:walk?.value}),
      flight?"Volo fino a fine turno.":"Oggetto mosso da o verso la mano."));
  }
  // What it left on the map: what it does to the creatures selected, and its end.
  const staying = stayingFeatureVisual(score.id) && activeFeatureStays(item).some((stay) => stay.featureId === score.id) ? score.uses || [] : [];
  if (staying.some((use) => use.cue) && score.hint) controls.append(Object.assign(document.createElement("small"), { textContent: score.hint }));
  const damageCube=score.id===SPREAD && activeFeatureStays(item).some(s=>s.featureId===SPREAD && s.side);
  const flames=score.id===CAUTERIZING_FLAMES;
  const canBurn=flames && creatureCanReact(item) && classFeatureResourceRemaining(CLASS_FEATURE_BY_ID.get(score.id))>0 &&
    item.metadata?.[META_KEY]?.wildfireFlames?.some(s=>s.remaining>0);
  controls.append(...staying.filter(use=>!flames || !use.cue || canBurn).map((use) => classFeatureButton(damageCube?"Danni da spore":use.label,
    flames?(use.cue?"Usa una reazione e spegni la fiamma":"Spegni tutte le fiamme senza spendere usi"):
    damageCube?"Applica i danni a chi ha fallito il tiro salvezza":"Solo animazione: non cambia nulla",
    () => useFeatureStay({ sourceId: item.id, featureId: score.id, cue: use.cue }), `${score.name}: fatto.`)));
  if (waiting) controls.append(score.burstLabel ? classFeatureButton(score.burstLabel, score.burstLabel, () => burstPlacedFeature(item.id), `${score.name}: fatto.`)
    : classFeatureButton("Fai scoppiare", "Lo spirito scoppia adesso", () => burstPlacedFeature(item.id), `${score.name}: scoppiato.`));
  return controls;
}

// Who made the save: a creature on the map. Kept while the card is redrawn, until the feature is used.
let passedByChoice = { sourceId: "", id: "", name: "" };
function buildPassedByControl(label) {
  const select = document.createElement("select");
  select.className = "class-feature-choice";
  select.title = label;
  select.setAttribute("aria-label", label);
  const option = (value, text) => Object.assign(document.createElement("option"), { value, textContent: text });
  const own = () => option("", `${label}: ${item?.name || "il personaggio"}`);
  const kept = passedByChoice.sourceId === item?.id && passedByChoice.id ? passedByChoice : null;
  select.append(own(), ...(kept ? [option(kept.id, `${label}: ${kept.name}`)] : []));
  select.value = kept?.id || "";
  const fill = async () => {
    const tokens = await OBR.scene.items.getItems((entry) => entry.layer === "CHARACTER" && !entry.attachedTo && entry.id !== item?.id).catch(() => []);
    const chosen = select.value;
    const named = tokens.map((entry) => [entry.id, entry.name || "Creatura"]).sort(([, a], [, b]) => a.localeCompare(b, "it"));
    select.replaceChildren(own(), ...named.map(([id, name]) => option(id, `${label}: ${name}`)));
    select.value = named.some(([id]) => id === chosen) ? chosen : "";
  };
  void fill();
  select.addEventListener("change", () => {
    passedByChoice = { sourceId: item?.id || "", id: select.value, name: select.selectedOptions[0]?.textContent.slice(label.length + 2) || "" };
  });
  return select;
}

function buildSpeciesTeleportControls(feature, state) {
  const controls = document.createElement("div");
  controls.className = "class-feature-special-controls";
  const info = speciesTeleportInfo(feature, profile);
  const note = document.createElement("small");
  note.textContent = info.spec ? `${info.text} Seleziona prima le creature, poi Teletrasporta.` : info.text;
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Teletrasporta";
  button.title = "Scegli la casella di arrivo sulla mappa; l'uso si spende col teletrasporto";
  button.disabled = classFeatureMutating || classFeatureResourceRemaining(feature, state) === 0;
  button.addEventListener("click", () => void teleportWithSpeciesTrait(feature));
  controls.append(note, button);
  return controls;
}

// A species' natural weapon (speciesNaturalWeaponCore.js): added to the card's attacks, filled from the trait, with a
// partial save of the card (the other fields stay as stored).
async function addSpeciesNaturalWeapon(feature) {
  const operation = sceneLifecycle.capture({ operationId: `initiative-natural-weapon:${Date.now().toString(36)}` });
  if (!sceneLifecycle.isCurrent(operation) || !isGM || !item) return;
  const status = $("classFeatureRunStatus");
  const attack = speciesNaturalWeaponAction(feature, profile);
  const state = speciesNaturalWeaponState(feature, profile);
  if (!attack || state.present) return;
  if (state.full) {
    status.textContent = "Attacchi al completo: togline uno dalla scheda.";
    status.dataset.tone = "error";
    return;
  }
  try {
    const ownerSceneContext = await getEffectsMutationSceneContext({ commandId: operation.operationId });
    if (!sceneLifecycle.isCurrent(operation)) return;
    await saveInitiativeCard(item.id, item.name, { quickActions: [...(Array.isArray(profile?.quickActions) ? profile.quickActions : []), attack] }, {
      isCurrent: () => sceneLifecycle.isCurrent(operation),
      commandId: ownerSceneContext.commandId,
      sceneIdentity: ownerSceneContext.sceneIdentity,
      preserveExhaustion: true,
    });
    if (!sceneLifecycle.isCurrent(operation)) return;
    [item] = await OBR.scene.items.getItems([item.id]);
    if (!sceneLifecycle.isCurrent(operation)) return;
    profile = getInitiativeCard(item);
    renderClassFeatures();
    renderQuickActions();
    status.textContent = `${attack.label} aggiunto agli Attacchi.`;
    status.dataset.tone = "success";
  } catch (error) {
    status.textContent = error?.message || "Salvataggio non riuscito.";
    status.dataset.tone = "error";
  }
}

function buildNaturalWeaponControl(feature) {
  const attack = speciesNaturalWeaponAction(feature, profile);
  const state = speciesNaturalWeaponState(feature, profile);
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = state.present ? "Già tra gli Attacchi" : "Aggiungi agli Attacchi";
  button.title = attack ? `${attack.label}: ${attack.components[0]?.formula || ""} in mischia` : "";
  button.disabled = !attack || state.present;
  button.addEventListener("click", () => void addSpeciesNaturalWeapon(feature));
  return button;
}

// The option of a species trait that asks a die for its temporary hit points (Fey Gift's Hospitality), or null.
function speciesChoiceDieOption(feature, choiceId) {
  if (!feature?.speciesId || !choiceId) return null;
  return (Array.isArray(feature.choiceOptions) ? feature.choiceOptions : [])
    .find((option) => option?.id === choiceId && option?.temporaryHp?.bonusDie) || null;
}

// An innate spell of the species (speciesInnateSpellCore.js): the spell panel opens on the spell, without a slot, at
// the trait's level; the cast spends the trait's use and takes its DC.
async function openSpeciesSpell(feature) {
  const request = speciesSpellOpenRequest(feature, item?.id, profile);
  if (!request) return;
  await OBR.broadcast.sendMessage(TRACKER_PANEL_REQUEST_CHANNEL, { type: "open", ...request }, { destination: "LOCAL" });
}

function buildDisciplineControls(feature, state) {
  const box = document.createElement("div");
  box.className = "class-feature-special-controls";
  const water = feature.id === WHIP;
  const monk = monkSummary(profile,state);
  const note = document.createElement("small");
  const field = (tag, name) => {
    const label = document.createElement("label");
    label.textContent = name + " ";
    const control = document.createElement(tag);
    control.setAttribute("aria-label",name);
    label.append(control);
    box.append(label);
    return control;
  };
  box.append(note);
  const cost = field("select","Ki");
  for (let k=2; k<=monk.current; k++) cost.add(new Option(k+" · "+(k+1)+"d10",String(k)));
  const roll = field("input","Danni");
  roll.type = "number";
  roll.placeholder = "Totale";
  roll.style.width = "76px";
  const save = field("select",water?"TS Des":"TS For");
  save.add(new Option("Esito",""));
  save.add(new Option("Fallito","failed"));
  save.add(new Option("Superato","passed"));
  const move = field("select",water?"Tira":"Spingi");
  move.add(new Option("Nessuno o a mano","0"));
  for (let n=1; n<=(water?5:4); n++) move.add(new Option((n*1.5).toLocaleString("it-IT")+" m",String(n*1.5)));
  const prone = field("input","Prono");
  prone.type = "checkbox";
  const update = () => {
    const failed = save.value==="failed";
    move.disabled = !failed;
    prone.disabled = !failed || (water && Number(move.value)>0);
    if (prone.disabled) prone.checked = false;
    note.textContent = "Seleziona un bersaglio " + (water?"visibile ":"") + "entro 9 m. CD " + (monk.dc ?? "?")
      + " · successo dimezza. Verifica prima il percorso libero.";
  };
  save.addEventListener("change",update);
  move.addEventListener("change",update);
  update();
  box.append(classFeatureButton("Risolvi",feature.name,()=>applyMonkDiscipline({
    sourceId:item.id,featureId:feature.id,ki:Number(cost.value),roll:Number(roll.value),outcome:save.value,
    prone:prone.checked,meters:move.disabled?0:Number(move.value),
  }),feature.name + " · risolta.",monk.current<2 || !monk.dc));
  return box;
}

function buildSpeciesSpellControls(feature, state) {
  const controls = document.createElement("div");
  controls.className = "class-feature-special-controls";
  const cast = speciesSpellCast({ actionId: speciesSpellActionId(feature.id), card: profile, resources: state?.resources,
    spellId:feature.innateSpell.spellId });
  const note = document.createElement("small");
  // A feat's spell may be at will (Drow High Magic's Detect Magic): no use to spend.
  const spending = cast?.uses ? "l'uso si spende al lancio." : "a volontà.";
  const slot = feature.innateSpell.pact ? `Slot del Patto di ${cast?.slotLevel}°` : "Senza slot";
  note.textContent = cast?.dc !== null && cast?.dc !== undefined
    ? `${slot} · CD ${cast.dc} (${cast.abilityLabel}) · ${spending}`
    : `${slot} · ${spending}`;
  const ki = feature.innateSpell.ki;
  if (cast?.psiCost) {
    const mod=cast.modifier===null?"":" "+(cast.modifier>=0?"+":"")+cast.modifier;
    note.textContent="Telecinesi · prova di Intelligenza"+mod+" · "+cast.psiCost+" ("+cast.uses.current+"/"+cast.uses.maximum+")";
  } else if (Number.isInteger(ki)) {
    const dc = cast?.dc ? " · CD " + cast.dc + " (Sag)" : "";
    note.textContent = spellbookSpell(feature.innateSpell.spellId).label + " · " + (ki ? ki + " ki" : "gratis")
      + (feature.innateSpell.self ? " · solo su di sé" : dc);
  } else if (feature.innateSpell.rangerFreeCast && !feature.innateSpell.primalAwareness) {
    note.textContent=spellbookSpell(feature.innateSpell.spellId).label+" · senza slot · "+feature.innateSpell.note;
  } else if (feature.id===CONSULT) {
    note.textContent=spellbookSpell(feature.innateSpell.spellId).label+" · Saggezza · senza slot né materiali.";
  } else if (feature.id===STAR_MAP) {
    note.textContent="Dardo Tracciante · senza slot";
  } else if (feature.id===THOUSAND_FORMS || feature.id===SHAPECHANGER) {
    note.hidden=true;
  } else if (isWarlockSpell(feature)) {
    const spell = spellbookSpell(feature.innateSpell.spellId);
    note.textContent = [spell.label, feature.innateSpell.self && "su di sé", note.textContent, feature.innateSpell.note]
      .filter(Boolean).join(" · ");
  }
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Lancia";
  button.title = `Apri il pannello incantesimi · ${slot}`;
  button.disabled = classFeatureMutating || ((feature.innateSpell.rangerFreeCast || feature.id===SHAPECHANGER || feature.id===STAR_MAP || feature.id===CONSULT || cast?.psiCost || ki > 0) && !(cast?.uses?.current >= (ki || 1)));
  button.addEventListener("click", async () => {
    if (!item) return;
    await openSpeciesSpell(feature);
    closeInitiativeCardPopover();
  });
  controls.append(note, button);
  return controls;
}

// A breath weapon opens the PC attack console: the creatures of its area, their saves and the damage; its use is
// spent when the attack is confirmed there.
// Acid Spit (one creature) shows Sputa; the metallic breath one button per option.
function buildBreathControls(feature) {
  const variants = Object.entries(feature.breath?.variants || {});
  const entries = variants.length
    ? variants.map(([variant, option]) => [option.label.replace(/^Soffio /u, "").replace(/^./u, (letter) => letter.toUpperCase()), variant])
    : [[feature.id===DAWN?"Risolvi area":feature.breath?.shape === "target" ? "Sputa" : "Soffia", ""]];
  const buttons = entries.map(([label, variant]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.title = "Apre la console d'attacco: creature, tiri salvezza ed effetti. L'uso si spende alla conferma.";
    button.disabled = classFeatureMutating;
    button.addEventListener("click", async () => {
      if (!item) return;
      await openPcAttackPopover(item.id, pcAttackBreathActionId(feature.id, variant));
      closeInitiativeCardPopover();
    });
    return button;
  });
  if (buttons.length === 1) return buttons[0];
  const controls = document.createElement("div");
  controls.className = "class-feature-special-controls";
  controls.append(...buttons);
  return controls;
}

// A species trait that changes hit points (speciesHpTraitCore.js): the roll it needs, the amount from the sheet; the
// runtime writes the HP and spends the use in one command (one Undo).
function buildSpeciesHpTraitControls(feature, state, active = []) {
  const spec = feature.hpTrait;
  const controls = document.createElement("div");
  controls.className = "class-feature-special-controls";
  const spent = classFeatureResourceRemaining(feature, state) === 0;
  const hp = Number(item?.metadata?.[META_KEY]?.hp);
  const note = (text) => {
    const small = document.createElement("small");
    small.textContent = text;
    controls.appendChild(small);
    return small;
  };
  const numberField = (labelText, { min = 1, max = null, placeholder = "" } = {}) => {
    const label = document.createElement("label");
    label.textContent = labelText;
    const input = document.createElement("input");
    input.type = "number";
    input.min = String(min);
    input.step = "1";
    input.inputMode = "numeric";
    if (max !== null) input.max = String(max);
    if (placeholder) input.placeholder = placeholder;
    label.appendChild(input);
    controls.appendChild(label);
    return input;
  };
  const apply = (label, title, values, message, disabled = false) => {
    controls.appendChild(classFeatureButton(label, title, async () => {
      const targetIds = await classFeatureSelectionTargetIds(feature);
      await applySpeciesHpTrait({ sourceId: item.id, featureId: feature.id, targetIds, ...values() });
    }, message, spent || disabled));
  };
  const amount = spec.amount ? speciesHpTraitAmount(spec.amount, profile) : null;
  const amountText = amount === null ? "?" : String(amount);
  if (spec.kind === "relentless") {
    note(hp > 0 ? "Disponibile a 0 PF, quando il personaggio ci scende." : "A 0 PF: il personaggio può restare a 1 PF.");
    apply("Resta a 1 PF", "Riporta i PF da 0 a 1 e spende l'uso", () => ({}), `${feature.name}: resta a 1 PF.`, !(hp <= 0));
  } else if (spec.kind === "heal") {
    const dice = speciesHealDice(spec, profile);
    // Lot F5-2 of docs/STUDIO_TALENTI.md: Healer's cure adds 4 and the target's Hit Dice, from its sheet or this field.
    const extra = spec.plus || spec.plusTargetHitDice
      ? ` + ${Number(spec.plus) || 0}${spec.plusTargetHitDice ? " + i Dadi Vita del bersaglio" : ""}` : "";
    note(dice
      ? `Tira ${dice.label} al tavolo e inserisci il totale${extra ? `: cura ${dice.label}${extra}` : ""}. Seleziona la creatura toccata (nessuna: il personaggio stesso).`
      : `Cura ${amountText} PF (${speciesHpTraitAmountLabel(spec.amount)}). Seleziona la creatura toccata (nessuna: il personaggio stesso).`);
    const input = dice ? numberField(`Totale ${dice.label}`, { min: dice.min, max: dice.max, placeholder: `${dice.min}–${dice.max}` }) : null;
    const hitDiceInput = spec.plusTargetHitDice ? numberField("Dadi Vita del bersaglio, se la sua scheda non li ha", { min: 1, max: 40 }) : null;
    apply("Cura", `Cura la creatura selezionata entro 1,5 m${feature.resourceCosts?.length ? " e spende l'uso" : ""}`,
      () => ({ value: input?.value ?? "", hitDice: hitDiceInput?.value ?? "" }), `${feature.name} usata.`);
  } else if (spec.kind === "temp" && spec.onHit) {
    note(`Se il morso colpisce: ${amountText} PF temporanei (${speciesHpTraitAmountLabel(spec.amount)}). L'uso si spende anche se manca.`);
    apply("Colpito", `Ottieni ${amountText} PF temporanei e spendi l'uso`, () => ({ hit: true }), `${feature.name}: PF temporanei applicati.`);
    apply("Mancato", "Spende soltanto l'uso", () => ({ hit: false }), `${feature.name}: uso speso.`);
  } else if (spec.kind === "temp") {
    note(`${amountText} PF temporanei (${speciesHpTraitAmountLabel(spec.amount)}); non si sommano a quelli che hai già.`);
    apply("Usa", `Ottieni ${amountText} PF temporanei e spendi l'uso`, () => ({}), `${feature.name}: PF temporanei applicati.`);
  } else if (spec.kind === "shift") {
    const alreadyActive = active.some((entry) => entry.featureId === feature.id);
    note(`Ottieni ${amountText} PF temporanei${spec.bonusDie ? ` + ${spec.bonusDie}` : ""} (${speciesHpTraitAmountLabel(spec.amount)}).`);
    const input = spec.bonusDie ? numberField(`${spec.bonusDie} tirato`, { min: 1, max: 6, placeholder: "1–6" }) : null;
    controls.appendChild(classFeatureButton(
      "Attiva",
      alreadyActive ? "La mutazione è già attiva" : "Attiva la mutazione con i suoi PF temporanei",
      () => activateClassFeature({ sourceId: item.id, featureId: feature.id, value: input?.value ?? "" }),
      `${feature.name} attivata.`,
      spent || alreadyActive,
    ));
  } else if (spec.kind === "reduce") {
    const hint = speciesReductionHint(spec, profile);
    const info = note("Ultimi danni: ricerca nella cronologia…");
    const rollInput = numberField(`Riduzione (${hint})`, { min: 1, placeholder: hint });
    const damageInput = numberField("Danni subiti", { min: 1 });
    let expectedDamage;
    void previewSpeciesHpTrait({ sourceId: item.id, featureId: feature.id }).then(({ lastDamage, revision, corrected }) => {
      if(corrected){
        damageInput.disabled=rollInput.disabled=true;
        info.textContent="Riduzione già registrata su questo danno.";
        return;
      }
      expectedDamage=revision;
      if(lastDamage?.needsTotal) info.textContent="Indica il danno totale prima del limite a 0 PF.";
      else if (lastDamage) {
        damageInput.value = String(lastDamage.amount);
        damageInput.disabled = true;
        info.textContent = `Ultimi danni dalla cronologia: ${lastDamage.amount} (PF ${lastDamage.beforeHP} → ${lastDamage.afterHP}).`;
      } else {
        info.textContent = "Ultimi danni non trovati nella cronologia: inseriscili a mano.";
      }
    }).catch(() => {
      info.textContent = "Cronologia non disponibile. Riapri la capacità.";
    });
    apply("Riduci", "Restituisce i PF della riduzione e spende l'uso",()=>{
      if(expectedDamage===undefined) throw new Error(info.textContent);
      return {value:rollInput.value,damage:damageInput.value,expectedDamage};
    }, `${feature.name}: danni ridotti.`);
  }
  return controls;
}

// Trasformazioni (docs/PIANO_TRASFORMAZIONI.md): Wild Shape and its elemental form start from the attack console, where
// the form is chosen; from here the pill would carry no form (no HP of the form, no attacks, no size). One way only: the
// sheet opens the console on the feature.
function buildTransformationConsoleControl(feature) {
  return classFeatureButton(
    "Scegli la forma…",
    "Apre la console attacchi su questa capacità: lì scegli la forma e la attivi, con i suoi PF, attacchi e taglia",
    () => openPcAttackConsoleOnEntry(item.id, `feature::${feature.id}`),
    `${feature.name}: scegli la forma nella console attacchi.`,
  );
}

function forgeControl(feature) {
  const box=document.createElement("div");
  box.className="class-feature-special-controls";
  const start=document.createElement("button");
  start.type="button";
  start.textContent="Benedici";
  start.disabled=classFeatureMutating || classFeatureResourceRemaining(feature)===0;
  box.append(start);
  const selected=async()=>{
    const ids=await OBR.player.getSelection();
    if (ids?.length>1) throw new Error("Seleziona un solo portatore.");
    return ids?.[0] || item.id;
  };
  start.addEventListener("click",async()=>{
    start.disabled=true;
    try {
      const id=await selected();
      const [target]=await OBR.scene.items.getItems([id]);
      if (!start.isConnected) return;
      if (!target || target.layer!=="CHARACTER" || target.attachedTo) throw new Error("Scegli il portatore sulla mappa.");
      const pick=document.createElement("select");
      pick.setAttribute("aria-label","Oggetto da benedire");
      pick.add(new Option(target.name+" · oggetto",""));
      for (const option of forgeOptions(target)) pick.add(new Option(option.label,option.id));
      const confirm=classFeatureButton("Conferma","L’oggetto deve essere non magico. Non includere il +1 nei valori di base.",
        async()=>{
          if (await selected()!==id) throw new Error("Il portatore è cambiato.");
          return activateClassFeature({sourceId:item.id,featureId:FORGE_BLESSING,targetIds:[id],choiceId:pick.value});
        },"Benedizione confermata.",true);
      pick.addEventListener("change",()=>{confirm.disabled=!pick.value;});
      box.replaceChildren(pick,confirm);
    } catch (error) {
      start.disabled=false;
      $("classFeatureRunStatus").textContent=error.message;
    }
  });
  return box;
}

function buildResourceOnlyControls(feature,meta) {
  if (feature.id===PORTENT) {
    const expectedTurn=currentInitiativeTurnKey(featureTurn);
    if (!classFeatureResourceRemaining(feature) || portentSpent(getClassFeatureState(item),expectedTurn)) return null;
    return classFeatureButton("Sostituisci tiro","Prima del tiro scegli uno dei risultati annotati al tavolo.",
      ()=>activateClassFeature({sourceId:item.id,featureId:PORTENT,expectedTurn}),"Portento registrato.");
  }
  if (feature.id===GRAVE_STRENGTH) return null;
  if (feature.id===FAVORED || feature.id===EMPOWERED_HEALING) {
    const favor=feature.id===FAVORED;
    if (!(classFeatureResourceRemaining(feature)>0) || (!favor && empoweredHealing(item,featureTurn).reason)) return null;
    return classFeatureButton(favor?"Aggiungi 2d4":"Registra uso",favor?"Somma i dadi al tiro fisico.":"Ritira i dadi di cura al tavolo.",
      ()=>activateClassFeature({sourceId:item.id,featureId:feature.id}),feature.name+" · uso registrato.");
  }
  if (feature.id===UNEARTHLY_RECOVERY) {
    const {amount}=unearthlyRecovery(item,featureTurn);
    if (!amount || !(classFeatureResourceRemaining(feature)>0)) return null;
    meta.textContent+=" · +"+amount+" PF";
    return classFeatureButton("Recupera PF","Recupera metà dei PF massimi.",
      ()=>activateClassFeature({sourceId:item.id,featureId:feature.id}),"Recupero Ultraterreno applicato.");
  }
  if (feature.id===BLAZING_REVIVAL) {
    if (!revivalParent(item,META_KEY) || !(classFeatureResourceRemaining(feature)>0)) return null;
    const amount=Math.floor(item.metadata[META_KEY].hpMax/2);
    return classFeatureButton("Rialzati · "+amount+" PF","Sacrifica lo spirito entro 36 m e recupera metà dei PF massimi.",
      ()=>activateClassFeature({sourceId:item.id,featureId:feature.id}),"Recupero Ardente · +"+amount+" PF.");
  }
  if (feature.id===BALANCE) {
    if (bendLuckBlocker(item) || !classFeatureResourceRemaining(feature)) return null;
    return classFeatureButton("Normalizza tiro","Tira un solo d20 prima di conoscere l’esito.",
      async()=>activateClassFeature({sourceId:item.id,featureId:feature.id,targetIds:await classFeatureSelectionTargetIds(feature)}),
      "Ripristino dell’Equilibrio · tira un solo d20.");
  }
  if (feature.id===BEND_LUCK) {
    if (bendLuckBlocker(item) || classFeatureResourceRemaining(feature)<2) return null;
    return classFeatureButton("Modifica tiro","Applica +1d4 o −1d4 al tiro fisico prima dell’esito.",
      ()=>activateClassFeature({sourceId:item.id,featureId:feature.id}),"Piegare la Fortuna · ±1d4.");
  }
  if (feature.id===COSMIC_OMEN) {
    if (!creatureCanReact(item) || !classFeatureResourceRemaining(feature)) return null;
    return classFeatureButton("Reazione · Profezia","Conferma il presagio prima del tiro di una creatura visibile entro 9 m.",
      ()=>activateClassFeature({sourceId:item.id,featureId:feature.id}),"Presagio pari +1d6, dispari −1d6.");
  }
  if (feature.id===DREAM_WALKER) {
    if (classFeatureResourceRemaining(feature)===0) return null;
    const controls=document.createElement("div");
    controls.className="class-feature-special-controls";
    const scry=document.createElement("button");
    scry.type="button";
    scry.disabled=classFeatureMutating;
    scry.textContent="Scrutare";
    scry.addEventListener("click",async()=>{
      if (!item || classFeatureMutating) return;
      await openSpeciesSpell(dreamScrying(feature,"scrying"));
      closeInitiativeCardPopover();
    });
    controls.append(scry,classFeatureButton("Sogno o Cerchio · usa","Conferma il lancio al tavolo dopo il riposo breve.",
      ()=>activateClassFeature({sourceId:item.id,featureId:feature.id}),"Viandante dei Sogni confermato."));
    return controls;
  }
  if (feature.id===FORGE_BLESSING) return forgeControl(feature);
  if (feature.id===GLORIOUS) {
    if (!creatureCanReact(item) || !(classFeatureResourceRemaining(feature)>0)) return null;
    return classFeatureButton("Registra uso al tavolo","Spendi la reazione e un uso di Difesa Gloriosa.",
      ()=>activateClassFeature({sourceId:item.id,featureId:GLORIOUS}),"Difesa Gloriosa registrata.");
  }
  if (feature.id===HUNTER_SENSE) {
    const controls=document.createElement("div"),label=document.createElement("label");
    const shield=document.createElement("input");
    shield.type="checkbox";
    label.append(shield," Protetta dalla divinazione");
    const inspect=document.createElement("button"),warning=document.createElement("small");
    inspect.type="button";
    inspect.disabled=classFeatureMutating;
    inspect.textContent="Conferma creatura visibile · azione";
    let overrideId="";
    inspect.addEventListener("click",async()=>{
      const targetIds=await OBR.player.getSelection().catch(()=>[]);
      if (!inspect.isConnected || classFeatureMutating) return;
      if (targetIds?.length!==1) {
        overrideId="";
        warning.textContent="Seleziona una sola creatura.";
        return;
      }
      const view=hasCapability("spatialQueries") && spatial.canSee(item.id,targetIds[0]);
      if (view?.sees==="no" && overrideId!==targetIds[0]) {
        overrideId=targetIds[0];
        warning.textContent="La mappa non indica visibilità. Conferma di nuovo solo se il Ranger vede la creatura.";
        return;
      }
      void runClassFeatureMutation(()=>activateClassFeature({sourceId:item.id,featureId:feature.id,targetIds,
        visibleTarget:true,protectedTarget:shield.checked}),"Percezione completata.");
    });
    controls.append(label,inspect,warning);
    return controls;
  }
  if (feature.id===PORTAL) return classFeatureButton("Cerca portali",
    "Seleziona i portali planari da confrontare entro 1,5 km. Senza selezione registra solo l’uso.",
    ()=>detectPortal(item.id,OBR,activateClassFeature),"Ricerca completata.");
  // Lot F5-1 of docs/STUDIO_TALENTI.md: a card that gives temporary hit points (Inspiring Leader's speech, the Chef's
  // treat) says so; the command reads the creatures selected on the map.
  const temporaryHp = !!feature?.effectPlan?.temporaryHp;
  const button = classFeatureButton(
    temporaryHp ? "Usa" : "Registra uso",
    temporaryHp ? "Dà i PF temporanei alle creature selezionate (nessuna: il personaggio) e spende l'uso, se ne ha uno"
      : "Consuma soltanto la risorsa; non crea etichette o effetti automatici",
    () => activateClassFeature({ sourceId: item.id, featureId: feature.id }),
    temporaryHp ? `${feature.name}: PF temporanei dati.` : `${feature.name} confermata.`,
  );
  const hint = featureVisualHint(feature?.id);
  if (!hint) return button;
  const controls = document.createElement("div");
  controls.className = "class-feature-special-controls";
  const note = document.createElement("small");
  note.textContent = hint;
  controls.append(note, button);
  return controls;
}

// Reuse the existing element selector for Storm Heart. Other manual clips are cosmetic.
function buildManualVisualControls(feature) {
  const controls = document.createElement("div");
  controls.className = "class-feature-special-controls";
  const hint = featureVisualHint(feature.id);
  if (hint && ![wizard.surge,STORM_HEART,GUARDIAN_SPIRIT,UNICORN_SPIRIT].includes(feature.id)) {
    const note = document.createElement("small");
    note.textContent = hint;
    controls.append(note);
  }
  const elements = featureVisualElements(feature.id);
  const type = elements.length ? document.createElement("select") : null;
  if (type) {
    type.setAttribute("aria-label", "Danno");
    type.append(...elements.map((element) => new Option(damageTypeLabel(element), element)));
    controls.append(type);
  }
  if (feature.id===STORM_HEART) {
    const sourceId=item.id;
    controls.append(classFeatureButton("Applica danni","Applica il danno alle creature selezionate",
      async()=>resolveStormHeart({sourceId,element:type.value,targetIds:await OBR.player.getSelection() || []}),
      "Cuore della Tempesta risolto.",astralState(item).blocked));
    return controls;
  }
  controls.append(classFeatureButton("Mostra animazione", "Solo animazione: non cambia nulla",
    () => showClassFeatureVisual({ sourceId: item.id, featureId: feature.id, ...(type ? { element: type.value } : {}) }), `${feature.name}: animazione mostrata.`));
  return controls;
}

// Clips that last on a creature until the GM ends them (kept: Bastion of Law).
function buildKeptVisualControls(score) {
  const controls = document.createElement("div");
  controls.className = "class-feature-special-controls";
  if (score.kept.self && item?.metadata?.[META_KEY]?.classFeatureState?.resources?.[WARD_HP]) {
    controls.textContent = "Il sigillo segue automaticamente i PF di Interdizione Arcana.";
    return controls;
  }
  const active = item?.metadata?.[score.kept.self ? WIZARD_WARD_META_KEY : FEATURE_KEPT_META_KEY]?.featureId === score.id;
  const actions = score.kept.self
    ? active ? ["hit", "recharge", "end", "dismiss"] : ["raise", "recharge"]
    : active ? ["hit", "end"] : ["raise"];
  const note = document.createElement("small");
  note.textContent = active ? score.kept.after : score.kept.hint;
  controls.append(note, ...actions.map((moment) => classFeatureButton(score.kept[moment], "Solo animazione: non cambia nulla",
    () => keepClassFeatureVisual({ sourceId: item.id, featureId: score.id, moment }), `${score.name}: fatto.`)));
  return controls;
}

function buildUnsettlingWordsControls(feature) {
  const controls = document.createElement("div");
  controls.className = "class-feature-special-controls";
  const pool = CLASS_FEATURE_RESOURCE_POOL_BY_ID.get("bardo-ispirazione-bardica-usi");
  const die = resolveClassFeatureResourceDie(pool, profile?.characterBuild);
  const faces = Number(String(die || "").match(/d(\d+)/iu)?.[1]);
  const remaining = classFeatureResourceRemaining(feature);

  const note = document.createElement("small");
  const blocked=unsettlingBlocker(item,featureTurn);
  note.textContent = blocked || "Seleziona una creatura visibile entro 18 m.";

  const valueLabel = document.createElement("label");
  valueLabel.textContent = `Risultato del dado${die ? ` (${die})` : ""}`;
  const valueInput = document.createElement("input");
  valueInput.type = "number";
  valueInput.min = "1";
  valueInput.step = "1";
  valueInput.inputMode = "numeric";
  valueInput.required = true;
  if (Number.isInteger(faces) && faces > 0) valueInput.max = String(faces);
  valueInput.placeholder = Number.isInteger(faces) && faces > 0 ? `1–${faces}` : "risultato";
  valueInput.title = Number.isInteger(faces) && faces > 0
    ? `Inserisci un intero tra 1 e ${faces}`
    : "Dado di Ispirazione Bardica non disponibile";
  valueLabel.appendChild(valueInput);

  const button = classFeatureButton(
    "Conferma risultato",
    "Consuma un uso di Ispirazione Bardica e crea il promemoria sul bersaglio",
    async () => {
      const targetIds = await classFeatureSelectionTargetIds(feature);
      return activateClassFeature({
        sourceId: item.id,
        featureId: feature.id,
        targetIds,
        value: valueInput.value,
      });
    },
    `${feature.name} registrata.`,
    remaining === 0 || !Number.isInteger(faces) || faces < 1,
  );
  controls.append(note);
  if (!blocked) controls.append(valueLabel, button);
  return controls;
}

function buildTurnCreaturesControls(feature, { legacyTurnUndead = false } = {}) {
  const controls = document.createElement("div");
  controls.className = "class-feature-special-controls";
  const remaining = classFeatureResourceRemaining(feature);

  const note = document.createElement("small");
  note.textContent = turningNote(feature.id,profile) || "Seleziona le creature che hanno fallito il TS Saggezza.";
  if (feature.id===HYPNOTIC_GAZE || feature.id===wizard.command) {
    const command=feature.id===wizard.command;
    note.textContent=command ? commandSave(profile) : gazeSave(profile);
    controls.append(note);
    if (command || !getClassFeatureState(item).instances.some(i=>i.featureId===HYPNOTIC_GAZE)) {
      const expectedTurn=currentInitiativeTurnKey(featureTurn);
      for (const [mode,label] of [["failed","TS fallito"],["passed","TS superato"]]) {
        controls.append(classFeatureButton(label,"Registra il tiro del bersaglio",async()=>{
          const targetIds=await classFeatureSelectionTargetIds(feature);
          return activateClassFeature({sourceId:item.id,featureId:feature.id,targetIds,mode,expectedTurn});
        },command ? (mode==="failed"?"Non morto comandato.":"Ha resistito al comando.") :
          mode==="failed"?"Sguardo attivo.":"Bersaglio immune fino al riposo lungo."));
      }
    }
    return controls;
  }
  if (feature.id===READ_THOUGHTS) {
    note.textContent=thoughtSave(profile);
    controls.append(note);
    if (remaining!==0) for (const [mode,label] of [["failed","TS fallito"],["passed","TS superato"]]) {
      controls.append(classFeatureButton(label,"Consuma un uso di Incanalare Divinità",async()=>{
        const targetIds=await classFeatureSelectionTargetIds(feature);
        return activateClassFeature({sourceId:item.id,featureId:feature.id,targetIds,mode});
      },mode==="failed"?"Lettura del Pensiero attiva.":"Bersaglio immune fino al riposo lungo."));
    }
    return controls;
  }
  if (feature.id===ORDER_DEMAND) note.textContent=orderSave(profile);
  if (feature.id===CHARM_NATURE) note.textContent=natureSave(profile);
  if (feature.id===PERFORMANCE) note.textContent=performanceNote(profile);
  const whisper=[TERROR,SHADOW_LORE].includes(feature.id);
  if (whisper) note.textContent=whisperNote(feature.id,profile);
  if (feature.id===CONQUERING) {
    const dc=paladinSpellDC(profile);
    note.textContent="Creature visibili entro 9 m. TS Saggezza"+(dc?" CD "+dc:"")+". Seleziona solo i fallimenti. Ripetono a fine turno.";
  }

  const failedTargets = classFeatureButton(
    whisper ? "TS fallito" : legacyTurnUndead ? "Marca fallimenti" : "Applica ai fallimenti selezionati",
    `Consuma un uso e applica ${feature.name} ai token selezionati`,
    async () => {
      const targetIds = await classFeatureSelectionTargetIds(feature);
      return activateClassFeature({
        sourceId: item.id,
        featureId: feature.id,
        targetIds,
        mode: "failed-targets",
      });
    },
    `${feature.name} applicata ai fallimenti selezionati.`,
    remaining === 0,
  );
  const noTargets = classFeatureButton(
    whisper ? "TS superato o immune" : legacyTurnUndead ? "Nessun bersaglio da marcare" : "Nessun fallimento",
    `Consuma l'uso di ${feature.name} senza creare etichette`,
    () => activateClassFeature({
      sourceId: item.id,
      featureId: feature.id,
      mode: "no-targets",
    }),
    `Uso di ${feature.name} consumato senza etichette.`,
    remaining === 0,
  );
  if (legacyTurnUndead && getEnabledClassFeatures(profile).some(f=>f.id===DESTROY_UNDEAD)) {
    const scan=document.createElement("button");
    scan.type="button";
    scan.textContent="Verifica fallimenti";
    scan.disabled=classFeatureMutating || remaining===0;
    scan.onclick=async()=>{
      scan.disabled=true;
      controls.replaceChildren(note,scan,noTargets);
      try {
        const {inspectUndead}=await import("./classFeatureRuntime.js");
        const preview=await inspectUndead(item.id,await classFeatureSelectionTargetIds(feature));
        note.textContent=preview.label;
        const inputs=preview.choices.map(choice=>{
          const box=document.createElement("input"),label=document.createElement("label");
          box.type="checkbox";
          label.append(box,choice.label);
          controls.insertBefore(label,scan);
          return [choice.id,box];
        });
        const confirm=classFeatureButton("Conferma esiti","Spendi un uso di Incanalare Divinità",async()=>{
          const values=Object.fromEntries(inputs.map(([key,box])=>[key,box.checked]));
          return activateClassFeature({sourceId:item.id,featureId:feature.id,mode:"failed-targets",
            targetIds:await classFeatureSelectionTargetIds(feature),undead:{preview,values}});
        },"Esiti di Scacciare Non Morti applicati.");
        controls.insertBefore(confirm,scan);
        scan.textContent="Verifica di nuovo";
        noTargets.remove();
      } catch (error) {note.textContent=error.message;}
      finally {scan.disabled=false;}
    };
    controls.append(note,scan,noTargets);
    return controls;
  }
  controls.append(note, failedTargets, noTargets);
  return controls;
}

function buildTurnUndeadControls(feature) {
  return buildTurnCreaturesControls(feature, { legacyTurnUndead: true });
}

function buildUniversalSpeechControls(feature,nightEyes=false) {
  const controls = document.createElement("div");
  controls.className = "class-feature-special-controls";
  const state=getClassFeatureState(item);
  const daily=classFeatureResourceRemaining(feature,state)>0;
  const slots=daily?[]:creationSlots(spellSlotStatus(profile.characterBuild,state.resources),1);
  const slot=document.createElement("select");
  if (slots.length) {
    slot.setAttribute("aria-label","Slot per "+feature.name);
    for (const row of slots) slot.add(new Option(row.label,row.value));
    controls.appendChild(slot);
  }
  const label=nightEyes?"Condividi":"Attiva";
  if (daily || slots.length) controls.appendChild(classFeatureButton(daily?label:label+" · spendi lo slot",
    nightEyes?"Seleziona creature visibili entro 3 m.":"Seleziona le creature entro 18 m.",
    async()=>activateClassFeature({sourceId:item.id,featureId:feature.id,
      targetIds:await classFeatureSelectionTargetIds(feature),...creationPayment(slots,slot.value)}),
    nightEyes?"Scurovisione condivisa.":"Linguaggio Universale attivo."));
  return controls;
}

function buildNightEyesControls(feature) {
  return buildUniversalSpeechControls(feature,true);
}

function buildContagiousInspirationControls(feature, instance) {
  const button=classFeatureButton("Trasmetti",
    "Successo con il dado. Seleziona un’altra creatura che ti senta entro 18 m. Spendi la reazione.",
    async()=>activateClassFeature({sourceId:item.id,featureId:feature.id,renewInstanceId:instance.instanceId,
      targetIds:await classFeatureSelectionTargetIds(feature)}),
    "Ispirazione trasmessa.");
  button.className="class-feature-spent";
  return button;
}

function buildSpellThiefControls(feature) {
  const controls = document.createElement("div");
  controls.className = "class-feature-special-controls class-feature-spell-thief-controls";

  const note = document.createElement("small");
  note.textContent = theftNote(profile);

  const spellLabel = document.createElement("label");
  spellLabel.textContent = "Incantesimo";
  const spellInput = document.createElement("input");
  spellInput.type = "text";
  spellInput.placeholder = "Nome o ID dal catalogo";
  spellInput.setAttribute("list", "quickActionSpellOptions");
  spellInput.autocomplete = "off";
  spellInput.spellcheck = false;
  spellLabel.appendChild(spellInput);

  const modeLabel = document.createElement("label");
  modeLabel.textContent = "Risoluzione";
  const modeSelect = document.createElement("select");
  for (const [value, label] of [
    ["deny", "Solo effetto negato"],
    ["steal", "Incantesimo rubato per 8 ore"],
  ]) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    modeSelect.appendChild(option);
  }
  modeLabel.appendChild(modeSelect);

  const confirmationLabel = document.createElement("label");
  const confirmation = document.createElement("input");
  confirmation.type = "checkbox";
  confirmationLabel.append(confirmation, " Confermo che il Ladro può lanciare questo livello");

  const syncConfirmation = () => {
    confirmationLabel.hidden = modeSelect.value !== "steal";
    confirmation.checked = modeSelect.value !== "steal" ? false : confirmation.checked;
  };
  modeSelect.addEventListener("change", syncConfirmation);
  syncConfirmation();

  const button = classFeatureButton(
    "Conferma reazione",
    "Consuma 1 uso dopo la conferma manuale del trigger e del TS",
    async () => {
      const spell = getSpellDefinition(spellInput.value);
      if (!spell) throw new Error("Seleziona un incantesimo dal catalogo.");
      const targetIds = await classFeatureSelectionTargetIds(feature);
      return activateClassFeature({
        sourceId: item.id,
        featureId: feature.id,
        targetIds,
        spellId: spell.id,
        spellMode: modeSelect.value,
        spellLevelConfirmed: confirmation.checked,
      });
    },
    `${feature.name} registrata.`,
  );
  controls.append(note, spellLabel, modeLabel, confirmationLabel, button);
  return controls;
}

function buildAstralControls(feature,profile,enabled,active) {
  const box = document.createElement("div");
  box.className = "class-feature-special-controls class-feature-lay-on-hands-controls";
  const {die,dc} = monkSummary(profile);
  const formula = "2"+die.slice(1);
  const note = document.createElement("span");
  note.textContent = "TS Des CD "+(dc || "?")+" · scegli fra le creature visibili entro 3 m quelle che hanno fallito.";
  const roll = document.createElement("select");
  roll.setAttribute("aria-label","Danni da forza di "+feature.name);
  roll.add(new Option("Nessun danno",""));
  for (let n=2;n<=2*Number(die.slice(2));n++) roll.add(new Option(formula+" = "+n,String(n)));
  box.append(note,roll);
  const summon = withVisage=>async()=>{
    const failedIds = roll.value ? (await OBR.player.getSelection() || []).filter(id=>id!==item.id) : [];
    if (roll.value && !failedIds.length) throw new Error("Seleziona chi ha fallito il tiro salvezza.");
    await activateClassFeature({sourceId:item.id,featureId:feature.id,withVisage,
      burst:failedIds.length ? {failedIds,roll:Number(roll.value)} : null});
  };
  const duplicate = active.some(a=>a.featureId===feature.id);
  box.append(classFeatureButton(feature.id===ARMS?"Braccia · 1 ki":"Risveglio · 5 ki",
    "Azione bonus · 10 minuti",summon(false),"Sé Astrale evocato.",duplicate));
  if (feature.id===ARMS && enabled.some(f=>f.id===VISAGE) && !active.some(a=>a.featureId===VISAGE))
    box.append(classFeatureButton("Braccia e Volto · 2 ki","In una sola azione bonus",summon(true),
      "Braccia e Volto evocati.",duplicate));
  return box;
}

function buildMercyControls(feature,profile,enabled) {
  const box = document.createElement("div");
  box.className = "class-feature-special-controls class-feature-lay-on-hands-controls";
  const revive = feature.id===ULTIMATE;
  const die = revive ? "4d10" : monkSummary(profile).die;
  const [min,sides] = die.split("d").map(Number);
  const target = document.createElement("span");
  const roll = document.createElement("select");
  roll.setAttribute("aria-label","Dadi di "+feature.name);
  roll.add(new Option(die+" senza Sag",""));
  for (let n=min;n<=min*sides;n++) roll.add(new Option(String(n),String(n)));
  const cleanse = document.createElement("select");
  cleanse.setAttribute("aria-label","Tocco del Medico");
  const within = document.createElement("input");
  within.type = "checkbox";
  let targetId;
  function choose(actor) {
    targetId = actor?.id;
    target.textContent = actor?.name || "Seleziona una creatura a contatto";
    cleanse.replaceChildren(new Option("Solo cura",""));
    if (actor && !revive && enabled.some(f=>f.id===TOUCH)) {
      for (const c of mercyChoices(actor)) {
        const label = [c.condition,c.sourceName,c.effectDetail].filter(Boolean).join(" · ");
        cleanse.add(new Option("Rimuovi "+label,c.id));
      }
    }
    cleanse.hidden = cleanse.length===1;
  }
  choose(revive ? null : item);
  const select = document.createElement("button");
  select.type = "button";
  select.textContent = "Usa selezione";
  select.addEventListener("click",async()=>{
    choose(null);
    const ids = await OBR.player.getSelection().catch(()=>[]);
    if (ids?.length===1) choose((await OBR.scene.items.getItems(ids).catch(()=>[]))[0]);
  });
  box.append(select,target,roll,cleanse);
  if (revive) {
    const confirm = document.createElement("label");
    confirm.append(within," Morta da non più di 24 ore");
    box.append(confirm);
  }
  const action = flurry=>()=>{
    if (!targetId) throw new Error("Scegli una creatura a contatto.");
    return useMercy({featureId:feature.id,sourceId:item.id,targetId,roll:Number(roll.value),flurry,
      withinDay:within.checked,removeId:cleanse.value});
  };
  box.append(classFeatureButton(revive?"Riporta in vita · 5 ki":"Azione · 1 ki","Aggiungi Saggezza al risultato dei dadi",
    action(false),feature.name+" applicata."));
  if (!revive) box.append(classFeatureButton("Sostituisci colpo di Raffica","Paga solo il ki della Raffica, se ancora dovuto",
    action(true),"Colpo sostituito con una cura."));
  return box;
}

function buildLayOnHandsControls(feature, state) {
  const controls = document.createElement("div");
  controls.className = "class-feature-special-controls class-feature-lay-on-hands-controls";
  const remaining = classFeatureResourceRemaining(feature, state);
  const valueLabel = document.createElement("label");
  valueLabel.textContent = "Punti";
  const valueInput = document.createElement("input");
  valueInput.type = "number";
  valueInput.min = "1";
  valueInput.step = "1";
  valueInput.value = remaining === 0 ? "" : "1";
  if (remaining !== null) valueInput.max = String(remaining);
  valueInput.title = remaining === null
    ? "Punti della riserva da spendere"
    : `Massimo ${remaining} punti disponibili`;
  valueLabel.appendChild(valueInput);

  const conditionLabel = document.createElement("label");
  conditionLabel.textContent = "Solo al tavolo";
  const conditionInput = document.createElement("input");
  conditionInput.type = "number";
  conditionInput.min = "1";
  conditionInput.step = "1";
  conditionInput.value = "1";
  if (remaining !== null) conditionInput.max = String(Math.floor(remaining / 5));
  conditionLabel.appendChild(conditionInput);

  const makeButton = (label, title, operation, message) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.title = title;
    button.disabled = classFeatureMutating || remaining === 0;
    button.addEventListener("click", () => void runClassFeatureMutation(operation, message));
    return button;
  };
  const heal = makeButton(
    "Cura",
    "Spendi punti per ripristinare i PF",
    async () => {
      const targetIds = await classFeatureSelectionTargetIds(feature);
      await applyLayOnHands({
        sourceId: item.id,
        featureId: feature.id,
        targetIds,
        value: valueInput.value,
        mode: "heal",
      });
    },
    `${feature.name} usata per curare.`,
  );
  const disease = makeButton(
    "Spendi",
    "Spendi 5 punti per ogni malattia o veleno esterno al tracker",
    async () => {
      const targetIds = await classFeatureSelectionTargetIds(feature);
      await applyLayOnHands({
        sourceId: item.id,
        featureId: feature.id,
        targetIds,
        mode: "disease-poison",
        conditionCount: conditionInput.value,
        cleanseIds: [],
      });
    },
    `${feature.name} usata per malattie/veleni.`,
  );
  const effects=document.createElement("div");
  effects.style.gridColumn="1 / -1";
  const scan=document.createElement("button");
  scan.type="button";
  scan.textContent="Cerca malattie e veleni";
  scan.title="Controlla la creatura selezionata o il Paladino se non c’è una selezione.";
  scan.style.gridColumn="1 / -1";
  scan.disabled=classFeatureMutating || (remaining!==null && remaining<5);
  disease.disabled=scan.disabled;
  scan.onclick=async()=>{
    scan.disabled=true;
    effects.replaceChildren();
    try {
      const ids=await classFeatureSelectionTargetIds(feature);
      if (ids?.length>1) throw new Error("Seleziona una sola creatura.");
      const targetId=ids?.[0] || item.id;
      const [target]=await OBR.scene.items.getItems([targetId]);
      if (!target || target.layer!=="CHARACTER" || target.attachedTo) throw new Error("Seleziona una creatura.");
      const choices=layOnHandsChoices(target);
      effects.append((target.name || "Bersaglio")+" · "+(choices.length?"5 punti per effetto":"nessun effetto registrato"));
      if (!choices.length) return;
      const selected=new Set();
      const remove=makeButton("Rimuovi selezionati","Rimuovi gli effetti e spendi i punti",async()=>{
        const current=await classFeatureSelectionTargetIds(feature);
        if (current?.length>1 || (current?.[0] || item.id)!==targetId) throw new Error("Selezione cambiata. Ripeti la ricerca.");
        await applyLayOnHands({sourceId:item.id,featureId:feature.id,targetIds:[targetId],mode:"disease-poison",
          conditionCount:selected.size,cleanseIds:[...selected]});
      },"Effetti rimossi.");
      remove.disabled=true;
      for (const c of choices) {
        const label=document.createElement("label"),check=document.createElement("input");
        label.style.display="flex";
        check.type="checkbox";
        check.style.width="auto";
        check.onchange=()=>{
          if (check.checked) selected.add(c.id); else selected.delete(c.id);
          const cost=selected.size*5;
          remove.disabled=!cost || (remaining!==null && cost>remaining);
          remove.textContent="Rimuovi selezionati · "+cost+" punti";
        };
        label.append(check,[c.condition || "Malattia",c.sourceName,c.effectDetail].filter(Boolean).join(" · "));
        effects.append(label);
      }
      effects.append(remove);
    } catch (error) {effects.textContent=error.message;}
    finally {scan.disabled=false;}
  };
  controls.append(valueLabel, heal, conditionLabel, disease, scan, effects);
  return controls;
}

function buildPurifyingTouchControls(feature) {
  const controls = document.createElement("div");
  controls.className = "class-feature-special-controls";
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Rimuovi incantesimo";
  button.title = "Seleziona un bersaglio e scegli un suo incantesimo attivo";
  button.disabled = classFeatureMutating;
  button.addEventListener("click", () => void runClassFeatureMutation(
    async () => {
      const targetIds = await classFeatureSelectionTargetIds(feature);
      const selected = await choosePurifyingSpell(targetIds);
      await purifyClassFeatureSpell({ sourceId: item.id, featureId: feature.id, ...selected });
    },
    `${feature.name} applicato.`,
  ));
  controls.appendChild(button);
  return controls;
}

function buildAdditionalSpellsSummary({ subclass, entries }) {
  const box = document.createElement("div");
  box.className = "class-feature-additional-spells";
  const title = document.createElement("strong");
  const origin=subclass?.classId==="stregone";
  title.textContent = origin ? "Incantesimi · "+subclass.name : "Incantesimi del " + (subclass?.name || "sottoclasse");
  const note = document.createElement("small");
  note.textContent = origin ? "Non contano nel limite degli incantesimi conosciuti." : "Sempre preparati; non contano nel limite degli incantesimi preparati.";
  box.append(title, note);
  const list = document.createElement("ul");
  list.className = "class-feature-additional-spells-list";
  const byLevel = new Map();
  for (const entry of entries) {
    const spells = byLevel.get(entry.level) || [];
    const definition = getSpellDefinition(entry.name);
    spells.push(definition?.catalogLabel || entry.name);
    byLevel.set(entry.level, spells);
  }
  for (const [level, spells] of byLevel) {
    const row = document.createElement("li");
    row.className = "class-feature-additional-spell-row";
    const levelLabel = document.createElement("strong");
    levelLabel.className = "class-feature-additional-spell-level";
    levelLabel.textContent = `Livello ${level}`;
    const names = document.createElement("span");
    names.className = "class-feature-additional-spell-names";
    names.textContent = spells.join(", ");
    row.append(levelLabel, names);
    list.appendChild(row);
  }
  box.appendChild(list);
  return box;
}

function renderClassFeatures() {
  if (!profile || !item) return;
  const enabled = getEnabledClassFeatures(profile);
  const orderedEnabled = orderClassFeaturesByParent(enabled.filter(sheetFeatureOption));
  const state = getClassFeatureState(item);
  const active = activeClassFeatureInstances(state, currentRoundValue);

  const monk = monkSummary(profile, state);
  $("monkStats").hidden = !monk;
  $("monkStats").textContent = monk ? [
    "Arti Marziali " + monk.die,
    ...(monk.maximum ? ["Ki " + monk.current + "/" + monk.maximum, "CD del ki " + (monk.dc ?? "—")] : []),
  ].join(" · ") : "";
  const buildSummary = $("classBuildSummary");
  const speciesLabel = speciesDisplayName(profile?.[SPECIES_FIELD]);
  const giftLabel = supernaturalGiftDisplayName(profile?.[SUPERNATURAL_GIFT_FIELD]);
  const buildLabels = [...(speciesLabel ? [speciesLabel] : []), ...(giftLabel ? [giftLabel] : []), ...classFeatureBuildLabel(profile.characterBuild)];
  // The feats follow, one badge each: "Robusto", "Adepto Elementale · fuoco".
  const featLabels = sanitizeFeats(profile?.[FEATS_FIELD]).map(featDisplayName).filter(Boolean);
  buildSummary.replaceChildren(...(
    buildLabels.length || featLabels.length
      ? [...buildLabels.map((text) => [text, false]), ...featLabels.map((text) => [text, true])].map(([text, isFeat]) => {
        const badge = document.createElement("span");
        badge.className = isFeat ? "class-build-badge feat" : "class-build-badge";
        badge.textContent = text;
        return badge;
      })
      : [classFeatureEmpty("Nessuna classe configurata.")]
  ));
  const currentMeta=item?.metadata?.[META_KEY];
  const tasks=$("classFeatureTasks");
  tasks.replaceChildren();
  const initiative=initiativeCheck(profile,enabled);
  if (isGM) for (const pill of getConditionInstances(currentMeta?.conditions || {})) {
    if (pill.effectId!==ETHEREAL_RETURN || pill.active===false) continue;
    const hint=document.createElement("span");
    hint.className="class-feature-special-controls";
    hint.textContent="Rientro etereo · sposta il Ranger nello spazio libero più vicino. ";
    hint.append(classFeatureButton("Conferma rientro","Applica 2 danni da forza per piede di spostamento",
      ()=>resolveEtherealReturn(item.id,pill.id),"Rientro etereo risolto."));
    tasks.append(hint);
  }
  if (bolstered(getConditionInstances(currentMeta?.conditions || {}))) {
    const row=document.createElement("span");
    row.className="class-feature-special-controls";
    row.textContent="Magia Corroborante · prova o iniziativa ";
    const total=document.createElement("input");
    const roll=document.createElement("input");
    const output=document.createElement("output");
    total.type=roll.type="number";
    total.placeholder="Totale";
    total.setAttribute("aria-label","Prova prima del d3");
    roll.placeholder="d3";
    roll.setAttribute("aria-label","Magia Corroborante · 1d3 alla prova");
    roll.min="1";
    roll.max="3";
    for (const input of [total,roll]) {
      input.style.width=input===total?"6em":"4em";
      input.addEventListener("input",()=>{
        const result=bolsteredTotal(total.value,roll.value);
        output.textContent=result===null?"":" = "+result;
      });
    }
    row.append(total," + ",roll,output);
    tasks.append(row);
  }

  const resources = classFeatureResourceEntries(
    state,
    enabled,
    CLASS_FEATURE_RESOURCE_POOL_BY_ID,
    profile.characterBuild,
    profile?.abilityModifiers,
  );
  $("classFeatureResources").replaceChildren(...(
    resources.length
      ? resources.map(buildClassFeatureResourceRow)
      : [classFeatureEmpty("Nessuna risorsa da tracciare.")]
  ));
  const restActions = $("classFeatureRestActions");
  restActions.hidden = !isGM || (!resources.length && !currentMeta?.rageSaveDC);
  restActions.replaceChildren(...(restActions.hidden ? [] : buildRestActions("classFeatureRunStatus").childNodes));

  $("classFeatureActive").replaceChildren(...(
    active.length
      ? active.map((instance) => {
        const feature = CLASS_FEATURE_BY_ID.get(instance.featureId);
        const row = document.createElement("div");
        row.className = "class-feature-active-row";
        if ([RANGER_COMPANION,PRIMAL_BEAST].includes(feature?.id)) row.dataset.companionId=feature.id;
        const theme = classFeatureTheme(feature);
        row.style.setProperty("--feature-accent", theme.accent);
        row.style.setProperty("--feature-background", `${theme.background}26`);
        const copy = document.createElement("div");
        copy.className = "class-feature-active-copy";
        const name = document.createElement("strong");
        name.textContent = feature
          ? classFeatureInstanceDisplayName(feature, instance)
          : instance.featureId;
        const detail = document.createElement("small");
        const remaining = classFeatureRemainingRounds(instance, currentRoundValue);
        const targetCount = instance.targetIds.filter((id) => id !== item.id).length;
        const projection = classFeatureEffectProjection(
          feature,
          instance.choiceId,
          profile?.characterBuild,
        );
        const bardicInspirationDie = (
          feature?.id === BARDIC_INSPIRATION_FEATURE_ID
          || projection.conditionEffectId === BARDIC_INSPIRATION_FEATURE_ID
        )
          ? resources.find((entry) => entry.pool.id === "bardo-ispirazione-bardica-usi")?.die
          : null;
        const targeting = classFeatureTargeting(feature, profile?.characterBuild);
        const isAuraToggle = targeting.mode === "aura"
          && feature?.trackingMode !== "instant";
        const parentFeatureId = classFeatureDurationParentFeatureId(feature);
        const parentFeature = parentFeatureId
          ? CLASS_FEATURE_BY_ID.get(parentFeatureId)
          : null;
        const durationTiming = classFeatureDurationTiming(feature);
        const durationLabel = feature?.id===INTERVENTION ? "Termina dopo sette giorni di gioco" : bardicInspirationDie
          ? `Dado concesso: ${bardicInspirationDie}`
          : durationTiming === "next-turn"
          ? feature?.id === UNSETTLING_WORDS_FEATURE_ID
            ? "fino all'inizio del prossimo turno"
            : "fino al prossimo turno"
          : durationTiming === "next-turn-end"
            ? "fino al termine del prossimo turno"
          : durationTiming === "turn-end"
            ? "fino alla fine del turno corrente"
          : durationTiming === "target-turn-end"
            ? "fino alla fine del turno del bersaglio"
          : parentFeature && feature?.id!==SPREAD
            ? `fino al termine di ${parentFeature.name || parentFeatureId}`
          : remaining === null
            ? "durata manuale"
            : remaining > CLASS_FEATURE_MAX_VISIBLE_DURATION_ROUNDS
              ? "durata estesa"
              : `${remaining} round rimanenti`;
        detail.textContent = [
          durationLabel,
          targeting.mode === "aura"
            ? `aura ${targeting.rangeMeters ? `${targeting.rangeMeters} m` : "attiva"}`
            : "",
          targetCount ? `${targetCount} bersaglio${targetCount === 1 ? "" : "i"}` : "",
        ].filter(Boolean).join(" · ");
        copy.append(name, detail);
        const unsettlingValue = feature?.id === UNSETTLING_WORDS_FEATURE_ID
          ? String(instance.choiceId || "").match(/^value-(\d+)$/u)?.[1]
          : "";
        const manualDetail = unsettlingValue
          ? `Il bersaglio sottrae ${unsettlingValue} al prossimo tiro salvezza; tiro e risultato restano manuali.`
          : feature?.id === "warlock-suppliche-occulte-sguardo-delle-due-menti"
            ? "Per mantenere il contatto sullo stesso piano usa un’azione nel tuo turno. Usa Rinnova prima della scadenza."
          : feature?.id === "warlock-suppliche-occulte-tutt-uno-con-le-ombre"
            ? "Termina lo stato se ti muovi o usi un’azione o reazione. Le azioni di turno e gli attacchi in console lo terminano automaticamente."
          : projection.targetEffect?.detail || "";
        if (manualDetail) {
          const manual = document.createElement("small");
          manual.className = "class-feature-manual";
          manual.textContent = `Manuale al tavolo: ${manualDetail}`;
          copy.appendChild(manual);
        }
        row.appendChild(copy);
        if (feature?.id === "barbaro-ira") {
          const note = document.createElement("small");
          note.className = "class-feature-manual";
          note.textContent = [
            enabled.some(f=>f.id==="barbaro-ira-persistente")
              ? "Ira Persistente · l’inattività non la interrompe. Dura al massimo 10 round."
              : "A fine turno verifica attacchi contro nemici o danni subiti dal turno precedente.",
            "Termina se perdi i sensi. Non puoi lanciare incantesimi né concentrarti.",
            enabled.some(f=>f.id===POUNCE) && "Balzo Istintivo · fino a metà velocità solo entrando in Ira. Il contatore include il movimento.",
            profile.barbarianEquipment === "heavy" && "Armatura pesante · niente benefici base dell’Ira.",
          ].filter(Boolean).join(" ");
          copy.append(note);
          if (isGM) row.append(classFeatureButton("Fine Ira · bonus","Termina volontariamente nel tuo turno",
            ()=>deactivateClassFeature(item.id,instance.instanceId,{voluntary:true}),"Ira terminata."));
        }
        if (isGM && feature?.id===PSYCHIC_WHISPERS) {
          const check=document.createElement("button"),result=document.createElement("small");
          check.type="button";check.textContent="Verifica collegamenti";
          check.addEventListener("click",async()=>{
            check.disabled=true;
            try {
              const [items,dpi,scale]=await Promise.all([OBR.scene.items.getItems([instance.sourceId,...instance.targetIds]),
                OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);
              if (result.isConnected) result.textContent=whisperPartners(instance,items,reactionDistanceFunction({dpi,scale})).join(" · ");
            } catch { result.textContent="Verifica le distanze al tavolo."; }
            finally { check.disabled=false; }
          });
          copy.append(check,result);
        }
        if (isGM && feature?.id===DUPLICITY && !astralState(item).blocked &&
            Object.values(currentMeta?.[ID+"/concentration"] || {}).some(i=>i.instanceId===instance.instanceId)) {
          const move=monkBonusPlan(item,featureTurn,MOVE_COPY);
          const sourceId=item.id;
          if (move?.next && !move.reason) row.append(classFeatureButton("Muovi · bonus",
            "Sposta sulla mappa le copie fino a 9 m ciascuna in spazi visibili entro 36 m da te.",
            ()=>moveDuplicate(sourceId,instance.instanceId,move.next.turnKey),"Azione bonus usata."));
        }
        if (isGM && feature?.id===CHARM_NATURE && enabled.some(f=>f.id===NATURE_MASTER)
          && !astralState(item).blocked && !silenced(getConditionInstances(currentMeta?.conditions || {}))) {
          const order=monkBonusPlan(item,featureTurn,NATURE_MASTER);
          if (order?.next && !order.reason) row.append(classFeatureButton("Ordina · bonus",
            "Indica al tavolo gli ordini per le creature affascinate.",
            ()=>commandNature(item.id,order.next.turnKey),"Ordine impartito."));
        }
        if (isGM && feature?.id===READ_THOUGHTS && canSuggest(item,featureTurn)) {
          const focus=visionFocus(currentMeta?.[ID+"/concentration"]);
          const sourceId=item.id;
          row.append(classFeatureButton("Suggestione · azione","Bersaglio visibile entro 9 m che ti sente e comprende. Senza slot.",
            async()=>{
              if (focus && await askValue({title:"Suggestione",subject:"Termini la concentrazione attuale.",action:"Lancia"})===null)
                throw {cancelled:true};
              return deactivateClassFeature(sourceId,instance.instanceId,{suggestion:{focus}});
            },"Suggestione in concentrazione."));
        }
        if (isGM && feature?.id===ETHEREAL)
          row.append(classFeatureButton("Rientra · azione","Termina la forma prima della fine del turno",
            ()=>deactivateClassFeature(item.id,instance.instanceId,{voluntary:true}),"Passo Etereo terminato."));
        if (isGM && feature?.id===FIRE_SPIRIT && !astralState(item).blocked) {
          const conditions=getConditionInstances(item.metadata?.[META_KEY]?.conditions || {});
          const order=wildfireOrderPlan(item,featureTurn,instance.instanceId);
          if (order && !hasEffectiveCondition(conditions,"Incapacitato") &&
              conditions.some(c=>c.active!==false && c.parentEffectId===instance.instanceId && c.mechanics?.wildfireId))
            row.append(classFeatureButton("Ordina · bonus","Lo spirito può compiere un’azione diversa da Schivata nel suo turno.",
              ()=>commandWildfire(item.id,instance.instanceId,order.turnKey),"Ordine impartito."));
        }
        if (isGM && feature?.id===ANIMATE_ITEM) danceControls(copy,instance);
        if (isGM && feature?.id===ANIMATE_ITEM && !astralState(item).blocked) {
          const order=dancingOrderPlan(item,featureTurn);
          if (order) row.append(classFeatureButton(order.included?"Ordina · Ispirazione":"Ordina · bonus",
            "L’oggetto può effettuare un’azione diversa da Schivata nel suo turno.",
            ()=>commandDancingItem(item.id,instance.instanceId,order.next.turnKey,order.included),"Ordine impartito."));
        }
        if (isGM && feature?.id===WHISPER_MANTLE)
          row.append(classFeatureButton("Termina · bonus","Termina il travestimento nel tuo turno",
            ()=>deactivateClassFeature(item.id,instance.instanceId,{voluntary:true}),"Travestimento terminato."));
        if (isGM && feature?.id===MANIFEST_MIND && !monkBonusPlan(item,featureTurn,MANIFEST_MIND)?.reason && !astralState(item).blocked)
          row.append(classFeatureButton("Congeda","Azione bonus",
            ()=>deactivateClassFeature(item.id,instance.instanceId,{voluntary:true}),"Mente congedata."));
        if (isGM && wildForm(feature?.id))
          row.append(classFeatureButton("Ritorna · bonus","Riprendi la forma normale nel tuo turno",
            ()=>deactivateClassFeature(item.id,instance.instanceId,{voluntary:true}),"Forma normale ripristinata."));
        if (isGM && feature?.id===SPREAD && !astralState(item).blocked && !monkBonusPlan(item,featureTurn,SPREAD)?.reason)
          row.append(classFeatureButton("Congeda · bonus","Termina Diffusione di Spore",
            ()=>deactivateClassFeature(item.id,instance.instanceId,{voluntary:true}),"Diffusione di Spore terminata."));
        if (isGM && [UMBRAL_FORM,DRAGON_WINGS,DIVINE_WINGS].includes(feature?.id) && !astralState(item).blocked && !monkBonusPlan(item,featureTurn,feature.id)?.reason)
          row.append(classFeatureButton(feature.id===UMBRAL_FORM?"Torna alla forma normale":"Ripiega le ali","Azione bonus nel tuo turno",
            ()=>deactivateClassFeature(item.id,instance.instanceId,{voluntary:true}),feature.id===UMBRAL_FORM?"Forma terminata.":"Ali congedate."));
        if (isGM && feature?.id===GHOST_WALK)
          row.append(classFeatureButton("Fine Cammino · bonus","Termina la forma nel tuo turno",
            ()=>deactivateClassFeature(item.id,instance.instanceId,{voluntary:true}),"Cammino Fantasma terminato."));
        if (isGM && feature?.id===STORM_AURA) copy.append(stormPulseControl(item.id,instance,classFeatureButton));
        if (feature?.id===WILD_SURGE && instance.choiceId==="4") {
          const weapons=wildWeapons(profile);
          const weapon=weapons.find(a=>a.id===instance.wildWeaponId);
          const detail=document.createElement("small");
          detail.textContent=weapon ? weapon.label+" · forza, leggera, lancio 6/18 m. Torna in mano a fine turno."
            : instance.wildWeaponId ? "Arma non più in scheda." : "Scegli l’arma impugnata tra gli attacchi in scheda.";
          copy.append(detail);
          if (isGM && !instance.wildWeaponId) for (const w of weapons)
            copy.append(classFeatureButton("Infondi · "+w.label,"Conferma di impugnare quest’arma",
              ()=>infuseWildWeapon({sourceId:item.id,instanceId:instance.instanceId,weaponId:w.id}),"Arma infusa."));
        }
        if (isGM && feature?.id===WILD_SURGE && ["1","8"].includes(instance.choiceId)
          && !(instance.choiceId==="1" && instance.wildResolved))
          copy.append(wildSaveControl(item.id,instance,classFeatureButton));
        if (isGM && (feature?.id===RANGER_COMPANION || feature?.id===PRIMAL_BEAST)) copy.append(companionOrders(item,instance,enabled));
        if (isGM && feature?.id===PRIMAL_BEAST) copy.append(primalRevivalControls(item,instance));
        if (isGM && [DIVINE_SENSE,GRAVE_EYES].includes(feature?.id)) {
          const grave=feature.id===GRAVE_EYES;
          const scan=document.createElement("button"),report=document.createElement("small");
          report.setAttribute("role","status");
          scan.type="button";
          scan.textContent=grave?"Cerca non morti · 18 m":"Cerca presenze · 18 m";
          scan.onclick=async()=>{
            scan.disabled=true;
            try {
              const lines=await divineSenseReport(item.id,instance.instanceId,grave);
              report.textContent=grave ? graveReportText(lines) : (lines.length?"Caselle dal Paladino · "+lines.join(" / "):"Nessuna presenza registrata")+
                ". Escludi le creature dietro copertura totale. Verifica tipi mancanti, oggetti e luoghi al tavolo.";
            } catch (error) {report.textContent=error.message;}
            finally {scan.disabled=false;}
          };
          copy.append(scan,report);
        }
        if (isGM && feature?.id===PRIMEVAL) {
          const region=document.createElement("select"),scan=document.createElement("button"),report=document.createElement("small");
          report.setAttribute("role","status");
          region.setAttribute("aria-label","Terreno della Consapevolezza Primordiale");
          region.add(new Option("Normale · 1,5 km",""));
          for (const id of rangerTrainingView(profile,enabled).terrains) region.add(new Option(terrains[id]+" · 9 km",id));
          scan.type="button";
          scan.textContent="Cerca presenze";
          region.onchange=()=>{report.textContent="";};
          scan.onclick=async()=>{
            scan.disabled=region.disabled=true;
            try {
              const types=await primevalReport(item.id,region.value);
              report.textContent=(types.join(", ") || "Nessun tipo rilevato")+". Verifica i tipi mancanti e le creature fuori mappa.";
            } catch (error) {report.textContent=error.message;}
            finally {scan.disabled=region.disabled=false;}
          };
          copy.append(region,scan,report);
        }
        if (isGM && feature?.id===AWARENESS) {
          const scan=document.createElement("button");
          const report=document.createElement("small");
          report.setAttribute("role","status");
          scan.type="button";
          scan.textContent="Cerca magie · 18 m";
          scan.addEventListener("click",async()=>{
            scan.disabled=true;
            try {
              const lines=await magicSchoolsNearby(item.id);
              report.textContent=lines.join(" · ") || "Nessun incantesimo registrato in portata.";
            } catch (error) { report.textContent=error.message; }
            finally { scan.disabled=false; }
          });
          copy.append(scan,report);
        }
        if (isGM && feature?.id===HYPNOTIC_GAZE && canMaintainGaze(item,featureTurn,instance)) {
          const expectedTurn=currentInitiativeTurnKey(featureTurn);
          row.append(classFeatureButton("Mantieni","Usa l’azione sullo stesso bersaglio senza ripetere il TS.",
            ()=>activateClassFeature({sourceId:item.id,featureId:feature.id,renewInstanceId:instance.instanceId,expectedTurn}),
            "Sguardo mantenuto fino alla fine del prossimo turno."));
        }
        if (isGM && feature?.id===PRESENCE) {
          row.append(classFeatureButton("Rinnova","Usa l’azione per prolungare la paura senza un nuovo tiro.",
            ()=>activateClassFeature({sourceId:item.id,featureId:PRESENCE,renewInstanceId:instance.instanceId,presenceSave:"renew"}),
            "Paura rinnovata."));
        }
        if (isGM && feature?.id === "warlock-suppliche-occulte-sguardo-delle-due-menti") {
          row.append(classFeatureButton("Rinnova", "Conferma l’azione e la permanenza sullo stesso piano.",
            () => activateClassFeature({sourceId:item.id,featureId:feature.id,renewInstanceId:instance.instanceId}),
            "Sguardo rinnovato fino alla fine del prossimo turno."));
        }
        const spentLabel = KEPT_DIE_SPENT_LABELS[feature?.id];
        if (isGM && spentLabel) {
          const spent = document.createElement("button");
          spent.type = "button";
          spent.className = "class-feature-spent";
          spent.textContent = spentLabel;
          spent.disabled = classFeatureMutating;
          let moteRequest=null;
          if (feature.id===BARDIC_INSPIRATION_FEATURE_ID && enabled.some(f=>f.id===MOTE)) {
            const controls=document.createElement("div");
            controls.className="class-feature-special-controls";
            const mode=selectControl([["","Solo dado"],["save","TS · PF temporanei"],["attack","Attacco · tuono"]]);
            mode.setAttribute("aria-label","Granello di Potenziale");
            const roll=document.createElement("input");
            roll.type="number";roll.min="1";roll.placeholder=bardicInspirationDie;
            roll.setAttribute("aria-label","Risultato del dado");
            roll.style.width="62px";
            const note=document.createElement("small");
            const refresh=()=>{
              roll.hidden=!mode.value;
              note.hidden=mode.value!=="attack";
              note.textContent="TS Costituzione CD "+(bardSpellDC(profile)??"da verificare")+". Seleziona i fallimenti tra il bersaglio e le creature visibili scelte entro 1,5 m da lui.";
              spent.textContent=mode.value?"Applica":"Dado speso";
            };
            mode.addEventListener("change",refresh);refresh();
            controls.append(mode,roll,note);copy.appendChild(controls);
            moteRequest=async()=>mode.value ? {mode:mode.value,roll:Number(roll.value),
              targetIds:mode.value==="attack"?await OBR.player.getSelection():[]} : null;
          }
          spent.addEventListener("click", () => void runClassFeatureMutation(
            async () => spendBardicInspirationDie(item.id, instance.instanceId,{mote:await moteRequest?.()}),
            `${spentLabel}.`,
          ));
          row.appendChild(spent);
          const transfer=enabled.find(f=>f.id===CONTAGIOUS_INSPIRATION_FEATURE_ID);
          if (transfer && [BARDIC_INSPIRATION_FEATURE_ID,transfer.id].includes(feature.id)) {
            void OBR.scene.items.getItems(instance.targetIds).then(([target])=>{
              if (detail.isConnected && target?.name) detail.textContent=durationLabel+" · "+target.name;
            }).catch(()=>{});
            if (creatureCanReact(item) && classFeatureResourceRemaining(transfer,state)>0) {
              const transmit=buildContagiousInspirationControls(transfer,instance);
              transmit.dataset.transmit=instance.instanceId;
              row.appendChild(transmit);
            }
          }
          if (feature.id===BARDIC_INSPIRATION_FEATURE_ID && enabled.some(f=>f.id===COMBAT_INSPIRATION) && featureTurn?.order?.length) {
            spent.title="Dado usato per il d20 o i danni di un’arma";
            const bardId=item.id;
            const armor=classFeatureButton("+ CA","Spendi il dado e la reazione del destinatario prima dell’esito dell’attacco.",
              ()=>spendBardicInspirationDie(bardId,instance.instanceId,{combatArmor:true}),"Dado e reazione spesi.");
            armor.className="class-feature-spent";
            armor.hidden=true;
            row.appendChild(armor);
            void OBR.scene.items.getItems(instance.targetIds).then(([target])=>{
              if (!armor.isConnected || !target) return;
              if (target.name) detail.textContent=durationLabel+" · "+target.name;
              if (creatureCanReact(target)) armor.hidden=false;
            }).catch(()=>{});
          }
        }
        if (isGM) {
          const end = document.createElement("button");
          end.type = "button";
          end.className = "class-feature-end";
          setIconContent(end, "close.svg");
          end.title = feature?.id===PRIMAL_BEAST?"Congeda la bestia e rimuovi il token evocato":[ETHEREAL,CORONA].includes(feature?.id)?"Rimuovi come GM senza usare l’azione":[GHOST_WALK,SPREAD,UMBRAL_FORM,DRAGON_WINGS,DIVINE_WINGS,MANIFEST_MIND].includes(feature?.id) || wildForm(feature?.id)?"Rimuovi come GM senza usare il bonus":`Termina ${feature?.name || "capacità"}`;
          end.setAttribute("aria-label", end.title);
          end.disabled = classFeatureMutating;
          end.addEventListener("click", () => void runClassFeatureMutation(
            () => deactivateClassFeature(item.id, instance.instanceId),
            `${feature?.name || "Capacità"} terminata.`,
          ));
          row.appendChild(end);
        }
        return row;
      })
      : [classFeatureEmpty("Nessuna capacità attiva.")]
  ));

  if (isGM && currentMeta?.wildSpirit) {
    const panel=$("classFeatureActive");
    if (!active.length) panel.replaceChildren();
    const spirit=currentMeta.wildSpirit;
    panel.append(spirit.targets ? wildSpiritControl(item.id,spirit,classFeatureButton) :
      classFeatureButton("Spirito · scoppio a fine turno","Conferma la fine del turno se giochi fuori iniziativa",
        ()=>burstPlacedFeature(item.id),"Verifica i TS su Destrezza."));
  }

  $("classFeatureList").replaceChildren(...(
    orderedEnabled.length
      ? orderedEnabled.map((feature) => {
        const card = document.createElement("article");
        card.className = "class-feature-card";
        card.dataset.featureId=feature.id;
        const theme = classFeatureTheme(feature);
        const runtimeSupport = classFeatureRuntimeSupport(feature);
        const referenceOnly = classFeatureIsReferenceOnly(feature);
        const targeting = classFeatureTargeting(feature, profile?.characterBuild);
        const isAuraToggle = targeting.mode === "aura"
          && feature.trackingMode !== "instant";
        const parentFeatureId = classFeatureParentFeatureId(feature);
        const parentFeature = parentFeatureId
          ? CLASS_FEATURE_BY_ID.get(parentFeatureId)
          : null;
        if (parentFeature) {
          card.classList.add("class-feature-subfeature");
          card.dataset.parentFeatureId = parentFeature.id;
        }
        if (referenceOnly) card.classList.add("class-feature-reference-only");
        else if (!runtimeSupport.ready) card.classList.add("class-feature-not-automated");
        card.style.setProperty("--feature-accent", theme.accent);
        card.style.setProperty("--feature-background", `${theme.background}26`);
        const head = document.createElement("div");
        head.className = "class-feature-head";
        const copy = document.createElement("div");
        copy.className = "class-feature-copy";
        const name = document.createElement("strong");
        const displayName = classFeatureDisplayNameWithParent(feature);
        const element=feature.id===AFFINITY && draconicElement(enabled.map(f=>f.id));
        const resistance=element && classFeatureChoiceOptions(feature).find(o=>o.id===element)?.label;
        name.textContent = resistance ? displayName+" · "+resistance : displayName;
        const meta = document.createElement("span");
        meta.className = "class-feature-meta";
        meta.textContent = classFeatureMetaText(feature);
        copy.append(name, meta);
        if (isGM && feature.id===RANGER_COMPANION) {
          const saved=item.metadata?.[META_KEY]?.rangerCompanion;
          if (saved?.key) {
            const bond=document.createElement("small");
            bond.textContent="Compagno · "+saved.name+(active.some(i=>i.featureId===feature.id)
              ? "" : ". Se non è collegato, seleziona il suo token e attiva il legame.");
            copy.append(bond);
          }
        }
        const revisedNote=revisedFeatureNote(feature);
        const coverage = phbCoverage(feature) || monkExpansionCoverage(feature)
          || fighterExpansionCoverage(feature) || barbarianExpansionCoverage(feature) || rogueExpansionCoverage(feature) || rangerExpansionCoverage(feature);
        const intervention = [PROTECT, INVEST, REBUKE].includes(invocationRuleId(feature));
        // Keep rule text and the short operational hint in one place. Only live state belongs in the heading.
        const automaticOath = {
          [LEGEND]:"Per 1 minuto hai vantaggio alle prove di Carisma. Una volta nel tuo turno puoi trasformare un mancato con arma in un colpo. Puoi usare la reazione per ripetere un TS fallito e devi tenere il nuovo esito.",
          [ALACRITY]:"Velocità a piedi +3 m. Con l’aura attiva, anche gli alleati che iniziano il turno nell’area ottengono il beneficio fino a fine turno, salvo tua incapacità.",
          [ATHLETE]:"Per 10 minuti hai vantaggio in Atletica e Acrobazia, raddoppi i pesi che puoi muovere e salti 3 m in più spendendo il normale movimento.",
          [GLORIOUS]:"Contro un colpo su di te o su una creatura visibile entro 3 m, aggiungi Carisma alla CA, minimo +1. Se il colpo manca puoi attaccare con un’arma in portata."
        }[feature.id] || {
          "inspiring-smite":"In Attacchi, dopo i danni di Punizione Divina, distribuisci 2d8 + livello da Paladino PF temporanei entro 9 m. Costa l’azione bonus e un uso di Incanalare Divinità.",
          emissary:"Resistenza ai danni delle altre creature. Chi ti colpisce subisce metà dei danni ricevuti come danni radiosi. Se attacchi, lanci un incantesimo su una creatura o le infliggi altri danni, perdi entrambi i benefici verso di lei fino al riposo lungo.",
          "protective-spirit":"A fine turno, sotto metà dei PF e senza incapacità, recuperi 1d6 + metà del livello da Paladino.",
          guardian:"Quando una creatura nell’aura subisce danni, scegli la reazione per prendere i danni al suo posto.",
          "hit-retaliation":"Quando subisci un colpo senza essere incapacitato, l’attaccante subisce danni psichici pari al tuo modificatore di Carisma, minimo 1."
        }[runtimeSupport.adapter];
        const guidance = revisedNote || coverage?.notes || automaticOath;
        if (intervention || feature.id===RELENTLESS_RAGE_FEATURE_ID) {
          const status = document.createElement("small");
          status.className = "class-feature-runtime-status";
          status.textContent = intervention ? "Intervento del GM sulla creatura selezionata" : "CD attuale "+rageSaveDC(item);
          copy.appendChild(status);
        }
        head.appendChild(copy);
        let featureControls = null;
        const appendFeatureControl = (control) => {
          if (!control) return;
          if (!featureControls) {
            featureControls = document.createElement("div");
            featureControls.className = "class-feature-controls";
          }
          featureControls.appendChild(control);
        };
        if (isGM && feature.id===UA_AWARE) appendFeatureControl(awarenessPanel(item.id,revisedAwarenessReport));
        if (feature.id==="ranger-revised-esploratore-nato") appendFeatureControl(explorerInitiative(profile,enabled));
        if (initiative && ["barbaro-istinto-ferino","ladro-esploratore-maestro-di-imboscate",
          "ladro-spadaccino-audacia-del-fanfarone","ranger-cacciatore-delle-tenebre-imboscata-terrificante",
          "mago-magia-della-guerra-ingegno-tattico","ranger-revised-esploratore-nato","talento-allerta",
          "specie-harengon-grilletto-della-lepre"].includes(feature.id) && initiative.modifier!==null) {
          meta.textContent+=" · Iniziativa "+signedText(initiative.modifier)+(initiative.advantage?" con vantaggio":"");
        }
        if (feature.id.endsWith("-aspetto-della-bestia-orso")) {
          const note=document.createElement("small");
          note.textContent=totemAspectNotes(profile,[feature]).join(" ");
          copy.append(note);
        }
        if (isGM && feature.id==="ranger-revised-nascondersi-in-piena-vista" && revisedPerception(item,0)) {
          const row=document.createElement("label"),input=document.createElement("input"),result=document.createElement("output");
          row.className="class-feature-special-controls";
          input.type="number";
          input.placeholder="Totale";
          row.append("Percezione (−10) ",input,result);
          input.oninput=()=>{
            const check=revisedPerception(item,input.valueAsNumber);
            result.textContent=check ? " Percezione "+check.adjusted+" contro Furtività "+check.stealth : "";
          };
          appendFeatureControl(row);
        }
        const pactId = invocationRuleId(feature);
        if (isGM && feature.id===ANIMAL) {
          const prior=active.find(i=>i.featureId===ANIMAL);
          appendFeatureControl(animalEditor(item,profile,prior,OBR,classFeatureButton,config=>prior
            ? syncRangerCompanion(item.id,undefined,{instanceId:prior.instanceId,config})
            : activateClassFeature({sourceId:item.id,featureId:ANIMAL,animalConfig:config})));
        } else if (isGM && feature.id===UNSTABLE) {
          const prior=active.find(i=>i.featureId===WILD_SURGE);
          if (!prior) {
            const note=document.createElement("small");
            note.textContent="Richiede un Impeto in Ira.";
            appendFeatureControl(note);
          } else {
            const ids=enabled.map(f=>f.id);
            const select=classFeatureChoiceControl(CLASS_FEATURE_BY_ID.get(WILD_SURGE),{
              enabledFeatureIds:ids,label:"Nuovo esito dell’Impeto"});
            const dice=ids.includes(CONTROLLED) ? wildDiceControl(select) : null;
            appendFeatureControl(select);
            if (dice) appendFeatureControl(dice.root);
            for (const [trigger,label] of [["damage","Dopo un danno"],["failed","Dopo un TS fallito"]]) {
              appendFeatureControl(classFeatureButton(label,"Usa la reazione e sostituisci l’Impeto attuale",async()=>{
                const choiceId=select.value;
                if (!choiceId) throw new Error("Indica il nuovo esito dell’Impeto.");
                const value=choiceId==="1" ? (await promptAutoChoiceDieValues({[WILD_SURGE]:choiceId},[item.id]))[WILD_SURGE] : null;
                return useClassFeatureReaction({sourceId:item.id,featureId:UNSTABLE,instanceId:prior.instanceId,
                  choiceId,trigger,value,wildDice:dice?.values()});
              },"Reazione usata · Impeto sostituito."));
            }
          }
        } else if (isGM && intervention) {
          const damage = document.createElement("input");
          const meters = document.createElement("select");
          if (pactId === INVEST) {
            damage.type = "number";
            damage.min = "1";
            damage.placeholder = "Danno prima della resistenza";
            damage.setAttribute("aria-label", damage.placeholder);
            appendFeatureControl(damage);
          }
          if (pactId === REBUKE) {
            meters.setAttribute("aria-label", "Spinta dal portatore");
            for (const [label,m] of [["Spinta manuale o nessuna",0],["Spingi di 1,5 m",1.5],["Spingi di 3 m",3]]) {
              meters.add(new Option(label,String(m)));
            }
            appendFeatureControl(meters);
          }
          const [label,hint] = pactId === PROTECT
            ? ["Firmatario vivo a 0 PF · Porta a 1 PF","Conferma l’innesco selezionando solo il firmatario collegato."]
            : pactId === INVEST
              ? ["Reazione · Applica metà danno al famiglio","Seleziona il famiglio prima di registrare il danno. Non cumulare resistenze."]
              : ["Reazione · Punisci chi ha colpito il portatore","Seleziona l’attaccante. Conferma visibilità e percorso libero per la spinta."];
          appendFeatureControl(classFeatureButton(label,hint,
            () => resolvePactIntervention({sourceId:item.id,featureId:pactId,damage:Number(damage.value),meters:Number(meters.value)}),
            feature.name + " · risolto."));
        }
        if (isGM && (feature.sourceFeatureId || feature.id)===UNARMED_STYLE) {
          const die=document.createElement("select");
          die.setAttribute("aria-label","Dado della presa");
          die.add(new Option("1d4",""));
          for(let n=1;n<=4;n++) die.add(new Option(String(n),String(n)));
          appendFeatureControl(die);
          appendFeatureControl(classFeatureButton("Danno della presa","Seleziona una creatura afferrata da te a inizio turno.",
            ()=>unarmedGrapple({sourceId:item.id,value:Number(die.value)}),"Presa applicata."));
        }
        if (isGM && (feature.id===KNOW || feature.id===MANIPULATOR)) {
          const choices=feature.id===KNOW?comparisons:mentalComparisons;
          const keys=Object.keys(choices).slice(0,2).map((key,i)=>{
            const select=document.createElement("select");
            select.setAttribute("aria-label","Aspetto da confrontare "+(i+1));
            for (const [value,name] of Object.entries(choices)) select.add(new Option(name,value));
            select.value=key;
            appendFeatureControl(select);
            return select;
          });
          const button=document.createElement("button"), result=document.createElement("small");
          button.type="button";
          button.textContent="Dopo 1 minuto · confronta";
          button.onclick=async()=>{
            const source=item;
            try {
              const ids=(await OBR.player.getSelection() || []).filter(id=>id!==source.id);
              if (ids.length!==1) throw new Error("Seleziona un’altra creatura.");
              const [target]=await OBR.scene.items.getItems(ids);
              if (target?.layer!=="CHARACTER" || target.attachedTo) throw new Error("Seleziona una creatura.");
              result.textContent=compareEnemy(source.metadata[META_KEY],target.metadata?.[META_KEY] || {},keys.map(s=>s.value),choices).join(" · ");
            } catch (error) {result.textContent=error.message;}
          };
          appendFeatureControl(button);
          appendFeatureControl(result);
        }
        if (isGM && feature.id===BULWARK) {
          const int=abilityModifier(profile.abilityModifiers,"int");
          const note=document.createElement("small");
          note.textContent=int===null?"Per proteggere più creature inserisci il modificatore di Intelligenza."
            :"Bersagli entro 9 m, massimo "+Math.max(1,int)+". Senza selezione proteggi te stesso.";
          appendFeatureControl(note);
        }
        if (feature.id===SOUL_POWER) {
          const note=document.createElement("small");
          note.textContent="Dado di Energia Psionica del Ladro · d"+soulDie(profile);
          appendFeatureControl(note);
        }
        if (isGM && [POWER,SOUL_POWER].includes(feature.id)) {
          appendFeatureControl(classFeatureButton("Recupera un dado · bonus","Una volta per riposo breve o lungo",
            ()=>usePsiPower(item.id,feature.id),"Recuperato un dado psionico."));
        }
        if (isGM && feature.id===MIND && stillnessChoices(item).length) {
          appendFeatureControl(classFeatureButton("Inizio turno · spendi un dado","Termina tutti gli effetti di fascino e paura",
            ()=>usePsiPower(item.id,MIND),"Terminati fascino e paura."));
        }
        if (isGM && feature.id===PRIMAL_CHAMPION && primalMaximum(currentMeta)) {
          const maximum=primalMaximum(currentMeta);
          appendFeatureControl(classFeatureButton("PF massimi "+currentMeta.hpMax+" → "+maximum,
            "Applica il bonus di Costituzione al massimo. I PF attuali restano invariati.",
            ()=>applyPrimalMaximum(item.id,maximum),"Massimo aggiornato."));
        }
        if (isGM && feature.id===RELENTLESS_RAGE_FEATURE_ID &&
            rageSavePending(currentMeta,currentMeta?.conditions?.instances ?? currentMeta?.conditions)) {
          const dc=rageSaveDC(item);
          for (const [choice,label,message] of [["passed","TS superato · 1 PF","Resta a 1 PF."],
            ["failed","TS fallito","Ira terminata a 0 PF."],["decline","Rinuncia","Ira terminata senza aumentare la CD."]])
            appendFeatureControl(classFeatureButton(label,"Ira Implacabile · TS Cos CD "+dc,
              ()=>resolveRelentlessRage(item.id,choice,dc),choice!=="passed" && beyondDeath(currentMeta)
                ? "Ira Imperitura · resti cosciente a 0 PF." : message));
        }
        if (isGM && feature.id===SUPERIOR_INSPIRATION && superiorInspiration(item)) {
          appendFeatureControl(classFeatureButton("Ho tirato iniziativa · +1 uso","Solo a riserva vuota",
            ()=>regainSuperiority(item.id,SUPERIOR_INSPIRATION),"Recuperato un uso di Ispirazione Bardica."));
        }
        if (isGM && feature.id===TIRELESS) {
          appendFeatureControl(classFeatureButton("Ho tirato iniziativa · +1 Spirito Combattivo","Solo a riserva vuota",
            ()=>regainSuperiority(item.id,TIRELESS),"Recuperato un uso di Spirito Combattivo.",!relentlessOperation(item,TIRELESS)));
        }
        if (isGM && feature.id===EVER_READY) {
          appendFeatureControl(classFeatureButton("Ho tirato iniziativa · +1 Tiro Arcano","Solo a riserva vuota",
            ()=>regainSuperiority(item.id,EVER_READY),"Recuperato un Tiro Arcano.",!relentlessOperation(item,EVER_READY)));
        }
        if (isGM && feature.id===RELENTLESS) {
          appendFeatureControl(classFeatureButton("Ho tirato iniziativa · +1 dado","Solo a riserva vuota",
            ()=>regainSuperiority(item.id),"Recuperato un dado di superiorità.",!relentlessOperation(item)));
        }
        if (isGM && feature.id === STILLNESS) {
          for (const [index,c] of stillnessChoices(item).entries()) {
            const origin = [c.spellName,c.sourceName].filter(Boolean).join(" · ");
            appendFeatureControl(classFeatureButton("Termina " + (c.condition || c.name) + " · " + (index+1)
              + (origin ? " · " + origin : ""), c.effectDetail || "Azione",
              () => resolveMonkPrivilege(item.id,feature.id,c.id),"Mente Lucida · effetto terminato."));
          }
        }
        if (isGM && (feature.id === PERFECT || feature.id === DIAMOND)) {
          const regain = feature.id === PERFECT;
          appendFeatureControl(classFeatureButton(regain ? "Ho tirato iniziativa · +4 ki" : "Ripeti il TS fallito · 1 ki",
            regain ? "Solo a riserva vuota" : "Usa il secondo risultato",
            () => resolveMonkPrivilege(item.id,feature.id),regain ? "Recuperati 4 ki." : "Speso 1 ki. Usa il nuovo esito.",
            !monkHighLevelOperation(item,feature.id)));
        }
        if (isGM && feature.id === EMPTY_BODY) {
          appendFeatureControl(buildSpeciesSpellControls(monkSpellFeature(feature,"astral-projection"),state));
        }
        if (feature.id===BODY) {
          const note = document.createElement("small");
          note.textContent = astralState(item).body ? "Corpo disponibile · Deviare Energia e Braccia Potenziate."
            : "Evoca Braccia e Volto oppure il Sé Astrale Risvegliato.";
          appendFeatureControl(note);
        }
        if (isGM && feature.id === SHIELD) {
          const off = sunShieldOff(item);
          appendFeatureControl(classFeatureButton(off?"Riaccendi · bonus":"Spegni · bonus",
            "Luce intensa 9 m e fioca per altri 9 m. Reazione dopo un colpo in mischia.",
            () => toggleSunShield(item.id),off?"Scudo Solare acceso.":"Scudo Solare spento."));
        }
        if (isGM && feature.id === BURST) appendFeatureControl(buildBreathControls(feature));
        if (isGM && feature.id === BOLT) {
          const button = document.createElement("button");
          button.type = "button";
          button.textContent = "Dardo · 9 m";
          button.addEventListener("click", async () => {
            await openPcAttackPopover(item.id,BOLT);
            closeInitiativeCardPopover();
          });
          appendFeatureControl(button);
        }
        if (feature.id===BEYOND) {
          const note=document.createElement("small");
          note.textContent=beyondDeath(currentMeta) && currentMeta.hp===0 && currentMeta.deathSaves?.failures>=3
            ? "Tre fallimenti · recupera PF prima della fine dell’Ira o morirai."
            : "In Ira resti cosciente a 0 PF. Tira i TS contro morte. Dopo tre fallimenti devi recuperare PF prima della fine dell’Ira.";
          appendFeatureControl(note);
        }
        if (feature.id===ZEALOUS) {
          const note=document.createElement("small");
          note.textContent="Azione bonus · seleziona fino a dieci altre creature che ti sentono entro 18 m.";
          appendFeatureControl(note);
        }
        if (feature.id===VIGILANT) {
          if (isGM && featureTurn?.order?.length && creatureCanReact(item)) {
            const roll=document.createElement("input");
            roll.type="number";roll.min="2";roll.max="16";roll.placeholder="Somma dei 2d8";
            roll.setAttribute("aria-label",roll.placeholder);
            appendFeatureControl(roll);
            appendFeatureControl(classFeatureButton("TS superato · reazione","Seleziona la creatura che ha imposto il TS.",async()=>{
              const targets=await OBR.player.getSelection();
              if (targets?.length!==1) throw new Error("Seleziona solo la creatura che ha imposto il TS.");
              return vigilantRebuke(item.id,targets[0],roll.valueAsNumber);
            },"Punizione Solerte · reazione usata."));
          }
        } else if (feature.id===FANATIC) {
          if (isGM) appendFeatureControl(classFeatureButton("Ritira TS fallito","Una volta per Ira. Devi usare il nuovo risultato.",
            ()=>activateClassFeature({sourceId:item.id,featureId:FANATIC}),"Ritira il TS e usa il nuovo risultato.",!fanaticAvailable(currentMeta)));
        } else if (feature.id===DIVINE_FURY || feature.id===WARRIOR_GODS) {
          const note=document.createElement("small");
          note.textContent=feature.id===DIVINE_FURY ? "In Ira, primo colpo con arma nel tuo turno. Scegli il tipo in Statistiche."
            : "Chi ti riporta in vita senza altri effetti non spende componenti materiali. Esclusa la non morte.";
          appendFeatureControl(note);
        } else if (feature.id===STORM_FURY) {
          const choice=stormEnvironment(enabled);
          const note=document.createElement("small");
          note.textContent="Configura l’ambiente dell’Aura Tempestosa.";
          appendFeatureControl(note);
          if (choice) {
            const {trigger,check,effect}=stormFuryRule(profile,choice);
            const frost=choice==="tundra";
            note.textContent=trigger+" · "+check+" · "+effect+". Seleziona un bersaglio entro 3 m senza copertura totale."
              +(frost?" Deve essere visibile. Nessuna reazione.":" Usa la reazione solo se non hai già risolto l’avviso.");
            if (isGM) for (const [save,label] of [["failed","TS fallito"],["passed","TS superato"]])
              appendFeatureControl(classFeatureButton(label+(frost?"":" · reazione"),note.textContent,async()=>{
                const targets=await OBR.player.getSelection();
                if (targets?.length!==1) throw new Error("Seleziona un solo bersaglio nell’aura.");
                return resolveStormFury(item.id,targets[0],choice,save);
              },"Tempesta Furibonda · "+label));
          }
        } else if (feature.id===STORM_SOUL) {
          const choice=stormEnvironment(enabled);
          const note=document.createElement("small");
          note.textContent=stormSoulNotes[choice] || "Scegli l’ambiente dell’Aura Tempestosa nella scheda.";
          appendFeatureControl(note);
          if (isGM && ["deserto","tundra"].includes(choice)) {
            const frost=choice==="tundra";
            appendFeatureControl(classFeatureButton(frost?"Congela acqua · azione":"Incendia oggetto · azione",note.textContent,
              ()=>useStormSoul(item.id,choice),frost?"Ghiaccio per 10 round.":"Oggetto incendiato."));
          }
        } else if (feature.id===SOUL) {
          const choice=getConditionInstances(currentMeta.conditions || {}).find(c=>c.effectId===SOUL);
          if (choice) {
            const note=document.createElement("small");
            note.textContent=choice.condition+" · "+choice.effectDetail;
            appendFeatureControl(note);
          }
          if (isGM && choice?.condition===soulName("jump")) {
            const total=document.createElement("input");
            total.type="number";total.min="0";total.max="99";total.placeholder="Totale Atletica";
            appendFeatureControl(total);
            appendFeatureControl(classFeatureButton("Estendi salto","Indica la prova completa di Forza (Atletica).",
              ()=>bestialAdaptation(item.id,"jump",total.valueAsNumber),"Metri aggiuntivi sulla condizione di salto."));
          }
          if (isGM) for (const [mode,[label,hint]] of Object.entries(ADAPTATIONS))
            appendFeatureControl(classFeatureButton("Dopo il riposo · "+label,hint,
              ()=>bestialAdaptation(item.id,mode),hint,choice?.condition===soulName(mode)));
        } else if (isGM && [PSYCHIC_WHISPERS,VEIL].includes(feature.id)) {
          const whispers=feature.id===PSYCHIC_WHISPERS;
          const spent=state.resources?.[feature.id+"-usi"]?.current===0;
          const empty=state.resources?.[SOUL_DICE]?.current===0;
          const die=document.createElement("select"),note=document.createElement("small");
          if (whispers) {
            die.setAttribute("aria-label","Durata dei Sussurri Psichici");
            die.add(new Option("Tira 1d"+soulDie(profile),""));
            for (let n=1;n<=soulDie(profile);n++) die.add(new Option(n===1?"1 ora":n+" ore",String(n)));
            appendFeatureControl(die);
          }
          note.textContent=whispers?"Seleziona fino a "+proficiencyBonusForLevel(totalCharacterLevel(profile.characterBuild))+
            " creature visibili. Per comunicare servono una lingua e una distanza entro 1,5 km.":
            "Invisibile per un’ora. Termina quando infliggi danni o imponi un tiro salvezza.";
          appendFeatureControl(note);
          const unavailable=(whispers || spent) && empty;
          const blocked=unavailable || (!whispers && active.some(i=>i.featureId===VEIL));
          appendFeatureControl(classFeatureButton(unavailable?"Nessun dado disponibile":spent?"Azione · spendi un dado":"Azione · primo uso gratuito",
            feature.name,()=>activateClassFeature({sourceId:item.id,featureId:feature.id,value:die.value}),
            feature.name+" · attivazione registrata.",blocked));
        } else if (isGM && (feature.id===FERAL || feature.id===UA_FERAL)) {
          const scan=document.createElement("button"),report=document.createElement("small");
          report.setAttribute("role","status");
          scan.type="button";
          scan.textContent="Localizza invisibili · 9 m";
          scan.onclick=async()=>{
            const sourceId=item.id;
            scan.disabled=true;
            try {
              const [items,dpi,scale,{readAbsoluteElevation}]=await Promise.all([OBR.scene.items.getItems(),
                OBR.scene.grid.getDpi(),OBR.scene.grid.getScale(),import("./distance3d.js")]);
              if (!report.isConnected || item?.id!==sourceId) return;
              const source=items.find(i=>i.id===sourceId);
              if (!source?.position || !(dpi>0 && scale?.parsed?.multiplier>0)) throw new Error("Verifica posizione e scala.");
              const positions=invisibleLocations(source,items,reactionDistanceFunction({dpi,scale}),dpi,readAbsoluteElevation);
              report.textContent=positions.length?"Caselle dal Ranger · "+positions.join(" / "):"Nessuna posizione rilevata. Verifica vista e udito.";
            } catch (error) {report.textContent=error.message;}
            finally {scan.disabled=false;}
          };
          appendFeatureControl(scan);
          appendFeatureControl(report);
        } else if (feature.id===wizard.stone || (feature.id===TRANSMUTER_STONE && stoneBlocker(item.metadata[META_KEY],item.id,false))) {
          let blocked=stoneBlocker(item.metadata[META_KEY],item.id,feature.id===wizard.stone);
          if (!blocked) {
            try { classActionTurn(item,featureTurn,feature.id); } catch(error) { blocked=error.message; }
            if (astralState(item).blocked) blocked="Sei incapacitato.";
          }
          if (blocked && feature.id===TRANSMUTER_STONE) appendFeatureControl(Object.assign(document.createElement("small"),{textContent:blocked}));
          if (isGM && !blocked) {
            const select=classFeatureChoiceControl(feature);
            select.setAttribute("aria-label","Beneficio della pietra");
            select.add(new Option("Scegli beneficio…",""),0);
            select.value="";
            const note=document.createElement("small");
            const expectedTurn=currentInitiativeTurnKey(featureTurn);
            const consume=classFeatureButton("Consuma pietra","Consuma la Pietra del Trasmutatore",
              ()=>activateClassFeature({sourceId:item.id,featureId:feature.id,choiceId:select.value,expectedTurn}),"Pietra consumata.");
            const refresh=()=>{
              note.textContent=transmutations.find(o=>o.id===select.value)?.note || "";
              note.hidden=!note.textContent;
              consume.disabled=classFeatureMutating || !select.value;
            };
            select.addEventListener("change",refresh);
            refresh();
            appendFeatureControl(select);
            appendFeatureControl(consume);
            appendFeatureControl(note);
          }
        } else if (isGM && (feature.id===CREATE_ITEM || feature.id===ANIMATE_ITEM)) {
          const animate=feature.id===ANIMATE_ITEM;
          const label=animate?"Anima":"Crea";
          const daily=classFeatureResourceRemaining(feature,state)>0;
          const slots=daily?[]:creationSlots(spellSlotStatus(profile.characterBuild,state.resources),creationMinimum(feature.id));
          const slot=document.createElement("select");
          if (slots.length) {
            slot.setAttribute("aria-label","Slot per "+feature.name);
            for (const row of slots) slot.add(new Option(row.label,row.value));
            appendFeatureControl(slot);
          }
          if (daily || slots.length) appendFeatureControl(classFeatureButton(daily?label:label+" · spendi lo slot",
            animate?"Seleziona un oggetto non magico entro 9 m, al massimo Grande, non indossato né trasportato.":
              "Crea entro 3 m. La durata dipende dal bonus di competenza.",
            ()=>activateClassFeature({sourceId:item.id,featureId:feature.id,...creationPayment(slots,slot.value)}),
            "Creazione attiva."));
        } else if (isGM && feature.id===PRIMEVAL) {
          const slot=document.createElement("select");
          slot.setAttribute("aria-label","Slot per Consapevolezza Primordiale");
          for (const row of spellSlotStatus(profile.characterBuild,state.resources)) {
            if (!row.pact && row.current>0) slot.add(new Option("Slot "+row.level+"° · "+row.level+" min · "+row.current+" disponibili",String(row.level)));
          }
          const running=active.some(i=>i.featureId===PRIMEVAL);
          if (!running && slot.length) appendFeatureControl(slot);
          appendFeatureControl(classFeatureButton(running?"Già attiva":slot.length?"Attiva":"Nessuno slot disponibile",
            "In Attive puoi controllare le presenze sulla mappa.",
            ()=>activateClassFeature({sourceId:item.id,featureId:PRIMEVAL,slotLevel:Number(slot.value)}),
            "Consapevolezza Primordiale attiva.",running || !slot.length));
        } else if (isGM && feature.id===MAJESTY) {
          appendFeatureControl(classFeatureButton("Comando","Scegli l’ordine nella console.",
            ()=>openPcAttackConsoleOnEntry(item.id,"feature::"+feature.id),"Scegli l’ordine nella console."));
        } else if (isGM && feature.id===BALM) {
          appendFeatureControl(classFeatureButton("Muovi e cura","Scegli le cure lungo il percorso in Attacchi.",
            ()=>openPcAttackConsoleOnEntry(item.id,"feature::"+feature.id),"Scegli i destinatari nella console.",
            classFeatureResourceRemaining(feature)===0));
        } else if (feature.id===CAVALCADE) {
          const offer=cavalcadeOffer(item.metadata[META_KEY]);
          meta.textContent+=" ·\u00a0"+offer.label.replaceAll(" ","\u00a0");
          let ready=isGM && offer.available && !astralState(item).blocked;
          try { if (ready) classActionTurn(item,featureTurn,CAVALCADE); } catch { ready=false; }
          if (ready) appendFeatureControl(classFeatureButton("Scegli il cubo","Apri la Cavalleria in Attacchi.",
            ()=>openPcAttackConsoleOnEntry(item.id,"feature::"+feature.id),"Scegli il cubo in Attacchi."));
        } else if (feature.id===TRANCE) {
          const offer=tranceOffer(item.metadata[META_KEY]);
          if (!active.some(i=>i.featureId===TRANCE)) {
            meta.textContent+=" ·\u00a0"+offer.label.replaceAll(" ","\u00a0");
            if (isGM && offer.available && !astralState(item).blocked && !monkBonusPlan(item,featureTurn,TRANCE)?.reason)
              appendFeatureControl(classFeatureButton("Entra in trance","Entra in trance per un minuto.",
                ()=>activateClassFeature({sourceId:item.id,featureId:TRANCE,requireInactive:true,
                  resourceValues:{expectedPoints:offer.points}}),"Trance attiva."));
          }
        } else if (feature.id===BASTION) {
          const choices=bastionOptions(classFeatureResourceRemaining(feature));
          let ready=isGM && choices.length && !astralState(item).blocked;
          try { if (ready) classActionTurn(item,featureTurn,BASTION); } catch { ready=false; }
          if (ready) {
            const dice=document.createElement("select");
            dice.setAttribute("aria-label","Dadi del Bastione e costo in punti stregoneria");
            for (const choice of choices) dice.add(new Option(choice.label,choice.value));
            const controls=document.createElement("div");
            controls.className="class-feature-special-controls";
            controls.append(dice,classFeatureButton("Proteggi","Proteggi la creatura selezionata o te stesso.",
              async()=>activateClassFeature({sourceId:item.id,featureId:BASTION,value:Number(dice.value),
                targetIds:await classFeatureSelectionTargetIds(feature)}),"Protezione attiva."));
            appendFeatureControl(controls);
          }
        } else if (feature.id===REVELATION) {
          const points=classFeatureResourceRemaining(feature);
          if (isGM && points>0 && !active.some(i=>i.featureId===REVELATION) && !astralState(item).blocked &&
              !monkBonusPlan(item,featureTurn,REVELATION)?.reason) {
            const boxes=revelationBenefits.map(benefit=>{
              const label=document.createElement("label"),box=document.createElement("input");
              box.type="checkbox";
              box.value=benefit.id;
              label.className="feature-benefit";
              label.title=benefit.detail;
              label.append(box,benefit.label);
              appendFeatureControl(label);
              return box;
            });
            const selected=()=>boxes.filter(box=>box.checked).map(box=>box.value);
            const button=classFeatureButton("Trasformati","Attiva i benefici scelti per 10 minuti.",
              ()=>activateClassFeature({sourceId:item.id,featureId:REVELATION,choiceId:selected().join("+")}),
              "Rivelazione della Carne attiva.",true);
            const refresh=()=>{
              const count=selected().length;
              button.disabled=classFeatureMutating || !count || count>points;
              for (const box of boxes) box.disabled=classFeatureMutating || (!box.checked && count>=points);
            };
            for (const box of boxes) box.addEventListener("change",refresh);
            appendFeatureControl(button);
          }
        } else if (feature.id===wizard.shroud) {
          const expectedTrigger=shroudTrigger(item.metadata?.[META_KEY],currentInitiativeTurnKey(featureTurn));
          const sourceId=item.id;
          if (isGM && expectedTrigger) appendFeatureControl(classFeatureButton("Applica danni",
            "Seleziona da una a tre creature entro 18 m.",async()=>resolveDeflectingShroud({
              sourceId,expectedTrigger,targetIds:await OBR.player.getSelection() || []}),"Sudario di Deviazione risolto."));
        } else if (feature.id===wizard.surge) {
          const sourceId=item.id,expectedTurn=currentInitiativeTurnKey(featureTurn);
          const offer=powerSurgeOffer(item.metadata?.[META_KEY],expectedTurn);
          if (isGM && offer) appendFeatureControl(classFeatureButton("Usa impulso",
            "Seleziona il bersaglio danneggiato dal tuo incantesimo da Mago. Aggiungi "+offer.damage+" danni da forza.",
            async()=>spendPowerSurge({sourceId,expectedTurn,targetIds:await OBR.player.getSelection() || []}),
            "Impulso di Potere risolto."));
        } else if (feature.id===STORM_HEART) {
          // These triggers use contextual controls, never a generic activation.
        } else if (feature.id===TRANSPOSITION || feature.id===IMPLOSION || feature.id===HIDDEN_PATHS || feature.id===SHADOW_WALK || feature.id===TEMPEST_FLIGHT) {
          // The map picker below handles these moves.
        } else if (feature.id===FAITHFUL_SUMMONS && !faithfulTrigger(item)) {
          // The onset and its involuntary nature are confirmed at the table.
        } else if (feature.id===GUARDIAN_SPIRIT) {
          // The end-of-turn heal follows the summon linked by the Shepherd.
        } else if (isGM && feature.id===THRALLS) {
          appendFeatureControl(classFeatureButton("Collega servitori","Seleziona i non morti appena creati con un incantesimo di Negromanzia.",
            ()=>markWizardThralls(item.id),"Servitori collegati."));
        } else if (isGM && feature.id===DURABLE_SUMMONS) {
          appendFeatureControl(classFeatureButton("Proteggi evocazioni","Assegna i PF temporanei alle creature selezionate sulla mappa.",
            ()=>protectWizardSummons(item.id),"PF temporanei assegnati."));
        } else if (isGM && feature.id===MIGHTY_SUMMONER) {
          appendFeatureControl(classFeatureButton("Collega evocazioni","Applica il beneficio alle creature selezionate sulla mappa.",
            ()=>markShepherdSummons(item.id),"Evocazioni collegate al Pastore."));
        } else if (isGM && feature.id===SUMMER_BALM) {
          appendFeatureControl(classFeatureButton("Cura","Scegli un alleato e indica i dadi in Attacchi.",
            ()=>openPcAttackConsoleOnEntry(item.id,"feature::"+feature.id),"Scegli un alleato nella console.",
            classFeatureResourceRemaining(feature)===0 || !!monkBonusPlan(item,featureTurn,SUMMER_BALM)?.reason));
        } else if (isGM && feature.id===PRESERVE_LIFE) {
          appendFeatureControl(classFeatureButton("Distribuisci PF","Scegli le cure in Attacchi.",
            ()=>openPcAttackConsoleOnEntry(item.id,"feature::"+feature.id),"Scegli i destinatari nella console.",
            classFeatureResourceRemaining(feature)===0));
        } else if (isGM && feature.id===MANTLE) {
          appendFeatureControl(classFeatureButton("Concedi PF temporanei","Apri il Manto in Attacchi per scegliere i destinatari.",
            ()=>openPcAttackConsoleOnEntry(item.id,"feature::"+feature.id),"Scegli chi si muove nella console."));
        } else if (isGM && rogueContest(feature.id)) {
          appendFeatureControl(classFeatureButton("Confronta nella console", "Seleziona un bersaglio e inserisci i due totali.",
            ()=>openPcAttackConsoleOnEntry(item.id,"feature::"+feature.id),feature.name+" · inserisci i totali nella console."));
        } else if (isGM && feature.id===PSI_TELEPORT) {
          const die=document.createElement("select"),button=document.createElement("button");
          const empty=state.resources?.[SOUL_DICE]?.current===0;
          die.setAttribute("aria-label","Dado del Teletrasporto Psichico");
          die.add(new Option("Tira 1d"+soulDie(profile),""));
          for (let n=1;n<=soulDie(profile);n++) die.add(new Option(n+" · fino a "+(3*n)+" m",String(n)));
          die.disabled=classFeatureMutating || empty;
          button.type="button";
          button.textContent=empty?"Nessun dado disponibile":"Bonus · Teletrasporto Psichico";
          button.title="Scegli una casella libera che puoi vedere. Il teletrasporto costa un dado.";
          button.disabled=true;
          die.addEventListener("change",()=>{button.disabled=classFeatureMutating || empty || !die.value;});
          button.addEventListener("click",async()=>{
            const sourceId=item.id,value=Number(die.value);
            if (!value || classFeatureMutating || empty) return;
            const ruleId=speciesTeleportRuleId({speciesTeleport:psychicDestination(profile,value)});
            const position=await pickFeatureCell(sourceId,ruleId);
            if (position) await runClassFeatureMutation(()=>activateClassFeature({sourceId,featureId:PSI_TELEPORT,position,value}),
              "Teletrasporto Psichico eseguito.");
          });
          appendFeatureControl(die);
          appendFeatureControl(button);
        } else if (isGM && (feature.id===GUIDED || feature.id===REND)) {
          const note=document.createElement("small");
          note.textContent=feature.id===GUIDED?"In Attacchi, dopo un mancato con la Lama Psichica, indica il totale e il dado di correzione.":
            "In Attacchi, con il Furtivo di una Lama Psichica, scegli il TS Saggezza. Dopo il primo uso costa tre dadi.";
          appendFeatureControl(note);
        } else if (isGM && feature.id===STROKE) {
          if (strokeAvailable(item)) appendFeatureControl(classFeatureButton("Usa 20 sul dado",
            "Sostituisci il d20 di una prova fallita e spendi un uso di Colpo di Fortuna.",
            ()=>activateClassFeature({sourceId:item.id,featureId:STROKE}),"Colpo di Fortuna · d20 sostituito con 20."));
        } else if (isGM && feature.id===KNACK) {
          if (state.resources?.[SOUL_DICE]?.current!==0)
            appendFeatureControl(knackControls(profile,(psiCheck,total)=>classFeatureButton("Spendi un dado",
              "Conferma la riuscita della prova e spendi un dado psionico.",
              ()=>activateClassFeature({sourceId:item.id,featureId:KNACK,psiCheck}),"Abilità Psicorinforzata · totale "+total+".")));
        } else if (isGM && feature.id===WHISPER_MANTLE) {
          if (state.resources?.[shadowPool.id]?.current!==0 && creatureCanReact(item))
            appendFeatureControl(classFeatureButton("Cattura ombra · reazione","Conferma la morte di un umanoide entro 9 m.",
              ()=>activateClassFeature({sourceId:item.id,featureId:WHISPER_MANTLE,mode:"capture"}),"Ombra catturata."));
          if (shadowCount(item) && !active.some(i=>i.featureId===WHISPER_MANTLE))
            appendFeatureControl(classFeatureButton("Usa ombra · azione","Assumi l’aspetto dell’umanoide.",
              ()=>activateClassFeature({sourceId:item.id,featureId:WHISPER_MANTLE,mode:"use"}),"Travestimento attivo."));
        } else if (isGM && feature.id===GHOST_WALK) {
          const spent=state?.resources?.[ghostPool.id]?.current===0;
          const tokens=soulTrinkets(item.metadata?.[META_KEY]);
          const select=document.createElement("select");
          select.setAttribute("aria-label","Pegno da distruggere per Cammino Fantasma");
          if (spent && tokens.length) {
            select.add(new Option("Scegli un pegno da distruggere",""));
            for (const token of tokens) select.add(new Option(token.spirit+(token.carried?"":" · distante"),token.id));
            appendFeatureControl(select);
          }
          const walking=active.some(i=>i.featureId===GHOST_WALK);
          const title=walking?"Cammino già attivo":spent?"Distruggi un pegno o completa un riposo lungo.":"Un uso per riposo lungo.";
          appendFeatureControl(classFeatureButton(walking?"Cammino attivo":spent?"Bonus · Distruggi e attiva":"Bonus · Attiva Cammino",title,
            ()=>activateClassFeature({sourceId:item.id,featureId:GHOST_WALK,trinketId:select.value}),
            "Cammino Fantasma attivo.",walking || (spent && !tokens.length)));
        } else if (isGM && feature.id===INTERVENTION) {
          if (!active.some(i=>i.featureId===INTERVENTION) && classFeatureResourceRemaining(feature,state)>0) {
            const automatic=automaticIntervention(profile);
            const invoke=mode=>activateClassFeature({sourceId:item.id,featureId:INTERVENTION,mode});
            appendFeatureControl(classFeatureButton(automatic?"Intervento":"Successo","Richiedi l’intervento della divinità.",
              ()=>invoke("success"),"Intervento registrato per sette giorni."));
            if (!automatic) appendFeatureControl(classFeatureButton("Fallimento","Riprova dopo un riposo lungo.",
              ()=>invoke("failure"),"Richiesta fallita."));
          }
        } else if (isGM && feature.id===INSTINCTIVE_CHARM) {
          if (featureTurn?.order?.length && creatureCanReact(item)) {
            const expectedTurn=currentInitiativeTurnKey(featureTurn);
            const note=document.createElement("small");
            note.textContent=charmSaveLabel(profile)+" · Seleziona l’attaccante.";
            appendFeatureControl(note);
            for (const [charmSave,label] of [["failed","TS fallito"],["passed","TS superato"]]) {
              appendFeatureControl(classFeatureButton(label,"Registra il tiro dell’attaccante",async()=>{
                const targets=await OBR.player.getSelection();
                if (targets?.length!==1) throw new Error("Seleziona solo l’attaccante.");
                return useClassFeatureReaction({sourceId:item.id,featureId:feature.id,attackerId:targets[0],charmSave,expectedTurn});
              },charmSave==="failed"?"Attacco sulla creatura più vicina.":"Attaccante immune fino al riposo lungo."));
            }
          }
        } else if (isGM && feature.id===TRINKETS) {
          appendTrinketControls(item,profile,appendFeatureControl);
        } else if (isGM && feature.id===CONSULT) {
          for (const id of spiritSpells) appendFeatureControl(buildSpeciesSpellControls(consultation(feature,id),state));
        } else if (isGM && !referenceOnly && ![DIAMOND,BOLT,BURST,SHIELD,COMPANION,WAR_PRIEST,GRAVE_SOUL,ARCANE_WARD].includes(feature.id)) {
          const adapter = String(feature.runtimeSupport?.adapter || "").trim();
          if (feature.id===DUPLICITY) {
            if (classFeatureResourceRemaining(feature,state)>0 &&
                !hasEffectiveCondition(getConditionInstances(currentMeta?.conditions || {}),"Incapacitato")) {
              const duplicateFocus=visionFocus(currentMeta?.[ID+"/concentration"]);
              const sourceId=item.id;
              appendFeatureControl(classFeatureButton("Attiva","Invocare Duplicato",async()=>{
                if (duplicateFocus && await askValue({title:feature.name,subject:"Termini la concentrazione attuale.",action:"Attiva"})===null)
                  throw {cancelled:true};
                return activateClassFeature({sourceId,featureId:DUPLICITY,duplicateFocus});
              },"Duplicato evocato."));
            }
          } else if (feature.id===VISIONS) {
            if (classFeatureResourceRemaining(feature,state)>0 &&
                !hasEffectiveCondition(getConditionInstances(currentMeta?.conditions || {}),"Incapacitato")) {
              const focus=visionFocus(currentMeta?.[ID+"/concentration"]);
              const sourceId=item.id;
              appendFeatureControl(classFeatureButton("Medita","Visioni del Passato",async()=>{
                const result=await askValue({title:feature.name,subject:focus?"Termini la concentrazione attuale.":"",
                  field:{label:"Minuti · fino al punteggio di Saggezza",integer:true,min:1,max:30,value:"1"},action:"Medita"});
                if (result===null) throw {cancelled:true};
                return activateClassFeature({sourceId,featureId:VISIONS,meditation:{minutes:Number(result),focus}});
              },"Meditazione iniziata."));
            }
          } else if (adapter === "lay-on-hands") {
            appendFeatureControl(buildLayOnHandsControls(feature, state));
          } else if (adapter === "purifying-touch") {
            appendFeatureControl(buildPurifyingTouchControls(feature));
          } else if (adapter === "unsettling-words") {
            appendFeatureControl(buildUnsettlingWordsControls(feature));
          } else if (adapter === "turn-undead") {
            appendFeatureControl(buildTurnUndeadControls(feature));
          } else if (adapter === "turn-creatures" || [CONQUERING,PERFORMANCE,TERROR,SHADOW_LORE,READ_THOUGHTS,HYPNOTIC_GAZE,wizard.command,CHARM_NATURE,ORDER_DEMAND].includes(feature.id)) {
            appendFeatureControl(buildTurnCreaturesControls(feature));
          } else if (adapter === "universal-speech") {
            appendFeatureControl(buildUniversalSpeechControls(feature));
          } else if (adapter === "night-eyes") {
            appendFeatureControl(buildNightEyesControls(feature));
          } else if (adapter === "bardic-inspiration"
            && feature.id === CONTAGIOUS_INSPIRATION_FEATURE_ID) {
            // The reaction belongs to the exact die chosen in Attive.
          } else if (adapter === "sorcery-source") {
            if (!astralState(item).blocked && !monkBonusPlan(item,featureTurn,feature.id)?.reason)
              appendFeatureControl(buildSorcerySourceControls(feature, state));
          } else if (feature.id===RANGER_TIRELESS) {
            appendFeatureControl(classFeatureButton("Instancabile · azione","Tira 1d8. Il modificatore di Saggezza è aggiunto automaticamente.",
              async()=>activateClassFeature({sourceId:item.id,featureId:feature.id,value:Number(await askTempHp(feature.name,"1d8",[]))}),
              "Instancabile applicato."));
          } else if (feature.id === "warlock-l-immondo-benedizione-dell-oscuro") {
            const amount = classFeatureTemporaryHpAmount(feature, feature.effectPlan.temporaryHp.amount, profile);
            const current = item.metadata?.[META_KEY] || {};
            const blocked = !Number.isFinite(current.hp) || !(current.hpMax > 0) || amount === null;
            const label = blocked ? "Completa PF, livello e Carisma" : current.tempHp >= amount
              ? "Conservi " + current.tempHp + " PF temporanei" : "Ostile a 0 PF · Ottieni " + amount + " PF temporanei";
            appendFeatureControl(classFeatureButton(label, "Conferma di aver ridotto una creatura ostile a 0 PF.",
              () => activateClassFeature({ sourceId:item.id, featureId:feature.id }), "Benedizione applicata.", blocked || current.tempHp >= amount));
          } else if (feature.id === ARCANUM) {
            appendFeatureControl(buildArcanumControls(state));
          } else if (feature.id === MASTER) {
            appendFeatureControl(buildEldritchMasterControls(feature, state));
          } else if (adapter === "sorcerous-restoration") {
            // Included in the character and group short rest.
          } else if (adapter === "wild-magic-surge") {
            appendFeatureControl(buildWildMagicSurgeControls());
          } else if (adapter === "wild-magic-tides") {
            appendFeatureControl(buildWildMagicTidesControls());
          } else if (adapter === "spell-thief") {
            appendFeatureControl(buildSpellThiefControls(feature));
          } else if (feature.id === SHARPEN) {
            const weapon = document.createElement("select"),cost = document.createElement("select");
            weapon.setAttribute("aria-label","Arma da affilare");
            cost.setAttribute("aria-label","Ki per affilare");
            for (const action of profile.quickActions || []) {
              if (kenseiWeapon(action,profile) && !action.kenseiFixed) weapon.add(new Option(action.label,action.id));
            }
            if (!weapon.length) weapon.add(new Option("Associa un’arma senza bonus magico",""));
            for (let n=1;n<=Math.min(monk.current,3);n++) cost.add(new Option(n+" ki · +"+n,String(n)));
            appendFeatureControl(weapon);
            appendFeatureControl(cost);
            appendFeatureControl(classFeatureButton("Affila","Tocca l’arma. Il bonus dura un minuto e sostituisce il precedente.",
              ()=>activateClassFeature({sourceId:item.id,featureId:feature.id,weaponId:weapon.value,value:Number(cost.value)}),
              "Lama affilata.",!weapon.value || !cost.value));
          } else if (feature.id===SWORD_GUARD) {
            // Si risolve sul colpo con arma in Attacchi.
          } else if (feature.id === PARRY) {
            const note=document.createElement("small");
            note.textContent="Scegli l’arma impugnata nella console durante il colpo senz’armi. Se la lasci, termina la Parata.";
            appendFeatureControl(note);
          } else if (feature.id === LUCK) {
            appendFeatureControl(classFeatureButton("Annulla svantaggio · 2 ki","Per una sola prova, un attacco o un TS. Non spendere di nuovo nella console.",
              () => activateClassFeature({sourceId:item.id,featureId:feature.id}),"Tira senza svantaggio per questa volta.",monk.current<2));
          } else if ([ARMS,AWAKENED].includes(feature.id)) {
            appendFeatureControl(buildAstralControls(feature,profile,orderedEnabled,active));
          } else if ([HEALING,ULTIMATE].includes(feature.id)) {
            appendFeatureControl(buildMercyControls(feature,profile,orderedEnabled));
          } else if (feature.id===HARM || feature.id===TOUCH) {
            const note = document.createElement("small");
            note.textContent = feature.id===HARM ? "In Attacchi scegli un colpo senz’armi e Mano del Dolore."
              : "Scegli la condizione con Mano Guaritrice oppure Avvelenato con Mano del Dolore.";
            appendFeatureControl(note);
          } else if (feature.id===GIANT && enabled.some(f=>f.id===COLOSSUS)) {
            const blocked=active.some(c=>c.featureId===GIANT) || classFeatureResourceRemaining(feature)===0;
            for (const [choiceId,label] of [["large","Grande"],["huge","Enorme"]]) {
              appendFeatureControl(classFeatureButton("Cresci · "+label,"Se manca spazio cresci solo quanto possibile. Verifica le pareti al tavolo.",
                ()=>activateClassFeature({sourceId:item.id,featureId:GIANT,choiceId}),
                "Potenza del Gigante attiva.",blocked));
            }
          } else if (oathCapstone(feature.id)) {
            const current=active.find(i=>i.featureId===feature.id);
            if (current) {
              if (feature.id===LEGEND && legendReaction(item,featureTurn))
                appendFeatureControl(classFeatureButton("Ripeti TS fallito","Spendi la reazione. Usa il nuovo esito.",
                  ()=>legendReroll(item.id),"Reazione spesa. Usa il nuovo esito."));
            } else if (!monkBonusPlan(item,featureTurn,feature.id)?.reason &&
                !hasEffectiveCondition(getConditionInstances(currentMeta?.conditions || {}),"Incapacitato")) {
              const daily=classFeatureResourceRemaining(feature,state)>0;
              if (daily || fifthSlot(spellSlotStatus(profile.characterBuild,state.resources)))
                appendFeatureControl(classFeatureButton(daily?"Attiva":"Attiva · slot 5°","Azione bonus · 1 minuto",
                  ()=>activateClassFeature({sourceId:item.id,featureId:feature.id,...(daily?{}:{slotLevel:5})}),feature.name+" attiva."));
            }
          } else if (feature.id===INSPIRING) {
            if (classFeatureResourceRemaining(feature,state)>0 && !monkBonusPlan(item,featureTurn,INSPIRING)?.reason &&
                !hasEffectiveCondition(getConditionInstances(currentMeta?.conditions || {}),"Incapacitato")) {
              appendFeatureControl(classFeatureButton("Registra uso al tavolo","Dopo i danni di Punizione Divina. Spendi l’azione bonus e un uso di Incanalare Divinità.",
                ()=>activateClassFeature({sourceId:item.id,featureId:INSPIRING}),"Punizione Ispiratrice registrata."));
            }
          } else if (feature.id===HARNESS || feature.id===CLERIC_HARNESS) {
            const slots=recoverableSlots(profile.characterBuild,state.resources);
            const pools=classFeatureResourceEntries(state,[feature],CLASS_FEATURE_RESOURCE_POOL_BY_ID,profile.characterBuild);
            const available=feature.resourceCosts.every(cost=>pools.some(r=>r.pool.id===cost.poolId && r.current>0));
            if (available && slots.length && !monkBonusPlan(item,featureTurn,feature.id)?.reason &&
                !hasEffectiveCondition(getConditionInstances(currentMeta?.conditions || {}),"Incapacitato")) {
              const select=document.createElement("select");
              select.setAttribute("aria-label","Slot da recuperare");
              for (const slot of slots) select.add(new Option((slot.pact?"Patto":"Slot")+" · "+slot.level+"°",slot.poolId));
              if (slots.length>1) appendFeatureControl(select);
              const label=slots.length===1?"Recupera "+select.options[0].text.toLowerCase():"Recupera slot";
              appendFeatureControl(classFeatureButton(label,"Spendi un uso di Incanalare Divinità",()=>{
                const slot=slots.find(s=>s.poolId===select.value);
                return activateClassFeature({sourceId:item.id,featureId:feature.id,slotLevel:slot.level,slotPact:slot.pact});
              },"Slot recuperato."));
            }
          } else if (feature.id===BOLSTER) {
            const select=document.createElement("select");
            select.setAttribute("aria-label","Beneficio di Magia Corroborante");
            for (const {value,label} of bolsterOptions) select.add(new Option(label,value));
            const die=document.createElement("input");
            die.type="number";
            die.min="1";
            die.max="3";
            die.className="class-feature-die";
            die.placeholder="d3";
            die.setAttribute("aria-label","Dado di recupero · 1d3");
            die.hidden=true;
            select.addEventListener("change",()=>{die.hidden=select.value==="bonus-d20";});
            appendFeatureControl(select);
            appendFeatureControl(die);
            appendFeatureControl(classFeatureButton("Conferisci","Seleziona un beneficiario a contatto oppure lascia vuoto per te.",
              ()=>activateClassFeature({sourceId:item.id,featureId:BOLSTER,...bolsterChoice(select.value,die.value)}),
              "Magia Corroborante applicata.",classFeatureResourceRemaining(feature)===0));
          } else if (feature.id===ABJURE) {
            const box=document.createElement("div"),note=document.createElement("small");
            note.textContent="Scegli una creatura visibile entro 18 m.";
            const scan=document.createElement("button");
            scan.type="button";
            scan.textContent="Verifica bersaglio";
            scan.disabled=classFeatureMutating || classFeatureResourceRemaining(feature)===0;
            scan.onclick=async()=>{
              scan.disabled=true;
              box.replaceChildren();
              try {
                const {inspectAbjuration}=await import("./classFeatureRuntime.js");
                const check=await inspectAbjuration(item,profile,await classFeatureSelectionTargetIds(feature));
                note.textContent=check.label;
                for (const [label,choiceId] of [["TS fallito","failed"],["TS superato","succeeded"],["Immune · spendi uso","immune"]]) {
                  if (check.immune && choiceId!=="immune") continue;
                  box.append(classFeatureButton(label,"Conferma visibilità e usa Incanalare Divinità.",async()=>{
                    const ids=await classFeatureSelectionTargetIds(feature);
                    if (ids?.length!==1 || ids[0]!==check.id) throw new Error("Selezione cambiata. Ripeti la verifica.");
                    await activateClassFeature({sourceId:item.id,featureId:ABJURE,targetIds:ids,choiceId});
                  },"Abiurare Nemico · "+label));
                }
              } catch (error) {note.textContent=error.message;}
              finally {scan.disabled=false;}
            };
            for (const control of [scan,note,box]) appendFeatureControl(control);
          } else if (feature.id===VINES) {
            const note=document.createElement("small");
            const dc=paladinSpellDC(profile);
            note.textContent="Una creatura visibile entro 3 m. TS Forza o Destrezza a sua scelta"+(dc?" · CD "+dc:"")+". Ripete a fine turno.";
            appendFeatureControl(note);
            for (const [label,vineSave] of [["TS fallito","failed"],["TS superato","passed"]])
              appendFeatureControl(classFeatureButton(label,"Conferma visibilità e selezione sulla mappa.",
                ()=>activateClassFeature({sourceId:item.id,featureId:VINES,vineSave}),
                vineSave==="failed" ? "Bersaglio trattenuto." : "Azione e uso registrati.",classFeatureResourceRemaining(feature)===0));
          } else if (feature.id===PRESENCE) {
            const note=document.createElement("small");
            note.textContent=presenceNote(profile);
            appendFeatureControl(note);
            for (const [label,presenceSave] of [["TS fallito","failed"],["TS superato","passed"]])
              appendFeatureControl(classFeatureButton(label,"Conferma visibilità e selezione sulla mappa.",
                ()=>activateClassFeature({sourceId:item.id,featureId:PRESENCE,presenceSave}),
                presenceSave==="failed" ? "Bersaglio spaventato." : "Bersaglio immune per 24 ore.",active.some(i=>i.featureId===PRESENCE)));
          } else if (feature.id===STONE) {
            const note=document.createElement("small");
            const con=abilityModifier(profile.abilityModifiers,"con");
            const dc=con===null ? "8 + competenza + Cos" : 8+proficiencyBonusForLevel(totalCharacterLevel(profile.characterBuild))+con;
            note.textContent="A fine turno della creatura attiva, prima di avanzare. TS Saggezza CD "+dc+".";
            appendFeatureControl(note);
            for (const [label,runeSave] of [["Pietra · TS fallito","failed"],["Pietra · TS superato","passed"]]) {
              appendFeatureControl(classFeatureButton(label,"Conferma visibilità e usa la reazione contro la creatura di turno.",
                ()=>activateClassFeature({sourceId:item.id,featureId:STONE,runeSave}),
                "Reazione e uso della runa registrati.",classFeatureResourceRemaining(feature)===0));
            }
          } else if (feature.id===STORM && runeActive(item.metadata?.[META_KEY],STORM)) {
            for (const choice of ["vantaggio","svantaggio"]) {
              appendFeatureControl(classFeatureButton("Presagio · "+choice,"Seleziona chi tira. Senza selezione agisci sul Cavaliere.",
                async()=>{
                  const ids=await OBR.player.getSelection();
                  if (ids.length>1) throw new Error("Seleziona solo la creatura che tira.");
                  return useStormOmen(item.id,ids[0] || item.id,choice);
                },"Reazione usata. Tira con "+choice+"."));
            }
          } else if (feature.id===FIRE) {
            const note=document.createElement("small");
            note.textContent="In Attacchi scegli Runa del Fuoco al colpo. L’uso si spende anche a TS superato.";
            appendFeatureControl(note);
          } else if (feature.id===LAST_STAND) {
            if (samuraiMarker(item)) {
              appendFeatureControl(classFeatureButton("Concludi turno extra","A 0 PF perdi i sensi se sei ancora vivo.",
                ()=>finishSamuraiTurn(item.id),"Turno extra concluso."));
            } else {
              const incoming=item.metadata?.[META_KEY]?.hp>0;
              const damage=document.createElement("input");
              if (incoming) {
                damage.type="number";
                damage.min="1";
                damage.placeholder="Danno finale da registrare";
                damage.setAttribute("aria-label",damage.placeholder);
                appendFeatureControl(damage);
              }
              appendFeatureControl(classFeatureButton(incoming?"Applica danno e inizia turno extra":"Inizia turno extra",
                incoming?"Danno al tavolo già ridotto. Lo applichi qui una sola volta.":"Conferma di essere appena sceso a 0 PF per danno.",
                ()=>activateClassFeature({sourceId:item.id,featureId:feature.id,damage:damage.value}),
                "Turno extra in corso. Concludilo qui prima di avanzare.",!canDelay(item) || classFeatureResourceRemaining(feature)===0));
            }
          } else if (feature.id===SURGE || feature.id===INDOMITABLE) {
            const surge = feature.id===SURGE;
            appendFeatureControl(classFeatureButton(surge?"Azione aggiuntiva":"Ripeti il TS fallito",
              surge?"Una volta nel tuo turno. Se scegli Attacco usa la riga aggiuntiva nella console."
                :"Usa il secondo esito. Se lo registri nel promemoria non spendere anche qui.",
              ()=>activateClassFeature({sourceId:item.id,featureId:feature.id}),surge?"Azione Impetuosa registrata.":"Usa il secondo esito."));
          } else if (maneuverForm(feature,profile.characterBuild)) {
            const form=maneuverForm(feature,profile.characterBuild);
            const note=document.createElement("small");
            note.textContent=form.note;
            appendFeatureControl(note);
            const die=document.createElement("select");
            if (form.fields.length) {
              die.setAttribute("aria-label","Dado di "+feature.name);
              die.add(new Option("1d"+form.sides,""));
              for (let n=1;n<=form.sides;n++) die.add(new Option(String(n),String(n)));
              appendFeatureControl(die);
            }
            const extra=document.createElement(form.swap?"select":"input");
            if (form.fields[1]) {
              const field=form.fields[1];
              extra.setAttribute("aria-label",field.label+" · "+feature.name);
              if (form.swap) for (const option of field.options) extra.add(new Option("CA · "+option.label,option.value));
              else { extra.type="number"; extra.placeholder=field.label; }
              appendFeatureControl(extra);
            }
            appendFeatureControl(classFeatureButton("Usa "+feature.name,form.note,
              ()=>activateClassFeature({sourceId:item.id,featureId:feature.id,value:Number(die.value),
                ...(form.check?{checkTotal:extra.value}:{}),...(form.swap?{armorRecipient:extra.value}:{})}),feature.name+" · applicato."));
          } else if (feature.id===DISPERSE) {
            const note=document.createElement("small");
            note.textContent="Per i danni del plugin scegli Dispersione Brulicante tra le reazioni, poi completa il teletrasporto qui.";
            appendFeatureControl(note);
          } else if (feature.id===BOND) {
            const weapons=bondedWeapons(profile.quickActions);
            const note=document.createElement("small");
            note.textContent=weapons.length?"Azione bonus · stesso piano. Non puoi essere disarmato di quest’arma salvo se incapacitato."
              :"Segna fino a due armi vincolate in Modifica → Attacchi dopo il rituale di un’ora.";
            appendFeatureControl(note);
            for (const weapon of weapons) appendFeatureControl(classFeatureButton("Richiama "+weapon.label,note.textContent,
              ()=>activateClassFeature({sourceId:item.id,featureId:BOND,weaponId:weapon.id}),weapon.label+" richiamata."));
          } else if (feature.id===SECOND_WIND) {
            const die = document.createElement("select");
            die.setAttribute("aria-label","Dado di Recuperare Energie");
            die.add(new Option("1d10",""));
            for (let n=1;n<=10;n++) die.add(new Option(String(n),String(n)));
            appendFeatureControl(die);
            appendFeatureControl(classFeatureButton("Recupera PF","Aggiungi automaticamente il livello da Guerriero",
              ()=>activateClassFeature({sourceId:item.id,featureId:feature.id,value:Number(die.value)}),"Recuperare Energie applicato."));
          } else if (feature.id === QUICK_HEAL) {
            const monk = monkSummary(profile,state);
            const roll = document.createElement("select");
            roll.setAttribute("aria-label","Dado di Guarigione rapida");
            roll.add(new Option(monk.die,""));
            for (let n=1;n<=Number(monk.die.slice(2));n++) roll.add(new Option(String(n),String(n)));
            appendFeatureControl(roll);
            appendFeatureControl(classFeatureButton("Cura · 2 ki","Aggiungi automaticamente la competenza",
              () => activateClassFeature({sourceId:item.id,featureId:feature.id,value:Number(roll.value)}),
              "Guarigione rapida applicata.",monk.current<2));
          } else if (feature.id === WHIP || feature.id === AIR_FIST) {
            appendFeatureControl(buildDisciplineControls(feature,state));
          } else if (feature.id === SHADOW_ARTS) {
            for (const id of shadowSpells) appendFeatureControl(buildSpeciesSpellControls(monkSpellFeature(feature,id), state));
          } else if (feature.speciesTeleport) {
            appendFeatureControl(buildSpeciesTeleportControls(feature, state));
          } else if (feature.innateSpell) {
            appendFeatureControl(buildSpeciesSpellControls(feature, state));
          } else if (feature.hpTrait) {
            appendFeatureControl(buildSpeciesHpTraitControls(feature, state, active));
          } else if (feature.breath) {
            appendFeatureControl(buildBreathControls(feature));
            if (feature.id===DAWN) appendFeatureControl(classFeatureButton("Solo oscurità",
              "Spendi azione e Incanalare senza infliggere danni. Termina le aree di oscurità coinvolte.",
              ()=>activateClassFeature({sourceId:item.id,featureId:DAWN}),"Uso registrato."));
          } else if (adapter === "resource-only" && isTwinnedSpell(feature)) {
            appendFeatureControl(buildTwinnedSpellControls(feature));
          } else if (feature.id===PRIMAL_BEAST) {
            const existing=active.find(i=>i.featureId===PRIMAL_BEAST);
            const saved=item.metadata?.[META_KEY]?.rangerCompanion;
            const replaceId=existing && saved?.replacementReady && saved.key===existing.instanceId?existing.instanceId:"";
            if (!existing || replaceId) {
              if (replaceId) {
                const prompt=document.createElement("small");
                prompt.textContent="Fine del riposo lungo · scegli se tenere "+saved.name+" oppure evocare una nuova bestia.";
                appendFeatureControl(prompt);
                appendFeatureControl(classFeatureButton("Mantieni "+saved.name,"Concludi la scelta del riposo lungo.",
                  async()=>{const {keepPrimal}=await import("./rangerPrimalSummon.js");
                    await keepPrimal(item.id,replaceId);},"Compagno mantenuto."));
              }
              const form=document.createElement("select"),name=document.createElement("input");
              form.setAttribute("aria-label","Forma del compagno");
              for (const [id,shape] of Object.entries(primalForms)) form.add(new Option(shape.name,id));
              name.type="text";
              name.placeholder="Nome della bestia";
              name.maxLength=60;
              name.setAttribute("aria-label",name.placeholder);
              const sourceId=item.id;
              if (summonDraft?.sourceId===sourceId) {
                form.value=summonDraft.form;
                name.value=summonDraft.name;
              }
              const remember=()=>{summonDraft={sourceId,form:form.value,name:name.value};};
              form.addEventListener("change",remember);
              name.addEventListener("input",remember);
              appendFeatureControl(form);
              appendFeatureControl(name);
              appendFeatureControl(classFeatureButton(replaceId?"Sostituisci "+saved.name:"Evoca accanto al Ranger","Usa uno spazio libero entro 1,5 m.",
                async()=>{const {summonPrimal}=await import("./rangerPrimalSummon.js");
                  if (sourceId!==item?.id) throw new Error("Ranger cambiato.");
                  await summonPrimal({sourceId,form:form.value,name:name.value,replaceId});
                  summonDraft=null;},"Compagno evocato."));
            }
          } else if (scribeLabel(feature.id)) {
            const action=scribeAction(feature.id,state,profile,{
              bonusBlocked:!!monkBonusPlan(item,featureTurn,MANIFEST_MIND)?.reason,
              offTurn:isOffTurn(featureTurn,item.id),reactionBlocked:!creatureCanReact(item),incapacitated:astralState(item).blocked});
            if (action) {
              const {choices,label,mode}=action;
              const payment=document.createElement("select");
              if (choices.length && choices[0].poolId!==mindPool.id) {
                payment.setAttribute("aria-label","Slot per la Mente");
                for (const option of choices) payment.add(new Option(option.label,option.poolId));
                appendFeatureControl(payment);
              }
              const sourceId=item.id;
              appendFeatureControl(classFeatureButton(label,feature.description,()=>activateClassFeature({
                sourceId,featureId:feature.id,mode,mindPayment:payment.value || choices[0]?.poolId}),feature.name+" registrata."));
            }
          } else if (adapter === "resource-only") {
            if (feature.id===MAGICAL_GUIDANCE) {
              if (classFeatureResourceRemaining(feature,state)>0) appendFeatureControl(classFeatureButton(
                "Registra uso","Ritira il d20 al tavolo dopo una prova fallita.",
                ()=>activateClassFeature({sourceId:item.id,featureId:feature.id}),"Guida Magica applicata."));
            } else if (![NATURAL_RECOVERY,ARCANE_RECOVERY,CAUTERIZING_FLAMES].includes(feature.id) &&
                (!(feature.sourceFeatureId || feature.id).startsWith("stregone-metamagia-incantesimo-") ||
                 classFeatureResourceRemaining(feature,state)>=(feature.resourceCosts?.[0]?.amount || 1))) {
              appendFeatureControl(buildResourceOnlyControls(feature,meta));
            }
          } else if (transformationTemplateOf(feature) && runtimeSupport.ready) {
            appendFeatureControl(buildTransformationConsoleControl(feature));
          } else {
          const enabledList = (Array.isArray(enabled) ? enabled : []).map((entry) => entry.id);
          const choiceControl = classFeatureChoiceControl(feature, {
            enabledFeatureIds: enabledList,
          });
          const autoChoiceControls = classFeatureAutoChoiceControls(feature, {
            enabledFeatureIds: enabledList,
          });
          const activeInstance = active.find((entry) => entry.featureId === feature.id) || null;
          let canStartPresence=true;
          if (feature.id===DRAGON_PRESENCE && !activeInstance) {
            try { classActionTurn(item,featureTurn,feature.id); }
            catch { canStartPresence=false; }
            if (astralState(item).blocked || classFeatureResourceRemaining(feature,state)<5) canStartPresence=false;
          }
          if (choiceControl && (feature.id!==DRAGON_PRESENCE || !activeInstance && canStartPresence)) appendFeatureControl(choiceControl);
          for (const control of autoChoiceControls.values()) appendFeatureControl(control);
          const surgeChoice=feature.id===WILD_SURGE ? choiceControl : autoChoiceControls.get(WILD_SURGE);
          const dice=surgeChoice && enabledList.includes(CONTROLLED) ? wildDiceControl(surgeChoice) : null;
          if (dice) {
            diceForChoice.set(surgeChoice,dice);
            appendFeatureControl(dice.root);
          }
          // An option that gives temporary hit points with a die (Fey Gift's Hospitality): the roll, entered here.
          const dieOptions = (Array.isArray(feature.choiceOptions) ? feature.choiceOptions : []).filter((option) => option?.temporaryHp?.bonusDie);
          let speciesDieInput = null;
          if (feature.speciesId && dieOptions.length) {
            const label = document.createElement("label");
            label.textContent = `${dieOptions[0].temporaryHp.bonusDie} tirato (${dieOptions.map((option) => option.label.replace(/ \(.*\)$/u, "")).join(", ")})`;
            speciesDieInput = document.createElement("input");
            speciesDieInput.type = "number";
            speciesDieInput.min = "1";
            speciesDieInput.step = "1";
            speciesDieInput.inputMode = "numeric";
            label.appendChild(speciesDieInput);
            appendFeatureControl(label);
          }
          // Clips on tokens the rules do not ask for (the copies of the Cleric).
          const visualHint = [SPREAD,FIRE_SPIRIT,ARCANE_DEFLECTION].includes(feature.id) ? "" : activationVisualHint(feature, enabledList);
          if (!automaticOath && visualHint && runtimeSupport.ready) {
            const note = document.createElement("small");
            note.textContent = visualHint;
            appendFeatureControl(note);
          }
          // Beguiling Twist starts on the creature that passed the first save.
          const passedBy = runtimeSupport.ready ? featurePassedByLabel(feature.id) : "";
          const passedControl = passedBy ? buildPassedByControl(passedBy) : null;
          if (passedControl) appendFeatureControl(passedControl);
          if (runtimeSupport.ready && feature.id===TWIST) {
            const note=document.createElement("small");
            note.textContent="Dopo un TS riuscito contro fascino o paura, seleziona sulla mappa una creatura diversa. Entrambe devono essere visibili ed entro 36 m. Reazione · TS Saggezza CD "+(rangerSpellDC(profile) ?? "da verificare")+".";
            appendFeatureControl(note);
            appendFeatureControl(classFeatureButton("TS superato","Spendi la reazione senza applicare condizioni.",async()=>{
              await activateClassFeature({sourceId:item.id,featureId:feature.id,choiceId:classFeatureChoiceSelection(choiceControl),
                twistSave:"passed",passedById:passedControl?.value || ""});
              passedByChoice={sourceId:"",id:"",name:""};
            },"Scambio Seducente · reazione usata."));
          }
          // A species trait with a save (Daunting Roar, Taunt): its DC, and whom to select before Attiva.
          const speciesSave = speciesTraitSave(feature, profile);
          if (speciesSave) {
            const note = document.createElement("small");
            note.textContent = `${speciesSave.label}: seleziona sulla mappa solo chi lo fallisce, poi Attiva.`;
            appendFeatureControl(note);
          }
          const activate = document.createElement("button");
          activate.type = "button";
          if (feature.id===STARRY && activeInstance && choiceControl) {
            const sourceId=item.id,instanceId=activeInstance.instanceId;
            choiceControl.value=activeInstance.choiceId;
            const key=starChangeTurn(item,featureTurn,instanceId);
            if (key && !astralState(item).blocked) {
              const change=classFeatureButton("Cambia · inizio turno","Mantieni la durata della Forma Siderale.",
                ()=>changeConstellation(sourceId,instanceId,choiceControl.value,key),"Costellazione cambiata.");
              const update=()=>{change.hidden=choiceControl.value===activeInstance.choiceId;};
              choiceControl.addEventListener("change",update);
              update();
              appendFeatureControl(change);
            }
          }
          if (feature.id===TRANSMUTER_STONE && activeInstance?.choiceId && choiceControl)
            choiceControl.value=activeInstance.choiceId;
          const alreadyActive = Boolean(activeInstance) && feature.id!==TRANSMUTER_STONE && feature.id!==TELEPATHIC_SPEECH && feature.id!==BULWARK && feature.id!==TWIST && feature.id!==SPREAD && feature.id!==INFEST && feature.id!==STARRY && feature.id!==FIRE_SPIRIT && feature.id!==SHADOW_HOUND;
          const canGrantInspiration = adapter === "bardic-inspiration";
          activate.textContent = !runtimeSupport.ready
            ? "Non disponibile"
            : feature.trackingMode === "instant"
              ? "Usa"
              : isAuraToggle && alreadyActive
                ? "Disattiva"
                : "Attiva";
          if (runtimeSupport.ready && feature.id===FIRE_SPIRIT) activate.textContent=activeInstance?"Sostituisci · azione":"Evoca · azione";
          if (runtimeSupport.ready && [DRAGON_WINGS,DIVINE_WINGS].includes(feature.id)) activate.textContent="Spiega le ali";
          if (runtimeSupport.ready && feature.id===TELEPATHIC_SPEECH) activate.textContent=activeInstance?"Cambia interlocutore":"Collega";
          if (runtimeSupport.ready && feature.id===TRANSMUTER_STONE) activate.textContent=activeInstance?"Aggiorna pietra":"Assegna pietra";
          if (runtimeSupport.ready && feature.id===WIND_SOUL) activate.textContent="Condividi volo";
          if (runtimeSupport.ready && feature.id===UMBRAL_FORM) activate.textContent="Trasformati";
          if (runtimeSupport.ready && feature.id===SHADOW_HOUND) activate.textContent="Evoca Segugio";
          if (runtimeSupport.ready && feature.id===STARRY) activate.textContent=activeInstance?"Sostituisci · bonus":"Attiva · bonus";
          if (runtimeSupport.ready && feature.id===SPREAD) activate.textContent=activeInstance?"Sostituisci · bonus":"Scegli il cubo";
          if (runtimeSupport.ready && adapter==="stormborn") activate.textContent="All’aperto";
          if (runtimeSupport.ready && feature.id===CORONA && alreadyActive) activate.textContent="Congeda · azione";
          if (runtimeSupport.ready && feature.id===TWIST) activate.textContent="TS fallito";
          const requiredFeatureIds = Array.from(new Set([
            ...(classFeatureAutoActivateParentFeatureId(feature)
              ? []
              : [classFeatureDurationParentFeatureId(feature)]),
            classFeatureRequiredActiveFeatureId(feature),
          ].filter(Boolean)));
          const missingRequiredFeatureId = requiredFeatureIds.find((requiredId) =>
            !active.some((entry) => entry.featureId === requiredId)
          ) || "";
          const parentActive = !missingRequiredFeatureId;
          activate.disabled = classFeatureMutating
            || (!isAuraToggle && alreadyActive && !canGrantInspiration)
            || !runtimeSupport.ready
            || !parentActive;
          if (isAuraToggle) {
            activate.setAttribute("aria-pressed", String(alreadyActive));
          }
          activate.title = !runtimeSupport.ready
            ? "Questa capacità non è ancora automatizzata"
            : !parentActive
              ? `Richiede prima ${CLASS_FEATURE_BY_ID.get(missingRequiredFeatureId)?.name || "la capacità collegata"}`
            : isAuraToggle
              ? alreadyActive ? "Disattiva l’aura" : "Attiva l’aura"
            : alreadyActive && !canGrantInspiration
              ? "La capacità è già attiva"
            : classFeatureTargetMode(feature, profile?.characterBuild) === "selection"
              ? "Usa i token selezionati come bersagli"
              : "Attiva sul personaggio";
          activate.addEventListener("click", () => void runClassFeatureMutation(
            async () => {
              if (isAuraToggle && activeInstance) {
                await deactivateClassFeature(item.id, activeInstance.instanceId,{voluntary:feature.id===CORONA});
                return;
              }
              if (feature.id===SHADOW_HOUND) {
                const sourceId=item.id,expectedTurn=currentInitiativeTurnKey(featureTurn);
                const targetIds=(await classFeatureSelectionTargetIds(feature) || []).filter(id=>id!==sourceId);
                if (targetIds.length!==1) throw new Error("Seleziona una sola preda sulla mappa.");
                const position=await pickFeatureCell(targetIds[0],speciesTeleportRuleId({speciesTeleport:{rangeFeet:30}}),
                  {cancelled:"Evocazione annullata."});
                if (!position || item?.id!==sourceId) throw new Error("Evocazione annullata.");
                return activateClassFeature({sourceId,featureId:SHADOW_HOUND,targetIds,position,expectedTurn});
              }
              if (feature.id===FIRE_SPIRIT) {
                const sourceId=item.id,expectedTurn=currentInitiativeTurnKey(featureTurn);
                const position=await pickFeatureCell(sourceId,speciesTeleportRuleId({speciesTeleport:{rangeFeet:30}}),
                  {cancelled:"Evocazione annullata."});
                if (!position || item?.id!==sourceId) throw new Error("Evocazione annullata.");
                return activateClassFeature({sourceId,featureId:FIRE_SPIRIT,position,expectedTurn,expectedSpirit:activeInstance?.instanceId || ""});
              }
              if (feature.id===SPREAD) {
                const sourceId=item.id,expectedTurn=currentInitiativeTurnKey(featureTurn);
                const position=await pickFeatureCell(sourceId,speciesTeleportRuleId({speciesTeleport:{rangeFeet:30}}),
                  {cancelled:"Cubo annullato."});
                if (!position || item?.id!==sourceId) throw new Error("Cubo annullato.");
                return activateClassFeature({sourceId,featureId:SPREAD,position,expectedTurn,expectedCube:activeInstance?.instanceId || ""});
              }
              if (feature.id===SPIRIT_TOTEM) {
                const sourceId=item.id,expectedTurn=currentInitiativeTurnKey(featureTurn);
                const choiceId=classFeatureChoiceSelection(choiceControl);
                if (!choiceId) throw new Error("Scegli lo spirito.");
                const targetIds=choiceId==="orso"?await OBR.player.getSelection():[];
                const position=await pickFeatureCell(sourceId,speciesTeleportRuleId({speciesTeleport:{rangeFeet:60}}),
                  {cancelled:"Evocazione annullata."});
                if (!position || item?.id!==sourceId) throw new Error("Evocazione annullata.");
                return activateClassFeature({sourceId,featureId:SPIRIT_TOTEM,choiceId,position,expectedTurn,targetIds});
              }
              const unrolled = classFeatureUnrolledControl([choiceControl, ...autoChoiceControls.values()]);
              if (unrolled) throw new Error(`Indica l'esito tirato (${unrolled.title}).`);
              const dice=[choiceControl,...autoChoiceControls.values()].map(control=>diceForChoice.get(control)).find(Boolean);
              const autoChoiceIds = classFeatureAutoChoiceSelection(autoChoiceControls);
              const autoChoiceValues = await promptAutoChoiceDieValues(autoChoiceIds, await classFeatureSelectionTargetIds(feature));
              await activateClassFeature({
                sourceId: item.id,
                featureId: feature.id,
                ...(dice?{wildDice:dice.values()}:{}),
                ...await directChoiceRoll(feature,choiceControl?.value),
                choiceId: classFeatureChoiceSelection(choiceControl),
                autoChoiceIds,
                autoChoiceValues,
                ...(passedControl?.value ? { passedById: passedControl.value } : {}),
                ...(speciesDieInput ? { value: speciesDieInput.value } : {}),
              });
              if (passedControl) passedByChoice = { sourceId: "", id: "", name: "" };
            },
            isAuraToggle && alreadyActive
              ? `${feature.name} disattivata.`
              : feature.trackingMode === "instant"
                ? `${feature.name} usata.`
                : `${feature.name} attivata.`,
          ));
          // Some reviewed actions are resolved only by another console.
          const canInspire=feature.id!==BARDIC_INSPIRATION_FEATURE_ID || !inspirationBlocker(item,featureTurn);
          const canPerform=feature.id!==COUNTERCHARM || alreadyActive || !countercharmBlocker(item,featureTurn);
          const canAssume=![UNBREAKABLE,NIGHT_STEPS,SPIRIT_TOTEM,SPREAD,UMBRAL_FORM,DRAGON_WINGS,DIVINE_WINGS].includes(feature.id) || (![UMBRAL_FORM,DRAGON_WINGS,DIVINE_WINGS].includes(feature.id) || !alreadyActive) && (!astralState(item).blocked && !monkBonusPlan(item,featureTurn,feature.id)?.reason);
          let canShare=true;
          if (feature.id===WIND_SOUL) {
            try { classActionTurn(item,featureTurn,WIND_SOUL); }
            catch { canShare=false; }
            if (alreadyActive || astralState(item).blocked || classFeatureResourceRemaining(feature)===0) canShare=false;
          }
          const canTransform=feature.id!==UMBRAL_FORM || classFeatureResourceRemaining(feature)>=6;
          let canSummon=true;
          if (feature.id===SHADOW_HOUND) canSummon=!astralState(item).blocked &&
            classFeatureResourceRemaining(feature)>=3 && !monkBonusPlan(item,featureTurn,feature.id)?.reason;
          if (feature.id===FIRE_SPIRIT) {
            try { classActionTurn(item,featureTurn,FIRE_SPIRIT); }
            catch { canSummon=false; }
            if (astralState(item).blocked || classFeatureResourceRemaining(feature)===0) canSummon=false;
          }
          const canSpeak=feature.id!==TELEPATHIC_SPEECH || (!astralState(item).blocked &&
            !hasEffectiveCondition(getConditionInstances(item.metadata[META_KEY]?.conditions || {}),"Accecato") &&
            !monkBonusPlan(item,featureTurn,feature.id)?.reason);
          if (canSpeak && canStartPresence && canShare && canTransform && canSummon && feature.id!==FULL_OF_STARS && canAssume && canPerform && canInspire && !automaticOath && !revisedNote && (runtimeSupport.ready || (!barbarianExpansionCoverage(feature) && !rangerExpansionCoverage(feature))))
            appendFeatureControl(activate);
          }
        }
        if (isGM && feature.id===wizard.reap) {
          const hp=item.metadata?.[META_KEY];
          if (hp?.hp<hp?.hpMax && !harvestSpent(hp,currentInitiativeTurnKey(featureTurn)))
            appendFeatureControl(classFeatureButton("Recupera PF","Seleziona la creatura uccisa dal tuo incantesimo.",
              ()=>harvestSpellKill(item.id,askValue),"Cura applicata."));
        } else if (isGM && feature.id===GRAVE_SOUL) {
          const spent=soulSpent(item.metadata?.[META_KEY],item.id,featureTurn);
          if (!spent && !astralState(item).blocked) appendFeatureControl(classFeatureButton("Cura","Conferma la morte e applica i PF",
            ()=>keepGraveSoul(item.id,askValue),"Cura applicata."));
        } else if (isGM && feature.id!==INTERVENTION && isManualFeatureVisual(feature.id)) appendFeatureControl(buildManualVisualControls(feature));
        if (!isGM && feature.id === wizard.charm && viewerId && viewerId === (item.metadata?.[META_KEY]?.assignedPlayer?.id || item.createdUserId)) {
          const button = document.createElement("button");
          button.type = "button";
          button.textContent = "Mostra solo a me";
          button.title = featureVisualHint(feature.id);
          button.addEventListener("click", () => void showClassFeatureVisual({ sourceId: item.id, featureId: feature.id })
            .catch(error => OBR.notification.show(error.message, "WARNING")));
          appendFeatureControl(button);
        }
        // Additional confirmed outcomes are visual only. Leave the feature action and resource controls intact.
        const moments = isGM && feature.id!==wizard.stone && feature.id!==TRANSPOSITION && visualButtons(feature.id);
        if (moments) {
          const controls = document.createElement("div");
          controls.className = "class-feature-special-controls";
          const hint = featureVisualHint(feature.id);
          if (hint && !isManualFeatureVisual(feature.id)) controls.append(Object.assign(document.createElement("small"), { textContent: hint }));
          for (const [element, label] of Object.entries(moments)) controls.append(classFeatureButton(label, "Solo animazione",
            () => showClassFeatureVisual({ sourceId: item.id, featureId: feature.id, element }), feature.name + ": animazione mostrata."));
          appendFeatureControl(controls);
        }
        const kept = isGM ? keptFeatureVisual(feature.id) : null;
        if (kept && (feature.id!==BASTION || item.metadata?.[FEATURE_KEPT_META_KEY]?.featureId===BASTION)) appendFeatureControl(buildKeptVisualControls(kept));
        const result = active.find((entry) => entry.featureId === feature.id)?.choiceId;
        // A spirit still on the map can be made to burst even when Rage has ended.
        const waiting = String(item?.metadata?.[FEATURE_PLACE_META_KEY]?.featureId || "").split(`${feature.id}-risultato-`)[1];
        const repeated = isGM && feature.id!==CAVALCADE ? repeatedFeatureVisual(feature.id, result || waiting,
          (Array.isArray(enabled) ? enabled : []).map((entry) => entry.id)) : null;
        if (repeated && feature.id!==FIRE_SPIRIT && !(feature.id===WILD_SURGE && result==="8")) appendFeatureControl(buildRepeatedVisualControls(repeated, { over: !result && Boolean(waiting) }));
        // Telekinetic Adept: a leap and a push, each with its own point to choose.
        if (isGM && feature.id!==CAVALCADE && feature.id!==FIRE_SPIRIT && feature.id!==SHADOW_HOUND) for (const score of placedFeatureVisuals(feature.id, result)) appendFeatureControl(buildRepeatedVisualControls(score));
        // A species' natural weapon, passive or not: added to the attacks from here.
        if (isGM && feature.naturalWeapon) appendFeatureControl(buildNaturalWeaponControl(feature));
        card.appendChild(head);
        const rule = classFeatureDescription(feature);
        const descriptionText = feature.id===STORM_HEART ? feature.description+" "+stormHeartNote(profile) : rule || guidance;
        if (descriptionText) {
          const description = rulesTextBlock(descriptionText, { className: "class-feature-description" });
          description.title = rule && guidance ? guidance : descriptionText;
          card.appendChild(description);
        } else if (feature.id!==CONQUERING && classFeatureMissingText(feature)) {
          const note = rulesTextBlock(privateTextMissingNote(classFeatureMissingText(feature)), { className: "class-feature-description" });
          card.appendChild(note);
        }
        // A feat's card says what the plugin does with it (featCatalog.js); Robusto's line is counted on the level.
        const featLine = feature.featId ? featPluginLine(feature, profile) : "";
        if (featLine) card.appendChild(rulesTextBlock(`Nel plugin: ${featLine}`, { className: "class-feature-description" }));
        if (featureControls) card.appendChild(featureControls);
        if (feature.id.endsWith("-incantesimi")) {
          const additionalSpells = getAdditionalSubclassSpellEntries(
            profile,
            feature.classId,
          );
          if (feature.classId==="stregone" && additionalSpells.entries.length)
            additionalSpells.entries=sorcererOriginSpells(profile).map((row,index)=>({
              name:row.original===row.spellId ? additionalSpells.entries[index].name : getSpellDefinition(row.spellId)?.displayName,
              level:row.classLevel
            }));
          if (additionalSpells.entries.length) {
            card.appendChild(buildAdditionalSpellsSummary(additionalSpells));
          }
        }
        return card;
      })
      : [classFeatureEmpty(
        profile.characterBuild?.length
          ? "Nessuna capacità attiva abilitata."
          : "Configura classe e livello in Modifica."
      )]
  ));
  renderMonsterTraits(resources.length > 0);
}

// An NPC's Capacità are its stat block's (fase 4): traits, reactions and legendary actions, from the full stat block kept
// in the GM's browser, as the console lists them. Species and class features stay a character's: of the class part only
// the resources remain, when the monster has some (a spellcaster's slots).
function renderMonsterTraits(hasResources) {
  const ref = monsterStatblockTextRef({ isGM, attitude: item?.metadata?.[META_KEY]?.attitude, card: profile });
  const box = $("monsterTraits");
  box.dataset.ref = ref;
  box.hidden = !ref;
  for (const id of ["classBuildSummary", "classFeatureTasks", "classFeatureActiveTitle", "classFeatureActive", "classFeatureListTitle", "classFeatureList"]) $(id).hidden = !!ref;
  for (const id of ["classFeatureResourcesTitle", "classFeatureResources"]) $(id).hidden = !!ref && !hasResources;
  if (!ref) return;
  void statblockTextLoader().view(ref, { itemId: item?.metadata?.[META_KEY]?.assetMonster ? item.id : "", fromArchive: profile?.[MONSTER_PROFILE_FIELD]?.source === "5etools",
    revision: JSON.stringify(profile?.[MONSTER_PROFILE_FIELD] || null) }).then((view) => {
    if (box.dataset.ref !== ref) return;
    const entries = pcAttackMonsterTraitEntries(view);
    if (!entries.length) {
      box.replaceChildren(classFeatureEmpty(view ? "Lo statblock non ha tratti, reazioni né azioni leggendarie."
        : "Il testo dello statblock non è in questo browser: reimporta il mostro (o aggiungi il suo libro all'archivio)."));
      return;
    }
    const nodes = [];
    for (const group of [...new Set(entries.map((entry) => entry.group))]) {
      const title = document.createElement("span");
      title.className = "section-title";
      title.textContent = PC_ATTACK_MONSTER_GROUP_TITLES[group] || "";
      const list = document.createElement("div");
      list.className = "monster-trait-list";
      for (const entry of entries.filter((candidate) => candidate.group === group)) {
        const card = document.createElement("div");
        card.className = "monster-trait";
        const text = document.createElement("p");
        if (group === "monster-legendary") {
          const cost = document.createElement("span");
          cost.className = "monster-trait-cost";
          cost.textContent = `costo ${legendaryActionCost(entry.label)}`;
          text.appendChild(cost);
        }
        const name = document.createElement("b");
        name.textContent = `${entry.label}. `;
        text.append(name, document.createTextNode(entry.text || ""));
        card.appendChild(text);
        list.appendChild(card);
      }
      nodes.push(title, list);
    }
    box.replaceChildren(...nodes);
  });
}

function populateSpellbookDatalist() {
  $("spellbookSpellOptions").replaceChildren(...spellbookSearchOptions().map((entry) => {
    const option = document.createElement("option");
    option.value = entry.label;
    return option;
  }));
}

function setSpellbookEditStatus(message = "", tone = "") {
  $("spellbookEditStatus").textContent = message;
  $("spellbookEditStatus").dataset.tone = tone;
}

function buildSpellbookEditor() {
  draftSpellbook = sanitizeSpellbook(wizardSchoolBook(profile));
  $("spellbookSearch").value = "";
  setSpellbookEditStatus();
  renderSpellbookEditor();
}

// The draft as rows, by level and then name; ★ and ✕ change the draft, Salva stores it.
function renderSpellbookEditor() {
  syncClassChoiceWarnings();
  const pinned = new Set(draftSpellbook.pinnedIds);
  const rows = spellbookGroups(draftSpellbook).flatMap((group) => group.spells);
  $("spellbookAdd").disabled = rows.length >= MAX_SPELLBOOK_SPELLS;
  $("spellbookEditorList").replaceChildren(...rows.map((spell) => {
    const row = document.createElement("div");
    row.className = "spellbook-editor-row";
    const level = document.createElement("span");
    level.className = "spellbook-level";
    level.textContent = spell.level === 0 ? "T" : spell.level === null ? "?" : `${spell.level}°`;
    level.title = spell.level === 0 ? "Trucchetto" : spell.level === null ? "Fuori catalogo" : `${spell.level}° livello`;
    const name = document.createElement("span");
    name.textContent = spell.label;
    name.title = spell.label;
    const pin = document.createElement("button");
    pin.type = "button";
    pin.className = "spellbook-pin";
    setIconContent(pin, "star.svg");
    pin.setAttribute("aria-pressed", pinned.has(spell.id) ? "true" : "false");
    const pinFull = !pinned.has(spell.id) && pinned.size >= MAX_SPELLBOOK_PINNED;
    pin.disabled = !spell.launchable || pinFull;
    pin.title = !spell.launchable
      ? "Non si lancia dalla card: non può stare tra i preferiti"
      : pinFull
        ? `Massimo ${MAX_SPELLBOOK_PINNED} preferiti`
        : pinned.has(spell.id) ? "Togli dai preferiti del menu 🪄" : "Aggiungi ai preferiti del menu 🪄";
    pin.setAttribute("aria-label", `${pin.title}: ${spell.label}`);
    pin.addEventListener("click", () => {
      const pinnedIds = pinned.has(spell.id)
        ? draftSpellbook.pinnedIds.filter((id) => id !== spell.id)
        : [...draftSpellbook.pinnedIds, spell.id];
      draftSpellbook = sanitizeSpellbook({ ...draftSpellbook, pinnedIds });
      renderSpellbookEditor();
    });
    // ✎ marks a spell "Aggiunto manualmente" (outside the class list): a label only, nothing else changes.
    const manualIds = draftSpellbook.manualIds || [];
    const manual = document.createElement("button");
    manual.type = "button";
    manual.className = "spellbook-pin spellbook-manual";
    setIconContent(manual, "edit.svg");
    manual.setAttribute("aria-pressed", manualIds.includes(spell.id) ? "true" : "false");
    manual.title = manualIds.includes(spell.id)
      ? "Togli il segno «Aggiunto manualmente»"
      : "Segna come aggiunto manualmente (fuori dalla lista della classe)";
    manual.setAttribute("aria-label", `${manual.title}: ${spell.label}`);
    manual.addEventListener("click", () => {
      draftSpellbook = sanitizeSpellbook({
        ...draftSpellbook,
        manualIds: manualIds.includes(spell.id)
          ? manualIds.filter((id) => id !== spell.id)
          : [...manualIds, spell.id],
      });
      renderSpellbookEditor();
    });
    const remove = document.createElement("button");
    remove.type = "button";
    setIconContent(remove, "close.svg");
    remove.title = `Togli ${spell.label} dal libro`;
    remove.setAttribute("aria-label", remove.title);
    remove.addEventListener("click", () => {
      draftSpellbook = sanitizeSpellbook({
        ...draftSpellbook,
        spellIds: draftSpellbook.spellIds.filter((id) => id !== spell.id),
      });
      setSpellbookEditStatus();
      renderSpellbookEditor();
    });
    row.append(level, name, pin, manual, remove);
    return row;
  }));
  previewClassSpells();
}

// Below the book: the spells the subclass gives (always there, not edited here) and, for a warlock, the spells
// its patron adds to the list it chooses from, one click to put one in the book.
function renderSpellbookSubclassHelp(draft) {
  renderPactEditor($("pactEditor"), { ...draft, spellbook: draftSpellbook }, (key, value, refresh) => {
    draftSpellbook = sanitizeSpellbook({ ...draftSpellbook, pact: { ...draftSpellbook.pact, [key]: value } });
    if (refresh) {
      previewClassSpells();
      syncClassChoiceWarnings();
    }
  }, isGM ? async () => {
    const ids = await OBR.player.getSelection();
    if (ids?.length !== 1) return null;
    const [token] = await OBR.scene.items.getItems(ids);
    return token?.layer === "CHARACTER" ? token : null;
  } : null);
  const third=$("thirdCasterNote");
  const bookProfile={...draft,spellbook:draftSpellbook};
  const rows=thirdCasterStatus(bookProfile);
  const ranger=rangerSpellStatus(bookProfile,profile);
  const paladin=paladinSpellStatus(bookProfile);
  const bard=bardSpellStatus(bookProfile);
  const sorcerer=sorcererSpellStatus(bookProfile);
  if (sorcerer?.warnings.length) rows.push(sorcerer);
  const wizard=wizardSpellStatus(bookProfile);
  if (wizard?.warnings.length) rows.push(wizard);
  const druid=druidSpellStatus(bookProfile);
  if (druid?.warnings.length) rows.push(druid);
  const cleric=clericSpellStatus(bookProfile);
  if (cleric?.warnings.length) rows.push(cleric);
  if (bard?.warnings.length) rows.push(bard);
  if (ranger) rows.push(ranger);
  if (paladin) rows.push(paladin);
  const expanded=third.querySelector("details:not([data-origin-spells])")?.open;
  const originOpen=third.querySelector("details[data-origin-spells]")?.open;
  third.replaceChildren(...rows.map(row=>{
    const line=document.createElement("p");
    line.textContent=row.summary;
    line.classList.toggle("feat-editor-warning",!!row.warnings.length);
    return line;
  }));
  const casters=spellbookCasters(bookProfile.characterBuild);
  const shared=casters.length>1;
  const stored=draftSpellbook.bardSecrets || {};
  const assignable=shared || bard?.tiers.length || draftSpellbook.bardSecrets
    ? spellbookGroupsForProfile(bookProfile).flatMap(g=>g.spells).filter(s=>!s.granted && (shared || bard?.options(s).length))
    : [];
  for (const id of Object.keys(stored)) {
    if (!assignable.some(s=>s.id===id)) assignable.push(spellbookSpell(id));
  }
  const wizardFields=wizard && wizard.maximum===9 ? wizardBookFields(bookProfile) : [];
  for (const {key,n,label,options,value} of wizardFields) {
    const field=document.createElement("label"),select=document.createElement("select");
    field.className="expertise-grid";
    select.dataset.wizardChoice=key+n;
    select.setAttribute("aria-label",label);
    select.add(new Option("Scegli…",""));
    for (const spell of options) select.add(new Option(spell.label,spell.id));
    select.value=value;
    select.onchange=()=>{
      draftSpellbook=sanitizeSpellbook({...draftSpellbook,[key]:{...draftSpellbook[key],[n]:select.value}});
      renderSpellbookEditor();
      third.querySelector('[data-wizard-choice="'+key+n+'"]')?.focus({preventScroll:true});
    };
    field.append(label,select);
    third.append(field);
  }
  third.hidden=!wizardFields.length && !rows.length && !assignable.length && !cleric?.choices.length && !druid?.choices.length && !sorcerer?.choices.length && !wizard?.choices.length;
  if (assignable.length) {
    const details=document.createElement("details"),summary=document.createElement("summary");
    summary.textContent=shared ? "Classe degli incantesimi · "+assignable.filter(s=>!s.bookClass && !stored[s.id]).length+" da assegnare" : "Segreti Magici";
    details.open=!!expanded;
    details.append(summary);
    for (const spell of assignable) {
      const field=document.createElement("label"),select=document.createElement("select");
      field.className="expertise-grid";
      select.setAttribute("aria-label","Classe di "+spell.label);
      select.add(new Option("Da assegnare",""));
      for (const id of casters) select.add(new Option(id[0].toUpperCase()+id.slice(1),id));
      const tiers=bard?.options(spell) || [];
      const current=stored[spell.id];
      if (current && !tiers.includes(current)) select.add(new Option("Segreto "+current+"° · non disponibile","secret-"+current));
      for (const tier of tiers) select.add(new Option(tier===6?"Sapienza · 6°":"Segreti Magici · "+tier+"°","secret-"+tier));
      select.value=current?"secret-"+current:spell.bookClass || "";
      select.onchange=()=>{
        const tier=Number(select.value.split("secret-")[1]);
        if (tier && !tiers.includes(tier)) return;
        draftSpellbook=sanitizeSpellbook({...draftSpellbook,
          bardSecrets:{...stored,[spell.id]:tier || undefined},
          classBySpell:{...draftSpellbook.classBySpell,[spell.id]:tier?"bardo":select.value}});
        renderSpellbookEditor();
      };
      field.append(spell.label,select);
      details.append(field);
    }
    third.append(details);
  }
  for (const [status,label,action,classId] of [
    [ranger,"Incantesimo da Ranger da apprendere","Apprendi da Ranger","ranger"],
    [sorcerer,"Incantesimo o trucchetto da Stregone","Apprendi da Stregone","stregone"],
    [wizard,"Incantesimo o trucchetto da Mago","Aggiungi da Mago","mago"],
    [druid,"Incantesimo o trucchetto da Druido","Aggiungi da Druido","druido"],
    [cleric,"Incantesimo o trucchetto da Chierico","Aggiungi da Chierico","chierico"],
    [paladin,"Incantesimo da Paladino da preparare","Prepara da Paladino","paladino"],
  ]) {
    if (!status?.choices.length) continue;
    const field=document.createElement("div"),select=document.createElement("select"),add=document.createElement("button");
    field.className="expertise-grid";
    select.setAttribute("aria-label",label);
    const spells=status.choices.map(spellbookSpell).sort((a,b)=>a.level-b.level || a.label.localeCompare(b.label,"it"));
    for (const spell of spells) select.add(new Option(spell.level+"° · "+spell.label,spell.id));
    add.type="button";
    add.textContent=action;
    add.disabled=draftSpellbook.spellIds.length>=MAX_SPELLBOOK_SPELLS;
    add.onclick=()=>{
      if (!status.choices.includes(select.value)) return;
      draftSpellbook=sanitizeSpellbook({...draftSpellbook,spellIds:[...draftSpellbook.spellIds,select.value],
        classBySpell:{...draftSpellbook.classBySpell,[select.value]:classId}});
      setSpellbookEditStatus("Aggiunto "+spellbookSpell(select.value).label+". Premi Salva per conservarlo.","success");
      renderSpellbookEditor();
    };
    if (status.classId==="ranger-revised") {
      const replace=document.createElement("select");
      replace.setAttribute("aria-label","Sostituzione Ranger Revised");
      replace.add(new Option("Apprendi · sostituisci al passaggio di livello",""));
      for (const id of status.replacements) replace.add(new Option("Sostituisci "+spellbookSpell(id).label,id));
      replace.onchange=()=>{add.disabled=!replace.value && (status.count>=status.limit || draftSpellbook.spellIds.length>=MAX_SPELLBOOK_SPELLS);};
      replace.onchange();
      add.onclick=()=>{
        draftSpellbook=sanitizeSpellbook(revisedSpellChange(bookProfile,profile,select.value,replace.value));
        setSpellbookEditStatus("Libro UA aggiornato. Premi Salva per conservarlo.","success");
        renderSpellbookEditor();
      };
      field.append(replace);
    }
    field.append(select,add);
    if (classId==="stregone") {
      const current=divineMagicGrant(bookProfile);
      if (current) {
        const replace=document.createElement("button");
        replace.type="button";
        replace.textContent="Sostituisci "+spellbookSpell(current.spellId).label;
        replace.style.gridColumn="1 / -1";
        select.onchange=()=>{replace.hidden=!current.canReplace(select.value);};
        replace.onclick=()=>{
          const next=replaceDivineSpell(bookProfile,select.value);
          if (!next) return;
          draftSpellbook=next;
          setSpellbookEditStatus("Magia Divina aggiornata. Premi Salva per conservarla.","success");
          renderSpellbookEditor();
        };
        select.onchange();
        field.append(replace);
      }
    }
    third.append(field);
  }
  const grants=originSpellChoices(bookProfile).filter(row=>row.options.length);
  if (grants.length) {
    third.hidden=false;
    const details=document.createElement("details"),summary=document.createElement("summary");
    details.dataset.originSpells="";
    details.open=!!originOpen;
    summary.textContent="Sostituisci un incantesimo dell’origine";
    const field=document.createElement("div"),from=document.createElement("select"),to=document.createElement("select");
    const replace=document.createElement("button");
    field.className="expertise-grid";
    from.style.gridColumn="1 / -1";
    from.setAttribute("aria-label","Incantesimo di origine da sostituire");
    to.setAttribute("aria-label","Nuovo incantesimo di pari livello");
    replace.type="button";
    replace.textContent="Sostituisci";
    for (const row of grants) {
      const option=new Option(row.level+"° · "+spellbookSpell(row.spellId).label,row.original);
      option.dataset.spellId=row.spellId;
      from.add(option);
    }
    const showOptions=()=>{
      const row=grants.find(g=>g.original===from.value);
      to.replaceChildren(new Option("Scegli incantesimo…",""));
      for (const spell of row.options.map(spellbookSpell).sort((a,b)=>a.label.localeCompare(b.label,"it")))
        to.add(new Option(spell.label,spell.id));
      replace.disabled=true;
    };
    from.onchange=showOptions;
    to.onchange=()=>{replace.disabled=!to.value;};
    replace.onclick=()=>{
      const next=replaceOriginSpell(bookProfile,from.value,to.value);
      if (!next) return;
      draftSpellbook=next;
      setSpellbookEditStatus("Incantesimo sostituito. Premi Salva per confermare.","success");
      renderSpellbookEditor();
    };
    showOptions();
    field.append(from,to,replace);
    details.append(summary,field);
    third.append(details);
  }
  const granted = subclassGrantedSpells(bookProfile);
  const note = $("spellbookGrantedNote");
  note.hidden = !granted.length;
  const sources=[...new Set(granted.map(entry=>entry.source || "sottoclasse"))];
  note.textContent = sources.map(source=>"🔒 "+source+" · "+granted.filter(entry=>(entry.source || "sottoclasse")===source)
    .map(entry=>spellbookSpell(entry.spellId).label).join(", ")+".").join(" ");
  const suggestions = subclassSuggestedSpells(draft)
    .filter((entry) => !draftSpellbook.spellIds.includes(entry.spellId));
  const box = $("spellbookSuggestions");
  box.hidden = !suggestions.length;
  if (!suggestions.length) {
    box.replaceChildren();
    return;
  }
  const title = document.createElement("span");
  title.textContent = "Altri incantesimi tra cui scegliere. Aggiungi solo quelli appresi.";
  box.replaceChildren(title, ...suggestions.map((entry) => {
    const label = spellbookSpell(entry.spellId).label + (entry.restriction ? " (" + entry.restriction + ")" : "");
    const level = getSpellDefinition(entry.spellId)?.level;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = `+ ${label} · ${level ? level + "°" : "trucchetto"} · ${entry.source}`;
    button.title = `Aggiungi ${label} al libro (${entry.source})`;
    button.disabled = draftSpellbook.spellIds.length >= MAX_SPELLBOOK_SPELLS;
    button.addEventListener("click", () => {
      draftSpellbook = sanitizeSpellbook({ ...draftSpellbook, spellIds: [...draftSpellbook.spellIds, entry.spellId] });
      setSpellbookEditStatus(`Aggiunto: ${label}. Premi Salva per conservarlo.`, "success");
      renderSpellbookEditor();
    });
    return button;
  }));
}

function addSpellbookSpell() {
  const input = $("spellbookSearch");
  const query = input.value.trim();
  if (!query) return;
  const spell = getSpellDefinition(query);
  if (!spell) {
    setSpellbookEditStatus(`"${query}" non è nel catalogo: sceglilo dall'elenco.`, "error");
    return;
  }
  const label = spellbookSpell(spell.id).label;
  if (draftSpellbook.spellIds.includes(spell.id)) {
    setSpellbookEditStatus(`${label} è già nel libro.`, "error");
    return;
  }
  if (draftSpellbook.spellIds.length >= MAX_SPELLBOOK_SPELLS) {
    setSpellbookEditStatus(`Massimo ${MAX_SPELLBOOK_SPELLS} incantesimi.`, "error");
    return;
  }
  draftSpellbook = sanitizeSpellbook({ ...draftSpellbook, spellIds: [...draftSpellbook.spellIds, spell.id] });
  input.value = "";
  setSpellbookEditStatus(`Aggiunto: ${label}. Premi Salva per conservarlo.`, "success");
  renderSpellbookEditor();
  input.focus();
}

function populateQuickActionDatalists() {
  $("quickActionSpellOptions").replaceChildren(...spellOptions.map((entry) => {
    const option = document.createElement("option");
    option.value = entry.label;
    return option;
  }));
  $("quickActionConditionOptions").replaceChildren(...APPLICABLE_CONDITION_LIST.map((name) => {
    const option = document.createElement("option");
    option.value = name;
    option.label = formatConditionName(name);
    return option;
  }));
}

function syncQuickActionAddState() {
  const count = $("quickActionEditorList").querySelectorAll("[data-quick-action-row='1']").length;
  $("quickActionAdd").disabled = count >= MAX_QUICK_ACTIONS;
  $("quickActionAdd").title = count >= MAX_QUICK_ACTIONS
    ? `Massimo ${MAX_QUICK_ACTIONS} azioni rapide`
    : "Aggiungi azione rapida";
  const attackCount = $("attackEditorList").querySelectorAll("[data-quick-action-row='1']").length;
  $("attackAdd").disabled = attackCount >= MAX_QUICK_ACTION_ATTACKS;
  $("attackAdd").title = attackCount >= MAX_QUICK_ACTION_ATTACKS
    ? `Massimo ${MAX_QUICK_ACTION_ATTACKS} attacchi`
    : "Aggiungi attacco";
}

function quickActionFeatureOptions(currentId = "") {
  const available = getEnabledClassFeatures(profile)
    .filter((feature) => classFeatureRuntimeSupport(feature).ready);
  const byId = new Map(available.map((feature) => [feature.id, feature]));
  const current = CLASS_FEATURE_BY_ID.get(String(currentId || "").trim());
  if (current && !byId.has(current.id)) byId.set(current.id, current);
  return Array.from(byId.values())
    .sort((a, b) => classFeatureDisplayNameWithParent(a)
      .localeCompare(classFeatureDisplayNameWithParent(b), "it"));
}

// attack: a row of the Attacks tab (kind fixed to "attack", no Type field); otherwise a quick action row,
// whose Type offers no attack.
// Lotto BA3 di docs/STUDIO_GIOCO_ONLINE.md: the bonus to hit the sheet suggests for a weapon, from the form as it is now
// (modifiers and classes not saved yet count). None on a monster's card: its stat block prints its bonuses.
function draftStyleProfile() {
  return {characterBuild:collectCharacterBuildEditor(), classFeaturesConfigured:true,
    enabledClassFeatureIds:[...draftEnabledFeatureIds], feats:collectFeats()};
}
function formWeaponAttackBonusSuggestion(range) {
  if (draftMonsterProfile) return null;
  const abilityModifiers = sanitizeAbilityModifiers(
    Object.fromEntries(ABILITY_KEYS.map((key) => [key, $(`ability-${key}`)?.value ?? ""])),
  );
  return weaponAttackBonusSuggestion({ ...draftStyleProfile(), [ABILITY_MODIFIERS_FIELD]: abilityModifiers }, range);
}

// The attack rows' suggestions again, when the Attacchi tab shows while editing: modifiers or classes may have changed.
function refreshAttackBonusSuggestions() {
  for (const input of $("attackEditorList").querySelectorAll("[data-quick-action-field='attackBonus']")) {
    input.dispatchEvent(new Event("attack-bonus-suggestion"));
  }
}

function buildQuickActionEditorRow(action = null, { attack: attackRow = false } = {}) {
  const current = action || {
    id: quickActionId(),
    label: "",
    kind: attackRow ? "attack" : "spell",
    targetMode: "selection",
    launchMode: "auto",
    slotLevel: null,
    turns: null,
    conditionName: "",
    expiryMode: "manual",
    duration: null,
  };

  const row = document.createElement("div");
  row.className = "quick-action-editor-row";
  row.dataset.quickActionRow = "1";
  row.dataset.actionId = current.id || quickActionId();
  // A monster's attack fields (save, bonus, recharge…) have no input here yet: the row keeps them for the save.
  const monsterFields = quickActionMonsterAttackFields(current);
  if (Object.keys(monsterFields).length) row.dataset.monsterAttackFields = JSON.stringify(monsterFields);
  // A monster's innate spell with a recharge (Entangling Plants): no input either, kept for the save.
  if (current.kind === "spell" && Number.isInteger(current.recharge)) row.dataset.spellRecharge = String(current.recharge);

  const head = document.createElement("div");
  head.className = "quick-action-editor-head";
  const labelInput = document.createElement("input");
  labelInput.type = "text";
  labelInput.maxLength = 80;
  labelInput.placeholder = "Etichetta pulsante";
  labelInput.value = current.label || "";
  labelInput.dataset.quickActionField = "label";

  const tools = document.createElement("div");
  tools.className = "quick-action-editor-tools";
  const up = document.createElement("button");
  up.type = "button";
  up.textContent = "↑";
  up.title = "Sposta su";
  const down = document.createElement("button");
  down.type = "button";
  down.textContent = "↓";
  down.title = "Sposta giù";
  const remove = document.createElement("button");
  remove.type = "button";
  setIconContent(remove, "close.svg");
  remove.title = "Rimuovi";
  tools.append(up, down, remove);
  head.append(labelInput, tools);

  const grid = document.createElement("div");
  grid.className = "quick-action-editor-grid";
  const kindSelect = selectControl(attackRow ? [["attack", "Attacco"]] : [
    ["spell", "Incantesimo"],
    ["condition", "Condizione"],
    ["feature", "Capacità di classe"],
  ], attackRow ? "attack" : current.kind || "spell");
  kindSelect.dataset.quickActionField = "kind";
  const currentFeature = CLASS_FEATURE_BY_ID.get(current.featureId);
  const targetSelect = selectControl([
    ["selection", "Selezione corrente"],
    ["self", "Su di sé"],
  ], current.kind === "feature"
    ? classFeatureTargetMode(currentFeature)
    : current.targetMode || "selection");
  targetSelect.dataset.quickActionField = "targetMode";

  const referenceInput = document.createElement("input");
  referenceInput.type = "text";
  referenceInput.maxLength = 160;
  referenceInput.autocomplete = "off";
  referenceInput.spellcheck = false;
  referenceInput.value = quickActionReference(current);
  referenceInput.dataset.quickActionField = "reference";

  const featureOptions = [["", "Scegli capacità"]];
  for (const feature of quickActionFeatureOptions(current.featureId)) {
    featureOptions.push([feature.id, classFeatureDisplayNameWithParent(feature)]);
  }
  if (
    current.featureId
    && !featureOptions.some(([value]) => value === current.featureId)
  ) {
    featureOptions.push([current.featureId, current.featureId]);
  }
  const featureSelect = selectControl(featureOptions, current.featureId || "");
  featureSelect.dataset.quickActionField = "featureId";

  const launchModeSelect = selectControl([
    ["auto", "Lancia subito se possibile"],
    ["review", "Apri il pannello prima del lancio"],
  ], current.launchMode || "auto");
  launchModeSelect.dataset.quickActionField = "launchMode";

  const slotInput = document.createElement("input");
  slotInput.type = "number";
  slotInput.min = "1";
  slotInput.max = "9";
  slotInput.placeholder = "Catalogo";
  slotInput.value = current.slotLevel ?? "";
  slotInput.dataset.quickActionField = "slotLevel";

  const turnsInput = document.createElement("input");
  turnsInput.type = "number";
  turnsInput.min = "1";
  turnsInput.max = "999";
  turnsInput.placeholder = "Catalogo";
  turnsInput.value = current.turns ?? "";
  turnsInput.dataset.quickActionField = "turns";

  // The cost of a spell: a slot of the character, uses of its own (a feat, a species, an item: back at the long
  // rest) or nothing.
  const costSelect = selectControl([
    ["slot", "Slot incantesimo"],
    ["uses", "Usi propri"],
    ["free", "Gratuito"],
  ], current.cost || "slot");
  costSelect.dataset.quickActionField = "cost";
  const usesInput = document.createElement("input");
  usesInput.type = "number";
  usesInput.min = "1";
  usesInput.max = String(MAX_QUICK_ACTION_USES);
  usesInput.value = current.uses ?? "1";
  usesInput.dataset.quickActionField = "uses";

  const expirySelect = selectControl([
    ["manual", "Manuale"],
    ["rounds", "N round"],
    ["turn-start", "Inizio turno"],
    ["turn-end", "Fine turno"],
  ], current.expiryMode || "manual");
  expirySelect.dataset.quickActionField = "expiryMode";

  const durationInput = document.createElement("input");
  durationInput.type = "number";
  durationInput.min = "1";
  durationInput.max = "999";
  durationInput.value = current.duration ?? "1";
  durationInput.dataset.quickActionField = "duration";

  // An attack's source, one field for source and range: a melee or ranged weapon (components written here),
  // a cantrip (picked in the attack console among the cantrips ticked here; none ticked = all of them) or a leveled
  // attack spell (lotto L4, the same way, with its slot).
  const sourceSelect = selectControl([
    ["melee", "Arma da mischia"],
    ["ranged", "Arma a distanza"],
    ["cantrip", "Trucchetto"],
    ["spell", "Incantesimo d'attacco"],
  ], ["cantrip", "spell"].includes(current.source?.kind) ? current.source.kind : current.range === "ranged" ? "ranged" : "melee");
  sourceSelect.dataset.quickActionField = "attackSource";
  // A weapon attack's bonus to hit (lot BA1 of docs/STUDIO_GIOCO_ONLINE.md), shown by the attack console over the
  // damage («+5 al tiro»). A text box, so that «+5» reads as the sheet prints it.
  const attackBonusInput = document.createElement("input");
  attackBonusInput.type = "text";
  attackBonusInput.maxLength = 4;
  attackBonusInput.autocomplete = "off";
  attackBonusInput.placeholder = "es. +5";
  attackBonusInput.value = Number.isInteger(monsterFields.attackBonus)
    ? `${monsterFields.attackBonus >= 0 ? "+" : ""}${monsterFields.attackBonus}` : "";
  attackBonusInput.dataset.quickActionField = "attackBonus";
  // Section header shared by the attack sub-editors: a title, a muted hint aligned right.
  const sectionHead = (title, hint = "") => {
    const head = document.createElement("div");
    head.className = "quick-action-section-head";
    const titleNode = document.createElement("span");
    titleNode.textContent = title;
    head.append(titleNode);
    if (hint) {
      const hintNode = document.createElement("small");
      hintNode.textContent = hint;
      head.append(hintNode);
    }
    return head;
  };
  const cantripsBox = document.createElement("div");
  cantripsBox.className = "quick-action-section";
  cantripsBox.dataset.quickActionField = "cantrips";
  const cantripList = document.createElement("div");
  cantripList.className = "quick-action-check-grid";
  const knownCantrips = new Set(current.source?.spellIds || []);
  cantripList.append(...PC_ATTACK_CANTRIPS.map((cantrip) => {
    const option = document.createElement("label");
    option.className = "quick-action-check";
    // Booming Blade and Green-Flame Blade are cast with a melee weapon attack, not from the cantrip console.
    const weapon = cantrip.delivery === "weapon";
    option.title = weapon ? `${cantrip.name}: si usa dall'attacco con arma da mischia` : cantrip.name;
    const box = document.createElement("input");
    box.type = "checkbox";
    box.dataset.cantripId = cantrip.spellId;
    box.checked = knownCantrips.has(cantrip.spellId);
    const name = document.createElement("span");
    name.textContent = weapon ? `${cantrip.name} (arma)` : cantrip.name;
    option.append(box, name);
    return option;
  }));
  cantripsBox.append(sectionHead("Trucchetti conosciuti", "nessuno spuntato: tutti"), cantripList);
  const attackSpellsBox = document.createElement("div");
  attackSpellsBox.className = "quick-action-section";
  attackSpellsBox.dataset.quickActionField = "attackSpells";
  const attackSpellList = document.createElement("div");
  attackSpellList.className = "quick-action-check-grid";
  const knownAttackSpells = new Set(current.source?.kind === "spell" ? current.source.spellIds || [] : []);
  attackSpellList.append(...PC_ATTACK_SPELLS.map((spell) => {
    const option = document.createElement("label");
    option.className = "quick-action-check";
    option.title = spell.name;
    const box = document.createElement("input");
    box.type = "checkbox";
    box.dataset.attackSpellId = spell.spellId;
    box.checked = knownAttackSpells.has(spell.spellId);
    const name = document.createElement("span");
    name.textContent = `${spell.name} (${spell.level}°)`;
    option.append(box, name);
    return option;
  }));
  attackSpellsBox.append(sectionHead("Incantesimi conosciuti", "nessuno spuntato: tutti"), attackSpellList);

  // Attack components: the damage type and an optional formula shown as a hint (never evaluated).
  const componentsBox = document.createElement("div");
  componentsBox.className = "quick-action-section";
  componentsBox.dataset.quickActionField = "components";
  const componentRows = document.createElement("div");
  componentRows.className = "quick-action-component-list";
  const addComponent = document.createElement("button");
  addComponent.type = "button";
  addComponent.className = "quick-action-add";
  addComponent.textContent = "+ Componente";
  // A monster's save without damage (Frightful Presence: a condition on a failed save) keeps no component.
  const damagelessSave = !!monsterFields.onFail;
  const syncComponentState = () => {
    const rows = componentRows.querySelectorAll("[data-attack-component='1']");
    addComponent.disabled = rows.length >= MAX_QUICK_ACTION_ATTACK_COMPONENTS;
    rows.forEach((componentRow) => {
      componentRow.querySelector("button").disabled = rows.length <= 1 && !damagelessSave;
    });
  };
  const addComponentRow = (component = {}) => {
    const componentRow = document.createElement("div");
    componentRow.dataset.attackComponent = "1";
    componentRow.className = "quick-action-component-row";
    const typeSelect = selectControl(
      DAMAGE_TYPES.map((type) => [type.id, type.label.charAt(0).toUpperCase() + type.label.slice(1)]),
      component.type || "slashing",
    );
    typeSelect.dataset.componentField = "type";
    typeSelect.setAttribute("aria-label", "Tipo di danno");
    const formulaInput = document.createElement("input");
    formulaInput.type = "text";
    formulaInput.maxLength = 24;
    formulaInput.placeholder = "es. 1d8+3";
    formulaInput.value = component.formula || "";
    formulaInput.dataset.componentField = "formula";
    formulaInput.setAttribute("aria-label", "Formula (promemoria)");
    const removeComponent = document.createElement("button");
    removeComponent.type = "button";
    removeComponent.className = "quick-action-icon-button";
    setIconContent(removeComponent, "close.svg");
    removeComponent.title = "Rimuovi componente";
    removeComponent.setAttribute("aria-label", "Rimuovi componente");
    removeComponent.addEventListener("click", () => {
      componentRow.remove();
      syncComponentState();
    });
    componentRow.append(typeSelect, formulaInput, removeComponent);
    componentRows.appendChild(componentRow);
    syncComponentState();
  };
  addComponent.addEventListener("click", () => addComponentRow());
  (current.kind === "attack" && current.components?.length ? current.components : damagelessSave ? [] : [{}]).forEach(addComponentRow);
  componentsBox.append(sectionHead("Componenti di danno", "formula solo come promemoria"), componentRows, addComponent);

  const makeLabel = (text, control, className = "") => {
    const label = document.createElement("label");
    if (className) label.className = className;
    label.append(text, control);
    return label;
  };
  const kindLabel = makeLabel("Tipo", kindSelect);
  kindLabel.hidden = attackRow;
  const targetLabel = makeLabel("Bersaglio", targetSelect);
  const referenceLabel = makeLabel("Incantesimo", referenceInput, "wide");
  const featureLabel = makeLabel("Capacità", featureSelect, "wide");
  const launchModeLabel = makeLabel("Lancio", launchModeSelect);
  const slotLabel = makeLabel("Slot", slotInput);
  const turnsLabel = makeLabel("Durata in round", turnsInput);
  const costLabel = makeLabel("Costo", costSelect);
  const usesLabel = makeLabel("Usi per riposo lungo", usesInput);
  const expiryLabel = makeLabel("Scadenza", expirySelect);
  const durationLabel = makeLabel("Occorrenze", durationInput);
  const sourceLabel = makeLabel("Fonte", sourceSelect);
  const attackBonusLabel = makeLabel("Bonus al tiro", attackBonusInput);
  const monkWeapon = document.createElement("select");
  monkWeapon.dataset.quickActionField = "monkWeapon";
  monkWeapon.add(new Option("Altro", ""));
  monkWeapon.add(new Option("Colpo senz’armi", "unarmed"));
  monkWeapon.add(new Option("Arma da monaco", "weapon"));
  const dedicated = new Option("Arma dedicata", "dedicated");
  monkWeapon.add(dedicated);
  monkWeapon.value = current.monkWeapon || "";
  monkWeapon.addEventListener("change", () => {
    if (monkWeapon.value !== "dedicated") return;
    for (const other of $("attackEditorList").querySelectorAll("[data-quick-action-field='monkWeapon']")) {
      if (other !== monkWeapon && other.value === "dedicated") other.value = "";
    }
  });
  const typeKensei = document.createElement("input");
  typeKensei.setAttribute("list","kensei-types");
  typeKensei.maxLength=60;
  typeKensei.dataset.quickActionField="kenseiWeapon";
  typeKensei.value=current.kenseiWeapon || "";
  const typeKenseiLabel=makeLabel("Tipo da kensei",typeKensei);
  const fixedKensei=document.createElement("input");
  fixedKensei.type="checkbox";
  fixedKensei.dataset.quickActionField="kenseiFixed";
  fixedKensei.checked=!!current.kenseiFixed;
  const fixedKenseiLabel=makeLabel("Bonus magico a tiro e danni già presente",fixedKensei);
  const styleSelect=document.createElement("select");
  styleSelect.dataset.quickActionField="fightingStyle";
  styleSelect.add(new Option("Nessuna modifica ai danni",""));
  for (const [value,,label] of styleOptions) styleSelect.add(new Option(label,value));
  styleSelect.value=current.fightingStyle || "";
  const sneakWeapon=document.createElement("select");
  sneakWeapon.dataset.quickActionField="sneakWeapon";
  for (const [value,label] of [["","Da verificare"],["finesse","Accurata"],["ranged","Arma a distanza"],["other","Nessuna delle due"]])
    sneakWeapon.add(new Option(label,value));
  sneakWeapon.value=current.sneakWeapon || "";
  const sneakLabel=makeLabel("Attacco Furtivo · arma",sneakWeapon);
  sneakLabel.title="Lanciare un’arma da mischia non la rende un’arma a distanza.";
  const weaponAbility=document.createElement("select");
  weaponAbility.dataset.quickActionField="weaponAbility";
  for (const [label,value] of [["Da verificare al colpo",""],["Forza","str"],["Destrezza","dex"],["Altra caratteristica","other"]])
    weaponAbility.add(new Option(label,value));
  weaponAbility.value=current.weaponAbility || "";
  const weaponAbilityLabel=makeLabel("Barbaro · mischia con",weaponAbility);
  weaponAbilityLabel.title="Con Forza, Attacchi propone il danno dell’Ira in aggiunta al totale inserito.";
  const styleLabel=makeLabel("Stile · solo se manca nel totale",styleSelect);
  const monkLabel = makeLabel("Arti Marziali", monkWeapon);
  monkLabel.title = "Spada corta o arma semplice da mischia senza le proprietà pesante e a due mani.";
  const arrow=document.createElement("input");
  arrow.type="checkbox";
  arrow.dataset.quickActionField="magicArrow";
  arrow.checked=current.magicArrow===true;
  const arrowLabel=makeLabel("Freccia Magica · arco corto o lungo",arrow);
  arrowLabel.title="Rende magiche le frecce contro resistenze e immunità. Dopo un tiro mancato puoi scegliere Tiro Curvo in Attacchi.";
  const bonded=document.createElement("input");
  bonded.type="checkbox";
  bonded.dataset.quickActionField="bondedWeapon";
  bonded.checked=current.bondedWeapon===true;
  const bondLabel=makeLabel("Arma vincolata",bonded);
  bondLabel.title="Rituale di un’ora. Fino a due armi, una sola per richiamo.";
  bonded.addEventListener("change",()=>{
    if (bonded.checked && $("attackEditorList").querySelectorAll("[data-quick-action-field='bondedWeapon']:checked").length>2) {
      bonded.checked=false;
      bonded.setCustomValidity("Sciogli prima un altro vincolo.");
      bonded.reportValidity();
      bonded.setCustomValidity("");
    }
  });
  const pactWeapon = document.createElement("input");
  pactWeapon.type = "checkbox";
  pactWeapon.dataset.quickActionField = "pactWeapon";
  pactWeapon.checked = current.pactWeapon === true;
  const pactLabel = makeLabel("Arma del patto", pactWeapon);
  pactLabel.title = "Una sola arma alla volta. Il patto la rende magica contro le difese non magiche.";
  pactWeapon.addEventListener("change", () => {
    if (!pactWeapon.checked) return;
    for (const other of $("attackEditorList").querySelectorAll("[data-quick-action-field='pactWeapon']")) {
      if (other !== pactWeapon) other.checked = false;
    }
  });
  // Lotto BA3: under an empty box, the bonus the sheet suggests. Only a click writes it: a finesse or magic weapon, or a
  // fighting style, the sheet cannot know.
  const attackBonusSuggestion = document.createElement("button");
  attackBonusSuggestion.type = "button";
  attackBonusSuggestion.className = "attack-bonus-suggestion";
  attackBonusSuggestion.hidden = true;
  attackBonusSuggestion.title = "Dalla scheda. Armi accurate o magiche e stili di combattimento restano da controllare.";
  const syncAttackBonusSuggestion = () => {
    const styles=fightingStyles(draftStyleProfile());
    for (const [value,key] of styleOptions) {
      const option=Array.from(styleSelect.options).find(entry=>entry.value===value);
      option.disabled=!styles.has(key) || (value==="great" && sourceSelect.value==="ranged") || (value==="thrown" && sourceSelect.value!=="ranged");
      option.hidden=option.disabled && !option.selected;
    }
    sneakLabel.hidden=attackBonusLabel.hidden || !!draftMonsterProfile || !collectCharacterBuildEditor().some(c=>c.classId==="ladro");
    weaponAbilityLabel.hidden=attackBonusLabel.hidden || sourceSelect.value==="ranged" || !!draftMonsterProfile ||
      !collectCharacterBuildEditor().some(c=>c.classId==="barbaro");
    styleLabel.hidden=attackBonusLabel.hidden || !!draftMonsterProfile ||
      (!styleSelect.value && !styleOptions.some(([,key])=>styles.has(key)));
    typeKenseiLabel.hidden=fixedKenseiLabel.hidden=attackBonusLabel.hidden || !draftEnabledFeatureIds.has(WEAPONS);
    dedicated.disabled = !draftEnabledFeatureIds.has(DEDICATED);
    dedicated.hidden = dedicated.disabled && !dedicated.selected;
    monkLabel.hidden = attackBonusLabel.hidden || !collectCharacterBuildEditor().some(c => c.classId === "monaco");
    arrowLabel.hidden=attackBonusLabel.hidden || sourceSelect.value!=="ranged" || !draftEnabledFeatureIds.has(MAGIC_ARROW);
    bondLabel.hidden=attackBonusLabel.hidden || !draftEnabledFeatureIds.has(BOND);
    pactLabel.hidden = attackBonusLabel.hidden || !draftEnabledFeatureIds.has("warlock-dono-del-patto-patto-della-lama");
    const suggestion = attackBonusInput.value.trim() || monsterFields.save
      ? null : formWeaponAttackBonusSuggestion(sourceSelect.value === "ranged" ? "ranged" : "melee");
    attackBonusSuggestion.hidden = !suggestion;
    if (!suggestion) return;
    const signed = (value) => `${value >= 0 ? "+" : ""}${value}`;
    attackBonusSuggestion.dataset.value = signed(suggestion.bonus);
    attackBonusSuggestion.textContent = `Usa ${signed(suggestion.bonus)} · ${suggestion.ability === "dex" ? "Des" : "For"} `
      + `${signed(suggestion.modifier)}, comp. ${signed(suggestion.proficiency)}${suggestion.archery?" · Tiro +2":""}`;
  };
  attackBonusSuggestion.addEventListener("click", () => {
    attackBonusInput.value = attackBonusSuggestion.dataset.value || "";
    syncAttackBonusSuggestion();
    attackBonusInput.focus();
  });
  attackBonusInput.addEventListener("input", syncAttackBonusSuggestion);
  attackBonusInput.addEventListener("attack-bonus-suggestion", syncAttackBonusSuggestion);
  attackBonusLabel.append(attackBonusSuggestion);
  grid.append(
    kindLabel,
    sourceLabel,
    attackBonusLabel,
    pactLabel, bondLabel, arrowLabel,
    monkLabel, weaponAbilityLabel, sneakLabel, styleLabel,
    typeKenseiLabel, fixedKenseiLabel,
    targetLabel,
    referenceLabel,
    featureLabel,
    launchModeLabel,
    slotLabel,
    turnsLabel,
    costLabel,
    usesLabel,
    expiryLabel,
    durationLabel,
    componentsBox,
    cantripsBox,
    attackSpellsBox,
  );

  const syncKind = () => {
    const spell = kindSelect.value === "spell";
    const feature = kindSelect.value === "feature";
    const attack = kindSelect.value === "attack";
    const selectedFeature = CLASS_FEATURE_BY_ID.get(featureSelect.value);
    referenceLabel.firstChild.textContent = spell ? "Incantesimo" : "Condizione";
    referenceLabel.hidden = feature || attack;
    featureLabel.hidden = !feature;
    if (feature || attack) referenceInput.removeAttribute("list");
    else referenceInput.setAttribute(
      "list",
      spell ? "quickActionSpellOptions" : "quickActionConditionOptions",
    );
    targetSelect.disabled = feature || attack;
    if (feature && selectedFeature) {
      targetSelect.value = classFeatureTargetMode(selectedFeature);
    }
    if (attack) targetSelect.value = "selection";
    launchModeLabel.hidden = !spell;
    slotLabel.hidden = !spell;
    turnsLabel.hidden = !spell;
    costLabel.hidden = !spell;
    usesLabel.hidden = !spell || costSelect.value !== "uses";
    expiryLabel.hidden = spell || feature || attack;
    durationLabel.hidden = spell || feature || attack || expirySelect.value === "manual";
    const cantrip = attack && sourceSelect.value === "cantrip";
    // An attack's target is always picked in the attack console: no target field here.
    targetLabel.hidden = attack;
    sourceLabel.hidden = !attack;
    const attackSpell = attack && sourceSelect.value === "spell";
    componentsBox.hidden = !attack || cantrip || attackSpell;
    cantripsBox.hidden = !cantrip;
    attackSpellsBox.hidden = !attackSpell;
    // Weapons only: a cantrip or a spell takes the card's spell attack bonus, a save action has no attack roll.
    attackBonusLabel.hidden = !attack || cantrip || attackSpell || !!monsterFields.save;
    syncAttackBonusSuggestion();
  };

  kindSelect.addEventListener("change", () => {
    referenceInput.value = "";
    if (!labelInput.value.trim()) labelInput.value = "";
    syncKind();
    (kindSelect.value === "feature" ? featureSelect
      : kindSelect.value === "attack" ? labelInput : referenceInput).focus();
  });
  featureSelect.addEventListener("change", () => {
    const feature = CLASS_FEATURE_BY_ID.get(featureSelect.value);
    if (feature) {
      targetSelect.value = classFeatureTargetMode(feature);
      if (!labelInput.value.trim()) labelInput.value = classFeatureDisplayNameWithParent(feature);
    }
    syncKind();
  });
  referenceInput.addEventListener("change", () => {
    if (kindSelect.value === "spell") {
      const spell = getSpellDefinition(referenceInput.value);
      if (spell) {
        referenceInput.value = spell.catalogLabel || spell.displayName || spell.name;
        if (!labelInput.value.trim()) labelInput.value = spell.displayName || spell.name;
      }
    } else if (kindSelect.value === "condition" && !labelInput.value.trim()) {
      labelInput.value = referenceInput.value.trim();
    }
  });
  expirySelect.addEventListener("change", syncKind);
  sourceSelect.addEventListener("change", syncKind);
  costSelect.addEventListener("change", syncKind);
  up.addEventListener("click", () => {
    const previous = row.previousElementSibling;
    if (previous) previous.before(row);
  });
  down.addEventListener("click", () => {
    const next = row.nextElementSibling;
    if (next) next.after(row);
  });
  remove.addEventListener("click", () => {
    row.remove();
    syncQuickActionAddState();
  });

  row.append(head, grid);
  syncKind();
  return row;
}

function buildQuickActionEditor() {
  const actions = Array.isArray(profile?.quickActions) ? profile.quickActions : [];
  $("quickActionEditorList").replaceChildren(...actions
    .filter((action) => !isAttackQuickAction(action))
    .map((action) => buildQuickActionEditorRow(action)));
  $("attackEditorList").replaceChildren(...actions
    .filter(isAttackQuickAction)
    .map((action) => buildQuickActionEditorRow(action, { attack: true })));
  $("attackImportText").value = "";
  $("attackImportStatus").textContent = "";
  $("attackImportStatus").dataset.tone = "";
  setAttackImportOpen(false);
  syncQuickActionAddState();
}

// Attacks pasted as a block (prepared from a character sheet) become editor rows: nothing is saved until
// Salva. A row whose name is already in the list is skipped, so an import never duplicates or overwrites.
function setAttackImportOpen(open) {
  $("attackImport").hidden = !open;
  $("attackImportToggle").setAttribute("aria-expanded", open ? "true" : "false");
  if (open) $("attackImportText").focus();
}

function importAttacks() {
  const status = $("attackImportStatus");
  const { attacks, invalid, error } = parseQuickActionAttackImport($("attackImportText").value);
  if (error) {
    status.textContent = error;
    status.dataset.tone = "error";
    return;
  }
  const list = $("attackEditorList");
  const nameKey = (value) => String(value || "").trim().toLocaleLowerCase("it");
  const names = new Set(Array.from(list.querySelectorAll("[data-quick-action-row='1'] [data-quick-action-field='label']"))
    .map((input) => nameKey(input.value)));
  let added = 0;
  let duplicates = 0;
  let overLimit = 0;
  for (const attack of attacks) {
    if (names.has(nameKey(attack.label))) {
      duplicates += 1;
      continue;
    }
    if (list.querySelectorAll("[data-quick-action-row='1']").length >= MAX_QUICK_ACTION_ATTACKS) {
      overLimit += 1;
      continue;
    }
    list.appendChild(buildQuickActionEditorRow({ ...attack, id: quickActionId() }, { attack: true }));
    names.add(nameKey(attack.label));
    added += 1;
  }
  syncQuickActionAddState();
  const notes = [
    duplicates ? `${duplicates} già ${duplicates === 1 ? "presente" : "presenti"} (stesso nome)` : "",
    overLimit ? `${overLimit} oltre il limite di ${MAX_QUICK_ACTION_ATTACKS}` : "",
    invalid ? `${invalid} non ${invalid === 1 ? "valido" : "validi"}` : "",
  ].filter(Boolean);
  status.textContent = `${added ? `${added === 1 ? "Aggiunto 1 attacco" : `Aggiunti ${added} attacchi`}: controllali e premi Salva.` : "Nessun attacco aggiunto."}${notes.length ? ` Saltati: ${notes.join(", ")}.` : ""}`;
  status.dataset.tone = added ? "success" : "error";
  if (added) {
    $("attackImportText").value = "";
    setAttackImportOpen(false);
  }
}

// Character sheet import: a JSON block read into sections; the GM picks some and they fill the editor
// on every tab. Nothing is saved until Salva, as with the Attacks import.
let sheetImportResult = null;
// 5eTools' documents loaded while editing (files and pasted blocks, fase 2, lotto 3): the picker lists their monsters and
// the derived ones find their base among all of them. Only in memory, dropped when the edit starts again.
let fiveToolsInputs = [];
const MAX_FIVE_TOOLS_OPTIONS = 200;
// The books of the online archive this browser keeps (fase 3, lotto 4): their files join the loaded ones in the picker,
// listed first so a file the GM loads now wins over the kept copy.
let fiveToolsArchiveInputs = [];
let fiveToolsArchivePanel = null;
let fiveToolsLocalOptions = null;
const allFiveToolsInputs = () => [...fiveToolsArchiveInputs, ...fiveToolsInputs];
// The 2024 stat blocks, turned on in this browser's options (fase 3, lotto 6, decision D1).
const fiveTools2024 = () => fiveToolsOption("fiveTools2024") === true;
function fiveToolsOption(key) {
  try {
    fiveToolsLocalOptions ||= createLocalOptionsStore();
    return fiveToolsLocalOptions.readPersisted()?.tools?.[key] || "";
  } catch {
    return "";
  }
}
// ET-3 of the VTT: the VTT's copy of 5eTools comes before the addresses of the options (fiveToolsSource.js).
function fiveToolsArchiveBase(key = "fiveToolsArchive") {
  if (key === "fiveToolsArchive") return fiveToolsBase("archive", fiveToolsOption(key));
  if (key === "fiveToolsImages") return fiveToolsBase("images", fiveToolsOption(key));
  return fiveToolsOption(key);
}
void loadFiveToolsSource().then(() => fiveToolsArchivePanel?.render());
function archivePanel() {
  fiveToolsArchivePanel ||= createFiveToolsArchivePanel({
    container: $("sheetImportArchiveBody"),
    readBase: fiveToolsArchiveBase,
    readFallbackBase: () => fiveToolsFallbackBases("archive", fiveToolsOption("fiveToolsArchive")),
    allow2024: fiveTools2024,
    onChange: (data) => { fiveToolsArchiveInputs = data; renderFiveToolsPicker(); },
  });
  return fiveToolsArchivePanel;
}
// A monster's hit points chosen in the import, written after the sheet's Salva: { hp, overwrite, sameName } or null.
let pendingMonsterHitPoints = null;
// The token's new name from a monster's stat block, written after Salva (fase 4, lotto 2), or "".
let pendingMonsterName = "";
// The monster's 5eTools portrait as the token's image, written after Salva (fase 4, lotto 3): { url, width, height } or null.
let pendingMonsterPortrait = null;
// The monster's size for its token on the map, written after Salva on it and its namesakes: a key of MONSTER_TOKEN_SIZES or "".
let pendingMonsterTokenSize = "";
// The monster's full stat block, kept in this browser after Salva (fase 4, lotto 4b): a record or null.
let pendingMonsterText = null;
// The tracker's Leggendario mode from the stat block, set after Salva (fase 4, lotto 5): { actions, resistances } or null.
let pendingMonsterLegendary = null;
// The full stat blocks kept in this browser, each reference read once (monsterStatblockTextLoader.js).
let monsterStatblockTextLoader = null;
const statblockTextLoader = () => (monsterStatblockTextLoader ||= createMonsterStatblockTextLoader());
// The import's automatic steps, remembered in this browser: rename the token, set its hit points, set its size.
const STATBLOCK_IMPORT_PREFS_KEY = `${ID}/statblock-import-prefs`;
function statblockImportPrefs() {
  try {
    const stored = JSON.parse(localStorage.getItem(STATBLOCK_IMPORT_PREFS_KEY) || "{}");
    return { rename: stored.rename !== false, hitPoints: stored.hitPoints !== false, tokenSize: stored.tokenSize !== false };
  } catch {
    return { rename: true, hitPoints: true, tokenSize: true };
  }
}
function rememberStatblockImportPrefs(prefs) {
  try { localStorage.setItem(STATBLOCK_IMPORT_PREFS_KEY, JSON.stringify(prefs)); } catch {}
}

// The namesakes of a monster's token get its stat block (fase 4, lotto 1); "" when there is nothing to copy.
// DG-4c of the VTT: «Salva per tutti» gives it to the tokens of the same monster (monsterModelTokenTargets); a monster's
// card without a reference keeps the copy to its namesakes.
async function shareMonsterStatblock(source, card, { isCurrent = () => true, sceneIdentity = null, targetsOf = monsterStatblockTargets } = {}) {
  const items = await OBR.scene.items.getItems();
  if (!isCurrent()) return "";
  const targets = targetsOf(items, source.id, card).filter((target) => !sameMonsterStatblock(getInitiativeCard(target), card));
  if (!targets.length) return "";
  const statblock = monsterStatblockOf(card);
  const failed = [];
  const filled = [];
  for (const target of targets) {
    if (!isCurrent()) break;
    try {
      // A partial update: the namesake keeps its own exhaustion base (its contributions are not taken off it).
      await saveInitiativeCard(target.id, target.name, statblock, { isCurrent, sceneIdentity, preserveExhaustion: true });
      if (!monsterModelTokenHasCard(target)) filled.push(target.id);
    } catch (error) {
      failed.push(`${target.name || target.id} (${error?.message || error})`);
    }
  }
  // A token that had no card gets the monster's hit points, size and Legendary too, as one entering the initiative.
  if (filled.length && isCurrent()) {
    try {
      const { applyHydratedMonsterExtras } = await import("./monsterHydrationExtras.js");
      await applyHydratedMonsterExtras({ hydratedIds: filled, isCurrent });
    } catch (error) {
      console.warn("[initiative-card] namesakes' extras:", error?.message || error);
    }
  }
  const copied = targets.length - failed.length;
  return [copied ? `Statblock copiato su ${copied} ${copied === 1 ? "altro token" : "altri token"} «${source.name}».` : "",
    failed.length ? `Non copiato su: ${failed.join(", ")}.` : ""].filter(Boolean).join(" ");
}

function setSheetImportStatus(message = "", tone = "") {
  $("sheetImportStatus").textContent = message;
  $("sheetImportStatus").dataset.tone = tone;
}

function resetSheetImport() {
  sheetImportResult = null;
  $("sheetImportSections").replaceChildren();
  $("sheetImportSections").hidden = true;
  $("sheetImportApplyRow").hidden = true;
  setSheetImportStatus();
}

function setSheetImportOpen(open) {
  $("sheetImport").hidden = !open;
  $("sheetImportToggle").setAttribute("aria-expanded", open ? "true" : "false");
  if (!open) {
    $("sheetImportText").value = "";
    resetSheetImport();
    return;
  }
  $("sheetImportText").focus();
  // The kept books of the online archive: their monsters in the picker at once, no network.
  void archivePanel().refresh().catch((error) => console.warn("[5etools] archive:", error?.message || error));
}

function sheetImportNames() {
  return {
    classNameOf: (classId) => CLASS_FEATURE_CLASSES.find((entry) => entry.id === classId)?.name || classId,
    subclassNameOf: (classId, subclassId) => getClassFeatureSubclasses(classId)
      .find((entry) => entry.id === subclassId)?.name || "",
    spellNameOf: (spellId) => spellbookSpell(spellId).label,
  };
}

// Each read of the panel (Leggi, a monster of the picker): a text read that ends after a newer read shows nothing.
let sheetImportReadSerial = 0;

function readSheetImport() {
  const serial = ++sheetImportReadSerial;
  resetSheetImport();
  // A new block replaces the hit points chosen from the previous one; closing the panel after Applica keeps them.
  pendingMonsterHitPoints = null;
  pendingMonsterName = "";
  pendingMonsterPortrait = null;
  pendingMonsterTokenSize = "";
  pendingMonsterText = null;
  pendingMonsterLegendary = null;
  const text = $("sheetImportText").value;
  // 5eTools' JSON (a monster, a list, a bestiary): its monsters join the picker; one alone is read at once.
  let data = null;
  try { data = JSON.parse(text); } catch {}
  // Not JSON: a stat block pasted as text (statblock da testo, lotto ST2), or the JSON's error as before.
  if (data === null && text.trim()) {
    void readTextImport(text, serial);
    return;
  }
  if (data && isFiveToolsData(data)) {
    fiveToolsInputs.push(data);
    const { monsters: pasted, excluded2024 } = fiveToolsCollection([data], { allow2024: fiveTools2024() });
    renderFiveToolsPicker(pasted.length === 1 ? pasted[0] : null);
    if (pasted.length === 1) void readFiveToolsMonster(pasted[0]);
    else if (pasted.length) setSheetImportStatus("Scegli il mostro nell'elenco.");
    else setSheetImportStatus(excluded2024 ? "Mostri delle regole 2024: per importarli accendi «Anche i mostri delle regole 2024» in Dati → Fonti (si giocano con le regole 2014 del plugin)." : "Nel blocco non c'è nessun mostro.", "error");
    return;
  }
  const parsed = parseCharacterSheetImport(text);
  // A stat block of the plugin's format with its full text ("text"): kept like a 5eTools monster's (lotto 4b).
  if (parsed.monster?.ref && typeof data?.text === "string") parsed.statblockText = monsterStatblockTextRecord({ ref: parsed.monster.ref, name: parsed.name, text: data.text });
  renderSheetImportResult(parsed);
}

// A stat block pasted as text (statblock da testo, lotto ST2): read by the parser into a 5eTools monster and then as one
// of 5eTools (decision D1), its profile "manual" with the reference "Nome|testo" (D4), the monster as read kept for the
// GM after Salva (D5). The reader loads only now. A text that is no stat block gets the JSON's error, as before.
async function readTextImport(text, serial) {
  let reader = null;
  try {
    reader = await import("./monsterStatblockTextImportCore.js");
  } catch (error) {
    console.warn("[statblock] lettore del testo:", error?.message || error);
  }
  if (serial !== sheetImportReadSerial) return;
  if (!reader?.looksLikeStatblockText(text)) {
    renderSheetImportResult(parseCharacterSheetImport(text));
    return;
  }
  const converted = reader.statblockTextImport(text, { allow2024: fiveTools2024() });
  if (converted.error) {
    setSheetImportStatus(converted.error, "error");
    return;
  }
  const parsed = parseCharacterSheetImport(JSON.stringify(converted.block));
  parsed.statblockText = monsterStatblockTextRecord({ ref: converted.block.ref, name: converted.block.name, fiveTools: converted.monster });
  renderSheetImportResult(parsed, { summary: converted.summary, report: converted.report });
}

// The loaded files: each one's monsters join the picker; a file that is not JSON is named in the status.
async function loadSheetImportFiles(files) {
  if (files?.length===1) {
    const text=await files[0].text();
    let data;
    try {data=JSON.parse(text);} catch {}
    if (data && !isFiveToolsData(data)) {
      $("sheetImportText").value=text;
      readSheetImport();
      return;
    }
  }
  const failed = [];
  let added = 0;
  for (const file of Array.from(files || [])) {
    try {
      const data = JSON.parse(await file.text());
      const monsters = fiveToolsMonsters(data);
      if (!monsters.length) throw new Error("nessun mostro");
      fiveToolsInputs.push(data);
      added += monsters.length;
    } catch {
      failed.push(file.name);
    }
  }
  const { monsters } = fiveToolsCollection(allFiveToolsInputs(), { allow2024: fiveTools2024() });
  renderFiveToolsPicker(monsters.length === 1 ? monsters[0] : null);
  if (monsters.length === 1 && !failed.length) void readFiveToolsMonster(monsters[0]);
  else setSheetImportStatus([added ? "Scegli il mostro nell'elenco." : "", failed.length ? `Non letti (non sono JSON di 5eTools): ${failed.join(", ")}.` : ""]
    .filter(Boolean).join(" "), failed.length ? "error" : "");
}

// The picker: the monsters matching the search (at most 200), their count and books, the 2024 ones left out.
function renderFiveToolsPicker(selected = null) {
  const collection = fiveToolsCollection(allFiveToolsInputs(), { allow2024: fiveTools2024() });
  $("sheetImportPicker").hidden = !collection.monsters.length;
  if (!collection.monsters.length) return;
  const select = $("sheetImportMonster");
  const keep = selected || collection.monsters.find((monster) => fiveToolsMonsterLabel(monster) === select.value) || null;
  const matches = fiveToolsSearch(collection.monsters, $("sheetImportSearch").value, MAX_FIVE_TOOLS_OPTIONS);
  select.replaceChildren(...matches.map((monster) => {
    const option = document.createElement("option");
    option.value = fiveToolsMonsterLabel(monster);
    option.textContent = fiveToolsMonsterLabel(monster);
    return option;
  }));
  if (keep && matches.includes(keep)) select.value = fiveToolsMonsterLabel(keep);
  const total = fiveToolsSearch(collection.monsters, $("sheetImportSearch").value, Infinity).length;
  $("sheetImportPool").textContent = [
    `${collection.monsters.length} ${collection.monsters.length === 1 ? "mostro" : "mostri"} (${collection.sources.join(", ")})`,
    total > matches.length ? `ne mostro ${matches.length} su ${total}: affina la ricerca` : "",
    collection.excluded2024 ? `${collection.excluded2024} delle regole 2024 esclusi` : "",
  ].filter(Boolean).join(" · ");
}

// A 5eTools monster read into the sections, as a pasted stat block, with the line of what the console registers and
// what stays at the table.
async function readFiveToolsMonster(monster, { retried = false } = {}) {
  ++sheetImportReadSerial;
  resetSheetImport();
  pendingMonsterHitPoints = null;
  pendingMonsterName = "";
  pendingMonsterPortrait = null;
  pendingMonsterTokenSize = "";
  pendingMonsterText = null;
  pendingMonsterLegendary = null;
  const { pool } = fiveToolsCollection(allFiveToolsInputs());
  const converted = fiveToolsMonsterToStatblock(monster, { pool, allow2024: fiveTools2024() });
  // A derived monster whose base is in a book not kept yet: the archive downloads it, once (decision D2).
  if (converted.missingSource && !retried && archivePanel().hasBase()) {
    setSheetImportStatus(`Scarico dall'archivio il libro della base (${converted.missingSource})…`);
    if (await archivePanel().ensureSource(converted.missingSource)) return readFiveToolsMonster(monster, { retried: true });
  }
  if (converted.error) {
    setSheetImportStatus(converted.error, "error");
    return;
  }
  const parsed = parseCharacterSheetImport(JSON.stringify(converted.block));
  parsed.statblockText = monsterStatblockTextRecord({ ref: converted.block.ref, name: converted.block.name, fiveTools: converted.monster });
  renderSheetImportResult(parsed, {
    summary: fiveToolsImportSummary(converted, monster),
    report: converted.report,
    // ET-3 of the VTT: the copy's portrait, else the options' mirror, else the copy's source on GitHub (a book just added,
    // its images not yet copied).
    portrait: [...new Set([fiveToolsArchiveBase("fiveToolsImages"), ...fiveToolsFallbackBases("images", fiveToolsOption("fiveToolsImages"))]
      .map((base) => fiveToolsTokenUrl(base, converted.block.portrait?.fiveTools)).filter(Boolean))],
  });
}

// The sections of a read block (a sheet, a stat block, a 5eTools monster) with their checkboxes; summary and report:
// the 5eTools line and what stays at the table.
function renderSheetImportResult(result, { summary = "", report = [], portrait = "" } = {}) {
  if (result.error) {
    setSheetImportStatus(result.error, "error");
    return;
  }
  sheetImportResult = result;
  const names = sheetImportNames();
  const rows = SHEET_IMPORT_SECTIONS
    .filter((section) => result.sections[section.id] !== undefined)
    .map((section) => {
      const row = document.createElement("label");
      row.className = "sheet-import-section";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = true;
      checkbox.dataset.sheetImportSection = section.id;
      const copy = document.createElement("span");
      const title = document.createElement("strong");
      title.textContent = section.label;
      const summary = document.createElement("small");
      summary.textContent = sheetImportSectionSummary(section.id, result.sections[section.id], names);
      summary.title = summary.textContent;
      copy.append(title, summary);
      row.append(checkbox, copy);
      if (SHEET_IMPORT_LIST_SECTIONS.includes(section.id)) {
        // A monster's stat block replaces the one the card had (fase 4): its lists start on Sostituisci.
        const mode = selectControl([["add", "Aggiungi"], ["replace", "Sostituisci"]], result.monster ? "replace" : "add");
        mode.dataset.sheetImportMode = section.id;
        mode.title = "Aggiungi i mancanti all'elenco attuale o sostituiscilo";
        row.appendChild(mode);
      } else {
        row.appendChild(document.createElement("span"));
      }
      return row;
    });
  // Its speeds beyond walking (velocità dei mostri, lotto 1): the stat block's, with any section applied.
  const importedSpeeds = result.monster ? monsterSpeedsText(result.monster) : "";
  if (importedSpeeds) {
    const line = document.createElement("div");
    line.className = "sheet-import-hp-option";
    line.textContent = `Altre velocità: ${importedSpeeds}`;
    rows.push(line);
  }
  // A legendary monster (fase 4, lotto 5, decision D7): the tracker's Leggendario mode after Salva, on this token and its
  // namesakes, never where a boss mode is set.
  if (result.monster && result.legendary) {
    const label = document.createElement("label");
    label.className = "sheet-import-hp-option sheet-import-legendary";
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = true;
    box.dataset.sheetImportLegendary = "1";
    const { actions, resistances } = result.legendary;
    label.append(box, document.createTextNode(`Leggendario: ${actions} azioni${resistances ? `, ${resistances} resistenze` : ""}${modelMode ? " (ai token nuovi)" : " (anche agli omonimi; mai a chi ha già una modalità boss)"}`));
    rows.push(label);
  }
  // A monster's name for the token (fase 4, lotto 2): only the token in the sheet, after Salva.
  const newName = result.monster && !modelMode ? statblockTokenName(result.name, item?.name) : "";
  if (newName) {
    const label = document.createElement("label");
    label.className = "sheet-import-hp-option sheet-import-rename";
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = statblockImportPrefs().rename;
    box.dataset.sheetImportRename = newName;
    label.append(box, document.createTextNode(`Rinomina il token in «${newName}»`));
    rows.push(label);
  }
  if (report.length) {
    const notes = document.createElement("p");
    notes.className = "sheet-import-report";
    notes.textContent = `Al tavolo: ${report.join("; ")}.`;
    rows.push(notes);
  }
  if (result.unresolved.length) {
    const unresolved = document.createElement("p");
    unresolved.className = "sheet-import-unresolved";
    unresolved.textContent = `Non riconosciuti, da sistemare a mano: ${result.unresolved.join(", ")}.`;
    rows.push(unresolved);
  }
  $("sheetImportSections").replaceChildren(...rows);
  if (result.hitPoints) void appendSheetImportHitPoints(result);
  if (portrait?.length) void appendSheetImportPortrait(result, portrait);
  if (result.monster && result.tokenSize) void appendSheetImportTokenSize(result);
  $("sheetImportSections").hidden = false;
  $("sheetImportApplyRow").hidden = false;
  const kind = result.monster ? "Statblock" : "Scheda";
  setSheetImportStatus(summary ? `${summary} Scegli le sezioni da applicare.`
    : `${result.name ? `${kind} di ${result.name}: s` : "S"}cegli le sezioni da applicare.`);
}

// A monster's hit points: the stat block's average (editable: the plugin never rolls the formula), ticked; replacing the
// token's current hit points only when asked; the other tokens with its name, when there are some.
async function appendSheetImportHitPoints(result) {
  const items = modelMode ? [] : await OBR.scene.items.getItems().catch(() => []);
  if (sheetImportResult !== result) return;
  const self = items.find((entry) => entry.id === item?.id) || item;
  const meta = self?.metadata?.[META_KEY] || {};
  const row = document.createElement("label");
  row.className = "sheet-import-section";
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = statblockImportPrefs().hitPoints;
  checkbox.dataset.sheetImportHp = "1";
  const copy = document.createElement("span");
  const title = document.createElement("strong");
  title.textContent = "Punti ferita";
  const summary = document.createElement("small");
  summary.textContent = `Media dello statblock${result.hitPoints.formula ? ` (${result.hitPoints.formula})` : ""} · ${modelMode ? "ai token nuovi" : "dopo Salva"}`;
  copy.append(title, summary);
  const value = document.createElement("input");
  value.type = "number";
  value.min = "1";
  value.max = "9999";
  value.step = "1";
  value.value = String(result.hitPoints.average);
  value.className = "sheet-import-hp-value";
  value.dataset.sheetImportHpValue = "1";
  value.setAttribute("aria-label", "Punti ferita da impostare");
  row.append(checkbox, copy, value);
  const options = [];
  const option = (dataset, text, checked = false) => {
    const label = document.createElement("label");
    label.className = "sheet-import-hp-option";
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = checked;
    box.dataset[dataset] = "1";
    label.append(box, document.createTextNode(text));
    options.push(label);
  };
  // Replaced by default, unless the token is wounded (fase 4: a monster in a fight never goes back to full).
  if (hasCanonicalHitPoints(self)) {
    const replace = statblockReplacesHitPoints(meta);
    option("sheetImportHpOverwrite", `Sostituisci i PF attuali (${meta.hp}/${meta.hpMax})${replace ? "" : ": il token è ferito"}`, replace);
  }
  // The tokens with the same name get the same stat block (lotto 1) and, ticked, its hit points; never a wounded one.
  const namesakes = monsterNamesakes(items, item?.id).filter((entry) => entry.metadata?.[META_KEY]?.attitude !== "pc");
  if (namesakes.length) option("sheetImportHpNamesakes", "Anche agli altri token con lo stesso nome (mai a quelli feriti)", true);
  const unresolved = $("sheetImportSections").querySelector(".sheet-import-unresolved");
  for (const node of [row, ...options]) $("sheetImportSections").insertBefore(node, unresolved);
}

// The monster's size on the map: offered only when a token would change, on it and on its namesakes, after Salva.
async function appendSheetImportTokenSize(result) {
  const items = modelMode ? [] : await OBR.scene.items.getItems().catch(() => []);
  if (sheetImportResult !== result) return;
  const cells = MONSTER_TOKEN_SIZES[result.tokenSize].cells;
  if (!modelMode && !planMonsterTokenSize({ items, sourceId: item?.id, cells }).targetIds.length) return;
  const label = document.createElement("label");
  label.className = "sheet-import-hp-option sheet-import-token-size";
  const box = document.createElement("input");
  box.type = "checkbox";
  box.checked = statblockImportPrefs().tokenSize;
  box.dataset.sheetImportTokenSize = result.tokenSize;
  label.append(box, document.createTextNode(`Dimensione del token: ${monsterTokenSizeText(result.tokenSize)}${modelMode ? " (ai token nuovi)" : " (anche agli omonimi)"}`));
  const rename = $("sheetImportSections").querySelector(".sheet-import-rename");
  $("sheetImportSections").insertBefore(label, rename?.nextSibling || $("sheetImportSections").querySelector(".sheet-import-report, .sheet-import-unresolved"));
}

// The monster's portrait from 5eTools' images (fase 4, lotto 3): offered only once the file has loaded (its size keeps
// the token's footprint), off by default; a monster without one in the mirror offers nothing.
// ET-3 of the VTT: the addresses in order, the first that loads.
async function appendSheetImportPortrait(result, urls) {
  const image = new Image();
  let url = "";
  for (const candidate of [urls].flat().filter(Boolean)) {
    const loaded = await new Promise((resolve) => {
      const timer = setTimeout(() => resolve(false), 15000);
      image.onload = () => { clearTimeout(timer); resolve(image.naturalWidth > 0 && image.naturalHeight > 0); };
      image.onerror = () => { clearTimeout(timer); resolve(false); };
      image.src = candidate;
    });
    if (sheetImportResult !== result) return;
    if (loaded) { url = candidate; break; }
  }
  if (!url) return;
  const label = document.createElement("label");
  label.className = "sheet-import-hp-option sheet-import-portrait";
  const box = document.createElement("input");
  box.type = "checkbox";
  // The model's portrait (DG-4b): on by default, as the monster has no other.
  box.checked = modelMode && !monsterModel?.portrait;
  box.dataset.sheetImportPortrait = url;
  box.dataset.width = String(image.naturalWidth);
  box.dataset.height = String(image.naturalHeight);
  image.alt = "";
  image.className = "sheet-import-portrait-preview";
  label.append(box, image, document.createTextNode(modelMode ? "Usa il ritratto di 5eTools" : "Usa il ritratto di 5eTools come immagine del token"));
  const rename = $("sheetImportSections").querySelector(".sheet-import-rename");
  $("sheetImportSections").insertBefore(label, rename?.nextSibling || $("sheetImportSections").querySelector(".sheet-import-report, .sheet-import-unresolved"));
}

// Empties one section of the stat block in the editor (fase 4, lotto 1): the stats, the abilities and saves, the
// defenses, the attacks (the quick actions stay), the Multiattack, the notes.
function clearSheetImportSection(id) {
  if (id === "classes") {
    $("classBuildEditorList").replaceChildren();
    syncClassBuildAddState();
    buildClassFeatureEditor();
  } else if (id === "spells") {
    draftSpellbook = sanitizeSpellbook(null);
    renderSpellbookEditor();
  } else if (id === "innate") {
    for (const row of innateSpellRows()) row.remove();
    syncQuickActionAddState();
  } else if (id === "stats") {
    for (const inputId of ["armorClassInput", "speedInput", "passivePerceptionInput", "passiveInsightInput", "passiveInvestigationInput",
      "spellSaveDCInput", "spellAttackBonusInput"]) $(inputId).value = "";
  } else if (id === "abilities" || id === "saves") {
    for (const key of ABILITY_KEYS) $(`${id === "abilities" ? "ability" : "save"}-${key}`).value = "";
  } else if (id === "defenses") {
    for (const type of DAMAGE_TYPES) $(`defense-${type.id}`).value = "";
  } else if (id === "attacks") {
    $("attackEditorList").replaceChildren();
    syncQuickActionAddState();
  } else if (id === "multiattack") {
    if (draftMonsterProfile) {
      const { multiattack: _dropped, ...rest } = draftMonsterProfile;
      draftMonsterProfile = rest;
    }
  } else if (id === "notes") {
    $("notesInput").value = "";
  }
}

// The quick actions that are a spell cast without a slot (free or with uses of its own): a stat block's innate spells.
function innateSpellRows() {
  return Array.from($("quickActionEditorList").querySelectorAll("[data-quick-action-row='1']")).filter((row) =>
    row.querySelector("[data-quick-action-field='kind']")?.value === "spell"
    && ["free", "uses"].includes(row.querySelector("[data-quick-action-field='cost']")?.value));
}

// A monster's innate spells as quick actions (fase 4, lotto 4): Sostituisci removes the previous ones (the spells cast
// without a slot), the other quick actions stay; a spell already there is not added twice.
function applyImportedInnateSpells(actions, mode) {
  const list = $("quickActionEditorList");
  if (mode === "replace") for (const row of innateSpellRows()) row.remove();
  const spellKey = (row) => getSpellDefinition(row.querySelector("[data-quick-action-field='reference']")?.value || "")?.id || "";
  const present = new Set(Array.from(list.querySelectorAll("[data-quick-action-row='1']")).map(spellKey).filter(Boolean));
  for (const action of actions) {
    if (present.has(action.spellId)) continue;
    if (list.querySelectorAll("[data-quick-action-row='1']").length >= MAX_QUICK_ACTIONS) break;
    list.appendChild(buildQuickActionEditorRow({ ...action, id: quickActionId() }));
    present.add(action.spellId);
  }
  syncQuickActionAddState();
}

function applyImportedAttacks(attacks, mode) {
  const list = $("attackEditorList");
  if (mode === "replace") list.replaceChildren();
  const nameKey = (value) => String(value || "").trim().toLocaleLowerCase("it");
  const names = new Set(Array.from(list.querySelectorAll("[data-quick-action-row='1'] [data-quick-action-field='label']"))
    .map((input) => nameKey(input.value)));
  for (const attack of attacks) {
    if (names.has(nameKey(attack.label))) continue;
    if (list.querySelectorAll("[data-quick-action-row='1']").length >= MAX_QUICK_ACTION_ATTACKS) break;
    list.appendChild(buildQuickActionEditorRow({ ...attack, id: quickActionId() }, { attack: true }));
    names.add(nameKey(attack.label));
  }
  syncQuickActionAddState();
}

// Only the values the block states are written: a missing value keeps what the editor holds. Classes,
// species and defenses are a whole: the imported ones replace the current ones.
function applySheetImport() {
  if (!sheetImportResult) return;
  const { sections } = sheetImportResult;
  const chosen = Array.from($("sheetImportSections").querySelectorAll("[data-sheet-import-section]"))
    .filter((checkbox) => checkbox.checked)
    .map((checkbox) => checkbox.dataset.sheetImportSection);
  const modeOf = (id) => $("sheetImportSections").querySelector(`[data-sheet-import-mode="${id}"]`)?.value || "add";
  if (!chosen.length && !$("sheetImportSections").querySelector("[data-sheet-import-hp]")?.checked) {
    setSheetImportStatus("Nessuna sezione scelta.", "error");
    return;
  }
  // A monster's stat block replaces the previous one as a whole: what it lacks is emptied, what it replaces is
  // emptied before being written; a section the GM unticked stays as it is.
  if (sheetImportResult.monster) {
    for (const id of monsterStatblockSectionsToClear({ sections, chosen })) clearSheetImportSection(id);
  }
  for (const id of chosen) {
    const section = sections[id];
    if (id === "classes") {
      // A subclass the block lacks, or that was not recognised, keeps the one the editor already holds.
      const current = collectCharacterBuildEditor();
      const build = section.map((entry) => ({
        ...entry,
        subclassId: entry.subclassId || current.find((row) => row.classId === entry.classId)?.subclassId || "",
      }));
      $("classBuildEditorList").replaceChildren(...build.map((entry) => buildClassBuildEditorRow(entry)));
      syncClassBuildAddState();
      buildClassFeatureEditor();
      // A monster's class only gives its slots (fase 4, lotto 4, decision D5): its class features start off.
      if (sheetImportResult.monster) {
        for (const feature of getAvailableClassFeatures(collectCharacterBuildEditor())) draftEnabledFeatureIds.delete(feature.id);
        buildClassFeatureEditor();
      }
    } else if (id === "species") {
      $("speciesInput").value = section.id;
      buildSpeciesAncestryOptions(section.id, section.ancestryId);
      syncFeatWarnings();
    } else if (id === "supernaturalGift") {
      $("supernaturalGiftInput").value = section.id;
    } else if (id === "feats") {
      // Like the classes, the imported list replaces the sheet's.
      buildFeatEditor(section);
    } else if (id === "stats") {
      const inputs = {
        armorClass: "armorClassInput",
        speed: "speedInput",
        passivePerception: "passivePerceptionInput",
        passiveInsight: "passiveInsightInput",
        passiveInvestigation: "passiveInvestigationInput",
        spellSaveDC: "spellSaveDCInput",
        spellAttackBonus: "spellAttackBonusInput",
      };
      for (const [key, inputId] of Object.entries(inputs)) {
        if (section[key] !== undefined) $(inputId).value = section[key];
      }
    } else if (id === "abilities" || id === "saves") {
      // A partial import must not take the bonus away from a score it did not supply.
      if (id==="abilities" && $("primalChampion").checked && (section.str!=null || section.con!=null)) {
        const previous=barbarianScoreView(profile,draftBarbarianScores());
        for (const key of ["str","con"]) $("score-"+key).value=previous[key] ?? "";
      }
      for (const key of ABILITY_KEYS) {
        if (section[key] !== null && section[key] !== undefined) {
          if (id==="abilities" && ["str","con"].includes(key)) {
            $("score-"+key).value=sheetImportResult.barbarianScores?.[key] ?? "";
            $("primalChampion").checked=false;
            $("primalBaseMax").value="";
          }
          $(`${id === "abilities" ? "ability" : "save"}-${key}`).value = section[key];
        }
      }
    } else if (id === "defenses") {
      for (const type of DAMAGE_TYPES) $(`defense-${type.id}`).value = damageDefenseFor(section, type.id) || "";
    } else if (id === "spells") {
      draftSpellbook = mergeImportedSpellbook(draftSpellbook, section, modeOf(id));
      renderSpellbookEditor();
    } else if (id === "attacks") {
      applyImportedAttacks(section, modeOf(id));
    } else if (id === "innate") {
      applyImportedInnateSpells(section, modeOf(id));
    } else if (id === "multiattack") {
      draftMonsterProfile = { ...(draftMonsterProfile || {}), multiattack: section };
    } else if (id === "notes") {
      $("notesInput").value = section;
    }
  }
  // A monster's hit points: set after Salva, through the tracker's HP command.
  const hpBox = $("sheetImportSections").querySelector("[data-sheet-import-hp]");
  const hpValue = Number($("sheetImportSections").querySelector("[data-sheet-import-hp-value]")?.value);
  if (hpBox?.checked && !(Number.isInteger(hpValue) && hpValue >= 1 && hpValue <= 9999)) {
    setSheetImportStatus("Punti ferita: un numero intero da 1 a 9999.", "error");
    return;
  }
  pendingMonsterHitPoints = hpBox?.checked ? {
    hp: hpValue,
    overwrite: !!$("sheetImportSections").querySelector("[data-sheet-import-hp-overwrite]")?.checked,
    sameName: !!$("sheetImportSections").querySelector("[data-sheet-import-hp-namesakes]")?.checked,
  } : null;
  if (pendingMonsterHitPoints) chosen.push("hitPoints");
  const renameBox = $("sheetImportSections").querySelector("[data-sheet-import-rename]");
  pendingMonsterName = renameBox?.checked ? renameBox.dataset.sheetImportRename : "";
  if (pendingMonsterName) chosen.push("name");
  const portraitBox = $("sheetImportSections").querySelector("[data-sheet-import-portrait]");
  pendingMonsterPortrait = portraitBox?.checked ? { url: portraitBox.dataset.sheetImportPortrait,
    width: Number(portraitBox.dataset.width), height: Number(portraitBox.dataset.height) } : null;
  if (pendingMonsterPortrait) chosen.push("portrait");
  const tokenSizeBox = $("sheetImportSections").querySelector("[data-sheet-import-token-size]");
  pendingMonsterTokenSize = tokenSizeBox?.checked ? tokenSizeBox.dataset.sheetImportTokenSize : "";
  if (pendingMonsterTokenSize) chosen.push("tokenSize");
  pendingMonsterText = sheetImportResult.monster && sheetImportResult.statblockText ? sheetImportResult.statblockText : null;
  pendingMonsterLegendary = $("sheetImportSections").querySelector("[data-sheet-import-legendary]")?.checked ? sheetImportResult.legendary : null;
  if (pendingMonsterLegendary) chosen.push("legendary");
  if (pendingMonsterText) chosen.push("statblockText");
  if (sheetImportResult.monster) {
    rememberStatblockImportPrefs({ rename: renameBox ? renameBox.checked : statblockImportPrefs().rename,
      hitPoints: hpBox ? hpBox.checked : statblockImportPrefs().hitPoints,
      tokenSize: tokenSizeBox ? tokenSizeBox.checked : statblockImportPrefs().tokenSize });
  }
  if (sheetImportResult.monster) {
    modelImportApplied = true;
    if (libraryMode) {
      if (!$("modelName").value.trim()) $("modelName").value = sheetImportResult.name || "";
      $("modelHp").value = pendingMonsterHitPoints?.hp ?? "";
    }
  }
  // A monster's block marks the card as a monster's (its source), whatever sections were applied.
  if (sheetImportResult.monster) {
    // The stat block's own fields (immunities, Evasion) are the new block's, never the old monster's (fase 5, lotto 2).
    const kept = Object.fromEntries(Object.entries(draftMonsterProfile || {}).filter(([field]) => !MONSTER_PROFILE_STATBLOCK_FIELDS.includes(field)));
    draftMonsterProfile = sanitizeMonsterProfile({ ...kept, ...sheetImportResult.monster });
    // Lot SB3a of docs/STUDIO_GIOCO_ONLINE.md (G19): the choices ticked here travel with the card, for a new token of
    // this monster that gets it from the registry when it joins the initiative (SB3b).
    draftMonsterProfile = monsterProfileWithImportChoices(draftMonsterProfile, {
      hitPoints: pendingMonsterHitPoints ? { value: pendingMonsterHitPoints.hp, formula: sheetImportResult.hitPoints?.formula } : null,
      tokenSize: pendingMonsterTokenSize,
      legendary: pendingMonsterLegendary,
    });
  }
  syncFollowsCharacterBox();
  syncSaveChoice();
  const labelsById = new Map([...SHEET_IMPORT_SECTIONS.map((section) => [section.id, section.label]), ["hitPoints", "Punti ferita (dopo Salva)"],
    ["name", "Nome del token (dopo Salva)"], ["portrait", "Ritratto del token (dopo Salva)"], ["tokenSize", "Dimensione del token (dopo Salva)"],
    ["statblockText", "Testo dello statblock (dopo Salva)"], ["legendary", "Leggendario (dopo Salva)"]]);
  setSheetImportStatus(
    `Compilato: ${chosen.map((id) => labelsById.get(id)).join(", ")}. Controlla le schede e premi Salva.`,
    "success",
  );
}

// «PNG ricorrente» (docs/STUDIO_RIUNIRE_IDENTITA.md): the box shows on a card with a stat block only.
function syncFollowsCharacterBox() {
  const label = $("followsCharacterLabel");
  if (label) label.hidden = !draftMonsterProfile;
}

// Both editors save into quickActions: the quick actions first, then the attacks.
function collectQuickActions() {
  const rows = [
    ...$("quickActionEditorList").querySelectorAll("[data-quick-action-row='1']"),
    ...$("attackEditorList").querySelectorAll("[data-quick-action-row='1']"),
  ];
  const drafts = rows.map((row) => {
    const field = (name) => row.querySelector(`[data-quick-action-field='${name}']`);
    const kind = field("kind").value;
    if (kind === "feature") {
      const featureId = field("featureId").value.trim();
      const feature = CLASS_FEATURE_BY_ID.get(featureId);
      if (!feature) throw new Error("Scegli una capacità di classe valida.");
      const label = field("label").value.trim() || classFeatureDisplayNameWithParent(feature);
      return {
        id: row.dataset.actionId,
        label,
        kind,
        featureId,
        targetMode: classFeatureTargetMode(feature),
      };
    }
    if (kind === "attack" && field("attackSource").value === "spell") {
      const spellIds = Array.from(row.querySelectorAll("[data-attack-spell-id]"))
        .filter((box) => box.checked).map((box) => box.dataset.attackSpellId);
      return {
        id: row.dataset.actionId,
        label: field("label").value.trim() || "Incantesimi d'attacco",
        kind,
        source: { kind: "spell", spellIds },
      };
    }
    if (kind === "attack" && field("attackSource").value === "cantrip") {
      const spellIds = Array.from(row.querySelectorAll("[data-cantrip-id]"))
        .filter((box) => box.checked).map((box) => box.dataset.cantripId);
      return {
        id: row.dataset.actionId,
        label: field("label").value.trim() || "Trucchetto",
        kind,
        source: { kind: "cantrip", spellIds },
      };
    }
    if (kind === "attack") {
      const label = field("label").value.trim();
      if (!label) throw new Error("Dai un nome a ogni attacco.");
      const components = Array.from(row.querySelectorAll("[data-attack-component='1']")).map((componentRow) => ({
        type: componentRow.querySelector("[data-component-field='type']").value,
        formula: componentRow.querySelector("[data-component-field='formula']").value.trim(),
      }));
      // The fields the row keeps (a monster's save, reach, recharge…), with the bonus to hit of the box.
      const kept = quickActionAttackFieldsWithBonus(
        row.dataset.monsterAttackFields ? JSON.parse(row.dataset.monsterAttackFields) : {},
        field("attackBonus").value,
      );
      if (!kept) throw new Error(`${label}: il bonus al tiro va da −30 a +30.`);
      return {
        id: row.dataset.actionId,
        label,
        kind,
        range: field("attackSource").value,
        components,
        ...kept,
        ...(field("sneakWeapon")?.value ? {sneakWeapon:field("sneakWeapon").value} : {}),
        ...(field("weaponAbility")?.value ? {weaponAbility:field("weaponAbility").value} : {}),
        ...(field("fightingStyle")?.value ? {fightingStyle:field("fightingStyle").value} : {}),
        ...(field("kenseiWeapon")?.value ? {kenseiWeapon:field("kenseiWeapon").value,kenseiFixed:field("kenseiFixed")?.checked} : {}),
        ...(field("monkWeapon")?.value ? { monkWeapon: field("monkWeapon").value } : {}),
        ...(field("pactWeapon")?.checked ? { pactWeapon: true } : {}),
        ...(field("magicArrow")?.checked ? {magicArrow:true} : {}),
        ...(field("bondedWeapon")?.checked ? {bondedWeapon:true} : {}),
      };
    }
    const reference = field("reference").value.trim();
    const label = field("label").value.trim() || reference;
    if (!reference || !label) throw new Error("Completa nome e contenuto di ogni azione rapida.");
    if (kind === "spell") {
      const spell = getSpellDefinition(reference);
      if (!spell) throw new Error(`Incantesimo non riconosciuto: ${reference}`);
      return {
        id: row.dataset.actionId,
        label,
        kind,
        spellId: spell.id,
        launchMode: field("launchMode").value,
        targetMode: field("targetMode").value,
        slotLevel: field("slotLevel").value,
        turns: field("turns").value,
        applyAutomations: true,
        cost: field("cost").value,
        uses: field("uses").value,
        // Kept while the cost stays free (sanitizeQuickAction drops it otherwise).
        ...(row.dataset.spellRecharge ? { recharge: Number(row.dataset.spellRecharge) } : {}),
      };
    }
    return {
      id: row.dataset.actionId,
      label,
      kind,
      conditionName: reference,
      targetMode: field("targetMode").value,
      expiryMode: field("expiryMode").value,
      duration: field("duration").value,
    };
  });
  const actions = sanitizeQuickActions(drafts);
  if (actions.length !== drafts.length) {
    throw new Error("Una o più azioni rapide non sono valide.");
  }
  return actions;
}

function populateSubclassSelect(select, classId, selectedId = "") {
  const options = [["", "Nessuna / non scelta"]];
  for (const subclass of getClassFeatureSubclasses(classId)) {
    options.push([subclass.id, subclass.name]);
  }
  select.replaceChildren(...options.map(([value, label]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    return option;
  }));
  select.value = options.some(([value]) => value === selectedId) ? selectedId : "";
  select.disabled = options.length === 1;
}

function collectCharacterBuildEditor({ validate = false } = {}) {
  const rows = Array.from(
    $("classBuildEditorList").querySelectorAll("[data-class-build-row='1']")
  );
  const drafts = rows.map((row) => ({
    classId: row.querySelector("[data-class-build-field='classId']").value,
    level: row.querySelector("[data-class-build-field='level']").value,
    subclassId: row.querySelector("[data-class-build-field='subclassId']").value,
  })).filter((entry) => entry.classId);
  if (validate && new Set(drafts.map((entry) => entry.classId)).size !== drafts.length) {
    throw new Error("Ogni classe può comparire una sola volta.");
  }
  return sanitizeCharacterBuild(drafts);
}

function syncClassBuildAddState() {
  const count = $("classBuildEditorList")
    .querySelectorAll("[data-class-build-row='1']").length;
  $("classBuildAdd").disabled = count >= MAX_CHARACTER_CLASSES;
  $("classBuildAdd").title = count >= MAX_CHARACTER_CLASSES
    ? `Massimo ${MAX_CHARACTER_CLASSES} classi`
    : "Aggiungi una classe";
}

function syncClassChoiceWarnings() {
  const groups = $("classFeatureEditorList").querySelectorAll("[data-choice-summary]");
  if (!groups.length) return;
  const byGroup = classChoiceStatus({
    characterBuild: collectCharacterBuildEditor(),
    enabledClassFeatureIds: draftEnabledFeatureIds,
    spellbook: draftSpellbook,
    feats: collectFeats(),
  });
  for (const summary of groups) {
    const status = byGroup.get(summary.dataset.choiceSummary);
    summary.hidden = !status;
    if (!status) continue;
    const { count, limit, warnings } = status;
    summary.textContent = [count+"/"+limit, ...warnings].join(" · ");
    summary.classList.toggle("feat-editor-warning", !!warnings.length);
  }
}

function renderWarlockIncreases(build) {
  const box = $("warlockIncreases");
  const features = getEnabledClassFeatures(build);
  const milestones = increaseMilestones(build,features).map(({classId,levels})=>
    (CLASS_FEATURE_CLASSES.find(c=>c.id===classId)?.name || classId)+" · "+levels.join(", "));
  box.hidden = !milestones.length;
  if (box.hidden) return;
  const summary=document.createElement("summary");
  summary.textContent="Aumento dei punteggi di caratteristica";
  const controls=document.createElement("div");
  controls.className="spellbook-suggestions";
  const title = document.createElement("span");
  title.textContent = milestones.join("° · ") + "°. Indica i punteggi attuali per applicare +2 oppure due +1.";
  const fields = [0,1].map(i => {
    const key = document.createElement("select"), value = document.createElement("input");
    key.add(new Option(i ? "Solo +2" : "Caratteristica",""));
    for (const k of ABILITY_KEYS) key.add(new Option(labels[k],k));
    key.setAttribute("aria-label","Caratteristica " + (i+1));
    value.type = "number";
    value.min = "1";
    value.max = "20";
    value.placeholder = "Attuale";
    value.style.width = "82px";
    value.setAttribute("aria-label","Punteggio " + (i+1));
    return {key,value};
  });
  const button = document.createElement("button"), note = document.createElement("span");
  button.type = "button";
  button.textContent = "Applica";
  button.addEventListener("click", () => {
    const rows = fields.filter((f,i) => !i || f.key.value).map(f => ({key:f.key.value,score:Number(f.value.value)}));
    const modifiers = Object.fromEntries(ABILITY_KEYS.map(k => [k,$("ability-"+k).value]));
    const plan = increasePlan(rows,modifiers);
    if (!plan) {
      note.textContent = "Controlla i modificatori iniziali, le caratteristiche distinte e il massimo di 20.";
      return;
    }
    for (const [k,v] of Object.entries(plan)) $("ability-"+k).value = String(v);
    note.textContent = rows.map(r => labels[r.key]+" "+(r.score+(rows.length===1 ? 2 : 1))+" ("+signedText(plan[r.key])+")").join(" · ") +
      ". Salva per confermare. Annota i punteggi e controlla i valori derivati.";
  });
  controls.append(title,...fields.flatMap(f => [f.key,f.value]),button,note);
  box.replaceChildren(summary,controls);
}

function syncExpertise() {
  if (!rangerDraft || !editing) return;
  const draft=draftStyleProfile();
  draft.abilityModifiers=Object.fromEntries(ABILITY_KEYS.map(key=>[key,$("ability-"+key)?.value ?? ""]));
  const features=draftMonsterProfile ? [] : getEnabledClassFeatures(draft);
  rangerDraft.sync(draft,features);
}

function previewClassSpells() {
  syncExpertise();
  renderWarlockIncreases({characterBuild:collectCharacterBuildEditor(),classFeaturesConfigured:true,enabledClassFeatureIds:[...draftEnabledFeatureIds]});
  renderSpellbookSubclassHelp({
    ...profile,
    blessedCantrips:blessedCantrips(draftBlessed),
    rangerTraining:rangerDraft?.collect() ?? profile?.rangerTraining,
    characterBuild: collectCharacterBuildEditor(),
    classFeaturesConfigured: true,
    enabledClassFeatureIds: [...draftEnabledFeatureIds],
  });
}

function techniqueMenu(value) {
  const menu=document.createElement("select");
  menu.setAttribute("aria-label","Manovra di Tecnica Superiore");
  menu.style.maxWidth="100%";
  menu.add(new Option("Scegli una manovra",""));
  for (const f of TECHNIQUES) menu.add(new Option(f.name,f.id.slice(TECHNIQUE_PREFIX.length)));
  menu.value=value || "";
  return menu;
}

function buildClassFeatureEditor() {
  const build = collectCharacterBuildEditor();
  const available = getAvailableClassFeatures(build).filter(f=>!f.grantedByFeatureId);
  for (const feature of available) {
    if (!draftKnownAvailableFeatureIds.has(feature.id) && feature.defaultEnabled) {
      draftEnabledFeatureIds.add(feature.id);
    }
    draftKnownAvailableFeatureIds.add(feature.id);
  }

  for (const id of rangerReplacedIds(available,draftEnabledFeatureIds)) draftEnabledFeatureIds.delete(id);
  const list = $("classFeatureEditorList");
  previewClassSpells();
  if (!available.length) {
    list.replaceChildren(classFeatureEmpty(
      build.length
        ? "Nessuna capacità attivabile per questa configurazione."
        : "Aggiungi almeno una classe."
    ));
    return;
  }

  let blessedMenu;
  const buildFeatureOption = (feature) => {
    const option = document.createElement("label");
    option.className = "class-feature-editor-option";
    const parentFeatureId = classFeatureParentFeatureId(feature);
    const parentFeature = parentFeatureId
      ? CLASS_FEATURE_BY_ID.get(parentFeatureId)
      : null;
    if (parentFeature) {
      option.classList.add("class-feature-editor-suboption");
      option.dataset.parentFeatureId = parentFeature.id;
    }
    const checkbox = document.createElement("input");
    checkbox.type = feature.optionGroup ? "radio" : "checkbox";
    if (feature.optionGroup) {
      checkbox.name = `class-feature-group-${feature.optionGroup}`;
    }
    checkbox.dataset.classFeatureId = feature.id;
    checkbox.checked = draftEnabledFeatureIds.has(feature.id);
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) {
        draftEnabledFeatureIds.add(feature.id);
        for (const peer of available) {
          if (peer.id!==feature.replacesFeatureId && peer.replacesFeatureId!==feature.id) continue;
          draftEnabledFeatureIds.delete(peer.id);
          for (const input of list.querySelectorAll("input[data-class-feature-id]")) {
            if (input.dataset.classFeatureId===peer.id) input.checked=false;
          }
        }
        if (feature.optionGroup) {
          for (const peer of available.filter((entry) =>
            entry.optionGroup === feature.optionGroup && entry.id !== feature.id
          )) {
            draftEnabledFeatureIds.delete(peer.id);
            for (const peerCheckbox of list.querySelectorAll("input[data-class-feature-id]")) {
              if (peerCheckbox.dataset.classFeatureId === peer.id) peerCheckbox.checked = false;
            }
          }
        }
      } else {
        draftEnabledFeatureIds.delete(feature.id);
      }
      if (blessedMenu) blessedMenu.hidden=!draftEnabledFeatureIds.has(BLESSED);
      syncClassChoiceWarnings();
      if ([COURT,IRON_MIND,FORGE_SAINT].some(id=>feature.id===id || feature.parentFeatureId===id)) syncDerivedStats();
      previewClassSpells();
    });
    const copy = document.createElement("span");
    copy.className = "class-feature-editor-option-copy";
    const name = document.createElement("strong");
    name.textContent = parentFeature ? `↳ ${feature.name}` : feature.name;
    const meta = document.createElement("small");
    meta.textContent = classFeatureMetaText(feature);
    copy.append(name, meta);
    if (feature.id===ANCESTOR) {
      const menu=selectControl([["","Scegli il tipo di danno"],...Object.entries(ancestryTypes)],draconicElement(draftEnabledFeatureIds));
      menu.setAttribute("aria-label","Danno dell’antenato draconico");
      menu.style.maxWidth="100%";
      const sync=()=>{
        menu.hidden=!checkbox.checked;
        for (const type of Object.keys(ancestryTypes)) draftEnabledFeatureIds.delete(ANCESTOR+"-"+type);
        if (checkbox.checked && menu.value) draftEnabledFeatureIds.add(ANCESTOR+"-"+menu.value);
      };
      menu.hidden=!checkbox.checked;
      checkbox.addEventListener("change",sync);
      menu.addEventListener("change",sync);
      copy.append(menu);
    }
    if (feature.id===TECHNIQUE) {
      const current=TECHNIQUES.find(f=>draftEnabledFeatureIds.has(f.id));
      const menu=techniqueMenu(current?.id.slice(TECHNIQUE_PREFIX.length));
      const sync=()=>{
        menu.hidden=!checkbox.checked;
        for (const f of TECHNIQUES) draftEnabledFeatureIds.delete(f.id);
        if (checkbox.checked && menu.value) draftEnabledFeatureIds.add(TECHNIQUE_PREFIX+menu.value);
        syncClassChoiceWarnings();
      };
      menu.hidden=!checkbox.checked;
      checkbox.addEventListener("change",sync);
      menu.addEventListener("change",sync);
      copy.append(menu);
    }
    option.append(checkbox, copy);
    if (feature.id===BLESSED) {
      blessedMenu=document.createElement("div");
      blessedMenu.hidden=!checkbox.checked;
      const menus=[0,1].map(i=>{
        const menu=document.createElement("select");
        menu.setAttribute("aria-label","Guerriero Benedetto · trucchetto "+(i+1));
        menu.style.maxWidth="100%";
        menu.add(new Option("Scegli un trucchetto",""));
        for (const id of clericCantrips) menu.add(new Option(spellbookSpell(id)?.label || id,id));
        menu.value=draftBlessed[i] || "";
        menu.addEventListener("change",()=>{
          draftBlessed[i]=menu.value;
          syncMenus();
          previewClassSpells();
        });
        return menu;
      });
      const syncMenus=()=>menus.forEach((menu,i)=>{
        for (const entry of menu.options) entry.disabled=!!entry.value && entry.value===draftBlessed[1-i];
      });
      syncMenus();
      blessedMenu.append(...menus);
      copy.append(blessedMenu);
    }
    return option;
  };
  const availableIds = new Set(available.map((feature) => feature.id));
  const childrenByParent = new Map();
  for (const feature of available.filter(sheetFeatureOption)) {
    const parentId = classFeatureParentFeatureId(feature);
    if (!parentId || !availableIds.has(parentId)) continue;
    const children = childrenByParent.get(parentId) || [];
    children.push(feature);
    childrenByParent.set(parentId, children);
  }
  const roots = available.filter((feature) => {
    const parentId = classFeatureParentFeatureId(feature);
    return !parentId || !availableIds.has(parentId);
  });
  const nodes = [];
  for (const feature of roots) {
    nodes.push(buildFeatureOption(feature));
    const children = childrenByParent.get(feature.id) || [];
    if (!children.length) continue;
    const subgroup = document.createElement("div");
    subgroup.className = "class-feature-editor-subgroup";
    subgroup.dataset.parentFeatureId = feature.id;
    const label = document.createElement("small");
    label.textContent = `Scelte di ${feature.name}`;
    const summary = document.createElement("div");
    summary.dataset.choiceSummary = feature.id;
    summary.setAttribute("aria-live", "polite");
    subgroup.append(label, summary, ...children.map(buildFeatureOption));
    nodes.push(subgroup);
  }
  list.replaceChildren(...nodes);
  syncClassChoiceWarnings();
}

function buildClassBuildEditorRow(entry = {}) {
  const row = document.createElement("div");
  row.className = "class-build-editor-row";
  row.dataset.classBuildRow = "1";

  const classSelect = selectControl([
    ["", "Scegli classe"],
    ...CLASS_FEATURE_CLASSES.map((classEntry) => [classEntry.id, classEntry.name]),
  ], entry.classId || "");
  classSelect.dataset.classBuildField = "classId";

  const levelInput = document.createElement("input");
  levelInput.type = "number";
  levelInput.min = "1";
  levelInput.max = "20";
  levelInput.step = "1";
  levelInput.value = entry.level || 1;
  levelInput.dataset.classBuildField = "level";

  const subclassSelect = document.createElement("select");
  subclassSelect.dataset.classBuildField = "subclassId";
  populateSubclassSelect(subclassSelect, classSelect.value, entry.subclassId || "");

  const makeLabel = (text, control) => {
    const label = document.createElement("label");
    label.append(text, control);
    return label;
  };
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "class-build-remove";
  setIconContent(remove, "close.svg");
  remove.title = "Rimuovi classe";

  classSelect.addEventListener("change", () => {
    populateSubclassSelect(subclassSelect, classSelect.value);
    buildClassFeatureEditor();
  });
  levelInput.addEventListener("change", buildClassFeatureEditor);
  subclassSelect.addEventListener("change", buildClassFeatureEditor);
  remove.addEventListener("click", () => {
    row.remove();
    syncClassBuildAddState();
    buildClassFeatureEditor();
  });

  row.append(
    makeLabel("Classe", classSelect),
    makeLabel("Livello", levelInput),
    makeLabel("Sottoclasse", subclassSelect),
    remove,
  );
  return row;
}

function buildClassBuildEditor() {
  draftBlessed=blessedCantrips(profile?.blessedCantrips);
  const build = sanitizeCharacterBuild(profile?.characterBuild);
  $("classBuildEditorList").replaceChildren(...(
    build.length
      ? build.map((entry) => buildClassBuildEditorRow(entry))
      : [buildClassBuildEditorRow()]
  ));
  const available = getAvailableClassFeatures(build);
  draftEnabledFeatureIds = new Set(
    profile?.classFeaturesConfigured === true
      ? profile.enabledClassFeatureIds
      : available.filter((feature) => feature.defaultEnabled).map((feature) => feature.id)
  );
  draftKnownAvailableFeatureIds = new Set(available.map((feature) => feature.id));
  syncClassBuildAddState();
  buildClassFeatureEditor();
}

function collectEnabledClassFeatureIds(characterBuild) {
  const available = getAvailableClassFeatures(characterBuild);
  const availableById = new Map(available.map((feature) => [feature.id, feature]));
  const seenOptionGroups = new Set();
  const result = [];
  for (const id of draftEnabledFeatureIds) {
    const feature = availableById.get(id);
    if (!feature) continue;
    if (feature.optionGroup) {
      if (seenOptionGroups.has(feature.optionGroup)) continue;
      seenOptionGroups.add(feature.optionGroup);
    }
    result.push(id);
  }
  return result;
}

function applyFactionTheme() {
  const meta = item?.metadata?.[META_KEY] || {};
  const attitude = String(meta.attitude || (meta.inInitiative === true ? "ally" : "neutral"))
    .trim()
    .toLowerCase();
  document.documentElement.dataset.faction = ["pc", "ally", "neutral", "enemy"].includes(attitude)
    ? attitude
    : "neutral";
}

function renderPortrait() {
  const portrait = $("portrait");
  const fallback = $("portraitFallback");
  const name = String(item?.name || "").trim();
  fallback.textContent = name.slice(0, 1).toUpperCase() || "?";
  const source = tokenPortraitUrl(item);
  portrait.querySelector("img")?.remove();
  fallback.style.display = "grid";
  if (!source) return;
  const image = document.createElement("img");
  image.alt = "";
  setPicture(image, source);
  image.addEventListener("load", () => { fallback.style.display = "none"; });
  image.addEventListener("error", () => image.remove());
  portrait.appendChild(image);
}

// What the token looked like at the last full render: the scene sends every item on every change, and the card
// redraws only when its own token changed.
let renderedItemSignature = "";

function sourceItemSignature(entry) {
  try {
    return JSON.stringify([entry?.name, entry?.image?.url, entry?.metadata]);
  } catch {
    return "";
  }
}

function renderView() {
  renderedItemSignature = sourceItemSignature(item);
  const meta = item?.metadata?.[META_KEY] || {};
  $("title").textContent = (meta.sheetPending ? "Statblock non aggiornato · " : "") + (item?.name || "Scheda personaggio");
  const buildLabels = classFeatureBuildLabel(profile.characterBuild);
  $("characterBuildLine").textContent = buildLabels.join(" / ");
  $("characterBuildLine").hidden = buildLabels.length === 0;
  renderPortrait();
  $("hp").textContent = `${valueText(meta.hp)} / ${valueText(meta.hpMax)}`;
  // Trasformazioni (docs/PIANO_TRASFORMAZIONI.md, lotto W3b): in a form, the form's AC, the creature's own in the title.
  const armorClass = transformationArmorClassView(profile, meta);
  const durable = Number.isFinite(armorClass.armorClass) ? durableMagic(meta) : 0;
  const song = Number.isFinite(armorClass.armorClass) ? bladesongBonus(meta) : 0;
  $("armorClass").textContent = valueText(durable || song ? armorClass.armorClass + durable + song : armorClass.armorClass);
  $("armorClass").title = [armorClass.title,durable && "Magia Durevole +2",song && "Melodia della Lama +"+song].filter(Boolean).join(" · ");
  $("passivePerception").textContent = valueText(profile.passivePerception);
  // Insight and Investigation, passive (docs/STUDIO_INFO_RAPIDE_PG.md, D5): shown only when written.
  for (const field of PASSIVE_SKILL_FIELDS) {
    const value = Number.isFinite(profile[field]) ? profile[field] : null;
    $(field).textContent = valueText(value);
    $(`${field}Stat`).hidden = value === null;
  }
  $("speed").textContent = valueText(profile.speed, profile.speed === null ? "" : " m");
  const otherSpeeds = monsterSpeedsText(profile[MONSTER_PROFILE_FIELD]);
  $("speedModes").textContent = otherSpeeds;
  $("speedModesStat").hidden = !otherSpeeds;
  $("spellSaveDC").textContent = valueText(profile.spellSaveDC);
  $("spellAttackBonus").textContent = signedText(profile.spellAttackBonus);
  $("notes").textContent = profile.notes || "";
  $("notesBlock").hidden = !profile.notes;
  renderQuickActions();
  renderSpellbook();
  renderClassFeatures();
  $("exhaustion").textContent = String(exhaustionPending ?? (profile.exhaustion || 0));
  for (const [id, disabled] of [
    ["exhaustionDown", exhaustionSaving || !isGM || profile.exhaustion <= 0],
    ["exhaustionUp", exhaustionSaving || !isGM || profile.exhaustion >= 5],
  ]) {
    const button = $(id);
    button.style.display = isGM ? "inline-block" : "none";
    button.disabled = disabled;
  }
  $("saves").replaceChildren(...SAVE_KEYS.map((key) => {
    const row = document.createElement("div");
    row.className = "save";
    const label = document.createElement("span");
    label.textContent = labels[key];
    const value = document.createElement("strong");
    const meta=item?.metadata?.[META_KEY];
    value.textContent = signedText(defensiveSave(meta,coverSave(meta,key,frostBonus(meta,key,companionSave(meta,key,stoneSave(meta,key,profile.savingThrows[key],profile))))));
    row.append(label, value);
    return row;
  }));
  renderAbilityModifiers();
  renderDamageDefenses();
  void renderStatblockText();
  void renderMonsterModelState();
}

// The full stat block at the bottom of the Stats tab: an NPC's sheet, for the GM, from this browser's memory.
// docs/STUDIO_POPOUT_STATBLOCK.md (D1): the icon button on «Statblock originale» opens the stat block in a popout of its own;
// the click neither opens nor closes the details.
$("statblockPopout")?.addEventListener("click", (event) => {
  event.preventDefault();
  event.stopPropagation();
  const id = String(item?.id || "");
  if (!id) return;
  void import("./statblockPopout.js").then((module) => module.openStatblockPopout(id))
    .catch((error) => console.warn("[statblock-popout]", error?.message || error));
});

async function renderStatblockText() {
  const block = $("statblockTextBlock");
  const ref = monsterStatblockTextRef({ isGM, attitude: item?.metadata?.[META_KEY]?.attitude, card: profile });
  block.dataset.ref = ref;
  if (!ref) {
    block.hidden = true;
    return;
  }
  // The one kept at its import, else the monster in the archive's books kept in this browser (lotto 4b).
  const view = await statblockTextLoader().view(ref, { itemId: item?.metadata?.[META_KEY]?.assetMonster ? item.id : "", fromArchive: profile?.[MONSTER_PROFILE_FIELD]?.source === "5etools",
    revision: JSON.stringify(profile?.[MONSTER_PROFILE_FIELD] || null) });
  if (block.dataset.ref !== ref) return;
  const body = $("statblockText");
  if (!view) {
    const missing = document.createElement("p");
    missing.className = "statblock-text-missing";
    missing.textContent = `${platformWords.textMissing}: reimporta il mostro (o aggiungi il suo libro all'archivio).`;
    body.replaceChildren(missing);
  } else {
    const nodes = view.header.map((row) => {
      // The six abilities in a table, as in the books (30/11).
      const scores = !row.label ? statblockAbilityScores(row.text) : null;
      if (scores) {
        const table = document.createElement("table");
        table.className = "statblock-abilities";
        const head = document.createElement("tr");
        const body = document.createElement("tr");
        for (const score of scores) {
          const th = document.createElement("th");
          th.textContent = score.ability;
          const td = document.createElement("td");
          td.textContent = `${score.score} (${score.modifier})`;
          head.appendChild(th);
          body.appendChild(td);
        }
        table.append(head, body);
        return table;
      }
      const line = document.createElement("p");
      line.className = "statblock-text-line";
      if (row.label) {
        const label = document.createElement("b");
        label.textContent = `${row.label} `;
        line.appendChild(label);
      }
      line.appendChild(document.createTextNode(row.text));
      return line;
    });
    for (const section of view.sections) {
      if (section.title) {
        const title = document.createElement("h4");
        title.className = "statblock-text-title";
        title.textContent = section.title;
        nodes.push(title);
      }
      for (const entry of section.entries) {
        const line = document.createElement("p");
        line.className = "statblock-text-entry";
        if (entry.name) {
          const name = document.createElement("b");
          name.textContent = `${entry.name}. `;
          line.appendChild(name);
        }
        line.appendChild(document.createTextNode(entry.text));
        nodes.push(line);
      }
    }
    body.replaceChildren(...nodes);
  }
  block.hidden = false;
}

// Modificatori di caratteristica: massimi dei pool a formula e CD delle capacità di classe.
function renderAbilityModifiers() {
  const modifiers = sanitizeAbilityModifiers(profile?.[ABILITY_MODIFIERS_FIELD]);
  $("abilityModifiers").replaceChildren(...ABILITY_KEYS.map((key) => {
    const row = document.createElement("div");
    row.className = "save";
    const label = document.createElement("span");
    label.textContent = labels[key];
    const value = document.createElement("strong");
    value.textContent = signedText(modifiers[key]);
    row.append(label, value);
    return row;
  }));
  $("abilityModifiersBlock").hidden = !hasAbilityModifiers(modifiers);
  renderInvocationChecks();
}

async function measureWitchSight(sourceId, describe) {
  const ids = (await OBR.player.getSelection() || []).filter(id => id !== sourceId);
  if (ids.length !== 1) return "Seleziona una sola altra creatura sulla mappa.";
  const [items, dpi, scale] = await Promise.all([
    OBR.scene.items.getItems([sourceId, ids[0]]), OBR.scene.grid.getDpi(), OBR.scene.grid.getScale(),
  ]);
  const source = items.find(t => t.id === sourceId);
  const target = items.find(t => t.id === ids[0]);
  if (!source || target?.layer !== "CHARACTER" || target.visible === false || !(dpi > 0) || !(scale?.parsed?.multiplier > 0)) {
    return describe(null);
  }
  return describe(reactionDistanceFunction({ dpi, scale })(source, target));
}

function renderInvocationChecks() {
  const box = $("invocationChecks");
  const checks = invocationChecks(getEnabledClassFeatures(profile), profile || {});
  box.hidden = !isGM || (!checks.witchSight && !checks.awakenedMind);
  box.replaceChildren();
  if (box.hidden) return;
  const heading = document.createElement("span");
  heading.textContent = "Warlock";
  box.append(heading);
  const add = text => {
    const row = document.createElement("p");
    row.textContent = text;
    box.append(row);
    return row;
  };
  const measure = (label, describe) => {
    add(label);
    if (!isGM || !item) return;
    const sourceId = item.id;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Misura sulla selezione";
    box.append(button);
    const result = add("");
    result.setAttribute("role", "status");
    button.addEventListener("click", async () => {
      button.disabled = true;
      result.textContent = await measureWitchSight(sourceId, describe).catch(() => describe(null));
      button.disabled = false;
    });
  };
  if (checks.awakenedMind) measure("Mente Risvegliata · messaggio mentale entro 9 m a una creatura visibile.", awakenedMindResult);
  if (checks.witchSight) measure("Vista Stregata · vera forma di mutaforma o creature celate da illusione o trasmutazione entro 9 m in linea di vista.", witchSightResult);
}

function buildAbilityModifierInputs() {
  $("abilityModifierInputs").replaceChildren(...ABILITY_KEYS.map((key) => {
    const label = document.createElement("label");
    label.textContent = labels[key];
    const input = document.createElement("input");
    input.id = `ability-${key}`;
    input.type = "number";
    input.min = "-5";
    input.max = "10";
    input.inputMode = "numeric";
    label.appendChild(input);
    return label;
  }));
}

// Actor Profile damage defenses: read by Boss Actions per damage type.
function renderDamageDefenses() {
  const defenses = profileDamageDefenses(profile);
  const tags = markNonmagicalDefenses(DAMAGE_TYPES
    .map((type) => ({ type: type.id, defense: damageDefenseFor(defenses, type.id) }))
    .filter((row) => row.defense), profile)
    .map((row) => damageDefenseTag(row));
  $("damageDefenses").textContent = tags.join(" · ");
  $("damageDefensesBlock").hidden = tags.length === 0;
}

function buildDefenseInputs() {
  $("defenseInputs").replaceChildren(...DAMAGE_TYPES.map((type) => {
    const label = document.createElement("label");
    label.textContent = type.label;
    const select = document.createElement("select");
    select.id = `defense-${type.id}`;
    for (const [value, text] of DEFENSE_CHOICES) select.appendChild(new Option(text, value));
    label.appendChild(select);
    return label;
  }));
}

function buildSpeciesAncestryOptions(speciesId, ancestryId = "") {
  const select = $("speciesAncestryInput");
  const species = getSpecies(speciesId);
  const options = species?.ancestries || [];
  $("speciesAncestryLabel").textContent = species?.optionLabel || "Ascendenza";
  select.replaceChildren(new Option(options.length ? "Scegli…" : "—", ""), ...options
    .map((entry) => new Option(entry.damageLabel ? `${entry.label} · ${entry.damageLabel}` : entry.label, entry.id)));
  select.disabled = !options.length;
  select.value = species?.ancestries.some((entry) => entry.id === ancestryId) ? ancestryId : "";
}

function buildSpeciesEditor() {
  const current = sanitizeSpecies(profile?.[SPECIES_FIELD]);
  const select = $("speciesInput");
  // Grouped by manual, in the book's order.
  const groups = new Map();
  for (const entry of SPECIES) {
    if (!groups.has(entry.sourceLabel)) groups.set(entry.sourceLabel, Object.assign(document.createElement("optgroup"), { label: entry.sourceLabel }));
    groups.get(entry.sourceLabel).append(new Option(entry.label, entry.id));
  }
  select.replaceChildren(new Option("Nessuna", ""), ...groups.values());
  select.value = current?.id || "";
  buildSpeciesAncestryOptions(current?.id, current?.ancestryId);
  const gift = $("supernaturalGiftInput");
  gift.replaceChildren(new Option("Nessuno", ""), ...SUPERNATURAL_GIFTS.map((entry) => new Option(`${entry.label} · ${entry.sourceLabel}`, entry.id)));
  gift.value = sanitizeSupernaturalGift(profile?.[SUPERNATURAL_GIFT_FIELD])?.id || "";
  const ability = $("speciesSpellAbilityInput");
  ability.replaceChildren(new Option("La più alta tra Int, Sag e Car", ""), new Option("Intelligenza", "int"),
    new Option("Saggezza", "wis"), new Option("Carisma", "cha"));
  ability.value = sanitizeSpeciesSpellAbility(profile?.[SPECIES_SPELL_ABILITY_FIELD]) || "";
  syncSpeciesSpellAbilityRow();
}

// The innate spells' ability, only for the species whose book leaves it to the player.
function syncSpeciesSpellAbilityRow() {
  $("speciesSpellAbilityRow").hidden = !speciesHasSpellAbilityChoice($("speciesInput").value);
}

function collectSpecies() {
  return sanitizeSpecies({ id: $("speciesInput").value, ancestryId: $("speciesAncestryInput").value });
}

function collectSupernaturalGift() {
  return sanitizeSupernaturalGift({ id: $("supernaturalGiftInput").value });
}

// The Talenti box (docs/STUDIO_TALENTI.md §4.5, lot F0): one row per feat, its choices under it, warnings that never
// block (decision D8). An id this version does not know keeps its row, in red, and is saved as it came, like the
// choices this version does not edit.
function featEditorRows() {
  return Array.from($("featEditorList").querySelectorAll("[data-feat-row='1']"));
}

function featSelectControl(featId = "") {
  const select = document.createElement("select");
  select.dataset.featField = "id";
  // Grouped by manual, in the catalog's order.
  const groups = new Map(FEAT_BOOK_SOURCES.map((source) => [source, null]));
  for (const feat of FEATS) {
    if (!groups.get(feat.source)) groups.set(feat.source, Object.assign(document.createElement("optgroup"), { label: feat.sourceLabel }));
    groups.get(feat.source).append(new Option(feat.name, feat.id));
  }
  select.replaceChildren(new Option("Scegli talento", ""), ...[...groups.values()].filter(Boolean));
  if (featId && !getFeat(featId)) select.append(new Option(`Sconosciuto: ${featId}`, featId));
  select.value = featId;
  return select;
}

function buildFeatEditorRow(entry = {}) {
  const row = document.createElement("div");
  row.className = "feat-editor-row";
  row.dataset.featRow = "1";
  row.dataset.featEntry = JSON.stringify(entry || {});
  const makeLabel = (text, control) => {
    const label = document.createElement("label");
    label.append(text, control);
    return label;
  };
  const select = featSelectControl(entry?.id || "");
  const ability = document.createElement("select");
  ability.dataset.featField = "ability";
  const damage = document.createElement("select");
  damage.dataset.featField = "damageType";
  const abilityLabel = makeLabel("Caratteristica del +1", ability);
  const damageLabel = makeLabel("Tipo di danno", damage);
  // Lot F6-3 (decision K3): Polearm Master's reach, 3 m with a glaive, a halberd or a pike (choice.reachMeters).
  const reach = document.createElement("select");
  reach.dataset.featField = "reach";
  reach.replaceChildren(new Option("1,5 m (bastone ferrato, lancia)", ""),
    new Option(`${FEAT_LONG_REACH_METERS} m (falcione, alabarda, picca)`, String(FEAT_LONG_REACH_METERS)));
  const reachLabel = makeLabel("Portata dell'arma", reach);
  // Lot F3b-2: Magic Initiate's class, whose ability its spells take.
  const classSelect = document.createElement("select");
  classSelect.dataset.featField = "class";
  const classLabel = makeLabel("Classe", classSelect);
  // Lot F3b: one menu per spell the feat lets choose (the Touched feats' 1st-level spell), its candidates only; before
  // them, one per cantrip (lot F3b-2).
  const spellLabels = document.createElement("div");
  spellLabels.className = "feat-editor-spells";
  const choices = document.createElement("div");
  choices.className = "feat-editor-choices";
  choices.append(abilityLabel, damageLabel, reachLabel, classLabel, spellLabels);
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "class-build-remove";
  setIconContent(remove, "close.svg");
  remove.title = "Rimuovi talento";
  const warning = document.createElement("small");
  warning.className = "feat-editor-warning";
  warning.dataset.featWarning = "1";
  warning.hidden = true;
  // Only the choices of the feat chosen: the ability of a half feat with more than one, Elemental Adept's type, the spells
  // it lets choose (a spell outside the list, from an import or a newer client, stays selected and is warned about).
  // Lot F3b-4: one menu per ritual of Ritual Caster's book, every ritual of the catalog with its level; one outside them
  // (an import, a newer client) stays.
  const ritualMenu = (feat, current, index) => {
    const select = document.createElement("select");
    select.dataset.featField = "ritual";
    select.replaceChildren(new Option("Da scegliere", ""),
      ...feat.ritualCandidates.map((ritual) => new Option(`${ritual.name} · ${ritual.level}°`, ritual.spellId)),
      ...(current && !feat.ritualCandidates.some((ritual) => ritual.spellId === current) ? [new Option(`Fuori lista: ${current}`, current)] : []));
    select.value = current;
    select.addEventListener("change", syncFeatWarnings);
    return makeLabel(`Rituale ${index + 1}`, select);
  };
  const syncChoices = ({ ability: chosenAbility = "", damageType = "", spellIds = [], classId = "", cantripIds = [], ritualIds = [],
    reachMeters = null, optionIds = [], technique = "" } = {}) => {
    const feat = getFeat(select.value);
    const adept = feat?.id === "adepto-occulto";
    abilityLabel.firstChild.textContent = adept ? "Caratteristica della supplica" : "Caratteristica del +1";
    const abilities = adept ? ADEPT_ABILITIES : feat?.abilityChoices.length > 1 ? feat.abilityChoices : [];
    ability.replaceChildren(new Option("Da scegliere", ""), ...abilities.map((key) => new Option(FEAT_ABILITY_LABELS[key], key)));
    ability.value = abilities.includes(chosenAbility) ? chosenAbility : "";
    abilityLabel.hidden = !abilities.length;
    const asksDamage = !!feat?.choices.includes("damageType");
    damage.replaceChildren(new Option("Da scegliere", ""), ...FEAT_DAMAGE_TYPES.map((type) => new Option(type.label, type.id)));
    damage.value = asksDamage && FEAT_DAMAGE_TYPES.some((type) => type.id === damageType) ? damageType : "";
    damageLabel.hidden = !asksDamage;
    const asksReach = !!feat?.choices.includes("reachMeters");
    reach.value = asksReach && Number(reachMeters) === FEAT_LONG_REACH_METERS ? String(FEAT_LONG_REACH_METERS) : "";
    reachLabel.hidden = !asksReach;
    const classes = feat?.classChoices || [];
    classSelect.replaceChildren(new Option("Da scegliere", ""), ...classes.map((id) => new Option(FEAT_CLASS_LABELS[id] || id, id)));
    classSelect.value = classes.includes(classId) ? classId : "";
    classLabel.hidden = !classes.length;
    // The feat's own cantrips (lot F3b-3: Spell Sniper's, with an attack roll); one outside them stays, by name.
    const cantripMenus = Array.from({ length: feat?.cantrips || 0 }, (_, index) => {
      const cantrip = document.createElement("select");
      cantrip.dataset.featField = "cantrip";
      const current = String((Array.isArray(cantripIds) ? cantripIds : [])[index] || "");
      const outside = current && !feat.cantripCandidates.some((entry) => entry.spellId === current)
        ? FEAT_CANTRIPS.find((entry) => entry.spellId === current)?.name || current : "";
      cantrip.replaceChildren(new Option("Da scegliere", ""), ...feat.cantripCandidates.map((entry) => new Option(entry.name, entry.spellId)),
        ...(outside ? [new Option(`Fuori lista: ${outside}`, current)] : []));
      cantrip.value = current;
      cantrip.addEventListener("change", syncFeatWarnings);
      return makeLabel(feat.cantripLabel || (feat.cantrips > 1 ? `Trucchetto ${index + 1}` : "Trucchetto"), cantrip);
    });
    // Lot F9: the options the feat borrows from a class (a fighting style, an invocation), one menu each with the class's
    // records; an invocation's warlock level beside its name. One outside them (an import, a newer client) stays.
    const borrowed = feat?.borrowed;
    const borrowedCandidates = borrowed ? featBorrowedCandidates(feat.id) : [];
    const optionMenus = Array.from({ length: borrowed?.count || 0 }, (_, index) => {
      const option = document.createElement("select");
      option.dataset.featField = "option";
      const current = String((Array.isArray(optionIds) ? optionIds : [])[index] || "");
      option.replaceChildren(new Option("Da scegliere", ""),
        ...borrowedCandidates.map((candidate) => new Option(candidate.minimumLevel > 2 ? `${candidate.name} · ${candidate.minimumLevel}°` : candidate.name,
          candidate.slug)),
        ...(current && !borrowedCandidates.some((candidate) => candidate.slug === current) ? [new Option(`Fuori lista: ${current}`, current)] : []));
      option.value = current;
      option.addEventListener("change", syncFeatWarnings);
      return makeLabel(borrowed.count > 1 ? `${borrowed.label} ${index + 1}` : borrowed.label, option);
    });
    if (feat?.id==="rudimenti-da-guerriero") {
      const menu=techniqueMenu(technique);
      menu.dataset.featField="technique";
      const field=makeLabel("Tecnica Superiore",menu);
      const style=optionMenus[0].querySelector("select");
      const sync=()=>{ field.hidden=style.value!=="superior-technique"; };
      style.addEventListener("change",sync);
      menu.addEventListener("change",syncFeatWarnings);
      sync();
      optionMenus.push(field);
    }
    spellLabels.replaceChildren(...optionMenus, ...cantripMenus, ...featChoiceSlots(feat?.id).map((slot, index) => {
      const spell = document.createElement("select");
      spell.dataset.featField = "spell";
      const current = String((Array.isArray(spellIds) ? spellIds : [])[index] || "");
      spell.replaceChildren(new Option("Da scegliere", ""), ...slot.candidates.map((candidate) => new Option(candidate.name, candidate.spellId)),
        ...(current && !slot.candidates.some((candidate) => candidate.spellId === current) ? [new Option(`Fuori lista: ${current}`, current)] : []));
      spell.value = current;
      spell.addEventListener("change", syncFeatWarnings);
      return makeLabel(slot.label, spell);
    }));
    // Ritual Caster (lot F3b-4): two rituals to start, «+ Rituale» for each one found and copied in the book.
    if (feat?.ritualCandidates.length) {
      const chosenRituals = (Array.isArray(ritualIds) ? ritualIds : []).map((id) => String(id || "")).slice(0, MAX_FEAT_RITUALS);
      const menus = Array.from({ length: Math.max(2, chosenRituals.length) }, (_, index) => ritualMenu(feat, chosenRituals[index] || "", index));
      const addRitual = document.createElement("button");
      addRitual.type = "button";
      addRitual.className = "quick-action-add";
      addRitual.textContent = "+ Rituale";
      addRitual.title = "Un rituale trovato e copiato nel libro dei rituali";
      addRitual.disabled = menus.length >= MAX_FEAT_RITUALS;
      addRitual.addEventListener("click", () => {
        const count = spellLabels.querySelectorAll("[data-feat-field='ritual']").length;
        if (count >= MAX_FEAT_RITUALS) return;
        addRitual.before(ritualMenu(feat, "", count));
        addRitual.disabled = count + 1 >= MAX_FEAT_RITUALS;
        syncFeatWarnings();
      });
      spellLabels.append(...menus, addRitual);
    }
    choices.hidden = abilityLabel.hidden && damageLabel.hidden && reachLabel.hidden && classLabel.hidden && !spellLabels.children.length;
    row.classList.toggle("unknown", !!select.value && !feat);
  };
  syncChoices({ ability: entry?.ability, damageType: entry?.choice?.damageType, spellIds: entry?.choice?.spellIds,
    classId: entry?.choice?.classId, cantripIds: entry?.choice?.cantripIds, ritualIds: entry?.choice?.ritualIds,
    reachMeters: entry?.choice?.reachMeters, optionIds: entry?.choice?.optionIds, technique:entry?.choice?.technique });
  select.addEventListener("change", () => {
    syncChoices();
    syncFeatWarnings();
  });
  damage.addEventListener("change", syncFeatWarnings);
  remove.addEventListener("click", () => {
    row.remove();
    syncFeatAddState();
    syncFeatWarnings();
  });
  row.append(makeLabel("Talento", select), remove, choices, warning);
  return row;
}

function syncFeatAddState() {
  const full = featEditorRows().length >= MAX_FEATS;
  $("featAdd").disabled = full;
  $("featAdd").title = full ? `Massimo ${MAX_FEATS} talenti` : "Aggiungi un talento";
}

// A racial feat on another species, a feat taken twice (featWarnings), an unknown id: under its row.
function syncFeatWarnings() {
  syncClassChoiceWarnings();
  const rows = featEditorRows();
  const entries = rows.map((row) => ({
    id: row.querySelector("[data-feat-field='id']").value,
    choice: { damageType: row.querySelector("[data-feat-field='damageType']").value, spellIds: featRowSpellIds(row),
      cantripIds: featRowCantripIds(row), ritualIds: featRowRitualIds(row), optionIds: featRowOptionIds(row),
      technique:row.querySelector("[data-feat-field='technique']")?.value },
  }));
  // A granted spell also among the quick actions (decision D7): the editor's rows, or the saved ones while a row is incomplete.
  let quickActions = [];
  try {
    quickActions = collectQuickActions();
  } catch {
    quickActions = Array.isArray(profile?.quickActions) ? profile.quickActions : [];
  }
  // The editor's classes, for a ritual above half the character's level (lot F3b-4); the saved ones while a row is incomplete.
  let characterBuild = profile?.characterBuild;
  try {
    characterBuild = collectCharacterBuildEditor();
  } catch {
    characterBuild = profile?.characterBuild;
  }
  const warnings = featWarnings(entries, collectSpecies(), quickActions, characterBuild);
  rows.forEach((row, index) => {
    const id = entries[index].id;
    const unknown = id && !getFeat(id) ? ["Questa versione del plugin non conosce il talento: resta com'è."] : [];
    // Lot F9: an invocation above the character's warlock level (decision D8).
    const borrowed = featBorrowedWarnings(entries[index], characterBuild);
    borrowed.push(...adeptWarnings(entries[index], {characterBuild, feats:entries,
      enabledClassFeatureIds:draftEnabledFeatureIds, spellbook:draftSpellbook}));
    const line = row.querySelector("[data-feat-warning='1']");
    line.textContent = [...unknown, ...(warnings[index] || []), ...borrowed].join(" ");
    line.hidden = !line.textContent;
  });
}

function buildFeatEditor(entries = sanitizeFeats(profile?.[FEATS_FIELD])) {
  $("featEditorList").replaceChildren(...sanitizeFeats(entries).map((entry) => buildFeatEditorRow(entry)));
  syncFeatAddState();
  syncFeatWarnings();
}

// The rows as the card's field: the ability only where the feat offers more than one, the type only for Elemental
// Adept; an unknown feat, and the choices of a newer client, as they came.
function collectFeats() {
  return sanitizeFeats(featEditorRows().map((row) => {
    let original = {};
    try {
      original = JSON.parse(row.dataset.featEntry || "{}") || {};
    } catch {
      original = {};
    }
    const id = row.querySelector("[data-feat-field='id']").value;
    const feat = getFeat(id);
    if (!id) return null;
    if (!feat) return id === original.id ? original : null;
    const { damageType: _previousType, reachMeters: _previousReach, ...kept } = id === original.id && original.choice ? original.choice : {};
    const ability = feat.id === "adepto-occulto" || feat.abilityChoices.length > 1 ? row.querySelector("[data-feat-field='ability']").value : "";
    const damageType = feat.choices.includes("damageType") ? row.querySelector("[data-feat-field='damageType']").value : "";
    // Polearm Master's reach (lot F6-3): saved only when longer than the default 1.5 m.
    const reachMeters = feat.choices.includes("reachMeters")
      && Number(row.querySelector("[data-feat-field='reach']").value) === FEAT_LONG_REACH_METERS ? FEAT_LONG_REACH_METERS : null;
    // The spells it lets choose: the menus' values replace the ones it came with (lot F3b); so do the class and the
    // cantrips (lot F3b-2).
    const spellIds = featChoiceSlots(id).length ? featRowSpellIds(row) : null;
    if (spellIds) delete kept.spellIds;
    const classId = feat.classChoices.length ? row.querySelector("[data-feat-field='class']").value : null;
    if (classId !== null) delete kept.classId;
    const cantripIds = feat.cantrips ? featRowCantripIds(row) : null;
    if (cantripIds) delete kept.cantripIds;
    // The rituals of Ritual Caster's book (lot F3b-4): the chosen ones, each once.
    const ritualIds = feat.ritualCandidates.length ? [...new Set(featRowRitualIds(row).filter(Boolean))] : null;
    if (ritualIds) delete kept.ritualIds;
    // The options it borrows from a class (lot F9): the chosen ones, each once.
    const optionIds = feat.borrowed ? [...new Set(featRowOptionIds(row).filter(Boolean))] : null;
    if (optionIds) delete kept.optionIds;
    if (id==="rudimenti-da-guerriero") {
      delete kept.technique;
      const maneuver=row.querySelector("[data-feat-field='technique']")?.value;
      if (maneuver && optionIds.includes("superior-technique")) kept.technique=maneuver;
    }
    const choice = { ...kept, ...(damageType ? { damageType } : {}), ...(reachMeters ? { reachMeters } : {}), ...(classId ? { classId } : {}),
      ...(cantripIds?.some(Boolean) ? { cantripIds } : {}), ...(spellIds?.some(Boolean) ? { spellIds } : {}),
      ...(ritualIds?.length ? { ritualIds } : {}), ...(optionIds?.length ? { optionIds } : {}) };
    return { id, ...(ability ? { ability } : {}), ...(Object.keys(choice).length ? { choice } : {}) };
  }));
}

// The spells chosen in a Talenti row, one per menu in order ("" for one still to choose).
function featRowSpellIds(row) {
  return Array.from(row.querySelectorAll("[data-feat-field='spell']")).map((select) => select.value);
}

// The options it borrows from a class, the same way (lot F9).
function featRowOptionIds(row) {
  return Array.from(row.querySelectorAll("[data-feat-field='option']")).map((select) => select.value);
}

// Its cantrips, the same way (lot F3b-2).
function featRowCantripIds(row) {
  return Array.from(row.querySelectorAll("[data-feat-field='cantrip']")).map((select) => select.value);
}

// Its rituals, the same way (lot F3b-4).
function featRowRitualIds(row) {
  return Array.from(row.querySelectorAll("[data-feat-field='ritual']")).map((select) => select.value);
}

function collectDamageDefenses() {
  const result = { resistances: [], immunities: [], vulnerabilities: [] };
  for (const type of DAMAGE_TYPES) {
    const list = DEFENSE_LIST_BY_KIND[$(`defense-${type.id}`).value];
    if (list) result[list].push(type.id);
  }
  return sanitizeDamageDefenses(result);
}

function setEditing(active) {
  editing = !!active;
  editorChanged = false;
  // The editor writes the whole book: a preparation in progress is left as stored.
  spellPreparationDraft = null;
  preparationCantrip = null;
  if (!editing) {
    renderClassFeatures();
    syncCardTabs();
    return;
  }
  linkedDraft = !modelMode && sheetLinks() ? item?.metadata?.[META_KEY]?.linkedMonster ?? null : null;
  if (linkedDraft) {
    const base=linkedDraft;
    showModelDestination("edit");
    $("modelHp").value = profile.monster?.hitPoints?.value ?? "";
    $("modelName").value = "";
    $("modelName").disabled=true;
    void monsterModelStore().then(store=>store.getPersisted(profile.monster.ref)).then(row=>{
      if (linkedDraft!==base || !editing) return;
      $("modelName").value=row?.name ?? "";
      $("modelName").disabled=false;
    }).catch(()=>{$("status").textContent="Modello non disponibile.";});
  }
  if (modelMode && sheetLinks()) {
    showModelDestination(editorSession?.initial.mode ?? (monsterModel ? "edit" : "new"));
    $("modelName").value = monsterModel?.name || "";
    $("modelHp").value = monsterModel?.card?.monster?.hitPoints?.value ?? "";
    if (actorSession) {
      document.querySelector('label[for="modelName"]').textContent="Nome del personaggio";
      $("modelDestination").textContent=actorSession.base ? "Modifica la scheda nella campagna. Le ferite e le risorse restano invariate." :
        "Crea una scheda permanente nella campagna.";
      $("modelHp").hidden=!!actorSession.base;
      document.querySelector('label[for="modelHp"]').hidden=!!actorSession.base;
      $("modelVariant").hidden=true;
    }
  }
  $("styleBaseAC").value = "";
  $("armorClassInput").value = profile.armorClass ?? "";
  $("passivePerceptionInput").value = profile.passivePerception ?? "";
  for (const field of PASSIVE_SKILL_FIELDS) $(`${field}Input`).value = profile[field] ?? "";
  $("speedInput").value = profile.speed ?? "";
  rangerDraft=rangerEditor($("rangerTrainingEditor"),profile,previewClassSpells,id=>spellbookSpell(id)?.label || id);
  $("zealotDamage").value = profile.zealotDamage || "";
  $("barbarianEquipment").value = profile.barbarianEquipment || "";
  for (const key of ["str","con"]) $("score-"+key).value=profile.barbarianScores?.[key] ?? "";
  $("primalChampion").checked=profile.barbarianScores?.champion===true;
  $("primalBaseMax").value=profile.barbarianScores?.baseMax ?? "";
  $("monkEquipment").value = profile.monkEquipment || "";
  for(let n=0;n<5;n++) $("kensei-type-"+n).value=profile.monkKensei?.weapons?.[n] || "";
  $("monkBase").value = "";
  $("exhaustionInput").value = profile.exhaustion ?? 0;
  $("spellSaveDCInput").value = profile.spellSaveDC ?? "";
  $("spellAttackBonusInput").value = profile.spellAttackBonus ?? "";
  $("notesInput").value = profile.notes ?? "";
  buildQuickActionEditor();
  buildSpellbookEditor();
  draftMonsterProfile = Object.hasOwn(profile || {}, MONSTER_PROFILE_FIELD) ? sanitizeMonsterProfile(profile[MONSTER_PROFILE_FIELD]) : undefined;
  syncSaveChoice();
  if ($("followsCharacterInput")) $("followsCharacterInput").checked = profile?.[FOLLOWS_CHARACTER_FIELD] === true;
  syncFollowsCharacterBox();
  pendingMonsterHitPoints = null;
  pendingMonsterName = "";
  pendingMonsterPortrait = null;
  pendingMonsterTokenSize = "";
  pendingMonsterText = null;
  pendingMonsterLegendary = null;
  modelImportApplied = false;
  fiveToolsInputs = [];
  $("sheetImportSearch").value = "";
  $("sheetImportPicker").hidden = true;
  setSheetImportOpen(false);
  buildSpeciesEditor();
  buildFeatEditor();
  buildClassBuildEditor();
  const abilityModifiers = sanitizeAbilityModifiers(profile?.[ABILITY_MODIFIERS_FIELD]);
  for (const key of ABILITY_KEYS) $(`ability-${key}`).value = abilityModifiers[key] ?? "";
  for (const key of SAVE_KEYS) $(`save-${key}`).value = profile.savingThrows[key] ?? "";
  const otherBonuses = sanitizeOtherBonuses(profile?.[OTHER_BONUSES_FIELD]);
  $("otherBonusDCInput").value = otherBonuses.spellSaveDC ?? "";
  $("otherBonusAttackInput").value = otherBonuses.spellAttackBonus ?? "";
  $("otherBonusSavesInput").value = otherBonuses.savingThrows ?? "";
  // FV-8 of the VTT: the GM's correction of the senses, only where the host draws a dynamic vision.
  const senses = sanitizeSensesCorrection(profile?.[SENSES_CARD_FIELD]) ?? {};
  for (const name of SENSE_RANGES) $(`sense-${name}Input`).value = senses[name] ?? "";
  for (const field of document.querySelectorAll(".senses-field")) field.hidden = !hasCapability("dynamicVision");
  syncDerivedStats();
  const defenses = sanitizeDamageDefenses(profile?.[DAMAGE_DEFENSES_FIELD]);
  for (const type of DAMAGE_TYPES) $(`defense-${type.id}`).value = damageDefenseFor(defenses, type.id) || "";
  $("status").textContent = "";
  syncCardTabs();
}

async function adjustExhaustion(delta) {
  const operation = sceneLifecycle.capture({ operationId: `initiative-exhaustion:${Date.now().toString(36)}` });
  if (!sceneLifecycle.isCurrent(operation) || !isGM || !item || exhaustionSaving) return;
  // The step moves the stored base: the effective level (base plus the levels of Frenzy and the like, capped at 5) is
  // what the sheet shows, and taking a step from it could move the base by two.
  const base = initiativeCardBaseExhaustion(item);
  const nextBase = Math.max(0, Math.min(5, base + delta));
  if (nextBase === base) return;
  const next = Math.max(0, Math.min(5, Number(profile.exhaustion || 0) + delta));
  exhaustionSaving = true;
  exhaustionPending = next;
  renderView();
  try {
    const ownerSceneContext = await getEffectsMutationSceneContext({ commandId: operation.operationId });
    if (!sceneLifecycle.isCurrent(operation)) return;
    await saveInitiativeCard(item.id, item.name, { ...profile, exhaustion: next }, {
      baseExhaustion: nextBase,
      isCurrent: () => sceneLifecycle.isCurrent(operation),
      commandId: ownerSceneContext.commandId,
      sceneIdentity: ownerSceneContext.sceneIdentity,
    });
    if (!sceneLifecycle.isCurrent(operation)) return;
    [item] = await OBR.scene.items.getItems([item.id]);
    if (!sceneLifecycle.isCurrent(operation)) return;
    profile = getInitiativeCard(item);
  } catch (err) {
    console.warn("[initiative-card] Indebolimento:", err?.message || err);
  } finally {
    exhaustionSaving = false;
    exhaustionPending = null;
    if (sceneLifecycle.isReady()) renderView();
  }
}

// «Altri bonus» as the form has them now.
function collectSensesCorrection() {
  return sanitizeSensesCorrection(Object.fromEntries(SENSE_RANGES.map((name) => [name, $(`sense-${name}Input`).value])));
}

function collectOtherBonuses() {
  return sanitizeOtherBonuses({
    spellSaveDC: $("otherBonusDCInput").value,
    spellAttackBonus: $("otherBonusAttackInput").value,
    savingThrows: $("otherBonusSavesInput").value,
  });
}

// 28/11: the DC, the spell attack and the saves the class tables give (characterDerivedStatsCore.js), from the form as it
// is now (classes, modifiers, feats, «Altri bonus» not saved yet count). A computed box is read only, with how it is
// made in its tooltip; one the tables cannot give (no modifier, no spellcasting class, a monster's sheet) stays typed.
function collectKensei() {
  return {weapons:Array.from({length:5},(_,i)=>$("kensei-type-"+i).value.trim()),brush:profile.monkKensei?.brush};
}

$("kensei-training").addEventListener("input",syncMonkTraining);
function syncMonkTraining() {
  const panel = $("monkTraining");
  const stats = draftMonsterProfile ? null : monkStats({
    characterBuild:collectCharacterBuildEditor(), monkEquipment:$("monkEquipment").value,
    abilityModifiers:Object.fromEntries(ABILITY_KEYS.map(key => [key, $("ability-"+key)?.value ?? ""])),
  }, $("monkBase").value);
  panel.hidden = !stats;
  if (!stats) return;
  const {ac, speed, bonus, unarmored, barbarianFirst} = stats;
  const training = kenseiTraining({characterBuild:collectCharacterBuildEditor(),monkKensei:collectKensei(),
    classFeaturesConfigured:true, enabledClassFeatureIds:[...draftEnabledFeatureIds]});
  $("kensei-training").hidden=!training.limit;
  for(let i=0;i<5;i++) $("kensei-type-"+i).parentElement.hidden=i>=training.limit;
  $("kensei-types").replaceChildren(...training.weapons.map(name=>new Option(name,name)));
  $("monkAC").disabled = ac === null;
  $("monkAC").textContent = ac === null ? "Applica CA" : "Applica CA " + ac;
  $("monkBase").disabled = !bonus;
  $("monkSpeed").disabled = speed === null;
  $("monkSpeed").textContent = speed === null ? "Applica velocità" : "Applica " + speed.toLocaleString("it") + " m";
  $("monkTrainingNote").textContent = [
    "CA e velocità in scheda sono totali. Controllali se cambi equipaggiamento.",
    !unarmored && "Per le proposte conferma l’assenza di armatura e scudo.",
    barbarianFirst && "Difesa Senza Armatura già acquisita da Barbaro.",
    unarmored && !barbarianFirst && ac === null && "Servono Des e Sag.",
    bonus > 0 && "Movimento +" + bonus.toLocaleString("it") + " m.",
  ].filter(Boolean).join(" ");
  $("monkAC").onclick = () => { if (ac !== null) $("armorClassInput").value = ac; };
  $("monkSpeed").onclick = () => { if (speed !== null) $("speedInput").value = speed; };
}

function draftBarbarianScores() {
  return {str:$("score-str").value,con:$("score-con").value,champion:$("primalChampion").checked,baseMax:$("primalBaseMax").value};
}

function syncBarbarianScores(profile) {
  const panel=$("barbarianScores");
  panel.hidden=!profile.characterBuild.some(c=>c.classId==="barbaro" &&
    (c.level>=18 || c.level>=6 && c.subclassId==="barbaro-cammino-del-combattente-totemico"));
  if (panel.hidden) return;
  const scores=barbarianScoreView(profile,draftBarbarianScores());
  $("championOption").hidden=!scores.available;
  const results=[];
  for (const key of ["str","con"]) {
    if (!scores[key]) continue;
    $("ability-"+key).value=Math.floor((scores[key]-10)/2);
    results.push((key==="str"?"For ":"Cos ")+scores[key]);
  }
  $("championMax").hidden=!scores.hpBonus;
  if (scores.champion && (!scores.str || !scores.con)) results.push("Il +4 vale solo per i punteggi inseriti.");
  if (scores.hpBonus) results.push("PF massimi +"+scores.hpBonus+". Per aggiornarli, indica il massimo precedente e conferma in Capacità dopo il salvataggio.");
  $("primalResult").textContent=results.join(" · ");
}

function syncBarbarianTraining(profile) {
  const panel = $("barbarianTraining");
  const barbarian=profile.characterBuild.some(c=>c.classId==="barbaro");
  const saint=getEnabledClassFeatures(profile).some(f=>f.id===FORGE_SAINT);
  panel.hidden=!!draftMonsterProfile || !(barbarian || saint);
  if (panel.hidden) return;
  $("equipmentOwner").textContent=saint?"Equipaggiamento":"Barbaro · equipaggiamento";
  $("barbarianAC").hidden=!barbarian;
  $("barbarianTrainingNote").hidden=!barbarian;
  syncBarbarianScores(profile);
  $("zealotTraining").hidden=!getEnabledClassFeatures(profile).some(f=>f.id===DIVINE_FURY);
  if (!barbarian) return;
  const equipment = $("barbarianEquipment").value;
  const abilityModifiers=Object.fromEntries(ABILITY_KEYS.map(key => [key, $("ability-"+key)?.value ?? ""]));
  const ac = barbarianAC({...profile, barbarianEquipment:equipment,abilityModifiers});
  const button = $("barbarianAC");
  button.disabled = ac === null;
  button.textContent = ac === null ? "Applica CA" : "Applica CA " + ac;
  button.onclick = () => { if (ac !== null) $("armorClassInput").value = ac; };
  const features = getEnabledClassFeatures(profile);
  const first = profile.characterBuild.find(c => ["monaco","barbaro"].includes(c.classId));
  $("barbarianTrainingNote").textContent = [
    !equipment && "Conferma l’equipaggiamento per la CA.",
    features.some(f => f.id === "barbaro-difesa-senza-armatura") &&
      (first.classId === "monaco" ? "Difesa Senza Armatura già acquisita da Monaco." :
        ["bare","shield"].includes(equipment) && (ac === null ? "Servono Des e Cos." : "CA pari a 10 + Des + Cos" + (equipment === "shield" ? " + 2 di scudo." : "."))),
    features.some(f => f.id === "barbaro-movimento-veloce") && (equipment === "heavy"
      ? "Movimento Veloce sospeso con l’armatura pesante."
      : "La mappa aggiunge 3 m alla velocità indicata. Non includerli nella scheda."),
  ].filter(Boolean).join(" ");
}

function syncDerivedStats() {
  syncMonkTraining();
  const profile=draftStyleProfile();
  syncBarbarianTraining(profile);
  const dragon=draftMonsterProfile ? null : draconicAC({...profile,abilityModifiers:{dex:$("ability-dex")?.value},
    armorClass:$("armorClassInput").value,monkEquipment:$("monkEquipment").value,barbarianEquipment:$("barbarianEquipment").value});
  $("draconicDefense").hidden=dragon===null;
  if (dragon!==null) {
    $("draconicAC").textContent="Resilienza Draconica · Applica CA "+dragon+" senza armatura";
    $("draconicAC").onclick=()=>{ $("armorClassInput").value=dragon; $("draconicDefense").hidden=true; };
  }
  syncExpertise();
  $("styleDefense").hidden=!!draftMonsterProfile || !fightingStyles(profile).has("difesa");
  const ac=defenseAC(profile,$("styleBaseAC").value);
  $("styleAC").disabled=ac===null;
  $("styleAC").textContent=ac===null?"Applica Difesa +1":"Applica CA "+ac;
  $("styleAC").onclick=()=>{ if (ac!==null) $("armorClassInput").value=ac; };
  const signed = (value) => `${value >= 0 ? "+" : ""}${value}`;
  let derived = null;
  try {
    derived = draftMonsterProfile ? null : derivedCharacterStats({
      classFeaturesConfigured:true, enabledClassFeatureIds:[...draftEnabledFeatureIds],
      characterBuild: collectCharacterBuildEditor(),
      [ABILITY_MODIFIERS_FIELD]: sanitizeAbilityModifiers(Object.fromEntries(ABILITY_KEYS.map((key) => [key, $(`ability-${key}`)?.value ?? ""]))),
      [FEATS_FIELD]: collectFeats(),
      [OTHER_BONUSES_FIELD]: collectOtherBonuses(),
    });
  } catch {
    derived = null;
  }
  const other = collectOtherBonuses();
  const extra = (value) => (value ? `, altri ${signed(value)}` : "");
  const caster = derived?.spellcasting;
  const casterName = caster ? CLASS_FEATURE_CLASSES.find((entry) => entry.id === caster.classId)?.name || caster.classId : "";
  const boxes = [
    ["spellSaveDCInput", derived?.spellSaveDC ?? null,
      caster ? `8 + competenza ${signed(derived.proficiency)} + ${labels[caster.ability]} ${signed(caster.modifier)}${extra(other.spellSaveDC)} (${casterName})` : ""],
    ["spellAttackBonusInput", derived?.spellAttackBonus ?? null,
      caster ? `Competenza ${signed(derived.proficiency)} + ${labels[caster.ability]} ${signed(caster.modifier)}${extra(other.spellAttackBonus)} (${casterName})` : ""],
    ...SAVE_KEYS.map((key) => [`save-${key}`, derived?.savingThrows?.[key] ?? null,
      derived ? `${labels[key]} ${signed(derived.savingThrows[key] - (derived.proficientSaves.includes(key) ? derived.proficiency : 0) - (other.savingThrows || 0))}`
        + `${derived.proficientSaves.includes(key) ? ` + competenza ${signed(derived.proficiency)}` : ""}${extra(other.savingThrows)}` : ""]),
  ];
  for (const [id, value, how] of boxes) {
    const input = $(id);
    if (!input) continue;
    const computed = value !== null;
    if (computed) input.value = String(value);
    input.readOnly = computed;
    input.title = computed ? `Automatico: ${how}` : "";
  }
  const hint = $("derivedStatsHint");
  if (!hint) return;
  hint.hidden = !derived;
  if (derived) {
    hint.textContent = `CD, attacco degli incantesimi e tiri salvezza si calcolano da classi, livello e modificatori: competenza ${signed(derived.proficiency)}`
      + `${derived.proficientSaves.length ? `, TS di competenza ${derived.proficientSaves.map((key) => labels[key]).join(", ")}` : ""}`
      + `${caster ? `, incantatore ${casterName} (${labels[caster.ability]})` : ""}. Gli oggetti vanno in «Altri bonus».`;
  }
}

function buildSaveInputs() {
  $("saveInputs").replaceChildren(...SAVE_KEYS.map((key) => {
    const label = document.createElement("label");
    label.textContent = labels[key];
    const input = document.createElement("input");
    input.id = `save-${key}`;
    input.type = "number";
    input.min = "-99";
    input.max = "99";
    label.appendChild(input);
    return label;
  }));
}

function subscribeToSourceItemChanges() {
  OBR.scene.items.onChange((items) => {
    const next = (Array.isArray(items) ? items : [])
      .find((entry) => entry?.id === sourceId);
    if (!next) return;
    item = next;
    if (editing || classFeatureMutating || quickActionLaunching) return;
    for (const copy of $("classFeatureActive")?.querySelectorAll(".class-feature-active-copy") || [])
      void copy.refreshDance?.(items);
    // Another token moved, a label or a bar changed: the card stays as drawn, its buttons under the cursor.
    const signature = sourceItemSignature(next);
    if (signature && signature === renderedItemSignature) return;
    profile = getInitiativeCard(item);
    applyFactionTheme();
    renderView();
  });
}

function subscribeToSceneStateChanges() {
  OBR.scene.onMetadataChange((metadata) => {
    const nextRound = Math.max(
      1,
      Math.floor(Number(metadata?.[`${ID}/state`]?.round) || 1)
    );
    const next=metadata?.[`${ID}/state`] ?? null;
    const bonusChanged=item && profile?.characterBuild?.some(row=>row.classId==="paladino" || row.classId==="chierico") &&
      [HARNESS,CLERIC_HARNESS,NIGHT_STEPS,MOVE_COPY,NATURE_MASTER,INSPIRING,LEGEND,MORTAL_BULWARK].some(id=>monkBonusPlan(item,featureTurn,id)?.reason!==monkBonusPlan(item,next,id)?.reason);
    const inspirationChanged=item && profile?.characterBuild?.some(row=>row.classId==="bardo") &&
      (dancingOrderPlan(item,featureTurn)?.next.turnKey!==dancingOrderPlan(item,next)?.next.turnKey ||
        inspirationBlocker(item,featureTurn)!==inspirationBlocker(item,next) ||
        countercharmBlocker(item,featureTurn)!==countercharmBlocker(item,next));
    const pathChanged=item && profile?.characterBuild?.some(row=>["mago-scuola-di-negromanzia","mago-scuola-di-ammaliamento","mago-scuola-di-divinazione","mago-scuola-di-evocazione","druido-circolo-dei-sogni","druido-circolo-del-pastore","druido-circolo-delle-stelle","druido-circolo-della-fiamma"].includes(row.subclassId)) &&
      currentInitiativeTurnKey(featureTurn)!==currentInitiativeTurnKey(next);
    const readingChanged=item && getClassFeatureState(item).instances.some(i=>i.featureId===READ_THOUGHTS) &&
      canSuggest(item,featureTurn)!==canSuggest(item,next);
    const soulChanged=item && soulSpent(item.metadata?.[META_KEY],item.id,featureTurn)!==soulSpent(item.metadata?.[META_KEY],item.id,next);
    featureTurn=next;
    if (nextRound === currentRoundValue && !soulChanged && !bonusChanged && !inspirationChanged && !readingChanged && !pathChanged) {
      for (const copy of $("classFeatureActive")?.querySelectorAll(".class-feature-active-copy") || [])
        void copy.refreshDance?.();
      return;
    }
    currentRoundValue = nextRound;
    if (editing || classFeatureMutating || quickActionLaunching) return;
    renderView();
  });
}

OBR.onReady(async () => {
  if (modelMode) {
    await openMonsterModel();
    return;
  }
  sceneLifecycle.subscribe((event) => {
    if (event.phase === "unavailable") {
      dismissQuestion();
      item = null;
      profile = null;
      editing = false;
      classFeatureMutating = false;
      quickActionLaunching = false;
      document.querySelectorAll("input, select, textarea, button").forEach((control) => {
        if (control.id !== "close") control.disabled = true;
      });
      $("status").textContent = "Scena cambiata: riapri la scheda.";
      $("classFeatureRunStatus").textContent = "Scena cambiata: riapri la scheda.";
      closeInitiativeCardPopover();
    } else if (event.phase === "ready" && event.reason !== "scene-bootstrap-ready") {
      window.location.reload();
    }
  });
  await sceneLifecycle.mount();
  if (!sceneLifecycle.isReady()) {
    $("title").textContent = "Scheda non disponibile";
    $("hp").textContent = "Scena non disponibile: riapri la scheda.";
    return;
  }
  try {
    const [items, role, sceneMetadata] = await Promise.all([
      OBR.scene.items.getItems([sourceId]),
      OBR.player.getRole(),
      OBR.scene.getMetadata().catch(() => ({})),
    ]);
    if (!sceneLifecycle.isReady()) throw new Error("Scena cambiata: riapri la scheda.");
    item = items[0] || null;
    isGM = role === "GM";
    viewerId = isGM ? "" : await OBR.player.getId();
    featureTurn=sceneMetadata?.[`${ID}/state`] ?? null;
    currentRoundValue = Math.max(
      1,
      Math.floor(Number(sceneMetadata?.[`${ID}/state`]?.round) || 1)
    );
    if (!item) throw new Error("Token non trovato");
    applyFactionTheme();
    // The realignment of the Room registry and of the token runs after the first render (deferWrites). A player reads
    // their own token only (F4-11 of the VTT's docs/PIANO_FASE_4B.md): online the room's cards by name, with the
    // monsters' stat blocks, never reach them; the GM keeps the token aligned with the room's card.
    // A targeted visit reads the winning profile, without writing back to the registry or the token.
    profile = await loadInitiativeCard(item, { hydrate: isGM && !requestedFeature, deferWrites: true, ...(isGM ? {} : { registry: {} }) });
    populateQuickActionDatalists();
    populateSpellbookDatalist();
    buildAbilityModifierInputs();
    buildSaveInputs();
    buildDefenseInputs();
    subscribeToSourceItemChanges();
    subscribeToSceneStateChanges();
    renderView();
    // The rules text of the class features arrives after the first render (classFeatureDescriptions.js).
    void loadClassFeatureDescriptions()
      .then(() => {
        if (sceneLifecycle.isReady() && !editing && !classFeatureMutating) {
          const focused=document.activeElement?.closest("#classFeatureList [data-feature-id]")?.dataset.featureId
            || document.activeElement?.closest("[data-companion-id]")?.dataset.companionId;
          renderClassFeatures();
          if (focused && activeCardTab==="class-features") focusFeature(focused);
        }
      })
      .catch((error) => console.warn("[initiative-card] class feature descriptions:", error?.message || error));
    if (isGM && !requestedFeature && !hasInitiativeCardValues(profile)) setEditing(true);
    else syncCardTabs();
    if (isGM && !modelMode) {
      listenForFeature(OBR,MODAL_ID,sourceId,focusFeature);
      if (requestedFeature) focusFeature(requestedFeature);
    }
    if (!editing) await runRequestedQuickActionOnce();
  } catch (err) {
    $("title").textContent = "Scheda non disponibile";
    $("edit").style.display = "none";
    $("hp").textContent = err?.message || "Errore";
  }
});

$("close").addEventListener("click", closeInitiativeCardPopover);
// 19/12: only once the card is loaded (syncCardTabs shows the button): the editor opened before it was empty, and its save
// wrote the empty fields over the card.
$("modelVariant")?.addEventListener("click",()=>{
  showModelDestination("variant");
  $("modelName").select();
});
$("edit").addEventListener("click", () => { if (profile) setEditing(true); });
$("cancel").addEventListener("click", async () => {
  if (editing && editorChanged && !await askDiscard($("title").textContent)) return;
  // A new monster's model left without a save (DG-4b): nothing to show, the window closes.
  if (modelMode && (!monsterModel || editorSession)) { editorChanged = false; closeInitiativeCardPopover(); return; }
  setEditing(false);
});
$("statsTab").addEventListener("click", () => setCardTab("stats"));
$("spellbookTab").addEventListener("click", () => setCardTab("spellbook"));
$("spellbookAdd").addEventListener("click", addSpellbookSpell);
$("sheetImportToggle").addEventListener("click", () => setSheetImportOpen($("sheetImport").hidden));
$("sheetImportClose").addEventListener("click", () => setSheetImportOpen(false));
$("sheetImportRead").addEventListener("click", readSheetImport);
$("sheetImportFileButton").addEventListener("click", () => $("sheetImportFile").click());
$("sheetImportFile").addEventListener("change", () => {
  const files = $("sheetImportFile").files;
  void loadSheetImportFiles(files).finally(() => { $("sheetImportFile").value = ""; });
});
$("sheetImportSearch").addEventListener("input", () => renderFiveToolsPicker());
// Enter in the search moves to the list of monsters: it submitted the whole sheet and dropped the loaded files
// (lot L19).
$("sheetImportSearch").addEventListener("keydown", (event) => {
  if (event.key !== "Enter" || event.isComposing) return;
  event.preventDefault();
  renderFiveToolsPicker();
  $("sheetImportMonster")?.focus?.();
});
for (const type of ["input", "change"]) {
  $("form").addEventListener(type, () => { if (editing) editorChanged = true; });
}
// The editor's own buttons (add a quick action, a spell, a defense…) change the draft too; the tabs do not.
$("form").addEventListener("click", (event) => {
  const button = event.target?.closest?.("button");
  if (!editing || !button || button.type === "submit" || button.id === "cancel" || /Tab$/.test(button.id || "")) return;
  editorChanged = true;
});
// The archive's list of books is read when the GM opens "Archivio online", not before.
$("sheetImportArchive").addEventListener("toggle", () => {
  if ($("sheetImportArchive").open && archivePanel().hasBase()) void archivePanel().loadIndex();
});
$("sheetImportMonster").addEventListener("change", () => {
  const monster = fiveToolsCollection(allFiveToolsInputs(), { allow2024: fiveTools2024() }).monsters
    .find((entry) => fiveToolsMonsterLabel(entry) === $("sheetImportMonster").value);
  if (monster) void readFiveToolsMonster(monster);
});
$("sheetImportApply").addEventListener("click", applySheetImport);
// Enter adds the spell: it must not submit the whole sheet.
$("spellbookSearch").addEventListener("keydown", (event) => {
  if (event.key !== "Enter") return;
  event.preventDefault();
  addSpellbookSpell();
});
$("quickActionsTab").addEventListener("click", () => setCardTab("quick-actions"));
$("attacksTab").addEventListener("click", () => setCardTab("attacks"));
$("classFeaturesTab").addEventListener("click", () => setCardTab("class-features"));
$("exhaustionDown").addEventListener("click", () => void adjustExhaustion(-1));
$("exhaustionUp").addEventListener("click", () => void adjustExhaustion(1));
$("quickActionAdd").addEventListener("click", () => {
  const list = $("quickActionEditorList");
  if (list.querySelectorAll("[data-quick-action-row='1']").length >= MAX_QUICK_ACTIONS) return;
  const row = buildQuickActionEditorRow();
  list.appendChild(row);
  syncQuickActionAddState();
  row.querySelector("[data-quick-action-field='label']")?.focus();
});
$("attackImportToggle").addEventListener("click", () => setAttackImportOpen($("attackImport").hidden));
$("attackImportCancel").addEventListener("click", () => setAttackImportOpen(false));
$("attackImportApply").addEventListener("click", importAttacks);
$("attackAdd").addEventListener("click", () => {
  const list = $("attackEditorList");
  if (list.querySelectorAll("[data-quick-action-row='1']").length >= MAX_QUICK_ACTION_ATTACKS) return;
  const row = buildQuickActionEditorRow(null, { attack: true });
  list.appendChild(row);
  syncQuickActionAddState();
  row.querySelector("[data-quick-action-field='label']")?.focus();
});
$("speciesInput").addEventListener("change", () => {
  buildSpeciesAncestryOptions($("speciesInput").value);
  syncSpeciesSpellAbilityRow();
  syncFeatWarnings();
});
// A racial feat of Xanathar may ask for a subrace (Drow High Magic): its warning follows the option too.
$("speciesAncestryInput").addEventListener("change", syncFeatWarnings);
$("featAdd").addEventListener("click", () => {
  if (featEditorRows().length >= MAX_FEATS) return;
  const row = buildFeatEditorRow();
  $("featEditorList").appendChild(row);
  syncFeatAddState();
  row.querySelector("[data-feat-field='id']")?.focus();
});
$("classBuildAdd").addEventListener("click", () => {
  const list = $("classBuildEditorList");
  if (list.querySelectorAll("[data-class-build-row='1']").length >= MAX_CHARACTER_CLASSES) {
    return;
  }
  const row = buildClassBuildEditorRow();
  list.appendChild(row);
  syncClassBuildAddState();
  buildClassFeatureEditor();
  row.querySelector("[data-class-build-field='classId']")?.focus();
});
// Every change of the form may change what the tables give: classes, levels, modifiers, feats, «Altri bonus».
for (const type of ["input", "change"]) {
  $("form").addEventListener(type, (event) => {
    if (!editing || event.target?.readOnly) return;
    // Overriding a modifier invalidates the corresponding exact score.
    for (const key of ["str","con"]) if (event.target.id==="ability-"+key) $("score-"+key).value="";
    syncDerivedStats();
  });
}
// A class or a feat added or removed, a stat block applied: after the click has changed the form.
$("form").addEventListener("click", (event) => {
  if (editing && event.target?.closest?.("button")) setTimeout(() => { if (editing) syncDerivedStats(); }, 0);
});

// DG-4b of the VTT (docs/STUDIO_DATI_DI_GIOCO.md, DG4-D5 (a)): the sheet on a monster's model, without a token. The
// model's card is drawn as a token's would be (a stand-in item with no state of its own); what needs a token (hit points,
// exhaustion, the actions' launch) is hidden by body[data-card-mode="model"].
let monsterModelStoreInstance = null;
async function monsterModelStore() {
  if (!monsterModelStoreInstance) {
    const { createMonsterModelStore } = await import("./monsterModelStore.js");
    monsterModelStoreInstance = createMonsterModelStore();
  }
  return monsterModelStoreInstance;
}

function showMonsterModel() {
  item = {
    id: "",
    name: monsterModel?.name || "Nuovo mostro",
    ...(monsterModel?.portrait ? { image: { url: monsterModel.portrait } } : {}),
    metadata: { [META_KEY]: { attitude: "enemy", ...(monsterModel ? { initiativeCard: monsterModel.card } : {}) } },
  };
  profile = getInitiativeCard(item);
}

async function openMonsterModel() {
  document.body.dataset.cardMode = "model";
  const eyebrow = document.querySelector(".eyebrow");
  if (eyebrow) eyebrow.textContent = "Mostro";
  try {
    isGM = (await OBR.player.getRole()) === "GM";
    if (!isGM) throw new Error("Solo il GM apre i mostri.");
    const wanted = modelSearch && modelSearch !== MONSTER_MODEL_NEW ? modelSearch : "";
    const ticket = initiativeCardSearchParams.get("sheetTicket");
    if (ticket) {
      editorSession = claimSheetEditor(ticket);
      if (!editorSession) throw Error("Richiesta scaduta. Riapri la scheda.");
    }
    if (editorSession?.initial.mode==="actor") {
      actorSession=editorSession.initial;
      if (eyebrow) eyebrow.textContent=actorSession.actorKind==="pc"?"Personaggio":"PNG ricorrente";
    }
    monsterModel = editorSession?.initial.row ?? (wanted ? await (await monsterModelStore()).get(wanted) : null);
    if (wanted && !monsterModel) throw new Error("Mostro non trovato: forse è stato tolto.");
    showMonsterModel();
    if (actorSession) {
      item.name=monsterModel?.name || "Nuovo personaggio";
      item.metadata[META_KEY].attitude=actorSession.actorKind==="pc"?"pc":"ally";
      profile=getInitiativeCard(item);
    }
    applyFactionTheme();
    populateQuickActionDatalists();
    populateSpellbookDatalist();
    buildAbilityModifierInputs();
    buildSaveInputs();
    buildDefenseInputs();
    renderView();
    void loadClassFeatureDescriptions()
      .then(() => { if (!editing) renderClassFeatures(); })
      .catch((error) => console.warn("[initiative-card] class feature descriptions:", error?.message || error));
    if (!monsterModel || editorSession) {
      setEditing(true);
      if (!sheetLinks()) setSheetImportOpen(true);
    } else {
      syncCardTabs();
    }
  } catch (err) {
    $("title").textContent = "Mostro non disponibile";
    $("edit").style.display = "none";
    $("characterBuildLine").textContent = err?.message || "Errore";
    $("characterBuildLine").hidden = false;
  }
}

async function saveLibraryDraft(card,portrait) {
  if (!sheetLinks() || await OBR.player.getRole() !== "GM") throw Error("Solo il GM salva i modelli.");
  const {saveEditorDraft} = await import("./linkedSheetEditor.js");
  const {modelVersion,linkedModelKey} = await import("./linkedMonsterModel.js");
  const store = await monsterModelStore();
  const name = $("modelName").value.trim();
  const hp = Number($("modelHp").value);
  const monster = {...card.monster};
  if (monster.hitPoints?.value !== hp) {
    if (hp) monster.hitPoints = {value:hp};
    else delete monster.hitPoints;
  }
  const picture = portrait ? await sharedPortrait(portrait,name).catch(()=>portrait) : monsterModel?.portrait;
  const outcome = await saveEditorDraft(store,{
    mode:libraryMode, operationId:libraryOperation,
    base:monsterModel && modelVersion(monsterModel), card:{...card,monster}, name,portrait:picture,
    imported:modelImportApplied, text:pendingMonsterText ?? (libraryMode === "book" || editorSession?.initial.legacy ? monsterModel?.text : undefined),
  });
  if (outcome.status !== "saved") throw Error(outcome.status === "conflict"
    ? "Il modello è cambiato. La bozza resta aperta. Confrontala con la scheda nei Dati."
    : "Scheda non salvata. Riprova.");
  const {notifyMonsterModelsChanged} = await import("./monsterModelStore.js");
  notifyMonsterModelsChanged();
  if (editorSession) {
    editorSession.finish(outcome);
    editorChanged = false;
    await closeInitiativeCardPopover();
    return;
  }
  monsterModel = await store.getPersisted(linkedModelKey(outcome.current.id));
  if (!monsterModel) throw Error("Modello salvato, riapri la scheda dai Dati.");
  history.replaceState(null,"","?model=" + encodeURIComponent(monsterModel.ref));
  modelImportApplied = false;
  showMonsterModel();
  renderView();
  setEditing(false);
}

async function saveMonsterModel(submit) {
  if (!isGM) return;
  if (submit) submit.disabled = true;
  $("status").textContent = "";
  try {
    const card = mergeInitiativeCardFields(profile, collectCardFields());
    if (actorSession) {
      const {saveCampaignActor}=await import("./campaignActorRuntime.js");
      const outcome=await saveCampaignActor(actorSession,{
        name:$("modelName").value,card,initialHp:Number($("modelHp").value),
      },libraryOperation);
      if (outcome.status!=="saved") throw Error("Scheda modificata altrove. Riapri il personaggio.");
      editorSession.finish(outcome);
      editorChanged=false;
      await closeInitiativeCardPopover();
      return;
    }
    let portrait = "";
    if (pendingMonsterPortrait) {
      // ET-4 of the VTT: a portrait of the VTT's copy is kept by the host first, as a token's.
      portrait = await portraitAddress(pendingMonsterPortrait.url).catch(() => pendingMonsterPortrait.url);
    }
    if (libraryMode) {
      await saveLibraryDraft(card,portrait);
      return;
    }
    const { model, other, error } = monsterModelAfterSave({ previous: monsterModel, card, portrait, importApplied: modelImportApplied, changed: editorChanged });
    if (error) throw new Error(error);
    // DG-5c of the VTT: the portrait kept in its Raccolta, for every campaign; one not found keeps its address.
    if (model.portrait) model.portrait = await sharedPortrait(model.portrait, model.name).catch(() => model.portrait);
    const store = await monsterModelStore();
    if (store.versioned) throw Error("Riapri l’editor del modello.");
    if (!monsterModel || other) {
      const existing = await store.get(model.ref);
      if (existing) throw new Error(`${existing.name} c'è già nei Mostri: aprilo da lì.`);
    }
    let statblockTextStatus = "";
    if (pendingMonsterText) {
      try {
        const outcome = await statblockTextLoader().put(pendingMonsterText);
        if (!outcome.persisted) statblockTextStatus = `Testo dello statblock tenuto solo per questa sessione: ${outcome.reason}.`;
      } catch (textError) {
        statblockTextStatus = `Testo dello statblock non salvato: ${textError?.message || textError}.`;
      }
    }
    const kept = await store.put(model);
    const { notifyMonsterModelsChanged } = await import("./monsterModelStore.js");
    notifyMonsterModelsChanged();
    pendingMonsterText = null;
    pendingMonsterPortrait = null;
    pendingMonsterHitPoints = null;
    pendingMonsterTokenSize = "";
    pendingMonsterLegendary = null;
    pendingMonsterName = "";
    modelImportApplied = false;
    monsterModel = model;
    if (other || modelSearch === MONSTER_MODEL_NEW || !modelSearch) {
      try { history.replaceState(null, "", `?model=${encodeURIComponent(model.ref)}`); } catch {}
    }
    showMonsterModel();
    renderView();
    setEditing(false);
    const status = [other ? `Salvato come nuovo mostro: ${model.name}.` : "", kept.persisted ? "" : `Tenuto solo per questa sessione: ${kept.reason}.`, statblockTextStatus].filter(Boolean).join(" ");
    if (status) $("status").textContent = status;
  } catch (err) {
    $("status").textContent = err?.message || "Salvataggio non riuscito";
  } finally {
    if (submit) submit.disabled = false;
  }
}

// DG-4c of the VTT: «Salva per tutti» from a token's sheet writes the monster's model of the library from the token's
// card: the import's when one was applied, else «modificata» when it differs. Its status line, or "".
async function writeMonsterModelFromToken(card, { text = null, importApplied = false, changed = false, portrait = "" } = {}) {
  try {
    const store = await monsterModelStore();
    const previous = await store.get(card?.[MONSTER_PROFILE_FIELD]?.ref);
    const differs = !previous || JSON.stringify(monsterStatblockOf(card)) !== JSON.stringify(previous.card);
    const { model, error } = monsterModelAfterSave({ previous, card, portrait: portrait || previous?.portrait || tokenPortraitUrl(item),
      importApplied, changed: changed && differs, name: item?.name });
    if (error) return `Mostro della libreria non aggiornato: ${error}`;
    let kept;
    if (store.versioned) {
      if (await OBR.player.getRole() !== "GM") throw Error("Solo il GM salva i modelli.");
      const { keepLibraryModel } = await import("./modelAuthority.js");
      await keepLibraryModel(store,previous,model,text,importApplied);
      kept = {persisted:true};
    } else kept = await store.put(model);
    const { notifyMonsterModelsChanged } = await import("./monsterModelStore.js");
    notifyMonsterModelsChanged();
    return kept.persisted ? "" : `Mostro della libreria tenuto solo per questa sessione: ${kept.reason}.`;
  } catch (error) {
    return `Mostro della libreria non aggiornato: ${error?.message || error}.`;
  }
}

// «Solo questo token» and «Salva per tutti» for a monster's card with a reference, a single «Salva» otherwise.
function syncSaveChoice() {
  const all = $("saveAll");
  const only = $("saveOnly");
  if (!all || !only) return;
  const linked = !modelMode && item?.metadata?.[META_KEY]?.linkedMonster;
  const choice = !linked && !modelMode && monsterModelSaveChoice(draftMonsterProfile);
  only.hidden = !choice;
  all.value = choice ? "all" : "";
  if (libraryMode === "variant") all.textContent = "Salva variante";
  else all.textContent = linked ? "Salva modello" : choice ? "Salva per tutti" : "Salva";
  all.title = choice ? "Anche il mostro nei Dati e gli altri token di questo mostro nella scena" : "";
}

// DG-4c: a model corrected by hand shows «Modificata», with «Rileggi dall'originale» (the import of its original stat
// block, to apply and save).
async function renderMonsterModelState() {
  const box = $("monsterModelState");
  if (!box) return;
  const ref = isGM && String(item?.metadata?.[META_KEY]?.attitude || "").toLowerCase() !== "pc"
    ? String(profile?.[MONSTER_PROFILE_FIELD]?.ref || "").trim() : "";
  box.dataset.ref = ref;
  if (!ref) { box.hidden = true; return; }
  const model = modelMode ? monsterModel : await monsterModelStore().then((store) => store.get(ref)).catch(() => null);
  if (box.dataset.ref !== ref) return;
  box.hidden = model?.edited !== true;
}

async function rereadMonsterOriginal() {
  const monster = profile?.[MONSTER_PROFILE_FIELD];
  const ref = String(monster?.ref || "").trim();
  if (!ref || !isGM) return;
  if (!editing) setEditing(true);
  setCardTab("stats");
  setSheetImportOpen(true);
  const serial = ++sheetImportReadSerial;
  setSheetImportStatus("Rileggo l'originale…");
  let record = null;
  try {
    const { createMonsterStatblockTextStore } = await import("./monsterStatblockTextStore.js");
    record = (modelMode && monsterModel?.sheetText) || await createMonsterStatblockTextStore().get(ref);
  } catch {}
  let original = record?.kind === "5etools" ? record.data : null;
  if (!original && monster.source === "5etools") {
    try {
      const { createFiveToolsArchiveStore } = await import("./fiveToolsArchiveStore.js");
      const { pool } = fiveToolsCollection(await createFiveToolsArchiveStore().allData(), { allow2024: true });
      original = pool.find((entry) => `${entry?.name}|${entry?.source}`.toLowerCase() === (monsterModel?.originRef || ref).toLowerCase()) || null;
    } catch {}
  }
  if (serial !== sheetImportReadSerial) return;
  if (!original) {
    setSheetImportStatus("L'originale non è in questo browser: reimporta il mostro.", "error");
    return;
  }
  if (monster.source === "5etools") {
    await readFiveToolsMonster(original);
    return;
  }
  // A stat block pasted as text (statblock da testo): read again as its import did.
  resetSheetImport();
  const converted = fiveToolsMonsterToStatblock(original, { allow2024: true });
  if (converted.error || !converted.block) {
    setSheetImportStatus(converted.error || "Statblock non leggibile.", "error");
    return;
  }
  const { statblockTextImportSummary } = await import("./monsterStatblockTextImportCore.js");
  const { portrait: _portrait, ...rest } = converted.block;
  const block = { ...rest, source: "manual" };
  const parsed = parseCharacterSheetImport(JSON.stringify(block));
  parsed.statblockText = record;
  renderSheetImportResult(parsed, { summary: statblockTextImportSummary(block, converted.counts), report: converted.report });
}

$("statblockReread")?.addEventListener("click", () => void rereadMonsterOriginal());

// The card's fields as the editor holds them, for the token's card (saveInitiativeCard) or a monster's model (DG-4b):
// read before anything is written; it throws on a field the GM must fix.
function collectCardFields() {
  const savingThrows = Object.fromEntries(SAVE_KEYS.map((key) => [key, $(`save-${key}`).value]));
  const rangerTraining=rangerDraft?.collect() ?? profile?.rangerTraining ?? {};
  const characterBuild = collectCharacterBuildEditor({ validate: true });
  const damageDefenses = collectDamageDefenses();
  // Only profiles that use defenses (or already had the field) store it.
  const defensePatch = hasDamageDefenses(damageDefenses) || Object.hasOwn(profile || {}, DAMAGE_DEFENSES_FIELD)
    ? { [DAMAGE_DEFENSES_FIELD]: damageDefenses } : {};
  const abilityModifiers = sanitizeAbilityModifiers(
    Object.fromEntries(ABILITY_KEYS.map((key) => [key, $(`ability-${key}`).value])),
  );
  // Come le difese: il campo si scrive solo se usato o già presente.
  const abilityPatch = hasAbilityModifiers(abilityModifiers) || Object.hasOwn(profile || {}, ABILITY_MODIFIERS_FIELD)
    ? { [ABILITY_MODIFIERS_FIELD]: abilityModifiers } : {};
  const species = collectSpecies();
  // The option label varies (Marchio, Stirpe, Retaggio...): a message without an article fits every one.
  if (speciesOptionMissing(species)) throw new Error(`Specie: scegli un'opzione in «${getSpecies(species.id).optionLabel}».`);
  const speciesPatch = species || Object.hasOwn(profile || {}, SPECIES_FIELD) ? { [SPECIES_FIELD]: species } : {};
  // Come la specie: il dono si scrive solo se scelto o già presente.
  const gift = collectSupernaturalGift();
  const giftPatch = gift || Object.hasOwn(profile || {}, SUPERNATURAL_GIFT_FIELD) ? { [SUPERNATURAL_GIFT_FIELD]: gift } : {};
  // Come il dono: la caratteristica degli incantesimi di specie si scrive solo se scelta o già presente.
  const spellAbility = speciesHasSpellAbilityChoice(species?.id) ? sanitizeSpeciesSpellAbility($("speciesSpellAbilityInput").value) : null;
  const spellAbilityPatch = spellAbility || Object.hasOwn(profile || {}, SPECIES_SPELL_ABILITY_FIELD)
    ? { [SPECIES_SPELL_ABILITY_FIELD]: spellAbility } : {};
  // Come la specie: i talenti si scrivono solo se scelti o già presenti.
  const feats = collectFeats();
  const featsPatch = feats.length || Object.hasOwn(profile || {}, FEATS_FIELD) ? { [FEATS_FIELD]: feats } : {};
  // Come la specie: il libro si scrive solo se usato o già presente.
  const spellbook = sanitizeSpellbook(draftSpellbook);
  const spellbookPatch = hasSpellbook(spellbook) || Object.hasOwn(profile || {}, SPELLBOOK_FIELD)
    ? { [SPELLBOOK_FIELD]: spellbook } : {};
  // Come il libro: il profilo del mostro si scrive solo se importato o già presente.
  const monsterPatch = draftMonsterProfile !== undefined ? { [MONSTER_PROFILE_FIELD]: draftMonsterProfile } : {};
  // «PNG ricorrente»: written when the box shows (a stat block) or the card already has it.
  const followsCharacterPatch = draftMonsterProfile || Object.hasOwn(profile || {}, FOLLOWS_CHARACTER_FIELD)
    ? { [FOLLOWS_CHARACTER_FIELD]: !!draftMonsterProfile && $("followsCharacterInput")?.checked === true } : {};
  // Come i talenti: «Altri bonus» si scrive solo se usato o già presente.
  const otherBonuses = collectOtherBonuses();
  const otherBonusesPatch = Object.keys(otherBonuses).length || Object.hasOwn(profile || {}, OTHER_BONUSES_FIELD)
    ? { [OTHER_BONUSES_FIELD]: otherBonuses } : {};
  // FV-8 of the VTT: like «Altri bonus», written only when given or already there.
  const sensesCorrection = collectSensesCorrection();
  const sensesPatch = sensesCorrection || Object.hasOwn(profile || {}, SENSES_CARD_FIELD) ? { [SENSES_CARD_FIELD]: sensesCorrection } : {};
  // Come «Altri bonus»: Intuizione e Indagare passive si scrivono solo se date o già presenti.
  const passiveSkillsPatch = Object.fromEntries(PASSIVE_SKILL_FIELDS
    .filter((field) => $(`${field}Input`).value !== "" || Object.hasOwn(profile || {}, field))
    .map((field) => [field, $(`${field}Input`).value]));
  return {
    armorClass: $("armorClassInput").value,
    passivePerception: $("passivePerceptionInput").value,
    speed: $("speedInput").value,
    ...(!$("kensei-training").hidden || profile.monkKensei ? {monkKensei:collectKensei()} : {}),
    ...((!$("barbarianTraining").hidden && !$("barbarianScores").hidden && ($("score-str").value || $("score-con").value)) ||
        Object.hasOwn(profile,"barbarianScores") ? {barbarianScores:draftBarbarianScores()} : {}),
    ...(draftBlessed.some(Boolean) || Object.hasOwn(profile,"blessedCantrips") ? {blessedCantrips:blessedCantrips(draftBlessed)} : {}),
    ...(Object.keys(rangerTraining).length || Object.hasOwn(profile,"rangerTraining") ? {rangerTraining} : {}),
    ...(Object.hasOwn(profile,"classExpertise") ? {classExpertise:profile.classExpertise} : {}),
    ...($("zealotDamage").value || Object.hasOwn(profile,"zealotDamage") ? {zealotDamage:$("zealotDamage").value} : {}),
    ...($("barbarianEquipment").value || Object.hasOwn(profile, "barbarianEquipment")
      ? {barbarianEquipment:$("barbarianEquipment").value} : {}),
    ...($("monkEquipment").value || Object.hasOwn(profile, "monkEquipment")
      ? {monkEquipment:$("monkEquipment").value} : {}),
    exhaustion: $("exhaustionInput").value,
    spellSaveDC: $("spellSaveDCInput").value,
    spellAttackBonus: $("spellAttackBonusInput").value,
    notes: $("notesInput").value,
    quickActions: collectQuickActions(),
    characterBuild,
    enabledClassFeatureIds: collectEnabledClassFeatureIds(characterBuild),
    classFeaturesConfigured: true,
    savingThrows,
    ...defensePatch,
    ...abilityPatch,
    ...speciesPatch,
    ...giftPatch,
    ...spellAbilityPatch,
    ...featsPatch,
    ...spellbookPatch,
    ...monsterPatch,
    ...followsCharacterPatch,
    ...otherBonusesPatch,
    ...sensesPatch,
    ...passiveSkillsPatch,
  };
}

$("form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (modelMode) {
    await saveMonsterModel(event.submitter);
    return;
  }
  const operation = sceneLifecycle.capture({ operationId: `initiative-card-save:${Date.now().toString(36)}` });
  if (!sceneLifecycle.isCurrent(operation) || !isGM || !item) return;
  const submit = event.submitter;
  // DG-4c of the VTT (DG4-D1 (a)): a monster's card with a reference asks «Solo questo token» or «Salva per tutti»; Enter
  // is «Solo questo token», the form's first submit button.
  const saveChoice = monsterModelSaveChoice(draftMonsterProfile) ? (submit?.value === "all" ? "all" : "only") : "";
  const importApplied = modelImportApplied;
  if (submit) submit.disabled = true;
  $("status").textContent = "";
  try {
    const ownerSceneContext = await getEffectsMutationSceneContext({ commandId: operation.operationId });
    if (!sceneLifecycle.isCurrent(operation)) return;
    const cardFields = collectCardFields();
    const linked = linkedDraft;
    if (linked && sheetLinks()) {
      if (item.metadata?.[META_KEY]?.linkedMonster?.version!==linked.version ||
          item.metadata?.[META_KEY]?.linkedMonster?.id!==linked.id)
        throw Error("Collegamento cambiato. Riapri la scheda.");
      const {saveEditorDraft} = await import("./linkedSheetEditor.js");
      const {libraryAuthority} = await import("./modelAuthority.js");
      const store = await monsterModelStore();
      const model = await libraryAuthority(store).resolveModel(linked.id);
      if (!model || model.version !== linked.version) throw Error("Modello cambiato o non disponibile. Riapri la scheda.");
      if (!sceneLifecycle.isCurrent(operation)) return;
      const card=mergeInitiativeCardFields(profile,cardFields);
      const hp=Number($("modelHp").value);
      card.monster={...card.monster};
      if (card.monster.hitPoints?.value!==hp) {
        if (hp) card.monster.hitPoints={value:hp};
        else delete card.monster.hitPoints;
      }
      const outcome = await saveEditorDraft(store,{
        mode:libraryMode,base:linked,name:$("modelName").value,card,
        imported:importApplied,text:pendingMonsterText ?? undefined,operationId:libraryOperation,
      });
      if (outcome.status !== "saved") throw Error("Modello non salvato. Controlla la versione nei Dati.");
      const {notifyMonsterModelsChanged} = await import("./monsterModelStore.js");
      notifyMonsterModelsChanged();
      if (!sceneLifecycle.isCurrent(operation)) return;
      if (libraryMode==="variant") {
        const {planModelRefresh}=await import("./linkedMonsterSync.js");
        const {publishRefresh}=await import("./linkedMonsterRuntime.js");
        const variant=await libraryAuthority(store).resolveModel(outcome.current.id);
        const items=await OBR.scene.items.getItems();
        const current=items.find(i=>i.id===item.id)?.metadata?.[META_KEY]?.linkedMonster;
        if (!variant || current?.id!==linked.id || current.version!==linked.version || !sceneLifecycle.isCurrent(operation))
          throw Error("Variante salvata nei Dati. Seleziona di nuovo la pedina per associarla.");
        await publishRefresh(planModelRefresh(variant,[{id:item.id}],items,{assign:true}),ownerSceneContext,true);
      }
      pendingMonsterText=null;
      profile=getInitiativeCard(item);
      setEditing(false);
      renderView();
      $("status").textContent="Modello salvato. Aggiornamento delle pedine in corso.";
      return;
    }
    // The monster's full stat block, in this browser only (lotto 4b): the card's reference finds it again. Kept before the
    // card is written, so a console already open finds it when the card's change reloads it (fase 4, lotto 5).
    const statblockText = pendingMonsterText;
    pendingMonsterText = null;
    let statblockTextStatus = "";
    if (statblockText && !(saveChoice === "all" && sheetLinks())) {
      try {
        const kept = await statblockTextLoader().put(statblockText);
        if (!kept.persisted) statblockTextStatus = `Testo dello statblock tenuto solo per questa sessione: ${kept.reason}.`;
      } catch (error) {
        statblockTextStatus = `Testo dello statblock non salvato: ${error?.message || error}.`;
      }
      if (!sceneLifecycle.isCurrent(operation)) return;
    }
    await saveInitiativeCard(item.id, item.name, cardFields, {
      isCurrent: () => sceneLifecycle.isCurrent(operation),
      commandId: ownerSceneContext.commandId,
      sceneIdentity: ownerSceneContext.sceneIdentity,
      // Lot SB1 of docs/STUDIO_GIOCO_ONLINE.md: the stat block's name, which the token gets right after, keys the card.
      ...(pendingMonsterName ? { registryName: pendingMonsterName } : {}),
    });
    if (!sceneLifecycle.isCurrent(operation)) return;
    // The monster's name for this token (fase 4, lotto 2): before the hit points, so its namesakes are those of the new
    // name, as the shared stat block's.
    const newName = pendingMonsterName;
    pendingMonsterName = "";
    let nameStatus = "";
    if (newName) {
      try {
        await OBR.scene.items.updateItems([item.id], (drafts) => { setTokenDisplayName(drafts[0], newName); });
        nameStatus = `Token rinominato in «${newName}».`;
      } catch (error) {
        nameStatus = `Nome non cambiato: ${error?.message || error}.`;
      }
      if (!sceneLifecycle.isCurrent(operation)) return;
    }
    // The monster's portrait as this token's image (fase 4, lotto 3): only this token, its footprint on the map kept.
    const portrait = pendingMonsterPortrait;
    pendingMonsterPortrait = null;
    let portraitStatus = "";
    let savedPortraitUrl = "";
    if (portrait) {
      try {
        let changed = false;
        // ET-4 of the VTT: a portrait of the VTT's copy is kept in the campaign first (portraitAddress, #platform).
        const kept = { ...portrait, url: await portraitAddress(portrait.url) };
        savedPortraitUrl = kept.url;
        if (!sceneLifecycle.isCurrent(operation)) return;
        await OBR.scene.items.updateItems([item.id], (drafts) => { changed = setTokenPortrait(drafts[0], kept); });
        portraitStatus = changed ? "Ritratto del token cambiato." : "Ritratto non cambiato: il token non è un'immagine.";
      } catch (error) {
        portraitStatus = `Ritratto non cambiato: ${error?.message || error}.`;
      }
      if (!sceneLifecycle.isCurrent(operation)) return;
    }
    // The monster's size on the map: after the name, so its namesakes are those of the new name, as the shared stat block's.
    const tokenSize = pendingMonsterTokenSize;
    pendingMonsterTokenSize = "";
    let tokenSizeStatus = "";
    if (tokenSize) {
      try {
        const { applyMonsterTokenSize } = await import("./monsterTokenSize.js");
        const resized = await applyMonsterTokenSize({ sourceId: item.id, cells: MONSTER_TOKEN_SIZES[tokenSize].cells,
          isCurrent: () => sceneLifecycle.isCurrent(operation) });
        if (resized) tokenSizeStatus = `Dimensione del token: ${monsterTokenSizeText(tokenSize)}${resized > 1 ? ` su ${resized} token` : ""}.`;
      } catch (error) {
        tokenSizeStatus = `Dimensione del token non cambiata: ${error?.message || error}.`;
      }
      if (!sceneLifecycle.isCurrent(operation)) return;
    }
    // A monster's hit points from its stat block: after the card, as their own command (History, Undo).
    const hitPoints = pendingMonsterHitPoints;
    pendingMonsterHitPoints = null;
    let hitPointsStatus = "";
    if (hitPoints) {
      try {
        const { applyMonsterHitPoints } = await import("./monsterHitPointsImport.js");
        const { plan } = await applyMonsterHitPoints({ sourceId: item.id, ...hitPoints, sceneIdentity: ownerSceneContext.sceneIdentity,
          isCurrent: () => sceneLifecycle.isCurrent(operation) });
        hitPointsStatus = monsterHitPointsSummary(plan, hitPoints.hp);
      } catch (error) {
        hitPointsStatus = `Scheda salvata; PF non impostati: ${error?.message || error}`;
      }
      if (!sceneLifecycle.isCurrent(operation)) return;
    }
    // The tracker's Leggendario mode (fase 4, lotto 5): written as its menu writes it (D8), merged into each token's
    // metadata, outside the History; a token that already has a boss mode keeps it, spent pips included.
    const legendary = pendingMonsterLegendary;
    pendingMonsterLegendary = null;
    let legendaryStatus = "";
    if (legendary) {
      try {
        const plan = planMonsterLegendary({ items: await OBR.scene.items.getItems(), sourceId: item.id, legendary });
        let written = 0;
        if (plan.targetIds.length) {
          await OBR.scene.items.updateItems(plan.targetIds, (drafts) => {
            for (const draft of drafts) if (setMonsterLegendary(draft, legendary)) written += 1;
          });
        }
        legendaryStatus = monsterLegendarySummary({ written, skipped: plan.skipped });
      } catch (error) {
        legendaryStatus = `Leggendario non attivato: ${error?.message || error}.`;
      }
      if (!sceneLifecycle.isCurrent(operation)) return;
    }
    [item] = await OBR.scene.items.getItems([item.id]);
    if (!sceneLifecycle.isCurrent(operation)) return;
    profile = getInitiativeCard(item);
    // Tokens with the same name carry the same stat block (fase 4): a monster's card goes to its namesakes, their own
    // state (hit points, conditions, uses) untouched. DG-4c of the VTT: a monster with a reference only with «Salva per
    // tutti», to the tokens of the same monster, and its model in the library first; «Solo questo token» neither.
    let modelStatus = "";
    if (saveChoice === "all") {
      modelStatus = await writeMonsterModelFromToken(profile, { text:statblockText, importApplied, changed: editorChanged, portrait: savedPortraitUrl });
      if (!sceneLifecycle.isCurrent(operation)) return;
    }
    const shareStatus = saveChoice === "only" || (modelStatus && sheetLinks()) ? "" : await shareMonsterStatblock(item, profile, { isCurrent: () => sceneLifecycle.isCurrent(operation),
      sceneIdentity: ownerSceneContext.sceneIdentity, ...(saveChoice === "all" ? { targetsOf: monsterModelTokenTargets } : {}) });
    if (!sceneLifecycle.isCurrent(operation)) return;
    renderView();
    setEditing(false);
    const savedStatus = [nameStatus, portraitStatus, tokenSizeStatus, hitPointsStatus, legendaryStatus, modelStatus, shareStatus, statblockTextStatus].filter(Boolean).join(" ");
    if (savedStatus) $("status").textContent = savedStatus;
  } catch (err) {
    $("status").textContent = err?.message || "Salvataggio non riuscito";
  } finally {
    if (submit) submit.disabled = false;
  }
});

window.addEventListener("pagehide", () => sceneLifecycle.dispose());
