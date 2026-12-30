import { GAZE, renewalState, pushAway } from "./warlockCombat.js";
import { floors } from "#platform";
import { sameFloor } from "./classPlacementFloor.js";
import { warlockPact } from "./warlockPact.js";
import { STROKE, strokeCheck } from "./rogueLuck.js";
import { absorbWard, wardAbsorptionText } from "./wizardWardDamage.js";
import { PROTECT, INVEST, REBUKE, pactIntervention } from "./warlockLinks.js";
import { camouflagePill } from "./rangerCamouflage.js";
import { unsettlingBlocker } from "./bardInspiration.js";
import { CONTAGIOUS, SPEECH, creationSlots, UNSETTLING, ANIMATE_ITEM, CREATE_ITEM, creationUse, MOTE, MAGICAL_INSPIRATION, magicDieNote } from "./bardOptions.js";
import { WHISPER_MANTLE, shadowCount, shadowPool, TERROR, SHADOW_LORE, WHISPER_BLADES, whisperBladeBlock } from "./bardWhispers.js";
import { FLOURISH } from "./bardSwords.js";
import { COMBAT_INSPIRATION, COUNTERCHARM, PERFORMANCE, MAJESTY, UNBREAKABLE, silenced } from "./bardSongs.js";
import { SUPERIOR_INSPIRATION, superiorInspiration } from "./bardInspiration.js";
import { VIGILANT, WATCHERS_WILL } from "./paladinWatchers.js";
import { oathCapstone, capstoneUse, legendReaction } from "./paladinCapstone.js";
import { INSPIRING, ATHLETE, GLORIOUS } from "./paladinGlory.js";
import { askGame } from "./gameQuestion.js";
import { naturalRecoveryChoices, arcaneRecoveryChoices } from "./druidRecovery.js";
import { hawkSpirit, inSpiritAura } from "./druidSpiritAura.js";
import { spiritCondition, spiritPoint, spiritGeometry } from "./druidTotem.js";
import { faithfulTrigger } from "./druidFaithful.js";
import { lockedTemporaryHpPill } from "./transformationHpCore.js";
import { BLAZING_REVIVAL, revivalParent, enhancedBondSpirit, CAUTERIZING_FLAMES, FIRE_SPIRIT, FULL_OF_STARS, COSMIC_OMEN, STARRY, INFEST, SPREAD, SYMBIOSIS, FAITHFUL_SUMMONS, MIGHTY_SUMMONER, shepherdSummon, HAWK_SPIRIT, SPIRIT_TOTEM, HIDDEN_PATHS, SUMMER_BALM, summerBalmError, WILD_COMPANION, WILD_SHAPE, wildForm } from "./druidOptions.js";
import { rageCastingBlock } from "./barbarianRage.js";
import { spellCastingLimit } from "./spellCastingLimits.js";
import { CLERIC_HARNESS, INTERVENTION, automaticIntervention } from "./clericOptions.js";
import { HARNESS, recoverableSlots } from "./paladinOptions.js";
import { VIOLENT } from "./paladinRedemption.js";
import { CONQUERING, CONQUEROR } from "./paladinConquest.js";
import { ABJURE, ANGEL, abjureNote } from "./paladinVengeance.js";
import { SENTINEL, VINES, ELDER } from "./paladinAncients.js";
import { NIMBUS } from "./paladinAura.js";
import { forgeApplying, forgeEnding } from "./clericForge.js";
import { twilightSanctuary, NIGHT_STEPS, VIGILANT_BLESSING, NIGHT_EYES, PEACE_BOND, PROTECTIVE_BOND, EXPANSIVE_BOND, ORDER_WRATH, ORDER_DEMAND, GRAVE_SOUL, GRAVE_SENTINEL, GRAVE_PATH, graveSide, GRAVE_EYES, FORGE_BLESSING, CORONA, DAWN, WARDING_FLARE, IMPROVED_FLARE, TEMPEST_WRATH, DESTRUCTIVE_WRATH, CLERIC_CHANNEL, WAR_BLESSING, WAR_PRIEST, MOVE_COPY, DUPLICITY, TRICKSTER, TRICKERY_CLOAK, NATURE_MASTER, CHARM_NATURE, READ_THOUGHTS, VISIONS, visionFocus, PRESERVE_LIFE, DESTROY_UNDEAD } from "./clericOptions.js";
import { TURN_UNDEAD, turnsCreatures, checkTurnedTargets, paladinSpellDC, oathTargetType } from "./paladinTurning.js";
import { SACRED_WEAPON, consecrate } from "./sacredWeapon.js";
import { layOnHandsRemovals } from "./paladinCleanse.js";
import { DIVINE_SENSE, divinePresence, paladinTargetType } from "./paladinSense.js";
import { PRIMEVAL, primevalUse, sensedCreatures } from "./rangerAwareness.js";
import { rangerTrainingView } from "./rangerTraining.js";
import { reactionDistanceFunction } from "./reactionSceneContext.js";
import OBR from "@owlbear-rodeo/sdk";
import { sharpenFeature, replaceSharpen } from "./monkKensei.js";
import { sunShieldOff } from "./monkDefenseCore.js";
import { renewMark } from "./cavalier.js";
import { MARK, WARD, BRAMBLES, TECHNIQUE_PREFIX } from "./classProgression.js";
import { replaceBrambles } from "./arcaneArrow.js";
import { mindShieldBlocker } from "./pcAttackInitiativeCore.js";
import { maneuverTargeting, maneuverPlan, relentlessOperation } from "./battleMaster.js";
import { psiCost, psiMove } from "./psiWarriorCore.js";
import { BULWARK, POWER, MIND, DICE, RECOVER, LEAP, THRUST, MOVING } from "./psiWarrior.js";
import { HYPNOTIC_GAZE, INSTINCTIVE_CHARM } from "./wizardEnchantment.js";
import { COLOSSUS, GIANT, STONE, STORM, runeActive, CLOUD, RUNIC_SHIELD } from "./runeKnight.js";
import { startSamuraiTurn, closeSamuraiTurn } from "./samuraiTurn.js";
import { LAST_STAND, SPIRIT, CHARGE, BOND, bondedWeapons, SECOND_WIND, secondWindAmount, UNARMED_STYLE } from "./classProgression.js";
import { mercyPlan } from "./monkMercy.js";
import { monkLoops } from "./monkVisualState.js";
import { astralState } from "./monkAstral.js";
import { ARMS, VISAGE, AWAKENED, astralForm, ULTIMATE, SHIELD, LIGHT_OFF, SHARPEN, SWAY, QUICK_HEAL, WHOLENESS, TRANQUILITY, HEALING, SHADOW_STEP, STILLNESS, MERCY_FLURRY } from "./monkOptions.js";
import { wholenessAmount, tranquilityRest, replacePalm } from "./monkHandCore.js";
import { HUNTER_SENSE, inspectDefenses } from "./rangerHunterSense.js";
import { PLANAR, ETHEREAL, PREY, PORTAL, DISTANT, RETURN as ETHEREAL_RETURN } from "./rangerHorizon.js";
import { wildfireOrderPlan, dancingOrderPlan, classActionTurn, arcaneChargeTurn, distantStepTurn, flurryTechnique, monkBonusPlan, quickHealing } from "./monkTurn.js";
import { KI_POOL } from "./monkCore.js";
import { PANACHE, panacheContest, panacheChoice } from "./roguePanache.js";
import { SOUL_POWER, SOUL_DICE, SOUL_RECOVER, KNACK, psiBoost, PSYCHIC_WHISPERS, VEIL, soulPowerUse, PSI_TELEPORT, psychicDestination } from "./soulknife.js";
import { unearthlyRecovery, empoweredHealing } from "./sorcererDivine.js";
import { CAVALCADE, cavalcadeOffer, cavalcadePool, TRANCE, BASTION, BALANCE, IMPLOSION, REVELATION, TELEPATHIC_SPEECH, WIND_SOUL, TEMPEST_FURY, STORM_HEART, stormHeartDamage, TEMPEST_FLIGHT, UMBRAL_FORM, SHADOW_WALK, SHADOW_HOUND, BEND_LUCK, EMPOWERED_HEALING, UNEARTHLY_RECOVERY, DIVINE_WINGS, DRAGON_WINGS, DRAGON_PRESENCE } from "./sorcererOptions.js";
import { GHOST_WALK, ghostPayment, COMPANION, TRINKETS, soulTrinkets, updateTrinkets } from "./phantom.js";
import { ELEGANT, EYE } from "./rogueOptions.js";
import { STUDY, studyContest, replaceStudy } from "./rogueInquisitive.js";
import { ID } from "./constants.js";
import { appendPush } from "./spellPushCore.js";
import { WHIP } from "./monkOptions.js";
import { SPELL_THIEF, theftLimit } from "./spellTheft.js";
import {
  gridFootprintSize,
  gridGeometryFromBounds,
} from "./distance3dCore.js";
import { calculateQuickHPChange, QUICK_HP_MODES, quickHPTempHpPatchField } from "./quickHpCore.js";
import { getInitiativeCard, initiativeCardBaseExhaustion } from "./initiativeCards.js";
import { PRIMAL_BEAST } from "./rangerCompanionLink.js";
import { thrallLevel, thrallMark } from "./wizardThralls.js";
import { manifestUse, liveMind } from "./wizardScribe.js";
import { BLADESONG, bladeEquipmentBlocked, stoneBlocker, transmutations, TRANSMUTER_STONE, THRALLS, harvestSpent, DURABLE_SUMMONS, POWER_SURGE, surgePool, shroudTrigger, ARCANE_DEFLECTION, ILLUSORY_SELF, PORTENT, THIRD_EYE, TRANSPOSITION } from "./wizardOptions.js";
import { PUSH_SWARM, STEP_SWARM, TIDE, DISPERSE } from "./rangerSwarm.js";
import { TWIST, rangerSpellDC } from "./rangerHunterDefense.js";
import { TIRELESS } from "./rangerOptions.js";
import { getConditionInstances, refreshConditionLabels } from "./conditions.js";
import { EXHAUSTION_CONDITION } from "./exhaustionCore.js";
import { getSpellsFromItem } from "./spells.js";
import { getSpellDefinition } from "./spells-srd.js";
import {
  requireAppliedEffectsMutation,
  runEffectsMutation,
} from "./effectsMutations.js";
import { spellAreaGridCells } from "./spellAreaPlacementCore.js";
import { PRESENCE, IMMUNE, checkPresenceTarget, presenceCheck } from "./berserker.js";
import { takesDeathSaveDamage } from "./deathSaveCore.js";
import { wildWeapons } from "./wildWeapon.js";
import { AIM, hasMoved } from "./rogueAim.js";
import { UNSTABLE, CONTROLLED, controlledError, AWARENESS, BOLSTER, bolsterRecipientPool, magicSchool, WILD_SURGE, WILD_REPEAT } from "./barbarianWild.js";
import { FORM, HUNT, TAIL, SOUL, ADAPTATIONS, beastChoice, jumpId, soulName, soulRest } from "./beastForm.js";
import { POUNCE } from "./barbarianOptions.js";
import { BEYOND, beyondDeath, FANATIC, ZEALOUS } from "./zealot.js";
import { STORM_AURA, STORM_SOUL, STORM_FURY, stormEnvironment, PULSE, stormStats, stormPulseChanges } from "./stormHerald.js";
import { rageSavePending } from "./hpConditionRulesCore.js";
import { rageSaveDC, RELENTLESS_RAGE_FEATURE_ID } from "./classFeatureReminderCore.js";
import { RECKLESS, checkReckless, primalMaximum } from "./barbarianCore.js";
import { soulSpent } from "./clericStrikes.js";
import { currentInitiativeTurnKey, initiativeTurnMark } from "./turnBoundaryCore.js";
import { currentSceneEpoch, isCurrentSceneEpoch } from "./sceneEpoch.js";
import {
  CLASS_FEATURE_STATE_FIELD,
  activeClassFeatureInstances,
  classFeatureAutoActivateParentFeatureId,
  classFeatureBreaksConcentration,
  classFeatureConditionInstancesForActivation,
  classFeatureEffectProjection,
  classFeatureEnabledVariantChoiceId,
  classFeatureRequiresActivationChoice,
  classFeatureSpellSlotCreationCost,
  classFeatureTemporaryHpApplications,
  classFeatureTemporaryHpSheetBlocker,
  classFeatureRuntimeSupport,
  classFeatureTargetIds,
  classFeatureTargetWithinRange,
  classFeatureTargeting,
  classFeatureEffectPlan,
  resolveClassFeatureResourceDie,
  classFeatureResourceRefreshEvents,
  resolveClassFeatureResourceMaximum,
  classFeatureResourceEntries,
  normalizeClassFeatureState,
  planClassFeatureActivation,
  planClassFeatureResourceAdjustment,
  planClassFeatureDeactivation,
} from "./classFeatureCore.js";
import {
  CLASS_FEATURE_BY_ID,
  classFeatureResourceStatus,
  CLASS_FEATURE_RESOURCE_POOL_BY_ID,
  getClassFeatureDefinition,
  getAvailableClassFeatures,
  getEnabledClassFeatures,
  getSpeciesFeatures,
  getFeatFeatures,
  getClassFeatureResourcePool,
} from "./classFeatureCatalog.js";
import { isMatchedClassFeatureVisual } from "./embersMatchedVisualCore.js";
import { emitMatchedClassFeatureVisual, emitMatchedClassFeatureVisualEnd, emitMatchedSpellVisual } from "./embersMatchedVisualRenderer.js";
import { WIZARD_WARD_META_KEY, FEATURE_COPY_META_KEY, FEATURE_KEPT_META_KEY, FEATURE_PLACE_META_KEY, FEATURE_STAYS_META_KEY, activeFeatureStays } from "./embersVisualRehydrationCore.js";
import { wizard } from "./wizardScores.js";
import { WARD_HP } from "./wizardOptions.js";
import { formCells, wildShapeFacts, wildShapeShift } from "./wildShapeVisual.js";
import { directionFor } from "./spellDirection.js";
import { featureLook, isSilentFeatureChoice, joinWait, keptFeatureVisual, orderedFacts } from "./featureScores.js";
import { cubePreview } from "./partyLayers.js";
import { PROTECTORS } from "./ancestralGuardian.js";
import { EAGLE_SPIRIT, WOLF_TRIP, wolfSizeBlocker } from "./totemWarrior.js";
import { giantGrowth } from "./transformationTokenSizeCore.js";
import { hostClock } from "#platform";
import { visibleDarkness } from "./darknessReachCore.js";
import { spellSlotPoolId, spellSlotStatus } from "./spellSlotCore.js";
import { MASTER, eldritchMasterOperations, invocationRuleId } from "./warlockOptions.js";
import { quickActionResourcePools } from "./quickActionsCore.js";
import {
  groupRestBenefits,
  groupRestMembers,
  planGroupRestHpWrites,
  planGroupRestPillEndings,
  planGroupRestReturnFromDeath,
} from "./groupRestCore.js";
import { spellbookPreparation } from "./spellbookCatalog.js";
import { getHistoryEntries } from "./history.js";
import { speciesTargetHitDice, planSpeciesHpTrait, SPECIES_HP_TRAIT_KINDS, speciesHpTraitAmount, speciesDamageReview, speciesReductionRange, reductionBlocker, speciesActionBlocker } from "./speciesHpTraitCore.js";
import { planSpeciesTeleport } from "./speciesTeleportCore.js";
import { normalizeEffectSaveReminders } from "./effectSaveReminderCore.js";
import { ANIMAL, BOND_UA, animalLink } from "./revisedBond.js";
import { linkAnimal } from "./revisedBondPlan.js";
import { linkCompanion } from "./rangerCompanionBond.js";
import { COMPANION as RANGER_COMPANION, companionDodge, companionView, companionIdentity, companionOf, rememberedBeast } from "./rangerCompanion.js";
import { abilityModifier, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";
import { powerSurgeOffer, powerSurgeCost } from "./wizardWarMagic.js";
import { componentDamageAfterDefense, damageDefenseFor, damageDefensesForItem, withSpellDamageResistance } from "./damageDefensesCore.js";
import { initiativeTurnCreatureId, isReactionClassFeature, planReactionSpend } from "./reactionTrackerCore.js";
import {
  sanitizeTransformationForm,
  transformationContextForCharacter,
  transformationFormAllowed,
  transformationFormSummary,
  transformationPillParts,
  transformationTemplateOf,
} from "./transformationFormsCore.js";
import { transformationHpPill } from "./transformationHpCore.js";

const META_KEY = `${ID}/meta`;
const STATE_KEY = `${ID}/state`;
const SPELLS_META_KEY = `${ID}/spells`;
const CONC_META_KEY = `${ID}/concentration`;
const CONDITION_SCHEMA_VERSION = 2;
const BARDIC_INSPIRATION_FEATURE_ID = "bardo-ispirazione-bardica";
const BARDIC_INSPIRATION_POOL_ID = "bardo-ispirazione-bardica-usi";
const ELOQUENCE_SUBCLASS_ID = "bardo-collegio-dell-eloquenza";
const ELOQUENCE_INFALLIBLE_FEATURE_ID = "bardo-collegio-dell-eloquenza-ispirazione-infallibile";
const BERSERKER_FRENZY_FEATURE_ID = "barbaro-cammino-del-berserker-frenesia";

function createInstanceId() {
  return typeof globalThis.crypto?.randomUUID === "function"
    ? `class-feature-${globalThis.crypto.randomUUID()}`
    : `class-feature-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function metadataFieldExpectation(meta, field) {
  return Object.prototype.hasOwnProperty.call(meta || {}, field)
    ? { present: true, value: structuredClone(meta[field]) }
    : { present: false };
}

export async function resolveTelekineticShove({sourceId,targetId,outcome,sceneEpoch=currentSceneEpoch(),expectedTurn}) {
  const featureId="talento-telecinesi-spinta";
  if (!["straight","pull","passed"].includes(outcome) || !targetId || targetId===sourceId)
    throw new Error("Verifica bersaglio e tiro salvezza.");
  const [items,dpi,scale,meta,role]=await Promise.all([OBR.scene.items.getItems([sourceId,targetId]),
    OBR.scene.grid.getDpi(),OBR.scene.grid.getScale(),OBR.scene.getMetadata(),OBR.player.getRole()]);
  const source=items.find(i=>i.id===sourceId),target=items.find(i=>i.id===targetId);
  if (!isCurrentSceneEpoch(sceneEpoch) || role!=="GM" || currentInitiativeTurnKey(meta[ID+"/state"])!==expectedTurn)
    throw new Error("Verifica scena, turno e ruolo GM.");
  if (!getFeatFeatures(source?.metadata?.[META_KEY]?.initiativeCard || {}).some(f=>f.id===featureId)
    || target?.layer!=="CHARACTER" || target.attachedTo || !target.position || !source?.position)
    throw new Error("Verifica talento e bersaglio.");
  const distance=reactionDistanceFunction({dpi,scale})(source,target);
  if (!Number.isFinite(distance) || distance>9) throw new Error("Serve una creatura entro 9 m.");
  const commandId=classFeatureStateOperationId(featureId),metadataPatches=[];
  const title="Spinta telecinetica",label=title+" · "+target.name+" · "+(
    outcome==="passed" ? "TS superato" : outcome==="pull" ? "Avvicina" : "Allontana");
  if (outcome!=="passed") appendPush(metadataPatches,{item:target,event:commandId,spellId:featureId,
    title,origin:source.position,distance:1.5,mode:outcome});
  requireAppliedEffectsMutation(await runEffectsMutation([],{
    commandId,sceneEpoch,kind:"class-feature",label,sourceId,targetIds:[targetId],metadataPatches,
    history:{kind:"class-feature",label,payload:{featureId,outcome,sourceId,targetId}},
  }));
}

function classFeatureStateOperationId(kind = "state") {
  return `${createInstanceId()}:${String(kind || "state")}`;
}

function classFeatureMutationResult(mutation, operationId) {
  const results = mutation?.classFeatureMutationResults
    || mutation?.plan?.classFeatureMutationResults
    || [];
  const entry = results.find((candidate) => candidate?.operationId === operationId) || null;
  if (!entry) return null;
  const {
    operationId: _operationId,
    type: _type,
    sourceId: _sourceId,
    ...result
  } = entry;
  return result;
}

function requireClassFeatureStateMutation(mutation, operationId) {
  const conflict = (Array.isArray(mutation?.conflicts) ? mutation.conflicts : [])
    .find((entry) => !operationId || entry?.operationId === operationId);
  if (conflict?.reason) throw classFeatureError(conflict.reason, conflict.poolId);
  requireAppliedEffectsMutation(mutation);
  const result = classFeatureMutationResult(mutation, operationId);
  if (!result) throw classFeatureError("invalid-activation");
  return result;
}

function classFeatureMutationPools(feature) {
  const poolIds = new Set((Array.isArray(feature?.resourceCosts) ? feature.resourceCosts : [])
    .map((entry) => String(entry?.poolId || "").trim())
    .filter(Boolean));
  return [...poolIds]
    .map((poolId) => getClassFeatureResourcePool(poolId))
    .filter(Boolean);
}

function classFeatureError(reason, poolId = "", maxTargets = null) {
  if (reason === "feature-not-found") return new Error("Capacità non trovata.");
  if (reason === "feature-not-automated") {
    return new Error("Questa capacità è nel catalogo, ma non è ancora automatizzata.");
  }
  if (reason === "feature-not-enabled") {
    return new Error("Questa capacità non è abilitata per il personaggio.");
  }
  if (reason === "parent-feature-required") {
    return new Error("Questa capacità richiede prima l'attivazione della capacità collegata.");
  }
  if (reason === "choice-required") {
    return new Error("Scegli una variante della capacità prima di attivarla.");
  }
  if (reason === "invalid-choice") {
    return new Error("La variante scelta non è valida.");
  }
  if (reason === "source-not-found") return new Error("Token sorgente non trovato.");
  if (reason === "target-required") {
    return new Error("Seleziona almeno un bersaglio sulla mappa.");
  }
  if (reason === "target-too-many") {
    // Lot F5-1 of docs/STUDIO_TALENTI.md (decision H2): a feature for several creatures says how many (Inspiring Leader's six).
    return new Error(Number(maxTargets) > 1 ? `Al massimo ${maxTargets} bersagli: deseleziona quelli in più.`
      : "Questa capacità richiede un solo bersaglio diverso dal caster.");
  }
  if (reason === "target-out-of-range") {
    return new Error("Il bersaglio selezionato è fuori portata.");
  }
  if (reason === "target-effect-already-active") {
    return new Error("Il bersaglio possiede già Ispirazione Bardica.");
  }
  if (reason === "portent-this-turn") return new Error("Hai già usato Portento in questo turno.");
  if (reason === "feature-already-active") {
    return new Error("Questa capacità è già attiva.");
  }
  if (reason === "resource-pool-missing") {
    return new Error(`Risorsa non disponibile${poolId ? `: ${poolId}` : ""}.`);
  }
  if (reason === "resource-empty") return new Error("Usi della capacità esauriti.");
  if (reason === "resource-value-required") {
    return new Error("Inserisci un valore positivo per questa capacità.");
  }
  if (reason === "invalid-inspiration-die-value") {
    return new Error("Inserisci un risultato intero tra 1 e il massimo del dado di Ispirazione Bardica.");
  }
  if (reason === "universal-speech-mode-required") {
    return new Error("Scegli come usare Linguaggio Universale.");
  }
  if (reason === "night-eyes-mode-required") {
    return new Error("Scegli come usare Occhi della Notte.");
  }
  if (reason === "slot-confirmation-required") {
    return new Error("Conferma che lo slot di Linguaggio Universale sia già stato speso.");
  }
  if (reason === "night-eyes-slot-confirmation-required") {
    return new Error("Conferma che lo slot di Occhi della Notte sia già stato speso.");
  }
  if (reason === "turn-undead-mode-required") {
    return new Error("Conferma se applicare Scacciato ai fallimenti oppure consumare l'uso senza bersagli.");
  }
  if (reason === "turn-creatures-mode-required") {
    return new Error("Conferma se applicare l'effetto ai fallimenti oppure consumare l'uso senza bersagli.");
  }
  if (reason === "hp-invalid") {
    return new Error("Il bersaglio non ha PF validi per questa operazione.");
  }
  if (reason === "spell-slot-level-invalid") {
    return new Error("Scegli un livello di slot valido per Fonte di Magia.");
  }
  if (reason === "spell-slot-unavailable") {
    return new Error("Nessuno slot di quel livello disponibile da convertire.");
  }
  if (reason === "special-refresh-unavailable") {
    return new Error("Ripristino Stregonesco disponibile solo dal livello 20.");
  }
  if (reason === "target-spell-required") {
    return new Error("Seleziona un incantesimo attivo del bersaglio.");
  }
  if (reason === "spell-mode-required") {
    return new Error("Scegli se negare l'effetto o rubare l'incantesimo.");
  }
  if (reason === "spell-required") {
    return new Error("Seleziona un incantesimo dal catalogo.");
  }
  if (reason === "spell-cantrip-invalid") {
    return new Error("La modalità Incantesimo rubato richiede un incantesimo di almeno 1° livello.");
  }
  if (reason === "spell-level-confirmation-required") {
    return new Error("Conferma manualmente che il Ladro può lanciare questo livello.");
  }
  return new Error("Attivazione della capacità non riuscita.");
}

async function currentTurnState() {
  const metadata = await OBR.scene.getMetadata().catch(() => ({}));
  const state = metadata?.[STATE_KEY] || {};
  return {
    round: Math.max(1, Math.floor(Number(state.round) || 1)),
    turnKey: currentInitiativeTurnKey(state),
    state,
  };
}

// A feature used with a reaction spends the actor's reaction ("Reazione usata", reactionTrackerCore.js) in the
// feature's own command, so one Undo gives both back; in combat only, and never twice.
function classFeatureReactionSpend(feature, sourceItem, initiativeState, applies = true) {
  return planReactionSpend({
    applies: applies && isReactionClassFeature(feature),
    casterId: sourceItem?.id,
    casterName: sourceItem?.name,
    conditions: sourceItem?.metadata?.[META_KEY]?.conditions,
    initiativeState,
  });
}
const reactionResult = (reaction) => (reaction.applies ? { reaction: { spent: !reaction.alreadyUsed, alreadyUsed: reaction.alreadyUsed } } : {});

// CAP-TEMP, lotto T2a: the creatures selected on the map for a plan that gives them temporary hit points
// (applyTo "selection": the Bear spirit's creatures of the druid's choice in its aura), whatever the feature targets.
// An aura centered on the character (Storm Aura's 3 m) gives its temporary hit points only to the creatures selected
// inside it, as the manual has it (the Tundra's go to the creatures chosen in the aura). Spirit Totem's aura is centered
// on the point picked at activation, so its targets are checked there before the spend.
async function selectedTemporaryHpCreatureIds(feature, choiceId, requestedTargetIds, sourceId = "", characterBuild = []) {
  if (classFeatureEffectPlan(feature, choiceId)?.temporaryHp?.applyTo !== "selection") return [];
  const selected = Array.isArray(requestedTargetIds)
    ? requestedTargetIds
    : await OBR.player.getSelection().catch(() => []);
  if (!Array.isArray(selected) || !selected.length) return [];
  const items = await OBR.scene.items.getItems(selected);
  const ids = items.filter((entry) => entry?.layer === "CHARACTER" && !entry.attachedTo).map((entry) => entry.id);
  const targeting = classFeatureTargeting(feature, characterBuild);
  if (targeting.mode !== "aura" || !targeting.rangeMeters || !sourceId || !ids.length) return ids;
  return idsWithinMetersOf(sourceId, ids, targeting.rangeMeters);
}

// The ids within meters of the source, measured as resolveTargetIds measures a feature's range (bounds on the grid);
// Unknown positions are accepted for the legacy selection, excluded for an automatically populated aura.
async function idsWithinMetersOf(sourceId, ids, meters, strict = false) {
  const [dpiValue, scale, sourceBounds, boundsById] = await Promise.all([
    OBR.scene.grid.getDpi().catch(() => 1),
    OBR.scene.grid.getScale().catch(() => ({ parsed: { multiplier: 1.5, unit: "m" } })),
    OBR.scene.items.getItemBounds([sourceId]).catch(() => null),
    Promise.all(ids.map(async (id) => [id, await OBR.scene.items.getItemBounds([id]).catch(() => null)])),
  ]);
  const dpi = Math.max(1, Number(dpiValue) || 1);
  const parsedScale = scale?.parsed && typeof scale.parsed === "object" ? scale.parsed : { multiplier: 1.5, unit: "m" };
  const rangeCells = spellAreaGridCells({ value: meters, unit: "m" }, parsedScale);
  const source = sourceBounds ? gridGeometryFromBounds(sourceBounds, dpi) : null;
  if (!source?.position) return strict ? [] : ids;
  return boundsById
    .filter(([, bounds]) => !bounds ? !strict
      : classFeatureTargetWithinRange(source, gridGeometryFromBounds(bounds, dpi), rangeCells, dpi))
    .map(([id]) => id);
}

function bolsterSlot(state,build,roll,level,pact) {
  if (![1,2,3].includes(roll) || level>roll) throw new Error("Indica il d3 e uno slot di livello non superiore al risultato.");
  if (state.resources[bolsterRecipientPool.id]?.current===0)
    throw new Error("Per ricevere un altro slot serve un riposo lungo del beneficiario.");
  const slot=spellSlotStatus(build,state.resources).find(s=>s.pact===pact && s.level===level && s.current<s.maximum);
  if (!slot) throw new Error("Scegli uno slot già speso dal beneficiario.");
  const gained=planClassFeatureResourceAdjustment(state,getClassFeatureResourcePool(slot.poolId),build,{delta:1});
  return planClassFeatureResourceAdjustment(gained.state,bolsterRecipientPool,build,{current:0}).state;
}

// The report is local to the GM. Never attach identities or counts to the shared effect.
export async function feralReport(sourceId) {
  const epoch=currentSceneEpoch();
  if (await OBR.player.getRole()!=="GM") throw new Error("Rapporto riservato al GM.");
  const [items,dpi,scale,{readAbsoluteElevation},{feralSenses,invisibleLocations}]=await Promise.all([
    OBR.scene.items.getItems(),OBR.scene.grid.getDpi(),OBR.scene.grid.getScale(),
    import("./distance3d.js"),import("./rangerSenses.js")]);
  if (!isCurrentSceneEpoch(epoch)) throw new Error("Scena cambiata.");
  const source=items.find(i=>i.id===sourceId);
  if (!source || !feralSenses(source)) throw new Error("Sensi Ferini non disponibili.");
  if (!source.position || !(dpi>0 && scale?.parsed?.multiplier>0)) throw new Error("Verifica posizione e scala.");
  return invisibleLocations(source,items,reactionDistanceFunction({dpi,scale}),dpi,readAbsoluteElevation);
}

export async function divineSenseReport(sourceId,instanceId,grave=false) {
  const featureId=grave?GRAVE_EYES:DIVINE_SENSE;
  const epoch=currentSceneEpoch();
  if (await OBR.player.getRole()!=="GM") throw new Error("Rapporto riservato al GM.");
  const [items,turn,dpi,scale,{readAbsoluteElevation}]=await Promise.all([OBR.scene.items.getItems(),currentTurnState(),
    OBR.scene.grid.getDpi(),OBR.scene.grid.getScale(),import("./distance3d.js")]);
  if (!isCurrentSceneEpoch(epoch)) throw new Error("Scena cambiata.");
  const source=items.find(i=>i.id===sourceId);
  if (!source || !activeClassFeatureInstances(getClassFeatureState(source),turn.round).some(i=>i.featureId===featureId && (!instanceId || instanceId===i.instanceId))
    || !getEnabledClassFeatures(getInitiativeCard(source)).some(f=>f.id===featureId))
    throw new Error(grave?"Occhi della Tomba non attivi.":"Percezione del Divino non attiva.");
  if (await OBR.player.getRole()!=="GM" || !isCurrentSceneEpoch(epoch)) throw new Error("Verifica scena e ruolo GM.");
  if (!source.position || !(dpi>0 && scale?.parsed?.multiplier>0)) throw new Error("Verifica posizione e scala.");
  return divinePresence(items,source,reactionDistanceFunction({dpi,scale}),dpi,readAbsoluteElevation,grave);
}

export async function revisedAwarenessReport(sourceId,mode,confirmed) {
  const epoch=currentSceneEpoch();
  if (await OBR.player.getRole()!=="GM") throw new Error("Rapporto riservato al GM.");
  const [{awarenessResult},items,selection,dpi,scale]=await Promise.all([import("./rangerRevisedAwareness.js"),
    OBR.scene.items.getItems(),OBR.player.getSelection(),OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);
  if (!isCurrentSceneEpoch(epoch) || await OBR.player.getRole()!=="GM") throw new Error("Verifica scena e ruolo GM.");
  const source=items.find(i=>i.id===sourceId);
  if (!source || (mode==="sense" && (!source.position || !(dpi>0 && scale?.parsed?.multiplier>0))))
    throw new Error("Verifica Ranger e scala della mappa.");
  const card=getInitiativeCard(source);
  return awarenessResult(card,getEnabledClassFeatures(card),source,items,reactionDistanceFunction({dpi,scale}),mode,confirmed,
    (selection || []).filter(id=>id!==sourceId));
}

export async function primevalReport(sourceId,terrain="",instanceId) {
  const epoch=currentSceneEpoch();
  if (await OBR.player.getRole()!=="GM") throw new Error("Rapporto riservato al GM.");
  const [items,turn,dpi,scale]=await Promise.all([OBR.scene.items.getItems(),currentTurnState(),
    OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);
  if (!isCurrentSceneEpoch(epoch)) throw new Error("Scena cambiata.");
  const source=items.find(i=>i.id===sourceId);
  if (!source || !activeClassFeatureInstances(getClassFeatureState(source),turn.round).some(i=>i.featureId===PRIMEVAL && (!instanceId || instanceId===i.instanceId)))
    throw new Error("Consapevolezza Primordiale non attiva.");
  const card=getInitiativeCard(source),features=getEnabledClassFeatures(card);
  if (!features.some(f=>f.id===PRIMEVAL)) throw new Error("Consapevolezza Primordiale non disponibile.");
  if (terrain && !rangerTrainingView(card,features).terrains.includes(terrain)) throw new Error("Verifica il terreno prescelto.");
  if (!source.position || !(dpi>0 && scale?.parsed?.multiplier>0)) throw new Error("Verifica la scala della mappa.");
  return sensedCreatures(items,source,reactionDistanceFunction({dpi,scale}),terrain?9000:1500);
}

// The GM checks total cover. Keep the report out of shared token metadata.
export async function magicSchoolsNearby(sourceId,instanceId) {
  const epoch=currentSceneEpoch();
  if (await OBR.player.getRole()!=="GM") throw new Error("Rapporto riservato al GM.");
  const [items,turn,dpi,scale]=await Promise.all([OBR.scene.items.getItems(),currentTurnState(),
    OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);
  const source=items.find(i=>i.id===sourceId);
  if (!source || !activeClassFeatureInstances(getClassFeatureState(source),turn.round)
    .some(i=>i.featureId===AWARENESS && (!instanceId || instanceId===i.instanceId))
    || !getEnabledClassFeatures(getInitiativeCard(source)).some(f=>f.id===AWARENESS))
    throw new Error("Consapevolezza Magica non attiva.");
  if (!source.position || !(dpi>0 && scale?.parsed?.multiplier>0)) throw new Error("Verifica posizione e scala.");
  const candidates=items.filter(i=>getSpellsFromItem(i).length);
  const ids=await idsWithinMetersOf(sourceId,candidates.map(i=>i.id),18,true);
  if (!isCurrentSceneEpoch(epoch)) throw new Error("Scena cambiata.");
  return candidates.filter(i=>ids.includes(i.id)).map(i=>{
    const names=getSpellsFromItem(i).map(s=>magicSchool(getSpellDefinition(s.spellId || s.name) || s));
    return (i.name || "Pedina")+" · "+names.join(", ");
  });
}

// Private hint only. The table knows which effects actually deceive the senses.
async function unerringEyeReport(sourceId) {
  const items=await OBR.scene.items.getItems();
  const candidates=new Set();
  for (const actor of items) {
    for (const spell of getSpellsFromItem(actor)) {
      if (magicSchool(getSpellDefinition(spell.spellId || spell.name) || spell)!=="Illusione") continue;
      const targets=Array.isArray(spell.targets) ? spell.targets.filter(id=>typeof id==="string") : [];
      for (const id of targets.length?targets:[actor.id]) candidates.add(id);
    }
    const effects=conditionInstancesForMeta(actor.metadata?.[META_KEY]);
    if (effects.some(c=>c.active!==false && c.mechanics?.transformation)) candidates.add(actor.id);
  }
  if (candidates.size && (await idsWithinMetersOf(sourceId,[...candidates],9,true)).length)
    return "Occhio Infallibile · possibile inganno entro 9 m. Conferma al tavolo.";
  return "Occhio Infallibile · Nessun indizio registrato entro 9 m. Verifica gli inganni al tavolo.";
}

// A notice in Owlbear for what an activation left out (an automatic child it could not start); never in the way.
function classFeatureNotice(message) {
  try {
    void Promise.resolve(OBR.notification?.show?.(message, "WARNING")).catch(() => {});
  } catch {
    // A courtesy only.
  }
}

// Same local movement snapshot as the floor transfer. With tracking off the table confirms the cost.
async function readTurnMovement(turnKey) {
  if (!OBR.broadcast?.onMessage || !OBR.broadcast?.sendMessage) return null;
  const channel=ID+"/speed-state";
  const snapshot=await new Promise(resolve=>{
    const finish=data=>{clearTimeout(timer); off(); resolve(data);};
    const timer=setTimeout(()=>finish(null),400);
    const off=OBR.broadcast.onMessage(channel,({data})=>{
      if (data?.type==="speed-state" && data.snapshot?.turnKey===turnKey) finish(data.snapshot);
    });
    void OBR.broadcast.sendMessage(channel,{type:"request-speed-state",turnKey},{destination:"LOCAL"}).catch(()=>finish(null));
  });
  return snapshot;
}

export async function changeConstellation(sourceId,instanceId,choiceId,expectedTurn) {
  const sceneEpoch=currentSceneEpoch();
  const [{starChangeTurn, constellation},[item],turn]=await Promise.all([
    import("./druidStars.js"),OBR.scene.items.getItems([sourceId]),currentTurnState()]);
  if (!expectedTurn || !item || starChangeTurn(item,turn.state,instanceId)!==expectedTurn || astralState(item).blocked)
    throw new Error("Puoi cambiare costellazione solo a inizio del tuo turno.");
  const meta=item.metadata[META_KEY],feature=getClassFeatureDefinition(STARRY);
  const form=constellation(item,turn.round);
  if (choiceId===form.choiceId || !feature.choiceOptions.some(c=>c.id===choiceId))
    throw new Error("Scegli una costellazione diversa.");
  const movement=await readTurnMovement(expectedTurn);
  if (movement?.available && movement.totalMeters>0) throw new Error("Cambia costellazione a inizio turno, prima di muoverti.");
  const [next]=classFeatureConditionInstancesForActivation(feature,{...form,choiceId},item.name,meta.initiativeCard.characterBuild);
  const conditions=conditionInstancesForMeta(meta).map(c=>c.parentEffectId===instanceId && c.effectId===STARRY
    ? {...c,choiceId,displayLabel:next.displayLabel,effectDetail:next.effectDetail,theme:next.theme} : c);
  const current=meta[CLASS_FEATURE_STATE_FIELD];
  const fields={
    conditions:{mode:"assert",expected:metadataFieldExpectation(meta,"conditions")},
    initiativeCard:{mode:"assert",expected:metadataFieldExpectation(meta,"initiativeCard")},
    [CLASS_FEATURE_STATE_FIELD]:{mode:"set",expected:metadataFieldExpectation(meta,CLASS_FEATURE_STATE_FIELD),
      value:{...current,instances:current.instances.map(i=>i.instanceId===instanceId?{...i,choiceId}:i)}},
    pcAttackState:{mode:"set",expected:metadataFieldExpectation(meta,"pcAttackState"),
      value:{...meta.pcAttackState,version:1,starChangeTurn:expectedTurn}},
  };
  const label="Cambia costellazione · "+next.displayLabel;
  requireAppliedEffectsMutation(await runEffectsMutation([
    {type:"condition:set-instances",instancesByTarget:{[sourceId]:conditions}},
  ],{kind:"class-feature",sceneEpoch,targetIds:[sourceId],label,metadataPatches:[{id:sourceId,fields}],
    sceneMetadataPreconditions:["round","current","order"].map(field=>({key:STATE_KEY,field,value:turn.state[field]})),
    history:{kind:"class-feature",label,payload:{}}}));
}

async function requireSwapMovement(turnKey) {
  const snapshot=await readTurnMovement(turnKey);
  if (snapshot?.available && (snapshot.blocked || snapshot.remainingMeters<1.5))
    throw new Error("Scambio richiede 1,5 m di movimento residuo.");
}

export async function inspectAbjuration(source,profile,ids) {
  const valid=await resolveTargetIds(source.id,getClassFeatureDefinition(ABJURE),ids,profile?.characterBuild);
  const [target]=await OBR.scene.items.getItems(valid);
  if (!target) throw classFeatureError("target-required");
  const {pcAttackTargetConditionImmune}=await import("./pcAttackCore.js");
  const immune=pcAttackTargetConditionImmune(target,"Spaventato",source);
  return {id:target.id,immune,label:(target.name || "Bersaglio")+" · "+(immune?"Immune alla paura":abjureNote(profile,target))};
}

function bastionEnding(items,sourceId) {
  const removals=items.flatMap(item=>conditionInstancesForMeta(item.metadata?.[META_KEY] || {})
    .filter(c=>c.effectId===BASTION && c.sourceId===sourceId)
    .map(c=>({itemId:item.id,instanceId:c.id})));
  return removals.length ? [{type:"condition:remove-instances",removals}] : [];
}

async function resolveTargetIds(sourceId, feature, requestedTargetIds, characterBuild = []) {
  const targeting = classFeatureTargeting(feature, characterBuild);
  if (targeting.mode === "self" || targeting.mode === "aura") return [sourceId];
  const selected = Array.isArray(requestedTargetIds)
    ? requestedTargetIds
    : await OBR.player.getSelection().catch(() => []);
  const ids = classFeatureTargetIds(feature, sourceId, selected, characterBuild);
  if (feature.id===WIND_SOUL && !ids.some(id=>id!==sourceId)) throw new Error("Seleziona le creature entro 9 m.");
  const resolvedIds = feature.id===WATCHERS_WILL || feature.id===WIND_SOUL ? [...new Set([sourceId,...ids])]
    : ids.length || targeting.excludeSource || feature.id===SPEECH ? ids : [sourceId];
  if (!resolvedIds.length) throw classFeatureError("target-required");
  const items = await OBR.scene.items.getItems(resolvedIds);
  const validItems = items
    .filter((entry) => (
      entry?.layer === "CHARACTER"
      && !entry.attachedTo
      && (!targeting.excludeSource || entry.id !== sourceId)
    ));
  if ([CONTAGIOUS,BARDIC_INSPIRATION_FEATURE_ID].includes(feature.id) && validItems.some(item=>
    conditionInstancesForMeta(item.metadata?.[META_KEY]).some(c=>c.active!==false && c.condition==="Assordato")))
    throw new Error("Scegli una creatura che possa sentirti.");
  if (feature.id===ZEALOUS && validItems.some(item=>conditionInstancesForMeta(item.metadata?.[META_KEY])
    .some(c=>c.active!==false && c.condition==="Assordato")))
    throw new Error("Escludi chi è Assordato e chi non può sentirti.");
  checkTurnedTargets(feature.id,validItems);
  const valid = validItems.map((entry) => entry.id);
  if (!valid.length) throw classFeatureError("target-required");
  if (targeting.maxTargets !== null && valid.length > targeting.maxTargets) {
    throw classFeatureError("target-too-many", "", targeting.maxTargets);
  }

  if((feature.id===wizard.command || feature.id===BASTION || feature.id===BALANCE || feature.id===TELEPATHIC_SPEECH || feature.id===WIND_SOUL || feature.id===VIGILANT_BLESSING || feature.id===NIGHT_EYES || feature.id===PEACE_BOND || feature.id===SUMMER_BALM || feature.id===PRESERVE_LIFE || feature.id===SPEECH || feature.id===PERFORMANCE || feature.id===WATCHERS_WILL || feature.id===PSYCHIC_WHISPERS || ["turn-undead","turn-creatures"].includes(feature.runtimeSupport?.adapter))
    && resolvedIds.some(id=>!valid.includes(id))) throw new Error("Un bersaglio non è più disponibile. Ricontrolla la selezione.");
  if (targeting.rangeMeters) {
    const [dpiValue, scale, sourceBounds, targetBounds] = await Promise.all([
      OBR.scene.grid.getDpi().catch(() => 1),
      OBR.scene.grid.getScale().catch(() => ({ parsed: { multiplier: 1.5, unit: "m" } })),
      OBR.scene.items.getItemBounds([sourceId]).catch(() => null),
      Promise.all(valid.map(async (targetId) => [
        targetId,
        await OBR.scene.items.getItemBounds([targetId]).catch(() => null),
      ])),
    ]);
    const dpi = Math.max(1, Number(dpiValue) || 1);
    const parsedScale = scale?.parsed && typeof scale.parsed === "object"
      ? scale.parsed
      : { multiplier: 1.5, unit: "m" };
    const rangeCells = spellAreaGridCells(
      { value: targeting.rangeMeters, unit: "m" },
      parsedScale,
    );
    const sourceGeometry = sourceBounds
      ? gridGeometryFromBounds(sourceBounds, dpi)
      : null;
    let sourceItemGeometry = sourceGeometry;
    if (!sourceItemGeometry) {
      const [sourceItem] = await OBR.scene.items.getItems([sourceId]).catch(() => []);
      sourceItemGeometry = sourceItem
        ? {
          position: sourceItem.position,
          size: gridFootprintSize(sourceItem, dpi),
        }
        : null;
    }
    const outOfRange = targetBounds.some(([targetId, bounds]) => {
      const targetItem = validItems.find((entry) => entry.id === targetId);
      const targetGeometry = bounds
        ? gridGeometryFromBounds(bounds, dpi)
        : {
          position: targetItem?.position,
          size: gridFootprintSize(targetItem, dpi),
        };
      if (!sourceItemGeometry?.position || !targetGeometry?.position) return false;
      return !classFeatureTargetWithinRange(
        sourceItemGeometry,
        targetGeometry,
        rangeCells,
        dpi,
      );
    });
    if (outOfRange) throw classFeatureError("target-out-of-range");
  }
  return valid;
}

// A feature whose clips go on tokens the rules do not ask for: those selected on the map, within the score's reach. More
// than the score allows are none: the GM selected them for something else. Never a target of the game.
export async function visualSelectionIds(sourceId, featureId, meters = directionFor(featureId)?.optionalTargetMeters) {
  const { count = 1, areaTargets, excludeSelf, ordered } = directionFor(featureId) || {};
  const selected = await OBR.player.getSelection().catch(() => []);
  const ids = (Array.isArray(selected) ? selected : []).filter((id) => id && !(excludeSelf && id === sourceId));
  const items = ids.length ? await OBR.scene.items.getItems(ids).catch(() => []) : [];
  const valid = items.filter(entry=>(entry?.layer==="CHARACTER" || featureId===MOVING && entry?.layer==="PROP" && !entry.locked)
    && !entry.attachedTo).map(entry=>entry.id);
  // ordered: as they were selected, not as the scene lists them.
  if (ordered) valid.sort((left, right) => ids.indexOf(left) - ids.indexOf(right));
  if (!valid.length || (!areaTargets && valid.length > count)) return [];
  return Number.isFinite(meters) ? idsWithinMetersOf(sourceId, valid, meters) : valid;
}

// Whoever is protected and whoever struck (guards), for the clips between the two: named by a reaction prompt, in this order,
// or read from the tokens selected. The enemy among them struck; the other is protected, or the character itself.
async function guardedVisual(score, sourceId, picked, named = false) {
  if (!score?.guards) return { targetIds: picked, facts: {} };
  const items = named ? [] : await OBR.scene.items.getItems(picked).catch(() => []);
  const enemy = items.find((entry) => String(entry.metadata?.[META_KEY]?.attitude || "").toLowerCase() === "enemy")?.id;
  const others = score.guards === "self" ? [] : picked.filter((id) => id !== enemy);
  const ward = (named ? picked[0] : others[0]) || sourceId;
  const foe = named ? picked[1] : enemy || (score.guards === "self" ? picked : others).find((id) => id !== ward);
  return { targetIds: [ward, ...(foe && foe !== ward ? [foe] : [])], facts: { fallen: ward } };
}

// What an activation shows: its targets, or the tokens selected for the clips. The copies of the Cleric are marked with the
// instance they belong to, so that they are found again after a reload and when it ends; the light's event names the magical
// darkness it reaches.
// choiceId: the variant chosen, for the clips that tell them apart; gainedIds: who took temporary hit points with it.
async function emitActivationVisual({ featureId, sourceId, targetIds, instanceId, sceneEpoch, choiceId = "", gainedIds = [], enabledIds = [], turn = null, passedById = "", form = null, deflectionAttack = null, affected = null }) {
  const score = directionFor(featureId);
  if (featureId===ARCANE_DEFLECTION) {
    const attackerId=deflectionAttack?.attackerId;
    return emitMatchedClassFeatureVisual({featureId,casterId:sourceId,targetIds:attackerId?[sourceId,attackerId]:[sourceId],
      eventId:instanceId,lifecycleId:instanceId,sceneEpoch,
      facts:{fallen:sourceId,element:deflectionAttack?"deflect":"save"}});
  }
  if (featureId===wizard.stone) {
    const element=choiceId==="heal" && !affected?.length ? "purify" : choiceId;
    if (choiceId==="heal" || choiceId==="youth") return emitMatchedClassFeatureVisual({featureId,casterId:sourceId,targetIds,
      eventId:instanceId,lifecycleId:instanceId,sceneEpoch,facts:{element}});
    return;
  }
  if (featureId===BASTION) return emitMatchedClassFeatureVisual({featureId,casterId:sourceId,targetIds,
    eventId:instanceId,lifecycleId:instanceId,sceneEpoch});
  // The committed removal closes the book. Its last confirmed point supplies the returning page.
  if (featureId === wizard.text) return;
  if (astralForm(featureId)) {
    const [item] = await OBR.scene.items.getItems([sourceId]);
    if (!isCurrentSceneEpoch(sceneEpoch)) return;
    const layers = monkLoops(item,turn?.round).filter(entry=>entry.parents.some(id=>id===instanceId || id===instanceId+"-visage"));
    return Promise.all(layers.map(entry=>emitMatchedClassFeatureVisual({...entry,eventId:entry.lifecycleId,sceneEpoch})));
  }
  // No point, target or confirmed outcome is implicit in a wizard resource counter.
  if (score.visualOnly || (score.muted && enabledIds.includes(score.muted))) return;
  const rally = featureId === TECHNIQUE_PREFIX+"incoraggiamento";
  if (rally && !gainedIds.length) return;
  const fromSelection = score.optionalTargetMeters && featureId!==PRESERVE_LIFE && featureId!==SUMMER_BALM && !rally;
  const { targetIds: selected, facts: guarded } = await guardedVisual(score, sourceId, fromSelection ? await visualSelectionIds(sourceId, featureId) : targetIds);
  // grows: whether the token has room to (Giant's Might); the GM's background then does it (transformationTokenSize.js).
  const grown = score.grows ? await tokenHasRoom(sourceId,choiceId==="huge") : null;
  const shape = score.shapes ? await shapeFacts(featureId, sourceId, form) : null;
  if (score.shapes && !shape) return;
  const gained = score.phases.some((phase) => phase.who === "gained") ? gainedIds : [];
  // from: the creature the effect leaves for its target. Whoever made the save (the character itself, unless named), or the
  // one marked before (follows).
  const from = score.passedBy ? (passedById && !selected.includes(passedById) ? passedById : sourceId)
    : score.follows && selected.length === 1 ? await followedFrom(score, sourceId, selected[0]) : "";
  const shown = [...new Set([...(from && from !== sourceId ? [from] : []), ...selected, ...gained])];
  if (!isCurrentSceneEpoch(sceneEpoch)) return;
  if (score.copies && shown.length) {
    const [caster]=await OBR.scene.items.getItems([sourceId]);
    const level=getInitiativeCard(caster)?.characterBuild?.find(row=>row.classId==="chierico")?.level || 0;
    if (level<17) shown.splice(1);
    if (!isCurrentSceneEpoch(sceneEpoch) || !getClassFeatureState(caster).instances.some(i=>i.instanceId===instanceId)) return;
    await OBR.scene.items.updateItems(shown, (drafts) => {
      for (const draft of drafts) draft.metadata[FEATURE_COPY_META_KEY] = { instanceId, sourceId };
    });
  }
  const darkness = score.dispelsDarkness ? await darknessInReach(sourceId, score.optionalTargetMeters) : [];
  const opened = score.joins ? await openings.get(`${score.joins.id}:${sourceId}`) : null;
  const wait = opened ? joinWait(score, (visualNow() - opened) * 30 / 1000, enabledIds) : 0;
  const facts = { ...(darkness.length ? { darkness } : {}), ...(score.byChoice && choiceId ? { element: choiceId } : {}),
    ...(affected ? { affected } : {}),
    ...shape, ...(gained.length ? { gained } : {}), ...(from ? { from } : {}), ...(wait ? { wait } : {}), ...guarded, ...orderedFacts(score, sourceId, shown), ...(grown === null ? {} : { grown }), ...(renewedVisual(score, sourceId, shown, turn) ? { renewed: true } : {}) };
  const sending = emitMatchedClassFeatureVisual({ featureId, casterId: sourceId, targetIds: shown, eventId: instanceId, lifecycleId: instanceId, sceneEpoch,
    ...(Object.keys(facts).length ? { facts } : {}) });
  openings.set(`${featureId}:${sourceId}`, Promise.resolve(sending).then((sent) => (sent?.sent ? sent.startAt ?? visualNow() : null), () => null));
  await sending;
}

// Wild Shape: its clips by the form (wildShapeVisual.js).
async function shapeFacts(featureId, sourceId, form) {
  const [item] = await OBR.scene.items.getItems([sourceId]);
  const shape = wildShapeFacts(featureId, form, item);
  return shape && { ...shape, ...await wildShapeShift(item, formCells(form), OBR.scene.grid) };
}

async function tokenHasRoom(sourceId,huge=false) {
  const [items, dpi] = await Promise.all([OBR.scene.items.getItems(), OBR.scene.grid.getDpi().catch(() => 150)]);
  return !!giantGrowth(items.find((entry) => entry.id === sourceId), items, dpi,huge);
}

// The manual clips shown once and not yet undone (toggles), by feature.
const FEATURE_TOGGLE_META_KEY = `${ID}/featureToggle`;

// When the clips of a character's feature set out, on the host's clock or on this client's: what starts with Rage joins its
// opening at a frame of it (joins), however long its own command took.
const openings = new Map();
const visualNow = () => hostClock()?.() ?? Date.now();

// Intimidating Presence, kept up turn after turn: a new use on the same creature, within the rounds of renews, keeps the loop
// and does not roar again. In combat only. Kept for the browser's session: each card and console is a page of its own.
const SHOWN_KEY = `${ID}/feature-renewals`;
const SHOWN_MS = 20 * 60 * 1000;
let lastShown = {};
function renewedVisual(score, sourceId, targetIds, turn) {
  if (!score.renews || !turn?.turnKey) return false;
  try { lastShown = JSON.parse(globalThis.sessionStorage.getItem(SHOWN_KEY)) || lastShown; } catch {}
  const now = Date.now();
  const keys = targetIds.map((targetId) => `${score.id}:${sourceId}:${targetId}`);
  const renewed = keys.length > 0 && keys.every((key) => {
    const [round, at] = lastShown[key] || [];
    return now - at < SHOWN_MS && turn.round >= round && turn.round - round <= score.renews;
  });
  lastShown = { ...Object.fromEntries(Object.entries(lastShown).filter(([, [, at]]) => now - at < SHOWN_MS)),
    ...Object.fromEntries(keys.map((key) => [key, [turn.round, now]])) };
  try { globalThis.sessionStorage.setItem(SHOWN_KEY, JSON.stringify(lastShown)); } catch {}
  return renewed;
}

// Slayer's Prey: the darts of the prey before, within the session, leave it for the new one. Nothing from a token gone or
// hidden, nor from the same creature. Kept as the renewals are.
const FOLLOWED_KEY = `${ID}/feature-followed`;
let lastFollowed = {};
async function followedFrom(score, sourceId, targetId) {
  try { lastFollowed = JSON.parse(globalThis.sessionStorage.getItem(FOLLOWED_KEY)) || lastFollowed; } catch {}
  const key = `${score.id}:${sourceId}`, now = Date.now();
  const [before, at] = lastFollowed[key] || [];
  lastFollowed = { ...Object.fromEntries(Object.entries(lastFollowed).filter(([, [, then]]) => now - then < SHOWN_MS)), [key]: [targetId, now] };
  try { globalThis.sessionStorage.setItem(FOLLOWED_KEY, JSON.stringify(lastFollowed)); } catch {}
  if (!before || before === targetId || !(now - at < SHOWN_MS)) return "";
  const [item] = await OBR.scene.items.getItems([before]).catch(() => []);
  return item && item.visible !== false ? before : "";
}

function recoveredHp(mutation, targetId, initialHp) {
  const recipient=mutation.changes?.find(change=>change.id===targetId);
  return recipient?.afterMetadata?.hp?.value > (recipient?.beforeMetadata?.hp?.value ?? initialHp);
}

// Lay on Hands and Cleansing Touch resolve on their own path: their clips once the outcome is written.
function showResolvedFeature(featureId, sourceId, targetIds, instanceId, sceneEpoch) {
  if (!isMatchedClassFeatureVisual(featureId)) return;
  void emitActivationVisual({ featureId, sourceId, targetIds, instanceId, sceneEpoch }).catch((error) => {
    console.warn("[class-feature] matched visual:", error?.message || error);
  });
}

// The visible, uncovered areas of the Darkness spell that a light of so many metres touches, in scene pixels.
export async function darknessInReach(sourceId, meters) {
  const [items, dpi, scale, bounds] = await Promise.all([OBR.scene.items.getItems(), OBR.scene.grid.getDpi().catch(() => 150),
    OBR.scene.grid.getScale().catch(() => null), OBR.scene.items.getItemBounds([sourceId]).catch(() => null)]);
  return visibleDarkness(items, bounds?.center, { dpi, scale: scale?.parsed, meters });
}

// A use spent by hand: the clips on the creatures selected, if any (Cutting Words on an attack roll); signAlone: the sign on
// the character plays without them too (Preserve Life). visualTargetIds: the creature a reaction prompt answers, instead of
// the selection.
async function emitSpentFeatureVisual(sourceId, featureId, eventId, visualTargetIds) {
  if (featureId === SWAY && visualTargetIds?.length !== 2) return;
  if (featureId === wizard.text) return closeWizardMind(sourceId, eventId, currentSceneEpoch());
  const named = !!visualTargetIds?.length, score = directionFor(featureId);
  const picked = featureId === wizard.double ? [] : named ? visualTargetIds : await visualSelectionIds(sourceId, featureId);
  const { targetIds, facts } = await guardedVisual(score, sourceId, picked, named);
  if (!targetIds.length && !score.signAlone) return;
  const details=featureId===SWAY ? {from:targetIds[0]} : score.ordered ? {...facts,...orderedFacts(score,sourceId,targetIds)} : facts;
  await emitMatchedClassFeatureVisual({ featureId, casterId: sourceId, targetIds, eventId, lifecycleId: eventId, ...(Object.keys(details).length ? { facts:details } : {}) });
}

async function harvestSelection(sourceId) {
  if (await OBR.player.getRole()!=="GM") throw new Error("Conferma riservata al GM.");
  const [id]=await visualSelectionIds(sourceId,wizard.reap,null);
  if (!id || id===sourceId) throw new Error("Seleziona la creatura uccisa a 0 PF.");
  const items=await OBR.scene.items.getItems([sourceId,id]);
  const source=items.find(i=>i.id===sourceId),fallen=items.find(i=>i.id===id);
  if (!source || !getEnabledClassFeatures(getInitiativeCard(source)).some(f=>f.id===wizard.reap))
    throw new Error("Raccolto Macabro non disponibile.");
  const {hasEffectiveCondition}=await import("./conditionRulesCore.js");
  const hp=source.metadata[META_KEY];
  if (!Number.isFinite(hp.hp) || !(hp.hp<hp.hpMax) || hasEffectiveCondition(conditionInstancesForMeta(hp),"Morto"))
    throw new Error("Servono PF da recuperare e un Mago vivo.");
  if (fallen?.metadata?.[META_KEY]?.hp!==0) throw new Error("Seleziona la creatura uccisa a 0 PF.");
  const type=paladinTargetType(fallen);
  if (["undead","construct"].includes(type)) throw new Error("Costrutti e non morti sono esclusi.");
  const {state,turnKey}=await currentTurnState();
  if (harvestSpent(hp,turnKey)) throw new Error("Raccolto Macabro già usato in questo turno.");
  return {source,fallen,state,turnKey,type,signature:JSON.stringify([id,type,turnKey,hp.hp,hp.hpMax])};
}

export async function harvestSpellKill(sourceId,ask) {
  const sceneEpoch=currentSceneEpoch();
  const first=await harvestSelection(sourceId);
  const options=Array.from({length:9},(_,i)=>i+1).flatMap(level=>[
    {value:String(level),label:level+"° · "+2*level+" PF",amount:2*level},
    {value:level+"n",label:level+"° · Negromanzia · "+3*level+" PF",amount:3*level}
  ]);
  const result=await ask({title:"Raccolto Macabro",subject:"Confermi la morte di "+first.fallen.name+" per il tuo incantesimo?"+
    (first.type?"":" Escludi costrutti e non morti."),field:{label:"Livello del lancio",value:"1",options},action:"Recupera PF"});
  if (result===null) throw {cancelled:true};
  const amount=options.find(o=>o.value===result)?.amount;
  if (!amount) throw new Error("Verifica il livello dell’incantesimo.");
  const {source,fallen,state,turnKey,signature}=await harvestSelection(sourceId);
  if (first.signature!==signature || !isCurrentSceneEpoch(sceneEpoch)) throw new Error("Scena, turno o bersagli cambiati.");
  const hp=source.metadata[META_KEY],eventId=classFeatureStateOperationId("grim-harvest");
  const metadataPatches=[source,fallen].map(i=>{
    const data=i.metadata[META_KEY];
    const keys=i===source?["conditions","initiativeCard"]:["hp","initiativeCard","creatureType","creatureTypeName","creatureTypeLabel"];
    const fields=Object.fromEntries(keys.map(key=>[key,{mode:"assert",expected:metadataFieldExpectation(data,key)}]));
    if (i===source && turnKey) {
      const riderUses=(data.pcAttackState?.riderUses || []).filter(r=>r.turnKey===turnKey);
      fields.pcAttackState={mode:"set",expected:metadataFieldExpectation(data,"pcAttackState"),
        value:{...data.pcAttackState,version:1,riderUses:[...riderUses,{turnKey,riderId:wizard.reap}]}};
    }
    return {id:i.id,fields};
  });
  const change=calculateQuickHPChange({mode:QUICK_HP_MODES.HEAL,value:amount,hp:hp.hp,hpMax:hp.hpMax,tempHp:hp.tempHp});
  const targetIds=[fallen.id];
  const applied=await runEffectsMutation([{type:"hp:set",updates:[{itemId:sourceId,hp:change.afterHP,hpMax:change.hpMax,
    hpIntent:{mode:"heal",amount,eventId},expectedHP:metadataFieldExpectation(hp,"hp"),expectedHPMax:metadataFieldExpectation(hp,"hpMax")}]}],
    {kind:"class-feature",label:"Raccolto Macabro · "+source.name+" +"+(change.afterHP-hp.hp)+" PF",sourceId,targetIds,sceneEpoch,
      sceneMetadataPreconditions:["round","current"].filter(field=>state[field]!=null).map(field=>({key:STATE_KEY,field,value:state[field]})),metadataPatches});
  requireAppliedEffectsMutation(applied);
  await emitMatchedClassFeatureVisual({featureId:wizard.reap,casterId:sourceId,targetIds,eventId,lifecycleId:eventId,sceneEpoch});
  return applied;
}

// «Mostra animazione»: the clips of a feature nothing in the game starts. It writes nothing: no resource, state or History.
// element: the damage type chosen, for the clips that tell them apart (Heart of the Storm).
async function graveSoulSelection(sourceId) {
  const [{canSeeForDodge},{speciesTargetHitDice},{hasEffectiveCondition}]=await Promise.all([
    import("./tokenSensesCore.js"),import("./speciesHpTraitCore.js"),import("./conditionRulesCore.js")]);
  if (await OBR.player.getRole()!=="GM") throw new Error("Conferma riservata al GM.");
  const ids=await visualSelectionIds(sourceId,GRAVE_SOUL,null);
  const items=await OBR.scene.items.getItems([...new Set([sourceId,...ids])]);
  const source=items.find(i=>i.id===sourceId);
  const meta=i=>i?.metadata?.[META_KEY] || {};
  const side=graveSide(meta(source).attitude);
  if (!source || astralState(source).blocked || !canSeeForDodge(source) ||
      !getEnabledClassFeatures(getInitiativeCard(source)).some(f=>f.id===GRAVE_SOUL))
    throw new Error("Custode delle Anime richiede un Chierico cosciente che vede il nemico.");
  const {state,turnKey}=await currentTurnState();
  if (soulSpent(meta(source),sourceId,state)) throw new Error("Attendi l’inizio del tuo prossimo turno.");
  const foes=items.filter(i=>i.id!==sourceId && meta(i).hp===0 && side &&
    graveSide(meta(i).attitude) && graveSide(meta(i).attitude)!==side);
  if (foes.length!==1 || ids.some(id=>!items.some(i=>i.id===id)))
    throw new Error("Seleziona un nemico morto a 0 PF. Per curare un alleato seleziona anche lui.");
  const fallen=foes[0],target=items.find(i=>i.id!==sourceId && i.id!==fallen.id) || source;
  const hp=meta(target);
  if (graveSide(hp.attitude)!==side || !Number.isFinite(hp.hp) || !(hp.hp<hp.hpMax) ||
      hasEffectiveCondition(conditionInstancesForMeta(hp),"Morto"))
    throw new Error("Serve un alleato vivo con PF da recuperare.");
  const others=items.filter(i=>i.id!==sourceId).map(i=>i.id);
  if ((await idsWithinMetersOf(sourceId,others,9,true)).length!==others.length)
    throw new Error("Nemico e alleato devono essere entro 9 m dal Chierico.");
  const count=speciesTargetHitDice(meta(fallen));
  const signature=JSON.stringify([turnKey,fallen.id,target.id,count,hp.hp,hp.hpMax]);
  return {source,fallen,target,count,state,signature};
}

export async function keepGraveSoul(sourceId,ask) {
  const sceneEpoch=currentSceneEpoch();
  const first=await graveSoulSelection(sourceId);
  const result=await ask({title:"Custode delle Anime",subject:"Confermi la morte di "+first.fallen.name+"? Cura "+first.target.name+
    (first.count?" di "+first.count+" PF.":"."),
    ...(first.count?{}:{field:{label:"Numero di Dadi Vita del nemico",integer:true,min:1}}),action:"Cura"});
  if (result===null) throw {cancelled:true};
  const {source,fallen,target,count,state,signature}=await graveSoulSelection(sourceId);
  if (signature!==first.signature || !isCurrentSceneEpoch(sceneEpoch)) throw new Error("Scena, turno o bersagli cambiati.");
  const amount=count ?? Number(result);
  if (!Number.isSafeInteger(amount) || amount<1) throw new Error("Verifica il numero di Dadi Vita.");
  const eventId=classFeatureStateOperationId("grave-soul");
  const metadataPatches=[...new Set([source,fallen,target])].map(i=>{
    const data=i.metadata[META_KEY];
    const fields=Object.fromEntries(["attitude","conditions","initiativeCard",...(i===fallen?["hp"]:[])].map(field=>
      [field,{mode:"assert",expected:metadataFieldExpectation(data,field)}]));
    const mark=initiativeTurnMark(state);
    if (i===source && mark) fields.pcAttackState={mode:"set",expected:metadataFieldExpectation(data,"pcAttackState"),
      value:{...data.pcAttackState,version:1,graveSoul:mark}};
    return {id:i.id,fields};
  });
  const hp=target.metadata[META_KEY];
  const change=calculateQuickHPChange({mode:QUICK_HP_MODES.HEAL,value:amount,hp:hp.hp,hpMax:hp.hpMax,tempHp:hp.tempHp});
  const targetIds=[fallen.id,target.id];
  const applied=await runEffectsMutation([{type:"hp:set",updates:[{itemId:target.id,hp:change.afterHP,hpMax:change.hpMax,
    hpIntent:{mode:"heal",amount,eventId},expectedHP:metadataFieldExpectation(hp,"hp"),expectedHPMax:metadataFieldExpectation(hp,"hpMax")}]}],
    {kind:"class-feature",label:"Custode delle Anime · "+target.name+" +"+(change.afterHP-hp.hp)+" PF",sourceId,targetIds,sceneEpoch,
      sceneMetadataPreconditions:["round","current"].filter(field=>state[field]!=null).map(field=>({key:STATE_KEY,field,value:state[field]})),metadataPatches});
  requireAppliedEffectsMutation(applied);
  await emitMatchedClassFeatureVisual({featureId:GRAVE_SOUL,casterId:sourceId,targetIds,eventId,lifecycleId:eventId,sceneEpoch,facts:{fallen:fallen.id}});
  return applied;
}

export async function showClassFeatureVisual({ sourceId, featureId, element = "" } = {}) {
  const score = directionFor(featureId);
  const option = element && Object.hasOwn(score?.visualButtons || {}, element);
  if (!score?.manual && !option) throw new Error("Questa capacità non ha un'animazione da mostrare.");
  const sceneEpoch = currentSceneEpoch();
  if (featureId === wizard.text) return closeWizardMind(sourceId, classFeatureStateOperationId("visual"), sceneEpoch, true);
  let targetIds = score.needsTarget || score.optionalTargetMeters ? await visualSelectionIds(sourceId, featureId) : [];
  if (featureId === wizard.jump || featureId === wizard.stone) {
    targetIds = await visualSelectionIds(sourceId, featureId, featureId === wizard.jump ? 9 : Infinity);
    if (targetIds.length !== 1) throw new Error(score.hint || score.placeHint);
  }
  if (featureId === wizard.reap && targetIds.length) {
    const [fallen] = await OBR.scene.items.getItems(targetIds);
    const hp = fallen?.metadata?.[META_KEY]?.hp;
    if (hp == null || !(Number(hp) <= 0)) throw new Error(score.hint);
  }
  if (score.needsTarget && targetIds.length < (score.ordered || 1)) throw new Error(score.hint);
  // manualCue: by hand only the clips of that moment (Storm Rune's omen); the others have their own.
  let facts = score.manualCue ? { cue: score.manualCue } : score.ordered ? orderedFacts(score, sourceId, targetIds) : undefined;
  if (score.soul) {
    // The one at 0 hit points has died; alone, it is the one selected and the Cleric recovers.
    const items = await OBR.scene.items.getItems(targetIds);
    const down = items.filter((entry) => entry.id !== sourceId && Number(entry.metadata?.[META_KEY]?.hp) <= 0);
    if (down.length !== 1) throw new Error(`${score.hint} La creatura morta è a 0 PF.`);
    const healed = targetIds.find((id) => id !== down[0].id) || sourceId;
    targetIds = [down[0].id, healed];
    facts = { fallen: down[0].id };
  }
  if (score.cursed) {
    // The cursed creature: the target of the warlock's curse, or the one its Hex holds; alone, the one selected. The others
    // count within 1.5 m of it.
    const [warlock] = await OBR.scene.items.getItems([sourceId]);
    const marked = new Set(getClassFeatureState(warlock).instances.flatMap((entry) => (score.cursed.includes(entry.featureId) ? entry.targetIds || [] : [])));
    const picked = await OBR.scene.items.getItems(targetIds);
    const hexed = (entry) => (entry.metadata?.[META_KEY]?.[SPELLS_META_KEY] || []).some((spell) => spell?.spellId === "phb2014-sortilegio" && spell.casterId === sourceId);
    const cursedId = targetIds.find((id) => marked.has(id)) || picked.find(hexed)?.id || (targetIds.length === 1 ? targetIds[0] : "");
    if (!cursedId) throw new Error(`${score.hint} Il maledetto non è fra le creature selezionate.`);
    targetIds = [cursedId, ...await idsWithinMetersOf(cursedId, targetIds.filter((id) => id !== cursedId), 1.5)];
    facts = { from: cursedId };
  }
  // manualCue: the button shows what follows the use (the vessel opens). toggles: pressed once it shows the use, again what
  // undoes it (the shadow opens), remembered on the token.
  let cue = score.manualCue || "";
  if (score.toggles) {
    const [own] = await OBR.scene.items.getItems([sourceId]);
    const shown = own?.metadata?.[FEATURE_TOGGLE_META_KEY] || {};
    cue = shown[featureId] ? "reveal" : "";
    await OBR.scene.items.updateItems([sourceId], (drafts) => {
      for (const draft of drafts) {
        const next = { ...(draft.metadata[FEATURE_TOGGLE_META_KEY] || {}) };
        if (cue) delete next[featureId]; else next[featureId] = true;
        if (Object.keys(next).length) draft.metadata[FEATURE_TOGGLE_META_KEY] = next; else delete draft.metadata[FEATURE_TOGGLE_META_KEY];
      }
    });
  }
  if (cue) facts = { ...facts, cue };
  if (element) facts = { ...facts, element };
  let casterId = sourceId;
  if (score.beast) {
    const [picked, scene, dpi, scale, { stormSelection }] = await Promise.all([
      OBR.scene.items.getItems([sourceId, ...targetIds]), OBR.scene.getMetadata(),
      OBR.scene.grid.getDpi(), OBR.scene.grid.getScale(), import("./classCatalogueFacts.js"),
    ]);
    const storm = stormSelection(picked, sourceId, initiativeTurnCreatureId(scene[STATE_KEY]),
      dpi > 0 && scale?.parsed?.multiplier > 0 ? reactionDistanceFunction({dpi,scale,squares:true}) : null);
    casterId = storm?.casterId;
    targetIds = storm?.targetIds || [];
    if (!targetIds.length) throw new Error(`${score.hint} Entro ${score.beast} m dalla bestia.`);
  }
  const eventId = classFeatureStateOperationId("visual");
  return emitMatchedClassFeatureVisual({ featureId, casterId, targetIds, eventId, lifecycleId: eventId, sceneEpoch, ...(facts ? { facts } : {}) });
}

// Clips that last on a creature with nothing in the game behind them (kept: Bastion of Law). moment: raise, on the creature
// selected or on the character; hit, turned to the striker selected; end. Remembered on the character, never in the History.
export async function keepClassFeatureVisual({ sourceId, featureId, moment = "raise" } = {}) {
  const score = keptFeatureVisual(featureId);
  if (!score) throw new Error("Questa capacità non ha un effetto da tenere.");
  const sceneEpoch = currentSceneEpoch();
  const eventId = classFeatureStateOperationId("kept");
  const [sourceItem] = await OBR.scene.items.getItems([sourceId]);
  if (!sourceItem) throw classFeatureError("source-not-found");
  const key = score.kept.self ? WIZARD_WARD_META_KEY : FEATURE_KEPT_META_KEY;
  const kept = sourceItem.metadata?.[key];
  if (score.kept.self && sourceItem.metadata?.[META_KEY]?.classFeatureState?.resources?.[WARD_HP])
    throw new Error("Il sigillo segue già i PF di Interdizione Arcana.");
  const allowed = score.kept.self ? ["raise", "hit", "recharge", "end", "dismiss"] : ["raise", "hit", "end"];
  if (!allowed.includes(moment)) throw new Error("Momento non previsto.");
  const raising = moment === "raise" || moment === "recharge";
  if (!raising && kept?.featureId !== featureId) throw new Error(`${score.name}: non è attivo.`);
  if (moment === "hit") {
    const [striker, ...others] = (await visualSelectionIds(sourceId, featureId, Infinity)).filter((id) => ![kept.targetId, sourceId].includes(id));
    if (others.length) throw new Error(score.kept.after);
    return emitMatchedClassFeatureVisual({ featureId, casterId: sourceId, targetIds: [kept.targetId, ...(striker ? [striker] : [])], eventId, lifecycleId: eventId,
      sceneEpoch, facts: { cue: "hit", fallen: kept.targetId } });
  }
  const targetIds = !raising ? [] : score.kept.self ? [sourceId] : await visualSelectionIds(sourceId, featureId);
  // Whoever is out of reach, or one of too many, is not the character's own ward.
  if (raising && targetIds.length !== 1 && (await OBR.player.getSelection().catch(() => []))?.length) throw new Error(score.kept.hint);
  if (kept) {
    await emitMatchedClassFeatureVisualEnd({ featureId: kept.featureId, casterId: sourceId, targetIds: [kept.targetId], eventId: `${kept.instanceId}:end`,
      lifecycleId: kept.instanceId, sceneEpoch, ...(score.kept.self && moment !== "end" ? { facts: { element: "dismiss" } } : {}) });
  }
  const next = raising ? { instanceId: eventId, featureId, targetId: targetIds[0] || sourceId } : null;
  await OBR.scene.items.updateItems([sourceId], (drafts) => {
    for (const draft of drafts) if (next) draft.metadata[key] = next; else delete draft.metadata[key];
  });
  if (!next) return null;
  return emitMatchedClassFeatureVisual({ featureId, casterId: sourceId, targetIds: [next.targetId], eventId, lifecycleId: eventId, sceneEpoch,
    ...(moment === "recharge" ? { facts: { element: "recharge" } } : {}) });
}

// The frames of the clips at which a token vanishes, moves and is back (a leap), or moves alone (push, step), in ms. With a
// host clock the clips wait 350 ms for every window (embersMatchedVisualRenderer.js, prepare).
const placePace = ({ hide, move, show }, since, later = 0) => {
  const lead = hostClock() ? 350 : 0;
  const ms = (frame) => lead + Math.floor((frame + later) * 1000 / 30);
  return { ...(hide === undefined ? {} : { hide: ms(hide) }), move: ms(move), ...(show === undefined ? {} : { show: ms(show) }), since };
};
const PLACED = new Set(["leap", "push", "step"]);
const wildLeap=WILD_SURGE+"-risultato-2", wildWisp=WILD_SURGE+"-risultato-3";
async function nearSpirit(point,floorId) {
  const [dpi,scale,items]=await Promise.all([OBR.scene.grid.getDpi(),OBR.scene.grid.getScale(),
    OBR.scene.items.getItems(i=>i.layer==="CHARACTER" && !i.attachedTo)]);
  const cells=spellAreaGridCells({value:1.5,unit:"m"},scale.parsed);
  const snapshot=floors();
  const rows=await Promise.all(items.map(async item=>{
    if (floorId && snapshot && (snapshot.items?.[item.id] ?? snapshot.ground)!==floorId) return null;
    const bounds=await OBR.scene.items.getItemBounds([item.id]).catch(()=>null);
    const geometry=bounds ? gridGeometryFromBounds(bounds,dpi) : {position:item.position,size:gridFootprintSize(item,dpi)};
    return classFeatureTargetWithinRange({position:point,size:1},geometry,cells,dpi) ? item : null;
  }));
  return rows.filter(Boolean);
}

// Keep the isolated preview available to the gallery. The card spends the action and moves both tokens here.
export async function useWizardTransposition({sourceId,position,expectedTurn,targetIds=[],ask}={}) {
  if (targetIds.length || ![position?.x,position?.y].every(Number.isFinite)) throw new Error("Scegli una casella sulla mappa.");
  const sceneEpoch=currentSceneEpoch(),eventId=classFeatureStateOperationId("transposition");
  const [source]=await OBR.scene.items.getItems([sourceId]);
  if (!source?.metadata?.[META_KEY] || !isCurrentSceneEpoch(sceneEpoch)) throw new Error("Mago non disponibile.");
  const {occupants,blind,...travel}=await hiddenPathPlacement(source,source,position,false,expectedTurn,eventId,TRANSPOSITION);
  const {transpositionPlan}=await import("./wizardTranspositionTravel.js");
  const {partner,counter,moves}=await transpositionPlan(OBR,{source,point:position,occupants,blind,sceneEpoch,eventId,ask});
  if (!isCurrentSceneEpoch(sceneEpoch)) throw new Error("Scena cambiata.");
  const targetIdsForSwap=partner?[partner.id]:[];
  if (partner) {
    const expected=field=>({mode:"assert",expected:metadataFieldExpectation(partner.metadata?.[META_KEY] || {},field)});
    travel.metadataPatches.push({id:partner.id,fields:{initiativeCard:expected("initiativeCard"),conditions:expected("conditions")}});
  }
  const label=(source.name || "Mago")+": Trasposizione Benevola"+(counter.blocked?" · teletrasporto fallito":"");
  const shown=counter.blocked ? {sent:false,rangerReport:"Nemesi degli Incantatori · teletrasporto fallito."}
    : emitMatchedClassFeatureVisual({featureId:TRANSPOSITION,casterId:sourceId,targetIds:targetIdsForSwap,
        eventId,lifecycleId:eventId,sceneEpoch,...(partner?{facts:{element:"swap"}}:
          {preview:{start:position,destination:position,type:"circle"}})}).catch(()=>({sent:false}));
  const mutation=await runEffectsMutation(counter.operations,{kind:"class-feature",label,sceneEpoch,
    targetIds:[...new Set([sourceId,...targetIdsForSwap,...counter.ids])],sideEffects:moves,...travel,
    history:{kind:"class-feature",label,payload:{}}});
  requireAppliedEffectsMutation(mutation);
  if (counter.ids.length && isCurrentSceneEpoch(sceneEpoch)) await refreshConditionLabels(counter.ids);
  return shown;
}

async function hiddenPathPlacement(source,carried,point,other,expectedTurn,eventId,moveId,expectedPoints) {
  const shadow=moveId===SHADOW_WALK,flight=moveId===TEMPEST_FLIGHT;
  const meta=source.metadata[META_KEY],profile=getInitiativeCard(source);
  const implosion=moveId===IMPLOSION,transpose=moveId===TRANSPOSITION;
  let feature=getClassFeatureDefinition(shadow || flight || implosion || transpose?moveId:HIDDEN_PATHS);
  const action=other || implosion || transpose;
  const enabledFeatureIds=getEnabledClassFeatures(profile).map(entry=>entry.id);
  if (implosion) {
    if (!enabledFeatureIds.includes(IMPLOSION)) throw new Error("Implosione Distorcente non disponibile.");
    const points=classFeatureResourceStatus(feature,profile,meta[CLASS_FEATURE_STATE_FIELD]).ready?0:5;
    if (expectedPoints!==undefined && expectedPoints!==points) throw new Error("Costo cambiato. Controlla gli usi.");
    if (points) feature={...feature,resourceCosts:[{poolId:"stregone-punti-stregoneria",amount:points}]};
  }
  if (!feature || !enabledFeatureIds.includes(feature.id)) throw new Error(transpose?"Trasposizione Benevola non disponibile.":flight?"Magia Tempestosa non disponibile.":shadow?"Camminare nelle Ombre non disponibile.":"Sentieri Nascosti non disponibile.");
  const [turn,dpi,scale,items,{measureItems},{hasEffectiveCondition}]=await Promise.all([
    currentTurnState(),OBR.scene.grid.getDpi(),OBR.scene.grid.getScale(),OBR.scene.items.getItems(),
    import("./distance3d.js"),import("./conditionRulesCore.js")]);
  if (expectedTurn!==undefined && turn.turnKey!==expectedTurn) throw new Error("Turno cambiato. Scegli di nuovo la destinazione.");
  const blind=hasEffectiveCondition(conditionInstancesForMeta(meta),"Accecato");
  if (astralState(source).blocked || (!flight && !transpose && blind))
    throw new Error(flight?"Devi poter agire.":"Devi poter vedere la destinazione e agire.");
  const range=meters=>spellAreaGridCells({value:meters,unit:"m"},scale.parsed);
  if (!source.position || !carried.position || !classFeatureTargetWithinRange(carried,{position:point},range(flight?3:(shadow || implosion)?36:other || transpose?9:18),dpi))
    throw new Error(flight?"Scegli uno spazio entro 3 m.":(shadow || implosion)?"Scegli uno spazio entro 36 m.":other || transpose?"Scegli uno spazio entro 9 m.":"Scegli uno spazio entro 18 m.");
  if (other && (source.id===carried.id || carried.layer!=="CHARACTER" || carried.attachedTo ||
      !carried.position || measureItems(source,carried,{dpi,multiplier:1}).spatial>range(1.5)))
    throw new Error("Seleziona un’altra creatura consenziente a contatto.");
  const destination={...carried,position:point};
  const occupants=items.filter(i=>i.position && i.layer==="CHARACTER" && !i.attachedTo &&
    measureItems(destination,i,{dpi,multiplier:1}).spatial<0.9);
  if (!transpose && occupants.length) throw new Error("La destinazione è occupata.");
  const bonus=action?null:monkBonusPlan(source,turn.state,feature.id);
  if (bonus?.reason) throw new Error(bonus.reason);
  const next=action?classActionTurn(source,turn.state,feature.id):bonus?.next;
  const activation=shadow || flight?null:planClassFeatureActivation({state:meta[CLASS_FEATURE_STATE_FIELD],feature,
    poolsById:CLASS_FEATURE_RESOURCE_POOL_BY_ID,characterBuild:profile.characterBuild,
    abilityModifiers:profile.abilityModifiers,sourceId:source.id,targetIds:[source.id],
    currentRound:turn.round,currentTurnKey:turn.turnKey,instanceId:eventId,enabledFeatureIds});
  if (activation && !activation.ok) throw classFeatureError(activation.reason || "invalid-activation",activation.poolId);
  const expected=field=>metadataFieldExpectation(meta,field);
  return {
    ...(transpose?{occupants,blind}:{}),
    sceneMetadataPreconditions:["round","current","order"].map(field=>({key:STATE_KEY,field,value:turn.state[field]})),
    metadataPatches:[{id:source.id,fields:{
      initiativeCard:{mode:"assert",expected:expected("initiativeCard")},
      conditions:{mode:"assert",expected:expected("conditions")},
      ...(activation?{[CLASS_FEATURE_STATE_FIELD]:{mode:"set",value:activation.state,expected:expected(CLASS_FEATURE_STATE_FIELD)}}:{}),
      ...(next?{pcAttackState:{mode:"set",value:{...meta.pcAttackState,version:1,monkTurn:next},expected:expected("pcAttackState")}}:{})
    }}]
  };
}

async function wildPlacement(source,featureId,point,targetIds) {
  const leap=featureId===wildLeap;
  const snapshot=leap?null:floors();
  const floorId=snapshot?.current ?? snapshot?.ground;
  const meta=source.metadata[META_KEY];
  const surge=getClassFeatureState(source).instances.find(i=>i.featureId===WILD_SURGE);
  const [turn,dpi,scale]=await Promise.all([currentTurnState(),OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);
  const use=wildUse(source,turn,surge?.instanceId,[leap?"2":"3"]);
  if (targetIds.length) throw new Error("L’Impeto sposta solo il Barbaro o evoca uno spirito.");
  if (conditionInstancesForMeta(meta).some(c=>c.active!==false && c.condition==="Accecato"))
    throw new Error("Devi poter vedere la destinazione o la creatura.");
  if (leap) {
    const cells=spellAreaGridCells({value:9,unit:"m"},scale.parsed);
    if (!classFeatureTargetWithinRange({position:source.position,size:1},{position:point,size:1},cells,dpi))
      throw new Error("Teletrasporto fino a 9 m.");
  } else {
    if (meta.wildSpirit) throw new Error("Prima risolvi lo spirito già evocato.");
    const candidates=await nearSpirit(point,floorId);
    const ids=await idsWithinMetersOf(source.id,candidates.map(t=>t.id),9,true);
    if (!ids.length) throw new Error("Scegli un punto entro 1,5 m da una creatura visibile entro 9 m.");
  }
  return {fields:use.fields,dc:use.dc,turnKey:turn.turnKey,floorId,
    sceneMetadataPreconditions:["round","current"].map(field=>({key:STATE_KEY,field,value:turn.state[field]}))};
}

// Capture positions at the end of the turn, not when the GM later confirms the saves.
async function burstWildSpirit(item,placed,sceneEpoch) {
  const targets=(await nearSpirit(placed.point,placed.floorId)).map(t=>({id:t.id,name:t.name || "Pedina"}));
  if (!isCurrentSceneEpoch(sceneEpoch)) return false;
  let changed=false;
  await OBR.scene.items.updateItems([item.id],drafts=>{
    for (const draft of drafts) {
      const current=draft.metadata?.[META_KEY]?.wildSpirit;
      if (current?.instanceId!==placed.instanceId || current.targets) continue;
      current.targets=targets;
      changed=true;
    }
  });
  return changed;
}

export async function resolveWildSpirit({sourceId,instanceId,saves,roll}) {
  const sceneEpoch=currentSceneEpoch();
  const items=await OBR.scene.items.getItems();
  const meta=items.find(i=>i.id===sourceId)?.metadata?.[META_KEY];
  const spirit=meta?.wildSpirit;
  if (!spirit?.targets || spirit.instanceId!==instanceId) throw new Error("Verifica lo spirito e lo scoppio.");
  const targets=spirit.targets;
  if (!Array.isArray(saves) || saves.length!==targets.length
    || !targets.every(t=>saves.some(s=>s.id===t.id && ["failed","passed","excluded"].includes(s.save))))
    throw new Error("Verifica i TS su Destrezza per ogni creatura presente allo scoppio.");
  const failed=saves.filter(s=>s.save==="failed");
  if (failed.length && (!Number.isInteger(roll) || roll<1 || roll>6)) throw new Error("Inserisci 1d6 da forza.");
  if (failed.some(s=>!items.some(i=>i.id===s.id))) throw new Error("Escludi le creature non più in scena.");
  const operations=[];
  const updates=failed.flatMap(s=>wildDamage(items.find(i=>i.id===s.id),roll,"force",instanceId,operations));
  if (updates.length) operations.push({type:"hp:set",updates});
  const label="Spirito Esplosivo";
  const targetIds=[...new Set([sourceId,...targets.filter(t=>items.some(i=>i.id===t.id)).map(t=>t.id)])];
  requireAppliedEffectsMutation(await runEffectsMutation(operations,{
    sceneEpoch,kind:"class-feature",label,sourceId,targetIds,
    metadataPatches:[{id:sourceId,fields:{wildSpirit:{mode:"delete",expected:metadataFieldExpectation(meta,"wildSpirit")}}}],
    history:{kind:"class-feature",label,payload:{featureId:wildWisp,dc:spirit.dc,saves,roll}}}));
  if (isCurrentSceneEpoch(sceneEpoch)) await refreshConditionLabels(targetIds);
}

// The creatures selected that a placed feature needs before its point is chosen: the one pushed, or the ally who goes along.
export const placeTargetIds = async (sourceId, featureId) => {
  const score = directionFor(featureId);
  const targetIds = score?.place === "push" || score?.optionalTargetMeters ? await visualSelectionIds(sourceId, featureId) : [];
  if (score?.place === "push" && targetIds.length !== 1) throw new Error(score.placeHint);
  return targetIds;
};
// A feature used at a point chosen on the map (place). The leap moves the token there, the swarm carries a creature (push) or
// the Ranger (step), in one command that Undo puts back; the spirit waits there until it bursts (burstPlacedFeature). mark and
// cube only show their clips: at that point, or across the cube drawn there (area: the area tool's preview).
export async function placeClassFeatureVisual({ sourceId, featureId, position, area = null, targetIds = [], manualSpeed, trackOnly=false, prone=false, externalDispersal=false, sceneEpoch:requestedEpoch, expectedDispersal, expectedTurn, expectedSpirit, expectedPoints, ask } = {}) {
  if (requestedEpoch!==undefined && !isCurrentSceneEpoch(requestedEpoch)) throw new Error("Scena cambiata.");
  const score = directionFor(featureId);
  if (!score?.place) throw new Error("Questa capacità non ha un punto da scegliere.");
  const cube = score.place === "cube" ? cubePreview(area || {}) : null;
  if (score.place === "cube" && !cube) throw new Error("Scegli il cubo sulla mappa.");
  const guided=!position && !trackOnly && [PUSH_SWARM,THRUST,MOVING].includes(featureId);
  const point = cube ? cube.destination : { x: Number(position?.x), y: Number(position?.y) };
  if (trackOnly && ![LEAP,MOVING,PUSH_SWARM].includes(featureId)) throw new Error("Serve una destinazione.");
  if (!guided && !trackOnly && ![point.x, point.y].every(Number.isFinite)) throw new Error("Scegli il punto sulla mappa.");
  const sceneEpoch = currentSceneEpoch();
  const [sourceItem] = await OBR.scene.items.getItems([sourceId]);
  if (!sourceItem) throw classFeatureError("source-not-found");
  if (featureId===SPREAD && activeFeatureStays(sourceItem).some(s=>s.featureId===SPREAD))
    throw new Error("Per sostituire il cubo serve una nuova azione bonus.");
  if (featureId===SPIRIT_TOTEM) return moveSpirit(sourceItem,point,sceneEpoch,expectedTurn,expectedSpirit);
  const wild=[wildLeap,wildWisp].includes(featureId) ? await wildPlacement(sourceItem,featureId,point,targetIds) : null;
  if (!isCurrentSceneEpoch(sceneEpoch)) throw new Error("Scena cambiata.");
  let charge=null,distantTurn=null;
  if (featureId===DISTANT) {
    if (targetIds.length) throw new Error("Colpo Distante sposta solo il Ranger.");
    const [turn,dpi,scale,items,{measureItems},{hasEffectiveCondition}]=await Promise.all([
      currentTurnState(),OBR.scene.grid.getDpi(),OBR.scene.grid.getScale(),OBR.scene.items.getItems(),
      import("./distance3d.js"),import("./conditionRulesCore.js")]);
    if (!isCurrentSceneEpoch(sceneEpoch)) throw new Error("Scena cambiata.");
    charge=distantStepTurn(sourceItem,turn.state);
    if (charge) distantTurn=turn.state;
    const cells=spellAreaGridCells({value:score.placeMeters,unit:"m"},scale.parsed);
    if (!sourceItem.position || !classFeatureTargetWithinRange(sourceItem,{position:point},cells,dpi))
      throw new Error("Colpo Distante arriva fino a 3 m.");
    if (astralState(sourceItem).blocked || hasEffectiveCondition(conditionInstancesForMeta(sourceItem.metadata[META_KEY]),"Accecato"))
      throw new Error("Verifica la visibilità dello spazio di arrivo.");
    const destination={...sourceItem,position:point};
    if (items.some(i=>i.id!==sourceId && i.position && i.layer==="CHARACTER" && !i.attachedTo &&
      measureItems(destination,i,{dpi,multiplier:1}).spatial<0.9)) throw new Error("La destinazione è occupata.");
  }
  if (featureId===CHARGE) {
    if (targetIds.length) throw new Error("Carica Arcana sposta solo il Guerriero.");
    charge=arcaneChargeTurn(sourceItem,(await currentTurnState()).state);
    const [dpi,scale]=await Promise.all([OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);
    const cells=spellAreaGridCells({value:score.placeMeters,unit:"m"},scale.parsed);
    if (!classFeatureTargetWithinRange({position:sourceItem.position,size:1},{position:point,size:1},cells,dpi))
      throw new Error("Carica Arcana arriva fino a 9 m.");
  }
  if (score.during && !getClassFeatureState(sourceItem).instances.some((entry) => entry.featureId === featureId)) throw new Error(`${score.name}: prima attiva la capacità.`);
  if (featureId === wizard.mind) {
    const previous = activeFeatureStays(sourceItem).find(stay => stay.featureId === featureId);
    const [dpi, scale] = await Promise.all([OBR.scene.grid.getDpi(), OBR.scene.grid.getScale()]);
    const meters = previous ? 9 : 18;
    const cells = spellAreaGridCells({ value: meters, unit: "m" }, scale.parsed);
    if (!classFeatureTargetWithinRange({ position: previous?.point || sourceItem.position, size: 1 },
        { position: point, size: 1 }, cells, dpi)) throw new Error(`La Mente può raggiungere un punto entro ${meters} m.`);
  }
  if (score.place === "stay") return keepAtPoint({ score, sourceItem, point, sceneEpoch });
  const name = score.name;
  const eventId = classFeatureStateOperationId(score.place);
  if (cube || score.place === "mark") return emitMatchedClassFeatureVisual({ featureId, casterId: sourceId, targetIds, eventId, lifecycleId: eventId, sceneEpoch,
    preview: cube || { start: point, destination: point, type: "circle" } });
  // Who goes to the point: the creature pushed, or the character; with an ally (paired), both.
  const [otherItem] = targetIds.length ? await OBR.scene.items.getItems([targetIds[0]]) : [];
  const carried = !trackOnly && score.place === "push" ? otherItem : sourceItem;
  if (!carried) throw new Error(score.placeHint);
  if (guided) {
    if (targetIds.length!==1 || !carried.position || carried.attachedTo) throw new Error(score.placeHint);
    Object.assign(point,carried.position);
  }
  const ally = score.place === "leap" ? otherItem : null;
  if (ally && !sameFloor(floors(),sourceId,ally.id)) throw new Error("Scegli un passeggero sullo stesso piano.");
  const pathOther=featureId===HIDDEN_PATHS+"-alleato";
  const shadow=featureId===SHADOW_WALK;
  const flight=featureId===TEMPEST_FLIGHT;
  if (flight && targetIds.length) throw new Error("Puoi far volare solo te stesso.");
  if (shadow && targetIds.length) throw new Error("Puoi teletrasportare solo te stesso.");
  const implosion=featureId===IMPLOSION;
  if (implosion && targetIds.length) throw new Error("L’Implosione sposta solo lo Stregone alla destinazione.");
  const path=pathOther || featureId===HIDDEN_PATHS || shadow || flight || implosion;
  if (path && targetIds.length!==(pathOther?1:0)) throw new Error("Verifica la selezione di Sentieri Nascosti.");
  const travel=path?await hiddenPathPlacement(sourceItem,carried,point,pathOther,expectedTurn,eventId,featureId,expectedPoints):null;
  const bounds = trackOnly ? null : await OBR.scene.items.getItemBounds([carried.id]).catch(() => null);
  let operations=[], swarmTurn=null,swarmState=null;
  if (featureId===DISPERSE) {
    if (targetIds.length) throw new Error("Dispersione Brulicante sposta solo il Ranger.");
    const [turn,dpi,scale,items,{measureItems},{hasEffectiveCondition}]=await Promise.all([
      currentTurnState(),OBR.scene.grid.getDpi(),OBR.scene.grid.getScale(),OBR.scene.items.getItems(),
      import("./distance3d.js"),import("./conditionRulesCore.js")]);
    if (!isCurrentSceneEpoch(sceneEpoch)) throw new Error("Scena cambiata.");
    const meta=sourceItem.metadata[META_KEY],pills=conditionInstancesForMeta(meta);
    if (!getEnabledClassFeatures(meta.initiativeCard || {}).some(f=>f.id===featureId))
      throw new Error("Dispersione Brulicante non disponibile.");
    const pending=pills.find(c=>c.effectId===featureId && c.active!==false);
    if ((expectedTurn!==undefined && turn.turnKey!==expectedTurn)
      || (expectedDispersal!==undefined && expectedDispersal!==(pending?.id || "")))
      throw new Error("Reazione cambiata. Verifica la Dispersione.");
    if (hasEffectiveCondition(pills,"Accecato") || astralState(sourceItem).blocked)
      throw new Error("Devi poter vedere la destinazione e agire.");
    const cells=spellAreaGridCells({value:9,unit:"m"},scale.parsed);
    if (!sourceItem.position || !classFeatureTargetWithinRange({position:sourceItem.position,size:1},{position:point,size:1},cells,dpi))
      throw new Error("Scegli uno spazio entro 9 m.");
    if (items.some(i=>i.id!==sourceId && i.position && i.layer==="CHARACTER" && !i.attachedTo &&
      measureItems({...sourceItem,position:point},i,{dpi,multiplier:1}).spatial<0.9)) throw new Error("La destinazione è occupata.");
    if (turn.turnKey) distantTurn=turn.state;
    if (pending) {
      if ((pending.appliedAt?.turnKey || "")!==turn.turnKey) throw new Error("Il turno della reazione è terminato.");
      operations.push({type:"condition:remove-instances",removals:[{itemId:sourceId,instanceId:pending.id}]});
    } else {
      if (!externalDispersal) throw new Error("Nessuna reazione da completare.");
      const {planReactionFeatureSpend}=await import("./reactionFeatureRuntime.js");
      const spend=planReactionFeatureSpend({reactorItem:sourceItem,initiativeState:turn.state,operationId:eventId,
        reaction:{featureId,reactionId:"swarming-dispersal",reactorId:sourceId,targetId:sourceId}});
      if (!spend.ok) throw new Error(spend.message);
      operations.push(...spend.operations.filter(op=>op.options?.effectId!==DISPERSE));
    }
  }
  if (featureId===PUSH_SWARM || featureId===STEP_SWARM) {
    if (targetIds.length!==(featureId===PUSH_SWARM?1:0)) throw new Error(score.placeHint);
    const [turn,dpi,scale,items,{swarmMove}]=await Promise.all([currentTurnState(),OBR.scene.grid.getDpi(),
      OBR.scene.grid.getScale(),OBR.scene.items.getItems(),import("./rangerSwarmMove.js")]);
    if (!isCurrentSceneEpoch(sceneEpoch)) throw new Error("Scena cambiata.");
    const move=swarmMove({source:sourceItem,target:otherItem,featureId,point:trackOnly?null:point,turn,items,dpi,scale,eventId,prone});
    operations=move.operations;
    swarmState=move.next;
    if (swarmState) swarmTurn=turn.state;
    if (trackOnly && !swarmState) throw new Error("Fuori iniziativa un TS riuscito non richiede registrazione.");
  }
  if ([LEAP,MOVING,THRUST].includes(featureId)) {
    if (featureId===LEAP && targetIds.length) throw new Error("Il Balzo sposta solo il Guerriero.");
    const [dpi,scale,turn]=await Promise.all([OBR.scene.grid.getDpi(),OBR.scene.grid.getScale(),currentTurnState()]);
    if (!isCurrentSceneEpoch(sceneEpoch)) throw new Error("Scena cambiata.");
    const psi=psiMove({source:sourceItem,id:featureId,eventId,turn:turn.state,target:otherItem,
      point:trackOnly?null:point,dpi,scale,bounds,manualSpeed});
    charge=psi.next;
    operations=psi.operations;
  }
  const origin = bounds?.center || carried.position;
  // The token's own position may not be its centre.
  const offset = PLACED.has(score.place) ? { x: origin.x - carried.position.x, y: origin.y - carried.position.y } : { x: 0, y: 0 };
  const destination = { x: point.x + offset.x, y: point.y + offset.y };
  const preview = { start: destination, origin: { x: origin.x, y: origin.y }, destination, type: "circle" };
  const show = () => emitMatchedClassFeatureVisual({ featureId, casterId: sourceId, targetIds: otherItem ? [otherItem.id] : [], eventId, lifecycleId: eventId, sceneEpoch, preview,
    ...(ally ? { facts: { from: ally.id } } : {}) });
  if (PLACED.has(score.place)) {
    const nemesis=(score.place==="leap" || pathOther) && !trackOnly
      ? await (await import("./rangerNemesis.js")).teleportChallenge(OBR,carried.id,eventId,sceneEpoch) : null;
    if (!isCurrentSceneEpoch(sceneEpoch)) throw new Error("Scena cambiata.");
    if (nemesis) operations.push(...nemesis.operations);
    const burst=implosion && !nemesis?.blocked
      ? await (await import("./sorcererImplosion.js")).resolveImplosion(OBR,sourceItem,point,eventId,ask,
          (target,amount,type,id)=>wildDamage(target,amount,type,id,operations)) : null;
    if (!isCurrentSceneEpoch(sceneEpoch)) throw new Error("Scena cambiata.");
    if (burst?.updates.length) operations.push({type:"hp:set",updates:burst.updates});
    // Before the command, as the spells' teleports do: the token is still there, and visible to everyone.
    const since = Date.now();
    const shown = nemesis?.blocked ? {sent:false,rangerReport:"Nemesi degli Incantatori · teletrasporto fallito."}
      : trackOnly ? {sent:false} : show().catch((error) => { console.warn("[class-feature] leap visual:", error?.message || error); return { sent: false }; });
    const label = `${sourceItem.name || "Personaggio"}: ${name}`+(trackOnly && swarmState?" · TS superato":"")+(nemesis?.blocked?" · teletrasporto fallito":"");
    const later = ally ? score.pace.paired : 0;
    const moves = [{ type: "token:teleport", targetId: carried.id, position: point, operationId: eventId, pace: placePace(score.pace, since, later) },
      // Whoever goes along keeps its place beside the character.
      ...(ally ? [{ type: "token:teleport", targetId: ally.id, operationId: `${eventId}:ally`, pace: placePace(score.pace, since, later + score.pace.pairedGap),
        position: { x: ally.position.x + point.x - carried.position.x, y: ally.position.y + point.y - carried.position.y } }] : [])];
    if (burst) {
      moves[0].wildfireOrigin=sourceItem.position;
      moves.push(...burst.moves);
    }
    const pushes=[];
    if (guided) appendPush(pushes,{item:carried,event:eventId,spellId:featureId,title:name,
      distance:score.placeMeters,mode:"free",optional:true});
    const mutation = await runEffectsMutation(operations, { kind: "class-feature", label,
      metadataPatches:pushes,
      targetIds: [...new Set([...(burst?.ids || []),...(operations.length || path?[sourceId]:[]),...(nemesis?.ids || []),...moves.map(move=>move.targetId)])], sceneEpoch,
      sideEffects: guided || trackOnly || nemesis?.blocked?[]:moves,
      ...travel,
      ...(wild ? {sceneMetadataPreconditions:wild.sceneMetadataPreconditions,metadataPatches:[{id:sourceId,fields:wild.fields}]} : {}),
      ...(featureId===DISPERSE ? {metadataPatches:[{id:sourceId,fields:{
        conditions:{mode:"assert",expected:metadataFieldExpectation(sourceItem.metadata[META_KEY],"conditions")},
        initiativeCard:{mode:"assert",expected:metadataFieldExpectation(sourceItem.metadata[META_KEY],"initiativeCard")}}}]} : {}),
      ...(swarmState ? {sceneMetadataPreconditions:["round","current"].map(field=>({key:STATE_KEY,field,value:swarmTurn[field]})),
        metadataPatches:[...pushes,{id:sourceId,fields:{pcAttackState:{mode:"set",value:swarmState,
          expected:metadataFieldExpectation(sourceItem.metadata[META_KEY],"pcAttackState")}}}]} : {}),
      ...(distantTurn ? {sceneMetadataPreconditions:["round","current"].map(field=>({key:STATE_KEY,field,value:distantTurn[field]}))} : {}),
      ...(charge ? {metadataPatches:[...pushes,{id:sourceId,fields:{pcAttackState:{mode:"set",
        expected:metadataFieldExpectation(sourceItem.metadata[META_KEY],"pcAttackState"),
        value:{...sourceItem.metadata[META_KEY].pcAttackState,version:1,monkTurn:charge}}}}]} : {}),
      history: { kind: "class-feature", label, payload: {} } });
    requireAppliedEffectsMutation(mutation);
    if (burst && !mutation.duplicate && isCurrentSceneEpoch(sceneEpoch)) {
      await refreshConditionLabels([sourceId,...burst.ids]);
      const warnings=burst.updates.filter(u=>u.hpIntent.amount>0).map(u=>({itemId:u.itemId,damage:u.hpIntent.amount}));
      if (warnings.length) {
        const {broadcastConcentrationSaveWarnings}=await import("./concentrationSaveReminder.js");
        if (isCurrentSceneEpoch(sceneEpoch)) await broadcastConcentrationSaveWarnings(warnings,{sceneEpoch,eventId})
          .catch(error=>console.warn("[stregone] concentrazione",error));
      }
    }
    if (operations.length && [PUSH_SWARM,STEP_SWARM].includes(featureId)) await refreshConditionLabels([sourceId,...targetIds]);
    if (featureId===LEAP || featureId===DISPERSE || nemesis?.ids.length) await refreshConditionLabels([sourceId,...(nemesis?.ids || [])]);
    return shown;
  }
  if (wild) {
    const placed={instanceId:eventId,featureId,point:destination,turnKey:wild.turnKey,dc:wild.dc,
      ...(wild.floorId?{floorId:wild.floorId}:{})};
    const label="Evoca Spirito Esplosivo";
    requireAppliedEffectsMutation(await runEffectsMutation([],{kind:"class-feature",label,sceneEpoch,targetIds:[sourceId],
      sceneMetadataPreconditions:wild.sceneMetadataPreconditions,metadataPatches:[{id:sourceId,fields:{...wild.fields,
        wildSpirit:{mode:"set",value:placed,expected:metadataFieldExpectation(sourceItem.metadata[META_KEY],"wildSpirit")}}}],
      history:{kind:"class-feature",label,payload:{featureId}}}));
    return show();
  }
  await burstPlacedFeature(sourceId);
  const { turnKey } = await currentTurnState();
  await OBR.scene.items.updateItems([sourceId], (drafts) => {
    for (const draft of drafts) draft.metadata[FEATURE_PLACE_META_KEY] = { instanceId: eventId, featureId, point: destination, turnKey };
  });
  return show();
}

// What a feature's clips keep at points of the map (stay): the point chosen, over the ones already there; past the score's
// number (stays, one when it does not say) the oldest goes, so a second point moves the spirit. Never in the History.
async function displaySpirit(sourceId,stay,sceneEpoch) {
  const {instanceId,element,point}=stay;
  return emitMatchedClassFeatureVisual({featureId:SPIRIT_TOTEM,casterId:sourceId,targetIds:[],
    eventId:instanceId,lifecycleId:instanceId,sceneEpoch,facts:{element},
    preview:{start:point,destination:point,type:"circle"}});
}

async function moveSpirit(source,position,sceneEpoch,expectedTurn,expectedSpirit) {
  const meta=source.metadata[META_KEY],sourceId=source.id;
  const pill=spiritCondition(meta);
  const use=getClassFeatureState(source).instances.find(i=>i.featureId===SPIRIT_TOTEM && i.instanceId===pill?.parentEffectId);
  if (!pill || !use || !getEnabledClassFeatures(getInitiativeCard(source)).some(f=>f.id===SPIRIT_TOTEM))
    throw new Error("Per muovere lo spirito prima attiva il Totem Spirituale.");
  const previous=activeFeatureStays(source).find(s=>s.featureId===SPIRIT_TOTEM && s.parentId===use.instanceId);
  if (expectedSpirit!==undefined && expectedSpirit!==(previous?.instanceId || use.instanceId))
    throw new Error("Totem cambiato. Scegli di nuovo il punto.");
  const [turn,dpi,scale]=await Promise.all([currentTurnState(),OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);
  if (!isCurrentSceneEpoch(sceneEpoch) || expectedTurn!==undefined && turn.turnKey!==expectedTurn)
    throw new Error("Turno cambiato. Ricontrolla il Totem.");
  if (astralState(source).blocked) throw new Error("Non puoi spostare lo spirito mentre sei incapacitato.");
  const bonus=previous?monkBonusPlan(source,turn.state,SPIRIT_TOTEM):null;
  if (bonus?.reason) throw new Error(bonus.reason);
  const point=spiritPoint(source,conditionInstancesForMeta(meta),position,previous,dpi,scale);
  const stay={point,geometry:spiritGeometry(source,dpi,scale,previous),instanceId:classFeatureStateOperationId("spirit"),featureId:SPIRIT_TOTEM,parentId:use.instanceId,element:use.choiceId};
  const conditions=(meta.conditions.instances ?? meta.conditions).map(c=>c.id!==pill.id?c:
    {...c,mechanics:{...c.mechanics,spirit:stay}});
  const fields={};
  for (const field of ["conditions","initiativeCard",CLASS_FEATURE_STATE_FIELD])
    fields[field]={mode:"assert",expected:metadataFieldExpectation(meta,field)};
  if (bonus) fields.pcAttackState={mode:"set",expected:metadataFieldExpectation(meta,"pcAttackState"),
    value:{...meta.pcAttackState,version:1,monkTurn:bonus.next}};
  const label="Sposta Totem Spirituale";
  requireAppliedEffectsMutation(await runEffectsMutation([
    {type:"condition:set-instances",instancesByTarget:{[sourceId]:conditions}},
  ],{kind:"class-feature",sceneEpoch,targetIds:[sourceId],label,metadataPatches:[{id:sourceId,fields}],
    sceneMetadataPreconditions:["round","current","order"].map(field=>({key:STATE_KEY,field,value:turn.state[field]})),
    history:{kind:"class-feature",label,payload:{}}}));
  if (!isCurrentSceneEpoch(sceneEpoch)) return;
  if (previous) await endStay(sourceId,previous,sceneEpoch);
  return displaySpirit(sourceId,stay,sceneEpoch);
}

async function writeFlames(source, flames, sceneEpoch, label) {
  const expected=metadataFieldExpectation(source.metadata[META_KEY],"wildfireFlames");
  const field=flames.length ? {mode:"set",expected,value:flames} : {mode:"delete",expected};
  requireAppliedEffectsMutation(await runEffectsMutation([],{
    sceneEpoch,kind:"class-feature",label,sourceId:source.id,targetIds:[source.id],
    metadataPatches:[{id:source.id,fields:{wildfireFlames:field}}],
    history:{kind:"class-feature",label,payload:{featureId:CAUTERIZING_FLAMES}}
  }));
}

async function keepAtPoint({ score, sourceItem, point, sceneEpoch }) {
  const use = score.during ? getClassFeatureState(sourceItem).instances.find((entry) => entry.featureId === score.id) : null;
  let at = point;
  if (score.corner) {
    const [dpi, scale] = await Promise.all([OBR.scene.grid.getDpi(), OBR.scene.grid.getScale()]);
    const half = spellAreaGridCells({ value: 1.5, unit: "m" }, scale.parsed) * dpi / 2;
    at = { x: point.x + half, y: point.y + half };
  }
  const instanceId = classFeatureStateOperationId("stay"), element = score.byChoice ? use?.choiceId || "" : "";
  const next = { instanceId, featureId: score.id, point: at, ...(element ? { element } : {}), ...(use ? { parentId: use.instanceId } : {}) };
  if (score.id===CAUTERIZING_FLAMES) {
    if (!getEnabledClassFeatures(getInitiativeCard(sourceItem)).some(f=>f.id===score.id)) throw classFeatureError("feature-not-enabled");
    const [{round},items,dpi,scale,{inFlameRange}]=await Promise.all([currentTurnState(),OBR.scene.items.getItems(),
      OBR.scene.grid.getDpi(),OBR.scene.grid.getScale(),import("./druidFlames.js")]);
    if (!inFlameRange(sourceItem,items,{position:point},{dpi,scale}))
      throw new Error("Scegli un punto entro 9 m dal Druido o dal suo spirito.");
    const previous=sourceItem.metadata[META_KEY].wildfireFlames;
    await writeFlames(sourceItem,[...(Array.isArray(previous)?previous:[]),{...next,startedRound:round,remaining:10}],sceneEpoch,score.name);
  } else {
    const live = activeFeatureStays(sourceItem), own = live.filter((stay) => stay.featureId === score.id);
    const gone = own.slice(0, Math.max(0, own.length + 1 - (score.stays || 1)));
    await writeStays(sourceItem.id, [...live.filter((stay) => !gone.includes(stay)), next]);
    await Promise.all(gone.map((stay) => endStay(sourceItem.id, stay, sceneEpoch)));
  }
  return emitMatchedClassFeatureVisual({ featureId: score.id, casterId: sourceItem.id, targetIds: [], eventId: instanceId, lifecycleId: instanceId, sceneEpoch,
    preview: { start: at, destination: at, type: "circle" }, ...(element ? { facts: { element } } : {}) });
}
const writeStays = (sourceId, stays) => OBR.scene.items.updateItems([sourceId], (drafts) => {
  stays=stays.filter(s=>s.featureId!==CAUTERIZING_FLAMES || s.remaining==null);
  for (const draft of drafts) if (stays.length) draft.metadata[FEATURE_STAYS_META_KEY] = stays; else delete draft.metadata[FEATURE_STAYS_META_KEY];
});
const endStay = (sourceId, stay, sceneEpoch) => emitMatchedClassFeatureVisualEnd({ featureId: stay.featureId, casterId: sourceId, targetIds: [], eventId: `${stay.instanceId}:gone`,
  lifecycleId: stay.instanceId, sceneEpoch, preview: { start: stay.point, destination: stay.point, type: "circle" } });

// The last confirmed point is the only place that can supply the returning page.
async function closeWizardMind(sourceId, eventId, sceneEpoch, manual = false) {
  const [actor] = await OBR.scene.items.getItems([sourceId]);
  const live = activeFeatureStays(actor);
  const mind = live.find(s => s.featureId === wizard.mind);
  if (!mind) {
    if (manual) throw new Error("Scegli prima il punto della Mente Manifesta.");
    return null;
  }
  if (!isCurrentSceneEpoch(sceneEpoch)) return null;
  await writeStays(sourceId, live.filter(s => s.instanceId !== mind.instanceId));
  await endStay(sourceId, mind, sceneEpoch);
  return showWizardPage(sourceId, mind, eventId, sceneEpoch);
}

function showWizardPage(sourceId, mind, eventId, sceneEpoch) {
  return emitMatchedClassFeatureVisual({ featureId: wizard.text, casterId: sourceId, targetIds: [],
    eventId, lifecycleId: eventId, sceneEpoch, preview: { start: mind.point, destination: mind.point, type: "circle" } });
}

// The player confirms entry and line of sight by selecting the creature in the flame.
async function cauterize(source, targetId, cue, sceneEpoch, ask) {
  const sourceId=source.id, featureId=CAUTERIZING_FLAMES, meta=source.metadata[META_KEY];
  const [turn,[target],dpi,{creatureCanReact},{canSeeForDodge},{hasEffectiveCondition}]=await Promise.all([
    currentTurnState(),OBR.scene.items.getItems([targetId]),OBR.scene.grid.getDpi(),
    import("./reactionCandidatesCore.js"),import("./tokenSensesCore.js"),import("./conditionRulesCore.js")]);
  const profile=getInitiativeCard(source),feature=getClassFeatureDefinition(featureId);
  const enabledFeatureIds=getEnabledClassFeatures(profile).map(entry=>entry.id);
  if (!enabledFeatureIds.includes(featureId) || !creatureCanReact(source) || !canSeeForDodge(source))
    throw new Error("Serve una reazione disponibile e devi vedere la creatura.");
  const hp=target?.metadata?.[META_KEY];
  if (!target?.position || !Number.isFinite(hp?.hp) || !(hp.hpMax>0) ||
      hasEffectiveCondition(conditionInstancesForMeta(hp),"Morto")) throw new Error("Scegli una creatura viva con PF registrati.");
  const healing=cue==="mend";
  if (healing && hp.hp>=hp.hpMax) throw new Error("La creatura ha già tutti i PF.");
  const geometry={position:target.position,size:gridFootprintSize(target,dpi)};
  const flames=Array.isArray(meta.wildfireFlames)?meta.wildfireFlames:[];
  const flame=flames.find(s=>s.remaining>0 && s.point && classFeatureTargetWithinRange(geometry,{position:s.point,
    size:{width:(s.cells||1)*dpi,height:(s.cells||1)*dpi}},0,dpi));
  if (!flame) throw new Error("Seleziona la creatura entrata nella casella di una fiamma attiva.");
  const reaction=classFeatureReactionSpend(feature,source,turn.state);
  if (reaction.alreadyUsed) throw new Error(reaction.message);
  const eventId=classFeatureStateOperationId("cauterize");
  const activation=planClassFeatureActivation({state:meta[CLASS_FEATURE_STATE_FIELD],feature,
    poolsById:CLASS_FEATURE_RESOURCE_POOL_BY_ID,characterBuild:profile.characterBuild,abilityModifiers:profile.abilityModifiers,
    sourceId,targetIds:[sourceId],currentRound:turn.round,currentTurnKey:turn.turnKey,instanceId:eventId,enabledFeatureIds});
  if (!activation.ok) throw classFeatureError(activation.reason || "invalid-activation",activation.poolId);
  const wis=abilityModifier(profile.abilityModifiers,"wis");
  const action=healing?"Cura":"Brucia";
  const roll=await askGame(OBR,{actorId:sourceId,targetIds:[targetId],checkSelection:true,ask,
    title:"Fiamme Cauterizzanti",subject:target.name,action,current:()=>isCurrentSceneEpoch(sceneEpoch),
    field:wis==null ? {label:"Totale 2d10 + Saggezza",integer:true,min:0}
      : {label:"Tiro di 2d10 · Saggezza "+(wis>=0?"+":"")+wis,integer:true,min:2,max:20}});
  if (roll==null) throw {cancelled:true};
  if (!Number.isSafeInteger(Number(roll)) || (wis==null ? Number(roll)<0 : Number(roll)<2 || Number(roll)>20))
    throw new Error("Verifica il tiro di 2d10.");
  const amount=Math.max(0,Number(roll)+(wis??0));
  const updates=[];
  const operations=[...reaction.operations];
  if (healing) {
    const change=calculateQuickHPChange({mode:QUICK_HP_MODES.HEAL,value:amount,hp:hp.hp,hpMax:hp.hpMax,tempHp:hp.tempHp});
    if (change.changed) updates.push({itemId:targetId,hp:change.afterHP,hpMax:change.hpMax,
      hpIntent:{mode:"heal",amount,eventId},expectedHP:metadataFieldExpectation(hp,"hp"),expectedHPMax:metadataFieldExpectation(hp,"hpMax")});
  } else updates.push(...wildDamage(target,amount,"fire",eventId,operations));
  const kept=flames.filter(s=>s!==flame);
  const metadataPatches=[...new Set([sourceId,targetId])].map(id=>{
    const data=id===sourceId?meta:hp;
    const fields=Object.fromEntries(["initiativeCard","conditions",...(id===targetId?["tempHp","hp","hpMax"]:[])].map(field=>
      [field,{mode:"assert",expected:metadataFieldExpectation(data,field)}]));
    if (id===sourceId) {
      fields[CLASS_FEATURE_STATE_FIELD]={mode:"set",expected:metadataFieldExpectation(meta,CLASS_FEATURE_STATE_FIELD),
        value:featureStateAfterDamage(operations,sourceId,activation.state)};
      fields.wildfireFlames={mode:kept.length?"set":"delete",expected:metadataFieldExpectation(meta,"wildfireFlames"),value:kept};
    }
    return {id,fields};
  });
  if (updates.length) operations.push({type:"hp:set",updates});
  const label=feature.name+" · "+action+" · "+target.name;
  requireAppliedEffectsMutation(await runEffectsMutation(operations,{kind:"class-feature",label,sourceId,
    targetIds:[...new Set([sourceId,targetId])],sceneEpoch,metadataPatches,
    sceneMetadataPreconditions:["round","current","order"].filter(field=>turn.state[field]!=null)
      .map(field=>({key:STATE_KEY,field,value:turn.state[field]})),
    history:{kind:"class-feature",label,payload:{featureId,targetId,amount,cue}}}));
  return emitMatchedClassFeatureVisual({featureId,casterId:sourceId,targetIds:[targetId],eventId,lifecycleId:eventId,sceneEpoch,facts:{cue}});
}

// What it does to the creatures selected (uses of the score: a flame that heals or burns), or nothing but its end (no cue).
export async function useFeatureStay({ sourceId, featureId, cue = "", ask } = {}) {
  const score = directionFor(featureId);
  const use = score?.uses?.find((entry) => entry.cue === cue);
  if (!use) throw new Error("Questa capacità non ha questo effetto.");
  const sceneEpoch = currentSceneEpoch();
  const [sourceItem] = await OBR.scene.items.getItems([sourceId]);
  const live = activeFeatureStays(sourceItem), own = live.filter((stay) => stay.featureId === featureId);
  if (!own.length) throw new Error(`${score.name}: scegli prima il punto sulla mappa.`);
  const targetIds = cue ? await visualSelectionIds(sourceId, featureId, Infinity) : [];
  if (cue && !targetIds.length) throw new Error(score.hint || score.placeHint);
  if (featureId===CAUTERIZING_FLAMES && cue) {
    if (targetIds.length!==1) throw new Error("Seleziona una sola creatura.");
    return cauterize(sourceItem,targetIds[0],cue,sceneEpoch,ask);
  }
  if (featureId===SPREAD && cue==="spores" && own[0]?.side) {
    const {resolveCube}=await import("./druidHaloRuntime.js");
    const result=await resolveCube({sourceId,targetIds,expectedCube:own[0].parentId});
    if (result===null) throw new Error("Danni annullati.");
  }
  if (use.ends) {
    let gone = own;
    if (cue) {
      // The flame whoever is selected stands in: the nearest one.
      const [one] = await OBR.scene.items.getItems([targetIds[0]]);
      const far = (stay) => Math.hypot(stay.point.x - one.position.x, stay.point.y - one.position.y);
      gone = [own.reduce((near, stay) => (far(stay) < far(near) ? stay : near))];
    }
    const flames=sourceItem.metadata?.[META_KEY]?.wildfireFlames;
    if (featureId===CAUTERIZING_FLAMES && Array.isArray(flames) && gone.some(s=>flames.includes(s))) {
      await writeFlames(sourceItem,flames.filter(s=>!gone.includes(s)),sceneEpoch,score.name);
      gone=gone.filter(s=>!flames.includes(s));
    }
    if (gone.length) {
      await writeStays(sourceId, live.filter((stay) => !gone.includes(stay)));
      await Promise.all(gone.map((stay) => endStay(sourceId, stay, sceneEpoch)));
    }
  }
  if (!cue) return null;
  const eventId = classFeatureStateOperationId("stay");
  return emitMatchedClassFeatureVisual({ featureId, casterId: sourceId, targetIds, eventId, lifecycleId: eventId, sceneEpoch, facts: { cue } });
}

// The spirit bursts: at the end of the turn it was sent (turnKey: the turn now current; nothing while it is still the same),
// or from the sheet.
export async function burstPlacedFeature(sourceId, { turnKey = null } = {}) {
  const [item] = await OBR.scene.items.getItems([sourceId]);
  const spirit=item?.metadata?.[META_KEY]?.wildSpirit;
  const placed = spirit && !spirit.targets ? spirit : item?.metadata?.[FEATURE_PLACE_META_KEY];
  if (!placed?.instanceId || (turnKey !== null && (!placed.turnKey || placed.turnKey === turnKey))) return false;
  // What lasts (the Fathomless tentacle) is drawn back from the sheet, never as the turn passes.
  if (turnKey !== null && directionFor(placed.featureId)?.lasts) return false;
  const sceneEpoch = currentSceneEpoch();
  if (placed===spirit) {
    if (!await burstWildSpirit(item,placed,sceneEpoch)) return false;
  } else await OBR.scene.items.updateItems([sourceId], (drafts) => { for (const draft of drafts) delete draft.metadata[FEATURE_PLACE_META_KEY]; });
  await emitMatchedClassFeatureVisualEnd({ featureId: placed.featureId, casterId: sourceId, targetIds: [], eventId: `${placed.instanceId}:burst`,
    lifecycleId: placed.instanceId, sceneEpoch, preview: { start: placed.point, destination: placed.point, type: "circle" } });
  return true;
}

async function loadEnabledClassFeatureSource(sourceId, feature) {
  if (!feature) throw classFeatureError("feature-not-found");
  if (!classFeatureRuntimeSupport(feature).ready) {
    throw classFeatureError("feature-not-automated");
  }
  const [sourceItem] = await OBR.scene.items.getItems([sourceId]);
  if (!sourceItem) throw classFeatureError("source-not-found");
  const profile = getInitiativeCard(sourceItem);
  if (!getEnabledClassFeatures(profile).some((entry) => entry.id === feature.id)) {
    throw classFeatureError("feature-not-enabled");
  }
  return { sourceItem, profile };
}

async function applyLayOnHandsResolved({
  feature,
  sourceItem,
  profile,
  targetIds,
  value,
  mode = "heal",
  conditionCount = 0,
  cleanseIds,
} = {}) {
  const normalizedMode = ["disease", "poison", "disease-poison"].includes(
    String(mode || "").trim().toLowerCase()
  )
    ? "disease-poison"
    : "heal";
  const rawValue = Number(value);
  const rawConditions = Number(conditionCount);
  const requestedValue = Number.isInteger(rawValue) && rawValue > 0 ? rawValue : null;
  const requestedConditions = Number.isInteger(rawConditions) && rawConditions > 0
    ? rawConditions
    : null;
  const costAmount = normalizedMode === "disease-poison"
    ? requestedConditions * 5
    : requestedValue;
  if (!Number.isInteger(costAmount) || costAmount <= 0) {
    throw classFeatureError("resource-value-required");
  }

  const resolvedTargetIds = await resolveTargetIds(
    sourceItem.id,
    feature,
    targetIds,
    profile.characterBuild,
  );
  const [targetId] = resolvedTargetIds;
  const cost = (Array.isArray(feature.resourceCosts) ? feature.resourceCosts : [])
    .find((entry) => entry?.variable === true)
    || feature.resourceCosts?.[0];
  if (!cost?.poolId) throw classFeatureError("resource-pool-missing");

  const sceneEpoch = currentSceneEpoch();
  const turnState = await currentTurnState();
  const instanceId = createInstanceId();
  const itemIds = Array.from(new Set([sourceItem.id, targetId]));
  const enabledFeatureIds = getEnabledClassFeatures(profile).map((entry) => entry.id);
  const activationInput = {
    feature,
    characterBuild: profile.characterBuild,
    abilityModifiers: profile.abilityModifiers,
    sourceId: sourceItem.id,
    targetIds: resolvedTargetIds,
    currentRound: turnState.round,
    currentTurnKey: turnState.turnKey,
    instanceId,
    resourceValues: { [cost.poolId]: costAmount },
    enabledFeatureIds,
  };
  const currentItems = await OBR.scene.items.getItems(itemIds);
  const currentById = new Map(currentItems.map((item) => [item.id, item]));
  const currentSourceItem = currentById.get(sourceItem.id);
  const targetItem = currentById.get(targetId);
  if (!currentSourceItem || !targetItem) throw classFeatureError("target-required");
  if (["undead","construct"].includes(paladinTargetType(targetItem)))
    throw new Error("Imposizione delle Mani non ha effetto su non morti e costrutti.");
  if (astralState(currentSourceItem).blocked) throw new Error("Non puoi agire mentre sei incapacitato.");
  const action=classActionTurn(currentSourceItem,turnState.state,feature.id);
  const sourceMeta=currentSourceItem.metadata[META_KEY];
  const preflightActivation = planClassFeatureActivation({
    ...activationInput,
    poolsById: CLASS_FEATURE_RESOURCE_POOL_BY_ID,
    state: currentSourceItem.metadata?.[META_KEY]?.[CLASS_FEATURE_STATE_FIELD],
  });
  if (!preflightActivation.ok) {
    throw classFeatureError(preflightActivation.reason || "invalid-activation", preflightActivation.poolId);
  }
  let hpChange = null;
  // The healing goes through hp:set, as a species trait's: the coordinator ends the automatic Privo di sensi of a PC
  // back above 0 HP, empties its death saves and keeps shared HP (a metadata patch left Privo di sensi on).
  const hpOperations = [];
  if (normalizedMode === "heal") {
    const targetMeta = targetItem.metadata?.[META_KEY] || {};
    const hp = Number(targetMeta.hp);
    const hpMax = Number(targetMeta.hpMax);
    if (!Number.isFinite(hp) || !Number.isFinite(hpMax) || hpMax <= 0) {
      throw classFeatureError("hp-invalid");
    }
    hpChange = calculateQuickHPChange({
      mode: QUICK_HP_MODES.HEAL,
      value: requestedValue,
      hp,
      hpMax,
      tempHp: targetMeta.tempHp,
    });
    if (hpChange.changed) {
      hpOperations.push({
        type: "hp:set",
        updates: [{
          itemId: targetId,
          hp: hpChange.afterHP,
          hpMax: hpChange.hpMax,
          tempHp: hpChange.afterTempHp,
          hpIntent: { mode: QUICK_HP_MODES.HEAL, amount: requestedValue, eventId: instanceId },
          expectedHP: metadataFieldExpectation(targetMeta, "hp"),
          expectedHPMax: metadataFieldExpectation(targetMeta, "hpMax"),
        }],
      });
    }
  }
  const removals=normalizedMode==="disease-poison"?layOnHandsRemovals(targetItem,requestedConditions,cleanseIds):[];
  if (removals.length) hpOperations.push({type:"condition:remove-instances",targetIds:[targetId],removals});
  const metadataPatches=[];
  if (action) metadataPatches.push({id:sourceItem.id,fields:{pcAttackState:{mode:"set",
    expected:metadataFieldExpectation(sourceMeta,"pcAttackState"),value:{...sourceMeta.pcAttackState,version:1,monkTurn:action}}}});
  if (removals.length) metadataPatches.push({id:targetId,fields:{conditions:{mode:"assert",
    expected:metadataFieldExpectation(targetItem.metadata[META_KEY],"conditions")}}});
  const operationId = classFeatureStateOperationId("lay-on-hands");
  const mutation = await runEffectsMutation([{
    type: "class-feature:activate-state",
    operationId,
    ...activationInput,
    pools: classFeatureMutationPools(feature),
  }, ...hpOperations], {
    sceneEpoch,
    metadataPatches,
    ...(action ? {sceneMetadataPreconditions:["round","current"].map(field=>({key:STATE_KEY,field,value:turnState.state[field]}))} : {}),
    kind: "class-feature",
    label: `Capacità: ${feature.name}`,
    targetIds: itemIds,
  });
  const activation = requireClassFeatureStateMutation(mutation, operationId);
  // Nothing healed, nothing shown.
  if (normalizedMode === "disease-poison" || hpChange?.changed) showResolvedFeature(feature.id, sourceItem.id, resolvedTargetIds, instanceId, sceneEpoch);
  await refreshConditionLabels(itemIds);
  return {
    feature,
    instance: activation.instance,
    state: activation.state,
    targetIds: resolvedTargetIds,
    mode: normalizedMode,
    requestedValue: normalizedMode === "heal" ? requestedValue : requestedConditions,
    resourceSpent: costAmount,
    hpChange,
  };
}

export async function applyLayOnHands({
  sourceId,
  featureId = "paladino-imposizione-delle-mani",
  targetIds,
  value,
  mode = "heal",
  conditionCount = 0,
  cleanseIds,
} = {}) {
  const feature = getClassFeatureDefinition(featureId);
  const { sourceItem, profile } = await loadEnabledClassFeatureSource(sourceId, feature);
  return applyLayOnHandsResolved({
    feature,
    sourceItem,
    profile,
    targetIds,
    value,
    mode,
    conditionCount,
    cleanseIds,
  });
}

// Radiant Consumption (speciesTraitCore.js): the reminder at the end of each of the aasimar's turns, on its own pill, with
// the damage worked out from the card. Volo hurts the aasimar too: the GM confirms that damage from the reminder.
function speciesTurnEndReminders(feature, profile, sourceId, instances) {
  const spec = feature?.turnEndDamage;
  if (!spec) return instances;
  const level = totalCharacterLevel(profile?.characterBuild);
  const amount = spec.amount === "pb" ? proficiencyBonusForLevel(level) : level ? Math.ceil(level / 2) : null;
  const text = amount === null ? "danni radiosi" : `${amount} danni radiosi`;
  const [reminder] = normalizeEffectSaveReminders(spec.self
    ? { timing: "turn-end", actor: "target", mode: "manual-damage", damage: { dice: String(amount ?? "?"), type: spec.type },
      label: `${feature.name}: ${text} a te (conferma qui) e a ogni creatura entro 3 m (console PF).` }
    : { timing: "turn-end", actor: "target", mode: "consume",
      label: `${feature.name}: ${text} a ogni creatura entro 3 m (console PF).` });
  return reminder ? instances.map((instance) => (instance.targetId === sourceId ? { ...instance, saveReminder: reminder } : instance)) : instances;
}

// A species trait's option (Fey Gift, speciesTraitCore.js): the raw option, with what the card's choice list leaves out.
function speciesChoiceOption(feature, choiceId) {
  if (!feature?.speciesId || !choiceId) return null;
  return (Array.isArray(feature.choiceOptions) ? feature.choiceOptions : []).find((option) => option?.id === choiceId) || null;
}

// Fey Gift's Passage: the hobgoblin gets the pill too, without being selected.
function speciesChoiceTargetIds(feature, choiceId, sourceId, targetIds) {
  return speciesChoiceOption(feature, choiceId)?.includeSource && !targetIds.includes(sourceId) ? [...targetIds, sourceId] : targetIds;
}

// Fey Gift's Hospitality: the hobgoblin and the creature helped each gain the proficiency bonus + the d6 rolled at
// the table (value) in temporary hit points.
function speciesChoiceTemporaryHp(feature, profile, choiceId, sourceItem, targetIds, value) {
  const spec = speciesChoiceOption(feature, choiceId)?.temporaryHp;
  if (!spec) return [];
  const base = speciesHpTraitAmount(spec.amount, profile);
  if (base === null) throw new Error(`${feature.name}: manca il livello del personaggio sulla scheda.`);
  const faces = Number(String(spec.bonusDie || "").match(/d(\d+)/u)?.[1]) || 0;
  const roll = faces ? Number(value) : 0;
  if (faces && (!Number.isInteger(roll) || roll < 1 || roll > faces)) throw new Error(`${feature.name}: inserisci il ${spec.bonusDie} tirato (1–${faces}).`);
  const amount = base + roll;
  return [...new Set([sourceItem.id, ...targetIds])].map((targetId) => ({ targetId, amount }));
}

function speciesShiftTemporaryHp(feature, profile, sourceItem, value) {
  if (feature?.hpTrait?.kind !== SPECIES_HP_TRAIT_KINDS.SHIFT) return [];
  const plan = planSpeciesHpTrait({
    feature,
    card: profile,
    targetMeta: sourceItem.metadata?.[META_KEY] || {},
    targetName: sourceItem.name,
    value,
  });
  if (!plan.ok) throw new Error(plan.blocker);
  return [{ targetId: sourceItem.id, amount: plan.amount }];
}

// The kind of the HP command of a species trait: an HP event of the combat log (combatLogCore.js).
export const SPECIES_HP_TRAIT_HISTORY_KIND = "hp-species-trait";

// The use of a trait: its pool before and after, for the combat log.
function speciesTraitSpent(feature, profile, beforeState, afterState) {
  const entries = (state) => classFeatureResourceEntries(state, [feature], CLASS_FEATURE_RESOURCE_POOL_BY_ID,
    profile.characterBuild, profile.abilityModifiers);
  const after = entries(afterState);
  return entries(beforeState).map((entry) => {
    const left = after.find((row) => row.pool.id === entry.pool.id)?.current;
    return { poolId: entry.pool.id, name: entry.pool.name, amount: 1, ...(entry.current !== null ? { before: entry.current } : {}),
      ...(left !== null && left !== undefined ? { after: left } : {}) };
  });
}

// A species trait that changes hit points (speciesHpTraitCore.js): Relentless Endurance, Healing Hands, Adrenaline
// Rush, Hungry Jaws, Stone's Endurance and Hadozee Dodge. One command writes the HP through hp:set (death saves,
// Unconscious, shared HP) and spends the trait's use, so one Undo restores both. Stone's Endurance and Hadozee Dodge
// give back the damage just taken, read from the history when nothing changed the HP since (else entered by the GM).
// Shifting gives its temporary hit points with its pill, in activateClassFeature.
async function applySpeciesHpTraitResolved({
  expectedDamage, expectedHitDice, expectedTurn,
  feature,
  sourceItem,
  profile,
  targetIds,
  value = "",
  damage = "",
  hit = true,
  hitDice = "",
  sceneEpoch = null,
} = {}) {
  const originEpoch = Number.isInteger(sceneEpoch) ? sceneEpoch : currentSceneEpoch();
  const spec = feature?.hpTrait;
  if (!spec || spec.kind === SPECIES_HP_TRAIT_KINDS.SHIFT) throw classFeatureError("invalid-activation");
  const resolvedTargetIds = spec.kind === SPECIES_HP_TRAIT_KINDS.HEAL
    ? await resolveTargetIds(sourceItem.id, feature, targetIds, profile.characterBuild)
    : [sourceItem.id];
  const [targetId] = resolvedTargetIds;
  const itemIds = Array.from(new Set([sourceItem.id, targetId]));
  const currentItems = await OBR.scene.items.getItems(itemIds);
  const currentById = new Map(currentItems.map((entry) => [entry.id, entry]));
  const currentSource = currentById.get(sourceItem.id);
  const targetItem = currentById.get(targetId);
  if (!currentSource || !targetItem) throw classFeatureError("target-required");
  const sourceMeta = currentSource.metadata?.[META_KEY] || {};
  const targetMeta = targetItem.metadata?.[META_KEY] || {};
  const healer=feature.featId==="guaritore" && spec.plusTargetHitDice;
  if (healer) {
    if (await OBR.player.getRole()!=="GM" || !getEnabledClassFeatures(getInitiativeCard(currentSource)).some(f=>f.id===feature.id))
      throw new Error("Guaritore non disponibile.");
    if (expectedHitDice!==undefined && expectedHitDice!==speciesTargetHitDice(targetMeta))
      throw new Error("Dadi Vita cambiati. Ricontrolla il bersaglio.");
  }
  if(healer || feature.speciesId && (spec.kind==="heal" || spec.onHit)){
    const reason=speciesActionBlocker(sourceMeta);
    if(reason) throw new Error(reason);
  }
  const review = spec.kind === SPECIES_HP_TRAIT_KINDS.REDUCE
    ? speciesDamageReview(await getHistoryEntries(),targetId,targetMeta) : null;
  const lastDamage=review?.lastDamage;
  if(review){
    if(review.corrected) throw new Error("Riduzione già registrata su questo danno.");
    if(expectedDamage!==undefined && expectedDamage!==review.revision)
      throw new Error("Danno cambiato. Ricontrolla l’anteprima.");
    const blocker=reductionBlocker(targetMeta,lastDamage);
    if(blocker) throw new Error(blocker);
    const range=speciesReductionRange(spec,profile);
    if(range && (Number(value)<range.min || Number(value)>range.max))
      throw new Error("Totale della riduzione fuori intervallo.");
  }
  if (spec.kind === SPECIES_HP_TRAIT_KINDS.REDUCE && !lastDamage && Number(targetMeta.hp) <= 0) {
    throw new Error(`${feature.name}: a 0 PF, senza gli ultimi danni nella cronologia, correggi i PF a mano.`);
  }
  const plan = planSpeciesHpTrait({
    feature,
    card: profile,
    targetMeta,
    targetName: targetItem.name,
    value,
    damage: lastDamage && !lastDamage.needsTotal ? lastDamage.amount : damage,
    lastDamage,
    hit,
    // Lot F5-2 of docs/STUDIO_TALENTI.md: the target's Hit Dice written by the GM (Healer's cure).
    hitDice,
  });
  if (!plan.ok) throw new Error(plan.blocker);
  const turnState = await currentTurnState();
  if (healer && expectedTurn!==undefined && expectedTurn!==turnState.turnKey) throw new Error("Turno cambiato. Ricontrolla la cura.");
  const instanceId = createInstanceId();
  const beforeState = sourceMeta[CLASS_FEATURE_STATE_FIELD];
  const activation = planClassFeatureActivation({
    state: beforeState,
    feature,
    poolsById: CLASS_FEATURE_RESOURCE_POOL_BY_ID,
    characterBuild: profile.characterBuild,
    abilityModifiers: profile.abilityModifiers,
    sourceId: sourceItem.id,
    targetIds: resolvedTargetIds,
    currentRound: turnState.round,
    currentTurnKey: turnState.turnKey,
    instanceId,
    enabledFeatureIds: getEnabledClassFeatures(profile).map((entry) => entry.id),
  });
  if (!activation.ok) {
    throw classFeatureError(activation.reason || "invalid-activation", activation.poolId);
  }
  const sourceName = String(currentSource.name || "Personaggio").trim() || "Personaggio";
  const targetName = String(targetItem.name || "Bersaglio").trim() || "Bersaglio";
  const label = `${sourceName}: ${feature.name}${targetId !== sourceItem.id ? ` → ${targetName}` : ""}`;
  const change = plan.change;
  const hpChanged = !!change?.changed;
  const speciesTrait = {
    featureId: feature.id,
    name: feature.name,
    actor: { id: sourceItem.id, name: sourceName },
    target: { id: targetId, name: targetName },
    detail: plan.detail,
    ...(lastDamage ? { damageFrom:"history",damageEntryId:lastDamage.entryId } : review?{damageFrom:"manual"}:{}),
    spent: speciesTraitSpent(feature, profile, beforeState, activation.state),
  };
  const kind = hpChanged ? SPECIES_HP_TRAIT_HISTORY_KIND : "class-feature";
  const jaws=spec.onHit && monkBonusPlan(currentSource,turnState.state,feature.id);
  if(jaws?.reason) throw new Error(jaws.reason);
  const reaction = classFeatureReactionSpend(feature, currentSource, turnState.state);
  if(review && reaction.alreadyUsed) throw new Error("Reazione già usata in questo round.");
  const mutation = await runEffectsMutation(
    [...(hpChanged ? [{
      type: "hp:set",
      updates: [{
        itemId: targetId,
        hp: change.afterHP,
        hpMax: change.hpMax,
        ...(!healer ? {tempHp:change.afterTempHp} : {}),
        ...(review && targetMeta.tempHpSource?{tempHpSourceId:targetMeta.tempHpSource}:{}),
        hpIntent: { mode: plan.mode, amount: plan.amount, eventId: instanceId },
        expectedHP: metadataFieldExpectation(targetMeta, "hp"),
        expectedHPMax: metadataFieldExpectation(targetMeta, "hpMax"),
      }],
    }] : []), ...reaction.operations],
    {
      kind,
      label,
      targetIds: itemIds,
      sceneEpoch: originEpoch,
      ...(jaws || healer && expectedTurn!==undefined?{sceneMetadataPreconditions:["round","current","order"].map(field=>({key:STATE_KEY,field,value:turnState.state[field]}))}:{}),
      metadataPatches: [{
        id: sourceItem.id,
        fields: {
          ...(healer?{
            initiativeCard:{mode:"assert",expected:metadataFieldExpectation(sourceMeta,"initiativeCard")},
            conditions:{mode:"assert",expected:metadataFieldExpectation(sourceMeta,"conditions")},
            ...(targetId!==sourceItem.id?{hp:{mode:"assert",expected:metadataFieldExpectation(sourceMeta,"hp")}}:{})
          }:{}),
          ...(jaws?{pcAttackState:{mode:"set",expected:metadataFieldExpectation(sourceMeta,"pcAttackState"),
            value:{...sourceMeta.pcAttackState,version:1,monkTurn:jaws.next}}}:{}),
          ...(review?{tempHp:{mode:"assert",expected:metadataFieldExpectation(sourceMeta,"tempHp")},
            conditions:{mode:"assert",expected:metadataFieldExpectation(sourceMeta,"conditions")}}:{}),
          [CLASS_FEATURE_STATE_FIELD]: {
            mode: "set",
            value: activation.state,
            expected: metadataFieldExpectation(sourceMeta, CLASS_FEATURE_STATE_FIELD),
          },
        },
      }, ...(healer && targetId!==sourceItem.id?[{id:targetId,fields:{
        initiativeCard:{mode:"assert",expected:metadataFieldExpectation(targetMeta,"initiativeCard")},
        conditions:{mode:"assert",expected:metadataFieldExpectation(targetMeta,"conditions")}
      }}]:[])],
      history: { kind, label, payload: { speciesTrait } },
    },
  );
  requireAppliedEffectsMutation(mutation);
  if (feature.id===SENTINEL && !mutation.duplicate)
    showResolvedFeature(feature.id,sourceItem.id,[],instanceId,originEpoch);
  await refreshConditionLabels(itemIds);
  return {
    feature,
    state: activation.state,
    targetIds: resolvedTargetIds,
    hpChange: change,
    detail: plan.detail,
    ...(plan.warning ? { warning: plan.warning } : {}),
    ...(lastDamage ? { lastDamage } : {}),
    ...reactionResult(reaction),
  };
}

// A species teleport (speciesTeleportCore.js): the move (token:teleport, the boss's teleport), the trait's use, the
// pills of its season or of the shadar-kai's resistance and Summer's fire damage, in one command: one Undo.
async function applySpeciesTeleportResolved({ feature, sourceItem, profile, targetIds = [], position = null, sceneEpoch = null, expectedTurn } = {}) {
  const originEpoch = Number.isInteger(sceneEpoch) ? sceneEpoch : currentSceneEpoch();
  const selected = [...new Set((Array.isArray(targetIds) ? targetIds : []).map((id) => String(id || "").trim()).filter(Boolean))];
  const items = await OBR.scene.items.getItems([sourceItem.id, ...selected]);
  const byId = new Map(items.map((entry) => [entry.id, entry]));
  const currentSource = byId.get(sourceItem.id);
  if (!currentSource) throw classFeatureError("source-not-found");
  const targets = selected.map((id) => byId.get(id)).filter((entry) => entry?.layer === "CHARACTER" && !entry.attachedTo);
  if (targets.length!==selected.length) throw new Error("Selezione cambiata. Verifica le creature.");
  if (!isCurrentSceneEpoch(originEpoch)) throw new Error("Scena cambiata.");
  profile=getInitiativeCard(currentSource);
  const plan = planSpeciesTeleport({ feature, card: profile, sourceItem: currentSource, targets, position, metaKey: META_KEY,
    defensesFor: (entry) => damageDefensesForItem(entry, META_KEY) });
  if (!plan.ok) throw new Error(plan.blocker);
  const turnState = await currentTurnState();
  if (expectedTurn!==undefined && turnState.turnKey!==expectedTurn) throw new Error("Turno cambiato.");
  const instanceId = createInstanceId();
  const sourceMeta = currentSource.metadata?.[META_KEY] || {};
  const beforeState = sourceMeta[CLASS_FEATURE_STATE_FIELD];
  const monk = monkBonusPlan(currentSource, turnState.state, feature.id);
  if (monk?.reason) throw new Error(monk.reason);
  {
    const [{measureItems},{hasEffectiveCondition},dpi,scale,sceneItems]=await Promise.all([
      import("./distance3d.js"),import("./conditionRulesCore.js"),OBR.scene.grid.getDpi(),OBR.scene.grid.getScale(),OBR.scene.items.getItems()]);
    if (!isCurrentSceneEpoch(originEpoch)) throw new Error("Scena cambiata. Riapri la scheda.");
    if (!getEnabledClassFeatures(profile).some(f=>f.id===feature.id) || astralState(currentSource).blocked
      || hasEffectiveCondition(conditionInstancesForMeta(sourceMeta),"Accecato"))
      throw new Error("Verifica il privilegio e la visibilità dello spazio di arrivo.");
    const spec=feature.id===PSI_TELEPORT?psychicDestination(profile,feature.speciesTeleport.rangeFeet/10):feature.speciesTeleport;
    const meters=spec.rangeFeet*0.3;
    const cells=spellAreaGridCells({value:meters,unit:"m"},scale.parsed);
    if (!currentSource.position || !classFeatureTargetWithinRange(currentSource,{position},cells,dpi))
      throw new Error("Scegli una casella entro "+meters+" m.");
    const destination={...byId.get(plan.subjectId),position};
    if (sceneItems.some(i=>i.id!==plan.subjectId && i.position && i.layer==="CHARACTER" && !i.attachedTo &&
      measureItems(destination,i,{dpi,multiplier:1}).spatial<0.9))
      throw new Error("La destinazione è occupata.");

  }
  const activation = planClassFeatureActivation({
    state: beforeState,
    feature,
    poolsById: CLASS_FEATURE_RESOURCE_POOL_BY_ID,
    characterBuild: profile.characterBuild,
    abilityModifiers: profile.abilityModifiers,
    sourceId: sourceItem.id,
    targetIds: [sourceItem.id],
    currentRound: turnState.round,
    currentTurnKey: turnState.turnKey,
    instanceId,
    enabledFeatureIds: getEnabledClassFeatures(profile).map((entry) => entry.id),
  });
  if (!activation.ok) throw classFeatureError(activation.reason || "invalid-activation", activation.poolId);
  const sourceName = String(currentSource.name || "Personaggio").trim() || "Personaggio";
  const appliedAt = { round: turnState.round, actorId: sourceItem.id, ...(turnState.turnKey ? { turnKey: turnState.turnKey } : {}) };
  const conditionOperations = plan.conditions.map((entry) => ({
    type: "condition:add",
    targetIds: [entry.targetId],
    conditionName: entry.condition,
    instanceIds: { [entry.targetId]: `class-feature:${instanceId}:${entry.targetId}:${entry.condition}` },
    options: {
      sourceId: sourceItem.id,
      sourceName,
      parentEffectId: instanceId,
      type: "class-feature",
      effectId: feature.id,
      displayLabel: entry.label,
      effectDetail: entry.detail,
      manualRemoval: true,
      expiry: entry.expiry
        ? { ...entry.expiry, ...(entry.expiry.actor === "source" ? { actorId: sourceItem.id } : {}) }
        : { mode: "rounds", remaining: entry.rounds },
      ...(entry.mechanics ? { mechanics: entry.mechanics } : {}),
      appliedAt,
    },
  }));
  const damaged = plan.damage.filter((row) => row.change.changed);
  const operations = [
    ...(damaged.length ? [{
      type: "hp:set",
      updates: damaged.map((row) => ({
        itemId: row.item.id,
        hp: row.change.afterHP,
        hpMax: row.change.hpMax,
        tempHp: row.change.afterTempHp,
        hpIntent: { mode: "damage", amount: row.change.requested, eventId: instanceId },
        expectedHP: metadataFieldExpectation(row.item.metadata?.[META_KEY] || {}, "hp"),
        expectedHPMax: metadataFieldExpectation(row.item.metadata?.[META_KEY] || {}, "hpMax"),
      })),
    }] : []),
    ...conditionOperations,
  ];
  const {teleportChallenge}=await import("./rangerNemesis.js");
  const nemesis=await teleportChallenge(OBR,plan.subjectId,instanceId,originEpoch);
  const label = `${sourceName}: ${feature.name}`+(nemesis.blocked?" · teletrasporto fallito":"");
  const itemIds = [...new Set([sourceItem.id, plan.subjectId, ...nemesis.ids, ...targets.map((entry) => entry.id)])];
  const mutation = await runEffectsMutation([...(nemesis.blocked?[]:operations),...nemesis.operations], {
    kind: "class-feature",
    label,
    targetIds: itemIds,
    sceneEpoch: originEpoch,
    ...(turnState.turnKey ? {sceneMetadataPreconditions:["round","current"].map(field=>({key:STATE_KEY,field,value:turnState.state[field]}))} : {}),
    metadataPatches: [{
      id: sourceItem.id,
      fields: {
        initiativeCard:{mode:"assert",expected:metadataFieldExpectation(sourceMeta,"initiativeCard")},
        conditions:{mode:"assert",expected:metadataFieldExpectation(sourceMeta,"conditions")},
        [CLASS_FEATURE_STATE_FIELD]: {
          mode: "set",
          value: activation.state,
          expected: metadataFieldExpectation(sourceMeta, CLASS_FEATURE_STATE_FIELD),
        },
        ...(monk ? {pcAttackState:{mode:"set",expected:metadataFieldExpectation(sourceMeta,"pcAttackState"),
          value:{...sourceMeta.pcAttackState,version:1,monkTurn:monk.next}}} : {}),
      },
    }],
    sideEffects: nemesis.blocked?[]:[{ type: "token:teleport", targetId: plan.subjectId, position: { x: Number(position.x), y: Number(position.y) }, operationId: instanceId,
      // Shadow Step: the portrait fades on frames 23–26 and returns on 39–42.
      // Move only once between the two veils. A shared visibility toggle would
      // cancel the players' films and could reveal a genuinely hidden monk.
      ...(feature.id === PSI_TELEPORT ? { pace: placePace(directionFor(PSI_TELEPORT).pace, undefined) }
        : feature.id === SHADOW_STEP ? { pace: placePace({ move: 32 }, undefined) } : {}) }],
    history: {
      kind: "class-feature",
      label,
      payload: { speciesTrait: { featureId: feature.id, name: feature.name, actor: { id: sourceItem.id, name: sourceName },
        detail: nemesis.blocked?"Nemesi degli Incantatori · teletrasporto fallito.":plan.detail, spent: speciesTraitSpent(feature, profile, beforeState, activation.state) } },
    },
  });
  requireAppliedEffectsMutation(mutation);
  // The committed teleport already owns the token's movement. Only the clip travels here.
  if ((feature.id === PSI_TELEPORT || feature.id === SHADOW_STEP) && !nemesis.blocked && !mutation.duplicate && isCurrentSceneEpoch(originEpoch)) {
    const destination = { x: Number(position.x), y: Number(position.y) };
    void emitMatchedClassFeatureVisual({ featureId: feature.id, casterId: plan.subjectId, targetIds: [], eventId: instanceId,
      lifecycleId: instanceId, sceneEpoch: originEpoch, preview: { start: destination, destination,
        origin: { x: currentSource.position.x, y: currentSource.position.y }, type: "circle" } })
      .catch(error => console.warn("[class-feature] teletrasporto:", error?.message || error));
  }
  await refreshConditionLabels(itemIds);
  if (nemesis.blocked) return {feature,state:activation.state,subjectId:plan.subjectId,season:plan.season,
    rangerReport:"Nemesi degli Incantatori · teletrasporto fallito.",detail:"Teletrasporto fallito.",damage:[]};
  return { feature, state: activation.state, subjectId: plan.subjectId, season: plan.season, detail: plan.detail,
    damage: plan.damage.map((row) => ({ id: row.item.id, before: row.change.hp, after: row.change.afterHP })) };
}

export async function applySpeciesTeleport({ sourceId, featureId, targetIds = [], position = null, sceneEpoch = null, expectedTurn } = {}) {
  const feature = getClassFeatureDefinition(featureId);
  const { sourceItem, profile } = await loadEnabledClassFeatureSource(sourceId, feature);
  return applySpeciesTeleportResolved({ feature, sourceItem, profile, targetIds, position, sceneEpoch, expectedTurn });
}

export async function applySpeciesHpTrait({
  expectedDamage, expectedHitDice, expectedTurn,
  sourceId,
  featureId,
  targetIds,
  value = "",
  damage = "",
  hit = true,
  hitDice = "",
  sceneEpoch = null,
} = {}) {
  const feature = getClassFeatureDefinition(featureId);
  const { sourceItem, profile } = await loadEnabledClassFeatureSource(sourceId, feature);
  return applySpeciesHpTraitResolved({ feature, sourceItem, profile, targetIds, value, damage, hit, hitDice, sceneEpoch, expectedDamage, expectedHitDice, expectedTurn });
}

// The damage a reduction trait would give back now (read from the history), for the card's controls. Reads only.
export async function previewSpeciesHpTrait({ sourceId, featureId } = {}) {
  const feature = getClassFeatureDefinition(featureId);
  if (feature?.hpTrait?.kind !== SPECIES_HP_TRAIT_KINDS.REDUCE) return { lastDamage: null };
  const [sourceItem] = await OBR.scene.items.getItems([sourceId]);
  if(!sourceItem) throw new Error("Personaggio non disponibile.");
  return speciesDamageReview(await getHistoryEntries(),sourceId,sourceItem.metadata?.[META_KEY]);
}

export async function purifyClassFeatureSpell({
  sourceId,
  featureId = "paladino-tocco-purificatore",
  targetIds,
  spellInstanceId = "",
  spellName = "",
} = {}) {
  const feature = getClassFeatureDefinition(featureId);
  const { sourceItem, profile } = await loadEnabledClassFeatureSource(sourceId, feature);
  const resolvedTargetIds = await resolveTargetIds(
    sourceItem.id,
    feature,
    targetIds,
    profile.characterBuild,
  );
  const [targetId] = resolvedTargetIds;
  const requestedInstanceId = String(spellInstanceId || "").trim();
  const requestedName = String(spellName || "").trim().toLocaleLowerCase();

  const sceneEpoch = currentSceneEpoch();
  const turnState = await currentTurnState();
  const instanceId = createInstanceId();
  const activationInput = {
    feature,
    characterBuild: profile.characterBuild,
    abilityModifiers: profile.abilityModifiers,
    sourceId: sourceItem.id,
    targetIds: resolvedTargetIds,
    currentRound: turnState.round,
    currentTurnKey: turnState.turnKey,
    instanceId,
    enabledFeatureIds: getEnabledClassFeatures(profile).map((entry) => entry.id),
  };
  const preflightActivation = planClassFeatureActivation({
    ...activationInput,
    poolsById: CLASS_FEATURE_RESOURCE_POOL_BY_ID,
    state: sourceItem.metadata?.[META_KEY]?.[CLASS_FEATURE_STATE_FIELD],
  });
  if (!preflightActivation.ok) {
    throw classFeatureError(
      preflightActivation.reason || "invalid-activation",
      preflightActivation.poolId,
    );
  }

  if (astralState(sourceItem).blocked) throw new Error("Non puoi agire mentre sei incapacitato.");
  const action=classActionTurn(sourceItem,turnState.state,feature.id);
  const sourceMeta=sourceItem.metadata[META_KEY];
  const operationId = classFeatureStateOperationId("purify-spell");
  const mutation = await runEffectsMutation([{
    type: "class-feature:activate-state",
    operationId,
    ...activationInput,
    pools: classFeatureMutationPools(feature),
  }, {
    type: "spell:remove-requested",
    targetIds: [targetId],
    instanceId: requestedInstanceId,
    name: requestedInstanceId ? "" : requestedName,
  }], {
    sceneEpoch,
    ...(action ? {
      sceneMetadataPreconditions:["round","current"].map(field=>({key:STATE_KEY,field,value:turnState.state[field]})),
      metadataPatches:[{id:sourceId,fields:{pcAttackState:{mode:"set",expected:metadataFieldExpectation(sourceMeta,"pcAttackState"),
        value:{...sourceMeta.pcAttackState,version:1,monkTurn:action}}}}]
    } : {}),
    kind: "spell",
    label: "Tocco Purificatore",
    targetIds: [targetId],
    requireChanges: true,
    sideEffects: [{ type: "static-zone:remove-ended", selectors: [{ all: true }] }],
  });
  const activation = requireClassFeatureStateMutation(mutation, operationId);
  if (!mutation.changedIds?.length) throw classFeatureError("target-spell-required");
  const targetChange = mutation.changes.find((change) => change.id === targetId);
  const remainingIds = new Set((targetChange?.after?.spells || []).map((entry) => entry?.instanceId));
  const spell = (targetChange?.before?.spells || []).find((entry) =>
    entry?.instanceId && !remainingIds.has(entry.instanceId)
  ) || null;
  const finalInstanceId = String(spell?.instanceId || requestedInstanceId).trim();
  const changedIds = Array.from(new Set(mutation.changedIds));
  showResolvedFeature(feature.id, sourceItem.id, resolvedTargetIds, instanceId, sceneEpoch);
  await refreshConditionLabels(changedIds);
  return {
    feature,
    instance: activation.instance,
    state: activation.state,
    targetIds: resolvedTargetIds,
    spell,
    spellInstanceId: finalInstanceId,
    changedIds,
  };
}

function conditionInstancesForMeta(meta) {
  return getConditionInstances(meta?.conditions || {});
}

function inspirationDieFaces(die) {
  const match = String(die || "").match(/d(\d+)/iu);
  const faces = Number(match?.[1]);
  return Number.isInteger(faces) && faces > 0 ? faces : null;
}

export function prepareUnsettlingWordsFeatureActivation({
  feature,
  characterBuild = [],
  value,
} = {}) {
  const pool = CLASS_FEATURE_RESOURCE_POOL_BY_ID.get(BARDIC_INSPIRATION_POOL_ID);
  const die = resolveClassFeatureResourceDie(pool, characterBuild);
  const faces = inspirationDieFaces(die);
  const normalizedValue = Number(value);
  if (!faces
    || !Number.isInteger(normalizedValue)
    || normalizedValue < 1
    || normalizedValue > faces) {
    throw classFeatureError("invalid-inspiration-die-value");
  }
  const basePlan = feature?.effectPlan && typeof feature.effectPlan === "object"
    ? feature.effectPlan
    : {};
  const detail = `Il bersaglio sottrae ${normalizedValue} al prossimo tiro salvezza prima dell'inizio del prossimo turno del Bardo. Il tiro e la sua riuscita restano manuali.`;
  return {
    choiceId: `value-${normalizedValue}`,
    value: normalizedValue,
    die,
    feature: {
      ...feature,
      effectPlan: {
        ...basePlan,
        conditionName: `Parole Inquietanti −${normalizedValue}`,
        detail,
        targetEffect: {
          ...(basePlan.targetEffect && typeof basePlan.targetEffect === "object"
            ? basePlan.targetEffect
            : {}),
          conditionName: `Parole Inquietanti −${normalizedValue}`,
          effectKind: "debuff",
          detail,
        },
      },
    },
  };
}

export function prepareDailyOrSlotFeatureActivation({
  feature,
  mode,
  slotConfirmed = false,
  modeRequiredReason = "daily-or-slot-mode-required",
  slotConfirmationRequiredReason = "slot-confirmation-required",
} = {}) {
  const normalizedMode = String(mode || "").trim().toLowerCase();
  if (normalizedMode !== "daily" && normalizedMode !== "slot") {
    throw classFeatureError(modeRequiredReason);
  }
  if (normalizedMode === "slot" && slotConfirmed !== true) {
    throw classFeatureError(slotConfirmationRequiredReason);
  }
  return {
    choiceId: normalizedMode,
    mode: normalizedMode,
    feature: {
      ...feature,
      resourceCosts: normalizedMode === "slot"
        ? []
        : Array.isArray(feature?.resourceCosts) ? [...feature.resourceCosts] : [],
    },
  };
}

// Trasformazioni, lotto W2a (docs/PIANO_TRASFORMAZIONI.md): the form chosen in the attack console goes on the pill, in
// mechanics.transformation.form, checked against the limits of its source (the druid's level and circle). The pill's
// label names it and its detail sums it up. Without a form (the character sheet) the pill stays as it was.
// Lotto W6: Wild Shape lasts half the druid level in hours (PHB 2014, p. 67), 600 rounds each, as the other effects of an
// hour; the pill ends with the rounds, through the usual expiry. The same from the console (with a form) and from the
// character sheet (without one). The feature as it was when the level gives no hour.
export function transformationFeatureWithDuration(feature, characterBuild = []) {
  const template = transformationTemplateOf(feature);
  if (!template) return feature;
  const druidLevel = transformationContextForCharacter(characterBuild, template.kind).druidLevel || 0;
  const hours = Math.floor(druidLevel / 2);
  return hours > 0 ? { ...feature, duration: { ...(feature.duration || {}), rounds: hours * 600 } } : feature;
}

export function prepareTransformationFeatureActivation({ feature, form, characterBuild = [], portrait = null } = {}) {
  const template = transformationTemplateOf(feature);
  const clean = sanitizeTransformationForm(form);
  if (!template || !clean) throw new Error("Scegli una forma valida prima di attivare la capacità.");
  const check = transformationFormAllowed(clean, transformationContextForCharacter(characterBuild, template.kind));
  if (!check.allowed) throw new Error(`Forma non ammessa: ${check.reasons.join(" ")}`);
  const plan = feature.effectPlan || {};
  const label = String(plan.conditionName || feature.name || "Forma").trim();
  // Lots W3b (G27) and W4a: the form's damage defenses and speeds on the pill, with the form (transformationPillParts).
  const parts = transformationPillParts({ template, form: clean, label, portrait,
    detail: "Il druido prende i PF della forma; i suoi tornano alla fine, e a 0 PF della forma con il danno in eccesso." });
  return {
    feature: {
      ...transformationFeatureWithDuration(feature, characterBuild),
      effectPlan: {
        ...plan,
        displayLabel: parts.displayLabel,
        detail: parts.detail,
        mechanics: {
          ...(plan.mechanics || {}),
          ...parts.mechanics,
        },
      },
    },
  };
}

export function prepareUniversalSpeechFeatureActivation({feature,daily,slots,slotLevel,slotPact=false,mode}={}) {
  if (daily && slotLevel==null && !slotPact && mode!=="slot") return {feature,choiceId:"daily"};
  const cost=creationSlots(slots,1).find(s=>s.slotLevel===slotLevel && s.slotPact===slotPact);
  if (daily || !cost || mode==="daily") throw new Error("Controlla l’uso gratuito o scegli uno slot disponibile.");
  return {feature:{...feature,resourceCosts:[{poolId:cost.value,amount:1}]},choiceId:"slot"};
}

export function prepareTurnCreaturesFeatureActivation({
  feature,
  mode,
  modeRequiredReason = "turn-creatures-mode-required",
} = {}) {
  const normalizedMode = String(mode || "").trim().toLowerCase();
  if (normalizedMode !== "failed-targets" && normalizedMode !== "no-targets") {
    throw classFeatureError(modeRequiredReason);
  }
  if (normalizedMode === "failed-targets") {
    return {
      choiceId: normalizedMode,
      mode: normalizedMode,
      feature,
    };
  }
  return {
    choiceId: normalizedMode,
    mode: normalizedMode,
    feature: {
      ...feature,
      targeting: {
        mode: "self",
        maxTargets: 1,
        excludeSource: false,
      },
      trackingMode: "instant",
      effectPlan: { kind: "none" },
    },
  };
}

export function prepareTurnUndeadFeatureActivation({
  feature,
  mode,
} = {}) {
  return prepareTurnCreaturesFeatureActivation({
    feature,
    mode,
    modeRequiredReason: "turn-undead-mode-required",
  });
}

function eloquenceInfallibleEnabled(profile) {
  const build = Array.isArray(profile?.characterBuild)
    ? profile.characterBuild
    : [];
  const bardo = build.find((entry) => (
    String(entry?.classId || "").trim() === "bardo"
    && String(entry?.subclassId || "").trim() === ELOQUENCE_SUBCLASS_ID
    && Number(entry?.level) >= 6
  ));
  if (!bardo) return false;
  return getEnabledClassFeatures(profile)
    .some((entry) => entry.id === ELOQUENCE_INFALLIBLE_FEATURE_ID);
}

function featureWithEloquenceInfallibleReminder(feature, profile) {
  if (![
    BARDIC_INSPIRATION_FEATURE_ID,
    "bardo-collegio-dell-eloquenza-ispirazione-contagiosa",
  ].includes(String(feature?.id || "").trim())) {
    return feature;
  }
  const enabled=getEnabledClassFeatures(profile);
  const magic=enabled.some(f=>f.id===MAGICAL_INSPIRATION);
  const valor=feature.id===BARDIC_INSPIRATION_FEATURE_ID && enabled.some(f=>f.id===COMBAT_INSPIRATION);
  const keep=eloquenceInfallibleEnabled(profile);
  const mote=enabled.some(f=>f.id===MOTE);
  if (!magic && !valor && !keep && !mote) return feature;
  // The condition detail is limited to 240 characters, including optional uses.
  const detail=["Dopo il d20 e prima dell’esito di prova, attacco o TS.",
    keep && "Se il tiro fallisce conserva il dado.",
    valor && "Anche sui danni di un’arma o, con reazione, sulla CA contro un attacco.",
    mote && "Granello facoltativo · prova, ritira e scegli. Attacco, tuono. TS, PF temporanei.",
    magic && magicDieNote].filter(Boolean).join(" ");
  return {...feature,effectPlan:{...feature.effectPlan,detail}};
}

async function preflightBardicInspirationTarget(feature, targetIds, characterBuild = []) {
  const maximum = Number(feature?.stacking?.sameEffectMaxInstancesPerTarget);
  if (!Number.isInteger(maximum) || maximum < 1) return;
  const projection = classFeatureEffectProjection(feature, "", characterBuild);
  const effectId = String(projection.conditionEffectId || feature?.id || "").trim();
  if (!effectId) return;
  const targets = await OBR.scene.items.getItems(targetIds);
  const alreadyInspired = targets.some((target) =>
    getConditionInstances(target?.metadata?.[META_KEY]?.conditions || {})
      .filter((instance) => (
        instance?.active !== false
        && String(instance?.effectId || "").trim() === effectId
      )).length >= maximum
  );
  if (alreadyInspired) throw classFeatureError("target-effect-already-active");
}

function isClassFeatureConditionType(value) {
  return value === "class-feature" || value === "class-feature-area";
}

function setConditionInstances(meta, instances) {
  const next = Array.isArray(instances) ? instances.filter(Boolean) : [];
  if (next.length) {
    meta.conditions = {
      version: CONDITION_SCHEMA_VERSION,
      instances: next,
    };
  } else {
    delete meta.conditions;
  }
}

function appendConditionInstances(meta, additions = []) {
  const current = conditionInstancesForMeta(meta);
  const byId = new Map(current.map((entry) => [String(entry.id || ""), entry]));
  for (const addition of additions) {
    if (!addition?.id) continue;
    byId.set(String(addition.id), addition);
  }
  setConditionInstances(meta, [...byId.values()]);
}

function removeClassFeatureParent(meta, parentId) {
  const wanted = String(parentId || "").trim();
  if (!wanted) return false;
  const current = conditionInstancesForMeta(meta);
  const next = current.filter((entry) => !(
    isClassFeatureConditionType(String(entry?.type || ""))
    && String(entry?.parentEffectId || "") === wanted
  ));
  if (next.length === current.length) return false;
  setConditionInstances(meta, next);
  return true;
}

function applyBerserkerFrenzyExhaustion(meta, sourceId, frenzyInstanceId) {
  const instanceId = String(frenzyInstanceId || "").trim();
  const targetId = String(sourceId || "").trim();
  if (!instanceId || !targetId) return false;
  const conditionId = `class-feature:${instanceId}:indebolimento`;
  const current = conditionInstancesForMeta(meta);
  if (current.some((entry) => String(entry?.id || "") === conditionId)) return false;
  setConditionInstances(meta, [
    ...current,
    {
      id: conditionId,
      condition: EXHAUSTION_CONDITION,
      active: true,
      level: 1,
      targetId,
      expiry: { mode: "manual" },
      type: "class-feature-exhaustion",
      sourceId: targetId,
      parentFeatureId: BERSERKER_FRENZY_FEATURE_ID,
      exhaustionContribution: true,
      createdAt: Date.now(),
    },
  ]);
  return true;
}

async function terminateConcentrationForClassFeature(sourceId, feature) {
  if (!classFeatureBreaksConcentration(feature)) return [];
  const label = `Concentrazione terminata: ${feature.name}`;
  const mutation = await runEffectsMutation([{
    type: "concentration:break",
    casterIds: [sourceId],
  }], {
    kind: "concentration",
    label,
    targetIds: [sourceId],
    sideEffects: [{
      type: "static-zone:remove-ended",
      selectors: [{ casterId: sourceId }],
    }],
  });
  requireAppliedEffectsMutation(mutation);
  const changedIds = Array.isArray(mutation?.changedIds)
    ? mutation.changedIds
    : [];
  if (!changedIds.length) return [];
  await refreshConditionLabels(changedIds);
  return changedIds;
}

export function getClassFeatureState(item) {
  return normalizeClassFeatureState(
    item?.metadata?.[META_KEY]?.[CLASS_FEATURE_STATE_FIELD]
  );
}

function sorceryTurnCost(item,state) {
  const meta=item.metadata?.[META_KEY] || {};
  if (astralState(item).blocked) throw new Error("Sei incapacitato.");
  const bonus=monkBonusPlan(item,state,"stregone-fonte-di-magia");
  if (bonus?.reason) throw new Error(bonus.reason);
  const fields=Object.fromEntries(["initiativeCard","conditions","hp",CLASS_FEATURE_STATE_FIELD].map(field=>
    [field,{mode:"assert",expected:metadataFieldExpectation(meta,field)}]));
  if (bonus) fields.pcAttackState={mode:"set",expected:metadataFieldExpectation(meta,"pcAttackState"),
    value:{...meta.pcAttackState,version:1,monkTurn:bonus.next}};
  return {metadataPatches:[{id:item.id,fields}],
    sceneMetadataPreconditions:["round","current","order"].filter(field=>state[field]!==undefined)
      .map(field=>({key:STATE_KEY,field,value:state[field]}))};
}

async function createSorcerySlot({ sourceId, feature, slotLevel } = {}) {
  const { sourceItem, profile } = await loadEnabledClassFeatureSource(sourceId, feature);
  const level = Number(slotLevel);
  const costAmount = classFeatureSpellSlotCreationCost(feature, level);
  if (!costAmount) throw classFeatureError("spell-slot-level-invalid");
  const poolId = feature.resourceCosts?.[0]?.poolId;
  if (!poolId) throw classFeatureError("resource-pool-missing");
  const turnState = await currentTurnState();
  const instanceId = createInstanceId();
  // The slot inventory already tracks creation, spending and expiry at the long rest.
  const operationId = classFeatureStateOperationId("create-spell-slot");
  const mutation = await runEffectsMutation([{
    type: "class-feature:activate-state",
    operationId,
    sourceId: sourceItem.id,
    feature,
    pools: classFeatureMutationPools(feature),
    characterBuild: profile.characterBuild,
    abilityModifiers: profile.abilityModifiers,
    targetIds: [sourceItem.id],
    currentRound: turnState.round,
    currentTurnKey: turnState.turnKey,
    instanceId,
    choiceId: `slot-${level}`,
    resourceValues: { [poolId]: costAmount },
    enabledFeatureIds: getEnabledClassFeatures(profile).map((entry) => entry.id),
  },
  // The created slot joins the inventory, even above the maximum, until it is spent or the long rest.
  ...(getClassFeatureResourcePool(spellSlotPoolId(level)) ? [{
    type: "class-feature:adjust-resource",
    operationId: classFeatureStateOperationId("create-spell-slot-inventory"),
    sourceId: sourceItem.id,
    pool: getClassFeatureResourcePool(spellSlotPoolId(level)),
    characterBuild: profile.characterBuild,
    abilityModifiers: profile.abilityModifiers,
    adjustment: { delta: 1, allowAboveMaximum: true },
  }] : [])], {
    kind: "class-feature",
    ...sorceryTurnCost(sourceItem,turnState.state),
    label: `Slot temporaneo di livello ${level}`,
    targetIds: [sourceItem.id],
  });
  const activation = requireClassFeatureStateMutation(mutation, operationId);
  return {
    feature,
    instance: activation.instance,
    state: activation.state,
    slotLevel: level,
    resourceSpent: costAmount,
  };
}

export async function createClassFeatureSpellSlot({
  sourceId,
  featureId = "stregone-fonte-di-magia",
  slotLevel,
} = {}) {
  const feature = getClassFeatureDefinition(featureId);
  return createSorcerySlot({ sourceId, feature, slotLevel });
}

export async function convertClassFeatureSpellSlot({
  sourceId,
  featureId = "stregone-fonte-di-magia",
  slotLevel,
  slotPact,
} = {}) {
  const feature = getClassFeatureDefinition(featureId);
  const { sourceItem, profile } = await loadEnabledClassFeatureSource(sourceId, feature);
  const level = Number(slotLevel);
  if (!Number.isInteger(level) || level < 1 || level > 9) {
    throw classFeatureError("spell-slot-level-invalid");
  }
  const poolId = feature.resourceCosts?.[0]?.poolId;
  const pool = getClassFeatureResourcePool(poolId);
  if (!pool) throw classFeatureError("resource-pool-missing", poolId);
  // Only older callers omit the source. Never switch an explicit choice after a stale read.
  const resources=getClassFeatureState(sourceItem).resources;
  const slot=spellSlotStatus(profile.characterBuild,resources).find(row=>row.level===level &&
    row.current>0 && (slotPact===undefined || row.pact===slotPact));
  if (!slot) throw classFeatureError("spell-slot-unavailable");
  const {maximum}=resolveClassFeatureResourceMaximum(pool,profile.characterBuild,profile.abilityModifiers);
  const gain=Math.min(level,maximum-(resources[poolId]?.current ?? maximum));
  if (!(gain>0)) throw new Error("Punti stregoneria già al massimo.");
  const turnState=await currentTurnState();
  const operationId = classFeatureStateOperationId("convert-spell-slot");
  const mutation = await runEffectsMutation([{
    type: "class-feature:adjust-resource",
    operationId,
    sourceId: sourceItem.id,
    pool,
    characterBuild: profile.characterBuild,
    abilityModifiers: profile.abilityModifiers,
    adjustment: { delta: gain },
  }, {
    type: "class-feature:adjust-resource",
    operationId: classFeatureStateOperationId("convert-spell-slot-inventory"),
    sourceId: sourceItem.id,
    pool: getClassFeatureResourcePool(slot.poolId),
    characterBuild: profile.characterBuild,
    abilityModifiers: profile.abilityModifiers,
    adjustment: { delta: -1 },requireAvailable:true,
  }], {
    kind: "class-feature",
    ...sorceryTurnCost(sourceItem,turnState.state),
    label: `Slot di livello ${level} convertito in punti stregoneria`,
    targetIds: [sourceItem.id],
  });
  const result = requireClassFeatureStateMutation(mutation, operationId);
  return {
    feature,
    ...result,
    slotLevel: level,
    pointsRecovered: gain,
  };
}

// Trasformazioni, lotto W6 (docs/PIANO_TRASFORMAZIONI.md): Combat Wild Shape's healing (PHB 2014, p. 69). In a form, a
// bonus action and a spell slot give back 1d8 hit points per level of the slot, rolled at the table: the form's hit points
// (meta.hp, lotto W5), as a heal through the coordinator, and the slot out of the inventory in the same command, so one
// Undo gives both back.
async function healWildShapeWithSlot({ feature, sourceItem, profile, slotLevel, slotPact, value } = {}) {
  const level = Number(slotLevel);
  if (!Number.isInteger(level) || level < 1 || level > 9) throw classFeatureError("spell-slot-level-invalid");
  const amount = Number(value);
  if (!Number.isInteger(amount) || amount < level || amount > level * 8) {
    throw new Error(`Scrivi il risultato dei ${level}d8: da ${level} a ${level * 8}.`);
  }
  const meta = sourceItem.metadata?.[META_KEY] || {};
  if (!wildForm(transformationHpPill(meta.conditions)?.effectId)) {
    throw new Error("Serve una Forma Selvatica scelta dalla console: la cura va sui PF della forma.");
  }
  const slots = spellSlotStatus(profile.characterBuild, getClassFeatureState(sourceItem).resources)
    .filter((row) => row.level === level && row.current > 0);
  const slot=slots.find(row=>!!row.pact===slotPact);
  if (!slot) throw classFeatureError("spell-slot-unavailable");
  const turn=await currentTurnState();
  const bonus=monkBonusPlan(sourceItem,turn.state,feature.id);
  if (bonus?.reason) throw new Error(bonus.reason);
  if (astralState(sourceItem).blocked) throw new Error("Non puoi agire mentre sei incapacitato.");
  const change = calculateQuickHPChange({ mode: QUICK_HP_MODES.HEAL, value: amount, hp: meta.hp, hpMax: meta.hpMax,
    tempHp: meta.tempHp });
  const operationId = classFeatureStateOperationId("wild-shape-slot-heal");
  const healed = Math.max(0, change.afterHP - change.hp);
  const mutation = await runEffectsMutation([{
    type: "class-feature:adjust-resource",
    operationId,
    sourceId: sourceItem.id,
    pool: getClassFeatureResourcePool(slot.poolId),
    characterBuild: profile.characterBuild,
    abilityModifiers: profile.abilityModifiers,
    adjustment: { delta: -1 },
  }, {
    type: "hp:set",
    updates: [{
      itemId: sourceItem.id,
      hp: change.afterHP,
      hpMax: change.hpMax,
      hpIntent: { mode: "heal", amount, eventId: operationId },
      expectedHP: metadataFieldExpectation(meta, "hp"),
      expectedHPMax: metadataFieldExpectation(meta, "hpMax"),
    }],
  }], {
    kind: "class-feature",
    label: `${feature.name}: +${healed} PF, slot di ${slot.level}°${slot.pact ? " del Patto" : ""}`,
    ...(bonus ? {sceneMetadataPreconditions:["round","current","order"].map(field=>({key:STATE_KEY,field,value:turn.state[field]}))} : {}),
    metadataPatches:[{id:sourceItem.id,fields:{
      conditions:{mode:"assert",expected:metadataFieldExpectation(meta,"conditions")},
      initiativeCard:{mode:"assert",expected:metadataFieldExpectation(meta,"initiativeCard")},
      ...(bonus?{pcAttackState:{mode:"set",expected:metadataFieldExpectation(meta,"pcAttackState"),
        value:{...meta.pcAttackState,version:1,monkTurn:bonus.next}}}:{}),
    }}],
    targetIds: [sourceItem.id],
  });
  const result = requireClassFeatureStateMutation(mutation, operationId);
  if (healed) showResolvedFeature(feature.id, sourceItem.id, [sourceItem.id], operationId, currentSceneEpoch());
  return { feature, ...result, slotLevel: slot.level, healed };
}

export async function applyEldritchMaster(sourceId) {
  const feature = getClassFeatureDefinition(MASTER);
  const { sourceItem, profile } = await loadEnabledClassFeatureSource(sourceId, feature);
  const operationId = classFeatureStateOperationId("eldritch-master");
  const operations = eldritchMasterOperations(feature, profile, getClassFeatureState(sourceItem).resources,
    CLASS_FEATURE_RESOURCE_POOL_BY_ID, sourceItem.id, operationId);
  if (!operations.length) throw new Error("Nessuno slot del Patto da recuperare.");
  const mutation = await runEffectsMutation(operations, {
    kind: "class-feature", label: "Maestro dell'Occulto · Recupero degli slot del Patto", targetIds: [sourceItem.id],
  });
  return { feature, ...requireClassFeatureStateMutation(mutation, operationId) };
}

export async function applySorcerousRestoration({
  sourceId,
  featureId = "stregone-ripristino-stregonesco",
} = {}) {
  const feature = getClassFeatureDefinition(featureId);
  const { sourceItem, profile } = await loadEnabledClassFeatureSource(sourceId, feature);
  const pool = getClassFeatureResourcePool("stregone-punti-stregoneria");
  if (!pool) throw classFeatureError("resource-pool-missing", "stregone-punti-stregoneria");
  const operationId = classFeatureStateOperationId("sorcerous-restoration");
  const mutation = await runEffectsMutation([{
    type: "class-feature:special-refresh",
    operationId,
    sourceId: sourceItem.id,
    pool,
    characterBuild: profile.characterBuild,
    abilityModifiers: profile.abilityModifiers,
    event: "riposo_breve",
  }], {
    kind: "class-feature",
    label: "Ripristino Stregonesco: +4 punti",
    targetIds: [sourceItem.id],
  });
  const result = requireClassFeatureStateMutation(mutation, operationId);
  return { feature, ...result };
}

export async function restoreWildMagicTidesOfChaos(sourceId) {
  return adjustClassFeatureResource(
    sourceId,
    "stregone-magia-selvaggia-onde-di-caos-usi",
    { delta: 1 },
  );
}

export function prepareSpellThiefFeatureActivation({
  feature,
  spellId = "",
  spellName = "",
  mode = "",
  spellLevelConfirmed = false,
} = {}) {
  const normalizedMode = String(mode || "").trim().toLowerCase();
  if (normalizedMode !== "deny" && normalizedMode !== "steal") {
    throw classFeatureError("spell-mode-required");
  }
  const spell = getSpellDefinition(spellId || spellName);
  if (!spell) throw classFeatureError("spell-required");
  if (normalizedMode === "steal" && Number(spell.level) < 1) {
    throw classFeatureError("spell-cantrip-invalid");
  }
  if (normalizedMode === "steal" && spellLevelConfirmed !== true) {
    throw classFeatureError("spell-level-confirmation-required");
  }
  const spellLabel = spell.catalogLabel || spell.displayName || spell.name || spell.id;
  return {
    choiceId: spell.id,
    mode: normalizedMode,
    spell,
    feature: {
      ...feature,
      trackingMode: normalizedMode === "steal" ? "active" : "instant",
      effectPlan: normalizedMode === "steal"
        ? {
          kind: "condition",
          conditionName: `Incantesimo rubato: ${spellLabel}`,
          detail: `Il Ladro ha rubato ${spellLabel} per 8 ore. Il Ladro può lanciarlo con i propri slot. Il lanciatore originale deve attendere la fine del furto.`,
        }
        : { kind: "none" },
    },
  };
}

export async function useStormOmen(sourceId,targetId,choice) {
  const sceneEpoch=currentSceneEpoch();
  const [{creatureCanReact},items,{state}]=await Promise.all([
    import("./reactionCandidatesCore.js"),OBR.scene.items.getItems([...new Set([sourceId,targetId])]),currentTurnState()]);
  const source=items.find(i=>i.id===sourceId),target=items.find(i=>i.id===targetId);
  const meta=source?.metadata?.[META_KEY] || {};
  if (!runeActive(meta,STORM) || !getEnabledClassFeatures(meta.initiativeCard).some(f=>f.id===STORM))
    throw new Error("Serve lo Stato Profetico.");
  if (!["vantaggio","svantaggio"].includes(choice) || !target || target.layer!=="CHARACTER" || target.attachedTo)
    throw new Error("Seleziona la creatura che sta tirando.");
  const [dpi,scale]=await Promise.all([OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);
  const distance=targetId===sourceId ? 0 : reactionDistanceFunction({dpi,scale})(source,target);
  if (!Number.isFinite(distance) || distance>18) throw new Error("Serve un bersaglio entro 18 m.");
  const spend=planReactionSpend({casterId:sourceId,casterName:source.name,conditions:meta.conditions,initiativeState:state});
  if (!creatureCanReact(source) || !spend.applies || spend.alreadyUsed)
    throw new Error(spend.message || "Serve una reazione disponibile.");
  const label="Runa delle Tempeste · "+choice+" per "+(target.name || "il bersaglio");
  requireAppliedEffectsMutation(await runEffectsMutation(spend.operations,{
    kind:"class-feature",label,targetIds:[sourceId,targetId],sceneEpoch,
    sceneMetadataPreconditions:["round","current"].map(field=>({key:STATE_KEY,field,value:state[field]}))}));
  if (isCurrentSceneEpoch(sceneEpoch)) void emitMatchedClassFeatureVisual({featureId:STORM,casterId:sourceId,targetIds:[targetId],
    eventId:createInstanceId(),facts:{cue:"roll"}}).catch(error=>console.warn("[rune] presagio",error));
}

export async function finishSamuraiTurn(sourceId,expectedMarker,expectedTurn) {
  const sceneEpoch=currentSceneEpoch();
  const [[actor],turn]=await Promise.all([OBR.scene.items.getItems([sourceId]),currentTurnState()]);
  const {operations,metadataPatches,sceneMetadataPreconditions}=closeSamuraiTurn(actor,turn.state,expectedMarker,expectedTurn);
  requireAppliedEffectsMutation(await runEffectsMutation(operations,{
    kind:"class-feature",label:"Concluso turno extra del Samurai",targetIds:[sourceId],metadataPatches,sceneMetadataPreconditions,sceneEpoch}));
}

export async function syncRangerCompanion(sourceId,sceneEpoch=currentSceneEpoch(),animalEdit=null) {
  if (await OBR.player.getRole()!=="GM" || !isCurrentSceneEpoch(sceneEpoch)) return false;
  const items=await OBR.scene.items.getItems();
  const ranger=items.find(i=>i.id===sourceId);
  if (!ranger || !isCurrentSceneEpoch(sceneEpoch)) return false;
  const sourceMeta=ranger.metadata[META_KEY];
  if (!sourceMeta?.initiativeCard) return false;
  const saved=sourceMeta.rangerCompanion;
  const instances=getClassFeatureState(ranger).instances;
  const active=instances.find(i=>i.featureId===RANGER_COMPANION);
  const primal=instances.find(i=>i.featureId===PRIMAL_BEAST);
  const profile=getInitiativeCard(ranger);
  const enabled=new Set(getEnabledClassFeatures(profile).map(f=>f.id));
  const ua=instances.find(i=>i.featureId===ANIMAL);
  if (ua || animalEdit) {
    if (!ua || ua.sourceId!==sourceId || (animalEdit && animalEdit.instanceId!==ua.instanceId))
      throw new Error("Legame UA cambiato.");
    if (!enabled.has(ANIMAL) || !enabled.has(BOND_UA)) {
      await deactivateClassFeature(sourceId,ua.instanceId,{automatic:true,sceneEpoch});
      return true;
    }
    const pet=items.find(i=>i.id===ua.targetIds?.[0]),data=pet?.metadata?.[META_KEY];
    const pill=animalLink(data);
    if (!pill || pill.sourceId!==sourceId || pill.parentEffectId!==ua.instanceId) {
      if (animalEdit) throw new Error("Verifica il token della bestia.");
      return false;
    }
    const config=animalEdit?.config || pill.mechanics?.uaBeast?.config;
    if (!config) return false;
    const updated=structuredClone(pill);
    linkAnimal(updated,profile,getEnabledClassFeatures(profile),data,config,pill);
    if (JSON.stringify(pill.mechanics)===JSON.stringify(updated.mechanics) && pill.effectDetail===updated.effectDetail) return false;
    const guard=(item,fields)=>({id:item.id,fields:Object.fromEntries(fields.map(field=>
      [field,{mode:"assert",expected:metadataFieldExpectation(item.metadata[META_KEY],field)}]))});
    const conditions=(data.conditions.instances ?? data.conditions).map(c=>c.id===pill.id?updated:c);
    requireAppliedEffectsMutation(await runEffectsMutation([
      {type:"condition:set-instances",instancesByTarget:{[pet.id]:conditions}},
    ],{sceneEpoch,kind:"class-feature",sourceId,label:"Aggiorna il compagno UA",targetIds:[sourceId,pet.id],
      metadataPatches:[guard(ranger,["initiativeCard",CLASS_FEATURE_STATE_FIELD]),
        guard(pet,["conditions","hpMax","initiativeCard","creatureType"])]}));
    if (isCurrentSceneEpoch(sceneEpoch)) await refreshConditionLabels([pet.id]);
    return true;
  }
  if (primal || saved?.form && !active && enabled.has(PRIMAL_BEAST)) {
    const {syncPrimal,dismissPrimal,restorePrimal}=await import("./rangerPrimalSummon.js");
    const {primalDead}=await import("./rangerPrimalDeath.js");
    if (!enabled.has(PRIMAL_BEAST) || saved===null || primalDead(sourceMeta)) {
      if (!primal || primal.sourceId!==sourceId) return false;
      await dismissPrimal(ranger,primal,sceneEpoch,true);
      return true;
    }
    let beast=items.find(i=>i.id===primal?.targetIds?.[0]);
    if (primal && beast && primal.sourceId===sourceId) {
      if (saved?.key && primal.instanceId!==saved.key) {
        await dismissPrimal(ranger,primal,sceneEpoch,true,saved);
        if (isCurrentSceneEpoch(sceneEpoch)) await syncRangerCompanion(sourceId,sceneEpoch);
        return true;
      }
      return syncPrimal(ranger,beast,primal,profile,enabled,sceneEpoch);
    }
    beast=rememberedBeast(items,ranger);
    if (!beast || !saved?.form || !await restorePrimal(ranger,beast,primal,profile,sceneEpoch)) return false;
    if (isCurrentSceneEpoch(sceneEpoch)) await syncRangerCompanion(sourceId,sceneEpoch);
    return true;
  }
  if (!enabled.has(RANGER_COMPANION) || saved===null) {
    if (!active) return false;
    await deactivateClassFeature(sourceId,active.instanceId,{automatic:true,sceneEpoch});
    return true;
  }
  const beast=items.find(i=>i.id===active?.targetIds?.[0]);
  if (!active || !beast || active.sourceId!==sourceId) {
    const target=rememberedBeast(items,ranger);
    if (!target) return false;
    await activateClassFeature({sourceId,featureId:RANGER_COMPANION,targetIds:[target.id],restoreCompanionKey:saved.key,sceneEpoch});
    return true;
  }
  const meta=beast?.metadata?.[META_KEY];
  const old=companionOf(meta);
  if (!old || old.sourceId!==sourceId || old.parentEffectId!==active.instanceId) return false;
  const key=old.mechanics?.companion?.key;
  if (saved?.key && key!==saved.key) {
    // The archive remembers a replacement made on a different map.
    await deactivateClassFeature(sourceId,active.instanceId,{automatic:true,keepCompanion:saved.key,sceneEpoch});
    if (isCurrentSceneEpoch(sceneEpoch)) await syncRangerCompanion(sourceId,sceneEpoch);
    return true;
  }
  const updated=structuredClone(old);
  linkCompanion(updated,profile.characterBuild,meta,await companionView(beast,OBR),enabled,key,old.id);
  if (JSON.stringify(old.mechanics)===JSON.stringify(updated.mechanics)) return false;
  const guard=(item,fields)=>({id:item.id,fields:Object.fromEntries(fields.map(field=>
    [field,{mode:"assert",expected:metadataFieldExpectation(item.metadata[META_KEY],field)}]))});
  const conditions=(meta.conditions.instances ?? meta.conditions).map(c=>c.id===old.id?updated:c);
  requireAppliedEffectsMutation(await runEffectsMutation([
    {type:"condition:set-instances",instancesByTarget:{[beast.id]:conditions}},
  ],{sceneEpoch,kind:"class-feature",label:"Aggiorna il compagno",targetIds:[sourceId,beast.id],
    metadataPatches:[guard(ranger,["initiativeCard",CLASS_FEATURE_STATE_FIELD,"rangerCompanion"]),
      guard(beast,["conditions","hpMax","initiativeCard"])]}));
  if (isCurrentSceneEpoch(sceneEpoch)) await refreshConditionLabels([beast.id]);
  return true;
}

export async function recallCompanion(sourceId,expected) {
  const sceneEpoch=currentSceneEpoch();
  if (await OBR.player.getRole()!=="GM") throw new Error("Comando riservato al GM.");
  const [{recallableCompanion},items,turn]=await Promise.all([
    import("./rangerCommands.js"),OBR.scene.items.getItems(),currentTurnState()]);
  const ranger=items.find(i=>i.id===sourceId);
  const {featureId,beastId,companionKey,previousId,expectedTurn}=expected;
  if (!ranger || !beastId || ![PRIMAL_BEAST,RANGER_COMPANION].includes(featureId) ||
      ranger.metadata[META_KEY]?.rangerCompanion?.key!==companionKey ||
      recallableCompanion(ranger,items,featureId)?.id!==beastId)
    throw new Error("Legame cambiato.");
  const profile=getInitiativeCard(ranger);
  const previous=getClassFeatureState(ranger).instances.find(i=>[PRIMAL_BEAST,RANGER_COMPANION].includes(i.featureId));
  if (!getEnabledClassFeatures(profile).some(f=>f.id===featureId) ||
      (previous?.instanceId || "")!==previousId || previous && (previous.featureId!==featureId ||
      items.some(i=>previous.targetIds.includes(i.id)) || featureId===PRIMAL_BEAST && previousId!==companionKey))
    throw new Error("Legame cambiato.");
  if (!isCurrentSceneEpoch(sceneEpoch) || currentInitiativeTurnKey(turn.state)!==expectedTurn)
    throw new Error("Scena o turno cambiato.");
  if (featureId===PRIMAL_BEAST) {
    const {restorePrimal}=await import("./rangerPrimalSummon.js");
    if (!await restorePrimal(ranger,items.find(i=>i.id===beastId),previous,profile,sceneEpoch))
      throw new Error("Impossibile ricollegare la bestia.");
  } else {
    await activateClassFeature({sourceId,featureId,targetIds:[beastId],restoreCompanionKey:companionKey,sceneEpoch});
  }
}

export async function applyDancingSpeed(sourceId,instanceId,expectedTurn,meters) {
  const sceneEpoch=currentSceneEpoch();
  if (await OBR.player.getRole()!=="GM") throw new Error("Comando riservato al GM.");
  const [{danceChoice,danceOperation},items,turn]=await Promise.all([
    import("./bardDancingItem.js"),OBR.scene.items.getItems(),currentTurnState()]);
  const choice=danceChoice(items,turn.state,instanceId);
  if (!choice || choice.sourceId!==sourceId || choice.key!==expectedTurn)
    throw new Error("Danza non disponibile per questo turno.");
  const subjects=[...new Set([choice.object,choice.target])];
  requireAppliedEffectsMutation(await runEffectsMutation([danceOperation(choice,meters)],{sceneEpoch,kind:"class-feature",
    sourceId:choice.object.id,targetIds:subjects.map(i=>i.id),label:"Danza · "+choice.target.name,
    sceneMetadataPreconditions:["round","current"].map(field=>({key:STATE_KEY,field,value:turn.state[field]})),
    metadataPatches:subjects.map(i=>({id:i.id,fields:{
      conditions:{mode:"assert",expected:metadataFieldExpectation(i.metadata?.[META_KEY] || {},"conditions")}}}))}));
  await refreshConditionLabels([choice.target.id]);
}

// One spoken order can cover every creature still affected, including those
// from other uses. The table decides what each creature will actually do.
export async function moveDuplicate(sourceId,instanceId,expectedTurn) {
  const sceneEpoch=currentSceneEpoch();
  if (await OBR.player.getRole()!=="GM") throw new Error("Comando riservato al GM.");
  const [turn,[source]]=await Promise.all([currentTurnState(),OBR.scene.items.getItems([sourceId])]);
  const meta=source?.metadata?.[META_KEY];
  if (!meta || turn.turnKey!==expectedTurn || !getEnabledClassFeatures(getInitiativeCard(source)).some(f=>f.id===DUPLICITY))
    throw new Error("Controlla turno e dominio.");
  const plan=monkBonusPlan(source,turn.state,MOVE_COPY);
  if (!plan?.next || plan.reason || astralState(source).blocked) throw new Error(plan?.reason || "Non puoi muovere il duplicato.");
  if (!activeClassFeatureInstances(getClassFeatureState(source),turn.round).some(i=>i.instanceId===instanceId && i.featureId===DUPLICITY)
      || !Object.values(meta[CONC_META_KEY] || {}).some(i=>i.instanceId===instanceId && i.spellId===DUPLICITY))
    throw new Error("Il duplicato non è più attivo.");
  const fields={pcAttackState:{mode:"set",expected:metadataFieldExpectation(meta,"pcAttackState"),
    value:{...meta.pcAttackState,version:1,monkTurn:plan.next}}};
  for (const key of ["conditions","initiativeCard",CONC_META_KEY,CLASS_FEATURE_STATE_FIELD])
    fields[key]={mode:"assert",expected:metadataFieldExpectation(meta,key)};
  requireAppliedEffectsMutation(await runEffectsMutation([],{sceneEpoch,kind:"class-feature",sourceId,targetIds:[sourceId],
    label:"Invocare Duplicato · movimento",metadataPatches:[{id:sourceId,fields}],
    sceneMetadataPreconditions:["round","current","order"].map(field=>({key:STATE_KEY,field,value:turn.state[field]}))}));
}

export async function commandNature(sourceId,expectedTurn) {
  const sceneEpoch=currentSceneEpoch();
  if (await OBR.player.getRole()!=="GM") throw new Error("Comando riservato al GM.");
  const [items,turn,{hasEffectiveCondition}]=await Promise.all([
    OBR.scene.items.getItems(),currentTurnState(),import("./conditionRulesCore.js")]);
  const source=items.find(i=>i.id===sourceId);
  const meta=source?.metadata?.[META_KEY];
  if (!meta || turn.turnKey!==expectedTurn || !getEnabledClassFeatures(getInitiativeCard(source)).some(f=>f.id===NATURE_MASTER))
    throw new Error("Controlla turno e Maestro della Natura.");
  const plan=monkBonusPlan(source,turn.state,NATURE_MASTER);
  if (!plan?.next || plan.reason || astralState(source).blocked || silenced(conditionInstancesForMeta(meta)))
    throw new Error(plan?.reason || "Non puoi impartire ordini.");
  const active=activeClassFeatureInstances(getClassFeatureState(source),turn.round).filter(i=>i.featureId===CHARM_NATURE);
  const recipients=items.filter(item=>{
    const conditions=conditionInstancesForMeta(item.metadata?.[META_KEY]);
    return active.some(i=>i.targetIds.includes(item.id) && conditions.some(c=>c.active!==false &&
      c.effectId===CHARM_NATURE && c.parentEffectId===i.instanceId)) &&
      !hasEffectiveCondition(conditions,"Assordato") && !silenced(conditions);
  });
  if (!recipients.length) throw new Error("Nessuna creatura affascinata può sentirti.");
  const guard=(data,key)=>({mode:"assert",expected:metadataFieldExpectation(data,key)});
  const fields={pcAttackState:{mode:"set",expected:metadataFieldExpectation(meta,"pcAttackState"),
    value:{...meta.pcAttackState,version:1,monkTurn:plan.next}},conditions:guard(meta,"conditions"),
    initiativeCard:guard(meta,"initiativeCard"),[CLASS_FEATURE_STATE_FIELD]:guard(meta,CLASS_FEATURE_STATE_FIELD)};
  requireAppliedEffectsMutation(await runEffectsMutation([],{sceneEpoch,kind:"class-feature",sourceId,
    targetIds:[sourceId,...recipients.map(i=>i.id)],label:"Maestro della Natura · ordine",
    sceneMetadataPreconditions:["round","current"].map(field=>({key:STATE_KEY,field,value:turn.state[field]})),
    metadataPatches:[{id:sourceId,fields},...recipients.map(i=>({id:i.id,fields:{conditions:guard(i.metadata[META_KEY],"conditions")}}))]}));
}

async function blazingRevival(sourceId,sceneEpoch) {
  const [turn,[source],dpi,scale,role]=await Promise.all([currentTurnState(),OBR.scene.items.getItems([sourceId]),
    OBR.scene.grid.getDpi(),OBR.scene.grid.getScale(),OBR.player.getRole()]);
  const feature=getClassFeatureDefinition(BLAZING_REVIVAL);
  const meta=source?.metadata?.[META_KEY],profile=source && getInitiativeCard(source);
  const enabledFeatureIds=profile ? getEnabledClassFeatures(profile).map(entry=>entry.id) : [];
  const parent=revivalParent(source,META_KEY);
  if (role!=="GM" || !parent || !enabledFeatureIds.includes(feature.id) ||
      !activeClassFeatureInstances(getClassFeatureState(source),turn.round).some(i=>i.instanceId===parent.parentEffectId && i.featureId===FIRE_SPIRIT))
    throw new Error("Serve lo spirito attivo quando il Druido perde i sensi a 0 PF.");
  const petId=parent.mechanics.wildfireId;
  const pet=enhancedBondSpirit(source,await OBR.scene.items.getItems([petId]),META_KEY);
  const distance=pet?.position && source.position && reactionDistanceFunction({dpi,scale})(source,pet);
  if (!Number.isFinite(distance) || distance>36) throw new Error("Serve il tuo spirito entro 36 m.");
  const eventId=classFeatureStateOperationId("revival");
  const activation=planClassFeatureActivation({state:meta[CLASS_FEATURE_STATE_FIELD],feature,
    poolsById:CLASS_FEATURE_RESOURCE_POOL_BY_ID,characterBuild:profile.characterBuild,abilityModifiers:profile.abilityModifiers,
    sourceId,targetIds:[sourceId],currentRound:turn.round,currentTurnKey:turn.turnKey,instanceId:eventId,enabledFeatureIds});
  if (!activation.ok) throw classFeatureError(activation.reason || "invalid-activation",activation.poolId);
  const removals=conditionInstancesForMeta(meta).filter(c=>c.id===parent.id || c.condition==="Prono" && c.active!==false)
    .map(c=>({itemId:sourceId,instanceId:c.id}));
  const amount=Math.floor(meta.hpMax/2);
  const guard=(data,field)=>({mode:"assert",expected:metadataFieldExpectation(data,field)});
  const label=feature.name+" · "+source.name+" +"+amount+" PF";
  const applied=await runEffectsMutation([{type:"condition:remove-instances",removals},
    {type:"hp:set",updates:[{itemId:sourceId,hp:amount,hpMax:meta.hpMax,
      hpIntent:{mode:"heal",amount,eventId},expectedHP:metadataFieldExpectation(meta,"hp"),expectedHPMax:metadataFieldExpectation(meta,"hpMax")}]}],
    {kind:"class-feature",sourceId,targetIds:[sourceId,petId],sceneEpoch,label,
      history:{kind:"class-feature",label,payload:{featureId:feature.id,amount,petId}},
      sceneMetadataPreconditions:["round","current","order"].filter(field=>turn.state[field]!=null)
        .map(field=>({key:STATE_KEY,field,value:turn.state[field]})),
      metadataPatches:[{id:sourceId,fields:{initiativeCard:guard(meta,"initiativeCard"),conditions:guard(meta,"conditions"),
        [CLASS_FEATURE_STATE_FIELD]:{mode:"set",expected:metadataFieldExpectation(meta,CLASS_FEATURE_STATE_FIELD),value:activation.state}}},
        {id:petId,fields:{wildfireSpirit:guard(pet.metadata[META_KEY],"wildfireSpirit"),hp:guard(pet.metadata[META_KEY],"hp")}}]});
  requireAppliedEffectsMutation(applied);
  await emitMatchedClassFeatureVisual({featureId:feature.id,casterId:sourceId,targetIds:[petId],eventId,lifecycleId:eventId,
    sceneEpoch,facts:{sacrificed:pet.position}});
  return {...applied,feature,instance:activation.instance};
}

export async function commandWildfire(sourceId,instanceId,expectedTurn) {
  const sceneEpoch=currentSceneEpoch();
  if (await OBR.player.getRole()!=="GM") throw new Error("Comando riservato al GM.");
  const [turn,[druid]]=await Promise.all([currentTurnState(),OBR.scene.items.getItems([sourceId])]);
  const active=druid && activeClassFeatureInstances(getClassFeatureState(druid),turn.round)
    .find(i=>i.featureId===FIRE_SPIRIT && i.instanceId===instanceId);
  const next=active && wildfireOrderPlan(druid,turn.state,instanceId);
  if (!next || turn.turnKey!==expectedTurn) throw new Error("Verifica turno, spirito e azione bonus del Druido.");
  const meta=druid.metadata[META_KEY];
  const {hasEffectiveCondition}=await import("./conditionRulesCore.js");
  const conditions=conditionInstancesForMeta(meta);
  const petId=conditions.find(c=>c.active!==false && c.effectId===FIRE_SPIRIT && c.sourceId===sourceId &&
    c.parentEffectId===instanceId)?.mechanics?.wildfireId;
  if (!petId || hasEffectiveCondition(conditions,"Incapacitato")) throw new Error("Ordine non disponibile.");
  const [pet]=await OBR.scene.items.getItems([petId]);
  const data=pet?.metadata?.[META_KEY];
  if (data?.wildfireSpirit?.sourceId!==sourceId || data.wildfireSpirit.instanceId!==instanceId)
    throw new Error("Legame dello spirito cambiato.");
  const fields={pcAttackState:{mode:"set",expected:metadataFieldExpectation(meta,"pcAttackState"),
    value:{...meta.pcAttackState,version:1,monkTurn:next}},
    conditions:{mode:"assert",expected:metadataFieldExpectation(meta,"conditions")}};
  requireAppliedEffectsMutation(await runEffectsMutation([],{sceneEpoch,kind:"class-feature",sourceId,
    targetIds:[sourceId,petId],label:"Spirito della Fiamma · ordine",
    sceneMetadataPreconditions:["round","current"].map(field=>({key:STATE_KEY,field,value:turn.state[field]})),
    metadataPatches:[{id:sourceId,fields},{id:petId,fields:{wildfireSpirit:{mode:"assert",expected:metadataFieldExpectation(data,"wildfireSpirit")}}}]}));
}

export async function commandDancingItem(sourceId,instanceId,expectedTurn,included) {
  const sceneEpoch=currentSceneEpoch();
  if (await OBR.player.getRole()!=="GM") throw new Error("Comando riservato al GM.");
  const [turn,[bard]]=await Promise.all([currentTurnState(),OBR.scene.items.getItems([sourceId])]);
  const active=bard && activeClassFeatureInstances(getClassFeatureState(bard),turn.round)
    .find(i=>i.featureId===ANIMATE_ITEM && i.instanceId===instanceId);
  const plan=active && dancingOrderPlan(bard,turn.state);
  if (!plan || plan.included!==included || !turn.turnKey || turn.turnKey!==expectedTurn)
    throw new Error("Verifica turno, ordine e azione bonus del Bardo.");
  const [object]=await OBR.scene.items.getItems(active.targetIds);
  const meta=bard.metadata[META_KEY],data=object?.metadata?.[META_KEY];
  const {hasEffectiveCondition}=await import("./conditionRulesCore.js");
  if (hasEffectiveCondition(conditionInstancesForMeta(meta),"Incapacitato") ||
      !conditionInstancesForMeta(data).some(c=>c.active!==false && c.effectId===ANIMATE_ITEM && c.parentEffectId===instanceId))
    throw new Error("Ordine non disponibile.");
  const fields={pcAttackState:{mode:"set",expected:metadataFieldExpectation(meta,"pcAttackState"),
    value:{...meta.pcAttackState,version:1,monkTurn:plan.next}},
    conditions:{mode:"assert",expected:metadataFieldExpectation(meta,"conditions")}};
  requireAppliedEffectsMutation(await runEffectsMutation([],{sceneEpoch,kind:"class-feature",sourceId,
    targetIds:[sourceId,object.id],label:"Oggetto Danzante · ordine"+(included?" con Ispirazione Bardica":""),
    sceneMetadataPreconditions:["round","current"].map(field=>({key:STATE_KEY,field,value:turn.state[field]})),
    metadataPatches:[{id:sourceId,fields},{id:object.id,fields:{conditions:{mode:"assert",expected:metadataFieldExpectation(data,"conditions")}}}]}));
}

export async function commandCompanion(sourceId,request) {
  const sceneEpoch=currentSceneEpoch();
  if (await OBR.player.getRole()!=="GM") throw new Error("Comando riservato al GM.");
  const [{companionCommandPlan},items,turn]=await Promise.all([
    import("./rangerCommands.js"),OBR.scene.items.getItems(),currentTurnState()]);
  const ranger=items.find(i=>i.id===sourceId);
  const bond=ranger && activeClassFeatureInstances(getClassFeatureState(ranger),turn.round)
    .find(instance=>instance.featureId===RANGER_COMPANION || instance.featureId===PRIMAL_BEAST);
  const beast=items.find(i=>i.id===bond?.targetIds?.[0]);
  if (!beast || !bond || request.instanceId && request.instanceId!==bond.instanceId)
    throw new Error("Compagno non presente o legame cambiato.");
  const target=items.find(i=>i.id===request.targetId && i.layer==="CHARACTER" && !i.attachedTo);
  if (["help","stabilize"].includes(request.kind) && (!target || target.id===beast.id))
    throw new Error("Seleziona un bersaglio valido per la bestia.");
  let distance;
  if (target && request.kind==="help" && request.mode==="attack" && OBR.scene.grid) {
    const [dpi,scale]=await Promise.all([OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);
    if (dpi>0 && scale?.parsed?.multiplier>0) distance=reactionDistanceFunction({dpi,scale,squares:true})(beast,target);
  }
  const enabled=new Set(getEnabledClassFeatures(getInitiativeCard(ranger)).map(f=>f.id));
  const {operations,options}=companionCommandPlan({ranger,beast,target,turn:turn.state,bond,enabled,
    request,eventId:classFeatureStateOperationId("companion"),distance});
  const camouflage=camouflagePill(ranger);
  requireAppliedEffectsMutation(await runEffectsMutation(operations,{...options,sceneEpoch,
    ...(camouflage && options.sourceId===sourceId?{camouflageAction:{actor:sourceId,pill:camouflage.id}}:{})}));
  await refreshConditionLabels(options.targetIds);
  return beast.id;
}

export async function usePsiPower(sourceId,id,expected) {
  const sceneEpoch=currentSceneEpoch();
  const {stillnessChoices}=await import("./monkDefenseCore.js");
  const [actor]=await OBR.scene.items.getItems([sourceId]);
  const turn=(await currentTurnState()).state;
  const meta=actor?.metadata?.[META_KEY]||{}, card=meta.initiativeCard;
  if (!isCurrentSceneEpoch(sceneEpoch) || ![POWER,MIND,SOUL_POWER].includes(id)
    || !getEnabledClassFeatures(card).some(f=>f.id===id)) throw new Error("Privilegio non disponibile.");
  const operations=[];
  const adjust=(poolId,delta)=>operations.push({type:"class-feature:adjust-resource",sourceId,
    operationId:poolId+"-"+Date.now(),pool:CLASS_FEATURE_RESOURCE_POOL_BY_ID.get(poolId),
    characterBuild:card.characterBuild,adjustment:{delta},requireAvailable:delta<0});
  const options={kind:"class-feature",label:getClassFeatureDefinition(id).name,targetIds:[sourceId],sceneEpoch};
  if (id===POWER || id===SOUL_POWER) {
    const poolId=id===POWER?DICE:SOUL_DICE;
    const bonus=monkBonusPlan(actor,turn,id);
    if (bonus?.reason) throw new Error(bonus.reason);
    const [pool]=classFeatureResourceStatus({resourceCosts:[{poolId,amount:1}]},card,meta.classFeatureState).entries;
    if (pool.current>=pool.maximum) throw new Error("Hai già tutti i dadi psionici.");
    adjust(id===POWER?RECOVER:SOUL_RECOVER,-1);
    adjust(poolId,1);
    if (bonus) options.sceneMetadataPreconditions=["round","current"].map(field=>({key:STATE_KEY,field,value:turn[field]}));
    if (bonus) options.metadataPatches=[{id:sourceId,fields:{pcAttackState:{mode:"set",
      expected:metadataFieldExpectation(meta,"pcAttackState"),value:{...meta.pcAttackState,version:1,monkTurn:bonus.next}}}}];
  } else {
    const removals=stillnessChoices(actor).map(c=>({itemId:sourceId,instanceId:c.id}));
    const turnKey=currentInitiativeTurnKey(turn);
    const reason=mindShieldBlocker(actor,turn);
    if(reason || (expected && expected.turn!==turnKey)) throw new Error(reason || "Turno cambiato.");
    options.sceneMetadataPreconditions=["round","current"].map(field=>({key:STATE_KEY,field,value:turn[field]}));
    options.metadataPatches=[{id:sourceId,fields:{
      conditions:{mode:"assert",expected:metadataFieldExpectation(meta,"conditions")},
      initiativeCard:{mode:"assert",expected:metadataFieldExpectation(meta,"initiativeCard")},
      pcAttackState:{mode:"set",expected:metadataFieldExpectation(meta,"pcAttackState"),
        value:{...meta.pcAttackState,version:1,mindShieldTurn:turnKey}}
    }}];
    adjust(DICE,-1);
    operations.push({type:"condition:remove-instances",targetIds:[sourceId],removals});
  }
  requireAppliedEffectsMutation(await runEffectsMutation(operations,options));
  if (id===MIND) await refreshConditionLabels([sourceId]);
}

// The table confirms the successful mental save and sight of the beneficiary. The origin of the save
// is the damage target and need not be within 9 m of the Paladin.
export async function vigilantRebuke(sourceId,targetId,roll) {
  if (!Number.isInteger(roll) || roll<2 || roll>16) throw new Error("Indica la somma dei due d8, da 2 a 16.");
  const sceneEpoch=currentSceneEpoch();
  const [{creatureCanReact},items,{state}]=await Promise.all([
    import("./reactionCandidatesCore.js"),OBR.scene.items.getItems([...new Set([sourceId,targetId])]),currentTurnState()]);
  const source=items.find(i=>i.id===sourceId),target=items.find(i=>i.id===targetId);
  const card=source && getInitiativeCard(source);
  if (!card || !getEnabledClassFeatures(card).some(f=>f.id===VIGILANT))
    throw new Error("Punizione Solerte non disponibile.");
  if (!target || target.layer!=="CHARACTER" || target.attachedTo) throw new Error("Seleziona chi ha imposto il TS.");
  const cha=abilityModifier(card.abilityModifiers,"cha");
  if (cha===null) throw new Error("Indica il modificatore di Carisma.");
  const reaction=classFeatureReactionSpend(getClassFeatureDefinition(VIGILANT),source,state);
  if (!reaction.applies || reaction.alreadyUsed || !creatureCanReact(source)) throw new Error("Serve una reazione disponibile.");
  if (!isCurrentSceneEpoch(sceneEpoch)) throw new Error("Scena cambiata.");
  const eventId=classFeatureStateOperationId("vigilant");
  const operations=[...reaction.operations];
  const updates=wildDamage(target,Math.max(0,roll+cha),"force",eventId,operations);
  if (updates.length) operations.push({type:"hp:set",updates});
  const label="Punizione Solerte · "+(updates[0]?.hpIntent.amount ?? 0)+" danni da forza";
  const targetIds=[...new Set([sourceId,targetId])];
  requireAppliedEffectsMutation(await runEffectsMutation(operations,{sceneEpoch,kind:"class-feature",label,
    sourceId,targetIds,commandId:eventId,correlationId:eventId,
    sceneMetadataPreconditions:["round","current"].map(field=>({key:STATE_KEY,field,value:state[field]}))}));
  if (isCurrentSceneEpoch(sceneEpoch)) await refreshConditionLabels(targetIds);
}

export async function rebukeViolent(sourceId,targetId,damage,save) {
  if (!Number.isSafeInteger(damage) || damage<1 || !["passed","failed"].includes(save))
    throw new Error("Conferma i danni inflitti a un’altra creatura e il TS Saggezza.");
  const sceneEpoch=currentSceneEpoch();
  const [{creatureCanReact},{planReactionFeatureSpend},items,{state}]=await Promise.all([
    import("./reactionCandidatesCore.js"),import("./reactionFeatureRuntime.js"),
    OBR.scene.items.getItems([sourceId,targetId]),currentTurnState()]);
  const source=items.find(i=>i.id===sourceId),target=items.find(i=>i.id===targetId);
  if (!source || !state?.order?.length || !creatureCanReact(source)) throw new Error("Serve una reazione disponibile.");
  if (!target || target.layer!=="CHARACTER" || target.attachedTo || sourceId===targetId ||
      !(await idsWithinMetersOf(sourceId,[targetId],9,true)).length) throw new Error("Seleziona l’attaccante entro 9 m.");
  if (!isCurrentSceneEpoch(sceneEpoch)) throw new Error("Scena cambiata.");
  const eventId=classFeatureStateOperationId("rebuke");
  const spend=planReactionFeatureSpend({reactorItem:source,initiativeState:state,operationId:eventId,
    reaction:{featureId:VIOLENT,reactionId:"rebuke-the-violent",reactorId:sourceId}});
  if (!spend.ok) throw new Error(spend.message);
  const amount=save==="passed"?Math.floor(damage/2):damage;
  const operations=[...spend.operations];
  const updates=amount ? wildDamage(target,amount,"radiant",eventId,operations) : [];
  if (updates.length) operations.push({type:"hp:set",updates});
  const label="Intimorire i Violenti · TS "+(save==="passed"?"superato":"fallito")+" · "+
    (updates[0]?.hpIntent.amount ?? 0)+" danni radiosi";
  const result=requireAppliedEffectsMutation(await runEffectsMutation(operations,{sceneEpoch,kind:"class-feature",label,
    sourceId,targetIds:[sourceId,targetId],commandId:eventId,correlationId:eventId,
    sceneMetadataPreconditions:["round","current"].map(field=>({key:STATE_KEY,field,value:state[field]}))}));
  if (isCurrentSceneEpoch(sceneEpoch) && !result?.duplicate) {
    await refreshConditionLabels([sourceId,targetId]);
    void emitMatchedClassFeatureVisual({featureId:VIOLENT,casterId:sourceId,targetIds:[targetId],eventId,sceneEpoch});
  }
  return label;
}

export async function resolveStormFury(sourceId,targetId,choice,save,instanceId) {
  const sceneEpoch=currentSceneEpoch();
  const [{creatureCanReact},items,{round,turnKey,state}]=await Promise.all([
    import("./reactionCandidatesCore.js"),OBR.scene.items.getItems([...new Set([sourceId,targetId])]),currentTurnState()]);
  const source=items.find(i=>i.id===sourceId),target=items.find(i=>i.id===targetId);
  const meta=source?.metadata?.[META_KEY] || {},card=meta.initiativeCard;
  const enabled=getEnabledClassFeatures(card || {});
  const active=source && activeClassFeatureInstances(getClassFeatureState(source),round);
  const aura=active?.find(i=>i.featureId===STORM_AURA && i.choiceId===choice && (!instanceId || i.instanceId===instanceId));
  if (!aura || !active.some(i=>i.featureId==="barbaro-ira" && aura.parentInstanceId===i.instanceId)
    || stormEnvironment(enabled)!==choice || !enabled.some(f=>f.id===STORM_FURY))
    throw new Error("Verifica l’ambiente e l’Ira attiva.");
  const frost=choice==="tundra";
  if (!target || target.layer!=="CHARACTER" || target.attachedTo || (!frost && sourceId===targetId)
    || !(await idsWithinMetersOf(sourceId,[targetId],3,true)).length) throw new Error("Scegli una creatura nell’aura entro 3 m.");
  if (!isCurrentSceneEpoch(sceneEpoch)) throw new Error("Scena cambiata.");
  if (!["failed","passed"].includes(save)) throw new Error("Indica il risultato del TS.");
  const fields={
    classFeatureState:{mode:"assert",expected:metadataFieldExpectation(meta,"classFeatureState")},
    conditions:{mode:"assert",expected:metadataFieldExpectation(meta,"conditions")},
    initiativeCard:{mode:"assert",expected:metadataFieldExpectation(meta,"initiativeCard")},
  };
  const operations=[],metadataPatches=[{id:sourceId,fields}];
  if (frost) {
    const turn=meta.pcAttackState?.monkTurn;
    if (conditionInstancesForMeta(meta).some(c=>c.active!==false && c.condition==="Accecato"))
      throw new Error("Serve una creatura visibile.");
    if (!turnKey || turn?.turnKey!==turnKey || turn.stormFreeze ||
      !(turn.bonus==="stormAura" || turn.bonus==="rage" && aura.startedTurnKey===turnKey))
      throw new Error("Attiva prima l’aura. Una sola creatura per attivazione.");
    fields.pcAttackState={mode:"set",expected:metadataFieldExpectation(meta,"pcAttackState"),
      value:{...meta.pcAttackState,monkTurn:{...turn,stormFreeze:true}}};
  } else {
    const spend=planReactionSpend({casterId:sourceId,casterName:source.name,conditions:meta.conditions,initiativeState:state});
    if (!creatureCanReact(source) || !spend.applies || spend.alreadyUsed)
      throw new Error(spend.message || "Serve una reazione disponibile.");
    operations.push(...spend.operations);
  }
  const eventId=classFeatureStateOperationId("fury");
  let effect="TS superato";
  let affected=false;
  if (save==="failed" && choice==="deserto") {
    const hp=target.metadata?.[META_KEY];
    if (!Number.isFinite(hp?.hp) || !(hp.hpMax>0)) throw classFeatureError("hp-invalid");
    const {level}=stormStats(card,choice);
    const incoming=Math.floor(level/2);
    const ward=absorbWard(target,incoming);
    if (ward) operations.push(ward.operation);
    const value=componentDamageAfterDefense(ward?.remaining ?? incoming,"full",damageDefenseFor(damageDefensesForItem(target,META_KEY),"fire"));
    const change=calculateQuickHPChange({value,hp:hp.hp,hpMax:hp.hpMax,tempHp:hp.tempHp,deathSaveDamage:takesDeathSaveDamage(hp)});
    effect=value+(value===1?" danno da fuoco":" danni da fuoco")+wardAbsorptionText(ward);
    affected=change.changed;
    if (change.changed) operations.push({type:"hp:set",updates:[{itemId:targetId,hp:change.afterHP,hpMax:change.hpMax,
      tempHp:change.afterTempHp,hpIntent:{mode:"damage",amount:value,eventId},
      expectedHP:metadataFieldExpectation(hp,"hp"),expectedHPMax:metadataFieldExpectation(hp,"hpMax")}]});
  } else if (save==="failed") {
    effect=frost?"Velocità 0":"Prono";
    operations.push({type:"condition:add",targetIds:[targetId],conditionName:effect,instanceIds:{[targetId]:eventId},
      options:{sourceId,sourceName:source.name,type:"automatic",effectId:STORM_FURY,manualRemoval:true,
        ...(frost?{expiry:{mode:"turn-start",actor:"source",actorId:sourceId,remaining:1,anchor:"next-turn"},
          mechanics:{movement:{setMeters:0}},effectDetail:"Fino all’inizio del prossimo turno dell’Araldo."}:{})}});
  }
  const label="Tempesta Furibonda · "+effect;
  const result=requireAppliedEffectsMutation(await runEffectsMutation(operations,{sceneEpoch,kind:"class-feature",label,sourceId,
    targetIds:[...new Set([sourceId,targetId])],metadataPatches,
    sceneMetadataPreconditions:["round","current"].map(field=>({key:STATE_KEY,field,value:state[field]}))}));
  if (isCurrentSceneEpoch(sceneEpoch) && !result?.duplicate) {
    await refreshConditionLabels([sourceId,targetId]);
    if (save==="failed" && choice!=="deserto") {
      const targetChange=result.changes?.find(change=>change.id===targetId);
      affected=targetChange?.after?.conditions?.some(condition=>condition.id===eventId && condition.active!==false);
    }
    if (affected) void emitMatchedClassFeatureVisual({featureId:STORM_FURY,casterId:sourceId,targetIds:[targetId],facts:{element:choice},eventId,sceneEpoch});
  }
  return label;
}

export async function useStormSoul(sourceId,choice) {
  const sceneEpoch=currentSceneEpoch();
  const [[source],{state}]=await Promise.all([OBR.scene.items.getItems([sourceId]),currentTurnState()]);
  const meta=source?.metadata?.[META_KEY] || {};
  const enabled=getEnabledClassFeatures(meta.initiativeCard || {});
  if (!["deserto","tundra"].includes(choice) || !enabled.some(f=>f.id===STORM_SOUL) || stormEnvironment(enabled)!==choice)
    throw new Error("Verifica l’ambiente di Anima Tempestosa.");
  if (!isCurrentSceneEpoch(sceneEpoch) || astralState(source).blocked) throw new Error("Azione non disponibile.");
  const next=classActionTurn(source,state,STORM_SOUL);
  const frost=choice==="tundra";
  const label=frost?"Anima Tempestosa · ghiaccio per 10 round":"Anima Tempestosa · oggetto incendiato";
  const options={sceneEpoch,kind:"class-feature",label,sourceId,targetIds:[sourceId],
    sceneMetadataPreconditions:["round","current"].map(field=>({key:STATE_KEY,field,value:state[field]})),
    metadataPatches:next?[{id:sourceId,fields:{pcAttackState:{mode:"set",expected:metadataFieldExpectation(meta,"pcAttackState"),
      value:{...meta.pcAttackState,version:1,monkTurn:next}}}}]:[]};
  const operations=frost?[{type:"condition:add",targetIds:[sourceId],conditionName:"Ghiaccio creato",
    instanceIds:{[sourceId]:classFeatureStateOperationId("ice")},options:{type:"automatic",effectId:STORM_SOUL,sourceId,
      sourceName:source.name,effectDetail:"Cubo di ghiaccio di 1,5 m. Si scioglie alla scadenza.",
      expiry:{mode:"rounds",remaining:10},manualRemoval:true}}]:[];
  if (next || operations.length) requireAppliedEffectsMutation(await runEffectsMutation(operations,options));
  if (frost && isCurrentSceneEpoch(sceneEpoch)) await refreshConditionLabels([sourceId]);
}

export async function infuseWildWeapon({sourceId,instanceId,weaponId}) {
  const sceneEpoch=currentSceneEpoch();
  const [source]=await OBR.scene.items.getItems([sourceId]);
  const turn=await currentTurnState();
  const {fields}=wildUse(source,turn,instanceId,["4"]);
  const weapon=wildWeapons(getInitiativeCard(source)).find(a=>a.id===weaponId);
  if (!weapon) throw new Error("Indica un’arma impugnata in Attacchi.");
  fields.classFeatureState.value.instances.find(i=>i.instanceId===instanceId).wildWeaponId=weaponId;
  fields.initiativeCard={mode:"assert",expected:metadataFieldExpectation(source.metadata[META_KEY],"initiativeCard")};
  const label="Arma Infusa · "+weapon.label;
  requireAppliedEffectsMutation(await runEffectsMutation([],{sceneEpoch,kind:"class-feature",label,sourceId,targetIds:[sourceId],
    sceneMetadataPreconditions:["round","current"].map(field=>({key:STATE_KEY,field,value:turn.state[field]})),
    metadataPatches:[{id:sourceId,fields}],history:{kind:"class-feature",label,payload:{featureId:WILD_SURGE,weaponId}}}));
}

function wildUse(source,{round,turnKey,state},instanceId,choices) {
  const meta=source?.metadata?.[META_KEY],card=meta?.initiativeCard;
  const active=source && activeClassFeatureInstances(getClassFeatureState(source),round);
  const surge=active?.find(i=>i.featureId===WILD_SURGE && i.instanceId===instanceId);
  if (!surge || !choices.includes(surge.choiceId) || !getEnabledClassFeatures(card || {}).some(f=>f.id===WILD_SURGE)
    || !active.some(i=>i.featureId==="barbaro-ira" && i.instanceId===surge.parentInstanceId))
    throw new Error("Verifica Impeto Selvaggio e l’Ira attiva.");
  const initial=!surge.wildResolved && surge.startedTurnKey===turnKey;
  if (!initial && surge.choiceId==="4") throw new Error("Arma già scelta o turno terminato.");
  if (!initial && surge.choiceId==="1") throw new Error("Viti Oscure già risolte o turno terminato.");
  const bonus=initial?null:monkBonusPlan(source,state,WILD_REPEAT);
  if (bonus?.reason) throw new Error(bonus.reason);
  if (!initial && astralState(source).blocked) throw new Error("Non puoi agire mentre sei incapacitato.");
  const con=abilityModifier(card.abilityModifiers,"con");
  const dc=con===null ? null : 8+proficiencyBonusForLevel(totalCharacterLevel(card.characterBuild))+con;
  const fields={classFeatureState:{mode:initial?"set":"assert",expected:metadataFieldExpectation(meta,"classFeatureState"),
    ...(initial?{value:{...meta.classFeatureState,instances:meta.classFeatureState.instances.map(i=>
      i.instanceId===instanceId?{...i,wildResolved:true}:i)}}:{})}};
  if (bonus) fields.pcAttackState={mode:"set",expected:metadataFieldExpectation(meta,"pcAttackState"),
    value:{...meta.pcAttackState,version:1,monkTurn:bonus.next}};
  return {initial,choice:surge.choiceId,turnKey,dc,fields,state};
}

async function wildSaveContext({sourceId,instanceId}) {
  const sceneEpoch=currentSceneEpoch();
  const [turn,items]=await Promise.all([currentTurnState(),OBR.scene.items.getItems()]);
  const source=items.find(i=>i.id===sourceId);
  const use=wildUse(source,turn,instanceId,["1","8"]);
  const blind=conditionInstancesForMeta(source.metadata[META_KEY]).some(c=>c.active!==false && c.condition==="Accecato");
  const candidates=items.filter(i=>i.layer==="CHARACTER" && !i.attachedTo && !blind
    && (i.id!==sourceId || use.choice==="1"));
  const ids=await idsWithinMetersOf(sourceId,candidates.map(t=>t.id),9,true);
  if (!isCurrentSceneEpoch(sceneEpoch)) throw new Error("Scena cambiata.");
  return {...use,source,sceneEpoch,targets:candidates.filter(t=>ids.includes(t.id))};
}

export async function wildSavePreview(request) {
  const {initial,choice,dc,turnKey,targets}=await wildSaveContext(request);
  return {initial,choice,dc,turnKey,targets:targets.map(t=>({id:t.id,name:t.name || "Pedina"}))};
}

export async function resolveWildSave(request) {
  const {sourceId,saves,roll}=request;
  const {initial,choice,dc,turnKey,targets,source,sceneEpoch,state,fields}=await wildSaveContext(request);
  if ((request.choice!==undefined && request.choice!==choice) ||
    (request.turnKey!==undefined && (turnKey!==request.turnKey || initial!==request.initial)))
    throw new Error("Turno o esito cambiato. Riapri Impeto Selvaggio.");
  const bolt=choice==="8",die=bolt?6:12;
  if (!Array.isArray(saves) || (bolt && saves.length!==1) || new Set(saves.map(s=>s.id)).size!==saves.length
    || saves.some(s=>!targets.some(t=>t.id===s.id) || !["failed","passed"].includes(s.save)))
    throw new Error("Verifica le creature visibili entro 9 m e i TS.");
  const failed=saves.filter(s=>s.save==="failed");
  if (failed.length && (!Number.isInteger(roll) || roll<1 || roll>die)) throw new Error("Inserisci il tiro di 1d"+die+".");
  const eventId=classFeatureStateOperationId("wild");
  const operations=[];
  const updates=failed.flatMap(({id})=>wildDamage(targets.find(t=>t.id===id),roll,bolt?"radiant":"necrotic",eventId,operations));
  if (initial) fields.classFeatureState.value=featureStateAfterDamage(operations,sourceId,fields.classFeatureState.value);
  if (updates.length) operations.push({type:"hp:set",updates});
  if (bolt && failed.length) {
    const target=targets.find(t=>t.id===failed[0].id);
    const {pcAttackTargetConditionImmune}=await import("./pcAttackCore.js");
    if (!pcAttackTargetConditionImmune(target,"Accecato")) operations.push({type:"condition:add",targetIds:[target.id],
      conditionName:"Accecato",instanceIds:{[target.id]:eventId},options:{sourceId,sourceName:source.name,
        type:"automatic",effectId:WILD_SURGE+"-risultato-8",manualRemoval:true,
        expiry:{mode:"turn-start",actor:"source",actorId:sourceId,remaining:1,anchor:"next-turn"}}});
  }
  const label=(bolt?"Dardo di Luce":"Viti Oscure")+(initial?"":" · azione bonus");
  const ids=saves.map(s=>s.id);
  const targetIds=[...new Set([sourceId,...ids])];
  requireAppliedEffectsMutation(await runEffectsMutation(operations,{sceneEpoch,kind:"class-feature",label,sourceId,targetIds,
    sceneMetadataPreconditions:["round","current"].map(field=>({key:STATE_KEY,field,value:state[field]})),
    metadataPatches:[{id:sourceId,fields}],history:{kind:"class-feature",label,payload:{featureId:WILD_SURGE,choice,dc,saves,roll}}}));
  if (!isCurrentSceneEpoch(sceneEpoch)) return;
  await refreshConditionLabels(targetIds);
  if (bolt) void emitMatchedClassFeatureVisual({featureId:WILD_SURGE+"-risultato-8",casterId:sourceId,targetIds:ids,eventId,sceneEpoch});
}

async function etherealReturnContext(sourceId,instanceId) {
  const sceneEpoch=currentSceneEpoch();
  if (await OBR.player.getRole()!=="GM") throw new Error("Rientro riservato al GM.");
  const [items,dpi,scale,{endsInside},{readAbsoluteElevation},{gridPlanarDistance,gridScaleParts,spatialDistance}]=await Promise.all([
    OBR.scene.items.getItems(),OBR.scene.grid.getDpi(),OBR.scene.grid.getScale(),
    import("./ghostTerrain.js"),import("./distance3d.js"),import("./distance3dCore.js")]);
  const actor=items.find(i=>i.id===sourceId);
  const meta=actor?.metadata?.[META_KEY];
  const pending=meta && conditionInstancesForMeta(meta).find(p=>p.id===instanceId && p.effectId===ETHEREAL_RETURN && p.active!==false);
  const origin=pending?.mechanics?.etherealOrigin;
  if (!origin || !actor.position) throw new Error("Rientro non più in sospeso.");
  const {multiplier,unitMeters}=gridScaleParts(scale);
  if (!(dpi>0 && multiplier>0)) throw new Error("Verifica la scala della griglia.");
  const planar=gridPlanarDistance(origin,actor.position,dpi,multiplier);
  const distance=spatialDistance(planar.distance,origin.elevation,readAbsoluteElevation(actor)).spatial;
  if (!distance || endsInside(items,actor,dpi,readAbsoluteElevation))
    throw new Error("Sposta il Ranger nello spazio libero più vicino.");
  // Italian grid convention: 1.5 m equals 5 feet. Imperial maps already measure in feet.
  const metric=[1,0.01,0.001,1000].includes(unitMeters);
  const feet=Math.round(distance*unitMeters/(metric ? 0.3 : 0.3048));
  return {feet,actor,meta,sceneEpoch};
}

export async function etherealReturnPreview(sourceId,instanceId) {
  const {feet}=await etherealReturnContext(sourceId,instanceId);
  return {id:instanceId,feet};
}

export async function resolveEtherealReturn(sourceId,instanceId,expectedFeet) {
  const {feet,actor,meta,sceneEpoch}=await etherealReturnContext(sourceId,instanceId);
  if(expectedFeet!==undefined && feet!==expectedFeet) throw new Error("Distanza cambiata. Verifica di nuovo il rientro.");
  const operations=[{type:"condition:remove-instances",removals:[{itemId:sourceId,instanceId}]}];
  const updates=wildDamage(actor,2*feet,"force",classFeatureStateOperationId("ethereal"),operations);
  if (updates.length) operations.push({type:"hp:set",updates});
  requireAppliedEffectsMutation(await runEffectsMutation(operations,{
    sceneEpoch,kind:"class-feature",label:"Rientro etereo · "+feet+" piedi",targetIds:[sourceId],
    metadataPatches:[{id:sourceId,fields:{conditions:{mode:"assert",expected:metadataFieldExpectation(meta,"conditions")}}}],
  }));
  await refreshConditionLabels([sourceId]);
}

// A command that already replaces the actor's feature state must keep both
// the newly resolved feature and the spent ward in the same guarded patch.
function featureStateAfterDamage(operations,sourceId,state) {
  const index=operations.findIndex(op=>op.sourceId===sourceId && Object.hasOwn(op,"expectedWard"));
  if (index<0) return state;
  const [op]=operations.splice(index,1);
  return planClassFeatureResourceAdjustment(state,op.pool,op.characterBuild,op.adjustment,op.abilityModifiers).state;
}

function wildDamage(item,roll,type,eventId,operations,spellDamage=false) {
  const meta=item.metadata?.[META_KEY];
  if (!Number.isFinite(meta?.hp) || !(meta.hpMax>0)) throw new Error("Verifica i PF di "+(item.name || item.id)+".");
  const ward=absorbWard(item,roll);
  if (ward) operations.push(ward.operation);
  const defenses=damageDefensesForItem(item,META_KEY);
  const defense=damageDefenseFor(spellDamage ? withSpellDamageResistance(defenses,item,META_KEY) : defenses,type);
  const value=componentDamageAfterDefense(ward?.remaining ?? roll,"full",defense);
  const change=calculateQuickHPChange({value,mode:"damage",hp:meta.hp,hpMax:meta.hpMax,tempHp:meta.tempHp,
    deathSaveDamage:takesDeathSaveDamage(meta)});
  return change.changed ? [{itemId:item.id,hp:change.afterHP,hpMax:change.hpMax,tempHp:change.afterTempHp,
    hpIntent:{mode:"damage",amount:value,eventId},expectedHP:metadataFieldExpectation(meta,"hp"),
    expectedHPMax:metadataFieldExpectation(meta,"hpMax")}] : [];
}

async function stormContext({sourceId,instanceId}) {
  const sceneEpoch=currentSceneEpoch();
  const [{round,turnKey,state},items]=await Promise.all([currentTurnState(),OBR.scene.items.getItems()]);
  const source=items.find(i=>i.id===sourceId);
  const meta=source?.metadata?.[META_KEY],card=meta?.initiativeCard;
  const active=source && activeClassFeatureInstances(getClassFeatureState(source),round);
  const aura=active?.find(i=>i.featureId===STORM_AURA && i.instanceId===instanceId);
  const enabled=getEnabledClassFeatures(card || {});
  if (!aura || !active.some(i=>i.featureId==="barbaro-ira" && aura.parentInstanceId===i.instanceId)
    || !enabled.some(f=>f.id===STORM_AURA) || !enabled.some(f=>f.id===STORM_AURA+"-"+aura.choiceId))
    throw new Error("Verifica l’Aura Tempestosa e l’Ira attiva.");
  const stats=stormStats(card,aura.choiceId);
  const initial=stats.choice!=="tundra" && aura.startedTurnKey===turnKey
    && (!turnKey || (meta.pcAttackState?.monkTurn?.bonus==="rage" && !meta.pcAttackState.monkTurn.stormEntry));
  const bonus=initial?null:monkBonusPlan(source,state,PULSE);
  if (bonus?.reason) throw new Error(bonus.reason);
  if (stats.choice==="mare" && conditionInstancesForMeta(meta).some(c=>c.active!==false && c.condition==="Accecato"))
    throw new Error("Serve una creatura visibile nel Mare.");
  const candidates=items.filter(i=>i.layer==="CHARACTER" && !i.attachedTo && (i.id!==sourceId || stats.choice==="tundra"));
  const ids=await idsWithinMetersOf(sourceId,candidates.map(i=>i.id),3,true);
  if (!isCurrentSceneEpoch(sceneEpoch)) throw new Error("Scena cambiata.");
  return {sceneEpoch,turnKey,state,meta,initial,bonus,stats,targets:candidates.filter(i=>ids.includes(i.id))};
}

export async function stormPulsePreview(request) {
  const {initial,stats,targets,turnKey}=await stormContext(request);
  return {...stats,initial,turnKey,targets:targets.map(({id,name})=>({id,name:name||id}))};
}

export async function resolveStormPulse(request) {
  const {sceneEpoch,turnKey,state,meta,initial,bonus,stats,targets}=await stormContext(request);
  const {sourceId,instanceId}=request;
  if (request.turnKey!==undefined && (request.turnKey!==turnKey || request.initial!==initial))
    throw new Error("Il turno è cambiato. Riapri l’aura.");
  const ids=[...new Set(request.targetIds || [])];
  if(request.choice && request.choice!==stats.choice || request.candidates &&
    (request.candidates.length!==targets.length || targets.some(t=>!request.candidates.includes(t.id))))
    throw new Error("Ambiente o bersagli cambiati. Aggiorna l’elenco.");
  const chosen=targets.filter(t=>ids.includes(t.id));
  if (ids.length!==chosen.length) throw new Error("Scegli solo creature entro 3 m nell’aura.");
  const rows=stormPulseChanges(stats,chosen,request);
  const eventId=classFeatureStateOperationId("storm");
  const updates=rows.filter(r=>r.change.changed).map(({item,change,mode})=>({
    itemId:item.id,hp:change.afterHP,hpMax:change.hpMax,tempHp:change.afterTempHp,
    hpIntent:{mode,amount:change.requested,eventId},
    expectedHP:metadataFieldExpectation(item.metadata[META_KEY],"hp"),
    expectedHPMax:metadataFieldExpectation(item.metadata[META_KEY],"hpMax"),
  }));
  const next={...meta.pcAttackState,version:1,...(bonus?{monkTurn:bonus.next}:{}),
    ...(initial && turnKey?{monkTurn:{...meta.pcAttackState.monkTurn,stormEntry:instanceId}}:{})};
  const label="Aura Tempestosa · "+stats.choice+" · "+(initial?"ingresso in Ira":"azione bonus");
  const options={sceneEpoch,kind:"class-feature",label,sourceId,targetIds:[...new Set([sourceId,...ids])],
    sceneMetadataPreconditions:["round","current"].map(field=>({key:STATE_KEY,field,value:state[field]})),
    metadataPatches:[{id:sourceId,fields:{
      pcAttackState:{mode:"set",expected:metadataFieldExpectation(meta,"pcAttackState"),value:next},
      classFeatureState:{mode:"set",expected:metadataFieldExpectation(meta,"classFeatureState"),value:meta.classFeatureState},
    }}],history:{kind:"class-feature",label,payload:{featureId:STORM_AURA,initial,choice:stats.choice,targetIds:ids,
      ...(stats.choice==="mare"?{roll:request.roll,save:request.save,dc:stats.dc}:{amount:stats.amount})}}};
  const operations=rows.flatMap(row=>row.ward?[row.ward.operation]:[]);
  if (updates.length) operations.push({type:"hp:set",updates});
  const result=requireAppliedEffectsMutation(await runEffectsMutation(operations,options));
  if (isCurrentSceneEpoch(sceneEpoch) && !result?.duplicate) {
    await refreshConditionLabels(options.targetIds);
    if (!initial) {
      const recipients=updates.map(update=>update.itemId);
      void emitMatchedClassFeatureVisual({featureId:STORM_AURA,casterId:sourceId,targetIds:recipients,
        facts:{element:stats.choice,gained:recipients},sceneEpoch,eventId});
    }
  }
}

export async function applyPrimalMaximum(sourceId,expectedMax) {
  const sceneEpoch=currentSceneEpoch();
  const [item]=await OBR.scene.items.getItems([sourceId]);
  const meta=item?.metadata?.[META_KEY];
  const hpMax=primalMaximum(meta);
  if (!hpMax || hpMax!==expectedMax) throw new Error("Verifica il massimo precedente e i punteggi del Barbaro.");
  const update={itemId:sourceId,hp:meta.hp,hpMax,expectedHP:metadataFieldExpectation(meta,"hp"),
    expectedHPMax:metadataFieldExpectation(meta,"hpMax")};
  requireAppliedEffectsMutation(await runEffectsMutation([{type:"hp:set",updates:[update]}],{
    sceneEpoch,kind:"class-feature",label:"Campione Primordiale · PF massimi "+meta.hpMax+" → "+hpMax,targetIds:[sourceId],
    metadataPatches:[{id:sourceId,fields:{initiativeCard:{mode:"assert",expected:metadataFieldExpectation(meta,"initiativeCard")}}}],
  }));
}

export async function resolveRelentlessRage(sourceId,choice,dc) {
  const sceneEpoch=currentSceneEpoch();
  const [item]=await OBR.scene.items.getItems([sourceId]);
  const meta=item?.metadata?.[META_KEY] || {};
  const pills=conditionInstancesForMeta(meta);
  if (!item || !rageSavePending(meta,pills) || !getEnabledClassFeatures(getInitiativeCard(item)).some(f=>f.id===RELENTLESS_RAGE_FEATURE_ID)
      || dc!==rageSaveDC(item) || !["passed","failed","decline"].includes(choice)) throw new Error("Ira Implacabile non disponibile o CD cambiata.");
  const rage=pills.find(c=>c.active!==false && c.effectId==="barbaro-ira");
  const passed=choice==="passed";
  const fields={};
  for (const key of [CLASS_FEATURE_STATE_FIELD,"initiativeCard","rageSaveDC",...(!passed ? ["hp"] : [])])
    fields[key]={mode:"assert",expected:metadataFieldExpectation(meta,key)};
  if (choice!=="decline") fields.rageSaveDC={mode:"set",value:dc+5,expected:fields.rageSaveDC.expected};
  const action=passed ? {type:"hp:set",updates:[{itemId:sourceId,hp:1,hpMax:meta.hpMax,tempHp:meta.tempHp,
    hpIntent:{mode:QUICK_HP_MODES.HEAL,amount:1,eventId:classFeatureStateOperationId("rage-save")},
    expectedHP:metadataFieldExpectation(meta,"hp"),expectedHPMax:metadataFieldExpectation(meta,"hpMax")}]}
    : beyondDeath(meta,pills) ? {type:"condition:add",targetIds:[sourceId],conditionName:"Ira Imperitura",
      options:{type:"automatic",effectId:BEYOND,expiry:{mode:"manual"},effectDetail:"Cosciente a 0 PF. Continua i TS contro morte."}}
    : {type:"condition:remove-instances",removals:[{itemId:sourceId,instanceId:rage.id}]};
  const label=choice==="decline" ? "rinuncia" : "TS Cos CD "+dc+(passed ? " superato" : " fallito");
  requireAppliedEffectsMutation(await runEffectsMutation([action],{sceneEpoch,kind:"class-feature",label:"Ira Implacabile · "+label,
    targetIds:[sourceId],metadataPatches:[{id:sourceId,fields}]}));
  await refreshConditionLabels([sourceId]);
}

async function initiativeRecoveryOptions(actor,expected) {
  const meta=actor.metadata[META_KEY],state=meta.pcAttackState;
  const event=state?.initiativeRecovery;
  const {turnKey,state:turn}=await currentTurnState();
  if(expected && ((event?.revision || "")!==expected.revision || turnKey!==expected.turn))
    throw new Error("Iniziativa cambiata. Verifica il tiro.");
  const revision=classFeatureStateOperationId("initiative");
  return {
    ...(turnKey?{sceneMetadataPreconditions:["round","current"].map(field=>({key:STATE_KEY,field,value:turn[field]}))}:{}),
    metadataPatches:[{id:actor.id,fields:{
      initiativeCard:{mode:"assert",expected:metadataFieldExpectation(meta,"initiativeCard")},
      initiative:{mode:"assert",expected:metadataFieldExpectation(meta,"initiative")},
      pcAttackState:{mode:"set",expected:metadataFieldExpectation(meta,"pcAttackState"),
        value:{...state,version:1,initiativeRecovery:{revision,eligible:[]}}}
    }}]
  };
}

export async function regainSuperiority(sourceId,featureId,expected) {
  const sceneEpoch=currentSceneEpoch();
  const [actor]=await OBR.scene.items.getItems([sourceId]);
  const operation=featureId===SUPERIOR_INSPIRATION?superiorInspiration(actor):relentlessOperation(actor,featureId);
  if (!operation || !isCurrentSceneEpoch(sceneEpoch)) throw new Error("Servono il tiro di iniziativa e la riserva vuota.");
  requireAppliedEffectsMutation(await runEffectsMutation([operation],{
    ...await initiativeRecoveryOptions(actor,expected),
    kind:"class-feature",label:featureId?getClassFeatureDefinition(featureId).name:"Implacabile",targetIds:[sourceId],sceneEpoch}));
}

export async function resolveMonkPrivilege(sourceId,featureId,instanceId,expected) {
  const sceneEpoch = currentSceneEpoch();
  const {monkHighLevelOperation} = await import("./monkDefenseCore.js");
  const [actor] = await OBR.scene.items.getItems([sourceId]);
  const operation = monkHighLevelOperation(actor,featureId,instanceId);
  if (!operation || !isCurrentSceneEpoch(sceneEpoch)) throw new Error("Verifica il privilegio, la condizione e il ki attuale.");
  const mutation = await runEffectsMutation([operation],{
    ...(operation.requireEmpty?await initiativeRecoveryOptions(actor,expected):{}),
    kind:"class-feature",label:getClassFeatureDefinition(featureId).name,targetIds:[sourceId],sceneEpoch,
  });
  requireAppliedEffectsMutation(mutation);
  if (featureId===STILLNESS && !mutation.duplicate && isCurrentSceneEpoch(sceneEpoch))
    showResolvedFeature(featureId,sourceId,[sourceId],classFeatureStateOperationId("stillness"),sceneEpoch);
  await refreshConditionLabels([sourceId]);
}

export async function applyMonkDiscipline({sourceId,featureId,targetId,ki,roll,outcome,prone,meters,guided=false}={}) {
  const sceneEpoch = currentSceneEpoch();
  const {planMonkDiscipline} = await import("./monkElementCore.js");
  const ids = await OBR.player.getSelection();
  if (targetId && (ids?.length!==1 || ids[0]!==targetId)) throw new Error("Selezione cambiata. Conferma di nuovo il bersaglio.");
  if (ids?.length !== 1 || ids[0] === sourceId) throw new Error("Seleziona solo la creatura bersaglio.");
  const feature = getClassFeatureDefinition(featureId);
  const {sourceItem:source, profile} = await loadEnabledClassFeatureSource(sourceId,feature);
  const [[target],dpi,scale,turn] = await Promise.all([OBR.scene.items.getItems(ids),OBR.scene.grid.getDpi(),
    OBR.scene.grid.getScale(),currentTurnState()]);
  if (!target || !isCurrentSceneEpoch(sceneEpoch)) throw new Error("Verifica scena e bersaglio.");
  const eventId = classFeatureStateOperationId("discipline");
  const plan = planMonkDiscipline({feature,source,target,profile,dpi,scale,turnState:turn.state,eventId,ki,roll,outcome,prone,meters});
  if (guided && meters && outcome==="failed") {
    delete plan.options.sideEffects;
    appendPush(plan.options.metadataPatches,{item:target,origin:source.position,event:eventId,spellId:featureId,
      title:feature.name,distance:meters,mode:featureId===WHIP?"closer":"away",optional:true});
  }
  plan.operations.unshift({type:"class-feature:adjust-resource",sourceId,operationId:eventId,
    pool:CLASS_FEATURE_RESOURCE_POOL_BY_ID.get(KI_POOL),characterBuild:profile.characterBuild,
    adjustment:{delta:-ki},kiAction:true,requireAvailable:true});
  const mutation = await runEffectsMutation(plan.operations,{...plan.options,sceneEpoch});
  requireAppliedEffectsMutation(mutation);
  if (!mutation.duplicate && isCurrentSceneEpoch(sceneEpoch)) {
    const point = target.position;
    void emitMatchedClassFeatureVisual({featureId,casterId:sourceId,targetIds:[target.id],eventId,lifecycleId:eventId,sceneEpoch,
      ...(point ? {preview:{type:"circle",start:point,destination:point}} : {}),
      facts:{outcomes:{[target.id]:outcome==="failed" && meters>0?"failed":"passed"}},impactIds:[target.id]})
      .catch(error=>console.warn("[monaco] disciplina:",error?.message || error));
  }
  await refreshConditionLabels([sourceId,target.id]);
}

export async function useMercy(request) {
  const {sourceId,targetId,featureId} = request;
  const sceneEpoch = currentSceneEpoch();
  const ids = [...new Set([sourceId,targetId])];
  const actors = await OBR.scene.items.getItems(ids);
  const source = actors.find(i=>i.id===sourceId);
  const target = actors.find(i=>i.id===targetId);
  if (!source || target?.layer!=="CHARACTER") throw classFeatureError("target-required");
  const sourceMeta = source.metadata[META_KEY];
  const meta = target.metadata?.[META_KEY] || {};
  const card = getInitiativeCard(source);
  const actor = sourceMeta.actorProfileId || card.actorProfileId;
  if (actor && targetId!==sourceId && actor===(meta.actorProfileId || meta.initiativeCard?.actorProfileId))
    throw new Error("Per curare te stesso seleziona il token della scheda.");
  if (!Number.isFinite(meta.hp) || !(meta.hpMax>0)) throw classFeatureError("hp-invalid");
  const turn = (await currentTurnState()).state;
  if (!isCurrentSceneEpoch(sceneEpoch)) throw new Error("Scena cambiata.");
  if(request.requireTouch && sourceId!==targetId) {
    await resolveTargetIds(sourceId,{targeting:{mode:"single-target",rangeMeters:1.5,excludeSource:true}},
      [targetId],card.characterBuild);
    if(!isCurrentSceneEpoch(sceneEpoch)) throw new Error("Scena cambiata.");
  }
  const {amount,removals,ki,next} = mercyPlan(source,target,turn,request);
  if(request.expectedKi!==undefined && ki!==request.expectedKi) throw new Error("Il costo della cura è cambiato. Controlla la Raffica.");
  const feature = getClassFeatureDefinition(featureId);
  const eventId = classFeatureStateOperationId("mercy");
  const operations = [];
  if (amount) {
    const change = calculateQuickHPChange({mode:QUICK_HP_MODES.HEAL,value:amount,hp:meta.hp,hpMax:meta.hpMax,tempHp:meta.tempHp});
    if (change.changed) operations.push({type:"hp:set",updates:[{
      itemId:targetId,hp:change.afterHP,hpMax:change.hpMax,tempHp:change.afterTempHp,
      hpIntent:{mode:QUICK_HP_MODES.HEAL,amount,eventId},expectedHP:metadataFieldExpectation(meta,"hp"),
      expectedHPMax:metadataFieldExpectation(meta,"hpMax"),
    }]});
  }
  if (removals.length) operations.push({type:"condition:remove-instances",targetIds:[targetId],
    removals:removals.map(instanceId=>({itemId:targetId,instanceId}))});
  if (!operations.length) throw new Error("Nessuna cura o condizione da applicare.");
  const spend = (poolId,n)=>operations.push({type:"class-feature:adjust-resource",sourceId,
    operationId:eventId+"-"+poolId,pool:CLASS_FEATURE_RESOURCE_POOL_BY_ID.get(poolId),
    characterBuild:card.characterBuild,adjustment:{delta:-n},requireAvailable:true});
  if (ki) spend("monaco-punti-ki",ki);
  if (featureId===ULTIMATE) spend(ULTIMATE+"-usi",1);
  const metadataPatches = next ? [{id:sourceId,fields:{pcAttackState:{mode:"set",
    expected:metadataFieldExpectation(sourceMeta,"pcAttackState"),value:{...sourceMeta.pcAttackState,version:1,monkTurn:next}}}}] : [];
  const result=requireAppliedEffectsMutation(await runEffectsMutation(operations,{sceneEpoch,kind:"class-feature",targetIds:ids,
    metadataPatches,label:feature.name+(request.flurry?" · Raffica":"")}));
  if (!result.duplicate && isCurrentSceneEpoch(sceneEpoch) && recoveredHp(result,targetId,meta.hp)) {
    if (featureId===ULTIMATE && meta.hp===0 && !isMatchedClassFeatureVisual(ULTIMATE)) {
      void emitMatchedSpellVisual({spellId:"revivify",casterId:sourceId,targetIds:[targetId],
        eventId,lifecycleId:eventId,sceneEpoch,persistent:false,facts:{revived:[targetId]}})
        .catch(error=>console.warn("[monaco] Misericordia Suprema:",error?.message || error));
    } else if (featureId===HEALING || (featureId===ULTIMATE && meta.hp===0)) {
      const flurry = request.flurry && getEnabledClassFeatures(card).some(entry=>entry.id===MERCY_FLURRY);
      showResolvedFeature(flurry?MERCY_FLURRY:featureId,sourceId,[targetId],eventId,sceneEpoch);
    }
  }
  await refreshConditionLabels(ids);
}

async function sunShieldContext(sourceId,targetId) {
  const sceneEpoch = currentSceneEpoch();
  const ids = targetId ? [sourceId,targetId] : [sourceId];
  const actors = await OBR.scene.items.getItems(ids);
  const source = actors.find(i=>i.id===sourceId);
  const target = actors.find(i=>i.id===targetId);
  if (!source || !getEnabledClassFeatures(getInitiativeCard(source)).some(f=>f.id===SHIELD))
    throw classFeatureError("feature-not-enabled");
  const turn = (await currentTurnState()).state;
  if (!isCurrentSceneEpoch(sceneEpoch)) throw new Error("Scena cambiata.");
  return {source,target,turn,options:{sceneEpoch,kind:"class-feature",label:"Scudo Solare",targetIds:ids}};
}

export async function toggleSunShield(sourceId,{expectedOff}={}) {
  const {source,turn,options} = await sunShieldContext(sourceId);
  const off = sunShieldOff(source);
  if(expectedOff!==undefined && !!off!==expectedOff) throw new Error("La luce è già cambiata. Controlla lo Scudo Solare.");
  const bonus = monkBonusPlan(source,turn,SHIELD);
  if (bonus?.reason) throw new Error(bonus.reason);
  const meta = source.metadata[META_KEY];
  if (bonus) options.metadataPatches = [{id:sourceId,fields:{pcAttackState:{mode:"set",
    expected:metadataFieldExpectation(meta,"pcAttackState"),value:{...meta.pcAttackState,version:1,monkTurn:bonus.next}}}}];
  const op = off ? {type:"condition:remove-instances",targetIds:[sourceId],removals:[{itemId:sourceId,instanceId:off.id}]}
    : {type:"condition:add",targetIds:[sourceId],conditionName:LIGHT_OFF,instanceIds:{[sourceId]:classFeatureStateOperationId("sun")},
      options:{sourceId,sourceName:source.name,type:"class-feature"}};
  requireAppliedEffectsMutation(await runEffectsMutation([op],options));
  await refreshConditionLabels([sourceId]);
}

// The GM identifies the newly summoned creatures. Never fall back to the caster
// when the selection is empty. The grant needs no lasting link to the token.
export async function protectWizardSummons(sourceId) {
  const sceneEpoch=currentSceneEpoch();
  if (await OBR.player.getRole()!=="GM") throw new Error("Comando riservato al GM.");
  const selection=async()=>[...new Set((await OBR.player.getSelection() || []).filter(id=>id!==sourceId))].sort();
  const ids=await selection();
  if (!ids.length) throw new Error("Seleziona le creature appena evocate.");
  const items=await OBR.scene.items.getItems([sourceId,...ids]);
  const source=items.find(item=>item.id===sourceId);
  if (!source || !getEnabledClassFeatures(getInitiativeCard(source)).some(f=>f.id===DURABLE_SUMMONS))
    throw new Error("Evocazioni Perduranti non disponibile.");
  const guard=(meta,field)=>({mode:"assert",expected:metadataFieldExpectation(meta,field)});
  const metadataPatches=[{id:sourceId,fields:{initiativeCard:guard(source.metadata[META_KEY],"initiativeCard")}}];
  const targetIds=[];
  for (const id of ids) {
    const item=items.find(row=>row.id===id);
    const meta=item?.metadata?.[META_KEY];
    if (!meta || item.layer!=="CHARACTER" || item.attachedTo || !Number.isFinite(meta.hp) || !(meta.hpMax>0))
      throw new Error("Seleziona creature con i PF tracciati.");
    const change=calculateQuickHPChange({mode:QUICK_HP_MODES.TEMP,value:30,hp:meta.hp,hpMax:meta.hpMax,tempHp:meta.tempHp});
    if (!change.changed || lockedTemporaryHpPill(meta)) continue;
    targetIds.push(id);
    metadataPatches.push({id,fields:{
      hp:{mode:"set",value:change.afterHP,expected:metadataFieldExpectation(meta,"hp")},
      hpMax:guard(meta,"hpMax"),tempHp:quickHPTempHpPatchField(meta,change.afterTempHp,metadataFieldExpectation(meta,"tempHp")),
      tempHpSource:{mode:meta.tempHpSource?"delete":"assert",expected:metadataFieldExpectation(meta,"tempHpSource")},
      conditions:guard(meta,"conditions"),
    }});
  }
  if (!targetIds.length) throw new Error("Le creature selezionate hanno già PF temporanei sufficienti o vincolati.");
  if (JSON.stringify(await selection())!==JSON.stringify(ids) || !isCurrentSceneEpoch(sceneEpoch))
    throw new Error("Selezione cambiata. Verifica le creature evocate.");
  requireAppliedEffectsMutation(await runEffectsMutation([],{sceneEpoch,kind:"class-feature",sourceId,
    targetIds,label:"Evocazioni Perduranti",metadataPatches}));
  await refreshConditionLabels(targetIds);
}

export async function markWizardThralls(sourceId) {
  const sceneEpoch=currentSceneEpoch();
  if (await OBR.player.getRole()!=="GM") throw new Error("Comando riservato al GM.");
  const selection=async()=>[...new Set((await OBR.player.getSelection() || []).filter(id=>id!==sourceId))].sort();
  const ids=await selection();
  if (!ids.length) throw new Error("Seleziona i non morti appena creati.");
  const {revisedCreatureType}=await import("./rangerRevised.js");
  const items=await OBR.scene.items.getItems([sourceId,...ids]);
  const source=items.find(i=>i.id===sourceId);
  const card=source && getInitiativeCard(source);
  const level=thrallLevel(card);
  if (!level) throw new Error("Servitori Non Morti non disponibile.");
  const bonus=proficiencyBonusForLevel(totalCharacterLevel(card.characterBuild));
  const guard=(item,keys)=>({id:item.id,fields:Object.fromEntries(keys.map(key=>
    [key,{mode:"assert",expected:metadataFieldExpectation(item.metadata[META_KEY],key)}]))});
  const metadataPatches=[guard(source,["initiativeCard"])];
  const operations=ids.map(id=>{
    const item=items.find(i=>i.id===id);
    const meta=item?.metadata?.[META_KEY];
    if (!meta || item.layer!=="CHARACTER" || item.attachedTo || !Number.isFinite(meta.hp) || !(meta.hpMax>0))
      throw new Error("Seleziona i non morti con PF tracciati.");
    const type=revisedCreatureType(item);
    if (type && type!=="undead") throw new Error(item.name+" non è un non morto.");
    if (thrallMark(meta)) throw new Error(item.name+" ha già il beneficio di Servitori Non Morti.");
    metadataPatches.push(guard(item,["initiativeCard","creatureType","creatureTypeName","creatureTypeLabel","hp","hpMax","conditions"]));
    return {type:"condition:add",targetIds:[id],conditionName:"Servitori Non Morti",
      options:{sourceId,sourceName:source.name,effectId:THRALLS,type:"class-feature",expiry:{mode:"manual"},manualRemoval:true,
        effectDetail:"PF massimi +"+level+" · Danni con armi +"+bonus,
        mechanics:{maxHp:{amount:level,raisesCurrent:meta.hp>=meta.hpMax,stack:THRALLS},thrallBonus:bonus}}};
  });
  if (JSON.stringify(await selection())!==JSON.stringify(ids) || !isCurrentSceneEpoch(sceneEpoch))
    throw new Error("Selezione cambiata. Verifica i non morti.");
  requireAppliedEffectsMutation(await runEffectsMutation(operations,{sceneEpoch,kind:"class-feature",sourceId,
    targetIds:ids,label:"Servitori Non Morti",metadataPatches}));
  await refreshConditionLabels(ids);
}

// Manual fallback for creatures the GM placed outside the summon picker.
// Only that explicit selection becomes a summon, with one removable maximum-HP effect.
export async function markShepherdSummons(sourceId) {
  const epoch=currentSceneEpoch();
  if (await OBR.player.getRole()!=="GM") throw new Error("Comando riservato al GM.");
  const ids=[...new Set((await OBR.player.getSelection() || []).filter(id=>id!==sourceId))];
  if (!ids.length) throw new Error("Seleziona le bestie o i folletti evocati dal Druido.");
  const {revisedCreatureType}=await import("./rangerRevised.js");
  const read=async()=>{
    const items=await OBR.scene.items.getItems([sourceId,...ids]);
    const source=items.find(i=>i.id===sourceId);
    if (!source || !getEnabledClassFeatures(getInitiativeCard(source)).some(f=>f.id===MIGHTY_SUMMONER))
      throw new Error("Evocatore Possente non disponibile.");
    const targets=ids.map(id=>{
      const item=items.find(i=>i.id===id);
      const meta=item?.metadata?.[META_KEY];
      if (!meta || item.layer!=="CHARACTER" || item.attachedTo || !Number.isFinite(meta.hp) || !(meta.hpMax>0))
        throw new Error("Seleziona creature con i PF tracciati.");
      const type=revisedCreatureType(item);
      if (type && !["beast","fey"].includes(type)) throw new Error(item.name+" non è una bestia o un folletto.");
      if (shepherdSummon(meta)) throw new Error(item.name+" ha già Evocatore Possente.");
      return {id,name:item.name,count:speciesTargetHitDice(meta)};
    });
    return {source,targets};
  };
  const {source,targets}=await read();
  const operations=[];
  for (const target of targets) {
    let count=target.count;
    if (count===null) {
      const value=await askGame(OBR,{actorId:sourceId,targetIds:ids,checkSelection:true,
        title:"Evocatore Possente",subject:target.name,action:"Conferma",
        field:{label:"Dadi Vita · 0 se assenti",integer:true,min:0,max:1000}});
      if (value==null) throw new Error("Evocazione annullata.");
      count=Number(value);
    }
    const mechanics=count ? {maxHp:{amount:2*count,raisesCurrent:true,stack:MIGHTY_SUMMONER}} : {};
    operations.push({type:"condition:add",targetIds:[target.id],conditionName:"Evocatore Possente",
      options:{sourceId,sourceName:source.name,effectId:MIGHTY_SUMMONER,type:"class-feature",expiry:{mode:"manual"},
        manualRemoval:true,mechanics}});
  }
  if (!isCurrentSceneEpoch(epoch) || JSON.stringify((await read()).targets)!==JSON.stringify(targets))
    throw new Error("Evocazioni cambiate. Ricontrolla le pedine.");
  requireAppliedEffectsMutation(await runEffectsMutation(operations,{sceneEpoch:epoch,sourceId,kind:"class-feature",
    label:"Evocatore Possente",targetIds:ids}));
  await refreshConditionLabels(ids);
}

export async function unarmedGrapple({sourceId,targetIds,value}) {
  const sceneEpoch=currentSceneEpoch();
  if (!Number.isInteger(value) || value<1 || value>4) throw new Error("Indica il risultato di 1d4.");
  const selected=(targetIds || await OBR.player.getSelection() || []).filter(id=>id!==sourceId);
  if (selected.length!==1) throw new Error("Scegli una creatura afferrata.");
  const ids=[sourceId,...selected];
  const actors=await OBR.scene.items.getItems(ids);
  const source=actors.find(i=>i.id===sourceId),target=actors.find(i=>i.id===selected[0]);
  const {state,turnKey}=await currentTurnState();
  if (!turnKey || initiativeTurnCreatureId(state)!==sourceId) throw new Error("Solo all’inizio del tuo turno.");
  if (!source || !getEnabledClassFeatures(getInitiativeCard(source)).some(f=>(f.sourceFeatureId || f.id)===UNARMED_STYLE))
    throw classFeatureError("feature-not-enabled");
  const sourceMeta=source.metadata[META_KEY], prior=sourceMeta.pcAttackState;
  const actions=prior?.turnActions?.turnKey===turnKey ? prior.turnActions : {turnKey};
  if (actions.grappleDamage) throw new Error("Danno della presa già applicato nel turno.");
  const meta=target?.metadata?.[META_KEY] || {};
  if (!target || !conditionInstancesForMeta(meta).some(c=>c.active!==false && c.sourceId===sourceId && (c.condition || c.name)==="Afferrato"))
    throw new Error("Scegli una creatura afferrata da te.");
  const ward=absorbWard(target,value);
  const amount=componentDamageAfterDefense(ward?.remaining ?? value,"full",damageDefenseFor(damageDefensesForItem(target,META_KEY),"bludgeoning"));
  const operations=ward?[ward.operation]:[];
  if (amount) {
    if (!Number.isFinite(meta.hp) || !(meta.hpMax>0)) throw classFeatureError("hp-invalid");
    const change=calculateQuickHPChange({mode:"damage",value:amount,hp:meta.hp,hpMax:meta.hpMax,tempHp:meta.tempHp});
    operations.push({type:"hp:set",updates:[{itemId:target.id,hp:change.afterHP,hpMax:change.hpMax,tempHp:change.afterTempHp,
      hpIntent:{mode:"damage",amount,eventId:classFeatureStateOperationId("grapple")},
      expectedHP:metadataFieldExpectation(meta,"hp"),expectedHPMax:metadataFieldExpectation(meta,"hpMax")}]});
  }
  const metadataPatches=[{id:sourceId,fields:{pcAttackState:{mode:"set",expected:metadataFieldExpectation(sourceMeta,"pcAttackState"),
    value:{...prior,version:1,turnActions:{...actions,grappleDamage:true}}}}}];
  requireAppliedEffectsMutation(await runEffectsMutation(operations,{sceneEpoch,kind:"class-feature",label:"Danno della presa"+wardAbsorptionText(ward),targetIds:ids,metadataPatches}));
  await refreshConditionLabels(ids);
  return amount;
}

export async function sunShieldReaction(sourceId,targetId) {
  const {source,target,turn,options} = await sunShieldContext(sourceId,targetId);
  if (!target || target.layer !== "CHARACTER" || sourceId===targetId) throw classFeatureError("target-required");
  if (sunShieldOff(source)) throw new Error(LIGHT_OFF);
  const wis = abilityModifier(getInitiativeCard(source).abilityModifiers,"wis");
  if (wis===null) throw new Error("Indica il modificatore di Saggezza.");
  const meta = target.metadata?.[META_KEY] || {};
  const reaction = planReactionSpend({casterId:sourceId,casterName:source.name,
    conditions:source.metadata[META_KEY].conditions,initiativeState:turn});
  if (reaction.alreadyUsed) throw new Error(reaction.message);
  const operations = [...reaction.operations];
  const incoming=Math.max(0,5+wis);
  const ward=absorbWard(target,incoming);
  if (ward) operations.push(ward.operation);
  const amount = componentDamageAfterDefense(ward?.remaining ?? incoming,"full",damageDefenseFor(damageDefensesForItem(target,META_KEY),"radiant"));
  if (amount) {
    if (!Number.isFinite(meta.hp) || !(meta.hpMax>0)) throw classFeatureError("hp-invalid");
    const change = calculateQuickHPChange({mode:"damage",value:amount,hp:meta.hp,hpMax:meta.hpMax,tempHp:meta.tempHp});
    operations.push({type:"hp:set",updates:[{itemId:targetId,hp:change.afterHP,hpMax:change.hpMax,tempHp:change.afterTempHp,
      hpIntent:{mode:"damage",amount,eventId:classFeatureStateOperationId("sun")},
      expectedHP:metadataFieldExpectation(meta,"hp"),expectedHPMax:metadataFieldExpectation(meta,"hpMax")}]});
  }
  if (operations.length) {
    const result = requireAppliedEffectsMutation(await runEffectsMutation(operations,{...options,label:options.label+wardAbsorptionText(ward)}));
    if (amount && !result.duplicate && isCurrentSceneEpoch(options.sceneEpoch)) {
      const eventId = classFeatureStateOperationId("radiance");
      void emitMatchedClassFeatureVisual({featureId:SHIELD,casterId:sourceId,targetIds:[targetId],eventId,lifecycleId:eventId,
        sceneEpoch:options.sceneEpoch,facts:{cue:"hit"},impactIds:[targetId]})
        .catch(error=>console.warn("[monaco] scudo:",error?.message || error));
    }
  }
  await refreshConditionLabels(options.targetIds);
  return amount;
}

// A post-hit prompt is valid only for the attack that produced it, including after an Undo in another window.
async function triggeringAttack(attackerId,attackInstanceId,targetId) {
  if(!attackerId || !attackInstanceId) return [];
  const [actor]=await OBR.scene.items.getItems([attackerId]);
  const meta=actor?.metadata?.[META_KEY];
  const last=meta?.pcAttackState?.lastAttack;
  if(last?.attackInstanceId!==attackInstanceId || (last.targetId!==targetId && !last.targetIds?.includes(targetId)))
    throw new Error("Il colpo è stato annullato o sostituito.");
  return [{id:attackerId,fields:{pcAttackState:{mode:"assert",expected:metadataFieldExpectation(meta,"pcAttackState")}}}];
}

export async function resolvePactIntervention({ sourceId, featureId, damage, meters, guided=false, targetId, linkedId, expectedTurn,attackerId,
  sceneEpoch=currentSceneEpoch(), attackInstanceId }) {
  if(!targetId) {
    const ids = await OBR.player.getSelection();
    if (ids?.length !== 1) throw new Error("Seleziona solo la creatura interessata.");
    targetId=ids[0];
  }
  const turn=await currentTurnState();
  if(expectedTurn!==undefined && turn.turnKey!==expectedTurn) throw new Error("Turno cambiato.");
  const itemIds = [...new Set([sourceId,targetId])];
  const items = await OBR.scene.items.getItems(itemIds);
  const target = items.find(t => t.id === targetId);
  const source = items.find(t => t.id === sourceId);
  if (!source || target?.layer !== "CHARACTER" || target.attachedTo) throw classFeatureError("target-required");
  const profile = getInitiativeCard(source);
  const feature = getClassFeatureDefinition(featureId);
  if (!feature || !getEnabledClassFeatures(profile).some(f => invocationRuleId(f) === featureId)) {
    throw classFeatureError("feature-not-enabled");
  }
  if (featureId!==PROTECT) {
    const {creatureCanReact}=await import("./reactionCandidatesCore.js");
    if (!creatureCanReact(source)) throw new Error("Serve una reazione disponibile.");
    if (featureId===REBUKE) {
      const {hasEffectiveCondition}=await import("./conditionRulesCore.js");
      if (hasEffectiveCondition(conditionInstancesForMeta(source.metadata?.[META_KEY]),"Accecato"))
        throw new Error("Devi poter vedere l’attaccante.");
    }
  }
  const pact = warlockPact(profile);
  const meta = target.metadata?.[META_KEY] || {};
  const sourceMeta = source.metadata?.[META_KEY] || {};
  // Two mirrors would sync different parts of the same profile back over one another.
  const actor = sourceMeta.actorProfileId || profile.actorProfileId;
  if (sourceId !== targetId && actor && actor === (meta.actorProfileId || meta.initiativeCard?.actorProfileId)) {
    throw new Error("Due token dello stesso personaggio. Per proteggere te stesso collega e seleziona il token della scheda.");
  }
  if (featureId === PROTECT && sourceMeta[CLASS_FEATURE_STATE_FIELD]?.resources?.[feature.resourceCosts[0].poolId]?.current === 0) {
    throw new Error("Dono del Protettore già usato. Occorre un riposo lungo.");
  }
  let distance, move, pushOrigin;
  if (featureId === REBUKE) {
    const wearerId = pact.data.links?.find(l => l.field === "wearer")?.id;
    const [wearer] = wearerId ? await OBR.scene.items.getItems([wearerId]) : [];
    if ((linkedId && linkedId!==wearerId) || wearer?.layer!=="CHARACTER" || wearer.attachedTo || wearerId === targetId || sourceId === targetId) throw new Error("Verifica portatore e attaccante nella scena.");
    const [dpi,scale] = await Promise.all([OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);
    if (dpi > 0 && scale?.parsed?.multiplier > 0) distance = reactionDistanceFunction({ dpi,scale })(source,target);
    pushOrigin=wearer.position;
    if (meters) move = pushAway({ source:wearer,target,meters,dpi,scale });
  }
  const ward=absorbWard(target,featureId===REBUKE ? pact.limit : featureId===INVEST && Number.isSafeInteger(damage) ? damage : 0);
  const { mode,amount } = pactIntervention({ featureId,pact,targetId,hp:meta.hp,damage,distance,ward,
    defenses:featureId === REBUKE ? damageDefensesForItem(target,META_KEY) : undefined });
  const eventId = attackInstanceId ? [attackInstanceId,"pact",featureId,sourceId,targetId].join(":") : classFeatureStateOperationId("pact");
  const operations = ward ? [ward.operation] : [];
  if (featureId === PROTECT) {
    operations.push({ type:"class-feature:adjust-resource", sourceId, operationId:eventId,
      pool:CLASS_FEATURE_RESOURCE_POOL_BY_ID.get(feature.resourceCosts[0].poolId), characterBuild:profile.characterBuild,
      adjustment:{delta:-1}, requireAvailable:true });
  } else if (featureId===INVEST && getEnabledClassFeatures(profile).some(f=>f.id===INVEST)) {
    const {planReactionFeatureSpend}=await import("./reactionFeatureRuntime.js");
    const spend=planReactionFeatureSpend({reactorItem:source,initiativeState:turn.state,operationId:eventId,
      reaction:{featureId,reactionId:"chain-investment",reactorId:sourceId,targetId}});
    if(!spend.ok) throw new Error(spend.message);
    operations.push(...spend.operations);
  } else {
    const reaction = planReactionSpend({ casterId:sourceId, casterName:source.name,
      conditions:source.metadata?.[META_KEY]?.conditions, initiativeState:turn.state });
    if (reaction.alreadyUsed) throw new Error(reaction.message);
    operations.push(...reaction.operations);
  }
  if (amount) {
    if (!Number.isFinite(meta.hp) || !(meta.hpMax > 0)) throw classFeatureError("hp-invalid");
    const change = calculateQuickHPChange({ mode,value:amount,hp:meta.hp,hpMax:meta.hpMax,tempHp:meta.tempHp });
    operations.push({ type:"hp:set", updates:[{ itemId:targetId,hp:change.afterHP,hpMax:change.hpMax,
      tempHp:change.afterTempHp, hpIntent:{mode,amount,eventId}, expectedHP:metadataFieldExpectation(meta,"hp"),
      expectedHPMax:metadataFieldExpectation(meta,"hpMax") }] });
  }
  if (!isCurrentSceneEpoch(sceneEpoch)) throw new Error("Scena cambiata. Riapri la scheda.");
  if (!operations.length && !move) return;
  const pushes=[];
  if (guided && move) {
    appendPush(pushes,{item:target,origin:pushOrigin,event:eventId,spellId:featureId,title:feature.name,
      mode:"away",distance:meters,optional:true});
    move=null;
  }
  const mutation = await runEffectsMutation(operations, {
    kind:"class-feature", label:feature.name+wardAbsorptionText(ward), targetIds:itemIds, sceneEpoch, commandId:eventId,
    metadataPatches:[{id:sourceId,fields:{
      initiativeCard:{mode:"assert",expected:metadataFieldExpectation(sourceMeta,"initiativeCard")},
      conditions:{mode:"assert",expected:metadataFieldExpectation(sourceMeta,"conditions")}}},
      ...pushes,...await triggeringAttack(attackerId,attackInstanceId,linkedId),
      ...(amount?[{id:targetId,fields:{tempHp:{mode:"assert",expected:metadataFieldExpectation(meta,"tempHp")}}}]:[])],
    ...(turn.turnKey?{sceneMetadataPreconditions:["round","current"].map(field=>({key:STATE_KEY,field,value:turn.state[field]}))}:{}),
    ...(move ? { sideEffects:[{...move,operationId:eventId}] } : {}),
  });
  requireAppliedEffectsMutation(mutation);
  await refreshConditionLabels(itemIds);
}

// Old sheets may hold multiple uses. Retire only this Ranger’s marks, even
// when a marked token is gone. The rest command also owns the resource reset.
function replaceAnimatedItem(state) {
  return replaceUniqueEffect(state,ANIMATE_ITEM);
}

function replaceUniqueEffect(state,featureId) {
  const prior=normalizeClassFeatureState(state).instances.filter(i=>i.featureId===featureId);
  for (const i of prior) state=planClassFeatureDeactivation(state,i.instanceId).state;
  return {state,operations:prior.length?[{type:"condition:remove-parent-effects",conditionTypes:["class-feature"],
    parentEffectIds:prior.map(i=>i.instanceId)}]:[]};
}

function endRestFeatures(state,features=[PREY,THIRD_EYE,HYPNOTIC_GAZE]) {
  const prior=normalizeClassFeatureState(state).instances.filter(i=>features.includes(i.featureId));
  const endRestIds=prior.map(i=>i.instanceId);
  for (const id of endRestIds) state=planClassFeatureDeactivation(state,id).state;
  const operations=endRestIds.length?[{type:"condition:remove-parent-effects",parentEffectIds:endRestIds,conditionTypes:["class-feature"]}]:[];
  return {state,operations,endRestIds};
}

export async function inspectUndead(sourceId,targetIds) {
  const feature=getClassFeatureDefinition(TURN_UNDEAD);
  const {profile}=await loadEnabledClassFeatureSource(sourceId,feature);
  if (!getEnabledClassFeatures(profile).some(f=>f.id===DESTROY_UNDEAD)) throw new Error("Distruggere Non Morti non disponibile.");
  const ids=await resolveTargetIds(sourceId,feature,targetIds,profile.characterBuild);
  const {inspectFailures}=await import("./clericTurning.js");
  return inspectFailures(OBR,profile,ids,(await currentTurnState()).turnKey);
}

export async function activateClassFeature({
  mindPayment = "",
  askArmor,
  askPresence,
  askReplacement,
  healing = null,
  cavalcade = null,
  undead = null,
  majesty = null,
  meditation = null,
  duplicateFocus = "",
  animalConfig = null,
  restoreCompanionKey = "",
  visibleTarget = false,
  protectedTarget = false,
  contest = null,
  wildDice,
  backlash,
  runeSave="",
  presenceSave="failed",
  vineSave="failed",
  withVisage = false,
  burst = null,
  renewInstanceId = "",
  weaponId = "",
  requireInactive = false,
  expectedTurn,
  expectedCube,
  expectedSpirit,
  askWildfire,
  makeImage,
  expectedSamurai,
  expectedWhisperCost,
  checkTotal,
  armorRecipient,
  sourceId,
  featureId,
  targetIds,
  deflectionAttack = null,
  choiceId,
  autoChoiceIds = {},
  // The die rolled at the table for an automatic choice that gives temporary hit points (Wild Surge's Shadowy
  // Tendrils, 1d12 on entering Rage), by child feature.
  autoChoiceValues = {},
  suppressAutoActivation = false,
  value,
  // Lotto W6: the spell slot a feature spends (Combat Wild Shape's healing).
  slotLevel = null,
  slotPact = false,
  mode = "heal",
  slotConfirmed = false,
  conditionCount = 0,
  cleanseIds,
  spellInstanceId = "",
  spellName = "",
  spellId = "",
  spellMode = "",
  spellLevelConfirmed = false,
  deniedCast = null,
  resourceValues = {},
  featureOverride = null,
  sceneEpoch = null,
  damage = "",
  hit = true,
  spendReaction = true,
  position = null,
  trinketId = "",
  psiCheck = null,
  luckCheck = null,
  // The Ranger made the triggering save unless the GM chose a different creature.
  passedById = "",
  twistSave = "failed",
  // Trasformazioni, lotto W2a: the form chosen in the attack console (prepareTransformationFeatureActivation).
  transformationForm = null,
  // 16/11/2026: its portrait on the token ({ url, width, height }), when chosen in the console.
  transformationPortrait = null,
} = {}) {
  const originEpoch = Number.isInteger(sceneEpoch) ? sceneEpoch : currentSceneEpoch();
  let feature = featureOverride || getClassFeatureDefinition(featureId);
  if (feature?.id===BLAZING_REVIVAL) return blazingRevival(sourceId,originEpoch);
  if (feature?.id===HIDDEN_PATHS || feature?.id===IMPLOSION || feature?.id===TRANSPOSITION) throw new Error("Scegli la destinazione dalla scheda.");
  if (feature?.id===PRIMAL_BEAST) throw new Error("Scegli una forma nella scheda del Ranger.");
  if (!featureOverride && feature?.runtimeSupport?.adapter === "spell-thief") {
    const prepared = prepareSpellThiefFeatureActivation({
      feature,
      spellId,
      spellName,
      mode: spellMode,
      spellLevelConfirmed,
    });
    const result = await activateClassFeature({
      sourceId,
      featureId,
      targetIds,
      choiceId: prepared.choiceId,
      autoChoiceIds,
      autoChoiceValues,
      suppressAutoActivation,
      resourceValues,
      featureOverride: prepared.feature,
      deniedCast,
      sceneEpoch: originEpoch,
    });
    return {
      ...result,
      spell: prepared.spell,
      spellMode: prepared.mode,
    };
  }
  let { sourceItem, profile } = await loadEnabledClassFeatureSource(sourceId, feature);
  const manifest=feature.id===wizard.mind && mode==="manifest";
  const projectMind=feature.id===wizard.mind && !manifest;
  if (manifest) feature=manifestUse(feature,profile,getClassFeatureState(sourceItem),mindPayment);
  if ((projectMind || feature.id===wizard.text) && !liveMind(getClassFeatureState(sourceItem)))
    throw new Error("Serve una Mente Manifesta attiva.");
  if (feature.id===wizard.mind && astralState(sourceItem).blocked)
    throw new Error("Non puoi agire mentre sei incapacitato.");
  if (feature.id===WILD_COMPANION) {
    const meta=sourceItem.metadata[META_KEY];
    const reason=rageCastingBlock(meta) || spellCastingLimit(meta,"find-familiar");
    if (reason) throw new Error(reason);
    const level=profile.characterBuild.find(c=>c.classId==="druido").level;
    feature={...feature,duration:{rounds:Math.floor(level/2)*600}};
  }
  if (feature.id===WAR_PRIEST) throw new Error("Usa Sacerdote di Guerra in Attacchi.");
  if (feature.id===INTERVENTION) {
    const state=getClassFeatureState(sourceItem);
    if (state.instances.some(i=>i.featureId===INTERVENTION)) throw new Error("Devono passare sette giorni dall’intervento.");
    if (!classFeatureResourceStatus(feature,profile,state).ready) throw new Error("Serve un riposo lungo.");
    if (astralState(sourceItem).blocked) throw new Error("Non puoi agire mentre sei incapacitato.");
    if (automaticIntervention(profile)) mode="success";
    if (!["success","failure"].includes(mode)) throw new Error("Conferma l’esito di Intervento Divino.");
    // A failed request uses the long-rest pool. The GM ends a successful wait on the campaign calendar.
    if (mode==="success") feature={...feature,trackingMode:"active",resourceCosts:[]};
  }
  const captureShadow=feature.id===WHISPER_MANTLE && mode==="capture";
  if (captureShadow) feature={...feature,name:"Cattura dell’ombra",activation:{primary:"reazione"},trackingMode:"instant",
    duration:{rounds:null},effectPlan:{kind:"none"},resourceCosts:[{poolId:shadowPool.id,amount:1}]};
  if (feature.id===FULL_OF_STARS) throw new Error("Manto di Stelle si applica automaticamente in Forma Siderale.");
  if (feature.id===WHISPER_MANTLE && !captureShadow && !shadowCount(sourceItem))
    throw new Error("Non hai un’ombra da usare.");
  if (feature.id===CREATE_ITEM || feature.id===ANIMATE_ITEM) {
    const state=getClassFeatureState(sourceItem);
    feature=creationUse(feature,profile,classFeatureResourceStatus(feature,profile,state).ready,
      spellSlotStatus(profile.characterBuild,state.resources),slotLevel,slotPact);
  }
  if (feature.id===PRIMEVAL) feature=primevalUse(feature,profile,getClassFeatureState(sourceItem),slotLevel,slotPact);
  if (feature.id===PSYCHIC_WHISPERS || feature.id===VEIL) {
    const {hasEffectiveCondition}=await import("./conditionRulesCore.js");
    if (feature.id===PSYCHIC_WHISPERS && hasEffectiveCondition(conditionInstancesForMeta(sourceItem.metadata?.[META_KEY]),"Accecato"))
      throw new Error("Devi poter vedere i destinatari.");
    if(feature.id===PSYCHIC_WHISPERS && expectedWhisperCost!==undefined) {
      const cost=getClassFeatureState(sourceItem).resources?.[feature.id+"-usi"]?.current===0?1:0;
      if(expectedWhisperCost!==cost) throw new Error("Il costo dei Sussurri è cambiato. Controlla la riserva.");
    }
    feature=soulPowerUse(feature,profile,getClassFeatureState(sourceItem),value,
      proficiencyBonusForLevel(totalCharacterLevel(profile.characterBuild)));
  }
  if (feature.id===STROKE && luckCheck) strokeCheck(luckCheck);
  if (feature.id===KNACK) {
    if (!classFeatureResourceStatus(feature,profile,getClassFeatureState(sourceItem)).ready)
      throw new Error("Nessun dado psionico disponibile.");
    const check=psiBoost(profile,psiCheck);
    if (!check.success) return check;
  }
  // The aspect the sheet fixes (Otherworldly Wings): kept with the use, so that everyone draws the same one again.
  choiceId = featureLook(feature.id, getEnabledClassFeatures(profile).map((entry) => entry.id)) || choiceId;
  if (feature.id===SPELL_THIEF && feature.trackingMode==="active" && getSpellDefinition(choiceId)?.level>theftLimit(profile))
    throw new Error("Incantesimo di livello troppo alto. Scegli solo effetto negato.");
  if ((feature.id===WILD_SURGE && choiceId==="1") || (feature.id==="barbaro-ira" && autoChoiceIds?.[WILD_SURGE]==="1")) {
    const roll=Number(feature.id===WILD_SURGE ? value : autoChoiceValues?.[WILD_SURGE]);
    if (!Number.isInteger(roll) || roll<1 || roll>12) throw new Error("Viti Oscure · inserisci 1d12 per i PF temporanei.");
  }
  if (wildDice && (feature.id===WILD_SURGE || feature.id==="barbaro-ira")) {
    const error=controlledError(feature.id===WILD_SURGE ? choiceId : autoChoiceIds?.[WILD_SURGE],
      wildDice,getEnabledClassFeatures(profile).some(f=>f.id===CONTROLLED));
    if (error) throw new Error(error);
  }
  if (feature.id===EAGLE_SPIRIT && profile.barbarianEquipment==="heavy") throw new Error("Spirito dell’Aquila non disponibile in armatura pesante.");
  if (feature.id===FANATIC && !getClassFeatureState(sourceItem).instances.some(i=>i.featureId==="barbaro-ira"))
    throw new Error("Concentrazione Fanatica richiede Ira attiva.");
  if (feature.id===FLOURISH && conditionInstancesForMeta(sourceItem.metadata?.[META_KEY])
    .some(c=>c.effectId===FLOURISH && c.active!==false)) throw new Error("Velocità del Virtuosismo già applicata.");
  if (feature.id===FAITHFUL_SUMMONS && !faithfulTrigger(sourceItem))
    throw new Error("Evocazioni Fedeli richiede 0 PF o incapacità involontaria.");
  if ([SPIRIT_TOTEM,SPREAD,STARRY].includes(feature.id) && astralState(sourceItem).blocked)
    throw new Error(feature.id!==SPIRIT_TOTEM?"Non puoi agire mentre sei incapacitato.":"Non puoi evocare lo spirito mentre sei incapacitato.");
  if (feature.id===UNBREAKABLE && astralState(sourceItem).blocked) throw new Error("Non puoi attivare Maestà Inviolabile mentre sei incapacitato.");
  if (feature.id===THIRD_EYE && astralState(sourceItem).blocked) throw new Error("Non puoi aprire il Terzo Occhio mentre sei incapacitato.");
  if ([NIGHT_STEPS,TIDE].includes(feature.id) && astralState(sourceItem).blocked) throw new Error("Non puoi volare mentre sei incapacitato.");
  if (feature.id===ZEALOUS && astralState(sourceItem).blocked) throw new Error("Non puoi gridare mentre sei incapacitato.");
  if (feature.id==="barbaro-ira" && astralState(sourceItem).blocked) throw new Error("Non puoi entrare in Ira mentre sei incapacitato.");
  if (feature.id===HUNT) {
    if (conditionInstancesForMeta(sourceItem.metadata?.[META_KEY]).some(c=>c.active!==false && c.condition==="Accecato"))
      throw new Error("Per la Caccia devi vedere le creature scelte.");
    const maxTargets=Math.max(1,abilityModifier(profile.abilityModifiers,"con")??1);
    feature={...feature,targeting:{...feature.targeting,maxTargets}};
  }
  if (feature.id===BULWARK) {
    if (astralState(sourceItem).blocked) throw new Error("Non puoi usare il Baluardo mentre sei incapacitato.");
    const maxTargets=Math.max(1,abilityModifier(profile.abilityModifiers,"int")??1);
    const poolId=psiCost(sourceItem,BULWARK).pool.id;
    feature={...feature,targeting:{...feature.targeting,maxTargets},resourceCosts:[{poolId,amount:1}]};
  }
  if (astralForm(feature.id) && astralState(sourceItem).blocked) throw new Error("Non puoi evocare il Sé Astrale mentre sei incapacitato.");
  if (feature.id===GIANT && choiceId==="huge" && !getEnabledClassFeatures(profile).some(f=>f.id===COLOSSUS))
    throw new Error("La taglia Enorme richiede Colosso Runico.");
  feature=maneuverTargeting(feature);
  if (feature.id===BOND) {
    const weapon=bondedWeapons(profile.quickActions).find(a=>a.id===weaponId);
    if (!weapon) throw new Error("Scegli un’arma vincolata nella scheda.");
    feature={...feature,name:feature.name+" · "+weapon.label};
  }
  const escapedVines=feature.id===VINES && vineSave==="passed";
  if (feature.id===VINES && !["passed","failed"].includes(vineSave)) throw new Error("Indica l’esito del TS di Collera della Natura.");
  if (escapedVines) feature={...feature,name:feature.name+" · TS superato",effectPlan:null,trackingMode:"instant"};
  if (feature.id === SACRED_WEAPON) feature = consecrate(feature,profile,choiceId);
  if (feature.id === SHARPEN) feature = sharpenFeature(feature,profile,weaponId,value);
  const recoverSlot=feature.id===BOLSTER && choiceId==="recupero-slot";
  if (recoverSlot) feature={...feature,trackingMode:"instant"};
  const adapter = String(feature?.runtimeSupport?.adapter || "").trim();
  if ([INSPIRING,ATHLETE].includes(feature.id)) {
    const {hasEffectiveCondition}=await import("./conditionRulesCore.js");
    if (hasEffectiveCondition(conditionInstancesForMeta(sourceItem.metadata?.[META_KEY]),"Incapacitato"))
      throw new Error("Un Paladino incapacitato non può usare l’azione bonus.");
  }
  if (adapter==="emissary") throw new Error("Emissario di Redenzione si applica automaticamente ai danni da altre creature.");
  if (feature.id===VIGILANT) throw new Error("Conferma il TS e i danni di Punizione Solerte nella scheda.");
  if (adapter==="hit-retaliation") throw new Error("La ritorsione si applica al colpo nelle console PG e Boss.");
  // Trasformazioni, lotto W2a: the form chosen in the console, on the pill, then the activation as usual. From the
  // character sheet (no form) the pill stays a label, with the same duration (lotto W6).
  const timedWithoutForm = !featureOverride && !transformationForm && transformationTemplateOf(feature)
    ? transformationFeatureWithDuration(feature, profile.characterBuild)
    : feature;
  if (!featureOverride && (transformationForm || timedWithoutForm !== feature) && transformationTemplateOf(feature)) {
    const prepared = transformationForm
      ? prepareTransformationFeatureActivation({
        feature,
        form: transformationForm,
        characterBuild: profile.characterBuild,
        portrait: transformationPortrait,
      })
      : { feature: timedWithoutForm };
    return activateClassFeature({
      sourceId: sourceItem.id,
      featureId: feature.id,
      targetIds,
      choiceId,
      autoChoiceIds,
      autoChoiceValues,
      suppressAutoActivation,
      resourceValues,
      featureOverride: prepared.feature,
      sceneEpoch: originEpoch,
      spendReaction,
    });
  }
  if (adapter === "wild-shape-slot-heal") {
    return healWildShapeWithSlot({ feature, sourceItem, profile, slotLevel, slotPact, value });
  }
  if (adapter === "lay-on-hands") {
    return applyLayOnHandsResolved({
      feature,
      sourceItem,
      profile,
      targetIds,
      value,
      mode,
      conditionCount,
      cleanseIds,
    });
  }
  if (adapter === "purifying-touch") {
    return purifyClassFeatureSpell({
      sourceId: sourceItem.id,
      featureId: feature.id,
      targetIds,
      spellInstanceId,
      spellName,
    });
  }
  if (feature.id===PSI_TELEPORT) feature={...feature,speciesTeleport:psychicDestination(profile,value)};
  // A species teleport: its destination is picked on the map first (the card), whoever calls.
  if (feature.speciesTeleport) {
    return applySpeciesTeleportResolved({ feature, sourceItem, profile, targetIds, position, sceneEpoch: originEpoch, expectedTurn });
  }
  // A species trait that changes hit points (Shifting excepted: its pill goes on below, with its temporary HP).
  if (feature.hpTrait && feature.hpTrait.kind !== SPECIES_HP_TRAIT_KINDS.SHIFT) {
    return applySpeciesHpTraitResolved({
      feature,
      sourceItem,
      profile,
      targetIds,
      value,
      damage,
      hit,
      sceneEpoch: originEpoch,
    });
  }
  if (!featureOverride && adapter === "unsettling-words") {
    const prepared = prepareUnsettlingWordsFeatureActivation({
      feature,
      characterBuild: profile.characterBuild,
      abilityModifiers: profile.abilityModifiers,
      value,
    });
    const result = await activateClassFeature({
      sourceId: sourceItem.id,
      featureId: feature.id,
      targetIds,
      choiceId: prepared.choiceId,
      autoChoiceIds,
      autoChoiceValues,
      suppressAutoActivation,
      resourceValues,
      featureOverride: prepared.feature,
      sceneEpoch: originEpoch,
    });
    return {
      ...result,
      manualValue: prepared.value,
      inspirationDie: prepared.die,
    };
  }
  if (feature.id===SPEECH || feature.id===NIGHT_EYES) {
    const state=getClassFeatureState(sourceItem);
    const prepared=prepareUniversalSpeechFeatureActivation({feature,mode,slotLevel,slotPact,
      daily:classFeatureResourceStatus(feature,profile,state).ready,slots:spellSlotStatus(profile.characterBuild,state.resources)});
    feature=prepared.feature;
    choiceId=prepared.choiceId;
  }
  if (!featureOverride && (adapter === "turn-undead" || adapter === "turn-creatures" ||
    ([CONQUERING,PERFORMANCE,TERROR,SHADOW_LORE,CHARM_NATURE,ORDER_DEMAND].includes(feature.id) && mode==="no-targets"))) {
    const prepared = adapter === "turn-undead"
      ? prepareTurnUndeadFeatureActivation({
        feature,
        mode,
      })
      : prepareTurnCreaturesFeatureActivation({
        feature,
        mode,
      });
    const result = await activateClassFeature({
      undead,
      sourceId: sourceItem.id,
      featureId: feature.id,
      targetIds,
      choiceId: prepared.choiceId,
      autoChoiceIds,
      autoChoiceValues,
      suppressAutoActivation,
      resourceValues,
      featureOverride: prepared.feature,
      sceneEpoch: originEpoch,
    });
    return {
      ...result,
      targetMode: prepared.mode,
    };
  }

  const prerequisiteResults = [];
  const autoActivateParentFeatureId = classFeatureAutoActivateParentFeatureId(feature);
  if (autoActivateParentFeatureId) {
    const turnState = await currentTurnState();
    const currentState = getClassFeatureState(sourceItem);
    const active = activeClassFeatureInstances(currentState, turnState.round);
    const alreadyActive = active.some((entry) => entry.featureId === feature.id);
    const parentActive = active.some((entry) => entry.featureId === autoActivateParentFeatureId);
    const parent=active.find(entry=>entry.featureId===autoActivateParentFeatureId);
    if (parent && turnState.turnKey && parent.startedTurnKey!==turnState.turnKey)
      throw new Error("Scegli Frenesia entrando in Ira.");
    if (!alreadyActive && !parentActive) {
      prerequisiteResults.push(await activateClassFeature({
        sourceId: sourceItem.id,
        featureId: autoActivateParentFeatureId,
        suppressAutoActivation,
        sceneEpoch: originEpoch,
        spendReaction: false,
      }));
      // Frenzy must attach to the Rage just written, including its bonus action and resource cost.
      ({ sourceItem, profile } = await loadEnabledClassFeatureSource(sourceId, feature));
    }
  }

  const consuming=feature.id===wizard.stone;
  if (consuming || feature.id===TRANSMUTER_STONE) {
    const reason=stoneBlocker(sourceItem.metadata[META_KEY],sourceId,consuming);
    if (reason) throw new Error(reason);
  }
  if (consuming) {
    if (!transmutations.some(o=>o.id===choiceId)) throw new Error("Scegli un beneficio della pietra.");
    if (astralState(sourceItem).blocked) throw new Error("Non puoi agire mentre sei incapacitato.");
    if (choiceId==="life") {
      const meta=sourceItem.metadata[META_KEY];
      const reason=rageCastingBlock(meta) || spellCastingLimit(meta,"raise-dead");
      if (reason) throw new Error(reason);
    }
    if (choiceId!=="object") {
      const ids=targetIds ?? await OBR.player.getSelection();
      if (ids?.length!==1 || !ids[0]) throw new Error("Seleziona una sola creatura a contatto.");
      targetIds=ids;
      feature={...feature,targetMode:"selection",targeting:{mode:"single-target",maxTargets:1,rangeMeters:1.5,excludeSource:false}};
    }
  }
  const commanding=feature.id===wizard.command;
  if (commanding) {
    if (!["failed","passed"].includes(mode)) throw new Error("Indica il TS Carisma.");
    if (astralState(sourceItem).blocked) throw new Error("Non puoi agire mentre sei incapacitato.");
    const {hasEffectiveCondition}=await import("./conditionRulesCore.js");
    if (hasEffectiveCondition(conditionInstancesForMeta(sourceItem.metadata[META_KEY]),"Accecato"))
      throw new Error("Devi poter vedere il non morto.");
    if (mode==="passed") feature={...feature,effectPlan:null,trackingMode:"instant",duration:{rounds:null}};
  }
  const hypnotic=feature.id===HYPNOTIC_GAZE;
  const priorGaze=hypnotic && getClassFeatureState(sourceItem).instances.find(i=>i.featureId===HYPNOTIC_GAZE);
  if (hypnotic) {
    if (renewInstanceId) {
      if (priorGaze?.instanceId!==renewInstanceId) throw new Error("Sguardo già terminato.");
      targetIds=priorGaze.targetIds;
    } else {
      if (priorGaze) throw new Error("Hai già uno Sguardo attivo.");
      if (!["failed","passed"].includes(mode)) throw new Error("Indica il TS Saggezza.");
      if (mode==="passed") feature={...feature,effectPlan:null,trackingMode:"instant",duration:{rounds:null}};
    }
  }
  const presence=feature.id===PRESENCE;
  const priorPresence=presence && getClassFeatureState(sourceItem).instances.find(i=>i.featureId===PRESENCE && (!renewInstanceId || i.instanceId===renewInstanceId));
  if (presence) {
    if (presenceSave==="renew") {
      if (!renewInstanceId || priorPresence?.instanceId!==renewInstanceId) throw new Error("Presenza Intimidatoria già terminata.");
      targetIds=priorPresence.targetIds;
      feature={...feature,targeting:{...feature.targeting,rangeMeters:null}};
    } else if (renewInstanceId || priorPresence || !["passed","failed"].includes(presenceSave)) {
      throw new Error("Indica il TS o rinnova la paura in corso.");
    }
  }
  if (feature.id===READ_THOUGHTS) {
    if (!["failed","passed"].includes(mode)) throw new Error("Indica il TS Saggezza.");
    const {hasEffectiveCondition}=await import("./conditionRulesCore.js");
    if (hasEffectiveCondition(conditionInstancesForMeta(sourceItem.metadata[META_KEY]),"Accecato"))
      throw new Error("Devi poter vedere il bersaglio.");
    if (mode==="passed") feature={...feature,effectPlan:null,trackingMode:"instant",duration:{rounds:null}};
  }
  const stone=feature.id===STONE;
  const stoneTarget=stone ? initiativeTurnCreatureId((await currentTurnState()).state) : "";
  if (stone) {
    if (!["passed","failed"].includes(runeSave)) throw new Error("Indica il TS Saggezza per la Runa della Pietra.");
    if (!stoneTarget || stoneTarget===sourceId || (targetIds && (targetIds.length!==1 || targetIds[0]!==stoneTarget)))
      throw new Error("Usa la runa a fine turno della creatura attiva.");
    targetIds=[stoneTarget];
    if (runeSave==="passed") feature={...feature,effectPlan:null,trackingMode:"instant",duration:{rounds:null}};
  }
  if (feature.id===FORGE_BLESSING && choiceId) {
    if (targetIds?.length!==1) throw new Error("Scegli il portatore dell’oggetto.");
    feature={...feature,targeting:{mode:"single-target",maxTargets:1,rangeMeters:1.5,excludeSource:false}};
  }
  let resolvedTargetIds = speciesChoiceTargetIds(feature, choiceId, sourceItem.id, await resolveTargetIds(
    sourceItem.id,
    feature,
    targetIds,
    profile.characterBuild,
  ));
  let destroyed=[],undeadGuards=[];
  const snapshots=new Map();
  if (undead) {
    if (feature.id!==TURN_UNDEAD || choiceId!=="failed-targets" ||
      !getEnabledClassFeatures(profile).some(f=>f.id===DESTROY_UNDEAD)) throw new Error("Verifica Distruggere Non Morti.");
    const rules=await import("./clericTurning.js");
    const live=await rules.inspectFailures(OBR,profile,resolvedTargetIds,(await currentTurnState()).turnKey,snapshots);
    destroyed=rules.destructionIds(live,undead);
    undeadGuards=rules.undeadGuards;
    resolvedTargetIds=resolvedTargetIds.filter(id=>!destroyed.includes(id));
    if (!resolvedTargetIds.length) feature={...feature,trackingMode:"instant",effectPlan:{kind:"none"}};
  }
  if ([ORDER_DEMAND,CHARM_NATURE].includes(feature.id) && feature.trackingMode==="active") {
    const {hasEffectiveCondition}=await import("./conditionRulesCore.js");
    const {pcAttackTargetConditionImmune}=await import("./pcAttackCore.js");
    for (const target of await OBR.scene.items.getItems(resolvedTargetIds)) {
      const conditions=conditionInstancesForMeta(target.metadata?.[META_KEY]);
      const blind=hasEffectiveCondition(conditions,"Accecato");
      if (feature.id===CHARM_NATURE) {
        const type=oathTargetType(target);
        if (type && !["beast","plant"].includes(type)) throw new Error("Seleziona soltanto bestie e vegetali.");
        if (blind) throw new Error("Escludi chi non vede il Chierico.");
      } else if (blind && (hasEffectiveCondition(conditions,"Assordato") || silenced(conditions) ||
          silenced(conditionInstancesForMeta(sourceItem.metadata?.[META_KEY])))) {
        throw new Error("Escludi chi non vede né sente il Chierico.");
      }
      if (pcAttackTargetConditionImmune(target,"Affascinato",sourceItem))
        throw new Error("Escludi chi è immune al fascino.");
    }
  }
  if (feature.id===BASTION) {
    const {hasEffectiveCondition}=await import("./conditionRulesCore.js");
    if (resolvedTargetIds[0]!==sourceId && hasEffectiveCondition(conditionInstancesForMeta(sourceItem.metadata[META_KEY]),"Accecato"))
      throw new Error("Devi poter vedere la creatura da proteggere.");
    if (!Number.isInteger(value) || value<1 || value>5) throw new Error("Scegli da 1 a 5 dadi.");
    feature={...feature,resourceCosts:[{poolId:"stregone-punti-stregoneria",amount:value}],
      effectPlan:{...feature.effectPlan,detail:value+"d8",mechanics:{bastionDice:value}}};
  }
  if (feature.id===TELEPATHIC_SPEECH) {
    const {hasEffectiveCondition}=await import("./conditionRulesCore.js");
    if (astralState(sourceItem).blocked || hasEffectiveCondition(conditionInstancesForMeta(sourceItem.metadata[META_KEY]),"Accecato"))
      throw new Error("Devi poter vedere l’interlocutore e agire.");
    const [[target],dpi,scale]=await Promise.all([OBR.scene.items.getItems(resolvedTargetIds),OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);
    if (resolvedTargetIds.length!==1 || !target?.position || target.id===sourceId || !(dpi>0 && scale?.parsed?.multiplier>0) ||
        (reactionDistanceFunction({dpi,scale})(sourceItem,target) ?? Infinity)>9)
      throw new Error("Scegli un interlocutore entro 9 m.");
    const level=profile.characterBuild.find(c=>c.classId==="stregone")?.level;
    feature={...feature,duration:{rounds:10*level},effectPlan:{...feature.effectPlan,detail:"Interlocutore · "+(target.name || "Creatura")}};
  }
  if (feature.id===WIND_SOUL) {
    const cha=abilityModifier(profile.abilityModifiers,"cha");
    if (cha==null || resolvedTargetIds.length-1>3+cha) throw new Error("Verifica il Carisma e il numero di creature scelte.");
    const [targets,dpi,scale]=await Promise.all([OBR.scene.items.getItems(resolvedTargetIds),OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);
    const distance=reactionDistanceFunction({dpi,scale});
    if (targets.length!==resolvedTargetIds.length || !(dpi>0 && scale?.parsed?.multiplier>0) ||
        targets.some(t=>!t.position || (distance(sourceItem,t) ?? Infinity)>9))
      throw new Error("Verifica le creature entro 9 m.");
  }
  if (feature.id===NIGHT_EYES) {
    const {hasEffectiveCondition}=await import("./conditionRulesCore.js");
    if (hasEffectiveCondition(conditionInstancesForMeta(sourceItem.metadata[META_KEY]),"Accecato"))
      throw new Error("Devi vedere le creature scelte.");
    const wis=abilityModifier(profile.abilityModifiers,"wis");
    if (resolvedTargetIds.length>1 && wis==null) throw new Error("Indica il modificatore di Saggezza.");
    if (resolvedTargetIds.length>Math.max(1,wis)) throw new Error("Troppe creature per la tua Saggezza.");
  }
  if (feature.id===SPEECH && resolvedTargetIds.length>1) {
    const cha=abilityModifier(profile.abilityModifiers,"cha");
    if (cha==null) throw new Error("Indica il modificatore di Carisma per scegliere più di una creatura.");
    if (resolvedTargetIds.length>Math.max(1,cha)) throw new Error("Troppe creature per il tuo Carisma.");
  }
  if (feature.id===WATCHERS_WILL && resolvedTargetIds.length>1) {
    const {hasEffectiveCondition}=await import("./conditionRulesCore.js");
    if (hasEffectiveCondition(conditionInstancesForMeta(sourceItem.metadata[META_KEY]),"Accecato"))
      throw new Error("Devi poter vedere le altre creature.");
    const cha=abilityModifier(profile.abilityModifiers,"cha");
    const others=resolvedTargetIds.length-1;
    if (cha==null && others>1) throw new Error("Indica il modificatore di Carisma per scegliere più di una creatura.");
    if (others>Math.max(1,cha??1)) throw new Error("Troppe creature oltre al Paladino. Limite di Carisma (minimo 1).");
  }
  if (hypnotic) {
    const {hasEffectiveCondition}=await import("./conditionRulesCore.js");
    const {pcAttackTargetConditionImmune}=await import("./pcAttackCore.js");
    const caster=conditionInstancesForMeta(sourceItem.metadata[META_KEY]);
    if (astralState(sourceItem).blocked) throw new Error("Non puoi agire mentre sei incapacitato.");
    if (!priorGaze && hasEffectiveCondition(caster,"Accecato")) throw new Error("Devi poter vedere il bersaglio.");
    const [target]=await OBR.scene.items.getItems(resolvedTargetIds);
    if (!target || resolvedTargetIds.length!==1) throw new Error("Seleziona una sola creatura.");
    const conditions=conditionInstancesForMeta(target.metadata?.[META_KEY]);
    if (hasEffectiveCondition(conditions,"Accecato") &&
        (hasEffectiveCondition(conditions,"Assordato") || silenced(conditions) || silenced(caster)))
      throw new Error("Il bersaglio non ti vede e non ti sente.");
    if (pcAttackTargetConditionImmune(target,"Affascinato",sourceItem)) throw new Error("Bersaglio immune al fascino.");
  }
  if ([TERROR,SHADOW_LORE].includes(feature.id) && feature.trackingMode==="active") {
    const {hasEffectiveCondition}=await import("./conditionRulesCore.js");
    const {pcAttackTargetConditionImmune}=await import("./pcAttackCore.js");
    const [target]=await OBR.scene.items.getItems(resolvedTargetIds);
    if (!target || resolvedTargetIds.length!==1) throw new Error("Seleziona una sola creatura.");
    const type=oathTargetType(target);
    if (feature.id===TERROR && type && type!=="humanoid") throw new Error("Parole di Terrore richiede un umanoide.");
    const conditions=conditionInstancesForMeta(target.metadata?.[META_KEY]);
    if (feature.id===SHADOW_LORE && (hasEffectiveCondition(conditions,"Assordato") || silenced(conditions)))
      throw new Error("Il bersaglio non ti sente. Registra il TS superato.");
    const name=feature.id===TERROR?"Spaventato":"Affascinato";
    if (pcAttackTargetConditionImmune(target,name,sourceItem))
      throw new Error("Bersaglio immune. Registra il TS superato o l’immunità.");
  }
  if (feature.id===PERFORMANCE && feature.trackingMode==="active") {
    const limit=Math.max(1,abilityModifier(profile.abilityModifiers,"cha")??1);
    if (resolvedTargetIds.length>limit) throw new Error("Troppi umanoidi. Limite di Carisma (minimo 1).");
    const {hasEffectiveCondition}=await import("./conditionRulesCore.js");
    const {pcAttackTargetConditionImmune}=await import("./pcAttackCore.js");
    const selected=await OBR.scene.items.getItems(resolvedTargetIds);
    if (selected.length!==resolvedTargetIds.length) throw new Error("Ricontrolla la selezione.");
    for (const target of selected) {
      const type=oathTargetType(target);
      if (type && type!=="humanoid") throw new Error("L’esibizione affascina solo umanoidi.");
      const conditions=conditionInstancesForMeta(target.metadata?.[META_KEY]);
      if (["Accecato","Assordato"].some(name=>hasEffectiveCondition(conditions,name)))
        throw new Error("Seleziona chi ha visto e sentito l’intera esibizione.");
      if (pcAttackTargetConditionImmune(target,"Affascinato",sourceItem)) throw new Error("Bersaglio immune al fascino.");
    }
  }
  if (feature.id===CONQUERING && feature.trackingMode==="active") {
    const {pcAttackTargetConditionImmune}=await import("./pcAttackCore.js");
    const selected=await OBR.scene.items.getItems(resolvedTargetIds);
    if (selected.some(target=>pcAttackTargetConditionImmune(target,"Spaventato",sourceItem)))
      throw new Error("Bersaglio immune alla paura. Seleziona solo i fallimenti validi.");
  }
  const immuneAbjuration=feature.id===ABJURE && choiceId==="immune";
  if (feature.id===ABJURE) {
    if (immuneAbjuration) feature={...feature,name:feature.name+" · immune",effectPlan:null,
      choiceOptions:[],trackingMode:"instant",duration:{rounds:null}};
    else {
      const [target]=await OBR.scene.items.getItems(resolvedTargetIds);
      const {pcAttackTargetConditionImmune}=await import("./pcAttackCore.js");
      if (pcAttackTargetConditionImmune(target,"Spaventato",sourceItem)) throw new Error("Bersaglio immune alla paura.");
    }
  }
  if (adapter === "bardic-inspiration") {
    await preflightBardicInspirationTarget(
      feature,
      resolvedTargetIds,
      profile.characterBuild,
    );
  }
  const turnState = await currentTurnState();
  const round = turnState.round;
  if (projectMind && turnState.turnKey && initiativeTurnCreatureId(turnState.state)!==sourceId)
    throw new Error("Puoi lanciare dalla Mente solo nel tuo turno.");
  if (hypnotic && priorGaze && turnState.turnKey && priorGaze.startedTurnKey===turnState.turnKey)
    throw new Error("Puoi mantenere lo Sguardo dal prossimo turno.");
  if ((feature.id===PORTENT || hypnotic || commanding || consuming) && expectedTurn!==undefined && turnState.turnKey!==expectedTurn)
    throw new Error("Turno cambiato. Controlla il tiro da sostituire.");
  if (feature.id===SPREAD) {
    if (expectedTurn!==undefined && turnState.turnKey!==expectedTurn) throw new Error("Turno cambiato. Ricontrolla il cubo.");
    const previous=activeClassFeatureInstances(getClassFeatureState(sourceItem),round).find(i=>i.featureId===SPREAD);
    if ((expectedCube!==undefined && expectedCube!==(previous?.instanceId || "")) || (previous && !position))
      throw new Error("Ricontrolla la posizione del cubo.");
  }
  if (feature.id===SPIRIT_TOTEM && expectedTurn!==undefined && turnState.turnKey!==expectedTurn)
    throw new Error("Turno cambiato. Ricontrolla il Totem.");
  if (renewInstanceId && (presence || hypnotic || feature.id===GAZE) && !activeClassFeatureInstances(getClassFeatureState(sourceItem),round)
    .some(i=>i.featureId===feature.id && i.instanceId===renewInstanceId)) throw new Error("Effetto già terminato.");
  if (backlash) {
    const active=activeClassFeatureInstances(getClassFeatureState(sourceItem),round);
    const old=active.find(i=>i.featureId===WILD_SURGE && i.instanceId===backlash.instanceId);
    if (feature.id!==WILD_SURGE || !old || !active.some(p=>p.featureId==="barbaro-ira" && p.instanceId===old.parentInstanceId)
      || !getEnabledClassFeatures(profile).some(f=>f.id===UNSTABLE)) throw new Error("Verifica Impeto attivo, Ira e Reazione Instabile.");
    if (!["failed","damage"].includes(backlash.trigger)) throw new Error("Conferma un danno subito o un TS fallito.");
    renewInstanceId=old.instanceId;
  }
  // A stale confirmation from the console must not restart an effect or pay for it twice.
  if (requireInactive && activeClassFeatureInstances(getClassFeatureState(sourceItem),round).some(i=>i.featureId===feature.id))
    throw new Error("Capacità già attiva. Termina prima l’effetto in corso.");
  if (feature.id===FORM || feature.id===HUNT || (feature.id===WILD_SURGE && !backlash)) {
    const active=activeClassFeatureInstances(getClassFeatureState(sourceItem),round);
    const parent=active.find(f=>f.featureId==="barbaro-ira");
    if (!parent || (turnState.turnKey && parent.startedTurnKey!==turnState.turnKey))
      throw new Error("Scegli "+feature.name+" entrando in Ira.");
    if (active.some(f=>f.featureId===feature.id)) throw new Error(feature.name+" già scelta per questa Ira.");
  }
  const instanceId = createInstanceId();
  let activation = null;
  if (undead && turnState.turnKey!==undead.preview.turnKey) throw new Error("Turno cambiato. Ripeti la verifica.");
  const itemIds = Array.from(new Set([sourceItem.id, ...resolvedTargetIds,...destroyed]));
  let cavalry=null;
  if (feature.id===CAVALCADE) {
    const offer=cavalcadeOffer(sourceItem.metadata[META_KEY]);
    if (!cavalcade?.area || !Array.isArray(cavalcade.rows) || !Array.isArray(cavalcade.choices) ||
        cavalcade.turn!==turnState.turnKey || offer.points!==cavalcade.points || !offer.available)
      throw new Error("Verifica il turno, la riserva e il cubo della Cavalleria Meccanica.");
    feature={...feature,resourceCosts:[offer.points ? {poolId:"stregone-punti-stregoneria",amount:offer.points}
      : {poolId:cavalcadePool.id,amount:1}]};
    for (const id of cavalcade.area.targetIds) if (!itemIds.includes(id)) itemIds.push(id);
  }
  let usedDie=null;
  if (feature.id===CONTAGIOUS) {
    usedDie=activeClassFeatureInstances(getClassFeatureState(sourceItem),round)
      .find(i=>i.instanceId===renewInstanceId && [BARDIC_INSPIRATION_FEATURE_ID,CONTAGIOUS].includes(i.featureId));
    const prior=usedDie?.targetIds?.[0];
    if (!prior || usedDie.targetIds.length!==1) throw new Error("Scegli il dado usato con successo in Attive.");
    if (resolvedTargetIds.includes(prior)) throw new Error("Scegli un’altra creatura.");
    // Only the new recipient has to hear the bard. Both must still be in range.
    await resolveTargetIds(sourceItem.id,{...feature,id:""},[prior],profile.characterBuild);
    itemIds.push(prior);
  }
  let command=null;
  if (feature.id===MAJESTY) {
    if (!majesty?.id) throw new Error("Scegli il bersaglio di Comando in Attacchi.");
    const {majestyPlan}=await import("./bardMajesty.js");
    const active=activeClassFeatureInstances(getClassFeatureState(sourceItem),round).find(i=>i.featureId===MAJESTY);
    const ids=await resolveTargetIds(sourceItem.id,{...feature,targeting:{mode:"single-target",maxTargets:1,rangeMeters:18,excludeSource:true}},
      [majesty.id],profile.characterBuild);
    const [target]=await OBR.scene.items.getItems(ids);
    command=majestyPlan(sourceItem,target,turnState.state,majesty,active,instanceId);
    itemIds.push(target.id);
    if (active) {
      // Only a new Command. Keep the mantle's first turn, duration, cost and concentration.
      const m=sourceItem.metadata[META_KEY];
      const bonus=monkBonusPlan(sourceItem,turnState.state,MAJESTY);
      if (bonus?.reason) throw new Error(bonus.reason);
      const fields={...command.sourceFields,[CLASS_FEATURE_STATE_FIELD]:{mode:"assert",expected:metadataFieldExpectation(m,CLASS_FEATURE_STATE_FIELD)}};
      if (bonus) fields.pcAttackState={expected:metadataFieldExpectation(m,"pcAttackState"),value:{...m.pcAttackState,version:1,monkTurn:bonus.next}};
      return requireAppliedEffectsMutation(await runEffectsMutation(command.operations,{
        kind:"class-feature",label:"Manto di Maestà · Comando",sourceId,targetIds:itemIds,sceneEpoch:originEpoch,
        sceneMetadataPreconditions:command.checks,metadataPatches:[{id:sourceId,fields},command.targetPatch]}));
    }
  }
  let actionPatch=null;
  if (feature.id===PEACE_BOND) {
    const enabled=getEnabledClassFeatures(profile);
    const bondMeters=enabled.some(f=>f.id===EXPANSIVE_BOND) ? 18 : 9;
    const protectiveBond=enabled.some(f=>f.id===PROTECTIVE_BOND);
    feature={...feature,effectPlan:{...feature.effectPlan,mechanics:{...feature.effectPlan.mechanics,bondMeters,protectiveBond}}};
  }
  if (feature.id===ORDER_WRATH) {
    feature={...feature,effectPlan:{...feature.effectPlan,mechanics:{...feature.effectPlan.mechanics,
      orderSide:graveSide(sourceItem.metadata[META_KEY]?.attitude)}}};
  }
  if (feature.id===GRAVE_PATH) {
    const {hasEffectiveCondition}=await import("./conditionRulesCore.js");
    const meta=sourceItem.metadata[META_KEY];
    if (hasEffectiveCondition(conditionInstancesForMeta(meta),"Accecato")) throw new Error("Devi vedere il bersaglio.");
    feature={...feature,effectPlan:{...feature.effectPlan,mechanics:{...feature.effectPlan.mechanics,graveSide:graveSide(meta.attitude)}}};
  }
  if (feature.id===EYE) {
    const {hasEffectiveCondition}=await import("./conditionRulesCore.js");
    const conditions=conditionInstancesForMeta(sourceItem.metadata?.[META_KEY]);
    if (["Accecato","Assordato"].some(name=>hasEffectiveCondition(conditions,name)))
      throw new Error("Occhio Infallibile non disponibile se accecato o assordato.");
  }
  if (feature.id===HUNTER_SENSE) {
    if (await OBR.player.getRole()!=="GM") throw new Error("Verifica riservata al GM.");
    if (!visibleTarget) throw new Error("Conferma una creatura visibile.");
  }
  if (feature.id===TIRELESS) {
    if (!Number.isInteger(value) || value<1 || value>8) throw new Error("Instancabile · inserisci il risultato di 1d8.");
    const meta=sourceItem.metadata[META_KEY];
    if (!Number.isFinite(meta.hp) || !(meta.hpMax>0)) throw new Error("Inserisci i PF del Ranger.");
  }
  if (feature.id===COUNTERCHARM && silenced(conditionInstancesForMeta(sourceItem.metadata?.[META_KEY])))
    throw new Error("Non puoi esibirti nel silenzio.");
  if ([SHADOW_HOUND,FIRE_SPIRIT].includes(feature.id) && expectedTurn!==undefined && turnState.turnKey!==expectedTurn)
    throw new Error("Turno cambiato. Ricontrolla l’evocazione.");
  const wild=wildForm(feature.id);
  const moonBonus=wild && getEnabledClassFeatures(profile).some(f=>f.id===feature.id && f.activation?.primary==="azione_bonus");
  if (moonBonus && astralState(sourceItem).blocked) throw new Error("Non puoi agire mentre sei incapacitato.");
  if (feature.id===WIND_SOUL && astralState(sourceItem).blocked) throw new Error("Sei incapacitato.");
  if ((wild && !moonBonus) || feature.id===CAVALCADE || feature.id===BASTION || feature.id===WIND_SOUL || hypnotic || commanding || consuming || presence || feature.id===DRAGON_PRESENCE || feature.id===FIRE_SPIRIT || feature.id===SYMBIOSIS || feature.id===WILD_COMPANION || twilightSanctuary(feature.id) || feature.id===VIGILANT_BLESSING || feature.id===NIGHT_EYES || feature.id===PEACE_BOND || feature.id===CORONA || feature.id===DAWN || feature.id===DUPLICITY || feature.id===TRICKSTER || feature.id===TRICKERY_CLOAK || feature.id===ORDER_DEMAND || feature.id===CHARM_NATURE || feature.id===READ_THOUGHTS || feature.id===PRESERVE_LIFE || feature.id===INTERVENTION || feature.id===SPEECH || feature.id===CREATE_ITEM || feature.id===ANIMATE_ITEM || (feature.id===WHISPER_MANTLE && !captureShadow) || feature.id===SHADOW_LORE || feature.id===COUNTERCHARM || (feature.id===GAZE && renewInstanceId) || feature.id===CONQUERING || feature.id===CONQUEROR || feature.id===ANGEL || feature.id===ABJURE || feature.id===ELDER || feature.id===VINES || feature.id===NIMBUS || turnsCreatures(feature.id) || feature.id===WATCHERS_WILL || feature.id===SACRED_WEAPON || feature.id===GRAVE_PATH || feature.id===GRAVE_EYES || feature.id===DIVINE_SENSE || feature.id===TIRELESS || feature.id===HUNTER_SENSE || feature.id===PORTAL || feature.id===PRIMEVAL || feature.id===AWARENESS || feature.id===BOLSTER || feature.id===EYE || feature.id===PANACHE || feature.id===PSYCHIC_WHISPERS || feature.id===VEIL) {
    if (astralState(sourceItem).blocked && !presence) throw new Error("Non puoi agire mentre sei incapacitato.");
    const next=classActionTurn(sourceItem,turnState.state,feature.id);
    if (next) {
      const meta=sourceItem.metadata[META_KEY];
      actionPatch={mode:"set",expected:metadataFieldExpectation(meta,"pcAttackState"),
        value:{...meta.pcAttackState,version:1,monkTurn:next}};
    }
    if (turnState.turnKey && initiativeTurnCreatureId(turnState.state)!==sourceId) throw new Error("Serve il turno del personaggio.");
  }
  if (presence) {
    if (priorPresence && turnState.turnKey && priorPresence.startedTurnKey===turnState.turnKey)
      throw new Error("Rinnova dal prossimo turno.");
    const [target]=await OBR.scene.items.getItems(resolvedTargetIds);
    checkPresenceTarget(target,sourceId,renewInstanceId);
    if (presenceSave==="passed") {
      const mutation=await runEffectsMutation([{type:"condition:add",targetIds:resolvedTargetIds,
        conditionName:"Immunità a Presenza Intimidatoria",options:{type:"automatic",effectId:IMMUNE,
          sourceId,sourceName:sourceItem.name,expiry:{mode:"manual"},manualRemoval:true,
          effectDetail:"TS superato. Immunità contro "+(sourceItem.name || "il Barbaro")+" per 24 ore di gioco."}}],
        {kind:"class-feature",label:feature.name+" · TS superato",sceneEpoch:originEpoch,targetIds:itemIds,
          metadataPatches:actionPatch ? [{id:sourceId,fields:{pcAttackState:actionPatch}}] : [],
          sceneMetadataPreconditions:["round","current"].map(field=>({key:STATE_KEY,field,value:turnState.state[field]}))});
      requireAppliedEffectsMutation(mutation);
      await refreshConditionLabels(resolvedTargetIds);
      return {mutation};
    }
    const {pcAttackTargetConditionImmune}=await import("./pcAttackCore.js");
    if (pcAttackTargetConditionImmune(target,"Spaventato",sourceItem)) throw new Error("Bersaglio immune alla paura.");
  }
  if (feature.id===PROTECTORS && turnState.turnKey) {
    if (initiativeTurnCreatureId(turnState.state)!==sourceId) throw new Error("Protettori solo nel tuo turno.");
    if (activeClassFeatureInstances(getClassFeatureState(sourceItem),round).some(i=>i.featureId===PROTECTORS))
      throw new Error("Protettori già attivi.");
  }
  // The card confirms a success at the table. The console can also compare the actual totals.
  let resistedTwist=false;
  if (feature.id===TWIST) {
    if (!["failed","passed"].includes(twistSave) || !["affascinato","spaventato"].includes(choiceId))
      throw new Error("Indica la condizione e l’esito del TS Saggezza.");
    if (passedById && passedById!==sourceId) {
      if (resolvedTargetIds.includes(passedById)) throw new Error("Scegli una creatura diversa da quella che ha superato il primo TS.");
      await resolveTargetIds(sourceId,feature,[passedById],profile.characterBuild);
    }
    const [target]=await OBR.scene.items.getItems(resolvedTargetIds);
    const {pcAttackTargetConditionImmune}=await import("./pcAttackCore.js");
    resistedTwist=twistSave==="passed" || pcAttackTargetConditionImmune(target,choiceId==="spaventato"?"Spaventato":"Affascinato",sourceItem);
    if (resistedTwist) {
      feature={...feature,choiceOptions:[],effectPlan:null,trackingMode:"instant",duration:{rounds:null}};
      choiceId="";
    }
  }
  let panacheFailed=false;
  if (feature.id===PANACHE) {
    const [target]=await OBR.scene.items.getItems(resolvedTargetIds);
    const {hasEffectiveCondition}=await import("./conditionRulesCore.js");
    if (!target || hasEffectiveCondition(conditionInstancesForMeta(target.metadata?.[META_KEY]),"Assordato"))
      throw new Error("La creatura deve poterti sentire.");
    choiceId=panacheChoice(sourceItem,target,choiceId);
    if (contest) {
      const {persuasion,insight}=panacheContest(contest);
      panacheFailed=persuasion<=insight;
    }
    if (!panacheFailed && choiceId==="non-ostile") {
      const {pcAttackTargetConditionImmune}=await import("./pcAttackCore.js");
      panacheFailed=pcAttackTargetConditionImmune(target,"Affascinato",sourceItem);
    }
    if (panacheFailed) {
      feature={...feature,choiceOptions:[],effectPlan:null,trackingMode:"instant",duration:{rounds:null}};
      choiceId="";
    }
  }
  const studying=feature.id===STUDY;
  let studyFailed=false;
  if (studying) {
    const [target]=await OBR.scene.items.getItems(resolvedTargetIds);
    if (!target || astralState(target).blocked || astralState(sourceItem).blocked)
      throw new Error("Combattimento Intuitivo richiede due creature non incapacitate.");
    if (contest) {
      const {insight,deception}=studyContest(contest);
      studyFailed=insight<=deception;
      if (studyFailed) feature={...feature,effectPlan:null,trackingMode:"instant",duration:{rounds:null}};
    }
  }
  if (restoreCompanionKey && feature.id===RANGER_COMPANION) {
    const previous=getClassFeatureState(sourceItem).instances.find(i=>i.featureId===RANGER_COMPANION);
    renewInstanceId=previous?.instanceId || "";
  }
  const before = usedDie || priorPresence || priorGaze || backlash || (restoreCompanionKey && feature.id===RANGER_COMPANION && renewInstanceId) ? planClassFeatureDeactivation(getClassFeatureState(sourceItem),renewInstanceId).state
    : renewalState(sourceItem.metadata?.[META_KEY]?.[CLASS_FEATURE_STATE_FIELD],feature.id,renewInstanceId);
  const palm = feature.id===wizard.text ? replaceUniqueEffect(before,wizard.mind)
    : consuming ? replaceUniqueEffect(before,TRANSMUTER_STONE)
    : feature.id===ANIMATE_ITEM ? replaceAnimatedItem(before)
    : [TELEPATHIC_SPEECH,TRICKSTER,PEACE_BOND,VIGILANT_BLESSING,SPREAD,STARRY,FIRE_SPIRIT,wizard.command,TRANSMUTER_STONE].includes(feature.id) ? replaceUniqueEffect(before,feature.id)
    : feature.id===PREY ? endRestFeatures(before,[PREY]) : studying && !studyFailed ? replaceStudy(before)
    : feature.id===MARK ? renewMark(before,(await OBR.scene.items.getItems(resolvedTargetIds))[0])
    : feature.id===BRAMBLES ? replaceBrambles(before) : feature.id === SHARPEN ? replaceSharpen(before) : replacePalm(before,feature.id,resolvedTargetIds[0]);
  if (oathCapstone(feature.id)) feature=capstoneUse(feature,sourceItem,slotLevel,round);
  const remainingTrinkets=feature.id===GHOST_WALK ? ghostPayment(sourceItem.metadata[META_KEY],before,trinketId) : null;
  activation = planClassFeatureActivation({
    state: palm.state,
    feature:remainingTrinkets ? {...feature,resourceCosts:[]} : feature,
    poolsById: CLASS_FEATURE_RESOURCE_POOL_BY_ID,
    characterBuild: profile.characterBuild,
    abilityModifiers: profile.abilityModifiers,
    sourceId: sourceItem.id,
    targetIds: resolvedTargetIds,
    currentRound: round,
    currentTurnKey: turnState.turnKey,
    instanceId,
    choiceId,
    resourceValues,
    enabledFeatureIds: getEnabledClassFeatures(profile).map((entry) => entry.id),
  });
  if (!activation.ok) {
    throw classFeatureError(activation.reason || "invalid-activation", activation.poolId);
  }
  // The choice the activation took: the one asked, or the one configured on the sheet (Storm Aura's Tundra).
  const plannedChoiceId = String(activation.instance?.choiceId || choiceId || "").trim();
  // Lot F5-1 of docs/STUDIO_TALENTI.md: temporary hit points counted on the sheet (a feat's) stop the command without
  // the level or the modifier.
  const temporaryHpBlocker = classFeatureTemporaryHpSheetBlocker(feature, plannedChoiceId, profile);
  if (temporaryHpBlocker) throw new Error(temporaryHpBlocker);
  const temporaryHpApplications = [
    ...classFeatureTemporaryHpApplications(feature, {
      sourceId: sourceItem.id,
      targetIds: resolvedTargetIds,
      selectedTargetIds: await selectedTemporaryHpCreatureIds(feature, plannedChoiceId, targetIds, sourceItem.id, profile.characterBuild),
      choiceId: plannedChoiceId,
      characterBuild: profile.characterBuild,
      abilityModifiers: profile.abilityModifiers,
      value,
    }),
    // A shifter's Shifting: temporary hit points from the sheet (Beasthide's d6 entered at the table, as value).
    ...speciesShiftTemporaryHp(feature, profile, sourceItem, value),
    ...speciesChoiceTemporaryHp(feature, profile, choiceId, sourceItem, resolvedTargetIds, value),
  ];
  // The creatures that gain temporary hit points without being the feature's targets (the Bear spirit's) are read
  // and written by the same command.
  for (const application of temporaryHpApplications) {
    if (!itemIds.includes(application.targetId)) itemIds.push(application.targetId);
  }
  const conditionFeature = adapter === "bardic-inspiration"
    ? featureWithEloquenceInfallibleReminder(feature, profile)
    : feature;
  const additions = recoverSlot ? [] : speciesTurnEndReminders(feature, profile, sourceItem.id, classFeatureConditionInstancesForActivation(
    conditionFeature,
    activation.instance,
    sourceItem.name,
    profile.characterBuild,
  ));
  if (feature.id===TWIST || feature.id===VINES || feature.id===CONQUERING) for (const pill of additions) {
    if (!pill.saveReminder) continue;
    const {dcSource,...reminder}=pill.saveReminder;
    const dc=feature.id===TWIST ? rangerSpellDC(profile) : paladinSpellDC(profile);
    pill.saveReminder=dc===null ? reminder : {...reminder,dc};
  }
  if (presence) for (const pill of additions) {
    pill.condition="Spaventato";
    pill.displayLabel="Presenza Intimidatoria";
    pill.effectDetail="Paura del Barbaro fino alla fine del suo prossimo turno. Può prolungarla con un’azione.";
    pill.saveReminder=presenceCheck;
  }
  if (feature.id==="barbaro-ira" && getEnabledClassFeatures(profile).some(f=>f.id==="barbaro-cammino-del-berserker-ira-incontenibile")) {
    for (const pill of additions) if (pill.effectId===feature.id && pill.targetId===sourceId) {
      pill.mechanics={...pill.mechanics,conditionImmunities:["Affascinato","Spaventato"]};
      pill.effectDetail="Ira Incontenibile · immunità a fascino e paura. Effetti già in corso sospesi.";
    }
  }
  if (feature.id===ARMS && withVisage) {
    const visage = getEnabledClassFeatures(profile).find(f=>f.id===VISAGE);
    if (!visage) throw new Error("Volto del Sé Astrale non disponibile.");
    const second = planClassFeatureActivation({state:activation.state,feature:visage,poolsById:CLASS_FEATURE_RESOURCE_POOL_BY_ID,
      characterBuild:profile.characterBuild,abilityModifiers:profile.abilityModifiers,sourceId,targetIds:[sourceId],
      currentRound:round,currentTurnKey:turnState.turnKey,instanceId:instanceId+"-visage",
      enabledFeatureIds:getEnabledClassFeatures(profile).map(f=>f.id)});
    if (!second.ok) throw classFeatureError(second.reason,second.poolId);
    activation.state = second.state;
    additions.push(...classFeatureConditionInstancesForActivation(visage,second.instance,sourceItem.name,profile.characterBuild));
  }
  const symbiosis=feature.id===SYMBIOSIS && additions.find(c=>c.effectId===SYMBIOSIS && c.targetId===sourceId);
  if (feature.id===SYMBIOSIS) {
    if (!symbiosis) throw new Error("Entità Simbiotica non disponibile.");
    symbiosis.mechanics={...symbiosis.mechanics,endsWhenTempHpGone:true,endsWhenTempHpReplaced:true};
  }
  let summonedSpirit=null,arrival=null;
  if (feature.id===FIRE_SPIRIT && position) {
    const previous=getClassFeatureState(sourceItem).instances.find(i=>i.featureId===FIRE_SPIRIT);
    if (expectedSpirit!==undefined && expectedSpirit!==(previous?.instanceId || "")) throw new Error("Spirito cambiato.");
    const {wildfireToken,wildfireArrival}=await import("./druidWildfire.js");
    summonedSpirit=wildfireToken(sourceItem,profile,additions.find(c=>c.effectId===FIRE_SPIRIT),position,makeImage);
    arrival=await wildfireArrival(summonedSpirit,profile,askWildfire);
  }
  const instancesByTarget = {};
  for (const instance of additions) {
    (instancesByTarget[instance.targetId] ||= []).push(instance);
  }
  const currentItems = await OBR.scene.items.getItems(itemIds);
  const currentById = new Map(currentItems.map((item) => [item.id, item]));
  if (feature.id===SHADOW_HOUND) {
    if (astralState(sourceItem).blocked || resolvedTargetIds.length!==1)
      throw new Error("Per evocare il Segugio devi poter agire e scegliere una sola preda.");
    const {houndToken}=await import("./sorcererHound.js");
    summonedSpirit=houndToken(sourceItem,profile,currentById.get(resolvedTargetIds[0]),
      additions.find(c=>c.effectId===SHADOW_HOUND),position,makeImage);
  }
  let cube=null;
  if (feature.id===SPREAD && position) {
    const [dpi,scale]=await Promise.all([OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);
    const cells=scale?.parsed && spellAreaGridCells({value:9,unit:"m"},scale.parsed);
    if (![position.x,position.y].every(Number.isFinite) || !(cells>0) || !(dpi>0) || !sourceItem.position ||
        !classFeatureTargetWithinRange({position:sourceItem.position,size:1},{position,size:1},cells,dpi))
      throw new Error("Scegli la prima casella del cubo entro 9 m.");
    const pill=additions.find(c=>c.effectId===SPREAD && c.targetId===sourceId);
    if (!pill?.parentEffectId) throw new Error("Cubo non disponibile.");
    const half=spellAreaGridCells({value:1.5,unit:"m"},scale.parsed)*dpi/2;
    const {multiplier,elevation}=spiritGeometry(sourceItem,dpi,scale);
    cube={instanceId:classFeatureStateOperationId("cube"),parentId:pill.parentEffectId,featureId:SPREAD,
      dpi,height:4*half*multiplier/dpi,elevation,
      point:{x:position.x+half,y:position.y+half},side:half*4};
    pill.mechanics={...pill.mechanics,cube};
  }
  let spirit=null;
  if (feature.id===SPIRIT_TOTEM) {
    const [dpi,scale]=await Promise.all([OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);
    const point=spiritPoint(sourceItem,conditionInstancesForMeta(sourceItem.metadata[META_KEY]),position,null,dpi,scale);
    const pill=additions.find(c=>c.effectId===SPIRIT_TOTEM && c.targetId===sourceId);
    if (!pill || !pill.parentEffectId) throw new Error("Totem non disponibile.");
    spirit={point,geometry:spiritGeometry(sourceItem,dpi,scale),instanceId:classFeatureStateOperationId("spirit"),featureId:SPIRIT_TOTEM,
      parentId:pill.parentEffectId,element:plannedChoiceId};
    pill.mechanics={...pill.mechanics,spirit};
    if (plannedChoiceId==="orso") {
      const explicit=Array.isArray(targetIds) && targetIds.length>0;
      if (explicit && targetIds.some(id=>!temporaryHpApplications.some(t=>t.targetId===id)))
        throw new Error("Scegli soltanto creature per lo Spirito dell’Orso.");
      if (temporaryHpApplications.some(t=>!inSpiritAura(spirit,currentById.get(t.targetId)))) {
        if (explicit || temporaryHpApplications.some(t=>t.targetId!==sourceId))
          throw new Error("Scegli le creature entro 9 m dallo spirito.");
        temporaryHpApplications.length=0;
      }
    }
  }
  if (feature.id===ANIMATE_ITEM) {
    const object=currentById.get(resolvedTargetIds[0]);
    const data=object?.metadata?.[META_KEY];
    const actor=sourceItem.metadata[META_KEY]?.actorProfileId || profile.actorProfileId;
    if (actor && actor===(data?.actorProfileId || data?.initiativeCard?.actorProfileId))
      throw new Error("L’oggetto condivide il profilo del Bardo. Scegli una pedina indipendente.");
    const shared=object && await OBR.scene.items.getItems(i=>i.metadata?.[META_KEY]?.sharedHpSourceId===object.id);
    if (!object || data?.initiativeCard?.characterBuild?.length || data?.sharedHpSourceId || shared.length ||
      conditionInstancesForMeta(data).some(c=>c.active!==false && c.effectId===ANIMATE_ITEM && c.sourceId!==sourceId))
      throw new Error("Scegli una pedina libera per l’oggetto da animare.");
    const {animateObject}=await import("./bardDancingItem.js");
    animateObject(instancesByTarget[object.id]?.find(i=>i.effectId===ANIMATE_ITEM),profile,data);
  }
  const rangerReport=feature.id===HUNTER_SENSE
    ? await inspectDefenses(OBR,currentById.get(sourceId),currentById.get(resolvedTargetIds[0]),protectedTarget) : "";
  // Only the feature the GM used: a parent or a child activated along with it spends nothing.
  if (feature.id===WOLF_TRIP) {
    const blocker=wolfSizeBlocker(currentById.get(resolvedTargetIds[0]));
    if (blocker) throw new Error(blocker);
  }
  const reaction = classFeatureReactionSpend(backlash ? getClassFeatureDefinition(UNSTABLE) : feature,
    currentById.get(sourceItem.id) || sourceItem, turnState.state, spendReaction);
  if (feature.id===wizard.text) {
    const {creatureCanReact}=await import("./reactionCandidatesCore.js");
    if (!spendReaction || reaction.alreadyUsed || !creatureCanReact(currentById.get(sourceId)))
      throw new Error("Comunione con il Testo richiede una reazione disponibile.");
  }
  if (feature.id===ARCANE_DEFLECTION) {
    const {creatureCanReact}=await import("./reactionCandidatesCore.js");
    if (expectedTurn!==undefined && turnState.turnKey!==expectedTurn) throw new Error("Turno cambiato. Ricontrolla la reazione.");
    if (!spendReaction || !reaction.applies || reaction.alreadyUsed || !creatureCanReact(currentById.get(sourceId)))
      throw new Error("Deviazione Arcana richiede una reazione disponibile.");
  }
  if (feature.id===ILLUSORY_SELF) {
    const {creatureCanReact}=await import("./reactionCandidatesCore.js");
    if (!spendReaction || reaction.alreadyUsed || !creatureCanReact(currentById.get(sourceId)))
      throw new Error("Sosia Illusorio non disponibile.");
  }
  if (feature.id===INFEST) {
    const [{creatureCanReact},{infestationCheck,animateCorpse}]=await Promise.all([
      import("./reactionCandidatesCore.js"),import("./druidInfestation.js")]);
    if (!spendReaction || reaction.alreadyUsed || !creatureCanReact(currentById.get(sourceId)))
      throw new Error("Infestazione Fungina richiede una reazione disponibile.");
    const target=currentById.get(resolvedTargetIds[0]);
    const check=infestationCheck(target);
    if (check.confirm && !await askGame(OBR,{actorId:sourceId,targetIds:resolvedTargetIds,
      title:"Confermi i requisiti del bersaglio?",subject:check.subject,action:"Anima",current:()=>isCurrentSceneEpoch(originEpoch)}))
      throw new Error("Infestazione annullata.");
    animateCorpse(instancesByTarget[target.id]?.find(i=>i.effectId===INFEST),target,await OBR.scene.items.getItems());
  }
  if (feature.id===BALANCE) {
    const {bendLuckBlocker}=await import("./reactionCandidatesCore.js");
    const blocker=bendLuckBlocker(currentById.get(sourceId));
    if (blocker || !spendReaction || reaction.alreadyUsed) throw new Error(blocker || "Serve una reazione disponibile.");
    const roller=currentById.get(resolvedTargetIds[0]);
    if (roller?.id!==sourceId) {
      const distance=await (await import("./reactionSceneContext.js")).loadReactionSceneGrid();
      if (!roller?.position || (distance(sourceItem,roller) ?? Infinity)>18)
        throw new Error("Scegli chi tira entro 18 m.");
    }
  }
  if (feature.id===BEND_LUCK) {
    const {bendLuckBlocker}=await import("./reactionCandidatesCore.js");
    const confirmed=mode==="confirmed-reaction";
    const blocker=bendLuckBlocker(currentById.get(sourceId),confirmed);
    if (blocker || !spendReaction || (reaction.alreadyUsed && !confirmed)) throw new Error(blocker || "Serve una reazione disponibile.");
    if (mode==="attack-roll") {
      const [attacker]=targetIds?.length===1 ? await OBR.scene.items.getItems(targetIds) : [];
      if (attacker?.layer!=="CHARACTER" || attacker.attachedTo || attacker.id===sourceId)
        throw new Error("Deve tirare un’altra creatura visibile.");
    }
  }
  if (feature.id===COSMIC_OMEN) {
    const [{creatureCanReact},{canSeeForDodge}]=await Promise.all([
      import("./reactionCandidatesCore.js"),import("./tokenSensesCore.js")]);
    const druid=currentById.get(sourceId);
    if (!spendReaction || reaction.alreadyUsed || !creatureCanReact(druid))
      throw new Error("Profezia Cosmica richiede una reazione disponibile.");
    if (!canSeeForDodge(druid)) throw new Error("Devi poter vedere chi tira.");
    if (mode==="attack-roll") {
      const [attacker]=targetIds?.length===1 ? await OBR.scene.items.getItems(targetIds) : [];
      if (attacker?.layer!=="CHARACTER" || attacker.attachedTo) throw new Error("Seleziona un bersaglio visibile.");
      const distance=await (await import("./reactionSceneContext.js")).loadReactionSceneGrid();
      if (attacker.id!==sourceId && (distance(druid,attacker)??Infinity)>9)
        throw new Error("Profezia Cosmica richiede un bersaglio entro 9 m.");
    }
  }
  if (feature.id===WAR_BLESSING) {
    const {creatureCanReact}=await import("./reactionCandidatesCore.js");
    if (!spendReaction || reaction.alreadyUsed || !creatureCanReact(currentById.get(sourceId)))
      throw new Error("Benedizione del Dio della Guerra richiede una reazione disponibile.");
    if (mode==="attack-roll")
      await resolveTargetIds(sourceId,{targeting:{mode:"single-target",maxTargets:1,rangeMeters:9,excludeSource:true}},targetIds);
  }
  if (usedDie) {
    const {creatureCanReact}=await import("./reactionCandidatesCore.js");
    const bard=currentById.get(sourceId);
    if (!spendReaction || reaction.alreadyUsed || !creatureCanReact(bard)) throw new Error("Serve una reazione disponibile.");
    const conditions=id=>conditionInstancesForMeta(currentById.get(id)?.metadata?.[META_KEY]);
    if (!conditions(usedDie.targetIds[0]).some(c=>c.active!==false && c.parentEffectId===renewInstanceId &&
      c.effectId===BARDIC_INSPIRATION_FEATURE_ID && c.sourceId===sourceId)) throw new Error("Dado non più disponibile.");
    if (silenced(conditions(sourceId)) || silenced(conditions(resolvedTargetIds[0])))
      throw new Error("Il destinatario deve poterti sentire.");
  }
  if (captureShadow) {
    const {creatureCanReact}=await import("./reactionCandidatesCore.js");
    if (!spendReaction || reaction.alreadyUsed || !creatureCanReact(currentById.get(sourceId)))
      throw new Error("Serve una reazione disponibile per catturare l’ombra.");
  }
  if (feature.id===GLORIOUS) {
    const {creatureCanReact}=await import("./reactionCandidatesCore.js");
    if (!spendReaction || reaction.alreadyUsed || !creatureCanReact(currentById.get(sourceId)))
      throw new Error("Difesa Gloriosa richiede una reazione disponibile.");
  }
  if (feature.id===TWIST) {
    const {creatureCanReact}=await import("./reactionCandidatesCore.js");
    if (!spendReaction || reaction.alreadyUsed || !creatureCanReact(currentById.get(sourceId)))
      throw new Error("Scambio Seducente richiede una reazione disponibile.");
  }
  if (feature.id===SPELL_THIEF) {
    const {creatureCanReact}=await import("./reactionCandidatesCore.js");
    if (reaction.alreadyUsed || !creatureCanReact(currentById.get(sourceId)))
      throw new Error("Ladro di Incantesimi richiede una reazione disponibile.");
  }
  if (backlash) {
    const {creatureCanReact}=await import("./reactionCandidatesCore.js");
    if (!reaction.applies || reaction.alreadyUsed || !creatureCanReact(currentById.get(sourceId)))
      throw new Error("Reazione Instabile non disponibile.");
    for (const other of await OBR.scene.items.getItems()) {
      if (!itemIds.includes(other.id) && conditionInstancesForMeta(other.metadata?.[META_KEY])
        .some(c=>c.parentEffectId===renewInstanceId && isClassFeatureConditionType(c.type))) itemIds.push(other.id);
    }
  }
  if (stone) {
    const {creatureCanReact}=await import("./reactionCandidatesCore.js");
    if (initiativeTurnCreatureId(turnState.state)!==stoneTarget) throw new Error("Turno cambiato.");
    if (!reaction.applies || reaction.alreadyUsed || !creatureCanReact(currentById.get(sourceId)))
      throw new Error(reaction.message || "Serve una reazione disponibile.");
  }
  const metadataPatches = [{
    id: sourceItem.id,
    fields: {
      [CLASS_FEATURE_STATE_FIELD]: {
        mode: "set",
        value: activation.state,
        expected: metadataFieldExpectation(
          sourceItem.metadata?.[META_KEY] || {},
          CLASS_FEATURE_STATE_FIELD,
        ),
      },
    },
  }];
  if (usedDie) {
    for (const id of itemIds) {
      const field={mode:"assert",expected:metadataFieldExpectation(currentById.get(id)?.metadata?.[META_KEY] || {},"conditions")};
      if (id===sourceId) metadataPatches[0].fields.conditions=field;
      else metadataPatches.push({id,fields:{conditions:field}});
    }
  }
  if (feature.id===INFEST) {
    const target=currentById.get(resolvedTargetIds[0]);
    const guards=(item,names)=>Object.fromEntries(names.map(field=>[field,
      {mode:"assert",expected:metadataFieldExpectation(item.metadata[META_KEY],field)}]));
    Object.assign(metadataPatches[0].fields,guards(currentById.get(sourceId),["initiativeCard","conditions","hp"]));
    metadataPatches.push({id:target.id,fields:guards(target,["conditions","hp","hpMax","initiativeCard","creatureType","creatureTypeName","creatureTypeLabel","sharedHpSourceId"])});
  }
  if (feature.id===ANIMATE_ITEM) {
    const id=resolvedTargetIds[0],meta=currentById.get(id).metadata?.[META_KEY] || {};
    metadataPatches[0].fields.initiativeCard={mode:"assert",expected:metadataFieldExpectation(sourceItem.metadata[META_KEY],"initiativeCard")};
    metadataPatches.push({id,fields:Object.fromEntries(["actorProfileId","initiativeCard","conditions","sharedHpSourceId"].map(field=>
      [field,{mode:"assert",expected:metadataFieldExpectation(meta,field)}]))});
  }
  if (feature.id===ANIMAL) {
    if (activeClassFeatureInstances(before,round).some(i=>i.featureId===ANIMAL))
      throw new Error("Termina il legame UA precedente prima di sostituire la bestia.");
    if (!animalConfig) throw new Error("Conferma il rituale e configura la bestia UA.");
    const id=resolvedTargetIds[0],meta=currentById.get(id)?.metadata?.[META_KEY];
    const pill=instancesByTarget[id]?.find(p=>p.effectId===ANIMAL);
    linkAnimal(pill,profile,getEnabledClassFeatures(profile),meta,animalConfig);
    metadataPatches[0].fields.initiativeCard={mode:"assert",expected:metadataFieldExpectation(sourceItem.metadata[META_KEY],"initiativeCard")};
    metadataPatches.push({id,fields:Object.fromEntries(["hpMax","initiativeCard","conditions","creatureType"].map(field=>
      [field,{mode:"assert",expected:metadataFieldExpectation(meta,field)}]))});
  }
  let oldCompanionPills;
  if (feature.id===RANGER_COMPANION) {
    if (activeClassFeatureInstances(before,round).some(i=>i.featureId===RANGER_COMPANION))
      throw new Error("Termina il legame precedente prima di scegliere una nuova bestia.");
    const id=resolvedTargetIds[0];
    const meta=currentById.get(id)?.metadata?.[META_KEY];
    const bond=instancesByTarget[id]?.find(p=>p.effectId===RANGER_COMPANION);
    const sourceMeta=sourceItem.metadata[META_KEY];
    const key=restoreCompanionKey || createInstanceId();
    const previous=companionOf(meta);
    if (restoreCompanionKey) {
      const scene=await OBR.scene.items.getItems();
      const owner=scene.find(i=>i.id===sourceId);
      if (sourceMeta.rangerCompanion?.key!==key || owner?.metadata?.[META_KEY]?.rangerCompanion?.key!==key ||
        rememberedBeast(scene,owner)?.id!==id) throw new Error("Identità del compagno cambiata.");
      if (previous) oldCompanionPills=conditionInstancesForMeta(meta)
        .filter(c=>c.parentEffectId===previous.parentEffectId).map(c=>({itemId:id,instanceId:c.id}));
    }
    linkCompanion(bond,profile.characterBuild,meta,await companionView(currentById.get(id),OBR),
      new Set(getEnabledClassFeatures(profile).map(f=>f.id)),key,restoreCompanionKey?previous?.id:"");
    metadataPatches[0].fields.rangerCompanion={mode:"set",expected:metadataFieldExpectation(sourceMeta,"rangerCompanion"),
      value:companionIdentity(currentById.get(id),key)};
    metadataPatches[0].fields.initiativeCard={mode:"assert",expected:metadataFieldExpectation(sourceMeta,"initiativeCard")};
    instancesByTarget[id].push(companionDodge(bond));
    metadataPatches.push({id,fields:Object.fromEntries(["hpMax","initiativeCard","actorProfileId","conditions","creatureType","challengeRating"].map(field=>
      [field,{mode:"assert",expected:metadataFieldExpectation(meta,field)}]))});
  }
  if (feature.id===WHISPER_MANTLE) {
    const meta=sourceItem.metadata[META_KEY];
    metadataPatches[0].fields.whisperShadows={mode:"set",expected:metadataFieldExpectation(meta,"whisperShadows"),
      value:shadowCount(sourceItem)+(captureShadow?1:-1)};
    if (captureShadow) metadataPatches[0].fields.conditions={mode:"assert",expected:metadataFieldExpectation(meta,"conditions")};
  }
  if (remainingTrinkets) Object.assign(metadataPatches[0].fields,trinketPatch(sourceItem,remainingTrinkets).fields);
  if (actionPatch) metadataPatches[0].fields.pcAttackState=actionPatch;
  if (feature.id===HARNESS || feature.id===CLERIC_HARNESS) {
    if (astralState(sourceItem).blocked) throw new Error("Non puoi agire mentre sei incapacitato.");
    const build=profile.characterBuild;
    const slot=recoverableSlots(build,activation.state.resources).find(s=>s.level===Number(slotLevel) && s.pact===slotPact);
    if (!slot) throw new Error("Scegli uno slot già speso entro metà del bonus di competenza, arrotondata per eccesso.");
    metadataPatches[0].fields[CLASS_FEATURE_STATE_FIELD].value=
      planClassFeatureResourceAdjustment(activation.state,getClassFeatureResourcePool(slot.poolId),build,{delta:1}).state;
  }
  if (recoverSlot) {
    const target=currentById.get(resolvedTargetIds[0]);
    if (!target || resolvedTargetIds.length!==1) throw new Error("Scegli un solo beneficiario.");
    const build=getInitiativeCard(target).characterBuild;
    const self=target.id===sourceId;
    const state=self ? activation.state : getClassFeatureState(target);
    const restored=bolsterSlot(state,build,Number(value),Number(slotLevel),slotPact);
    if (self) metadataPatches[0].fields[CLASS_FEATURE_STATE_FIELD].value=restored;
    else metadataPatches.push({id:target.id,fields:{[CLASS_FEATURE_STATE_FIELD]:{mode:"set",value:restored,
      expected:metadataFieldExpectation(target.metadata[META_KEY],CLASS_FEATURE_STATE_FIELD)}}});
  }
  const reckless=feature.id===RECKLESS;
  if (reckless) {
    const current=currentById.get(sourceItem.id);
    checkReckless(current,turnState);
    metadataPatches[0].fields.pcAttackState={mode:"assert",expected:metadataFieldExpectation(current.metadata[META_KEY],"pcAttackState")};
  }
  const maneuver=maneuverPlan(feature,profile,value,sourceItem,currentById.get(resolvedTargetIds[0]),turnState.state,{checkTotal,armorRecipient});
  if (maneuver.moves) {
    await requireSwapMovement(maneuver.turnActions.turnKey);
    const [live,now]=await Promise.all([OBR.scene.items.getItems(maneuver.moves.map(m=>m.targetId)),currentTurnState()]);
    if (now.turnKey!==turnState.turnKey || maneuver.moves.some((move,i)=>{
      const point=live.find(item=>item.id===move.targetId)?.position;
      const original=maneuver.moves[1-i].position;
      return !point || point.x!==original?.x || point.y!==original?.y;
    })) throw new Error("Turno o posizione cambiati. Ripeti Scambio.");
  }
  if (maneuver.temp) temporaryHpApplications.push(...maneuver.temp);
  if (feature.id===SPIRIT) {
    const level=profile.characterBuild.find(c=>c.classId==="guerriero").level;
    temporaryHpApplications.push({targetId:sourceItem.id,amount:level>=15 ? 15 : level>=10 ? 10 : 5});
  }
  // Activating the spirit grants Dash. Only the Dash itself costs a bonus action.
  if (feature.id===BARDIC_INSPIRATION_FEATURE_ID && astralState(sourceItem).blocked)
    throw new Error("Non puoi ispirare mentre sei incapacitato.");
  if (feature.id===UNSETTLING) {
    const blocked=unsettlingBlocker(sourceItem,turnState.state);
    if (blocked) throw new Error(blocked);
  }
  const monk = projectMind || feature.id===EAGLE_SPIRIT ? null : monkBonusPlan(sourceItem, turnState.state, moonBonus ? WILD_SHAPE+"-bonus" : feature.id);
  if (monk?.reason) throw new Error(monk.reason);
  if (feature.id===BLADESONG && bladeEquipmentBlocked(profile)) throw new Error("Non puoi attivare la Melodia con armatura pesante o scudo.");
  if ([BLADESONG,TRANCE,REVELATION,UMBRAL_FORM,DIVINE_WINGS,DRAGON_WINGS].includes(feature.id) && astralState(sourceItem).blocked)
    throw new Error("Non puoi agire mentre sei incapacitato.");
  if (feature.id===DRAGON_WINGS) {
    const armored=profile.characterBuild.some(c=>c.classId==="monaco" && profile.monkEquipment==="armor" ||
      (c.classId==="barbaro" || c.subclassId==="chierico-dominio-della-forgia") && ["armor","heavy"].includes(profile.barbarianEquipment));
    if (armored && !await askGame(OBR,{actorId:sourceId,current:()=>isCurrentSceneEpoch(originEpoch),
      title:"Ali di Drago",subject:"L’armatura è adattata alle ali?",action:"Spiega le ali",ask:askArmor}))
      throw new Error("Attivazione annullata.");
  }
  if (feature.id===ELEGANT && (!monk || !turnState.turnKey)) throw new Error("Manovra Elegante richiede il tuo turno.");
  if (feature.id===AIM) {
    if (!monk || !turnState.turnKey) throw new Error("Mira Stabile richiede il tuo turno.");
    const snapshot=await readTurnMovement(turnState.turnKey);
    if (hasMoved(sourceItem,turnState.turnKey) || (snapshot?.available && snapshot.totalMeters>0))
      throw new Error("Mira Stabile va usata prima del movimento.");
  }
  if (feature.id==="barbaro-ira" && monk && getEnabledClassFeatures(profile).some(f=>f.id===POUNCE))
    monk.next.instinctivePounce=true;
  if (feature.id===BOND && monk) monk.next.bondedWeaponId=weaponId;
  const rerollPlan=feature.id===EMPOWERED_HEALING ? empoweredHealing(currentById.get(sourceId),turnState.state) : null;
  if (rerollPlan?.reason) throw new Error(rerollPlan.reason);
  if (monk || maneuver.turnActions || rerollPlan?.next) {
    const meta = sourceItem.metadata?.[META_KEY] || {};
    metadataPatches[0].fields.pcAttackState = {
      mode:"set", expected:metadataFieldExpectation(meta, "pcAttackState"),
      value:{...meta.pcAttackState, version:1, ...(monk?{monkTurn:monk.next}:{turnActions:rerollPlan?.next || maneuver.turnActions})},
    };
  }
  const gainedIds = [];
  for (const application of temporaryHpApplications) {
    const item = currentById.get(application.targetId);
    const meta = item?.metadata?.[META_KEY] || {};
    const hp = Number(meta.hp);
    const hpMax = Number(meta.hpMax);
    if (!Number.isFinite(hp) || !Number.isFinite(hpMax) || hpMax <= 0) {
      if (symbiosis) throw new Error("Imposta prima i PF del Druido.");
      continue;
    }
    const change = calculateQuickHPChange({
      mode: QUICK_HP_MODES.TEMP,
      value: application.amount,
      hp,
      hpMax,
      tempHp: meta.tempHp,
    });
    if (symbiosis && change.tempHp>0) {
      if (lockedTemporaryHpPill(meta)) throw new Error("I PF temporanei della trasformazione non si possono sostituire.");
      const accepted=await askGame(OBR,{actorId:sourceId,current:()=>isCurrentSceneEpoch(originEpoch),
        title:"Entità Simbiotica",subject:`PF temporanei ${change.tempHp} → ${change.requested}`,
        action:"Sostituisci e attiva",ask:askReplacement});
      if (!accepted) throw new Error("Attivazione annullata.");
    }
    if (!symbiosis && !change.changed) continue;
    gainedIds.push(application.targetId);
    // CAP-TEMP: the temporary hit points in their own field (quickHpCore.js).
    const tempHpField = quickHPTempHpPatchField(meta, symbiosis ? change.requested : change.afterTempHp, metadataFieldExpectation(meta, "tempHp"));
    metadataPatches.push({
      id: application.targetId,
      ...(symbiosis ? {tempHpSourceId:symbiosis.id} : {}),
      fields: {
        ...(symbiosis ? {tempHpSource:{value:symbiosis.id,expected:metadataFieldExpectation(meta,"tempHpSource")}} : {}),
        hp: {
          mode: "set",
          value: change.afterHP,
          expected: metadataFieldExpectation(meta, "hp"),
        },
        ...(tempHpField ? { tempHp: tempHpField } : {}),
        hpMax: {
          mode: "assert",
          expected: metadataFieldExpectation(meta, "hpMax"),
        },
      },
    });
  }
  const activationOperations = Object.keys(instancesByTarget).length
    ? [{ type: "condition:add-instances", instancesByTarget }]
    : [];
  if (consuming) {
    const source=sourceItem.metadata[META_KEY];
    const fields=metadataPatches[0].fields;
    for (const field of ["conditions","initiativeCard"]) fields[field]={mode:"assert",expected:metadataFieldExpectation(source,field)};
    if (choiceId!=="object") {
      const target=currentById.get(resolvedTargetIds[0]);
      if (!target || target.id!==targetIds[0]) throw new Error("Il bersaglio è cambiato.");
      const meta=target.metadata?.[META_KEY] || {};
      const guards=Object.fromEntries(["conditions","initiativeCard","tempHp","attitude","sharedHpSourceId","creatureType","creatureTypeName","creatureTypeLabel"].map(field=>
        [field,{mode:"assert",expected:metadataFieldExpectation(meta,field)}]));
      if (target.id===sourceId) Object.assign(fields,guards);
      else metadataPatches.push({id:target.id,fields:guards});
      if (choiceId!=="youth") {
        const {masterHealing}=await import("./wizardMaster.js");
        const plan=masterHealing(target,choiceId,instanceId,metadataFieldExpectation);
        activationOperations.push(...plan.operations);
        if (plan.restored) metadataPatches.push({id:target.id,maxHpAware:true,fields:{}});
      }
    }
  }
  if (arrival) activationOperations.push(...arrival.wards);
  if (arrival?.updates.length) activationOperations.push({type:"hp:set",updates:arrival.updates});
  if (wild || symbiosis) {
    const removals=conditionInstancesForMeta(sourceItem.metadata[META_KEY])
      .filter(c=>c.active!==false && c.effectId===SYMBIOSIS && c.sourceId===sourceId)
      .map(c=>({itemId:sourceId,instanceId:c.id}));
    if (removals.length) activationOperations.unshift({type:"condition:remove-instances",removals});
  }
  if (hypnotic) {
    const {creatureKey}=await import("./redemptionEmissary.js");
    const target=currentById.get(resolvedTargetIds[0]);
    if (!target) throw new Error("Il bersaglio non è più presente.");
    const key=creatureKey(target);
    const meta=sourceItem.metadata[META_KEY];
    const excluded=Array.isArray(meta.hypnoticGazeExcluded) ? meta.hypnoticGazeExcluded : [];
    if (!priorGaze && excluded.includes(key)) throw new Error("Hai già usato lo Sguardo su questa creatura. Attendi il riposo lungo.");
    const targetMeta=target.metadata?.[META_KEY] || {};
    if (priorGaze && !conditionInstancesForMeta(targetMeta).some(c=>c.active!==false &&
        c.parentEffectId===renewInstanceId && c.effectId===HYPNOTIC_GAZE && c.sourceId===sourceId))
      throw new Error("Sguardo già terminato.");
    const fields=metadataPatches[0].fields;
    fields.hypnoticGazeExcluded={expected:metadataFieldExpectation(meta,"hypnoticGazeExcluded"),
      mode:"set",value:[...new Set([...excluded,key])]};
    fields.conditions={mode:"assert",expected:metadataFieldExpectation(meta,"conditions")};
    metadataPatches.push({id:target.id,fields:Object.fromEntries(["actorProfileId","initiativeCard","conditions"].map(field=>
      [field,{mode:"assert",expected:metadataFieldExpectation(targetMeta,field)}]))});
  }
  if (commanding) {
    const {creatureKey}=await import("./redemptionEmissary.js");
    const {revisedCreatureType}=await import("./rangerRevised.js");
    const target=currentById.get(resolvedTargetIds[0]);
    if (resolvedTargetIds.length!==1 || !target || target.id===sourceId) throw new Error("Scegli un non morto.");
    const type=revisedCreatureType(target);
    if (type && type!=="undead") throw new Error("Il bersaglio non è un non morto.");
    const key=creatureKey(target);
    const meta=sourceItem.metadata[META_KEY];
    const excluded=Array.isArray(meta.commandUndeadExcluded) ? meta.commandUndeadExcluded : [];
    if (excluded.includes(key)) throw new Error("Ha già superato il TS contro il tuo comando.");
    const fields=metadataPatches[0].fields;
    fields.commandUndeadExcluded={expected:metadataFieldExpectation(meta,"commandUndeadExcluded"),
      ...(mode==="passed" ? {mode:"set",value:[...excluded,key]} : {mode:"assert"})};
    fields.conditions={mode:"assert",expected:metadataFieldExpectation(meta,"conditions")};
    const targetMeta=target.metadata?.[META_KEY] || {};
    metadataPatches.push({id:target.id,fields:Object.fromEntries(
      ["actorProfileId","initiativeCard","creatureType","creatureTypeName","creatureTypeLabel","conditions"].map(field=>
        [field,{mode:"assert",expected:metadataFieldExpectation(targetMeta,field)}]))});
  }
  if (feature.id===READ_THOUGHTS) {
    const {creatureKey}=await import("./redemptionEmissary.js");
    const target=currentById.get(resolvedTargetIds[0]);
    if (resolvedTargetIds.length!==1 || !target || target.id===sourceItem.id) throw new Error("Scegli un’altra creatura.");
    const key=creatureKey(target);
    const meta=sourceItem.metadata[META_KEY];
    const excluded=Array.isArray(meta.readThoughtsExcluded) ? meta.readThoughtsExcluded : [];
    if (excluded.includes(key)) throw new Error("Ha già superato il TS. Attendi il tuo riposo lungo.");
    const fields=metadataPatches[0].fields;
    fields.readThoughtsExcluded={expected:metadataFieldExpectation(meta,"readThoughtsExcluded"),
      ...(mode==="passed" ? {mode:"set",value:[...excluded,key]} : {mode:"assert"})};
    fields.conditions={mode:"assert",expected:metadataFieldExpectation(meta,"conditions")};
    const targetMeta=target.metadata?.[META_KEY] || {};
    metadataPatches.push({id:target.id,fields:Object.fromEntries(["actorProfileId","initiativeCard"].map(field=>
      [field,{mode:"assert",expected:metadataFieldExpectation(targetMeta,field)}]))});
  }
  if (feature.id===VISIONS || feature.id===DUPLICITY || feature.id===DRAGON_PRESENCE) {
    const meta=sourceItem.metadata[META_KEY];
    const vision=feature.id===VISIONS;
    const minutes=vision ? meditation?.minutes : 1;
    if (!Number.isInteger(minutes) || minutes<1 || minutes>30) throw new Error("Indica i minuti di meditazione, al massimo pari a Saggezza.");
    const {hasEffectiveCondition}=await import("./conditionRulesCore.js");
    const focus=visionFocus(meta[CONC_META_KEY]);
    if (feature.id===DRAGON_PRESENCE) {
      if (focus && !await askGame(OBR,{actorId:sourceId,current:()=>isCurrentSceneEpoch(originEpoch),
        title:feature.name,subject:"Termini la concentrazione attuale.",action:"Attiva",ask:askPresence}))
        throw new Error("Attivazione annullata.");
    } else if ((vision?meditation.focus:duplicateFocus)!==focus) throw new Error("La concentrazione è cambiata.");
    if (hasEffectiveCondition(conditionInstancesForMeta(meta),"Incapacitato")) throw new Error("Non puoi concentrarti.");
    const {spellLifecycleOperations}=await import("./spellLifecycleOperationsCore.js");
    const {bossConditionAppliedAt}=await import("./bossActionExecutionCore.js");
    for (const key of [CONC_META_KEY,"conditions","initiativeCard"])
      metadataPatches[0].fields[key]={mode:"assert",expected:metadataFieldExpectation(meta,key)};
    activationOperations.push(...spellLifecycleOperations({casterId:sourceItem.id,targetIds:[sourceItem.id],
      spellId:feature.id,name:feature.name,concentration:true,turns:minutes*10,instanceId,appliedAt:bossConditionAppliedAt(turnState.state)}));
  }
  if ([SPREAD,SPIRIT_TOTEM,STARRY,FIRE_SPIRIT].includes(feature.id)) {
    for (const field of ["conditions","initiativeCard"])
      metadataPatches[0].fields[field]={mode:"assert",expected:metadataFieldExpectation(sourceItem.metadata[META_KEY],field)};
  }
  if (feature.id===SUMMER_BALM) {
    if (expectedTurn!==undefined && turnState.turnKey!==expectedTurn) throw new Error("Turno cambiato. Ricontrolla la cura.");
    const dice=resourceValues[SUMMER_BALM+"-usi"];
    const error=summerBalmError(profile,dice,value);
    if (error) throw new Error(error);
    const [{canSeeForDodge},{hasEffectiveCondition}]=await Promise.all([
      import("./tokenSensesCore.js"),import("./conditionRulesCore.js")]);
    const target=currentById.get(resolvedTargetIds[0]);
    const meta=target?.metadata?.[META_KEY],source=sourceItem.metadata[META_KEY];
    const side=graveSide(source.attitude);
    if (!target || target.id===sourceId || !side || graveSide(meta?.attitude)!==side || !visibleTarget ||
        !canSeeForDodge(sourceItem) || astralState(sourceItem).blocked)
      throw new Error("Scegli un altro alleato visibile entro 36 m.");
    if (!Number.isFinite(meta.hp) || !(meta.hpMax>0) || hasEffectiveCondition(conditionInstancesForMeta(meta),"Morto"))
      throw new Error("Scegli un alleato vivo con PF tracciati.");
    const heal=calculateQuickHPChange({mode:QUICK_HP_MODES.HEAL,value,hp:meta.hp,hpMax:meta.hpMax,tempHp:meta.tempHp});
    const temp=calculateQuickHPChange({mode:QUICK_HP_MODES.TEMP,value:dice,hp:heal.afterHP,hpMax:heal.hpMax,tempHp:heal.afterTempHp});
    const guards=(m,keys)=>Object.fromEntries(keys.map(field=>[field,{mode:"assert",expected:metadataFieldExpectation(m,field)}]));
    Object.assign(metadataPatches[0].fields,guards(source,["attitude","conditions","initiativeCard"]));
    metadataPatches.push({id:target.id,fields:guards(meta,["attitude","conditions","tempHp","sharedHpSourceId"])});
    activationOperations.push({type:"hp:set",updates:[{itemId:target.id,hp:heal.afterHP,hpMax:heal.hpMax,tempHp:temp.afterTempHp,
      expectedHP:metadataFieldExpectation(meta,"hp"),expectedHPMax:metadataFieldExpectation(meta,"hpMax"),
      hpIntents:[{mode:QUICK_HP_MODES.HEAL,amount:value,eventId:instanceId},
        {mode:QUICK_HP_MODES.TEMP,amount:dice,eventId:instanceId+":temp"}]}]});
  }
  if (feature.id===CAVALCADE) {
    const {planCavalcade}=await import("./clockworkCavalcade.js");
    cavalry=await planCavalcade(OBR.scene,sourceId,currentItems,cavalcade,instanceId,metadataFieldExpectation);
    metadataPatches[0].fields.initiativeCard={mode:"assert",expected:metadataFieldExpectation(sourceItem.metadata[META_KEY],"initiativeCard")};
    metadataPatches.push(...cavalry.patches);
    activationOperations.push(...cavalry.operations);
  }
  if (feature.id===PRESERVE_LIFE) {
    const {preserveAllocations}=await import("./clericLife.js");
    const recipients=resolvedTargetIds.map(id=>currentById.get(id));
    const allocations=preserveAllocations(profile,recipients,healing);
    metadataPatches[0].fields.initiativeCard={mode:"assert",expected:metadataFieldExpectation(sourceItem.metadata[META_KEY],"initiativeCard")};
    const updates=allocations.map(({id,amount})=>{
      const meta=currentById.get(id).metadata[META_KEY];
      const change=calculateQuickHPChange({mode:QUICK_HP_MODES.HEAL,value:amount,hp:meta.hp,hpMax:meta.hpMax,tempHp:meta.tempHp});
      const guards=["conditions","tempHp","sharedHpSourceId","creatureType","creatureTypeLabel","creatureTypeName"];
      if (id!==sourceId) guards.push("initiativeCard");
      metadataPatches.push({id,fields:Object.fromEntries(guards.map(field=>
        [field,{mode:"assert",expected:metadataFieldExpectation(meta,field)}]))});
      return {itemId:id,hp:change.afterHP,hpMax:change.hpMax,tempHp:change.afterTempHp,
        hpIntent:{mode:QUICK_HP_MODES.HEAL,amount,eventId:instanceId},
        expectedHP:metadataFieldExpectation(meta,"hp"),expectedHPMax:metadataFieldExpectation(meta,"hpMax")};
    });
    activationOperations.push({type:"hp:set",updates});
  }
  if (undead) {
    metadataPatches[0].fields.initiativeCard={mode:"assert",expected:metadataFieldExpectation(sourceItem.metadata[META_KEY],"initiativeCard")};
    for (const [id,meta] of snapshots) metadataPatches.push({id,fields:Object.fromEntries(undeadGuards.map(field=>
      [field,{mode:"assert",expected:metadataFieldExpectation(meta,field)}]))});
    if (destroyed.length) activationOperations.push({type:"hp:set",updates:destroyed.map(itemId=>{
      const meta=snapshots.get(itemId);
      return {itemId,hp:0,hpMax:meta.hpMax,tempHp:0,
        hpIntent:{mode:QUICK_HP_MODES.DAMAGE,amount:0,instantDeath:true,requireIndependentHp:true,
          deathDetail:"Distruggere Non Morti",eventId:instanceId},
        expectedHP:metadataFieldExpectation(meta,"hp"),expectedHPMax:metadataFieldExpectation(meta,"hpMax")};
    })});
  }
  if (command) {
    Object.assign(metadataPatches[0].fields,command.sourceFields);
    metadataPatches.push(command.targetPatch);
    activationOperations.unshift(...command.operations);
  }
  if (oldCompanionPills?.length) activationOperations.unshift({type:"condition:remove-instances",removals:oldCompanionPills});
  // No remaining target. The original cast still spends its slot, in the same Undo as the theft.
  if (feature.id===SPELL_THIEF && deniedCast) {
    if (resolvedTargetIds.length!==1 || resolvedTargetIds[0]!==deniedCast.casterId || deniedCast.casterId===sourceId)
      throw new Error("Lanciatore cambiato. Riprova.");
    activationOperations.push(...deniedCast.extraOperations);
    if (deniedCast.metamagic) metadataPatches.push(deniedCast.metamagic.patch);
  }
  if (stone && runeSave==="failed") activationOperations.push({type:"condition:automate",subjectIds:[stoneTarget]});
  if (monk?.next.bonus === "flurry" && featureId === "monaco-ki-raffica-di-colpi") {
    const technique = flurryTechnique(sourceItem,instanceId);
    if (technique) activationOperations.push({type:"condition:add-instances",instancesByTarget:{[sourceItem.id]:[technique]}});
  }
  if ((feature.id===ARMS || feature.id===AWAKENED) && burst?.failedIds?.length) {
    const {planAstralBurst} = await import("./monkElementCore.js");
    const targets = await OBR.scene.items.getItems([...new Set(burst.failedIds)]);
    const [dpi,scale] = await Promise.all([OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);
    const plan = planAstralBurst({feature,source:sourceItem,targets,profile,turnState:turnState.state,
      dpi,scale,eventId:instanceId,burst});
    activationOperations.push(...plan.operations);
    metadataPatches.push(...plan.options.metadataPatches.filter(p=>p.id!==sourceId));
    itemIds.push(...targets.map(t=>t.id));
  }
  activationOperations.unshift(...palm.operations,...(maneuver.operations || []));
  if (feature.id === WHOLENESS || feature.id === QUICK_HEAL || feature.id===SECOND_WIND || feature.id===UNEARTHLY_RECOVERY) {
    const meta = currentById.get(sourceItem.id)?.metadata?.[META_KEY] || {};
    const recovery=feature.id===UNEARTHLY_RECOVERY ? unearthlyRecovery(currentById.get(sourceItem.id),turnState.state) : null;
    if (recovery?.reason) throw new Error(recovery.reason);
    const amount = recovery ? recovery.amount : feature.id===SECOND_WIND ? secondWindAmount(profile,value) : feature.id === QUICK_HEAL ? quickHealing(profile,value) : wholenessAmount(profile);
    const change = calculateQuickHPChange({mode:QUICK_HP_MODES.HEAL,value:amount,hp:meta.hp,hpMax:meta.hpMax,tempHp:meta.tempHp});
    if (!change.changed) throw new Error("Nessun PF da recuperare.");
    activationOperations.push({type:"hp:set",updates:[{
      itemId:sourceItem.id,hp:change.afterHP,hpMax:change.hpMax,tempHp:change.afterTempHp,
      hpIntent:{mode:QUICK_HP_MODES.HEAL,amount,eventId:instanceId},
      expectedHP:metadataFieldExpectation(meta,"hp"),expectedHPMax:metadataFieldExpectation(meta,"hpMax"),
    }]});
  }
  if (renewInstanceId) activationOperations.unshift({
    type:"condition:remove-parent-effects", parentEffectIds:[renewInstanceId], conditionTypes:backlash?["class-feature","class-feature-area"]:["class-feature"],
  });
  if (classFeatureBreaksConcentration(feature)) {
    activationOperations.push({
      type: "concentration:break",
      casterIds: [sourceItem.id],
    });
  }
  const lastStand=feature.id===LAST_STAND ? startSamuraiTurn(sourceItem,turnState.state,damage,expectedSamurai) : null;
  if (lastStand) {
    if (!reaction.applies || reaction.alreadyUsed) throw new Error(reaction.message || "Serve la reazione del Samurai.");
    Object.assign(metadataPatches[0].fields,lastStand.fields);
    activationOperations.push(...lastStand.operations);
  }
  if (feature.id===FORGE_BLESSING && choiceId) {
    const target=currentById.get(resolvedTargetIds[0]);
    if (conditionInstancesForMeta(sourceItem.metadata[META_KEY]).some(c=>c.active!==false && c.condition==="Morto"))
      throw new Error("Il Chierico è morto.");
    const guards=actor=>Object.fromEntries(["initiativeCard","conditions"].map(field=>[field,
      {mode:"assert",expected:metadataFieldExpectation(actor.metadata?.[META_KEY] || {},field)}]));
    activationOperations.push(...forgeApplying(sourceItem,target,choiceId));
    Object.assign(metadataPatches[0].fields,guards(sourceItem));
    if (target.id!==sourceId) metadataPatches.push({id:target.id,fields:guards(target)});
  }
  if (feature.id===BASTION) {
    const ending=bastionEnding(await OBR.scene.items.getItems(),sourceId);
    for (const {itemId} of ending[0]?.removals || []) if (!itemIds.includes(itemId)) itemIds.push(itemId);
    activationOperations.unshift(...ending);
  }
  activationOperations.push(...reaction.operations);
  const endsCamouflage=["azione","azione_bonus","reazione"].includes(feature.activation?.primary)
    && camouflagePill(sourceItem);
  const faithful=feature.id===FAITHFUL_SUMMONS
    ? await (await import("./summonFaithful.js")).chooseFaithful(OBR,sourceId,instanceId,()=>isCurrentSceneEpoch(originEpoch))
    : null;
  const classFeatureMutation = await runEffectsMutation(
    activationOperations,
    {
      kind: "class-feature",
      label: resistedTwist ? "Scambio Seducente · TS superato o immunità" : panacheFailed ? "Spavalderia · nessun effetto" : studyFailed ? "Combattimento Intuitivo · prova fallita" : backlash ? "Reazione Instabile · "+(backlash.trigger==="damage"?"danno subito":"TS fallito") : `Capacità: ${feature.name}`,
      ...(endsCamouflage?{camouflageAction:{actor:sourceItem.id,pill:endsCamouflage.id}}:{}),
      ...(command?{sceneMetadataPreconditions:command.checks}:{}),
      ...(lastStand?{sceneMetadataPreconditions:lastStand.sceneMetadataPreconditions}:{}),
      ...(((usedDie || feature.id===wizard.mind || feature.id===INFEST || rerollPlan?.next) && turnState.turnKey) || backlash || stone || reckless || presence || (captureShadow && turnState.turnKey) || actionPatch || ([TWIST,PORTENT].includes(feature.id) && turnState.turnKey) || ([FORM,HUNT].includes(feature.id) && turnState.turnKey) || (feature.id===PROTECTORS && turnState.turnKey) || (feature.id===WOLF_TRIP && monk) || (autoActivateParentFeatureId && turnState.turnKey) || ([TRANCE,REVELATION,TELEPATHIC_SPEECH,UNEARTHLY_RECOVERY,UMBRAL_FORM,DIVINE_WINGS,DRAGON_WINGS,SPREAD,SPIRIT_TOTEM,SUMMER_BALM,HARNESS,CLERIC_HARNESS,UNSETTLING,UNBREAKABLE,BARDIC_INSPIRATION_FEATURE_ID,"barbaro-ira",ZEALOUS,AIM,STUDY,ELEGANT,GHOST_WALK,PLANAR,ETHEREAL,PREY,TIDE].includes(feature.id) && monk) ? {sceneMetadataPreconditions:["round","current"].map(field=>({key:STATE_KEY,field,value:turnState.state[field]}))}:{}),
      ...(feature.id===SPELL_THIEF && deniedCast?.metamagic ? {sceneMetadataPreconditions:deniedCast.metamagic.checks} : {}),
      targetIds: arrival ? [...new Set([...itemIds,...arrival.ids])] : itemIds,
      metadataPatches,
      sceneEpoch: originEpoch,
      sideEffects: cavalry && cavalry.operations.some(op=>op.type==="spell:remove-requested")
        ? [{type:"static-zone:remove-ended",selectors:[{all:true}]}]
        : faithful ? [faithful.descriptor] : summonedSpirit ? [summonedSpirit] : classFeatureBreaksConcentration(feature)
        ? [{
          type: "static-zone:remove-ended",
          selectors: [{ casterId: sourceItem.id }],
        }]
        : (maneuver.moves || []).map(move=>({...move,operationId:instanceId+"-"+move.targetId})),
    },
  ).finally(()=>faithful?.release());
  requireAppliedEffectsMutation(classFeatureMutation);
  if (feature.id === wizard.text && !classFeatureMutation.duplicate) {
    const mind = activeFeatureStays(sourceItem).find(s => s.featureId === wizard.mind);
    if (mind) void showWizardPage(sourceId, mind, instanceId, originEpoch);
  }
  if (usedDie && !classFeatureMutation.duplicate) showSpentDie(usedDie,sourceId,renewInstanceId,originEpoch);
  if (lastStand && Number(damage)>0 && isCurrentSceneEpoch(originEpoch)) {
    const {broadcastConcentrationSaveWarnings}=await import("./concentrationSaveReminder.js");
    if (isCurrentSceneEpoch(originEpoch)) await broadcastConcentrationSaveWarnings(
      [{itemId:sourceId,damage:Number(damage)}],{sceneEpoch:originEpoch,eventId:instanceId}
    ).catch(error=>console.warn("[samurai] concentrazione",error));
  }
  if (destroyed.length && !classFeatureMutation.duplicate) void emitMatchedClassFeatureVisual({
    featureId:DESTROY_UNDEAD,casterId:sourceId,targetIds:destroyed,eventId:instanceId+"-destroy",
    lifecycleId:instanceId+"-destroy",sceneEpoch:originEpoch,
  }).catch(error=>console.warn("[chierico] distruzione",error));
  if (arrival && !classFeatureMutation.duplicate && isCurrentSceneEpoch(originEpoch)) {
    if (arrival.warnings.length) {
      const {broadcastConcentrationSaveWarnings}=await import("./concentrationSaveReminder.js");
      if (isCurrentSceneEpoch(originEpoch)) await broadcastConcentrationSaveWarnings(
        arrival.warnings,{sceneEpoch:originEpoch,eventId:instanceId}).catch(error=>console.warn("[druido] concentrazione",error));
    }
    await emitMatchedClassFeatureVisual({featureId:FIRE_SPIRIT,casterId:sourceId,targetIds:arrival.ids,eventId:instanceId,facts:{spiritId:summonedSpirit.item.id},
      lifecycleId:instanceId,sceneEpoch:originEpoch,preview:{start:position,destination:position,type:"circle"}})
      .catch(error=>console.warn("[druido] spirito",error));
  }
  if (feature.id===SHADOW_HOUND && summonedSpirit && !classFeatureMutation.duplicate && isCurrentSceneEpoch(originEpoch))
    void emitMatchedClassFeatureVisual({featureId:SHADOW_HOUND+"-arrivo",casterId:sourceId,targetIds:[],
      eventId:instanceId+"-arrival",sceneEpoch:originEpoch,preview:{start:position,destination:position,type:"circle"}})
      .catch(error=>console.warn("[stregone] arrivo del Segugio",error));
  if (cube && !classFeatureMutation.duplicate && isCurrentSceneEpoch(originEpoch))
    void emitMatchedClassFeatureVisual({featureId:SPREAD,casterId:sourceId,targetIds:[],eventId:cube.instanceId,
      lifecycleId:cube.instanceId,sceneEpoch:originEpoch,preview:{start:cube.point,destination:cube.point,type:"circle"}})
      .catch(error=>console.warn("[druido] cubo",error));
  if (spirit && !classFeatureMutation.duplicate && isCurrentSceneEpoch(originEpoch))
    void displaySpirit(sourceId,spirit,originEpoch).catch(error=>console.warn("[druido] totem",error));
  const showRogue = (!destroyed.length || resolvedTargetIds.length) && (feature.id!==INTERVENTION || mode==="success") && !panacheFailed && !studyFailed && (feature.id !== SPELL_THIEF || feature.trackingMode === "active");
  const stoneApplied = stone && runeSave==="failed" && classFeatureMutation.changes?.find(change=>change.id===stoneTarget)
    ?.after?.conditions?.some(condition=>condition.effectId===STONE && condition.parentEffectId===activation.instance?.instanceId && condition.active!==false);
  const healed = consuming && choiceId==="heal" && recoveredHp(classFeatureMutation,resolvedTargetIds[0]);
  const monkHealing = feature.id===WHOLENESS || feature.id===QUICK_HEAL;
  const showHealing = feature.id===SUMMER_BALM ? recoveredHp(classFeatureMutation,resolvedTargetIds[0],currentById.get(resolvedTargetIds[0])?.metadata?.[META_KEY]?.hp)
    : !monkHealing || recoveredHp(classFeatureMutation,sourceId);
  if (cavalry && !classFeatureMutation.duplicate && isCurrentSceneEpoch(originEpoch))
    void emitMatchedClassFeatureVisual({featureId:CAVALCADE,casterId:sourceId,targetIds:cavalry.healed,
      eventId:instanceId,lifecycleId:instanceId,sceneEpoch:originEpoch,preview:cubePreview(cavalcade.area)})
      .catch(error=>console.warn("[stregone] cavalleria",error));
  if (!cavalry && !arrival && !classFeatureMutation.duplicate && showHealing && showRogue && !(commanding && mode==="passed") && !(hypnotic && (priorGaze || mode==="passed")) && !resistedTwist && !escapedVines && !immuneAbjuration && !([CONQUERING,PERFORMANCE,TERROR,SHADOW_LORE,CHARM_NATURE,ORDER_DEMAND].includes(feature.id) && choiceId==="no-targets") && isMatchedClassFeatureVisual(feature.id) && !isSilentFeatureChoice(feature.id, activation.instance?.choiceId || choiceId)) {
    void emitActivationVisual({
      featureId: feature.id,
      sourceId: sourceItem.id,
      targetIds: resolvedTargetIds,
      instanceId: activation.instance?.instanceId || instanceId,
      sceneEpoch: originEpoch,
      choiceId: plannedChoiceId,
      gainedIds,
      enabledIds: getEnabledClassFeatures(profile).map((entry) => entry.id),
      turn: turnState,
      passedById,
      deflectionAttack,
      affected: stone ? (stoneApplied ? [stoneTarget] : []) : healed ? resolvedTargetIds : null,
      form: feature.effectPlan?.mechanics?.transformation?.form || null,
    }).catch((error) => {
      console.warn("[class-feature] matched visual:", error?.message || error);
    });
  }
  await refreshConditionLabels(Array.from(new Set([
    ...itemIds,
    ...(classFeatureMutation.changedIds || []),
  ])));
  let eyeReport="";
  if (feature.id===EYE && isCurrentSceneEpoch(originEpoch)) {
    const report=await unerringEyeReport(sourceId).catch(()=>"Occhio Infallibile · verifica al tavolo entro 9 m.");
    if (isCurrentSceneEpoch(originEpoch)) {
      eyeReport=report;
      classFeatureNotice(report);
    }
  }
  const autoResults = [...prerequisiteResults];
  if (!suppressAutoActivation && Array.isArray(feature.autoActivateFeatureIds)) {
    const enabledList = getEnabledClassFeatures(profile).map((entry) => entry.id);
    const enabledIds = new Set(enabledList);
    const latestSource = (await OBR.scene.items.getItems([sourceItem.id]))[0] || sourceItem;
    const latestState = normalizeClassFeatureState(
      latestSource.metadata?.[META_KEY]?.[CLASS_FEATURE_STATE_FIELD]
    );
    for (const childFeatureId of feature.autoActivateFeatureIds) {
      const childId = String(childFeatureId || "").trim();
      if (!childId || !enabledIds.has(childId)) continue;
      // Full of Stars follows the parent directly in damageDefensesCore. A second mutation would split Undo.
      if (feature.id===STARRY && childId===FULL_OF_STARS) continue;
      if (childId===EAGLE_SPIRIT && profile.barbarianEquipment==="heavy") continue;
      if (latestState.instances.some((entry) => entry.featureId === childId)) continue;
      const child = getClassFeatureDefinition(childId);
      if (!child) continue;
      if (Array.isArray(child.choiceOptions) && child.choiceOptions.length
        && !String(autoChoiceIds?.[childId] || "").trim()) {
        // A variant set on the sheet (Storm Aura's environment) starts with its parent, as the manual has it:
        // planClassFeatureActivation applies it; with none set, the GM is told. Any other variant is chosen or rolled
        // at each use (Wild Surge's d8, each time Rage starts): it waits for its outcome.
        if (child.choiceMode === "configuration") {
          if (!classFeatureEnabledVariantChoiceId(child, enabledList)) {
            classFeatureNotice(`${child.name}: nessuna variante nella scheda (${child.choiceOptions
              .map((option) => option.label || option.id).join(", ")}), quindi non è partita con ${feature.name}.`);
            continue;
          }
        } else if (classFeatureRequiresActivationChoice(child, enabledList, CLASS_FEATURE_BY_ID)) continue;
      }
      autoResults.push(await activateClassFeature({
        sourceId: sourceItem.id,
        featureId: childId,
        choiceId: String(autoChoiceIds?.[childId] || "").trim(),
        ...(autoChoiceValues?.[childId] !== undefined ? { value: autoChoiceValues[childId] } : {}),
        suppressAutoActivation: true,
        sceneEpoch: originEpoch,
        spendReaction: false,
      }));
    }
  }
  return {
    feature,
    instance: activation.instance,
    state: activation.state,
    targetIds: resolvedTargetIds,
    autoResults,
    ...(eyeReport?{eyeReport}:{}),
    ...(rangerReport?{rangerReport}:{}),
    ...(maneuver.checkResult!=null?{checkResult:maneuver.checkResult}:{}),
    ...reactionResult(reaction),
  };
}

// automatic: ended by the plugin in reaction to another entry (classFeatureAuraController.js), not by the GM. Its History
// entry is undone with the one before it (history.js).
export async function deactivateClassFeature(sourceId, instanceId, { automatic = false, voluntary = false,
  keepCompanion="", combatArmor=false, mote=null, suggestion=null, sceneEpoch=currentSceneEpoch() } = {}) {
  const [sourceItem] = await OBR.scene.items.getItems([sourceId]);
  if (!sourceItem) throw classFeatureError("source-not-found");
  const currentState = getClassFeatureState(sourceItem);
  const primal=currentState.instances.find(i=>i.instanceId===instanceId && i.featureId===PRIMAL_BEAST);
  if (primal) {
    const {dismissPrimal}=await import("./rangerPrimalSummon.js");
    return dismissPrimal(sourceItem,primal,sceneEpoch,automatic);
  }
  const plannedRemoval = planClassFeatureDeactivation(currentState, instanceId);
  const removedInstanceIds = new Set(plannedRemoval.removedInstanceIds || [String(instanceId || "")]);
  const removedEntries = currentState.instances.filter((entry) => removedInstanceIds.has(entry.instanceId));
  const sceneItems = await OBR.scene.items.getItems();
  const parentItems = sceneItems.filter((item) =>
    conditionInstancesForMeta(item?.metadata?.[META_KEY])
      .some((entry) => (
        isClassFeatureConditionType(String(entry?.type || ""))
        && removedInstanceIds.has(String(entry?.parentEffectId || ""))
      ))
  );
  const itemIds = Array.from(new Set([
    sourceId,
    ...removedEntries.flatMap((entry) => entry.targetIds || []),
    ...parentItems.map((item) => item.id),
  ]));
  const endedFrenzyEntries = removedEntries.filter((entry) =>
    String(entry?.featureId || "") === BERSERKER_FRENZY_FEATURE_ID
  );
  const sourceMeta = sourceItem.metadata?.[META_KEY] || {};
  if (keepCompanion && sourceMeta.rangerCompanion?.key!==keepCompanion) throw new Error("Legame cambiato.");
  let bonus = null, turn;
  if (voluntary) {
    const id=removedEntries.find(i=>i.instanceId===instanceId)?.featureId;
    if (!wildForm(id) && !["barbaro-ira",GHOST_WALK,ETHEREAL,WHISPER_MANTLE,CORONA,SPREAD,UMBRAL_FORM,DIVINE_WINGS,DRAGON_WINGS,wizard.mind].includes(id)) throw new Error("Capacità non attiva.");
    turn = (await currentTurnState()).state;
    if ([SPREAD,UMBRAL_FORM,DIVINE_WINGS,DRAGON_WINGS,wizard.mind].includes(id) && astralState(sourceItem).blocked) throw new Error("Non puoi agire mentre sei incapacitato.");
    if (wildForm(id)) {
      if (astralState(sourceItem).blocked) throw new Error("Non puoi agire mentre sei incapacitato.");
      bonus=monkBonusPlan(sourceItem,turn,WILD_SHAPE+"-end");
    } else if (id===ETHEREAL || id===CORONA) {
      if (astralState(sourceItem).blocked) throw new Error("Non puoi agire mentre sei incapacitato.");
      const next=classActionTurn(sourceItem,turn,id);
      if (next) bonus={next};
    } else bonus = monkBonusPlan(sourceItem,turn,id===WHISPER_MANTLE?id+"-end":id);
    if (bonus?.reason) throw new Error(bonus.reason);
  }
  let thought=null;
  if (suggestion) {
    const current=await currentTurnState();
    turn=current.state;
    const active=activeClassFeatureInstances(currentState,current.round).find(i=>i.instanceId===instanceId && i.featureId===READ_THOUGHTS);
    const target=parentItems.find(row=>row.id===active?.targetIds?.[0]);
    const feature=getEnabledClassFeatures(getInitiativeCard(sourceItem)).find(f=>f.id===READ_THOUGHTS);
    if (!active || !feature || !target || !conditionInstancesForMeta(target.metadata?.[META_KEY])
      .some(c=>c.active!==false && c.parentEffectId===instanceId && c.effectId===READ_THOUGHTS))
      throw new Error("La lettura non è più attiva.");
    if (suggestion.focus!==visionFocus(sourceMeta[CONC_META_KEY])) throw new Error("La concentrazione è cambiata.");
    await resolveTargetIds(sourceId,{...feature,targeting:{...feature.targeting,rangeMeters:9}},[target.id]);
    const next=classActionTurn(sourceItem,turn,READ_THOUGHTS);
    if (next) bonus={next};
    const {thoughtSuggestion}=await import("./clericKnowledge.js");
    const guard=(meta,keys)=>Object.fromEntries(keys.map(k=>[k,{mode:"assert",expected:metadataFieldExpectation(meta,k)}]));
    thought={operations:thoughtSuggestion(sourceItem,target,turn,createInstanceId()),
      fields:guard(sourceMeta,[CONC_META_KEY,"conditions","initiativeCard"]),
      check:{id:target.id,fields:guard(target.metadata[META_KEY],["conditions","initiativeCard"])}};
  }
  const moteUpdates=[],moteOperations=[];
  if (mote) {
    const active=removedEntries.find(i=>i.instanceId===instanceId);
    const card=getInitiativeCard(sourceItem);
    const recipient=parentItems.find(i=>i.id===active?.targetIds?.[0]);
    if (combatArmor || !recipient || active.featureId!==BARDIC_INSPIRATION_FEATURE_ID ||
        !getEnabledClassFeatures(card).some(f=>f.id===MOTE)) throw new Error("Granello non disponibile.");
    const die=resolveClassFeatureResourceDie(CLASS_FEATURE_RESOURCE_POOL_BY_ID.get(BARDIC_INSPIRATION_POOL_ID),card.characterBuild);
    if (!Number.isInteger(mote.roll) || mote.roll<1 || mote.roll>inspirationDieFaces(die))
      throw new Error("Indica il risultato del "+die+".");
    if (mote.mode==="save") {
      const cha=abilityModifier(card.abilityModifiers,"cha");
      if (cha==null) throw new Error("Indica il modificatore di Carisma del Bardo.");
      const meta=recipient.metadata[META_KEY];
      if (!Number.isFinite(meta.hp) || !(meta.hpMax>0)) throw new Error("Verifica i PF di chi usa il dado.");
      const change=calculateQuickHPChange({mode:QUICK_HP_MODES.TEMP,value:Math.max(1,mote.roll+cha),
        hp:meta.hp,hpMax:meta.hpMax,tempHp:meta.tempHp});
      if (change.changed) moteUpdates.push({itemId:recipient.id,hp:change.afterHP,hpMax:change.hpMax,tempHp:change.afterTempHp,
        hpIntent:{mode:QUICK_HP_MODES.TEMP,amount:change.requested,eventId:instanceId},
        expectedHP:metadataFieldExpectation(meta,"hp"),expectedHPMax:metadataFieldExpectation(meta,"hpMax")});
    } else if (mote.mode==="attack") {
      const {isBossActionCreature}=await import("./bossActionExecutionCore.js");
      const ids=[...new Set(mote.targetIds || [])];
      if (!ids.length) throw new Error("Seleziona chi ha fallito il TS o usa Dado speso senza danni.");
      for (const id of ids) {
        const target=sceneItems.find(i=>i.id===id);
        if (!target || !isBossActionCreature(target)) throw new Error("Seleziona solo le creature che hanno fallito il TS.");
        moteUpdates.push(...wildDamage(target,mote.roll,"thunder",instanceId,moteOperations));
        if (!itemIds.includes(id)) itemIds.push(id);
      }
    } else throw new Error("Uso del Granello non disponibile.");
  }
  let armor=null;
  if (combatArmor) {
    const active=removedEntries.find(i=>i.instanceId===instanceId);
    if (active?.featureId!==BARDIC_INSPIRATION_FEATURE_ID || active.targetIds?.length!==1 ||
      !getEnabledClassFeatures(getInitiativeCard(sourceItem)).some(f=>f.id===COMBAT_INSPIRATION))
      throw new Error("Ispirazione in Combattimento non disponibile.");
    const target=parentItems.find(i=>i.id===active.targetIds[0]);
    const {creatureCanReact}=await import("./reactionCandidatesCore.js");
    if (!target || !creatureCanReact(target)) throw new Error("Reazione del destinatario non disponibile.");
    turn=(await currentTurnState()).state;
    const recipient=target.metadata[META_KEY];
    const spend=planReactionSpend({applies:true,casterId:target.id,casterName:target.name,conditions:recipient.conditions,initiativeState:turn});
    if (!spend.applies || spend.alreadyUsed) throw new Error("Serve una reazione del destinatario in combattimento.");
    armor={operations:spend.operations,check:{id:target.id,fields:{
      conditions:{mode:"assert",expected:metadataFieldExpectation(recipient,"conditions")},
    }}};
  }
  const frenzyMeta = { conditions: structuredClone(sourceMeta.conditions || {}) };
  for (const entry of endedFrenzyEntries) {
    applyBerserkerFrenzyExhaustion(frenzyMeta, sourceId, entry.instanceId);
  }
  const previousConditionIds = new Set(conditionInstancesForMeta(sourceMeta).map((entry) => entry.id));
  const frenzyAdditions = conditionInstancesForMeta(frenzyMeta)
    .filter((entry) => !previousConditionIds.has(entry.id));
  const operations = [{
    type: "condition:remove-parent-effects",
    parentEffectIds: [...removedInstanceIds],
    conditionTypes: ["class-feature", "class-feature-area"],
  }];
  for (const entry of removedEntries) {
    if (entry.featureId===MAJESTY || entry.featureId===DUPLICITY || entry.featureId===DRAGON_PRESENCE) operations.push({type:"concentration:break",casterIds:[sourceId],reference:entry.instanceId});
  }
  if (thought) operations.push(...thought.operations);
  const removalState=featureStateAfterDamage(moteOperations,sourceId,plannedRemoval.state);
  operations.push(...moteOperations);
  if (moteUpdates.length) operations.push({type:"hp:set",updates:moteUpdates});
  if (armor) operations.push(...armor.operations);
  if (frenzyAdditions.length) {
    operations.push({
      type: "condition:add-instances",
      instancesByTarget: { [sourceId]: frenzyAdditions },
    });
  }
  const mutation = await runEffectsMutation(operations, {
    sceneEpoch,
    kind: "class-feature",
    label: thought ? "Lettura del Pensiero · Suggestione" : mote ? (mote.mode==="save"?"Granello · PF temporanei":"Granello · tuono") : armor ? "Ispirazione in Combattimento · CA" : "Capacità terminata",
    ...(bonus || armor ? {sceneMetadataPreconditions:["round","current"].map(field=>({key:STATE_KEY,field,value:turn[field]}))} : {}),
    ...(automatic ? {
      history: { kind: "class-feature", label: "Capacità terminata", payload: { automaticConsequence: true } },
    } : {}),
    targetIds: itemIds,
    metadataPatches: [{
      id: sourceId,
      fields: {
        ...thought?.fields,
        ...(removedEntries.some(i=>i.featureId===RANGER_COMPANION) ? {rangerCompanion:{
          mode:keepCompanion?"assert":"set",value:null,expected:metadataFieldExpectation(sourceMeta,"rangerCompanion")}} : {}),
        ...(bonus ? {pcAttackState:{mode:"set",expected:metadataFieldExpectation(sourceMeta,"pcAttackState"),
          value:{...sourceMeta.pcAttackState,version:1,monkTurn:bonus.next}}} : {}),
        [CLASS_FEATURE_STATE_FIELD]: {
          mode: "set",
          value: removalState,
          expected: metadataFieldExpectation(sourceMeta, CLASS_FEATURE_STATE_FIELD),
        },
      },
    },...(armor?[armor.check]:[]),...(thought?[thought.check]:[])],
  });
  requireAppliedEffectsMutation(mutation);
  await refreshConditionLabels(itemIds);
  return plannedRemoval || {
    changed: false,
    state: getClassFeatureState(sourceItem),
  };
}

// The dice a creature keeps until the GM confirms their use: the inspiration, the one passed on, the one to subtract.
// The Cleric's two sentences wait for the next blow in the same way.
export const KEPT_DIE_SPENT_LABELS = Object.freeze({
  [BARDIC_INSPIRATION_FEATURE_ID]: "Dado speso",
  "bardo-collegio-dell-eloquenza-ispirazione-contagiosa": "Dado speso",
  "bardo-collegio-dell-eloquenza-parole-inquietanti": "Dado sottratto",
  "chierico-dominio-della-tomba-incanalare-divinita-verso-la-tomba": "Colpo subito",
  "chierico-dominio-dell-ordine-ira-dell-ordine": "Colpo subito",
});

// The GM confirms that the creature used the die: the same end as "Termina", plus its own clip.
// No roll, no result and no refund; a die kept after a failure (Ispirazione Infallibile) is simply not confirmed.
export async function spendBardicInspirationDie(sourceId, instanceId, {combatArmor=false,mote=null}={}) {
  const [sourceItem] = await OBR.scene.items.getItems([sourceId]);
  const active = getClassFeatureState(sourceItem).instances.find((entry) => entry.instanceId === instanceId);
  if (!KEPT_DIE_SPENT_LABELS[active?.featureId]) throw new Error("Questa capacità è già terminata.");
  const sceneEpoch = currentSceneEpoch();
  const removal = await deactivateClassFeature(sourceId, instanceId, {combatArmor,mote,sceneEpoch});
  showSpentDie(active,sourceId,instanceId,sceneEpoch);
  return removal;
}

function showSpentDie(active,sourceId,instanceId,sceneEpoch) {
  const eventId = `${instanceId}:spent`;
  void emitMatchedClassFeatureVisual({
    featureId: active.featureId,
    casterId: sourceId,
    targetIds: active.targetIds,
    eventId,
    lifecycleId: eventId,
    facts: { cue: "spend" },
    persistent: false,
    sceneEpoch,
  }).catch((error) => {
    console.warn("[class-feature] spent die visual:", error?.message || error);
  });
}

export async function reconcileClassFeatureActivationsAfterConditionRemoval(
  removedConditions = [],
  {
    returnDetails = false,
    isCurrent = () => true,
    sourceItems = null,
  } = {},
) {
  const emptyResult = () => returnDetails ? { changed: [], details: [] } : [];
  if (!isCurrent()) return emptyResult();
  const grouped = new Map();
  for (const instance of Array.isArray(removedConditions) ? removedConditions : []) {
    if (!isClassFeatureConditionType(String(instance?.type || ""))) continue;
    const sourceId = String(instance?.sourceId || "").trim();
    const parentEffectId = String(instance?.parentEffectId || "").trim();
    const targetId = String(instance?.targetId || "").trim();
    if (!sourceId || !parentEffectId || !targetId) continue;
    const key = `${sourceId}\u0000${parentEffectId}`;
    const entry = grouped.get(key) || {
      sourceId,
      parentEffectId,
      targetIds: new Set(),
      areaTargetIds: new Set(),
    };
    entry.targetIds.add(targetId);
    if (String(instance?.type || "") === "class-feature-area") {
      entry.areaTargetIds.add(targetId);
    }
    grouped.set(key, entry);
  }
  if (!grouped.size) return emptyResult();

  const sourceIds = Array.from(new Set([...grouped.values()].map((entry) => entry.sourceId)));
  const sources = Array.isArray(sourceItems)
    ? sourceItems.filter((item) => sourceIds.includes(item?.id))
    : await OBR.scene.items.getItems(sourceIds);
  if (!isCurrent()) return emptyResult();
  const bySourceId = new Map(sources.map((item) => [item.id, item]));
  const updates = new Map();

  for (const entry of grouped.values()) {
    const source = bySourceId.get(entry.sourceId);
    if (!source) continue;
    const previousUpdate = updates.get(source.id);
    const state = previousUpdate?.nextState || getClassFeatureState(source);
    const active = state.instances.find((value) => value.instanceId === entry.parentEffectId);
    if (!active) continue;
    const feature = getClassFeatureDefinition(active.featureId);
    const projection = classFeatureEffectProjection(feature, active.choiceId);
    const targeting = classFeatureTargeting(feature);
    const sourceConditionRemoved = entry.targetIds.has(active.sourceId)
      && !entry.areaTargetIds.has(active.sourceId);
    const areaConditionRemoved = entry.areaTargetIds.size > 0;
    const areaTargetOnly = projection.kind === "aura"
      && areaConditionRemoved
      && !sourceConditionRemoved;
    const removeSingleTarget = feature?.targetRemovalMode === "single"
      && projection.kind !== "aura"
      && (!sourceConditionRemoved || feature.id===BULWARK);
    let nextInstances;
    if (removeSingleTarget) {
      const removedTargetIds = new Set(Array.from(entry.targetIds).map((id) => String(id)));
      const remainingTargetIds = (Array.isArray(active.targetIds) ? active.targetIds : [])
        .filter((id) => !removedTargetIds.has(String(id)));
      if (!remainingTargetIds.length) {
        nextInstances = planClassFeatureDeactivation(state, entry.parentEffectId).state.instances;
      } else {
        nextInstances = state.instances.map((value) => value.instanceId !== entry.parentEffectId
          ? value
          : {
            ...value,
            targetIds: remainingTargetIds,
            suppressedTargetIds: (value.suppressedTargetIds || [])
              .filter((id) => remainingTargetIds.includes(id)),
          }
        );
      }
    } else {
      const removeWhole = projection.kind !== "aura"
        || targeting.mode === "self"
        || targeting.mode === "single-target"
        || !areaTargetOnly;
      nextInstances = removeWhole
        ? planClassFeatureDeactivation(state, entry.parentEffectId).state.instances
        : state.instances.map((value) => value.instanceId !== entry.parentEffectId
          ? value
          : {
            ...value,
            suppressedTargetIds: Array.from(new Set([
              ...(value.suppressedTargetIds || []),
              ...entry.areaTargetIds,
            ])),
          }
        );
    }
    if (JSON.stringify(nextInstances) === JSON.stringify(state.instances)) continue;
    const removedFrenzyInstanceIds = new Set(previousUpdate?.removedFrenzyInstanceIds || []);
    const nextInstanceIds = new Set(nextInstances.map((value) => value.instanceId));
    for (const value of state.instances) {
      if (
        value.featureId === BERSERKER_FRENZY_FEATURE_ID
        && !nextInstanceIds.has(value.instanceId)
      ) {
        removedFrenzyInstanceIds.add(value.instanceId);
      }
    }
    updates.set(source.id, {
      nextState: { ...state, instances: nextInstances },
      removedFrenzyInstanceIds: [...removedFrenzyInstanceIds],
    });
  }

  if (!updates.size) return emptyResult();
  const ids = [...updates.keys()];
  const details = [];
  for (const source of sources) {
      const update = updates.get(source.id);
      if (!update) continue;
      const meta = structuredClone(source.metadata?.[META_KEY] || {});
      const beforeState = metadataFieldExpectation(meta, CLASS_FEATURE_STATE_FIELD);
      const beforeConditions = structuredClone(conditionInstancesForMeta(meta));
      meta[CLASS_FEATURE_STATE_FIELD] = update.nextState;
      for (const instanceId of update.removedFrenzyInstanceIds || []) {
        applyBerserkerFrenzyExhaustion(meta, source.id, instanceId);
      }
      details.push({
        id: source.id,
        beforeState,
        afterState: metadataFieldExpectation(meta, CLASS_FEATURE_STATE_FIELD),
        beforeConditions,
        afterConditions: structuredClone(conditionInstancesForMeta(meta)),
      });
  }
  return returnDetails ? { changed: ids, details } : ids;
}

// The variant of a feature in force: the active one's, or the one set on the sheet (Storm Aura's environment).
function activeFeatureVariant(sourceItem, featureId) {
  const active = getClassFeatureState(sourceItem).instances.find((entry) => entry.featureId === featureId)?.choiceId;
  return String(active || classFeatureEnabledVariantChoiceId(getClassFeatureDefinition(featureId),
    getEnabledClassFeatures(getInitiativeCard(sourceItem)).map((entry) => entry.id)) || "");
}

// The attack console's "Usa reazione": a feature used with a reaction and nothing to spend (Uncanny Dodge, Deflect
// Missiles) marks only "Reazione usata", undoable; in combat only, and never twice.
// visualTargetIds: the creature its clips answer, from the reaction prompt; without them, the one selected on the map.
// element: the damage type chosen, for the clips that tell them apart.
async function clericReactionCost(source,state,eventId,featureId,protectedId) {
  const [{creatureCanReact},{planReactionFeatureSpend},{canSeeForDodge}]=await Promise.all([
    import("./reactionCandidatesCore.js"),import("./reactionFeatureRuntime.js"),import("./tokenSensesCore.js")]);
  if (featureId===GRAVE_SENTINEL) {
    if (!state?.order?.length || !creatureCanReact(source)) throw new Error("Serve una reazione disponibile.");
    if (protectedId && protectedId!==source.id) {
      const [ally]=await OBR.scene.items.getItems([protectedId]);
      const side=graveSide(source.metadata[META_KEY]?.attitude);
      if (!side || !ally || side!==graveSide(ally.metadata?.[META_KEY]?.attitude) || !canSeeForDodge(source) ||
          !(await idsWithinMetersOf(source.id,[protectedId],9,true)).length)
        throw new Error("Serve un alleato visibile entro 9 m.");
    }
  } else if (!state?.order?.length || !creatureCanReact(source) || !canSeeForDodge(source))
    throw new Error("Serve una reazione disponibile e devi vedere l’attaccante.");
  const cost=planReactionFeatureSpend({reactorItem:source,initiativeState:state,operationId:eventId,
    reaction:{featureId,reactionId:featureId===GRAVE_SENTINEL?"sentinel-at-deaths-door":featureId===TEMPEST_WRATH?"wrath-of-the-storm":"warding-flare",reactorId:source.id}});
  if (!cost.ok) throw new Error(cost.message);
  return cost.operations;
}

// The table chooses which visible creatures are affected as casting begins.
// This is separate from the spell: an interrupted cast still triggers the burst.
// A physical roll or a spell already resolved at the table: the GM identifies its damaged target.
export async function spendPowerSurge({sourceId,targetIds=[],expectedTurn}={}) {
  const sceneEpoch=currentSceneEpoch();
  if (await OBR.player.getRole()!=="GM") throw new Error("Comando riservato al GM.");
  if (targetIds.length!==1) throw new Error("Seleziona un bersaglio danneggiato dal tuo incantesimo da Mago.");
  const [targetId]=targetIds;
  const [items,{state,turnKey}]=await Promise.all([OBR.scene.items.getItems([...new Set([sourceId,targetId])]),currentTurnState()]);
  if (expectedTurn!==undefined && turnKey!==expectedTurn) throw new Error("Turno cambiato. Ricontrolla il bersaglio.");
  const source=items.find(i=>i.id===sourceId),target=items.find(i=>i.id===targetId);
  const meta=source?.metadata?.[META_KEY],offer=powerSurgeOffer(meta,turnKey);
  if (!offer) throw new Error("Impulso di Potere non disponibile in questo turno.");
  if (!target || target.attachedTo) throw new Error("Verifica il bersaglio.");
  if (!isCurrentSceneEpoch(sceneEpoch)) throw new Error("Scena cambiata.");
  const eventId=classFeatureStateOperationId("power-surge");
  const operations=[powerSurgeCost(source,eventId)];
  const updates=wildDamage(target,offer.damage,"force",eventId,operations,true);
  if (updates.length) operations.push({type:"hp:set",updates});
  const fields={initiativeCard:{mode:"assert",expected:metadataFieldExpectation(meta,"initiativeCard")},
    conditions:{mode:"assert",expected:metadataFieldExpectation(meta,"conditions")}};
  if (turnKey) {
    const riderUses=(meta.pcAttackState?.riderUses || []).filter(r=>r.turnKey===turnKey);
    fields.pcAttackState={mode:"set",expected:metadataFieldExpectation(meta,"pcAttackState"),
      value:{...meta.pcAttackState,version:1,riderUses:[...riderUses,{turnKey,riderId:POWER_SURGE}]}};
  }
  const label="Impulso di Potere · "+offer.damage+" danni da forza";
  const result=requireAppliedEffectsMutation(await runEffectsMutation(operations,{
    sceneEpoch,kind:"class-feature",label,sourceId,targetIds:[...new Set([sourceId,targetId])],commandId:eventId,correlationId:eventId,
    metadataPatches:[{id:sourceId,fields}],
    sceneMetadataPreconditions:turnKey ? ["round","current","order"].map(field=>({key:STATE_KEY,field,value:state[field]})) : []}));
  if (isCurrentSceneEpoch(sceneEpoch) && !result?.duplicate) {
    await refreshConditionLabels([targetId]);
    void emitMatchedClassFeatureVisual({featureId:POWER_SURGE,casterId:sourceId,targetIds:[targetId],eventId,sceneEpoch,
      facts:{affected:updates.map(update=>update.itemId)}});
  }
  return label;
}

export async function resolveDeflectingShroud({sourceId,targetIds=[],expectedTrigger}={}) {
  const sceneEpoch=currentSceneEpoch();
  if (await OBR.player.getRole()!=="GM") throw new Error("Comando riservato al GM.");
  const ids=[...new Set(targetIds.filter(id=>id && id!==sourceId))];
  if (!ids.length || ids.length>3) throw new Error("Seleziona da una a tre creature entro 18 m.");
  const [items,{state,turnKey},dpi,scale]=await Promise.all([
    OBR.scene.items.getItems([sourceId,...ids]),currentTurnState(),OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);
  const source=items.find(i=>i.id===sourceId);
  const meta=source?.metadata?.[META_KEY],card=source && getInitiativeCard(source);
  const trigger=shroudTrigger(meta,turnKey);
  if (!trigger || (expectedTrigger!==undefined && trigger!==expectedTrigger) ||
      !getEnabledClassFeatures(card).some(f=>f.id===wizard.shroud))
    throw new Error("Sudario di Deviazione non disponibile per questa reazione.");
  const targets=ids.map(id=>items.find(i=>i.id===id));
  const measure=reactionDistanceFunction({dpi,scale});
  if (!(dpi>0 && scale?.parsed?.multiplier>0) || !source.position || targets.some(t=>
      !t?.position || t.layer!=="CHARACTER" || t.attachedTo || (measure(source,t) ?? Infinity)>18))
    throw new Error("Verifica le creature entro 18 m.");
  if (!isCurrentSceneEpoch(sceneEpoch)) throw new Error("Scena cambiata.");
  const damage=Math.floor(card.characterBuild.find(c=>c.classId==="mago").level/2);
  const eventId=classFeatureStateOperationId("deflecting-shroud"),operations=[];
  const updates=targets.flatMap(target=>wildDamage(target,damage,"force",eventId,operations));
  if (updates.length) operations.push({type:"hp:set",updates});
  const riderUses=(meta.pcAttackState?.riderUses || []).filter(r=>r.turnKey===turnKey);
  const label="Sudario di Deviazione · "+damage+" danni da forza";
  const result=requireAppliedEffectsMutation(await runEffectsMutation(operations,{
    sceneEpoch,kind:"class-feature",label,sourceId,targetIds:[sourceId,...ids],commandId:eventId,correlationId:eventId,
    metadataPatches:[{id:sourceId,fields:{
      initiativeCard:{mode:"assert",expected:metadataFieldExpectation(meta,"initiativeCard")},
      conditions:{mode:"assert",expected:metadataFieldExpectation(meta,"conditions")},
      pcAttackState:{mode:"set",expected:metadataFieldExpectation(meta,"pcAttackState"),
        value:{...meta.pcAttackState,version:1,riderUses:[...riderUses,{turnKey,riderId:wizard.shroud}]}}}}],
    sceneMetadataPreconditions:["round","current","order"].map(field=>({key:STATE_KEY,field,value:state[field]}))}));
  if (isCurrentSceneEpoch(sceneEpoch) && !result?.duplicate) {
    await refreshConditionLabels(ids);
    void emitMatchedClassFeatureVisual({featureId:wizard.shroud,casterId:sourceId,targetIds:ids,eventId,sceneEpoch,
      facts:{affected:updates.map(update=>update.itemId)}});
  }
  return label;
}

export async function resolveStormHeart({sourceId,targetIds=[],element}={}) {
  const sceneEpoch=currentSceneEpoch();
  if (await OBR.player.getRole()!=="GM") throw new Error("Comando riservato al GM.");
  if (!["lightning","thunder"].includes(element)) throw new Error("Scegli fulmine o tuono.");
  const ids=[...new Set(targetIds.filter(id=>id && id!==sourceId))];
  if (!ids.length) throw new Error("Seleziona le creature visibili entro 3 m.");
  const [items,{state},dpi,scale,{hasEffectiveCondition}]=await Promise.all([
    OBR.scene.items.getItems([sourceId,...ids]),currentTurnState(),OBR.scene.grid.getDpi(),
    OBR.scene.grid.getScale(),import("./conditionRulesCore.js")]);
  const source=items.find(i=>i.id===sourceId);
  const card=source && getInitiativeCard(source);
  if (!card || !getEnabledClassFeatures(card).some(f=>f.id===STORM_HEART) || stormHeartDamage(card)<3)
    throw new Error("Cuore della Tempesta non disponibile.");
  const meta=source.metadata[META_KEY];
  if (astralState(source).blocked || hasEffectiveCondition(conditionInstancesForMeta(meta),"Accecato"))
    throw new Error("Devi poter vedere i bersagli e lanciare l’incantesimo.");
  const measure=reactionDistanceFunction({dpi,scale});
  const targets=ids.map(id=>items.find(i=>i.id===id));
  if (!(dpi>0 && scale?.parsed?.multiplier>0) || !source.position || targets.some(t=>
      !t?.position || t.layer!=="CHARACTER" || t.attachedTo || (measure(source,t) ?? Infinity)>3))
    throw new Error("Verifica le creature visibili entro 3 m.");
  if (!isCurrentSceneEpoch(sceneEpoch)) throw new Error("Scena cambiata.");
  const damage=stormHeartDamage(card),eventId=classFeatureStateOperationId("storm-heart");
  const operations=[];
  const updates=targets.flatMap(target=>wildDamage(target,damage,element,eventId,operations));
  if (updates.length) operations.push({type:"hp:set",updates});
  const label="Cuore della Tempesta · "+(element==="lightning"?"fulmine":"tuono");
  if (operations.length) {
    requireAppliedEffectsMutation(await runEffectsMutation(operations,{
      sceneEpoch,kind:"class-feature",label,sourceId,targetIds:[sourceId,...ids],commandId:eventId,correlationId:eventId,
      metadataPatches:[{id:sourceId,fields:{
        initiativeCard:{mode:"assert",expected:metadataFieldExpectation(meta,"initiativeCard")},
        conditions:{mode:"assert",expected:metadataFieldExpectation(meta,"conditions")}}}],
      sceneMetadataPreconditions:["round","current","order"].map(field=>({key:STATE_KEY,field,value:state[field]}))}));
  }
  if (isCurrentSceneEpoch(sceneEpoch)) {
    await refreshConditionLabels(ids);
    void emitMatchedClassFeatureVisual({featureId:STORM_HEART,casterId:sourceId,targetIds:ids,eventId,sceneEpoch,facts:{element}});
  }
  return label;
}

// A successful save prevents only the push. The GM chooses a clear distance on a failure.
export async function resolveTempestFury(sourceId,targetId,save) {
  const sceneEpoch=currentSceneEpoch();
  if (await OBR.player.getRole()!=="GM") throw new Error("Comando riservato al GM.");
  if (!["passed","0","1.5","3","4.5","6"].includes(save)) throw new Error("Verifica il TS Forza e la spinta.");
  if (!targetId || sourceId===targetId) throw new Error("Verifica l’attaccante.");
  const [{creatureCanReact},items,{state}]=await Promise.all([
    import("./reactionCandidatesCore.js"),OBR.scene.items.getItems([sourceId,targetId]),currentTurnState()]);
  const source=items.find(i=>i.id===sourceId),target=items.find(i=>i.id===targetId);
  const card=source && getInitiativeCard(source);
  const level=card?.characterBuild?.find(c=>c.classId==="stregone")?.level;
  if (!(level>=14) || !getEnabledClassFeatures(card).some(f=>f.id===TEMPEST_FURY))
    throw new Error("Furia della Tempesta non disponibile.");
  if (!target || target.layer!=="CHARACTER" || target.attachedTo) throw new Error("Verifica l’attaccante.");
  const meta=source.metadata[META_KEY];
  const spend=classFeatureReactionSpend(getClassFeatureDefinition(TEMPEST_FURY),source,state);
  if (!spend.applies || spend.alreadyUsed || !creatureCanReact(source)) throw new Error("Serve una reazione disponibile.");
  const meters=save==="passed"?0:Number(save);
  const eventId=classFeatureStateOperationId("tempest-fury");
  const pushes=[];
  if (meters) appendPush(pushes,{item:target,origin:source.position,event:eventId,spellId:TEMPEST_FURY,
    title:"Furia della Tempesta",mode:"straight",distance:meters,optional:true});
  if (!isCurrentSceneEpoch(sceneEpoch)) throw new Error("Scena cambiata.");
  const operations=[...spend.operations];
  const updates=wildDamage(target,level,"lightning",eventId,operations);
  if (updates.length) operations.push({type:"hp:set",updates});
  const label="Furia della Tempesta · "+(updates[0]?.hpIntent.amount ?? 0)+" danni da fulmine"+
    (meters?" · spinta di "+String(meters).replace(".",",")+" m":"");
  const result=requireAppliedEffectsMutation(await runEffectsMutation(operations,{
    sceneEpoch,kind:"class-feature",label,sourceId,targetIds:[sourceId,targetId],commandId:eventId,correlationId:eventId,
    metadataPatches:[...pushes,{id:sourceId,fields:{
      initiativeCard:{mode:"assert",expected:metadataFieldExpectation(meta,"initiativeCard")},
      conditions:{mode:"assert",expected:metadataFieldExpectation(meta,"conditions")}}}],
    sceneMetadataPreconditions:["round","current","order"].map(field=>({key:STATE_KEY,field,value:state[field]}))}));
  if (isCurrentSceneEpoch(sceneEpoch) && !result?.duplicate) {
    await refreshConditionLabels([sourceId,targetId]);
    void emitMatchedClassFeatureVisual({featureId:TEMPEST_FURY,casterId:sourceId,targetIds:[targetId],eventId,sceneEpoch});
  }
  return label;
}

export async function tempestWrath(sourceId,targetId,{element,save,roll,maximize}={}) {
  const sceneEpoch=currentSceneEpoch();
  if (await OBR.player.getRole()!=="GM") throw new Error("Comando riservato al GM.");
  if (!["lightning","thunder"].includes(element) || !["passed","failed"].includes(save)
      || (maximize!==true && (!Number.isInteger(roll) || roll<2 || roll>16))) throw new Error("Verifica elemento, TS e 2d8.");
  const [items,{state}]=await Promise.all([OBR.scene.items.getItems([sourceId,targetId]),currentTurnState()]);
  const source=items.find(i=>i.id===sourceId),target=items.find(i=>i.id===targetId);
  if (!source || !target || sourceId===targetId || target.layer!=="CHARACTER" || target.attachedTo ||
      !(await idsWithinMetersOf(sourceId,[targetId],1.5,true)).length) throw new Error("Serve un attaccante entro 1,5 m.");
  const eventId=classFeatureStateOperationId("wrath");
  const operations=await clericReactionCost(source,state,eventId,TEMPEST_WRATH);
  const card=getInitiativeCard(source);
  if (maximize===true) {
    if (!getEnabledClassFeatures(card).some(f=>f.id===DESTRUCTIVE_WRATH)) throw new Error("Collera Distruttiva non disponibile.");
    operations.push({type:"class-feature:adjust-resource",operationId:eventId+":max",sourceId,
      pool:CLASS_FEATURE_RESOURCE_POOL_BY_ID.get(CLERIC_CHANNEL),characterBuild:card.characterBuild,
      abilityModifiers:card.abilityModifiers,adjustment:{delta:-1},requireAvailable:true});
  }
  if (!isCurrentSceneEpoch(sceneEpoch)) throw new Error("Scena cambiata.");
  const damage=maximize===true ? 16 : roll;
  const updates=wildDamage(target,save==="passed"?Math.floor(damage/2):damage,element,eventId,operations);
  if (updates.length) operations.push({type:"hp:set",updates});
  const label="Collera della Tempesta · "+(updates[0]?.hpIntent.amount ?? 0)+" danni da "+(element==="lightning"?"fulmine":"tuono");
  const result=requireAppliedEffectsMutation(await runEffectsMutation(operations,{sceneEpoch,kind:"class-feature",label,
    sourceId,targetIds:[sourceId,targetId],commandId:eventId,correlationId:eventId,
    sceneMetadataPreconditions:["round","current","order"].map(field=>({key:STATE_KEY,field,value:state[field]}))}));
  if (isCurrentSceneEpoch(sceneEpoch) && !result?.duplicate) {
    await refreshConditionLabels([sourceId,targetId]);
    void emitMatchedClassFeatureVisual({featureId:TEMPEST_WRATH,casterId:sourceId,targetIds:[targetId],eventId,sceneEpoch,facts:{element}});
  }
  return label;
}

export async function useClassFeatureReaction({ sourceId, featureId, visualTargetIds = null, element = "", protectedId,
  instanceId,trigger,choiceId,value,wildDice,attackerId,charmSave,expectedTurn,redirectId,charmReach } = {}) {
  if (featureId===ARCANE_DEFLECTION) {
    const attackerId=visualTargetIds?.find(id=>id && id!==sourceId);
    return activateClassFeature({sourceId,featureId,expectedTurn,deflectionAttack:{attackerId}});
  }
  if (featureId===UNSTABLE) return activateClassFeature({sourceId,featureId:WILD_SURGE,choiceId,value,wildDice,
    backlash:{instanceId,trigger}});
  const feature = getClassFeatureDefinition(featureId);
  if (!isReactionClassFeature(feature)) throw new Error("Questa capacità non usa la reazione.");
  if (featureId===TAIL) throw new Error("Per la Coda usa l’avviso sul colpo e indica il d8.");
  if (featureId===CLOUD) {
    const result=await adjustClassFeatureResource(sourceId,featureId+"-usi",{delta:-1},{featureId,visualTargetIds});
    return {feature,...result};
  }
  // Not automated by definition: only enabled for the character (loadEnabledClassFeatureSource refuses the rest).
  const [sourceItem] = await OBR.scene.items.getItems([sourceId]);
  if (!sourceItem) throw classFeatureError("source-not-found");
  if (!getEnabledClassFeatures(getInitiativeCard(sourceItem)).some((entry) => entry.id === feature.id)) {
    throw classFeatureError("feature-not-enabled");
  }
  const {state}=await currentTurnState();
  const reaction = classFeatureReactionSpend(feature, sourceItem, state);
  if (!reaction.applies) throw new Error("Fuori dal combattimento: nessuna reazione da segnare.");
  if (reaction.alreadyUsed) throw new Error(reaction.message);
  if (featureId===HAWK_SPIRIT) {
    const spirit=hawkSpirit(sourceItem);
    const {creatureCanReact}=await import("./reactionCandidatesCore.js");
    if (!spirit || !creatureCanReact(sourceItem)) throw new Error("Serve lo Spirito Falco e una reazione disponibile.");
    if (protectedId) {
      const attackerId=visualTargetIds?.[0];
      const actors=await OBR.scene.items.getItems([protectedId,attackerId]);
      if (!actors.some(i=>i.id===attackerId) || !inSpiritAura(spirit,actors.find(i=>i.id===protectedId)))
        throw new Error("Ricontrolla l’attaccante e il bersaglio nell’aura del Falco.");
    }
  }
  if (featureId===WARDING_FLARE && protectedId) {
    if (protectedId!==sourceId && !getEnabledClassFeatures(getInitiativeCard(sourceItem)).some(f=>f.id===IMPROVED_FLARE))
      throw new Error("Serve Lampo Migliorato.");
    const id=visualTargetIds?.[0];
    const [attacker]=id ? await OBR.scene.items.getItems([id]) : [];
    const {pcAttackTargetConditionImmune}=await import("./pcAttackCore.js");
    if (!attacker || !(await idsWithinMetersOf(sourceId,[id],9,true)).length ||
        pcAttackTargetConditionImmune(attacker,"Accecato",sourceItem))
      throw new Error("Verifica distanza dell’attaccante e immunità all’accecamento.");
  }
  let charmOptions;
  const charmEpoch=featureId===INSTINCTIVE_CHARM ? currentSceneEpoch() : null;
  if (featureId===INSTINCTIVE_CHARM) {
    if (!["failed","passed"].includes(charmSave)) throw new Error("Indica il TS Saggezza.");
    if (!expectedTurn || currentInitiativeTurnKey(state)!==expectedTurn) throw new Error("Turno cambiato. Ricontrolla l’attacco.");
    const [{charmBlock,charmTargets},{creatureKey},{loadReactionSceneContext},{creatureCanReact}]=await Promise.all([
      import("./wizardCharm.js"),import("./redemptionEmissary.js"),import("./reactionSceneContext.js"),import("./reactionCandidatesCore.js")]);
    if (!creatureCanReact(sourceItem)) throw new Error("Reazione non disponibile.");
    const {items,distance}=await loadReactionSceneContext(OBR);
    const attacker=items.find(i=>i.id===attackerId);
    const blocked=charmBlock(sourceItem,attacker,distance);
    if (blocked) throw new Error(blocked);
    if (redirectId!==undefined) {
      const targets=charmTargets(sourceItem,attacker,items,distance,charmReach);
      if (!targets.length || (charmSave==="failed" && !targets.some(t=>t.id===redirectId)))
        throw new Error("La creatura più vicina è cambiata. Ricontrolla il bersaglio.");
    }
    const meta=sourceItem.metadata[META_KEY], prior=meta.instinctiveCharmExcluded || [];
    const guard=(item,fields)=>Object.fromEntries(fields.map(field=>
      [field,{mode:"assert",expected:metadataFieldExpectation(item.metadata?.[META_KEY] || {},field)}]));
    charmOptions={
      sceneMetadataPreconditions:["current","round","order"].map(field=>({key:STATE_KEY,field,value:state[field]})),
      metadataPatches:[{id:sourceId,fields:{...guard(sourceItem,["conditions","initiativeCard"]),
        instinctiveCharmExcluded:{expected:metadataFieldExpectation(meta,"instinctiveCharmExcluded"),
          ...(charmSave==="passed"?{mode:"set",value:[...prior,creatureKey(attacker)]}:{mode:"assert"})}}},
        {id:attackerId,fields:guard(attacker,["actorProfileId","initiativeCard","conditions"])}]};
  }
  const operations=[GRAVE_SENTINEL,TEMPEST_WRATH,WARDING_FLARE].includes(featureId)
    ? await clericReactionCost(sourceItem,state,classFeatureStateOperationId("reaction"),featureId,protectedId) : reaction.operations;
  const mutation = await runEffectsMutation(operations, {
    kind: "class-feature",
    label: `Reazione: ${feature.name}`,
    ...charmOptions,
    targetIds: [sourceItem.id],
  });
  requireAppliedEffectsMutation(mutation);
  const score = directionFor(feature.id);
  if (score?.byReaction) {
    const variant = score.variantOf ? activeFeatureVariant(sourceItem, score.variantOf) : "";
    const named = !!visualTargetIds?.length;
    const { targetIds, facts: guarded } = await guardedVisual(score, sourceItem.id, named ? visualTargetIds : await visualSelectionIds(sourceItem.id, feature.id), named);
    const facts = { ...(element || variant ? { element: element || variant } : {}), ...guarded, ...orderedFacts(score, sourceItem.id, targetIds) };
    const eventId = classFeatureStateOperationId("reaction");
    if (targetIds.length || score.signAlone) void emitMatchedClassFeatureVisual({ featureId: feature.id, casterId: sourceItem.id, targetIds, eventId, lifecycleId: eventId,
      ...(Object.keys(facts).length ? { facts } : {}) }).catch((error) => {
      console.warn("[class-feature] reaction visual:", error?.message || error);
    });
  }
  await refreshConditionLabels([sourceItem.id]);
  if (featureId===INSTINCTIVE_CHARM && charmSave==="failed" && redirectId && !mutation.duplicate) {
    // The console still has to accept the new target on the same attack.
    let confirmed=false;
    const confirmRedirect = targetId => {
      if (confirmed || targetId!==redirectId || !isCurrentSceneEpoch(charmEpoch)) return;
      confirmed=true;
      const eventId=mutation.commandId+":charm";
      void emitMatchedClassFeatureVisual({featureId,casterId:sourceId,targetIds:[attackerId,redirectId],
        eventId,lifecycleId:eventId,sceneEpoch:charmEpoch,facts:{from:attackerId}})
        .catch(error=>console.warn("[mago] fascino",error));
    };
    return { feature, ...reactionResult(reaction), confirmRedirect };
  }
  return { feature, ...reactionResult(reaction) };
}

// featureId: the feature the resource is spent for (the attack console's Spendi): one used with a reaction spends the
// reaction too, in the same command.
export async function adjustClassFeatureResource(
  sourceId,
  poolId,
  adjustment = {},
  { featureId = "", visualTargetIds = null, expectedTurn } = {},
) {
  const pool = getClassFeatureResourcePool(poolId);
  if (!pool) throw classFeatureError("resource-pool-missing", poolId);
  const [sourceItem] = await OBR.scene.items.getItems([sourceId]);
  if (!sourceItem) throw classFeatureError("source-not-found");
  const profile = getInitiativeCard(sourceItem);
  const operationId = classFeatureStateOperationId("adjust-resource");
  const spentFor = featureId ? getClassFeatureDefinition(featureId) : null;
  const double=spentFor?.id===ILLUSORY_SELF && adjustment.delta<0;
  const doubleTurn=double ? await currentTurnState() : null;
  const reaction = isReactionClassFeature(spentFor) && Number(adjustment?.delta) < 0
    ? classFeatureReactionSpend(spentFor, sourceItem, (doubleTurn || await currentTurnState()).state)
    : planReactionSpend({ applies: false });
  if (double) {
    const {creatureCanReact}=await import("./reactionCandidatesCore.js");
    if (expectedTurn!==undefined && (!expectedTurn || doubleTurn.turnKey!==expectedTurn))
      throw new Error("Turno cambiato. Ricontrolla l’attacco.");
    if (adjustment.delta!==-1 || poolId!==ILLUSORY_SELF+"-usi" || reaction.alreadyUsed || !creatureCanReact(sourceItem)
        || !getEnabledClassFeatures(profile).some(f=>f.id===featureId)) throw new Error("Sosia Illusorio non disponibile.");
  }
  const blades=featureId===WHISPER_BLADES && adjustment.delta<0;
  const bladesTurn=blades ? await currentTurnState() : null;
  if (blades) {
    if (poolId!==BARDIC_INSPIRATION_POOL_ID || adjustment.delta!==-1 || !getEnabledClassFeatures(profile).some(f=>f.id===featureId))
      throw new Error("Lame Psichiche non disponibile.");
    const reason=whisperBladeBlock(sourceItem,bladesTurn.state);
    if(reason) throw new Error(reason);
  }
  const lore=adjustment.delta<0 && ["bardo-collegio-della-sapienza-parole-taglienti","bardo-collegio-della-sapienza-abilita-impareggiabile"].includes(featureId);
  if (lore) {
    if (poolId!==BARDIC_INSPIRATION_POOL_ID || adjustment.delta!==-1 ||
      !getEnabledClassFeatures(profile).some(f=>f.id===featureId)) throw new Error("Capacità della Sapienza non disponibile.");
    if (isReactionClassFeature(spentFor)) {
      const {creatureCanReact}=await import("./reactionCandidatesCore.js");
      const {cuttingBlocker}=await import("./bardLore.js");
      if (reaction.alreadyUsed || !creatureCanReact(sourceItem)) throw new Error("Reazione non disponibile.");
      let roller;
      if (visualTargetIds?.length) {
        const ids=await resolveTargetIds(sourceId,spentFor,visualTargetIds,profile.characterBuild);
        [roller]=await OBR.scene.items.getItems(ids);
        if (!roller || ids.length!==1) throw new Error("Seleziona solo chi tira.");
      }
      const reason=cuttingBlocker(sourceItem,roller);
      if (reason) throw new Error(reason);
    }
  }
  const thief=spentFor?.id===SPELL_THIEF && adjustment.delta<0;
  if (thief) {
    const {creatureCanReact}=await import("./reactionCandidatesCore.js");
    if (reaction.alreadyUsed || !creatureCanReact(sourceItem) || pool.id!==SPELL_THIEF+"-usi"
      || !getEnabledClassFeatures(profile).some(entry=>entry.id===SPELL_THIEF))
      throw new Error("Ladro di Incantesimi non disponibile.");
  }
  const glorious=spentFor?.id===GLORIOUS && adjustment.delta<0;
  if (glorious) {
    const {creatureCanReact}=await import("./reactionCandidatesCore.js");
    if (reaction.alreadyUsed || !creatureCanReact(sourceItem) || pool.id!==GLORIOUS+"-usi" ||
      !getEnabledClassFeatures(profile).some(f=>f.id===GLORIOUS)) throw new Error("Difesa Gloriosa non disponibile.");
  }
  const warding=spentFor?.id===WARD && adjustment.delta<0;
  const runic=[CLOUD,RUNIC_SHIELD].includes(spentFor?.id) && adjustment.delta<0;
  if (runic && (reaction.alreadyUsed || !getEnabledClassFeatures(profile).some(f=>f.id===featureId)
    || pool.id!==featureId+"-usi")) throw new Error(reaction.message || "Reazione runica non disponibile.");
  if (warding && reaction.alreadyUsed) throw new Error(reaction.message);
  if (warding && !getEnabledClassFeatures(profile).some(f=>f.id===WARD)) throw new Error("Manovra Protettrice non disponibile.");
  const mutation = await runEffectsMutation([{
    type: "class-feature:adjust-resource",
    operationId,
    sourceId,
    pool,
    characterBuild: profile.characterBuild,
    abilityModifiers: profile.abilityModifiers,
    adjustment,
    ...(double || blades || lore || thief || glorious || warding || runic || spentFor?.id === SWAY && adjustment.delta < 0 ? {requireAvailable:true} : {}),
  }, ...reaction.operations], {
    kind: "class-feature",
    label: `Risorsa: ${pool.name}`,
    targetIds: [sourceId],
    // A manual edit from the card: the caller gets its answer once the token is written; the History follows
    // on the Effects lane (effectsRecovery.js).
    deferRecoveryHistory: !double && !blades && !lore && !warding && !runic,
    ...(double?{
      ...(doubleTurn.turnKey?{sceneMetadataPreconditions:["round","current","order"].map(field=>({key:STATE_KEY,field,value:doubleTurn.state[field]}))}:{}),
      metadataPatches:[{id:sourceId,fields:Object.fromEntries(["conditions","initiativeCard"].map(field=>[field,
        {mode:"assert",expected:metadataFieldExpectation(sourceItem.metadata[META_KEY],field)}]))}],
    }:{}),
    ...(bladesTurn?.turnKey ? {
      sceneMetadataPreconditions:["round","current"].map(field=>({key:STATE_KEY,field,value:bladesTurn.state[field]})),
      metadataPatches:[{id:sourceId,fields:{pcAttackState:{mode:"set",
        expected:metadataFieldExpectation(sourceItem.metadata[META_KEY],"pcAttackState"),
        value:{...sourceItem.metadata[META_KEY].pcAttackState,version:1,whisperBladesRound:bladesTurn.round}}}}],
    } : {}),
  });
  const result = requireClassFeatureStateMutation(mutation, operationId);
  if ((featureId!==SWAY || !mutation.duplicate) && Number(adjustment?.delta) < 0 && (directionFor(featureId)?.bySpend || featureId===CLOUD)) {
    void emitSpentFeatureVisual(sourceId, featureId, operationId, visualTargetIds).catch((error) => {
      console.warn("[class-feature] spent visual:", error?.message || error);
    });
  }
  return reaction.applies ? { ...result, ...reactionResult(reaction) } : result;
}

// Every resource pool of the character: those already in its state, those of its class, species and feat features
// (spell slots included, resolved by id), and the uses of its spell quick actions with a counter of their own.
import { chainsPool } from "./warlockTargets.js";

function characterResourcePools(sourceItem, profile) {
  const currentState = getClassFeatureState(sourceItem);
  const poolIds = new Set(Object.keys(currentState.resources));
  const enabled = new Set(getEnabledClassFeatures(profile).map(feature => feature.id));
  for (const feature of [...getAvailableClassFeatures(profile.characterBuild), ...getSpeciesFeatures(profile), ...getFeatFeatures(profile)]) {
    // Preserve previously spent counters, but do not create uses for unchosen Ranger options.
    if (feature.classId === "ranger" && feature.source === "tasha" && !feature.defaultEnabled && !enabled.has(feature.id)) continue;
    for (const cost of Array.isArray(feature.resourceCosts) ? feature.resourceCosts : []) {
      if (cost?.poolId) poolIds.add(String(cost.poolId));
    }
    for (const poolId of Array.isArray(feature.trackedResourcePoolIds)
      ? feature.trackedResourcePoolIds
      : []) {
      if (poolId) poolIds.add(String(poolId));
    }
  }
  if (!enabled.has(POWER_SURGE)) poolIds.delete(surgePool.id);
  // The quick actions' own counters: a spell's uses, a monster attack's uses a day and recharge.
  const quickActionPools = (Array.isArray(profile.quickActions) ? profile.quickActions : [])
    .flatMap(quickActionResourcePools);
  return [
    ...[...poolIds].map((poolId) => getClassFeatureResourcePool(poolId) || chainsPool(poolId)).filter(Boolean),
    ...quickActionPools,
  ];
}

// The GM's direct recharge in the context menu is a manual override, independent of rest.
export async function resetClassFeatureResources(sourceId, { meditated = true, longRest = false } = {}) {
  return resetCharacterResources(sourceId, { meditated, longRest });
}

async function askSlotRecovery(items,current,title,choicesFor) {
  const selected=new Map();
  for (const item of items) {
    if (!current()) return null;
    const choices=choicesFor(getInitiativeCard(item),getClassFeatureState(item),item.id);
    if (!choices.length) continue;
    const value=await askGame(OBR,{actorId:item.id,current,title,action:"Riposo breve",
      field:{label:"Slot da recuperare",value:"none",options:[{value:"none",label:"Non usare"},...choices]}});
    if (value==null) return null;
    if (value!=="none") selected.set(item.id,value);
  }
  return current() ? Object.fromEntries(selected) : null;
}

export async function chooseNaturalRecovery(sourceIds,current,items) {
  return askSlotRecovery(items ?? await OBR.scene.items.getItems(sourceIds),current,"Recupero Naturale",naturalRecoveryChoices);
}

export async function chooseRestRecovery(sourceIds,current) {
  const items=await OBR.scene.items.getItems(sourceIds);
  const naturalRecovery=await chooseNaturalRecovery(sourceIds,current,items);
  if (!naturalRecovery) return null;
  const arcaneRecovery=await askSlotRecovery(items,current,"Recupero Arcano",(profile,state,id)=>
    arcaneRecoveryChoices(profile,state,naturalRecovery[id]));
  return arcaneRecovery ? {naturalRecovery,arcaneRecovery} : null;
}

function recoverNaturalSlots(item,profile,choice,metadataPatches,arcaneChoice) {
  if (!choice && !arcaneChoice) return [];
  const state=getClassFeatureState(item);
  const pick=choice && naturalRecoveryChoices(profile,state).find(c=>c.value===choice);
  if (choice && !pick) throw new Error("Recupero Naturale non disponibile per gli slot selezionati.");
  const arcane=arcaneChoice && arcaneRecoveryChoices(profile,state,choice).find(c=>c.value===arcaneChoice);
  if (arcaneChoice && !arcane) throw new Error("Recupero Arcano non disponibile per gli slot selezionati.");
  const meta=item.metadata[META_KEY];
  metadataPatches.push({id:item.id,fields:{[CLASS_FEATURE_STATE_FIELD]:{mode:"assert",
    expected:metadataFieldExpectation(meta,CLASS_FEATURE_STATE_FIELD)},
    initiativeCard:{mode:"assert",expected:metadataFieldExpectation(meta,"initiativeCard")}}});
  const changes=new Map();
  if (pick) changes.set("druido-recupero-naturale-usi",-1);
  if (arcane) changes.set("mago-recupero-arcano-usi",-1);
  for(const level of [...(pick?.levels??[]),...(arcane?.levels??[])]) {
    const key=spellSlotPoolId(level);
    changes.set(key,(changes.get(key)||0)+1);
  }
  return Array.from(changes,([id,delta])=>({
    type:"class-feature:adjust-resource",sourceId:item.id,operationId:classFeatureStateOperationId(arcane ? "arcane-recovery" : "natural-recovery"),
    pool:getClassFeatureResourcePool(id),characterBuild:profile.characterBuild,abilityModifiers:profile.abilityModifiers,
    adjustment:{delta},requireAvailable:delta<0,
  }));
}

export async function shortRestClassFeatureResources(sourceId, { meditated = false, naturalRecovery, arcaneRecovery } = {}) {
  return resetCharacterResources(sourceId, { shortRest: true, meditated, naturalRecovery, arcaneRecovery });
}

function trinketPatch(item,tokens) {
  const meta=item.metadata[META_KEY];
  return {id:item.id,fields:{
    initiativeCard:{mode:"assert",expected:metadataFieldExpectation(meta,"initiativeCard")},
    phantomTrinkets:{mode:"set",expected:metadataFieldExpectation(meta,"phantomTrinkets"),value:tokens},
  }};
}

function shadowRest(item,longRest) {
  if (!longRest || !shadowCount(item)) return [];
  return [{id:item.id,fields:{whisperShadows:{mode:"set",value:0,
    expected:metadataFieldExpectation(item.metadata[META_KEY],"whisperShadows")}}}];
}

function companionRest(item,profile,longRest) {
  if (!longRest || soulTrinkets(item.metadata?.[META_KEY]).length) return [];
  const enabled=getEnabledClassFeatures(profile);
  if (![TRINKETS,COMPANION].every(id=>enabled.some(f=>f.id===id))) return [];
  return [trinketPatch(item,[{id:createInstanceId(),spirit:"Spirito del riposo",carried:true}])];
}

export async function changeTrinket(sourceId,{action,id,targetId,spirit,expectedTurn,attackInstanceId,attackerId,sceneEpoch=currentSceneEpoch()}) {
  const [items,{state}]=await Promise.all([
    OBR.scene.items.getItems(targetId?[sourceId,targetId]:[sourceId]),currentTurnState(),
  ]);
  if(expectedTurn!==undefined && expectedTurn!==currentInitiativeTurnKey(state)) throw new Error("Turno cambiato.");
  const source=items.find(i=>i.id===sourceId);
  if (!source) throw classFeatureError("source-not-found");
  const card=getInitiativeCard(source),meta=source.metadata[META_KEY];
  if (!getEnabledClassFeatures(card).some(f=>f.id===TRINKETS)) throw new Error("Pegni dei Defunti non disponibile.");
  const operations=[];
  let next;
  if (action==="capture") {
    const {creatureCanReact}=await import("./reactionCandidatesCore.js");
    if (!creatureCanReact(source)) throw new Error("Serve una reazione disponibile.");
    if (conditionInstancesForMeta(meta).some(c=>c.active!==false && c.condition==="Accecato"))
      throw new Error("Devi poter vedere la creatura.");
    if (targetId) {
      const target=items.find(i=>i.id===targetId && i.id!==sourceId && i.layer==="CHARACTER" && !i.attachedTo);
      if (!target) throw new Error("Seleziona solo la creatura morta.");
      if(attackInstanceId && target.metadata?.[META_KEY]?.hp!==0) throw new Error("La creatura non è più a 0 PF.");
      const [dpi,scale]=await Promise.all([OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);
      const meters=reactionDistanceFunction({dpi,scale})(source,target);
      if (!Number.isFinite(meters) || meters>9) throw new Error("La creatura deve essere entro 9 m.");
      spirit=target.name || "Spirito senza nome";
    }
    const spend=planReactionSpend({casterId:sourceId,casterName:source.name,conditions:meta.conditions,initiativeState:state});
    if (spend.alreadyUsed) throw new Error(spend.message);
    operations.push(...spend.operations);
    id=createInstanceId();
  } else if (action==="ask") {
    if (astralState(source).blocked) throw new Error("Non puoi agire mentre sei incapacitato.");
    next=classActionTurn(source,state,TRINKETS);
  }
  const tokens=updateTrinkets(meta,card,{action,id,spirit});
  const patch=trinketPatch(source,tokens);
  if (next) patch.fields.pcAttackState={mode:"set",expected:metadataFieldExpectation(meta,"pcAttackState"),
    value:{...meta.pcAttackState,version:1,monkTurn:next}};
  const label={capture:"Crea pegno",ask:"Interroga lo spirito",carry:"Riprendi pegno",leave:"Lascia pegno"}[action];
  const turnCost=next || operations.length;
  const mutation = await runEffectsMutation(operations,{
    kind:"class-feature",label:label+" · "+(action==="capture"?spirit:soulTrinkets(meta).find(t=>t.id===id).spirit),
    metadataPatches:[patch,...await triggeringAttack(attackerId,attackInstanceId,targetId),...(attackInstanceId?[{id:targetId,fields:{
      hp:{mode:"assert",expected:metadataFieldExpectation(items.find(i=>i.id===targetId).metadata[META_KEY],"hp")}}}]:[])],
    ...(attackInstanceId?{commandId:[attackInstanceId,"capture",sourceId,targetId].join(":")}:{ }),
    targetIds:[sourceId],sceneEpoch,
    ...(turnCost?{sceneMetadataPreconditions:["round","current"].map(field=>({key:STATE_KEY,field,value:state[field]}))}:{}),
  });
  requireAppliedEffectsMutation(mutation);
  if (!mutation.duplicate && (action === "capture" || action === "ask") && isCurrentSceneEpoch(sceneEpoch)) {
    void emitActivationVisual({ featureId: TRINKETS, sourceId, targetIds: [], instanceId: createInstanceId(), sceneEpoch, choiceId: action })
      .catch(error => console.warn("[ladro] pegno:", error?.message || error));
  }
}

function resetRageSave(item) {
  const meta=item.metadata?.[META_KEY];
  return meta?.rageSaveDC ? [{id:item.id,fields:{rageSaveDC:{mode:"delete",expected:metadataFieldExpectation(meta,"rageSaveDC")}}}] : [];
}

// A level-20 sorcerer recovers only four points, never a full reset on a short rest.
function restorePowerSurge(item,profile) {
  if (getClassFeatureState(item).resources?.[surgePool.id]?.current!==0 ||
      !getEnabledClassFeatures(profile).some(f=>f.id===POWER_SURGE)) return [];
  return [{type:"class-feature:special-refresh",operationId:classFeatureStateOperationId("power-surge"),
    sourceId:item.id,pool:surgePool,characterBuild:profile.characterBuild,abilityModifiers:profile.abilityModifiers,event:"riposo_breve"}];
}

function restoreSorcery(item,profile) {
  const pool=getClassFeatureResourcePool("stregone-punti-stregoneria");
  const current=getClassFeatureState(item).resources?.[pool.id]?.current;
  if (!Number.isFinite(current) || !getEnabledClassFeatures(profile).some(f=>f.id==="stregone-ripristino-stregonesco")) return [];
  const {maximum}=resolveClassFeatureResourceMaximum(pool,profile.characterBuild,profile.abilityModifiers);
  if (current>=maximum) return [];
  return [{type:"class-feature:special-refresh",operationId:classFeatureStateOperationId("sorcerous-restoration"),
    sourceId:item.id,pool,characterBuild:profile.characterBuild,abilityModifiers:profile.abilityModifiers,event:"riposo_breve"}];
}

function restPools(item, profile, shortRest, meditated) {
  return characterResourcePools(item, profile).filter(pool =>
    !(item.metadata?.[META_KEY]?.spellPack?.spellId==="simulacrum" && pool.id.startsWith("spell-slot-")) &&
    (pool.id !== KI_POOL || meditated === true) &&
    (!shortRest || classFeatureResourceRefreshEvents(pool, profile.characterBuild).includes("riposo_breve")));
}

// The base belongs to this token, independent from exhaustion imposed by active effects.
function tirelessRest(item,profile,metadataPatches) {
  if (!getEnabledClassFeatures(profile).some(f=>f.id===TIRELESS)) return [];
  const level=initiativeCardBaseExhaustion(item);
  if (!level) return [];
  const meta=item.metadata[META_KEY];
  metadataPatches.push({id:item.id,fields:{
    initiativeCard:{mode:"set",expected:metadataFieldExpectation(meta,"initiativeCard"),
      value:{...meta.initiativeCard,exhaustion:level-1}},
    conditions:{mode:"assert",expected:metadataFieldExpectation(meta,"conditions")},
  }});
  return [{type:"condition:reconcile-exhaustion",targetIds:[item.id],level:level-1}];
}

function gazeRest(item,longRest) {
  const meta=item.metadata?.[META_KEY];
  const fields={};
  if (longRest) for (const name of ["hypnoticGazeExcluded","instinctiveCharmExcluded"]) {
    if (meta?.[name]?.length) fields[name]={mode:"delete",expected:metadataFieldExpectation(meta,name)};
  }
  return Object.keys(fields).length ? [{id:item.id,fields}] : [];
}
function thoughtRest(item,longRest) {
  const meta=item?.metadata?.[META_KEY];
  return longRest && meta?.readThoughtsExcluded?.length ?
    [{id:item.id,fields:{readThoughtsExcluded:{mode:"delete",expected:metadataFieldExpectation(meta,"readThoughtsExcluded")}}}] : [];
}

function redemptionRest(item,longRest) {
  const meta=item.metadata?.[META_KEY];
  return longRest && meta?.redemptionExcluded?.length ?
    [{id:item.id,fields:{redemptionExcluded:{mode:"delete",expected:metadataFieldExpectation(meta,"redemptionExcluded")}}}] : [];
}

function primalRest(item,longRest) {
  const meta=item?.metadata?.[META_KEY],saved=meta?.rangerCompanion;
  if (!longRest || !saved?.form || saved.replacementReady || meta.hp===0 ||
    !meta.classFeatureState?.instances?.some(i=>i.featureId===PRIMAL_BEAST && i.instanceId===saved.key)) return [];
  return [{id:item.id,fields:{rangerCompanion:{mode:"set",expected:metadataFieldExpectation(meta,"rangerCompanion"),
    value:{...saved,replacementReady:true}}}}];
}

async function resetCharacterResources(sourceId, { shortRest = false, meditated, longRest = false, naturalRecovery, arcaneRecovery } = {}) {
  const [sourceItem] = await OBR.scene.items.getItems([sourceId]);
  if (!sourceItem) throw classFeatureError("source-not-found");
  const profile = getInitiativeCard(sourceItem);
  // A short rest restores the pools that come back with it at the character's level (Pact Magic, ki, Channel
  // Divinity...); the long rest, every pool.
  const pools = restPools(sourceItem, profile, shortRest, meditated);
  const metadataPatches=[...resetRageSave(sourceItem),...companionRest(sourceItem,profile,!shortRest),...shadowRest(sourceItem,longRest),...primalRest(sourceItem,longRest),...redemptionRest(sourceItem,longRest),...gazeRest(sourceItem,longRest),...thoughtRest(sourceItem,longRest)];
  const ending=endRestFeatures(getClassFeatureState(sourceItem));
  const reset=pools.length || ending.endRestIds.length;
  const sceneItems=longRest ? await OBR.scene.items.getItems() : [];
  const blessing=longRest ? [...forgeEnding(sceneItems,sourceId),...bastionEnding(sceneItems,sourceId)] : [];
  if(longRest && sourceItem.metadata?.[META_KEY]?.summonBonds?.homunculus)
    blessing.push(...(await import("./summonHomunculus.js")).endGift(sceneItems,sourceId));
  const endSoul=[...blessing,...soulRest(sourceItem),...ending.operations,...(shortRest?tirelessRest(sourceItem,profile,metadataPatches):[])];
  if (shortRest) endSoul.push(...restorePowerSurge(sourceItem,profile),...restoreSorcery(sourceItem,profile),...recoverNaturalSlots(sourceItem,profile,naturalRecovery,metadataPatches,arcaneRecovery));
  if (!reset && !metadataPatches.length && !endSoul.length) return null;
  const operationId = classFeatureStateOperationId(shortRest ? "short-rest" : "reset-resources");
  const mutation = await runEffectsMutation([...endSoul,...(reset ? [{
    endRestIds:ending.endRestIds,
    type: "class-feature:reset-resources",
    operationId,
    sourceId,
    pools,
    characterBuild: profile.characterBuild,
    abilityModifiers: profile.abilityModifiers,
    poolIds: pools.map((pool) => pool.id),
  }] : [])], {
    kind: "class-feature", metadataPatches,
    label: shortRest ? "Riposo breve: risorse ripristinate" : "Risorse di classe ripristinate",
    targetIds: [sourceId],
  });
  if (!reset) return requireAppliedEffectsMutation(mutation);
  return requireClassFeatureStateMutation(mutation, operationId);
}

// Lot U6' of the system UX audit: the rest of the whole party in ONE command (one History entry, one Undo): each
// member's resources as its sheet's rest restores them, and its HP (groupRestCore.js). sourceIds: the members chosen;
// recovered: { [id]: HP } of a short rest. Returns the History entry, the HP writes (for the HP memory and the map
// bars) and the members who prepare their spells (a long rest asks to review them, as the sheet does).
export async function takeGroupRest({ sourceIds = [], longRest = false, recovered = {}, meditatedIds = [], naturalRecovery = {}, arcaneRecovery = {} } = {}) {
  const meditated = new Set(Array.isArray(meditatedIds) ? meditatedIds : []);
  const wanted = new Set((Array.isArray(sourceIds) ? sourceIds : []).map(String));
  const sceneItems = await OBR.scene.items.getItems();
  const members = groupRestMembers(sceneItems,{companions:true}).filter((member) => wanted.has(member.id));
  if (!members.length) throw classFeatureError("source-not-found");
  const itemsById = new Map(sceneItems.map((item) => [item.id, item]));
  const resourceOperations = [];
  const metadataPatches=[];
  const preparingIds = [];
  const wards = [];
  for (const member of members) {
    if (!groupRestBenefits(member, longRest)) continue;
    const item = itemsById.get(member.id);
    const profile = getInitiativeCard(item);
    metadataPatches.push(...resetRageSave(item),...companionRest(item,profile,longRest),...shadowRest(item,longRest),...primalRest(item,longRest),...redemptionRest(item,longRest),...gazeRest(item,longRest),...thoughtRest(item,longRest));
    const ending=endRestFeatures(getClassFeatureState(item));
    wards.push(...soulRest(item),...ending.operations);
    if (longRest) wards.push(...forgeEnding(sceneItems,member.id),...bastionEnding(sceneItems,member.id));
    if(longRest && item.metadata?.[META_KEY]?.summonBonds?.homunculus)
      wards.push(...(await import("./summonHomunculus.js")).endGift(sceneItems,member.id));
    if (!longRest) {
      resourceOperations.push(...restorePowerSurge(item,profile),...restoreSorcery(item,profile));
      wards.push(...tirelessRest(item,profile,metadataPatches));
      if (Object.hasOwn(naturalRecovery,member.id) || Object.hasOwn(arcaneRecovery,member.id))
        wards.push(...recoverNaturalSlots(item,profile,naturalRecovery[member.id],metadataPatches,arcaneRecovery[member.id]));
    }
    const pools = restPools(item, profile, !longRest, meditated.has(member.id));
    if (longRest) wards.push(...tranquilityRest(member.id, item.metadata?.[META_KEY]?.conditions,
      getEnabledClassFeatures(profile).some(f=>f.id===TRANQUILITY)));
    if (longRest && spellbookPreparation(profile).preparing) preparingIds.push(member.id);
    if (!pools.length && !ending.endRestIds.length) continue;
    resourceOperations.push({
      endRestIds:ending.endRestIds,
      type: "class-feature:reset-resources",
      operationId: classFeatureStateOperationId(longRest ? "group-long-rest" : "group-short-rest"),
      sourceId: member.id,
      pools,
      characterBuild: profile.characterBuild,
      abilityModifiers: profile.abilityModifiers,
      poolIds: pools.map((pool) => pool.id),
      ignoreMissing: true,
    });
  }
  const hpUpdates = planGroupRestHpWrites({ members, longRest, recovered,
    eventId: classFeatureStateOperationId("group-rest") });
  for (const member of members) {
    if (!member.companionOf || !hpUpdates.some(update=>update.itemId===member.id)) continue;
    const meta=itemsById.get(member.id).metadata[META_KEY];
    const ranger=itemsById.get(companionOf(meta).sourceId);
    metadataPatches.push({id:member.id,fields:{conditions:{mode:"assert",expected:metadataFieldExpectation(meta,"conditions")}}},
      {id:ranger.id,fields:{[CLASS_FEATURE_STATE_FIELD]:{mode:"assert",
        expected:metadataFieldExpectation(ranger.metadata[META_KEY],CLASS_FEATURE_STATE_FIELD)}}});
  }
  const operations = [
    ...resourceOperations,
    // damageEnds: false as well: the temporary hit points a long rest takes away end no condition (hpWriteIsRest).
    ...(hpUpdates.length ? [{ type: "hp:set", damageEnds: false, updates: hpUpdates }] : []),
    ...planGroupRestReturnFromDeath({ members, longRest }),
    // CAP-MAXHP, decision M11: the pills of the maximum the rest outlasts (Aid, Harm), in the same command.
    ...planGroupRestPillEndings({ members, longRest }),
    ...wards,
  ];
  const unit=members.some(m=>m.companionOf)?(members.length===1?"partecipante":"partecipanti"):"PG";
  const label = `${longRest ? "Riposo lungo" : "Riposo breve"} del gruppo · ${members.length} ${unit}`;
  if (!operations.length && !metadataPatches.length) return { historyEntryId: "", members, hpUpdates, restoredIds: [], preparingIds, label };
  const mutation = await runEffectsMutation(operations, {
    history: true,
    kind: "rest",
    metadataPatches,
    label,
    targetIds: members.map((member) => member.id),
  });
  const conflict = (Array.isArray(mutation?.conflicts) ? mutation.conflicts : []).find((entry) => entry?.reason);
  if (conflict) throw classFeatureError(conflict.reason, conflict.poolId);
  requireAppliedEffectsMutation(mutation);
  return {
    historyEntryId: mutation.historyEntry?.id || "",
    historyPending: mutation.historyPending === true,
    members,
    hpUpdates,
    restoredIds: [...new Set(resourceOperations.map((operation) => operation.sourceId))],
    preparingIds,
    label,
  };
}

export async function bestialAdaptation(sourceId,mode,total=null) {
  const sceneEpoch=currentSceneEpoch();
  const [[item],{state,turnKey}]=await Promise.all([OBR.scene.items.getItems([sourceId]),currentTurnState()]);
  const meta=item?.metadata?.[META_KEY] || {};
  const card=meta.initiativeCard;
  if (!card || !Object.hasOwn(ADAPTATIONS,mode) || !getEnabledClassFeatures(card).some(f=>f.id===SOUL))
    throw new Error("Anima Bestiale non disponibile.");
  const operations=[];
  let label=soulName(mode),meters=null;
  if (total!==null) {
    const pills=conditionInstancesForMeta(meta);
    if (mode!=="jump" || !pills.some(c=>c.effectId===SOUL && c.condition===label) || !Number.isInteger(total) || total<0 || total>99)
      throw new Error("Scegli Salto e indica il totale della prova di Atletica.");
    if (turnKey && pills.some(c=>c.effectId===jumpId)) throw new Error("Salto già usato in questo turno.");
    const {barbarianScoreView,strengthCheckNote,sanitizeBarbarianScores}=await import("./characterDerivedStatsCore.js");
    const floor=strengthCheckNote(card)?barbarianScoreView(card,sanitizeBarbarianScores(card,card.barbarianScores)).str:0;
    meters=Math.max(total,floor||0)*3/10;
    label+=" +"+meters.toLocaleString("it")+" m";
    operations.push({type:"condition:add",targetIds:[sourceId],conditionName:label,options:{type:"automatic",effectId:jumpId,
      sourceId,expiry:turnKey?{mode:"turn-end",actor:"source",actorId:state.order[state.current],remaining:1}:{mode:"manual"}}});
  } else {
    operations.push(...soulRest(item),{type:"condition:add",targetIds:[sourceId],conditionName:label,
      options:{type:"automatic",effectId:SOUL,sourceId,expiry:{mode:"manual"},effectDetail:ADAPTATIONS[mode][1],
        ...(mode==="jump"?{}:{mechanics:{movement:{modes:{[mode]:{copyFrom:"walk"}}}}})}});
  }
  requireAppliedEffectsMutation(await runEffectsMutation(operations,{sceneEpoch,kind:"class-feature",label,targetIds:[sourceId],
    metadataPatches:[{id:sourceId,fields:{initiativeCard:{mode:"assert",expected:metadataFieldExpectation(meta,"initiativeCard")}}}],
    ...(turnKey && total!==null?{sceneMetadataPreconditions:["round","current"].map(field=>({key:STATE_KEY,field,value:state[field]}))}:{})}));
  await refreshConditionLabels([sourceId]);
  return meters;
}

export async function legendReroll(sourceId) {
  const sceneEpoch=currentSceneEpoch();
  const [[item],{state}]=await Promise.all([OBR.scene.items.getItems([sourceId]),currentTurnState()]);
  const plan=legendReaction(item,state);
  if (!plan) throw new Error("Servono Leggenda Vivente attiva e la reazione disponibile.");
  requireAppliedEffectsMutation(await runEffectsMutation(plan.operations,{
    sceneEpoch,kind:"class-feature",targetIds:[sourceId],label:"Leggenda Vivente · ripeti il TS fallito",
    metadataPatches:[{id:sourceId,fields:{[CLASS_FEATURE_STATE_FIELD]:{mode:"assert",
      expected:metadataFieldExpectation(item.metadata[META_KEY],CLASS_FEATURE_STATE_FIELD)}}}],
    sceneMetadataPreconditions:["round","current"].map(field=>({key:STATE_KEY,field,value:state[field]}))}));
  await refreshConditionLabels([sourceId]);
}

// The defense costs the reaction, even if the attack still lands. Its optional attack costs nothing more.
export async function gloriousDefense(sourceId,{protectedId,attackerId,total=null,ignoreCover=false}) {
  const sceneEpoch=currentSceneEpoch();
  const [{resolveGloryDefense},{creatureCanReact},items,{state},dpi,scale]=await Promise.all([
    import("./gloriousDefense.js"),import("./reactionCandidatesCore.js"),
    OBR.scene.items.getItems([...new Set([sourceId,protectedId,attackerId])]),currentTurnState(),
    OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);
  const source=items.find(i=>i.id===sourceId);
  const target=items.find(i=>i.id===protectedId);
  const attacker=items.find(i=>i.id===attackerId);
  if (!source || !creatureCanReact(source)) throw new Error("Reazione non disponibile.");
  const profile=getInitiativeCard(source);
  const feature=getClassFeatureDefinition(GLORIOUS);
  const reaction=classFeatureReactionSpend(feature,source,state);
  if (!reaction.applies || reaction.alreadyUsed) throw new Error("Reazione non disponibile.");
  const operationId=classFeatureStateOperationId("defense");
  const result=resolveGloryDefense({source,target,attacker,
    grid:{range:reactionDistanceFunction({dpi,scale}),melee:reactionDistanceFunction({dpi,scale,squares:true})},
    turn:state,operationId,total,ignoreCover});
  if (result.counter) reaction.operations[0].instanceIds={[sourceId]:result.counter.requestId};
  const pool=getClassFeatureResourcePool(GLORIOUS+"-usi");
  const mutation=await runEffectsMutation([{type:"class-feature:adjust-resource",operationId,sourceId,pool,
    characterBuild:profile.characterBuild,abilityModifiers:profile.abilityModifiers,adjustment:{delta:-1},requireAvailable:true},
    ...reaction.operations],{sceneEpoch,kind:"class-feature",label:result.message,targetIds:[sourceId],
    sceneMetadataPreconditions:["round","current","order"].map(field=>({key:STATE_KEY,field,value:state[field]}))});
  requireClassFeatureStateMutation(mutation,operationId);
  await refreshConditionLabels([sourceId]);
  return result;
}

export async function beastTailReaction(sourceId,attackerId,roll,total=null) {
  const sceneEpoch=currentSceneEpoch();
  if (!Number.isInteger(roll) || roll<1 || roll>8 || (total!==null && !Number.isInteger(total)))
    throw new Error("Coda richiede il d8 e, se presente, il totale del tiro per colpire.");
  const [{creatureCanReact},items,{state,round},dpi,scale,{targetEffectiveArmorClass,targetArmorClassEffects}]=await Promise.all([
    import("./reactionCandidatesCore.js"),OBR.scene.items.getItems([sourceId,attackerId]),currentTurnState(),
    OBR.scene.grid.getDpi(),OBR.scene.grid.getScale(),import("./pcAttackTargetFactsCore.js")]);
  const source=items.find(i=>i.id===sourceId),attacker=items.find(i=>i.id===attackerId);
  const meta=source?.metadata?.[META_KEY] || {};
  const distance=attacker && source && reactionDistanceFunction({dpi,scale})(source,attacker);
  if (!attacker || attacker===source || !Number.isFinite(distance) || distance>3 || !creatureCanReact(source) ||
      beastChoice(meta,round)!=="coda" || conditionInstancesForMeta(meta).some(c=>c.condition==="Accecato"))
    throw new Error("Serve Coda attiva e un attaccante visibile entro 3 m.");
  const reaction=classFeatureReactionSpend(getClassFeatureDefinition(TAIL),source,state);
  if (!reaction.applies || reaction.alreadyUsed) throw new Error("Reazione non disponibile.");
  const ac=getInitiativeCard(source).armorClass;
  const effective=targetEffectiveArmorClass(ac,targetArmorClassEffects(meta,false,attacker.id));
  const known=Number.isFinite(ac) && !effective.uncounted.length;
  const next=effective.armorClass+roll;
  const missed=known && total!==null && total<next;
  const message="Coda · "+(known?"CA "+effective.armorClass+" → "+next:"CA +"+roll)
    +(missed?" · Mancato":known && total!==null?" · Colpito":" · verifica il colpo al tavolo");
  requireAppliedEffectsMutation(await runEffectsMutation(reaction.operations,{sceneEpoch,kind:"class-feature",label:message,targetIds:[sourceId],
    metadataPatches:[{id:sourceId,fields:{[CLASS_FEATURE_STATE_FIELD]:{mode:"assert",expected:metadataFieldExpectation(meta,CLASS_FEATURE_STATE_FIELD)}}}],
    sceneMetadataPreconditions:["round","current"].map(field=>({key:STATE_KEY,field,value:state[field]}))}));
  await refreshConditionLabels([sourceId]);
  return {message,missed};
}
