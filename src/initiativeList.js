import { tokenPortraitUrl } from "./tokenPortraitCore.js";
import { paintIcon, setIconContent } from "./iconGlyph.js";
import OBR, { buildLabel } from "@owlbear-rodeo/sdk";
import { openBossActionsPopover } from "./bossActionsLauncher.js";
import { openCompanionConsole, openPcAttackConsoleForActor, openPcAttackPopover, PC_ATTACK_SPELL_LAUNCH_CHANNEL } from "./pcAttackLauncher.js";
import { rangerTrackerCompanions, rangerTrackerChanged } from "./rangerCompanionTracker.js";
import { animalStats } from "./revisedBond.js";
import { pcAttackBreathActionId } from "./pcAttackBreathId.js";
import { speciesSpellOpenRequest } from "./speciesInnateSpellCore.js";
import { pcAttackFeatureSpellRequest } from "./pcAttackFeatureSpellCore.js";
import { speciesHpTraitNeedsRoll } from "./speciesHpTraitCore.js";
import {
  ID,
  ACTIVE_TURN_LABEL_META,
  EFFECT_SAVE_REMINDER_NOTICE_CHANNEL,
  TRACKER_PANEL_REQUEST_CHANNEL,
} from "./constants.js";
import { openTrackedPopover } from "./popoverDragHost.js";
import {
  cleanupOwnedHPWidgets,
  mountHPBars,
  reconcileAllHPBars,
  setHPBarPlayerPolicy,
  syncInitialHPBars,
  syncHPBarNow,
  syncHPTextNow,
  unmountHPBars,
} from "./hpbar-items.js";
import { applyHPMemoryToSceneForMissingHP, saveHPToMemoryByItemId, scheduleHPMemoryAutofill, syncHPBatchToMemory } from "./hpMemory.js";
import { isSharedHpInitiativeExcluded, sharedHpScopeIds, planSharedHpMutation } from "./sharedHpCore.js";
import { sharedHpTrackerChildren, refreshSharedHpTrackerChildren } from "./sharedHpTrackerCore.js";
import { publicConditions } from "./secretFeatureCore.js";
import { refreshConditionLabels, adjustConditionDurationsForItems, CONDITION_LIST as EFFECT_CONDITIONS, CONDITION_EMOJI, conditionAccentColor, conditionIconEmoji, formatConditionName, formatConditionInstance, getConditionInstances, getEffectiveConditionInstances } from "./conditions";
import { isQuickCondition, quickConditionMenuEntries, quickConditionToggleTargets } from "./quickConditionsCore.js";
import { buildSpellChips, getVisibleSpellsFromItem, adjustSpellsForItems } from "./spells.js";
import {
  CHIP_GAP_PX,
  __buildConditionChipsSafe,
  __spellColor,
  __spellKey,
  __styleChip,
} from "./initiativeChipFallback.js";
import {
  bindReferenceChips,
  mountChipsWithOverflow,
  syncChipDockCardHeight,
} from "./initiativeChipOverflow.js";
import {
  appendSpellBoardTokenCompanions,
  applySpellBoardTokenCompanionSelection,
  hasSpellBoardTokenChange,
  spellBoardTokenForSpell,
  spellBoardTokenCompanionsByCasterId,
  spellBoardTokenCompanionsForEntry,
  spellBoardTokenTrackerItems,
  updateSpellBoardTokenSnapshot,
} from "./spellBoardTokenTrackerCore.js";
import { readFullRenderItemSnapshot } from "./initiativeFullRenderSnapshotCore.js";
import {
  initiativeTurnKeyAtOrdinal,
  initiativeTurnMark,
  initiativeTurnMarkOrdinal,
  nextInitiativeTurnMark,
} from "./turnBoundaryCore.js";
import { openReferencePopover, REFERENCE_POPUP_ID } from "./referencePopover.js";
import {
  conditionMutationOperations,
  getEffectsMutationSceneContext,
  requireAppliedEffectsMutation,
  runEffectsMutation,
} from "./effectsMutations.js";
import {
  READIED_ACTION_CONDITION,
  REACTION_USED_CONDITION,
  conditionInstancesNamed,
  hasReactionUsed,
  reactionConditionOptions,
  reactionTargetId,
  readiedSpellHold,
} from "./reactionTrackerCore.js";
import { broadcastConcentrationSaveWarnings } from "./concentrationSaveReminder.js";
import { withItemMetaHistory, mountMovementHistoryWatcher, subscribeMovementSegments, undoHistoryThrough } from "./history.js";
import { handleReactionMoveSegments, showScoutOption, showHaloStart } from "./reactionMoveWatcher.js";
import { decorateCompositeEffectsHistoryEntry } from "./effectsMutationCompositeHistoryCore.js";
import { recordCombatTurn } from "./combatLog.js";
import { shouldHandleHistoryUndoShortcut } from "./historyUndoUiCore.js";
import { adjustSpeedCheckBonus, adjustSpeedCheckDash, clearSpeedCheckCombatMovement, enableSpeedCheckProcessor, mountSpeedCheckEnabledSync, mountSpeedCheckStateBroadcast, mountSpeedWarningBroadcast, prewarmSpeedCheckTurn, queueSpeedCheckMovements, resetSpeedCheckMovement, setSpeedCheckEnabled, setSpeedCheckMovementLimit, setSpeedCheckMovementMode, subscribeSpeedCheckEnabled, subscribeSpeedCheckState, syncSpeedCheckTurn } from "./speedCheck.js";
import { shouldKeepSpeedReadoutOpen } from "./speedCheckCore.js";
import {
  classicSpeedReadoutParts,
  makeMovementStepper,
  movementNumber,
  movementReadoutSummary,
} from "./initiativeMovementPresentation.js";
import {
  isCurrentSceneItemEvent,
  readSceneItemsSnapshot,
  sceneItemEventCorrelation,
  subscribeSceneItemChanges,
} from "./sceneItemEvents.js";
import {
  buildTurnNoticePayload,
  isInitiativeTurnTransition,
  turnNoticeForPlayers,
} from "./turnNotice.js";
import { initiativeInputPatch } from "./pcAttackInitiativeCore.js";
import { shouldSuppressTurnNoticeBroadcast } from "./turnNoticeHostCore.js";
import {
  effectSaveReminderNoticesForDamage,
  effectSaveReminderSourceIds,
} from "./effectSaveReminderCore.js";
import {
  getZeroHPConditionHistoryIds,
} from "./hpConditionAutomation.js";
import { hasReflexes } from "./rogueThief.js";
import { compactMenuPlacement, contextMenuHorizontalOrigin, sidePanelWidth } from "./trackerPlacementCore.js";
import {
  TRACKER_LAYOUT_CHANNEL,
  TRACKER_LAYOUT_CLASSIC,
  TRACKER_LAYOUT_COMPACT,
  TRACKER_POPOVER_ID,
  getClassicTrackerFrameOrigin,
  getClassicTrackerScaledFrame,
  getCompactTrackerPopoverAnchor,
  syncCompactTrackerCompanionParts,
  getCompactTrackerManualWidth,
  getTrackerLayout,
  getTrackerSidePanelAnchor,
  setTrackerLayout,
} from "./trackerPopover.js";
import { bindLiveWindowDrag, claimLiveWindowDrag } from "./liveWindowDrag.js";
import { mountCompactTrackerResizeHandles } from "./trackerCompactResize.js";
import {
  readFactionRegistry,
  rememberFactionForIds,
  registeredAttitudeForItem,
} from "./factionRegistry.js";
import {
  INITIATIVE_GROUP_SEPARATOR as __GROUP_SEP,
  __autoCollapseSnapshot,
  __buildGroups,
  __groupKey,
  _indexName,
  _parseIndexedName,
  compactEntriesForRender,
  currentAfterOrderChange,
  expandParagonEntries,
  restoreReflexOrder,
  reorderBlockWithinSameInitiativeState,
  reorderWithinSameInitiativeState,
  sanitizeState,
  sortByInitiative,
} from "./initiativeOrderCore.js";
import {
  INITIATIVE_EPIC_ACTION_PREFIX as EPIC_ACT_PREFIX,
  INITIATIVE_LAIR_ID as LAIR_ID,
  isEpicActionId,
  isLairId,
  selectionIdsForEntry as __selectionIdsForEntry,
  splitParagonId,
} from "./initiativeSelectionProjectionCore.js";
// L5-3 of the VTT's docs/PIANO_FASE_5.md: the fight's events to the VTT's host (nothing on Owlbear).
import { gameEventSummary, gameEventsBetween } from "./gameEventsCore.js";
import { fitTrackerPage, hasCapability, hasHostOptions, openHostOptions, reportGameEvent, windowFit, words as platformWords } from "#platform";
import {
  advanceInitiativeState,
  createSerialProcessor,
  initiativeStateDigest,
  isCurrentRenderRevision,
} from "./initiativeRenderCore.js";
import {
  enqueueInitiativeStatePatch,
  enqueueInitiativeStateReducer,
  initiativeStateResultApplied,
  nextInitiativeStateCommandId,
} from "./initiativeStateGateway.js";
import { followingOwner, planIncrementalTrackerItemRender } from "./initiativeIncrementalRenderCore.js";
import {
  createDirtyItemSet,
  createInitiativeRenderScheduler,
} from "./initiativeRenderSchedulerCore.js";
import { summarizeInitiativeDiagnostics } from "./initiativeDiagnosticsCore.js";
import { createInitiativeTemporalLane } from "./initiativeTemporalLaneCore.js";
import { createTurnNoticeDeliveryCapability } from "./turnNoticeDeliveryCore.js";
import {
  currentSceneEpoch,
  invalidateSceneEpoch,
  isCurrentSceneEpoch,
  markSceneEpochReady,
  runSceneEpochSteps,
  subscribeSceneEpoch,
} from "./sceneEpoch.js";
import { createInitiativeReadinessHandshake } from "./initiativeBootstrapLifecycleCore.js";
import { cancelSceneEditorsWithoutCommit } from "./sceneEditorResetCore.js";
import {
  createMenuRequestId,
  isAllowedInitiativeCardMenuAction,
  isMenuMessageForRequest,
  removeStoredMenuPayload,
  writeStoredMenuPayload,
} from "./menuPopoverProtocolCore.js";
import {
  buildInitiativeCardContextMenuPayload,
  deriveInitiativeCardBossMode,
  resolveCompactAdminMenuAction,
  routeInitiativeCardContextMenuAction,
} from "./initiativeMenuActionsCore.js";
import { tableSideOfItem } from "./tableOrientationCore.js";
import { writeTableSide } from "./tableSideWriter.js";
import {
  cardPlayerAssignment,
  playerAssignmentMenuChoices,
  playerAssignmentOfItem,
  PLAYER_ASSIGNMENT_NONE,
} from "./playerAssignmentCore.js";
import { writePlayerAssignment } from "./playerAssignmentWriter.js";
import { rememberPlayerAssignment } from "./playerAssignmentMemory.js";
import { buildLegendaryResourcePips } from "./initiativeCardBossClassic.js";
import { buildClassicTrackerCard } from "./initiativeCardClassicBuilder.js";
import { classicCardSpells } from "./initiativeCardClassic.js";
import { PARTY_GLANCE_POPOVER_ID, PARTY_GLANCE_WIDTH } from "./partyGlanceCore.js";
import { transformationArmorClassView } from "./transformationFormsCore.js";
import { CARD_PEEK_CHANNEL, cardPeekValues } from "./cardPeekCore.js";
import { isCardPeekShortcut } from "./cardPeekShortcutCore.js";
import { pcAttackHasStatblock } from "./pcAttackStatblockCore.js";
import {
  getInitiativeCard,
  rememberedActorAttitudesForItems,
  restoreInitiativeCardQuickActionsFromMemory,
} from "./initiativeCards.js";
import {
  findQuickAction,
  sanitizeQuickActions,
} from "./quickActionsCore.js";
import {
  readiedReleaseAttackAction,
  spellbookCantripAttackAction,
  spellbookSpellAttackAction,
  spellbookMenuSections,
  spellbookTrackerQuickActions,
} from "./spellbookCatalog.js";
import { theftProfile } from "./spellTheft.js";
import { isSpellbookQuickAction } from "./spellbookCore.js";
import {
  buildSpellUnifiedPanelRouteQuery,
  resolveGlobalSpellSourceEntryCore,
} from "./spellUnifiedPanelRoutingCore.js";
import { quickQuestions } from "./gameQuestion.js";
import { executeDirectQuickAction } from "./quickActionExecution.js";
import { isCounterspell } from "./counterspellCore.js";
import { openCounterspellPopover } from "./counterspellLauncher.js";
import { executeSpellBoardTokenStateUpdate } from "./spellApplicationExecutor.js";
import { SPELL_TURN_PROMPT_ACTION_CHANNEL } from "./callLightningTurnPromptController.js";
import { DELAYED_BLAST_FIREBALL_ID, DELAYED_BLAST_FIREBALL_POPOVER_HEIGHT } from "./delayedBlastFireballRules.js";
import { spellActiveResolutionPopoverId } from "./spellActiveResolutionCore.js";
import { buildBossActionsLauncher, buildTrackerConsoleLauncher, buildTrackerQuickActionLauncher, buildTrackerStatblockLauncher, trackerHasConsoleEntries, trackerQuickActionsForGroup } from "./trackerQuickActions.js";
import {
  CLASS_FEATURE_BY_ID,
  buildClassFeatureContextEntries,
  getClassFeatureDefinition,
} from "./classFeatureCatalog.js";
import {
  CLASS_FEATURE_STATE_FIELD,
  appendClassFeatureConditionInstances,
  classFeatureConditionResourceDie,
  classFeatureTargeting,
} from "./classFeatureCore.js";
let __classFeatureRuntimePromise = null;

function __loadClassFeatureRuntime() {
  if (!__classFeatureRuntimePromise) {
    __classFeatureRuntimePromise = import("./classFeatureRuntime.js").catch((error) => {
      __classFeatureRuntimePromise = null;
      throw error;
    });
  }
  return __classFeatureRuntimePromise;
}
import {
  bindClassicHPEditor,
  bindClassicInitiativeEditor,
  TRACKER_RENAME_FINISHED_EVENT,
} from "./initiativeEditors.js";
import {
  applyToolbarLayoutPresentation as applyToolbarLayoutPresentationView,
  buildGlobalPanelButton,
  buildToolbarButton,
  buildToolbarSection,
  decorateToolbarControl as decorateToolbarControlView,
  setToolbarToggleVisual,
} from "./initiativeToolbar.js";
import {
  __compactEffectItems,
  bindCompactEffectsToggle,
  buildCompactCardHP,
  buildCompactCardIndicators,
  buildCompactCardName,
  buildCompactCardPortrait,
  buildCompactSheetButton,
  buildCompactCardShell,
  buildCompactCardStatus,
  buildCompactLegendaryResourcePips,
  buildCompactVirtualTurnLabel,
  buildCompactConcentrationBadge,
  buildDeathSavePips,
  buildVitalStateBadge,
  DEAD_CARD_FILTER,
  KNOCKED_OUT_CARD_FILTER,
  compactStatusLayout,
  deriveCompactCardPresentation,
  enableCompactCardRename,
  appendCompactEffectsDrawer,
  compactHPTextHTML,
  compactKnockedOutBadgeStyle,
  markCompactHPTextEditable,
  markCompactInitiativeBadgeEditable,
  TEMP_HP_COLOR,
  writeCompactHPText,
  writeHPBarTempSegment,
} from "./initiativeCardCompact.js";
import { quickHPBarSegments, quickHPStateOf } from "./quickHpCore.js";
import { isDeadByCondition, trackerVitalState, trackerVitalStateAtZero } from "./trackerVitalStateCore.js";
import { rollsDeathSaves } from "./hpConditionRulesCore.js";
import { compactScrollFadeEdges } from "./compactScrollFadeCore.js";
import {
  compactTrackerGroupProgress,
  compactTrackerCompanionHeight,
  compactTrackerResizeWidth,
  compactTrackerStageSize,
  compactTrackerViewportWidth,
  compactTrackerWidth,
} from "./trackerCompactSizingCore.js";
import {
  compactTrackerScale,
  effectiveTrackerScale,
} from "./trackerScaleCore.js";
import { projectTrackerEntries } from "./options/optionsProjection.js";
import {
  broadcastRuntimeOptionsInvalidation,
  runtimeOptionsService,
} from "./options/optionsRuntime.js";
import {
  selectActiveTurnLabelEnabled,
  selectEffectSummaryPartsEnabled,
  selectEffectsDisplayMode,
  selectFollowActiveTurn,
  selectKnownFactionAssignmentEnabled,
  selectGmTrackerScale,
  selectMapHpBarsEnabled,
  selectOnlineRoomProfile,
  selectPlayerFollowActiveTurn,
  selectPlayerTrackerScale,
  selectTrackerLayout,
  selectTrackerProjectionPolicy,
} from "./options/optionsSelectors.js";
import {
  bindOptionalRuntimeOption,
  createOptionalRuntimeLifecycle,
} from "./options/optionalRuntimeLifecycle.js";
import { sendProjectedReminderPayload } from "./options/reminderProjectionBroadcast.js";
import {
  CLEARED_INITIATIVE_STATE_FIELDS,
  clearedInitiativeRestorePatch,
  clearedInitiativeSnapshot,
  setScoutFirstHit,
  roundResetRestorePatch,
} from "./initiativeUndoCore.js";
import { showUndoToast } from "./undoToast.js";
import { appendCompactCompanionDrawer } from "./compactCompanionDrawer.js";
import { turnShortcutDirection } from "./turnShortcutCore.js";
import { buildTieReorderHandle, realTieInitiatives, showsTieReorderHandle } from "./tieReorderCore.js";
import { canOpenInitiativeCardSheet } from "./initiativeCardSheetAccessCore.js";
import { installHPBarSlide } from "./hpBarSlide.js";
import { smoothScrollBehavior } from "./motionPreference.js";
import { clampPopoverHeight, trackerPopoverLimits } from "./popoverFitCore.js";
import { registerInPageMenu } from "./inPageMenus.js";

  // Configurazione condizioni per tag card
export const CONDITIONS = [
  "Accecato", "Affascinato", "Afferrato", "Assordato", "Avvelenato",
  "Incapacitato", "Invisibile", "Paralizzato", "Pietrificato", "Privo di sensi",
    "Prono", "Spaventato", "Stordito", "Trattenuto", "Indebolimento", "Concentrazione", "Ira"
];
// — Dock condizioni (chip) sulla card
const COND_DOCK_CFG = {
  top: -6,                 // px dall’alto dell’header
  rightFromBadge: 0,   // ← non servirà più
  leftFromContent: -5
};
  const STATE_KEY = `${ID}/state`;
  const META_KEY  = `${ID}/meta`;
  const SPELLS_META_KEY = `${ID}/spells`;
  const CONC_META_KEY = `${ID}/concentration`; // { [spellKey]: { targets: [...] } }
  const CONCENTRATION_WARNING_CHANNEL = `${ID}/concentration-warning`;
  const CONCENTRATION_WARNING_MODAL_ID = `${ID}/concentration-warning-modal`;
  const CONCENTRATION_WARNING_UI_CHANNEL = `${CONCENTRATION_WARNING_CHANNEL}/ui`;
  const CONCENTRATION_WARNING_HOST_CHANNEL = `${CONCENTRATION_WARNING_CHANNEL}/host`;
  const TURN_NOTICE_CHANNEL = ID + "/turn-notice";
  const FOCUS_MIN_PAD_PX = 64;
  const FOCUS_GRID_SPAN = 10; // Campo visivo fisso, indipendente dalle dimensioni token
  const FOCUS_FALLBACK_DPI = 150;
  const ARROW_PROXY_WINDOW_MS = 2000
  // ===== LAIR ACTIONS =====
  const LAIR_NAME        = "Azioni di Tana";
  const LAIR_INITIATIVE  = 20;
  const LAIR_PORTRAIT = "/lair-actions.svg";

  const BADGE_SIZE  = 36; // diametro del badge iniziativa (px)
  const BADGE_RIGHT = 8; // distanza del badge dal bordo destro (px)

  // --- Active Turn Label (ancorata al token attivo)
  const ACTIVE_LABEL_META = ACTIVE_TURN_LABEL_META;
  const ACTIVE_LABEL_TEXT_FMT = (nameBase) => `Turno di ${nameBase}`;
  const ACTIVE_LABEL_FONT = 22;
  const ACTIVE_LABEL_HEIGHT = 32;
  const ACTIVE_LABEL_MAX_WIDTH = 312;
  const ACTIVE_LABEL_BG = "#b91c1c";
  const ACTIVE_LABEL_BG_OPACITY = 0.94;
  const ACTIVE_LABEL_MAX_VIEW_SCALE = 1.35;
  const ACTIVE_LABEL_GAP_PX = 9;
  const ACTIVE_LABEL_POINTER_WIDTH = 14;
  const ACTIVE_LABEL_POINTER_HEIGHT = 10;

  // === EPIC ACTIONS (voci virtuali in lista) ===
let __activeTurnLabel = null;
let __activeTurnLabelInitialized = false;
let __activeTurnLabelDpi = null;
let __activeLabelEntriesById = new Map();
let __latestInitiativeState = null;
let __spellBoardTokenItems = [];
let __activeTurnLabelDesired = null;
let __activeTurnLabelPumpRunning = false;
let __activeTurnLabelRetryTimer = null;
let __activeTurnLabelPumpPromise = null;
let __activeTurnLabelRuntimeEnabled = false;
let __navigationDesiredState = null;
let __navigationDesiredEpoch = null;
let __navigationPumpRunning = false;
let __navigationFlushTimer = null;
let __navigationDesiredAt = 0;
let __navigationRevision = 0;
let __lastNavigationAt = 0;
let __renderRequestRevision = 0;
let __latestAcceptedRenderRevision = 0;
let __pendingIncrementalRenderTimer = null;
const __pendingIncrementalTrackerItemIds = new Set();
const __editorDirtyTrackerItemIds = createDirtyItemSet();
let __fullRenderDirty = false;
let __initiativeRenderScheduler = null;
let __latestSceneItemEventRevision = 0;
let __latestSceneItemEventGeneration = 0;
let __latestSceneItemEventCorrelation = null;
let __lastInitiativeMetadataDigest;
let __lastQueuedInitiativeMetadataDigest;
const __initiativeMetadataProcessor = createSerialProcessor();
let __initiativeMetadataRevision = 0;
// The tracker state carried by the latest metadata event, with its scene epoch and revision: the full render asked
// by that event's processing draws it instead of reading the scene again (__executeFullRenderRequest).
let __latestMetadataEventState = null;
let __optimisticNavigationDigest = null;
let __lastActiveId = null;
let __lastTurnNoticeActiveId = null;
let __lastConditionTurnState = null;
// L5-3 of the VTT: the state as the game events last saw it (gameEventsCore.js); null until the scene's baseline.
let __gameEventsSummary = null;
// The furthest turn whose boundaries were counted (turnBoundaryCore.js): ◀ then ▶ never counts a boundary twice.
let __conditionTurnMark = null;
let __lastConditionTurnStateConfirmed = null;
let __conditionNavigationHint = null;
let __temporalTransitionSequence = 0;
let __temporalSceneIdentity = "";
let __temporalSceneIdentityPromise = null;
let __temporalLaneGeneration = 0;
// This page's own part of the temporal command ids: a tracker opened again counts its transitions from 0 while the
// background keeps the previous page's ids for the same scene, and an id seen with another payload is refused.
const __temporalRuntimeId = globalThis.crypto?.randomUUID?.()
  || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
// A round and its boundary descriptor may be queued together.  The boundary
// must be skipped only when the preceding round mutation really advanced a
// terminal accumulator; otherwise a failed/no-op round must not swallow the
// caster turn-end event.
const __roundTerminalAccumulationTransitions = new Set();
let __sceneBaselineEpoch = null;
let __sceneEpochLifecycleMounted = false;
let __sceneEpochUnsubscribe = null;
let __sceneReadinessHandshake = null;
let __initiativeBootstrapStarted = false;
let __selectedSceneItemIds = new Set();
let __trackerSelectionAnchorId = null;
let __playerSelectionUnsubscribe = null;
let __playerSelectionPollTimer = null;
let __playerSelectionPollBusy = false;
const __hpBarsLifecycle = createOptionalRuntimeLifecycle({
  name: "map-hp-bars",
  mount: () => mountHPBars({ deferInitialSync: true, observeSceneItems: false }),
  unmount: unmountHPBars,
  cleanupOwnedOutputs: cleanupOwnedHPWidgets,
  reconcileFull: reconcileAllHPBars,
});
const NAVIGATION_STALE_GRACE_MS = 500;
const NAVIGATION_WRITE_SETTLE_MS = 60;
const INITIATIVE_DIAGNOSTICS_STORAGE_KEY = `${ID}/initiative-diagnostics`;
const INITIATIVE_DIAGNOSTICS_MAX_EVENTS = 500;
const __initiativeDiagnosticEvents = [];
let __initiativeDiagnosticSequence = 0;
let __initiativeDiagnosticsEnabled = (() => {
  try { return window.localStorage.getItem(INITIATIVE_DIAGNOSTICS_STORAGE_KEY) === "1"; }
  catch { return false; }
})();

function __initiativeDiag(event, detail = {}) {
  if (!__initiativeDiagnosticsEnabled) return;
  const entry = {
    seq: ++__initiativeDiagnosticSequence,
    ms: Math.round(performance.now()),
    event,
    ...detail,
  };
  __initiativeDiagnosticEvents.push(entry);
  if (__initiativeDiagnosticEvents.length > INITIATIVE_DIAGNOSTICS_MAX_EVENTS) {
    __initiativeDiagnosticEvents.splice(0, __initiativeDiagnosticEvents.length - INITIATIVE_DIAGNOSTICS_MAX_EVENTS);
  }
  console.debug("[initiative-diag]", entry);
}

globalThis.__tbpInitiativeDiagnostics = {
  enable() {
    __initiativeDiagnosticsEnabled = true;
    try { window.localStorage.setItem(INITIATIVE_DIAGNOSTICS_STORAGE_KEY, "1"); } catch {}
    __initiativeDiag("diagnostics:enabled");
    return "Diagnostica iniziativa attiva";
  },
  disable() {
    __initiativeDiag("diagnostics:disabled");
    __initiativeDiagnosticsEnabled = false;
    try { window.localStorage.removeItem(INITIATIVE_DIAGNOSTICS_STORAGE_KEY); } catch {}
    return "Diagnostica iniziativa disattivata";
  },
  clear() {
    __initiativeDiagnosticEvents.length = 0;
    __initiativeDiagnosticSequence = 0;
    return "Eventi diagnostici cancellati";
  },
  dump() {
    return __initiativeDiagnosticEvents.map((entry) => ({ ...entry }));
  },
  summary() {
    return {
      ...summarizeInitiativeDiagnostics(__initiativeDiagnosticEvents),
      sceneEpoch: currentSceneEpoch(),
      sceneReady: isCurrentSceneEpoch(currentSceneEpoch()),
      build: globalThis.__tbpBuildInfo || null,
    };
  },
  table() {
    console.table(__initiativeDiagnosticEvents);
    return __initiativeDiagnosticEvents.length;
  },
};

function __isCurrentSceneOperation(sceneEpoch, operation, detail = {}) {
  if (isCurrentSceneEpoch(sceneEpoch)) return true;
  __initiativeDiag("scene:operation-discarded", {
    operation,
    operationEpoch: sceneEpoch,
    sceneEpoch: currentSceneEpoch(),
    ...detail,
  });
  return false;
}

function __activeIdForState(state) {
  return Array.isArray(state?.order) ? state.order[state.current] : null;
}

function __conditionTurnStateSnapshot(state) {
  const order = Array.isArray(state?.order) ? state.order.slice() : [];
  if (!order.length) return null;
  const current = Math.max(0, Math.min(order.length - 1, Math.floor(Number(state?.current) || 0)));
  const round = Math.max(1, Math.floor(Number(state?.round) || 1));
  return { order, current, round };
}

function __immutableConditionTurnState(state) {
  const snapshot = __conditionTurnStateSnapshot(state);
  if (!snapshot) return null;
  return Object.freeze({
    ...snapshot,
    order: Object.freeze(snapshot.order),
  });
}

function __getInitiativeRenderScheduler() {
  if (__initiativeRenderScheduler) return __initiativeRenderScheduler;
  __initiativeRenderScheduler = createInitiativeRenderScheduler({
    getSceneEpoch: currentSceneEpoch,
    isCurrent: (sceneEpoch) => isCurrentSceneEpoch(sceneEpoch),
    onEvent: (event) => {
      __initiativeDiag(`render:scheduler-${event.type}`, {
        mode: event.mode,
        priority: event.priority,
        schedulerSequence: event.sequence,
        sceneEpoch: event.sceneEpoch,
        sourceRevision: event.sourceRevision,
        correlationId: event.correlationId,
        itemIds: event.itemIds,
        barrier: event.barrier,
        error: event.error,
      });
    },
  });
  return __initiativeRenderScheduler;
}

function __initiativeTemporalDiag(event, detail = {}) {
  __initiativeDiag(`temporal:${event}`, detail);
  if (__initiativeDiagnosticsEnabled) {
    console.debug("[initiative-temporal]", event, detail);
  }
}

function __onInitiativeTemporalLaneEvent(event, descriptor) {
  const detail = {
    transitionSeq: event?.transitionSeq,
    metadataRevision: event?.metadataRevision,
    roundDelta: event?.roundDelta,
    boundaryCount: event?.boundaryCount,
    commandId: event?.commandId,
    ...(event?.attempt ? { attempt: event.attempt } : {}),
    ...(event?.recoveryAttempt ? { recoveryAttempt: event.recoveryAttempt } : {}),
    ...(event?.reason ? { reason: event.reason } : {}),
  };
  __initiativeTemporalDiag(event?.type || "unknown", detail);

  if (event?.type !== "applied") return;
  if (descriptor?.mutationType === "effects:tick-round") {
    __lastRoundSeenConfirmed = descriptor.nextRound;
  }
  if (descriptor?.mutationType === "effects:tick-boundaries") {
    __lastConditionTurnStateConfirmed = descriptor.nextTurnState;
  }
}

const __initiativeTemporalLane = createInitiativeTemporalLane({
  apply: (descriptor) => __applyInitiativeTemporalDescriptor(descriptor),
  isCurrent: (descriptor) => (
    descriptor?.runtimeGeneration === __temporalLaneGeneration
    && __isCurrentSceneOperation(descriptor?.sceneEpoch, "temporal-lane", {
      metadataRevision: descriptor?.metadataRevision,
      transitionSeq: descriptor?.transitionSeq,
    })
  ),
  onEvent: __onInitiativeTemporalLaneEvent,
});

function __ensureInitiativeTemporalSceneIdentity(sceneEpoch = currentSceneEpoch()) {
  if (typeof getEffectsMutationSceneContext !== "function") return Promise.resolve("");
  // The Effects coordinator runs only in the GM's background and a Player never applies temporal
  // mutations: asking it from a Player tracker only waited for two 8 s timeouts. The role is known
  // before both callers (bootstrap and scene ready after bootstrap).
  if (!IS_GM) return Promise.resolve("");
  if (__temporalSceneIdentity) return Promise.resolve(__temporalSceneIdentity);
  if (__temporalSceneIdentityPromise) return __temporalSceneIdentityPromise;

  const generation = __temporalLaneGeneration;
  const promise = Promise.resolve()
    .then(() => getEffectsMutationSceneContext({
      commandId: `initiative-temporal-context:${sceneEpoch}:${generation}`,
    }))
    .then((context) => {
      const scope = String(context?.sceneIdentity || "").trim();
      if (
        scope
        && generation === __temporalLaneGeneration
        && isCurrentSceneEpoch(sceneEpoch)
      ) {
        __temporalSceneIdentity = scope;
      }
      if (__temporalSceneIdentityPromise === promise) {
        __temporalSceneIdentityPromise = null;
      }
      return scope;
    })
    .catch(() => {
      if (__temporalSceneIdentityPromise === promise) {
        __temporalSceneIdentityPromise = null;
      }
      return "";
    });
  __temporalSceneIdentityPromise = promise;
  return promise;
}

function __temporalCommandId(descriptor, mutationType) {
  const kind = mutationType === "effects:tick-round" ? "round" : "boundaries";
  const scope = String(descriptor?.sceneIdentity || "").trim()
    || `epoch-${descriptor?.sceneEpoch}`;
  return `initiative-temporal:${scope}:${__temporalRuntimeId}:${descriptor?.transitionSeq}:${kind}`;
}

async function __applyInitiativeTemporalDescriptor(descriptor) {
  if (!descriptor || !__isCurrentSceneOperation(
    descriptor.sceneEpoch,
    "temporal-mutation",
    { metadataRevision: descriptor.metadataRevision, transitionSeq: descriptor.transitionSeq },
  )) return { status: "rejected", reason: "stale-scene-epoch" };
  if (!IS_GM) return { status: "applied", skipped: true };

  const mutationType = descriptor.mutationType;
  const commandId = mutationType === "effects:tick-round"
    ? descriptor.roundCommandId
    : descriptor.boundaryCommandId;
  const transitionKey = String(descriptor?.transitionSeq ?? "").trim();
  const skipBoundaryAccumulation = mutationType === "effects:tick-boundaries"
    && descriptor.skipTerminalAccumulation === true
    && transitionKey
    && __roundTerminalAccumulationTransitions.has(transitionKey);
  const options = {
    kind: mutationType,
    label: mutationType === "effects:tick-round"
      ? "Scadenza effetti di round"
      : "Scadenza effetti di turno",
    targetIds: descriptor.targetIds,
    ...(mutationType === "effects:tick-round" ? { history: false } : {}),
    // Boundary ticks remain undoable for ordinary effects.  The coordinator
    // disables History only when this command's canonical plan reports that a
    // terminal-resolution accumulator (currently DBF) actually advanced.
    ...(mutationType === "effects:tick-boundaries"
      ? { suppressHistoryOnTerminalAccumulation: true }
      : {}),
    commandId,
    sceneEpoch: descriptor.sceneEpoch,
    ...(descriptor.sceneIdentity ? { sceneIdentity: descriptor.sceneIdentity } : {}),
    ...(mutationType === "effects:tick-round"
      ? {
        sideEffects: [{
          type: "static-zone:remove-ended",
          selectors: [{ all: true }],
        }],
      }
      : {}),
  };
  const operation = mutationType === "effects:tick-round"
    ? {
      type: mutationType,
      targetIds: descriptor.targetIds,
      delta: descriptor.roundDelta,
      // The rounds of the change (lot L20): each effect counts from the round it was applied, back or forward.
      ...(Number.isFinite(Number(descriptor.previousRound)) && Number.isFinite(Number(descriptor.nextRound))
        ? { previousRound: Number(descriptor.previousRound), nextRound: Number(descriptor.nextRound) }
        : {}),
      boundaries: descriptor.conditionBoundaries,
      previousState: descriptor.previousState,
      nextState: descriptor.nextState,
      ...(descriptor.skipTerminalAccumulation === true
        ? { skipTerminalAccumulation: true }
        : {}),
      operationId: `${commandId}:operation`,
      createdAt: descriptor.createdAt,
    }
    : {
      type: mutationType,
      targetIds: descriptor.targetIds,
      boundaries: descriptor.conditionBoundaries,
      ...(skipBoundaryAccumulation
        ? { skipTerminalAccumulation: true }
        : {}),
      operationId: `${commandId}:operation`,
      createdAt: descriptor.createdAt,
    };
  const mutation = await runEffectsMutation([operation], options);
  requireAppliedEffectsMutation(mutation);
  const starts = (descriptor.conditionBoundaries || []).filter(b => b.phase === "start");
  if (!mutation?.duplicate && descriptor.conditionBoundaries?.some(b=>b.phase==="end")) {
    void import("./summonControl.js").then(({demonTurnEnd})=>demonTurnEnd(OBR,descriptor.conditionBoundaries,
      ()=>isCurrentSceneEpoch(descriptor.sceneEpoch))).catch(error=>console.warn("[evocazioni] TS del demone",error));
  }
  if (starts.length && !mutation?.duplicate) {
    if (mutationType === "effects:tick-boundaries") {
      void showHaloStart(starts.at(-1),descriptor.targetIds,()=>isCurrentSceneEpoch(descriptor.sceneEpoch))
        .catch(error=>console.warn("[initiative] Alone di Spore",error));
    }
    void Promise.all([
      import("./partySecondary.js"), import("./embersMatchedVisualRenderer.js"),
      OBR.scene.items.getItems([...new Set(starts.map(b => b.actorId))]),
    ]).then(([{ turnVisuals }, { emitMatchedSpellVisual }, items]) => {
      if (!isCurrentSceneEpoch(descriptor.sceneEpoch)) return;
      return Promise.all(turnVisuals(starts, items).map(event =>
        emitMatchedSpellVisual({ ...event, sceneEpoch: descriptor.sceneEpoch })));
    }).catch(error => console.warn("[initiative] turn visual", error));
  }
  if (mutationType === "effects:tick-round" && transitionKey) {
    const accumulated = mutation?.plan?.terminalAccumulationApplied === true
      || mutation?.terminalAccumulationApplied === true;
    if (accumulated) __roundTerminalAccumulationTransitions.add(transitionKey);
    else __roundTerminalAccumulationTransitions.delete(transitionKey);
  }
  if (mutationType === "effects:tick-boundaries" && transitionKey) {
    __roundTerminalAccumulationTransitions.delete(transitionKey);
  }
  return mutation;
}

function __enqueueInitiativeTemporalDescriptor(descriptor) {
  return __initiativeTemporalLane.enqueue(Object.freeze(descriptor));
}

function __markEditorDirtyFromCard(card) {
  if (!(card instanceof HTMLElement)) return;
  __editorDirtyTrackerItemIds.add(card.dataset.itemId);
  __editorDirtyTrackerItemIds.addMany(card.__selectionItemIds);
}

function __cancelSceneEditorsWithoutCommit() {
  const editors = typeof document === "undefined"
    ? []
    : Array.from(document.querySelectorAll('[data-init-editing="1"], [data-hp-editing="1"]'));
  __initiativeFillMode = false;
  __initiativeFillSession = null;
  __editingInitForId = null;
  __editingHPForId = null;
  __suspendRenders = false;
  void cancelSceneEditorsWithoutCommit(editors);
}

function __resetInitiativeSceneRuntime(sceneEpoch, reason) {
  __temporalLaneGeneration += 1;
  __initiativeTemporalLane.reset(reason || "scene-reset");
  __temporalSceneIdentity = "";
  __temporalSceneIdentityPromise = null;
  __temporalTransitionSequence = 0;
  __cancelSceneEditorsWithoutCommit();
  __resetConcentrationWarningRuntime();
  __draggingId = null;
  __draggingInit = null;
  __draggingWasCollapsed = false;
  void __closeInitiativeCardContextMenu();
  void __closeTrackerQuickActionsPopover();
  __sceneBaselineEpoch = null;
  __activeTurnLabel = null;
  __activeTurnLabelInitialized = false;
  __activeTurnLabelDpi = null;
  __activeLabelEntriesById = new Map();
  __latestInitiativeState = null;
  __latestMetadataEventState = null;
  __spellBoardTokenItems = [];
  __activeTurnLabelDesired = null;
  __activeTurnLabelLatestKey = null;
  __activeTurnLabelRevision += 1;
  if (__activeTurnLabelRetryTimer !== null) {
    window.clearTimeout(__activeTurnLabelRetryTimer);
    __activeTurnLabelRetryTimer = null;
  }
  __navigationDesiredState = null;
  __navigationDesiredEpoch = null;
  __navigationDesiredAt = 0;
  __navigationRevision += 1;
  __lastNavigationAt = 0;
  if (__navigationFlushTimer !== null) {
    window.clearTimeout(__navigationFlushTimer);
    __navigationFlushTimer = null;
  }
  __renderRequestRevision += 1;
  __latestAcceptedRenderRevision = __renderRequestRevision;
  __initiativeRenderScheduler?.reset(sceneEpoch);
  if (__pendingIncrementalRenderTimer !== null) {
    window.clearTimeout(__pendingIncrementalRenderTimer);
    __pendingIncrementalRenderTimer = null;
  }
  __pendingIncrementalTrackerItemIds.clear();
  __editorDirtyTrackerItemIds.clear();
  __fullRenderDirty = false;
  __latestSceneItemEventRevision = 0;
  __latestSceneItemEventGeneration = 0;
  __latestSceneItemEventCorrelation = null;
  __lastInitiativeMetadataDigest = undefined;
  __lastQueuedInitiativeMetadataDigest = undefined;
  __initiativeMetadataRevision += 1;
  __optimisticNavigationDigest = null;
  __lastActiveId = null;
  __lastTurnNoticeActiveId = null;
  __lastTurnNoticeDeliveryKey = "";
  __turnNoticeDelivery.reset(reason || "scene-reset");
  __lastConditionTurnState = null;
  __gameEventsSummary = null;
  __conditionTurnMark = null;
  __playerLastVisibleActiveId = "";
  __lastConditionTurnStateConfirmed = null;
  __conditionNavigationHint = null;
  __roundTerminalAccumulationTransitions.clear();
  __selectedSceneItemIds = new Set();
  __trackerSelectionAnchorId = null;
  __lastRenderedActiveId = null;
  __prevActiveId = null;
  __lastRoundSeen = null;
  __lastRoundSeenConfirmed = null;
  __scrollActiveOnNextRender = false;
  __selectFocusDesired = null;
  __selectFocusRunningKey = null;
  __selectFocusCompletedKey = null;
  __viewportFocusDesired = null;
  if (__viewportFocusTimer !== null) {
    window.clearTimeout(__viewportFocusTimer);
    __viewportFocusTimer = null;
  }
  __initiativeDiag("scene:reset", { sceneEpoch, reason });
}

async function __adoptInitiativeSceneBaseline(
  st,
  stateDigest,
  sceneEpoch,
  source,
  render = true,
  renderCapability = null,
) {
  if (!__isCurrentSceneOperation(sceneEpoch, "baseline", { source })) return false;
  if (__sceneBaselineEpoch === sceneEpoch) return false;
  if (render && typeof renderCapability !== "function") {
    __initiativeDiag("scene:baseline-render-deferred", { sceneEpoch, source });
    return false;
  }

  __sceneBaselineEpoch = sceneEpoch;
  __lastInitiativeMetadataDigest = stateDigest;
  __lastQueuedInitiativeMetadataDigest = stateDigest;
  __latestInitiativeState = st || null;
  __lastActiveId = __activeIdForState(st);
  __lastTurnNoticeActiveId = __lastActiveId;
  __lastRoundSeen = Math.max(1, Number(st?.round || 1));
  __lastRoundSeenConfirmed = __lastRoundSeen;
  __lastConditionTurnState = __immutableConditionTurnState(st);
  __gameEventsSummary = gameEventSummary(st);
  __conditionTurnMark = initiativeTurnMark(__lastConditionTurnState);
  __lastConditionTurnStateConfirmed = __lastConditionTurnState;
  __conditionNavigationHint = null;
  syncSpeedCheckTurn(st);
  __initiativeDiag("scene:baseline-acquired", {
    sceneEpoch,
    source,
    activeId: __lastActiveId,
    round: __lastRoundSeen,
  });

  if (!render) return true;
  await renderCapability("scene-baseline");
  return __isCurrentSceneOperation(sceneEpoch, "baseline-render", { source });
}

async function __acquireInitiativeSceneBaseline(
  sceneEpoch,
  source = "scene-ready",
  render = true,
  renderCapability = null,
) {
  if (!__isCurrentSceneOperation(sceneEpoch, "baseline-read", { source })) return false;
  const metadata = await OBR.scene.getMetadata();
  if (!__isCurrentSceneOperation(sceneEpoch, "baseline-read", { source })) return false;
  const st = metadata?.[STATE_KEY];
  return __adoptInitiativeSceneBaseline(
    st,
    initiativeStateDigest(st),
    sceneEpoch,
    source,
    render,
    renderCapability,
  );
}

function __mountSceneEpochLifecycle(renderCapability = null) {
  if (__sceneEpochLifecycleMounted) return __sceneReadinessHandshake;
  __sceneEpochLifecycleMounted = true;
  __sceneEpochUnsubscribe = subscribeSceneEpoch(({ phase, epoch, reason }) => {
    if (phase === "unload") {
      __resetInitiativeSceneRuntime(epoch, reason);
      return;
    }
    if (!__initiativeBootstrapStarted) return;
    __requestTurnNoticeReady(epoch);
    void __ensureInitiativeTemporalSceneIdentity(epoch);
    void __acquireInitiativeSceneBaseline(epoch, reason, true, renderCapability).catch((error) => {
      console.warn("[initiative] scene baseline:", error?.message || error);
    });
  });
  __sceneReadinessHandshake = createInitiativeReadinessHandshake({
    subscribeReadiness: (listener) => OBR.scene.onReadyChange(listener),
    readInitialReadiness: () => OBR.scene.isReady(),
    onState: ({ ready, reason }) => {
      if (!ready) {
        invalidateSceneEpoch("scene-unload");
        return;
      }
      markSceneEpochReady(reason || "scene-ready");
    },
  });
  void __sceneReadinessHandshake.mount();
  return __sceneReadinessHandshake;
}


  // Scansione e deduplicazione una tantum all'avvio.
async function __cleanupActiveTurnLabels(sceneEpoch = currentSceneEpoch()) {
  if (!__isCurrentSceneOperation(sceneEpoch, "active-label-cleanup")) return null;
  if (!IS_GM) {
    if (__isCurrentSceneOperation(sceneEpoch, "active-label-cleanup")) {
      __activeTurnLabel = null;
      __activeTurnLabelInitialized = true;
    }
    return null;
  }

  // Elimina le label locali create dalle build precedenti.
  try {
    const locals = await OBR.scene.local.getItems(
      (it) => it.type === "LABEL" && it.metadata?.[ACTIVE_LABEL_META]
    );
    if (!__isCurrentSceneOperation(sceneEpoch, "active-label-cleanup")) return null;
    if (locals.length) await OBR.scene.local.deleteItems(locals.map((it) => it.id));
  } catch (e) {
    console.warn("[activeLabel] local cleanup failed:", e?.message || e);
  }

  if (!__isCurrentSceneOperation(sceneEpoch, "active-label-cleanup")) return null;

  let globals = [];
  try {
    globals = await OBR.scene.items.getItems(
      (it) => it.type === "LABEL" && it.metadata?.[ACTIVE_LABEL_META]
    );
    if (!__isCurrentSceneOperation(sceneEpoch, "active-label-cleanup")) return null;
    if (globals.length > 1) {
      await OBR.scene.items.deleteItems(globals.slice(1).map((it) => it.id));
      globals = globals.slice(0, 1);
    }
  } catch (e) {
    if (__isCurrentSceneOperation(sceneEpoch, "active-label-cleanup")) {
      __activeTurnLabelInitialized = false;
      __activeTurnLabel = null;
    }
    console.warn("[activeLabel] global init failed:", e?.message || e);
    throw e;
  }

  if (!__isCurrentSceneOperation(sceneEpoch, "active-label-cleanup")) return null;
  __activeTurnLabel = globals[0] || null;
  __activeTurnLabelInitialized = true;
  return __activeTurnLabel;
}
// Copia - Aggiunta (subito dopo isEpicActionId)
function __safeConditions(c) {
  const src = (c && typeof c === "object") ? c : {};
  const flags = (src.flags && typeof src.flags === "object") ? src.flags : {};
  const custom = Array.isArray(src.custom) ? src.custom : [];
  const instances = Array.isArray(src.instances) ? src.instances : [];
  return { ...src, flags, custom, instances };
}
// Parser sicuro del "base name" senza i prefissi "(n) "
function __safeBaseName(name) {
  try {
    if (typeof _parseIndexedName === "function") {
      return _parseIndexedName(name).base;
    }
  } catch {}
  const raw = String(name || "Unnamed").trim();
  return raw.replace(/^(\(\d+\)\s*)+/, "").trim();
}

// Mantiene sincronizzati il nome interno del token e la label nativa mostrata
// sotto l'immagine da Owlbear Rodeo, senza modificare lo stile del testo.
function __setSceneTokenDisplayName(item, nextName) {
  if (!item) return;
  item.name = nextName;
  if (item.type !== "IMAGE" || !item.text || typeof item.text !== "object") return;
  item.text = {
    ...item.text,
    plainText: nextName,
    richText: [
      {
        type: "paragraph",
        children: [{ text: nextName }],
      },
    ],
  };
}

// Crea una voce virtuale "Epic Action" del boss dopo un certo PG
function makeEpicActionEntry(bossEntry, pcEntry) {
  // id unico stabile (non finisce nei metadata della scena)
  const id = `${EPIC_ACT_PREFIX}::${bossEntry.id}::after::${pcEntry.id}`;
  return {
    id,
    // stesso nome del token (boss)
    name: bossEntry.name,
    initiative: pcEntry.initiative,    // badge informativo; non editabile
    portrait: bossEntry.portrait || null,
    attitude: bossEntry.attitude || "enemy",
    hp: null,
    hpMax: null,
    isEpicAction: true,
    epicBossId: bossEntry.id,
    // Its card's Boss Actions circle opens the boss's console, bound or not as the boss.
    epicBossActionBinding: !!bossEntry.bossActionBinding,
    epicAfterPCId: pcEntry.id,
    conditions: __safeConditions(null),
  };
}

  let __lastRenderedActiveId = null;
  let __prevActiveId = null;
  let __lastRoundSeen = null;
  let __lastRoundSeenConfirmed = null;
  let __scrollActiveOnNextRender = false;

  function makeLairEntry() {
  return {
    id: LAIR_ID,
    name: LAIR_NAME,
    initiative: LAIR_INITIATIVE,
    portrait: LAIR_PORTRAIT,
    attitude: "enemy",
    hp: null,
    hpMax: null,
    legendary: { max: 0, current: 0 },
    conditions: __safeConditions(null),
  };
}

  const LEG_BOSS_CFG = {
  scale: 1,          // quanto ingrandire la card
  extraHeight: 28,       // modulo boss da 88px, cornice estesa compresa
  zIndex: 6,            // per sovrapporsi leggermente alle altre
  shadow: "0 0 10px rgba(255, 0, 0, 0.8)" // alone leggero dorato
};

const BOSS_PORTRAIT_FRAME_SRC = "/boss-frame-ui.png";
const BOSS_PORTRAIT_FRAME_SCALE = 1.38;
const BOSS_PORTRAIT_FRAME_SCALE_COMPACT = 1.3;
const BOSS_PORTRAIT_FRAME_MASK = "radial-gradient(circle at 50% 50%, transparent 0 43%, #000 44%)";

// --- ZOOM CONFIG GLOBALE ---
// Lot M1 of the animations study (docs/STUDIO_ANIMAZIONI.md): the active card grows in 380ms with the "ease" curve in
// both views (it was 500ms here and 160ms in the compact view), the same timing as the groups; the card that loses
// the turn leaves the active look with the same timing (__fadeOutPreviousActiveCard).
const ZOOM_CFG = {
  scale: 1.035,                                   // enfasi attiva senza invadere le card adiacenti
  dur:   380,                                      // ms
  ease:  "cubic-bezier(.25,.1,.25,1)"
};

function __applyZoomTransition(el) {
  const dur = ZOOM_CFG.dur;
  // NB: box-shadow un filo più corto, height come prima
  el.style.transition = `transform ${dur}ms ${ZOOM_CFG.ease}, scale ${dur}ms ${ZOOM_CFG.ease}, box-shadow ${Math.max(120, dur - 40)}ms ease, height var(--obrt-motion-fast, 120ms) ease`;
}

// Applica una transform senza animazione, poi ripristina la transition desiderata
function __instaTransform(el, value) {
  const prev = el.style.transition;
  el.style.transition = "none";
  el.style.transform = value;
  // commit layout per evitare transizioni fantasma
  void el.offsetHeight; // eslint-disable-line no-unused-expressions
  el.style.transition = prev || "";
  if (!prev) __applyZoomTransition(el);
}

  // ===== Legendary UI (2 gruppi indipendenti) =====
  const LEG_PIPS_CFG = {
  gap: 2,                    // tra i singoli pips
  paddingX: 0,
  paddingY: 0,
  size: 7,                  // lato del diamante/circolo
  diamond: true              // true=♦, false=●
};

const LEG_RESOURCE_CFG = {
  top: 31,
  clusterGap: 3,
  controlWidth: 14,
  controlHeight: 10,
};

const DEFAULT_LEGENDARY_RESISTANCES = 3;

// --- Paragon controls: stessa posizione/stile dei Legendary (+/-)
const PAR_CTRL_CFG = {
  top: -8,
  right: null,            // se null → usa rightFromBadge come i Legendary
  rightFromBadge: 105,    // identico ai Legendary; se vuoi più vicino al badge, riduci
  gap: 2,
  paddingX: 0,
  paddingY: 0,
  btnSize: 20,
  btnRadius: 32,
  // dockBg: "rgba(0,0,0,.22)",
  // dockBorder: "1px solid rgba(255,255,255,.18)",
  // dockRadius: 12,
};

// Se ti serve riservare più spazio a destra del testo per i due gruppi:
  const HEADER_RIGHT_PAD_EXTRA = 120; // px extra oltre al badge

// --- EPIC / EPIC ACTION tag config (solo controlli via JS) ---
const EPIC_TAG_CFG = {
  posBoss:   { top: -6, right: null, rightFromBadge: 100, gap: 6, reserve: 120 },
  posAction: { top: -6, right: null, rightFromBadge: 115, gap: 6, reserve: 120 },

  // Stile delle pill
  epic: {
    label: "Boss Epico",
    fontSize: 12, fontWeight: 700, padX: 6, padY: 2, radius: 999,
    bg: "rgba(255, 0, 0, 1)", color: "#fff",
    border: "1px solid rgba(0, 0, 0, 1)", letterSpacing: .2
  },
  action: {
    label: "Azione Epica",
    fontSize: 10, fontWeight: 500, padX: 8, padY: 2, radius: 999,
    bg: "rgba(255, 0, 0, 1)", color: "#fff",
    border: "1px solid rgba(6, 0, 0, 1)", letterSpacing: .2
  }
};

  // --- Drag & Drop (riordino fra pari iniziativa) ---
  let __draggingId   = null;   // id card trascinata
  let __draggingInit = null;   // iniziativa della card trascinata
  let __draggingWasCollapsed = false; // true se la card sorgente è un lead collassato

  let __editingInitForId = null; // già presente dal fix precedente
  let __editingHPForId   = null; // nuovo: lock per pill HP
  let __suspendRenders   = false; // nuovo: sospende render durante lo switch di editor
  let __initiativeFillMode = false;
  let __initiativeFillSession = null;
  let IS_GM = false;
  let __optionsProjectionUnsubscribe = null;
  let __optionsPresentationUnsubscribe = null;
  let __trackerLayout = getTrackerLayout();
  let __showEffectSummaryParts = true;

  function isCompactTrackerLayout() {
    return __trackerLayout === TRACKER_LAYOUT_COMPACT;
  }


  export function mountInitiativeList(container) {
    let resolveRenderRuntimeReady;
    const renderRuntimeReady = new Promise((resolve) => {
      resolveRenderRuntimeReady = resolve;
    });
    const renderCapability = async (reason) => {
      await renderRuntimeReady;
      return renderAll(reason);
    };

    // Il dirty flush deve vivere nello stesso scope di renderAll() e
    // __requestIncrementalTrackerItems(). Quando una card ha un editor aperto,
    // gli update vengono accodati qui e drenati appena l'editor si chiude.
    function __scheduleEditorDirtyFlush() {
      if (__suspendRenders || __editingInitForId || __editingHPForId) return;
      const dirtyIds = __editorDirtyTrackerItemIds.take();
      const sceneEpoch = currentSceneEpoch();
      const requiresFull = __fullRenderDirty;
      if (!requiresFull && !dirtyIds.length) return;
      __fullRenderDirty = false;

      const flush = async () => {
        try {
          if (requiresFull) {
            await renderAll("editor-close");
            return;
          }
          const scheduled = await __requestIncrementalTrackerItems(
            { sceneEpoch, revision: __latestSceneItemEventRevision },
            { mode: "cards", itemIds: dirtyIds },
            "editor-close",
          );
          if (!scheduled) await renderAll("editor-close-fallback");
        } catch (error) {
          console.warn("[initiative] editor dirty render:", error?.message || error);
          if (!__isCurrentSceneOperation(sceneEpoch, "editor-dirty-retry")) return;
          try {
            await renderAll("editor-close-error");
          } catch (fallbackError) {
            __editorDirtyTrackerItemIds.addMany(dirtyIds);
            __fullRenderDirty = true;
            console.warn("[initiative] editor full retry:", fallbackError?.message || fallbackError);
          }
        }
      };
      void flush();
    }

    if (container.__initiativeMounted) return;   // ← evita montaggi doppi
    container.__initiativeMounted = true;
    const __activeTurnLabelLifecycle = createOptionalRuntimeLifecycle({
      name: "active-turn-map-label",
      // L6-2 of the VTT's docs/PIANO_FASE_5.md: a host that draws decorations gets the label from every window's
      // background (activeTurnDecorations.js); the label made before goes once, as when the option is turned off.
      mount: async () => {
        if (!hasCapability("tokenDecorations")) { __activeTurnLabelRuntimeEnabled = true; return; }
        await __cleanupOwnedActiveTurnLabels().catch((error) => console.warn("[active-label] cleanup:", error?.message || error));
      },
      unmount: __unmountActiveTurnLabelRuntime,
      cleanupOwnedOutputs: __cleanupOwnedActiveTurnLabels,
      reconcileFull: __reconcileActiveTurnLabelRuntime,
    });
    const styleTag = document.createElement("style");
styleTag.textContent = `
  :root, body { height: 100%; overflow: hidden; }
  .tbp-root {
    font-family: var(--obrt-font-ui, "Helvetica Neue", Helvetica, Arial, sans-serif);
    font-feature-settings: "kern" 1, "liga" 1;
  }
  .tbp-root button, .tbp-root input, .tbp-root textarea, .tbp-root select {
    font-family: inherit;
  }
  .tbp-root, .tbp-root *:not(input[type="text"]):not(input[type="number"]):not(input[type="search"]):not(textarea):not([contenteditable="true"]) {
    -webkit-user-select: none;
    user-select: none;
  }
`;
document.head.appendChild(styleTag);

container.classList.add("tbp-root");
container.style.height = "100%";
container.style.overflow = "hidden";

// No text selection outside a text field (lot L20): fast clicks on ▲/▼ or a card painted the whole tracker blue.
// Three guards, whatever starts it: no selection starts outside a text field (the checkboxes, menus and buttons are
// not text fields), a double or triple click there does not select by word or paragraph (the click and the double
// click to rename still arrive), and a selection that appears anyway is cleared at once unless a field is being typed in.
const TRACKER_TEXT_FIELD = 'input:not([type]), input[type="text"], input[type="number"], input[type="search"], textarea, [contenteditable="true"]';
function __inTrackerTextField(node) {
  const element = node instanceof Element ? node : node?.parentElement;
  return !!element?.closest?.(TRACKER_TEXT_FIELD);
}
document.addEventListener("selectstart", (e) => {
  if (!__inTrackerTextField(e.target)) e.preventDefault();
}, { capture: true });
document.addEventListener("mousedown", (e) => {
  if (e.detail >= 2 && !__inTrackerTextField(e.target)) e.preventDefault();
}, { capture: true });
document.addEventListener("selectionchange", () => {
  const selection = window.getSelection?.();
  if (!selection || selection.isCollapsed || !selection.rangeCount) return;
  if (__inTrackerTextField(document.activeElement)) return;
  try { selection.removeAllRanges(); } catch {}
});

container.addEventListener("mousedown", (e) => {
  if (__editingHPForId || __editingInitForId) return;

  const t = e.target;
  if (t.closest('[data-item-id]') || t.closest('[draggable="true"]')) return;

  const interactive = t.closest("input, textarea, select, [contenteditable='true'], button, [role='button']");
  if (!interactive) {
    e.preventDefault();
    try { window.getSelection?.().removeAllRanges?.(); } catch {}
  }
}, { capture: true });

const col = document.createElement("div");
col.style.display = "flex";
col.style.flexDirection = "column";
col.style.alignItems = "stretch";
col.style.gap = "8px";
col.style.height = "100%";
col.style.overflow = "hidden";
container.replaceChildren(col);

function mkBtn(txt) {
  return buildToolbarButton(txt);
}

const btnPrev = setIconContent(mkBtn(""), "chevron-up.svg");
const btnNext = setIconContent(mkBtn(""), "chevron-down.svg");

// pill “Turno N”
const roundPill = document.createElement("div");
roundPill.title = "Round del combattimento: avanza quando l'iniziativa torna all'inizio";
Object.assign(roundPill.style, {
  alignSelf: "center",
  width: "calc(100% - 16px)",
  maxWidth: "460px",
  minHeight: "52px",
  boxSizing: "border-box",
  padding: "8px 12px",
  fontSize: "var(--obrt-type-body, 12px)",
  fontWeight: "500",
  lineHeight: "1",
  color: "#fff",
  background: "linear-gradient(180deg, rgba(var(--obrt-ground-rgb, 14, 19, 31), .82), rgba(var(--obrt-ground-rgb, 8, 12, 21), .76))",
  border: "1px solid rgba(var(--obrt-neutral-rgb, 148, 163, 184), .28)",
  borderRadius: "18px",
  boxShadow: "0 8px 22px rgba(0,0,0,.24), inset 0 1px 0 rgba(255,255,255,.05)",
  userSelect: "none",
  display: "inline-flex",
  alignItems: "center",
  gap: "7px",
});

const roundStatus = document.createElement("div");
Object.assign(roundStatus.style, {
  flex: "1 1 120px",
  minWidth: "120px",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "7px",
});

const roundLabel = document.createElement("span");
roundLabel.id = "tbp-round-label";
Object.assign(roundLabel.style, {
  flex: "0 0 auto",
  overflow: "visible",
  whiteSpace: "nowrap",
  fontSize: "var(--obrt-fixed-md, 16px)",
  fontWeight: "700",
});

const roundResetSlot = document.createElement("div");
Object.assign(roundResetSlot.style, {
  display: "inline-flex",
  alignItems: "center",
  paddingRight: "7px",
  borderRight: "1px solid rgba(var(--obrt-neutral-rgb, 148, 163, 184), .22)",
});


roundStatus.append(roundLabel);
roundPill.appendChild(roundStatus);

// "Round N" as a caption and a number: one line in the extended header, two in the compact bar's left column, where
// the number is large enough to read from the table (index.html styles both spans by layout).
function __writeRoundLabel(label, round) {
  if (!label) return;
  const caption = document.createElement("span");
  caption.dataset.roundCaption = "1";
  caption.textContent = "Round";
  const value = document.createElement("span");
  value.dataset.roundNumber = "1";
  value.textContent = String(Math.max(1, round || 1));
  label.replaceChildren(caption, " ", value);
}
const trackerDragHandle = document.createElement("button");
trackerDragHandle.type = "button";
trackerDragHandle.draggable = true;
// A grip of 2x3 dots, not \u2630: \u2630 reads as "menu", and the tracker's menu is the "\u2026" button.
const trackerDragGrip = document.createElement("span");
trackerDragGrip.setAttribute("aria-hidden", "true");
Object.assign(trackerDragGrip.style, {
  width: "10px",
  height: "16px",
  display: "block",
  backgroundImage: "radial-gradient(circle, currentColor 1.5px, transparent 1.8px)",
  backgroundSize: "5px 5.33px",
  backgroundPosition: "0 0",
  pointerEvents: "none",
});
trackerDragHandle.appendChild(trackerDragGrip);
trackerDragHandle.title = "Trascina per spostare il tracker. Doppio clic per ricentrare";
trackerDragHandle.setAttribute("aria-label", trackerDragHandle.title);
Object.assign(trackerDragHandle.style, {
  flex: "0 0 auto",
  width: "28px",
  height: "28px",
  display: "none",
  alignItems: "center",
  justifyContent: "center",
  padding: "0",
  border: "1px solid rgba(var(--obrt-neutral-rgb, 148, 163, 184), .28)",
  borderRadius: "8px",
  background: "rgba(0,0,0,.34)",
  color: "rgba(255,255,255,.82)",
  fontSize: "var(--obrt-fixed-md, 16px)",
  lineHeight: "1",
  cursor: "grab",
  touchAction: "none",
});

let __compactDragStart = null;
// Both layouts: a drag moves the tracker (the extended one docks to the nearer side of the screen).
trackerDragHandle.addEventListener("dragstart", (event) => {
  event.stopPropagation();
  const rect = col.getBoundingClientRect();
  __compactDragStart = {
    x: Number.isFinite(event.screenX) ? event.screenX : event.clientX,
    y: Number.isFinite(event.screenY) ? event.screenY : event.clientY,
  };
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/plain", "initiative-tracker");
  event.dataTransfer.setDragImage(
    col,
    Math.max(0, event.clientX - rect.left),
    Math.max(0, event.clientY - rect.top),
  );
  trackerDragHandle.style.cursor = "grabbing";
});
trackerDragHandle.addEventListener("dragend", (event) => {
  if (!__compactDragStart) return;
  event.stopPropagation();
  const endX = Number.isFinite(event.screenX) ? event.screenX : event.clientX;
  const endY = Number.isFinite(event.screenY) ? event.screenY : event.clientY;
  const deltaX = endX - __compactDragStart.x;
  const deltaY = endY - __compactDragStart.y;
  __compactDragStart = null;
  trackerDragHandle.style.cursor = "grab";
  if (!Number.isFinite(endX) || !Number.isFinite(endY)) return;
  if (Math.abs(deltaX) + Math.abs(deltaY) < 4) return;
  void OBR.broadcast.sendMessage(TRACKER_LAYOUT_CHANNEL, {
    type: "tracker-position-change",
    deltaX,
    deltaY,
  }, { destination: "LOCAL" });
});
// UI-6 of the VTT: where the host can move the window, the tracker follows the pointer (the same message at the end).
if (bindLiveWindowDrag(trackerDragHandle, {
  id: TRACKER_POPOVER_ID,
  handleFor: () => trackerDragHandle,
  onEnd: (deltaX, deltaY) => void OBR.broadcast.sendMessage(TRACKER_LAYOUT_CHANNEL, {
    type: "tracker-position-change",
    deltaX,
    deltaY,
  }, { destination: "LOCAL" }),
})) {
  trackerDragHandle.draggable = false;
  // UI-10 of the VTT: the tracker moves by its own handle, the host's tab over it is not needed.
  claimLiveWindowDrag(window);
}
// Extended tracker: a click (without a drag) moves it to the other side of the screen.
trackerDragHandle.addEventListener("click", (event) => {
  if (isCompactTrackerLayout()) return;
  event.preventDefault();
  event.stopPropagation();
  void OBR.broadcast.sendMessage(TRACKER_LAYOUT_CHANNEL, {
    type: "tracker-side-toggle",
  }, { destination: "LOCAL" });
});
trackerDragHandle.addEventListener("dblclick", (event) => {
  if (!isCompactTrackerLayout()) return;
  event.preventDefault();
  event.stopPropagation();
  void OBR.broadcast.sendMessage(TRACKER_LAYOUT_CHANNEL, {
    type: "tracker-position-reset",
  }, { destination: "LOCAL" });
});

roundPill.appendChild(trackerDragHandle);


const layoutToggleButton = document.createElement("button");
layoutToggleButton.type = "button";
layoutToggleButton.dataset.layoutToggle = "1";
Object.assign(layoutToggleButton.style, {
  flex: "0 0 auto",
  marginLeft: "4px",
  marginRight: "4px",
  width: "28px",
  height: "28px",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "0",
  border: "1px solid rgba(var(--obrt-neutral-rgb, 148, 163, 184), .28)",
  borderRadius: "8px",
  background: "rgba(0,0,0,.34)",
  color: "#fff",
  fontSize: "var(--obrt-fixed-md, 16px)",
  lineHeight: "1",
  cursor: "pointer",
});

const layoutToggleIcon = document.createElement("img");
layoutToggleIcon.alt = "";
layoutToggleIcon.setAttribute("aria-hidden", "true");
Object.assign(layoutToggleIcon.style, {
  width: "15px",
  height: "15px",
  display: "block",
  objectFit: "contain",
  pointerEvents: "none",
});
layoutToggleButton.append(layoutToggleIcon);

function updateLayoutToggleButton() {
  const compact = isCompactTrackerLayout();
  trackerDragHandle.style.display = "inline-flex";
  trackerDragHandle.title = compact
    ? "Trascina per spostare il tracker. Doppio clic per ricentrare"
    : "Trascina per spostare il tracker. Clic per portarlo sull'altro lato dello schermo";
  trackerDragHandle.setAttribute("aria-label", trackerDragHandle.title);
  paintIcon(layoutToggleIcon, compact
    ? "modalita-estesa.svg"
    : "modalita-compatta.svg");
  layoutToggleButton.title = compact
    ? "Passa alla modalità estesa"
    : "Passa alla modalità compatta";
  layoutToggleButton.setAttribute("aria-label", layoutToggleButton.title);
  layoutToggleButton.setAttribute("aria-pressed", String(compact));
}

layoutToggleButton.addEventListener("click", (event) => {
  event.stopPropagation();
  void __closeCompactEffectsPopover();
  __trackerLayout = isCompactTrackerLayout()
    ? TRACKER_LAYOUT_CLASSIC
    : TRACKER_LAYOUT_COMPACT;
  updateLayoutToggleButton();
  applyTrackerLayout();
  __syncTrackerPopoverSizeForLayout();
  void renderAll();
  void runtimeOptionsService.updateLocal((current) => ({
    ...current,
    tracker: { ...current.tracker, layout: __trackerLayout },
  })).catch((error) => {
    console.warn("[tracker-layout] opzioni locali non salvate:", error?.message || error);
  });
  void setTrackerLayout(__trackerLayout).catch((error) => {
    console.warn("[tracker-layout] salvataggio fallito:", error?.message || error);
  });
});

roundPill.appendChild(layoutToggleButton);
updateLayoutToggleButton();

// The menu «Schermo» of a player: their own Segui, tracker size and animations, in the Online room profile only
// (audit online, lot O2b). Hidden for the GM and in the Table profile.
const PLAYER_SCREEN_POPOVER_ID = `${ID}/player-screen`;
const PLAYER_SCREEN_POPOVER_WIDTH = 288;
// The page fits its own height once drawn (player-screen.js); this is only the first frame.
const PLAYER_SCREEN_POPOVER_HEIGHT = 190;
const playerScreenButton = document.createElement("button");
playerScreenButton.type = "button";
playerScreenButton.dataset.playerScreen = "1";
playerScreenButton.style.cssText = layoutToggleButton.style.cssText;
playerScreenButton.style.display = "none";
playerScreenButton.title = "Il mio schermo: Segui, dimensione del tracker, animazioni";
playerScreenButton.setAttribute("aria-label", playerScreenButton.title);
const playerScreenIcon = document.createElement("img");
paintIcon(playerScreenIcon, "options.svg");
playerScreenIcon.alt = "";
playerScreenIcon.setAttribute("aria-hidden", "true");
Object.assign(playerScreenIcon.style, { width: "16px", height: "16px", display: "block", pointerEvents: "none" });
playerScreenButton.append(playerScreenIcon);

// Extended tracker: beside it, on its free side, level with the header, like the other side panels. Compact bar:
// above the button, like the GM's "…" menu.
async function __playerScreenPlacement() {
  if (!isCompactTrackerLayout()) {
    const anchor = await getTrackerSidePanelAnchor({ panelWidth: PLAYER_SCREEN_POPOVER_WIDTH });
    return {
      anchorPosition: anchor,
      anchorOrigin: { horizontal: "LEFT", vertical: "TOP" },
      transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
    };
  }
  let viewportWidth = 1200;
  try { viewportWidth = Number(await OBR.viewport.getWidth()) || viewportWidth; } catch {}
  const origin = __compactTrackerFrameOrigin(await getCompactTrackerPopoverAnchor());
  const rect = playerScreenButton.getBoundingClientRect();
  const openRight = origin.left + rect.right + 8 + PLAYER_SCREEN_POPOVER_WIDTH <= viewportWidth - 12;
  const side = openRight ? "LEFT" : "RIGHT";
  return {
    anchorPosition: {
      left: Math.round(openRight ? origin.left + rect.right + 8 : origin.left + rect.left - 8),
      top: Math.round(origin.top + rect.bottom),
    },
    anchorOrigin: { horizontal: side, vertical: "BOTTOM" },
    transformOrigin: { horizontal: side, vertical: "BOTTOM" },
  };
}

playerScreenButton.addEventListener("click", (event) => {
  event.stopPropagation();
  void (async () => {
    const placement = await __playerScreenPlacement();
    await OBR.popover.open({
      id: PLAYER_SCREEN_POPOVER_ID,
      url: "/player-screen.html",
      width: PLAYER_SCREEN_POPOVER_WIDTH,
      height: PLAYER_SCREEN_POPOVER_HEIGHT,
      anchorReference: "POSITION",
      ...placement,
      marginThreshold: 12,
      hidePaper: true,
    });
  })().catch((error) => console.warn("[player-screen] apertura fallita:", error?.message || error));
});

function __onlineRoomProfile() {
  try { return runtimeOptionsService.get(selectOnlineRoomProfile) === true; } catch { return false; }
}

function __selfPlayerId() {
  try { return String(OBR.player.id || ""); } catch { return ""; }
}

// The connected players the GM can assign tokens to (lot O3), kept only in the Online room profile.
let __partyPlayers = [];
let __partyUnsubscribe = null;
function __syncPartyPlayers() {
  if (!IS_GM || !__onlineRoomProfile()) {
    __partyUnsubscribe?.();
    __partyUnsubscribe = null;
    __partyPlayers = [];
    return;
  }
  if (__partyUnsubscribe) return;
  __partyUnsubscribe = OBR.party.onChange((players) => { __partyPlayers = Array.isArray(players) ? players : []; });
  void OBR.party.getPlayers().then((players) => { __partyPlayers = Array.isArray(players) ? players : []; }, () => {});
}

async function __setCardPlayer(entry, playerId, sceneEpoch = currentSceneEpoch()) {
  if (!IS_GM || !entry?.id || !__onlineRoomProfile()) return;
  const id = String(playerId || "");
  const player = id === PLAYER_ASSIGNMENT_NONE ? null : __partyPlayers.find((candidate) => candidate?.id === id)
    || (() => {
      const current = playerAssignmentOfItem(readSceneItemsSnapshot(sceneEpoch)?.items?.find((item) => item?.id === entry.id));
      return current?.id === id ? current : null;
    })();
  if (id !== PLAYER_ASSIGNMENT_NONE && !player) return;
  // Remembered in the room first: the character's token gets the same player in every scene. Written after the token,
  // «Nessuno» left the old player in the memory for a moment, and the GM's background gave them back to the token.
  const item = readSceneItemsSnapshot(sceneEpoch)?.items?.find((candidate) => candidate?.id === entry.id)
    || (await OBR.scene.items.getItems([entry.id]).catch(() => []))[0];
  if (!__isCurrentSceneOperation(sceneEpoch, "set-card-player")) return;
  if (item) {
    await rememberPlayerAssignment(item, player).catch((error) => {
      console.warn("[player-assignment] memoria non salvata:", error?.message || error);
    });
  }
  const result = await writePlayerAssignment([entry.id], player, {
    isCurrent: () => __isCurrentSceneOperation(sceneEpoch, "set-card-player"),
    fallbackOwnerId: __selfPlayerId(),
  });
  if (!result.written || !player) return;
  if (!result.owner) {
    void OBR.notification.show(
      platformWords.ownerNotChanged(player.name || "Il giocatore"),
      "WARNING",
    ).catch(() => {});
  } else if (!result.ownerOnly || !result.canUpdate) {
    void OBR.notification.show(
      platformWords.ownOnlyHint,
      "INFO",
    ).catch(() => {});
  }
}

function __syncPlayerScreenButton() {
  let online = false;
  try { online = runtimeOptionsService.get(selectOnlineRoomProfile) === true; } catch {}
  playerScreenButton.style.display = !IS_GM && online ? "inline-flex" : "none";
}
const roundActions = document.createElement("div");
roundActions.dataset.roundActions = "1";
Object.assign(roundActions.style, {
  display: "inline-flex",
  alignItems: "center",
  gap: "4px",
  padding: "0",
  marginLeft: "0",
  border: "none",
  borderRadius: "0",
  background: "transparent",
  boxShadow: "none",
});

// Separates the roster actions (+ / clear) from the view/utility icons in the extended header.
const roundDangerDivider = document.createElement("span");
roundDangerDivider.dataset.roundDangerDivider = "1";
roundDangerDivider.setAttribute("aria-hidden", "true");
Object.assign(roundDangerDivider.style, {
  width: "1px",
  height: "16px",
  margin: "0 2px",
  background: "rgba(255,255,255,.10)",
  flex: "0 0 1px",
});

const roundHistorySlot = document.createElement("div");
Object.assign(roundHistorySlot.style, {
  display: "inline-flex",
  alignItems: "center",
  gap: "4px",
  padding: "0",
  marginLeft: "0",
  border: "none",
  borderRadius: "0",
  background: "transparent",
  boxShadow: "none",
});

// ⬇️ NUOVO: bottone reset turno (solo GM)
function makeRoundResetBtn() {
  const b = document.createElement("button");
  b.type = "button";
  b.dataset.resetRound = "1";
  b.title = "Azzera round: torna al round 1";
  setIconContent(b, "reset.svg");
  Object.assign(b.style, {
    width: "24px",
    height: "24px",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    border: "1px solid rgba(255,255,255,.18)",
    background: "rgba(0,0,0,.45)",
    color: "#fff",
    fontSize: "var(--obrt-type-body, 12px)",
    fontWeight: "700",
    lineHeight: "1",
    borderRadius: "8px",
    cursor: "pointer",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,.08)",
    padding: "0",
  });
  b.addEventListener("click", async (e) => {
    e.stopPropagation();
    try {
      const sceneEpoch = currentSceneEpoch();
      const previousRound = Math.max(1, Math.floor(Number((await getSceneState())?.round) || 1));
      await setSceneState(prev => ({ ...(prev || {}), round: 1 }));
      await renderAll();
      // Decision D3: no confirmation, a few seconds to take it back instead.
      if (previousRound > 1 && __isCurrentSceneOperation(sceneEpoch, "round-reset")) {
        showUndoToast({
          message: `Round riportato a 1 (era ${previousRound})`,
          onUndo: () => __undoRoundReset(previousRound, sceneEpoch),
        });
      }
    } catch (err) {
      console.warn("[round-reset] errore reset turno:", err?.message || err);
    }
  });
  return b;
}

// "Annulla" of Reset round: the round goes back while it is still 1. The write is hinted as a step back, as ◀ does,
// so the turns in between are not crossed again: only the round tick runs, the reverse of the reset's (durations
// lengthened by the reset shorten by as much).
async function __undoRoundReset(previousRound, sceneEpoch) {
  if (!__isCurrentSceneOperation(sceneEpoch, "round-reset-undo")) return;
  const state = await getSceneState();
  if (!__isCurrentSceneOperation(sceneEpoch, "round-reset-undo")) return;
  if (!roundResetRestorePatch(state, previousRound)) {
    await OBR.notification.show("Azzera round non annullato: il round è già cambiato.", "WARNING").catch(() => {});
    return;
  }
  const hint = {
    activeId: __activeIdForState(state),
    current: Math.floor(Number(state?.current) || 0),
    round: previousRound,
    direction: -1,
  };
  __conditionNavigationHint = hint;
  let restored = false;
  await setSceneState((prev) => {
    const next = roundResetRestorePatch(prev, previousRound);
    restored = !!next;
    return next || prev;
  }, sceneEpoch);
  if (!restored && __conditionNavigationHint === hint) __conditionNavigationHint = null;
  if (!__isCurrentSceneOperation(sceneEpoch, "round-reset-undo")) return;
  await renderAll();
}

// "Annulla" of Svuota iniziativa, while no new combat has started. The turn state goes back first, then the tokens:
// the order passes from empty to the saved one, so no turn or round counts as passed (effects keep their durations,
// no turn notice). Tokens first would let the reconcile build a fresh order, and putting the saved turn back on it
// would tick the effects. The speed check's counted movement is not restored: it restarts as at a turn's start.
async function __undoClearInitiative(snapshot, sceneEpoch) {
  if (!__isCurrentSceneOperation(sceneEpoch, "clear-initiative-undo")) return;
  const notRestored = () => OBR.notification.show(
    "Svuotamento non annullato: è già iniziato un altro combattimento.",
    "WARNING",
  ).catch(() => {});
  const state = await getSceneState();
  if (!__isCurrentSceneOperation(sceneEpoch, "clear-initiative-undo")) return;
  if (!clearedInitiativeRestorePatch(state, snapshot)) {
    await notRestored();
    return;
  }
  let restored = false;
  await setSceneState((prev) => {
    const next = clearedInitiativeRestorePatch(prev, snapshot);
    restored = !!next;
    return next || prev;
  }, sceneEpoch, {
    kind: "clear-initiative-undo",
    ownedFields: [...CLEARED_INITIATIVE_STATE_FIELDS],
  });
  if (!__isCurrentSceneOperation(sceneEpoch, "clear-initiative-undo")) return;
  if (!restored) {
    await notRestored();
    return;
  }
  const existingIds = new Set((await OBR.scene.items.getItems(snapshot.itemIds)).map((item) => item.id));
  if (!__isCurrentSceneOperation(sceneEpoch, "clear-initiative-undo")) return;
  const ids = snapshot.itemIds.filter((id) => existingIds.has(id));
  if (ids.length) {
    await OBR.scene.items.updateItems(ids, (drafts) => {
      for (const it of drafts) {
        const me = { ...(it.metadata?.[META_KEY] || {}), inInitiative: true };
        const firstHit=snapshot.scoutHits?.get(it.id);
        if (firstHit && !me.pcAttackState?.scoutFirstHit) setScoutFirstHit(me,firstHit);
        it.metadata = { ...(it.metadata || {}), [META_KEY]: me };
      }
    });
  }
  if (!__isCurrentSceneOperation(sceneEpoch, "clear-initiative-undo")) return;
  await renderAll();
}

function makeAddAllInitiativeBtn() {
  const b = document.createElement("button");
  b.type = "button";
  b.dataset.addAllInitiative = "1";
  b.title = "Aggiungi tutti i token della scena all'iniziativa";
  setIconContent(b, "plus.svg");
  Object.assign(b.style, {
    width: "24px",
    height: "24px",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    border: "1px solid rgba(74,222,128,.68)",
    background: "rgba(21,128,61,.62)",
    color: "#fff",
    fontSize: "var(--obrt-fixed-md, 16px)",
    fontWeight: "700",
    lineHeight: "1",
    borderRadius: "8px",
    cursor: "pointer",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,.08)",
    padding: "0 0 2px",
  });
  b.addEventListener("click", async (event) => {
    event.stopPropagation();
    const sceneEpoch = currentSceneEpoch();
    if (!__isCurrentSceneOperation(sceneEpoch, "add-all-initiative")) return;
    b.disabled = true;
    try {
      if (__initiativeFillMode) {
        await closeOpenEditors();
        if (!__isCurrentSceneOperation(sceneEpoch, "add-all-initiative")) return;
        await finishInitiativeFillMode(sceneEpoch);
      }
      if (!__isCurrentSceneOperation(sceneEpoch, "add-all-initiative")) return;

      const items = await OBR.scene.items.getItems((item) => (
        item.layer === "CHARACTER" && !item.attachedTo
      ));
      if (!__isCurrentSceneOperation(sceneEpoch, "add-all-initiative")) return;
      const pending = items.filter((item) => item.metadata?.[META_KEY]?.inInitiative !== true && !isSharedHpInitiativeExcluded(item));
      if (!pending.length) {
        await OBR.notification.show("Tutti i token sono già nell'iniziativa.", "INFO");
        return;
      }

      const ids = pending.map((item) => item.id);
      const knownFactionAssignmentEnabled = runtimeOptionsService.get(
        selectKnownFactionAssignmentEnabled,
      );
      const registry = knownFactionAssignmentEnabled
        ? await readFactionRegistry({ isCurrent: () => __isCurrentSceneOperation(sceneEpoch, "add-all-initiative") })
        : {};
      if (!__isCurrentSceneOperation(sceneEpoch, "add-all-initiative")) return;
      // Lot N5 of docs/STUDIO_VALORI_VECCHI_IN_STANZA.md: a PG or ally dragged from Owlbear's bar (no plugin data) takes
      // its character's faction from the actor archive, after the room's faction registry, before «nemico».
      const rememberedAttitudes = await rememberedActorAttitudesForItems(pending);
      if (!__isCurrentSceneOperation(sceneEpoch, "add-all-initiative")) return;
      const resolvedAttitudes = new Map();
      let unknownCount = 0;
      for (const item of pending) {
        const previous = item.metadata?.[META_KEY] || {};
        const registered = knownFactionAssignmentEnabled
          ? registeredAttitudeForItem(item, registry)
          : "";
        const remembered = rememberedAttitudes.get(item.id) || "";
        if (!previous.attitude && !registered && !remembered) unknownCount += 1;
        resolvedAttitudes.set(item.id, registered || previous.attitude || remembered || "enemy");
      }
      await OBR.scene.items.updateItems(ids, (drafts) => {
        for (const item of drafts) {
          const previous = { ...(item.metadata?.[META_KEY] || {}) };
          item.metadata = {
            ...(item.metadata || {}),
            [META_KEY]: {
              ...previous,
              initiative: previous.initiative ?? 10,
              attitude: resolvedAttitudes.get(item.id) || previous.attitude || "enemy",
              inInitiative: true,
            },
          };
        }
      });
      if (!__isCurrentSceneOperation(sceneEpoch, "add-all-initiative")) return;
      await reconcileStateWithItems(sceneEpoch);
      if (!__isCurrentSceneOperation(sceneEpoch, "add-all-initiative")) return;
      await enforceUniqueNamePrefixes(sceneEpoch);
      if (!__isCurrentSceneOperation(sceneEpoch, "add-all-initiative")) return;
      await renderAll();
      if (!__isCurrentSceneOperation(sceneEpoch, "add-all-initiative")) return;
      await startInitiativeFillMode({ silent: true, sceneEpoch });
      if (!__isCurrentSceneOperation(sceneEpoch, "add-all-initiative")) return;
      await OBR.notification.show(
        `${ids.length} token aggiunti all'iniziativa.${unknownCount ? ` ${unknownCount} non riconosciuti: ostili.` : ""}`,
        "SUCCESS"
      );
    } catch {
      await OBR.notification.show("Impossibile aggiungere tutti i token.", "ERROR").catch(() => {});
    } finally {
      b.disabled = false;
    }
  });
  return b;
}
function makeOptionsBtn() {
  const b = document.createElement("button");
  b.type = "button";
  b.dataset.optionsPanel = "1";
  b.title = "Opzioni";
  b.setAttribute("aria-label", b.title);
  Object.assign(b.style, {
    width: "24px",
    height: "24px",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    border: "1px solid rgba(var(--obrt-accent-pale-rgb), .55)",
    background: "rgba(var(--obrt-accent-deep-rgb), .48)",
    color: "#fff",
    lineHeight: "1",
    borderRadius: "8px",
    cursor: "pointer",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,.08)",
    padding: "0",
  });
  const icon = document.createElement("img");
  paintIcon(icon, "options.svg");
  icon.alt = "";
  Object.assign(icon.style, {
    width: "12px",
    height: "12px",
    display: "block",
    pointerEvents: "none",
  });
  b.appendChild(icon);
  b.addEventListener("click", (event) => {
    event.stopPropagation();
    // UR-12 of the VTT (UR-D5 (a)): there one «Opzioni», the VTT's, with Take Initiative's among its entries.
    if (openHostOptions()) return;
    void openOptionsPopup();
  });
  return b;
}
// UR-12 of the VTT (UR-D5 (a)): the centre «Dati» from the tracker's "…" menu, in the two versions, through this hidden
// button.
const dataCenterMenuButton = document.createElement("button");
dataCenterMenuButton.type = "button";
dataCenterMenuButton.dataset.dataCenter = "1";
dataCenterMenuButton.style.display = "none";
dataCenterMenuButton.addEventListener("click", () => {
  void import("./dataCenterPopover.js").then(({ openDataCenter }) => openDataCenter({ section: "fonti" }))
    .catch((error) => console.warn("[tracker] Dati:", error?.message || error));
});
function makeClearInitiativeBtn() {
  const b = document.createElement("button");
  b.type = "button";
  b.dataset.clearInitiative = "1";
  b.title = "Rimuovi tutte le card dall'iniziativa";
  setIconContent(b, "delete.svg");
  Object.assign(b.style, {
    width: "24px",
    height: "24px",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    border: "1px solid rgba(248,113,113,.55)",
    background: "rgba(127,29,29,.55)",
    color: "#fff",
    fontSize: "var(--obrt-fixed-sm, 14px)",
    fontWeight: "700",
    lineHeight: "1",
    borderRadius: "8px",
    cursor: "pointer",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,.08)",
    padding: "0",
  });
  b.addEventListener("click", async (e) => {
    e.stopPropagation();
    const sceneEpoch = currentSceneEpoch();
    if (!__isCurrentSceneOperation(sceneEpoch, "clear-initiative")) return;
    b.disabled = true;
    try {
      // What "Annulla" puts back (decision D3): the turn state as it is now, and the tokens taken out below.
      const stateBeforeClear = await getSceneState();
      if (!__isCurrentSceneOperation(sceneEpoch, "clear-initiative")) return;
      const items = await OBR.scene.items.getItems(
        it => it.metadata?.[META_KEY]?.inInitiative === true
          || !!it.metadata?.[META_KEY]?.speedCheckMovement
      );
      if (!__isCurrentSceneOperation(sceneEpoch, "clear-initiative")) return;
      const ids = items.filter(it => it.metadata?.[META_KEY]?.inInitiative === true).map(it => it.id);
      const scoutHits=new Map();
      if (ids.length) {
        await OBR.scene.items.updateItems(ids, (drafts) => {
          for (const it of drafts) {
            const me = { ...(it.metadata?.[META_KEY] || {}) };
            delete me.inInitiative;
            // The mark of an earlier version of the hidden tokens (lot L16), no longer written.
            delete me.revealedInCombat;
            if (me.pcAttackState?.scoutFirstHit) {
              scoutHits.set(it.id,me.pcAttackState.scoutFirstHit);
              setScoutFirstHit(me);
            }
            it.metadata = { ...(it.metadata || {}), [META_KEY]: me };
          }
        });
      }
      if (!__isCurrentSceneOperation(sceneEpoch, "clear-initiative")) return;
      await resetTrackerState(sceneEpoch);
      if (!__isCurrentSceneOperation(sceneEpoch, "clear-initiative")) return;
      await clearSpeedCheckCombatMovement(items.map(it => it.id), { sceneEpoch });
      if (!__isCurrentSceneOperation(sceneEpoch, "clear-initiative")) return;
      await renderAll();
      const snapshot = clearedInitiativeSnapshot(stateBeforeClear, ids, scoutHits);
      if (snapshot && __isCurrentSceneOperation(sceneEpoch, "clear-initiative")) {
        showUndoToast({
          message: "Iniziativa svuotata",
          onUndo: () => __undoClearInitiative(snapshot, sceneEpoch),
        });
      }
    } catch (err) {
      console.warn("[initiative-clear] errore svuotamento:", err?.message || err);
    } finally {
      b.disabled = false;
    }
  });
  return b;
}

let __historyUndoShortcutMounted = false;
let __historyUndoShortcutInProgress = false;

function __historyUndoShortcutTargetIsEditable(target) {
  if (!(target instanceof Element)) return false;
  return !!target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])');
}

// Lair turns and Epic Actions: virtual cards, never part of an initiative tie.
function __isVirtualTrackerId(id) {
  return isLairId(id) || isEpicActionId(id);
}

// Turn keys (turnShortcutCore.js): Space or → presses "Turno successivo", ← presses "Turno precedente", so the keys
// go through the buttons' queues and revision checks. GM only, while the tracker has the keyboard focus.
let __turnShortcutMounted = false;
function __mountTurnShortcut() {
  if (__turnShortcutMounted) return;
  __turnShortcutMounted = true;
  window.addEventListener("keydown", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const direction = turnShortcutDirection({
      key: event.key,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      altKey: event.altKey,
      shiftKey: event.shiftKey,
      repeat: event.repeat,
      isComposing: event.isComposing,
      editableTarget: __historyUndoShortcutTargetIsEditable(target),
      buttonTarget: !!target?.closest?.('button, [role="button"], select, a[href], summary'),
      editing: !!(__editingInitForId || __editingHPForId || __initiativeFillMode
        || document.querySelector('[data-init-editing="1"], [data-hp-editing="1"]')),
      enabled: IS_GM,
    });
    if (!direction) return;
    event.preventDefault();
    (direction > 0 ? btnNext : btnPrev).click();
  });
}

function __mountHistoryUndoShortcut() {
  if (__historyUndoShortcutMounted) return;
  __historyUndoShortcutMounted = true;
  window.addEventListener("keydown", (event) => {
    if (!shouldHandleHistoryUndoShortcut({
      key: event.key,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      shiftKey: event.shiftKey,
      altKey: event.altKey,
      repeat: event.repeat,
      isComposing: event.isComposing,
      editableTarget: __historyUndoShortcutTargetIsEditable(event.target),
      busy: __historyUndoShortcutInProgress,
      enabled: IS_GM,
    })) return;

    const sceneEpoch = currentSceneEpoch();
    if (!__isCurrentSceneOperation(sceneEpoch, "history-undo-shortcut")) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    __historyUndoShortcutInProgress = true;
    void undoHistoryThrough(undefined, { sceneEpoch })
      .then((result) => {
        if (!__isCurrentSceneOperation(sceneEpoch, "history-undo-shortcut")) return;
        if (result?.status === "conflict") {
          console.info("[history] Ctrl+Z bloccato: lo stato della scena è cambiato.");
        } else if (result?.status === "failed" || result?.status === "rejected") {
          console.warn("[history] Ctrl+Z non applicato:", result?.result?.reason || result?.status);
        }
      })
      .catch((error) => {
        if (__isCurrentSceneOperation(sceneEpoch, "history-undo-shortcut")) {
          console.warn("[history] Ctrl+Z:", error?.message || error);
        }
      })
      .finally(() => {
        __historyUndoShortcutInProgress = false;
      });
  }, true);
}

function makeHistoryBtn() {
  const b = document.createElement("button");
  b.type = "button";
  b.dataset.history = "1";
  b.title = "Registro";
  Object.assign(b.style, {
    width: "24px",
    height: "24px",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    border: "1px solid rgba(var(--obrt-accent-pale-rgb), .62)",
    background: "rgba(var(--obrt-accent-deep-rgb), .58)",
    color: "#fff",
    fontSize: "var(--obrt-fixed-sm, 14px)",
    fontWeight: "700",
    lineHeight: "1",
    borderRadius: "8px",
    cursor: "pointer",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,.08)",
    padding: "0",
  });
  const icon = document.createElement("img");
  paintIcon(icon, "combat-log.svg");
  icon.alt = "";
  Object.assign(icon.style, {
    width: "14px",
    height: "14px",
    display: "block",
    pointerEvents: "none",
  });
  b.appendChild(icon);
  b.addEventListener("click", (e) => {
    e.stopPropagation();
    void openHistoryPopover();
  });
  return b;
}

// «Il gruppo» (docs/STUDIO_INFO_RAPIDE_PG.md, lot Q2): the party's AC, passive scores, DC and saves (party-glance.html),
// GM only. The compact menu forwards to this same button. Riposo lives in the second tab.
function makePartyGlanceBtn() {
  const b = document.createElement("button");
  b.type = "button";
  b.dataset.partyGlance = "1";
  b.setAttribute("aria-label", "Il gruppo");
  // The History button's look, beside it.
  Object.assign(b.style, {
    width: "24px",
    height: "24px",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    border: "1px solid rgba(var(--obrt-accent-pale-rgb), .62)",
    background: "rgba(var(--obrt-accent-deep-rgb), .58)",
    color: "#fff",
    borderRadius: "8px",
    cursor: "pointer",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,.08)",
    padding: "0",
  });
  const icon = document.createElement("img");
  paintIcon(icon, "party-glance.svg");
  icon.alt = "";
  Object.assign(icon.style, { width: "14px", height: "14px", display: "block", pointerEvents: "none" });
  b.appendChild(icon);
  b.title = "Il gruppo · Colpo d'occhio e Riposo\nValori sulle card · Tieni premuto o Alt+X";
  // docs/STUDIO_INFO_SULLE_CARD.md (P1): held past a quarter of a second it shows the cards' band and opens nothing.
  bindCardPeekHold(b, { delayMs: CARD_PEEK_HOLD_MS });
  b.addEventListener("click", (event) => {
    event.stopPropagation();
    if (b.__cardPeekSwallowClick) {
      b.__cardPeekSwallowClick = false;
      return;
    }
    void openPartyGlancePopover();
  });
  return b;
}

// docs/STUDIO_INFO_SULLE_CARD.md: the key values (AC, spell save DC, saves) on every card while the GM holds them up.
// Each card carries its band, hidden; a source here (a held button, the Alt key) sets data-peek on the tracker's root
// and the CSS of index.html shows the bands. No render, no write: only an attribute.
const CARD_PEEK_HOLD_MS = 250;
const __cardPeekSources = new Set();
function setCardPeekSource(source, on) {
  if (on) __cardPeekSources.add(source);
  else __cardPeekSources.delete(source);
  const visible = __cardPeekSources.size > 0;
  if (visible !== (container.dataset.peek === "true")) {
    // Preserve the first visible card when earlier rows grow. The track opts out of browser
    // scroll anchoring, and the compact strip scrolls on the other axis.
    const compact = isCompactTrackerLayout();
    const axis = compact ? "left" : "top";
    const start = trackWrap.getBoundingClientRect()[axis];
    const anchor = [...track.querySelectorAll("[data-tracker-card]")].find(card =>
      card.getBoundingClientRect()[compact ? "right" : "bottom"] > start);
    const before = anchor?.getBoundingClientRect()[axis];
    if (visible) container.dataset.peek = "true";
    else delete container.dataset.peek;
    if (anchor) {
      const shift = anchor.getBoundingClientRect()[axis] - before;
      trackWrap.scrollBy({ [axis]: shift, behavior: "instant" });
    }
    if (compact) updateCompactScrollFade();
  }
  // The switch (Alt+X, the compact menu's item) stays on: «Il gruppo» shows it in the extended view (index.html).
  if (__cardPeekSources.has("toggle")) container.dataset.peekToggle = "true";
  else delete container.dataset.peekToggle;
}
// Holding the button shows the bands (after delayMs; at once with 0); releasing it hides them. After a hold past the
// delay, the click that follows is marked to be swallowed (__cardPeekSwallowClick).
// Bound before the role is known: the buttons are only placed in the GM's tracker, and the players' cards have no band.
function bindCardPeekHold(button, { delayMs = 0 } = {}) {
  const source = Symbol("card-peek-hold");
  let timer = 0;
  const release = () => {
    clearTimeout(timer);
    timer = 0;
    if (__cardPeekSources.has(source)) {
      setCardPeekSource(source, false);
      if (delayMs > 0) button.__cardPeekSwallowClick = true;
    }
  };
  button.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    button.__cardPeekSwallowClick = false;
    try { button.setPointerCapture(event.pointerId); } catch {}
    clearTimeout(timer);
    if (delayMs > 0) timer = setTimeout(() => setCardPeekSource(source, true), delayMs);
    else setCardPeekSource(source, true);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) button.addEventListener(type, release);
  // A long press on a touch screen opens no menu.
  button.addEventListener("contextmenu", (event) => {
    if (__cardPeekSources.has(source)) event.preventDefault();
  });
  // From the keyboard, Space or Enter held down does the same, with no delay.
  button.addEventListener("keydown", (event) => {
    if ((event.key === " " || event.key === "Enter") && !event.repeat && delayMs === 0) setCardPeekSource(source, true);
  });
  button.addEventListener("keyup", (event) => {
    if (event.key === " " || event.key === "Enter") release();
  });
  button.addEventListener("blur", release);
}
// Alt+X from anywhere in the room (background.js): the switch, in both views.
let __cardPeekChannelMounted = false;
function __mountCardPeekChannel() {
  if (__cardPeekChannelMounted || !IS_GM) return;
  __cardPeekChannelMounted = true;
  OBR.broadcast.onMessage(CARD_PEEK_CHANNEL, (event) => {
    if (event?.data?.type === "toggle") setCardPeekSource("toggle", !__cardPeekSources.has("toggle"));
  });
}
// P3: the Alt key, held while the tracker has the keyboard, does the same in both views; leaving the window lets go.
let __cardPeekAltMounted = false;
function __mountCardPeekAltKey() {
  if (__cardPeekAltMounted || !IS_GM) return;
  __cardPeekAltMounted = true;
  window.addEventListener("keydown", (event) => {
    // Alt+X with the tracker's focus: Owlbear does not hear it here, so the tracker switches the bands itself.
    if (isCardPeekShortcut(event)) {
      event.preventDefault();
      setCardPeekSource("toggle", !__cardPeekSources.has("toggle"));
      return;
    }
    if (event.key !== "Alt" || event.repeat) return;
    event.preventDefault();
    setCardPeekSource("alt", true);
  });
  window.addEventListener("keyup", (event) => {
    if (event.key === "Alt") setCardPeekSource("alt", false);
  });
  window.addEventListener("blur", () => setCardPeekSource("alt", false));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) setCardPeekSource("alt", false);
  });
}

async function openPartyGlancePopover() {
  const popupId = PARTY_GLANCE_POPOVER_ID;
  if (!await beginTrackerPopoverToggle(popupId)) return;
  try {
    const anchorPosition = await trackerPanelAnchorAfterToggle(popupId);
    // The anchor goes with the URL: the panel opens a character's sheet beside itself.
    const query = new URLSearchParams({
      left: String(Math.round(Number(anchorPosition?.left) || 0)),
      top: String(Math.round(Number(anchorPosition?.top) || 0)),
      popover: popupId,
    });
    await openTrackedPopover({
      id: popupId,
      url: `/party-glance.html?${query}`,
      width: PARTY_GLANCE_WIDTH,
      height: 320,
      ...windowFit("party"),
      anchorReference: "POSITION",
      anchorPosition,
      anchorOrigin: { horizontal: "LEFT", vertical: "TOP" },
      transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
      disableClickAway: true,
      marginThreshold: 12,
      hidePaper: true,
    });
    __openTrackerPopoverId = popupId;
  } catch (err) {
    __openTrackerPopoverId = "";
    console.warn("[party-glance] popover open error:", err?.message || err);
  }
}

// The History and combat log panel, toggled by its button. participant (lot U3c of the system UX audit): a creature's
// name, from "Ultime modifiche…" on its card; the panel opens on the log filtered on it, and reopens when it is open.
async function openHistoryPopover({ participant = "" } = {}) {
  const popupId = `${ID}/history-modal`;
  if (participant && __openTrackerPopoverId === popupId) {
    await OBR.popover.close(popupId).catch(() => {});
    setOpenTrackerPopoverId();
  }
  if (!await beginTrackerPopoverToggle(popupId)) return;
  try {
    const anchorPosition = await trackerPanelAnchorAfterToggle(popupId);
    await openTrackedPopover({
      id: popupId,
      url: participant ? `/history-modal.html?participant=${encodeURIComponent(participant)}` : "/history-modal.html",
      width: 480,
      height: 640,
      ...windowFit("history"),
      anchorReference: "POSITION",
      anchorPosition,
      anchorOrigin: { horizontal: "LEFT", vertical: "TOP" },
      transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
      disableClickAway: true,
      marginThreshold: 12,
      hidePaper: true,
    });
    __openTrackerPopoverId = popupId;
  } catch (err) {
    __openTrackerPopoverId = "";
    console.warn("[history] popover open error:", err?.message || err);
  }
}

const topRow = document.createElement("div");
Object.assign(topRow.style, {
  alignSelf: "center",
  width: "100%",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "6px",
  paddingBottom: "2px",
  flexDirection: "column",
  flexWrap: "nowrap",
});

const viewOptionsRow = document.createElement("div");
Object.assign(viewOptionsRow.style, {
  width: "calc(100% - 32px)",
  maxWidth: "430px",
  minHeight: "40px",
  boxSizing: "border-box",
  display: "none",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "4px",
  padding: "4px",
  border: "1px solid rgba(var(--obrt-neutral-rgb, 148, 163, 184), .2)",
  borderRadius: "13px",
  background: "rgba(var(--obrt-ground-rgb, 8, 12, 21), .46)",
  boxShadow: "inset 0 1px 0 rgba(255,255,255,.04)",
});

const sceneOptionsGroup = document.createElement("div");
Object.assign(sceneOptionsGroup.style, {
  display: "inline-flex",
  alignItems: "center",
  gap: "2px",
});
const toolOptionsGroup = document.createElement("div");
Object.assign(toolOptionsGroup.style, {
  display: "inline-flex",
  alignItems: "center",
  gap: "2px",
  paddingLeft: "5px",
  borderLeft: "1px solid rgba(var(--obrt-neutral-rgb, 148, 163, 184), .2)",
});
function makeToolbarSection(title, content) {
  return buildToolbarSection(title, content);
}

function decorateToolbarControl(control, label) {
  return decorateToolbarControlView(control, label);
}

const encounterToolbar = makeToolbarSection("Incontro", sceneOptionsGroup);
const trackersToolbar = makeToolbarSection("Tracker", toolOptionsGroup);
viewOptionsRow.append(encounterToolbar.section, trackersToolbar.section);
topRow.append(roundPill, viewOptionsRow);

// Toggle dello zoom automatico. Il default resta attivo per compatibilità
// con le scene che non hanno ancora salvato questa preferenza.
const zoomToggleWrap = document.createElement("label");
Object.assign(zoomToggleWrap.style, {
  position: "relative",
  width: "100%",
  minHeight: "24px",
  display: "flex",
  alignItems: "center",
  justifyContent: "flex-start",
  gap: "6px",
  padding: "0 7px",
  boxSizing: "border-box",
  background: "transparent",
  border: "1px solid rgba(var(--obrt-neutral-rgb, 148, 163, 184), .24)",
  borderRadius: "7px",
  userSelect: "none",
  cursor: "pointer",
});

const zoomChk = document.createElement("input");
zoomChk.type = "checkbox";
zoomChk.checked = true;
Object.assign(zoomChk.style, {
  position: "static",
  width: "13px",
  height: "13px",
  margin: "0",
  opacity: "1",
  pointerEvents: "auto",
  accentColor: "rgb(var(--obrt-accent-light-rgb))",
});
zoomChk.title = "Centra automaticamente la scena sul token attivo";

const zoomLbl = document.createElement("span");
// UR-2 of the VTT: «Centra il token» of the glossary, in the room of «Focus token»; the whole in the title.
zoomLbl.textContent = "Centra";
zoomLbl.title = "Centra il token: la scena segue il token attivo";
Object.assign(zoomLbl.style, {
  minWidth: "0",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  fontSize: "var(--obrt-type-caption, 10px)",
  fontWeight: "600",
  lineHeight: "1",
  color: "rgba(255,255,255,.88)",
  pointerEvents: "none",
});

function setCompactToggleVisual(wrap, active) {
  setToolbarToggleVisual(wrap, active, {
    compact: isCompactTrackerLayout(),
  });
}

function makeToggleDot() {
  const dot = document.createElement("span");
  dot.dataset.toggleDot = "1";
  dot.setAttribute("aria-hidden", "true");
  Object.assign(dot.style, {
    display: "inline-block",
    width: "6px",
    height: "6px",
    borderRadius: "50%",
    border: "1px solid transparent",
    flex: "0 0 auto",
    boxSizing: "border-box",
    pointerEvents: "none",
  });
  return dot;
}
const zoomToggleDot = makeToggleDot();

zoomToggleWrap.append(zoomChk, zoomToggleDot, zoomLbl);
zoomToggleWrap.title = zoomChk.title;
zoomToggleWrap.setAttribute("aria-label", zoomChk.title);
setCompactToggleVisual(zoomToggleWrap, zoomChk.checked);
sceneOptionsGroup.appendChild(zoomToggleWrap);

function makeGlobalPanelButton(title, iconPath, invert = false) {
  return buildGlobalPanelButton(title, iconPath, {
    invert,
    baseUrl: import.meta.env.BASE_URL || "/",
  });
}

const globalPanelsWrap = document.createElement("div");
Object.assign(globalPanelsWrap.style, {
  display: "none",
  alignItems: "center",
  gap: "2px",
});
const globalEffectsButton = makeGlobalPanelButton("Condizioni", "conditions-panel.svg");
const globalSpellsButton = makeGlobalPanelButton("Incantesimi", "spells-panel.svg");
const globalQuickHPButton = makeGlobalPanelButton("Effetti", "quick-damage.svg");
globalQuickHPButton.querySelector("[data-toolbar-caption='1']").textContent = "Effetti";
const EFFECTS_POPUP_ID = `${ID}/effects-modal`;
const SPELLS_POPUP_ID = `${ID}/spells-modal`;
const QUICK_HP_POPUP_ID = `${ID}/quick-hp-modal`;
const OPTIONS_POPUP_ID = `${ID}/options-modal`;
const optionsPanelButton = makeOptionsBtn();
globalEffectsButton.setAttribute("aria-pressed", "false");
globalSpellsButton.setAttribute("aria-pressed", "false");
globalQuickHPButton.setAttribute("aria-pressed", "false");
optionsPanelButton.setAttribute("aria-pressed", "false");
const trackedMoveButton = makeGlobalPanelButton("Movimento", "speed-panel.svg");
trackedMoveButton.querySelector("[data-toolbar-caption='1']").textContent = "Movimento";
trackedMoveButton.setAttribute("aria-pressed", "false");
let trackedMoveActive = false;

function setTrackedMoveButtonActive(active, { commit = true } = {}) {
  trackedMoveActive = !!active;
  if (commit) setSpeedCheckEnabled(trackedMoveActive);
  trackedMoveButton.setAttribute("aria-pressed", active ? "true" : "false");
  trackedMoveButton.style.background = active
    ? "linear-gradient(180deg, rgba(var(--obrt-accent-rgb), .88), rgba(var(--obrt-accent-deep-rgb), .72))"
    : "rgba(255,255,255,.04)";
  trackedMoveButton.style.borderColor = active
    ? "rgba(var(--obrt-accent-pale-rgb), .8)"
    : "rgba(255,255,255,.10)";
  trackedMoveButton.style.boxShadow = active
    ? "inset 0 1px 0 rgba(255,255,255,.2), 0 5px 14px rgba(var(--obrt-accent-deep-rgb), .26)"
    : "none";
}

subscribeSpeedCheckEnabled((active) => {
  setTrackedMoveButtonActive(active, { commit: false });
});

trackedMoveButton.addEventListener("click", () => {
  setTrackedMoveButtonActive(!trackedMoveActive);
});
globalEffectsButton.addEventListener("click", () => void openGlobalEffectsPopup());
globalSpellsButton.addEventListener("click", () => void openGlobalSpellsPopup());
globalQuickHPButton.addEventListener("click", () => void openGlobalQuickHPPopup());
globalPanelsWrap.append(globalEffectsButton, globalSpellsButton, globalQuickHPButton);
toolOptionsGroup.append(globalPanelsWrap, trackedMoveButton);

function ensureGlobalPanelControls() {
  if (!globalPanelsWrap.isConnected || globalPanelsWrap.parentElement !== toolOptionsGroup) {
    toolOptionsGroup.append(globalPanelsWrap, trackedMoveButton);
  } else if (!trackedMoveButton.isConnected || trackedMoveButton.parentElement !== toolOptionsGroup) {
    toolOptionsGroup.append(trackedMoveButton);
  }
  const controls = [
    [globalEffectsButton, "Condizioni", "conditions-panel.svg"],
    [globalSpellsButton, "Incantesimi", "spells-panel.svg"],
    [globalQuickHPButton, "Effetti", "quick-damage.svg"],
    [trackedMoveButton, "Movimento", "speed-panel.svg"],
  ];
  for (const [control, label, iconPath] of controls) {
    if (!globalPanelsWrap.contains(control) && control !== trackedMoveButton) {
      globalPanelsWrap.append(control);
    }
    if (!control.querySelector("img")) {
      const icon = document.createElement("img");
      icon.alt = "";
      control.prepend(icon);
    }
    const icon = control.querySelector("img");
    paintIcon(icon, iconPath);
    icon.alt = "";
    icon.style.display = "block";
    icon.style.pointerEvents = "none";
    let caption = control.querySelector("[data-toolbar-caption='1']");
    if (!caption) {
      decorateToolbarControl(control, label);
      caption = control.querySelector("[data-toolbar-caption='1']");
    }
    if (caption) caption.textContent = label;
  }
}

const movementReadout = document.createElement("div");
// Same frame as the tools row above it (initiativeToolbar.js): full width, so its edges line up with the buttons.
Object.assign(movementReadout.style, {
  width: "100%",
  maxWidth: "none",
  boxSizing: "border-box",
  display: "none",
  flexDirection: "column",
  gap: "5px",
  padding: "6px 8px",
  border: "1px solid rgba(var(--obrt-neutral-rgb, 148, 163, 184), .22)",
  borderRadius: "14px",
  background: "linear-gradient(180deg, rgba(var(--obrt-surface-rgb, 16, 21, 31), .78), rgba(var(--obrt-ground-rgb, 7, 11, 18), .72))",
  boxShadow: "inset 0 1px 0 rgba(255,255,255,.05)",
  color: "#fff",
  userSelect: "none",
  cursor: "default",
});
const movementReadoutLine = document.createElement("div");
Object.assign(movementReadoutLine.style, {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "5px",
  fontSize: "var(--obrt-type-caption, 10px)",
});
// The name, on the first row with the metres (layout X): it gives way before them, with an ellipsis. The panel's texts
// are one step smaller than before, never below 10px.
const movementReadoutValue = document.createElement("strong");
Object.assign(movementReadoutValue.style, {
  // It takes the row's free space and gives way first (28/11): the mode and the metres stay together on the right, whole.
  flex: "1 1 auto",
  minWidth: "0",
  overflow: "hidden",
  fontSize: "var(--obrt-type-body, 12px)",
  lineHeight: "1.15",
  fontWeight: "700",
  fontVariantNumeric: "tabular-nums",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
});
const movementModeTrigger = document.createElement("button");
movementModeTrigger.type = "button";
movementModeTrigger.setAttribute("aria-label", "Scegli modalità di movimento");
movementModeTrigger.setAttribute("aria-haspopup", "listbox");
movementModeTrigger.setAttribute("aria-expanded", "false");
Object.assign(movementModeTrigger.style, {
  display: "none",
  position: "absolute",
  inset: "0",
  width: "100%",
  height: "100%",
  margin: "0",
  padding: "0",
  border: "0",
  outline: "none",
  background: "transparent",
  color: "inherit",
  cursor: "pointer",
  zIndex: "2",
});
const movementModeCaret = document.createElement("span");
movementModeCaret.className = "obrt-select-caret";
Object.assign(movementModeCaret.style, {
  position: "absolute",
  right: "5px",
  top: "50%",
  width: "9px",
  height: "6px",
  backgroundSize: "9px 6px",
  transform: "translateY(-50%)",
  pointerEvents: "none",
});
movementModeTrigger.appendChild(movementModeCaret);
const movementModeMenu = document.createElement("div");
movementModeMenu.setAttribute("role", "listbox");
movementModeMenu.setAttribute("aria-label", "Modalità di movimento");
// It opens under the mode, wider than the tile, so "Camminare · 10,5 m" fits on one line.
Object.assign(movementModeMenu.style, {
  display: "none",
  position: "absolute",
  top: "calc(100% + 4px)",
  left: "0",
  right: "auto",
  minWidth: "170px",
  zIndex: "30",
  overflow: "hidden",
  padding: "4px",
  border: "1px solid rgba(var(--obrt-neutral-rgb, 148, 163, 184), .34)",
  borderRadius: "8px",
  background: "var(--obrt-select-bg, rgb(var(--obrt-surface-rgb, 15, 23, 42)))",
  boxShadow: "0 10px 24px rgba(0,0,0,.42)",
});
const movementReadoutMeta = document.createElement("span");
Object.assign(movementReadoutMeta.style, {
  flex: "0 0 auto",
  // The numbers at the right edge, the mode just before them.
  marginLeft: "auto",
  color: "rgba(255,255,255,.72)",
  fontVariantNumeric: "tabular-nums",
  whiteSpace: "nowrap",
});
const movementReadoutMeters = document.createElement("span");
Object.assign(movementReadoutMeters.style, {
  color: "#fff",
  fontSize: "var(--obrt-type-secondary, 11px)",
  fontWeight: "700",
});
const movementReadoutCells = document.createElement("span");
const movementReadoutTrack = document.createElement("div");
Object.assign(movementReadoutTrack.style, {
  height: "4px",
  overflow: "hidden",
  borderRadius: "999px",
  background: "rgba(0,0,0,.38)",
});
const movementReadoutBar = document.createElement("div");
Object.assign(movementReadoutBar.style, {
  width: "0%",
  height: "100%",
  borderRadius: "inherit",
  background: "#3b82f6",
  transition: "width 80ms linear, background-color var(--obrt-motion-fast, 120ms) ease",
});
movementReadoutTrack.appendChild(movementReadoutBar);
const movementCompactLimitControl = document.createElement("label");
movementCompactLimitControl.title = "Limita movimento";
Object.assign(movementCompactLimitControl.style, {
  display: "none",
  flex: "0 0 auto",
  alignItems: "center",
  justifyContent: "center",
  width: "16px",
  height: "16px",
  cursor: "pointer",
});
const movementCompactLimitCheckbox = document.createElement("input");
movementCompactLimitCheckbox.type = "checkbox";
movementCompactLimitCheckbox.setAttribute("aria-label", "Limita movimento alla disponibilità del turno");
Object.assign(movementCompactLimitCheckbox.style, {
  width: "13px",
  height: "13px",
  margin: "0",
  accentColor: "rgb(var(--obrt-accent-mid-rgb))",
  cursor: "pointer",
});
movementCompactLimitControl.appendChild(movementCompactLimitCheckbox);
// The mode and its speed beside the name. A tile with the menu when the GM can choose among several modes, plain text
// otherwise (syncMovementModeSelect); the base speed and the conditions are in the tooltip.
const movementModeChip = document.createElement("span");
// On the first row beside the metres, at the right (28/11): as wide as its word, 22px tall as a menu.
Object.assign(movementModeChip.style, {
  position: "relative",
  flex: "0 0 auto",
  minWidth: "0",
  height: "22px",
  display: "inline-flex",
  alignItems: "center",
  boxSizing: "border-box",
  padding: "0",
  border: "1px solid transparent",
  borderRadius: "8px",
  background: "transparent",
  color: "rgba(var(--obrt-neutral-light-rgb, 203, 213, 225), .88)",
  fontSize: "var(--obrt-type-caption, 10px)",
  fontWeight: "600",
  whiteSpace: "nowrap",
});
const movementModeLabel = document.createElement("span");
Object.assign(movementModeLabel.style, {
  minWidth: "0",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
});
movementModeChip.append(movementModeLabel, movementModeTrigger, movementModeMenu);
// The mode menu's frame: its border shows the focus and the open menu.
const movementSpeedCell = movementModeChip;

// Limita movimento holds for the whole session, not for one turn: an icon toggle at the end of the summary line, as
// on the compact tab. Blue while on, like Focus token in the tools row. GM only (syncMovementControlsAccess).
const movementLimitControl = document.createElement("label");
movementLimitControl.title = "Limita movimento: chi va oltre il residuo torna indietro";
Object.assign(movementLimitControl.style, {
  position: "relative",
  flex: "0 0 26px",
  width: "26px",
  height: "26px",
  display: "none",
  alignItems: "center",
  justifyContent: "center",
  boxSizing: "border-box",
  border: "1px solid rgba(var(--obrt-neutral-rgb, 148, 163, 184), .24)",
  borderRadius: "8px",
  color: "#fff",
  cursor: "pointer",
});
// The checkbox stays (keyboard, screen reader, the change listener), invisible over the whole tile.
const movementLimitCheckbox = document.createElement("input");
movementLimitCheckbox.type = "checkbox";
movementLimitCheckbox.setAttribute("aria-label", "Limita movimento alla disponibilit\u00e0 del turno");
Object.assign(movementLimitCheckbox.style, {
  position: "absolute",
  inset: "0",
  width: "100%",
  height: "100%",
  margin: "0",
  opacity: "0",
  cursor: "pointer",
});
const movementLimitIcon = document.createElement("span");
movementLimitIcon.setAttribute("aria-hidden", "true");
Object.assign(movementLimitIcon.style, {
  display: "inline-flex",
  pointerEvents: "none",
});
movementLimitIcon.innerHTML = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="10" height="7.5" rx="1.6"/><path d="M5.2 7V5.2a2.8 2.8 0 0 1 5.6 0V7"/></svg>';
movementLimitControl.append(movementLimitCheckbox, movementLimitIcon);
setToolbarToggleVisual(movementLimitControl, false);
movementLimitCheckbox.addEventListener("focus", () => {
  if (movementLimitCheckbox.matches(":focus-visible")) {
    movementLimitControl.style.outline = "2px solid rgba(var(--obrt-accent-pale-rgb), .75)";
  }
});
movementLimitCheckbox.addEventListener("blur", () => {
  movementLimitControl.style.outline = "";
});

// Layout X of the movement panel (18/11), one row shorter since 28/11: the name, the mode and the metres on the first
// row; Scatto, Bonus, the lock and the reset on the second (the GM's); the bar last. The second row's controls are 26px
// tall, the mode's menu 22px. For the players the mode is plain text beside the name, and the second row is not there.
const movementReadoutHead = document.createElement("div");
Object.assign(movementReadoutHead.style, {
  display: "flex",
  alignItems: "center",
  gap: "6px",
  minWidth: "0",
  // The squares after the metres ("· 3/10") at the panel's 10px; the name and the metres set their own.
  fontSize: "var(--obrt-type-caption, 10px)",
});
movementReadoutHead.append(movementReadoutValue, movementModeChip, movementReadoutMeta);
movementReadoutLine.append(movementCompactLimitControl);
// The second row: the allowance (Scatto, Bonus), the lock and the reset. Always open for the GM, with no click to show
// it; the players never see it (syncMovementControlsAccess).
const movementDetails = document.createElement("div");
Object.assign(movementDetails.style, {
  display: "none",
  alignItems: "center",
  gap: "5px",
});
const movementDashStepper = makeMovementStepper(
  "Scatto ×0",
  () => adjustSpeedCheckDash(-1),
  () => adjustSpeedCheckDash(1),
  { decreaseLabel: "Uno scatto in meno", increaseLabel: "Uno scatto in più" },
);
const movementBonusStepper = makeMovementStepper(
  "Bonus 0 m",
  () => adjustSpeedCheckBonus(-1.5),
  () => adjustSpeedCheckBonus(1.5),
  { decreaseLabel: "Bonus −1,5 m", increaseLabel: "Bonus +1,5 m" },
);
for (const stepper of [movementDashStepper, movementBonusStepper]) {
  stepper.wrap.style.flex = "1 1 0";
  stepper.wrap.style.minWidth = "0";
  // One step smaller, as the rest of the panel; the − + buttons keep their size. The tile is 26px tall (2px of padding
  // and 1px of border around the 20px buttons), with the radius of the lock and the reset.
  stepper.value.style.fontSize = "var(--obrt-type-caption, 10px)";
  stepper.wrap.style.borderRadius = "8px";
}
// It also moves the token back to where the turn started: the same ↺ as Reset round, beside the lock after Bonus.
const movementResetButton = document.createElement("button");
movementResetButton.type = "button";
setIconContent(movementResetButton, "reset.svg");
movementResetButton.title = "Azzera movimento: il token torna alla casella d'inizio turno";
movementResetButton.setAttribute("aria-label", "Azzera movimento");
Object.assign(movementResetButton.style, {
  flex: "0 0 26px",
  width: "26px",
  height: "26px",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "0",
  boxSizing: "border-box",
  border: "1px solid rgba(var(--obrt-neutral-rgb, 148, 163, 184), .28)",
  borderRadius: "8px",
  background: "rgba(var(--obrt-ground-rgb, 8, 12, 21), .72)",
  boxShadow: "inset 0 1px 0 rgba(255,255,255,.05)",
  color: "#fff",
  font: "inherit",
  fontSize: "var(--obrt-type-card-title, 14px)",
  fontWeight: "700",
  lineHeight: "1",
  cursor: "pointer",
});
movementDetails.append(movementDashStepper.wrap, movementBonusStepper.wrap, movementLimitControl, movementResetButton);
movementReadout.append(movementReadoutHead, movementReadoutLine, movementDetails, movementReadoutTrack);
topRow.appendChild(movementReadout);

// The controls act on the movement state, which lives in the GM's tracker: the players get the summary alone. The
// compact layout never shows this readout (its tab is compact-round-tab.html).
function syncMovementControlsAccess() {
  movementDetails.style.display = IS_GM && !isCompactTrackerLayout() ? "flex" : "none";
  movementLimitControl.style.display = IS_GM ? "inline-flex" : "none";
  movementResetButton.style.display = IS_GM && !isCompactTrackerLayout() ? "inline-flex" : "none";
}

// The expanded tracker writes the metres in bold and the squares beside them; the compact text stays as it was.
function renderMovementReadoutMeta(snapshot) {
  if (!snapshot || isCompactTrackerLayout()) {
    movementReadoutMeta.textContent = movementReadoutSummary(snapshot, isCompactTrackerLayout());
    return;
  }
  const parts = classicSpeedReadoutParts(snapshot);
  movementReadoutMeters.textContent = parts.meters;
  movementReadoutCells.textContent = " · " + parts.cells;
  movementReadoutMeta.replaceChildren(movementReadoutMeters, movementReadoutCells);
}

movementResetButton.addEventListener("click", (event) => {
  event.stopPropagation();
  resetSpeedCheckMovement();
});
movementLimitControl.addEventListener("click", (event) => event.stopPropagation());
movementLimitCheckbox.addEventListener("change", () => {
  setToolbarToggleVisual(movementLimitControl, movementLimitCheckbox.checked);
  setSpeedCheckMovementLimit(movementLimitCheckbox.checked);
});
movementCompactLimitControl.addEventListener("click", (event) => event.stopPropagation());
movementCompactLimitCheckbox.addEventListener("change", () => {
  setSpeedCheckMovementLimit(movementCompactLimitCheckbox.checked);
});
let movementModeMenuOpen = false;
// The mode's resting border: the tile's when it opens the menu, none when it is plain text.
function movementModeRestingBorder() {
  return movementModeTrigger.style.display === "none" ? "transparent" : "rgba(var(--obrt-neutral-rgb, 148, 163, 184), .24)";
}
function setMovementModeMenuOpen(open, focusOption = false) {
  movementModeMenuOpen = open === true && movementModeMenu.childElementCount > 0;
  movementModeMenu.style.display = movementModeMenuOpen ? "block" : "none";
  // In the middle of the first row (28/11): it opens towards the side of the panel with room for it.
  if (movementModeMenuOpen) {
    const chip = movementModeChip.getBoundingClientRect();
    const panel = movementReadout.getBoundingClientRect();
    const toRight = chip.left + movementModeMenu.offsetWidth <= panel.right;
    Object.assign(movementModeMenu.style, toRight ? { left: "0", right: "auto" } : { left: "auto", right: "0" });
  }
  movementModeTrigger.setAttribute("aria-expanded", movementModeMenuOpen ? "true" : "false");
  if (movementSpeedCell) {
    movementSpeedCell.style.borderColor = movementModeMenuOpen
      ? "rgba(var(--obrt-accent-light-rgb), .75)"
      : movementModeRestingBorder();
  }
  if (movementModeMenuOpen && focusOption) {
    const selected = movementModeMenu.querySelector("[aria-selected='true']");
    (selected || movementModeMenu.querySelector("[role='option']"))?.focus();
  }
}
movementModeTrigger.addEventListener("click", (event) => {
  event.stopPropagation();
  setMovementModeMenuOpen(!movementModeMenuOpen);
});
movementModeTrigger.addEventListener("keydown", (event) => {
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  event.preventDefault();
  event.stopPropagation();
  setMovementModeMenuOpen(true, true);
});
movementModeTrigger.addEventListener("focus", () => {
  if (movementSpeedCell) movementSpeedCell.style.borderColor = "rgba(var(--obrt-accent-light-rgb), .75)";
});
movementModeTrigger.addEventListener("blur", () => {
  if (!movementModeMenuOpen && movementSpeedCell) {
    movementSpeedCell.style.borderColor = movementModeRestingBorder();
  }
});
movementModeMenu.addEventListener("click", (event) => event.stopPropagation());
movementModeMenu.addEventListener("keydown", (event) => {
  const options = Array.from(movementModeMenu.querySelectorAll("[role='option']"));
  const currentIndex = options.indexOf(document.activeElement);
  if (event.key === "Escape") {
    event.preventDefault();
    setMovementModeMenuOpen(false);
    movementModeTrigger.focus();
    return;
  }
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  event.preventDefault();
  const offset = event.key === "ArrowDown" ? 1 : -1;
  const nextIndex = (Math.max(0, currentIndex) + offset + options.length) % options.length;
  options[nextIndex]?.focus();
});
document.addEventListener("click", (event) => {
  if (movementModeMenuOpen && !movementSpeedCell?.contains(event.target)) {
    setMovementModeMenuOpen(false);
  }
});
// MN-3: also a press outside the tracker's window, another menu opening, Escape before the tracker's keys.
registerInPageMenu({
  isOpen: () => movementModeMenuOpen,
  close: (options) => {
    setMovementModeMenuOpen(false);
    if (options?.focus) movementModeTrigger.focus();
  },
  inside: () => [movementSpeedCell, movementModeTrigger, movementModeMenu],
});

let latestMovementSnapshot = null;
let movementReadoutVisible = false;

function syncMovementModeSelect(snapshot) {
  const modes = Array.isArray(snapshot?.movementModes) ? snapshot.movementModes : [];
  // Only the GM's tracker holds the movement state a mode change acts on: for the players the mode is text alone.
  const selectable = IS_GM && modes.length > 1;
  movementModeTrigger.style.display = selectable ? "block" : "none";
  if (!selectable) setMovementModeMenuOpen(false);
  if (movementSpeedCell) {
    const focused = movementModeMenuOpen || document.activeElement === movementModeTrigger;
    Object.assign(movementSpeedCell.style, {
      cursor: selectable ? "pointer" : "default",
      padding: selectable ? "0 18px 0 6px" : "0",
      // As plain text (the players, or a single mode) it has no frame.
      borderWidth: selectable ? "1px" : "0",
      // A control's height only with the menu; as text it is a word beside the name.
      height: selectable ? "22px" : "auto",
      background: selectable ? "rgba(255,255,255,.05)" : "transparent",
      borderColor: selectable && focused ? "rgba(var(--obrt-accent-light-rgb), .75)" : movementModeRestingBorder(),
    });
  }
  if (!selectable) return;
  const signature = modes
    .map((mode) => `${mode.id}:${mode.speedMeters}:${mode.blocked}`)
    .join("|");
  if (movementModeMenu.dataset.signature !== signature) {
    movementModeMenu.dataset.signature = signature;
    movementModeMenu.replaceChildren(...modes.map((mode) => {
      const option = document.createElement("button");
      option.type = "button";
      option.setAttribute("role", "option");
      option.dataset.mode = mode.id;
      option.textContent = `${mode.label} · ${movementNumber(mode.speedMeters)} m`;
      Object.assign(option.style, {
        width: "100%",
        minHeight: "28px",
        display: "block",
        padding: "5px 7px",
        border: "0",
        borderRadius: "5px",
        background: "transparent",
        color: "#fff",
        fontSize: "var(--obrt-type-secondary, 11px)",
        fontWeight: "700",
        textAlign: "left",
        cursor: "pointer",
      });
      option.addEventListener("click", (event) => {
        event.stopPropagation();
        setMovementModeMenuOpen(false);
        setSpeedCheckMovementMode(mode.id);
        movementModeTrigger.focus();
      });
      return option;
    }));
  }
  for (const option of movementModeMenu.querySelectorAll("[role='option']")) {
    const selected = option.dataset.mode === snapshot.activeMode;
    option.setAttribute("aria-selected", selected ? "true" : "false");
    option.style.background = selected ? "rgba(var(--obrt-accent-rgb), .42)" : "transparent";
  }
  movementModeTrigger.title = `Modalità attiva: ${snapshot.activeModeLabel}`;
}

// How long the readout keeps the last numbers while the next turn resolves: the GM reads the token in a few ms, the
// players wait for the GM's broadcast. Past it the turn is taken as having nothing to show, and the readout closes.
const MOVEMENT_READOUT_RESOLVE_MS = 2000;
let movementReadoutResolveTimer = 0;

subscribeSpeedCheckState((snapshot) => {
  const previousSnapshot = latestMovementSnapshot;
  latestMovementSnapshot = snapshot;
  queueMicrotask(() => updateActiveCardMovementIndicator(snapshot));
  // Open while the next turn resolves (one or more snapshots with the turn alone), so the readout does not close and
  // reopen at each turn change and the list below does not jump.
  movementReadoutVisible = shouldKeepSpeedReadoutOpen(snapshot, previousSnapshot, movementReadoutVisible);
  movementReadout.style.display = movementReadoutVisible && !isCompactTrackerLayout()
    ? "flex"
    : "none";
  clearTimeout(movementReadoutResolveTimer);
  if (movementReadoutVisible && !snapshot.available) {
    movementReadoutResolveTimer = setTimeout(() => {
      if (latestMovementSnapshot !== snapshot) return;
      movementReadoutVisible = false;
      movementReadout.style.display = "none";
    }, MOVEMENT_READOUT_RESOLVE_MS);
  }
  if (!snapshot.available) return;
  movementReadoutValue.textContent = snapshot.name || "Movimento";
  renderMovementReadoutMeta(snapshot);
  syncMovementModeSelect(snapshot);
  // What the line leaves out (the remainder, the word "caselle", the base speed, the conditions) is in the tooltip
  // of the summary line and of the bar, not of the whole box: the controls below keep their own.
  const movementSummaryTitle = snapshot.name + ": " + movementNumber(snapshot.totalMeters) + " m totali nel turno ("
    + movementNumber(snapshot.totalCells) + "/" + movementNumber(snapshot.allowanceCells) + " caselle); "
    + movementNumber(snapshot.remainingMeters) + " m al limite disponibile"
    + "; modalità " + snapshot.activeModeLabel + " " + movementNumber(snapshot.speedMeters) + " m"
    + (snapshot.modeBaseSpeedMeters !== snapshot.speedMeters
      ? " (base " + movementNumber(snapshot.modeBaseSpeedMeters) + " m)"
      : "")
    + (snapshot.conditionSummary ? "; " + snapshot.conditionSummary : "");
  movementReadoutHead.title = movementSummaryTitle;
  movementReadoutTrack.title = movementSummaryTitle;

  // The mode's word alone: its speed is the "/ 9 m" beside it, and the menu and the tooltip have it (28/11).
  movementModeLabel.textContent = snapshot.activeModeLabel;

  movementDashStepper.value.textContent = "Scatto ×" + snapshot.dashCount;
  movementBonusStepper.value.textContent = "Bonus " + movementNumber(snapshot.bonusMeters) + " m";
  movementLimitCheckbox.checked = snapshot.movementLimited === true;
  setToolbarToggleVisual(movementLimitControl, movementLimitCheckbox.checked);
  movementCompactLimitCheckbox.checked = snapshot.movementLimited === true;
  const percent = Math.max(0, Math.min(100, snapshot.progress * 100));
  movementReadoutBar.style.width = percent + "%";
  movementReadoutBar.style.background = snapshot.blocked || percent >= 99.9 ? "#ef4444" : percent >= 75 ? "#f59e0b" : "#3b82f6";
});

// wrapper della lista — l’UNICO che scrolla
const trackWrap = document.createElement("div");
trackWrap.style.flex = "1 1 auto";        // ← occupa tutto lo spazio rimanente
trackWrap.style.minHeight = "0";          // ← fondamentale in flex
trackWrap.style.overflow = "auto";        // ← unica scrollbar
trackWrap.style.overscrollBehavior = "contain";
trackWrap.style.overflowAnchor = "none";
trackWrap.style.padding = "0";
trackWrap.style.boxSizing = "border-box";
trackWrap.style.position = "relative";

// (rimuovi i vecchi limiti! niente maxHeight/minHeight qui)
// trackWrap.style.maxHeight = "575px";  // ← ELIMINATO
// trackWrap.style.minHeight = "120px";  // ← ELIMINATO

const track = document.createElement("div");
track.style.display = "flex";
track.style.position = "relative";
track.style.flexDirection = "column";
track.style.alignItems = "center";
track.style.gap = "6px";
track.style.paddingTop = "8px";
track.style.paddingBottom = "8px";
trackWrap.appendChild(track);
// Lot M5 of the animations study: the HP bars slide to their new width (src/hpBarSlide.js; only the drawing).
installHPBarSlide(track);
// GG-19 of the VTT: the tracker follows its window's size there (src/platform/vtt/trackerFit.js); nothing on Owlbear.
fitTrackerPage({ list: trackWrap, track, round: roundPill });
// Lot U11 (UX-08): the GM's empty tracker says so and offers "Aggiungi attori", the header's "+" (in the compact
// layout, the "…" menu's). Players see nothing. Beside the track, not in it: the card renders replace the track's nodes.
const trackerEmptyNotice = document.createElement("div");
trackerEmptyNotice.dataset.trackerEmptyNotice = "1";
Object.assign(trackerEmptyNotice.style, {
  display: "none",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  padding: "16px 12px",
  boxSizing: "border-box",
  color: "rgba(var(--obrt-neutral-pale-rgb, 226, 232, 240), .78)",
  fontSize: "var(--obrt-type-body, 12px)",
  fontWeight: "600",
  textAlign: "center",
  whiteSpace: "nowrap",
});
const trackerEmptyText = document.createElement("span");
trackerEmptyText.textContent = "Nessuna creatura in iniziativa";
const trackerEmptyAddButton = document.createElement("button");
trackerEmptyAddButton.type = "button";
trackerEmptyAddButton.textContent = "+ Aggiungi attori";
trackerEmptyAddButton.title = "Aggiungi tutti i token della scena all'iniziativa";
Object.assign(trackerEmptyAddButton.style, {
  height: "28px",
  padding: "0 12px",
  border: "1px solid rgba(74,222,128,.68)",
  borderRadius: "10px",
  background: "rgba(21,128,61,.62)",
  boxShadow: "inset 0 1px 0 rgba(255,255,255,.08)",
  color: "#fff",
  fontFamily: "inherit",
  fontSize: "var(--obrt-type-body, 12px)",
  fontWeight: "700",
  cursor: "pointer",
});
trackerEmptyAddButton.addEventListener("click", (event) => {
  event.stopPropagation();
  roundPill.querySelector('[data-add-all-initiative="1"]')?.click();
});
trackerEmptyNotice.append(trackerEmptyText, trackerEmptyAddButton);
trackWrap.appendChild(trackerEmptyNotice);
// The compact strip's room for it when no card is drawn (resizeCompactTrackerPopover).
const COMPACT_EMPTY_NOTICE_WIDTH = 120;
function __syncTrackerEmptyNotice(empty) {
  const compact = isCompactTrackerLayout();
  // Extended: under the header, in the list's flow. Compact: centred over the empty strip.
  Object.assign(trackerEmptyNotice.style, compact
    ? { position: "absolute", inset: "0", padding: "0 8px", fontSize: "var(--obrt-type-secondary, 11px)" }
    : { position: "static", inset: "", padding: "16px 12px", fontSize: "var(--obrt-type-body, 12px)" });
  trackerEmptyNotice.style.display = IS_GM && empty ? "flex" : "none";
}
// A full render waits while a card is being renamed (it would destroy the input): it runs once the rename closes.
// Registered here, after track exists: earlier in mountInitiativeList it is still in its temporal dead zone.
track.addEventListener(TRACKER_RENAME_FINISHED_EVENT, () => __scheduleEditorDirtyFlush());

function updateActiveCardMovementIndicator() {
  track.querySelector('[data-speed-card-indicator="1"]')?.remove();
}

// === Drag & Drop per pareggi d'iniziativa (delegato sul track) ===
if (!track.__dndMounted) {
  track.__dndMounted = true;

track.addEventListener("dragstart", (ev) => {
  const card = ev.target.closest('[data-item-id]');
  if (!card) return;
  if (card.dataset.isEpic === "1") { ev.preventDefault(); return; }

  const init = card.dataset.initiative || "";
  // Only real ties: Lair turns and Epic Actions share the initiative of the creature they follow (tieReorderCore.js).
  // At the Lair's initiative an Epic Boss is pinned at the head of the tie: no partner to swap with.
  const peers = Array.from(track.querySelectorAll(`[data-tracker-card="1"][data-initiative="${init}"]`))
    .filter((peer) => !__isVirtualTrackerId(peer.dataset.itemId))
    .filter((peer) => !(peer.dataset.isEpic === "1" && Number(init) === LAIR_INITIATIVE));
  if (peers.length < 2) { ev.preventDefault(); return; } // drag solo se ci sono pari

  __draggingId   = card.dataset.itemId;
  __draggingInit = Number(init) || 0;
  __draggingWasCollapsed = card.dataset.groupCollapsed === "1";

  ev.dataTransfer?.setData?.("text/plain", __draggingId);
  if (ev.dataTransfer) ev.dataTransfer.effectAllowed = "move";

  card.style.opacity = ".6";
});

track.addEventListener("dragover", (ev) => {
  if (!__draggingId) return;
  const over = ev.target.closest('[data-item-id]');
  if (!over) return;
  // il target può essere collassato o meno, l’unico vincolo è la stessa iniziativa
  if (String(over.dataset.initiative || "") !== String(__draggingInit)) return;

  ev.preventDefault(); // abilita il drop
  const r = over.getBoundingClientRect();
  const horizontal = isCompactTrackerLayout();
  const before = horizontal
    ? ev.clientX < (r.left + r.width / 2)
    : ev.clientY < (r.top + r.height / 2);

  if (!over.dataset.dropHint) over.dataset.dropHint = "1";
  over.style.borderTop = horizontal ? "" : before ? "2px solid rgba(255,255,255,.85)" : "";
  over.style.borderBottom = horizontal ? "" : before ? "" : "2px solid rgba(255,255,255,.85)";
  over.style.borderLeft = horizontal && before ? "2px solid rgba(255,255,255,.85)" : "";
  over.style.borderRight = horizontal && !before ? "2px solid rgba(255,255,255,.85)" : "";
});

track.addEventListener("drop", async (ev) => {
  if (!__draggingId) return;
  const over = ev.target.closest('[data-item-id]');
  if (!over) return;
  if (String(over.dataset.initiative || "") !== String(__draggingInit)) return;

  const sceneEpoch = currentSceneEpoch();
  if (!__isCurrentSceneOperation(sceneEpoch, "drop-reorder")) return;

  ev.preventDefault();
  const r = over.getBoundingClientRect();
  const before = isCompactTrackerLayout()
    ? ev.clientX < (r.left + r.width / 2)
    : ev.clientY < (r.top + r.height / 2);

  const sourceId = __draggingId;
  const targetId = over.dataset.itemId;

  // pulizia hint e opacità
  const hinted = track.querySelectorAll('[data-drop-hint]');
  hinted.forEach(n => {
    n.style.borderTop = "";
    n.style.borderBottom = "";
    n.style.borderLeft = "";
    n.style.borderRight = "";
    delete n.dataset.dropHint;
  });
  const dragging = Array.from(track.querySelectorAll('[data-item-id]')).find((node) =>
    node.dataset.itemId === __draggingId
  );
  if (dragging) dragging.style.opacity = "";

  // Riordino: se sto trascinando un LEAD collassato, sposto tutto il blocco gruppo
  if (__draggingWasCollapsed) {
    await _reorderCollapsedGroupWithinSameInitiative(sourceId, targetId, before, sceneEpoch);
  } else {
    await _reorderWithinSameInitiative(sourceId, targetId, before, sceneEpoch);
  }

  __draggingId = null;
  __draggingInit = null;
  __draggingWasCollapsed = false;
});

track.addEventListener("dragend", () => {
  track.querySelectorAll('[data-drop-hint]').forEach((node) => {
    node.style.borderTop = "";
    node.style.borderBottom = "";
    node.style.borderLeft = "";
    node.style.borderRight = "";
    delete node.dataset.dropHint;
  });
  const dragging = Array.from(track.querySelectorAll('[data-item-id]'))
    .find((node) => node.dataset.itemId === __draggingId);
  if (dragging) dragging.style.opacity = "";
  __draggingId = null;
  __draggingInit = null;
  __draggingWasCollapsed = false;
});
}
// --- Toggle Lair (Azioni di Tana a iniziativa 20) ---
const lairToggleWrap = document.createElement("label");
Object.assign(lairToggleWrap.style, {
  position: "relative",
  width: "100%",
  minHeight: "24px",
  display: "flex",
  alignItems: "center",
  justifyContent: "flex-start",
  gap: "6px",
  padding: "0 7px",
  boxSizing: "border-box",
  background: "transparent",
  border: "1px solid rgba(var(--obrt-neutral-rgb, 148, 163, 184), .24)",
  borderRadius: "7px",
  userSelect: "none",
  cursor: "pointer",
});

const lairChk = document.createElement("input");
lairChk.type = "checkbox";
Object.assign(lairChk.style, {
  position: "static",
  width: "13px",
  height: "13px",
  margin: "0",
  opacity: "1",
  pointerEvents: "auto",
  accentColor: "rgb(var(--obrt-tint-rgb, 167, 139, 250))",
});

const lairLbl = document.createElement("span");
lairLbl.textContent = "Tana";
Object.assign(lairLbl.style, {
  minWidth: "0",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  fontSize: "var(--obrt-type-caption, 10px)",
  fontWeight: "700",
  color: "rgba(255,255,255,.88)",
  pointerEvents: "none",
});

const lairToggleDot = makeToggleDot();
lairToggleWrap.append(lairChk, lairToggleDot, lairLbl);
lairToggleWrap.title = "Azioni di Tana";
lairToggleWrap.setAttribute("aria-label", lairToggleWrap.title);
lairToggleWrap.style.display = "none";

// inizializza lo stato visivo dal metadata
(async () => {
  const st = await getSceneState();
  lairChk.checked = !!st?.lairEnabled;
  setCompactToggleVisual(lairToggleWrap, lairChk.checked);
})();

lairChk.addEventListener("change", async (e) => {
  const sceneEpoch = currentSceneEpoch();
  if (!__isCurrentSceneOperation(sceneEpoch, "lair-toggle")) return;
  const enabled = !!e.target.checked;
  setCompactToggleVisual(lairToggleWrap, enabled);
  await setSceneState(prev => ({ ...(prev || {}), lairEnabled: enabled }), sceneEpoch);
  if (!__isCurrentSceneOperation(sceneEpoch, "lair-toggle")) return;
  await reconcileStateWithItems(sceneEpoch);
  if (!__isCurrentSceneOperation(sceneEpoch, "lair-toggle")) return;
  await renderAll();
});

zoomChk.addEventListener("change", async (e) => {
  const enabled = !!e.target.checked;
  setCompactToggleVisual(zoomToggleWrap, enabled);
  await setSceneState((previous) => ({
    ...(previous || {}),
    ui: { ...(previous?.ui || {}), autoFocus: enabled },
  }));
  await runtimeOptionsService.updateLocal((current) => ({
    ...current,
    tracker: { ...current.tracker, followActiveTurn: enabled },
  }));
});

const EFFECTS_DISPLAY_MODE_LABELS = Object.freeze({
  // What the effect labels on the map show: short on every token, complete on every token, or complete only on the
  // selected ones (short on the others).
  compact: "compatte su tutti i token",
  all: "complete su tutti i token",
  selected: "complete sui selezionati, compatte sugli altri",
});
// The extended layout's selector is narrow: it shows a short word, and its tooltip the full name above.
const EFFECTS_DISPLAY_MODE_SHORT_LABELS = Object.freeze({
  compact: "Compatte",
  all: "Complete",
  selected: "Selezione",
});
const EFFECTS_DISPLAY_MODE_VALUES = Object.freeze(["compact", "all", "selected"]);
const effectsDisplayModeControl = document.createElement("div");
Object.assign(effectsDisplayModeControl.style, {
  position: "relative",
  width: "100%",
  minHeight: "24px",
  display: "flex",
  alignItems: "center",
  gap: "2px",
  padding: "0 3px",
  boxSizing: "border-box",
  border: "1px solid rgba(var(--obrt-neutral-rgb, 148, 163, 184), .24)",
  borderRadius: "7px",
  background: "rgba(255,255,255,.045)",
  color: "rgba(255,255,255,.88)",
  cursor: "pointer",
  userSelect: "none",
  overflow: "hidden",
});
const effectsDisplayModeIcon = document.createElement("span");
setIconContent(effectsDisplayModeIcon, "map-labels.svg");
effectsDisplayModeIcon.setAttribute("aria-hidden", "true");
Object.assign(effectsDisplayModeIcon.style, {
  display: "none",
  fontSize: "var(--obrt-fixed-md, 16px)",
  lineHeight: "1",
  pointerEvents: "none",
});
const effectsDisplayModeValue = document.createElement("span");
effectsDisplayModeValue.setAttribute("aria-live", "polite");
Object.assign(effectsDisplayModeValue.style, {
  flex: "1 1 auto",
  minWidth: "0",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  // TE-14: a fixed slot, like the tools' captions: the smallest step, which follows no role.
  fontSize: "var(--obrt-type-micro, 10px)",
  fontWeight: "600",
  lineHeight: "1",
  textAlign: "center",
  pointerEvents: "none",
});
function buildEffectsDisplayModeArrow(symbol, label) {
  const button = document.createElement("button");
  button.type = "button";
  setIconContent(button, symbol, { label });
  button.title = label;
  button.setAttribute("aria-label", label);
  Object.assign(button.style, {
    flex: "0 0 16px",
    width: "16px",
    height: "20px",
    padding: "0",
    border: "0",
    borderRadius: "5px",
    background: "transparent",
    color: "rgba(255,255,255,.78)",
    fontFamily: "inherit",
    fontSize: "var(--obrt-fixed-md, 16px)",
    fontWeight: "700",
    lineHeight: "18px",
    textAlign: "center",
    cursor: "pointer",
    userSelect: "none",
    transition: "background var(--obrt-motion-fast, 120ms) ease, color var(--obrt-motion-fast, 120ms) ease, transform var(--obrt-motion-fast, 120ms) ease",
  });
  button.addEventListener("pointerenter", () => {
    button.style.background = "rgba(var(--obrt-accent-light-rgb), .18)";
    button.style.color = "#ffffff";
  });
  button.addEventListener("pointerleave", () => {
    button.style.background = "transparent";
    button.style.color = "rgba(255,255,255,.78)";
  });
  button.addEventListener("pointerdown", () => {
    button.style.transform = "scale(.9)";
  });
  button.addEventListener("pointerup", () => {
    button.style.transform = "scale(1)";
  });
  return button;
}
const effectsDisplayModePreviousButton = buildEffectsDisplayModeArrow(
  "chevron-left.svg",
  "Etichette sulla mappa: modalità precedente",
);
const effectsDisplayModeNextButton = buildEffectsDisplayModeArrow(
  "chevron-right.svg",
  "Etichette sulla mappa: modalità successiva",
);
effectsDisplayModeControl.append(
  effectsDisplayModeIcon,
  effectsDisplayModePreviousButton,
  effectsDisplayModeValue,
  effectsDisplayModeNextButton,
);
sceneOptionsGroup.append(effectsDisplayModeControl);

function normalizeEffectsDisplayModeControlValue(value) {
  return EFFECTS_DISPLAY_MODE_VALUES.includes(value) ? value : "selected";
}

function updateEffectsDisplayModeControl(value) {
  const mode = normalizeEffectsDisplayModeControlValue(value);
  effectsDisplayModeControl.dataset.mode = mode;
  effectsDisplayModeValue.textContent = EFFECTS_DISPLAY_MODE_SHORT_LABELS[mode];
  effectsDisplayModeControl.title = `Etichette sulla mappa: ${EFFECTS_DISPLAY_MODE_LABELS[mode]}`;
  effectsDisplayModeControl.setAttribute(
    "aria-label",
    `Etichette sulla mappa: ${EFFECTS_DISPLAY_MODE_LABELS[mode]}`,
  );
  const currentIndex = EFFECTS_DISPLAY_MODE_VALUES.indexOf(mode);
  const previousMode = EFFECTS_DISPLAY_MODE_VALUES[
    (currentIndex - 1 + EFFECTS_DISPLAY_MODE_VALUES.length)
      % EFFECTS_DISPLAY_MODE_VALUES.length
  ];
  const nextMode = EFFECTS_DISPLAY_MODE_VALUES[
    (currentIndex + 1) % EFFECTS_DISPLAY_MODE_VALUES.length
  ];
  effectsDisplayModePreviousButton.title = `Passa a etichette ${EFFECTS_DISPLAY_MODE_LABELS[previousMode]}`;
  effectsDisplayModePreviousButton.setAttribute("aria-label", effectsDisplayModePreviousButton.title);
  effectsDisplayModeNextButton.title = `Passa a etichette ${EFFECTS_DISPLAY_MODE_LABELS[nextMode]}`;
  effectsDisplayModeNextButton.setAttribute("aria-label", effectsDisplayModeNextButton.title);
}

function persistEffectsDisplayMode(value) {
  if (!IS_GM) return;
  const mode = normalizeEffectsDisplayModeControlValue(value);
  updateEffectsDisplayModeControl(mode);
  void runtimeOptionsService.updateRoom((current) => ({
    ...current,
    uiSync: { ...current.uiSync, effectsDisplayMode: mode },
  })).then(() => broadcastRuntimeOptionsInvalidation("effects-display-mode", { scope: "shared" }))
    .catch((error) => {
      console.warn("[effects-display-mode] preferenza non salvata:", error?.message || error);
    });
}

function stepEffectsDisplayMode(direction) {
  const currentMode = normalizeEffectsDisplayModeControlValue(effectsDisplayModeControl.dataset.mode);
  const currentIndex = EFFECTS_DISPLAY_MODE_VALUES.indexOf(currentMode);
  const nextIndex = (currentIndex + direction + EFFECTS_DISPLAY_MODE_VALUES.length)
    % EFFECTS_DISPLAY_MODE_VALUES.length;
  persistEffectsDisplayMode(EFFECTS_DISPLAY_MODE_VALUES[nextIndex]);
}

effectsDisplayModePreviousButton.addEventListener("click", (event) => {
  event.stopPropagation();
  stepEffectsDisplayMode(-1);
});
effectsDisplayModeNextButton.addEventListener("click", (event) => {
  event.stopPropagation();
  stepEffectsDisplayMode(1);
});

// Inserisci il toggle tra Turno e Lista
const compactNavigationRow = document.createElement("div");
compactNavigationRow.dataset.compactNavigation = "1";
const classicNavigationRow = document.createElement("div");
const compactRoundControls = document.createElement("div");
const compactBottomControls = document.createElement("div");
const compactHeaderRow = document.createElement("div");
Object.assign(compactHeaderRow.style, {
  position: "absolute",
  top: "2px",
  left: "0",
  right: "0",
  height: "30px",
  zIndex: "20",
  pointerEvents: "none",
});
const compactAdminMenu = document.createElement("div");
const compactMoreButton = setIconContent(mkBtn(""), "more.svg");
// P2 of docs/STUDIO_INFO_SULLE_CARD.md: in the compact view «Il gruppo» lives in the "…" menu and the column under the
// round has no room for a button of its own (measured at the bench, 30/11): the menu's «Valori sulle card» switches the
// bands on until chosen again, through this hidden button.
const cardPeekToggleButton = document.createElement("button");
cardPeekToggleButton.type = "button";
cardPeekToggleButton.dataset.cardPeekToggle = "1";
cardPeekToggleButton.style.display = "none";
cardPeekToggleButton.addEventListener("click", () => {
  setCardPeekSource("toggle", !__cardPeekSources.has("toggle"));
});
const COMPACT_ADMIN_MENU_ID = `${ID}/compact-admin-menu`;
const COMPACT_ADMIN_MENU_CHANNEL = `${ID}/compact-admin-menu`;
const COMPACT_ADMIN_MENU_WIDTH = 216;
// Nine rows of 34px plus padding and the two secondary labels. The host can own Opzioni.
const COMPACT_ADMIN_MENU_HEIGHT = 328 - (hasHostOptions() ? 34 : 0);
// The compact panel has no room for the map labels' mode: the "…" menu cycles it through this hidden button, and
// a notification says the mode just chosen.
const EFFECTS_DISPLAY_MODE_MENU_LABELS = Object.freeze({
  compact: "compatte",
  all: "complete",
  selected: "complete sui selezionati",
});
const mapLabelsCycleButton = document.createElement("button");
mapLabelsCycleButton.type = "button";
mapLabelsCycleButton.dataset.mapLabelsCycle = "1";
mapLabelsCycleButton.style.display = "none";
mapLabelsCycleButton.addEventListener("click", () => {
  stepEffectsDisplayMode(1);
  const mode = normalizeEffectsDisplayModeControlValue(effectsDisplayModeControl.dataset.mode);
  void OBR.notification.show(`Etichette sulla mappa: ${EFFECTS_DISPLAY_MODE_MENU_LABELS[mode]}`, "INFO")
    .catch(() => {});
});
// Mounted in the hidden menu by mountCompactSideControls, with the other GM-only admin controls.
let __compactAdminMenuOpen = false;
let __compactAdminMenuRequestId = "";
let __compactAdminMenuRevision = 0;

compactMoreButton.title = "Altre azioni del tracker";
compactMoreButton.setAttribute("aria-label", compactMoreButton.title);
compactMoreButton.setAttribute("aria-haspopup", "menu");
compactMoreButton.setAttribute("aria-expanded", "false");
compactAdminMenu.setAttribute("role", "menu");
compactAdminMenu.setAttribute("aria-label", "Altre azioni del tracker");
compactAdminMenu.style.display = "none";

function __closeCompactAdminMenu() {
  __compactAdminMenuRevision += 1;
  __compactAdminMenuOpen = false;
  __compactAdminMenuRequestId = "";
  compactAdminMenu.style.display = "none";
  compactMoreButton.setAttribute("aria-expanded", "false");
  return OBR.popover.close(COMPACT_ADMIN_MENU_ID).catch(() => {});
}

async function __getCompactAdminMenuPlacement() {
  let viewportWidth = 1200;
  try { viewportWidth = Number(await OBR.viewport.getWidth()) || viewportWidth; } catch {}
  const trackerAnchor = await getCompactTrackerPopoverAnchor();
  const trackerOrigin = __compactTrackerFrameOrigin(trackerAnchor);
  const buttonRect = compactMoreButton.getBoundingClientRect();
  return compactMenuPlacement({
    button: { left: trackerOrigin.left + buttonRect.left, right: trackerOrigin.left + buttonRect.right },
    bar: { top: trackerOrigin.top, bottom: trackerOrigin.top + (Number(window.innerHeight) || buttonRect.bottom) },
    menu: { width: COMPACT_ADMIN_MENU_WIDTH, height: COMPACT_ADMIN_MENU_HEIGHT },
    viewportWidth,
  });
}

function __openCompactAdminMenu() {
  if (!IS_GM || !isCompactTrackerLayout()) return;
  const closePromise = __closeCompactAdminMenu();
  const openRevision = __compactAdminMenuRevision;
  const requestId = createMenuRequestId();
  __compactAdminMenuRequestId = requestId;

  void (async () => {
    await closePromise;
    if (__compactAdminMenuRevision !== openRevision ||
        __compactAdminMenuRequestId !== requestId) return;
    const placement = await __getCompactAdminMenuPlacement();
    if (__compactAdminMenuRequestId !== requestId) return;
    await OBR.popover.open({
      id: COMPACT_ADMIN_MENU_ID,
      url: `/compact-admin-menu.html?request=${encodeURIComponent(requestId)}&mapLabels=${
        encodeURIComponent(normalizeEffectsDisplayModeControlValue(effectsDisplayModeControl.dataset.mode))}${
        __cardPeekSources.has("toggle") ? "&cardPeek=1" : ""}`,
      width: COMPACT_ADMIN_MENU_WIDTH,
      height: COMPACT_ADMIN_MENU_HEIGHT,
      anchorReference: "POSITION",
      ...placement,
      disableClickAway: true,
      marginThreshold: 12,
      hidePaper: true,
    });
    __compactAdminMenuOpen = true;
    compactMoreButton.setAttribute("aria-expanded", "true");
  })().catch((error) => {
    console.warn("[compact-admin-menu] apertura fallita:", error?.message || error);
    __closeCompactAdminMenu();
  });
}

function setCompactAdminMenuOpen(open) {
  const visible = !!open && isCompactTrackerLayout();
  if (visible) __openCompactAdminMenu();
  else void __closeCompactAdminMenu();
}

compactMoreButton.addEventListener("click", (event) => {
  event.stopPropagation();
  setCompactAdminMenuOpen(compactMoreButton.getAttribute("aria-expanded") !== "true");
});
document.addEventListener("pointerdown", (event) => {
  if (__compactAdminMenuOpen && !compactMoreButton.contains(event.target)) {
    setCompactAdminMenuOpen(false);
  }
});

function mountCompactAdminMenuListener() {
  OBR.broadcast.onMessage(COMPACT_ADMIN_MENU_CHANNEL, (event) => {
    const data = event?.data;
    if (!isMenuMessageForRequest(data, __compactAdminMenuRequestId)) return;
    if (data.type === "close") {
      void __closeCompactAdminMenu();
      return;
    }
    const route = resolveCompactAdminMenuAction(data);
    if (!route) return;

    const control = compactAdminMenu.querySelector(route.selector);
    const closePromise = __closeCompactAdminMenu();
    if (control instanceof HTMLButtonElement) {
      void closePromise.then(() => control.click());
    }
  });
}

function applyEncounterCheckboxPresentation(compact) {
  const classic = !compact;
  Object.assign(sceneOptionsGroup.style, {
    width: "100%",
    minWidth: "0",
    display: "flex",
    flexDirection: "column",
    alignItems: "stretch",
    justifyContent: classic ? "center" : "flex-start",
    gap: "4px",
  });

  for (const [wrap, input, dot, label] of [
    [zoomToggleWrap, zoomChk, zoomToggleDot, zoomLbl],
    [lairToggleWrap, lairChk, lairToggleDot, lairLbl],
  ]) {
    // The whole pill toggles the hidden checkbox; in the extended layout a crisp status dot replaces the native box.
    Object.assign(wrap.style, {
      width: "100%",
      minWidth: "0",
      maxWidth: "100%",
      height: compact ? "28px" : "22px",
      minHeight: compact ? "28px" : "22px",
      padding: compact ? "0 7px" : "0 6px",
      flexDirection: "row",
      justifyContent: compact ? "center" : "flex-start",
      gap: compact ? "6px" : "5px",
      borderRadius: compact ? "7px" : "6px",
      boxSizing: "border-box",
      overflow: "hidden",
    });
    Object.assign(input.style, {
      display: compact ? "none" : "block",
      position: "absolute",
      width: "1px",
      height: "1px",
      margin: "0",
      opacity: "0",
      pointerEvents: "none",
      flex: "0 0 auto",
    });
    if (dot) {
      dot.style.display = compact ? "none" : "inline-block";
    }
    Object.assign(label.style, {
      display: "block",
      maxWidth: "100%",
      fontSize: "var(--obrt-type-micro, 10px)",
      fontWeight: "600",
      lineHeight: "1",
      textAlign: compact ? "center" : "left",
    });
  }

  setCompactToggleVisual(zoomToggleWrap, zoomChk.checked);
  setCompactToggleVisual(lairToggleWrap, lairChk.checked);
}

function applyEffectsDisplayModeControlPresentation(compact) {
  if (compact) {
    Object.assign(effectsDisplayModeControl.style, {
      position: "relative",
      width: "26px",
      minWidth: "26px",
      maxWidth: "26px",
      height: "26px",
      minHeight: "26px",
      padding: "0",
      justifyContent: "center",
      gap: "0",
      borderRadius: "9px",
      background: "linear-gradient(180deg, rgba(255,255,255,.075), rgba(255,255,255,.025))",
    });
    effectsDisplayModeIcon.style.display = "inline";
    effectsDisplayModeIcon.style.fontSize = "var(--obrt-type-caption, 10px)";
    effectsDisplayModeValue.style.display = "none";
    for (const button of [effectsDisplayModePreviousButton, effectsDisplayModeNextButton]) {
      Object.assign(button.style, {
        display: "block",
        flex: "0 0 7px",
        width: "7px",
        height: "22px",
        fontSize: "var(--obrt-type-secondary, 11px)",
        lineHeight: "20px",
      });
    }
    return;
  }

  Object.assign(effectsDisplayModeControl.style, {
    position: "relative",
    width: "100%",
    minWidth: "0",
    maxWidth: "100%",
    height: "22px",
    minHeight: "22px",
    padding: "0",
    justifyContent: "flex-start",
    gap: "0",
    border: "1px solid rgba(255,255,255,.10)",
    borderRadius: "6px",
    background: "rgba(255,255,255,.04)",
  });
  effectsDisplayModeIcon.style.display = "none";
  effectsDisplayModeIcon.style.fontSize = "var(--obrt-fixed-md, 16px)";
  effectsDisplayModeValue.style.display = "inline";
  effectsDisplayModeValue.style.fontWeight = "500";
  effectsDisplayModeValue.style.letterSpacing = "-.02em";
  for (const button of [effectsDisplayModePreviousButton, effectsDisplayModeNextButton]) {
    Object.assign(button.style, {
      display: "block",
      flex: "0 0 11px",
      width: "11px",
      height: "18px",
      fontSize: "var(--obrt-fixed-md, 16px)",
      lineHeight: "16px",
    });
  }
}

function placeEffectsDisplayModeControl(compact) {
  if (compact) {
    if (IS_GM && effectsDisplayModeControl.parentElement !== sceneOptionsGroup) {
      sceneOptionsGroup.append(effectsDisplayModeControl);
    }
  } else if (IS_GM) {
    const controls = [zoomToggleWrap];
    if (lairToggleWrap.isConnected) controls.push(lairToggleWrap);
    controls.push(effectsDisplayModeControl);
    sceneOptionsGroup.append(...controls);
  }
  applyEffectsDisplayModeControlPresentation(false);
  // Compact: the mode lives in the "…" menu (see mapLabelsCycleButton), so the panel keeps room for the tools.
  effectsDisplayModeControl.style.display = compact ? "none" : "flex";
}

function applyToolbarLayoutPresentation(compact) {
  ensureGlobalPanelControls();
  applyToolbarLayoutPresentationView(compact, {
    isGM: IS_GM,
    viewOptionsRow,
    encounterToolbar,
    trackersToolbar,
    sceneOptionsGroup,
    toolOptionsGroup,
    globalPanelsWrap,
  });
  encounterToolbar.heading.style.display = "none";
  trackersToolbar.heading.style.display = "none";
  viewOptionsRow.style.minHeight = compact ? "0" : "48px";
  applyEncounterCheckboxPresentation(compact);
  placeEffectsDisplayModeControl(compact);
}

function ensureAdminMenuLabel(control, text) {
  if (!control) return null;
  let label = control.querySelector("[data-admin-menu-label='1']");
  if (!label) {
    label = document.createElement("span");
    label.dataset.adminMenuLabel = "1";
    control.appendChild(label);
  }
  label.textContent = text;
  Object.assign(label.style, {
    flex: "1 1 auto",
    minWidth: "0",
    overflow: "hidden",
    whiteSpace: "nowrap",
    textOverflow: "ellipsis",
    textAlign: "left",
    pointerEvents: "none",
    fontSize: "var(--obrt-type-caption, 10px)",
    fontWeight: "700",
  });
  return label;
}

function applyAdminMenuPresentation(compact) {
  Object.assign(compactAdminMenu.style, {
    position: "absolute",
    left: compact ? "calc(100% + 8px)" : "auto",
    right: compact ? "auto" : "0",
    top: compact ? "auto" : "calc(100% + 6px)",
    bottom: compact ? "0" : "auto",
    zIndex: "40",
    width: compact ? "184px" : "178px",
    maxHeight: compact ? "168px" : "none",
    overflowX: "hidden",
    overflowY: compact ? "auto" : "visible",
    gridTemplateColumns: "1fr",
    gridTemplateRows: "",
    alignItems: "stretch",
    justifyItems: "stretch",
    justifyContent: "stretch",
    gap: "3px",
    padding: "6px",
    boxSizing: "border-box",
    border: "1px solid rgba(var(--obrt-neutral-rgb, 148, 163, 184), .32)",
    borderRadius: "12px",
    background: "rgba(var(--obrt-surface-rgb, 13, 18, 27), .98)",
    boxShadow: "0 12px 30px rgba(0,0,0,.48), inset 0 1px 0 rgba(255,255,255,.07)",
  });

  const entries = [
    [roundResetSlot.querySelector("button"), "Azzera round", false],
    ...(compact ? [[roundHistorySlot.querySelector("[data-history='1']"), "Registro", false]] : []),
    [roundActions.querySelector("[data-add-all-initiative='1']"), "Aggiungi attori", false],
    [roundHistorySlot.querySelector("[data-options-panel='1']"), "Opzioni", false],
    [roundHistorySlot.querySelector("[data-party-glance='1']"), "Il gruppo", false],
    [roundPill.querySelector("[data-clear-initiative='1']"), "Svuota iniziativa", true],
  ];

  roundPill.querySelectorAll("[data-admin-menu-label='1']").forEach((label) => {
    label.style.display = compactAdminMenu.contains(label.parentElement) ? "block" : "none";
  });

  for (const [control, text, danger] of entries) {
    if (!control) continue;
    const label = ensureAdminMenuLabel(control, text);
    const inMenu = compactAdminMenu.contains(control);
    label.style.display = inMenu ? "block" : "none";
    if (!inMenu) continue;
    Object.assign(control.style, {
      width: "100%",
      minWidth: "0",
      maxWidth: "none",
      height: compact ? "28px" : "30px",
      minHeight: compact ? "28px" : "30px",
      gridColumn: "1",
      gridRow: "auto",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-start",
      gap: "8px",
      padding: "0 9px",
      borderRadius: "8px",
      textAlign: "left",
      border: danger ? "1px solid rgba(248,113,113,.42)" : "1px solid rgba(var(--obrt-neutral-rgb, 148, 163, 184), .20)",
      background: danger
        ? "linear-gradient(180deg, rgba(127,29,29,.78), rgba(69,10,10,.72))"
        : "linear-gradient(180deg, rgba(255,255,255,.075), rgba(255,255,255,.025))",
    });
    const icon = control.querySelector("img");
    if (icon) {
      icon.style.width = "16px";
      icon.style.height = "16px";
      icon.style.flex = "0 0 16px";
    }
  }

  roundResetSlot.style.display = compactAdminMenu.contains(roundResetSlot) ? "contents" : "inline-flex";
  roundHistorySlot.style.display = compactAdminMenu.contains(roundHistorySlot) ? "contents" : "inline-flex";
  roundActions.style.display = compactAdminMenu.contains(roundActions) ? "contents" : "flex";
}

function applyClassicRoundButtonColors() {
  const neutral = {
    border: "1px solid rgba(255,255,255,.10)",
    background: "rgba(255,255,255,.045)",
    color: "rgba(255,255,255,.84)",
    boxShadow: "none",
  };
  const styles = [
    [roundPill.querySelector('[data-reset-round="1"]'), neutral],
    [roundPill.querySelector('[data-add-all-initiative="1"]'), {
      border: "1px solid rgba(74,222,128,.38)",
      background: "rgba(22,163,74,.22)",
      color: "#86efac",
      boxShadow: "none",
    }],
    [roundPill.querySelector('[data-options-panel="1"]'), neutral],
    [roundPill.querySelector('[data-clear-initiative="1"]'), {
      border: "1px solid rgba(248,113,113,.34)",
      background: "rgba(220,38,38,.18)",
      color: "#fca5a5",
      boxShadow: "none",
    }],
    [roundPill.querySelector('[data-history="1"]'), neutral],
    [roundPill.querySelector('[data-party-glance="1"]'), neutral],
  ];
  for (const [button, buttonStyle] of styles) {
    if (button) Object.assign(button.style, buttonStyle);
  }
}

function applyHeaderLayoutPresentation(compact) {
  const classic = !compact;
  const playerClassic = classic && !IS_GM;
  roundPill.style.display = playerClassic ? "grid" : "inline-flex";
  roundPill.style.gridTemplateColumns = playerClassic ? "28px minmax(0, 1fr) 28px" : "";
  roundPill.style.gap = classic ? "4px" : "4px";
  roundPill.style.overflow = classic ? "hidden" : "visible";
  roundStatus.style.flex = classic ? "1 1 72px" : "0 0 auto";
  roundStatus.style.width = "auto";
  roundStatus.style.minWidth = classic && !playerClassic ? "68px" : "0";
  roundStatus.style.gridColumn = playerClassic ? "2" : "";
  roundStatus.style.overflow = classic ? "hidden" : "visible";
  roundStatus.style.flexDirection = "row";
  roundStatus.style.justifyContent = classic && !playerClassic ? "flex-start" : "center";
  roundStatus.style.gap = classic ? "4px" : "3px";
  roundStatus.style.paddingBottom = "0";
  roundStatus.style.borderBottom = "none";
  roundLabel.style.fontSize = classic ? "var(--obrt-fixed-md, 16px)" : "var(--obrt-fixed-sm, 14px)";
  roundLabel.style.whiteSpace = classic ? "nowrap" : "normal";
  roundActions.style.width = classic ? "auto" : "100%";
  roundActions.style.display = classic ? "flex" : "contents";
  roundActions.style.gridColumn = compact ? "1" : "auto";
  roundActions.style.flexWrap = "nowrap";
  roundActions.style.justifyContent = classic ? "flex-start" : "center";
  roundActions.style.gap = "4px";
  Object.assign(roundResetSlot.style, {
    display: classic ? "inline-flex" : "contents",
    gridColumn: compact ? "1" : "auto",
    paddingRight: classic ? "2px" : "0",
    paddingTop: "0",
    borderRight: "none",
    borderTop: "none",
  });
  Object.assign(roundHistorySlot.style, {
    display: compact ? "contents" : "inline-flex",
    paddingLeft: "0",
    borderLeft: "none",
  });
  roundDangerDivider.style.display = compact ? "none" : "block";

  roundPill.querySelectorAll("button").forEach((button) => {
    if (movementReadout.contains(button)) return;
    const primary = button === btnPrev || button === btnNext || button === compactMoreButton;
    const admin = compactAdminMenu.contains(button);
    button.style.width = classic ? "26px" : admin ? "30px" : "26px";
    button.style.minWidth = compact ? (admin ? "30px" : "26px") : "";
    button.style.maxWidth = "";
    button.style.height = classic ? "26px" : admin ? "30px" : "26px";
    button.style.minHeight = compact ? (admin ? "30px" : "26px") : "";
    button.style.borderRadius = classic ? "7px" : "9px";
    button.style.gridColumn = "";
    button.style.gridRow = "";
    button.style.justifyContent = "center";
    button.style.gap = "";
    button.style.padding = "0";
    button.tabIndex = primary || admin ? 0 : button.tabIndex;
  });

  for (const button of [trackerDragHandle, layoutToggleButton, compactMoreButton]) {
    Object.assign(button.style, {
      // No side margins: their 8px make room for "Svuota iniziativa" at the header's end.
      marginLeft: "0",
      marginRight: "0",
      alignSelf: "center",
      justifySelf: "center",
      boxSizing: "border-box",
    });
  }

  // The handle moves the tracker in both layouts (extended: drag, or a click to switch side). Extended: a grab strip
  // above the header, its dots lying down; compact: the top of the left column.
  Object.assign(trackerDragHandle.style, {
    display: "flex",
    flex: "0 0 auto",
    width: compact ? "26px" : "64px",
    minWidth: compact ? "26px" : "64px",
    height: compact ? "26px" : "11px",
    justifyContent: "center",
    alignItems: "center",
    padding: "0",
    // The dots sit halfway between the panel's top edge and the header's border.
    margin: compact ? "0" : "0 auto -3px",
    border: "none",
    borderRadius: compact ? "9px" : "6px",
    background: "transparent",
    boxShadow: "none",
    color: compact ? "" : "rgba(var(--obrt-neutral-light-rgb, 203, 213, 225), .72)",
    cursor: "grab",
  });
  // Extended: a thin strip, 6x2 small dots.
  Object.assign(trackerDragGrip.style, compact
    ? { width: "10px", height: "16px", backgroundSize: "5px 5.33px",
      backgroundImage: "radial-gradient(circle, currentColor 1.5px, transparent 1.8px)" }
    : { width: "24px", height: "8px", backgroundSize: "4px 4px",
      backgroundImage: "radial-gradient(circle, currentColor 1.1px, transparent 1.45px)" });
  // Extended: uniform flat subtle icon button matching History / Party Glance / Reset.
  Object.assign(layoutToggleButton.style, classic ? {
    width: "26px",
    minWidth: "26px",
    height: "26px",
    padding: "0",
    gap: "0",
    justifyContent: "center",
    border: "1px solid rgba(255,255,255,.10)",
    borderRadius: "7px",
    background: "rgba(255,255,255,.045)",
    boxShadow: "none",
    color: "rgba(255,255,255,.84)",
    fontSize: "var(--obrt-type-caption, 10px)",
  } : {
    width: "26px",
    minWidth: "26px",
    height: "26px",
    padding: "0",
    gap: "0",
    justifyContent: "center",
    border: "1px solid rgba(var(--obrt-neutral-rgb, 148, 163, 184), .24)",
    background: "rgba(var(--obrt-ground-rgb, 8, 12, 21), .72)",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,.05)",
    color: "#fff",
    fontSize: "var(--obrt-type-caption, 10px)",
  });
  layoutToggleButton.style.gridColumn = playerClassic ? "3" : "";
  // The players' «Schermo» button (Online profile) takes the empty column left of the round, mirroring the layout
  // toggle on the right, with the drag handle's neutral look.
  Object.assign(playerScreenButton.style, {
    gridColumn: playerClassic ? "1" : "",
    gridRow: playerClassic ? "1" : "",
    width: classic ? "28px" : "26px",
    minWidth: classic ? "28px" : "26px",
    height: classic ? "28px" : "26px",
    padding: "0",
    margin: "0",
    alignSelf: "center",
    justifySelf: "center",
    boxSizing: "border-box",
    border: classic ? "1px solid rgba(var(--obrt-neutral-rgb, 148, 163, 184), .28)" : "1px solid rgba(var(--obrt-neutral-rgb, 148, 163, 184), .24)",
    background: classic ? "rgba(0,0,0,.34)" : "rgba(var(--obrt-ground-rgb, 8, 12, 21), .72)",
    borderRadius: classic ? "10px" : "9px",
  });
  layoutToggleIcon.style.width = classic ? "16px" : "15px";
  layoutToggleIcon.style.height = classic ? "16px" : "15px";
  if (compact) {
    applyAdminMenuPresentation(true);
  } else {
    roundPill.querySelectorAll("[data-admin-menu-label='1']").forEach((label) => {
      label.style.display = "none";
    });
  }

  if (compact) {
    setIconContent(btnPrev, "chevron-left.svg");
    setIconContent(btnNext, "chevron-right.svg");
    btnPrev.title = "Turno precedente";
    btnNext.title = "Turno successivo";
    btnPrev.setAttribute("aria-label", btnPrev.title);
    btnNext.setAttribute("aria-label", btnNext.title);
    Object.assign(btnNext.style, {
      border: "1px solid rgba(var(--obrt-accent-light-rgb), .86)",
      background: "linear-gradient(180deg, rgba(var(--obrt-accent-rgb), .92), rgba(var(--obrt-accent-deep-rgb), .82))",
      boxShadow: "inset 0 1px 0 rgba(255,255,255,.18), 0 4px 10px rgba(var(--obrt-accent-deep-rgb), .28)",
    });
    Object.assign(btnPrev.style, {
      border: "1px solid rgba(var(--obrt-neutral-rgb, 148, 163, 184), .28)",
      background: "rgba(255,255,255,.055)",
      boxShadow: "none",
    });
  }
  if (classic) applyClassicRoundButtonColors();
}

function mountCompactSideControls() {
  setCompactAdminMenuOpen(false);
  roundStatus.remove();
  compactHeaderRow.replaceChildren();
  if (IS_GM) {
    compactAdminMenu.replaceChildren(roundResetSlot, roundHistorySlot, roundActions, mapLabelsCycleButton, cardPeekToggleButton, dataCenterMenuButton);
    compactBottomControls.replaceChildren(layoutToggleButton, compactMoreButton);
  } else {
    compactAdminMenu.replaceChildren();
    compactBottomControls.replaceChildren(layoutToggleButton, playerScreenButton);
  }
  // The round sits in the column, between the drag handle and the buttons: part of the bar, for GM and players.
  compactRoundControls.replaceChildren(trackerDragHandle, roundStatus, compactBottomControls);
  roundPill.replaceChildren(compactRoundControls, compactAdminMenu);
}

function restoreClassicHeader() {
  setCompactAdminMenuOpen(false);
  // A change of view switches the bands off (the compact menu's item, Alt+X): the new cards start plain.
  setCardPeekSource("toggle", false);
  compactHeaderRow.replaceChildren();
  compactAdminMenu.replaceChildren();
  compactBottomControls.replaceChildren();
  compactRoundControls.replaceChildren(compactMoreButton);
  roundPill.replaceChildren(...(IS_GM ? [
    roundResetSlot,
    roundStatus,
    layoutToggleButton,
    roundHistorySlot,
    roundDangerDivider,
    roundActions,
  ] : [roundStatus, layoutToggleButton, playerScreenButton]));
  topRow.replaceChildren(roundPill, viewOptionsRow, movementReadout);
}
function applyTrackerLayout() {
  const compact = isCompactTrackerLayout();
  container.dataset.trackerLayout = compact
    ? TRACKER_LAYOUT_COMPACT
    : TRACKER_LAYOUT_CLASSIC;
  const glassRoot = container.closest("[data-glass-popover='1']");
  if (glassRoot) glassRoot.dataset.trackerLayout = container.dataset.trackerLayout;

  if (compact) {
    mountCompactSideControls();
    Object.assign(col.style, {
      position: "relative",
      flexDirection: "row",
      alignItems: "stretch",
      gap: "2px",
      padding: "2px",
      boxSizing: "border-box",
      border: "1px solid var(--obrt-popover-border, rgba(255,255,255,.16))",
      borderRadius: "16px",
      backgroundColor: "var(--obrt-popover-glass, rgba(var(--obrt-raised-rgb, 42, 47, 64), var(--obrt-popover-glass-alpha, .62)))",
      backgroundImage: "var(--obrt-panel-texture, none)",
      backdropFilter: "var(--obrt-popover-backdrop, blur(18px) saturate(125%))",
      WebkitBackdropFilter: "var(--obrt-popover-backdrop, blur(18px) saturate(125%))",
      boxShadow: "0 16px 42px rgba(0,0,0,.46), inset 0 1px 0 rgba(255,255,255,.07)",
    });
    Object.assign(topRow.style, {
      flex: "0 0 auto",
      width: "100%",
      gap: "3px",
      padding: "0",
      paddingBottom: "0",
      border: "0",
      borderRadius: "0",
      background: "transparent",
      backdropFilter: "none",
      WebkitBackdropFilter: "none",
      boxShadow: "none",
    });
    Object.assign(roundPill.style, {
      position: "relative",
      flex: "0 0 48px",
      width: "48px",
      maxWidth: "48px",
      height: "100%",
      minHeight: "0",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "flex-start",
      gap: "5px",
      padding: "6px 4px",
      boxSizing: "border-box",
      border: "1px solid rgba(var(--obrt-neutral-rgb, 148, 163, 184), .28)",
      borderBottom: "",
      borderRadius: "11px",
      background: "rgba(var(--obrt-surface-rgb, 15, 23, 42), .34)",
      boxShadow: "inset 0 1px 0 rgba(255,255,255,.05)",
    });
    Object.assign(compactRoundControls.style, {
      width: "100%",
      height: "100%",
      flex: "1 1 auto",
      display: "grid",
      gridTemplateColumns: "minmax(0, 1fr)",
      gridTemplateRows: "26px auto minmax(0, 1fr)",
      placeItems: "center",
      justifyContent: "center",
      gap: "0",
    });
    Object.assign(compactBottomControls.style, {
      width: "26px",
      height: "100%",
      minHeight: "0",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "flex-end",
      gap: "6px",
    });
    Object.assign(compactAdminMenu.style, {
      position: "absolute",
      left: "calc(100% + 8px)",
      bottom: "0",
      zIndex: "40",
      width: "150px",
      maxHeight: "none",
      overflow: "visible",
      gridTemplateColumns: "repeat(4, 30px)",
      gridTemplateRows: "repeat(2, 30px)",
      alignItems: "center",
      justifyContent: "center",
      gap: "5px",
      padding: "7px",
      boxSizing: "border-box",
      border: "1px solid var(--obrt-popover-border, rgba(255,255,255,.16))",
      borderRadius: "12px",
      background: "var(--obrt-popover-glass, rgba(var(--obrt-raised-rgb, 42, 47, 64), var(--obrt-popover-glass-alpha, .62)))",
      backdropFilter: "var(--obrt-popover-backdrop, blur(18px) saturate(125%))",
      WebkitBackdropFilter: "var(--obrt-popover-backdrop, blur(18px) saturate(125%))",
      boxShadow: "0 16px 42px rgba(0,0,0,.46), inset 0 1px 0 rgba(255,255,255,.07)",
    });
    Object.assign(movementReadout.style, {
      position: "absolute",
      left: "calc(50% + 52px)",
      top: "3px",
      width: "180px",
      maxWidth: "calc(50% - 58px)",
      minWidth: "0",
      flex: "0 1 auto",
      gap: "3px",
      padding: "3px 8px",
      borderRadius: "10px",
      fontSize: "var(--obrt-type-caption, 10px)",
      textAlign: "center",
      cursor: "default",
      pointerEvents: "auto",
    });
    movementDetails.style.display = "none";
    movementReadoutValue.style.display = "none";
    movementCompactLimitControl.style.display = IS_GM ? "inline-flex" : "none";
    movementReadoutMeta.textContent = movementReadoutSummary(latestMovementSnapshot, true);
    movementReadoutLine.style.justifyContent = "center";
    movementReadoutLine.style.display = "flex";
    Object.assign(movementReadoutMeta.style, {
      flex: "1 1 auto",
      minWidth: "0",
      width: "100%",
      overflow: "hidden",
      fontSize: "var(--obrt-type-caption, 10px)",
      textAlign: "center",
      textOverflow: "ellipsis",
    });
    Object.assign(compactNavigationRow.style, {
      flex: "1 1 auto",
      minHeight: "0",
      width: "auto",
      display: "flex",
      alignItems: "stretch",
      gap: "3px",
      overflow: "hidden",
    });
    trackWrap.dataset.compactScroll = "1";
    Object.assign(trackWrap.style, {
      flex: "1 1 auto",
      minWidth: "0",
      minHeight: "0",
      overflowX: "auto",
      overflowY: "hidden",
      padding: "0",
      scrollBehavior: "smooth",
      overscrollBehavior: "contain",
    });
    Object.assign(track.style, {
      minWidth: "100%",
      minHeight: "100%",
      width: "max-content",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: "5px",
      padding: "2px 7px 4px",
      boxSizing: "border-box",
    });
    for (const [button, text, label, primary] of [
      [btnPrev, "chevron-left.svg", "Turno precedente", false],
      [btnNext, "chevron-right.svg", "Turno successivo", true],
    ]) {
      setIconContent(button, text, { size: "16px" });
      button.title = label;
      button.setAttribute("aria-label", label);
      button.tabIndex = 0;
      Object.assign(button.style, {
        flex: "0 0 28px",
        width: "28px",
        minWidth: "28px",
        height: "100%",
        minHeight: "28px",
        padding: "0",
        border: primary ? "1px solid rgba(var(--obrt-accent-light-rgb), .82)" : "1px solid transparent",
        borderRadius: "10px",
        background: primary
          ? "linear-gradient(180deg, rgba(var(--obrt-accent-rgb), .90), rgba(var(--obrt-accent-deep-rgb), .78))"
          : "rgba(var(--obrt-ground-rgb, 8, 12, 21), .28)",
        boxShadow: primary ? "inset 0 1px 0 rgba(255,255,255,.16)" : "none",
        fontSize: "24px",
      });
    }
    compactNavigationRow.replaceChildren(
      ...(IS_GM ? [btnPrev, trackWrap, btnNext] : [trackWrap]),
    );
    col.replaceChildren(compactHeaderRow, roundPill, compactNavigationRow, viewOptionsRow);
  } else {
    restoreClassicHeader();
    delete trackWrap.dataset.compactScroll;
    Object.assign(movementReadout.style, {
      position: "static",
      left: "",
      top: "",
      width: "100%",
      maxWidth: "none",
      minWidth: "",
      flex: "",
      pointerEvents: "auto",
      gap: "5px",
      padding: "6px 8px",
      borderRadius: "14px",
      textAlign: "left",
      cursor: "default",
    });
    movementReadoutValue.style.display = "block";
    movementCompactLimitControl.style.display = "none";
    syncMovementControlsAccess();
    renderMovementReadoutMeta(latestMovementSnapshot);
    movementReadoutLine.style.justifyContent = "space-between";
    // Only the compact layout's limit lives on it: in the expanded one the row is not drawn (28/11).
    movementReadoutLine.style.display = "none";
    Object.assign(movementReadoutMeta.style, {
      flex: "0 0 auto",
      minWidth: "",
      width: "auto",
      overflow: "visible",
      fontSize: "",
      textAlign: "left",
      textOverflow: "clip",
    });
    Object.assign(col.style, {
      position: "static",
      flexDirection: "column",
      alignItems: "stretch",
      gap: "5px",
      padding: "0",
      border: "none",
      borderRadius: "0",
      background: "transparent",
      boxShadow: "none",
    });
    Object.assign(topRow.style, {
      flex: "0 0 auto",
      width: "calc(100% - 8px)",
      gap: "7px",
      padding: "6px 5px 7px",
      paddingBottom: "7px",
      boxSizing: "border-box",
      border: "1px solid rgba(var(--obrt-neutral-rgb, 148, 163, 184), .16)",
      borderRadius: "14px",
      background: "rgba(var(--obrt-surface-rgb, 15, 23, 42), .28)",
      boxShadow: "inset 0 1px 0 rgba(255,255,255,.06)",
    });
    Object.assign(roundPill.style, {
      position: "relative",
      flex: "1 1 auto",
      width: "100%",
      maxWidth: "none",
      height: "auto",
      minHeight: "32px",
      flexDirection: "row",
      justifyContent: "flex-start",
      padding: "0 1px 6px",
      border: "none",
      borderBottom: "1px solid rgba(255,255,255,.08)",
      borderRadius: "0",
      background: "transparent",
      boxShadow: "none",
    });
    Object.assign(trackWrap.style, {
      flex: "1 1 auto",
      minWidth: "",
      minHeight: "0",
      overflow: "auto",
      padding: "0",
      scrollBehavior: "",
      overscrollBehavior: "",
    });
    Object.assign(track.style, {
      minWidth: "",
      minHeight: "",
      width: "",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "",
      gap: "6px",
      padding: "6px 0",
    });
    Object.assign(classicNavigationRow.style, {
      flex: "0 0 30px",
      alignSelf: "center",
      width: "calc(100% - 12px)",
      height: "30px",
      display: "grid",
      gridTemplateColumns: "1fr 1fr",
      justifyContent: "center",
      alignItems: "center",
      gap: "4px",
      padding: "0 2px",
      boxSizing: "border-box",
      border: "1px solid rgba(var(--obrt-neutral-rgb, 148, 163, 184), .20)",
      borderRadius: "10px",
      background: "rgba(var(--obrt-surface-rgb, 15, 23, 42), .34)",
    });
    // Only the turn buttons: the drag handle is the grab strip above the header; the players have no row.
    classicNavigationRow.style.display = IS_GM ? "grid" : "none";
    for (const [button, text, label, primary] of [
      [btnPrev, "chevron-up.svg", "Turno precedente", false],
      [btnNext, "chevron-down.svg", "Turno successivo", true],
    ]) {
      setIconContent(button, text, { size: "16px" });
      button.title = label;
      button.setAttribute("aria-label", label);
      Object.assign(button.style, {
        flex: "",
        width: "100%",
        minWidth: "",
        height: "26px",
        minHeight: "",
        padding: "0 6px",
        border: primary ? "1px solid rgba(var(--obrt-accent-light-rgb), .58)" : "1px solid transparent",
        borderRadius: "8px",
        background: primary ? "rgba(var(--obrt-accent-rgb), .34)" : "transparent",
        boxShadow: primary ? "inset 0 1px 0 rgba(255,255,255,.10)" : "none",
        fontSize: "var(--obrt-fixed-md, 16px)",
      });
    }
    classicNavigationRow.replaceChildren(...(IS_GM ? [btnPrev, btnNext] : []));
    col.replaceChildren(trackerDragHandle, topRow, trackWrap, classicNavigationRow);
  }
  movementReadout.style.display = movementReadoutVisible && !compact ? "flex" : "none";
  applyHeaderLayoutPresentation(compact);
  applyToolbarLayoutPresentation(compact);
}

applyTrackerLayout();
// stile scrollbar (già presente, lo riutilizziamo)
function injectScrollbarStyles() {
  if (document.getElementById("tbp-scrollbar-style")) return;
  const s = document.createElement("style");
  s.id = "tbp-scrollbar-style";
  s.textContent = `
  .tbp-scroll::-webkit-scrollbar { width: 8px; height: 8px; }
  .tbp-scroll::-webkit-scrollbar-track { background: transparent; }
  .tbp-scroll::-webkit-scrollbar-thumb {
    background-color: rgba(var(--obrt-neutral-rgb, 148, 163, 184), 0.38);
    border-radius: 999px;
    border: 2px solid transparent;
    background-clip: padding-box;
  }
  .tbp-scroll:hover::-webkit-scrollbar-thumb { background-color: rgba(var(--obrt-neutral-rgb, 148, 163, 184), 0.58); }
  .tbp-scroll::-webkit-scrollbar-thumb:active { background-color: rgba(var(--obrt-neutral-rgb, 148, 163, 184), 0.76); }
  .tbp-scroll { scrollbar-width: thin; scrollbar-color: rgba(var(--obrt-neutral-rgb, 148, 163, 184), 0.38) transparent; }
  .tbp-scroll[data-compact-scroll="1"]::-webkit-scrollbar { height: 4px; }
  .tbp-scroll[data-compact-scroll="1"]::-webkit-scrollbar-thumb { background-color: rgba(var(--obrt-neutral-rgb, 148, 163, 184), .42); border-width: 1px; }
  .tbp-scroll[data-compact-scroll="1"]:hover::-webkit-scrollbar-thumb,
  .tbp-scroll[data-compact-scroll="1"].is-scrolling::-webkit-scrollbar-thumb { background-color: rgba(var(--obrt-neutral-rgb, 148, 163, 184), .58); }
  .tbp-scroll[data-compact-scroll="1"] { scrollbar-color: rgba(var(--obrt-neutral-rgb, 148, 163, 184), .42) transparent; }
  .tbp-scroll[data-compact-scroll="1"] {
    --tbp-fade-left: 0px;
    --tbp-fade-right: 0px;
    -webkit-mask-image: linear-gradient(to right, transparent 0, #000 var(--tbp-fade-left), #000 calc(100% - var(--tbp-fade-right)), transparent 100%);
    mask-image: linear-gradient(to right, transparent 0, #000 var(--tbp-fade-left), #000 calc(100% - var(--tbp-fade-right)), transparent 100%);
  }
  .tbp-scroll[data-compact-scroll="1"][data-fade-left="1"] { --tbp-fade-left: 28px; }
  .tbp-scroll[data-compact-scroll="1"][data-fade-right="1"] { --tbp-fade-right: 28px; }
  .tbp-scroll[data-compact-scroll="1"]:hover,
  .tbp-scroll[data-compact-scroll="1"].is-scrolling { scrollbar-color: rgba(var(--obrt-neutral-rgb, 148, 163, 184), .58) transparent; }
  `;
  document.head.appendChild(s);
}
injectScrollbarStyles();
trackWrap.classList.add("tbp-scroll");

// HP Memory: riempi HP mancanti dei token da memoria (all'avvio)
(async () => {
  const sceneEpoch = currentSceneEpoch();
  if (!isCurrentSceneEpoch(sceneEpoch)) return;
  try {
    await applyHPMemoryToSceneForMissingHP(sceneEpoch);
  } catch (err) {
    console.warn("[hpMemory] apply on mount:", err?.message || err);
  }
})();


// ——— HP Memory: riempi HP mancanti dei PG da memoria stanza
// opzionale: isola la rotellina (niente scroll “a cascata”)
let __compactScrollActivityTimer = null;
function markCompactCarouselScrolling() {
  if (!isCompactTrackerLayout()) return;
  trackWrap.classList.add("is-scrolling");
  window.clearTimeout(__compactScrollActivityTimer);
  __compactScrollActivityTimer = window.setTimeout(() => {
    trackWrap.classList.remove("is-scrolling");
  }, 850);
}
trackWrap.addEventListener("wheel", (event) => {
  event.stopPropagation();
  if (isCompactTrackerLayout() && Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
    event.preventDefault();
    trackWrap.scrollLeft += event.deltaY;
  }
  markCompactCarouselScrolling();
}, { passive: false });
trackWrap.addEventListener("scroll", () => {
  // The effects drawer is part of the strip: scrolling keeps it open.
  markCompactCarouselScrolling();
  updateCompactScrollFade();
}, { passive: true });

// The strip fades on the side where creatures are scrolled out of view (compactScrollFadeCore.js, styles above).
// Only presentation: it reads the scroll position and sets two data attributes.
function updateCompactScrollFade() {
  const edges = trackWrap.dataset.compactScroll === "1"
    ? compactScrollFadeEdges(trackWrap)
    : { left: false, right: false };
  if (edges.left) trackWrap.dataset.fadeLeft = "1";
  else delete trackWrap.dataset.fadeLeft;
  if (edges.right) trackWrap.dataset.fadeRight = "1";
  else delete trackWrap.dataset.fadeRight;
}
if (typeof ResizeObserver === "function") {
  // The strip's size (tracker resized) and the track's (cards added or removed) both change what is out of view.
  const compactScrollFadeObserver = new ResizeObserver(() => updateCompactScrollFade());
  compactScrollFadeObserver.observe(trackWrap);
  compactScrollFadeObserver.observe(track);
}


    // ===== Stato scena
    async function getSceneState() {
      const md = await OBR.scene.getMetadata();
      return md[STATE_KEY];
    }
    async function setSceneState(next, sceneEpoch = currentSceneEpoch(), options = {}) {
      if (!IS_GM || !__isCurrentSceneOperation(sceneEpoch, "scene-state-write")) return false;
      const commandId = options.commandId || nextInitiativeStateCommandId(options.kind || "set");
      const payload = options.payload || {
        kind: options.kind || (typeof next === "function" ? "reducer" : "patch"),
        ownedFields: options.ownedFields,
        patch: typeof next === "function" ? undefined : next,
        reducer: typeof next === "function" ? String(next) : undefined,
      };
      const result = typeof next === "function"
        ? await enqueueInitiativeStateReducer({
          commandId,
          reducer: next,
          ownedFields: options.ownedFields,
          expected: options.expected,
          payload,
          sceneEpoch,
          kind: options.kind || "reducer",
        })
        : await enqueueInitiativeStatePatch({
          commandId,
          patch: next,
          ownedFields: options.ownedFields,
          expected: options.expected,
          payload,
          sceneEpoch,
          kind: options.kind || "patch",
      });
      if (!__isCurrentSceneOperation(sceneEpoch, "scene-state-write")) return false;
      if (!initiativeStateResultApplied(result) && options.throwOnFailure) {
        const error = new Error(`initiative state command ${result?.status || "failed"}`);
        error.result = result;
        throw error;
      }
      return options.returnResult ? result : initiativeStateResultApplied(result);
    }

async function __unmountActiveTurnLabelRuntime() {
  __activeTurnLabelRuntimeEnabled = false;
  __activeTurnLabelDesired = null;
  __activeTurnLabelLatestKey = null;
  __activeTurnLabelRevision += 1;
  if (__activeTurnLabelRetryTimer !== null) {
    window.clearTimeout(__activeTurnLabelRetryTimer);
    __activeTurnLabelRetryTimer = null;
  }
  if (__activeTurnLabelPumpPromise) {
    await __activeTurnLabelPumpPromise.catch(() => {});
  }
}

async function __cleanupOwnedActiveTurnLabels() {
  const sceneEpoch = currentSceneEpoch();
  __activeTurnLabel = null;
  __activeTurnLabelInitialized = false;
  const locals = await OBR.scene.local.getItems((item) => (
    item.type === "LABEL" && !!item.metadata?.[ACTIVE_LABEL_META]
  )).catch(() => []);
  if (locals.length && __isCurrentSceneOperation(sceneEpoch, "active-label-cleanup")) {
    await OBR.scene.local.deleteItems(locals.map((item) => item.id));
  }
  if (!IS_GM || !__isCurrentSceneOperation(sceneEpoch, "active-label-cleanup")) return;
  const globals = await OBR.scene.items.getItems((item) => (
    item.type === "LABEL" && !!item.metadata?.[ACTIVE_LABEL_META]
  ));
  if (!__isCurrentSceneOperation(sceneEpoch, "active-label-cleanup")) return;
  if (globals.length) await OBR.scene.items.deleteItems(globals.map((item) => item.id));
}

function __reconcileActiveTurnLabelRuntime() {
  if (!__activeTurnLabelRuntimeEnabled || !IS_GM) return;
  const state = __latestInitiativeState;
  const activeId = Array.isArray(state?.order) ? state.order[state.current] : null;
  syncActiveTurnLabel(activeId);
}

    // ===== Hard reset dello stato iniziativa (quando non resta alcun token tracciato)
async function resetTrackerState(sceneEpoch = currentSceneEpoch()) {
  if (!__isCurrentSceneOperation(sceneEpoch, "tracker-state-reset")) return false;
  return setSceneState({
    order: [],
    current: 0,
    round: 1,
    seededGroups: {},   // azzera anche i seed per gruppi
  }, sceneEpoch, {
    kind: "hard-reset",
    ownedFields: ["order", "current", "round", "seededGroups"],
  });
}

// ===== Selezione + centratura viewport (robusta) =====
async function selectInScene(itemId, replace = true, sceneEpoch = currentSceneEpoch()) {
  // Solo il GM forza la selezione locale del token
  if (!IS_GM || !itemId || !__isCurrentSceneOperation(sceneEpoch, "scene-selection")) return;
  try {
    await OBR.player.select([itemId], replace);
  } catch {}
}


async function buildBiasedBBox(bounds, gridDpi, gridSpan = FOCUS_GRID_SPAN, minPadPx = FOCUS_MIN_PAD_PX) {
  const cx = (Number(bounds?.min?.x) + Number(bounds?.max?.x)) / 2;
  const cy = (Number(bounds?.min?.y) + Number(bounds?.max?.y)) / 2;

  const dpi = Math.max(1, Number(gridDpi) || FOCUS_FALLBACK_DPI);
  const focusSize = Math.max(1, dpi * gridSpan + 2 * minPadPx);

  return {
    min:   { x: cx - focusSize / 2, y: cy - focusSize / 2 },
    max:   { x: cx + focusSize / 2, y: cy + focusSize / 2 },
    width:  focusSize,
    height: focusSize,
    center: { x: cx, y: cy },
  };
}

async function centerOnItem(itemId, expectedNavigationRevision = null, sceneEpoch = currentSceneEpoch()) {
  if (!itemId || !__isCurrentSceneOperation(sceneEpoch, "viewport-focus")) return false;
  try {
    // A complete Event Hub snapshot already says whether the token exists; otherwise it is read as before.
    const snapshot = readSceneItemsSnapshot(sceneEpoch);
    const exists = snapshot.complete
      ? snapshot.items.some((item) => item?.id === itemId)
      : ((await OBR.scene.items.getItems([itemId])) || []).length > 0;
    if (!__isCurrentSceneOperation(sceneEpoch, "viewport-focus")) return false;
    if (!exists) return false;

    // The grid DPI is the scene's, cached with the active-turn label's and cleared when the grid changes.
    const cachedDpi = __activeTurnLabelDpi;
    const [raw, readDpi] = await Promise.all([
      OBR.scene.items.getItemBounds([itemId]),
      cachedDpi ?? OBR.scene.grid.getDpi().catch(() => null),
    ]);
    if (!__isCurrentSceneOperation(sceneEpoch, "viewport-focus")) return false;
    if (cachedDpi == null && Number(readDpi) > 0) __activeTurnLabelDpi = readDpi;
    const gridDpi = readDpi ?? FOCUS_FALLBACK_DPI;
    if (!raw) return false;

    const biased = await buildBiasedBBox(raw, gridDpi);
    if (
      expectedNavigationRevision !== null &&
      expectedNavigationRevision !== __navigationRevision
    ) {
      __initiativeDiag("viewport:focus-skipped-before-animate", {
        anchorId: itemId,
        navigationRevision: expectedNavigationRevision,
      });
      return false;
    }
    await OBR.viewport.animateToBounds(biased);
    return true;
  } catch (e) {
    console.warn("[initiative] centerOnItem failed:", e?.message || e);
    return false;
  }
}

function isAutoFocusEnabled(state = null) {
  const candidate = state && typeof state === "object"
    ? state
    : __latestInitiativeState;
  if (candidate?.ui && Object.hasOwn(candidate.ui, "autoFocus")) {
    return candidate.ui.autoFocus !== false;
  }
  return runtimeOptionsService.get(selectFollowActiveTurn);
}

async function selectAndFocus(itemId, autoFocus = true) {
  await selectInScene(itemId, true);
  if (autoFocus) await centerOnItem(itemId);
}

let __selectFocusDesired = null;
let __selectFocusPumpRunning = false;
let __selectFocusRunningKey = null;
let __selectFocusCompletedKey = null;
const VIEWPORT_FOCUS_SETTLE_MS = 220;
let __viewportFocusDesired = null;
let __viewportFocusTimer = null;
let __viewportFocusRunning = false;

function __scheduleViewportFocus(itemId, revision, sceneEpoch = currentSceneEpoch()) {
  __viewportFocusDesired = {
    itemId,
    revision,
    sceneEpoch,
    queuedAt: Date.now(),
  };
  if (__viewportFocusTimer !== null) {
    window.clearTimeout(__viewportFocusTimer);
    __viewportFocusTimer = null;
  }
  __initiativeDiag("viewport:focus-queued", {
    anchorId: itemId,
    navigationRevision: revision,
  });
  if (__viewportFocusRunning) return;
  __viewportFocusTimer = window.setTimeout(() => {
    __viewportFocusTimer = null;
    void __flushViewportFocus();
  }, VIEWPORT_FOCUS_SETTLE_MS);
}

async function __flushViewportFocus() {
  if (__viewportFocusRunning) return;
  const desired = __viewportFocusDesired;
  if (!desired) return;
  const expectedAnchorId = __resolveAnchorForActive(__activeIdForState(__latestInitiativeState));
  if (
    desired.revision !== __navigationRevision ||
    desired.itemId !== expectedAnchorId ||
    !__isCurrentSceneOperation(desired.sceneEpoch, "viewport-focus")
  ) {
    if (__viewportFocusDesired === desired) __viewportFocusDesired = null;
    __initiativeDiag("viewport:focus-skipped-stale", {
      anchorId: desired.itemId,
      expectedAnchorId,
      navigationRevision: desired.revision,
    });
    return;
  }

  __viewportFocusDesired = null;
  __viewportFocusRunning = true;
  __initiativeDiag("viewport:focus-start", {
    anchorId: desired.itemId,
    navigationRevision: desired.revision,
  });
  try {
    const animated = await centerOnItem(desired.itemId, desired.revision, desired.sceneEpoch);
    if (!animated) return;
    __initiativeDiag(
      desired.revision === __navigationRevision
        ? "viewport:focus-complete"
        : "viewport:focus-complete-stale",
    {
      anchorId: desired.itemId,
      navigationRevision: desired.revision,
    });
  } catch (err) {
    console.warn("[initiative] viewport focus queue error:", err?.message || err);
  } finally {
    __viewportFocusRunning = false;
    if (__viewportFocusDesired) {
      const elapsed = Date.now() - __viewportFocusDesired.queuedAt;
      const wait = Math.max(0, VIEWPORT_FOCUS_SETTLE_MS - elapsed);
      __viewportFocusTimer = window.setTimeout(() => {
        __viewportFocusTimer = null;
        void __flushViewportFocus();
      }, wait);
    }
  }
}

function queueSelectAndFocus(itemId, autoFocus = true) {
  const sceneEpoch = currentSceneEpoch();
  if (!__isCurrentSceneOperation(sceneEpoch, "selection-queue")) return;
  const expectedActiveId = __activeIdForState(__latestInitiativeState);
  if (expectedActiveId && itemId !== expectedActiveId) {
    __initiativeDiag("selection:skipped-stale", {
      activeId: itemId,
      expectedActiveId,
      navigationRevision: __navigationRevision,
    });
    return;
  }
  const anchorId = __resolveAnchorForActive(itemId);
  if (!anchorId) return;
  const requestKey = `${sceneEpoch}\u0000${__navigationRevision}\u0000${anchorId}\u0000${autoFocus ? "1" : "0"}`;
  if (
    requestKey === __selectFocusDesired?.key ||
    requestKey === __selectFocusRunningKey ||
    requestKey === __selectFocusCompletedKey
  ) {
    __initiativeDiag("selection:skipped-duplicate", {
      activeId: itemId,
      anchorId,
      navigationRevision: __navigationRevision,
    });
    return;
  }
  __selectFocusDesired = {
    itemId: anchorId,
    autoFocus,
    revision: __navigationRevision,
    sceneEpoch,
    key: requestKey,
  };
  __initiativeDiag("selection:queued", {
    activeId: itemId,
    anchorId,
    autoFocus,
    navigationRevision: __navigationRevision,
  });
  if (IS_GM) {
    __setTrackerSelection([anchorId]);
    __initiativeDiag("selection:optimistic", {
      anchorId,
      navigationRevision: __navigationRevision,
    });
  }
  // Lot L16: a player's view never follows a hidden token (its position stays the GM's secret, met or not).
  const hiddenFromPlayerView = !IS_GM && __activeLabelEntriesById.get(anchorId)?.hiddenToken === true;
  // Online room profile (audit online, O2a): a player's view follows the turn when that player's own Segui is on,
  // whatever the GM's. The Table profile keeps the table screen on the GM's Segui, as always.
  const followsTurn = !IS_GM && runtimeOptionsService.get(selectOnlineRoomProfile)
    ? runtimeOptionsService.get(selectPlayerFollowActiveTurn) === true
    : autoFocus;
  if (followsTurn && !hiddenFromPlayerView) {
    __scheduleViewportFocus(anchorId, __navigationRevision, sceneEpoch);
  } else {
    __viewportFocusDesired = null;
    if (__viewportFocusTimer !== null) {
      window.clearTimeout(__viewportFocusTimer);
      __viewportFocusTimer = null;
    }
  }
  if (__selectFocusPumpRunning) return;

  __selectFocusPumpRunning = true;
  void (async () => {
    try {
      while (__selectFocusDesired) {
        const desired = __selectFocusDesired;
        __selectFocusDesired = null;
        if (
          desired.revision !== __navigationRevision ||
          !__isCurrentSceneOperation(desired.sceneEpoch, "selection-queue")
        ) continue;
        __selectFocusRunningKey = desired.key;

        __initiativeDiag("selection:select-start", {
          anchorId: desired.itemId,
          navigationRevision: desired.revision,
        });
        await selectInScene(desired.itemId, true, desired.sceneEpoch);
        if (!__isCurrentSceneOperation(desired.sceneEpoch, "selection-queue")) continue;
        __initiativeDiag("selection:select-complete", {
          anchorId: desired.itemId,
          navigationRevision: desired.revision,
        });
        if (desired.revision === __navigationRevision) {
          __selectFocusCompletedKey = desired.key;
        }
        __selectFocusRunningKey = null;
      }
    } catch (err) {
      __selectFocusCompletedKey = null;
      console.warn("[initiative] select/focus queue error:", err?.message || err);
    } finally {
      __selectFocusRunningKey = null;
      __selectFocusPumpRunning = false;
      if (__selectFocusDesired) {
        const desired = __selectFocusDesired;
        __selectFocusDesired = null;
        queueSelectAndFocus(desired.itemId, desired.autoFocus);
      }
    }
  })();
}

// Restituisce l'ID del token reale a cui ancorare la label (null se virtuale)
// An Epic Action is its boss's turn (lot L20): the label, the selection and the view go on the boss. They vanished for
// the whole Epic Action.
function __resolveAnchorForActive(activeId) {
  if (!activeId) return null;
  if (isEpicActionId && isEpicActionId(activeId)) {
    const bossId = __activeLabelEntriesById.get(activeId)?.epicBossId || String(activeId).split("::")[1] || "";
    return bossId || null;
  }
  if (isLairId && isLairId(activeId)) return null;             // Tana è virtuale
  const { baseId } = splitParagonId(activeId);                  // paragon -> base
  return baseId || activeId;
}

// Trova la label attiva esistente (identificata dal nostro metadata)
// The turn label follows its token's position and goes with it when the token is deleted, but it never turns, scales
// or is copied with it: a token turned to show Prono turned the text too, and a copy carried a second label.
const ACTIVE_LABEL_DETACHED_BEHAVIORS = Object.freeze(["ROTATION", "SCALE", "COPY"]);

function __activeTurnLabelBehaviors(current) {
  return [...new Set([
    ...(Array.isArray(current) ? current : []).filter((behavior) => behavior !== "POSITION"),
    ...ACTIVE_LABEL_DETACHED_BEHAVIORS,
  ])];
}

async function __findExistingActiveLabel(sceneEpoch = currentSceneEpoch()) {
  if (!__isCurrentSceneOperation(sceneEpoch, "active-label")) return null;
  if (__activeTurnLabelInitialized) return __activeTurnLabel;
  return await __cleanupActiveTurnLabels(sceneEpoch);
}

let __mutatingActiveLabel = 0;
let __activeTurnLabelRevision = 0;
let __activeTurnLabelLatestKey = null;

function __activeTurnLabelWidth(text) {
  return Math.min(
    ACTIVE_LABEL_MAX_WIDTH,
    Math.max(72, Math.ceil(String(text ?? "").length * ACTIVE_LABEL_FONT * 0.58 + 24))
  );
}

function __activeTurnLabelPosition(anchor, bounds, dpi) {
  const minX = Number(bounds?.min?.x);
  const maxX = Number(bounds?.max?.x);
  const minY = Number(bounds?.min?.y);
  const centerX = Number.isFinite(minX) && Number.isFinite(maxX)
    ? (minX + maxX) / 2
    : Number(anchor?.position?.x) || 0;
  const topY = Number.isFinite(minY)
    ? minY
    : (Number(anchor?.position?.y) || 0) - (Math.max(1, Number(dpi) || 1) / 2);
  return {
    x: centerX,
    y: topY - ACTIVE_LABEL_GAP_PX,
  };
}

function __setActiveTurnLabelText(item, text) {
  const textValue = String(text ?? "");
  const width = __activeTurnLabelWidth(textValue);
  const prevTextStyle =
    (item.text && typeof item.text === "object" && item.text.style) || {};
  item.text = item.text && typeof item.text === "object" ? item.text : {};
  item.text.type = "PLAIN";
  item.text.plainText = textValue;
  item.text.width = width;
  item.text.height = ACTIVE_LABEL_HEIGHT;
  item.text.style = {
    ...prevTextStyle,
    padding: 0,
    fontFamily: '"Helvetica Neue", Helvetica, Arial, sans-serif',
    fontSize: ACTIVE_LABEL_FONT,
    fontWeight: 600,
    lineHeight: 1,
    textAlign: "CENTER",
    textAlignVertical: "MIDDLE",
    fillColor: "#f8fafc",
    fillOpacity: 1,
    strokeColor: "rgba(2,6,23,.55)",
    strokeWidth: 1,
  };
  item.style = {
    ...(item.style || {}),
    backgroundColor: ACTIVE_LABEL_BG,
    backgroundOpacity: ACTIVE_LABEL_BG_OPACITY,
    cornerRadius: ACTIVE_LABEL_HEIGHT / 2,
    pointerWidth: ACTIVE_LABEL_POINTER_WIDTH,
    pointerHeight: ACTIVE_LABEL_POINTER_HEIGHT,
    pointerDirection: "DOWN",
    maxViewScale: ACTIVE_LABEL_MAX_VIEW_SCALE,
  };
}

async function upsertActiveTurnLabel(
  anchorId,
  displayText,
  anchorSnapshot = null,
  revision = __activeTurnLabelRevision,
  sceneEpoch = currentSceneEpoch(),
  anchorHidden = null,
) {
  if (!__isCurrentSceneOperation(sceneEpoch, "active-label")) return;
  const textStr = String(displayText ?? "");
  const existing = await __findExistingActiveLabel(sceneEpoch);
  if (!__isCurrentSceneOperation(sceneEpoch, "active-label") || revision !== __activeTurnLabelRevision) return;

  if (!anchorId) {
    if (existing && existing.visible !== false) {
      await OBR.scene.items.updateItems([existing.id], (list) => {
        const item = list[0];
        if (!item) return;
        item.visible = false;
        item.locked = true;
        item.disableHit = true;
        item.disableAttachmentBehavior = (item.disableAttachmentBehavior || [])
          .filter((behavior) => behavior !== "POSITION");
      });
      existing.visible = false;
      existing.disableAttachmentBehavior = (existing.disableAttachmentBehavior || [])
        .filter((behavior) => behavior !== "POSITION");
    }
    return;
  }

  const dpi = __activeTurnLabelDpi ?? await OBR.scene.grid.getDpi();
  if (!__isCurrentSceneOperation(sceneEpoch, "active-label") || revision !== __activeTurnLabelRevision) return;
  __activeTurnLabelDpi = dpi;
  const anchor = anchorSnapshot || (await OBR.scene.items.getItems([anchorId]))[0];
  if (!__isCurrentSceneOperation(sceneEpoch, "active-label") || revision !== __activeTurnLabelRevision) return;
  if (!anchor) {
    __activeTurnLabelLatestKey = null;
    return;
  }
  // OBR does not hide an attachment with its token: the label of a token hidden from the players is hidden too (the
  // GM still sees it faded, as the token).
  const labelVisible = !(anchorHidden ?? (anchor.visible === false || anchor.hiddenToken === true));

  let anchorBounds = null;
  try { anchorBounds = await OBR.scene.items.getItemBounds([anchorId]); } catch {}
  if (!__isCurrentSceneOperation(sceneEpoch, "active-label") || revision !== __activeTurnLabelRevision) return;
  const pos = __activeTurnLabelPosition(anchor, anchorBounds, dpi);

  if (!existing) {
    if (revision !== __activeTurnLabelRevision) return;
    __mutatingActiveLabel++;
    try {
      const labelWidth = __activeTurnLabelWidth(textStr);
      const item = buildLabel()
        .plainText(textStr)
        .width(labelWidth)
        .height(ACTIVE_LABEL_HEIGHT)
        .padding(0)
        .fontFamily('"Helvetica Neue", Helvetica, Arial, sans-serif')
        .fontSize(ACTIVE_LABEL_FONT)
        .fontWeight(600)
        .lineHeight(1)
        .textAlign("CENTER")
        .textAlignVertical("MIDDLE")
        .fillColor("#f8fafc")
        .strokeColor("rgba(2,6,23,.55)")
        .strokeWidth(1)
        .layer("TEXT")
        .position(pos)
        .attachedTo(anchorId)
        .disableAttachmentBehavior([...ACTIVE_LABEL_DETACHED_BEHAVIORS])
        .locked(true)
        .disableHit(true)
        .style({
          backgroundColor: ACTIVE_LABEL_BG,
          backgroundOpacity: ACTIVE_LABEL_BG_OPACITY,
          cornerRadius: ACTIVE_LABEL_HEIGHT / 2,
          pointerDirection: "DOWN",
          pointerWidth: ACTIVE_LABEL_POINTER_WIDTH,
          pointerHeight: ACTIVE_LABEL_POINTER_HEIGHT,
          maxViewScale: ACTIVE_LABEL_MAX_VIEW_SCALE,
        })
        .metadata({ [ACTIVE_LABEL_META]: { enabled: true } })
        .name("Turno attuale")
        .visible(labelVisible)
        .build();
      await OBR.scene.items.addItems([item]);
      if (!__isCurrentSceneOperation(sceneEpoch, "active-label") || revision !== __activeTurnLabelRevision) return;
      __activeTurnLabel = item;
    } finally {
      __mutatingActiveLabel--;
    }
    return;
  }

  if (revision !== __activeTurnLabelRevision) return;

  __mutatingActiveLabel++;
  try {
    // Attachment e posizione cambiano insieme, ricostruendo il legame col token.
    let labelFound = false;
    await OBR.scene.items.updateItems([existing.id], (list) => {
      const item = list[0];
      if (!item) return;
      labelFound = true;
      item.attachedTo = anchorId;
      item.position = pos;
      item.visible = labelVisible;
      item.layer = "TEXT";
      item.locked = true;
      item.disableHit = true;
      __setActiveTurnLabelText(item, textStr);
      item.disableAttachmentBehavior = __activeTurnLabelBehaviors(item.disableAttachmentBehavior);
    });
    // The label went with the token it was attached to (deleted): the error clears the cache and the pump's retry
    // makes a new one, instead of marking a label that no longer exists as shown.
    if (!labelFound) throw new Error("active-turn-label-missing");
    if (!__isCurrentSceneOperation(sceneEpoch, "active-label") || revision !== __activeTurnLabelRevision) return;
    existing.attachedTo = anchorId;
    existing.position = pos;
    existing.visible = labelVisible;
    existing.disableAttachmentBehavior = __activeTurnLabelBehaviors(existing.disableAttachmentBehavior);
    __setActiveTurnLabelText(existing, textStr);
    __activeTurnLabel = existing;
  } catch (err) {
    __activeTurnLabelInitialized = false;
    __activeTurnLabel = null;
    throw err;
  } finally {
    __mutatingActiveLabel--;
  }
}
async function __pumpActiveTurnLabel() {
  if (__activeTurnLabelPumpRunning) return;
  __activeTurnLabelPumpRunning = true;
  let failedDesired = null;
  try {
    while (__activeTurnLabelDesired) {
      const desired = __activeTurnLabelDesired;
      __activeTurnLabelDesired = null;
      failedDesired = desired;
      if (
        desired.revision !== __activeTurnLabelRevision ||
        desired.navigationRevision !== __navigationRevision ||
        !__isCurrentSceneOperation(desired.sceneEpoch, "active-label")
      ) {
        __initiativeDiag("label:skipped-superseded", {
          anchorId: desired.anchorId,
          labelRevision: desired.revision,
          navigationRevision: desired.navigationRevision,
        });
        continue;
      }
      __initiativeDiag("label:update-start", {
        anchorId: desired.anchorId,
        text: desired.text,
        labelRevision: desired.revision,
      });
      await upsertActiveTurnLabel(
        desired.anchorId,
        desired.text,
        desired.anchor,
        desired.revision,
        desired.sceneEpoch,
        desired.anchorHidden,
      );
      __initiativeDiag("label:update-complete", {
        anchorId: desired.anchorId,
        text: desired.text,
        labelRevision: desired.revision,
      });
      failedDesired = null;
    }
  } catch (err) {
    __activeTurnLabelLatestKey = null;
    if (failedDesired && !__activeTurnLabelDesired) __activeTurnLabelDesired = failedDesired;
    console.warn("[active-label] update queue error:", err?.message || err);
  } finally {
    __activeTurnLabelPumpRunning = false;
    if (__activeTurnLabelDesired) {
      if (__activeTurnLabelRetryTimer === null) {
        __activeTurnLabelRetryTimer = window.setTimeout(() => {
          __activeTurnLabelRetryTimer = null;
          __startActiveTurnLabelPump();
        }, 250);
      }
    }
  }
}

function __startActiveTurnLabelPump() {
  if (__activeTurnLabelPumpPromise) return __activeTurnLabelPumpPromise;
  const operation = __pumpActiveTurnLabel();
  __activeTurnLabelPumpPromise = operation;
  void operation.then(() => {
    if (__activeTurnLabelPumpPromise === operation) __activeTurnLabelPumpPromise = null;
  }, () => {
    if (__activeTurnLabelPumpPromise === operation) __activeTurnLabelPumpPromise = null;
  });
  return operation;
}

function syncActiveTurnLabel(activeId) {
  if (!IS_GM || !__activeTurnLabelRuntimeEnabled) return;
  const anchorId = __resolveAnchorForActive(activeId);
  const activeEntry =
    __activeLabelEntriesById.get(activeId) ||
    __activeLabelEntriesById.get(anchorId);
  const labelName = activeEntry?.name
    ? __safeBaseName(activeEntry.name)
    : "Turno";
  const text = ACTIVE_LABEL_TEXT_FMT(labelName);
  const key = `${anchorId || ""}\u0000${text}`;
  // A token shown or hidden during its turn shows or hides its label: the render after the change comes back here.
  const anchorEntry = __activeLabelEntriesById.get(anchorId) || activeEntry;
  const anchorHidden = anchorEntry ? anchorEntry.hiddenToken === true : null;
  const labelKey = anchorHidden ? `${key}|hidden` : key;
  if (__activeTurnLabelLatestKey === labelKey) return;

  __activeTurnLabelLatestKey = labelKey;
  const revision = ++__activeTurnLabelRevision;
  __activeTurnLabelDesired = {
    anchorId,
    text,
    anchor: activeEntry?.position ? activeEntry : null,
    anchorHidden,
    revision,
    navigationRevision: __navigationRevision,
    sceneEpoch: currentSceneEpoch(),
  };
  __initiativeDiag("label:queued", {
    activeId,
    anchorId,
    text,
    labelRevision: revision,
  });

  if (!__activeTurnLabelPumpRunning) __startActiveTurnLabelPump();
}
function __scheduleNavigationStateFlush() {
  if (__navigationFlushTimer !== null) clearTimeout(__navigationFlushTimer);
  const elapsed = Date.now() - __navigationDesiredAt;
  const wait = Math.max(0, NAVIGATION_WRITE_SETTLE_MS - elapsed);
  __navigationFlushTimer = setTimeout(() => {
    __navigationFlushTimer = null;
    void __flushNavigationState();
  }, wait);
}

async function __flushNavigationState() {
  if (__navigationPumpRunning) return;
  const desired = __navigationDesiredState;
  const sceneEpoch = __navigationDesiredEpoch ?? currentSceneEpoch();
  if (!desired) return;

  __navigationDesiredState = null;
  __navigationDesiredEpoch = null;
  if (!__isCurrentSceneOperation(sceneEpoch, "navigation-flush")) return;
  __initiativeTemporalLane.recover("navigation");
  __navigationPumpRunning = true;
  const flushNavigationRevision = __navigationRevision;
  __initiativeDiag("navigation:flush-start", {
    activeId: __activeIdForState(desired),
    round: desired.round,
    current: desired.current,
    navigationRevision: __navigationRevision,
  });
  try {
    const applied = await setSceneState({
      order: desired.order,
      current: desired.current,
      round: desired.round,
      collapsed: desired.collapsed,
    }, sceneEpoch, {
      kind: "advance-turn",
      ownedFields: ["order", "current", "round", "collapsed"],
      commandId: `initiative-navigation:${sceneEpoch}:${flushNavigationRevision}`,
      payload: {
        kind: "advance-turn",
        order: desired.order,
        current: desired.current,
        round: desired.round,
        collapsed: desired.collapsed,
      },
      returnResult: true,
      throwOnFailure: true,
    });
    if (!initiativeStateResultApplied(applied)) return;
    if (applied.status === "duplicate" || applied.status === "unchanged") {
      __initiativeDiag("navigation:side-effects-skipped-noop", {
        status: applied.status,
        navigationRevision: flushNavigationRevision,
      });
      return;
    }
    if (!__isCurrentSceneOperation(sceneEpoch, "navigation-flush")) return;
    const desiredActiveId = __activeIdForState(desired);
    const latestActiveId = __activeIdForState(__latestInitiativeState);
    const suppressTurnNotice = shouldSuppressTurnNoticeBroadcast({
      flushRevision: flushNavigationRevision,
      currentRevision: __navigationRevision,
      hasPendingNavigation: !!__navigationDesiredState,
      flushedActiveId: desiredActiveId,
      latestActiveId,
    });
    if (!suppressTurnNotice) {
      void broadcastTurnNotice(desired, sceneEpoch, { source: "navigation" }).catch((err) => {
        console.warn("[turn-notice] navigation broadcast error:", err?.message || err);
      });
    } else {
      __initiativeDiag("turn-notice:skipped-superseded", {
        activeId: desiredActiveId,
        latestActiveId,
        flushNavigationRevision,
        navigationRevision: __navigationRevision,
      });
    }
    if (!__navigationDesiredState && desiredActiveId === latestActiveId) {
      syncActiveTurnLabel(desiredActiveId);
    }
    __initiativeDiag("navigation:flush-complete", {
      activeId: desiredActiveId,
      navigationRevision: __navigationRevision,
    });
  } catch (err) {
    console.warn("[initiative] navigation queue error:", err?.message || err);
    if (!__navigationDesiredState) {
      __optimisticNavigationDigest = null;
      __lastNavigationAt = 0;
      try {
        __latestInitiativeState = await getSceneState();
        if (!__isCurrentSceneOperation(sceneEpoch, "navigation-error")) return;
        await renderAll("navigation-error");
      } catch (reconcileErr) {
        console.warn("[initiative] navigation reconcile error:", reconcileErr?.message || reconcileErr);
      }
    }
  } finally {
    __navigationPumpRunning = false;
    if (__navigationDesiredState) __scheduleNavigationStateFlush();
  }
}

function queueNavigationState(next, sceneEpoch = currentSceneEpoch()) {
  __navigationDesiredState = next;
  __navigationDesiredEpoch = sceneEpoch;
  __navigationDesiredAt = Date.now();
  __initiativeDiag("navigation:queued", {
    activeId: __activeIdForState(next),
    round: next?.round,
    current: next?.current,
    navigationRevision: __navigationRevision,
  });
  __scheduleNavigationStateFlush();
}
function __matchesLatestActiveTurn(state) {
  if (!__latestInitiativeState) return true;
  return (
    __activeIdForState(state) === __activeIdForState(__latestInitiativeState) &&
    Math.floor(Number(state?.current) || 0) === Math.floor(Number(__latestInitiativeState?.current) || 0) &&
    Math.max(1, Math.floor(Number(state?.round) || 1)) ===
      Math.max(1, Math.floor(Number(__latestInitiativeState?.round) || 1))
  );
}

function __conditionActorId(id) {
  if (!id || isLairId(id) || isEpicActionId(id)) return null;
  return splitParagonId(id).baseId || null;
}

function __forwardConditionTurnBoundaries(previous, next, directionHint = 0, mark = null) {
  if (directionHint < 0 || !previous || !next) return [];
  if (previous.order.length !== next.order.length) return [];
  if (previous.order.some((id, index) => id !== next.order[index])) return [];

  const length = next.order.length;
  // From the furthest turn already reached: after ◀, the ▶ that comes back does not count the same ends again.
  const previousOrdinal = Math.max(
    ((previous.round - 1) * length) + previous.current,
    initiativeTurnMarkOrdinal(mark, next.order),
  );
  const nextOrdinal = ((next.round - 1) * length) + next.current;
  const distance = nextOrdinal - previousOrdinal;
  if (distance <= 0 || distance > 1000) return [];

  const boundaries = [];
  for (let ordinal = previousOrdinal; ordinal < nextOrdinal; ordinal += 1) {
    const endingActorId = __conditionActorId(next.order[ordinal % length]);
    const startingActorId = __conditionActorId(next.order[(ordinal + 1) % length]);
    if (endingActorId) {
      boundaries.push({
        phase: "end",
        actorId: endingActorId,
        turnKey: initiativeTurnKeyAtOrdinal(next.order, ordinal),
      });
    }
    if (startingActorId) {
      boundaries.push({
        phase: "start",
        actorId: startingActorId,
        turnKey: initiativeTurnKeyAtOrdinal(next.order, ordinal + 1),
      });
    }
  }
  return boundaries;
}

function __conditionDirectionHintFor(state) {
  const hint = __conditionNavigationHint;
  if (!hint) return 0;
  const matches =
    hint.round === Math.max(1, Math.floor(Number(state?.round) || 1)) &&
    hint.current === Math.floor(Number(state?.current) || 0) &&
    hint.activeId === __activeIdForState(state);
  if (!matches) return 0;
  __conditionNavigationHint = null;
  return hint.direction;
}

function __isStaleNavigationState(state) {
  const inNavigationGrace =
    __lastNavigationAt > 0 &&
    (Date.now() - __lastNavigationAt) < NAVIGATION_STALE_GRACE_MS;
  if (!__navigationPumpRunning && !__navigationDesiredState && !inNavigationGrace) return false;
  const expectedId = __activeIdForState(__latestInitiativeState);
  const receivedId = __activeIdForState(state);
  return !!expectedId && receivedId !== expectedId;
}
function handoffFocusToCanvas() {
  try {
    // togli il focus da qualunque cosa nel plugin
    if (document.activeElement && document.activeElement.blur) {
      document.activeElement.blur();
    }
  } catch {}
  // prova a riportare il focus alla finestra host (funziona in molti browser se chiamato su gesto utente)
  try { window.top && window.top.focus && window.top.focus(); } catch {}
}

async function closeOpenEditors() {
  const wasSuspended = __suspendRenders;
  __suspendRenders = true;                // congela i render durante la chiusura
  try {
    const openInit = document.querySelector('[data-init-editing="1"]');
    if (openInit && typeof openInit.__commitFn === "function") {
      await openInit.__commitFn();
    }
    const openHP = document.querySelector('[data-hp-editing="1"]');
    if (openHP && typeof openHP.__commitFn === "function") {
      await openHP.__commitFn();
    }
  } catch (e) {
    console.warn("[edit] closeOpenEditors", e?.message || e);
  } finally {
    __suspendRenders = wasSuspended;      // ← ripristina come prima
  }
}

let __arrowProxyUntil = 0;
function armArrowProxy() {
  __arrowProxyUntil = Date.now() + ARROW_PROXY_WINDOW_MS;
}

let __ignoreDocClickUntil = 0;
function armDocClickIgnore(ms = 250) {
  __ignoreDocClickUntil = Date.now() + ms;
}

async function nudgeSelectionBy(dxCells, dyCells, doubleStep = false) {
  const sel = await OBR.player.getSelection();
  if (!sel || sel.length === 0) return;

  const dpi = await OBR.scene.grid.getDpi(); // 1 cella in px
  const step = (doubleStep ? 2 : 1) * dpi;

  // leggiamo posizioni correnti
  const items = await OBR.scene.items.getItems(sel);
  // nuova posizione
  const newPos = items.map((it) => ({
    x: it.position.x + dxCells * step,
    y: it.position.y + dyCells * step,
  }));

  // aggiorniamo
  await OBR.scene.items.updateItems(items, (draft) => {
    for (let i = 0; i < draft.length; i++) {
      draft[i].position.x = newPos[i].x;
      draft[i].position.y = newPos[i].y;
    }
  });
}

    // ===== Image URL dal token
    function getTokenImageUrl(it) {
      return tokenPortraitUrl(it) || null;
    }

function entryFromSceneItem(it, characterBuildBySourceId = null, dancingOwner = null) {
  const meta = it?.metadata?.[META_KEY];
  if (!it?.id || !meta || (!dancingOwner && meta.inInitiative !== true) || isSharedHpInitiativeExcluded(it)) return null;
  const initiativeCard = theftProfile(getInitiativeCard(it),it);
  const safeConditions = __safeConditions(meta.conditions);
  const conditions = appendClassFeatureConditionInstances(
    {
      ...safeConditions,
      // Le card devono consumare la stessa normalizzazione delle pill mappa:
      // questo proietta anche i vecchi effetti Arma Sacra nella condizione
      // canonica Accecato, senza riscrivere il metadata durante il render.
      instances: getEffectiveConditionInstances(safeConditions),
    },
    meta[CLASS_FEATURE_STATE_FIELD],
    CLASS_FEATURE_BY_ID,
    __latestInitiativeState?.round ?? null,
    initiativeCard.characterBuild,
    characterBuildBySourceId,
  );
  return {
    conditions: {
      ...conditions,
      instances: conditions.instances.map((instance) => {
        if (!instance || typeof instance !== "object" || instance.resourceDie) return instance;
        const sourceBuild = characterBuildBySourceId?.get?.(String(instance.sourceId || "").trim())
          || initiativeCard.characterBuild;
        const resourceDie = classFeatureConditionResourceDie(instance, sourceBuild);
        return resourceDie ? { ...instance, resourceDie } : instance;
      }),
    },
    id: it.id,
    name: it.name || "Unnamed",
    ...(meta.spellPack?.group ? {summonGroup:meta.spellPack.group} : {}),
    characterBuild: initiativeCard.characterBuild,
    position: it.position ? { x: it.position.x, y: it.position.y } : null,
    initiative: (meta.epic ? LAIR_INITIATIVE : (Number(meta.initiative) || 0)),
    initTouched: meta.initTouched === true,
    ...(dancingOwner ? {dancingAfter:dancingOwner.id,initiative:dancingOwner.initiative,initTouched:true} : {}),
    ...(hasReflexes(initiativeCard,conditions.instances) ? {thiefReflexes:true} : {}),
    portrait: getTokenImageUrl(it),
    // Lot L16 (D10): one fallback for what is shown, "neutral" as on the map and in the players' projection. The
    // group key keeps the old "ally" one (groupAttitude): the groups already seeded in the scene state use it.
    attitude: meta.attitude || "neutral",
    groupAttitude: meta.attitude || "ally",
    // Lot L16: a token the GM keeps hidden, which the players never see in the tracker.
    hiddenToken: it.visible === false,
    // Online room profile only (lot O3): the player who plays it, as the card shows it (null in the Table profile).
    assignedPlayer: __onlineRoomProfile()
      ? cardPlayerAssignment(meta.assignedPlayer, { selfId: __selfPlayerId(), isGm: IS_GM })
      : null,
    // A player's screen in the Online room profile: only their own sheet, no reaction indicator
    // (initiativeCardSheetAccessCore.js).
    onlinePlayerView: !IS_GM && __onlineRoomProfile(),
    hp: (meta.hp ?? null),
    hpMax: (meta.hpMax ?? null),
    tempHp: (meta.tempHp ?? null),
    // Lot L4 of the tracker UI study: alive, down (KO) or dead (skull), from the real HP before the players'
    // projection strips them (D3a); the state at 0 HP and the condition Morto let syncTrackerHPNow draw the right
    // badge between two renders; a PC's death saves for the card.
    // Decision S4 of docs/STUDIO_STABILIZZARE_E_GRUPPO_DALLE_SCHEDE.md: a recurring ally rolls death saves as a PC does.
    rollsDeathSaves: rollsDeathSaves(meta),
    vitalState: trackerVitalState({ attitude: meta.attitude, hp: meta.hp, hpMax: meta.hpMax, conditions: meta.conditions,
      deathSaves: rollsDeathSaves(meta) }),
    vitalStateAtZero: trackerVitalStateAtZero({ attitude: meta.attitude, conditions: meta.conditions, deathSaves: rollsDeathSaves(meta) }),
    deadByCondition: isDeadByCondition(meta.conditions),
    deathSaves: meta.deathSaves ?? null,
    isEpic: !!meta.epic,
    paragonActions:
      (meta.paragon && Number(meta.paragon.actions) > 0)
        ? Math.max(1, Math.floor(Number(meta.paragon.actions)))
        : 0,
    legendary:
      (meta.legendary && typeof meta.legendary === "object")
        ? { max: Number(meta.legendary.max) || 0, current: Math.max(0, Number(meta.legendary.current) || 0) }
        : { max: 0, current: 0 },
    legendaryResistances: (() => {
      if (!meta.legendary || Number(meta.legendary.max) <= 0) return { max: 0, current: 0 };
      const stored = meta.legendaryResistances;
      const max = stored && typeof stored === "object"
        ? Math.max(0, Math.floor(Number(stored.max) || 0))
        : DEFAULT_LEGENDARY_RESISTANCES;
      const current = stored && typeof stored === "object"
        ? Math.max(0, Math.min(max, Math.floor(Number(stored.current) || 0)))
        : max;
      return { max, current };
    })(),
    bossActionBinding: initiativeCard.bossActionBinding || null,
    // Lot Q4 of docs/STUDIO_INFO_RAPIDE_PG.md: a character's AC (a form's while it lasts), passive Perception and spell
    // save DC for the sheet icon's tooltip, on the GM's client only.
    sheetGlance: IS_GM && meta.attitude === "pc" ? {
      armorClass: transformationArmorClassView(initiativeCard, meta).armorClass,
      passivePerception: initiativeCard.passivePerception ?? null,
      spellSaveDC: initiativeCard.spellSaveDC ?? null,
    } : null,
    // docs/STUDIO_INFO_SULLE_CARD.md: the AC, spell save DC and saves of every creature, for the band the GM holds up
    // on the cards; on the GM's client only.
    cardPeek: IS_GM ? cardPeekValues(it) : null,
    // docs/STUDIO_POPOUT_STATBLOCK.md: a monster with its stat block in this browser (GM only), for its popout.
    hasStatblock: IS_GM && pcAttackHasStatblock(it),
    // ⚡ lists the quick actions, then the favourite spells of the character's spellbook.
    quickActions: IS_GM
      ? spellbookTrackerQuickActions(initiativeCard)
      : spellbookTrackerQuickActions(initiativeCard).filter((action) => action?.kind !== "feature"),
    spellbookMenu: IS_GM ? spellbookMenuSections(initiativeCard) : [],
    // The card's attack console launcher (🗡️): the GM's, when the console has something to show.
    pcAttackConsole: IS_GM ? trackerHasConsoleEntries(initiativeCard) : false,
    dedicatedCompanion: IS_GM && !!animalStats(meta),
    classFeatures: IS_GM
      ? buildClassFeatureContextEntries(
        initiativeCard,
        meta[CLASS_FEATURE_STATE_FIELD],
        __latestInitiativeState?.round ?? null,
      )
      : [],
    spells: getVisibleSpellsFromItem(it),
    isConcentrating: !!(meta[CONC_META_KEY] &&
                        typeof meta[CONC_META_KEY] === "object" &&
                        Object.keys(meta[CONC_META_KEY]).length > 0),
    concSpellKey: (() => {
      const conc = meta[CONC_META_KEY];
      if (!conc || typeof conc !== "object") return null;
      const keys = Object.keys(conc);
      return keys.length ? keys[0] : null;
    })(),
    // The spell's name as cast: the key above is its lowercase lookup form.
    concSpellName: (() => {
      const conc = meta[CONC_META_KEY];
      if (!conc || typeof conc !== "object") return null;
      const [key] = Object.keys(conc);
      return key ? String(conc[key]?.name || "").trim() || key : null;
    })(),
    // Its instance and spell (05/12): the caster's concentration pill opens the spell's actions with its ⚡ (Hunter's
    // Mark whose creature is gone: only the caster's pill is left to move it).
    concInstanceId: (() => {
      const conc = meta[CONC_META_KEY];
      if (!conc || typeof conc !== "object") return null;
      const [key] = Object.keys(conc);
      return key ? String(conc[key]?.instanceId || "").trim() || null : null;
    })(),
    concSpellId: (() => {
      const conc = meta[CONC_META_KEY];
      if (!conc || typeof conc !== "object") return null;
      const [key] = Object.keys(conc);
      return key ? String(conc[key]?.spellId || "").trim() || null : null;
    })(),
  };
}

// ===== Leggi token tracciati (senza ordinare qui)
async function readEntries(items = null) {
  const sourceItems = Array.isArray(items)
    ? items
    : await OBR.scene.items.getItems();
  const out = [];
  const seen = new Set();
  const characterBuildBySourceId = new Map(
    sourceItems
      .filter((item) => item?.id)
      .map((item) => [item.id, getInitiativeCard(item).characterBuild])
  );
  const beasts = rangerTrackerCompanions(sourceItems, { isGM: IS_GM });
  const linkedIds = new Set(Array.from(beasts.values(), row => row.itemId));
  const sharedHpCounts = new Map();
  for (const item of sourceItems) {
    const sourceId = item.metadata?.[META_KEY]?.sharedHpSourceId;
    if (sourceId) sharedHpCounts.set(sourceId, (sharedHpCounts.get(sourceId) || 0) + 1);
  }

  for (const it of sourceItems) {
    if (seen.has(it?.id)) continue;
    const source=followingOwner(it.metadata?.[META_KEY]);
    const bard=source && sourceItems.find(i=>i.id===source && i.metadata?.[META_KEY]?.inInitiative===true && !isSharedHpInitiativeExcluded(i));
    const owner=bard && {id:bard.id,initiative:bard.metadata[META_KEY].epic?LAIR_INITIATIVE:Number(bard.metadata[META_KEY].initiative)||0};
    const entry = entryFromSceneItem(it, characterBuildBySourceId, owner);
    if (!entry) continue;
    if (linkedIds.has(it.id)) continue;
    if (beasts.has(it.id)) entry.rangerBeast = beasts.get(it.id);
    const sharedHpMemberCount = sharedHpCounts.get(it.id) || 0;
    if (sharedHpMemberCount) {
      entry.sharedHpMemberCount = sharedHpMemberCount;
      entry.sharedHpTrackerVisibility = it.metadata?.[META_KEY]?.sharedHpTrackerVisibility || "gm";
      entry.sharedHpChildren = sharedHpTrackerChildren(sourceItems, it.id);
    }
    seen.add(it.id);
    out.push(entry);
  }
  return out;
}

// Unisce entries reali + lair (se attiva a stato)
async function getEntriesWithLair(state, items = null) {
  const base = await readEntries(items);
  // The Lair has a turn only beside creatures: alone it kept «Svuota iniziativa» from emptying the order.
  if (state?.lairEnabled && base.length) base.push(makeLairEntry());
  return base;
}

function __applyTrackerSelectionState(card) {
  const ids = Array.isArray(card?.__selectionItemIds) ? card.__selectionItemIds : [];
  const selectedCount = ids.filter((id) => __selectedSceneItemIds.has(id)).length;
  const fullySelected = ids.length > 0 && selectedCount === ids.length;
  const partlySelected = selectedCount > 0 && !fullySelected;
  card.dataset.selectionState = fullySelected ? "all" : partlySelected ? "partial" : "none";
  __syncTrackerCardStateClasses(card);
  if (card.__selectionBaseShadow == null) {
    card.__selectionBaseShadow = card.style.boxShadow || "";
  }

  if (card.dataset.compactCard === "1") {
    const glow = fullySelected
      ? "0 0 0 2px rgba(255,255,255,.96), 0 0 12px 4px rgba(255,255,255,.68), 0 0 22px 7px rgba(255,255,255,.30)"
      : partlySelected
        ? "0 0 0 1px rgba(255,255,255,.82), 0 0 9px 3px rgba(255,255,255,.48)"
        : "";
    card.style.boxShadow = [card.__selectionBaseShadow, glow].filter(Boolean).join(", ");
    card.style.outline = "none";
    card.style.outlineOffset = "";
    return;
  }

  const glow = fullySelected
    ? "0 0 0 2px rgba(255,255,255,.98), 0 0 11px 4px rgba(255,255,255,.92), 0 0 25px 9px rgba(255,255,255,.50)"
    : partlySelected
      ? "0 0 0 1px rgba(255,255,255,.84), 0 0 9px 3px rgba(255,255,255,.72), 0 0 19px 6px rgba(255,255,255,.32)"
      : "";
  card.style.boxShadow = [card.__selectionBaseShadow, glow].filter(Boolean).join(", ");
  card.style.outline = "none";
  card.style.outlineOffset = "";
}

function __setTrackerSelection(ids) {
  const next = new Set(Array.isArray(ids) ? ids.filter(Boolean) : []);
  if (next.size === __selectedSceneItemIds.size &&
      [...next].every((id) => __selectedSceneItemIds.has(id))) return;
  __selectedSceneItemIds = next;
  document.querySelectorAll("[data-tracker-card='1']").forEach(__applyTrackerSelectionState);
  document.querySelectorAll("[data-spell-board-token-companion='1'], [data-shared-hp-companion='1']")
    .forEach((element) => applySpellBoardTokenCompanionSelection(element, __selectedSceneItemIds));
}

// Summoned tokens with HP (Animate Objects…) are selected from their companion card like a creature card.
function __selectSpellBoardTokenCompanion(companion, event) {
  if (!companion?.itemId) return;
  void __selectTrackerEntry({ id: companion.itemId }, event);
}

// A summoned token with a sheet of its own (Mano arcana): a read-only popover, toggled like the creature card.
// Azioni on a spell token's row (Mano arcana): the background's turn prompt controller opens the popup of its actions,
// the one its caster's turn opens (callLightningTurnPromptController.js).
async function __openSpellBoardTokenCompanionActions(companion) {
  const itemId = String(companion?.itemId || "").trim();
  if (!itemId || !IS_GM) return;
  if (companion.rangerBeast) return openCompanionConsole(itemId);
  await OBR.broadcast.sendMessage(SPELL_TURN_PROMPT_ACTION_CHANNEL,
    { type: "open-board-token-actions", zoneItemId: itemId }, { destination: "LOCAL" }).catch((error) => {
    console.warn("[spell-board-token-actions] open:", error?.message || error);
  });
}

async function __openSpellBoardTokenCompanionCard(companion) {
  const itemId = String(companion?.itemId || "").trim();
  if (!itemId) return;
  if (companion.rangerBeast) return openInitiativeCardPopup({ id: itemId, attitude: companion.attitude });
  const popupId = `${ID}/spell-board-token-card`;
  if (!await beginTrackerPopoverToggle(popupId)) return;
  const anchorPosition = await getTrackerPopoverAnchor();
  try {
    await openTrackedPopover({
      id: popupId,
      url: `/spell-board-token-card.html?source=${encodeURIComponent(itemId)}`,
      width: 400,
      height: 330,
      anchorReference: "POSITION",
      anchorPosition,
      anchorOrigin: { horizontal: "LEFT", vertical: "TOP" },
      transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
      disableClickAway: true,
      marginThreshold: 12,
      hidePaper: true,
    });
    __openTrackerPopoverId = popupId;
  } catch (err) {
    __openTrackerPopoverId = "";
    console.warn("[spell-board-token-card] popover open error:", err?.message || err);
  }
}

async function __refreshTrackerSelectionFromScene() {
  if (__playerSelectionPollBusy) return;
  __playerSelectionPollBusy = true;
  try { __setTrackerSelection(await OBR.player.getSelection()); } catch {}
  finally { __playerSelectionPollBusy = false; }
}

async function __selectTrackerEntry(entry, event) {
  const ids = __selectionIdsForEntry(entry);
  if (!ids.length) return;
  const targetCardId = event?.currentTarget?.dataset?.itemId || entry.id;
  const additive = !!(event?.ctrlKey || event?.metaKey);
  const rangeRequested = !!event?.shiftKey;

  try {
    if (rangeRequested && __trackerSelectionAnchorId) {
      const cards = Array.from(document.querySelectorAll("[data-tracker-card='1']"));
      const anchorIndex = cards.findIndex((card) => card.dataset.itemId === __trackerSelectionAnchorId);
      const targetIndex = cards.findIndex((card) => card.dataset.itemId === targetCardId);
      if (anchorIndex >= 0 && targetIndex >= 0) {
        const start = Math.min(anchorIndex, targetIndex);
        const end = Math.max(anchorIndex, targetIndex);
        const rangeIds = Array.from(new Set(cards
          .slice(start, end + 1)
          .flatMap((card) => Array.isArray(card.__selectionItemIds) ? card.__selectionItemIds : [])
          .filter(Boolean)));
        if (rangeIds.length) {
          const next = additive
            ? new Set([...__selectedSceneItemIds, ...rangeIds])
            : new Set(rangeIds);
          __setTrackerSelection([...next]);
          await OBR.player.select(rangeIds, !additive);
          return;
        }
      }
    }

    if (!additive) {
      __setTrackerSelection(ids);
      await OBR.player.select(ids, true);
      __trackerSelectionAnchorId = targetCardId;
      return;
    }

    const allSelected = ids.every((id) => __selectedSceneItemIds.has(id));
    const next = new Set(__selectedSceneItemIds);
    for (const id of ids) {
      if (allSelected) next.delete(id);
      else next.add(id);
    }
    __setTrackerSelection([...next]);
    if (allSelected) await OBR.player.deselect(ids);
    else await OBR.player.select(ids, false);
    __trackerSelectionAnchorId = targetCardId;
  } catch (err) {
    console.warn("[initiative] tracker selection error:", err?.message || err);
    try { __setTrackerSelection(await OBR.player.getSelection()); } catch {}
  }
}

async function __mountTrackerSelectionSync() {
  if (__playerSelectionUnsubscribe) return;
  await __refreshTrackerSelectionFromScene();
  __playerSelectionUnsubscribe = OBR.player.onChange((player) => {
    if (Array.isArray(player?.selection)) __setTrackerSelection(player.selection);
  });
  __playerSelectionPollTimer = window.setInterval(__refreshTrackerSelectionFromScene, 1500);
}

// Collassa TUTTI i gruppi (len>1) tranne quello dell'elemento attivo
async function __applyAutoCollapse(entries, state, metadataRevision = null) {
  if (metadataRevision !== null && metadataRevision !== __initiativeMetadataRevision) {
    __initiativeDiag("collapse:skipped-stale", {
      activeId: __activeIdForState(state),
      metadataRevision,
      latestMetadataRevision: __initiativeMetadataRevision,
    });
    return false;
  }
  const { collapsed, changed } = __autoCollapseSnapshot(entries, state);
  if (changed) {
    await setSceneState(prev => {
      if (metadataRevision !== null && metadataRevision !== __initiativeMetadataRevision) {
        return prev;
      }
      return { ...(prev || {}), collapsed };
    });
    if (metadataRevision !== null && metadataRevision !== __initiativeMetadataRevision) {
      __initiativeDiag("collapse:skipped-stale", {
        activeId: __activeIdForState(state),
        metadataRevision,
        latestMetadataRevision: __initiativeMetadataRevision,
      });
      return false;
    }
  }
  __initiativeDiag(changed ? "collapse:changed" : "collapse:unchanged", {
    activeId: __activeIdForState(state),
  });
  return changed;
}

// Slate payload minimale per un'etichetta monoriga
function _mkSlateParagraph(text) {
  return [{ type: "paragraph", children: [{ text: String(text || "") }] }];
}

// --- Grouping per propagazione: identico alle tab visive ---
function _groupKeyFromEntry(e) {
  if (e.summonGroup) return __groupKey(e);
  const { base } = _parseIndexedName(e.name || "");
  return `${e.groupAttitude || e.attitude || "ally"}${__GROUP_SEP}${base}`;
}

async function _getGroupForItemId(itemId) {
  const entries = await readEntries();
  const me = entries.find(x => x.id === itemId);
  if (!me) return { key: null, members: [], me: null, entries };
  const key = _groupKeyFromEntry(me);
  const members = entries.filter(x => _groupKeyFromEntry(x) === key).map(x => x.id);
  return { key, members, me, entries };
}
// Raccoglie i group-key (attitude + base-name) attualmente presenti in scena
async function __currentSeedGroupKeySet(sceneEpoch = currentSceneEpoch()) {
  if (!__isCurrentSceneOperation(sceneEpoch, "seed-groups-read")) return new Set();
  const entries = await readEntries(); // solo token reali
  if (!__isCurrentSceneOperation(sceneEpoch, "seed-groups-read")) return new Set();
  const keys = new Set();
  for (const e of entries) {
    const k = _groupKeyFromEntry(e);
    if (k) keys.add(k);
  }
  return keys;
}

// Rimuove da state.seededGroups le chiavi che non hanno più membri in scena
async function __gcSeededGroups(sceneEpoch = currentSceneEpoch()) {
  if (!__isCurrentSceneOperation(sceneEpoch, "seed-groups-gc")) return false;
  const st = await getSceneState();
  if (!__isCurrentSceneOperation(sceneEpoch, "seed-groups-gc")) return false;
  const prev = (st && st.seededGroups) || {};
  const present = await __currentSeedGroupKeySet(sceneEpoch);
  if (!__isCurrentSceneOperation(sceneEpoch, "seed-groups-gc")) return false;

  let changed = false;
  const next = { ...prev };
  for (const k of Object.keys(prev)) {
    if (!present.has(k)) { // gruppo scomparso → sblocca autofill futuro
      delete next[k];
      changed = true;
    }
  }
  if (changed) {
    if (!__isCurrentSceneOperation(sceneEpoch, "seed-groups-gc-write")) return false;
    await setSceneState(p => ({ ...(p || {}), seededGroups: next }), sceneEpoch);
    if (!__isCurrentSceneOperation(sceneEpoch, "seed-groups-gc-write")) return false;
  }
  return changed;
}

// Backfill di iniziativa per i gruppi già seedati quando compaiono nuovi membri
async function __backfillInitiativeForSeededGroups(sceneEpoch = currentSceneEpoch()) {
  // The GM's tracker writes the group's initiative on new members; players' trackers only read it (ON-11).
  if (!IS_GM) return false;
  if (!__isCurrentSceneOperation(sceneEpoch, "seed-groups-backfill")) return false;
  const st = await getSceneState();
  if (!__isCurrentSceneOperation(sceneEpoch, "seed-groups-backfill")) return false;
  const seeded = st?.seededGroups || {};
  const keys = Object.keys(seeded).filter(k => seeded[k]?.initiative);
  if (!keys.length) return false;

  // prendi tutti i token "tracciati" (con il nostro META_KEY)
  const all = await OBR.scene.items.getItems();
  if (!__isCurrentSceneOperation(sceneEpoch, "seed-groups-backfill")) return false;
  const tracked = all.filter(it => it?.metadata?.[META_KEY]);
  let changed = false;

  // Raggruppa con la stessa chiave usata dalle tab del tracker.
  const byKey = new Map();
  for (const it of tracked) {
    const meta = it.metadata?.[META_KEY] || {};
    const entryLike = { name: it.name || "", attitude: meta.attitude || "ally", summonGroup:meta.spellPack?.group };
    const key = _groupKeyFromEntry(entryLike);
    if (!keys.includes(key)) continue;              // solo gruppi già seedati per iniziativa
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key).push(it);
  }

  for (const k of keys) {
    const items = byKey.get(k) || [];
    if (items.length <= 1) continue;

    // scegli un valore "seed" dal primo membro con initTouched=true (fallback: qualunque >0)
    let seed = null;
    for (const it of items) {
      const m = it.metadata?.[META_KEY] || {};
      if (m.epic) continue;
      if (m.initTouched === true && Number.isFinite(m.initiative) && Number(m.initiative) !== 0) {
        seed = Math.floor(Number(m.initiative)); break;
      }
    }
    if (seed === null) {
      for (const it of items) {
        const m = it.metadata?.[META_KEY] || {};
        if (m.epic) continue;
        if (Number.isFinite(m.initiative) && Number(m.initiative) !== 0) {
          seed = Math.floor(Number(m.initiative)); break;
        }
      }
    }
    if (!Number.isFinite(seed)) continue;

    // target = nuovi membri non-epic con iniziativa mancante/zero e non "toccati"
    const targets = items
      .filter(it => {
        const m = it.metadata?.[META_KEY] || {};
        if (m.epic) return false;
        const touched = m.initTouched === true;
        const ini = m.initiative;
        const hasIni = ini !== undefined && ini !== null;
        return !touched && (!hasIni || Number(ini) === 0);
      })
      .map(it => it.id);

    if (!targets.length) continue;

    if (!__isCurrentSceneOperation(sceneEpoch, "seed-groups-backfill-write")) return false;
    await OBR.scene.items.updateItems(targets, (list) => {
      if (!__isCurrentSceneOperation(sceneEpoch, "seed-groups-backfill-write")) return;
      for (const it of list) {
        const prev = it.metadata?.[META_KEY] || {};
        it.metadata = { ...(it.metadata || {}), [META_KEY]: { ...prev, initiative: seed, initTouched: true } };
      }
    });
    if (!__isCurrentSceneOperation(sceneEpoch, "seed-groups-backfill-write")) return false;
    changed = true;
  }
  return changed;
}

// Propagazione iniziativa al gruppo (prima volta + backfill per nuovi membri)
async function trySeedGroupInitiative(itemId, value, options = {}, sceneEpoch = currentSceneEpoch()) {
  if (!__isCurrentSceneOperation(sceneEpoch, "try-seed-group-init")) return;
  const st = await getSceneState();
  if (!__isCurrentSceneOperation(sceneEpoch, "try-seed-group-init")) return;
  const { key, members } = await _getGroupForItemId(itemId);
  if (!key || members.length <= 1) return;

  const already = !!st?.seededGroups?.[key]?.initiative;

  // carica gli item reali del gruppo
  const items = await OBR.scene.items.getItems(members);
  if (!__isCurrentSceneOperation(sceneEpoch, "try-seed-group-init")) return;

  // Non toccare mai gli Epic
  const notEpic = (it) => !(it.metadata?.[META_KEY]?.epic);

  // target:
  // - prima volta: tutti i non-epic
  // - backfill: solo i non-epic con initiative mancante O zero e NON "toccati" (initTouched !== true)
  let targetIds;
  if (options.forceAll === true || !already) {
    targetIds = items.filter(notEpic).map(it => it.id);
  } else {
  targetIds = items
    .filter(notEpic)
    .filter(it => (it.metadata?.[META_KEY]?.initTouched !== true))
    .map(it => it.id);
    if (targetIds.length === 0) return; // niente da backfillare
  }

  const val = Number.isFinite(Number(value)) ? Math.floor(Number(value)) : 0;

  await OBR.scene.items.updateItems(targetIds, (list) => {
    for (const it of list) {
      const prevMeta = (it.metadata && it.metadata[META_KEY]) || {};
      it.metadata = {
        ...(it.metadata || {}),
        [META_KEY]: { ...prevMeta, initiative: val, initTouched: true } // ⟵ segna come “toccato”
      };
    }
  });

  if (!__isCurrentSceneOperation(sceneEpoch, "try-seed-group-init")) return;

  // Se era la prima volta, marca il gruppo come seedato per iniziativa
  if (!already) {
    await setSceneState(prev => ({
      ...(prev || { order: [], current: 0, round: 1 }),
      seededGroups: {
        ...(prev?.seededGroups || {}),
        [key]: { ...(prev?.seededGroups?.[key] || {}), initiative: true }
      }
    }), sceneEpoch);
  }

  if (!options.deferRender) {
    if (!__isCurrentSceneOperation(sceneEpoch, "try-seed-group-init")) return;
    await reconcileStateWithItems(sceneEpoch);
    if (!__isCurrentSceneOperation(sceneEpoch, "try-seed-group-init")) return;
    await renderAll();
  }
}

// Propagazione HP/HPMax al gruppo con backfill per nuovi membri
async function trySeedGroupHP(itemId, hp, hpMax, onMutation = () => {}) {
  const st = await getSceneState();
  const { key, members } = await _getGroupForItemId(itemId);
  if (!key || members.length <= 1) return;

  const already = !!st?.seededGroups?.[key]?.hp;

  // Un HP massimo positivo indica che il membro è già stato inizializzato.
  // Conserva sia i mostri danneggiati sia quelli a 0 HP, e riempi in un solo
  // passaggio tutti i fratelli ancora vuoti o compilati solo a metà.
  const items = await OBR.scene.items.getItems(members);
  const targetIds = items
    .filter(it => it.id !== itemId)
    .filter(it => {
      const memberHPMax = Number(it.metadata?.[META_KEY]?.hpMax);
      return !Number.isFinite(memberHPMax) || memberHPMax <= 0;
    })
    .map(it => it.id);
  if (targetIds.length === 0) return;

  const nHP  = Math.max(0, Math.floor(Number(hp)    || 0));
  const nMax = Math.max(0, Math.floor(Number(hpMax) || 0));
  // A new member enters whole: its hit points are the maximum, never the edited member's current ones (a goblin
  // added mid-fight took the 2/7 of the one just hit).
  const nHPclamped = nMax > 0 ? nMax : nHP;

  const mutation = await runEffectsMutation([{
    type: "hp:set", damageEnds: false,
    updates: targetIds.map((itemId) => ({ itemId, hp: nHPclamped, hpMax: nMax })),
  }], { history: false, kind: "hp-seed", targetIds });
  requireAppliedEffectsMutation(mutation);
  onMutation(mutation);

  // Modifica
  // aggiorna subito barre + testo (best-effort)
  try {
    const { syncHPBarNow, syncHPTextNow } = await import("./hpbar-items.js");
    for (const id of targetIds) {
      syncHPBarNow(id, nHPclamped, nMax);
      syncHPTextNow(id, nHPclamped, nMax);
      syncTrackerHPNow(id, nHPclamped, nMax);
    }
  } catch (err) {
    console.warn("[hpbar/hptext] group backfill error", err?.message || err);
  }

  // Se era la prima volta, marca il gruppo come seedato per HP
  if (!already) {
    await setSceneState(prev => ({
      ...(prev || { order: [], current: 0, round: 1 }),
      seededGroups: {
        ...(prev?.seededGroups || {}),
        [key]: { ...(prev?.seededGroups?.[key] || {}), hp: true }
      }
    }));
  }
}

/**
 * Aggiorna la label visibile dei token rinominati.
 * Copre tutti i casi: text su root o su item.image, stringa/plainText/richText/Slate.
 * "updates": array di { id: tokenId, nameWanted: string }.
 */
async function _syncAttachedLabels(updates, sceneEpoch = currentSceneEpoch()) {
  if (!updates?.length || !__isCurrentSceneOperation(sceneEpoch, "sync-attached-labels")) return;

  const wantedById = new Map(updates.map(u => [u.id, u.nameWanted]));
  const ids = Array.from(wantedById.keys());

  const toSlate = (txt) => [{ type: "paragraph", children: [{ text: String(txt) }] }];

  const setTextOn = (holder, txt) => {
    if (!holder || !("text" in holder)) return false;
    const val = holder.text;

    if (typeof val === "string" || val === undefined || val === null) {
      holder.text = String(txt);
    } else if (Array.isArray(val)) {
      // già Slate → sostituisco
      holder.text = toSlate(txt);
    } else if (typeof val === "object") {
      // varianti note: { plainText }, { richText }
      if ("plainText" in val) val.plainText = String(txt);
      else if ("richText" in val) val.richText = toSlate(txt);
      else holder.text = toSlate(txt); // fallback
    } else {
      holder.text = String(txt);
    }

    // se esiste, assicura che venga mostrata come LABEL
    if ("textItemType" in holder) holder.textItemType = "LABEL";
    return true;
  };

  await OBR.scene.items.updateItems(ids, (itemsToUpdate) => {
    for (const it of itemsToUpdate) {
      const newText = wantedById.get(it.id);
      if (!newText) continue;

      // 1) prova sul root dell’item
      let ok = setTextOn(it, newText);

      // 2) prova anche sul sotto-oggetto image (alcuni build lo tengono lì)
      if (it.image && typeof it.image === "object") {
        if (!ok) ok = setTextOn(it.image, newText);
        // forza comunque il tipo LABEL se presente solo qui
        if ("textItemType" in it.image) it.image.textItemType = "LABEL";
      }

      // 3) best-effort: se il root espone direttamente textItemType, imposta LABEL
      if ("textItemType" in it) it.textItemType = "LABEL";
    }
  });
}

// Rinomina solo i nuovi e mantiene stabili gli indici esistenti.
// Inoltre sincronizza SEMPRE le label (anche se non c’è stato un rename).
async function enforceUniqueNamePrefixes(sceneEpoch = currentSceneEpoch()) {
  // Renames are the GM's (audit online, ON-11/ON-12): players' trackers raced on the same tokens, and with Owner Only
  // their refused writes could stop the tracker's first render.
  if (!IS_GM) return;
  if (!__isCurrentSceneOperation(sceneEpoch, "enforce-unique-prefixes")) return;
  const items   = await OBR.scene.items.getItems();
  if (!__isCurrentSceneOperation(sceneEpoch, "enforce-unique-prefixes")) return;
  const tracked = items.filter(it => it.metadata?.[META_KEY]);

  // Raggruppa per base pulita
  const groups = new Map();
  for (const it of tracked) {
    const { index, base } = _parseIndexedName(it.name);
    const key = base || "Unnamed";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ id: it.id, name: it.name || "", base: key, index });
  }

  const renames   = [];
  const labelSync = [];

  for (const [base, arr] of groups) {
    if (arr.length <= 1) continue;

    // Ordine deterministico per conflitti/assegnazioni
    arr.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

    const used      = new Set();
    const keepers   = [];
    const unassigned = [];

    // Mantieni gli indici validi unici; il resto passa in "unassigned"
    for (const e of arr) {
      if (Number.isInteger(e.index) && e.index > 0 && !used.has(e.index)) {
        used.add(e.index);
        keepers.push(e);
      } else {
        unassigned.push(e);
      }
    }

    // Il prossimo indice parte dal MAX esistente: niente rinumerazioni
    let maxIndex = 0;
    for (const k of keepers) maxIndex = Math.max(maxIndex, k.index || 0);

    // Assegna indici nuovi solo ai non assegnati
    for (const u of unassigned) {
      maxIndex += 1;
      u.index = maxIndex;
    }

    // Costruisci i nomi finali e prepara rename + sync label
    for (const e of [...keepers, ...unassigned]) {
      const want = _indexName(base, e.index);
      labelSync.push({ id: e.id, nameWanted: want });        // sync SEMPRE
      if (e.name !== want) renames.push({ id: e.id, nameWanted: want }); // rename solo se serve
    }
  }

  if (renames.length) {
    await OBR.scene.items.updateItems(
      renames.map(u => u.id),
      (list) => {
        for (const it of list) {
          const u = renames.find(x => x.id === it.id);
          if (u) it.name = u.nameWanted;
        }
      }
    );
  }

  if (!__isCurrentSceneOperation(sceneEpoch, "enforce-unique-prefixes")) return;

  if (labelSync.length) {
    await _syncAttachedLabels(labelSync, sceneEpoch); // aggiorna la label anche senza rename
  }
}

// tempHp: the temporary hit points to write (CAP-TEMP), or null to leave them as they are; tempHpCause "damage" when a
// typed damage took them (the combat log says them absorbed, not removed).
async function updateHP(itemId, nextHP, nextHPMax, expectedValues = null, tempHp = null, tempHpCause = null) {
  const n  = nextHP    === "" ? 0 : Math.floor(Number(nextHP)    || 0);
  const nm = nextHPMax === "" ? 0 : Math.floor(Number(nextHPMax) || 0);
  const nt = tempHp === null || tempHp === undefined ? null : Math.max(0, Math.floor(Number(tempHp) || 0));
  const sceneEpoch = currentSceneEpoch();
  const sceneContext = await getEffectsMutationSceneContext();
  const items = await OBR.scene.items.getItems();
  if (!isCurrentSceneEpoch(sceneEpoch)) throw new Error("Scena cambiata durante la modifica dei PF.");
  const update = { itemId, hp: n, hpMax: nm, ...(nt === null ? {} : { tempHp: nt }),
    ...(nt !== null && tempHpCause ? { tempHpCause } : {}),
    ...(Number.isFinite(expectedValues?.hp) ? { expectedHP: { present: true, value: expectedValues.hp } } : {}),
    ...(Number.isFinite(expectedValues?.hpMax) ? { expectedHPMax: { present: true, value: expectedValues.hpMax } } : {}) };
  const shared = planSharedHpMutation({ items, operations: [{ type: "hp:set", updates: [update] }] });
  if (shared.status) throw new Error("La riserva di PF è cambiata: riapri l'editor.");
  const visualIds = shared.affectedIds.length ? shared.affectedIds : [itemId];

  // Avvia subito l'aggiornamento visivo, senza aspettare il round-trip dei metadata.
  for (const id of visualIds) {
    syncHPBarNow(id, n, nm);
    void syncHPTextNow(id, n, nm);
    syncTrackerHPNow(id, n, nm, nt);
  }

  let mutation;
  try {
    mutation = await runEffectsMutation([{
      type: "hp:set", updates: [update],
    }], { history: false, kind: "hp", targetIds: visualIds, sceneEpoch, sceneIdentity: sceneContext.sceneIdentity });
    requireAppliedEffectsMutation(mutation);
  } catch (error) {
    if (isCurrentSceneEpoch(sceneEpoch)) {
      const live = await OBR.scene.items.getItems(visualIds);
      if (isCurrentSceneEpoch(sceneEpoch)) for (const item of live) {
        const meta = item.metadata?.[META_KEY] || {};
        syncHPBarNow(item.id, meta.hp, meta.hpMax);
        void syncHPTextNow(item.id, meta.hp, meta.hpMax);
        syncTrackerHPNow(item.id, meta.hp, meta.hpMax, meta.tempHp ?? 0);
      }
    }
    throw error;
  }


  // NEW: salva nella memoria stanza (cross‑scene) se è un PG
  try {
    await syncHPBatchToMemory(visualIds.map(itemId => ({ itemId, hp: n, hpMax: nm })), { sceneEpoch, items });
  } catch (err) {
    console.warn("[hpMemory] save error:", err?.message || err);
  }
  return mutation;
}

function parseRelativeHPDelta(value) {
  const match = /^([+\-])(\d+)$/.exec(String(value || "").trim());
  if (!match) return null;
  const amount = Math.floor(Number(match[2]) || 0);
  return match[1] === "-" ? -amount : amount;
}

let __concentrationWarningListenerMounted = false;
let __concentrationWarningRuntimeGeneration = 0;
let __concentrationWarningPopoverOpen = false;
let __concentrationWarningUiReady = false;
let __concentrationWarningPumpRunning = false;
let __concentrationWarningPumpRequested = false;
let __concentrationWarningCleanupPromise = null;
let __concentrationWarningPopoverId = null;
let __concentrationWarningPopoverSession = "";
let __concentrationWarningPopoverSequence = 0;
const __concentrationWarningsByActivationId = new Map();
const __dismissedConcentrationWarningCauseIds = new Set();
let __concentrationWarningRuntimeScope = "";
let __concentrationWarningRuntimeScopePromise = null;
let __concentrationWarningScopeRefreshPromise = null;

function concentrationWarningUsesCrossRealmScope() {
  return typeof getEffectsMutationSceneContext === "function";
}

// The listener mounts before the role is known. Only an explicit Player skips the handshake with the
// GM-only Effects coordinator (it timed out twice, then the warning was dropped anyway); an unknown or
// unreadable role keeps the handshake.
async function concentrationWarningSkipsHandshake() {
  const getRole = OBR?.player?.getRole;
  if (typeof getRole !== "function") return false;
  try {
    return String(await getRole.call(OBR.player) || "").toUpperCase() === "PLAYER";
  } catch {
    return false;
  }
}

function ensureConcentrationWarningRuntimeScope() {
  if (!concentrationWarningUsesCrossRealmScope()) return Promise.resolve("");
  if (__concentrationWarningRuntimeScope) {
    return Promise.resolve(__concentrationWarningRuntimeScope);
  }
  if (__concentrationWarningRuntimeScopePromise) {
    return __concentrationWarningRuntimeScopePromise;
  }
  const generation = __concentrationWarningRuntimeGeneration;
  const promise = Promise.resolve()
    .then(async () => (await concentrationWarningSkipsHandshake()
      ? null
      : getEffectsMutationSceneContext({
        commandId: `concentration-warning-host:${generation}`,
      })))
    .then((context) => {
      const scope = String(context?.sceneIdentity || "").trim();
      if (generation === __concentrationWarningRuntimeGeneration && scope) {
        __concentrationWarningRuntimeScope = scope;
      }
      if (!scope && __concentrationWarningRuntimeScopePromise === promise) {
        __concentrationWarningRuntimeScopePromise = null;
      }
      return scope;
    })
    .catch(() => {
      if (__concentrationWarningRuntimeScopePromise === promise) {
        __concentrationWarningRuntimeScopePromise = null;
      }
      return "";
    });
  __concentrationWarningRuntimeScopePromise = promise;
  return promise;
}

function isCurrentConcentrationWarningScope(value, legacySceneEpoch) {
  const scope = String(value || "").trim();
  if (concentrationWarningUsesCrossRealmScope()) {
    return !!scope && !!__concentrationWarningRuntimeScope
      && scope === __concentrationWarningRuntimeScope;
  }
  return isCurrentConcentrationWarningEpoch(legacySceneEpoch);
}

function concentrationWarningPopoverIdForSession(generation, sequence) {
  return `${CONCENTRATION_WARNING_MODAL_ID}:${generation}:${sequence}`;
}

function requestConcentrationWarningPopoverClose(popoverId = CONCENTRATION_WARNING_MODAL_ID) {
  const scopedPopoverId = String(popoverId || "").trim();
  const closeRequests = [
    OBR.modal.close(CONCENTRATION_WARNING_MODAL_ID).catch(() => {}),
    OBR.popover.close(CONCENTRATION_WARNING_MODAL_ID).catch(() => {}),
  ];
  if (scopedPopoverId && scopedPopoverId !== CONCENTRATION_WARNING_MODAL_ID) {
    closeRequests.push(OBR.popover.close(scopedPopoverId).catch(() => {}));
  }
  return Promise.all(closeRequests).then(() => {});
}

function __resetConcentrationWarningRuntime() {
  const staleGeneration = __concentrationWarningRuntimeGeneration;
  const stalePopoverId = __concentrationWarningPopoverId
    || concentrationWarningPopoverIdForSession(staleGeneration, "legacy");

  __concentrationWarningRuntimeGeneration += 1;
  __concentrationWarningsByActivationId.clear();
  __dismissedConcentrationWarningCauseIds.clear();
  __concentrationWarningPopoverOpen = false;
  __concentrationWarningUiReady = false;
  __concentrationWarningPumpRequested = false;
  __concentrationWarningPumpRunning = false;
  __concentrationWarningCleanupPromise = null;
  __concentrationWarningPopoverId = null;
  __concentrationWarningPopoverSession = "";
  __concentrationWarningRuntimeScope = "";
  __concentrationWarningRuntimeScopePromise = null;
  __concentrationWarningScopeRefreshPromise = null;

  // Do not await this cleanup: the generation change invalidates old tasks,
  // while the session-scoped ID prevents the late close from touching a new
  // generation's popover.
  void requestConcentrationWarningPopoverClose(stalePopoverId);
}

function normalizeConcentrationWarnings(values = [], defaultWarningRuntimeScope = "") {
  const fallbackScope = String(defaultWarningRuntimeScope || "").trim();
  return (Array.isArray(values) ? values : []).slice(0, 20).map((warning) => ({
    name: String(warning?.name || "Token").trim().slice(0, 80) || "Token",
    damage: Math.max(0, Math.floor(Number(warning?.damage) || 0)),
    // A concentration save without damage carries its cause (an aura such as Primal Blizzard).
    ...(String(warning?.cause || "").trim() ? { cause: String(warning.cause).trim().slice(0, 120) } : {}),
    dc: Math.max(10, Math.floor(Number(warning?.dc) || 10)),
    portrait: String(warning?.portrait || "").trim().slice(0, 2048),
    attitude: String(warning?.attitude || "neutral").trim().toLowerCase(),
    spellName: String(warning?.spellName || "").trim().slice(0, 240),
    ...(String(warning?.warningRuntimeScope || fallbackScope).trim()
      ? { warningRuntimeScope: String(warning?.warningRuntimeScope || fallbackScope).trim().slice(0, 256) }
      : {}),
    notice: warning?.notice && typeof warning.notice === "object"
      ? warning.notice
      : null,
  })).filter((warning) => warning.damage > 0 || !!warning.cause);
}

function isCurrentConcentrationWarningEpoch(value) {
  const sceneEpoch = Number(value);
  return Number.isSafeInteger(sceneEpoch)
    && sceneEpoch >= 0
    && isCurrentSceneEpoch(sceneEpoch);
}

function isCurrentConcentrationWarningRuntime(generation, sceneEpoch) {
  return Number.isSafeInteger(Number(generation))
    && Number(generation) === __concentrationWarningRuntimeGeneration
    && isCurrentConcentrationWarningEpoch(sceneEpoch);
}

function isCurrentConcentrationWarningSession(generation, sceneEpoch, session) {
  return isCurrentConcentrationWarningRuntime(generation, sceneEpoch)
    && String(session || "").trim() === __concentrationWarningPopoverSession;
}

async function openConcentrationWarningModal(
  data,
  { generation = __concentrationWarningRuntimeGeneration, sceneEpoch = currentSceneEpoch() } = {},
) {
  if (!isCurrentConcentrationWarningRuntime(generation, sceneEpoch)) return false;
  const warnings = normalizeConcentrationWarnings(data?.warnings);
  if (!warnings.length) return false;
  const warningRuntimeScope = String(
    concentrationWarningUsesCrossRealmScope()
      ? __concentrationWarningRuntimeScope
      : warnings.find((warning) => String(warning?.warningRuntimeScope || "").trim())
        ?.warningRuntimeScope || "",
  ).trim();
  if (concentrationWarningUsesCrossRealmScope() && !warningRuntimeScope) return false;

  const height = warnings.length <= 1
    ? 86
    : Math.min(288, 116 + (warnings.length - 1) * 28);
  if (__concentrationWarningPopoverOpen) {
    const popoverId = __concentrationWarningPopoverId;
    const session = __concentrationWarningPopoverSession;
    if (!popoverId || !session) return false;
    if (!isCurrentConcentrationWarningSession(generation, sceneEpoch, session)) return false;
    await OBR.popover.setHeight(popoverId, height).catch(() => {});
    if (!isCurrentConcentrationWarningSession(generation, sceneEpoch, session)) return false;
    if (__concentrationWarningUiReady) {
      await OBR.broadcast.sendMessage(
        CONCENTRATION_WARNING_UI_CHANNEL,
        {
          type: "update-concentration-warnings",
          warnings,
          warningSceneEpoch: sceneEpoch,
          ...(warningRuntimeScope ? { warningRuntimeScope } : {}),
          runtimeGeneration: generation,
          runtimeSession: session,
        },
        { destination: "LOCAL" },
      );
      if (!isCurrentConcentrationWarningSession(generation, sceneEpoch, session)) {
        return false;
      }
    }
    return true;
  }

  let viewportWidth = 1200;
  let viewportHeight = 800;
  const [reportedWidth, reportedHeight] = await Promise.all([
    OBR.viewport.getWidth().catch(() => viewportWidth),
    OBR.viewport.getHeight().catch(() => viewportHeight),
  ]);
  if (!isCurrentConcentrationWarningRuntime(generation, sceneEpoch)) return false;
  viewportWidth = Number(reportedWidth) || viewportWidth;
  viewportHeight = Number(reportedHeight) || viewportHeight;
  const cardWidth = Math.min(500, Math.max(312, viewportWidth - 40));
  const width = cardWidth + 8;
  const top = Math.max(12, Math.round(viewportHeight * 0.09));
  const session = String(++__concentrationWarningPopoverSequence);
  const popoverId = concentrationWarningPopoverIdForSession(generation, session);
  const payload = encodeURIComponent(JSON.stringify({ warnings }));
  const url = [
    `/concentration-warning.html?payload=${payload}`,
    `warningSceneEpoch=${encodeURIComponent(String(sceneEpoch))}`,
    ...(warningRuntimeScope
      ? [`warningRuntimeScope=${encodeURIComponent(warningRuntimeScope)}`]
      : []),
    `runtimeGeneration=${encodeURIComponent(String(generation))}`,
    `runtimeSession=${encodeURIComponent(session)}`,
    `popoverId=${encodeURIComponent(popoverId)}`,
  ].join("&");
  __concentrationWarningPopoverId = popoverId;
  __concentrationWarningPopoverSession = session;
  try {
    await OBR.popover.open({
      id: popoverId,
      url,
      width,
      height,
      anchorReference: "POSITION",
      anchorPosition: { left: viewportWidth / 2, top: Math.max(8, top - 4) },
      anchorOrigin: { horizontal: "CENTER", vertical: "TOP" },
      transformOrigin: { horizontal: "CENTER", vertical: "TOP" },
      hidePaper: true,
      disableClickAway: true,
      marginThreshold: 12,
    });
  } catch (error) {
    if (isCurrentConcentrationWarningSession(generation, sceneEpoch, session)) {
      __concentrationWarningPopoverId = null;
      __concentrationWarningPopoverSession = "";
    }
    throw error;
  }
  if (!isCurrentConcentrationWarningSession(generation, sceneEpoch, session)) {
    // The old open may have completed after a reset. Its scoped ID cannot
    // collide with a newer generation/session.
    void requestConcentrationWarningPopoverClose(popoverId);
    return false;
  }
  __concentrationWarningPopoverOpen = true;
  if (__concentrationWarningUiReady) {
    await OBR.broadcast.sendMessage(
      CONCENTRATION_WARNING_UI_CHANNEL,
      {
        type: "update-concentration-warnings",
        warnings,
        warningSceneEpoch: sceneEpoch,
        ...(warningRuntimeScope ? { warningRuntimeScope } : {}),
        runtimeGeneration: generation,
        runtimeSession: session,
      },
      { destination: "LOCAL" },
    );
    if (!isCurrentConcentrationWarningSession(generation, sceneEpoch, session)) {
      return false;
    }
  }
  return true;
}

function concentrationWarningActivationId(warning, index, createdAt) {
  return String(warning?.notice?.activationId || "").trim()
    || `${createdAt}:${index}:${warning?.name || "Token"}`;
}

function closeConcentrationWarningPopoverHost() {
  const popoverId = __concentrationWarningPopoverId || CONCENTRATION_WARNING_MODAL_ID;
  __concentrationWarningPopoverOpen = false;
  __concentrationWarningUiReady = false;
  __concentrationWarningPumpRequested = false;
  __concentrationWarningPopoverId = null;
  __concentrationWarningPopoverSession = "";
  const cleanup = requestConcentrationWarningPopoverClose(popoverId);
  __concentrationWarningCleanupPromise = cleanup;
  void cleanup.finally(() => {
    if (__concentrationWarningCleanupPromise === cleanup) {
      __concentrationWarningCleanupPromise = null;
    }
  });
  return cleanup;
}

function dismissConcentrationWarningsByHistoryEntryIds(
  historyEntryIds = [],
  sceneEpoch,
  warningRuntimeScope = "",
) {
  if (!isCurrentConcentrationWarningScope(warningRuntimeScope, sceneEpoch)) {
    return false;
  }
  const ids = new Set(
    (Array.isArray(historyEntryIds) ? historyEntryIds : [])
      .map((value) => String(value || "").trim())
      .filter(Boolean),
  );
  if (!ids.size) return false;
  for (const historyEntryId of ids) {
    __dismissedConcentrationWarningCauseIds.add(historyEntryId);
  }
  let changed = false;
  for (const [activationId, warning] of __concentrationWarningsByActivationId) {
    const causeHistoryEntryId = String(
      warning?.notice?.causeHistoryEntryId || "",
    ).trim();
    if (!causeHistoryEntryId || !ids.has(causeHistoryEntryId)) continue;
    __concentrationWarningsByActivationId.delete(activationId);
    changed = true;
  }
  if (!changed) return false;
  if (__concentrationWarningsByActivationId.size) {
    requestConcentrationWarningPump();
  } else {
    void closeConcentrationWarningPopoverHost();
  }
  return true;
}

function requestConcentrationWarningPump() {
  const generation = __concentrationWarningRuntimeGeneration;
  const sceneEpoch = currentSceneEpoch();
  if (!isCurrentConcentrationWarningRuntime(generation, sceneEpoch)) return;
  __concentrationWarningPumpRequested = true;
  if (__concentrationWarningPumpRunning) return;
  __concentrationWarningPumpRunning = true;
  const run = async () => {
    try {
      const cleanup = __concentrationWarningCleanupPromise;
      if (cleanup) {
        await cleanup;
        if (!isCurrentConcentrationWarningRuntime(generation, sceneEpoch)) return;
        if (__concentrationWarningCleanupPromise === cleanup) {
          __concentrationWarningCleanupPromise = null;
        }
      }
      while (
        isCurrentConcentrationWarningRuntime(generation, sceneEpoch)
        && __concentrationWarningPumpRequested
      ) {
        __concentrationWarningPumpRequested = false;
        await openConcentrationWarningModal({
          warnings: [...__concentrationWarningsByActivationId.values()],
        }, { generation, sceneEpoch });
        if (!isCurrentConcentrationWarningRuntime(generation, sceneEpoch)) return;
      }
    } catch (err) {
      if (isCurrentConcentrationWarningRuntime(generation, sceneEpoch)) {
        console.warn("[concentration] warning popover:", err?.message || err);
      }
    } finally {
      if (!isCurrentConcentrationWarningRuntime(generation, sceneEpoch)) return;
      __concentrationWarningPumpRunning = false;
      if (__concentrationWarningPumpRequested) requestConcentrationWarningPump();
    }
  };
  void run();
}

async function reacquireConcentrationWarningRuntimeScope(
  expectedScope,
  generation = __concentrationWarningRuntimeGeneration,
  sceneEpoch = currentSceneEpoch(),
) {
  const wanted = String(expectedScope || "").trim();
  if (
    !wanted
    || !concentrationWarningUsesCrossRealmScope()
    || !isCurrentConcentrationWarningRuntime(generation, sceneEpoch)
  ) return false;
  if (__concentrationWarningRuntimeScope === wanted) return true;
  if (__concentrationWarningScopeRefreshPromise) {
    return __concentrationWarningScopeRefreshPromise;
  }
  const refresh = Promise.resolve()
    .then(async () => (await concentrationWarningSkipsHandshake()
      ? null
      : getEffectsMutationSceneContext({
        commandId: `concentration-warning-scope-refresh:${generation}`,
      })))
    .then((context) => {
      const freshScope = String(context?.sceneIdentity || "").trim();
      if (
        !freshScope
        || freshScope !== wanted
        || !isCurrentConcentrationWarningRuntime(generation, sceneEpoch)
      ) return false;
      __concentrationWarningRuntimeScope = freshScope;
      return true;
    })
    .catch(() => false)
    .finally(() => {
      if (__concentrationWarningScopeRefreshPromise === refresh) {
        __concentrationWarningScopeRefreshPromise = null;
      }
    });
  __concentrationWarningScopeRefreshPromise = refresh;
  return refresh;
}

async function handleConcentrationWarningChannelMessage(data) {
  if (data?.type === "dismiss-concentration-warnings-by-history") {
    const generation = __concentrationWarningRuntimeGeneration;
    const sceneEpoch = Number(data?.sceneEpoch);
    const incomingScope = String(data?.warningRuntimeScope || "").trim();
    if (
      concentrationWarningUsesCrossRealmScope()
      && !isCurrentConcentrationWarningScope(incomingScope, sceneEpoch)
      && !await reacquireConcentrationWarningRuntimeScope(incomingScope, generation, sceneEpoch)
    ) return;
    dismissConcentrationWarningsByHistoryEntryIds(
      data?.historyEntryIds,
      data?.sceneEpoch,
      data?.warningRuntimeScope,
    );
    return;
  }
  if (data?.type !== "show-concentration-warning") return;
  const payloadSceneEpoch = Number(data?.sceneEpoch);
  const payloadWarningRuntimeScope = String(
    data?.warningRuntimeScope
      || data?.warnings?.find((warning) => warning?.warningRuntimeScope)?.warningRuntimeScope
      || "",
  ).trim();
  const incomingWarnings = normalizeConcentrationWarnings(
    data?.warnings,
    payloadWarningRuntimeScope,
  );
  if (concentrationWarningUsesCrossRealmScope()) {
    const generation = __concentrationWarningRuntimeGeneration;
    if (
      !isCurrentConcentrationWarningScope(payloadWarningRuntimeScope, payloadSceneEpoch)
      && !await reacquireConcentrationWarningRuntimeScope(
        payloadWarningRuntimeScope,
        generation,
        payloadSceneEpoch,
      )
    ) {
      return;
    }
  } else {
    if (!Number.isSafeInteger(payloadSceneEpoch) || payloadSceneEpoch < 0) {
      return;
    }
    if (!isCurrentConcentrationWarningEpoch(payloadSceneEpoch)) {
      return;
    }
  }
  const createdAt = Math.max(0, Math.floor(Number(data?.createdAt) || Date.now()));
  const currentWarnings = incomingWarnings.filter((warning) => {
    const causeHistoryEntryId = String(
      warning?.notice?.causeHistoryEntryId || "",
    ).trim();
    const dismissed = !!causeHistoryEntryId
      && __dismissedConcentrationWarningCauseIds.has(causeHistoryEntryId);
    return !dismissed;
  });
  currentWarnings.forEach((warning, index) => {
    const activationId = concentrationWarningActivationId(warning, index, createdAt);
    __concentrationWarningsByActivationId.set(activationId, warning);
  });
  if (currentWarnings.length) requestConcentrationWarningPump();
}

function mountConcentrationWarningBroadcast() {
  if (__concentrationWarningListenerMounted) return;
  __concentrationWarningListenerMounted = true;
  const initialCleanup = requestConcentrationWarningPopoverClose();
  __concentrationWarningCleanupPromise = initialCleanup;
  void initialCleanup.finally(() => {
    if (__concentrationWarningCleanupPromise === initialCleanup) {
      __concentrationWarningCleanupPromise = null;
    }
  });
  void ensureConcentrationWarningRuntimeScope();
  OBR.broadcast.onMessage(CONCENTRATION_WARNING_CHANNEL, (event) => {
    const data = event?.data;
    if (!data || ![
      "dismiss-concentration-warnings-by-history",
      "show-concentration-warning",
    ].includes(data.type)) return;
    if (!concentrationWarningUsesCrossRealmScope()) {
      void handleConcentrationWarningChannelMessage(data);
      return;
    }
    void ensureConcentrationWarningRuntimeScope().then((scope) => {
      if (!scope && data.type === "show-concentration-warning") return;
      void handleConcentrationWarningChannelMessage(data);
    });
  });
  OBR.broadcast.onMessage(CONCENTRATION_WARNING_HOST_CHANNEL, (event) => {
    const data = event?.data;
    const runtimeGeneration = Number(data?.runtimeGeneration);
    const sceneEpoch = Number(data?.warningSceneEpoch ?? data?.sceneEpoch);
    const runtimeSession = String(data?.runtimeSession || "").trim();
    if (
      !isCurrentConcentrationWarningRuntime(runtimeGeneration, sceneEpoch)
      || !runtimeSession
      || runtimeSession !== __concentrationWarningPopoverSession
    ) return;
    if (data?.type === "concentration-warning-ready") {
      __concentrationWarningUiReady = true;
      if (__concentrationWarningsByActivationId.size) requestConcentrationWarningPump();
      return;
    }
    if (data?.type === "concentration-warning-resolved") {
      const activationId = String(data?.activationId || "").trim();
      if (activationId) __concentrationWarningsByActivationId.delete(activationId);
      if (__concentrationWarningsByActivationId.size) requestConcentrationWarningPump();
      return;
    }
    if (data?.type === "concentration-warning-closed") {
      __concentrationWarningPopoverOpen = false;
      __concentrationWarningUiReady = false;
      __concentrationWarningsByActivationId.clear();
      __concentrationWarningPopoverId = null;
      __concentrationWarningPopoverSession = "";
    }
  });
}

let __turnNoticeSequence = 0;
let __effectSaveDamageSequence = 0;
let __lastTurnNoticeDeliveryKey = "";

// Online room profile (lot O4b): a player whose screen opened during the combat asks for the turn in course; the GM's
// tracker answers that screen alone (replayFor). Nothing for a hidden creature's turn, nothing in the Table profile.
const TURN_NOTICE_REPLAY_CHANNEL = `${TURN_NOTICE_CHANNEL}/replay`;
function __mountTurnNoticeReplayListener() {
  if (!IS_GM) return;
  OBR.broadcast.onMessage(TURN_NOTICE_REPLAY_CHANNEL, (event) => {
    const connectionId = String(event?.data?.connectionId || "");
    if (event?.data?.type !== "turn-notice-replay-request" || !connectionId || !__onlineRoomProfile()) return;
    const sceneEpoch = currentSceneEpoch();
    if (!__isCurrentSceneOperation(sceneEpoch, "turn-notice-replay")) return;
    const notice = buildTurnNoticePayload(__latestInitiativeState, __activeLabelEntriesById);
    if (!notice || notice.currentHidden) return;
    void OBR.broadcast.sendMessage(TURN_NOTICE_CHANNEL, {
      type: "show-turn-notice",
      sceneEpoch,
      ...turnNoticeForPlayers(notice),
      noticeId: (Date.now() * 1000) + (++__turnNoticeSequence % 1000),
      replayFor: connectionId,
    }, { destination: "REMOTE" }).catch(() => {});
  });
}

async function __sendTurnNoticePayload(notice, sceneEpoch) {
  if (!__isCurrentSceneOperation(sceneEpoch, "turn-notice")) return false;
  // Lot L16: a hidden creature's turn is announced to the GM only (this client); the players get nothing. F4-11 of the
  // VTT: a hidden next creature stays with the GM too; the players get the copy that names the next visible one.
  const noticeId = (Date.now() * 1000) + (++__turnNoticeSequence % 1000);
  const forPlayers = turnNoticeForPlayers(notice);
  const send = (payload, destination) => OBR.broadcast.sendMessage(TURN_NOTICE_CHANNEL, {
    type: "show-turn-notice", sceneEpoch, ...payload, noticeId,
  }, { destination });
  if (notice?.currentHidden) await send(notice, "LOCAL");
  else if (forPlayers === notice) await send(notice, "ALL");
  else {
    await send(notice, "LOCAL");
    await send(forPlayers, "REMOTE");
  }
  return __isCurrentSceneOperation(sceneEpoch, "turn-notice");
}

function __onTurnNoticeDeliveryEvent(event) {
  const detail = {
    key: event?.key,
    sceneEpoch: event?.sceneEpoch,
    turnKey: event?.turnKey,
    activeId: event?.activeId,
    ...(event?.byKey ? { byKey: event.byKey } : {}),
    ...(event?.source ? { source: event.source } : {}),
    ...(event?.reason ? { reason: event.reason } : {}),
  };
  __initiativeDiag(`turn-notice:${event?.type || "unknown"}`, detail);
  if (__initiativeDiagnosticsEnabled) {
    console.debug("[initiative-turn-notice]", event?.type, detail);
  }
  if (event?.type === "delivered") {
    __lastTurnNoticeDeliveryKey = event.key || "";
    __lastTurnNoticeActiveId = event.activeId || __lastTurnNoticeActiveId;
  }
}

const __turnNoticeDelivery = createTurnNoticeDeliveryCapability({
  send: __sendTurnNoticePayload,
  isCurrent: (sceneEpoch) => __isCurrentSceneOperation(sceneEpoch, "turn-notice"),
  onEvent: __onTurnNoticeDeliveryEvent,
});

async function broadcastTurnNotice(
  state,
  sceneEpoch = currentSceneEpoch(),
  { source = "metadata" } = {},
) {
  if (!IS_GM || !__isCurrentSceneOperation(sceneEpoch, "turn-notice")) return false;
  const notice = buildTurnNoticePayload(state, __activeLabelEntriesById);
  if (!notice || !__isCurrentSceneOperation(sceneEpoch, "turn-notice")) return false;
  return __turnNoticeDelivery.request(notice, sceneEpoch, { source });
}

async function showConcentrationDamageWarning(
  changes = [],
  { causeHistoryEntryId = "", sceneEpoch } = {},
) {
  if (!IS_GM) return;
  if (
    !Number.isSafeInteger(sceneEpoch)
    || sceneEpoch < 0
    || !isCurrentSceneEpoch(sceneEpoch)
  ) return;

  const damageById = new Map();
  for (const change of changes) {
    const itemId = String(change?.itemId || "").trim();
    const damage = Math.max(0, Math.floor(Number(change?.damage) || 0));
    if (!itemId || damage <= 0) continue;
    damageById.set(itemId, Math.max(damageById.get(itemId) || 0, damage));
  }
  if (!damageById.size) return;

  const items = await OBR.scene.items.getItems([...damageById.keys()]);
  const missingSourceIds = effectSaveReminderSourceIds(items)
    .filter((itemId) => !damageById.has(itemId));
  const reminderItems = missingSourceIds.length
    ? items.concat(await OBR.scene.items.getItems(missingSourceIds))
    : items;
  if (!isCurrentSceneEpoch(sceneEpoch)) return;
  const effectNotices = effectSaveReminderNoticesForDamage({
    items: reminderItems,
    damageById,
    eventId: `${Date.now()}-${++__effectSaveDamageSequence}`,
  });
  const broadcasts = [broadcastConcentrationSaveWarnings(
    [...damageById].map(([itemId, damage]) => ({ itemId, damage })),
    { items, causeHistoryEntryId, sceneEpoch },
  )];
  if (effectNotices.length) {
    broadcasts.push(sendProjectedReminderPayload(EFFECT_SAVE_REMINDER_NOTICE_CHANNEL, {
      type: "show-effect-save-notices",
      notices: effectNotices,
    }));
  }
  await Promise.all(broadcasts);
}

async function updateMultipleHP(updates = []) {
  const byId = new Map();
  for (const update of updates) {
    const itemId = String(update?.itemId || "").trim();
    if (!itemId) continue;
    byId.set(itemId, {
      itemId,
      hp: Math.max(0, Math.floor(Number(update?.hp) || 0)),
      hpMax: Math.max(0, Math.floor(Number(update?.hpMax) || 0)),
    });
  }
  if (!byId.size) return;

  for (const update of byId.values()) {
    syncHPBarNow(update.itemId, update.hp, update.hpMax);
    void syncHPTextNow(update.itemId, update.hp, update.hpMax);
    syncTrackerHPNow(update.itemId, update.hp, update.hpMax);
  }

  const mutation = await runEffectsMutation([{
    type: "hp:set", damageEnds: false, updates: [...byId.values()],
  }], { history: false, kind: "hp", targetIds: [...byId.keys()] });
  requireAppliedEffectsMutation(mutation);

  for (const update of byId.values()) {
    try {
      await saveHPToMemoryByItemId(update.itemId, update.hp, update.hpMax);
    } catch (err) {
      console.warn("[hpMemory] multi save error:", err?.message || err);
    }
  }
  return mutation;
}

async function applyGroupHPMaxDelta(itemId, delta) {
  const amount = Math.floor(Number(delta) || 0);
  if (!amount) return 0;

  const { members, me } = await _getGroupForItemId(itemId);
  if (members.length <= 1) return 0;

  const items = await OBR.scene.items.getItems(members);
  const updates = items
    .filter((item) => item.metadata?.[META_KEY]?.inInitiative === true)
    .map((item) => {
      const meta = item.metadata?.[META_KEY] || {};
      const hp = Math.max(0, Math.floor(Number(meta.hp) || 0));
      const hpMax = Math.max(0, Math.floor(Number(meta.hpMax) || 0));
      return {
        itemId: item.id,
        hp: Math.max(0, hp + amount),
        hpMax: Math.max(0, hpMax + amount),
      };
    });
  if (updates.length <= 1) return 0;

  const groupName = _parseIndexedName(me?.name || "Gruppo").base || "Gruppo";
  const historyIds = await getZeroHPConditionHistoryIds(
    updates.map((update) => update.itemId)
  );
  let hpMutation = null;
  const historyResult = await withItemMetaHistory({
    kind: "hp",
    label: `Ricalibrazione PF/Max gruppo: ${groupName} (×${updates.length})`,
    decorateEntry: (entry) => decorateCompositeEffectsHistoryEntry({ entry, mutation: hpMutation, effectMetadataFields: ["conditions", SPELLS_META_KEY, CONC_META_KEY] }),
    itemIds: historyIds,
    fields: ["hp", "hpMax", "tempHp", "tempHpSource", "conditions", SPELLS_META_KEY, CONC_META_KEY],
  }, async () => { hpMutation = await updateMultipleHP(updates); });
  if (historyResult?.partial) {
    try { await OBR.notification.show("PF applicati parzialmente; usa la cronologia per annullare prima di ripetere.", "WARNING"); }
    catch (error) { console.warn("[hp] partial commit notification:", error); }
  }

  return updates.length;
}

async function applyGroupHPMaxDeltaWithRenderLock(itemId, delta) {
  const wasSuspended = __suspendRenders;
  __suspendRenders = true;
  try {
    return await applyGroupHPMaxDelta(itemId, delta);
  } finally {
    __suspendRenders = wasSuspended;
  }
}

function getEditingHPForId() {
  return __editingHPForId;
}

    // ===== Colori fazione (border/glow + base per i gradienti)
  function factionColors(att) {
  switch (att) {
    case "enemy":
      return {
        border: "#ef4444",
        glow: "rgba(239,68,68,.28)",
        base: "#ef4444",
      };
    case "neutral":
      return {
        border: "#eab308",
        glow: "rgba(234,179,8,.24)",
        base: "#eab308",
      };
    case "pc": // NEW: azzurro per i personaggi
      return {
        border: "#3AA7FF",
        glow: "rgba(58,167,255,.28)",
        base: "#3AA7FF",
      };
    default: // ally
      return {
        border: "#22c55e",
        glow: "rgba(34,197,94,.28)",
        base: "#22c55e",
      };
  }
}

  // helper: hex -> rgba con alpha
  function rgba(hex, a) {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    if (!m) return hex; // fallback se già rgba
    const r = parseInt(m[1], 16), g = parseInt(m[2], 16), b = parseInt(m[3], 16);
    return `rgba(${r},${g},${b},${a})`;
  }

  function clamp01(n){ return Math.max(0, Math.min(1, n)); }
  // The map bars' colours (hpbar-items.js, the --obrt-hp-* tokens), so the tracker and the map show one bar (lot L2).
  function hpColorByPct(p){
    if (p > 0.66) return "#22c55e"; // verde
    if (p > 0.33) return "#f59e0b"; // ambra
    return "#ef4444";               // rosso
  }

  // Mostra "cur/max"; se cur > max, colora cur per indicare Temp HP
  // Mostra "cur/max"; se cur > max, colora cur per indicare Temp HP
  function formatHPHTML(cur, max, tempHp = 0) {
  // CAP-TEMP: the HP up to the maximum, then the temporary hit points as "+N" (an HP above the maximum is the old
  // encoding of them).
  const state = quickHPStateOf({ hp: cur, hpMax: max, tempHp });

  if (state.tempHp > 0) {
    // pointer-events:none → il click passa alla pill (evitiamo target=span)
    return `${state.hp}/${state.hpMax}<span style="color:${TEMP_HP_COLOR};pointer-events:none"> +${state.tempHp}</span>`;
  }
  return `${state.hp}/${state.hpMax}`;
}

// tempHp: the creature's temporary hit points (CAP-TEMP); without them each card keeps those it shows.
function syncTrackerHPNow(itemId, hp, hpMax, tempHp = null) {
  const knownTempHp = tempHp === null || tempHp === undefined ? null : Math.max(0, Math.floor(Number(tempHp) || 0));
  const nHP = quickHPStateOf({ hp, hpMax }).hp;
  const nHPMax = Math.max(0, Math.floor(Number(hpMax) || 0));
  const hasHP = nHPMax > 0;
  const pct = hasHP ? Math.max(0, Math.min(1, nHP / nHPMax)) : 0;
  for (const pill of document.querySelectorAll('[data-spell-board-token-hp="1"], [data-shared-hp-badge="1"]')) {
    if (pill.dataset.itemId !== String(itemId) || pill.dataset.hpEditing === "1") continue;
    pill.textContent = `PF ${nHP} / ${nHPMax}`;
    const label = pill.dataset.sharedHpLabel || pill.dataset.spellBoardTokenLabel || "Mano arcana";
    pill.title = `Punti ferita di ${label}. Clicca per modificare`;
  }
  const cards = Array.from(document.querySelectorAll("[data-tracker-card='1']"))
    .filter((card) => card.dataset.itemId === String(itemId) ||
      card.__selectionItemIds?.includes(String(itemId)));

  if (!IS_GM && cards.some((card) => (card.__hpMode || "hidden") !== "exact")) {
    // Only this creature's cards are rebuilt, and renderTrack projects their HP again with the options' view; the
    // request merges with the item event's own. A card that cannot be rebuilt alone falls back to the full render.
    void __requestIncrementalTrackerItems(
      { sceneEpoch: currentSceneEpoch(), revision: __latestSceneItemEventRevision },
      { mode: "cards", itemIds: [String(itemId)] },
      "hp-projection",
    ).then((scheduled) => (scheduled ? null : renderAll("hp-projection")))
      .catch((error) => {
        console.warn("[initiative] hp projection render:", error?.message || error);
        return renderAll("hp-projection");
      });
    return;
  }

  for (const card of cards) {
    const canSeeHP = card.dataset.hpCanSee === "1";
    const showHP = canSeeHP && hasHP;
    const downByHP = showHP && card.dataset.groupCollapsed !== "1" && nHP <= 0;
    // Lot L4 of the tracker UI study: the condition Morto keeps the skull whatever the HP; at 0 HP the card shows what
    // the next render will draw (KO, or the skull of a creature that is not a PC).
    const deadByCondition = card.dataset.deadByCondition === "1";
    const knockedOut = downByHP || deadByCondition;
    const dead = deadByCondition || (downByHP && card.dataset.vitalAtZero === "dead");
    card.dataset.hpVisible = showHP ? "1" : "0";
    card.dataset.knockedOut = knockedOut ? "1" : "0";
    card.style.filter = dead
      ? DEAD_CARD_FILTER
      : knockedOut
        ? KNOCKED_OUT_CARD_FILTER
        : card.dataset.compactCard === "1" && card.dataset.active === "1"
          ? "brightness(1.13)"
          : "none";
    card.style.opacity = dead ? ".8" : knockedOut ? ".84" : "1";

    // The compact HP text carries data-badge="hp" for its editor (lot 6.4) but keeps its own format, written below.
    // The card's own HP, not a summon's or a shared-HP badge that may stand before it (the spell chip in the header).
    const pill = card.querySelector(
      "[data-badge='hp']:not([data-card-hp-text='1']):not([data-spell-board-token-hp='1']):not([data-shared-hp-badge='1'])",
    );
    const shownTempHp = (element) => quickHPStateOf({ hp, hpMax, tempHp: knownTempHp ?? element?.dataset?.tempHp }).tempHp;
    if (pill && pill.dataset.hpEditing !== "1") {
      const cardTempHp = shownTempHp(pill);
      pill.innerHTML = formatHPHTML(nHP, nHPMax, cardTempHp);
      pill.dataset.tempHp = String(cardTempHp);
      pill.style.color = knockedOut ? "rgba(255,255,255,.58)" : "#fff";
    }

    const hpText = card.querySelector("[data-card-hp-text='1']");
    // An open editor keeps its fields: it shows the result itself when it commits.
    if (hpText && hpText.dataset.hpEditing !== "1") {
      if (showHP) writeCompactHPText(hpText, nHP, nHPMax, { tempHp: shownTempHp(hpText) });
      else hpText.textContent = "";
      hpText.style.display = showHP ? "block" : "none";
      hpText.style.color = knockedOut ? "rgba(255,255,255,.58)" : "#fff";
    }

    const fill = card.querySelector("[data-hp-fill='1']");
    if (fill) {
      // CAP-TEMP: the temporary hit points right after the HP, on their total (none on a status or bar-only card).
      const bar = showHP ? quickHPBarSegments({ hp: nHP, hpMax: nHPMax, tempHp: shownTempHp(pill || hpText) })
        : { hpRatio: pct, tempRatio: 0 };
      fill.style.width = `${bar.hpRatio * 100}%`;
      writeHPBarTempSegment(fill.parentElement, bar);
      fill.style.background = knockedOut ? "#475569" : hpColorByPct(pct);
      if (fill.parentElement) fill.parentElement.style.display = showHP ? "block" : "none";
    }

    // Lot L4: KO or the skull; a badge of the other kind gives way to the right one.
    const vitalKind = dead ? "dead" : "down";
    let koBadge = card.querySelector("[data-card-ko-badge='1']");
    if (koBadge && knockedOut && (koBadge.dataset.vitalState || "down") !== vitalKind) {
      koBadge.remove();
      koBadge = null;
    }
    if (knockedOut && !koBadge) {
      koBadge = buildVitalStateBadge(vitalKind, { title: `Fuori combattimento: 0 / ${nHPMax}` });
      Object.assign(koBadge.style, card.dataset.compactCard === "1" ? {
        ...compactKnockedOutBadgeStyle(Number(card.dataset.portraitSize) || 49),
        pointerEvents: "none",
      } : {
        position: "absolute", left: card.dataset.koBadgeLeft || "42px",
        top: card.dataset.koBadgeTop || "1px", height: "20px", minWidth: "25px",
        zIndex: "8", pointerEvents: "none",
      });
      card.appendChild(koBadge);
    } else if (!knockedOut) {
      koBadge?.remove();
    } else if (koBadge && !dead) {
      koBadge.title = `Fuori combattimento: 0 / ${nHPMax}`;
    }
    // The C of concentration gives way to the KO, as on a card drawn at 0 HP (lot L4).
    const concentrationBadge = card.querySelector("[data-card-concentration-badge='1']");
    if (concentrationBadge) concentrationBadge.style.display = knockedOut ? "none" : "";
  }
}

  // aggiorna l'iniziativa del token e riallinea l'ordine
  async function updateInitiative(itemId, nextVal, sceneEpoch = currentSceneEpoch()) {
  if (!__isCurrentSceneOperation(sceneEpoch, "update-initiative")) return;
  const val = Number.isFinite(Number(nextVal)) ? Math.floor(Number(nextVal)) : 0;
  const { baseId, idx } = splitParagonId(itemId);

  // aggiorna stato per-card
  await setSceneState(prev => {
    const p = { ...(prev?.paragonInits || {}) };
    const arr = Array.isArray(p[baseId]) ? p[baseId].slice() : [];
    const wantLen = Math.max(arr.length, idx + 1);
    while (arr.length < wantLen) arr.push(val);
    arr[idx] = val;
    p[baseId] = arr;
    return { ...(prev || {}), paragonInits: p };
  }, sceneEpoch);

  if (!__isCurrentSceneOperation(sceneEpoch, "update-initiative")) return;

  // se è il card 0 (base), scrivi anche nel token per coerenza con la logica esistente
  if (idx === 0) {
    await OBR.scene.items.updateItems([baseId], (items) => {
      for (const it of items) {
        const prevMeta = (it.metadata && it.metadata[META_KEY]) || {};
        it.metadata = { ...(it.metadata || {}), [META_KEY]: { ...prevMeta, ...initiativeInputPatch(it,val), initiative: val, initTouched: true } };
      }
    });
  }
}

function bindInitiativeEditorForEntry(badge, entry) {
  if (entry.reflexTurn) {
    badge.title="Riflessi da Furfante · iniziativa −10 nel primo round";
    badge.style.cursor="default";
    delete badge.dataset.badge;
    return;
  }
  let editorSessionEpoch = null;
  bindClassicInitiativeEditor({
    badge,
    isEditable: () => !entry.isEpic && !entry.isEpicAction,
    armClickIgnore: armDocClickIgnore,
    beginEdit: async () => {
      editorSessionEpoch = currentSceneEpoch();
      __suspendRenders = true;
      __editingInitForId = entry.id;
      await closeOpenEditors();
    },
    readValue: async () => {
      let liveInitiative = null;
      try {
        const [live] = await OBR.scene.items.getItems([entry.id]);
        const meta = live?.metadata?.[META_KEY] || {};
        if (Number.isFinite(meta.initiative)) {
          liveInitiative = Math.floor(Number(meta.initiative));
        }
      } catch {}
      return liveInitiative ??
        (Number.isFinite(entry.initiative)
          ? Math.floor(Number(entry.initiative))
          : 0);
    },
    editorReady: () => {
      if (!__initiativeFillMode) __suspendRenders = false;
    },
    cleanupEdit: () => {
      __editingInitForId = null;
      __scheduleEditorDirtyFlush();
    },
    saveValue: async (normalized) => {
      const sceneEpoch = editorSessionEpoch ?? currentSceneEpoch();
      if (!__isCurrentSceneOperation(sceneEpoch, "inline-init-save")) return;
      await updateInitiative(entry.id, normalized, sceneEpoch);
      if (!__isCurrentSceneOperation(sceneEpoch, "inline-init-save")) return;
      try {
        await trySeedGroupInitiative(entry.id, normalized, {
          deferRender: __initiativeFillMode,
          forceAll: entry.__groupCollapsed === true,
        }, sceneEpoch);
      } catch (error) {
        console.warn(error);
      }
    },
    afterCommit: async () => {
      const sceneEpoch = editorSessionEpoch ?? currentSceneEpoch();
      if (!__isCurrentSceneOperation(sceneEpoch, "inline-init-commit")) return;
      if (__initiativeFillMode) {
        __initiativeFillSession?.completed?.add(entry.id);
        refreshInitiativeFillVisuals();
        return;
      }
      await reconcileStateWithItems(sceneEpoch);
      if (!__isCurrentSceneOperation(sceneEpoch, "inline-init-commit")) return;
      await renderAll();
      requestAnimationFrame(() => {
        if (!__isCurrentSceneOperation(sceneEpoch, "inline-init-commit")) return;
        const currentCard = document.querySelector(
          `[data-item-id="${entry.id}"]`
        );
        currentCard?.scrollIntoView?.({
          behavior: smoothScrollBehavior(),
          block: "center",
          inline: "nearest",
        });
      });
    },
    afterCancel: async (options = {}) => {
      if (options.deferRender === true) return;
      const sceneEpoch = editorSessionEpoch ?? currentSceneEpoch();
      if (!__isCurrentSceneOperation(sceneEpoch, "inline-init-cancel")) return;
      if (__initiativeFillMode) await finishInitiativeFillMode(sceneEpoch);
      else await renderAll();
    },
    isFillMode: () => __initiativeFillMode,
    finishFillMode: (sceneEpoch = editorSessionEpoch ?? currentSceneEpoch()) =>
      finishInitiativeFillMode(sceneEpoch),
    openFillNeighbor: (goPrev) => {
      const sceneEpoch = editorSessionEpoch ?? currentSceneEpoch();
      return openInitiativeFillNeighbor(entry.id, goPrev, sceneEpoch);
    },
    commitAndOpenNeighbor: async ({ goPrev, commit }) => {
      const sceneEpoch = editorSessionEpoch ?? currentSceneEpoch();
      if (!__isCurrentSceneOperation(sceneEpoch, "inline-init-commit-neighbor")) return;
      let preOrder = [];
      try {
        const state = await getSceneState();
        if (!__isCurrentSceneOperation(sceneEpoch, "inline-init-commit-neighbor")) return;
        preOrder = Array.isArray(state?.order) ? [...state.order] : [];
      } catch {}

      await commit();
      if (!__isCurrentSceneOperation(sceneEpoch, "inline-init-commit-neighbor")) return;
      const direction = goPrev ? -1 : 1;
      const index = preOrder.indexOf(entry.id);
      let targetId = null;
      for (
        let cursor = index + direction;
        index >= 0 && cursor >= 0 && cursor < preOrder.length;
        cursor += direction
      ) {
        const candidateId = preOrder[cursor];
        const candidateCard = document.querySelector(
          `[data-item-id="${candidateId}"]`
        );
        const candidateBadge = document.querySelector(
          `[data-badge="init"][data-item-id="${candidateId}"]`
        );
        const editable = !!candidateBadge &&
          candidateCard?.dataset.groupCollapsed !== "1" &&
          candidateCard?.dataset.isEpic !== "1" &&
          !isEpicActionId(candidateId);
        if (editable) {
          targetId = candidateId;
          break;
        }
      }

      if (!targetId || !__isCurrentSceneOperation(sceneEpoch, "inline-init-commit-neighbor")) return;
      requestAnimationFrame(() => {
        if (!__isCurrentSceneOperation(sceneEpoch, "inline-init-commit-neighbor")) return;
        const nextBadge = document.querySelector(
          `[data-badge="init"][data-item-id="${targetId}"]`
        );
        if (!nextBadge) return;
        nextBadge.dispatchEvent(new PointerEvent("pointerdown", {
          bubbles: true,
        }));
        nextBadge.scrollIntoView?.({
          block: "center",
          inline: "nearest",
          behavior: smoothScrollBehavior(),
        });
        const nextInput = nextBadge.querySelector("input");
        if (nextInput) {
          try {
            nextInput.focus({ preventScroll: true });
            nextInput.select();
          } catch {}
        }
      });
    },
  });
}

// Tab from a card's HP opens the next card's editor, which first reads its values from the scene: a Tab pressed in
// that moment found no field and the browser moved the focus to the tracker's buttons. Until that editor is ready
// (or for two seconds at most) Tab stays where it is; the editor's own fields handle it as before.
let __hpEditorTabHandoffUntil = 0;
let __hpEditorTabGuardMounted = false;

function __holdTabUntilHPEditorReady() {
  __hpEditorTabHandoffUntil = Date.now() + 2000;
  if (__hpEditorTabGuardMounted) return;
  __hpEditorTabGuardMounted = true;
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Tab" || Date.now() >= __hpEditorTabHandoffUntil) return;
    if (event.target?.closest?.("[data-badge='hp']")) return;
    event.preventDefault();
  }, true);
}

function __releaseTabAfterHPEditorHandoff() {
  __hpEditorTabHandoffUntil = 0;
}

function bindHPEditorForEntry(
  pill,
  hpFill,
  setHPDeltaButtonActive,
  entry,
  options = {},
) {
  // A Paragon's extra turn (`boss::p1`) edits its token's hit points: entry.id stays the card's editor identity.
  const tokenId = entry.__paragonBaseId || entry.id;
  const customSaveValues = typeof options.saveValues === "function"
    ? options.saveValues
    : null;
  const customAfterCommit = typeof options.afterCommit === "function"
    ? options.afterCommit
    : null;
  const customCommitAndOpenNeighbor = typeof options.commitAndOpenNeighbor === "function"
    ? options.commitAndOpenNeighbor
    : null;
  let lastHPHistoryEntryId = "";
  let concentrationCauseHistoryEntryId = "";
  let concentrationWarningSceneEpoch = null;
  let editorSceneEpoch = null;
  const isCurrentHPEditorOperation = () =>
    Number.isSafeInteger(editorSceneEpoch) && isCurrentSceneEpoch(editorSceneEpoch);
  bindClassicHPEditor({
    pill,
    itemId: entry.id,
    snapshotHP: entry.hp,
    snapshotHPMax: entry.hpMax,
    // CAP-TEMP: the temporary hit points' field, on the creature's own HP (not a spell token's, not a shared badge).
    editableTempHp: options.editableTempHp ?? (!customSaveValues && options.editableHPMax !== false),
    snapshotTempHp: entry.tempHp,
    hpFill,
    getEditingItemId: () => __editingHPForId,
    isCurrentEditor: () => __editingHPForId === entry.id,
    isCurrentOperation: isCurrentHPEditorOperation,
    armClickIgnore: armDocClickIgnore,
    handoffEditor: async () => {
      const sceneEpoch = currentSceneEpoch();
      __suspendRenders = true;
      try {
        await closeOpenEditors();
      } catch {}
      requestAnimationFrame(() => {
        if (!__isCurrentSceneOperation(sceneEpoch, "hp-editor-handoff")) return;
        armDocClickIgnore(250);
        const nextPill = document.querySelector(
          `[data-badge="hp"][data-item-id="${entry.id}"]`
        );
        nextPill?.dispatchEvent(new PointerEvent("pointerdown", {
          bubbles: true,
        }));
        if (__isCurrentSceneOperation(sceneEpoch, "hp-editor-handoff")) {
          __suspendRenders = false;
        }
      });
    },
    beginEdit: async () => {
      editorSceneEpoch = currentSceneEpoch();
      __suspendRenders = true;
      __editingHPForId = entry.id;
      await closeOpenEditors();
      if (!isCurrentHPEditorOperation()) {
        __editingHPForId = null;
        __suspendRenders = false;
        editorSceneEpoch = null;
      }
    },
    readLiveValues: async () => {
      const values = {};
      const operationSceneEpoch = editorSceneEpoch;
      if (!isCurrentHPEditorOperation()) return values;
      try {
        const [live] = await OBR.scene.items.getItems([tokenId]);
        if (!isCurrentSceneEpoch(operationSceneEpoch)) return values;
        const meta = live?.metadata?.[META_KEY] || {};
        if (Number.isFinite(meta.hp)) values.hp = meta.hp;
        if (Number.isFinite(meta.hpMax)) values.hpMax = meta.hpMax;
        if (live) values.tempHp = Math.max(0, Math.floor(Number(meta.tempHp) || 0));
      } catch {}
      return values;
    },
    editorReady: () => {
      __suspendRenders = false;
      __releaseTabAfterHPEditorHandoff();
    },
    cleanupEdit: () => {
      const operationSceneEpoch = editorSceneEpoch;
      __editingHPForId = null;
      if (Number.isSafeInteger(operationSceneEpoch) &&
          isCurrentSceneEpoch(operationSceneEpoch)) {
        __scheduleEditorDirtyFlush();
      }
    },
    syncRecoveredValues: ({ hp, hpMax, tempHp }) => {
      if (!isCurrentHPEditorOperation()) return;
      syncHPBarNow(tokenId, hp, hpMax);
      void syncHPTextNow(tokenId, hp, hpMax);
      syncTrackerHPNow(tokenId, hp, hpMax, tempHp);
    },
    parseRelativeDelta: parseRelativeHPDelta,
    setDeltaButtonActive: setHPDeltaButtonActive,
    shouldIgnoreDocumentClick: () => Date.now() < __ignoreDocClickUntil,
    formatHP: options.formatHP || formatHPHTML,
    hpColorByPct,
    // A refused HP save goes back to the token's values: the GM is told (lot L19).
    onSaveError: () => {
      void OBR.notification.show("PF non salvati: il token è cambiato nel frattempo. Riapri il valore e riprova.", "WARNING")
        .catch(() => {});
    },
    saveValues: customSaveValues || (async ({
      nextHP,
      nextHPMax,
      nextTempHp,
      tempHpCause,
      recalibratesMax,
      baseHP,
      baseHPMax,
    }) => {
      concentrationWarningSceneEpoch = currentSceneEpoch();
      const operationSceneEpoch = concentrationWarningSceneEpoch;
      let historyIds = [tokenId];
      try {
        const group = await _getGroupForItemId(tokenId);
        historyIds = Array.from(new Set([
          tokenId,
          ...(group?.members || []),
        ]));
      } catch {}
      historyIds = sharedHpScopeIds(await OBR.scene.items.getItems(), historyIds);
      historyIds = await getZeroHPConditionHistoryIds(historyIds);

      lastHPHistoryEntryId = "";
      concentrationCauseHistoryEntryId = "";
      const hpMutations = [];
      const historyResult = await withItemMetaHistory({
        kind: "hp",
        label: recalibratesMax ? "Ricalibrazione PF/Max" : "Modifica PF",
        decorateEntry: (entry) => decorateCompositeEffectsHistoryEntry({ entry, mutation: hpMutations, effectMetadataFields: ["conditions", SPELLS_META_KEY, CONC_META_KEY] }),
        itemIds: historyIds,
        onHistoryStatus: ({ entry: historyEntry }) => {
          const entryId = String(historyEntry?.id || "").trim();
          if (entryId) concentrationCauseHistoryEntryId = entryId;
        },
        onRecorded: (historyEntry) => {
          lastHPHistoryEntryId = String(historyEntry?.id || "").trim();
        },
        fields: [
          "hp",
          "hpMax",
          "tempHp",
          "tempHpSource",
          "conditions",
          SPELLS_META_KEY,
          CONC_META_KEY,
        ],
        sceneEpoch: operationSceneEpoch,
        isCurrent: (candidateEpoch) => isCurrentSceneEpoch(candidateEpoch),
      }, async () => {
        hpMutations.push(await updateHP(tokenId, nextHP, nextHPMax, { hp: baseHP ?? entry.hp, hpMax: baseHPMax ?? entry.hpMax },
          nextTempHp, tempHpCause));
        if (options.seedGroupHP !== false) {
          await trySeedGroupHP(tokenId, nextHP, nextHPMax, (mutation) => hpMutations.push(mutation));
        }
      });
      if (historyResult?.partial) {
        try { await OBR.notification.show("PF applicati parzialmente; usa la cronologia per annullare prima di ripetere.", "WARNING"); }
        catch (error) { console.warn("[hp] partial commit notification:", error); }
      }
      // Trasformazioni, decision G39: a form the editor brought to 0 HP ended, and the creature's own HP came back whole
      // (no excess from a typed value: the damage with its excess goes through the manual effects console).
      const formReturn = hpMutations.flatMap((mutation) => mutation?.plan?.reactionRecords || [])
        .find((record) => record?.kind === "transformation");
      if (formReturn) {
        try { await OBR.notification.show(`${formReturn.text}. Per il danno in eccesso usa «Effetti».`, "INFO"); }
        catch (error) { console.warn("[hp] transformation notification:", error); }
      }
    }),
    afterCommit: customAfterCommit || (async ({
      recalibratesMax,
      concentrationDamage,
    }) => {
      if (recalibratesMax || concentrationDamage <= 0) return;
      const sceneEpoch = concentrationWarningSceneEpoch;
      if (!Number.isSafeInteger(sceneEpoch) || !isCurrentSceneEpoch(sceneEpoch)) return;
      try {
        await showConcentrationDamageWarning([{
          itemId: tokenId,
          damage: concentrationDamage,
        }], {
          causeHistoryEntryId: concentrationCauseHistoryEntryId,
          sceneEpoch,
        });
      } catch (error) {
        console.warn(
          "[concentration] damage warning error:",
          error?.message || error
        );
      }
    }),
    editableHPMax: options.editableHPMax !== false,
    readOnlyHPMaxTitle: options.readOnlyHPMaxTitle,
    commitAndOpenNeighbor: customCommitAndOpenNeighbor || (async ({ goPrev, commit }) => {
      const direction = goPrev ? -1 : 1;
      let targetId = null;
      __suspendRenders = true;
      __holdTabUntilHPEditorReady();
      try {
        let preOrder = [];
        try {
          const state = await getSceneState();
          preOrder = Array.isArray(state?.order) ? [...state.order] : [];
        } catch {}

        await commit();
        const index = preOrder.indexOf(entry.id);
        for (
          let cursor = index + direction;
          index >= 0 && cursor >= 0 && cursor < preOrder.length;
          cursor += direction
        ) {
          const candidateId = preOrder[cursor];
          const candidateCard = document.querySelector(
            `[data-item-id="${candidateId}"]`
          );
          const candidatePill = document.querySelector(
            `[data-badge="hp"][data-item-id="${candidateId}"]`
          );
          const editable = !!candidatePill &&
            candidateCard?.dataset.groupCollapsed !== "1" &&
            !isEpicActionId(candidateId);
          if (editable) {
            targetId = candidateId;
            break;
          }
        }

        if (!targetId) {
          __suspendRenders = false;
          __releaseTabAfterHPEditorHandoff();
          return;
        }
        requestAnimationFrame(() => {
          const nextPill = document.querySelector(
            `[data-badge="hp"][data-item-id="${targetId}"]`
          );
          if (!nextPill) {
            __suspendRenders = false;
            __releaseTabAfterHPEditorHandoff();
            return;
          }
          armDocClickIgnore(250);
          nextPill.dispatchEvent(new PointerEvent("pointerdown", {
            bubbles: true,
          }));
          nextPill.scrollIntoView?.({
            block: "center",
            inline: "nearest",
            behavior: smoothScrollBehavior(),
          });
          requestAnimationFrame(() => {
            __suspendRenders = false;
          });
        });
      } catch (error) {
        __suspendRenders = false;
        __releaseTabAfterHPEditorHandoff();
        throw error;
      }
    }),
  });
}

function bindSpellBoardTokenHPEditor(pill, boardToken, spell) {
  if (!IS_GM || !pill || !boardToken?.itemId) return;
  const hp = Math.max(0, Math.floor(Number(boardToken.state?.hp) || 0));
  const hpMax = Math.max(0, Math.floor(Number(boardToken.state?.hpMax) || 0));
  if (!hpMax) return;
  const entry = {
    id: boardToken.itemId,
    hp,
    hpMax,
    name: String(spell?.name || boardToken.label || "Mano arcana").trim(),
  };
  bindHPEditorForEntry(
    pill,
    null,
    () => {},
    entry,
    {
      editableHPMax: false,
      formatHP: (current, maximum) => (
        `PF ${Math.max(0, Math.floor(Number(current) || 0))} / ${Math.max(0, Math.floor(Number(maximum) || 0))}`
      ),
      saveValues: async ({ nextHP }) => {
        await executeSpellBoardTokenStateUpdate({
          group: {
            itemId: boardToken.itemId,
            casterId: boardToken.casterId,
            instanceId: boardToken.instanceId,
            spellId: boardToken.spellId,
            name: entry.name,
          },
          hp: Math.max(0, Math.min(hpMax, Math.floor(Number(nextHP) || 0))),
        });
      },
      afterCommit: async ({ nextHP, nextHPMax }) => {
        __suspendRenders = false;
        syncTrackerHPNow(
          boardToken.itemId,
          Math.max(0, Math.min(hpMax, Math.floor(Number(nextHP) || 0))),
          nextHPMax,
        );
        await renderAll("spell-board-token-hp");
      },
      commitAndOpenNeighbor: async ({ commit }) => {
        await commit();
        __suspendRenders = false;
      },
    },
  );
}

function bindSpellBoardTokenCompanionHPEditor(pill, companion) {
  if (!IS_GM || !pill || !companion?.itemId) return;
  if (companion.sharedHp || companion.rangerBeast) {
    bindHPEditorForEntry(pill, null, () => {}, {
      id: companion.itemId, name: companion.label, hp: companion.hp, hpMax: companion.hpMax,
    }, {
      seedGroupHP: false,
      editableHPMax: false,
      readOnlyHPMaxTitle: companion.rangerBeast ? "Il massimo segue la scheda della bestia" : "Il massimo segue i PF massimi del token principale",
      formatHP: (hp, hpMax) => `PF ${Math.max(0, Math.floor(Number(hp) || 0))} / ${Math.max(0, Math.floor(Number(hpMax) || 0))}`,
      commitAndOpenNeighbor: async ({ commit }) => { await commit(); __suspendRenders = false; },
    });
    return;
  }
  bindSpellBoardTokenHPEditor(pill, companion, { name: companion.label });
}

function __trackerCompanionsForEntry(entry, companionMap) {
  const summons = [...spellBoardTokenCompanionsForEntry(entry, companionMap)];
  // A player sees a summon's hit points only where the card shows its caster's exact ones (an enemy's are hidden),
  // as for the shared-HP children, which the projection already hides.
  if (entry?.rangerBeast && !entry.__groupCollapsed && !(Number(entry.__paragonIndex) > 0))
    summons.push(entry.rangerBeast);
  const companions = IS_GM || (entry?.hpDisclosure?.mode || "exact") === "exact"
    ? summons
    : summons.map((companion) => ({ ...companion, hp: undefined, hpMax: undefined }));
  if (entry?.__groupCollapsed || (entry?.__paragonIndex !== undefined && Number(entry.__paragonIndex) > 0)) return companions;
  return [...companions, ...(entry.sharedHpChildren || [])];
}

async function saveClassicTrackerEntryName(entry, nextName) {
  await OBR.scene.items.updateItems([entry.id], (items) => {
    const item = items[0];
    __setSceneTokenDisplayName(item, nextName);
  });
  entry.name = nextName;
}


function initiativeFillGroupEntries(entries, groupKey) {
  return entries.filter((entry) => _groupKeyFromEntry(entry) === groupKey);
}

async function collectInitiativeFillCandidates() {
  const entries = await readEntries();
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const candidates = [];
  const seenGroups = new Set();
  for (const badge of Array.from(document.querySelectorAll('[data-badge="init"][data-item-id]'))) {
    const card = badge.closest("[data-item-id]");
    const itemId = badge.dataset.itemId;
    const entry = byId.get(itemId) || byId.get(splitParagonId(itemId).baseId);
    if (!card || !entry || entry.isEpic || isEpicActionId(itemId)) continue;
    const collapsed = card.dataset.groupCollapsed === "1";
    const groupKey = card.dataset.groupKey || _groupKeyFromEntry(entry);
    if (collapsed) {
      if (seenGroups.has(groupKey)) continue;
      seenGroups.add(groupKey);
      const members = initiativeFillGroupEntries(entries, groupKey);
      if (members.some((member) => member.initTouched !== true)) candidates.push(itemId);
    } else if (entry.initTouched !== true) {
      candidates.push(itemId);
    }
  }
  return candidates;
}

function refreshInitiativeFillVisuals() {
  const session = __initiativeFillSession;
  const pendingIds = new Set(session?.ids || []);
  const completedIds = session?.completed || new Set();
  for (const badge of Array.from(document.querySelectorAll('[data-badge="init"][data-item-id]'))) {
    const pending = __initiativeFillMode
      && pendingIds.has(badge.dataset.itemId)
      && !completedIds.has(badge.dataset.itemId)
      && !badge.dataset.editing;
    badge.dataset.initPending = pending ? "1" : "0";
    badge.style.border = pending ? "2px dashed rgba(250,204,21,.95)" : (badge.__initNormalBorder || badge.style.border);
    badge.style.boxShadow = pending
      ? "0 0 0 2px rgba(250,204,21,.18), 0 4px 12px rgba(0,0,0,.42)"
      : (badge.__initNormalShadow || badge.style.boxShadow);
  }
}

async function openInitiativeFillCandidate(itemId, sceneEpoch = currentSceneEpoch()) {
  await new Promise((resolve) => requestAnimationFrame(resolve));
  if (!__isCurrentSceneOperation(sceneEpoch, "open-fill-candidate")) return false;
  const badge = document.querySelector(`[data-badge="init"][data-item-id="${itemId}"]`);
  if (!badge) return false;
  badge.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
  badge.scrollIntoView?.({ block: "center", inline: "nearest", behavior: smoothScrollBehavior() });
  return true;
}

async function finishInitiativeFillMode(sceneEpoch = currentSceneEpoch()) {
  if (!__initiativeFillMode) return;
  if (!__isCurrentSceneOperation(sceneEpoch, "finish-initiative-fill")) return;
  if (__initiativeFillSession?.sceneEpoch && !isCurrentSceneEpoch(__initiativeFillSession.sceneEpoch)) return;
  __initiativeFillMode = false;
  __initiativeFillSession = null;
  __suspendRenders = false;
  refreshInitiativeFillVisuals();
  await reconcileStateWithItems(sceneEpoch);
  if (!__isCurrentSceneOperation(sceneEpoch, "finish-initiative-fill")) return;
  await renderAll("initiative-fill-complete");
}

async function startInitiativeFillMode(options = {}) {
  const sceneEpoch = options.sceneEpoch ?? currentSceneEpoch();
  if (!__isCurrentSceneOperation(sceneEpoch, "start-initiative-fill")) return;
  if (__initiativeFillMode) return;
  await closeOpenEditors();
  if (!__isCurrentSceneOperation(sceneEpoch, "start-initiative-fill")) return;
  const ids = await collectInitiativeFillCandidates();
  if (!__isCurrentSceneOperation(sceneEpoch, "start-initiative-fill")) return;
  if (!ids.length) {
    if (options.silent !== true) await OBR.notification.show("Non ci sono iniziative da compilare.", "INFO");
    return;
  }
  __initiativeFillMode = true;
  __initiativeFillSession = { ids, completed: new Set(), sceneEpoch };
  __suspendRenders = true;
  refreshInitiativeFillVisuals();
  await openInitiativeFillCandidate(ids[0], sceneEpoch);
}

async function interruptInitiativeFillForRemovedActor(event) {
  if (!__initiativeFillMode) return false;
  const sceneEpoch = event?.sceneEpoch ?? currentSceneEpoch();
  if (!__isCurrentSceneOperation(sceneEpoch, "interrupt-fill")) return false;

  const removedActorIds = new Set((event?.changedRecords || [])
    .filter(({ before, after }) => {
      const item = before?.item;
      return !after
        && item?.layer === "CHARACTER"
        && !item?.attachedTo
        && item?.metadata?.[META_KEY]?.inInitiative === true;
    })
    .map(({ before }) => before.item.id));
  if (!removedActorIds.size) return false;

  const openInit = document.querySelector('[data-init-editing="1"]');
  const openItemId = openInit?.dataset?.itemId || openInit?.closest("[data-item-id]")?.dataset?.itemId;
  const openItemWasRemoved = openItemId
    ? removedActorIds.has(splitParagonId(openItemId).baseId)
    : false;
  if (openInit && !openItemWasRemoved && typeof openInit.__commitFn === "function") {
    try {
      await openInit.__commitFn();
    } catch (error) {
      console.warn("[initiative-fill] commit before removal:", error?.message || error);
    }
  }

  if (!__isCurrentSceneOperation(sceneEpoch, "interrupt-fill")) return false;

  __initiativeFillMode = false;
  __initiativeFillSession = null;
  __suspendRenders = false;

  if (openInit?.dataset?.initEditing === "1" && typeof openInit.__cancelFn === "function") {
    await openInit.__cancelFn({ deferRender: true });
  }
  if (!__isCurrentSceneOperation(sceneEpoch, "interrupt-fill")) return false;
  __editingInitForId = null;
  refreshInitiativeFillVisuals();
  return true;
}

function sceneItemEventAddsInitiative(event) {
  return (event?.changedRecords || []).some(({ before, after }) => {
    const beforeMeta = before?.item?.metadata?.[META_KEY];
    const afterItem = after?.item;
    const afterMeta = afterItem?.metadata?.[META_KEY];
    return !!before
      && afterItem?.layer === "CHARACTER"
      && !afterItem?.attachedTo
      && afterMeta?.inInitiative === true
      && afterMeta?.initTouched !== true
      && beforeMeta?.inInitiative !== true;
  });
}

function initiativeFillShowsAddedActors(event) {
  const addedIds = (event?.changedRecords || [])
    .filter(({ before, after }) => {
      const beforeMeta = before?.item?.metadata?.[META_KEY];
      const afterItem = after?.item;
      const afterMeta = afterItem?.metadata?.[META_KEY];
      return !!before
        && afterItem?.layer === "CHARACTER"
        && !afterItem?.attachedTo
        && afterMeta?.inInitiative === true
        && afterMeta?.initTouched !== true
        && beforeMeta?.inInitiative !== true;
    })
    .map(({ after }) => after.item.id);
  if (!addedIds.length) return false;

  const cards = Array.from(document.querySelectorAll("[data-tracker-card='1']"));
  return addedIds.every((id) => cards.some((card) =>
    card.dataset.itemId === id || card.__selectionItemIds?.includes(id)
  ));
}


async function openInitiativeFillNeighbor(currentId, goPrev = false, sceneEpoch = currentSceneEpoch()) {
  const session = __initiativeFillSession;
  if (!__initiativeFillMode || !session || !__isCurrentSceneOperation(sceneEpoch, "open-fill-neighbor")) return;
  const currentIndex = session.ids.indexOf(currentId);
  const direction = goPrev ? -1 : 1;
  const targetIndex = currentIndex + direction;
  if (targetIndex < 0 || targetIndex >= session.ids.length) {
    if (!goPrev) await finishInitiativeFillMode(sceneEpoch);
    return;
  }
  await openInitiativeFillCandidate(session.ids[targetIndex], sceneEpoch);
}


// ===== Legendary helpers =====

async function setParagonActions(baseId, nextActions, sceneEpoch = currentSceneEpoch()) {
  if (!__isCurrentSceneOperation(sceneEpoch, "set-paragon-actions")) return;
  const n = Math.max(0, Math.floor(Number(nextActions) || 0));
  await OBR.scene.items.updateItems([baseId], (items) => {
    const it = items[0];
    if (!it) return;
    const me = { ...(it.metadata?.[META_KEY] || {}) };
    if (n <= 1) {
      // disattiva Paragon se <=1
      if (me.paragon) delete me.paragon;
    } else {
      me.paragon = { actions: n };
    }
    it.metadata = { ...(it.metadata || {}), [META_KEY]: me };
  });

  if (!__isCurrentSceneOperation(sceneEpoch, "set-paragon-actions")) return;

  // adatta paragonInits (mantieni le prime, tronca/estendi col valore della base)
  const baseEntries = await readEntries();
  if (!__isCurrentSceneOperation(sceneEpoch, "set-paragon-actions")) return;
  const base = baseEntries.find(x => x.id === baseId);
  const baseInit = Number(base?.initiative) || 0;

  await setSceneState(prev => {
    const p = { ...(prev?.paragonInits || {}) };
    let arr = Array.isArray(p[baseId]) ? p[baseId].slice() : [baseInit];
    if (n <= 1) {
      delete p[baseId];
    } else {
      if (arr.length > n) arr = arr.slice(0, n);
      while (arr.length < n) arr.push(baseInit);
      p[baseId] = arr;
    }
    return { ...(prev || {}), paragonInits: p };
  }, sceneEpoch);
}

// Imposta current a un valore specifico (clamp 0..max; se max>0, min=1)
async function setLegendaryCurrent(itemId, nextCurrent) {
  await OBR.scene.items.updateItems([itemId], (items) => {
    const it = items[0];
    if (!it) return;
    const m  = it.metadata || {};
    const me = { ...(m[META_KEY] || {}) };
    const lg = { ...(me.legendary || { max: 0, current: 0 }) };

    const max = Math.max(0, Number(lg.max) || 0);
    const wanted = Number(nextCurrent) || 0;
    const cur = Math.max(0, Math.min(max, wanted));

    me.legendary = { max, current: cur };
    m[META_KEY] = me;
    it.metadata = m;
  });
}

async function setLegendaryResistanceCurrent(itemId, nextCurrent) {
  await OBR.scene.items.updateItems([itemId], (items) => {
    const it = items[0];
    if (!it) return;
    const metadata = it.metadata || {};
    const meta = { ...(metadata[META_KEY] || {}) };
    if (!meta.legendary || Number(meta.legendary.max) <= 0) return;
    const stored = meta.legendaryResistances;
    const max = stored && typeof stored === "object"
      ? Math.max(0, Math.floor(Number(stored.max) || 0))
      : DEFAULT_LEGENDARY_RESISTANCES;
    const current = Math.max(0, Math.min(max, Math.floor(Number(nextCurrent) || 0)));
    meta.legendaryResistances = { max, current };
    metadata[META_KEY] = meta;
    it.metadata = metadata;
  });
}

async function setLegendaryResistanceMax(itemId, nextMax) {
  const max = Math.max(1, Math.min(5, Math.floor(Number(nextMax) || 0)));
  await OBR.scene.items.updateItems([itemId], (items) => {
    const it = items[0];
    if (!it) return;
    const metadata = it.metadata || {};
    const meta = { ...(metadata[META_KEY] || {}) };
    if (!meta.legendary || Number(meta.legendary.max) <= 0) return;
    const stored = meta.legendaryResistances;
    const current = stored && typeof stored === "object"
      ? Math.max(0, Math.min(max, Math.floor(Number(stored.current) || 0)))
      : Math.min(max, DEFAULT_LEGENDARY_RESISTANCES);
    meta.legendaryResistances = { max, current };
    metadata[META_KEY] = meta;
    it.metadata = metadata;
  });
}

// Reset al pieno a inizio turno della creatura attiva
async function resetLegendaryIfAny(activeId) {
  // Only the GM's tracker resets (audit online, ON-11): the turn changes from there, and every player's tracker
  // wrote the same boss at once, from a copy up to a second old.
  if (!IS_GM || !activeId) return;
  // Most turns belong to a creature without legendary actions (or to no token): the complete Event Hub snapshot says
  // so without an SDK call. A legendary one is always read fresh by updateItems, so an action spent just before its
  // turn is still reset.
  const snapshot = readSceneItemsSnapshot();
  if (snapshot.complete) {
    const known = snapshot.items.find((item) => item?.id === activeId);
    if (!(Number(known?.metadata?.[META_KEY]?.legendary?.max) > 0)) return;
  }
  await OBR.scene.items.updateItems([activeId], (items) => {
    const it = items[0];
    if (!it) return;
    const m  = it.metadata || {};
    const me = { ...(m[META_KEY] || {}) };
    if (me.legendary && Number(me.legendary.max) > 0) {
      // Already full: nothing to write. An equal copy of the whole meta would still cover a concurrent change.
      if (me.legendary.current === (Number(me.legendary.max) || 0)) return;
      me.legendary.current = Number(me.legendary.max) || 0;
      m[META_KEY] = me;
      it.metadata = m;
    }
  });
}
// Cambia il numero massimo di pips (clamp 1..10) e corregge current
async function setLegendaryMax(itemId, nextMax) {
  // ← prima partiva da 0..10; ora impediamo di scendere sotto 1
  const max = Math.max(1, Math.min(5, Math.floor(Number(nextMax) || 0)));
  await OBR.scene.items.updateItems([itemId], (items) => {
    const it = items[0]; if (!it) return;
    const m  = it.metadata || {};
    const me = { ...(m[META_KEY] || {}) };
    const cur = Math.max(0, Math.min(max, Number(me.legendary?.current || 0)));
    me.legendary = { max, current: max > 0 ? cur : 0 }; // max è sempre ≥1 qui
    m[META_KEY] = me;
    it.metadata = m;
  });
}


// ===== Legendary UI helpers: diamanti per le azioni, scudi per le resistenze =====
function mkLegendaryResourcePips(resource, onSet, attitude = "enemy", kind = "action") {
  return buildLegendaryResourcePips(resource, onSet, {
    isGM: IS_GM,
    attitude,
    kind,
    config: LEG_PIPS_CFG,
  });
}

function mkLegendaryPips(legendary, onSet, attitude = "enemy") {
  return mkLegendaryResourcePips(legendary, onSet, attitude, "action");
}

function mkLegendaryResistancePips(resistances, onSet) {
  return mkLegendaryResourcePips(resistances, onSet, "enemy", "resistance");
}

async function getTrackerPopoverAnchor(panelWidth = 560) {
  let trackerWidth = 340;
  try {
    trackerWidth = Math.max(240, Number(await OBR.action.getWidth()) || trackerWidth);
  } catch {}
  const viewportWidth = Math.max(
    Number(window.innerWidth) || 0,
    Number(document.documentElement?.getBoundingClientRect?.().width) || 0,
    Number(document.body?.getBoundingClientRect?.().width) || 0,
  );
  trackerWidth = Math.max(trackerWidth, viewportWidth);
  // The extended tracker may dock right: the panel opens on its free side.
  if (!isCompactTrackerLayout()) return getTrackerSidePanelAnchor({ trackerWidth, panelWidth });
  return { left: Math.ceil(trackerWidth) + 14, top: 52 };
}

async function resolveGlobalPopupSourceEntry() {
  const [entries, state, selection] = await Promise.all([
    readEntries(),
    getSceneState(),
    OBR.player.getSelection().catch(() => []),
  ]);
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  for (const selectedId of Array.isArray(selection) ? selection : []) {
    const entry = byId.get(splitParagonId(selectedId).baseId);
    if (entry) return entry;
  }
  const order = Array.isArray(state?.order) ? state.order : [];
  const activeIndex = Math.max(0, Math.min(order.length - 1, state?.current ?? 0));
  const activeId = order.length ? order[activeIndex] : "";
  const activeEntry = byId.get(splitParagonId(activeId).baseId);
  return activeEntry || entries[0] || null;
}

async function openGlobalEffectsPopup() {
  const sourceEntry = await resolveGlobalPopupSourceEntry();
  if (sourceEntry) await openCardEffectsPopup(sourceEntry);
}

async function resolveGlobalSpellSourceEntry(options = {}) {
  const [entries, state, selection] = await Promise.all([
    readEntries(),
    getSceneState(),
    OBR.player.getSelection().catch(() => []),
  ]);
  const explicitSourceId = options?.routeRequest?.sourceId
    || options?.routeRequest?.source
    || options?.sourceId
    || options?.source
    || "";
  return resolveGlobalSpellSourceEntryCore({
    entries,
    state,
    selection,
    explicitSourceId,
  });
}

async function openGlobalSpellsPopup(options = {}) {
  const sourceEntry = await resolveGlobalSpellSourceEntry(options);
  if (sourceEntry) await openCardSpellsPopup(sourceEntry, options);
}

async function openReferencePopup() {
  const popupId = REFERENCE_POPUP_ID;
  if (!await beginTrackerPopoverToggle(popupId)) return;
  const anchorPosition = await getTrackerPopoverAnchor();
  try {
    await openReferencePopover({ anchorPosition });
    setOpenTrackerPopoverId(popupId);
  } catch (err) {
    setOpenTrackerPopoverId();
    console.warn("[reference] popover open error:", err?.message || err);
  }
}

async function openGlobalQuickHPPopup(options = {}) {
  await openQuickHPPopup(options);
}

const OPTIONS_POPUP_WIDTH = 720;

async function openOptionsPopup() {
  const popupId = OPTIONS_POPUP_ID;
  if (!await beginTrackerPopoverToggle(popupId)) return;
  const anchorPosition = await getTrackerPopoverAnchor(OPTIONS_POPUP_WIDTH);
  const [viewportHeight, viewportWidth] = await Promise.all([
    OBR.viewport.getHeight().catch(() => 900),
    OBR.viewport.getWidth().catch(() => 0),
  ]);
  try {
    await openTrackedPopover({
      id: popupId,
      url: "/options-modal.html",
      width: Number(viewportWidth) > 0
        ? sidePanelWidth({ left: anchorPosition.left, width: OPTIONS_POPUP_WIDTH, minWidth: 560, viewportWidth: Number(viewportWidth) })
        : OPTIONS_POPUP_WIDTH,
      height: Math.max(360, Math.min(800, Math.floor(Number(viewportHeight) - 92))),
      anchorReference: "POSITION",
      anchorPosition,
      anchorOrigin: { horizontal: "LEFT", vertical: "TOP" },
      transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
      disableClickAway: true,
      marginThreshold: 12,
      hidePaper: true,
    });
    setOpenTrackerPopoverId(popupId);
  } catch (error) {
    setOpenTrackerPopoverId();
    console.warn("[options-panel] popover open error:", error?.message || error);
  }
}

const TRACKER_POPOVER_TOGGLE_CHANNEL = `${ID}/tracker-popover-toggle`;
const TRACKER_POPOVER_IDS = [
  `${ID}/history-modal`,
  `${ID}/group-rest`,
  PARTY_GLANCE_POPOVER_ID,
  `${ID}/effects-modal`,
  `${ID}/spells-modal`,
  `${ID}/reference-modal`,
  `${ID}/quick-hp-modal`,
  OPTIONS_POPUP_ID,
  `${ID}/initiative-card-modal`,
  `${ID}/spell-board-token-card`,
  `${ID}/compact-effects-popover`,
  COMPACT_ADMIN_MENU_ID,
];
let __openTrackerPopoverId = "";

function syncGlobalPanelButtonPressedState() {
  globalEffectsButton.setAttribute("aria-pressed", String(__openTrackerPopoverId === EFFECTS_POPUP_ID));
  globalSpellsButton.setAttribute("aria-pressed", String(__openTrackerPopoverId === SPELLS_POPUP_ID));
  globalQuickHPButton.setAttribute("aria-pressed", String(__openTrackerPopoverId === QUICK_HP_POPUP_ID));
  optionsPanelButton.setAttribute("aria-pressed", String(__openTrackerPopoverId === OPTIONS_POPUP_ID));
  applyToolbarLayoutPresentation(isCompactTrackerLayout());
}

function setOpenTrackerPopoverId(popupId = "") {
  __openTrackerPopoverId = popupId;
  syncGlobalPanelButtonPressedState();
}

function mountTrackerPopoverToggleListener() {
  OBR.broadcast.onMessage(TRACKER_POPOVER_TOGGLE_CHANNEL, (event) => {
    const data = event?.data;
    if (data?.type === "opened" && data.id === REFERENCE_POPUP_ID) {
      setOpenTrackerPopoverId(REFERENCE_POPUP_ID);
    }
    if (data?.type === "closed" && data.id === __openTrackerPopoverId) {
      setOpenTrackerPopoverId();
    }
    if (data?.type === "resize" && data.id === __openTrackerPopoverId) {
      const height = clampPopoverHeight(data.height, trackerPopoverLimits(data.id));
      void OBR.popover.setHeight(data.id, height).catch(() => {});
    }
  });
  OBR.broadcast.onMessage(TRACKER_PANEL_REQUEST_CHANNEL, (event) => {
    const data = event?.data;
    if (data?.type !== "open") return;
    const sourceId = String(data.sourceId || "").trim();
    const quickActionId = String(data.quickActionId || "").trim();
    const quickActionRequest = Boolean(quickActionId || data.quickAction);
    const spellIntent = data.intent === "spell-cast"
      || data.intent === "spell"
      || Boolean(String(data.spellId || "").trim());
    const canonicalSpellRequest = spellIntent
      && [undefined, "spells", "quick-hp"].includes(data.panel)
      ? {
        ...data,
        intent: "spell-cast",
        panel: "spells",
      }
      : data;
    const requestedSource = sourceId ? { id: sourceId } : null;
    if (data.panel === "conditions" && __openTrackerPopoverId !== EFFECTS_POPUP_ID) {
      void (requestedSource
        ? openCardEffectsPopup(requestedSource, undefined, { quickActionId })
        : openGlobalEffectsPopup());
    }
    if (canonicalSpellRequest.intent === "spell-cast"
      && canonicalSpellRequest.panel === "spells"
      && (__openTrackerPopoverId !== SPELLS_POPUP_ID || quickActionRequest)) {
      void (requestedSource
        ? openCardSpellsPopup(requestedSource, {
          quickActionId,
          routeRequest: canonicalSpellRequest,
        })
        : openGlobalSpellsPopup({
          quickActionId,
          routeRequest: canonicalSpellRequest,
        }));
    }
    if (
      data.panel === "spells"
      && !spellIntent
      && __openTrackerPopoverId !== SPELLS_POPUP_ID
    ) {
      void (requestedSource
        ? openCardSpellsPopup(requestedSource, {
          quickActionId,
          routeRequest: data,
        })
        : openGlobalSpellsPopup({
          quickActionId,
          routeRequest: data,
        }));
    }
    if (data.panel === "reference" && __openTrackerPopoverId !== REFERENCE_POPUP_ID) {
      void openReferencePopup();
    }
    if (
      data.panel === "quick-hp"
      && !spellIntent
      && __openTrackerPopoverId !== QUICK_HP_POPUP_ID
    ) {
      // The console checks the requested tab itself; unknown values fall back to "Effetti".
      void openGlobalQuickHPPopup({ sourceId, quickActionId, mode: String(data.mode || "").trim() });
    }
  });
}

async function beginTrackerPopoverToggle(popupId) {
  if (__openTrackerPopoverId === popupId) {
    await OBR.popover.close(popupId).catch(() => {});
    setOpenTrackerPopoverId();
    return false;
  }
  await Promise.all(TRACKER_POPOVER_IDS.map((id) => OBR.popover.close(id).catch(() => {})));
  __expandedCompactEffectsId = null;
  setOpenTrackerPopoverId();
  return true;
}

// After beginTrackerPopoverToggle, which closed every tracker popover (this one included): the panel's anchor,
// read while a legacy modal with the same id closes, in one round trip instead of three in a row.
async function trackerPanelAnchorAfterToggle(popupId) {
  const [anchorPosition] = await Promise.all([
    getTrackerPopoverAnchor(),
    Promise.resolve().then(() => OBR.modal.close(popupId)).catch(() => {}),
  ]);
  return anchorPosition;
}

async function openQuickHPPopup({
  sourceId = "",
  quickActionId = "",
  mode = "",
} = {}) {
  const popupId = QUICK_HP_POPUP_ID;
  if (!await beginTrackerPopoverToggle(popupId)) return;
  const anchorPosition = await trackerPanelAnchorAfterToggle(popupId);
  const popupQuery = new URLSearchParams();
  if (sourceId) popupQuery.set("source", sourceId);
  if (quickActionId) popupQuery.set("quickAction", quickActionId);
  if (mode) popupQuery.set("mode", mode);
  const popupUrl = `/quick-hp-modal.html${popupQuery.size ? `?${popupQuery}` : ""}`;
  try {
    await openTrackedPopover({
      id: popupId,
      url: popupUrl,
      width: 560,
      height: 760,
      anchorReference: "POSITION",
      anchorPosition,
      anchorOrigin: { horizontal: "LEFT", vertical: "TOP" },
      transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
      disableClickAway: true,
      marginThreshold: 12,
      hidePaper: true,
    });
    setOpenTrackerPopoverId(popupId);
  } catch (err) {
    setOpenTrackerPopoverId();
    console.warn("[quick-hp] popover open error:", err?.message || err);
  }
}

async function openCardEffectsPopup(sourceEntry, entries, {
  quickActionId = "",
} = {}) {
  if (!sourceEntry || isLairId(sourceEntry.id) || isEpicActionId(sourceEntry.id)) return;

  const sourceId = splitParagonId(sourceEntry.id).baseId;
  if (!sourceId) return;

  const popupId = EFFECTS_POPUP_ID;
  if (!await beginTrackerPopoverToggle(popupId)) return;
  const anchorPosition = await trackerPanelAnchorAfterToggle(popupId);
  const popupQuery = new URLSearchParams({ source: sourceId });
  if (quickActionId) popupQuery.set("quickAction", quickActionId);
  try {
    await openTrackedPopover({
      id: popupId,
      url: `/effects-modal.html?${popupQuery}`,
      width: 560,
      height: 760,
      anchorReference: "POSITION",
      anchorPosition,
      anchorOrigin: { horizontal: "LEFT", vertical: "TOP" },
      transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
      disableClickAway: true,
      marginThreshold: 12,
      hidePaper: true,
    });
    setOpenTrackerPopoverId(popupId);
  } catch (err) {
    setOpenTrackerPopoverId();
    console.warn("[effects] popover open error:", err?.message || err);
  }
}

async function openCardSpellsPopup(sourceEntry, {
  quickActionId = "",
  routeRequest = {},
} = {}) {
  if (!sourceEntry || isLairId(sourceEntry.id) || isEpicActionId(sourceEntry.id)) return;

  const sourceId = splitParagonId(sourceEntry.id).baseId;
  if (!sourceId) return;

  const popupId = SPELLS_POPUP_ID;
  const quickAction = quickActionId
    ? findQuickAction(sourceEntry, quickActionId)
    : null;
  const route = routeRequest && typeof routeRequest === "object"
    ? routeRequest
    : {};
  const quickActionRequest = Boolean(
    quickActionId
      || route.quickActionId
      || route.quickAction,
  );
  if (quickActionRequest && __openTrackerPopoverId === popupId) {
    try { await OBR.popover.close(popupId); } catch {}
    setOpenTrackerPopoverId();
  } else if (!await beginTrackerPopoverToggle(popupId)) {
    return;
  }
  const routeTargetIds = route.targetIds ?? route.targetIdsCsv;
  const popupQuery = buildSpellUnifiedPanelRouteQuery({
    ...route,
    sourceId,
    quickActionId: quickActionId || route.quickActionId || route.quickAction,
    spellId: quickAction?.kind === "spell" ? quickAction.spellId : route.spellId || "",
    ...(quickAction?.kind === "spell"
      ? {
        spellId: quickAction.spellId,
        slotLevel: quickAction.slotLevel,
        durationTurns: quickAction.turns,
        applyAutomatedConditions: quickAction.applyAutomations !== false,
      }
      : {}),
    targetIds: routeTargetIds !== undefined
      ? routeTargetIds
      : quickAction?.kind === "spell" && quickAction.targetMode === "self"
        ? [sourceId]
        : [],
    origin: route.origin || (quickActionId ? "quick-action" : "tracker-spells"),
  });
  const popupUrl = `/spell-unified-panel.html${popupQuery.size ? `?${popupQuery}` : ""}`;
  const [anchorPosition] = await Promise.all([
    getTrackerPopoverAnchor(),
    fetch(popupUrl, { cache: "force-cache" }).catch(() => null),
  ]);
  try { await OBR.modal.close(popupId); } catch {}
  try { await OBR.popover.close(popupId); } catch {}
  try {
    await openTrackedPopover({
      id: popupId,
      url: popupUrl,
      width: 560,
      height: 760,
      anchorReference: "POSITION",
      anchorPosition,
      anchorOrigin: { horizontal: "LEFT", vertical: "TOP" },
      transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
      disableClickAway: true,
      marginThreshold: 12,
      hidePaper: true,
    });
    setOpenTrackerPopoverId(popupId);
  } catch (err) {
    setOpenTrackerPopoverId();
    console.warn("[spells] popover open error:", err?.message || err);
  }
}

async function openInitiativeCardPopup(sourceEntry, { quickActionId = "" } = {}) {
  if (!canOpenInitiativeCardSheet(sourceEntry, { isGM: IS_GM })) return;

  const sourceId = splitParagonId(sourceEntry.id).baseId;
  if (!sourceId) return;

  const popupId = `${ID}/initiative-card-modal`;
  if (!await beginTrackerPopoverToggle(popupId)) return;
  const anchorPosition = await trackerPanelAnchorAfterToggle(popupId);
  try {
    await openTrackedPopover({
      id: popupId,
      url: `/initiative-card-modal.html?source=${encodeURIComponent(sourceId)}${quickActionId ? `&quickAction=${encodeURIComponent(quickActionId)}` : ""}`,
      width: 440,
      height: 560,
      anchorReference: "POSITION",
      anchorPosition,
      anchorOrigin: { horizontal: "LEFT", vertical: "TOP" },
      transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
      disableClickAway: true,
      marginThreshold: 12,
      hidePaper: true,
    });
    __openTrackerPopoverId = popupId;
  } catch (err) {
    __openTrackerPopoverId = "";
    console.warn("[initiative-card] popover open error:", err?.message || err);
  }
}

const INITIATIVE_CARD_CONTEXT_MENU_ID = `${ID}/initiative-card-context-menu`;
const INITIATIVE_CARD_CONTEXT_MENU_CHANNEL = `${ID}/initiative-card-context-menu`;
const INITIATIVE_CARD_CONTEXT_MENU_PAYLOAD_PREFIX = `${ID}/initiative-card-context-menu/`;
const INITIATIVE_CARD_CONTEXT_MENU_WIDTH = 252;
const INITIATIVE_CARD_CONTEXT_MENU_INITIAL_HEIGHT = 336;
const TRACKER_QUICK_ACTIONS_POPOVER_ID = `${ID}/tracker-quick-actions`;
const TRACKER_QUICK_ACTIONS_CHANNEL = `${ID}/tracker-quick-actions`;
const TRACKER_QUICK_ACTIONS_PAYLOAD_PREFIX = `${ID}/tracker-quick-actions/`;
const TRACKER_QUICK_ACTIONS_WIDTH = 248;
const TRACKER_QUICK_ACTIONS_INITIAL_HEIGHT = 520;

let __initiativeCardContextMenu = null;
// The last height the open menus asked for: applied again once the popover is open (a resize that arrives while
// OBR is still creating the popover is lost, and the menu stays at its initial height with its last items cut).
let __initiativeCardContextMenuHeight = 0;
let __trackerQuickActionsHeight = 0;
let __initiativeCardContextMenuRequestId = "";
let __initiativeCardContextMenuContext = null;
let __initiativeCardContextMenuRevision = 0;
let __trackerQuickActionsPopover = null;
let __trackerQuickActionsRequestId = "";
let __trackerQuickActionsContext = null;
let __trackerQuickActionsSourceId = "";
// "quick" (⚡) or "attacks" (⚔): which of the card's two launchers opened the menu.
let __trackerQuickActionsGroup = "";
let __trackerQuickActionsButton = null;
let __trackerQuickActionsRevision = 0;

function __closeInitiativeCardContextMenu() {
  if (__initiativeCardContextMenuRequestId) {
    removeStoredMenuPayload(
      localStorage,
      INITIATIVE_CARD_CONTEXT_MENU_PAYLOAD_PREFIX,
      __initiativeCardContextMenuRequestId
    );
  }
  const closePromise = OBR.popover.close(INITIATIVE_CARD_CONTEXT_MENU_ID).catch(() => {});
  __initiativeCardContextMenu = null;
  __initiativeCardContextMenuHeight = 0;
  __initiativeCardContextMenuRequestId = "";
  __initiativeCardContextMenuContext = null;
  __initiativeCardContextMenuRevision += 1;
  return closePromise;
}

function __closeTrackerQuickActionsPopover() {
  if (__trackerQuickActionsRequestId) {
    removeStoredMenuPayload(
      localStorage,
      TRACKER_QUICK_ACTIONS_PAYLOAD_PREFIX,
      __trackerQuickActionsRequestId,
    );
  }
  if (__trackerQuickActionsButton) {
    __trackerQuickActionsButton.setAttribute("aria-expanded", "false");
  }
  const closePromise = OBR.popover.close(TRACKER_QUICK_ACTIONS_POPOVER_ID).catch(() => {});
  __trackerQuickActionsHeight = 0;
  __trackerQuickActionsPopover = null;
  __trackerQuickActionsRequestId = "";
  __trackerQuickActionsContext = null;
  __trackerQuickActionsSourceId = "";
  __trackerQuickActionsGroup = "";
  __trackerQuickActionsButton = null;
  __trackerQuickActionsRevision += 1;
  return closePromise;
}

function __cardBossMode(entry) {
  return deriveInitiativeCardBossMode(entry);
}

function __contextScopeIds(entry) {
  const entryIds = __selectionIdsForEntry(entry);
  if (entry?.__groupCollapsed) return entryIds;
  const trackerIds = new Set();
  document.querySelectorAll("[data-tracker-card='1']").forEach((card) => {
    for (const id of card.__selectionItemIds || []) trackerIds.add(id);
  });
  const selected = [...__selectedSceneItemIds].filter((id) => trackerIds.has(id));
  return selected.length > 1 ? selected : entryIds.slice(0, 1);
}

async function __selectContextScope(ids, sceneEpoch = currentSceneEpoch()) {
  const scopeIds = Array.from(new Set((ids || []).filter(Boolean)));
  if (!scopeIds.length || !__isCurrentSceneOperation(sceneEpoch, "select-scope")) return;
  __setTrackerSelection(scopeIds);
  await OBR.player.select(scopeIds, true);
}

async function __setCardAttitude(ids, attitude, sceneEpoch = currentSceneEpoch()) {
  const scopeIds = Array.from(new Set((ids || []).filter(Boolean)));
  if (!scopeIds.length || !__isCurrentSceneOperation(sceneEpoch, "set-card-attitude")) return;
  await OBR.scene.items.updateItems(scopeIds, (items) => {
    for (const item of items) {
      const meta = { ...(item.metadata?.[META_KEY] || {}), attitude };
      item.metadata = { ...(item.metadata || {}), [META_KEY]: meta };
    }
  });
  if (!__isCurrentSceneOperation(sceneEpoch, "set-card-attitude")) return;
  await rememberFactionForIds(scopeIds, attitude, {
    isCurrent: () => __isCurrentSceneOperation(sceneEpoch, "set-card-attitude"),
  }).catch(() => {});
  if (!__isCurrentSceneOperation(sceneEpoch, "set-card-attitude")) return;
  await reconcileStateWithItems(sceneEpoch);
  if (!__isCurrentSceneOperation(sceneEpoch, "set-card-attitude")) return;
  await renderAll();
}

async function __setCardBossMode(entry, mode, sceneEpoch = currentSceneEpoch()) {
  const id = splitParagonId(entry?.id).baseId;
  if (!id || !__isCurrentSceneOperation(sceneEpoch, "set-card-boss-mode")) return;
  await OBR.scene.items.updateItems([id], (items) => {
    const item = items[0];
    if (!item) return;
    const meta = { ...(item.metadata?.[META_KEY] || {}) };
    delete meta.legendary;
    delete meta.legendaryResistances;
    delete meta.paragon;
    delete meta.epic;
    if (mode === "legendary") {
      meta.legendary = { max: 3, current: 3 };
      meta.legendaryResistances = {
        max: DEFAULT_LEGENDARY_RESISTANCES,
        current: DEFAULT_LEGENDARY_RESISTANCES,
      };
    }
    if (mode === "paragon") meta.paragon = { actions: 2 };
    if (mode === "epic") {
      meta.epic = { enabled: 1 };
      meta.initiative = 20;
    }
    item.metadata = { ...(item.metadata || {}), [META_KEY]: meta };
  });
  if (!__isCurrentSceneOperation(sceneEpoch, "set-card-boss-mode")) return;
  await setSceneState((previous) => {
    const paragonInits = { ...(previous?.paragonInits || {}) };
    if (mode === "paragon") {
      const initiative = Number(entry?.initiative) || 10;
      paragonInits[id] = [initiative, initiative];
    } else {
      delete paragonInits[id];
    }
    return { ...(previous || {}), paragonInits };
  }, sceneEpoch);
  if (!__isCurrentSceneOperation(sceneEpoch, "set-card-boss-mode")) return;
  await reconcileStateWithItems(sceneEpoch);
  if (!__isCurrentSceneOperation(sceneEpoch, "set-card-boss-mode")) return;
  await renderAll();
}

async function __removeCardFromInitiative(ids, sceneEpoch = currentSceneEpoch()) {
  const scopeIds = Array.from(new Set((ids || []).filter(Boolean)));
  if (!scopeIds.length || !__isCurrentSceneOperation(sceneEpoch, "remove-card-initiative")) return;
  await OBR.scene.items.updateItems(scopeIds, (items) => {
    for (const item of items) {
      const meta = { ...(item.metadata?.[META_KEY] || {}) };
      delete meta.inInitiative;
      setScoutFirstHit(meta);
      item.metadata = { ...(item.metadata || {}), [META_KEY]: meta };
    }
  });
  if (!__isCurrentSceneOperation(sceneEpoch, "remove-card-initiative")) return;
  await reconcileStateWithItems(sceneEpoch);
  if (!__isCurrentSceneOperation(sceneEpoch, "remove-card-initiative")) return;
  await renderAll();
}

async function __clearCardConditions(ids, sceneEpoch = currentSceneEpoch()) {
  const scopeIds = Array.from(new Set((ids || []).filter(Boolean)));
  if (!scopeIds.length || !__isCurrentSceneOperation(sceneEpoch, "clear-card-conditions")) return;
  await __selectContextScope(scopeIds, sceneEpoch);
  if (!__isCurrentSceneOperation(sceneEpoch, "clear-card-conditions")) return;
  const mutation = await runEffectsMutation([{
    type: "condition:clear",
    targetIds: scopeIds,
  }], {
    kind: "condition",
    label: scopeIds.length > 1 ? "Rimosse tutte le condizioni (selezione)" : "Rimosse tutte le condizioni",
    targetIds: scopeIds,
    sceneEpoch,
  });
  if (!__isCurrentSceneOperation(sceneEpoch, "clear-card-conditions")) return;
  requireAppliedEffectsMutation(mutation);
  await refreshConditionLabels(scopeIds);
}

// Quick condition from the card's menu (lot 6.6): the effects panel's operation (add, or the toggle that removes every
// instance of the condition), then its automation, with History and the map labels. Over a group the condition goes on
// the creatures that lack it, or comes off all of them when every one has it (quickConditionToggleTargets).
async function __toggleCardQuickCondition(ids, conditionName, sceneEpoch = currentSceneEpoch()) {
  const scopeIds = Array.from(new Set((ids || []).filter(Boolean)));
  if (!scopeIds.length || !isQuickCondition(conditionName)) return;
  if (!__isCurrentSceneOperation(sceneEpoch, "toggle-card-quick-condition")) return;
  await __selectContextScope(scopeIds, sceneEpoch);
  if (!__isCurrentSceneOperation(sceneEpoch, "toggle-card-quick-condition")) return;
  const items = await OBR.scene.items.getItems(scopeIds);
  if (!__isCurrentSceneOperation(sceneEpoch, "toggle-card-quick-condition")) return;
  const plan = quickConditionToggleTargets(items.map((item) => ({
    id: item.id,
    conditions: getConditionInstances(item.metadata?.[META_KEY]?.conditions || {}).map((instance) => instance.condition),
  })), conditionName);
  if (!plan.targetIds.length) return;
  const label = `${plan.mode === "remove" ? "Rimossa" : "Applicata"}: ${conditionName}${scopeIds.length > 1 ? " (selezione)" : ""}`;
  const mutation = await runEffectsMutation(conditionMutationOperations({
    targetIds: plan.targetIds,
    conditionName,
    mode: plan.mode === "remove" ? "toggle" : "add",
  }), {
    kind: "condition",
    label,
    targetIds: plan.targetIds,
    history: { kind: "condition", label },
    sceneEpoch,
  });
  if (!__isCurrentSceneOperation(sceneEpoch, "toggle-card-quick-condition")) return;
  requireAppliedEffectsMutation(mutation);
  await refreshConditionLabels(plan.targetIds);
}

async function __clearCardSpells(ids, sceneEpoch = currentSceneEpoch()) {
  const scopeIds = Array.from(new Set((ids || []).filter(Boolean)));
  if (!scopeIds.length || !__isCurrentSceneOperation(sceneEpoch, "clear-card-spells")) return;
  await __selectContextScope(scopeIds, sceneEpoch);
  if (!__isCurrentSceneOperation(sceneEpoch, "clear-card-spells")) return;
  const label = scopeIds.length > 1 ? "Terminati incantesimi (selezione)" : "Terminati incantesimi";
  const mutation = await runEffectsMutation([{
    type: "spell:clear-non-concentration",
    targetIds: scopeIds,
  }], {
    kind: "spell",
    label,
    targetIds: scopeIds,
    sideEffects: [{
      type: "static-zone:remove-ended",
      selectors: scopeIds.map((casterId) => ({ casterId })),
    }],
    sceneEpoch,
  });
  if (!__isCurrentSceneOperation(sceneEpoch, "clear-card-spells")) return;
  requireAppliedEffectsMutation(mutation);
  await refreshConditionLabels(scopeIds);
}

function __spellForPendingTermination(item, pendingEvent) {
  const event = pendingEvent?.pendingTermination && typeof pendingEvent.pendingTermination === "object"
    ? pendingEvent
    : { pendingTermination: pendingEvent };
  const instanceId = String(event?.instanceId || event?.pendingTermination?.instanceId || "").trim();
  const meta = item?.metadata?.[META_KEY] || {};
  const spells = Array.isArray(meta[SPELLS_META_KEY]) ? meta[SPELLS_META_KEY] : [];
  const concentrations = meta[CONC_META_KEY] && typeof meta[CONC_META_KEY] === "object"
    ? meta[CONC_META_KEY]
    : {};
  const concentration = concentrations[event?.concentrationKey]
    || Object.values(concentrations).find((entry) => (
      String(entry?.instanceId || "").trim() === instanceId
    ))
    || null;
  const spell = spells.find((entry) => (
    instanceId && String(entry?.instanceId || "").trim() === instanceId
  )) || null;
  if (!spell && !concentration) return null;
  return {
    ...(spell || {}),
    spellId: String(spell?.spellId || concentration?.spellId || "").trim(),
    name: String(spell?.name || concentration?.name || event?.concentrationKey || "").trim(),
    instanceId: String(spell?.instanceId || concentration?.instanceId || instanceId).trim(),
    casterId: String(spell?.casterId || event?.casterId || item?.id || "").trim(),
    castContext: spell?.castContext && typeof spell.castContext === "object"
      ? spell.castContext
      : concentration?.castContext && typeof concentration.castContext === "object"
        ? concentration.castContext
        : {},
  };
}

async function __clearCardConcentrations(ids, sourceEntry = null, sceneEpoch = currentSceneEpoch()) {
  const scopeIds = Array.from(new Set([
    ...(ids || []),
    ...__selectionIdsForEntry(sourceEntry),
  ].filter(Boolean)));
  if (!scopeIds.length || !__isCurrentSceneOperation(sceneEpoch, "clear-card-concentrations")) return;
  await __selectContextScope(scopeIds, sceneEpoch);
  if (!__isCurrentSceneOperation(sceneEpoch, "clear-card-concentrations")) return;
  // A single-card context action can reuse the same instance-scoped
  // termination path as the spell-pill control.  This preserves the exact
  // parent instance/reference needed by the terminal gateway instead of
  // asking the broad selection operation to infer it from a rendered label.
  const sourceId = splitParagonId(sourceEntry?.id).baseId;
  const contextSpell = scopeIds.length === 1 && sourceId === scopeIds[0]
    ? (Array.isArray(sourceEntry?.spells) ? sourceEntry.spells : [])
      .find((spell) => (
        spell?.conc === true
        && String(spell?.spellId || "").trim() === DELAYED_BLAST_FIREBALL_ID
      ))
    : null;
  if (contextSpell) {
    await __terminateSpellOnTrackerCard(sourceId, contextSpell, sceneEpoch);
    return;
  }
  const label = scopeIds.length > 1 ? "Terminate concentrazioni multiple" : "Terminata concentrazione";
  const mutation = await runEffectsMutation([{
    type: "concentration:break",
    casterIds: scopeIds,
  }], {
    kind: "concentration",
    label,
    targetIds: scopeIds,
    sideEffects: [{
      type: "static-zone:remove-ended",
      selectors: scopeIds.map((casterId) => ({ casterId })),
    }],
    sceneEpoch,
  });
  if (!__isCurrentSceneOperation(sceneEpoch, "clear-card-concentrations")) return;
  requireAppliedEffectsMutation(mutation);
  const pendingEvents = Array.isArray(mutation?.pendingTerminations)
    ? mutation.pendingTerminations
    : Array.isArray(mutation?.plan?.pendingTerminations)
      ? mutation.plan.pendingTerminations
      : mutation?.pendingTermination
        ? [mutation.pendingTermination]
        : mutation?.plan?.pendingTermination
          ? [mutation.plan.pendingTermination]
          : [];
  if (pendingEvents.length) {
    const casterIds = Array.from(new Set(pendingEvents
      .map((event) => String(event?.casterId || "").trim())
      .filter(Boolean)));
    let liveItems = [];
    try {
      liveItems = casterIds.length
        ? await OBR.scene.items.getItems(casterIds)
        : [];
    } catch {
      liveItems = [];
    }
    for (const pendingEvent of pendingEvents) {
      if (!__isCurrentSceneOperation(sceneEpoch, "clear-card-concentrations")) return;
      const casterId = String(pendingEvent?.casterId || "").trim();
      const item = liveItems.find((candidate) => String(candidate?.id || "").trim() === casterId)
        || (String(sourceEntry?.id || "").trim() === casterId ? sourceEntry : null);
      const spell = __spellForPendingTermination(item, pendingEvent);
      if (!spell || spell.spellId !== DELAYED_BLAST_FIREBALL_ID) continue;
      await __openDelayedBlastFireballTerminalPopover({
        spell,
        pending: pendingEvent,
        instanceId: pendingEvent?.instanceId || spell.instanceId,
        casterId: casterId || spell.casterId,
      });
      break;
    }
  }
  if (!mutation.changedIds.length) return;
  const historyIds = mutation.changedIds;
  await refreshConditionLabels(historyIds);
}

async function __removeConditionOnTrackerCard(itemId, group) {
  if (!IS_GM || !itemId || !group) return;

  const conditionName = String(group?.name || "").trim();
  const removals = (Array.isArray(group?.instances) ? group.instances : [])
    .map((instance) => ({
      itemId,
      instanceId: String(instance?.id || "").trim(),
    }))
    .filter((removal) => removal.instanceId);
  if (!conditionName && !removals.length) return;

  const operations = removals.length
    ? [{ type: "condition:remove-instances", removals }]
    : [{
      type: "condition:remove-name",
      targetIds: [itemId],
      conditionName,
    }];
  const mutation = await runEffectsMutation(operations, {
    kind: "condition",
    label: `Rimossa: ${conditionName || "Condizione"}`,
    targetIds: [itemId],
  });
  requireAppliedEffectsMutation(mutation);
  await refreshConditionLabels([itemId]);
}

// Reaction used / readied action (reactionTrackerCore.js): ordinary conditions ending at the start of the creature's
// next turn, through the effects coordinator like every other condition (History, Undo, map pills). Nothing runs on
// the turn change.
function __reactionTrackerTargetId(entry) {
  const itemId = IS_GM ? reactionTargetId(entry) : null;
  return itemId && !isLairId(itemId) && !isEpicActionId(itemId) ? itemId : null;
}

async function __toggleTurnLimitedCondition(entry, conditionName) {
  const itemId = __reactionTrackerTargetId(entry);
  if (!itemId) return;
  const instances = conditionInstancesNamed(entry?.conditions, conditionName);
  if (instances.length) {
    await __removeConditionOnTrackerCard(itemId, { name: conditionName, instances });
    return;
  }
  const label = `Applicata: ${conditionName}`;
  const mutation = await runEffectsMutation(conditionMutationOperations({
    targetIds: [itemId],
    conditionName,
    options: reactionConditionOptions(__latestInitiativeState),
  }), {
    kind: "condition",
    label,
    targetIds: [itemId],
    history: { kind: "condition", label },
  });
  requireAppliedEffectsMutation(mutation);
  await refreshConditionLabels([itemId]);
}

function __toggleReactionUsedOnTrackerCard(entry) {
  return __toggleTurnLimitedCondition(entry, REACTION_USED_CONDITION);
}

function __toggleReadiedActionFromContext(entry) {
  return __toggleTurnLimitedCondition(entry, READIED_ACTION_CONDITION);
}

// The readied action goes off: it uses the reaction, in one command (one Undo).
async function __triggerReadiedActionFromContext(entry) {
  const itemId = __reactionTrackerTargetId(entry);
  const readied = conditionInstancesNamed(entry?.conditions, READIED_ACTION_CONDITION);
  if (!itemId || !readied.length) return;
  const operations = [{
    type: "condition:remove-instances",
    removals: readied.map((instance) => ({ itemId, instanceId: String(instance.id) })),
  }];
  if (!hasReactionUsed(entry?.conditions)) {
    operations.push(...conditionMutationOperations({
      targetIds: [itemId],
      conditionName: REACTION_USED_CONDITION,
      options: reactionConditionOptions(__latestInitiativeState),
    }));
  }
  const label = `Innescata: ${READIED_ACTION_CONDITION}`;
  const mutation = await runEffectsMutation(operations, {
    kind: "condition",
    label,
    targetIds: [itemId],
    history: { kind: "condition", label },
  });
  requireAppliedEffectsMutation(mutation);
  await refreshConditionLabels([itemId]);
}

// The readied action goes off with an attack (lot T3 of docs/STUDIO_AZIONI_DI_TURNO.md): the attack console on the
// creature, as its card's 🗡️ opens it, off turn with the reaction ticked. Nothing is written here: the attack registered
// with the reaction removes the readied action in its own command (pcAttackExecution.js).
async function __triggerReadiedActionWithAttackFromContext(entry) {
  const itemId = __reactionTrackerTargetId(entry);
  if (!itemId || !conditionInstancesNamed(entry?.conditions, READIED_ACTION_CONDITION).length) return;
  await openPcAttackConsoleForActor(itemId);
}

// The readied spell goes off (lot T6c of docs/STUDIO_AZIONI_DI_TURNO.md, decision P6): the spell panel on its release,
// which spends the reaction and ends the hold in the cast's own command. Nothing is written here.
async function __releaseReadiedSpellFromContext(entry) {
  const hold = readiedSpellHold(entry?.conditions, entry?.spells);
  if (!hold) return;
  // A spell the character records in the attack console goes off there (lot T6d): off turn, the reaction ticked; the
  // console reads the hold, spends no slot and ends the hold with the attack.
  const casterId = __reactionTrackerTargetId(entry);
  const [caster] = IS_GM && casterId ? await OBR.scene.items.getItems([casterId]).catch(() => []) : [];
  const attackAction = readiedReleaseAttackAction(caster?.metadata?.[`${ID}/meta`]?.initiativeCard, hold.spellId);
  if (attackAction) {
    await openPcAttackPopover(casterId, attackAction.id, hold.spellId);
    return;
  }
  await openCardSpellsPopup(entry, { routeRequest: {
    spellId: hold.spellId, phase: "resolve", parentInstanceId: hold.instanceId,
    ...(hold.slotLevel ? { slotLevel: hold.slotLevel } : {}),
  } });
}

function __pendingTerminationRecord(value) {
  return value?.pendingTermination && typeof value.pendingTermination === "object"
    ? value.pendingTermination
    : value && typeof value === "object"
      ? value
      : null;
}

async function __openDelayedBlastFireballTerminalPopover({
  spell = null,
  pending = null,
  instanceId = "",
  casterId = "",
} = {}) {
  const normalizedInstanceId = String(instanceId || spell?.instanceId || "").trim();
  const normalizedCasterId = String(casterId || spell?.casterId || "").trim();
  const terminal = __pendingTerminationRecord(pending);
  if (
    String(spell?.spellId || "").trim() !== DELAYED_BLAST_FIREBALL_ID
    || !normalizedInstanceId
    || !normalizedCasterId
    || !terminal?.requestId
  ) return false;
  const actionId = `${DELAYED_BLAST_FIREBALL_ID}:detonate`;
  const popoverId = spellActiveResolutionPopoverId(normalizedInstanceId, actionId);
  const payload = {
    type: `${ID}/delayed-blast-fireball-terminal-resolution`,
    version: 1,
    spellId: DELAYED_BLAST_FIREBALL_ID,
    spellName: String(spell?.name || "Palla di fuoco ritardata").trim(),
    instanceId: normalizedInstanceId,
    casterId: normalizedCasterId,
    casterName: String(spell?.casterName || "").trim(),
    castContext: spell?.castContext && typeof spell.castContext === "object"
      ? spell.castContext
      : {},
    pendingTermination: terminal,
    sceneEpoch: currentSceneEpoch(),
    actionId,
    popoverId,
  };
  await openTrackedPopover({
    id: popoverId,
    url: `/delayed-blast-fireball-resolution.html?payload=${encodeURIComponent(JSON.stringify(payload))}`,
    width: 360,
    height: DELAYED_BLAST_FIREBALL_POPOVER_HEIGHT,
    anchorReference: "POSITION",
    anchorPosition: await getTrackerPopoverAnchor(),
    anchorOrigin: { horizontal: "LEFT", vertical: "TOP" },
    transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
    disableClickAway: true,
    marginThreshold: 8,
    hidePaper: true,
  });
  return true;
}

async function __terminateSpellOnTrackerCard(
  itemId,
  spell,
  sceneEpoch = currentSceneEpoch()
) {
  if (
    !IS_GM
    || !itemId
    || !spell
    || !__isCurrentSceneOperation(sceneEpoch, "terminate-tracker-spell")
  ) return;

  const instanceId = String(spell?.instanceId || "").trim();
  const spellName = String(spell?.name || "").trim();
  const casterId = String(spell?.casterId || "").trim();
  if (!instanceId && !spellName) return;

  // 19/12: the × on the pill with the C, on who concentrates, ends the spell on every target; on another creature's
  // pill it frees that creature only.
  const endsConcentration = spell?.trackerConcentration === true;
  const operations = [];
  if (endsConcentration) {
    operations.push({ type: "concentration:break", casterIds: [itemId], reference: instanceId || spellName });
  } else if (spell?.conc && casterId) {
    // A zone's concentration has no targets of its own (they come and go with the zone): the x on its owner's pill ends
    // the spell, as the panel's Termina does.
    operations.push(spell?.castContext?.staticZoneOwner === true
      ? {
        type: "concentration:break",
        casterIds: [casterId],
        reference: instanceId || spellName,
      }
      : {
        type: "concentration:break-targets",
        casterIds: [casterId],
        reference: instanceId || spellName,
        targetIds: [itemId],
      });
  }
  operations.push(instanceId
    ? { type: "spell:remove-instance", targetIds: [itemId], instanceId }
    : {
      type: "spell:remove-name-source",
      targetIds: [itemId],
      name: spellName,
      casterId: casterId || null,
    });

  const removeStaticZone = instanceId
    && (spell?.conc || spell?.castContext?.staticZoneOwner === true);
  const mutation = await runEffectsMutation(operations, {
    kind: "spell",
    label: `Terminato: ${spellName || "Incantesimo"}`,
    targetIds: [itemId, casterId],
    sideEffects: removeStaticZone ? [{
      type: "static-zone:remove-ended",
      selectors: [{ instanceId }],
    }] : [],
    sceneEpoch,
  });
  if (!__isCurrentSceneOperation(sceneEpoch, "terminate-tracker-spell")) return;
  requireAppliedEffectsMutation(mutation);
  const pendingEvent = mutation?.pendingTerminations?.[0]
    || mutation?.pendingTermination
    || null;
  const pending = __pendingTerminationRecord(pendingEvent);
  if (pending && String(spell?.spellId || "").trim() === DELAYED_BLAST_FIREBALL_ID) {
    await __openDelayedBlastFireballTerminalPopover({
      spell,
      pending,
      instanceId,
      casterId: casterId || itemId,
    });
  }
  if (endsConcentration) await refreshConditionLabels(Array.from(new Set([itemId, ...(mutation.changedIds || [])])));
  else await refreshConditionLabels([itemId]);
}

async function __terminateClassFeatureOnTrackerCard(itemId, instance) {
  if (!IS_GM || !itemId || !instance) return;
  const sourceId = String(instance?.sourceId || itemId).trim();
  const instanceId = String(instance?.parentEffectId || "").trim();
  if (!sourceId || !instanceId) return;
  const { deactivateClassFeature } = await __loadClassFeatureRuntime();
  await deactivateClassFeature(sourceId, instanceId);
}

async function __activateClassFeatureFromContext(entry, featureId, scopeIds = []) {
  if (!IS_GM || !entry) return;
  const sourceId = splitParagonId(entry.id).baseId;
  const feature = getClassFeatureDefinition(featureId);
  if (!sourceId || !feature) return;
  // The species traits resolved elsewhere, from the context menu as from a quick action: the breath in the attack
  // console, the innate spell in the spell panel, and the HP traits that need a roll in the card.
  if (feature.breath) {
    await openPcAttackPopover(sourceId, pcAttackBreathActionId(feature.id));
    return { mode: "review", route: "pc-attack" };
  }
  if (feature.innateSpell) {
    const request = speciesSpellOpenRequest(feature, sourceId, entry);
    await openCardSpellsPopup(entry, { quickActionId: request.quickActionId, routeRequest: request });
    return { mode: "review", route: "spell-unified-panel" };
  }
  // A species teleport picks its destination on the map from the card (Teletrasporta).
  if ((feature.hpTrait && speciesHpTraitNeedsRoll(feature.hpTrait)) || feature.speciesTeleport) {
    await openInitiativeCardPopup(entry);
    return { mode: "review", route: "initiative-card" };
  }

  const targeting = classFeatureTargeting(feature);
  const selectedIds = await OBR.player.getSelection().catch(() => []);
  const candidateIds = Array.from(new Set([
    ...(Array.isArray(scopeIds) ? scopeIds : []),
    ...(Array.isArray(selectedIds) ? selectedIds : []),
  ])).map((id) => splitParagonId(String(id || "").trim()).baseId)
    .filter((id) => id && id !== sourceId);

  const activation = { sourceId, featureId: feature.id };
  if (targeting.mode === "single-target" && candidateIds.length) {
    activation.targetIds = candidateIds;
  }
  const { activateClassFeature } = await __loadClassFeatureRuntime();
  const result = await activateClassFeature(activation);
  await renderAll("class-feature-context-activate");
  return result;
}

async function __deactivateClassFeatureFromContext(entry, instanceId) {
  if (!IS_GM || !entry) return;
  const sourceId = splitParagonId(entry.id).baseId;
  if (!sourceId || !instanceId) return;
  const { deactivateClassFeature } = await __loadClassFeatureRuntime();
  const result = await deactivateClassFeature(sourceId, instanceId);
  await renderAll("class-feature-context-deactivate");
  return result;
}

async function __resetClassFeatureResourcesFromContext(entry) {
  if (!IS_GM || !entry) return;
  const sourceId = splitParagonId(entry.id).baseId;
  if (!sourceId) return;
  const { resetClassFeatureResources } = await __loadClassFeatureRuntime();
  const result = await resetClassFeatureResources(sourceId);
  await renderAll("class-feature-reset-resources");
  return result;
}

async function __runTrackerQuickAction(sourceEntry, action, { fromConsole = false } = {}) {
  const sourceId = splitParagonId(sourceEntry?.id).baseId;
  if (!sourceId) throw new Error("quick-action-source-missing");
  if (action?.kind === "feature") {
    if (!IS_GM) throw new Error("Solo il GM può attivare una capacità.");
    const feature = getClassFeatureDefinition(action.featureId);
    if (feature?.runtimeSupport?.adapter === "purifying-touch") {
      await openInitiativeCardPopup(sourceEntry, { quickActionId: action.id });
      return { mode: "review", route: "initiative-card" };
    }
    // A breath weapon is resolved in the PC attack console (area, saves, damage); its use is spent there.
    if (feature?.breath) {
      await openPcAttackPopover(sourceId, pcAttackBreathActionId(feature.id));
      return { mode: "review", route: "pc-attack" };
    }
    // An innate spell of the species opens the spell panel on it, without a slot (speciesInnateSpellCore.js).
    if (feature?.innateSpell) {
      const request = speciesSpellOpenRequest(feature, sourceId, sourceEntry);
      await openCardSpellsPopup(sourceEntry, { quickActionId: request.quickActionId, routeRequest: request });
      return { mode: "review", route: "spell-unified-panel" };
    }
    // A species trait that changes hit points asks its roll in the card, which writes the HP (speciesHpTraitCore.js); a
    // species teleport picks its destination from the card.
    if (feature?.hpTrait || feature?.speciesTeleport) {
      await openInitiativeCardPopup(sourceEntry, { quickActionId: action.id });
      return { mode: "review", route: "initiative-card" };
    }
    const { activateClassFeature } = await __loadClassFeatureRuntime();
    return activateClassFeature({
      sourceId,
      featureId: action.featureId,
    }).then(async (result) => {
      await renderAll("class-feature-quick-action");
      return result;
    });
  }
  if (action?.kind === "attack") {
    if (!IS_GM) throw new Error("Solo il GM può registrare un attacco.");
    if (sourceEntry.dedicatedCompanion) await openCompanionConsole(sourceId, action.id);
    else await openPcAttackPopover(sourceId, action.id);
    return { mode: "review", route: "pc-attack" };
  }
  // A cantrip (or a leveled attack spell, lotto L4) of the spellbook recorded in the attack console: the 🪄 menu opens
  // the console with the character's attack action, on that spell, as the sheet does (spellbookCatalog.js). Not when the console
  // itself asked for the cast (Lancia): reopening it would cast nothing.
  const cantripAttack = !fromConsole && isSpellbookQuickAction(action)
    ? spellbookCantripAttackAction(sourceEntry?.quickActions, action.spellId)
      || spellbookSpellAttackAction(sourceEntry?.quickActions, action.spellId)
    : null;
  if (cantripAttack) {
    if (!IS_GM) throw new Error("Solo il GM può registrare un attacco.");
    await openPcAttackPopover(sourceId, cantripAttack.id, action.spellId);
    return { mode: "review", route: "pc-attack" };
  }
  // Counterspell names what it counters in its own popup, which casts it with the slot and the reaction.
  if (action?.kind === "spell" && isCounterspell(action.spellId)) {
    if (!IS_GM) throw new Error("Solo il GM può lanciare Controincantesimo.");
    await openCounterspellPopover({ sourceId, quickActionId: action.id });
    return { mode: "review", route: "counterspell", message: "Controincantesimo: scegli nel popup cosa viene annullato." };
  }
  const result = await executeDirectQuickAction({
    action,
    sourceItem: { id: sourceId, name: sourceEntry?.name || "" },
    ...quickQuestions(OBR),
  });
  // A recorded cast changes nothing on the map: the GM reads what it spent here.
  if (result.mode === "executed" && result.recorded) {
    void OBR.notification.show(
      `Lancio registrato: ${action.label}${result.spellCost ? ` · speso: ${result.spellCost}` : ""}.`,
      "INFO",
    ).catch(() => {});
  }
  if (result.mode === "invalid") return result;
  if (result.mode !== "review") return result;

  const quickActionId = String(action?.id || "").trim();
  if (action?.kind === "condition") {
    await openCardEffectsPopup(sourceEntry, undefined, { quickActionId });
  } else if (action?.kind === "spell") {
    await openCardSpellsPopup(sourceEntry, {
      quickActionId,
      routeRequest: result.route?.request || {},
    });
  }
  return result;
}

// anchor: where the launchers stand (the classic card's header, centred on the portrait); the card by default.
function __mountTrackerQuickActions(card, sourceEntry, { compact = false, anchor = null } = {}) {
  if (
    !IS_GM
    ||
    !card
    || !sourceEntry
    || isLairId(sourceEntry.id)
  ) {
    return;
  }
  // A collapsed group has only the stat block's circle (P3 of docs/STUDIO_POPOUT_STATBLOCK.md): its first monster's.
  if (sourceEntry.__groupCollapsed) {
    __mountStatblockLauncher(anchor || card, sourceEntry, { compact, offset: 0, belowCorner: false });
    return;
  }
  // An Epic Action card is its boss's turn: only the Boss Actions circle, a reminder that opens its boss's console.
  const epicAction = isEpicActionId(sourceEntry.id);
  const sourceId = epicAction ? String(sourceEntry.epicBossId || "") : splitParagonId(sourceEntry.id).baseId;
  if (!sourceId) return;
  // On the compact card the column starts below the top-right corner when a badge holds it: an Epic Boss's "E", or
  // the "EP" of an Epic Action card, which the circle used to cover (lot L2 of the tracker UI study).
  const belowCorner = compact && (!!sourceEntry.isEpic || epicAction);
  const host = anchor || card;
  let launchers = 0;
  // Boss Actions: the first circle of the launchers' column, at the top (a slot of its own above ⚡ in the classic
  // card, which keeps fixed slots; alone on an Epic Action card, where ⚡ stands on the other cards).
  const bound = epicAction ? !!sourceEntry.epicBossActionBinding : !!sourceEntry.bossActionBinding;
  if (epicAction || sourceEntry.isEpic || sourceEntry.bossActionBinding) {
    const bossLauncher = buildBossActionsLauncher({
      bound,
      compact,
      offset: launchers,
      ...(epicAction ? { classicSlot: -0.5 } : {}),
      belowCorner,
      iconUrl: (import.meta.env.BASE_URL || "/") + "boss.svg",
      onOpen: () => {
        void openBossActionsPopover(sourceId);
      },
    });
    if (bossLauncher) {
      host.appendChild(bossLauncher);
      launchers += 1;
    }
  }
  if (epicAction) return;
  // The quick actions (⚡, a menu) and the attack console (🗡️, one click): the console lists the spellbook and the
  // attacks the 🪄 and 🗡️ menus held, and the features too.
  for (const group of ["quick"]) {
    const expanded = !!__trackerQuickActionsRequestId
      && __trackerQuickActionsSourceId === sourceId
      && __trackerQuickActionsGroup === group;
    const launcher = buildTrackerQuickActionLauncher({
      actions: sourceEntry.quickActions,
      group,
      offset: launchers,
      compact,
      belowCorner,
      expanded,
      onToggle: (button, event) => {
        void __toggleTrackerQuickActionsPopover(sourceEntry, button, event, group);
      },
    });
    if (!launcher) continue;
    if (expanded) __trackerQuickActionsButton = launcher.__quickActionToggle;
    host.appendChild(launcher);
    launchers += 1;
  }
  if (sourceEntry.pcAttackConsole && !sourceEntry.isEpic) {
    const consoleLauncher = buildTrackerConsoleLauncher({
      offset: launchers,
      compact,
      belowCorner,
      onOpen: () => {
        const pending = sourceEntry.dedicatedCompanion ? openCompanionConsole(sourceId) : openPcAttackConsoleForActor(sourceId);
        void pending.catch((error) => console.warn("[pc-attack] console:", error?.message || error));
      },
    });
    if (consoleLauncher) {
      host.appendChild(consoleLauncher);
      launchers += 1;
    }
  }
  __mountStatblockLauncher(host, sourceEntry, { compact, offset: launchers, belowCorner });
}

// The stat block popout's circle (docs/STUDIO_POPOUT_STATBLOCK.md, P1–P3): last in the launchers' column, on a monster
// with its stat block in this browser; on a collapsed group, its first such member. A Paragon's extra turn is the token's.
function __mountStatblockLauncher(host, sourceEntry, { compact = false, offset = 0, belowCorner = false } = {}) {
  const members = sourceEntry.__groupCollapsed && Array.isArray(sourceEntry.__groupMembers) ? sourceEntry.__groupMembers : [sourceEntry];
  const monster = members.find((entry) => entry?.hasStatblock === true);
  if (!monster) return;
  const itemId = splitParagonId(monster.id).baseId;
  const launcher = buildTrackerStatblockLauncher({
    offset,
    compact,
    belowCorner,
    iconUrl: (import.meta.env.BASE_URL || "/") + "statblock-popout.svg",
    onOpen: () => {
      void import("./statblockPopout.js").then((module) => module.openStatblockPopout(itemId))
        .catch((error) => console.warn("[statblock-popout]", error?.message || error));
    },
  });
  if (launcher) host.appendChild(launcher);
}

async function __getInitiativeCardContextMenuPlacement(event) {
  const [viewportWidthRaw, viewportHeightRaw] = await Promise.all([
    OBR.viewport.getWidth().catch(() => 1200),
    OBR.viewport.getHeight().catch(() => 800),
  ]);
  const viewportWidth = Number(viewportWidthRaw) || 1200;
  const viewportHeight = Number(viewportHeightRaw) || 800;

  const width = Math.max(232, Math.min(INITIATIVE_CARD_CONTEXT_MENU_WIDTH, viewportWidth - 24));
  const height = Math.max(220, Math.min(INITIATIVE_CARD_CONTEXT_MENU_INITIAL_HEIGHT, viewportHeight - 24));

  let frameLeft = 0;
  let frameTop = 0;
  let dockedSide = "";
  if (isCompactTrackerLayout()) {
    const fallbackTrackerWidth = Math.max(260, Math.min(1180, Math.floor(viewportWidth - 32)));
    const [trackerAnchor, trackerWidth, trackerHeight] = await Promise.all([
      getCompactTrackerPopoverAnchor(),
      OBR.popover.getWidth(TRACKER_POPOVER_ID).catch(() => undefined),
      OBR.popover.getHeight(TRACKER_POPOVER_ID).catch(() => undefined),
    ]);
    const actualTrackerWidth = Number(trackerWidth) || fallbackTrackerWidth;
    const actualTrackerHeight = Number(trackerHeight) || 156;
    frameLeft = Math.max(
      12,
      Math.min(
        Number(trackerAnchor?.left) - actualTrackerWidth / 2,
        viewportWidth - actualTrackerWidth - 12
      )
    );
    frameTop = Math.max(
      12,
      Math.min(
        Number(trackerAnchor?.top) - actualTrackerHeight,
        viewportHeight - actualTrackerHeight - 12
      )
    );
  } else {
    // In Owlbear the frame's position cannot be read (frameElement is null: another origin), and the menus opened as
    // if the tracker stood at the screen's left edge, also when it is docked on the right. The tracker's placement
    // gives it.
    const placed = getClassicTrackerFrameOrigin(__trackerViewScale, { viewportWidth, viewportHeight });
    let frameRect = null;
    try { frameRect = window.frameElement?.getBoundingClientRect?.() || null; } catch {}
    const origin = frameRect && Number.isFinite(frameRect.left) && Number.isFinite(frameRect.top) ? frameRect : placed;
    frameLeft = Number(origin.left) || 0;
    frameTop = Number(origin.top) || 0;
    dockedSide = placed.side;
  }

  const left = frameLeft + Number(event.clientX || 0);
  const top = frameTop + Number(event.clientY || 0);
  const margin = 12;
  const horizontal = contextMenuHorizontalOrigin({ left, width, viewportWidth, margin, dockedSide });
  // Downwards when the estimate fits below the click or below has more room, upwards otherwise. maxHeight is the
  // room on that side: the menu never grows past it (beyond it, it scrolls), or its last items would be cut.
  const roomBelow = viewportHeight - margin - top;
  const roomAbove = top - margin;
  const vertical = roomBelow >= height || roomBelow >= roomAbove
    ? "TOP"
    : "BOTTOM";
  const maxHeight = Math.max(120, Math.floor(vertical === "TOP" ? roomBelow : roomAbove));

  return {
    width,
    height: Math.min(height, maxHeight),
    maxHeight,
    anchorPosition: { left: Math.round(left), top: Math.round(top) },
    anchorOrigin: { horizontal, vertical },
    transformOrigin: { horizontal, vertical },
  };
}

async function __handleInitiativeCardContextMenuAction(context, data, sceneEpoch = currentSceneEpoch()) {
  if (!__isCurrentSceneOperation(sceneEpoch, "card-context-menu-action")) return;
  return routeInitiativeCardContextMenuAction(context, data, {
    selectScope: (ids) => __selectContextScope(ids, sceneEpoch),
    openConditions: openCardEffectsPopup,
    clearConditions: (ids) => __clearCardConditions(ids, sceneEpoch),
    toggleQuickCondition: (ids, conditionName) => __toggleCardQuickCondition(ids, conditionName, sceneEpoch),
    openSpells: openCardSpellsPopup,
    clearSpells: (ids) => __clearCardSpells(ids, sceneEpoch),
    clearConcentrations: (ids, sourceEntry) => __clearCardConcentrations(ids, sourceEntry, sceneEpoch),
    activateClassFeature: __activateClassFeatureFromContext,
    deactivateClassFeature: __deactivateClassFeatureFromContext,
    resetClassFeatureResources: __resetClassFeatureResourcesFromContext,
    openInitiativeCard: openInitiativeCardPopup,
    openRecentChanges: (entry) => openHistoryPopover({ participant: String(entry?.name || "") }),
    setAttitude: (ids, attitude) => __setCardAttitude(ids, attitude, sceneEpoch),
    setBossMode: (entry, mode) => __setCardBossMode(entry, mode, sceneEpoch),
    setTableSide: (entry, side) => writeTableSide([entry?.id], side, {
      isCurrent: () => __isCurrentSceneOperation(sceneEpoch, "set-card-table-side"),
    }),
    setPlayer: (entry, playerId) => __setCardPlayer(entry, playerId, sceneEpoch),
    toggleReadiedAction: __toggleReadiedActionFromContext,
    triggerReadiedAction: __triggerReadiedActionFromContext,
    triggerReadiedActionWithAttack: __triggerReadiedActionWithAttackFromContext,
    releaseReadiedSpell: __releaseReadiedSpellFromContext,
    removeFromInitiative: (ids) => __removeCardFromInitiative(ids, sceneEpoch),
  });
}

function mountInitiativeCardContextMenuListener() {
  OBR.broadcast.onMessage(INITIATIVE_CARD_CONTEXT_MENU_CHANNEL, (event) => {
    const data = event?.data;
    if (!isMenuMessageForRequest(data, __initiativeCardContextMenuRequestId)) return;

    if (data.type === "close") {
      __closeInitiativeCardContextMenu();
      return;
    }
    if (data.type === "resize") {
      const height = Math.max(120, Math.round(Number(data.height) || 0));
      __initiativeCardContextMenuHeight = height;
      void OBR.popover.setHeight(INITIATIVE_CARD_CONTEXT_MENU_ID, height).catch(() => {});
      return;
    }
    if (data.type !== "action" ||
        !__initiativeCardContextMenuContext ||
        !isAllowedInitiativeCardMenuAction(data.action, data.value)) return;

    const context = __initiativeCardContextMenuContext;
    const sceneEpoch = context.sceneEpoch;
    if (!__isCurrentSceneOperation(sceneEpoch, "card-context-menu-action")) {
      __closeInitiativeCardContextMenu();
      return;
    }

    __closeInitiativeCardContextMenu();
    void __handleInitiativeCardContextMenuAction(context, data, sceneEpoch).catch((error) => {
      console.warn("[initiative-card-context-menu] action error:", error?.message || error);
      if (String(data.action || "").startsWith("class-feature-")) {
        void OBR.notification.show(
          error?.message || "Attivazione della capacità non riuscita.",
          "WARNING",
        ).catch(() => {});
      }
    });
  });

  document.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || !__initiativeCardContextMenu) return;
    void __closeInitiativeCardContextMenu();
  }, { capture: true });
}

function mountTrackerQuickActionsPopoverListener() {
  OBR.broadcast.onMessage(TRACKER_QUICK_ACTIONS_CHANNEL, (event) => {
    const data = event?.data;
    if (!isMenuMessageForRequest(data, __trackerQuickActionsRequestId)) return;
    if (data.type === "close") {
      __closeTrackerQuickActionsPopover();
      return;
    }
    if (data.type === "resize") {
      const height = Math.max(88, Math.round(Number(data.height) || 0));
      __trackerQuickActionsHeight = height;
      void OBR.popover.setHeight(TRACKER_QUICK_ACTIONS_POPOVER_ID, height).catch(() => {});
      return;
    }
    if (data.type !== "action" || !__trackerQuickActionsContext) return;

    const context = __trackerQuickActionsContext;
    const sceneEpoch = context.sceneEpoch;
    if (!__isCurrentSceneOperation(sceneEpoch, "tracker-quick-actions-action")) {
      __closeTrackerQuickActionsPopover();
      return;
    }

    const actionId = String(data.actionId || "").trim();
    const action = sanitizeQuickActions(
      context.sourceEntry?.quickActions,
      { limit: 64, attackLimit: 64 },
    ).find((entry) => entry.id === actionId);
    if (!action) return;
    const { sourceEntry } = context;
    __closeTrackerQuickActionsPopover();
    if (!__isCurrentSceneOperation(sceneEpoch, "tracker-quick-actions-action")) return;
    void __runTrackerQuickAction(sourceEntry, action).catch((error) => {
      console.warn("[tracker-quick-actions] action error:", error?.message || error);
    });
  });
}

function __disabledTrackerQuickActionIds(sourceEntry, actions) {
  const activeSelfOrAuraFeatureIds = new Set(
    (Array.isArray(sourceEntry?.classFeatures) ? sourceEntry.classFeatures : [])
      .filter((feature) => (
        feature?.active === true
        && (feature.targetMode === "self" || feature.targetMode === "aura")
      ))
      .map((feature) => String(feature.featureId || "").trim())
      .filter(Boolean),
  );
  return actions
    .filter((action) => (
      action?.kind === "feature"
      && activeSelfOrAuraFeatureIds.has(String(action.featureId || "").trim())
    ))
    .map((action) => action.id);
}

// Book and recharge actions use the 🪄 route. A feature spell is rebuilt from the actor's current grant.
function mountPcAttackSpellLaunchListener() {
  // A retry after a lost acknowledgement must not close and reopen the same spell.
  const grants = new Map();
  OBR.broadcast.onMessage(PC_ATTACK_SPELL_LAUNCH_CHANNEL, (event) => {
    const data = event?.data;
    if (!IS_GM || data?.type !== "launch" || !data.requestId) return;
    const reply = (message) => OBR.broadcast.sendMessage(PC_ATTACK_SPELL_LAUNCH_CHANNEL,
      { requestId: data.requestId, ...message }, { destination: "LOCAL" }).catch(() => {});
    void reply({ type: "launch-accepted" });
    const sceneEpoch = currentSceneEpoch();
    const respond = outcome => reply({ type:"launch-result", ...outcome });
    if (data.featureSpell && grants.has(data.requestId)) {
      void grants.get(data.requestId).then(respond);
      return;
    }
    const result = (async () => {
      const entries = await readEntries();
      if (!__isCurrentSceneOperation(sceneEpoch, "pc-attack-spell-launch")) return { ok: false, message: "Scena cambiata." };
      const sourceEntry = entries.find((entry) => entry.id === String(data.sourceId || ""));
      if (data.featureSpell) {
        if (!sourceEntry || data.actionId !== undefined) return {ok:false, message:"Richiesta di lancio non valida."};
        const [actor] = await OBR.scene.items.getItems([sourceEntry.id]);
        if (!__isCurrentSceneOperation(sceneEpoch, "pc-attack-spell-launch")) return {ok:false, message:"Scena cambiata."};
        const meta = actor?.metadata?.[META_KEY];
        const {featureId, spellId} = data.featureSpell;
        const {request, error} = pcAttackFeatureSpellRequest({sourceId:sourceEntry.id, featureId, spellId,
          card:meta?.initiativeCard, resources:meta?.classFeatureState?.resources});
        if (!request) return {ok:false, message:error};
        await openCardSpellsPopup(sourceEntry, {quickActionId:request.quickActionId, routeRequest:request});
        return {ok:true, mode:"review"};
      }
      const action = sanitizeQuickActions(sourceEntry?.quickActions, { limit: 64, attackLimit: 64 })
        // A monster's innate spell with a recharge is in the console too (its Incantesimi tab): the card's own action.
        .find((entry) => entry.id === String(data.actionId || "") && (isSpellbookQuickAction(entry) || (entry.kind === "spell" && entry.recharge)));
      if (!sourceEntry || !action) return { ok: false, message: "Incantesimo non più nel grimorio." };
      // The slot chosen in the console, for a cast that spends one.
      const slotLevel = Number(data.slotLevel);
      const cast = (action.cost || "slot") === "slot" && Number.isInteger(slotLevel) && slotLevel >= 1 && slotLevel <= 9
        ? { ...action, slotLevel } : action;
      const result = await __runTrackerQuickAction(sourceEntry, cast, { fromConsole: true });
      return { ok: true, mode: result?.mode || "", ...(result?.message ? { message: String(result.message) } : {}) };
    })()
      .catch((error) => ({ ok: false, message: String(error?.message || error) }));
    if (data.featureSpell) {
      grants.set(data.requestId, result);
      if (grants.size > 64) grants.delete(grants.keys().next().value);
    }
    void result.then(respond);
  });
}

function __toggleTrackerQuickActionsPopover(sourceEntry, button, event, group = "quick") {
  const sceneEpoch = currentSceneEpoch();
  if (!__isCurrentSceneOperation(sceneEpoch, "tracker-quick-actions-open")) return;
  const sourceId = splitParagonId(sourceEntry?.id).baseId;
  if (!sourceId) return;
  if (
    __trackerQuickActionsRequestId
    && __trackerQuickActionsSourceId === sourceId
    && __trackerQuickActionsGroup === group
  ) {
    void __closeTrackerQuickActionsPopover();
    return;
  }

  const closePromises = [
    __closeTrackerQuickActionsPopover(),
    __closeInitiativeCardContextMenu(),
  ];
  const openRevision = __trackerQuickActionsRevision;
  const requestId = createMenuRequestId();
  const actions = trackerQuickActionsForGroup(sourceEntry.quickActions, group);
  const disabledActionIds = __disabledTrackerQuickActionIds(sourceEntry, actions);
  if (!actions.length || !writeStoredMenuPayload(
    localStorage,
    TRACKER_QUICK_ACTIONS_PAYLOAD_PREFIX,
    requestId,
    {
      title: `${sourceEntry.name || "Personaggio"} · ${group === "attacks" ? "Attacchi" : group === "spells" ? "Incantesimi" : "Azioni rapide"}`,
      sourceId,
      actions,
      // 🪄: the favourites, then one submenu per spell level.
      ...(group === "spells" && sourceEntry.spellbookMenu?.length ? { sections: sourceEntry.spellbookMenu } : {}),
      ...(disabledActionIds.length ? { disabledActionIds } : {}),
    },
  )) {
    console.warn("[tracker-quick-actions] payload error");
    return;
  }

  __trackerQuickActionsRequestId = requestId;
  __trackerQuickActionsContext = { sourceEntry, sceneEpoch };
  __trackerQuickActionsSourceId = sourceId;
  __trackerQuickActionsGroup = group;
  __trackerQuickActionsButton = button;
  button.setAttribute("aria-expanded", "true");
  const placementPromise = __getInitiativeCardContextMenuPlacement(event);
  void (async () => {
    const [, , basePlacement] = await Promise.all([
      ...closePromises,
      placementPromise,
    ]);
    if (!__isCurrentSceneOperation(sceneEpoch, "tracker-quick-actions-open")) return;
    if (
      __trackerQuickActionsRevision !== openRevision
      || __trackerQuickActionsRequestId !== requestId
    ) {
      return;
    }
    await OBR.popover.open({
      id: TRACKER_QUICK_ACTIONS_POPOVER_ID,
      url: `/tracker-quick-actions.html?request=${encodeURIComponent(requestId)}&maxHeight=${basePlacement.maxHeight}`,
      width: TRACKER_QUICK_ACTIONS_WIDTH,
      height: Math.min(
        TRACKER_QUICK_ACTIONS_INITIAL_HEIGHT,
        54 + (actions.length * 38),
        basePlacement.maxHeight,
      ),
      anchorReference: "POSITION",
      anchorPosition: basePlacement.anchorPosition,
      anchorOrigin: basePlacement.anchorOrigin,
      transformOrigin: basePlacement.transformOrigin,
      disableClickAway: true,
      marginThreshold: 12,
      hidePaper: true,
    });
    if (!__isCurrentSceneOperation(sceneEpoch, "tracker-quick-actions-open")) {
      await __closeTrackerQuickActionsPopover();
      return;
    }
    __trackerQuickActionsPopover = true;
    if (__trackerQuickActionsHeight) {
      void OBR.popover.setHeight(TRACKER_QUICK_ACTIONS_POPOVER_ID, __trackerQuickActionsHeight).catch(() => {});
    }
  })().catch((error) => {
    console.warn("[tracker-quick-actions] popover open error:", error?.message || error);
    __closeTrackerQuickActionsPopover();
  });
}

function __openInitiativeCardContextMenu(sourceEntry, event) {
  if (!IS_GM || !sourceEntry ||
      isLairId(sourceEntry.id) || isEpicActionId(sourceEntry.id)) return;

  const sceneEpoch = currentSceneEpoch();
  if (!__isCurrentSceneOperation(sceneEpoch, "card-context-menu-open")) return;

  event.preventDefault();
  event.stopPropagation();
  const closePromises = [
    __closeTrackerQuickActionsPopover(),
    __closeInitiativeCardContextMenu(),
  ];
  const openRevision = __initiativeCardContextMenuRevision;
  const scopeIds = __contextScopeIds(sourceEntry);
  const hasActiveConcentration = !!sourceEntry.isConcentrating || scopeIds.some((id) =>
    __activeLabelEntriesById.get(id)?.isConcentrating
  );

  const requestId = createMenuRequestId();
  // Current table side, from the Event Hub snapshot (undefined when it is not complete: no "Attivo" mark).
  const sceneSnapshot = readSceneItemsSnapshot(sceneEpoch);
  const sourceItem = sceneSnapshot.complete
    ? sceneSnapshot.items.find((item) => item?.id === sourceEntry.id)
    : null;
  // Quick conditions (lot 6.6): their state over the scope, from the scene snapshot, or the cards' own data when the
  // snapshot is not complete. A click reads the live tokens again before it writes.
  const conditionScope = scopeIds.map((id) => {
    const raw = sceneSnapshot.complete
      ? sceneSnapshot.items.find((item) => item?.id === id)?.metadata?.[META_KEY]?.conditions
      : (__activeLabelEntriesById.get(id)?.conditions ?? (id === sourceEntry.id ? sourceEntry.conditions : null));
    return { id, conditions: getConditionInstances(raw || {}).map((instance) => instance.condition) };
  });
  const payload = buildInitiativeCardContextMenuPayload({
    sourceEntry,
    scopeIds,
    hasActiveConcentration,
    tableSide: sourceItem ? tableSideOfItem(sourceItem) : undefined,
    quickConditions: quickConditionMenuEntries(conditionScope, CONDITION_EMOJI),
    // Online room profile only (lot O3): the «Giocatore» menu, from the connected players.
    ...(__onlineRoomProfile() && IS_GM && sourceItem ? {
      playerChoices: playerAssignmentMenuChoices(__partyPlayers, playerAssignmentOfItem(sourceItem)),
      playerId: playerAssignmentOfItem(sourceItem)?.id || PLAYER_ASSIGNMENT_NONE,
    } : {}),
  });
  if (!writeStoredMenuPayload(
    localStorage,
    INITIATIVE_CARD_CONTEXT_MENU_PAYLOAD_PREFIX,
    requestId,
    payload
  )) {
    console.warn("[initiative-card-context-menu] payload error");
    return;
  }

  __initiativeCardContextMenuRequestId = requestId;
  __initiativeCardContextMenuContext = { sourceEntry, scopeIds, sceneEpoch };
  const placementPromise = __getInitiativeCardContextMenuPlacement(event);
  void (async () => {
    const [, , placement] = await Promise.all([
      ...closePromises,
      placementPromise,
    ]);
    if (!__isCurrentSceneOperation(sceneEpoch, "card-context-menu-open")) return;
    if (__initiativeCardContextMenuRevision !== openRevision) return;
    if (__initiativeCardContextMenuRequestId !== requestId) return;
    const { maxHeight, ...popoverPlacement } = placement;
    await OBR.popover.open({
      id: INITIATIVE_CARD_CONTEXT_MENU_ID,
      url: `/initiative-card-context-menu.html?request=${encodeURIComponent(requestId)}&maxHeight=${maxHeight}`,
      width: placement.width,
      height: placement.height,
      anchorReference: "POSITION",
      ...popoverPlacement,
      disableClickAway: true,
      marginThreshold: 12,
      hidePaper: true,
    });
    if (!__isCurrentSceneOperation(sceneEpoch, "card-context-menu-open")) {
      await __closeInitiativeCardContextMenu();
      return;
    }
    __initiativeCardContextMenu = true;
    if (__initiativeCardContextMenuHeight) {
      void OBR.popover.setHeight(INITIATIVE_CARD_CONTEXT_MENU_ID, __initiativeCardContextMenuHeight).catch(() => {});
    }
  })().catch((error) => {
    console.warn("[initiative-card-context-menu] popover open error:", error?.message || error);
    __closeInitiativeCardContextMenu();
  });
}

function __bindInitiativeCardContextMenu(card, sourceEntry) {
  card.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    const pill = event.target?.closest?.("[data-condition-instance-id], [data-spell-instance-id]");
    if (pill && card.contains(pill) && __openEffectDurationPopover(sourceEntry, pill, event)) return;
    __openInitiativeCardContextMenu(sourceEntry, event);
  }, { capture: true });
}

// Right click on a pill (GM): duration override for the whole effect it belongs to.
const EFFECT_DURATION_POPOVER_ID = `${ID}/effect-duration`;
function __openEffectDurationPopover(sourceEntry, pill, event) {
  const itemId = splitParagonId(sourceEntry?.id).baseId;
  if (!IS_GM || !itemId || isLairId(itemId) || isEpicActionId(itemId)) return false;
  const sceneEpoch = currentSceneEpoch();
  if (!__isCurrentSceneOperation(sceneEpoch, "effect-duration-open")) return false;
  const query = new URLSearchParams({ itemId });
  if (pill.dataset.conditionInstanceId) query.set("conditionInstanceId", pill.dataset.conditionInstanceId);
  if (pill.dataset.spellInstanceId) query.set("spellInstanceId", pill.dataset.spellInstanceId);
  void (async () => {
    await __closeInitiativeCardContextMenu();
    const placement = await __getInitiativeCardContextMenuPlacement(event);
    if (!__isCurrentSceneOperation(sceneEpoch, "effect-duration-open")) return;
    await OBR.popover.open({
      id: EFFECT_DURATION_POPOVER_ID,
      url: `/effect-duration.html?${query.toString()}`,
      width: 256,
      height: 162,
      anchorReference: "POSITION",
      anchorPosition: placement.anchorPosition,
      anchorOrigin: placement.anchorOrigin,
      transformOrigin: placement.transformOrigin,
      marginThreshold: 12,
      hidePaper: true,
    });
  })().catch((error) => {
    console.warn("[effect-duration] popover open error:", error?.message || error);
  });
  return true;
}

// The ⚡ of a spell pill (GM): its active actions in one click (spell-pill-actions.js), next to the pill.
const SPELL_PILL_ACTIONS_POPOVER_ID = `${ID}/spell-pill-actions`;
function __openSpellPillActions(sourceEntry, spell, event) {
  const itemId = splitParagonId(sourceEntry?.id).baseId;
  const spellInstanceId = String(spell?.instanceId || "").trim();
  if (!IS_GM || !itemId || !spellInstanceId || isLairId(itemId) || isEpicActionId(itemId)) return false;
  const sceneEpoch = currentSceneEpoch();
  if (!__isCurrentSceneOperation(sceneEpoch, "spell-pill-actions-open")) return false;
  const query = new URLSearchParams({ itemId, spellInstanceId });
  void (async () => {
    await __closeInitiativeCardContextMenu();
    const placement = await __getInitiativeCardContextMenuPlacement(event);
    if (!__isCurrentSceneOperation(sceneEpoch, "spell-pill-actions-open")) return;
    await OBR.popover.open({
      id: SPELL_PILL_ACTIONS_POPOVER_ID,
      url: `/spell-pill-actions.html?${query.toString()}`,
      width: 236,
      height: 160,
      anchorReference: "POSITION",
      anchorPosition: placement.anchorPosition,
      anchorOrigin: placement.anchorOrigin,
      transformOrigin: placement.transformOrigin,
      marginThreshold: 12,
      hidePaper: true,
      // It asks to select the creature on the map: a click there closed it (lot L20). Its × or Esc close it.
      disableClickAway: true,
    });
  })().catch((error) => {
    console.warn("[spell-pill-actions] popover open error:", error?.message || error);
  });
  return true;
}

    // ===== Render card
let __lastCompactPopoverSize = "";
let __compactPopoverResizeRevision = 0;
const COMPACT_TRACKER_RESIZE_DURATION_MS = 240;
// Tracker scale (50%-200%): the room option for players (table screen), the local option for the GM. The popover
// follows the scale that fits the screen and the page is zoomed by the same factor, so the content only changes size.
let __trackerViewScale = 1;
let __trackerViewScaleUnsubscribe = null;
let __trackerViewGmScaleUnsubscribe = null;
let __playerScreenProfileUnsubscribe = null;

function __setTrackerViewZoom(scale) {
  document.documentElement.style.zoom = scale !== 1 ? String(scale) : "";
  // Chrome's zoom multiplies vh too: the tracker's glass root (index.html) divides its 100vh by this, so it stays as
  // tall as its popover instead of 1.5 times taller at 150% (studio UI del tracker, T1).
  if (scale !== 1) document.documentElement.style.setProperty("--tbp-tracker-zoom", String(scale));
  else document.documentElement.style.removeProperty("--tbp-tracker-zoom");
}

function __readTrackerViewScale() {
  return effectiveTrackerScale(
    runtimeOptionsService.get(selectPlayerTrackerScale),
    IS_GM ? "GM" : "PLAYER",
    runtimeOptionsService.get(selectGmTrackerScale),
  );
}

function __syncTrackerPopoverSizeForLayout() {
  __lastCompactPopoverSize = "";
  __compactPopoverResizeRevision += 1;
  if (isCompactTrackerLayout()) {
    resizeCompactTrackerPopover(
      Array.from(track.querySelectorAll("[data-tracker-card='1']")),
    );
    return;
  }

  void (async () => {
    let viewportHeight = 900;
    let viewportWidth = 1200;
    try { viewportHeight = Number(await OBR.viewport.getHeight()) || viewportHeight; } catch {}
    try { viewportWidth = Number(await OBR.viewport.getWidth()) || viewportWidth; } catch {}
    const frame = getClassicTrackerScaledFrame(__trackerViewScale, { viewportWidth, viewportHeight });
    if (!isCompactTrackerLayout()) __setTrackerViewZoom(frame.scale);
    await Promise.all([
      OBR.popover.setWidth(TRACKER_POPOVER_ID, frame.width),
      OBR.popover.setHeight(TRACKER_POPOVER_ID, frame.height),
    ]);
  })().catch(() => {});
}

async function __animateCompactTrackerPopoverWidth(
  targetWidth,
  revision,
  { syncProgress = null, duration = COMPACT_TRACKER_RESIZE_DURATION_MS } = {},
) {
  const currentWidth = Number(
    await OBR.popover.getWidth(TRACKER_POPOVER_ID).catch(() => targetWidth)
  ) || targetWidth;
  if (revision !== __compactPopoverResizeRevision || !isCompactTrackerLayout()) return;

  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  if (reducedMotion || Math.abs(targetWidth - currentWidth) < 2) {
    await OBR.popover.setWidth(TRACKER_POPOVER_ID, targetWidth);
    return;
  }

  const startedAt = performance.now();
  let lastWidth = Math.round(currentWidth);
  while (revision === __compactPopoverResizeRevision && isCompactTrackerLayout()) {
    const frameTime = await new Promise((resolve) => requestAnimationFrame(resolve));
    if (revision !== __compactPopoverResizeRevision || !isCompactTrackerLayout()) return;

    const syncedProgress = Number(syncProgress?.());
    const progress = Number.isFinite(syncedProgress)
      ? Math.max(0, Math.min(1, syncedProgress))
      : Math.min(1, (frameTime - startedAt) / duration);
    const nextWidth = Number.isFinite(syncedProgress)
      ? Math.round(currentWidth + (targetWidth - currentWidth) * progress)
      : compactTrackerResizeWidth(currentWidth, targetWidth, progress);
    if (nextWidth !== lastWidth) {
      await OBR.popover.setWidth(TRACKER_POPOVER_ID, nextWidth);
      lastWidth = nextWidth;
    }
    if (progress >= 1) return;
  }
}

function resizeCompactTrackerPopover(
  entries,
  { syncProgress = null, duration = COMPACT_TRACKER_RESIZE_DURATION_MS } = {},
) {
  // The manual width is the popover width on screen; the automatic one is unscaled and grows with the scale.
  const manualWidth = getCompactTrackerManualWidth();
  const compactCards = Array.from(track.querySelectorAll("[data-tracker-card='1']"));
  const requestedWidth = manualWidth
    || compactTrackerWidth(entries?.length, {
      showToolbar: IS_GM,
      showNavigation: IS_GM,
      // Open side drawers (effects, companions) widen the strip as far as the maximum width.
      extraWidth: compactCards.reduce((total, card) => total + (Number.parseFloat(card.style.marginRight) || 0), 0)
        // Lot U11: the GM's empty strip holds "Nessuna creatura in iniziativa" and its button.
        + (IS_GM && !entries?.length ? COMPACT_EMPTY_NOTICE_WIDTH : 0),
    });
  const requestedHeight = compactTrackerCompanionHeight(
    compactCards.map(card => Number.parseFloat(card.style.marginBottom) || 0),
  );
  const requestKey = `${requestedWidth}x${requestedHeight}@${__trackerViewScale}`;
  if (__lastCompactPopoverSize === requestKey) return;
  __lastCompactPopoverSize = requestKey;
  const revision = ++__compactPopoverResizeRevision;

  void (async () => {
    let viewportWidth = 1200;
    let viewportHeight = 900;
    try { viewportWidth = Number(await OBR.viewport.getWidth()) || viewportWidth; } catch {}
    if (__trackerViewScale > 1) {
      try { viewportHeight = Number(await OBR.viewport.getHeight()) || viewportHeight; } catch {}
    }
    if (revision !== __compactPopoverResizeRevision || !isCompactTrackerLayout()) return;
    const scale = compactTrackerScale(__trackerViewScale, { viewportHeight });
    __setTrackerViewZoom(scale);
    const width = compactTrackerViewportWidth(
      manualWidth || Math.round(requestedWidth * scale),
      viewportWidth,
      scale,
    );
    try {
      await Promise.all([
        __animateCompactTrackerPopoverWidth(width, revision, { syncProgress, duration }),
        OBR.popover.setHeight(TRACKER_POPOVER_ID, Math.round(requestedHeight * scale)),
      ]);
      if (revision === __compactPopoverResizeRevision && isCompactTrackerLayout()) {
        await syncCompactTrackerCompanionParts(width, Math.round(requestedHeight * scale), scale);
      }
    } catch (error) {
      if (revision === __compactPopoverResizeRevision) __lastCompactPopoverSize = "";
      console.warn("[tracker-layout] ridimensionamento compatto fallito:", error?.message || error);
    }
  })();
}

mountCompactTrackerResizeHandles({
  container,
  isCompact: isCompactTrackerLayout,
  onResizeStart() {
    __compactPopoverResizeRevision += 1;
    __lastCompactPopoverSize = "";
  },
  onAutoFitRequest() {
    __lastCompactPopoverSize = "";
    resizeCompactTrackerPopover(
      Array.from(track.querySelectorAll("[data-tracker-card='1']")),
    );
  },
});

// Group transitions (seamless pass of 18/11): the movement starts at once and slows down at the end (C); the group's
// card and its first member swap in two halves, one text out and then the other in, over the same frame (B); the cards
// on the stage stand on an opaque base, so the ones still under the first never show through it (A).
const GROUP_LAYOUT_ANIMATION_MS = 380;
const GROUP_LAYOUT_STAGGER_MS = 34;
const GROUP_LAYOUT_MAX_STAGGER_MS = 140;
// "ease": moving within the first 100ms, but softly in the very first frames, so a long first frame (the bench measured
// 25–35ms) is not a visible step.
const GROUP_LAYOUT_EASING = "cubic-bezier(.25,.1,.25,1)";
const GROUP_CARD_SWAP_HALF_MS = 90;
const GROUP_CARD_SWAP_FADE_MS = GROUP_CARD_SWAP_HALF_MS * 2;
const GROUP_CARD_SWAP_EASING = "cubic-bezier(.22,1,.36,1)";
const GROUP_STAGE_OPAQUE_BASE = "rgb(31, 39, 51)";
let __finishGroupLayoutTransition = null;
let __activeGroupLayoutSignature = null;
let __afterGroupLayoutTransition = null;
let __pendingGroupLayoutNodes = null;

function __runAfterGroupLayoutTransition(callback) {
  __afterGroupLayoutTransition = callback;
  if (__finishGroupLayoutTransition) return;
  const pending = __afterGroupLayoutTransition;
  __afterGroupLayoutTransition = null;
  requestAnimationFrame(() => pending?.());
}

function __scrollTrackerCardIntoView(card) {
  if (!(card instanceof HTMLElement)) return;
  const wrapRect = trackWrap.getBoundingClientRect();
  const cardRect = card.getBoundingClientRect();
  const compact = isCompactTrackerLayout();
  const wrapCenter = compact
    ? wrapRect.left + wrapRect.width / 2
    : wrapRect.top + wrapRect.height / 2;
  const cardCenter = compact
    ? cardRect.left + cardRect.width / 2
    : cardRect.top + cardRect.height / 2;
  const distance = cardCenter - wrapCenter;
  const viewportSize = compact ? wrapRect.width : wrapRect.height;
  const outside = compact
    ? cardRect.left < wrapRect.left || cardRect.right > wrapRect.right
    : cardRect.top < wrapRect.top || cardRect.bottom > wrapRect.bottom;
  if (!outside) return;

  if (Math.abs(distance) > viewportSize * 0.72) {
    if (compact) trackWrap.scrollLeft += distance;
    else trackWrap.scrollTop += distance;
    return;
  }
  card.scrollIntoView?.({
    behavior: smoothScrollBehavior(),
    block: compact ? "nearest" : "center",
    inline: compact ? "center" : "nearest",
  });
}

function __groupLayoutSignature(nodes) {
  const layout = isCompactTrackerLayout() ? "compact" : "classic";
  return `${layout}:${nodes
    .filter((node) => node instanceof HTMLElement && node.dataset.trackerCard === "1")
    .map((node) => `${node.dataset.groupKey || ""}:${node.dataset.itemId || ""}:${node.dataset.groupCollapsed || "0"}`)
    .join("|")}`;
}

function __syncTrackerCardStateClasses(card) {
  if (!(card instanceof HTMLElement)) return;
  card.classList.toggle("is-active", card.dataset.active === "1");
  card.classList.toggle("is-selected", card.dataset.selectionState === "all");
  card.classList.toggle("is-partially-selected", card.dataset.selectionState === "partial");
  card.classList.toggle("is-collapsed", card.dataset.groupCollapsed === "1");
}

function __copyTrackerCardOuterState(liveCard, nextCard) {
  // Called for a card whose content is unchanged: with the same chip parameters and width its chip lines wrap as
  // before, so the height measured on the live card still holds and the copy needs no forced layout read. The
  // sweep before the next paint (initiativeChipOverflow.js) still measures every card.
  const keepsChipHeight = liveCard.dataset.chipDockCard === "1"
    && nextCard.dataset.chipDockCard === "1"
    && liveCard.dataset.chipBaseHeight === nextCard.dataset.chipBaseHeight
    && liveCard.dataset.chipDockTop === nextCard.dataset.chipDockTop
    && liveCard.style.width === nextCard.style.width
    && !!liveCard.style.height;
  const measuredHeight = liveCard.style.height;
  const measuredMinHeight = liveCard.style.minHeight;
  for (const attribute of Array.from(liveCard.attributes)) {
    if (!nextCard.hasAttribute(attribute.name)) liveCard.removeAttribute(attribute.name);
  }
  for (const attribute of Array.from(nextCard.attributes)) {
    liveCard.setAttribute(attribute.name, attribute.value);
  }
  liveCard.__selectionBaseShadow = nextCard.__selectionBaseShadow ?? nextCard.style.boxShadow ?? "";
  __syncTrackerCardStateClasses(liveCard);
  if (keepsChipHeight) {
    liveCard.style.height = measuredHeight;
    liveCard.style.minHeight = measuredMinHeight;
    return;
  }
  // The copied style carries the base height: the live card re-fits its wrapped chips at once.
  syncChipDockCardHeight(liveCard);
}

function __entryMatchesTrackerItemIds(entry, itemIds) {
  if (!(itemIds instanceof Set) || itemIds.size === 0) return true;
  if (entry?.epicBossId && itemIds.has(entry.epicBossId)) return true;
  if (entry?.rangerBeast && itemIds.has(entry.rangerBeast.itemId)) return true;
  if (entry?.sharedHpChildren?.some(child => itemIds.has(child.itemId))) return true;
  return __selectionIdsForEntry(entry).some((id) => itemIds.has(id));
}

// Lot L16: while the GM keeps a token hidden, the players see nothing of it in the tracker: no card, and during its
// turn the last visible active card stays lit (__playerTrackState). Shown again, it comes back by itself.
function __hiddenFromPlayers(entry) {
  return !IS_GM && entry?.hiddenToken === true;
}

let __playerLastVisibleActiveId = "";
// The state a player's tracker draws: the real one, except during a hidden creature's turn, when the current turn stays
// on the last visible active entry. Only the drawing changes: the turn state and its navigation stay as they are.
function __playerTrackState(state, entries) {
  if (IS_GM || !Array.isArray(state?.order) || !state.order.length) return state;
  const activeId = state.order[state.current];
  const activeEntry = (Array.isArray(entries) ? entries : []).find((entry) => entry?.id === activeId)
    || __activeLabelEntriesById.get(activeId);
  if (!activeEntry || !__hiddenFromPlayers(activeEntry)) {
    __playerLastVisibleActiveId = activeId;
    return state;
  }
  const index = __playerLastVisibleActiveId ? state.order.indexOf(__playerLastVisibleActiveId) : -1;
  return index >= 0 ? { ...state, current: index } : state;
}

// In the VTT a player's window never receives a hidden creature (F4-10 and F4-11 of the VTT): its id stays in the
// order, and sanitizeState drops it, falling back on another entry. During its turn the last visible active entry stays
// lit, as __playerTrackState does on Owlbear; a window opened during that turn lights the visible entry before it.
function __playerAbsentTurnState(clean, raw, byId) {
  if (IS_GM || !Array.isArray(raw?.order) || !clean?.order?.length) return clean;
  const activeId = raw.order[raw.current];
  if (!activeId || byId.has(activeId)) return clean;
  let index = __playerLastVisibleActiveId ? clean.order.indexOf(__playerLastVisibleActiveId) : -1;
  for (let step = 1; index < 0 && step < raw.order.length; step += 1) {
    const before = raw.order[(raw.current - step + raw.order.length) % raw.order.length];
    index = clean.order.indexOf(before);
  }
  return index >= 0 && index !== clean.current ? { ...clean, current: index } : clean;
}

function __trackerCardHasOpenEditor(card) {
  if (!(card instanceof HTMLElement)) return false;
  if (card.dataset.renaming === "1") return true;
  if (card.querySelector("[data-init-editing='1'], [data-hp-editing='1']")) return true;
  const editingIds = [__editingInitForId, __editingHPForId]
    .filter(Boolean)
    .map((id) => splitParagonId(id).baseId);
  return editingIds.some((id) => card.__selectionItemIds?.includes(id));
}

function __replaceTrackCardsIncremental(nextNodes) {
  const liveCards = Array.from(track.children).filter(
    (node) => node instanceof HTMLElement && node.dataset.trackerCard === "1"
  );
  const replacements = [];
  for (const nextCard of nextNodes) {
    if (!(nextCard instanceof HTMLElement) || nextCard.dataset.trackerCard !== "1") continue;
    const liveCard = liveCards.find((candidate) =>
      candidate.dataset.itemId === nextCard.dataset.itemId
    );
    if (!liveCard) return false;
    replacements.push({ liveCard, nextCard });
  }
  if (!replacements.length) return false;

  const scrollLeftBefore = trackWrap.scrollLeft;
  const scrollTopBefore = trackWrap.scrollTop;
  let replaced = 0;
  let skippedEditors = 0;
  for (const { liveCard, nextCard } of replacements) {
    if (__trackerCardHasOpenEditor(liveCard)) {
      skippedEditors += 1;
      __markEditorDirtyFromCard(liveCard);
      continue;
    }
    liveCard.replaceWith(nextCard);
    replaced += 1;
  }
  trackWrap.scrollLeft = scrollLeftBefore;
  trackWrap.scrollTop = scrollTopBefore;
  __initiativeDiag("render:cards-incremental", {
    requested: replacements.length,
    replaced,
    skippedEditors,
    layout: isCompactTrackerLayout() ? "compact" : "classic",
  });
  return true;
}

// What a card's listeners read from its entry, in their closures. A card kept because its HTML did not change keeps
// its listeners too: ⚡ shows only a count, so a quick action edited in the sheet ran the old one. A change of these
// replaces the card.
function __trackerEntryListenerSignature(entry) {
  try {
    return JSON.stringify([
      entry?.id, entry?.name, entry?.initiative, entry?.hp, entry?.hpMax,
      entry?.quickActions || null, entry?.spellbookMenu || null, entry?.classFeatures || null,
      entry?.rangerBeast, entry?.dedicatedCompanion,
    ]);
  } catch {
    return "";
  }
}

function __reconcileTrackCardsById(nextNodes) {
  const nextCards = nextNodes.filter(
    (node) => node instanceof HTMLElement && node.dataset.trackerCard === "1"
  );
  const liveCards = Array.from(track.children).filter(
    (node) => node instanceof HTMLElement && node.dataset.trackerCard === "1"
  );
  if (
    liveCards.length !== nextCards.length ||
    liveCards.some((card, index) => card.dataset.itemId !== nextCards[index]?.dataset.itemId)
  ) return false;

  let replaced = 0;
  for (let index = 0; index < liveCards.length; index++) {
    const liveCard = liveCards[index];
    const nextCard = nextCards[index];
    if (liveCard.innerHTML !== nextCard.innerHTML || liveCard.__entrySignature !== nextCard.__entrySignature) {
      liveCard.replaceWith(nextCard);
      replaced += 1;
      continue;
    }
    __copyTrackerCardOuterState(liveCard, nextCard);
  }
  __initiativeDiag("render:cards-reconciled", {
    preserved: liveCards.length - replaced,
    replaced,
    layout: isCompactTrackerLayout() ? "compact" : "classic",
  });
  return true;
}

const ACTIVE_CARD_VISUAL_PROPERTIES = [
  "background",
  "backgroundColor",
  "border",
  "borderColor",
  "boxShadow",
  "filter",
  "opacity",
  "scale",
  "zIndex",
];

function __syncActiveCardVisuals(nextNodes) {
  const nextById = new Map(nextNodes
    .filter((node) => node instanceof HTMLElement && node.dataset.trackerCard === "1")
    .map((node) => [node.dataset.itemId, node]));
  const nextByGroup = new Map();
  for (const node of nextNodes) {
    if (!(node instanceof HTMLElement) || node.dataset.trackerCard !== "1") continue;
    const groupKey = node.dataset.groupKey;
    if (groupKey && !nextByGroup.has(groupKey)) nextByGroup.set(groupKey, node);
  }
  const liveCards = Array.from(track.querySelectorAll("[data-tracker-card='1']"));
  for (const liveCard of liveCards) {
    const nextCard = nextById.get(liveCard.dataset.itemId) ||
      nextByGroup.get(liveCard.dataset.groupKey);
    if (!nextCard) {
      delete liveCard.dataset.active;
      liveCard.style.scale = "1";
      __syncTrackerCardStateClasses(liveCard);
      continue;
    }
    if (nextCard.dataset.active === "1") liveCard.dataset.active = "1";
    else delete liveCard.dataset.active;
    for (const property of ACTIVE_CARD_VISUAL_PROPERTIES) {
      liveCard.style[property] = nextCard.style[property] || "";
    }
    liveCard.__selectionBaseShadow = nextCard.style.boxShadow || "";
    __applyTrackerSelectionState(liveCard);
    __syncTrackerCardStateClasses(liveCard);
  }
}

function __animateActiveCardEntrance(animateActive, expectedActiveId = null) {
  if (!animateActive || window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
  const card = Array.from(track.querySelectorAll("[data-tracker-card='1'][data-active='1']"))
    .find((candidate) => !expectedActiveId || candidate.dataset.itemId === String(expectedActiveId));
  if (!(card instanceof HTMLElement)) {
    __initiativeDiag("animation:active-skipped-missing", {
      activeId: expectedActiveId,
      layout: isCompactTrackerLayout() ? "compact" : "classic",
    });
    return;
  }
  const targetScale = card.style.scale || String(ZOOM_CFG.scale);
  const previousTransition = card.style.transition;
  card.style.transition = "none";
  card.style.scale = "1";
  void card.offsetHeight;
  // Lot M1: the growth starts two frames later, past the long frame of the rebuilt cards (40–60ms on the bench), which
  // made it stumble at its start.
  // On a group's stage (the turn opening the group) the card has no transition (the stage sets none to place it) and
  // grew in one frame: there it grows by an animation of its own, with the same timing (18/11).
  const onStage = !!card.closest('[data-group-transition-stage="1"]');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (!card.isConnected || card.dataset.active !== "1") return;
    card.style.transition = previousTransition;
    card.style.scale = targetScale;
    if (onStage) {
      card.animate?.([{ scale: "1" }, { scale: targetScale }], { duration: ZOOM_CFG.dur, easing: ZOOM_CFG.ease });
    }
  }));
  __initiativeDiag("animation:active-start", {
    activeId: card.dataset.itemId,
    layout: isCompactTrackerLayout() ? "compact" : "classic",
  });
}

// The active halo pulses in phase with the document's time origin (initiativeCardClassicBuilder.js), set once at its
// first animationstart. A card taken out of the page and put back (a group's stage, the copy of M1) restarts its CSS
// animation from the start: the halo dropped to its lowest point in one frame (18/11). Put back in phase at once, before
// the frame is drawn (getAnimations creates the restarted animation).
function __syncActiveTurnHalos(root) {
  if (!root?.querySelectorAll) return;
  for (const halo of root.querySelectorAll('[data-active-turn-halo="1"]')) {
    for (const animation of halo.getAnimations?.() || []) animation.startTime = 0;
  }
}

// Lot M1 of the animations study: the card that loses the turn is rebuilt without the active look, which vanished in one
// frame while the new card grew. A still copy of it (not clickable, out of every query: no tracker data) is laid over the
// rebuilt card and shrinks and fades with the new card's timing. Not for a card inside a group transition (its stage
// carries the old card itself), nor with reduced motion.
function __capturePreviousActiveCard() {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return null;
  const live = Array.from(track.children).find((node) => node instanceof HTMLElement
    && node.dataset.trackerCard === "1" && node.dataset.active === "1");
  if (!live) return null;
  return { live, itemId: live.dataset.itemId, scale: getComputedStyle(live).scale };
}

function __fadeOutPreviousActiveCard(capture) {
  if (!capture) return;
  const card = Array.from(track.children).find((node) => node instanceof HTMLElement
    && node.dataset.trackerCard === "1" && node.dataset.itemId === capture.itemId);
  if (!card || card.dataset.active === "1" || card === capture.live) return;
  const ghost = capture.live.cloneNode(true);
  for (const attribute of ["id", "data-tracker-card", "data-item-id", "data-active", "data-group-key", "draggable"]) {
    ghost.removeAttribute(attribute);
  }
  ghost.dataset.activeTurnGhost = "1";
  ghost.setAttribute("aria-hidden", "true");
  ghost.inert = true;
  // Laid on the rebuilt card, and kept on it frame by frame: when a group opens or closes with the turn every card is
  // rebuilt, and those above it grow when their chip rows are measured (a frame later), so the copy placed once stayed
  // 21px off the card for the whole fade, a second card in view (18/11).
  const place = () => {
    Object.assign(ghost.style, {
      left: `${card.offsetLeft}px`,
      top: `${card.offsetTop}px`,
      width: `${card.offsetWidth}px`,
      minWidth: `${card.offsetWidth}px`,
      maxWidth: `${card.offsetWidth}px`,
      height: `${card.offsetHeight}px`,
    });
  };
  Object.assign(ghost.style, {
    position: "absolute",
    margin: "0",
    zIndex: "4",
    pointerEvents: "none",
    transition: "none",
  });
  place();
  track.appendChild(ghost);
  const follow = () => {
    if (!ghost.isConnected || !card.isConnected) return;
    place();
    requestAnimationFrame(follow);
  };
  requestAnimationFrame(follow);
  __syncActiveTurnHalos(ghost);
  const from = capture.scale && capture.scale !== "none" ? capture.scale : String(ZOOM_CFG.scale);
  const animation = ghost.animate?.([
    { opacity: 1, scale: from },
    { opacity: 0, scale: "1" },
  ], { duration: ZOOM_CFG.dur, easing: ZOOM_CFG.ease, fill: "forwards" });
  if (!animation) {
    ghost.remove();
    return;
  }
  // Held on its first frame through the long frame of the rebuilt cards, as the new card's growth.
  animation.pause();
  requestAnimationFrame(() => requestAnimationFrame(() => animation.play()));
  animation.finished.then(() => ghost.remove(), () => ghost.remove());
  // Never left behind by a render that comes first.
  window.setTimeout(() => ghost.remove(), ZOOM_CFG.dur + 400);
}

// A member between its place in the open group and its edge of the collapsed group's deck: `offset` along the list
// back to the first card, then `deckShift` down and to the right, as groupDeckShadow draws the edges.
function __groupDeckStackFrames(offset, deckShift = 0, baseTransform = "none") {
  const compact = isCompactTrackerLayout();
  const x = (compact ? -offset : 0) + deckShift;
  const y = (compact ? 0 : -offset) + deckShift;
  const transformSuffix = baseTransform && baseTransform !== "none" ? ` ${baseTransform}` : "";
  return [
    { transform: `translate(${x}px, ${y}px)${transformSuffix}` },
    { transform: baseTransform || "none" },
  ];
}

function __trackerCardsByGroup(nodes) {
  const groups = new Map();
  for (const node of nodes) {
    if (!(node instanceof HTMLElement) || node.dataset.trackerCard !== "1") continue;
    const key = node.dataset.groupKey;
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(node);
  }
  return groups;
}

function __captureTransitionCard(card) {
  const rect = card.getBoundingClientRect();
  return {
    rect,
    layoutLeft: card.offsetLeft,
    layoutTop: card.offsetTop,
    width: card.offsetWidth || rect.width,
    height: card.offsetHeight || rect.height,
    originalStyle: card.getAttribute("style"),
    baseTransform: card.style.transform || "none",
  };
}

function __replaceTrackCardsMagnetic(nodes, { onGroupTransitionStart = null } = {}) {
  const compact = isCompactTrackerLayout();
  const nextNodes = nodes.filter(Boolean);
  const nextSignature = __groupLayoutSignature(nextNodes);
  if (__finishGroupLayoutTransition && __activeGroupLayoutSignature === nextSignature) {
    __pendingGroupLayoutNodes = nextNodes;
    __syncActiveCardVisuals(nextNodes);
    __initiativeDiag("animation:group-coalesced", {
      layout: compact ? "compact" : "classic",
    });
    return true;
  }

  __finishGroupLayoutTransition?.();
  __finishGroupLayoutTransition = null;
  __activeGroupLayoutSignature = null;
  __pendingGroupLayoutNodes = null;

  const oldCards = Array.from(track.children).filter(
    (node) => node instanceof HTMLElement && node.dataset.trackerCard === "1"
  );
  const oldGroups = __trackerCardsByGroup(oldCards);
  const nextGroups = __trackerCardsByGroup(nextNodes);
  const transitions = [];
  for (const [key, nextCards] of nextGroups) {
    const previousCards = oldGroups.get(key) || [];
    const wasCollapsed = previousCards.length === 1 && previousCards[0].dataset.groupCollapsed === "1";
    const isCollapsed = nextCards.length === 1 && nextCards[0].dataset.groupCollapsed === "1";
    if (wasCollapsed && nextCards.length > 1) transitions.push({ key, type: "expand" });
    else if (previousCards.length > 1 && isCollapsed) transitions.push({ key, type: "collapse" });
  }

  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  if (!transitions.length) {
    const currentSignature = __groupLayoutSignature(oldCards);
    if (currentSignature === nextSignature && __reconcileTrackCardsById(nextNodes)) return false;
    track.replaceChildren(...nextNodes);
    return false;
  }
  if (reducedMotion) {
    track.replaceChildren(...nextNodes);
    return false;
  }

  const scrollLeftBefore = trackWrap.scrollLeft;
  const scrollTopBefore = trackWrap.scrollTop;
  const oldSnapshots = new Map(oldCards.map((card) => [card.dataset.itemId, __captureTransitionCard(card)]));
  track.replaceChildren(...nextNodes);
  const renderedGroups = __trackerCardsByGroup(nextNodes);
  const finalSnapshots = new Map(nextNodes
    .filter((card) => card instanceof HTMLElement && card.dataset.trackerCard === "1")
    .map((card) => [card.dataset.itemId, __captureTransitionCard(card)]));
  const promotedCards = nextNodes
    .filter((card) => card instanceof HTMLElement && card.dataset.trackerCard === "1")
    .map((card) => ({
      card,
      willChange: card.style.willChange,
      backfaceVisibility: card.style.backfaceVisibility,
    }));
  for (const { card } of promotedCards) {
    card.style.willChange = "transform";
    card.style.backfaceVisibility = "hidden";
  }
  const stages = [];

  // Layout positions, as the classic view: the active card is scaled up, and its box (rect) is wider than its place in
  // the strip, so offsets from it left the compact cards 1.6px off and they snapped back when the stage went (U13).
  const setAbsoluteCard = (card, snapshot, firstSnapshot, stageWidth, stageHeight) => {
    const offset = compact
      ? snapshot.layoutLeft - firstSnapshot.layoutLeft
      : snapshot.layoutTop - firstSnapshot.layoutTop;
    Object.assign(card.style, {
      position: "absolute",
      left: compact
        ? `${offset}px`
        : `${snapshot.layoutLeft - firstSnapshot.layoutLeft}px`,
      top: compact ? `${(stageHeight - snapshot.height) / 2}px` : `${offset}px`,
      width: `${snapshot.width}px`,
      minWidth: `${snapshot.width}px`,
      maxWidth: `${snapshot.width}px`,
      height: `${snapshot.height}px`,
      margin: "0",
      pointerEvents: "none",
      transition: "none",
      willChange: "transform, opacity",
      backfaceVisibility: "hidden",
    });
    return offset;
  };

  for (const { key, type } of transitions) {
    const oldGroup = (oldGroups.get(key) || [])
      .map((card) => ({ card, snapshot: oldSnapshots.get(card.dataset.itemId) }))
      .filter(({ snapshot }) => !!snapshot)
      .sort((a, b) => compact
        ? a.snapshot.rect.left - b.snapshot.rect.left
        : a.snapshot.rect.top - b.snapshot.rect.top
      );
    const rendered = (renderedGroups.get(key) || [])
      .map((card) => ({ card, snapshot: finalSnapshots.get(card.dataset.itemId) }))
      .filter(({ snapshot }) => !!snapshot)
      .sort((a, b) => compact
        ? a.snapshot.rect.left - b.snapshot.rect.left
        : a.snapshot.rect.top - b.snapshot.rect.top
      );
    if (!oldGroup.length || !rendered.length) continue;

    const stage = document.createElement("div");
    stage.dataset.groupTransitionStage = "1";
    const source = type === "collapse" ? oldGroup : rendered;
    const firstSnapshot = source[0].snapshot;
    const lastRecord = source[source.length - 1];
    const expandedSize = compact
      ? lastRecord.snapshot.layoutLeft + lastRecord.snapshot.width - firstSnapshot.layoutLeft
      : lastRecord.snapshot.layoutTop + lastRecord.snapshot.height - firstSnapshot.layoutTop;
    // The collapsed card keeps room beside or under it for the deck's edges (groupDeckRoom, 18/11): the stage counts it,
    // or the list snapped by that much at the start of an opening and at the end of a closing.
    const motherCard = type === "collapse" ? rendered[0].card : oldGroup[0].card;
    const deckRoom = motherCard.dataset.groupDeck === "1"
      ? Number.parseFloat(compact ? motherCard.style.marginRight : motherCard.style.marginBottom) || 0
      : 0;
    const motherSize = deckRoom + (compact
      ? (type === "collapse" ? rendered[0].snapshot.width : oldGroup[0].snapshot.width)
      : (type === "collapse" ? rendered[0].snapshot.height : oldGroup[0].snapshot.height));
    const stageWidth = compact
      ? (type === "collapse" ? expandedSize : expandedSize)
      : Math.max(...source.map(({ snapshot }) => snapshot.width));
    const stageHeight = compact
      ? Math.max(...source.map(({ snapshot }) => snapshot.height))
      : (type === "collapse" ? expandedSize : expandedSize);
    const initialSize = type === "collapse" ? expandedSize : motherSize;
    const finalSize = type === "collapse" ? motherSize : expandedSize;
    Object.assign(stage.style, {
      position: "relative",
      flex: `0 0 ${initialSize}px`,
      width: `${compact ? initialSize : stageWidth}px`,
      minWidth: `${compact ? initialSize : stageWidth}px`,
      height: `${compact ? stageHeight : initialSize}px`,
      minHeight: `${compact ? stageHeight : initialSize}px`,
      alignSelf: "center",
      overflow: "visible",
      boxSizing: "border-box",
      zIndex: "2",
      contain: "layout style",
      willChange: "flex-basis",
      marginLeft: compact ? "0" : (source[0].card.style.marginLeft || "0"),
      marginRight: compact ? "0" : (source[0].card.style.marginRight || "0"),
    });

    const movingRecords = [];
    let finalCards = [];
    let finalLead = null;
    let finalLeadStyle = null;
    let finalLeadColor = "";
    let swapVisual = null;

    if (type === "collapse") {
      finalLead = rendered[0].card;
      finalLeadStyle = finalLead.getAttribute("style");
      finalLeadColor = getComputedStyle(finalLead).backgroundColor;
      finalLead.replaceWith(stage);
      oldGroup.forEach(({ card, snapshot }, index) => {
        const visual = card;
        visual.removeAttribute("id");
        const offset = setAbsoluteCard(visual, snapshot, firstSnapshot, stageWidth, stageHeight);
        visual.style.zIndex = index === 0 ? "1000" : String(900 - index);
        // An opaque base under every card, the active one too (animations study, 18/11): the active card's faction
        // gradient is a background image and stays over it, and the members under it no longer show through.
        visual.style.backgroundColor = GROUP_STAGE_OPAQUE_BASE;
        stage.appendChild(visual);
        if (index === 0) swapVisual = visual;
        else movingRecords.push({ card: visual, offset, baseTransform: snapshot.baseTransform, index: index - 1, count: oldGroup.length - 1 });
      });
      const finalSnapshot = rendered[0].snapshot;
      setAbsoluteCard(finalLead, finalSnapshot, finalSnapshot, stageWidth, stageHeight);
      finalLead.style.left = compact ? "0" : `${(stageWidth - finalSnapshot.width) / 2}px`;
      finalLead.style.top = compact ? `${(stageHeight - finalSnapshot.height) / 2}px` : "0";
      finalLead.style.visibility = "hidden";
      finalLead.style.zIndex = "1001";
      // On the same opaque base as the card it fades in over: two opaque cards with the same frame crossfade as a clean
      // blend; on its own translucent colour the frame's gradient showed twice, a colour step at the end (18/11).
      finalLead.style.backgroundColor = GROUP_STAGE_OPAQUE_BASE;
      stage.appendChild(finalLead);
      finalCards = [finalLead];
    } else {
      const firstCard = rendered[0].card;
      firstCard.replaceWith(stage);
      for (const { card, snapshot } of rendered) {
        const originalStyle = card.getAttribute("style");
        const offset = setAbsoluteCard(card, snapshot, firstSnapshot, stageWidth, stageHeight);
        // The nearer a member is to the first card, the higher: as the deck's edges, the first edge over the second.
        card.style.zIndex = card === firstCard ? "1000" : String(900 - movingRecords.length);
        stage.appendChild(card);
        // A: the members leave from under the first card; on their own colours (translucent) they showed through it.
        // The active card too: when the turn opens the group, the first member is the new active card, and on its
        // translucent colours the members under it showed through (animations study, 18/11).
        const baseColor = getComputedStyle(card).backgroundColor;
        movingRecords.push({ card, offset, baseTransform: snapshot.baseTransform, originalStyle, baseColor, index: movingRecords.length, count: rendered.length });
      }
      const oldLead = oldGroup[0];
      swapVisual = oldLead.card;
      swapVisual.removeAttribute("id");
      setAbsoluteCard(swapVisual, oldLead.snapshot, oldLead.snapshot, stageWidth, stageHeight);
      swapVisual.style.left = compact ? "0" : `${(stageWidth - oldLead.snapshot.width) / 2}px`;
      swapVisual.style.top = compact ? `${(stageHeight - oldLead.snapshot.height) / 2}px` : "0";
      swapVisual.style.zIndex = "1001";
      // The opaque base here too: fading out over the first member's frame on its translucent colour, the gradient
      // showed twice for a moment (a colour bump at the start, 18/11).
      swapVisual.style.backgroundColor = GROUP_STAGE_OPAQUE_BASE;
      stage.appendChild(swapVisual);
      finalCards = rendered.map(({ card }) => card);
    }

    const maxStaggerSteps = Math.max(
      0,
      movingRecords.length - (type === "expand" ? 2 : 1)
    );
    const transitionDuration = GROUP_LAYOUT_ANIMATION_MS + Math.min(
      maxStaggerSteps * GROUP_LAYOUT_STAGGER_MS,
      GROUP_LAYOUT_MAX_STAGGER_MS
    );
    stages.push({
      key,
      type,
      // The deck's step (groupDeckShadow): the members pile into its edges, not under the first card.
      deckStep: deckRoom / 2,
      stage,
      initialSize,
      finalSize,
      stageWidth,
      stageHeight,
      movingRecords,
      finalCards,
      finalLead,
      finalLeadStyle,
      finalLeadOpacity: finalLead?.style.opacity || "1",
      finalLeadColor,
      swapVisual,
      transitionDuration,
    });
  }

  trackWrap.scrollLeft = Math.min(scrollLeftBefore, Math.max(0, trackWrap.scrollWidth - trackWrap.clientWidth));
  trackWrap.scrollTop = Math.min(scrollTopBefore, Math.max(0, trackWrap.scrollHeight - trackWrap.clientHeight));
  // The cards moved onto the stages restarted their halo's pulse.
  __syncActiveTurnHalos(track);

  const animations = [];
  const play = (element, frames, options) => {
    const animation = element.animate?.(frames, options);
    if (animation) animations.push(animation);
    return animation;
  };
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    for (const animation of animations) animation.cancel?.();
    for (const record of stages) {
      if (record.type === "collapse") {
        if (!record.finalLead) continue;
        if (record.finalLeadStyle === null) record.finalLead.removeAttribute("style");
        else record.finalLead.setAttribute("style", record.finalLeadStyle);
        if (record.stage.isConnected) record.stage.replaceWith(record.finalLead);
      } else {
        for (const moving of record.movingRecords) {
          if (moving.originalStyle === null) moving.card.removeAttribute("style");
          else moving.card.setAttribute("style", moving.originalStyle);
        }
        if (record.stage.isConnected) record.stage.replaceWith(...record.finalCards);
      }
      // The styles put back were taken before the turn changed: the selection's glow too, which the Focus token had
      // moved during the transition (the new active card lost its glow at the end, the group's card got back the one
      // of the member that had the turn). The selection of now, as the cards showed it on the stage.
      for (const card of record.finalCards) {
        if (card?.dataset?.trackerCard === "1") __applyTrackerSelectionState(card);
      }
    }
    __syncActiveTurnHalos(track);
    for (const promoted of promotedCards) {
      promoted.card.style.willChange = promoted.willChange;
      promoted.card.style.backfaceVisibility = promoted.backfaceVisibility;
    }
    const pendingNodes = __pendingGroupLayoutNodes;
    __pendingGroupLayoutNodes = null;
    if (pendingNodes && !__reconcileTrackCardsById(pendingNodes)) {
      track.replaceChildren(...pendingNodes);
    }
    if (__finishGroupLayoutTransition === finish) __finishGroupLayoutTransition = null;
    if (__activeGroupLayoutSignature === nextSignature) __activeGroupLayoutSignature = null;
    __initiativeDiag("animation:group-finished", {
      layout: compact ? "compact" : "classic",
      coalesced: !!pendingNodes,
    });
    const afterTransition = __afterGroupLayoutTransition;
    __afterGroupLayoutTransition = null;
    if (afterTransition) requestAnimationFrame(() => afterTransition());
  };
  __finishGroupLayoutTransition = finish;
  __activeGroupLayoutSignature = nextSignature;

  requestAnimationFrame(() => {
    if (finished) return;
    // Lot U13: the cards rebuilt for this render get their chip rows measured before this frame
    // (initiativeChipOverflow.js); until then they were shorter, and the scroll position restored above was cut to
    // that height, so the expanded list jumped (~90px) as the transition began. Restore it again at the real height.
    trackWrap.scrollLeft = Math.min(scrollLeftBefore, Math.max(0, trackWrap.scrollWidth - trackWrap.clientWidth));
    trackWrap.scrollTop = Math.min(scrollTopBefore, Math.max(0, trackWrap.scrollHeight - trackWrap.clientHeight));
    for (const record of stages) {
      const compactFrames = [
        { flexBasis: `${record.initialSize}px`, width: `${record.initialSize}px`, minWidth: `${record.initialSize}px` },
        { flexBasis: `${record.finalSize}px`, width: `${record.finalSize}px`, minWidth: `${record.finalSize}px` },
      ];
      const classicFrames = [
        { flexBasis: `${record.initialSize}px`, height: `${record.initialSize}px`, minHeight: `${record.initialSize}px` },
        { flexBasis: `${record.finalSize}px`, height: `${record.finalSize}px`, minHeight: `${record.finalSize}px` },
      ];
      play(record.stage, compact ? compactFrames : classicFrames, {
        duration: record.transitionDuration,
        easing: GROUP_LAYOUT_EASING,
        fill: "forwards",
      });

      for (const moving of record.movingRecords) {
        if (record.type === "collapse") {
          const reverseDelay = Math.min(
            Math.max(0, moving.count - 1 - moving.index) * GROUP_LAYOUT_STAGGER_MS,
            GROUP_LAYOUT_MAX_STAGGER_MS
          );
          // C: the frames themselves run backwards (not direction "reverse", which also reverses the easing), so the
          // closing starts at once as the opening does. Each member lands on its edge of the deck (the first one
          // step down and right, the others two steps), where the group's card draws that edge as it fades in.
          play(moving.card, __groupDeckStackFrames(moving.offset, record.deckStep * Math.min(moving.index + 1, 2), moving.baseTransform)
            .reverse(), {
            duration: GROUP_LAYOUT_ANIMATION_MS,
            delay: reverseDelay,
            easing: GROUP_LAYOUT_EASING,
            fill: "both",
          });
        } else if (moving.offset > 0) {
          // The members leave from the deck's edges, where the group's card drew them.
          play(moving.card, __groupDeckStackFrames(moving.offset, record.deckStep * Math.min(moving.index, 2), moving.baseTransform), {
            duration: GROUP_LAYOUT_ANIMATION_MS,
            delay: Math.min(Math.max(0, moving.index - 1) * GROUP_LAYOUT_STAGGER_MS, GROUP_LAYOUT_MAX_STAGGER_MS),
            easing: GROUP_LAYOUT_EASING,
            fill: "backwards",
          });
        }
      }

      // The member that had the turn, when the turn closes the group, leaves the active look as a card that loses the
      // turn out of a group does (lot M1, the same timing): it went into the deck large and bright until it vanished.
      if (record.type === "collapse") {
        for (const card of [record.swapVisual, ...record.movingRecords.map((moving) => moving.card)]) {
          if (card?.dataset?.active !== "1") continue;
          const style = getComputedStyle(card);
          const from = style.scale && style.scale !== "none" ? style.scale : "1";
          play(card, [
            { scale: from, filter: style.filter || "none" },
            { scale: "1", filter: "none" },
          ], { duration: ZOOM_CFG.dur, easing: ZOOM_CFG.ease, fill: "forwards" });
          for (const halo of card.querySelectorAll('[data-active-turn-halo="1"]')) {
            play(halo, [{ opacity: 0 }], { duration: ZOOM_CFG.dur, easing: ZOOM_CFG.ease, fill: "forwards" });
          }
        }
      }

      // What differs between the group's card and its first member (names, hit points and their bar, chips, the small
      // buttons): every leaf element but the portrait, the initiative, the frame's full-size layers and the active halo,
      // which are the same in both and stay still (fading them too, the card went blank for a moment).
      // Whole blocks (the name's row, the hit points' row and bar, the buttons), not their leaves, or the buttons' empty
      // circles and the bar's track stayed: a block holding the portrait or the initiative is entered, the others fade.
      const STILL = '[data-badge="init"], [title*="niziativa"], [data-active-turn-halo="1"]';
      const contentOf = (card) => {
        const cardWidth = card.getBoundingClientRect().width;
        const isPortrait = (element) => element.tagName === "IMG" && element.getBoundingClientRect().width >= 40;
        const holdsStill = (element) => element.matches(STILL) || isPortrait(element)
          || !!element.querySelector(STILL)
          || Array.from(element.querySelectorAll("img")).some(isPortrait);
        const blocks = [];
        const walk = (parent) => {
          for (const child of parent.children) {
            if (child.matches(STILL) || isPortrait(child)) continue;
            const rect = child.getBoundingClientRect();
            if (!rect.width || !rect.height) continue;
            // The frame's layers span the whole card; the compact rows (name, hit points) span 87% of it.
            if (holdsStill(child) || rect.width > cardWidth * 0.97) {
              walk(child);
              continue;
            }
            blocks.push(child);
          }
        };
        walk(card);
        return blocks;
      };
      if (record.type === "expand") {
        // A: an opaque base under every card on the stage, back to the card's own colour as the movement ends.
        for (const moving of record.movingRecords) {
          if (!moving.baseColor) continue;
          play(moving.card, [
            { backgroundColor: GROUP_STAGE_OPAQUE_BASE },
            { backgroundColor: GROUP_STAGE_OPAQUE_BASE, offset: 0.8 },
            { backgroundColor: moving.baseColor },
          ], { duration: record.transitionDuration, easing: "linear", fill: "both" });
        }
        // B: the group's card fades out over the first member's frame, whose content then fades in: one text at a time.
        play(record.swapVisual, [{ opacity: 1 }, { opacity: 0 }], {
          duration: GROUP_CARD_SWAP_HALF_MS,
          easing: GROUP_CARD_SWAP_EASING,
          fill: "forwards",
        });
        const firstMember = record.finalCards[0];
        for (const part of firstMember ? contentOf(firstMember) : []) {
          play(part, [{ opacity: 0 }, { opacity: 1 }], {
            duration: GROUP_CARD_SWAP_HALF_MS,
            delay: GROUP_CARD_SWAP_HALF_MS,
            easing: GROUP_CARD_SWAP_EASING,
            fill: "backwards",
          });
        }
      } else {
        const fadeDelay = record.transitionDuration - GROUP_CARD_SWAP_FADE_MS;
        // B: the first member's text goes first, then the group's card comes in over the same frame as the member's
        // card leaves, in the second half.
        for (const part of contentOf(record.swapVisual)) {
          play(part, [{ opacity: 1 }, { opacity: 0 }], {
            duration: GROUP_CARD_SWAP_HALF_MS,
            delay: fadeDelay,
            easing: GROUP_CARD_SWAP_EASING,
            fill: "forwards",
          });
        }
        // The member's card stays whole under the group's card until that one is in: both on the opaque base, the
        // group's card covers it (it used to leave in a 60ms fade over a translucent card, a colour step). Then, with
        // nothing left under it, the group's card goes from the opaque base back to its own colour over the panel in the
        // 60ms before the stage goes (finish, +80ms): the base is near the panel's colour, never exactly (18/11).
        play(record.swapVisual, [{ opacity: 0 }], {
          duration: 1,
          delay: fadeDelay + GROUP_CARD_SWAP_FADE_MS,
          fill: "forwards",
        });
        if (record.finalLeadColor) {
          play(record.finalLead, [
            { backgroundColor: GROUP_STAGE_OPAQUE_BASE },
            { backgroundColor: record.finalLeadColor },
          ], {
            duration: 60,
            delay: fadeDelay + GROUP_CARD_SWAP_FADE_MS,
            easing: "linear",
            fill: "forwards",
          });
        }
        // Lot U13: the members fade out with the old lead while the group's card fades in, so their names never
        // show through it (they used to finish under it, readable until the end).
        // On the deck's edges, they leave while the group's card draws those edges: the same half, crossfaded.
        for (const moving of record.movingRecords) {
          play(moving.card, [{ opacity: 0 }], {
            duration: GROUP_CARD_SWAP_HALF_MS,
            delay: fadeDelay + GROUP_CARD_SWAP_HALF_MS,
            easing: GROUP_CARD_SWAP_EASING,
            fill: "forwards",
          });
        }
        record.finalLead.style.visibility = "";
        play(record.finalLead, [
          { opacity: 0 },
          { opacity: Number.parseFloat(record.finalLeadOpacity) || 1 },
        ], {
          duration: GROUP_CARD_SWAP_HALF_MS,
          delay: fadeDelay + GROUP_CARD_SWAP_HALF_MS,
          easing: GROUP_CARD_SWAP_EASING,
          fill: "backwards",
        });
      }
    }

    const totalDuration = stages.reduce(
      (maximum, record) => Math.max(maximum, record.transitionDuration),
      GROUP_LAYOUT_ANIMATION_MS
    );
    const initialStageSizes = stages.map((record) => record.initialSize);
    const finalStageSizes = stages.map((record) => record.finalSize);
    // The frame right after the stage is built is a long one (20–35ms on the bench, laying out the rebuilt cards).
    // With a movement that starts at once (C) that frame became a visible step: the animations wait in their first
    // frame, held at the start, and run from the next one.
    for (const animation of animations) animation.pause?.();
    requestAnimationFrame(() => {
      if (finished) return;
      for (const animation of animations) animation.play?.();
      onGroupTransitionStart?.({
        duration: totalDuration,
        measureProgress: () => compactTrackerGroupProgress(
          initialStageSizes,
          finalStageSizes,
          stages.map((record) => {
            const rect = record.stage.getBoundingClientRect();
            return compactTrackerStageSize(
              compact ? rect.width : rect.height,
              record.finalSize,
              record.stage.isConnected,
            );
          }),
        ),
      });
      __revealExpandingGroup(stages, compact, () => finished);
      window.setTimeout(finish, totalDuration + 80);
    });
  });
  return true;
}

// Lot U13 of the system UX audit: a group opening at the end of the list (the bottom of the expanded column, the right
// of the compact strip at its widest) grew out of sight. Now, frame by frame, the list scrolls just enough to keep the
// growing edge of the group in view (none while the compact popover widens with it), and never so far that the group's
// active card would leave the list.
function __revealExpandingGroup(stages, compact, isFinished) {
  const record = stages.find((candidate) => candidate.type === "expand"
    && candidate.finalCards.some((card) => card.dataset.active === "1"));
  if (!record || record.finalSize <= record.initialSize) return;
  const activeCard = record.finalCards.find((card) => card.dataset.active === "1");
  const activeOffset = Number.parseFloat(compact ? activeCard.style.left : activeCard.style.top) || 0;
  const margin = 8;
  const step = () => {
    if (isFinished() || !record.stage.isConnected) return;
    const wrapRect = trackWrap.getBoundingClientRect();
    const stageRect = record.stage.getBoundingClientRect();
    const stageStart = compact ? stageRect.left : stageRect.top;
    const size = compact ? stageRect.width : stageRect.height;
    const overflow = Math.min(
      stageStart + size + margin - (compact ? wrapRect.right : wrapRect.bottom),
      stageStart + activeOffset - margin - (compact ? wrapRect.left : wrapRect.top),
    );
    if (overflow > 0.5) {
      if (compact) trackWrap.scrollLeft += overflow;
      else trackWrap.scrollTop += overflow;
    }
    if (size < record.finalSize - 0.5) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function __replaceTrackCardsAnimated(nodes, options) {
  return __replaceTrackCardsMagnetic(nodes, options);
}

let __expandedCompactEffectsId = null;

const COMPACT_EFFECTS_POPOVER_ID = `${ID}/compact-effects-popover`;

async function __closeCompactEffectsPopover() {
  __expandedCompactEffectsId = null;
  await OBR.popover.close(COMPACT_EFFECTS_POPOVER_ID).catch(() => {});
}

function __compactTrackerFrameOrigin(trackerAnchor) {
  try {
    const frameRect = window.frameElement?.getBoundingClientRect?.();
    if (frameRect && Number.isFinite(frameRect.left) && Number.isFinite(frameRect.top)) {
      return { left: frameRect.left, top: frameRect.top };
    }
  } catch {}

  const frameWidth = Number(document.documentElement?.clientWidth) || window.innerWidth;
  const frameHeight = Number(document.documentElement?.clientHeight) || window.innerHeight;
  return {
    left: trackerAnchor.left - frameWidth / 2,
    top: trackerAnchor.top - frameHeight,
  };
}

async function __toggleCompactEffectsPopover(card, effectAnchor, entryId, effects, minEffects = 2) {
  // The effects open in a drawer beside the card (appendCompactEffectsDrawer), drawn by the render, one card at a
  // time; no more popover under the bar (closed here in case an earlier version left it open). effects: the drawer's
  // own list (compactStatusLayout, lots L2 and L3), which opens with one effect (minEffects 1); the default 2 is the
  // older rule, on the card's whole list.
  if (!effects?.length || effects.length < minEffects) return false;
  __expandedCompactEffectsId = __expandedCompactEffectsId === entryId ? null : entryId;
  await OBR.popover.close(COMPACT_EFFECTS_POPOVER_ID).catch(() => {});
  await renderAll("compact-effects-drawer");
  const opened = __expandedCompactEffectsId === entryId;
  if (opened) {
    const drawer = track.querySelector(`[data-item-id="${entryId}"] [data-compact-effects-drawer="1"]`);
    drawer?.scrollIntoView?.({ block: "nearest", inline: "nearest", behavior: smoothScrollBehavior() });
  }
  return opened;
}

function renderCompactTrack(
  entries,
  state,
  {
    animateActive = false,
    itemIds = null,
    boardTokenCompanionMap = null,
    showEffectSummaryParts = true,
  } = {},
) {
  const order = Array.isArray(state?.order) ? state.order : [];
  const activeIndex = Math.max(0, Math.min(order.length - 1, Number(state?.current) || 0));
  const activeId = order[activeIndex] || null;
  const activeChanged = !!activeId && activeId !== __lastRenderedActiveId;
  const visibleEntries = compactEntriesForRender(entries, state);
  // Ties over every visible card, also when only some cards are rebuilt.
  const tieInitiatives = realTieInitiatives(visibleEntries, __isVirtualTrackerId, { lairInitiative: LAIR_INITIATIVE });
  const incrementalItemIds = Array.isArray(itemIds) && itemIds.length
    ? new Set(itemIds)
    : null;
  const entriesToRender = incrementalItemIds
    ? visibleEntries.filter((entry) => __entryMatchesTrackerItemIds(entry, incrementalItemIds))
    : visibleEntries;
  const companionsByCasterId = boardTokenCompanionMap
    || spellBoardTokenCompanionsByCasterId(__spellBoardTokenItems);

  track.style.justifyContent = "safe center";
  const nodes = entriesToRender.map((entry) => {
    const virtual = isLairId(entry.id) || isEpicActionId(entry.id);
    const {
      members,
      active,
      boss,
      attitude,
      portraitSize,
      canSeeHP,
      hp,
      hpMax,
      showHP,
      safeHP,
      hpPercent,
      knockedOut,
      dead,
      deathSaves,
      effectMembers,
    } = deriveCompactCardPresentation(entry, activeId, { isGM: IS_GM, virtual });
    const faction = factionColors(attitude);
    const conditionInstances = effectMembers.flatMap((member) =>
      getEffectiveConditionInstances((IS_GM ? member.conditions : publicConditions(member.conditions)) || {})
    );
    const spells = effectMembers.flatMap((member) =>
      Array.isArray(member.spells) ? member.spells : []
    );
    const concentrating = effectMembers.some((member) => member.isConcentrating);
    const compactEffects = __compactEffectItems(conditionInstances, spells, concentrating, {
      formatConditionName,
      formatConditionInstance,
      spellKey: __spellKey,
      concentrationSpellKey: entry.concSpellKey,
      showEffectSummaryParts,
      // Lot L3 of the tracker UI study: the conditions shown as their emoji alone, in a square of their pill's colour.
      conditionEmoji: conditionIconEmoji,
      conditionAccent: conditionAccentColor,
    });
    const legendary = members.find((member) => Number(member.legendary?.max) > 0)?.legendary;
    const legendaryResistances = members.find(
      (member) => Number(member.legendaryResistances?.max) > 0
    )?.legendaryResistances;
    // Lots L2 and L3 of the tracker UI study (compactStatusLayout): the conditions as their emoji, the first other
    // effect as a label when it keeps four letters beside them and the legendary pips, "+N" for the rest; the drawer
    // lists them.
    const statusLayout = compactStatusLayout(compactEffects, {
      legendaryMax: legendary?.max,
      resistanceMax: legendaryResistances?.max,
      pipSize: LEG_PIPS_CFG.size,
    });
    // A row of conditions opens the drawer even when nothing is left out: the drawer has the names.
    const hasExpandableEffects = statusLayout.hiddenCount > 0 || statusLayout.icons.length > 0;

    const dragAllowed = !(virtual || entry.isEpic);
    const card = buildCompactCardShell(entry, {
      active,
      boss,
      virtual,
      faction,
      rgba,
      canSeeHP,
      showHP,
      knockedOut,
      dead,
      hasExpandableEffects,
      groupKey: entry.__groupKey || __groupKey(entry),
      selectionItemIds: __selectionIdsForEntry(entry),
      dragAllowed,
      zoomScale: ZOOM_CFG.scale,
    });
    // Lot L4: what syncTrackerHPNow draws when the HP fall to 0 between renders (KO or the skull), and the condition
    // Morto, which keeps the skull whatever the HP.
    card.dataset.vitalAtZero = entry.vitalStateAtZero || "down";
    card.dataset.deadByCondition = entry.deadByCondition ? "1" : "0";

    card.addEventListener("click", (event) => {
      if (event.target.closest("button, [role='button']")) return;
      event.stopPropagation();
      void __selectTrackerEntry(entry, event);
    });
    __bindInitiativeCardContextMenu(card, entry);

    const { portrait, bossFrame } = buildCompactCardPortrait(entry, {
      active,
      boss,
      portraitSize,
      faction,
      rgba,
      bossFrameSrc: BOSS_PORTRAIT_FRAME_SRC,
      bossFrameScale: BOSS_PORTRAIT_FRAME_SCALE_COMPACT,
      bossFrameMask: BOSS_PORTRAIT_FRAME_MASK,
      isGM: IS_GM,
    });
    if (bossFrame) card.appendChild(bossFrame);

    const {
      initiativeBadge,
      statusBadge,
      activeMarker,
    } = buildCompactCardIndicators(entry, {
      active,
      isLair: isLairId(entry.id),
      faction,
      rgba,
    });
    card.appendChild(initiativeBadge);
    // Initiative in one click (lot 6.5): the classic card's editor and save path, for the GM, on the cards whose
    // initiative can change (not Lair turns, Epic Actions or an Epic Boss, whose editor refuses them anyway).
    if (IS_GM && !virtual && !entry.isEpic && !isLairId(entry.id) && !isEpicActionId(entry.id)) {
      markCompactInitiativeBadgeEditable(initiativeBadge, entry);
      bindInitiativeEditorForEntry(initiativeBadge, entry);
    }
    if (statusBadge) card.appendChild(statusBadge);
    if (activeMarker) card.appendChild(activeMarker);
    const sheetButton = buildCompactSheetButton(entry, {
      onOpen: () => void openInitiativeCardPopup(entry),
      isGM: IS_GM,
    });
    if (sheetButton) card.appendChild(sheetButton);

    const {
      hpText,
      hpTrack,
      hpFill,
      knockedOutBadge,
    } = buildCompactCardHP(entry, {
      showHP,
      safeHP,
      hpMax,
      hpPercent,
      knockedOut,
      dead,
      hpColorByPct,
      portraitSize,
    });
    // syncTrackerHPNow places a KO that appears between renders from it.
    card.dataset.portraitSize = String(portraitSize);
    if (knockedOutBadge) card.appendChild(knockedOutBadge);
    // Lot L4: a PC's death saves where its empty bar was; concentration as a C on the portrait, where a KO would sit.
    const deathSavePips = deathSaves ? buildDeathSavePips(deathSaves, { size: 7 }) : null;
    if (deathSavePips) deathSavePips.style.marginTop = "1px";
    if (concentrating && !knockedOut) {
      card.appendChild(buildCompactConcentrationBadge(portraitSize, {
        title: entry.concSpellName ? `Concentrazione: ${entry.concSpellName}` : "Concentrazione",
      }));
    }
    // HP in one click (lot 6.4): the classic card's inline editor and save path, for the same cards as the classic
    // (GM; not collapsed groups, Lair turns or Epic Actions). The compact card has no ± button.
    if (
      IS_GM && showHP && !virtual && !entry.__groupCollapsed
      && !isLairId(entry.id) && !isEpicActionId(entry.id)
      && (entry.hpDisclosure?.mode || "exact") === "exact"
    ) {
      markCompactHPTextEditable(hpText, entry.id);
      bindHPEditorForEntry(hpText, hpFill, () => {}, entry, { formatHP: compactHPTextHTML });
    }

    const name = buildCompactCardName(entry, { active, boss });
    const virtualTurnLabel = virtual
      ? buildCompactVirtualTurnLabel(entry, { isLair: isLairId(entry.id), faction, rgba })
      : null;
    if (IS_GM && !virtual && !entry.__groupCollapsed) {
      enableCompactCardRename({
        card,
        name,
        getOriginalName: () => entry.name,
        borderColor: faction.border,
        dragAllowed,
        saveName: async (nextName) => {
          await OBR.scene.items.updateItems([entry.id], (items) => {
            const item = items[0];
            __setSceneTokenDisplayName(item, nextName);
          });
          entry.name = nextName;
        },
        onError: (error) => {
          console.warn("[initiative] compact rename token:", error?.message || error);
        },
      });
    }

    const effectsPopoverOpen = __expandedCompactEffectsId === entry.id;
    const {
      status,
      previewPill,
      moreEffectsButton,
      iconStrip,
    } = buildCompactCardStatus(compactEffects, {
      layout: statusLayout,
      hasExpandableEffects,
      effectsPopoverOpen,
      spellColor: __spellColor,
      onTerminateClassFeature: IS_GM
        ? (instance) => __terminateClassFeatureOnTrackerCard(entry.__paragonBaseId || entry.id, instance)
        : null,
      onSpellActions: IS_GM && !virtual
        ? (spell, event) => __openSpellPillActions(entry, spell, event)
        : null,
    });

    bindReferenceChips(status);

    const appendCompactLegendaryResource = (resource, kind, onSet, label) => {
      const pips = buildCompactLegendaryResourcePips(resource, {
        label,
        buildPips: () => kind === "resistance"
          ? mkLegendaryResistancePips(resource, onSet)
          : mkLegendaryPips(resource, onSet, entry.attitude || "enemy"),
      });
      if (pips) status.appendChild(pips);
    };
    appendCompactLegendaryResource(
      legendary,
      "action",
      async (nextCurrent) => {
        if (!IS_GM) return;
        try { await setLegendaryCurrent(entry.__paragonBaseId || entry.id, nextCurrent); } catch {}
      },
      "Azioni leggendarie",
    );
    appendCompactLegendaryResource(
      legendaryResistances,
      "resistance",
      async (nextCurrent) => {
        if (!IS_GM) return;
        try { await setLegendaryResistanceCurrent(entry.__paragonBaseId || entry.id, nextCurrent); } catch {}
      },
      "Resistenze leggendarie",
    );

    card.append(portrait, name, ...(virtualTurnLabel ? [virtualTurnLabel] : []), hpText, deathSavePips || hpTrack, status);
    __mountTrackerQuickActions(card, entry, { compact: true });
    // Reorder at equal initiative (lot 6.8): a grip shown on hover, on the cards of a real tie.
    if (showsTieReorderHandle(entry, tieInitiatives, { isGM: IS_GM, isVirtualId: __isVirtualTrackerId })) {
      card.appendChild(buildTieReorderHandle({ compact: true }));
    }
    // The other effects, when opened, in a drawer on the card's right (before the companions' tab).
    if (hasExpandableEffects && effectsPopoverOpen) {
      const effectsDrawer = appendCompactEffectsDrawer(card, statusLayout.drawer, {
        spellColor: __spellColor,
        onTerminateClassFeature: IS_GM
          ? (instance) => __terminateClassFeatureOnTrackerCard(entry.__paragonBaseId || entry.id, instance)
          : null,
        onSpellActions: IS_GM && !virtual
          ? (spell, event) => __openSpellPillActions(entry, spell, event)
          : null,
        // Lot U11 (UX-04): the drawer's × removes a condition or ends a spell, as the extended card's ×, on the
        // member that holds it.
        onRemoveEffect: IS_GM && !virtual
          ? async (effect) => {
            for (const member of effectMembers) {
              const memberId = member.__paragonBaseId || member.id;
              const instance = effect.instanceId
                ? getEffectiveConditionInstances(member.conditions || {})
                  .find((candidate) => String(candidate?.id || "") === effect.instanceId)
                : null;
              if (instance) {
                return __removeConditionOnTrackerCard(memberId, { name: instance.condition, instances: [instance] });
              }
              // A spell without an instance (older records) by its name, as the extended card ends it; the concentration on
              // a spell that is only on others by its own pill.
              const memberSpells = classicCardSpells({ ...member, __groupCollapsed: false });
              const spell = effect.kind === "concentration"
                ? memberSpells.find((candidate) => candidate.trackerConcentration)
                : effect.kind === "spell"
                  ? memberSpells.find((candidate) => effect.spellInstanceId
                    ? String(candidate?.instanceId || "") === effect.spellInstanceId
                    : __spellKey(candidate?.name) === effect.key)
                  : null;
              if (spell) return __terminateSpellOnTrackerCard(memberId, spell);
            }
          }
          : null,
      });
      if (effectsDrawer) bindReferenceChips(effectsDrawer);
    }
    // Linked tokens and summons in a tab on the card's right, opening sideways: the bar does not grow downwards.
    appendCompactCompanionDrawer(
      card,
      __trackerCompanionsForEntry(entry, companionsByCasterId),
      {
        faction,
        onLayoutChange: () => resizeCompactTrackerPopover(visibleEntries),
        onBindHP: IS_GM ? bindSpellBoardTokenCompanionHPEditor : null,
        onSelect: __selectSpellBoardTokenCompanion,
        onOpenCard: __openSpellBoardTokenCompanionCard,
        onOpenActions: IS_GM ? __openSpellBoardTokenCompanionActions : null,
        selectedIds: __selectedSceneItemIds,
      },
    );
    // A concentration label opens its spell's reference instead; beside the conditions, their row and "+N" still open
    // the drawer (lot L3). The drawer opens with what compactStatusLayout puts in it, one effect being enough (lot L2).
    const referencePreview = !!previewPill?.dataset.referenceEntry;
    if (hasExpandableEffects && (!referencePreview || iconStrip)) {
      bindCompactEffectsToggle({
        previewPill: referencePreview ? null : previewPill,
        moreEffectsButton,
        iconStrip,
        effectsCount: compactEffects.length,
        hiddenCount: statusLayout.hiddenCount,
        requestToggle: () => __toggleCompactEffectsPopover(
          card,
          previewPill || iconStrip || moreEffectsButton,
          entry.id,
          statusLayout.drawer,
          1,
        ),
      });
    }
    if (active) card.dataset.active = "1";
    __applyTrackerSelectionState(card);
    card.__entrySignature = __trackerEntryListenerSignature(entry);
    return card;
  });

  if (incrementalItemIds) {
    if (!__replaceTrackCardsIncremental(nodes)) return false;
    resizeCompactTrackerPopover(visibleEntries);
    updateActiveCardMovementIndicator();
    __lastRenderedActiveId = activeId;
    return true;
  }

  const previousActive = animateActive && activeChanged ? __capturePreviousActiveCard() : null;
  const groupResizeScheduled = __replaceTrackCardsAnimated(nodes, {
    onGroupTransitionStart: ({ measureProgress, duration }) => {
      resizeCompactTrackerPopover(visibleEntries, {
        syncProgress: measureProgress,
        duration,
      });
    },
  });
  __fadeOutPreviousActiveCard(previousActive);
  __animateActiveCardEntrance(animateActive && activeChanged, activeId);
  if (__expandedCompactEffectsId && !nodes.some((node) =>
    node.dataset.itemId === __expandedCompactEffectsId && node.dataset.hasEffectOverflow === "1"
  )) {
    void __closeCompactEffectsPopover();
  }
  if (!groupResizeScheduled) resizeCompactTrackerPopover(visibleEntries);
  updateActiveCardMovementIndicator();
  if (__scrollActiveOnNextRender || activeChanged) {
    __scrollActiveOnNextRender = false;
    __runAfterGroupLayoutTransition(() => {
      __scrollTrackerCardIntoView(track.querySelector('[data-active="1"]'));
    });
  }
  __lastRenderedActiveId = activeId;
  return true;
}

function buildClassicTrackerCardForRender(entry, state, nextId) {
  return buildClassicTrackerCard(entry, {
    state,
    showEffectSummaryParts: __showEffectSummaryParts,
    nextId,
    boardTokenItems: __spellBoardTokenItems,
    isGM: IS_GM,
    constants: {
      BADGE_RIGHT,
      BADGE_SIZE,
      BOSS_PORTRAIT_FRAME_SCALE,
      BOSS_PORTRAIT_FRAME_SRC,
      CHIP_GAP_PX,
      CONDITIONS,
      DEFAULT_LEGENDARY_RESISTANCES,
      EPIC_TAG_CFG,
      LEG_BOSS_CFG,
      LEG_PIPS_CFG,
      LEG_RESOURCE_CFG,
      PAR_CTRL_CFG,
      ZOOM_CFG,
    },
    operations: {
      __applyTrackerSelectionState,
      __bindSpellBoardTokenHPEditor: bindSpellBoardTokenHPEditor,
      __bindInitiativeCardContextMenu,
      __buildConditionChipsSafe,
      __findSpellBoardToken: spellBoardTokenForSpell,
      __groupKey,
      __instaTransform,
      __removeConditionOnTrackerCard,
      __safeConditions,
      __selectTrackerEntry,
      __selectionIdsForEntry,
      __spellColor,
      __spellKey,
      __terminateClassFeatureOnTrackerCard,
      __terminateSpellOnTrackerCard,
      __openSpellPillActions,
      applyGroupHPMaxDeltaWithRenderLock,
      armDocClickIgnore,
      bindHPEditorForEntry,
      bindInitiativeEditorForEntry,
      bindReferenceChips,
      closeOpenEditors,
      factionColors,
      formatHPHTML,
      getEditingHPForId,
      isEpicActionId,
      isLairId,
      mountChipsWithOverflow,
      mountTrackerQuickActions: __mountTrackerQuickActions,
      openInitiativeCardPopup,
      parseRelativeHPDelta,
      reconcileStateWithItems,
      renderAll,
      rgba,
      saveClassicTrackerEntryName,
      setLegendaryCurrent,
      setLegendaryMax,
      setLegendaryResistanceCurrent,
      setLegendaryResistanceMax,
      setParagonActions,
      setSceneState,
      toggleReactionUsedOnTrackerCard: __toggleReactionUsedOnTrackerCard,
    },
  });
}

    function renderTrack(entries, state, opts = {}) {
    if (__suspendRenders) return;
    // Lot L16: a player's tracker draws no hidden token, and keeps the last visible active card during its turn.
    if (!IS_GM) {
      state = __playerTrackState(state, entries);
      entries = entries.filter((entry) => !__hiddenFromPlayers(entry));
    }
    const animateActive = !!opts.animateActive;
    const compactLayout = isCompactTrackerLayout();
    const projectionPolicy = runtimeOptionsService.get(selectTrackerProjectionPolicy);
    const showEffectSummaryParts = runtimeOptionsService.get(selectEffectSummaryPartsEnabled);
    const projectedEntries = projectTrackerEntries(entries, {
      role: IS_GM ? "GM" : "PLAYER",
      surface: compactLayout ? "trackerCompact" : "trackerClassic",
      hpPolicy: projectionPolicy.hp,
      effectsPolicy: projectionPolicy.effects,
      bossDetails: projectionPolicy.bossDetails,
      deathSaves: projectionPolicy.deathSaves,
    });
    if (compactLayout) {
      const boardTokenCompanionMap = spellBoardTokenCompanionsByCasterId(__spellBoardTokenItems);
      return renderCompactTrack(projectedEntries, state, {
        animateActive,
        itemIds: opts.itemIds,
        boardTokenCompanionMap,
        showEffectSummaryParts,
      });
    }
    entries = projectedEntries;
    const len = state.order.length;
    const activeIdx = state.current ?? 0;
    const currentActiveId = len ? state.order[activeIdx] : null;
    const nextId = len ? state.order[(activeIdx + 1) % len] : null;

    // ---- PRE-PROCESS: costruiamo una lista “entriesForRender” che rispetta i collapse
    const collapsed = state?.collapsed || {};
    const groups = __buildGroups(entries);

const emitted = new Set();
const entriesForRender = [];
for (const e of entries) {
  const k = __groupKey(e);
  const list = groups.get(k) || [e];

  if (list.length > 1 && collapsed[k]) {
    // gruppo collassato: emetti una sola card “lead”
    if (emitted.has(k)) continue;
    const lead = { 
      ...list[0],
      __groupKey: k,
      __groupMembers: list.slice(),
      __groupCollapsed: true,
      __groupBase: _parseIndexedName(e.name).base,
      __groupCount: list.length
    };
    entriesForRender.push(lead);
    emitted.add(k);
  } else {
    // gruppo espanso: segna la prima card per mostrare il chevron "▾"
    if (list.length > 1 && list[0].id === e.id) {
      e.__groupFirst = true;
      e.__groupKey = k;
      e.__groupBase = _parseIndexedName(e.name).base;
      e.__groupCount = list.length;
    }
    entriesForRender.push(e);
  }
}
    const incrementalItemIds = Array.isArray(opts.itemIds) && opts.itemIds.length
      ? new Set(opts.itemIds)
      : null;
    const renderEntries = incrementalItemIds
      ? entriesForRender.filter((entry) => __entryMatchesTrackerItemIds(entry, incrementalItemIds))
      : entriesForRender;
    const boardTokenCompanionMap = spellBoardTokenCompanionsByCasterId(__spellBoardTokenItems);
    // Ties over every card of the list, also when only some cards are rebuilt (lot 6.8).
    const tieInitiatives = realTieInitiatives(entriesForRender, __isVirtualTrackerId, { lairInitiative: LAIR_INITIATIVE });
    const nodes = renderEntries.map((entry) => {
      const card = buildClassicTrackerCardForRender(entry, state, nextId);
      if (showsTieReorderHandle(entry, tieInitiatives, { isGM: IS_GM, isVirtualId: __isVirtualTrackerId })) {
        card.appendChild(buildTieReorderHandle({ compact: false }));
      }
      appendSpellBoardTokenCompanions(
        card,
        __trackerCompanionsForEntry(entry, boardTokenCompanionMap),
        {
          faction: factionColors(entry.attitude),
          onBindHP: IS_GM ? bindSpellBoardTokenCompanionHPEditor : null,
          onSelect: __selectSpellBoardTokenCompanion,
          onOpenCard: __openSpellBoardTokenCompanionCard,
          onOpenActions: IS_GM ? __openSpellBoardTokenCompanionActions : null,
          selectedIds: __selectedSceneItemIds,
        },
      );
      card.__entrySignature = __trackerEntryListenerSignature(entry);
      return card;
    });

    if (incrementalItemIds) {
      if (!__replaceTrackCardsIncremental(nodes)) return false;
      updateActiveCardMovementIndicator(latestMovementSnapshot);
      __lastRenderedActiveId = currentActiveId;
      return true;
    }

    const previousActive = animateActive && currentActiveId !== __lastRenderedActiveId ? __capturePreviousActiveCard() : null;
    __replaceTrackCardsAnimated(nodes);
    __fadeOutPreviousActiveCard(previousActive);
    __animateActiveCardEntrance(animateActive, currentActiveId);
    updateActiveCardMovementIndicator(latestMovementSnapshot);

  if (__scrollActiveOnNextRender) {
    __scrollActiveOnNextRender = false;
    __runAfterGroupLayoutTransition(() => {
      __scrollTrackerCardIntoView(track.querySelector('[data-active="1"]'));
    });
  }

  __lastRenderedActiveId = currentActiveId;
  return true;
}

async function ensureState(sceneEpoch = currentSceneEpoch()) {
  if (!__isCurrentSceneOperation(sceneEpoch, "ensure-state")) return false;
  const state = await getSceneState();
  if (!__isCurrentSceneOperation(sceneEpoch, "ensure-state")) return false;
  if (state) return false;
  const sorted = sortByInitiative(await getEntriesWithLair(null), null);
  if (!__isCurrentSceneOperation(sceneEpoch, "ensure-state")) return false;
  return setSceneState({
    order: [...new Set(sorted.map(e => e.id))],
    current: 0,
    round: 1,
    seededGroups: {},
    collapsed: {},
    ui: {
      ...(IS_GM ? {
        autoFocus: runtimeOptionsService.get(selectFollowActiveTurn),
      } : {}),
    activeBadge: { x: 0.12, y: 0.60 },
    tagsDock:    { x: 0.72, y: 0.50 }
    }
  }, sceneEpoch, {
    kind: "ensure-state",
    ownedFields: ["order", "current", "round", "seededGroups", "collapsed", "ui"],
  });
}

async function ensureSharedAutoFocusPreference(sceneEpoch = currentSceneEpoch()) {
  if (!IS_GM || !__isCurrentSceneOperation(sceneEpoch, "follow-state")) return false;
  const state = await getSceneState();
  if (!__isCurrentSceneOperation(sceneEpoch, "follow-state")) return false;
  if (state?.ui && Object.hasOwn(state.ui, "autoFocus")) return false;
  const enabled = runtimeOptionsService.get(selectFollowActiveTurn);
  await setSceneState((previous) => {
    if (previous?.ui && Object.hasOwn(previous.ui, "autoFocus")) return previous;
    return {
      ...(previous || {}),
      ui: { ...(previous?.ui || {}), autoFocus: enabled },
    };
  }, sceneEpoch);
  return __isCurrentSceneOperation(sceneEpoch, "follow-state");
}

  function arraysEqual(a, b) {
    if (a === b) return true;
    if (!a || !b || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;

  }
async function reconcileStateWithItems(sceneEpoch = currentSceneEpoch()) {
  if (!__isCurrentSceneOperation(sceneEpoch, "reconcile-state")) return false;
  const preludeComplete = await runSceneEpochSteps({
    sceneEpoch,
    isCurrent: (epoch) => __isCurrentSceneOperation(epoch, "reconcile-state"),
    steps: [
      (epoch) => __gcSeededGroups(epoch),
      (epoch) => __backfillInitiativeForSeededGroups(epoch),
    ],
  });
  if (!preludeComplete) return false;
  const state   = await getSceneState();
  if (!__isCurrentSceneOperation(sceneEpoch, "reconcile-state")) return false;
  const entries = await getEntriesWithLair(state);
  if (!__isCurrentSceneOperation(sceneEpoch, "reconcile-state")) return false;

  if (!entries || entries.length === 0) {
    await resetTrackerState(sceneEpoch);
    return __isCurrentSceneOperation(sceneEpoch, "reconcile-state");
  }

  const expanded = expandParagonEntries(entries, state);
  const sorted   = sortByInitiative(expanded, state);

  let newOrder = [...new Set(sorted.map(e => e.id))];

  const byId = new Map(sorted.map(e => [e.id, e]));
  const epicBosses = sorted.filter(e => !!e.isEpic);
  if (epicBosses.length > 0) {
  const injected = [];
  for (let i = 0; i < newOrder.length; i++) {
    const id = newOrder[i];
    injected.push(id);

    const ent = byId.get(id);
    if (!ent) continue;
    if (String(ent.attitude || "") !== "pc") continue;

    for (const boss of epicBosses) {
      const vId = `${EPIC_ACT_PREFIX}::${boss.id}::after::${id}`;
      injected.push(vId);
    }
  }
  newOrder = injected;
}

  // The creature in turn keeps it; one that left the order hands it to the next one (decision D3).
  const { current: newCurrent, round } = currentAfterOrderChange(
    state?.order,
    state?.current,
    newOrder,
    state?.round,
  );

  if (state &&
      state.current === newCurrent &&
      Math.max(1, state.round || 1) === round &&
      state.order &&
      state.order.length === newOrder.length &&
      state.order.every((id, i) => id === newOrder[i])) {
    return false;
  }

  await setSceneState({ order: newOrder, current: newCurrent, round }, sceneEpoch, {
    kind: "reconcile-order",
    ownedFields: ["order", "current", "round"],
  });
  return __isCurrentSceneOperation(sceneEpoch, "reconcile-state");
}

// --- DnD helper: sposta sourceId prima/dopo targetId ma SOLO fra pari iniziativa
async function _reorderWithinSameInitiative(sourceId, targetId, placeBefore, sceneEpoch = currentSceneEpoch()) {
  if (!__isCurrentSceneOperation(sceneEpoch, "reorder-same-init")) return;
  const [st, baseEntries] = await Promise.all([getSceneState(), readEntries()]);
  // A Paragon's extra turns (`boss::p1`) are cards of their own, with a handle: the reorder knows them.
  const entries = expandParagonEntries(baseEntries, st);
  if (!__isCurrentSceneOperation(sceneEpoch, "reorder-same-init")) return;
  const next = reorderWithinSameInitiativeState(
    st,
    entries,
    sourceId,
    targetId,
    placeBefore,
    { lairInitiative: LAIR_INITIATIVE },
  );
  if (!next) return;
  if (!__isCurrentSceneOperation(sceneEpoch, "reorder-same-init")) return;
  await setSceneState(prev => ({
    ...(prev || {}),
    order: next.order,
    current: next.current,
  }), sceneEpoch);
}

async function _reorderBlockWithinSameInitiative(sourceIds, targetId, placeBefore, sceneEpoch = currentSceneEpoch()) {
  if (!__isCurrentSceneOperation(sceneEpoch, "reorder-block-same-init")) return;
  const [st, baseEntries] = await Promise.all([getSceneState(), readEntries()]);
  // A Paragon's extra turns (`boss::p1`) are cards of their own, with a handle: the reorder knows them.
  const entries = expandParagonEntries(baseEntries, st);
  if (!__isCurrentSceneOperation(sceneEpoch, "reorder-block-same-init")) return;
  const next = reorderBlockWithinSameInitiativeState(
    st,
    entries,
    sourceIds,
    targetId,
    placeBefore,
    { lairInitiative: LAIR_INITIATIVE },
  );
  if (!next) return;
  if (!__isCurrentSceneOperation(sceneEpoch, "reorder-block-same-init")) return;
  await setSceneState(prev => ({
    ...(prev || {}),
    order: next.order,
    current: next.current,
  }), sceneEpoch);
}

async function _reorderCollapsedGroupWithinSameInitiative(sourceLeadId, targetId, placeBefore, sceneEpoch = currentSceneEpoch()) {
  if (!__isCurrentSceneOperation(sceneEpoch, "reorder-collapsed-group")) return;
  const { members } = await _getGroupForItemId(sourceLeadId);
  if (!__isCurrentSceneOperation(sceneEpoch, "reorder-collapsed-group")) return;
  try {
    const entries = await readEntries();
    if (!__isCurrentSceneOperation(sceneEpoch, "reorder-collapsed-group")) return;
    const byId = new Map(entries.map(e => [e.id, e]));
    if ((members || []).some(id => !!byId.get(id)?.isEpic)) return;
  } catch {}
  if (!__isCurrentSceneOperation(sceneEpoch, "reorder-collapsed-group")) return;
  const ids = (members && members.length > 0) ? members : [sourceLeadId];
  await _reorderBlockWithinSameInitiative(ids, targetId, placeBefore, sceneEpoch);
}

function __renderOptimisticNavigationState(state) {
  if (__suspendRenders || __editingInitForId || __editingHPForId) return false;
  const schedulerState = __initiativeRenderScheduler?.getState?.();
  if (schedulerState?.fullPending || schedulerState?.fullRunning) return false;
  const order = Array.isArray(state?.order) ? state.order : [];
  if (!order.length) return false;
  const ordered = order.map((id) => __activeLabelEntriesById.get(id)).filter(Boolean);
  if (ordered.length !== order.length) {
    __initiativeDiag("render:optimistic-skipped-missing-entry", {
      expected: order.length,
      resolved: ordered.length,
      activeId: __activeIdForState(state),
    });
    return false;
  }

  const activeId = __activeIdForState(state);
  const animateActive = activeId !== __prevActiveId;
  try {
    __writeRoundLabel(document.getElementById("tbp-round-label"), state.round);
    renderTrack(ordered, state, { animateActive });
    __prevActiveId = activeId;
    __optimisticNavigationDigest = initiativeStateDigest(state);
    __initiativeDiag("render:optimistic-committed", {
      activeId,
      animateActive,
      layout: getTrackerLayout(),
      navigationRevision: __navigationRevision,
    });
    return true;
  } catch (err) {
    console.warn("[initiative] optimistic navigation render:", err?.message || err);
    return false;
  }
}

function __cachedEntriesForIncrementalItems(items, state) {
  if (!Array.isArray(state?.order) || !state.order.length || !__activeLabelEntriesById.size) {
    return null;
  }
  const nextById = new Map(__activeLabelEntriesById);
  const characterBuildBySourceId = new Map(
    Array.from(nextById.values())
      .filter((entry) => entry?.id)
      .map((entry) => [entry.id, entry.characterBuild])
  );

  for (const item of items || []) {
    const entry = refreshSharedHpTrackerChildren(
      entryFromSceneItem(item, characterBuildBySourceId, nextById.get(followingOwner(item.metadata?.[META_KEY]))), // entryFromSceneItem(item) remains the incremental entry contract.
      nextById.get(item.id),
    );
    if (!entry) return null;
    const previousBeast = nextById.get(item.id)?.rangerBeast;
    if (previousBeast) entry.rangerBeast = previousBeast;
    const baseId = entry.id;
    const expanded = expandParagonEntries([entry], state);
    const expectedIds = expanded.map((candidate) => candidate.id);
    const orderedIds = state.order.filter((id) =>
      !isEpicActionId(id) && splitParagonId(id).baseId === baseId
    );
    if (expectedIds.length !== orderedIds.length ||
        expectedIds.some((id) => !orderedIds.includes(id))) return null;
    for (const candidate of expanded) nextById.set(candidate.id, candidate);

    for (const [id, candidate] of nextById) {
      if (!candidate?.isEpicAction || candidate.epicBossId !== baseId) continue;
      const pcEntry = nextById.get(candidate.epicAfterPCId);
      if (!pcEntry) return null;
      nextById.set(id, makeEpicActionEntry(entry, pcEntry));
    }
  }

  const ordered = state.order.map((id) => nextById.get(id)).filter(Boolean);
  if (ordered.length !== state.order.length) return null;
  return { nextById, ordered };
}

function __schedulePendingIncrementalTrackerItems(itemIds) {
  const sceneEpoch = currentSceneEpoch();
  for (const id of itemIds || []) {
    if (id) __pendingIncrementalTrackerItemIds.add(id);
  }
  if (__pendingIncrementalRenderTimer || !__pendingIncrementalTrackerItemIds.size) return;

  const flush = async () => {
    __pendingIncrementalRenderTimer = null;
    if (!__isCurrentSceneOperation(sceneEpoch, "incremental-render-timer")) return;
    if (__initiativeFillMode) {
      __pendingIncrementalTrackerItemIds.clear();
      return;
    }
    if (__suspendRenders) {
      __pendingIncrementalRenderTimer = window.setTimeout(() => void flush(), 25);
      return;
    }

    const ids = [...__pendingIncrementalTrackerItemIds];
    __pendingIncrementalTrackerItemIds.clear();
    try {
      const resumed = await __requestIncrementalTrackerItems(
        { sceneEpoch, revision: __latestSceneItemEventRevision },
        { mode: "cards", itemIds: ids },
        "items-resumed",
      );
      if (!resumed) await renderAll("items-resumed-fallback");
    } catch (error) {
      console.warn("[initiative] resumed incremental render:", error?.message || error);
      await renderAll("items-resumed-error");
    }
  };

  __pendingIncrementalRenderTimer = window.setTimeout(() => void flush(), 0);
}

function __renderIncrementalTrackerItems(
  event,
  plan,
  reason = "items",
  schedulerRequest = null,
) {
  const sceneEpoch = event?.sceneEpoch ?? currentSceneEpoch();
  if (!__isCurrentSceneOperation(sceneEpoch, "incremental-render", { reason })) return false;
  if (plan?.mode === "none") return true;
  if (plan?.mode !== "cards") return false;
  if (schedulerRequest?.isIncrementalBarrierOpen
      && !schedulerRequest.isIncrementalBarrierOpen()) {
    return false;
  }
  if (__suspendRenders) {
    __editorDirtyTrackerItemIds.addMany(plan.itemIds);
    if (!__initiativeFillMode) __schedulePendingIncrementalTrackerItems(plan.itemIds);
    __initiativeDiag("render:incremental-skipped-suspended", { reason });
    return true;
  }
  if (__navigationPumpRunning || __navigationDesiredState) return false;

  const state = __latestInitiativeState;
  const changedItems = (event?.items || []).filter((item) =>
    plan.itemIds.includes(item?.id)
  );
  if (changedItems.length !== plan.itemIds.length) return false;
  const cached = __cachedEntriesForIncrementalItems(changedItems, state);
  if (!cached) return false;

  const renderStartedAt = performance.now();
  const renderRevision = ++__renderRequestRevision;
  const committed = renderTrack(cached.ordered, state, {
    itemIds: plan.itemIds,
    animateActive: false,
  });
  if (!committed) return false;

  __activeLabelEntriesById = cached.nextById;
  __initiativeDiag("render:incremental-committed", {
    renderRevision,
    reason,
    itemIds: plan.itemIds,
    durationMs: Math.round((performance.now() - renderStartedAt) * 100) / 100,
    layout: getTrackerLayout(),
  });
  return true;
}

async function __renderIncrementalTrackerItemIdsFromScene(
  itemIds,
  reason,
  sceneEpoch = currentSceneEpoch(),
  schedulerRequest = null,
) {
  const ids = Array.from(new Set((itemIds || []).filter(Boolean)));
  if (!ids.length) return true;
  // The full render's rule: the Event Hub snapshot holds these items when it is complete and at least as recent as
  // the request; otherwise they are read from the scene as before.
  const itemRead = await readFullRenderItemSnapshot({
    snapshot: readSceneItemsSnapshot(sceneEpoch),
    sceneEpoch,
    sourceRevision: schedulerRequest?.sourceRevision,
    sourceGeneration: schedulerRequest?.sourceGeneration,
    readItems: () => OBR.scene.items.getItems(ids),
  });
  const wantedIds = new Set(ids);
  const items = itemRead.reused
    ? itemRead.items.filter((item) => wantedIds.has(item?.id))
    : itemRead.items;
  if (!__isCurrentSceneOperation(sceneEpoch, "incremental-render-read", { reason })) return false;
  if (items.length !== ids.length) return false;
  return __renderIncrementalTrackerItems(
    { items, sceneEpoch },
    { mode: "cards", itemIds: ids },
    reason,
    schedulerRequest,
  );
}

async function __runScheduledIncrementalTrackerItems(request) {
  if (!request?.isCurrent?.()) return { status: "stale" };
  if (__initiativeFillMode) {
    for (const id of request.itemIds || []) __pendingIncrementalTrackerItemIds.add(id);
    return { status: "deferred" };
  }
  if (__suspendRenders) {
    __editorDirtyTrackerItemIds.addMany(request.itemIds);
    return { status: "deferred" };
  }

  const committed = await __renderIncrementalTrackerItemIdsFromScene(
    request.itemIds,
    request.reason,
    request.sceneEpoch,
    request,
  );
  if (committed) return { status: "committed" };

  __fullRenderDirty = true;
  const fallback = renderAll("incremental-barrier-fallback");
  fallback.catch((error) => {
    console.warn("[initiative] incremental full fallback:", error?.message || error);
  });
  return { status: "fallback" };
}

async function __requestIncrementalTrackerItems(event, plan, reason = "items") {
  const sceneEpoch = event?.sceneEpoch ?? currentSceneEpoch();
  if (!__isCurrentSceneOperation(sceneEpoch, "incremental-request", { reason })) return true;
  if (plan?.mode === "none") return true;
  if (plan?.mode !== "cards") return false;
  const scheduler = __getInitiativeRenderScheduler();
  const ticket = scheduler.requestIncremental({
    sceneEpoch,
    sourceRevision: Number(event?.revision) || __latestSceneItemEventRevision,
    sourceGeneration: Number(event?.generation) || __latestSceneItemEventGeneration,
    correlationId: sceneItemEventCorrelation(event),
    itemIds: plan.itemIds,
    reason,
    execute: __runScheduledIncrementalTrackerItems,
  });
  const result = await ticket.done;
  return ["committed", "fallback", "deferred", "stale"].includes(result?.status);
}

async function renderAll(reason = "unspecified") {
  const sceneEpoch = currentSceneEpoch();
  if (!__isCurrentSceneOperation(sceneEpoch, "render-request", { reason })) {
    return { status: "stale", sceneEpoch };
  }
  if (__suspendRenders) {
    __fullRenderDirty = true;
    return { status: "deferred", sceneEpoch };
  }
  const scheduler = __getInitiativeRenderScheduler();
  const ticket = scheduler.requestFull({
    sceneEpoch,
    sourceRevision: __latestSceneItemEventRevision,
    sourceGeneration: __latestSceneItemEventGeneration,
    correlationId: __latestSceneItemEventCorrelation,
    reason,
    execute: __executeFullRenderRequest,
  });
  return ticket.done;
}

async function __executeFullRenderRequest(request) {
  const sceneEpoch = request?.sceneEpoch;
  const reason = request?.reason || "unspecified";
  if (__suspendRenders) {
    __fullRenderDirty = true;
    return { status: "deferred", sceneEpoch };
  }
  if (!__isCurrentSceneOperation(sceneEpoch, "render", { reason })) return;
  const renderStartedAt = performance.now();
  const renderDurationMs = () => Math.round((performance.now() - renderStartedAt) * 100) / 100;
  const renderRevision = ++__renderRequestRevision;
  ensureGlobalPanelControls();
  __initiativeDiag("render:requested", { renderRevision, reason });
  // The render asked by a metadata event draws the state that event carried, while it is still the latest one for
  // this scene (a newer event brings its own render): one SDK round trip less between the event and the DOM. Every
  // other render, and any doubt, reads the scene as before; the guards below check this state the same way.
  const eventState = __latestMetadataEventState;
  const stateRaw = reason === "metadata"
    && eventState?.sceneEpoch === sceneEpoch
    && eventState.metadataRevision === __initiativeMetadataRevision
    ? structuredClone(eventState.state)
    : await getSceneState();
  if (!__isCurrentSceneOperation(sceneEpoch, "render-read-state", { reason, renderRevision })) return;
  // Gli snapshot intermedi di una raffica di click non devono ridisegnare
  // lista, fumetto o selezione sopra lo stato ottimistico più recente.
  if (__isStaleNavigationState(stateRaw)) {
    // What this render carried (a hit point change, a new card) is not on screen yet: the render that acknowledges
    // the optimistic turn must draw the tracker instead of keeping the optimistic DOM.
    __fullRenderDirty = true;
    __initiativeDiag("render:skipped-stale-navigation", {
      renderRevision,
      reason,
      activeId: __activeIdForState(stateRaw),
      durationMs: renderDurationMs(),
    });
    return;
  }
  if (renderRevision < __latestAcceptedRenderRevision) {
    __initiativeDiag("render:skipped-superseded", {
      renderRevision,
      reason,
      durationMs: renderDurationMs(),
    });
    return;
  }
  __latestAcceptedRenderRevision = renderRevision;
  const itemSnapshot = readSceneItemsSnapshot(sceneEpoch);
  const itemRead = await readFullRenderItemSnapshot({
    snapshot: itemSnapshot,
    sceneEpoch,
    sourceRevision: request?.sourceRevision,
    sourceGeneration: request?.sourceGeneration,
    readItems: () => OBR.scene.items.getItems(),
  });
  const rawItems = itemRead.items;
  const [baseEntries, boardTokenItems] = await Promise.all([
    getEntriesWithLair(stateRaw, rawItems),
    Promise.resolve(spellBoardTokenTrackerItems(rawItems)),
  ]);
  if (!__isCurrentSceneOperation(sceneEpoch, "render-read-items", { reason, renderRevision })) return;
  if (!isCurrentRenderRevision(renderRevision, __latestAcceptedRenderRevision)) {
    __initiativeDiag("render:skipped-superseded", {
      renderRevision,
      reason,
      durationMs: renderDurationMs(),
    });
    return;
  }
  __spellBoardTokenItems = spellBoardTokenTrackerItems(boardTokenItems);
  const entries = expandParagonEntries(baseEntries, stateRaw);

  // Costruisci le entry VIRTUALI EPIC corrispondenti all’ordine che inietteremo
  const epicBosses = entries.filter(e => !!e.isEpic);
  const pcs        = entries.filter(e => String(e.attitude || "") === "pc");
  const epicVirtuals = [];
  if (epicBosses.length > 0 && pcs.length > 0) {
  for (const pc of pcs) {
    for (const boss of epicBosses) {
      epicVirtuals.push(makeEpicActionEntry(boss, pc));
    }
  }
}

// byId deve conoscere anche le voci virtuali
const entriesWithVirtuals = entries.concat(epicVirtuals);
const byId = new Map(entriesWithVirtuals.map((e) => [e.id, e]));
if (!__isCurrentSceneOperation(sceneEpoch, "render-build", { reason, renderRevision })) return;
__activeLabelEntriesById = byId;


  const stateClean = __playerAbsentTurnState(
    sanitizeState(stateRaw ?? { order: [], current: 0 }, byId),
    stateRaw,
    byId,
  );
  if (__isStaleNavigationState(stateClean)) {
    __initiativeDiag("render:skipped-stale-before-commit", {
      renderRevision,
      reason,
      activeId: __activeIdForState(stateClean),
      durationMs: renderDurationMs(),
    });
    return;
  }
  if (!__navigationPumpRunning && !__navigationDesiredState) {
    __latestInitiativeState = stateClean;
  }
    // Evita rimpiazzi DOM mentre c'è un editor aperto o stiamo switchando editor
    if (__suspendRenders) {
      __fullRenderDirty = true;
      __initiativeDiag("render:skipped-suspended", {
        renderRevision,
        reason,
        durationMs: renderDurationMs(),
      });
      return;
    }
    if (__editingInitForId || __editingHPForId || track.querySelector("[data-renaming='1']")) {
      __fullRenderDirty = true;
      __initiativeDiag("render:skipped-editor", {
        renderRevision,
        reason,
        durationMs: renderDurationMs(),
      });
      return;
    }
    // costruisci la lista rispettando l’ordine pulito
    const ordered = stateClean.order.map((id) => byId.get(id)).filter(Boolean);
    const activeIdNow = stateClean.order[stateClean.current];
    if (!__isCurrentSceneOperation(sceneEpoch, "render-commit", { reason, renderRevision })) return;
    zoomChk.checked = isAutoFocusEnabled(stateClean);
    setCompactToggleVisual(zoomToggleWrap, zoomChk.checked);
    // The Lair box follows the scene shown (sanitizeState drops lairEnabled: read it from the raw state).
    lairChk.checked = !!stateRaw?.lairEnabled;
    setCompactToggleVisual(lairToggleWrap, lairChk.checked);
    try {
      __writeRoundLabel(document.getElementById("tbp-round-label"), stateClean.round);
    } catch {}
    // === Active Turn Label: risolvi l'ancora e aggiorna/crea la label ===
try {
  syncActiveTurnLabel(activeIdNow);
} catch (err) {
  console.warn("[active-label] upsert error:", err?.message || err);
}

    if (IS_GM) void showScoutOption(rawItems,stateClean,btnNext,
      ()=>sceneEpoch===currentSceneEpoch() && __matchesLatestActiveTurn(stateClean))
      .catch(error=>console.warn("[reaction-move] scout:",error?.message || error));
    const cleanDigest = initiativeStateDigest(stateClean);
    if (reason === "metadata" && cleanDigest === __optimisticNavigationDigest && !__fullRenderDirty) {
      __optimisticNavigationDigest = null;
      __prevActiveId = activeIdNow;
      __initiativeDiag("render:optimistic-acknowledged", {
        renderRevision,
        activeId: activeIdNow,
        layout: getTrackerLayout(),
        durationMs: renderDurationMs(),
      });
      return;
    }
    if (reason === "metadata" && !__navigationPumpRunning && !__navigationDesiredState) {
      __optimisticNavigationDigest = null;
    }

    const animateActive = (activeIdNow !== __prevActiveId);

    renderTrack(ordered, stateClean, { animateActive });  // <-- passa il flag
    __syncTrackerEmptyNotice(!ordered.length);
    __fullRenderDirty = false;
    __initiativeDiag("render:committed", {
      renderRevision,
      reason,
      activeId: activeIdNow,
      animateActive,
      layout: getTrackerLayout(),
      durationMs: renderDurationMs(),
      entries: ordered.length,
      cards: track.querySelectorAll("[data-tracker-card='1']").length,
    });

    __prevActiveId = activeIdNow; // aggiorna per il prossimo render
  }

    OBR.onReady(async () => {
      const sceneReadiness = __mountSceneEpochLifecycle(renderCapability);
      mountTrackerPopoverToggleListener();
      mountInitiativeCardContextMenuListener();
      mountTrackerQuickActionsPopoverListener();
      mountPcAttackSpellLaunchListener();
      mountCompactAdminMenuListener();
      mountSpeedCheckStateBroadcast();
    mountConcentrationWarningBroadcast();
    const speedWarningBootstrap = mountSpeedWarningBroadcast().catch(() => {});
    await speedWarningBootstrap;
    try {
      const role =
        (await OBR.player?.getRole?.()) ||
        (await OBR.room?.getRole?.()) ||
        "PLAYER";
      IS_GM = String(role).toUpperCase() === "GM";
      __mountHistoryUndoShortcut();
      __mountTurnShortcut();
      __mountCardPeekAltKey();
      __mountCardPeekChannel();
      __mountTurnNoticeReplayListener();
      await mountSpeedCheckEnabledSync({ authority: IS_GM });
      OBR.broadcast.onMessage(`${ID}/compact-speed-readout`, (event) => {
        if (!IS_GM) return;
        if (event?.data?.type === "set-movement-limit") setSpeedCheckMovementLimit(event.data.enabled === true);
        if (event?.data?.type === "set-movement-mode") setSpeedCheckMovementMode(event.data.mode);
      });
      const hpBarsBinding = bindOptionalRuntimeOption({
        service: runtimeOptionsService,
        selector: selectMapHpBarsEnabled,
        lifecycle: __hpBarsLifecycle,
        reconcileInitial: false,
      });
      const activeTurnLabelBinding = bindOptionalRuntimeOption({
        service: runtimeOptionsService,
        selector: selectActiveTurnLabelEnabled,
        lifecycle: __activeTurnLabelLifecycle,
      });
      await Promise.all([hpBarsBinding.ready, activeTurnLabelBinding.ready]);
      __trackerLayout = runtimeOptionsService.get(selectTrackerLayout);
      __showEffectSummaryParts = runtimeOptionsService.get(selectEffectSummaryPartsEnabled);
      updateEffectsDisplayModeControl(runtimeOptionsService.get(selectEffectsDisplayMode));
      updateLayoutToggleButton();
      applyTrackerLayout();
      const projectionPolicy = runtimeOptionsService.get(selectTrackerProjectionPolicy);
      setHPBarPlayerPolicy(projectionPolicy.hp);
      __optionsProjectionUnsubscribe ||= runtimeOptionsService.subscribe(
        selectTrackerProjectionPolicy,
        (nextPolicy) => {
          setHPBarPlayerPolicy(nextPolicy.hp);
          void renderAll("options-projection");
          if (IS_GM) void syncInitialHPBars();
        },
        { emitCurrent: false },
      );
      __optionsPresentationUnsubscribe ||= runtimeOptionsService.subscribe(
        (options) => ({
          layout: selectTrackerLayout(options),
          followActiveTurn: selectFollowActiveTurn(options),
          effectsDisplayMode: selectEffectsDisplayMode(options),
          showEffectSummaryParts: selectEffectSummaryPartsEnabled(options),
        }),
        (presentation) => {
          const layoutChanged = __trackerLayout !== presentation.layout;
          const summaryPartsChanged = __showEffectSummaryParts !== presentation.showEffectSummaryParts;
          __trackerLayout = presentation.layout;
          __showEffectSummaryParts = presentation.showEffectSummaryParts;
          updateEffectsDisplayModeControl(presentation.effectsDisplayMode);
          zoomChk.checked = isAutoFocusEnabled(__latestInitiativeState);
          setCompactToggleVisual(zoomToggleWrap, zoomChk.checked);
          if (layoutChanged || summaryPartsChanged) {
            if (summaryPartsChanged) void __closeCompactEffectsPopover();
            updateLayoutToggleButton();
            applyTrackerLayout();
            __syncTrackerPopoverSizeForLayout();
            void renderAll("options-presentation");
          }
        },
        { emitCurrent: false },
      );
      const initialTrackerViewScale = __readTrackerViewScale();
      if (initialTrackerViewScale !== __trackerViewScale) {
        __trackerViewScale = initialTrackerViewScale;
        __syncTrackerPopoverSizeForLayout();
      }
      const onTrackerViewScaleChange = () => {
        const nextScale = __readTrackerViewScale();
        if (nextScale === __trackerViewScale) return;
        __trackerViewScale = nextScale;
        __syncTrackerPopoverSizeForLayout();
      };
      __trackerViewScaleUnsubscribe ||= runtimeOptionsService.subscribe(
        selectPlayerTrackerScale,
        onTrackerViewScaleChange,
        { emitCurrent: false },
      );
      __trackerViewGmScaleUnsubscribe ||= runtimeOptionsService.subscribe(
        selectGmTrackerScale,
        onTrackerViewScaleChange,
        { emitCurrent: false },
      );
      __playerScreenProfileUnsubscribe ||= runtimeOptionsService.subscribe(
        selectOnlineRoomProfile,
        () => {
          __syncPlayerScreenButton();
          __syncPartyPlayers();
          // The cards show (Online) or drop (Table) the players assigned to them.
          void renderAll("room-profile");
        },
        { emitCurrent: false },
      );
      __syncPlayerScreenButton();
      __syncPartyPlayers();
      viewOptionsRow.style.display = IS_GM ? "flex" : "none";
      globalPanelsWrap.style.display = IS_GM ? "inline-flex" : "none";
      zoomToggleWrap.style.display = IS_GM ? "flex" : "none";
      trackedMoveButton.style.display = IS_GM ? "inline-flex" : "none";
      syncMovementControlsAccess();
      movementCompactLimitControl.style.display = IS_GM && isCompactTrackerLayout() ? "inline-flex" : "none";
      // Mostra il toggle Tana solo al GM (e nascondilo a tutti gli altri)
try {
  const hasBtn = !!roundPill.querySelector('[data-reset-round="1"]');
  const hasAddAllBtn = !!roundPill.querySelector('[data-add-all-initiative="1"]');
  const hasOptionsBtn = !!roundPill.querySelector('[data-options-panel="1"]');
  const hasClearBtn = !!roundPill.querySelector('[data-clear-initiative="1"]');
  const hasHistoryBtn = !!roundPill.querySelector('[data-history="1"]');
  const hasPartyGlanceBtn = !!roundPill.querySelector('[data-party-glance="1"]');
  if (IS_GM) {
    if (!roundResetSlot.isConnected) roundPill.prepend(roundResetSlot);
    if (!roundActions.isConnected) roundPill.appendChild(roundActions);
    if (!roundHistorySlot.isConnected) roundPill.appendChild(roundHistorySlot);
    if (!hasBtn) roundResetSlot.appendChild(makeRoundResetBtn());
    if (!hasAddAllBtn) roundActions.appendChild(makeAddAllInitiativeBtn());
    if (!hasOptionsBtn && !hasHostOptions()) roundHistorySlot.appendChild(optionsPanelButton);
    if (!hasHistoryBtn) roundHistorySlot.appendChild(makeHistoryBtn());
    if (!hasPartyGlanceBtn) roundHistorySlot.querySelector('[data-history="1"]')?.after(makePartyGlanceBtn());
    // "Aggiungi attori" and "Svuota iniziativa" in one group at the header's far end, a divider between them.
    if (!hasClearBtn) roundActions.append(makeClearInitiativeBtn());
  } else {
    if (hasBtn) roundPill.querySelector('[data-reset-round="1"]').remove();
    if (hasAddAllBtn) roundPill.querySelector('[data-add-all-initiative="1"]').remove();
    if (hasOptionsBtn) roundPill.querySelector('[data-options-panel="1"]').remove();
    if (hasClearBtn) roundPill.querySelector('[data-clear-initiative="1"]').remove();
    if (hasHistoryBtn) roundPill.querySelector('[data-history="1"]').remove();
    if (hasPartyGlanceBtn) roundPill.querySelector('[data-party-glance="1"]').remove();
    if (roundResetSlot.isConnected) roundResetSlot.remove();
    if (roundActions.isConnected) roundActions.remove();
    if (roundHistorySlot.isConnected) roundHistorySlot.remove();
  }
} catch {}

try {
  if (IS_GM) {
    if (!lairToggleWrap.isConnected) {
      // inserisci il toggle tra la pill “Turno” e la lista
      if (IS_GM) {
  if (!lairToggleWrap.isConnected) sceneOptionsGroup.appendChild(lairToggleWrap);
} else {
  if (lairToggleWrap.isConnected) lairToggleWrap.remove();
}
    }
  } else {
    if (lairToggleWrap.isConnected) lairToggleWrap.remove();
  }
} catch {}
    applyTrackerLayout();

    } catch {
      IS_GM = false;
    }
    const readinessState = await sceneReadiness?.waitUntilReady();
    if (!readinessState?.ready) return;
    __initiativeBootstrapStarted = true;
    const bootstrapSceneEpoch = currentSceneEpoch();
    if (!__isCurrentSceneOperation(bootstrapSceneEpoch, "bootstrap-listeners")) return;
    await __mountTrackerSelectionSync();
    if (!__isCurrentSceneOperation(bootstrapSceneEpoch, "bootstrap-selection")) return;
    try {
} catch (e) {
  console.error("[hpbar] mount error", e?.error?.message || e?.message || e);
}
  if (!__isCurrentSceneOperation(bootstrapSceneEpoch, "bootstrap-hp-bars")) return;
  if (IS_GM) {
    enableSpeedCheckProcessor();
    subscribeMovementSegments(queueSpeedCheckMovements);
    // Avvisi di reazione, lot R5: the movement's reactions (Opportunity Attack), read only; it writes nothing.
    subscribeMovementSegments(handleReactionMoveSegments);
    try {
      await mountMovementHistoryWatcher();
    } catch (err) {
      console.warn("[history] speed-check watcher mount:", err?.message || err);
    }
  }
  if (!__isCurrentSceneOperation(bootstrapSceneEpoch, "bootstrap-speed-check")) return;
  void __ensureInitiativeTemporalSceneIdentity(bootstrapSceneEpoch);
  await ensureState(bootstrapSceneEpoch);
  if (!__isCurrentSceneOperation(bootstrapSceneEpoch, "bootstrap-ensure-state")) return;
  await reconcileStateWithItems(bootstrapSceneEpoch);
  if (!__isCurrentSceneOperation(bootstrapSceneEpoch, "bootstrap-reconcile")) return;
  await ensureSharedAutoFocusPreference(bootstrapSceneEpoch);
  if (!__isCurrentSceneOperation(bootstrapSceneEpoch, "bootstrap-follow-state")) return;
  await enforceUniqueNamePrefixes(bootstrapSceneEpoch);
  if (!__isCurrentSceneOperation(bootstrapSceneEpoch, "bootstrap-names")) return;
  await renderAll("boot");
  if (!__isCurrentSceneOperation(bootstrapSceneEpoch, "bootstrap-render")) return;
  const bootPersistedState = await getSceneState();
  if (!__isCurrentSceneOperation(bootstrapSceneEpoch, "bootstrap-state")) return;
  await __adoptInitiativeSceneBaseline(
    __latestInitiativeState || bootPersistedState,
    initiativeStateDigest(bootPersistedState),
    bootstrapSceneEpoch,
    "boot",
    false,
  );
  if (IS_GM) {
    const runDeferredBootstrap = async () => {
      if (!__isCurrentSceneOperation(bootstrapSceneEpoch, "deferred-bootstrap-start")) return;
      try {
        await __hpBarsLifecycle.reconcileFull();
      } catch (err) {
        console.warn("[hpbar] deferred boot sync error:", err?.message || err);
      }
      if (!__isCurrentSceneOperation(bootstrapSceneEpoch, "deferred-bootstrap-hp-bars")) return;
      if (!__isCurrentSceneOperation(bootstrapSceneEpoch, "deferred-bootstrap-history")) return;
      try {
        const initiativeCardItems = await OBR.scene.items.getItems((item) => (
          item.layer === "CHARACTER"
          && !item.attachedTo
          && item.metadata?.[META_KEY]?.inInitiative === true
        ));
        await restoreInitiativeCardQuickActionsFromMemory(
          initiativeCardItems.map((item) => item.id),
        );
      } catch (error) {
        console.warn("[initiative-card] deferred quick action memory boot:", error?.message || error);
      }
      if (!__isCurrentSceneOperation(bootstrapSceneEpoch, "deferred-bootstrap-quick-actions")) return;
      try {
        const st = await getSceneState();
        const entries = await getEntriesWithLair(st);
        for (const e of entries) {
          if (isLairId(e.id)) continue; // la Tana non ha HP
          syncHPBarNow(e.id, e.hp ?? 0, e.hpMax ?? 0);
        }
      } catch (err) {
        console.warn("[hpbar] deferred state sync error:", err?.message || err);
      }
    };
    const scheduleDeferredBootstrap = () => {
      void runDeferredBootstrap();
    };
    if (typeof globalThis.requestIdleCallback === "function") {
      globalThis.requestIdleCallback(scheduleDeferredBootstrap, { timeout: 1000 });
    } else {
      globalThis.setTimeout(scheduleDeferredBootstrap, 0);
    }
  }
  if (IS_GM) {
    void recordCombatTurn(__latestInitiativeState, { sceneEpoch: bootstrapSceneEpoch }).catch((err) => {
      console.warn("[combat-log] initial turn:", err?.message || err);
    });
  }
});

async function __processInitiativeMetadata(
  st,
  stateDigest,
  metadataRevision,
  sceneEpoch = currentSceneEpoch(),
  renderCapability = null,
) {
  if (!__isCurrentSceneOperation(sceneEpoch, "metadata", { metadataRevision })) return;
  __initiativeTemporalLane.recover("metadata");
  if (__sceneBaselineEpoch !== sceneEpoch) {
    const previousState = __latestInitiativeState;
    const baselineState = previousState || st;
    const baselineDigest = previousState
      ? initiativeStateDigest(previousState)
      : stateDigest;
    const baselineAdopted = await __adoptInitiativeSceneBaseline(
      baselineState,
      baselineDigest,
      sceneEpoch,
      "metadata",
      !previousState,
      renderCapability,
    );
    if (!baselineAdopted) return;
    if (!previousState || baselineDigest === stateDigest) return;
    __lastQueuedInitiativeMetadataDigest = stateDigest;
  }
  __lastInitiativeMetadataDigest = stateDigest;
  const staleNavigationState = __isStaleNavigationState(st);
  if (staleNavigationState) {
    __initiativeDiag("metadata:skipped-stale-navigation", {
      activeId: __activeIdForState(st),
      metadataRevision,
      temporalCapture: true,
    });
  }
  __initiativeDiag("metadata:processing", {
    activeId: __activeIdForState(st),
    round: st?.round,
    current: st?.current,
    metadataRevision,
  });
  syncSpeedCheckTurn(st);

  const noticeActiveId = __activeIdForState(st);
  const isTurnTransition = isInitiativeTurnTransition(
    __lastConditionTurnState,
    st,
  );
  const transitionSeq = ++__temporalTransitionSequence;
  const runtimeGeneration = __temporalLaneGeneration;
  const sceneIdentity = __temporalSceneIdentity || null;
  const temporalCreatedAt = Date.now();

  let conditionTransition = null;
  if (st && Array.isArray(st.order) && st.order.length > 0) {
    const previousTurnState = __lastConditionTurnState;
    const nextTurnState = __immutableConditionTurnState(st);
    const directionHint = __conditionDirectionHintFor(st);
    const boundaries = __forwardConditionTurnBoundaries(previousTurnState, nextTurnState, directionHint, __conditionTurnMark);
    __conditionTurnMark = nextInitiativeTurnMark(__conditionTurnMark, previousTurnState, nextTurnState, { stepBack: directionHint < 0 });
    __lastConditionTurnState = nextTurnState;
    conditionTransition = { previousTurnState, nextTurnState, boundaries };
  } else {
    __lastConditionTurnState = null;
    __conditionTurnMark = null;
    __lastConditionTurnStateConfirmed = null;
    __conditionNavigationHint = null;
  }

  const { previousTurnState, nextTurnState, boundaries = [] } = conditionTransition || {};
  const boundaryTokenIds = Array.from(new Set(
    [...(previousTurnState?.order || []), ...(nextTurnState?.order || [])]
      .map(__conditionActorId)
      .filter(Boolean),
  ));
  const hasBoundaryTick = boundaries.length > 0
    && IS_GM
    && boundaryTokenIds.length > 0;
  const temporalDescriptors = [];
  if (st && Array.isArray(st.order) && st.order.length > 0) {
    const roundNow = Math.max(1, Number(st.round || 1));
    if (__lastRoundSeen == null) {
      __lastRoundSeen = roundNow;
      __lastRoundSeenConfirmed = roundNow;
    } else if (roundNow !== __lastRoundSeen) {
      const roundDelta = __lastRoundSeen - roundNow;
      const previousRound = __lastRoundSeen;
      __lastRoundSeen = roundNow;
      const tokenIds = st.order
        .map(id => (typeof splitParagonId === "function" ? splitParagonId(id).baseId : id))
        .filter(id => id && !isLairId(id) && !isEpicActionId(id));
      const unique = Array.from(new Set(tokenIds));
      if (IS_GM && unique.length) {
        const baseDescriptor = {
          sceneEpoch,
          sceneIdentity,
          runtimeGeneration,
          metadataRevision,
          transitionSeq,
          mutationType: "effects:tick-round",
          previousRound,
          nextRound: roundNow,
          createdAt: temporalCreatedAt,
          roundDelta,
          previousState: conditionTransition?.previousTurnState || null,
          nextState: conditionTransition?.nextTurnState || null,
          conditionBoundaries: Object.freeze(
            conditionTransition?.boundaries?.map((boundary) => Object.freeze({ ...boundary })) || [],
          ),
          targetIds: Object.freeze(unique),
          ...(hasBoundaryTick ? { skipTerminalAccumulation: true } : {}),
        };
        temporalDescriptors.push(Object.freeze({
          ...baseDescriptor,
          roundCommandId: __temporalCommandId(baseDescriptor, "effects:tick-round"),
        }));
      } else {
        __lastRoundSeenConfirmed = roundNow;
      }
    }
  } else {
    __lastRoundSeen = null;
    __lastRoundSeenConfirmed = null;
  }

  if (hasBoundaryTick) {
    const baseDescriptor = {
      sceneEpoch,
      sceneIdentity,
      runtimeGeneration,
      metadataRevision,
      transitionSeq,
      mutationType: "effects:tick-boundaries",
      createdAt: temporalCreatedAt,
      previousState: previousTurnState || null,
      nextState: nextTurnState || null,
      previousTurnState: previousTurnState || null,
      nextTurnState: nextTurnState || null,
      roundDelta: 0,
      conditionBoundaries: Object.freeze(boundaries.map((boundary) => Object.freeze({ ...boundary }))),
      targetIds: Object.freeze(boundaryTokenIds),
    };
    temporalDescriptors.unshift(Object.freeze({
      ...baseDescriptor,
      boundaryCommandId: __temporalCommandId(baseDescriptor, "effects:tick-boundaries"),
    }));
  } else if (nextTurnState) {
    __lastConditionTurnStateConfirmed = nextTurnState;
  }

  for (const descriptor of temporalDescriptors) {
    void __enqueueInitiativeTemporalDescriptor(descriptor).catch((error) => {
      console.warn("[initiative-temporal] enqueue error:", error?.message || error);
    });
  }

  const latestMetadataRevision = metadataRevision === __initiativeMetadataRevision;
  const candidateNotice = noticeActiveId
    ? buildTurnNoticePayload(st, __activeLabelEntriesById)
    : null;
  const retryableNotice = candidateNotice
    && __turnNoticeDelivery.hasRetryable(candidateNotice, sceneEpoch);
  if (
    noticeActiveId
    && __lastTurnNoticeActiveId
    && (isTurnTransition || retryableNotice)
    && latestMetadataRevision
    && !staleNavigationState
    && IS_GM
    && __isCurrentSceneOperation(sceneEpoch, "turn-notice", { metadataRevision })
  ) {
    void broadcastTurnNotice(st, sceneEpoch, { source: "metadata" }).catch((err) => {
      console.warn("[turn-notice] broadcast error:", err?.message || err);
    });
  }

  if (staleNavigationState) {
    __initiativeDiag("metadata:temporal-captured-stale-navigation", {
      activeId: noticeActiveId,
      metadataRevision,
      transitionSeq,
    });
    return;
  }

  // L5-3 of the VTT: the fight's events, from the GM's tracker only, before the tracker draws.
  if (latestMetadataRevision && __isCurrentSceneOperation(sceneEpoch, "game-events", { metadataRevision })) {
    const gameEventsBefore = __gameEventsSummary;
    __gameEventsSummary = gameEventSummary(st);
    if (IS_GM) for (const event of gameEventsBetween(gameEventsBefore, __gameEventsSummary)) reportGameEvent(event);
  }

  await renderCapability("metadata"); // ridisegna UI
  if (!__isCurrentSceneOperation(sceneEpoch, "metadata-render", { metadataRevision })) return;
  // First emit both boundaries on the same order. Only then drop the first-round cards (or restore on round reset).
  if (IS_GM && previousTurnState && nextTurnState && previousTurnState.round!==nextTurnState.round
      && (previousTurnState.round===1 || nextTurnState.round===1)
      && metadataRevision===__initiativeMetadataRevision && !__navigationDesiredState
      && Array.from(__activeLabelEntriesById.values()).some(entry=>entry.thiefReflexes)) {
    await reconcileStateWithItems(sceneEpoch);
    if (!__isCurrentSceneOperation(sceneEpoch,"reflex-order",{metadataRevision})) return;
  }
  if (!st || !Array.isArray(st.order) || st.order.length === 0) {
    // A new combat's first turn is a turn change even for the creature that was in turn when the order was emptied.
    __lastActiveId = null;
    return;
  }

  const activeId = st.order[st.current];

  if (!__isCurrentSceneOperation(sceneEpoch, "condition-turn-tick", { metadataRevision })) return;

  if (!activeId || activeId === __lastActiveId) return;
  __lastActiveId = activeId;
  if (IS_GM && __isCurrentSceneOperation(sceneEpoch, "combat-turn", { metadataRevision })) {
    void recordCombatTurn(st, { sceneEpoch }).catch((err) => {
      console.warn("[combat-log] turn:", err?.message || err);
    });
  }

  // Reset delle azioni leggendarie a inizio turno della creatura attiva
  // Se è la Tana, niente reset legend e niente focus su scena
if (!isLairId(activeId) && !isEpicActionId(activeId)) {
  try { await resetLegendaryIfAny(activeId); }
  catch (e) { console.warn("[legendary] reset on turn:", e?.message || e); }

  if (!__isCurrentSceneOperation(sceneEpoch, "active-turn", { metadataRevision })) return;

  queueSelectAndFocus(activeId, isAutoFocusEnabled(st));
}
  // Auto-collapse writes the scene state, which only the GM can do (setSceneState): on the players' table screen it
  // would read every item for nothing, and the GM's collapse reaches it with the next metadata event.
  if (!IS_GM) return;
  try {
    if (
      __isCurrentSceneOperation(sceneEpoch, "auto-collapse", { metadataRevision })
      && __sceneBaselineEpoch === sceneEpoch
      && metadataRevision === __initiativeMetadataRevision
      && __matchesLatestActiveTurn(st)
    ) {
      // The Event Hub snapshot when it is complete for this scene, as the full render takes it; else one SDK read.
      const collapseItems = await readFullRenderItemSnapshot({
        snapshot: readSceneItemsSnapshot(sceneEpoch),
        sceneEpoch,
        readItems: () => OBR.scene.items.getItems(),
      });
      const entriesNow = await readEntries(collapseItems.items);
      if (
        !__isCurrentSceneOperation(sceneEpoch, "auto-collapse", { metadataRevision })
        || metadataRevision !== __initiativeMetadataRevision
      ) return;
      const collapseChanged = await __applyAutoCollapse(entriesNow, st, metadataRevision); // espandi gruppo attivo, collassa altri
      if (
        collapseChanged
        && __isCurrentSceneOperation(sceneEpoch, "auto-collapse", { metadataRevision })
        && metadataRevision === __initiativeMetadataRevision
      ) {
        await renderCapability("auto-collapse");
      }
    } else {
      __initiativeDiag("collapse:skipped-stale", {
        activeId,
        expectedActiveId: __activeIdForState(__latestInitiativeState),
      });
    }
  } catch (e) {
    console.warn("[initiative] auto-collapse on turn change:", e?.message || e);
  }
}

// A grid change (its DPI included) clears the cached DPI of the active-turn label and of the viewport focus.
OBR.scene.grid.onChange(() => {
  __activeTurnLabelDpi = null;
});

OBR.scene.onMetadataChange((meta) => {
  const sceneEpoch = currentSceneEpoch();
  if (!__isCurrentSceneOperation(sceneEpoch, "metadata-event")) return;
  const st = meta?.[STATE_KEY];
  const stateDigest = initiativeStateDigest(st);
  if (stateDigest === __lastQueuedInitiativeMetadataDigest) {
    __initiativeDiag("metadata:skipped-unchanged", {
      activeId: __activeIdForState(st),
    });
    return;
  }
  __lastQueuedInitiativeMetadataDigest = stateDigest;
  const metadataRevision = ++__initiativeMetadataRevision;
  __latestMetadataEventState = {
    sceneEpoch,
    metadataRevision,
    state: st === undefined ? undefined : structuredClone(st),
  };
  const run = () => __processInitiativeMetadata(
    st,
    stateDigest,
    metadataRevision,
    sceneEpoch,
    renderCapability,
  );
  void __initiativeMetadataProcessor.enqueue(run).catch((err) => {
    console.warn("[initiative] metadata queue error:", err?.message || err);
  });
});

  subscribeSceneItemChanges(({ items }) => {
    for (const item of items || []) {
      const meta = item?.metadata?.[META_KEY];
      if (!meta || meta.inInitiative !== true) continue;
      syncTrackerHPNow(item.id, meta.hp, meta.hpMax, meta.tempHp ?? 0);
    }
  }, {
    filter: (event) => event.flags.hpBars,
    immediate: true,
  });

  // Le condizioni cambiano poco frequentemente ma modificano struttura e altezza
  // della card. Trattale come una barriera di render: il full render legge lo
  // stesso snapshot canonico già ricevuto dall'Event Hub e impedisce che una
  // card conservi pill obsolete dopo rimozioni automatiche (es. endsOnDamage).
  // Se un editor HP/iniziativa è aperto non distruggiamo il DOM sotto l'input:
  // marchiamo il full render come dirty e __scheduleEditorDirtyFlush() lo
  // eseguirà appena l'editor viene chiuso.
  subscribeSceneItemChanges((event) => {
    const sceneEpoch = event?.sceneEpoch ?? currentSceneEpoch();
    if (!__isCurrentSceneOperation(sceneEpoch, "condition-card-full-sync")) return;

    const trackedIds = (event?.items || [])
      .filter((item) => item?.metadata?.[META_KEY]?.inInitiative === true)
      .map((item) => item.id)
      .filter(Boolean);
    if (!trackedIds.length) return;

    __latestSceneItemEventRevision = Math.max(
      __latestSceneItemEventRevision,
      Number(event?.revision) || 0,
    );
    __latestSceneItemEventGeneration = Math.max(
      __latestSceneItemEventGeneration,
      Number(event?.generation) || 0,
    );
    __latestSceneItemEventCorrelation = sceneItemEventCorrelation(event)
      || __latestSceneItemEventCorrelation;

    if (__suspendRenders || __editingInitForId || __editingHPForId) {
      __editorDirtyTrackerItemIds.addMany(trackedIds);
      __fullRenderDirty = true;
      __initiativeDiag("render:conditions-deferred-editor", {
        itemIds: trackedIds,
        revision: event?.revision || 0,
      });
      return;
    }

    void renderAll("conditions-canonical").catch((error) => {
      console.warn("[initiative] condition card full sync:", error?.message || error);
    });
  }, {
    filter: (event) => event.flags.conditions,
    immediate: true,
  });

  subscribeSceneItemChanges((event) => {
    const sceneEpoch = event?.sceneEpoch ?? currentSceneEpoch();
    if (!__isCurrentSceneOperation(sceneEpoch, "quick-action-restore")) return null;
    if (!IS_GM) return null;
    const candidateIds = event?.invalidations?.quickActionHydration
      || event?.candidateIds?.quickActionHydration
      || [];
    if (!candidateIds.length) return null;
    return restoreInitiativeCardQuickActionsFromMemory(candidateIds, {
      items: event?.allItems,
      itemsComplete: true,
      generation: event?.generation,
      sceneEpoch,
      isGM: true,
      isCurrent: () => __isCurrentSceneOperation(sceneEpoch, "quick-action-restore-current"),
    });
  }, {
    filter: (event) => event.flags.quickActionHydration,
    immediate: true,
  });

  subscribeSceneItemChanges((event) => {
    const sceneEpoch = event?.sceneEpoch ?? currentSceneEpoch();
    if (!__isCurrentSceneOperation(sceneEpoch, "spell-board-token-render")) return;
    if (!isCurrentSceneItemEvent(event, {
      sceneEpoch,
      revision: __latestSceneItemEventRevision,
    })) return;
    __latestSceneItemEventRevision = Math.max(
      __latestSceneItemEventRevision,
      Number(event?.revision) || 0,
    );
    __latestSceneItemEventGeneration = Math.max(
      __latestSceneItemEventGeneration,
      Number(event?.generation) || 0,
    );
    __latestSceneItemEventCorrelation = sceneItemEventCorrelation(event)
      || __latestSceneItemEventCorrelation;
    __spellBoardTokenItems = updateSpellBoardTokenSnapshot(__spellBoardTokenItems, event);
    void renderAll("spell-board-token").catch((error) => {
      console.warn("[initiative] spell board token render:", error?.message || error);
    });
  }, {
    filter: (event) => hasSpellBoardTokenChange(event) || rangerTrackerChanged(event),
  });

  subscribeSceneItemChanges(async (event) => {
    const sceneEpoch = event?.sceneEpoch ?? currentSceneEpoch();
    if (!isCurrentSceneItemEvent(event, {
      sceneEpoch,
      revision: __latestSceneItemEventRevision,
    })) return;
    __latestSceneItemEventRevision = Math.max(
      __latestSceneItemEventRevision,
      Number(event?.revision) || 0,
    );
    __latestSceneItemEventGeneration = Math.max(
      __latestSceneItemEventGeneration,
      Number(event?.generation) || 0,
    );
    __latestSceneItemEventCorrelation = sceneItemEventCorrelation(event)
      || __latestSceneItemEventCorrelation;
    if (!__isCurrentSceneOperation(sceneEpoch, "item-dispatch")) return;
    // No pause while the turn label is written: the filter below lets through plugin tokens only, never the label,
    // and the pause dropped real token changes landing in that round trip (a player assigned from the card menu
    // stayed off the card until a reload).
    const renderPlan = planIncrementalTrackerItemRender(event);
    const fillInterrupted = await interruptInitiativeFillForRemovedActor(event);
    if (!__isCurrentSceneOperation(sceneEpoch, "item-dispatch")) return;
    const addedInitiativeActors = IS_GM && sceneItemEventAddsInitiative(event);
    if (__initiativeFillMode && addedInitiativeActors && !initiativeFillShowsAddedActors(event)) {
      await closeOpenEditors();
      await finishInitiativeFillMode();
      if (!__isCurrentSceneOperation(sceneEpoch, "item-dispatch")) return;
    }
    if (renderPlan.mode === "none") return;
    if (!fillInterrupted && renderPlan.mode === "cards") {
      try {
        // La richiesta schedulata conserva il contratto del patch locale:
        // __renderIncrementalTrackerItems(event, renderPlan, "items")
        if (await __requestIncrementalTrackerItems(event, renderPlan, "items")) return;
      } catch (error) {
        console.warn("[initiative] incremental item render:", error?.message || error);
      }
    }
    await reconcileStateWithItems(sceneEpoch);
    if (!__isCurrentSceneOperation(sceneEpoch, "item-dispatch")) return;
    await enforceUniqueNamePrefixes();
    if (!__isCurrentSceneOperation(sceneEpoch, "item-dispatch")) return;
    await renderAll(fillInterrupted ? "initiative-fill-item-removed" : "items-fallback");
    if (addedInitiativeActors && __isCurrentSceneOperation(sceneEpoch, "item-dispatch")) {
      await startInitiativeFillMode({ silent: true, sceneEpoch });
    }
  }, { filter: (event) => event.flags.tracker || event.flags.visibility });

  // ——— Auto-ripristino HP quando cambia qualcosa tra gli item della scena
// (nuovi token, nome/ritratto cambiati, metadata azzerati, ecc.)
try {
  subscribeSceneItemChanges((event) => {
    const sceneEpoch = event?.sceneEpoch ?? currentSceneEpoch();
    if (!__isCurrentSceneOperation(sceneEpoch, "hp-memory-autofill")) return;
    if (!IS_GM) return;
    const candidateIds = event?.invalidations?.legacyHpHydration
      || event?.candidateIds?.legacyHpHydration
      || [];
    if (!candidateIds.length) return;
    scheduleHPMemoryAutofill(150, sceneEpoch, {
      candidateIds,
      items: event?.allItems,
      itemsComplete: true,
      isCurrent: (epoch) => __isCurrentSceneOperation(epoch, "hp-memory-autofill-current"),
    });
  }, { filter: (event) => event.flags.legacyHpHydration });
} catch (e) {
  console.warn("[hpMemory] onChange subscribe failed", e);
}

    btnPrev.addEventListener("click", async () => {
    const sceneEpoch = currentSceneEpoch();
    const st = restoreReflexOrder(__latestInitiativeState || await getSceneState(),__activeLabelEntriesById);
    if (!__isCurrentSceneOperation(sceneEpoch, "navigation-click")) return;
    if (!st || !st.order || st.order.length === 0) return;
    const nextBase = advanceInitiativeState(st, -1);
    if (nextBase === st) return;
    const prevIdx = nextBase.current;
    const nextRound = nextBase.round;
    const cachedEntries = Array.from(__activeLabelEntriesById.values());
    const { collapsed } = __autoCollapseSnapshot(cachedEntries, nextBase);
    const next = { ...nextBase, collapsed };
    __latestInitiativeState = next;
    const activeId = next.order[next.current];
    __conditionNavigationHint = { activeId, current: prevIdx, round: nextRound, direction: -1 };
    const revision = ++__navigationRevision;
    __lastNavigationAt = Date.now();
    __scrollActiveOnNextRender = true;
    __initiativeDiag("navigation:intent", {
      direction: -1,
      activeId,
      round: nextRound,
      current: prevIdx,
      navigationRevision: revision,
    });
    syncActiveTurnLabel(activeId);
    __renderOptimisticNavigationState(next);
    prewarmSpeedCheckTurn(next);
    syncSpeedCheckTurn(next);

    queueNavigationState(next, sceneEpoch);
    try { delete document.__tbpZoomStamp; } catch {}

    if (revision !== __navigationRevision || !__isCurrentSceneOperation(sceneEpoch, "navigation-click")) return;
    if (activeId && !isLairId(activeId)) {
      queueSelectAndFocus(activeId, isAutoFocusEnabled(next));
    }

  });

  btnNext.addEventListener("click", async () => {
    const sceneEpoch = currentSceneEpoch();
    const st = __latestInitiativeState || await getSceneState();
    if (!__isCurrentSceneOperation(sceneEpoch, "navigation-click")) return;
    if (!st || !st.order || st.order.length === 0) return;
    const nextBase = advanceInitiativeState(st, 1);
    const nextIdx = nextBase.current;
    const nextRound = nextBase.round;
    const cachedEntries = Array.from(__activeLabelEntriesById.values());
    const { collapsed } = __autoCollapseSnapshot(cachedEntries, nextBase);
    const next = { ...nextBase, collapsed };
    __latestInitiativeState = next;
    const activeId = next.order[next.current];
    __conditionNavigationHint = { activeId, current: nextIdx, round: nextRound, direction: 1 };
    const revision = ++__navigationRevision;
    __lastNavigationAt = Date.now();
    __scrollActiveOnNextRender = true;
    __initiativeDiag("navigation:intent", {
      direction: 1,
      activeId,
      round: nextRound,
      current: nextIdx,
      navigationRevision: revision,
    });
    syncActiveTurnLabel(activeId);
    __renderOptimisticNavigationState(next);
    prewarmSpeedCheckTurn(next);
    syncSpeedCheckTurn(next);

    queueNavigationState(next, sceneEpoch);
    try { delete document.__tbpZoomStamp; } catch {}

    if (revision !== __navigationRevision || !__isCurrentSceneOperation(sceneEpoch, "navigation-click")) return;
    if (activeId && !isLairId(activeId)) {
      queueSelectAndFocus(activeId, isAutoFocusEnabled(next));
    }

  });

  resolveRenderRuntimeReady();
}
