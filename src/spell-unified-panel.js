import { fungalCriticalGuard, FUNGAL_HIT } from "./druidFungalBody.js";
import OBR from "@owlbear-rodeo/sdk";
import { canResumeCast, castResumeLabel, reactionTurn } from "./spellReactionResume.js";
import { glyphControls } from "./glyphVisual.js";
import { createSummonControls } from "./catalogueSummonsPanel.js";
import { iceWallPanel } from "./catalogueIcePanel.js";
import { gustPanel } from "./catalogueTerrainPanel.js";
import { cantripPanel } from "./catalogueCantripBranches.js";
import { floors, onFloorsChange, platformName } from "#platform";
import { thornPanel } from "./catalogueThornPanel.js";
import { recordedAttackPanel } from "./catalogueRecordedAttacksPanel.js";
import { frostPanel } from "./catalogueFrostPanel.js";
import { offerPlant } from "./catalogueNecroticEvents.js";
import { askGame } from "./gameQuestion.js";
import { ID } from "./constants.js";
import { theftMode, theftEndsCast } from "./spellTheft.js";
import { spellCastingLimit } from "./spellCastingLimits.js";
import { rageCastingBlock } from "./barbarianRage.js";
import {
  buildSpellUnifiedPanelContract,
  changeSpellPanelActiveAction,
  changeSpellPanelPhase,
  changeSpellPanelSpell,
  changeSpellPanelVariant,
  createSpellPanelSession,
  updateSpellPanelSession,
  withAssumedSaveOutcomes,
  SPELL_UNIFIED_PANEL_LANES,
} from "./spellUnifiedPanelCore.js";
import {
  isTeleportSpell,
  spellTeleportDestinationPosition,
} from "./spellTeleportCore.js";
import {
  executeSpellUnifiedArea,
  getSpellUnifiedAreaEligibility,
  SPELL_UNIFIED_AREA_STATUS,
  undoSpellUnifiedArea,
} from "./spellUnifiedAreaAdapter.js";
import {
  executeSpellUnifiedLifecycle,
  getSpellUnifiedLifecycleEligibility,
  SPELL_UNIFIED_LIFECYCLE_STATUS,
} from "./spellUnifiedLifecycleAdapter.js";
import {
  executeSpellUnifiedBoardTokenRecreate,
  executeSpellUnifiedBoardTokenStateUpdate,
  SPELL_UNIFIED_PERSISTENT_STATUS,
} from "./spellUnifiedPersistentAdapter.js";
import {
  buildSpellUnifiedActivePopoverRequest,
  buildSpellUnifiedActiveResolutionPayload,
  buildSpellUnifiedPreparedPopoverRequest,
  executeSpellUnifiedActiveAction,
  SPELL_UNIFIED_PREPARED_AREA_SPELL_IDS,
  SPELL_UNIFIED_ACTIVE_STATUS,
} from "./spellUnifiedActiveAdapter.js";
import { spellActionRunsDirectly } from "./spellPillActionsCore.js";
import {
  routeSpellUnifiedPanelOpenRequest,
  spellUnifiedPanelShouldAutoStartPlacement,
} from "./spellUnifiedPanelRoutingCore.js";
import {
  getSpellDefinition,
} from "./spells-srd.js";
import { shareOffer, resolveShare } from "./rangerShare.js";
import { psionicCost } from "./sorcererPsionic.js";
import { shadowCost } from "./sorcererShadow.js";
import { transpositionRecharge } from "./wizardConjuration.js";
import { resolveWard } from "./wizardWard.js";
import { overchannelZoneMaximum } from "./zoneTriggerNoticeCore.js";
import { currentReadiedCast, hasActiveSpellDamage, overchannelOffer, planOverchannel } from "./wizardOverchannel.js";
import { resolveDivination } from "./wizardDivination.js";
import { wizardBookDamageOptions } from "./wizardBookDamage.js";
import { planSpellCastCost, spellSlotChoices } from "./spellSlotSpendCore.js";
import { SHAPECHANGER } from "./wizardOptions.js";
import { DREAM_WALKER, STAR_MAP, THOUSAND_FORMS } from "./druidOptions.js";
import { planSpeciesSpellCost, speciesSpellCast, speciesSpellFeatureId } from "./speciesInnateSpellCore.js";
import { CONSULT } from "./ancestralGuardian.js";
import { EMPTY_BODY } from "./monkOptions.js";
import { monkCastEnds } from "./monkHandCore.js";
import { isWarlockSpell } from "./warlockOptions.js";
import { WRITING, signed } from "./warlockLinks.js";
import { warlockPact } from "./warlockPact.js";
import { CHAINS, chainsTarget } from "./warlockTargets.js";
import { spellRangeForCaster } from "./warlockChecks.js";
import { BLESSED, blessedCantrips } from "./paladinOptions.js";
import { acolyteCast } from "./clericNature.js";
import { DRUIDIC_WARRIOR, druidicChoices } from "./rangerOptions.js";
import { REINFORCEMENTS, MISTY_WANDERER } from "./rangerFeyMagic.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { featSpellcastingAbility } from "./featCatalog.js";
import { abilitySaveDC } from "./abilityModifiersCore.js";
import { fitPopoverToContent } from "./popoverFit.js";
import { planSpellReactionSpend } from "./spellReactionCore.js";
import { bardCastPatch } from "./bardCast.js";
import { authorityCast, voiceAllies, voiceReaction } from "./clericAuthority.js";
import { ORDER_LAW } from "./clericOptions.js";
import { chainCastRule } from "./chainLightningTargetingCore.js";
import { TWINNED, attackWithSaveRows, twinContract, twinAttackSession } from "./metamagicTwinned.js";
import { extendedTargetRange } from "./metamagicRange.js";
import { thrallTargets } from "./wizardThralls.js";
import { splitEnchantmentContract } from "./wizardSplit.js";
import { sculptLimit } from "./wizardSculpt.js";
import { castSaveAvailable, reconcileSavePicks, PHYSICAL_SAVE } from "./metamagicSaves.js";
import { BOMBARDMENT_NOTE } from "./sorcererOptions.js";
import { surgeRolls, surgeDamageDefaults } from "./wildMagicCast.js";
import { surgeMute, surgeBonusCast, surgeSwift, surgeVerbalBlock, EMPOWERED, castHasDamageRoll, SEEKING, seekingMiss, addRollMetamagic, CAREFUL, HEIGHTENED, DISTANT, mayCastSubtle, mayUseMetamagic, metamagicOffers, metamagicSpend } from "./metamagicCast.js";
import { elderOffer, elderSpend, elderCastBlock } from "./elderCast.js";
import { readiedHoldName } from "./reactionTrackerCore.js";
import { isCounterspell } from "./counterspellCore.js";
import { COUNTERSPELL_RESULT_CHANNEL, openCounterspellPopover } from "./counterspellLauncher.js";
import { createReactionPrompt, reactionPromptCandidates, reactionPromptEffectText } from "./reactionPromptView.js";
import { loadMonsterReactions, loadReactionSceneContext } from "./reactionSceneContext.js";
import { wardingInputs } from "./wardingManeuver.js";
import { bastionButtons, bastionFields, bastionInputs, bastionOffers } from "./bastionInputs.js";
import { validBastionRoll } from "./bastionDamage.js";
import { deflectInputs } from "./monkDefenseInputs.js";
import { songDefenseInput } from "./wizardSongDefense.js";
import { planReactionFeatureSpend, useReactionFeature } from "./reactionFeatureRuntime.js";
import { reactionTriggerEntry } from "./reactionTriggerCatalog.js";
import { isDamageRollReaction } from "./damageReactionCore.js";
import { spellPanelDamageTypes } from "./spellDamageDefenseCore.js";
import { MAGIC_MISSILE_SPELL_ID, parseMagicMissileDarts, withMaximumDarts } from "./magicMissileCore.js";
import { LIFE_TRANSFERENCE_SPELL_ID } from "./spellHpRelationCore.js";
import { characterTotalLevel } from "./transformationFormsCore.js";
import { transformationSpellFieldContext } from "./transformationSpellsCore.js";
import { PRISMATIC_SPRAY_SPELL_ID } from "./prismaticSprayRules.js";
import { sanitizeQuickActions } from "./quickActionsCore.js";
import {
  buildSpellCatalogEntries,
  createSpellUnifiedPanelSceneProvider,
} from "./spellUnifiedPanelSceneProvider.js";
import {
  cancelSpellAreaPlacementRequest,
  createSpellAreaPlacementRequestId,
  requestSpellAreaPlacement,
} from "./spellAreaPlacementClient.js";
import { SPELL_AREA_PLACEMENT_CHANNEL } from "./spellAreaPlacementCore.js";
import { spellBoardTokenPlacementPosition } from "./spellBoardTokenCore.js";
import { expandAnimatedObjectComposition } from "./animatedObjectsCore.js";
import { undoHistoryEntry, undoHistoryThrough } from "./history.js";
import { refreshConditionLabels } from "./conditions.js";
import { spellExecutionHistoryDetails } from "./spellExecutionHistoryCore.js";
import {
  requireAppliedEffectsMutation,
  getEffectsMutationSceneContext,
  runEffectsMutation,
} from "./effectsMutations.js";
import { currentSceneEpoch } from "./sceneEpoch.js";
import { createSceneLifecycleAdapter } from "./sceneLifecycle.js";
import { openTrackedPopover } from "./popoverDragHost.js";
import { openReferencePopover } from "./referencePopover.js";
import { spellActiveResolutionPopoverId } from "./spellActiveResolutionCore.js";
import { DELAYED_BLAST_FIREBALL_ID, DELAYED_BLAST_FIREBALL_POPOVER_HEIGHT } from "./delayedBlastFireballRules.js";
import {
  isSpellUnifiedPopupEvent,
  SPELL_UNIFIED_PANEL_POPUP_CHANNEL,
  SPELL_UNIFIED_PANEL_POPUP_STATUSES,
} from "./spellUnifiedPopupProtocol.js";
import {
  buildUnifiedPanelViewModel,
  renderSpellUnifiedPanel,
} from "./spellUnifiedPanelViewCore.js";
import { setIconContent } from "./iconGlyph.js";

const MODAL_ID = `${ID}/spells-modal`;
fitPopoverToContent({ id: MODAL_ID, selector: "#spell-unified-panel-root" });
const TOGGLE_CHANNEL = `${ID}/tracker-popover-toggle`;
const PREPARED_AREA_RESOLUTION_SPELL_IDS = new Set(SPELL_UNIFIED_PREPARED_AREA_SPELL_IDS);

function numeric(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function uniqueIds(values = []) {
  return Array.from(new Set(
    (Array.isArray(values) ? values : [])
      .map((value) => String(value || "").trim())
      .filter(Boolean),
  ));
}

function panelRouteFromLocation() {
  try {
    return routeSpellUnifiedPanelOpenRequest(
      Object.fromEntries(new URLSearchParams(globalThis.location?.search || "")),
    );
  } catch {
    return routeSpellUnifiedPanelOpenRequest();
  }
}

async function activePopoverAnchor(casterId) {
  const bounds = await OBR.scene.items.getItemBounds([casterId]).catch(() => null);
  const center = bounds?.center || null;
  const min = bounds?.min || null;
  if (!center || !min) return { left: 120, top: 120 };
  const screen = await OBR.viewport.transformPoint({ x: center.x, y: min.y })
    .catch(() => null);
  return Number.isFinite(screen?.x) && Number.isFinite(screen?.y)
    ? { left: screen.x, top: Math.max(12, screen.y - 12) }
    : { left: 120, top: 120 };
}

function casterOptions(items = []) {
  return items.map((item) => ({
    value: item.id,
    label: item.name || item.id,
  }));
}

function concentrationSummary(concentrations = {}) {
  return Object.entries(concentrations || {}).map(([key, info]) => {
    const storedName = String(info?.spellId || info?.name || key).trim();
    const displayName = getSpellDefinition(storedName)?.displayName || storedName;
    const targetIds = uniqueIds(info?.targets);
    return {
      key,
      // A readied spell's hold says so (lot T6e of docs/STUDIO_AZIONI_DI_TURNO.md): the confirmation that a new
      // concentration ends it names it «Palla di fuoco (azione preparata)».
      name: readiedHoldName(displayName, info),
      targetCount: targetIds.length,
    };
  });
}

function firstValidCaster(casters, preferred = "") {
  const ids = new Set(casters.map((item) => item.id));
  return ids.has(preferred) ? preferred : casters[0]?.id || "";
}

function slotOptions(contract) {
  return (contract?.presentation?.slot?.options || [])
    .map((option) => numeric(option.value))
    .filter((value) => value !== null);
}

function targetIdsForCandidates(ids, candidates) {
  const valid = new Set(candidates.map((candidate) => candidate.key));
  return uniqueIds(ids).filter((id) => valid.has(id));
}

function automaticTargetContextFor(
  contract,
  targetIds,
  candidates = [],
  targetContext = {},
) {
  const fields = contract?.presentation?.targeting?.workflow?.context?.fields;
  const automaticFields = (Array.isArray(fields) ? fields : [])
    .filter((field) => field?.automatic === true && field?.candidateValue);
  if (!automaticFields.length) return targetContext;
  const current = targetContext && typeof targetContext === "object"
    ? targetContext
    : {};
  const byId = new Map(
    (Array.isArray(candidates) ? candidates : [])
      .map((candidate) => [String(candidate?.key || candidate?.id || "").trim(), candidate])
      .filter(([id]) => id),
  );
  const next = { ...current };
  for (const targetId of uniqueIds(targetIds)) {
    const candidate = byId.get(targetId);
    const automaticValues = Object.fromEntries(
      automaticFields
        .map((field) => [field.id, candidate?.[field.candidateValue]])
        .filter(([, value]) => value !== undefined && value !== null && value !== ""),
    );
    if (Object.keys(automaticValues).length) {
      next[targetId] = {
        ...(current[targetId] && typeof current[targetId] === "object"
          ? current[targetId]
          : {}),
        ...automaticValues,
      };
    }
  }
  return next;
}

function pruneInactiveTargetContext(contract, targetContext = {}, outcomes = {}) {
  const fields = contract?.presentation?.targeting?.workflow?.context?.fields;
  const dependentFields = (Array.isArray(fields) ? fields : [])
    .filter((field) => field?.dependentOutcome?.primaryOutcome);
  if (!dependentFields.length || !targetContext || typeof targetContext !== "object") {
    return targetContext;
  }
  const next = { ...targetContext };
  for (const [targetId, rawContext] of Object.entries(targetContext)) {
    if (!rawContext || typeof rawContext !== "object") continue;
    const outcomeValue = outcomes?.[targetId] && typeof outcomes[targetId] === "object"
      ? outcomes[targetId].value
      : outcomes?.[targetId];
    const normalizedOutcome = String(outcomeValue ?? "").trim().toLocaleLowerCase("it");
    const context = { ...rawContext };
    let changed = false;
    for (const field of dependentFields) {
      const requiredOutcome = String(field.dependentOutcome.primaryOutcome || "")
        .trim()
        .toLocaleLowerCase("it");
      if (requiredOutcome && normalizedOutcome !== requiredOutcome
        && Object.prototype.hasOwnProperty.call(context, field.id)) {
        delete context[field.id];
        changed = true;
      }
    }
    if (changed) next[targetId] = context;
  }
  return next;
}

function messageForResult(result) {
  return result?.error?.message || "Applicazione non riuscita. Riprova.";
}

const AREA_FEEDBACK_MESSAGES = Object.freeze({
  "lane-not-supported": "Questo incantesimo non usa la procedura di area.",
  "zones-not-supported": "Le zone persistenti richiedono la gestione di area.",
  "tokens-not-supported": "Le pedine restano gestite dal pannello dedicato.",
  "active-action-not-supported": "L'azione attiva resta nel pannello dedicato.",
  "zone-trigger-not-supported": "Il trigger della zona resta nel pannello dedicato.",
  "prepared-resolution-not-supported": "La risoluzione preparata resta separata.",
  "child-zone-not-supported": "Le sottozone restano nel pannello dedicato.",
  "targeting-not-supported": "Targeting non collegabile al pannello adattivo.",
  "placement-not-supported": "La configurazione dell'area non è compatibile con questa procedura.",
  "placement-required": "Posiziona e conferma l'area prima di applicare.",
  "placement-not-confirmed": "L'area non è stata confermata.",
  "placement-stale": "La scena o l'area sono cambiate: ripeti il posizionamento.",
  "placement-target-lock-required": "Conferma i bersagli dell'area prima di applicare.",
  "placement-anchor-target-unavailable": "Il bersaglio primario non è più presente nella scena.",
  "target-lock-required": "Conferma i bersagli dell'area prima di applicare.",
  "targets-required": "Seleziona almeno un bersaglio.",
  "target-limit-exceeded": "Il numero di bersagli supera il limite dichiarato.",
  "teleport-destination-required": "Scegli un punto di arrivo valido.",
  "teleport-destination-out-of-range": "La destinazione supera la portata dell'incantesimo.",
  "passenger-not-allowed": "Questo incantesimo non consente un passeggero.",
  "passenger-limit-exceeded": "È consentito un solo passeggero.",
  "passenger-is-caster": "Il caster non può essere selezionato come passeggero.",
  "passenger-not-creature": "Il passeggero deve essere una creatura.",
  "passenger-not-adjacent": "Il passeggero deve essere adiacente al caster.",
  "passenger-out-of-range": "Il passeggero deve trovarsi entro 1,5 m dal caster.",
  "passenger-relative-position-missing": "La posizione relativa del passeggero non è disponibile.",
  "passenger-invalid": "Seleziona il passeggero nel controllo dedicato.",
  "primary-required": "Seleziona il bersaglio primario.",
  "primary-not-selected": "Il bersaglio primario deve appartenere alla selezione.",
  "outcomes-incomplete": "Registra un esito per ogni bersaglio.",
  "outcome-invalid": "Uno degli esiti non è riconosciuto.",
  "hp-required": "Inserisci il valore dei PF richiesto.",
  "hp-invalid": "Il valore dei PF non è valido.",
  "caster-required": "Seleziona il caster.",
  "slot-level-invalid": "Lo slot scelto non è valido.",
  "choice-required": "Scegli una variante.",
  "target-context-required": "Completa il contesto richiesto per i bersagli.",
  "scene-epoch-stale": "La scena è cambiata: ripeti la risoluzione.",
  "scene-epoch-mismatch": "La scena è cambiata: ripeti la risoluzione.",
  "target-missing": "Un bersaglio non è più presente nella scena.",
  "spatial-validation-failed": "La validazione spaziale non è riuscita.",
  "placement-geometry-missing": "La geometria del muro non è più disponibile: ripeti il posizionamento.",
  "prismatic-wall-placement-occupied": "Muro Prismatico: il posizionamento attraversa lo spazio di una creatura.",
  "primary-out-of-range": "Il bersaglio primario supera la portata.",
  "secondary-out-of-range": "Un bersaglio secondario supera il raggio dal primario.",
  "pairwise-distance-exceeded": "La distanza tra alcuni bersagli non è valida.",
  "caster-range-exceeded": "Un bersaglio supera la portata del caster.",
  "undo-unavailable": "L'ultima applicazione non è più disponibile per l'annullamento.",
  "undo-api-unavailable": "L'API condivisa di annullamento non è disponibile.",
  "undo-failed": "Annullamento non riuscito.",
  "command-invalid": "La configurazione dell'incantesimo non è completa.",
  "executor-failed": "Applicazione non riuscita.",
});

function areaMessageForResult(result) {
  const code = String(result?.errors?.[0]?.code || "").trim();
  // CAP-STABILIZE: why the spell refuses this creature, in the words of stabilizeSpellRules.js.
  if (code === "stabilize-target-invalid" && result.errors[0].message) return result.errors[0].message;
  // A spatial refusal keeps its reason in the message (spellAreaResolutionExecutor.js: the range, the destination).
  const spatialReason = code === "spatial-validation-failed" ? String(result.errors[0].message || "").trim() : "";
  return AREA_FEEDBACK_MESSAGES[spatialReason]
    || AREA_FEEDBACK_MESSAGES[code]
    || (result?.status === SPELL_UNIFIED_AREA_STATUS.NOOP
      ? "Nessuna modifica da applicare."
      : "Applicazione non riuscita.");
}

function buildContract(
  spellId,
  { phase = "", actionId = "", variant = "", slotLevel = null, castContext = {} } = {},
) {
  return buildSpellUnifiedPanelContract({
    spellId,
    phase,
    actionId,
    choiceValue: variant,
    castContext: {
      ...(castContext && typeof castContext === "object" ? castContext : {}),
      ...(slotLevel === null ? {} : { slotLevel }),
    },
  });
}

function initialState(contract, catalogEntries, sourceId, route = {}) {
  const unsupportedMessage = route.status === "unsupported"
    ? "L'incantesimo richiesto non ha un contratto disponibile nel pannello unificato."
    : "";
  return {
    contract,
    session: createSpellPanelSession({
      contract,
      casterId: route.session?.casterId || sourceId || "",
      ...(route.status === "ready" ? route.session : {}),
      ...(unsupportedMessage ? {
        feedback: { state: "error", message: unsupportedMessage },
      } : {}),
    }),
    catalogEntries,
    casters: [],
    // Which slot the cast spends: "" the rules' pick, "pact" Pact Magic, "none" no slot (spellSlotSpendCore.js).
    slotSource: route?.slotSource || "",
    // A quick launch: the saves of this spell start as failed. Switching spell in the panel drops it.
    assumedSaveOutcome: route?.assumedSaveOutcome || "",
    assumedSaveSpellId: route?.spellId || "",
    targetCandidates: [],
    teleportPassengerCandidateIds: [],
    concentrationSummary: [],
    activeOverview: [],
    sourceId,
    catalogState: {
      query: "",
      filter: "all",
      expanded: false,
      activeIndex: -1,
      loading: false,
    },
    targetFilters: {
      name: "",
      factions: [],
    },
    focusCatalog: false,
    loading: true,
    revision: 0,
    model: null,
    committing: false,
    lastAreaResult: null,
  };
}

export function bootSpellUnifiedPanel(
  documentRef = document,
  runtimeOverrides = {},
) {
  const root = documentRef.getElementById("spell-unified-panel-root");
  if (!root) return null;

  const sceneLifecycle = runtimeOverrides.sceneLifecycle
    || createSceneLifecycleAdapter({
      obr: runtimeOverrides.obr || OBR,
    });
  const ownsSceneLifecycle = !runtimeOverrides.sceneLifecycle;
  const provider = runtimeOverrides.provider
    || createSpellUnifiedPanelSceneProvider(OBR, { sceneLifecycle });
  const route = runtimeOverrides.route
    || (runtimeOverrides.routeRequest
      ? routeSpellUnifiedPanelOpenRequest(runtimeOverrides.routeRequest)
      : panelRouteFromLocation());
  let sourceId = runtimeOverrides.sourceId ?? route.sourceId ?? "";
  const catalogEntries = runtimeOverrides.catalogEntries
    || provider.getCatalogEntries?.()
    || buildSpellCatalogEntries();
  const initialSpellId = route.spellId || "";
  const grantId = speciesSpellFeatureId(route.quickActionId);
  // A grant belongs to one token in the scene that opened it, even across a refresh.
  let grantOwner = sourceId || route.session?.casterId || "";
  const firstContract = buildContract(initialSpellId, {
    phase: route.session?.phase || "",
    actionId: route.session?.activeActionId || "",
    variant: route.session?.variant || "",
    slotLevel: route.session?.slotLevel ?? null,
    castContext: route.session?.castContext || {},
  });
  const state = initialState(firstContract, catalogEntries, sourceId, route);
  let selectionWriteDepth = 0;
  let refreshTimer = null;
  let refreshInFlight = null;
  let refreshQueued = false;
  let destroyed = false;
  let unsubscribeSelection = null;
  let unsubscribeItems = null;
  let unsubscribeInitiativeState = null;
  let unsubscribePopup = null;
  let unsubscribeSceneLifecycle = null;
  let targetingSelectionSequence = 0;
  const pendingPlacementRequests = new Set();
  // Only panel casts opt into review. A repair or a stand-alone placement ends at ✓.
  let boardReview = "";
  const releaseBoardReview = () => {
    if (!boardReview) return;
    const requestId = boardReview;
    boardReview = "";
    void cancelSpellAreaPlacementRequest(requestId, {
      broadcast: runtimeOverrides.broadcast || OBR.broadcast,
    }).catch(() => false);
  };
  const acceptPlacementResult = (operation, requestId, result) => {
    const current = !destroyed && sceneLifecycle.isCurrent(operation)
      && state.session.placement?.requestId === requestId;
    if (result?.status === "confirmed" && result.context?.holdBoardPreview === true) {
      if (current) boardReview = requestId;
      else void cancelSpellAreaPlacementRequest(requestId, {
        broadcast: runtimeOverrides.broadcast || OBR.broadcast,
      }).catch(() => false);
    }
    return current;
  };
  let activePopupOperation = null;

  const sceneOperationId = (prefix = "spell-panel") => (
    `${prefix}:${Date.now().toString(36)}:${Math.random().toString(36).slice(2)}`
  );
  const sceneAvailable = () => sceneLifecycle.isReady();
  const captureSceneOperation = (prefix) => sceneLifecycle.capture({
    operationId: sceneOperationId(prefix),
  });

  const summons = createSummonControls({ obr: OBR, documentRef, root, captureSceneOperation,
    refresh: () => render(),
    isCurrent: op => !destroyed && sceneLifecycle.isCurrent(op) });
  const eligibleCasters = () => grantId ? state.casters.filter(item => item.id === grantOwner) : state.casters;
  const validCasterIds = () => eligibleCasters().map((item) => item.id);

  const usesPersistentCastAdapter = () => {
    const execution = state.contract?.execution || {};
    const activeActionId = String(
      state.session?.activeActionId || execution.selectedActionId || "",
    ).trim();
    if (activeActionId) return false;
    return execution.lane === SPELL_UNIFIED_PANEL_LANES.AREA_TRANSACTION
      || (execution.lane === SPELL_UNIFIED_PANEL_LANES.SPELL_LIFECYCLE
        && (execution.hasZones === true || execution.hasTokens === true));
  };

  const updateEligibility = () => {
    const areaEligibility = getSpellUnifiedAreaEligibility(
      state.contract,
      state.session,
    );
    const lifecycleEligibility = getSpellUnifiedLifecycleEligibility(state.contract);
    const eligibility = usesPersistentCastAdapter()
      ? areaEligibility
      : lifecycleEligibility;
    const sceneGate = sceneAvailable()
      ? null
      : {
        allowed: false,
        code: "scene-unavailable",
        message: "La scena è cambiata: riapri o attendi una nuova baseline.",
      };
    state.session = updateSpellPanelSession(state.session, {
      executionGate: {
        allowed: sceneGate ? sceneGate.allowed : eligibility.eligible,
        code: sceneGate ? sceneGate.code : eligibility.code,
        message: sceneGate ? sceneGate.message : eligibility.message,
      },
    });
  };

  // Spell slots (spellSlotSpendCore.js). A cast spends one only at its cast or prepare phase: never for an
  // active action, a zone trigger or a monster action.
  const slotSpendApplies = () => !state.session?.triggerRuntime
    && !String(state.session?.activeActionId || "").trim()
    && !state.session?.monsterActionContext
    // A readied spell's slot (or use) was spent at its hold (lot T6c of docs/STUDIO_AZIONI_DI_TURNO.md, P3).
    && !state.session?.readiedRelease;

  // The release of a readied spell (lot T6c, decisions P6, P8): the hold still on its caster, read again now; the
  // reaction spent (the GM confirms when it is used already); the hold ended in the cast's own command, its concentration
  // broken by its instance, so one Undo gives back the hold, its pill and the reaction. null: the release does not go.
  const askCast = (operation, question) => {
    const intent = () => JSON.stringify([state.session.casterId, state.contract?.spell?.id,
      state.session.targetIds, state.session.slotLevel, state.slotSource, state.session.phase,
      state.session.readiedRelease?.instanceId]);
    const initial = intent();
    if (runtimeOverrides.askCast) return runtimeOverrides.askCast(question);
    return askGame(runtimeOverrides.obr || OBR, {
      actorId: state.session.casterId, targetIds: state.session.targetIds,
      subject: castSpellName(), ...question,
      current: () => !destroyed && sceneLifecycle.isCurrent(operation) && intent() === initial,
    });
  };
  const spendRolls = (operation,caster,spell,sceneMetadata,elderCast=null) => {
    if (seeking || empowered) {
      try {
        const turn=sceneMetadata ? sceneMetadata[ID+"/state"] || {} : null;
        if (seeking) {
          if (!state.session.targetIds.includes(seeking.key)) throw new Error("Verifica il bersaglio di Incantesimo Mirato.");
          elderCast=addRollMetamagic(elderCast,caster,spell,turn,state.session,seeking.value,operation.operationId,SEEKING);
        }
        if (empowered) {
          if (!castHasDamageRoll(spell.id,state.session,state.model)) throw new Error("Verifica i danni di Incantesimo Potenziato.");
          elderCast=addRollMetamagic(elderCast,caster,spell,turn,state.session,empowered.value,operation.operationId,EMPOWERED);
        }
      } catch (error) {
        seeking=null;
        empowered=null;
        patchSession({feedback:{state:"error",message:error.message}},{clearFeedback:false});
        return null;
      }
    }

    return elderCast;
  };
  const prepareReadiedRelease = async (operation) => {
    const holdId = String(state.session?.readiedRelease?.instanceId || "").trim();
    const spell = getSpellDefinition(state.contract?.spell?.id);
    const [caster] = await OBR.scene.items.getItems([state.session.casterId]).catch(() => []);
    if (!sceneLifecycle.isCurrent(operation)) return null;
    const held = currentReadiedCast(caster,spell,state.session);
    if (!held || (held.overchannel===true)!==!!heldBoost) {
      patchSession({ feedback: { state: "error", message: "L'incantesimo preparato non c'è più: è svanito o è già stato rilasciato." } },
        { clearFeedback: false });
      return null;
    }
    const sceneMetadata = await Promise.resolve().then(() => OBR.scene.getMetadata()).catch(() => ({}));
    if (!sceneLifecycle.isCurrent(operation)) return null;
    const reaction = planSpellReactionSpend({ spellId: spell?.id, caster, initiativeState: sceneMetadata?.[`${ID}/state`], readiedRelease: true });
    if (reaction.alreadyUsed && !await askCast(operation, {
      title: "Reazione già usata", action: "Rilascia comunque",
    })) {
      patchSession({ feedback: { state: "info", message: "Rilascio annullato: reazione già usata." } }, { clearFeedback: false });
      return null;
    }
    const chosen=seeking || empowered;
    const rolls=spendRolls(operation,caster,spell,sceneMetadata);
    if (chosen && !rolls) return null;
    return {
      ...(rolls ? {elderCast:rolls} : {}),
      extraOperations: [
        ...reaction.operations,
        ...[rolls?.pointCost,rolls?.rollCost].filter(Boolean),
        { type: "concentration:break", casterIds: [state.session.casterId], reference: holdId, reason: "readied-release" },
      ],
      // What the release spends, beside its message and in the combat log: the reaction, never a slot.
      spellCost: [reaction.operations.length ? "reazione" : "",rolls?.spent].filter(Boolean).join(" · "),
      slotLevel: state.session.slotLevel,
    };
  };

  // An innate spell of the caster's species (speciesInnateSpellCore.js): the trait named by the quick action that
  // opened the panel ("species-spell:<trait id>"), for this spell. Its use is the cast's cost, its DC the cast's.
  const speciesCastFor = (caster, spellId) => {
    if (grantId && (!grantOwner || caster?.id !== grantOwner || spellId !== initialSpellId)) return null;
    const meta = caster?.metadata?.[`${ID}/meta`] || {};
    return speciesSpellCast({
      actionId: route?.quickActionId,
      card: meta.initiativeCard,
      resources: meta.classFeatureState?.resources,
      spellId, slotLevel:state.session.slotLevel,
    });
  };

  // Decision S3 of docs/STUDIO_TALENTI.md: a spell the caster knows only from a feat (Magic Initiate's, cast with a slot
  // too) takes the feat's DC; null for any other spell, which keeps the card's.
  const featCastDC = (caster, spellId) => {
    const card = caster?.metadata?.[`${ID}/meta`]?.initiativeCard || {};
    const ability = acolyteCast(card,spellId) ? "wis" : blessedCantrips(card.blessedCantrips).includes(spellId) && getEnabledClassFeatures(card).some(f=>f.id===BLESSED)
      ? "cha" : druidicChoices(card.rangerTraining).includes(spellId) && getEnabledClassFeatures(card).some(f=>f.id===DRUIDIC_WARRIOR)
      ? "wis" : featSpellcastingAbility(card, spellId);
    const dc = ability ? abilitySaveDC(card, ability) : null;
    return Number.isInteger(dc) ? dc : null;
  };

  // The Slot menu shows what the caster has left at each level; "Spendi" picks Pact Magic or no slot (a
  // ritual, a free cast). Hidden for a caster without slots.
  let sharedBond=null;
  let elderChoice="";
  let bookChoice="";
  let metamagicChoice="", metamagicState=null, seeking=null, empowered=null;
  const canShortenSummon = card => state.contract?.spell?.id==="tasha-evoca-folletto" &&
    slotSpendApplies() && getEnabledClassFeatures(card || {}).some(f=>f.id===REINFORCEMENTS);
  const setFeyMinute = checked => {
    const castContext={...state.session.castContext,feyMinute:checked};
    state.contract=buildContract(state.contract.spell.id,{...state.session,castContext});
    patchSession({castContext,durationTurns:state.contract.presentation.duration.defaultTurns});
  };
  let distantPlacementId="", distantStepDestination=null;
  let spellComponents = null;
  const savePicks = new Map();
  const sculptPicks=new Map();
  let sculptOwner="";
  const protectionLimit=()=>usesPersistentCastAdapter() ? sculptLimit(
    state.casters.find(c=>c.id===state.session?.casterId),getSpellDefinition(state.contract?.spell?.id),
    state.session,state.contract?.presentation) : 0;
  const withProtection=session=>sculptPicks.size ? {...session,sculptedIds:[...sculptPicks.keys()]} : session;
  let surgeDefaults = {};
  let overchannel=null;
  let heldBoost=null;
  const withDartDamage=session=>session.phase!=="prepare" && (overchannel || heldBoost)?.id===MAGIC_MISSILE_SPELL_ID
    ? withMaximumDarts(session) : session;
  let saveOwner = "";
  const saveOwnerKey = () => JSON.stringify([state.session?.casterId,state.contract?.spell?.id,state.session?.variant]);
  const metamagicTargets = () => {
    const {placement,teleportStep}=state.contract?.presentation || {};
    const targeting = {...state.contract?.presentation?.targeting,
      components:spellComponents?.[state.contract?.spell?.id]?.components,
      initialSave:castSaveAvailable(state.contract?.presentation),savePicks:[...savePicks.keys()]};
    if (teleportStep?.destinationRuleId) return {...targeting,stepRange:teleportStep.rangeMeters};
    const rule=placement?.rules?.[0];
    return rule?.origin==="point" && rule.range?.unit==="m" && rule.range.value>=1.5 &&
      ((rule.mode==="area" && !isTeleportSpell(state.contract.spell.id)) || state.contract.spell.id==="dimension-door")
      ? {...targeting,areaPoint:rule.range.value} : targeting;
  };
  const selectedMetamagic = () => {
    if (!metamagicChoice) return null;
    const caster=state.casters.find(c=>c.id===state.session?.casterId);
    return metamagicOffers(caster,getSpellDefinition(state.contract?.spell?.id),metamagicState,
      state.session,metamagicTargets()).find(o=>o.value===metamagicChoice);
  };
  const bookOffers = (caster,spell,cost) => {
    const meta=caster?.metadata?.[ID+"/meta"];
    const card=meta?.initiativeCard;
    if (!card?.characterBuild?.some(c=>c.subclassId==="mago-ordine-degli-scribi") ||
        !slotSpendApplies() || !spell?.level || state.session.phase==="resolve" || state.session.phase==="prepare" ||
        state.session.castContext?.ritual || state.session.castContext?.readied || speciesCastFor(caster,spell.id) ||
        ["shadow","psionic","none"].includes(state.slotSource)) return [];
    const payment=cost ?? planSpellCastCost({card,spellId:spell.id,sourceId:caster.id,
      action:card.quickActions?.find(a=>a.id===route?.quickActionId && a.spellId===spell.id),
      characterBuild:card.characterBuild,resources:meta.classFeatureState?.resources,
      spellLevel:spell.level,slotLevel:state.session.slotLevel,source:state.slotSource,phase:state.session.phase});
    return payment.operation ? wizardBookDamageOptions(card,spell,payment.slotLevel) : [];
  };
  const damageChoice=()=>{
    if (!bookChoice) return selectedMetamagic()?.transmutedType;
    const caster=state.casters.find(c=>c.id===state.session?.casterId);
    return bookOffers(caster,getSpellDefinition(state.contract?.spell?.id)).find(o=>o.value===bookChoice)?.transmutedType;
  };
  const setBookChoice=value=>{
    if (bookChoice===value) return;
    bookChoice=value;
    castDamageReactions=[];
    state.session={...state.session,ignoredDefenses:{}};
  };
  const twinRolls=new Map();
  const usingTwinAttacks=()=>selectedMetamagic()?.id===TWINNED && state.contract?.presentation?.outcomes?.mode==="attack";
  const usingTwinSaves=()=>selectedMetamagic()?.id===TWINNED && attackWithSaveRows(state.contract?.spell?.id);
  const setTwinOutcome=(ids,value,targetIds)=>{
    let guarded=false;
    for (const id of ids) {
      const normal=value==="critical" && fungalCriticalGuard(state.casters.find(item=>item.id===id));
      guarded ||= normal;
      const outcome=normal?"hit":value;
      if (twinRolls.get(id)?.outcome!==outcome) twinRolls.set(id,{outcome});
    }
    castDamageReactions=[];
    patchSession({targetIds,...(guarded?{feedback:{state:"info",message:FUNGAL_HIT}}:{})},{clearFeedback:!guarded});
  };
  const selectedDistant = () => selectedMetamagic()?.id===DISTANT;
  const withTransmutation = (session,transmutedType) => transmutedType
    ? {...session,castContext:{...session.castContext,transmutedType}} : session;
  const psionicPayment = (caster,operationId,reserved=0) => {
    const spellId=state.contract?.spell?.id;
    const action=caster?.metadata?.[ID+"/meta"]?.initiativeCard?.quickActions?.find(a=>a.id===route?.quickActionId && a.spellId===spellId);
    return psionicCost({caster,spellId,action,slotLevel:state.session.slotLevel,operationId,reserved,ritual:state.session.castContext?.ritual});
  };
  const decorateSpellSlotControls = (model) => {
    const slot = model?.context?.slot;
    if (!slot) return;
    if (state.session?.readiedRelease?.instanceId ||
        (state.session?.phase==="resolve" && state.session.activeConcentration?.instanceId)) {
      // The slot and its level belong to the hold. Only choices made at the roll remain.
      model.context.slot={...slot,visible:false};
      model.context.slotSpend={visible:false};
      metamagicChoice="";
      setBookChoice("");
      elderChoice="";
      sharedBond=null;
      return;
    }
    const caster = state.casters.find((item) => item.id === state.session?.casterId);
    const meta = caster?.metadata?.[`${ID}/meta`] || {};
    const candidateSpell=getSpellDefinition(state.contract?.spell?.id);
    const lawSlot=state.slotSource!=="psionic" && meta.initiativeCard?.characterBuild?.some(c=>c.subclassId==="chierico-dominio-dell-ordine") &&
      !state.session?.castContext?.ritual && !speciesCastFor(caster,candidateSpell?.id) &&
      !!planSpellCastCost({card:meta.initiativeCard,spellId:candidateSpell?.id,action:meta.initiativeCard.quickActions?.find(a=>a.id===route?.quickActionId && a.spellId===candidateSpell?.id),
        sourceId:caster.id,characterBuild:meta.initiativeCard.characterBuild,resources:meta.classFeatureState?.resources,
        spellLevel:candidateSpell?.level,slotLevel:state.session?.slotLevel,source:state.slotSource,phase:state.session?.phase}).slotLevel;
    const options=metamagicOffers(caster,candidateSpell,metamagicState,state.session,metamagicTargets())
      .filter(o=>state.slotSource!=="psionic" || o.id!=="stregone-metamagia-incantesimo-celato");
    if (!options.some(o=>o.value===metamagicChoice)) metamagicChoice="";
    if (options.length && !elderChoice) model.context.metamagic={options,value:metamagicChoice,disabled:state.committing || state.session.placement?.state==="pending",quickened:options.some(o=>o.value===metamagicChoice && o.id.endsWith("-rapido"))};
    const bookOptions=selectedMetamagic()?.transmutedType ? [] : bookOffers(caster,candidateSpell);
    if (!bookOptions.some(o=>o.value===bookChoice)) setBookChoice("");
    if (bookOptions.length) model.context.bookDamage={options:bookOptions,value:bookChoice,
      disabled:state.committing || state.session.placement?.state==="pending"};
    const swift = slotSpendApplies() && surgeSwift(caster,candidateSpell,state.session);
    if (swift && model.context.caster?.visible) model.context.caster={...model.context.caster,
      label:model.context.caster.label+" · Azione bonus"};
    const elder=!swift && !metamagicChoice && slotSpendApplies() && !state.session?.castContext?.readied && state.session?.phase!=="resolve" &&
      elderOffer(caster,candidateSpell,null,lawSlot);
    if (elder!==elderChoice) elderChoice="";
    if (elder) model.context.elder={offer:elder,checked:!!elderChoice,disabled:state.committing,
      law:elder.includes(ORDER_LAW),grave:state.contract?.spell?.id==="spare-the-dying"};
    if (canShortenSummon(meta.initiativeCard)) model.context.feySummon={
      checked:state.session.castContext?.feyMinute===true,disabled:state.committing};
    const offer=selectedMetamagic()?.id===TWINNED ? null : shareOffer(caster,state.contract,state.session);
    if (!offer || offer.instanceId!==sharedBond?.instanceId || offer.spellId!==sharedBond?.spellId) sharedBond=null;
    if (offer) model.context.companion={offer,checked:!!sharedBond,disabled:state.committing};
    // The feature fixes both the source and, for invocations, the casting level.
    const speciesCast = slotSpendApplies() ? speciesCastFor(caster, state.contract?.spell?.id) : null;
    if (speciesCast) {
      const uses = speciesCast.uses && !speciesCast.uses.unlimited && speciesCast.uses.current !== null
        ? ` · usi ${speciesCast.uses.current}/${speciesCast.uses.maximum}` : "";
      const dc = speciesCast.dc !== null ? ` · CD ${speciesCast.dc} (${speciesCast.abilityLabel})` : "";
      const ki = speciesCast.feature.innateSpell.ki;
      if (speciesCast.feature.id===SHAPECHANGER && model.targets) {
        model.targets.countLabel="Solo su di te";
        const selected=state.session.targetIds || [];
        if (selected.length===1 && selected[0]===caster?.id && model.targets.context?.visible) {
          model.targets.fixedSelf=true;
          model.targets.spatialLabel="Scegli una bestia di GS 1 o inferiore.";
          model.targets.outcomes={...model.targets.outcomes,save:null};
        }
        model.targets.limit={...model.targets.limit,maximum:1,effectiveMaximum:1,bypassable:false};
      }
      if (Number.isInteger(ki) && speciesCast.self && model.targets) {
        const ids = state.session.targetIds || [];
        model.targets.countLabel = ids.length === 1 && ids[0] === caster?.id ? "Solo il Monaco" : "Seleziona solo il Monaco";
        model.targets.limit = {...model.targets.limit,maximum:1,effectiveMaximum:1,bypassable:false};
      }
      const invocation = isWarlockSpell(speciesCast.feature);
      const cost = speciesCast.total ? `Arcano ${speciesCast.slotLevel}° · totali ${speciesCast.total.current}/${speciesCast.total.maximum}`
        : speciesCast.feature.innateSpell.pact ? "Patto + uso" : uses ? "Uso" : "Senza slot";
      const levels = speciesCast.feature.innateSpell.levels;
      if (levels) {
        slot.options = levels.map(entry=>({value:String(entry.slotLevel),label:entry.slotLevel+"° · "+entry.ki+" ki"}));
        slot.value = String(speciesCast.slotLevel);
      } else if (speciesCast.feature.id===SHAPECHANGER || speciesCast.feature.speciesId || speciesCast.feature.featId || speciesCast.feature.innateSpell.rangerFreeCast || speciesCast.feature.id===CONSULT || speciesCast.feature.id===DREAM_WALKER || speciesCast.psiCost || invocation || Number.isInteger(ki)) {
        slot.options = [{ value: String(speciesCast.slotLevel), label: `${speciesCast.slotLevel}°` }];
        slot.value = String(speciesCast.slotLevel);
      }
      model.context.slotSpend = {
        visible: true,
        label: "Spendi",
        value: "species",
        options: [{ value: "species", label: speciesCast.psiCost ? speciesCast.psiCost + uses + " · prova di Intelligenza" : Number.isInteger(ki)
          ? speciesCast.feature.name + " · " + (ki ? ki + " ki" : "gratis") + (speciesCast.self ? " · personale" : dc)
          : speciesCast.feature.innateSpell.rangerFreeCast ? speciesCast.feature.innateSpell.rangerFreeCast+" · senza slot"+uses
          : speciesCast.feature.id===SHAPECHANGER ? "Mutaforma"+uses
          : speciesCast.feature.id===STAR_MAP ? "Carta Celeste · senza slot"+uses
          : speciesCast.feature.id===DREAM_WALKER ? "Viandante dei Sogni · senza slot"+uses
          : speciesCast.feature.id===THOUSAND_FORMS ? "Mille Forme · senza slot"
          : speciesCast.feature.id===CONSULT ? "Consultare gli Spiriti · Saggezza · senza slot"+uses
          : invocation
          ? [cost + dc + uses, speciesCast.feature.innateSpell.note].filter(Boolean).join(" · ")
          : speciesCast.feature.featId ? (uses ? "Uso del talento" : "Talento a volontà") + dc + uses
          : `Uso di specie${dc}${uses}` }],
      };
      return;
    }
    const launch=meta.initiativeCard?.quickActions?.find(a=>a.id===route?.quickActionId && a.spellId===candidateSpell?.id);
    const ownCost=launch?.cost==="free" || launch?.cost==="uses" || state.session.castContext?.ritual;
    const choices = slotSpendApplies()
      ? spellSlotChoices({
        card:ownCost?null:meta.initiativeCard,spellId:candidateSpell?.id,
        characterBuild: meta.initiativeCard?.characterBuild,
        resources: meta.classFeatureState?.resources,
        spellLevel: getSpellDefinition(state.contract?.spell?.id)?.level,
      })
      : [];
    if (!choices.length) {
      model.context.slotSpend = { visible: false };
      return;
    }
    const standard = new Map(choices.filter((choice) => !choice.pact).map((choice) => [choice.value, choice]));
    slot.options = slot.options.map((option) => {
      const choice = standard.get(String(option.value));
      if (choice?.benefit && !state.slotSource) return option;
      return choice ? { ...option, label: `${option.label} · ${choice.current}/${choice.maximum}` } : option;
    });
    const wizardOffer=choices.find(c=>c.benefit && c.level===Number(state.session.slotLevel || candidateSpell?.level))?.benefit;
    if (!wizardOffer?.pool && state.slotSource==="standard") state.slotSource="";
    const pact = choices.find((choice) => choice.pact);
    const shadow=shadowCost({caster,spellId:candidateSpell?.id,slotLevel:state.session.slotLevel,
      action:meta.initiativeCard?.quickActions?.find(a=>a.id===route?.quickActionId && a.spellId===candidateSpell?.id)});
    const psionic=psionicPayment(caster);
    if (state.slotSource==="shadow" && candidateSpell?.id!=="darkness") state.slotSource="";
    model.context.slotSpend = {
      visible: slot.visible === true,
      label: "Spendi",
      value: state.slotSource,
      options: [
        { value: "", label: wizardOffer ? wizardOffer.label+" · senza slot" : "Automatico" },
        ...(wizardOffer?.pool ? [{value:"standard",label:"Slot di 3° · "+standard.get("3").current+"/"+standard.get("3").maximum}] : []),
        ...(pact ? [{ value: "pact", label: pact.label }] : []),
        ...(psionic || state.slotSource==="psionic" ? [{value:"psionic",label:psionic?.spent || "Stregoneria Psionica non disponibile"}] : []),
        ...(shadow || state.slotSource==="shadow" ? [{value:"shadow",label:shadow?"2 punti · Occhi dell’Oscuro":"Occhi dell’Oscuro non disponibile"}] : []),
        { value: "none", label: "Senza slot" },
      ],
    };
  };

  // Reads the caster again and returns the operations that spend the cost of the cast (a slot, or the uses of the
  // quick action that opened the panel); null when the GM cancels a cast with nothing left to spend.
  const prepareSpellSlotSpend = async (operation, resuming = "", denied = false) => {
    if (state.session?.readiedRelease) return prepareReadiedRelease(operation);
    if (!slotSpendApplies()) return { extraOperations: [] };
    const spell = getSpellDefinition(state.contract?.spell?.id);
    const [caster] = await OBR.scene.items.getItems([state.session.casterId]).catch(() => []);
    if (!sceneLifecycle.isCurrent(operation)) return null;
    const meta = caster?.metadata?.[`${ID}/meta`] || {};
    if (spell?.id==="tasha-evoca-folletto" && state.session.castContext?.feyMinute && !canShortenSummon(meta.initiativeCard)) {
      setFeyMinute(false);
      patchSession({feedback:{state:"error",message:"Rinforzi Fatati non è più disponibile. Verifica la concentrazione."}},{clearFeedback:false});
      return null;
    }
    const block = rageCastingBlock(meta) || spellCastingLimit(meta,spell?.id,resuming);
    if (block) {
      patchSession({ feedback: { state:"error", message:block } }, { clearFeedback:false });
      return null;
    }
    const quickActionId = String(route?.quickActionId || "").trim();
    const quickAction = quickActionId
      ? sanitizeQuickActions(meta.initiativeCard?.quickActions, { limit: 64, attackLimit: 64 })
        .find((action) => action.id === quickActionId && action.spellId === spell?.id) || null
      : null;
    const speciesCast = speciesCastFor(caster, spell?.id);
    if (speciesSpellFeatureId(quickActionId) && !speciesCast) {
      patchSession({ feedback: { state: "error", message: "Privilegio non più disponibile. Riapri il lancio da Capacità." } }, { clearFeedback: false });
      return null;
    }
    let targetOperation = null;
    const invocationId = speciesCast?.feature.sourceFeatureId || speciesCast?.feature.id;
    if (invocationId === WRITING) {
      const { data, limit } = warlockPact(meta.initiativeCard);
      const names = data.writing?.slice(0, limit) || [];
      const ids = state.session.targetIds || [];
      if (!names.length || ids.length > 1 || (ids.length && !signed(data,"writing",ids[0],limit))) {
        patchSession({ feedback:{ state:"error", message:"Seleziona un firmatario collegato a Scrittura Lontana o deseleziona per scrivere fuori scena." } }, { clearFeedback:false });
        return null;
      }
      if (!ids.length && !await askCast(operation, { title:"Scrittura Lontana", action:"Conferma",
        subject:"Hai scritto il messaggio per uno dei firmatari (" + names.join(", ") + ")?" })) return null;
      if (!sceneLifecycle.isCurrent(operation) || (state.session.targetIds || []).join() !== ids.join()) return null;
    }
    if (invocationId === CHAINS) {
      const ids = state.session.targetIds || [];
      const [target] = ids.length === 1 ? await OBR.scene.items.getItems(ids).catch(() => []) : [];
      if (!sceneLifecycle.isCurrent(operation)) return null;
      const check = chainsTarget(caster.id, target?.id, target?.metadata?.[`${ID}/meta`], meta.classFeatureState?.resources);
      if (check.error) {
        patchSession({ feedback:{ state:"error", message:check.error } }, { clearFeedback:false });
        return null;
      }
      if (check.confirm && !await askCast(operation, { title:"Tipo non disponibile", action:"Conferma",
        subject:(target.name || "Il bersaglio") + " è un celestiale, un immondo o un elementale?" })) return null;
      if (!sceneLifecycle.isCurrent(operation) || state.session.targetIds.length !== 1 || state.session.targetIds[0] !== target.id) return null;
      targetOperation = check.operation;
    }
    const shadow=state.slotSource==="shadow" && !speciesCast;
    const psionic=state.slotSource==="psionic" && !speciesCast;
    let cost = speciesCast
      ? planSpeciesSpellCost({ cast: speciesCast, sourceId: caster?.id, card: meta.initiativeCard,
        resources: meta.classFeatureState?.resources, phase: state.session.phase })
      : planSpellCastCost({
        card:meta.initiativeCard,spellId:spell?.id,
        action: quickAction,
        sourceId: caster?.id,
        characterBuild: meta.initiativeCard?.characterBuild,
        abilityModifiers: meta.initiativeCard?.abilityModifiers || null,
        resources: meta.classFeatureState?.resources,
        spellLevel: spell?.level,
        slotLevel: state.session.slotLevel,
        source: shadow || psionic || state.session.castContext?.ritual ? "none" : state.slotSource,
        phase: state.session.phase,
      });
    if (speciesCast && (cost.exhausted ||
      ([EMPTY_BODY,SHAPECHANGER].includes(speciesCast.feature.id) && state.session.targetIds.length !== 1) ||
      (speciesCast.self && state.session.targetIds.some(id => id !== caster.id)))) {
      patchSession({ feedback: { state: "error", message: cost.message || (speciesCast.feature.innateSpell.rangerFreeCast || speciesCast.feature.id===CONSULT ? "Lancia su te stesso." : Number.isInteger(speciesCast.feature.innateSpell.ki) ? "Questa capacità ha effetto solo sul Monaco." : "Questa capacità ha effetto solo su chi la usa.") } }, { clearFeedback: false });
      return null;
    }
    const book=bookChoice && bookOffers(caster,spell,cost).find(o=>o.value===bookChoice);
    if (bookChoice && !book) {
      setBookChoice("");
      patchSession({feedback:{state:"error",message:"Controlla il libro e lo slot scelto prima di cambiare il tipo di danno."}},{clearFeedback:false});
      return null;
    }
    if (cost.exhausted && !await askCast(operation, {
      title: cost.message, action: /slot/i.test(cost.message) ? "Lancia senza slot" : "Lancia comunque",
    })) {
      patchSession({ feedback: { state: "info", message: "Lancio annullato: niente da spendere." } }, { clearFeedback: false });
      return null;
    }
    // A reaction spell spends the caster's reaction with its slot (spellReactionCore.js), in combat only; so does a spell a
    // monster's reaction casts (27/11, "In response to taking damage, Ludmilla casts misty step": origin monster-reaction).
    const sceneMetadata = await Promise.resolve().then(() => OBR.scene.getMetadata()).catch(() => null);
    if (!sceneLifecycle.isCurrent(operation)) return null;
    const reaction = planSpellReactionSpend({ spellId: spell?.id, caster, initiativeState: sceneMetadata?.[`${ID}/state`],
      readiedRelease: String(route?.origin || "") === "monster-reaction" });
    if (reaction.alreadyUsed && !await askCast(operation, {
      title: "Reazione già usata", action: "Lancia comunque",
    })) {
      patchSession({ feedback: { state: "info", message: "Lancio annullato: reazione già usata." } }, { clearFeedback: false });
      return null;
    }
    const side = sideOfFaction(meta.attitude);
    const hostile = side !== "neutral" && state.targetCandidates?.some(target =>
      state.session.targetIds?.includes(target.key) && sideOfFaction(target.faction) === (side === "party" ? "enemy" : "party"));
    let companionId="";
    if (sharedBond) {
      const offer=sharedBond;
      try {
        companionId=await resolveShare(OBR,offer,state.contract,state.session);
        if (!sceneLifecycle.isCurrent(operation) || offer!==sharedBond) return null;
      } catch (error) {
        if (sceneLifecycle.isCurrent(operation)) patchSession({ feedback:{state:"error",message:error.message} },{clearFeedback:false});
        return null;
      }
    }
    if (distantStepDestination && state.session.teleportDestination && spell?.id==="xanathar-passo-del-tuono" &&
        (distantStepDestination.casterId!==caster?.id || !selectedDistant())) {
      distantStepDestination=null;
      patchSession({teleportDestination:null,feedback:{state:"error",message:"Distante non è più disponibile. Scegli una nuova destinazione."}},{clearFeedback:false});
      return null;
    }
    if (distantPlacementId && state.session.placement?.requestId===distantPlacementId && !selectedDistant()) {
      patchSession({placement:null,targetIds:[],outcomes:{},targetContext:{},
        feedback:{state:"error",message:"Distante non è più disponibile. Riposiziona l’area."}},{clearFeedback:false});
      return null;
    }
    const elderBlock=(!psionic && surgeVerbalBlock(caster,spell,state.session,spellComponents?.[spell?.id]?.components,selectedMetamagic()?.id))
      || elderCastBlock(caster,spell,sceneMetadata?.[ID+"/state"]);
    if (elderBlock) {
      patchSession({feedback:{state:"error",message:elderBlock}},{clearFeedback:false});
      return null;
    }
    let elderCast=null;
    if (metamagicChoice) {
      try {
        elderCast=metamagicSpend(caster,spell,sceneMetadata ? sceneMetadata[ID+"/state"] || {} : null,
          selectedMetamagic()?.id===TWINNED && Number.isInteger(cost.slotLevel)
            ? {...state.session,slotLevel:cost.slotLevel} : state.session,
          metamagicChoice,operation.operationId,metamagicTargets());
      } catch (error) {
        metamagicChoice="";
        patchSession({feedback:{state:"error",message:error.message}},{clearFeedback:false});
        return null;
      }
    } else if (elderChoice) {
      try {
        elderCast=elderSpend(caster,spell,sceneMetadata?.[ID+"/state"],elderChoice,speciesCast?null:cost);
      } catch (error) {
        elderChoice="";
        patchSession({feedback:{state:"error",message:error.message}},{clearFeedback:false});
        return null;
      }
    }
    if ((seeking || empowered) && !denied) {
      elderCast=spendRolls(operation,caster,spell,sceneMetadata,elderCast);
      if (!elderCast) return null;
    }    // A confirmation may have outlived the chosen feat, its DC or its available uses.
    if (speciesCast?.feature.featId) {
      const [current] = await OBR.scene.items.getItems([caster.id]).catch(() => []);
      if (!sceneLifecycle.isCurrent(operation)) return null;
      const latest = current?.metadata?.[`${ID}/meta`] || {};
      cost = planSpeciesSpellCost({cast:speciesCast, sourceId:caster.id, card:latest.initiativeCard,
        resources:latest.classFeatureState?.resources, phase:state.session.phase});
      if (cost.exhausted) {
        patchSession({ feedback: { state:"error", message:cost.message } }, { clearFeedback:false });
        return null;
      }
    }
    try {
      elderCast=surgeBonusCast(caster,spell,sceneMetadata ? sceneMetadata[ID+"/state"] || {} : null,state.session,elderCast);
    } catch (error) {
      patchSession({feedback:{state:"error",message:error.message}},{clearFeedback:false});
      return null;
    }
    if (shadow || psionic) {
      const reserved=[elderCast?.pointCost,elderCast?.rollCost].reduce((sum,op)=>
        op?.pool?.id==="stregone-punti-stregoneria" ? sum-op.adjustment.delta : sum,0);
      cost=psionic ? psionicPayment(caster,operation.operationId,reserved) : shadowCost({caster,spellId:spell?.id,slotLevel:state.session.slotLevel,action:quickAction,
        operationId:operation.operationId,reserved});
      if (!cost) {
        patchSession({feedback:{state:"error",message:psionic ? "Controlla i punti disponibili e il livello dell’incantesimo psionico." : "Occhi dell’Oscuro richiede 2 punti disponibili e un lancio di 2° livello."}},{clearFeedback:false});
        return null;
      }
    }
    cost=await resolveDivination(meta,spell,cost,question=>askCast(operation,question));
    if (!cost || !sceneLifecycle.isCurrent(operation)) return null;
    const ward=await resolveWard(caster,spell,cost.slotLevel ?? state.session.slotLevel,question=>askCast(operation,question));
    if (!ward || !sceneLifecycle.isCurrent(operation)) return null;
    const ends = monkCastEnds(caster, hostile);
    const surge = surgeRolls(caster,state.contract,state.session);
    if (surge) ends.push(surge.operation);
    if (overchannel) {
      try {
        const choice=overchannel;
        const session={...state.session,slotLevel:cost.slotLevel ?? state.session.slotLevel};
        const current=overchannelOffer(caster,spell,session);
        if (speciesCast || surge?.max || !current || current.uses!==choice.uses || current.level!==choice.level)
          throw new Error("Saturazione Magica è cambiata. Verifica il lancio.");
        const roll=choice.dice ? await askCast(operation,{title:"Saturazione Magica",action:"Applica",
          field:{integer:true,min:choice.dice,max:choice.dice*12,label:"Danni necrotici · "+choice.dice+"d12"}}) : 0;
        if (roll==null || !sceneLifecycle.isCurrent(operation) || overchannel!==choice) return null;
        ends.push(...planOverchannel(caster,spell,session,choice,roll,operation.operationId));
      } catch (error) {
        if (sceneLifecycle.isCurrent(operation)) patchSession({feedback:{state:"error",message:error.message}},{clearFeedback:false});
        return null;
      }
    }
    const featDC = speciesCast ? null : featCastDC(caster, spell?.id);
    return {
      authority:speciesCast ? null : authorityCast(caster,sceneMetadata?.[ID+"/state"],state.session,cost),
      extraOperations: [cost.operation, cost.slotOperation, cost.recovery, ward.operation, transpositionRecharge(caster,spell), cost.counterOperation, elderCast?.lawCost, elderCast?.pointCost, elderCast?.rollCost, targetOperation, ...ends, ...reaction.operations].filter(Boolean),
      ...(companionId?{companionId}:{}),
      // Reuse the guarded cast-time patch transported to all three executors.
      elderCast:elderCast || bardCastPatch(caster,sceneMetadata?.[ID+"/state"],spell,{
        phase:state.session.phase,actionId:quickActionId,innate:!!speciesCast,
        readied:state.session.castContext?.readied,ritual:state.session.castContext?.ritual || (state.slotSource==="none" && spell?.level>0),
      }),
      ...(book ? {bookDamage:book.transmutedType} : {}),
      spellCost: [cost.spent,book?.label,elderCast?.spent,elderChoice && "azione bonus",overchannel && "Saturazione Magica"].filter(Boolean).join(" · "),
      slotLevel: cost.slotLevel,
      ...(overchannel && state.session.castContext?.readied
        ? {castContext:{...cost.castContext,overchannel:true}}
        : cost.castContext ? {castContext:cost.castContext} : {}),
      ...(Number.isInteger(speciesCast?.dc) ? { spellSaveDC: speciesCast.dc } : featDC !== null ? { spellSaveDC: featDC } : {}),
    };
  };

  // A new concentration spell ends the one the caster keeps: the GM confirms first, as the quick actions do
  // (quickActionExecution.js). Read again at the cast; false when the GM keeps the old one.
  const confirmConcentrationReplacement = async (operation) => {
    // A release (lot T6c) ends its own hold: only another concentration is asked about.
    const releasedHoldId = String(state.session?.readiedRelease?.instanceId || "").trim();
    if ((!slotSpendApplies() && !releasedHoldId)
      || state.contract?.spell?.concentration !== true
      || state.contract?.presentation?.phase?.plan?.concentrationAction !== "replace") return true;
    const kept = await provider.getCasterConcentrations?.(state.session.casterId) || {};
    if (!sceneLifecycle.isCurrent(operation)) return false;
    const concentrations = releasedHoldId
      ? Object.fromEntries(Object.entries(kept).filter(([, entry]) => String(entry?.instanceId || "").trim() !== releasedHoldId))
      : kept;
    const names = Array.from(new Set(concentrationSummary(concentrations).map((entry) => entry.name)));
    if (!names.length) return true;
    if (await askCast(operation, {
      title: "Sostituire la concentrazione?", action: "Sostituisci",
      subject: names.join(", ") + " → " + castSpellName(),
    })) return true;
    patchSession({
      feedback: { state: "info", message: `Lancio annullato: la concentrazione resta su ${names.join(", ")}.` },
    }, { clearFeedback: false });
    return false;
  };

  // The session the cast runs with: a Pact Magic slot casts the spell at its own level, as the quick actions do;
  // an innate spell casts with the species trait's DC.
  const sessionAtSpentSlot = (slotSpend) => {
    let session = Number.isInteger(slotSpend?.slotLevel) && slotSpend.slotLevel !== state.session.slotLevel
      ? {
        ...state.session,
        slotLevel: slotSpend.slotLevel,
        castContext: { ...(state.session.castContext || {}), slotLevel: slotSpend.slotLevel },
      }
      : state.session;
    session=withDartDamage(withProtection(session));
    if(slotSpend?.elderCast?.twinned && (state.contract?.presentation?.outcomes?.mode==="attack" ||
      attackWithSaveRows(state.contract?.spell?.id)))
      session=twinAttackSession(session,twinRolls,state.contract.spell.id);
    session=withTransmutation(session,slotSpend?.bookDamage ?? slotSpend?.elderCast?.transmutedType);
    // The action on a later turn belongs to this cast, including a released hold.
    const boost=overchannel || heldBoost;
    if (boost && hasActiveSpellDamage(boost.id))
      session={...session,castContext:{...session.castContext,overchannel:true}};
    // Area commands take their cast context from the session, including placement.
    if (slotSpend?.castContext?.shadowDarkness)
      session={...session,castContext:{...session.castContext,shadowDarkness:slotSpend.castContext.shadowDarkness}};
    if (slotSpend?.elderCast?.empoweredSpell || slotSpend?.elderCast?.seekingSpell)
      session={...session,castContext:{...session.castContext,
        ...(slotSpend.elderCast.empoweredSpell?{empoweredSpell:true}:{}),
        ...(slotSpend.elderCast.seekingSpell?{seekingSpell:true}:{})}};
    if (slotSpend?.elderCast?.extendedSpell)
      session={...session,castContext:{...session.castContext,extendedSpell:true}};
    if (slotSpend?.elderCast?.distantSpell)
      session={...session,castContext:{...session.castContext,distantSpell:true}};
    return Number.isInteger(slotSpend?.spellSaveDC)
      ? { ...session, castContext: { ...(session.castContext || {}), spellSaveDC: slotSpend.spellSaveDC } }
      : session;
  };

  const spentText = (slotSpend) => (slotSpend?.spellCost ? ` · speso: ${slotSpend.spellCost}` : "");

  // The DC beside the save the cast asks for: a monster action's, a species spell's, otherwise the caster's own.
  const castSaveDC = () => {
    const caster = state.casters.find((item) => item.id === state.session?.casterId);
    const dc = state.session?.monsterActionContext?.spellcasting?.saveDC
      ?? speciesCastFor(caster, state.contract?.spell?.id)?.dc
      ?? featCastDC(caster, state.contract?.spell?.id)
      ?? caster?.metadata?.[`${ID}/meta`]?.initiativeCard?.spellSaveDC;
    return Number.isInteger(dc) && dc > 0 ? dc : null;
  };

  // Avvisi di reazione, lot R3b-5: the reactions to the cast's damage the GM added with Usa (Spirit Shield, Dampen
  // Elements...), lines above Lancia. The session keeps only its own fields: they live here, with the cast they belong
  // to (castDamageReactionsKey), and reach the preview and the command beside the session.
  let castDamageReactions = [];
  let castDamageReactionsKey = "";
  const castDamageReactionRequest = (row) => ({ reactionId: row.reactionId, reactorId: row.reactorId, reactorName: row.reactorName,
    featureId: row.featureId, targetId: row.targetId, ...(row.die ? {die:row.die} : {}),
    ...bastionFields(row),...(row.pact===true?{pact:true}:{}),
    ...(row.amount !== "" ? { amount: Number(row.amount) } : {}), ...(row.slotLevel !== "" ? { slotLevel: Number(row.slotLevel) } : {}) });
  const sessionWithDamageReactions = (session) => (castDamageReactions.length
    ? { ...session, damageReactions: castDamageReactions.map(castDamageReactionRequest) }
    : session);

  let glyphMode = "";
  // This checkbox only supplies the visual outcome of a table-resolved cast.
  const gust = gustPanel(documentRef,root);
  const cantrips = cantripPanel(documentRef,root);
  const thorns = thornPanel(documentRef,root,platformName==="vtt");
  const attackVisuals = recordedAttackPanel(documentRef,root);
  const iceWall = iceWallPanel(documentRef,root);
  const frost = frostPanel(documentRef,root);
  let mockeryConfirmed = "";
  const mockeryKey = () => state.contract?.spell?.id === "vicious-mockery"
    && state.contract.execution?.recordOnly && state.session.targetIds?.length === 1
    ? JSON.stringify([state.session.casterId, state.session.targetIds[0]]) : "";
  const targetsForCast = (session,twinned) => {
    if (twinned) return twinContract(state.contract);
    const caster=state.casters.find(c=>c.id===session?.casterId);
    return state.contract?.spell?.id==="animate-dead" ? thrallTargets(state.contract,caster,session)
      : splitEnchantmentContract(state.contract,caster,session);
  };
  const contractWithCasterRange = () => {
    const contract = targetsForCast(state.session,selectedMetamagic()?.id===TWINNED);
    const targeting = contract?.presentation?.targeting;
    const distantSpell=selectedDistant();
    if (distantSpell && contract?.presentation?.teleportStep) {
      const step=contract.presentation.teleportStep;
      return {...contract,presentation:{...contract.presentation,teleportStep:{...step,rangeMeters:step.rangeMeters*2}}};
    }
    if (distantSpell && contract?.spell?.id==="dimension-door") {
      const {placement,teleport}=contract.presentation;
      const rangeMeters=teleport.rangeMeters*2;
      const rules=placement.rules.map(rule=>({...rule,range:{...rule.range,value:rangeMeters},
        note:"Scegli una destinazione entro "+rangeMeters+" metri. Il DM verifica che lo spazio sia libero."}));
      return {...contract,presentation:{...contract.presentation,placement:{...placement,rules},teleport:{...teleport,rangeMeters},
        targeting:{...targeting,spatialRules:{...targeting.spatialRules,maxMeters:rangeMeters}}}};
    }
    if (distantSpell && targeting?.spatialRules?.mode==="primary-and-secondary-range") {
      const spatialRules=chainCastRule({distantSpell},targeting.spatialRules);
      const primaryTarget={...targeting.primaryTarget,rangeMeters:spatialRules.primaryRangeMeters};
      return {...contract,presentation:{...contract.presentation,targeting:{...targeting,spatialRules,primaryTarget}}};
    }
    if (distantSpell && targeting?.spatialRules?.mode==="caster-range") {
      const rule=targeting.spatialRules;
      const maxMeters=extendedTargetRange(getSpellDefinition(contract.spell.id),rule.maxMeters,{distantSpell});
      return {...contract,presentation:{...contract.presentation,targeting:{...targeting,spatialRules:{...rule,maxMeters}}}};
    }
    if ((!distantSpell && !["eldritch-blast","spare-the-dying"].includes(contract?.spell?.id)) || !targeting?.casterRange) return contract;
    const caster = state.casters.find(item => item.id === state.session?.casterId);
    const card = caster?.metadata?.[`${ID}/meta`]?.initiativeCard;
    const normal = spellRangeForCaster(contract.spell.id, targeting.casterRange.maxMeters, card);
    const maxMeters = extendedTargetRange(getSpellDefinition(contract.spell.id),normal,{distantSpell});
    return { ...contract, presentation: { ...contract.presentation, targeting: {
      ...targeting, casterRange: { ...targeting.casterRange, maxMeters },
    } } };
  };
  const render = () => {
    if (destroyed) return null;
    const placement = state.session.placement;
    if (boardReview && (placement?.requestId !== boardReview || !placement.confirmed
      || placement.casterId !== state.session.casterId || placement.spellId !== state.session.spellId
      || state.session.commitState?.state === "committed")) releaseBoardReview();
    const assumedSaveOutcome = state.contract?.spell?.id === state.assumedSaveSpellId ? state.assumedSaveOutcome : "";
    state.session = withAssumedSaveOutcomes(state.session, state.contract, assumedSaveOutcome);
    const limit=protectionLimit();
    if (sculptPicks.size) {
      if (sculptOwner!==saveOwnerKey()) sculptPicks.clear();
      state.session=reconcileSavePicks(state.session,{limit},sculptPicks);
    }
    if (savePicks.size) {
      if (saveOwner !== saveOwnerKey()) savePicks.clear();
      state.session = reconcileSavePicks(state.session, selectedMetamagic(), savePicks);
    }
    const paired=usingTwinAttacks() || usingTwinSaves();
    for(const id of twinRolls.keys()) if (!paired || !state.session.targetIds.includes(id)) twinRolls.delete(id);
    if (usingTwinSaves()) for (const id of state.session.targetIds) {
      if (!["failed","passed"].includes(state.session.outcomes?.[id])) twinRolls.delete(id);
      else if (!twinRolls.has(id)) twinRolls.set(id,{outcome:"hit"});
    }
    const actor=state.casters.find(c=>c.id===state.session?.casterId);
    const surge = surgeRolls(actor,state.contract,state.session);
    const held=currentReadiedCast(actor,state.contract?.spell,state.session);
    heldBoost=held?.overchannel===true ? {max:true,id:state.contract.spell.id,level:held.slotLevel} : null;
    const eligible=slotSpendApplies() && !surge?.max && !paired && !empowered &&
      overchannelOffer(actor,state.contract?.spell,state.session);
    const overOffer=eligible && !speciesCastFor(actor,eligible.id) ? eligible : null;
    if (overchannel) {
      if (!overOffer || overchannel.casterId!==overOffer.casterId || overchannel.id!==overOffer.id ||
          overchannel.uses!==overOffer.uses || overchannel.uncertain!==overOffer.uncertain) overchannel=null;
      else if (overchannel.level!==overOffer.level) overchannel=overOffer;
    }
    const zoneMaximum=overchannelZoneMaximum(actor,state.contract?.spell?.id,state.session.triggerRuntime);
    if (surge?.max || overchannel || heldBoost || zoneMaximum!==null || Object.keys(surgeDefaults).length) {
      const proposed=surgeDamageDefaults(overchannel || heldBoost || surge,paired ? {...state.session,twinAttacks:true} : state.session,surgeDefaults);
      if (zoneMaximum!==null && proposed.hpValues.damage==null)
        proposed.defaults.damage=proposed.hpValues.damage=zoneMaximum;
      surgeDefaults=proposed.defaults;
      state.session={...state.session,hpValues:proposed.hpValues};
    }
    const displaySession=paired ? twinAttackSession(state.session,twinRolls,state.contract.spell.id) : state.session;
    const model = buildUnifiedPanelViewModel({
      contract: contractWithCasterRange(),
      session: sessionWithDamageReactions(withTransmutation(withDartDamage(withProtection(displaySession)),damageChoice())),
      assumedSaveOutcome,
      catalogEntries: state.catalogEntries,
      catalogState: {
        ...state.catalogState,
        loading: state.loading,
      },
      selectedCatalogKey: state.contract?.spell?.id,
      casterOptions: casterOptions(eligibleCasters()),
      castSaveDC: castSaveDC(),
      targetCandidates: state.targetCandidates,
      teleportPassengerCandidateIds: state.teleportPassengerCandidateIds,
      targetFilters: state.targetFilters,
      concentrationSummary: state.concentrationSummary,
      activeOverview: state.activeOverview,
    });
    decorateSpellSlotControls(model);
    if (surge?.save && model.targets?.outcomes?.save?.label) {
      const save=model.targets.outcomes.save;
      model.targets.outcomes.save={...save,label:save.label+" con svantaggio"};
    }
    if (surge?.max) {
      const field=model.effects?.fields?.find(f=>["damage","twin0","primaryDamage"].includes(f.id));
      if (field) field.hint=["Impulso · danni massimi",field.hint?.replace(BOMBARDMENT_NOTE,"").trim()].filter(Boolean).join(" · ");
      else if (model.context.caster?.visible) model.context.caster={...model.context.caster,label:model.context.caster.label+" · Danni massimi"};
    }
    const option = selectedMetamagic();
    if (option?.id===TWINNED) {
      model.targets.limit.bypassable=false;
      if (usingTwinSaves()) for (const target of model.targets.candidates) {
        const row=twinRolls.get(target.key);
        if (row && target.selected) target.saveMetamagic={picked:row.outcome==="critical",physical:true,label:"Critico"};
      }
      if (state.session.targetIds.length!==2) model.workflow={...model.workflow,disabled:true};
    }
    if (limit && model.targets?.outcomes?.visible) {
      for (const target of model.targets.candidates) {
        if (!target.selected || target.eligible===false || target.key===state.session.casterId ||
            target.outcome?.value==="immune" || target.saveMetamagic || savePicks.has(target.key)) continue;
        const picked=sculptPicks.has(target.key);
        if (picked || sculptPicks.size<limit) target.sculpt={picked};
      }
    }
    if ([CAREFUL,HEIGHTENED].includes(option?.id) && model.targets?.outcomes?.visible) {
      for (const target of model.targets.candidates) {
        if (!target.selected || target.eligible === false || target.outcome?.value === "immune") continue;
        if (sculptPicks.has(target.key)) continue;
        const picked = savePicks.has(target.key);
        if (picked || savePicks.size < option.limit) {
          target.saveMetamagic = option.id === HEIGHTENED
            ? {picked, physical:true, label:picked ? "Svantaggio" : "Intensifica"}
            : {picked, label:picked ? "Protetto" : target.sculpt ? "Preciso" : "Proteggi"};
        }
      }
    }
    const spellId = state.contract?.spell?.id;
    const attackMode = model.targets?.outcomes?.mode;
    const touch = spellId==="contagion" && option?.id===TWINNED;
    const saveAttack = touch || attackWithSaveRows(spellId) || spellId==="ray-of-enfeeblement";
    const attack = saveAttack || attackMode==="attack" || attackMode==="attack-and-save";
    const missRows = attack ? model.targets.candidates.filter(row =>
      seekingMiss(row,state.session,attackMode,saveAttack)) : [];
    if (seeking && (!state.session.targetIds.includes(seeking.key) || !attack ||
      (attackMode==="attack-and-save" && seeking.key!==state.session.primaryTargetId))) seeking=null;
    const damageRoll=!surge?.max && castHasDamageRoll(spellId,displaySession,model);
    const canEmpower=damageRoll && !overchannel && !heldBoost && zoneMaximum===null;
    const darts=model.targets?.context?.magicMissile;
    if (overOffer && (state.session.castContext?.readied || hasActiveSpellDamage(spellId))) {
      model.effects.overchannel={...overOffer,picked:!!overchannel};
    } else if (overOffer && darts?.targets.length && model.targets.context.visible) {
      darts.overchannel={...overOffer,picked:!!overchannel};
      if (overchannel) for (const target of darts.targets) {
        const manual=parseMagicMissileDarts(state.session.targetContext?.[target.key]?.darts);
        target.manualValues=manual?.length ? manual : target.values.map(()=>null);
      }
    } else if (overOffer && model.effects?.visible && model.effects.fields.some(f=>["damage","primaryDamage"].includes(f.id)) &&
        (damageRoll || overchannel)) {
      model.effects.overchannel={...overOffer,picked:!!overchannel};
    }
    if (!canEmpower) empowered=null;
    if ((seeking || missRows.length || canEmpower) && !elderChoice) {
      const caster=state.casters.find(item=>item.id===state.session.casterId);
      const rollOffers=(rollOption,other)=>metamagicOffers(caster,getSpellDefinition(spellId),metamagicState,state.session,
        {rollOption,reserved:[option,other]});
      const offers=seeking || missRows.length ? rollOffers(SEEKING,empowered) : [];
      if (seeking && !offers.some(o=>o.value===seeking.value)) seeking=null;
      if (canEmpower) {
        const choices=rollOffers(EMPOWERED,seeking);
        if (empowered && !choices.some(o=>o.value===empowered.value)) empowered=null;
        model.effects.empowered=choices.filter(o=>!empowered || o.value===empowered.value)
          .map(o=>({...o,picked:!!empowered}));
      }
      if ((seeking || empowered) && model.context.metamagic) model.context.metamagic.disabled=true;
      for (const row of seeking ? model.targets.candidates.filter(t=>t.key===seeking.key) : missRows) {
        row.seeking=offers.filter(o=>!seeking || o.value===seeking.value)
          .map(o=>({...o,picked:!!seeking}));
      }
    }
    state.model = model;
    renderSpellUnifiedPanel(documentRef, root, model, callbacks);
    gust.render(state);
    cantrips.render(state);
    thorns.render(state);
    attackVisuals.render(state);
    frost.render(state);
    if (state.contract?.spell?.id === "blight") {
      void offerPlant(OBR,root,state,captureSceneOperation,op=>!destroyed && sceneLifecycle.isCurrent(op))
        .catch(error=>console.warn("[inaridire] oggetto",error));
    }
    iceWall.render(state);
    const key = mockeryKey();
    if (key !== mockeryConfirmed) mockeryConfirmed = "";
    if (key) {
      const field = documentRef.createElement("label");
      const check = documentRef.createElement("input");
      check.type = "checkbox";
      check.id = "mockery-visual-failed";
      check.checked = key === mockeryConfirmed;
      check.disabled = state.committing;
      check.onchange = () => { mockeryConfirmed = check.checked ? key : ""; };
      field.append(check, " Ha sentito e fallito il TS · solo effetto visivo");
      root.querySelector(".unified-target-filters")?.after(field);
    }
    void summons.render(state).catch(error => console.warn("[evocazioni] pannello", error));
    if (state.contract?.spell?.id !== "glyph-of-warding") glyphMode = "";
    else glyphControls(documentRef, root, glyphMode, value => { glyphMode = value; render(); }, async () => {
      const op = captureSceneOperation("glyph-release");
      const ids = await OBR.player.getSelection();
      if (ids.length !== 1) throw Error("Seleziona un intruso sulla mappa");
      const [intruder] = await OBR.scene.items.getItems(ids);
      if (!intruder?.position || intruder.layer !== "CHARACTER") throw Error("Seleziona una creatura");
      const { emitMatchedSpellVisual } = await import("./embersMatchedVisualRenderer.js");
      if (await OBR.player.getRole() !== "GM" || !sceneLifecycle.isCurrent(op)) return;
      const start = intruder.position;
      await emitMatchedSpellVisual({ spellId: "glyph-of-warding", casterId: state.session.casterId, targetIds: ids,
        preview: state.session.placement?.preview || { start, end: start, type: "circle" },
        eventId: op.operationId, facts: { cue: "stored" }, persistent: false, sceneEpoch: currentSceneEpoch() });
      glyphMode = "";
      state.catalogState = { ...state.catalogState, expanded: true, query: "", activeIndex: -1 };
      state.focusCatalog = true;
      state.glyphIntruder = intruder.id;
      render();
    });
    syncCastReaction();
    if (state.focusCatalog) {
      const input = root.querySelector("[role=combobox]");
      input?.focus();
      input?.setSelectionRange?.(input.value.length, input.value.length);
      state.focusCatalog = false;
    }
    return model;
  };

  const activeOverviewForSession = () => {
    const instanceId = String(state.session?.activeInstanceId || "").trim();
    if (!instanceId) return null;
    return state.activeOverview.find((overview) => (
      String(overview?.instanceId || "").trim() === instanceId
    )) || null;
  };

  const activeActionForSession = () => {
    const overview = activeOverviewForSession();
    const actionId = String(state.session?.activeActionId || "").trim();
    if (!overview || !actionId) return { overview: null, action: null };
    return {
      overview,
      action: (Array.isArray(overview.actions) ? overview.actions : [])
        .find((candidate) => String(candidate?.id || "").trim() === actionId) || null,
    };
  };

  const closeActiveResolutionPopover = async () => {
    const { overview, action } = activeActionForSession();
    const popoverId = action?.type === "resolve"
      ? buildSpellUnifiedPreparedPopoverRequest(overview).id
      : spellActiveResolutionPopoverId(
        overview?.instanceId,
        state.session?.activeActionId,
      );
    if (!popoverId) return;
    const closePopover = runtimeOverrides.closePopover
      || ((id) => OBR.popover.close(id));
    await Promise.resolve(closePopover(popoverId)).catch(() => {});
  };

  const openActiveResolution = async (payload) => {
    if (typeof runtimeOverrides.openActiveResolution === "function") {
      return runtimeOverrides.openActiveResolution(payload);
    }
    const request = buildSpellUnifiedActivePopoverRequest(payload);
    await openTrackedPopover({
      id: request.id,
      url: request.url,
      width: request.width,
      height: request.height,
      anchorReference: "POSITION",
      anchorPosition: await activePopoverAnchor(payload?.casterId),
      anchorOrigin: { horizontal: "LEFT", vertical: "TOP" },
      transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
      disableClickAway: true,
      marginThreshold: 8,
      hidePaper: true,
    });
  };

  const openDelayedBlastFireballResolution = async (overview, pendingTermination) => {
    const context = overview?.context || overview || {};
    const instanceId = String(overview?.instanceId || context.instanceId || "").trim();
    const casterId = String(context.casterId || "").trim();
    if (!instanceId || !casterId) throw new Error("delayed-blast-fireball-terminal-context-required");
    const actionId = `${DELAYED_BLAST_FIREBALL_ID}:detonate`;
    const popoverId = spellActiveResolutionPopoverId(instanceId, actionId);
    const payload = {
      type: `${ID}/delayed-blast-fireball-terminal-resolution`,
      version: 1,
      spellId: DELAYED_BLAST_FIREBALL_ID,
      spellName: context.name || overview?.name || "Palla di fuoco ritardata",
      instanceId,
      casterId,
      casterName: context.casterName || overview?.casterName || "",
      castContext: context.castContext || {},
      pendingTermination: pendingTermination?.pendingTermination
        || pendingTermination
        || context.pendingTermination
        || null,
      sceneEpoch: currentSceneEpoch(),
      actionId,
      popoverId,
    };
    if (typeof runtimeOverrides.openDelayedBlastFireballResolution === "function") {
      return runtimeOverrides.openDelayedBlastFireballResolution(payload);
    }
    await openTrackedPopover({
      id: popoverId,
      url: `/delayed-blast-fireball-resolution.html?payload=${encodeURIComponent(JSON.stringify(payload))}`,
      width: 360,
      height: DELAYED_BLAST_FIREBALL_POPOVER_HEIGHT,
      anchorReference: "POSITION",
      anchorPosition: await activePopoverAnchor(casterId),
      anchorOrigin: { horizontal: "LEFT", vertical: "TOP" },
      transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
      disableClickAway: true,
      marginThreshold: 8,
      hidePaper: true,
    });
  };

  const openPreparedResolution = async (overview) => {
    if (typeof runtimeOverrides.openPreparedResolution === "function") {
      return runtimeOverrides.openPreparedResolution(overview);
    }
    const request = buildSpellUnifiedPreparedPopoverRequest(overview);
    const casterId = overview?.context?.casterId || overview?.casterId;
    await openTrackedPopover({
      id: request.id,
      url: request.url,
      width: request.width,
      height: request.height,
      anchorReference: "POSITION",
      anchorPosition: await activePopoverAnchor(casterId),
      anchorOrigin: { horizontal: "LEFT", vertical: "TOP" },
      transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
      disableClickAway: true,
      marginThreshold: 8,
      hidePaper: true,
    });
  };

  const clearSelection = async () => {
    const operation = captureSceneOperation("spell-panel-selection-clear");
    if (!sceneLifecycle.isCurrent(operation)) return false;
    selectionWriteDepth += 1;
    try {
      await provider.setSelection?.([], true);
      return sceneLifecycle.isCurrent(operation);
    } finally {
      selectionWriteDepth -= 1;
    }
  };

  const writeSelection = async (ids) => {
    const operation = captureSceneOperation("spell-panel-selection-write");
    if (!sceneLifecycle.isCurrent(operation)) return false;
    selectionWriteDepth += 1;
    try {
      await provider.setSelection?.(ids, true);
      return sceneLifecycle.isCurrent(operation);
    } finally {
      selectionWriteDepth -= 1;
    }
  };

  const patchSession = (patch, { clearFeedback = true } = {}) => {
    if (patch?.attackOutcome === "critical" || (patch?.primaryTargetId && patch.attackOutcome === undefined
      && state.session.attackOutcome === "critical")) {
      const ids = patch.targetIds ?? state.session.targetIds;
      const targetId = patch.primaryTargetId || state.session.primaryTargetId || (ids?.length === 1 ? ids[0] : "");
      if (targetId && fungalCriticalGuard(state.casters.find(item => item.id === targetId))) {
        patch = { ...patch, attackOutcome: "hit", feedback: { state: "info", message: FUNGAL_HIT },
          commitState: { state: "idle" } };
        clearFeedback = false;
      }
    }
    const normalizedPatch = automaticTargetContextFor(
      state.contract,
      patch?.targetIds === undefined ? state.session.targetIds : patch.targetIds,
      state.targetCandidates,
      patch?.targetContext === undefined
        ? state.session.targetContext
        : patch.targetContext,
    );
    state.session = updateSpellPanelSession(state.session, {
      ...patch,
      targetContext: normalizedPatch,
      ...(clearFeedback ? {
        feedback: { state: "idle" },
        commitState: { state: "idle" },
      } : {}),
    });
    state.revision += 1;
    render();
  };

  const targetingSelectionMode = () => String(
    state.contract?.presentation?.targeting?.spatialRules?.selectionMode || "",
  ).trim();

  const usesPrimarySecondarySelection = () => (
    targetingSelectionMode() === "primary-then-secondary"
  );

  const targetingSelectionFeedback = (errors = []) => {
    const spatial = contractWithCasterRange()?.presentation?.targeting?.spatialRules || {};
    if (errors.includes("primary-out-of-range")) {
      return `Il bersaglio primario supera la portata di ${spatial.primaryRangeMeters || ""} m. Scegli lo stesso bersaglio di nuovo per ignorarla.`;
    }
    if (errors.includes("secondary-out-of-range")) {
      return `Seleziona i bersagli secondari entro ${spatial.secondaryRangeMeters || ""} m dal primario.`;
    }
    if (errors.includes("secondary-limit-exceeded")) {
      return "Il numero massimo di bersagli secondari è già selezionato.";
    }
    return "La selezione dei bersagli non è compatibile con il raggio dell'incantesimo.";
  };

  const validateTargetSelection = async (input) => {
    try {
      if (selectedDistant()) input={...input,session:{...input.session,castContext:{...input.session?.castContext,distantSpell:true}}};
      return await provider.validateTargetSelection?.(input) || null;
    } catch {
      return null;
    }
  };

  const usesCasterRange = () => {
    const targeting = state.contract?.presentation?.targeting;
    return targeting?.spatialRules?.mode === "caster-range" || !!targeting?.casterRange;
  };

  const targetLabels = (ids) => [...ids].map((id) => (
    state.targetCandidates.find((entry) => entry.key === id)?.label || "Bersaglio"
  ));

  const casterRangeFeedback = (invalidIds) => {
    const targeting = contractWithCasterRange()?.presentation?.targeting;
    const meters = targeting?.casterRange?.maxMeters ?? targeting?.spatialRules?.maxMeters;
    const names = targetLabels(invalidIds);
    return `Oltre la gittata${meters ? ` di ${String(meters).replace(".", ",")} m` : ""}: ${names.join(", ")}. ${names.length > 1 ? "Spuntali" : "Spuntalo"} di nuovo per ignorarla.`;
  };

  // The exception to the range, for what the map does not know (Distant Spell, Spell Sniper, a familiar's touch): the same
  // target chosen again after its refusal, which says how. No button, and it lasts as long as the selection of this cast.
  const grantCasterRangeException = (id) => {
    patchSession({
      rangeRefusedIds: (state.session.rangeRefusedIds || []).filter((entry) => entry !== id),
      rangeOverrideIds: uniqueIds([...(state.session.rangeOverrideIds || []), id]),
    }, { clearFeedback: false });
  };

  const dropCasterRangeException = (id) => {
    if (!(state.session.rangeOverrideIds || []).includes(id)
      && !(state.session.rangeRefusedIds || []).includes(id)) return;
    patchSession({
      rangeRefusedIds: (state.session.rangeRefusedIds || []).filter((entry) => entry !== id),
      rangeOverrideIds: (state.session.rangeOverrideIds || []).filter((entry) => entry !== id),
    }, { clearFeedback: false });
  };

  // The targets the caster cannot reach leave the panel's selection, and the panel says who. The map's selection follows only
  // a click in the panel: writing it back in reaction to a change of the map could chase another writer for ever.
  const applyCasterRangeValidation = async (ids, validation, { writeMapSelection = true } = {}) => {
    const invalidIds = new Set(validation?.invalidDistanceTargetIds || []);
    const nextIds = ids.filter((id) => !invalidIds.has(id));
    const nextTargetSet = new Set(nextIds);
    const nextOutcomes = Object.fromEntries(
      Object.entries(state.session.outcomes || {})
        .filter(([id]) => nextTargetSet.has(id)),
    );
    const nextTargetContext = Object.fromEntries(
      Object.entries(state.session.targetContext || {})
        .filter(([id]) => nextTargetSet.has(id)),
    );
    patchSession({
      targetIds: nextIds,
      primaryTargetId: nextTargetSet.has(state.session.primaryTargetId)
        ? state.session.primaryTargetId
        : "",
      outcomes: nextOutcomes,
      targetContext: nextTargetContext,
      rangeRefusedIds: uniqueIds([...(state.session.rangeRefusedIds || []), ...invalidIds]),
      ...(invalidIds.size
        ? { feedback: { state: "error", message: casterRangeFeedback(invalidIds) } }
        : {}),
    }, { clearFeedback: !invalidIds.size });
    if (writeMapSelection) await writeSelection(nextIds);
  };

  // A selection that does not pass from the checkboxes: the one on the map, the one the panel opens with, a new caster.
  const enforceCasterRange = async () => {
    const ids = uniqueIds(state.session.targetIds || []);
    if (!usesCasterRange() || !ids.length || !sceneAvailable()
      || state.session.placement?.targetLocked === true) return;
    const operation = captureSceneOperation("spell-panel-target-range");
    if (!sceneLifecycle.isCurrent(operation)) return;
    const validation = await validateTargetSelection({
      contract: state.contract,
      session: { ...state.session, targetIds: ids },
      targetIds: ids,
    });
    if (!sceneLifecycle.isCurrent(operation) || !validation?.invalidDistanceTargetIds?.length) return;
    // The selection may have changed while the scene was read: only these leave it.
    await applyCasterRangeValidation(uniqueIds(state.session.targetIds || []), validation, { writeMapSelection: false });
  };

  // `fromMap`: these ids are the map's own selection. Writing the same ones back would return here as a new change,
  // without end, and keep the window busy while the animation of the cast goes by (Chain Lightning).
  const applyPrimarySecondarySelection = async (ids, { fromMap = false } = {}) => {
    const onMap = new Set(fromMap ? uniqueIds(ids || []) : []);
    const alreadyOnMap = (wanted) => fromMap && wanted.length === onMap.size && wanted.every((id) => onMap.has(id));
    if (!sceneAvailable()
      || !usesPrimarySecondarySelection()
      || state.session.placement?.targetLocked === true) return;
    const operation = captureSceneOperation("spell-panel-target-selection");
    if (!sceneLifecycle.isCurrent(operation)) return;
    const requestSequence = ++targetingSelectionSequence;
    const sceneIds = targetIdsForCandidates(ids, state.targetCandidates);
    const currentPrimary = String(state.session.primaryTargetId || "").trim();
    if (!currentPrimary) {
      if (!sceneIds.length) {
        provider.clearTargetingReference?.();
        patchSession({
          targetIds: [],
          primaryTargetId: "",
          outcomes: {},
          targetContext: {},
        });
        return;
      }
      const primaryTargetId = sceneIds[0];
      // The exception to the range: the primary target refused before, chosen again.
      if ((state.session.rangeRefusedIds || []).includes(primaryTargetId)) grantCasterRangeException(primaryTargetId);
      const validation = await validateTargetSelection({
        contract: state.contract,
        session: {
          ...state.session,
          primaryTargetId,
          targetIds: [primaryTargetId],
        },
        targetIds: [primaryTargetId],
      });
      if (requestSequence !== targetingSelectionSequence || !sceneLifecycle.isCurrent(operation)) return;
      if (validation?.errors?.includes("primary-out-of-range")) {
        provider.clearTargetingReference?.();
        patchSession({
          targetIds: [],
          primaryTargetId: "",
          outcomes: {},
          targetContext: {},
          rangeRefusedIds: uniqueIds([...(state.session.rangeRefusedIds || []), primaryTargetId]),
          feedback: { state: "error", message: targetingSelectionFeedback(validation.errors) },
        }, { clearFeedback: false });
        await writeSelection([]);
        return;
      }
      patchSession({
        targetIds: [primaryTargetId],
        primaryTargetId,
        outcomes: {},
        targetContext: {},
      });
      const spatial = state.contract?.presentation?.targeting?.spatialRules || {};
      await provider.showTargetingReference?.({
        targetId: primaryTargetId,
        radiusMeters: spatial.secondaryRangeMeters,
        label: "Raggio bersagli secondari",
      });
      if (requestSequence === targetingSelectionSequence && sceneLifecycle.isCurrent(operation)
        && !alreadyOnMap([primaryTargetId])) {
        await writeSelection([primaryTargetId]);
      }
      return;
    }

    let nextIds = sceneIds.includes(currentPrimary)
      ? sceneIds
      : uniqueIds([...state.session.targetIds, ...sceneIds]);
    const validation = await validateTargetSelection({
      contract: state.contract,
      session: { ...state.session, targetIds: nextIds, primaryTargetId: currentPrimary },
      targetIds: nextIds,
    });
    if (requestSequence !== targetingSelectionSequence || !sceneLifecycle.isCurrent(operation)) return;
    const invalidIds = new Set(validation?.invalidDistanceTargetIds || []);
    nextIds = nextIds.filter((id) => id === currentPrimary || !invalidIds.has(id));
    const targetSet = new Set(nextIds);
    patchSession({
      targetIds: nextIds,
      primaryTargetId: targetSet.has(currentPrimary) ? currentPrimary : "",
      outcomes: Object.fromEntries(
        Object.entries(state.session.outcomes || {}).filter(([id]) => targetSet.has(id)),
      ),
      targetContext: Object.fromEntries(
        Object.entries(state.session.targetContext || {}).filter(([id]) => targetSet.has(id)),
      ),
      ...(validation?.errors?.length && invalidIds.size
        ? { feedback: { state: "error", message: targetingSelectionFeedback(validation.errors) } }
        : {}),
    }, { clearFeedback: !(validation?.errors?.length && invalidIds.size) });
    if (requestSequence === targetingSelectionSequence && sceneLifecycle.isCurrent(operation) && !alreadyOnMap(nextIds)) {
      await writeSelection(nextIds);
    }
  };

  const recheckChainPrimary = async () => {
    const primary=state.session.primaryTargetId;
    if (!primary || !usesPrimarySecondarySelection()) return;
    const operation=captureSceneOperation("spell-panel-chain-distance");
    const session=state.session;
    const sequence=++targetingSelectionSequence;
    const result=await validateTargetSelection({contract:state.contract,session,targetIds:session.targetIds});
    if (!sceneLifecycle.isCurrent(operation) || destroyed || sequence!==targetingSelectionSequence || state.session.primaryTargetId!==primary ||
        selectedDistant() || !result?.errors?.includes("primary-out-of-range")) return;
    provider.clearTargetingReference?.();
    patchSession({targetIds:[],primaryTargetId:"",outcomes:{},targetContext:{},
      rangeRefusedIds:uniqueIds([...(session.rangeRefusedIds || []),primary]),
      feedback:{state:"error",message:targetingSelectionFeedback(result.errors)}},{clearFeedback:false});
    await writeSelection([]);
  };

  const applyTeleportPassengerSelection = async (ids) => {
    const commitLocked = state.committing
      || ["committing", "committed"].includes(String(state.session.commitState?.state || "").trim());
    if (!sceneAvailable() || commitLocked) return;
    const operation = captureSceneOperation("spell-panel-teleport-passenger");
    if (!sceneLifecycle.isCurrent(operation)) return;
    const requestSequence = ++targetingSelectionSequence;
    const eligiblePassengerIds = Array.isArray(state.teleportPassengerCandidateIds)
      ? new Set(state.teleportPassengerCandidateIds)
      : null;
    const selectedIds = targetIdsForCandidates(ids, state.targetCandidates)
      .filter((id) => id !== String(state.session.casterId || "").trim())
      .filter((id) => !eligiblePassengerIds || eligiblePassengerIds.has(id));
    if (selectedIds.length > 1) {
      patchSession({
        ...(state.session.placement
          ? {
            placement: {
              ...state.session.placement,
              passengerId: "",
            },
          }
          : {}),
        passengerId: "",
        targetIds: [],
        feedback: {
          state: "error",
          message: "È consentito un solo passeggero.",
        },
      }, { clearFeedback: false });
      await writeSelection([]);
      return;
    }
    const passengerId = selectedIds[0] || "";
    const candidate = passengerId
      ? state.targetCandidates.find((entry) => entry.key === passengerId)
      : null;
    if (candidate?.isCreature === false) {
      patchSession({
        ...(state.session.placement
          ? {
            placement: {
              ...state.session.placement,
              passengerId: "",
            },
          }
          : {}),
        passengerId: "",
        targetIds: [],
        feedback: {
          state: "error",
          message: "Il passeggero deve essere una creatura.",
        },
      }, { clearFeedback: false });
      await writeSelection([]);
      return;
    }

    // Make the passenger part of the current cast before any live geometry
    // read. The browser does not await a <select> change listener, so a user
    // can legitimately confirm placement while the advisory validation is
    // still in flight. The later result may only clear this same selection;
    // it must never let an older request silently turn the cast into a
    // caster-only teleport.
    patchSession({
      ...(state.session.placement
        ? {
          placement: {
            ...state.session.placement,
            passengerId,
          },
        }
        : {}),
      passengerId,
      targetIds: passengerId ? [passengerId] : [],
      primaryTargetId: "",
      outcomes: {},
      targetContext: {},
    });
    if (passengerId) {
      const validation = await validateTargetSelection({
        contract: state.contract,
        session: { ...state.session, passengerId, targetIds: [passengerId] },
        targetIds: [passengerId],
      });
      if (requestSequence !== targetingSelectionSequence || !sceneLifecycle.isCurrent(operation)) return;
      if (validation?.valid === false || validation?.errors?.length) {
        const adjacentError = validation?.errors?.includes("passenger-not-adjacent");
        patchSession({
          ...(state.session.placement
            ? {
              placement: {
                ...state.session.placement,
                passengerId: "",
              },
            }
            : {}),
          passengerId: "",
          targetIds: [],
          feedback: {
            state: "error",
            message: adjacentError
              ? "Il passeggero deve essere adiacente al caster."
              : "Il passeggero deve trovarsi entro 1,5 m dal caster.",
          },
        }, { clearFeedback: false });
        await writeSelection([]);
        return;
      }
    }
    if (requestSequence !== targetingSelectionSequence || !sceneLifecycle.isCurrent(operation)) return;
    await writeSelection(passengerId ? [passengerId] : []);
  };

  const applySelection = (ids) => {
    const teleport = isTeleportSpell(state.contract?.spell?.id);
    if (!sceneAvailable()
      || (!teleport && state.session.placement?.targetLocked === true)) return;
    // While the area is drawn the targets come from the shape: the selections Owlbear makes when the tool opens
    // or closes (empty, or the caster) would otherwise replace an area-subset's preselection (Mass Cure Wounds).
    if (state.session.placement?.state === "pending") return;
    if (teleport) {
      // Porta Dimensionale ha un controllo passeggero dedicato. L'attivazione
      // e la chiusura dello strumento di placement possono produrre eventi
      // player.selection vuoti o contenenti solo il caster: non devono
      // trasformare silenziosamente il cast in un teletrasporto solo-caster.
      // La selezione iniziale viene comunque importata durante il bootstrap.
      return;
    }
    const nextIds = targetIdsForCandidates(ids, state.targetCandidates);
    const targetSet = new Set(nextIds);
    const outcomes = Object.fromEntries(
      Object.entries(state.session.outcomes || {})
        .filter(([id]) => targetSet.has(id)),
    );
    const targetContext = Object.fromEntries(
      Object.entries(state.session.targetContext || {})
        .filter(([id]) => targetSet.has(id)),
    );
    patchSession({
      targetIds: nextIds,
      primaryTargetId: targetSet.has(state.session.primaryTargetId)
        ? state.session.primaryTargetId
        : "",
      ...( ["attack", "attack-and-save"].includes(state.model?.targets?.outcomes?.mode)
        && !nextIds.length
        ? { attackOutcome: "" }
        : {}),
      outcomes,
      targetContext,
    });
    void enforceCasterRange();
  };

  const refreshTeleportPassengerCandidates = async (operation = null) => {
    if (state.contract?.spell?.id==="misty-step") {
      const caster=state.casters.find(i=>i.id===state.session.casterId);
      const card=caster?.metadata?.[`${ID}/meta`]?.initiativeCard;
      const mistyWanderer=getEnabledClassFeatures(card || {}).some(f=>f.id===MISTY_WANDERER);
      const castContext={...state.session.castContext,mistyWanderer};
      state.contract=buildContract("misty-step",{...state.session,castContext});
      state.session=updateSpellPanelSession(state.session,{castContext});
    }
    // Thunder Step (CAP-TELEPORT, lotto T2): the creatures next to the caster may travel along; the one chosen stops
    // being a passenger when it is no longer there.
    const teleportStep = state.contract?.presentation?.teleportStep;
    if (teleportStep?.passenger?.available === true
      && typeof provider.getTeleportPassengerCandidateIds === "function") {
      const stepCasterId = String(state.session?.casterId || "").trim();
      const stepCandidateIds = stepCasterId
        ? await provider.getTeleportPassengerCandidateIds(stepCasterId, state.targetCandidates)
        : [];
      if (operation && !sceneLifecycle.isCurrent(operation)) return false;
      state.teleportPassengerCandidateIds = Array.isArray(stepCandidateIds)
        ? stepCandidateIds.map((id) => String(id || "").trim()).filter(Boolean)
        : [];
      const stepPassengerId = String(state.session?.stepPassengerId || "").trim();
      if (stepPassengerId && !state.teleportPassengerCandidateIds.includes(stepPassengerId)) {
        state.session = updateSpellPanelSession(state.session, { stepPassengerId: "" });
      }
      return true;
    }
    if (!isTeleportSpell(state.contract?.spell?.id)
      || typeof provider.getTeleportPassengerCandidateIds !== "function") {
      state.teleportPassengerCandidateIds = null;
      return true;
    }
    const casterId = String(state.session?.casterId || "").trim();
    const candidateIds = casterId
      ? await provider.getTeleportPassengerCandidateIds(casterId, state.targetCandidates)
      : [];
    if (operation && !sceneLifecycle.isCurrent(operation)) return false;
    state.teleportPassengerCandidateIds = Array.isArray(candidateIds)
      ? candidateIds.map((id) => String(id || "").trim()).filter(Boolean)
      : [];
    const placementActive = ["pending", "placing", "review", "confirmed"]
      .includes(String(state.session.placement?.state || "").trim());
    const persistedPassengerId = String(
      state.session.passengerId || state.session.placement?.passengerId || "",
    ).trim();
    if (persistedPassengerId && !state.session.passengerId && placementActive) {
      state.session = updateSpellPanelSession(state.session, {
        passengerId: persistedPassengerId,
        targetIds: [persistedPassengerId],
      });
    }
    const sceneCandidateIds = new Set(
      state.targetCandidates.map((candidate) => String(candidate?.key || "").trim())
        .filter(Boolean),
    );
    if (persistedPassengerId && !sceneCandidateIds.has(persistedPassengerId)) {
      state.session = updateSpellPanelSession(state.session, {
        passengerId: "",
        targetIds: [],
      });
    }
    return true;
  };

  const refreshSceneData = async ({ initial = false } = {}) => {
    const operation = captureSceneOperation(initial ? "spell-panel-bootstrap" : "spell-panel-refresh");
    if (!sceneLifecycle.isCurrent(operation)) return false;
    const [casters, targetItems, overview] = await Promise.all([
      provider.getCasters?.(sourceId) || [],
      provider.getTargetCandidates?.(state.contract?.spell?.id || "") || null,
      provider.getOverview?.(sourceId) || [],
    ]);
    if (!sceneLifecycle.isCurrent(operation)) return false;
    if (Array.isArray(casters) && casters.some(c=>mayUseMetamagic(c) || surgeMute(c))) {
      const scene=await Promise.resolve().then(()=>OBR.scene.getMetadata()).catch(()=>null);
      if (!sceneLifecycle.isCurrent(operation)) return false;
      metamagicState=scene ? scene[ID+"/state"] || {} : null;
      if (!spellComponents && casters.some(c=>mayCastSubtle(c) || surgeMute(c))) {
        const reference = await import("./spellReferenceItData.js").catch(()=>null);
        if (!sceneLifecycle.isCurrent(operation)) return false;
        spellComponents = reference?.default?.spells || null;
      }
    }
    state.casters = Array.isArray(casters) ? casters : [];
    const candidateItems = Array.isArray(targetItems) ? targetItems : state.casters;
    state.targetCandidates = candidateItems
      .map((item) => item?.key ? item : provider.targetCandidate?.(item))
      .filter(Boolean);
    state.session = updateSpellPanelSession(state.session, {
      targetContext: automaticTargetContextFor(
        state.contract,
        state.session.targetIds,
        state.targetCandidates,
        state.session.targetContext,
      ),
    });
    if (initial) {
      // A recorded cast starts from the creatures selected, never from its caster as a default target.
      const contextIds = sourceId
        ? await provider.getCardTargetIds?.(state.contract?.execution?.recordOnly === true ? "" : sourceId, state.casters)
        : await provider.getContextOrSelectionIds?.();
      if (!sceneLifecycle.isCurrent(operation)) return false;
      const routeIds = targetIdsForCandidates(
        state.session.targetIds,
        state.targetCandidates,
      );
      const selectedIds = routeIds.length
        ? routeIds
        : targetIdsForCandidates(contextIds, state.targetCandidates);
      const preferredCaster = state.session.casterId
        || sourceId
        || selectedIds[0]
        || "";
      const selectedPassengerId = isTeleportSpell(state.contract?.spell?.id) && state.contract.spell.id!=="misty-step"
        ? state.session.passengerId
          || selectedIds.find((id) => id !== String(preferredCaster || "").trim())
          || ""
        : "";
      const initialTargetIds = isTeleportSpell(state.contract?.spell?.id)
        ? (selectedPassengerId ? [selectedPassengerId] : [])
        : selectedIds;
      state.session = updateSpellPanelSession(state.session, {
        casterId: firstValidCaster(eligibleCasters(), preferredCaster),
        ...(isTeleportSpell(state.contract?.spell?.id)
          ? { passengerId: selectedPassengerId }
          : {}),
        targetIds: initialTargetIds,
        targetContext: automaticTargetContextFor(
          state.contract,
          initialTargetIds,
          state.targetCandidates,
          state.session.targetContext,
        ),
      });
    } else if (!validCasterIds().includes(state.session.casterId)) {
      state.session = updateSpellPanelSession(state.session, {
        casterId: firstValidCaster(eligibleCasters(), sourceId),
      });
    }
    if (!await refreshTeleportPassengerCandidates(operation)) return false;
    const concentrations = await provider.getCasterConcentrations?.(state.session.casterId) || {};
    if (!sceneLifecycle.isCurrent(operation)) return false;
    state.concentrationSummary = concentrationSummary(concentrations);
    state.activeOverview = Array.isArray(overview) ? overview : [];
    if (state.contract?.spell?.id && typeof provider.getPendingZoneTriggers === "function") {
      try {
        const pending = await provider.getPendingZoneTriggers({
          spellId: state.contract.spell.id,
          casterId: state.session.casterId,
          activationId: state.session.triggerRuntime?.activationId
            || state.session.triggerRuntime?.id
            || "",
        }) || [];
        if (!sceneLifecycle.isCurrent(operation)) return false;
        const currentId = String(
          state.session.triggerRuntime?.activationId
            || state.session.triggerRuntime?.id
            || "",
        ).trim();
        const activation = (Array.isArray(pending) ? pending : [])
          .find((entry) => String(entry?.activationId || entry?.id || "").trim() === currentId)
          || pending[0]
          || null;
        state.session = updateSpellPanelSession(state.session, {
          triggerRuntime: activation,
        });
      } catch {
        // A temporary trigger lookup failure must not destroy the main panel state.
      }
    }
    if (!sceneLifecycle.isCurrent(operation)) return false;
    const selectedActiveInstanceId = String(state.session.activeInstanceId || "").trim();
    const selectedActiveActionId = String(state.session.activeActionId || "").trim();
    if (selectedActiveInstanceId) {
      const selectedOverview = state.activeOverview.find((entry) => (
        String(entry?.instanceId || "").trim() === selectedActiveInstanceId
      ));
      const selectedAction = selectedOverview && selectedActiveActionId
        ? (Array.isArray(selectedOverview.actions) ? selectedOverview.actions : [])
          .find((entry) => String(entry?.id || "").trim() === selectedActiveActionId)
        : null;
      // A terminal-resolution popup is intentionally not declared as a normal
      // active action: it is a lifecycle affordance created only after the
      // termination request is pending.  Keep that selection alive across the
      // scene refresh triggered by the pending mutation so the popup result
      // can still be arbitrated by this panel.
      const selectedTerminalAction = selectedActiveActionId
        === `${DELAYED_BLAST_FIREBALL_ID}:detonate`
        && selectedOverview?.context?.terminalResolution;
      if (!selectedOverview || (selectedActiveActionId && !selectedAction && !selectedTerminalAction)) {
        state.session = updateSpellPanelSession(state.session, {
          activeInstanceId: "",
          activeActionId: "",
          activeActionState: null,
        });
      }
    }
    state.loading = false;
    updateEligibility();
    if (initial && usesPrimarySecondarySelection() && state.session.primaryTargetId) {
      const spatial = state.contract?.presentation?.targeting?.spatialRules || {};
      await provider.showTargetingReference?.({
        targetId: state.session.primaryTargetId,
        radiusMeters: spatial.secondaryRangeMeters,
        label: "Raggio bersagli secondari",
      });
      if (!sceneLifecycle.isCurrent(operation)) return false;
    }
    if (!sceneLifecycle.isCurrent(operation)) return false;
    state.revision += 1;
    render();
    return true;
  };

  const refreshScene = async (options = {}) => {
    if (destroyed || !sceneAvailable()) return false;
    if (refreshInFlight) {
      refreshQueued = true;
      return refreshInFlight;
    }
    const currentRefresh = refreshSceneData(options);
    refreshInFlight = currentRefresh;
    try {
      return await currentRefresh;
    } finally {
      if (refreshInFlight === currentRefresh) refreshInFlight = null;
      if (refreshQueued && !destroyed && !refreshInFlight) {
        refreshQueued = false;
        void refreshScene().catch((error) => {
          console.warn("[spell-unified-panel] scene refresh:", error?.message || error);
        });
      }
    }
  };

  const focusFirstInvalid = (model) => {
    const field = model?.workflow?.validation?.firstInvalidField;
    if (!field || field === "execution") {
      root.focus?.();
      return false;
    }
    const target = root.querySelector(`[data-field="${field}"]`);
    if (!target) return false;
    target.focus();
    return true;
  };

  const areaRuntime = (operation = null, ownerSceneContext = null) => {
    const providerRuntime = provider.getAreaExecutionRuntime?.() || {};
    const areaOverrides = runtimeOverrides.areaRuntime || {};
    const customThrough = typeof runtimeOverrides.undoHistoryThrough === "function"
      || typeof areaOverrides.undoHistoryThrough === "function"
      || typeof providerRuntime.undoHistoryThrough === "function";
    const selectedUndoEntry = runtimeOverrides.undoHistoryEntry
      || (!runtimeOverrides.undoHistoryThrough
        ? areaOverrides.undoHistoryEntry || providerRuntime.undoHistoryEntry
        : null)
      || (!customThrough ? undoHistoryEntry : undefined);
    return {
      ...providerRuntime,
      ...areaOverrides,
      ...(state.contract?.spell?.id === "glyph-of-warding" ? { glyphMode } : {}),
      visualSceneEpoch: currentSceneEpoch(),
      ...(operation ? {
        sceneEpoch: operation.epoch,
        isCurrent: () => sceneLifecycle.isCurrent(operation),
        operationId: operation.operationId,
      } : {}),
      ...(ownerSceneContext?.sceneIdentity
        ? { sceneIdentity: ownerSceneContext.sceneIdentity }
        : {}),
      undoHistoryEntry: selectedUndoEntry,
      undoHistoryThrough: runtimeOverrides.undoHistoryThrough
        || areaOverrides.undoHistoryThrough
        || providerRuntime.undoHistoryThrough
        || (runtimeOverrides.undoHistoryEntry ? runtimeOverrides.undoHistoryEntry : undoHistoryThrough),
      ...(runtimeOverrides.areaExecutor
        ? { executor: runtimeOverrides.areaExecutor }
        : {}),
    };
  };

  const candidateTargetIds = () => state.targetCandidates
    .map((candidate) => candidate?.key)
    .filter(Boolean);

  const placementDescriptor = () => state.contract?.presentation?.placement || {};

  const placementIdentity = (requestId, status = "pending") => ({
    state: status,
    status,
    requestId,
    ruleId: placementDescriptor().ruleId || null,
    mode: placementDescriptor().mode || null,
    kind: placementDescriptor().rules?.[0]?.kind || null,
    policy: placementDescriptor().policy || null,
    spellId: state.contract?.spell?.id || null,
    casterId: state.session.casterId || null,
    ruleChoice: state.session.variant || placementDescriptor().choice || null,
    phase: state.session.phase || null,
    ...(isTeleportSpell(state.contract?.spell?.id) && state.session.passengerId
      ? { passengerId: state.session.passengerId }
      : {}),
    confirmed: false,
    targetLocked: false,
    preview: null,
  });

  // An area-subset placement selects first the creatures of its preselection (spellAreaRules.js): the caster's side
  // for a heal or a blessing, the other side for a harm; the neutrals only on their own side; or everyone but the
  // caster. The GM then adds or removes from the list, within the targets' limit.
  const sideOfFaction = (value) => {
    const faction = String(value || "").trim().toLocaleLowerCase("it");
    if (["pc", "ally", "friendly"].includes(faction)) return "party";
    if (["enemy", "hostile"].includes(faction)) return "enemy";
    return "neutral";
  };
  const preselectedAreaTargetIds = (ids) => {
    const preselect = String(state.contract?.presentation?.targeting?.preselect || "").trim();
    if (!preselect) return ids;
    const candidatesById = new Map((state.targetCandidates || []).map((candidate) => [candidate.key, candidate]));
    const casterId = String(state.session.casterId || "").trim();
    if (preselect === "others") return ids.filter((id) => id !== casterId);
    const caster = state.casters.find((item) => item.id === casterId);
    const casterSide = sideOfFaction(candidatesById.get(casterId)?.faction || caster?.metadata?.[`${ID}/meta`]?.attitude);
    const otherSide = casterSide === "party" ? "enemy" : casterSide === "enemy" ? "party" : "";
    const chosen = ids.filter((id) => {
      const side = sideOfFaction(candidatesById.get(id)?.faction);
      return preselect === "friendly" ? side === casterSide : !!otherSide && side === otherSide;
    });
    const maximum = Number(state.contract?.presentation?.targeting?.limit?.maximum);
    return Number.isInteger(maximum) && maximum > 0 ? chosen.slice(0, maximum) : chosen;
  };

  const updateTargetsFromPlacement = (targetIds) => {
    if (isTeleportSpell(state.contract?.spell?.id)) {
      const casterId = String(state.session.casterId || "").trim();
      const eligiblePassengerIds = Array.isArray(state.teleportPassengerCandidateIds)
        ? new Set(state.teleportPassengerCandidateIds)
        : null;
      const passengerCandidates = targetIdsForCandidates([
        state.session.passengerId,
        state.session.placement?.passengerId,
        ...(Array.isArray(state.session.targetIds) ? state.session.targetIds : []),
        ...(Array.isArray(targetIds) ? targetIds : []),
      ], state.targetCandidates);
      const persistedPassengerId = String(
        state.session.passengerId || state.session.placement?.passengerId || "",
      ).trim();
      const passengerId = passengerCandidates.includes(persistedPassengerId)
        && persistedPassengerId !== casterId
        ? persistedPassengerId
        : state.contract.spell.id==="misty-step" ? "" : passengerCandidates.find((id) => (
          id !== casterId
          && (!eligiblePassengerIds || eligiblePassengerIds.has(id))
        )) || "";
      state.session = updateSpellPanelSession(state.session, {
        passengerId,
        targetIds: passengerId ? [passengerId] : [],
        primaryTargetId: "",
        outcomes: {},
        targetContext: {},
      });
      return state.session.targetIds;
    }
    const isAreaSubset = state.contract?.presentation?.targeting?.selectionMode === "area-subset";
    const nextCandidateIds = targetIdsForCandidates(targetIds, state.targetCandidates);
    const candidateSet = new Set(nextCandidateIds);
    const nextIds = isAreaSubset && state.session.targetIds?.length
      ? state.session.targetIds.filter((id) => candidateSet.has(id))
      : isAreaSubset
        ? preselectedAreaTargetIds(nextCandidateIds)
        : nextCandidateIds;
    const targetSet = new Set(nextIds);
    state.session = updateSpellPanelSession(state.session, {
      targetIds: nextIds,
      primaryTargetId: targetSet.has(state.session.primaryTargetId)
        ? state.session.primaryTargetId
        : "",
      ...( ["attack", "attack-and-save"].includes(state.model?.targets?.outcomes?.mode)
        && !nextIds.length
        ? { attackOutcome: "" }
        : {}),
      outcomes: Object.fromEntries(
        Object.entries(state.session.outcomes || {})
          .filter(([id]) => targetSet.has(id)),
      ),
      targetContext: automaticTargetContextFor(
        state.contract,
        nextIds,
        state.targetCandidates,
        Object.fromEntries(
          Object.entries(state.session.targetContext || {})
            .filter(([id]) => targetSet.has(id)),
        ),
      ),
    });
    return nextIds;
  };

  const sendPlacementControl = async (type) => {
    const operation = captureSceneOperation(`spell-panel-placement-${type}`);
    if (!sceneLifecycle.isCurrent(operation)) return false;
    const requestId = String(state.session?.placement?.requestId || "").trim();
    const broadcast = runtimeOverrides.broadcast || OBR.broadcast;
    if (!requestId || !broadcast?.sendMessage) return false;
    try {
      await broadcast.sendMessage(
        SPELL_AREA_PLACEMENT_CHANNEL,
        { type, requestId },
        { destination: "LOCAL" },
      );
      return sceneLifecycle.isCurrent(operation);
    } catch (error) {
      patchSession({
        feedback: {
          state: "error",
          message: type === "confirm"
            ? "Impossibile confermare la sagoma."
            : "Impossibile annullare il posizionamento dell'area.",
        },
      }, { clearFeedback: false });
      return false;
    }
  };

  const animatedObjectPlacementPlan = () => {
    const composition = state.contract?.presentation?.composition;
    if (!composition?.visible) return [];
    return expandAnimatedObjectComposition(
      state.session.castContext?.[composition.key || "composition"],
      { slotLevel: state.session.slotLevel },
    );
  };

  const workingFloor = () => {
    const snapshot = floors();
    return snapshot?.current ?? snapshot?.ground;
  };
  let boardFloor = null;
  const invalidateMovedPlacement = () => {
    if (!boardFloor || destroyed || state.committing
      || boardFloor.id !== state.session.placement?.requestId || boardFloor.floor === workingFloor()) return false;
    const { id } = boardFloor;
    boardFloor = null;
    if (pendingPlacementRequests.has(id)) void cancelSpellAreaPlacementRequest(id, {
      broadcast: runtimeOverrides.broadcast || OBR.broadcast,
    }).catch(() => false);
    patchSession({ placement: null, feedback: { state: "info",
      message: "Il piano è cambiato. Posiziona di nuovo le pedine." } }, { clearFeedback: false });
    return true;
  };
  const stopWatchingFloor = onFloorsChange(() => {
    if (!destroyed && !state.committing && summons.checkFloor()) render();
    invalidateMovedPlacement();
  });
  const startAnimatedObjectBatchPlacement = async ({
    descriptor,
    manualTargetSelection,
    retainedTargetIds,
    objects,
  }) => {
    const operation = captureSceneOperation("spell-panel-animated-placement");
    if (!sceneLifecycle.isCurrent(operation) || !objects.length) return false;
    if (!manualTargetSelection) {
      await writeSelection([]);
      if (!sceneLifecycle.isCurrent(operation)) return false;
      state.session = updateSpellPanelSession(state.session, {
        targetIds: [],
        primaryTargetId: "",
        outcomes: {},
        targetContext: {},
      });
    }
    const requestId = createSpellAreaPlacementRequestId();
    boardFloor = { id: requestId, floor: workingFloor() };
    const batchObjects = objects.map((object) => ({
      id: object.id,
      label: object.label,
    }));
    pendingPlacementRequests.add(requestId);
    state.session = updateSpellPanelSession(state.session, {
      placement: {
        ...placementIdentity(requestId),
        targetLocked: manualTargetSelection,
        targetIds: retainedTargetIds,
        batchIndex: 0,
        batchTotal: objects.length,
      },
      feedback: {
        state: "loading",
        message: `Posiziona gli oggetti sulla mappa (0/${objects.length}).`,
      },
      commitState: { state: "idle" },
    });
    state.revision += 1;
    render();
    let result;
    try {
      result = await requestSpellAreaPlacement({
        requestId,
        ruleId: descriptor.ruleId,
        casterId: state.session.casterId,
        ruleChoice: state.session.variant || descriptor.choice || "",
        context: {
          phase: state.session.phase,
          spellId: state.contract?.spell?.id || "",
          slotLevel: state.session.slotLevel,
          holdBoardPreview: true,
          batch: {
            objects: batchObjects,
            total: batchObjects.length,
            placement: "one-by-one",
          },
        },
      }, {
        broadcast: runtimeOverrides.broadcast || OBR.broadcast,
        windowRef: runtimeOverrides.windowRef || globalThis.window,
        onProgress: (progress) => {
          if (destroyed || !sceneLifecycle.isCurrent(operation)
            || state.session.placement?.requestId !== requestId) return;
          const batchIndex = Math.max(
            0,
            Math.min(objects.length, Math.floor(Number(progress?.batchIndex) || 0)),
          );
          state.session = updateSpellPanelSession(state.session, {
            placement: {
              ...placementIdentity(requestId),
              ...(progress || {}),
              state: "pending",
              status: "pending",
              confirmed: false,
              targetLocked: manualTargetSelection,
              targetIds: retainedTargetIds,
              batchIndex,
              batchTotal: objects.length,
              preview: progress?.preview || null,
            },
            feedback: {
              state: "info",
              message: progress?.message || `Posiziona gli oggetti sulla mappa (${batchIndex}/${objects.length}).`,
            },
          });
          state.revision += 1;
          render();
        },
      });
    } catch (error) {
      result = { status: "failed", error: String(error?.message || error || "placement-failed") };
    } finally {
      pendingPlacementRequests.delete(requestId);
    }
    if (!acceptPlacementResult(operation, requestId, result)) return true;
    const status = String(result?.status || "error").trim() === "error"
      ? "failed"
      : String(result?.status || "error").trim();
    if (status !== "confirmed") {
      const rawError = String(result?.error || "").trim();
      state.session = updateSpellPanelSession(state.session, {
        placement: {
          ...placementIdentity(requestId, status),
          batchIndex: state.session.placement?.batchIndex || 0,
          batchTotal: objects.length,
          error: AREA_FEEDBACK_MESSAGES[rawError]
            || (rawError.includes(" ") ? rawError : "Posizionamento degli oggetti non riuscito."),
        },
        feedback: {
          state: status === "cancelled" ? "info" : "error",
          message: status === "cancelled"
            ? "Posizionamento annullato."
            : "Posizionamento degli oggetti non riuscito.",
        },
      });
      state.revision += 1;
      render();
      return true;
    }
    const positions = Array.isArray(result?.preview?.positions)
      ? result.preview.positions
      : [];
    if (positions.length !== objects.length) {
      state.session = updateSpellPanelSession(state.session, {
        placement: {
          ...placementIdentity(requestId, "failed"),
          batchIndex: positions.length,
          batchTotal: objects.length,
          error: "Non tutti gli oggetti sono stati posizionati.",
        },
        feedback: { state: "error", message: "Non tutti gli oggetti sono stati posizionati." },
      });
      state.revision += 1;
      render();
      return true;
    }
    const finalPlacement = {
      ...placementIdentity(requestId, "confirmed"),
      ...result,
      state: "confirmed",
      status: "confirmed",
      confirmed: true,
      targetLocked: true,
      targetIds: retainedTargetIds,
      batchIndex: objects.length,
      batchTotal: objects.length,
    };
    state.session = updateSpellPanelSession(state.session, {
      placement: finalPlacement,
      feedback: { state: "success", message: `${objects.length} oggetti posizionati.` },
    });
    state.revision += 1;
    render();
    return true;
  };

  // Thunder Step (CAP-TELEPORT, lotto T2): the cell the caster reaches, one click on the map as for Misty Step. The
  // tool keeps it within the rule's range; free space and sight stay the GM's.
  let teleportStepRequestId = "";
  const pickTeleportStepDestination = async () => {
    const step = contractWithCasterRange()?.presentation?.teleportStep;
    const extended=selectedDistant();
    const casterId = String(state.session?.casterId || "").trim();
    if (!step?.destinationRuleId || !casterId || state.committing || teleportStepRequestId) return;
    const operation = captureSceneOperation("spell-panel-teleport-step");
    if (!sceneLifecycle.isCurrent(operation)) return;
    const requestId = createSpellAreaPlacementRequestId();
    teleportStepRequestId = requestId;
    patchSession({
      feedback: {
        state: "loading",
        message: `Clicca sulla mappa la casella d'arrivo entro ${step.rangeMeters} m. Esc annulla.`,
      },
    }, { clearFeedback: false });
    let result = null;
    try {
      result = await requestSpellAreaPlacement({
        requestId,
        ruleId: step.destinationRuleId,
        casterId,
        context: {
          phase: state.session.phase,
          spellId: state.contract?.spell?.id || "",
          slotLevel: state.session.slotLevel,
          ...(extended ? {distantRangeMeters:step.rangeMeters} : {}),
          pointSelection: true,
          autoConfirmPoint: true,
          directPointSelection: true,
          snapToItemCenter: true,
        },
      }, {
        broadcast: runtimeOverrides.broadcast || OBR.broadcast,
        windowRef: runtimeOverrides.windowRef || globalThis.window,
      });
    } catch (error) {
      result = { status: "error", error: String(error?.message || error) };
    } finally {
      if (teleportStepRequestId === requestId) teleportStepRequestId = "";
    }
    if (destroyed || !sceneLifecycle.isCurrent(operation)) return;
    if (casterId!==state.session?.casterId || step.spellId!==state.contract?.spell?.id) return;
    const destination = result?.status === "confirmed" && (!extended || selectedDistant())
      ? spellTeleportDestinationPosition(result.preview)
      : null;
    if (destination) distantStepDestination=extended ? {casterId} : null;
    patchSession(destination
      ? { teleportDestination: destination, feedback: { state: "success", message: "Destinazione scelta." } }
      : {
        feedback: {
          state: "info",
          message: result?.status === "cancelled" ? "Scelta della destinazione annullata." : "Destinazione non scelta.",
        },
      }, { clearFeedback: false });
  };

  const startPlacement = async () => {
    const operation = captureSceneOperation("spell-panel-placement");
    if (!sceneLifecycle.isCurrent(operation)) return;
    const eligibility = getSpellUnifiedAreaEligibility(state.contract, state.session);
    const descriptor = placementDescriptor();
    const manualTargetSelection = state.contract?.presentation?.targeting?.selectionMode === "manual";
    const negativeTargetSelection = state.contract?.presentation?.targeting?.selectionPolarity === "exclude";
    const preparedHitArea = state.session?.phase === "resolve"
      && state.contract?.presentation?.targeting?.areaAnchor === "primary-target";
    const isTeleport = isTeleportSpell(state.contract?.spell?.id);
    const primaryTargetId = String(state.session?.primaryTargetId || "").trim();
    if (preparedHitArea && !primaryTargetId) {
      patchSession({
        feedback: {
          state: "info",
          message: "Seleziona il bersaglio primario dell'attacco prima di posizionare l'area.",
        },
      }, { clearFeedback: false });
      return;
    }
    const retainedTargetIds = manualTargetSelection
      ? uniqueIds(state.session.targetIds)
      : preparedHitArea
        ? uniqueIds([primaryTargetId])
        : isTeleport
          ? uniqueIds([state.session.passengerId])
          : [];
    if (!eligibility.eligible || !descriptor.ruleId || state.committing) return;
    if (descriptor.policy === "automatic") return;
    if (state.session.placement?.state === "pending") return;
    if (manualTargetSelection && !negativeTargetSelection && !retainedTargetIds.length) {
      patchSession({
        feedback: {
          state: "info",
          message: "Seleziona il bersaglio prima di posizionare l'area.",
        },
      }, { clearFeedback: false });
      return;
    }

    const objects = animatedObjectPlacementPlan();
    if (objects.length) {
      await startAnimatedObjectBatchPlacement({
        descriptor,
        manualTargetSelection,
        retainedTargetIds,
        objects,
      });
      return;
    }

    const requestId = createSpellAreaPlacementRequestId();
    boardFloor = descriptor.mode === "board-token" ? { id: requestId, floor: workingFloor() } : null;
    pendingPlacementRequests.add(requestId);
    state.session = updateSpellPanelSession(state.session, {
      placement: {
        ...placementIdentity(requestId, "pending"),
        targetLocked: manualTargetSelection,
        error: null,
        targetIds: retainedTargetIds,
      },
      ...(manualTargetSelection || preparedHitArea || isTeleport
        ? {}
        : {
          targetIds: [],
          primaryTargetId: "",
          outcomes: {},
          targetContext: {},
        }),
      feedback: {
        state: "loading",
        message: isTeleport
          ? "Posizionamento della destinazione in corso…"
          : "Posizionamento dell'area in corso…",
      },
      commitState: { state: "idle" },
    });
    state.revision += 1;
    render();

    try {
      if (!manualTargetSelection) await writeSelection(retainedTargetIds);
      if (!sceneLifecycle.isCurrent(operation)) return;
      const areaPoint=metamagicTargets()?.areaPoint;
      const distantMeters=areaPoint && selectedDistant()
        ? extendedTargetRange(getSpellDefinition(state.contract.spell.id),areaPoint,{distantSpell:true}) : null;
      const result = await requestSpellAreaPlacement({
        requestId,
        ruleId: descriptor.ruleId,
        casterId: state.session.casterId,
        ruleChoice: state.session.variant || descriptor.choice || "",
        context: {
          phase: state.session.phase,
          spellId: state.contract?.spell?.id || "",
          slotLevel: state.session.slotLevel,
          ...(descriptor.mode === "board-token" ? { holdBoardPreview: true } : {}),
          ...(distantMeters ? { distantRangeMeters:distantMeters } : {}),
          ...(preparedHitArea ? { anchorTargetId: primaryTargetId } : {}),
        },
      }, {
        broadcast: runtimeOverrides.broadcast || OBR.broadcast,
        windowRef: runtimeOverrides.windowRef || globalThis.window,
        // CAP-MULTIAREA: while the shapes of one cast are drawn, the tool's count in the status line.
        onProgress: (progress) => {
          if (!progress?.multiArea || !String(progress.message || "").trim()) return;
          if (destroyed || !sceneLifecycle.isCurrent(operation)
            || state.session.placement?.requestId !== requestId) return;
          state.session = updateSpellPanelSession(state.session, {
            feedback: { state: "loading", message: String(progress.message).trim() },
          });
          state.revision += 1;
          render();
        },
      });
      if (!acceptPlacementResult(operation, requestId, result)) return;
      const rawStatus = String(result?.status || "error").trim();
      const status = rawStatus === "error" ? "failed" : rawStatus;
      const confirmed = status === "confirmed";
      const rawError = String(result?.error || "").trim();
      const errorMessage = AREA_FEEDBACK_MESSAGES[rawError]
        || (rawError.includes(" ") ? rawError : "Posizionamento dell'area non riuscito.");
      distantPlacementId=confirmed && distantMeters ? requestId : "";
      const placement = {
        ...placementIdentity(requestId, status),
        ...result,
        state: status,
        status,
        confirmed,
        targetLocked: confirmed,
        preview: result?.preview || null,
        targetIds: confirmed
          ? (manualTargetSelection
            ? retainedTargetIds
            : uniqueIds(result?.preview?.targetIds))
          : [],
        error: confirmed ? null : errorMessage,
      };
      state.session = updateSpellPanelSession(state.session, {
        placement,
        feedback: confirmed
          ? { state: "success", message: isTeleport ? "Destinazione confermata." : "Area confermata." }
          : {
            state: status === "cancelled" ? "info" : "error",
            message: status === "cancelled"
              ? (isTeleport ? "Posizionamento della destinazione annullato." : "Posizionamento dell'area annullato.")
              : placement.error,
          },
      });
      const nextIds = manualTargetSelection
        ? retainedTargetIds
        : updateTargetsFromPlacement(placement.targetIds);
      state.revision += 1;
      render();
      await writeSelection(nextIds);
      if (!sceneLifecycle.isCurrent(operation)) return;
    } catch (error) {
      if (destroyed || !sceneLifecycle.isCurrent(operation)
        || state.session.placement?.requestId !== requestId) return;
      state.session = updateSpellPanelSession(state.session, {
        ...(error ? {
          feedback: {
            state: "error",
            message: "Posizionamento dell'area non riuscito.",
          },
        } : {}),
        placement: {
          ...placementIdentity(requestId, "failed"),
          error: "Posizionamento dell'area non riuscito.",
        },
      });
      state.revision += 1;
      render();
    } finally {
      pendingPlacementRequests.delete(requestId);
    }
  };

  // A click while the commit still reads its scene context, the concentration and the slot (before state.committing):
  // a double click on Applica cast twice, with two slots and the damage twice.
  let commitPreparing = false;
  const commitArea = async (resuming = "") => {
    if (invalidateMovedPlacement()) return;
    if (state.session.monsterActionContext && state.session.monsterActionCompleted) return;
    if (!sceneAvailable()
      || commitPreparing
      || state.committing
      || state.session.commitState.state === "committing") return;
    const operation = captureSceneOperation("spell-panel-area-commit");
    if (!sceneLifecycle.isCurrent(operation)) return;
    // Avvisi di reazione, lot R3b-5: a reduction without its amount is not cast.
    const damageReactions = activeCastDamageReactions();
    const missingReaction = damageReactions.find(castDamageReactionMissing);
    if (missingReaction) {
      const slot = Number.isInteger(reactionTriggerEntry(missingReaction.reactionId)?.effect?.perSlotLevel);
      patchSession({ feedback: { state: "error",
        message: `Scrivi ${slot ? "lo slot" : "la riduzione"} di ${missingReaction.label} (${missingReaction.reactorName}), o toglila.` } },
      { clearFeedback: false });
      return;
    }
    let ownerSceneContext = null;
    let slotSpend = null;
    let reactionSpend = { operations: [], reactorIds: [] };
    commitPreparing = true;
    try {
      if (!runtimeOverrides.areaExecutor) {
        try {
          ownerSceneContext = await getEffectsMutationSceneContext({
            commandId: operation.operationId,
          });
        } catch (error) {
          if (sceneLifecycle.isCurrent(operation)) {
            patchSession({
              feedback: { state: "error", message: "La scena non è disponibile per la mutazione." },
            }, { clearFeedback: false });
          }
          return;
        }
        if (!sceneLifecycle.isCurrent(operation)) return;
      }
      if (!await confirmConcentrationReplacement(operation)) return;
      slotSpend = await prepareSpellSlotSpend(operation,resuming);
      // The reactors' reaction and resource, read again now, in the cast's own command (decision E3).
      if (slotSpend && damageReactions.length) {
        const spend = await castDamageReactionSpend(operation, damageReactions);
        if (!sceneLifecycle.isCurrent(operation)) return;
        if (!spend.ok) {
          patchSession({ feedback: { state: "error", message: spend.message } }, { clearFeedback: false });
          return;
        }
        reactionSpend = spend;
      }
    } finally {
      commitPreparing = false;
    }
    if (!slotSpend) return;
    state.committing = true;
    const runtime = {
      ...areaRuntime(operation, ownerSceneContext),
      frostWater: frost.consume(state),
      iceWallForm: iceWall.consume(state),
      askFoe: question=>askCast(operation,question),
      askOrderWrath: question=>askCast(operation,question),
      elderCast:slotSpend.elderCast,companionId:slotSpend.companionId,
      extraOperations: [...slotSpend.extraOperations, ...reactionSpend.operations],
      castCost: slotSpend.spellCost,
    };
    const sceneEpoch = operation.epoch;
    state.session = updateSpellPanelSession(state.session, {
      commitState: { state: "committing" },
      feedback: { state: "loading", message: "Applicazione in corso…" },
    });
    state.revision += 1;
    render();
    try {
      // A blocked door is still a cast, including the slot and reaction costs. There is no teleport.
      const blocked = state.contract?.spell?.id === "dimension-door" && state.session.castContext?.blocked === true;
      const session = sessionAtSpentSlot(slotSpend);
      const result = blocked ? await import("./spellCastRecord.js").then(async ({ executeSpellCastRecord }) => {
        if (!sceneLifecycle.isCurrent(operation)) return null;
        const changedIds = await executeSpellCastRecord({
          ...runtime, spell: getSpellDefinition("dimension-door"), casterId: session.casterId,
          targetIds: [session.casterId, session.passengerId].filter(Boolean),
          castContext: { slotLevel: session.slotLevel, blocked: true },
          commandId: operation.operationId, sceneEpoch, isCurrent: () => sceneLifecycle.isCurrent(operation),
        });
        return { status: SPELL_UNIFIED_AREA_STATUS.APPLIED, changedIds,
          historyEntryId: changedIds.historyEntryId, undoAvailable: changedIds.undoAvailable,
          notes: ["Destinazione occupata. Nessuno spostamento. Il GM applica 4d6 danni da forza per viaggiatore."] };
      }) : await executeSpellUnifiedArea({
        contract: targetsForCast(sessionAtSpentSlot(slotSpend),slotSpend.elderCast?.twinned),
        session: damageReactions.length
          ? { ...sessionAtSpentSlot(slotSpend), damageReactions: damageReactions.map(castDamageReactionRequest) }
          : sessionAtSpentSlot(slotSpend),
        source: {
          sceneEpoch,
          commandId: operation.operationId,
          correlationId: operation.operationId,
        },
        runtime,
        candidateTargetIds: candidateTargetIds(),
      });
      if (!sceneLifecycle.isCurrent(operation)) return;
      state.lastAreaResult = result;
      const success = result.status === SPELL_UNIFIED_AREA_STATUS.APPLIED
        || result.status === SPELL_UNIFIED_AREA_STATUS.NOOP;
      if (success) {
        state.session=reconcileSavePicks(state.session,null,sculptPicks);
        sharedBond=null; elderChoice=""; bookChoice=""; metamagicChoice=""; seeking=null; empowered=null; overchannel=null;
        if (usesPrimarySecondarySelection()) provider.clearTargetingReference?.();
        const hasUndo = result.undoAvailable === true && !!result.historyEntryId;
        state.session = updateSpellPanelSession(state.session, {
          ...(state.session.monsterActionContext ? { monsterActionCompleted: true } : {}),
          sharedHp: { policy: "once", chosenTargetIds: {} },
          commitState: {
            state: "committed",
            activationId: result.historyEntryId || result.instanceId || null,
          },
          undoState: {
            state: hasUndo ? "available" : "unavailable",
            available: hasUndo,
            activationId: result.historyEntryId || null,
          },
          ...(state.session.triggerRuntime
            ? {
              triggerRuntime: null,
              placement: null,
              targetIds: [],
              primaryTargetId: "",
              outcomes: {},
              targetContext: {},
            }
            : {}),
          feedback: {
            state: result.status === SPELL_UNIFIED_AREA_STATUS.NOOP ? "info" : "success",
            message: [result.status === SPELL_UNIFIED_AREA_STATUS.NOOP
              ? areaMessageForResult(result)
              : `${state.session.readiedRelease ? "Rilascio completato" : "Applicazione completata"} su ${result.changedIds.length} elementi${spentText(slotSpend)}.`,
            // What the GM still has to do at the table (CAP-CLEANSE: the spells Dispel Magic leaves).
            ...(Array.isArray(result.notes) ? result.notes : [])].join(" "),
          },
        });
        // The reactions are spent with the cast: their lines go, and the reactors' labels show the reaction used.
        if (damageReactions.length) castDamageReactions = [];
        state.revision += 1;
        render();
        if (reactionSpend.reactorIds.length) void Promise.resolve(refreshConditionLabels(reactionSpend.reactorIds)).catch(() => {});
        await refreshScene();
        if (result.status===SPELL_UNIFIED_AREA_STATUS.APPLIED) await offerVoice(slotSpend.authority,operation);
        return;
      }

      const firstCode = String(result.errors?.[0]?.code || "").trim();
      const stalePlacement = [
        "placement-stale",
        "placement-spell-mismatch",
        "placement-caster-mismatch",
        "placement-choice-mismatch",
        "scene-epoch-stale",
        "scene-epoch-mismatch",
      ].includes(firstCode);
      state.session = updateSpellPanelSession(state.session, {
        ...(stalePlacement && state.session.placement
          ? {
            placement: {
              ...state.session.placement,
              state: "stale",
              status: "stale",
              confirmed: false,
              targetLocked: false,
            },
            targetIds: [],
            outcomes: {},
            targetContext: {},
          }
          : {}),
        commitState: { state: "failed", error: areaMessageForResult(result) },
        feedback: { state: "error", message: areaMessageForResult(result) },
      });
      state.revision += 1;
      render();
      if (stalePlacement || firstCode === "target-missing") {
        await refreshScene();
      }
    } catch (error) {
      if (!sceneLifecycle.isCurrent(operation)) return;
      state.session = updateSpellPanelSession(state.session, {
        commitState: { state: "failed", error: "Applicazione non riuscita." },
        feedback: { state: "error", message: "Applicazione non riuscita." },
      });
      state.revision += 1;
      render();
    } finally {
      state.committing = false;
    }
  };

  const undo = async () => {
    if (!sceneAvailable()
      || state.committing
      || state.session.undoState?.available !== true) return;
    const operation = captureSceneOperation("spell-panel-area-undo");
    if (!sceneLifecycle.isCurrent(operation)) return;
    state.session = updateSpellPanelSession(state.session, {
      undoState: { ...state.session.undoState, state: "undoing" },
      feedback: { state: "loading", message: "Annullamento in corso…" },
    });
    state.revision += 1;
    render();
    const result = await undoSpellUnifiedArea({
      session: state.session,
      runtime: areaRuntime(operation),
    });
    if (!sceneLifecycle.isCurrent(operation)) return;
    if (result.status === SPELL_UNIFIED_AREA_STATUS.UNDONE) {
      state.session = updateSpellPanelSession(state.session, {
        undoState: { state: "undone", available: false },
        feedback: { state: "success", message: "Ultima applicazione annullata." },
      });
      state.revision += 1;
      render();
      await refreshScene();
      return;
    }
    state.session = updateSpellPanelSession(state.session, {
      undoState: { ...state.session.undoState, state: "available", available: true },
      feedback: { state: "error", message: areaMessageForResult(result) },
    });
    state.revision += 1;
    render();
  };

  const persistentRuntime = (executor, operation = null, ownerSceneContext = null) => ({
    ...(typeof executor === "function" ? { executor } : {}),
    ...(operation ? {
      sceneEpoch: operation.epoch,
      isCurrent: () => sceneLifecycle.isCurrent(operation),
      commandId: operation.operationId,
    } : {}),
    ...(ownerSceneContext?.sceneIdentity
      ? { sceneIdentity: ownerSceneContext.sceneIdentity }
      : {}),
  });

  const persistentResultMessage = (result, fallback) => (
    result?.errors?.[0]?.message || fallback
  );

  const updateBoardToken = async ({ overview, hp }) => {
    if (destroyed || !sceneAvailable()) return;
    const operation = captureSceneOperation("spell-panel-board-token-update");
    if (!sceneLifecycle.isCurrent(operation)) return;
    state.session = updateSpellPanelSession(state.session, {
      feedback: { state: "loading", message: "Aggiornamento dei PF della pedina in corso…" },
    });
    state.revision += 1;
    render();
    const result = await executeSpellUnifiedBoardTokenStateUpdate({
      overview,
      hp,
      runtime: persistentRuntime(runtimeOverrides.boardTokenStateExecutor, operation),
    });
    if (!sceneLifecycle.isCurrent(operation)) return;
    if (result.status === SPELL_UNIFIED_PERSISTENT_STATUS.UPDATED) {
      state.session = updateSpellPanelSession(state.session, {
        feedback: { state: "success", message: "PF della pedina aggiornati." },
      });
      state.revision += 1;
      render();
      await refreshScene();
      return;
    }
    state.session = updateSpellPanelSession(state.session, {
      feedback: {
        state: "error",
        message: persistentResultMessage(result, "Aggiornamento dei PF della pedina non riuscito."),
      },
    });
    state.revision += 1;
    render();
  };

  const recreateBoardToken = async (overview) => {
    const operation = captureSceneOperation("spell-panel-board-token-recreate");
    if (!sceneLifecycle.isCurrent(operation)) return;
    const persistent = overview?.persistent || {};
    const requestId = createSpellAreaPlacementRequestId();
    if (!persistent.ruleId || !persistent.casterId) return;
    pendingPlacementRequests.add(requestId);
    state.session = updateSpellPanelSession(state.session, {
      feedback: { state: "loading", message: "Posizionamento della pedina in corso…" },
    });
    state.revision += 1;
    render();
    try {
      const placement = await requestSpellAreaPlacement({
        requestId,
        ruleId: persistent.ruleId,
        casterId: persistent.casterId,
        ruleChoice: persistent.castContext?.choice || "",
        context: {
          phase: "cast",
          spellId: persistent.spellId || "",
          recreation: true,
        },
      }, {
        broadcast: runtimeOverrides.broadcast || OBR.broadcast,
        windowRef: runtimeOverrides.windowRef || globalThis.window,
      });
      if (destroyed || !sceneLifecycle.isCurrent(operation)) return;
      if (placement?.status !== "confirmed") {
        state.session = updateSpellPanelSession(state.session, {
          feedback: {
            state: placement?.status === "cancelled" ? "info" : "error",
            message: placement?.status === "cancelled"
              ? "Posizionamento della pedina annullato."
              : "Posizionamento della pedina non riuscito.",
          },
        });
        state.revision += 1;
        render();
        return;
      }
      const position = spellBoardTokenPlacementPosition(placement.preview);
      const result = await executeSpellUnifiedBoardTokenRecreate({
        overview,
        position,
        runtime: persistentRuntime(runtimeOverrides.boardTokenRecreateExecutor, operation),
      });
      if (!sceneLifecycle.isCurrent(operation)) return;
      if (result.status === SPELL_UNIFIED_PERSISTENT_STATUS.RECREATED) {
        state.session = updateSpellPanelSession(state.session, {
          feedback: { state: "success", message: "Pedina ricreata." },
        });
        state.revision += 1;
        render();
        await refreshScene();
        return;
      }
      state.session = updateSpellPanelSession(state.session, {
        feedback: {
          state: "error",
          message: persistentResultMessage(result, "Ricreazione della pedina non riuscita."),
        },
      });
      state.revision += 1;
      render();
    } catch (error) {
      state.session = updateSpellPanelSession(state.session, {
        feedback: {
          state: "error",
          message: error?.message || "Posizionamento della pedina non riuscito.",
        },
      });
      state.revision += 1;
      render();
    } finally {
      pendingPlacementRequests.delete(requestId);
    }
  };

  const activeActionErrorMessage = (result) => (
    result?.errors?.[0]?.message
      || result?.validation?.errors?.[0]?.message
      || "Risoluzione dell'azione non riuscita."
  );

  const terminateActiveSpell = async (overview) => {
    if (!sceneAvailable() || state.committing || !overview) return;
    const operation = captureSceneOperation("spell-panel-spell-terminate");
    if (!sceneLifecycle.isCurrent(operation)) return;
    const context = overview.context || {};
    if (String(context.spellId || "").trim() === "blink") {
      patchSession({
        feedback: {
          state: "info",
          message: "Usa «Termina Intermittenza» per consumare l'azione e gestire il ritorno etereo.",
        },
      }, { clearFeedback: false });
      return;
    }
    const instanceId = String(overview.instanceId || context.instanceId || "").trim();
    const casterId = String(context.casterId || "").trim();
    const targetIds = uniqueIds(overview.targetIds?.length
      ? overview.targetIds
      : context.targetIds);
    const lifecycleTargetIds = uniqueIds([
      ...targetIds,
      ...(context.castContext?.staticZoneOwner === true && casterId ? [casterId] : []),
    ]);
    const canTerminate = lifecycleTargetIds.length > 0
      || (context.concentration === true && !!casterId)
      || ["present", "lifecycle-missing"].includes(overview.persistent?.state);
    if (!canTerminate) return;

    let ownerSceneContext = null;
    if (!runtimeOverrides.runEffectsMutation) {
      try {
        ownerSceneContext = await getEffectsMutationSceneContext({
          commandId: operation.operationId,
        });
      } catch (error) {
        if (sceneLifecycle.isCurrent(operation)) {
          patchSession({
            feedback: { state: "error", message: "La scena non è disponibile per la mutazione." },
          }, { clearFeedback: false });
        }
        return;
      }
      if (!sceneLifecycle.isCurrent(operation)) return;
    }

    const operations = [];
    if (context.concentration === true && casterId) {
      operations.push({
        type: "concentration:break",
        casterIds: [casterId],
        reference: String(context.concentrationRef || instanceId || context.storedName || "").trim(),
      });
    }
    const linkedEffectRemovals = (Array.isArray(context.effectInstances)
      ? context.effectInstances
      : [])
      .map((entry) => ({
        itemId: String(entry?.itemId || "").trim(),
        parentEffectId: instanceId,
      }))
      .filter((entry) => entry.itemId && entry.parentEffectId);
    if (linkedEffectRemovals.length) {
      operations.push({
        type: "condition:remove-parent-effects",
        removals: linkedEffectRemovals,
      });
    }
    operations.push(instanceId
      ? { type: "spell:remove-instance", targetIds: lifecycleTargetIds, instanceId }
      : {
        type: "spell:remove-name-source",
        targetIds: lifecycleTargetIds,
        name: String(context.storedName || overview.name || "").trim(),
        casterId: casterId || null,
      });

    state.committing = true;
    patchSession({
      feedback: { state: "loading", message: `Termino ${overview.name}…` },
    }, { clearFeedback: false });
    const selectedActiveInstance = Boolean(instanceId)
      && String(state.session?.activeInstanceId || "").trim() === instanceId;
    const selectedActionState = String(state.session?.activeActionState?.state || "").trim();
    const selectedActionId = String(state.session?.activeActionId || "").trim();
    const selectedAction = selectedActiveInstance
      ? (Array.isArray(overview.actions) ? overview.actions : [])
        .find((entry) => String(entry?.id || "").trim() === selectedActionId)
      : null;
    let activePopoverId = "";
    if (selectedActiveInstance && selectedActionState === "opened") {
      try {
        activePopoverId = selectedAction?.type === "resolve"
          ? buildSpellUnifiedPreparedPopoverRequest(overview).id
          : spellActiveResolutionPopoverId(instanceId, selectedActionId);
      } catch (error) {
        console.warn("[spell-unified-panel] active resolution id:", error?.message || error);
      }
    }
    const closeActivePopover = () => {
      if (!activePopoverId) return;
      const closePopover = runtimeOverrides.closePopover || ((id) => OBR.popover.close(id));
      try {
        void Promise.resolve(closePopover(activePopoverId)).catch((error) => {
          console.warn("[spell-unified-panel] active resolution close:", error?.message || error);
        });
      } catch (error) {
        console.warn("[spell-unified-panel] active resolution close:", error?.message || error);
      }
    };
    let mutationApplied = false;
    try {
      const mutationRunner = runtimeOverrides.runEffectsMutation || runEffectsMutation;
      const mutation = await mutationRunner(operations, {
        kind: "spell",
        label: `Terminato incantesimo: ${overview.name}`,
        targetIds: uniqueIds([casterId, ...lifecycleTargetIds]),
        sideEffects: instanceId ? [{
          type: "static-zone:remove-ended",
          selectors: [{ instanceId }],
        }] : [],
        commandId: ownerSceneContext?.commandId || operation.operationId,
        sceneIdentity: ownerSceneContext?.sceneIdentity || null,
      });
      if (!sceneLifecycle.isCurrent(operation)) return;
      const requireMutation = runtimeOverrides.requireAppliedEffectsMutation
        || requireAppliedEffectsMutation;
      requireMutation(mutation);
      mutationApplied = true;
      closeActivePopover();
      const pendingEvent = mutation?.pendingTerminations?.[0]
        || mutation?.pendingTermination
        || null;
      const pendingTermination = pendingEvent?.pendingTermination || pendingEvent;
      if (pendingTermination) {
        state.session = updateSpellPanelSession(state.session, {
          ...(context.terminalResolution ? {
            activeInstanceId: instanceId,
            activeActionId: `${DELAYED_BLAST_FIREBALL_ID}:detonate`,
            activeActionState: {
              state: "opened",
              instanceId,
              actionId: `${DELAYED_BLAST_FIREBALL_ID}:detonate`,
            },
          } : {}),
          feedback: {
            state: "info",
            message: `Risoluzione terminale pronta per ${overview.name}.`,
          },
        });
        if (context.terminalResolution) {
          activePopupOperation = operation;
          try {
            await openDelayedBlastFireballResolution(overview, pendingTermination);
          } catch (error) {
            activePopupOperation = null;
            state.session = updateSpellPanelSession(state.session, {
              activeActionState: {
                state: "selected",
                instanceId,
                actionId: `${DELAYED_BLAST_FIREBALL_ID}:detonate`,
                error: error?.message || "Popup detonazione non disponibile.",
              },
              feedback: {
                state: "error",
                message: error?.message || "Popup detonazione non disponibile.",
              },
            });
          }
        }
      } else if (instanceId) {
        state.activeOverview = state.activeOverview.filter((entry) => (
          String(entry?.instanceId || entry?.context?.instanceId || "").trim() !== instanceId
        ));
        state.session = updateSpellPanelSession(state.session, {
          ...(selectedActiveInstance ? {
            activeInstanceId: "",
            activeActionId: "",
            activeActionState: null,
          } : {}),
          feedback: { state: "success", message: `${overview.name} terminato.` },
        });
      } else {
        state.session = updateSpellPanelSession(state.session, {
          feedback: { state: "success", message: `${overview.name} terminato.` },
        });
      }
    } catch (error) {
      if (!sceneLifecycle.isCurrent(operation)) return;
      state.session = updateSpellPanelSession(state.session, {
        feedback: {
          state: "error",
          message: error?.message || "Terminazione dell'incantesimo non riuscita.",
        },
      });
    } finally {
      state.committing = false;
      state.revision += 1;
      render();
    }
    if (!mutationApplied) return;
    if (targetIds.length) {
      const refreshLabels = runtimeOverrides.refreshConditionLabels || refreshConditionLabels;
      void Promise.resolve()
        .then(() => refreshLabels(targetIds))
        .catch((error) => {
          console.warn("[spell-unified-panel] condition labels refresh:", error?.message || error);
        });
    }
    try {
      await refreshScene();
    } catch (error) {
      console.warn("[spell-unified-panel] scene refresh after termination:", error?.message || error);
    }
  };

  // A prepared spell resolved in this panel (Symbol's glyph): its area, outcomes and undo are those of a cast.
  const enterPreparedAreaResolution = (overview, choiceValue) => {
    const context = overview.context || overview;
    const spellId = String(context.spellId || state.contract?.spell?.id || "").trim();
    const slotLevel = numeric(
      context.castContext?.slotLevel
        ?? state.session?.slotLevel
        ?? state.contract?.presentation?.slot?.default,
    );
    const nextContract = buildContract(spellId, {
      phase: "resolve",
      variant: choiceValue,
      slotLevel,
    });
    if (!nextContract) return;
    state.contract = nextContract;
    state.session = updateSpellPanelSession(state.session, {
      spellId,
      phase: "resolve",
      activeActionId: "",
      activeInstanceId: "",
      activeActionState: null,
      activeConcentration: {
        instanceId: String(context.instanceId || overview.instanceId || "").trim(),
        spellId,
      },
      casterId: firstValidCaster(state.casters, context.casterId || state.session.casterId),
      slotLevel,
      variant: choiceValue,
      castContext: {
        ...(context.castContext && typeof context.castContext === "object"
          ? context.castContext
          : {}),
        phase: "resolve",
        ...(slotLevel === null ? {} : { slotLevel }),
      },
      targetIds: [],
      primaryTargetId: "",
      outcomes: {},
      targetContext: {},
      placement: null,
      commitState: { state: "idle" },
      feedback: {
        state: "info",
        message: spellId === "freezing-sphere" ? "Posiziona la sfera dove esplode il globo." : "Glifo pronto: posiziona la sfera dove si trova.",
      },
    });
    updateEligibility();
    state.revision += 1;
    render();
  };

  // A readied spell goes off (lot T6c of docs/STUDIO_AZIONI_DI_TURNO.md): its own cast, on its caster, at the slot of its
  // hold, the hold named apart (readiedReleaseHoldId in spellUnifiedPanelCore.js).
  const enterReadiedRelease = (overview) => {
    const context = overview.context || overview;
    const spellId = String(context.spellId || state.contract?.spell?.id || "").trim();
    const holdId = String(context.instanceId || overview.instanceId || "").trim();
    const slotLevel = numeric(context.castContext?.slotLevel);
    const nextContract = buildContract(spellId, { slotLevel });
    if (!nextContract || !holdId) return;
    state.contract = nextContract;
    state.session = createSpellPanelSession({
      contract: nextContract,
      spellId,
      casterId: firstValidCaster(state.casters, context.casterId || state.session.casterId),
      ...(slotLevel === null ? {} : { slotLevel, castContext: { slotLevel } }),
      readiedRelease: { instanceId: holdId },
      feedback: {
        state: "info",
        message: `Rilascio di ${nextContract.spell?.label || "l'incantesimo"}: scegli bersagli o area, poi Rilascia. Si spende la reazione.`,
      },
    });
    updateEligibility();
    state.revision += 1;
    render();
  };

  const executeActiveAction = async () => {
    if (!sceneAvailable() || state.committing || ["loading", "opened"].includes(
      String(state.session?.activeActionState?.state || "").trim(),
    )) return;
    const operation = captureSceneOperation("spell-panel-active-action");
    if (!sceneLifecycle.isCurrent(operation)) return;
    const { overview, action } = activeActionForSession();
    const actionId = String(state.session?.activeActionId || "").trim();
    if (!overview || !actionId || !action) {
      patchSession({
        activeActionState: {
          state: "failed",
          instanceId: state.session?.activeInstanceId || "",
          actionId,
          error: "L'azione attiva non è più disponibile.",
        },
        feedback: {
          state: "error",
          message: "L'azione attiva non è più disponibile.",
        },
      }, { clearFeedback: false });
      return;
    }

    const context = overview.context || overview;
    const choiceValue = state.session?.activeActionState?.choiceValue
      || state.session?.variant
      || context.castContext?.choice
      || "";
    if (action.type === "resolve" && action.readied === true) {
      enterReadiedRelease(overview);
      return;
    }
    if (
      action.type === "resolve"
      && PREPARED_AREA_RESOLUTION_SPELL_IDS.has(String(context.spellId || "").trim())
    ) {
      enterPreparedAreaResolution(overview, choiceValue);
      return;
    }
    state.committing = true;
    state.session = updateSpellPanelSession(state.session, {
      activeActionState: {
        state: "loading",
        instanceId: overview.instanceId,
        actionId,
        choiceValue,
      },
      commitState: { state: "committing" },
      feedback: { state: "loading", message: "Risoluzione in corso…" },
    });
    state.revision += 1;
    render();

    activePopupOperation = null;
    let result;
    try {
      const liveSceneEpoch = currentSceneEpoch();
      const capturedSceneEpoch = numeric(context.sceneEpoch);
      result = await executeSpellUnifiedActiveAction({
        overview,
        action,
        actionId,
        selectedTargetIds: state.session.targetIds,
        choiceValue,
        sceneEpoch: runtimeOverrides.sceneEpoch ?? capturedSceneEpoch ?? liveSceneEpoch,
        currentSceneEpoch: runtimeOverrides.currentSceneEpoch ?? liveSceneEpoch,
        turnKey: context.turnKey || context.appliedAt?.turnKey || "",
        revision: context.revision,
        currentRevision: runtimeOverrides.currentRevision,
        runtime: {
          sceneEpoch: operation.epoch,
          sceneIdentity: null,
          commandId: operation.operationId,
          isCurrent: () => sceneLifecycle.isCurrent(operation),
          ...(!runtimeOverrides.activeExecutor
            && !runtimeOverrides.preparedExecutor
            && !runtimeOverrides.zoneMovementExecutor
            && !runtimeOverrides.zoneDirectionExecutor
            ? {
              getSceneContext: () => getEffectsMutationSceneContext({
                commandId: operation.operationId,
              }),
            }
            : {}),
          openActiveResolution,
          openPreparedResolution,
          ...(runtimeOverrides.activeExecutor
            ? { activeExecutor: runtimeOverrides.activeExecutor }
            : {}),
          ...(runtimeOverrides.preparedExecutor
            ? { preparedExecutor: runtimeOverrides.preparedExecutor }
            : {}),
          ...(runtimeOverrides.zoneMovementExecutor
            ? { zoneMovementExecutor: runtimeOverrides.zoneMovementExecutor }
            : {}),
          ...(runtimeOverrides.zoneDirectionExecutor
            ? { zoneDirectionExecutor: runtimeOverrides.zoneDirectionExecutor }
            : {}),
        },
      });
    } catch (error) {
      result = {
        status: SPELL_UNIFIED_ACTIVE_STATUS.FAILED,
        errors: [{ message: error?.message || "Risoluzione dell'azione non riuscita." }],
      };
    }
    if (!sceneLifecycle.isCurrent(operation)) return;
    state.committing = false;

    if (result.status === SPELL_UNIFIED_ACTIVE_STATUS.POPUP_OPENED) {
      activePopupOperation = operation;
      state.session = updateSpellPanelSession(state.session, {
        activeActionState: {
          state: "opened",
          instanceId: overview.instanceId,
          actionId,
          choiceValue,
        },
        commitState: { state: "idle" },
        feedback: { state: "info", message: "Risoluzione aperta nel popup dedicato." },
      });
      state.revision += 1;
      render();
      return;
    }

    if (result.status === SPELL_UNIFIED_ACTIVE_STATUS.EXECUTED) {
      const hasUndo = result.undoAvailable === true && !!result.historyEntryId;
      const pendingEvent = result?.pendingTerminations?.[0]
        || result?.pendingTermination
        || null;
      const pendingTermination = pendingEvent?.pendingTermination || pendingEvent;
      const blinkTerminalPending = String(context.spellId || "").trim() === "blink"
        && !!pendingTermination;
      state.session = updateSpellPanelSession(state.session, {
        activeActionState: {
          state: "executed",
          instanceId: overview.instanceId,
          actionId,
          choiceValue,
        },
        commitState: {
          state: "committed",
          activationId: result.historyEntryId || overview.instanceId || null,
        },
        undoState: {
          state: hasUndo ? "available" : "unavailable",
          available: hasUndo,
          activationId: result.historyEntryId || null,
        },
        feedback: {
          state: "success",
          message: blinkTerminalPending
            ? "Intermittenza: scegli ora lo spazio di ritorno."
            : result.changedIds?.length
            ? `Azione completata su ${result.changedIds.length} elementi.`
            : "Azione completata.",
        },
      });
      state.revision += 1;
      render();
      await refreshScene();
      if (blinkTerminalPending && sceneLifecycle.isCurrent(operation)) {
        const liveOverview = state.activeOverview.find((entry) => (
          String(entry?.instanceId || "").trim() === String(overview.instanceId || "").trim()
        ));
        const returnAction = liveOverview?.actions?.find((entry) => (
          String(entry?.id || "").trim() === "blink-return"
        ));
        if (liveOverview && returnAction) {
          const currentEpoch = currentSceneEpoch();
          const built = buildSpellUnifiedActiveResolutionPayload({
            overview: liveOverview,
            action: returnAction,
            actionId: returnAction.id,
            sceneEpoch: currentEpoch,
            currentSceneEpoch: currentEpoch,
            currentRevision: runtimeOverrides.currentRevision,
            turnKey: liveOverview.context?.turnKey || "",
            revision: liveOverview.context?.revision,
          });
          if (built.payload) {
            try {
              await openActiveResolution(built.payload);
              activePopupOperation = operation;
              state.session = updateSpellPanelSession(state.session, {
                activeInstanceId: liveOverview.instanceId,
                activeActionId: returnAction.id,
                activeActionState: {
                  state: "opened",
                  instanceId: liveOverview.instanceId,
                  actionId: returnAction.id,
                },
                commitState: { state: "idle" },
                feedback: {
                  state: "info",
                  message: "Scegli lo spazio di ritorno sulla mappa.",
                },
              });
              state.revision += 1;
              render();
            } catch (error) {
              state.session = updateSpellPanelSession(state.session, {
                activeInstanceId: liveOverview.instanceId,
                activeActionId: returnAction.id,
                activeActionState: {
                  state: "selected",
                  instanceId: liveOverview.instanceId,
                  actionId: returnAction.id,
                  error: error?.message || "Popup ritorno non disponibile.",
                },
                feedback: {
                  state: "error",
                  message: error?.message || "Popup ritorno non disponibile.",
                },
              });
              state.revision += 1;
              render();
            }
          }
        }
      }
      return;
    }

    state.session = updateSpellPanelSession(state.session, {
      activeActionState: {
        state: "failed",
        instanceId: overview.instanceId,
        actionId,
        choiceValue,
        error: activeActionErrorMessage(result),
      },
      commitState: { state: "failed", error: activeActionErrorMessage(result) },
      feedback: { state: "error", message: activeActionErrorMessage(result) },
    });
    state.revision += 1;
    render();
  };

  const handlePopupResult = async (event) => {
    if (!sceneAvailable()) return;
    const popupOperation = activePopupOperation;
    if (!popupOperation || !sceneLifecycle.isCurrent(popupOperation)) return;
    const data = event?.data && typeof event.data === "object" ? event.data : event;
    const status = String(data?.status || "").trim();
    if (!Object.values(SPELL_UNIFIED_PANEL_POPUP_STATUSES).includes(status)) return;
    const instanceId = String(state.session?.activeInstanceId || "").trim();
    const actionId = String(state.session?.activeActionId || "").trim();
    if (!isSpellUnifiedPopupEvent(event, { instanceId, actionId })) return;
    if (String(state.session?.activeActionState?.state || "").trim() !== "opened") return;
    activePopupOperation = null;

    const nextState = status === SPELL_UNIFIED_PANEL_POPUP_STATUSES.FAILED
      ? "failed"
      : "selected";
    const message = status === SPELL_UNIFIED_PANEL_POPUP_STATUSES.COMPLETED
      ? data?.message || "Risoluzione completata."
      : status === SPELL_UNIFIED_PANEL_POPUP_STATUSES.FAILED
        ? data?.message || "Risoluzione non riuscita."
        : "Risoluzione chiusa; nessuna modifica aggiuntiva eseguita.";
    const completedHistory = status === SPELL_UNIFIED_PANEL_POPUP_STATUSES.COMPLETED
      ? spellExecutionHistoryDetails(data)
      : null;
    const hasUndo = completedHistory?.undoAvailable === true
      && !!completedHistory.historyEntryId;
    state.session = updateSpellPanelSession(state.session, {
      activeActionState: {
        state: nextState,
        instanceId,
        actionId,
        choiceValue: state.session?.activeActionState?.choiceValue || "",
        ...(status === SPELL_UNIFIED_PANEL_POPUP_STATUSES.FAILED
          ? { error: message }
          : {}),
      },
      commitState: status === SPELL_UNIFIED_PANEL_POPUP_STATUSES.COMPLETED
        ? {
          state: "committed",
          activationId: completedHistory.historyEntryId || null,
        }
        : { state: "idle" },
      ...(status === SPELL_UNIFIED_PANEL_POPUP_STATUSES.COMPLETED
        ? {
          undoState: {
            state: hasUndo ? "available" : "unavailable",
            available: hasUndo,
            activationId: completedHistory.historyEntryId || null,
          },
        }
        : {}),
      feedback: {
        state: status === SPELL_UNIFIED_PANEL_POPUP_STATUSES.COMPLETED
          ? "success"
          : status === SPELL_UNIFIED_PANEL_POPUP_STATUSES.FAILED
            ? "error"
            : "info",
        message,
      },
    });
    state.revision += 1;
    render();
    if (status !== SPELL_UNIFIED_PANEL_POPUP_STATUSES.FAILED && sceneAvailable()) {
      await refreshScene();
    }
  };

  const resetSceneBaseline = (message, { ready: nextReady = false } = {}) => {
    summons.reset();
    gust.reset();
    cantrips.reset();
    thorns.reset();
    attackVisuals.reset();
    frost.reset();
    iceWall.reset();
    ++targetingSelectionSequence;
    activePopupOperation = null;
    void closeActiveResolutionPopover();
    provider.clearTargetingReference?.();
    const requestIds = [...pendingPlacementRequests];
    pendingPlacementRequests.clear();
    void Promise.all(requestIds.map((requestId) => (
      cancelSpellAreaPlacementRequest(requestId, {
        broadcast: runtimeOverrides.broadcast || OBR.broadcast,
      }).catch(() => false)
    )));
    if (refreshTimer) clearTimeout(refreshTimer);
    refreshTimer = null;
    refreshQueued = false;
    grantOwner = "";
    sourceId = "";
    state.casters = [];
    state.targetCandidates = [];
    state.teleportPassengerCandidateIds = [];
    state.activeOverview = [];
    state.concentrationSummary = {};
    state.loading = !nextReady;
    state.committing = false;
    state.session = updateSpellPanelSession(state.session, {
      casterId: "",
      passengerId: "",
      targetIds: [],
      primaryTargetId: "",
      outcomes: {},
      targetContext: {},
      placement: null,
      triggerRuntime: null,
      activeInstanceId: "",
      activeActionId: "",
      activeActionState: null,
      commitState: { state: "idle" },
      undoState: { state: "unavailable", available: false, activationId: null },
      feedback: { state: nextReady ? "info" : "error", message },
    });
    updateEligibility();
    state.revision += 1;
    render();
  };

  const destroy = async () => {
    if (destroyed) return;
    destroyed = true;
    stopWatchingFloor();
    summons.reset();
    releaseBoardReview();
    globalThis.removeEventListener?.("pagehide", destroy);
    if (ownsSceneLifecycle) sceneLifecycle.dispose();
    unsubscribeSceneLifecycle?.();
    unsubscribeSceneLifecycle = null;
    activePopupOperation = null;
    await closeActiveResolutionPopover();
    ++targetingSelectionSequence;
    provider.clearTargetingReference?.();
    await Promise.all([...pendingPlacementRequests].map((requestId) => (
      cancelSpellAreaPlacementRequest(requestId, {
        broadcast: runtimeOverrides.broadcast || OBR.broadcast,
      }).catch(() => false)
    )));
    pendingPlacementRequests.clear();
    unsubscribeSelection?.();
    unsubscribeItems?.();
    unsubscribeInitiativeState?.();
    unsubscribePopup?.();
    unsubscribeCounterspellResult?.();
    castReactionPrompt.destroy();
    unsubscribeSelection = null;
    unsubscribeItems = null;
    unsubscribeInitiativeState = null;
    unsubscribePopup = null;
    if (refreshTimer) clearTimeout(refreshTimer);
    refreshTimer = null;
    refreshQueued = false;
  };

  const resetConfiguration = () => {
    const spellId = String(state.contract?.spell?.id || state.session?.spellId || "").trim();
    ++targetingSelectionSequence;
    provider.clearTargetingReference?.();
    if (spellId) {
      state.contract = buildContract(spellId, {
        phase: state.session?.phase || "",
        slotLevel: state.session?.slotLevel ?? null,
        castContext: state.session?.castContext,
      });
    }
    state.session = updateSpellPanelSession(state.session, {
      spellId,
      activeActionId: "",
      activeInstanceId: "",
      activeActionState: null,
      variant: "",
      passengerId: "",
      targetIds: [],
      primaryTargetId: "",
      outcomes: {},
      targetContext: {},
      placement: null,
      hpValues: { hp: null, damage: null, healing: null },
      sharedHp: { policy: "once", chosenTargetIds: {} },
      castContext: {
        ...state.session.castContext,
        ...(state.contract?.presentation?.composition?.key
          ? { [state.contract.presentation.composition.key]: null }
          : {}),
      },
      triggerRuntime: null,
      commitState: { state: "idle" },
      feedback: { state: "info", message: "Configurazione azzerata." },
    });
    updateEligibility();
    state.revision += 1;
    render();
  };

  // Avvisi di reazione, lot R2 (docs/STUDIO_AVVISI_REAZIONE.md): before a cast, the creatures that can counter it. The
  // first Lancia stops and shows who, with what and why; Lancia again casts without the reaction (decision D2). Usa
  // opens Counterspell's popup filled in; its result comes back here: countered, the cast does not start (the popup
  // already spends the countered caster's slot); not countered or closed, Lancia casts. Nothing is written here.
  const reactionBox = documentRef.getElementById("spell-unified-reaction-prompt");
  const reactionWait = documentRef.getElementById("spell-unified-reaction-wait");
  const idleCastReaction = () => ({ key: "", phase: "", requestId: "", label: "" });
  let castReaction = idleCastReaction();
  let castReactionAttempt = 0;
  let castReactionChecking = false;
  const castReactionKey = () => JSON.stringify([
    state.session?.casterId || "", state.contract?.spell?.id || "", state.session?.slotLevel ?? null, state.slotSource,
    selectedMetamagic()?.unseenCast === true,
  ]);
  function labelCastResume() {
    if (!castReaction.phase || castReaction.key !== castReactionKey()) return;
    const button = root.querySelector(".unified-primary-button");
    const id = button?.dataset?.primaryAction;
    if (id === "apply" || id === "prepare") button.textContent = castResumeLabel(castReaction.phase, id === "prepare");
  }
  async function checkCastPause(reactorId) {
    if (castReactionChecking || castReaction.settling || !castReaction.phase) return false;
    const pause = castReaction;
    castReactionChecking = true;
    try {
      const ids = state.session.targetIds;
      const valid = await canResumeCast(runtimeOverrides.obr || OBR, pause.turn, state.session.casterId, ids, reactorId);
      if (destroyed || pause !== castReaction || pause.key !== castReactionKey()) return false;
      if (valid && JSON.stringify(ids) === JSON.stringify(state.session.targetIds)) return true;
      castReaction = idleCastReaction();
      castReactionPrompt.update({ event: null });
      hideReactionWait();
      patchSession({ feedback: { state: "info", message: "Reazione scaduta. Riprova." } }, { clearFeedback: false });
      return false;
    } finally {
      castReactionChecking = false;
    }
  }
  const castSpellLevel = () => {
    const spell = state.contract?.spell || {};
    const level=spell.level ?? getSpellDefinition(spell.id)?.level;
    if (Number(level) === 0) return 0;
    const slot = Number(state.session?.slotLevel);
    if (Number.isInteger(slot) && slot > 0) return slot;
    return Number.isInteger(Number(level)) ? Number(level) : null;
  };
  // The spell's Italian name, from the catalog: the contract's spell carries its id.
  const castSpellName = () => {
    const spell = state.contract?.spell || {};
    return String(getSpellDefinition(spell.id)?.displayName || spell.displayName || spell.name || "").trim();
  };
  // Above the fixed Lancia row, whatever its height.
  const damageReactionsBox = documentRef.getElementById("spell-unified-damage-reactions");
  const placeReactionBoxes = () => {
    const footer = root.querySelector?.(".unified-review-footer");
    const base = Math.max(56, Number(footer?.offsetHeight) || 64) + 8;
    const lines = damageReactionsBox && !damageReactionsBox.hidden ? (Number(damageReactionsBox.offsetHeight) || 0) + 6 : 0;
    if (damageReactionsBox?.style) damageReactionsBox.style.bottom = `${base}px`;
    if (reactionBox?.style) reactionBox.style.bottom = `${base + lines}px`;
    if (reactionWait?.style) reactionWait.style.bottom = `${base + lines}px`;
  };
  let voiceKey="";
  const voiceContext=()=>JSON.stringify([castReactionKey(),state.session?.targetIds,state.session?.commitState?.activationId]);
  async function offerVoice(cast,operation) {
    if (!cast || !reactionWait || !sceneLifecycle.isCurrent(operation)) return;
    const obr=runtimeOverrides.obr || OBR;
    const scene=async()=>{
      const [items,metadata]=await Promise.all([obr.scene.items.getItems([cast.casterId,...cast.ids]),obr.scene.getMetadata()]);
      return {items,turn:metadata?.[ID+"/state"]};
    };
    const key=voiceContext();
    const available=await scene().catch(()=>null);
    if (!available || !sceneLifecycle.isCurrent(operation) || key!==voiceContext()) return;
    const allies=voiceAllies(cast,available.items,available.turn);
    if (!allies.length) return;
    voiceKey=key;
    showReactionWait("Voce dell’Autorità · un attacco con arma al tavolo contro un bersaglio che vedi. Segna la reazione di un alleato.",
      [...allies.map(a=>[a.name || a.id,a.id,"reaction-prompt-use"]),["Ignora",""]],async actorId=>{
        if (voiceKey!==key || key!==voiceContext()) return;
        hideReactionWait();
        if (!actorId) return;
        try {
          const {items,turn}=await scene();
          if (!sceneLifecycle.isCurrent(operation) || key!==voiceContext()) return;
          const plan=voiceReaction(cast,items,turn,actorId);
          const result=await runEffectsMutation(plan.operations,{...plan.options,sceneEpoch:operation.epoch});
          requireAppliedEffectsMutation(result);
          void Promise.resolve(refreshConditionLabels([actorId])).catch(()=>{});
          if (sceneLifecycle.isCurrent(operation)) await refreshScene();
        } catch (error) {
          if (sceneLifecycle.isCurrent(operation)) patchSession({ feedback:{state:"error",message:error.message} },{clearFeedback:false});
        }
      });
  }
  const hideReactionWait = () => {
    voiceKey="";
    if (!reactionWait) return;
    reactionWait.hidden = true;
    reactionWait.replaceChildren();
  };
  // Lot R2b, Magic-User's Nemesis: the caster failed its save, the spell fails and what it costs is spent all the same
  // (prepareSpellSlotSpend, as the cast would), in a command of its own with its History entry. { ok, message }.
  const spendFailedCast = async (reactor) => {
    const operation = captureSceneOperation("spell-panel-failed-cast");
    const spend = await prepareSpellSlotSpend(operation,"",true);
    if (!sceneLifecycle.isCurrent(operation)) return { ok: false, message: "Scena cambiata: riprova." };
    if (!spend) return { ok: false, message: "Lancio annullato." };
    if (!spend.extraOperations?.length && !spend.elderCast?.surgeBonus) return { ok: true, message: "niente da spendere" };
    const label = `${castSpellName() || "Incantesimo"}: fallisce (${reactor.label})`;
    const result = await runEffectsMutation(spend.extraOperations, {
      ...(spend.elderCast?.pointCost || spend.elderCast?.surgeBonus ? {metadataPatches:[spend.elderCast.patch],sceneMetadataPreconditions:spend.elderCast.checks}:{}),
      kind: "spell-failed", label, targetIds: [state.session?.casterId || ""],
      history: { kind: "spell-failed", label, payload: { reaction: { id: reactor.reactionId, reactorId: reactor.id } } },
    });
    requireAppliedEffectsMutation(result);
    return { ok: true, message: spend.spellCost ? `speso: ${spend.spellCost}` : "costo speso" };
  };
  // Lot R2b, Spell Thief: the caster failed its save, the spell has no effect on the thief, who steals it (a spell of
  // the 1st level or higher; a cantrip is only denied): the feature's own flow, with its use and the reaction.
  const stealCastSpell = async (reactor) => {
    const spell = state.contract?.spell || {};
    try {
      const { activateClassFeature } = await import("./classFeatureRuntime.js");
      const casterId=state.session.casterId;
      const card=castReactionItems.find(item=>item.id===reactor.id)?.metadata?.[ID+"/meta"]?.initiativeCard;
      const spellMode=theftMode(card,getSpellDefinition(spell.id)?.level ?? spell.level,castSpellLevel());
      const targets=state.session.targetIds || [];
      let deniedCast=null;
      if (theftEndsCast(state.contract.execution,targets,reactor.id)) {
        const operation=captureSceneOperation("spell-panel-denied-cast");
        const payment=await prepareSpellSlotSpend(operation,"",true);
        if (!payment || !sceneLifecycle.isCurrent(operation) || castReaction.key!==castReactionKey()
          || JSON.stringify(targets)!==JSON.stringify(state.session.targetIds))
          return {ok:false,message:"Lancio annullato o modificato."};
        deniedCast={casterId,extraOperations:payment.extraOperations,
          metamagic:payment.elderCast?.pointCost || payment.elderCast?.surgeBonus ? payment.elderCast : null};
      }
      const result=await activateClassFeature({ sourceId: reactor.id, featureId: reactor.featureId, targetIds: [casterId],
        spellId: spell.id || "", spellName: castSpellName(), spellMode, deniedCast, spellLevelConfirmed: true });
      return {ok:true,closed:!!deniedCast,stolen:spellMode==="steal" ? result.instance.instanceId : ""};
    } catch (error) {
      return { ok: false, message: String(error?.message || error || "Ladro di Incantesimi non registrato.") };
    }
  };
  // outcome: "countered", "failed" or "closed" from Counterspell's popup; "proceed-now" from Prosegui; lot R2b:
  // "nemesis-failed" and "nemesis-passed" (Magic-User's Nemesis), "thief-failed" and "thief-passed" (Spell Thief).
  const settleCastReaction = async (outcome, requestId = castReaction.requestId) => {
    if (castReaction.phase !== "waiting" || !requestId || requestId !== castReaction.requestId || castReaction.settling) return;
    const spellName = castSpellName() || "l'incantesimo";
    const reactor = castReaction.reactor || {};
    if (!await checkCastPause(reactor.id)) return;
    if (outcome === "nemesis-failed" || outcome === "thief-failed" || outcome === "thief-passed") {
      castReaction = { ...castReaction, settling: true };
      const result = outcome === "nemesis-failed" ? await spendFailedCast(reactor)
        : outcome === "thief-failed" ? await stealCastSpell(reactor)
          : await useReactionFeature({ sourceId: reactor.id, featureId: reactor.featureId });
      if (castReaction.requestId !== requestId) return;
      castReaction = { ...castReaction, settling: false };
      if (!result.ok) {
        patchSession({ feedback: { state: "error", message: result.message } }, { clearFeedback: false });
        return;
      }
      hideReactionWait();
      if (outcome === "nemesis-failed") {
        summons.release();
        castReaction = { ...castReaction, phase: "cancelled" };
        patchSession({ ...(boardReview ? {placement:null} : {}), feedback: { state: "info",
          message: `${spellName} fallisce per la ${reactor.label} (${result.message}): il lancio non parte.` } },
        { clearFeedback: false });
        return;
      }
      castReaction = { ...castReaction, phase: "proceed" };
      if (outcome === "thief-failed") {
        const targets = () => (Array.isArray(state.session?.targetIds) ? state.session.targetIds : []);
        castReaction={...castReaction,phase:result.closed?"cancelled":"proceed",excluded:reactor.id,stolen:result.stolen};
        if (targets().includes(reactor.id)) {
          if (state.session.placement?.targetLocked) patchSession({
            placement:{...state.session.placement,targetLocked:false,targetsEdited:true},
          });
          await callbacks.onTargetToggle?.(reactor.id, false);
        }
        const detail=result.closed ? " Nessun altro bersaglio. Costo del lancio registrato."
          : targets().includes(reactor.id) ? " Rimuovi il Ladro dai bersagli prima di proseguire." : "";
        if (result.closed) summons.release();
        patchSession({ ...(result.closed && boardReview ? {placement:null} : {}), feedback: { state: "info",
          message: reactor.name+" evita "+spellName+(result.stolen?" e lo ruba per 8 ore.":".")+detail } }, { clearFeedback: false });
        return;
      }
      patchSession({ feedback: { state: "info",
        message: `${reactor.label}: TS superato, reazione e uso segnati.` } },
      { clearFeedback: false });
      return;
    }
    hideReactionWait();
    if (outcome === "nemesis-passed") {
      castReaction = { ...castReaction, phase: "proceed" };
      patchSession({ feedback: { state: "info", message: `${reactor.label}: TS superato.` } },
        { clearFeedback: false });
      return;
    }
    if (outcome === "countered") {
      summons.release();
      castReaction = { ...castReaction, phase: "cancelled" };
      patchSession({ ...(boardReview ? {placement:null} : {}), feedback: { state: "info",
        message: `${spellName}: annullato dal ${castReaction.label}, il lancio non parte.` } },
      { clearFeedback: false });
      return;
    }
    castReaction = { ...castReaction, phase: "proceed" };
    if (outcome === "proceed-now") {
      void commit();
      return;
    }
    patchSession({ feedback: { state: "info", message: outcome === "failed"
      ? `Il Controincantesimo non ha annullato ${spellName}.`
      : `Controincantesimo chiuso senza lancio.` } }, { clearFeedback: false });
  };
  const COUNTERSPELL_WAIT_BUTTONS = [["Annullato: non lanciare", "countered"], ["Prosegui", "proceed-now", "reaction-prompt-use"]];
  const showReactionWait = (message, buttons = COUNTERSPELL_WAIT_BUTTONS,choose=settleCastReaction) => {
    if (!reactionWait) return;
    const text = documentRef.createElement("span");
    text.className = "reaction-prompt-why";
    text.textContent = message;
    const button = (label, outcome, className = "") => {
      const node = documentRef.createElement("button");
      node.type = "button";
      node.className = `reaction-prompt-button${className ? ` ${className}` : ""}`;
      node.textContent = label;
      node.dataset.reactionWait = outcome;
      node.addEventListener("click", () => { void choose(outcome); });
      return node;
    };
    const foot = documentRef.createElement("div");
    foot.className = "reaction-prompt-foot";
    foot.append(...buttons.map(([label, outcome, className]) => button(label, outcome, className)));
    reactionWait.replaceChildren(text, foot);
    reactionWait.hidden = false;
    labelCastResume();
    placeReactionBoxes();
  };
  const useCastReaction = async (candidate) => {
    if (!await checkCastPause(candidate?.reactorId)) return;
    if (candidate?.flow === "modifier") return addCastDamageReaction(candidate);
    if (candidate?.flow === "activate-feature") return activateCastReactionFeature(candidate);
    // Lot R4: a monster's reaction (a Parry, a reaction after a hit): its "Reazione usata"; the GM changes the outcome.
    if (candidate?.source === "monster") {
      const used = await useReactionFeature({ sourceId: candidate.reactorId, monster: true, label: candidate.label });
      patchSession({ feedback: { state: used.ok ? "success" : "error",
        message: used.ok ? `${candidate.reactorName} · ${candidate.label}: reazione segnata. ${reactionPromptEffectText(candidate, castReactionItems)}.` : used.message } },
      { clearFeedback: false });
      return;
    }
    const casterName = state.casters.find((item) => item.id === state.session?.casterId)?.name || "Il lanciatore";
    // Lot F6-4 of docs/STUDIO_TALENTI.md (decision K4): Mage Slayer's strike, in the attack console off turn for the
    // reactor. The map's selection stays as it is (the panel's targets follow it): the GM picks the caster there. The
    // cast waits for the button, which then counts as Ignora.
    if (candidate?.flow === "off-turn-attack") {
      const { openPcAttackConsoleForActor } = await import("./pcAttackLauncher.js");
      await openPcAttackConsoleForActor(candidate.reactorId);
      patchSession({ feedback: { state: "info", message: `${candidate.reactorName} · ${candidate.label}: nella console attacchi, fuori turno, `
        + `scegli ${casterName} come bersaglio.` } }, { clearFeedback: false });
      return;
    }
    const requestFor = (kind) => `${kind}:${Date.now().toString(36)}:${Math.random().toString(36).slice(2)}`;
    const reactor = { id: candidate?.reactorId || "", name: candidate?.reactorName || "", featureId: candidate?.featureId || "",
      reactionId: candidate?.reactionId || "", label: `${candidate?.label || "Reazione"} di ${candidate?.reactorName || ""}` };
    // Lot R2b, Magic-User's Nemesis: its use and the reaction now; the save at the table decides the cast.
    if (candidate?.reactionId === "magic-users-nemesis") {
      const used = await useReactionFeature({ sourceId: reactor.id, featureId: reactor.featureId });
      if (!used.ok) {
        patchSession({ feedback: { state: "error", message: used.message } }, { clearFeedback: false });
        return;
      }
      castReaction = { ...castReaction, phase: "waiting", requestId: requestFor("nemesis"), label: reactor.label, reactor };
      showReactionWait(`${reactor.label}: ${casterName} tira il ${reactionPromptEffectText(candidate, castReactionItems)}.`,
        [["TS fallito: fallisce", "nemesis-failed"], ["TS superato: prosegui", "nemesis-passed", "reaction-prompt-use"]]);
      return;
    }
    // Lot R2b, Spell Thief: the save first; its use and the reaction with the outcome.
    if (candidate?.reactionId === "spell-thief") {
      castReaction = { ...castReaction, phase: "waiting", requestId: requestFor("thief"), label: reactor.label, reactor };
      showReactionWait(`${reactor.label}: ${casterName} tira il ${reactionPromptEffectText(candidate, castReactionItems)}.`,
        [["TS fallito", "thief-failed"], ["TS superato: prosegui", "thief-passed", "reaction-prompt-use"]]);
      return;
    }
    if (candidate?.flow !== "counterspell") return;
    const requestId = `counterspell:${Date.now().toString(36)}:${Math.random().toString(36).slice(2)}`;
    castReaction = { ...castReaction, phase: "waiting", requestId, label: `Controincantesimo di ${candidate.reactorName}` };
    await openCounterspellPopover({ sourceId: candidate.reactorId, targetId: state.session?.casterId || "",
      spellId: state.contract?.spell?.id || "", spellLevel: castSpellLevel(), requestId, targetFeatureId: grantId });
    showReactionWait(`In attesa del Controincantesimo di ${candidate.reactorName}: il lancio parte solo se non annulla.`);
  };
  let castReactionItems = [];
  const castReactionPrompt = createReactionPrompt(reactionBox, {
    documentRef, buttonClass: "reaction-prompt-button", ignoreHint: "",
    onUse: (candidate) => useCastReaction(candidate), onRender: (shown) => { if (shown) placeReactionBoxes(); },
  });
  const unsubscribeCounterspellResult = reactionBox
    ? (runtimeOverrides.broadcast || OBR.broadcast)?.onMessage?.(COUNTERSPELL_RESULT_CHANNEL,
      (event) => { void settleCastReaction(event?.data?.outcome, event?.data?.requestId); }) || null
    : null;
  // Another caster, spell or slot in the panel: the prompt of the old cast goes, with its reactions to the damage.
  function syncCastReaction() {
    // A render before this block has run (the boot) has nothing to sync.
    try {
      if (voiceKey && voiceContext()!==voiceKey) hideReactionWait();
      if (castDamageReactions.length && castDamageReactionsKey !== castReactionKey()) castDamageReactions = [];
      renderCastDamageReactions();
      if (!castReaction.key || castReaction.key === castReactionKey()) { labelCastResume(); return; }
      castReaction = idleCastReaction();
      castReactionPrompt.update({ event: null });
      hideReactionWait();
    } catch {}
  }

  // Lot R3b-5: the creatures this cast damages (the panel's preview), with their outcome: none before the damage is
  // written; Magic Missile (its darts) and Prismatic Spray (its rays) count their damage on their own. Life Transference
  // damages its own caster, and nothing reduces that damage (spellHpRelationCore.js).
  const castDamageTargets = () => {
    if (!usesPersistentCastAdapter()) return [];
    const spellId = state.contract?.spell?.id || "";
    if ([MAGIC_MISSILE_SPELL_ID, PRISMATIC_SPRAY_SPELL_ID, LIFE_TRANSFERENCE_SPELL_ID].includes(spellId)) return [];
    const preview = state.model?.effects?.preview;
    if (!preview?.visible || !preview.valid || preview.mode !== "damage") return [];
    const candidates = new Map((state.model?.targets?.candidates || []).map((candidate) => [candidate.key, candidate]));
    return (preview.targets || [])
      .filter((target) => target.change && !target.pendingOutcome && !["zero", "immune"].includes(target.factor))
      .map((target) => ({ id: target.key, outcome: String(candidates.get(target.key)?.outcome?.value || "").toLowerCase() }));
  };
  // The events of the damage: one for a save (no attack roll), one per creature for an attack (its own critical).
  const castDamageEvents = () => {
    const targets = castDamageTargets();
    if (!targets.length) return [];
    const base = { trigger: "damage", attackerId: state.session?.casterId || "", range: "",
      damageTypes: spellPanelDamageTypes(state.contract?.spell?.id, state.session?.triggerRuntime,
        damageChoice() ?? state.session?.castContext?.transmutedType) };
    if (!usingTwinSaves() && !["attack", "attack-and-save"].includes(state.model?.targets?.outcomes?.mode)) {
      return [{ ...base, targetIds: targets.map((target) => target.id), attackRoll: false, critical: false }];
    }
    return targets.flatMap((target) => {
      const event = { ...base, targetIds: [target.id], attackRoll: true, critical: (usingTwinSaves()?twinRolls.get(target.id)?.outcome:target.outcome) === "critical" };
      return [{ ...event, trigger: "hit" }, event];
    });
  };
  // What the panel can do with Usa: Counterspell, Magic-User's Nemesis, Spell Thief, a damage reaction, a feature, an
  // attack in the console off turn (Mage Slayer, lot F6-4).
  const castPromptHandles = (candidate) => ["counterspell", "modifier", "activate-feature", "off-turn-attack"].includes(candidate?.flow)
    || ["magic-users-nemesis", "spell-thief"].includes(candidate?.reactionId) || candidate?.source === "monster";
  const activeCastDamageReactions = () => {
    if (castDamageReactionsKey !== castReactionKey()) return [];
    const damaged = new Set(castDamageTargets().map((target) => target.id));
    // A reduction of the roll (Cutting Words) counts while the roll damages someone.
    return castDamageReactions.filter((row) => (isDamageRollReaction(row) ? damaged.size > 0 : damaged.has(row.targetId)));
  };
  // A reduction asks the amount rolled at the table; Song of Defense the slot's level.
  const castDamageReactionMissing = (row) => {
    const effect = reactionTriggerEntry(row.reactionId)?.effect || {};
    if (Number.isInteger(effect.perSlotLevel)) return row.slotLevel === "";
    if (row.wardId) return !validBastionRoll(row);
    return ["reduce", "reduce-roll"].includes(effect.kind) && row.amount === "";
  };
  let castReactionContext = null;
  const refreshCastPrompt = () => {
    if (!castReactionContext) return;
    castReactionPrompt.update({ ...castReactionContext,
      skip: [...castReactionContext.skip, ...castDamageReactions.map((row) => row.key)] });
  };
  function addCastDamageReaction(candidate) {
    if (castDamageReactionsKey !== castReactionKey()) castDamageReactions = [];
    castDamageReactionsKey = castReactionKey();
    if (!castDamageReactions.some((row) => row.key === candidate.key)) castDamageReactions.push({ key: candidate.key,
      reactionId: candidate.reactionId, reactorId: candidate.reactorId, reactorName: candidate.reactorName,
      featureId: candidate.featureId, label: candidate.label, targetId: candidate.protectedId || candidate.targetIds?.[0] || "",
      ...bastionFields(candidate),
      protectedName: candidate.protectedName || "", amount: candidate.reactionId==="projected-ward"?candidate.amount:"", slotLevel: "" });
    damageReactionsSignature = "";
    refreshCastPrompt();
    state.revision += 1;
    render();
  }
  async function activateCastReactionFeature(candidate) {
    try {
      const { activateClassFeature } = await import("./classFeatureRuntime.js");
      await activateClassFeature({ sourceId: candidate.reactorId, featureId: candidate.featureId });
      patchSession({ feedback: { state: "success", message: `${candidate.reactorName} · ${candidate.label}: attivata. ${candidate.rule || ""}`.trim() } },
        { clearFeedback: false });
    } catch (error) {
      patchSession({ feedback: { state: "error", message: String(error?.message || error) } }, { clearFeedback: false });
    }
  }
  // The reactors read again now: their reaction and resource as operations of the cast (reactionFeatureRuntime.js).
  async function castDamageReactionSpend(operation, reactions) {
    const context = await loadReactionSceneContext(runtimeOverrides.obr || OBR);
    const operations = [], reactorIds = [];
    for (const reaction of reactions.map(castDamageReactionRequest)) {
      const reactorItem = context.items.find((item) => item.id === reaction.reactorId) || null;
      const spend = planReactionFeatureSpend({ reactorItem, reaction, initiativeState: context.state, spiritContext:context, reactions,
        operationId: `${operation.operationId}:${reaction.reactorId}:${reaction.reactionId}` });
      if (!spend.ok) return { ok: false, message: spend.message, operations: [], reactorIds: [] };
      operations.push(...spend.operations);
      if (spend.operations.length) reactorIds.push(reactorItem.id);
    }
    return { ok: true, operations, reactorIds };
  }
  // The lines above Lancia, rebuilt only when they change: an amount being typed keeps its caret.
  let damageReactionsSignature = "";
  function renderCastDamageReactions() {
    if (!damageReactionsBox) return;
    const rows = activeCastDamageReactions();
    const offers=bastionOffers(castDamageTargets().map(t=>state.targetCandidates?.find(c=>c.key===t.id)),rows);
    const busy = state.committing === true;
    const signature = JSON.stringify([rows.map((row) => row.key),offers,busy]);
    if (signature === damageReactionsSignature) return;
    damageReactionsSignature = signature;
    const node = (tag, text = "", className = "") => {
      const element = documentRef.createElement(tag);
      if (text) element.textContent = text;
      if (className) element.className = className;
      return element;
    };
    const update = () => { state.revision += 1; render(); };
    const lines = rows.map((row) => {
      const entry = reactionTriggerEntry(row.reactionId), effect = entry?.effect || {};
      const line = node("div", "", "damage-reaction");
      const on = isDamageRollReaction(row) ? " al tiro" : row.protectedName && row.protectedName !== row.reactorName ? ` su ${row.protectedName}` : "";
      const label = node("span", `${row.label} di ${row.reactorName}${on}`, "damage-reaction-label");
      label.title = entry?.rule || "";
      line.append(label);
      if (row.wardId) bastionInputs(node,line,row,busy,update);
      else if (row.reactionId==="projected-ward") line.append(node("span", "Fino a "+row.amount+" PF", "damage-reaction-effect"));
      else if (effect.kind === "halve") line.append(node("span", "danno dimezzato", "damage-reaction-effect"));
      else if (effect.acBonusDice) wardingInputs(node,line,row,castReactionContext?.items?.find(i=>i.id===row.targetId),busy,()=>{
        if (!line.isConnected) return;
        remove.click();
        refreshCastPrompt();
      },state.session?.casterId);
      else if (effect.kind==="transfer") line.append(node("span",row.reactionId==="protective-bond"?"Teletrasporto entro 1,5 m · danni a "+row.reactorName:"danno al Paladino senza altre riduzioni","damage-reaction-effect"));
      else if (effect.kind==="resistance") line.append(node("span","resistenza a questo danno","damage-reaction-effect"));
      else if (Number.isInteger(effect.perSlotLevel)) {
        songDefenseInput(node,line,row,castReactionContext?.items?.find(i=>i.id===row.reactorId),busy,effect.perSlotLevel,update);
      } else if (row.reactionId==="deflect-energy" || row.reactionId==="interception" || row.reactionId==="protective-field" || row.reactionId==="spirit-shield") {
        deflectInputs(node,line,row,castReactionContext?.items?.find(i=>i.id===row.reactorId),busy,update);
      } else {
        const input = node("input");
        input.type = "number"; input.min = "0"; input.inputMode = "numeric"; input.value = row.amount; input.disabled = busy;
        input.placeholder = String(entry?.short || "").replace(/^−\s*/u, "");
        input.setAttribute("aria-label", `Riduzione di ${row.label}`);
        input.addEventListener("input", () => { row.amount = input.value.trim(); update(); });
        line.append(node("span", "−", "damage-reaction-effect"), input);
      }
      const remove = setIconContent(node("button", "", "damage-reaction-remove"), "close.svg");
      remove.type = "button"; remove.disabled = busy;
      remove.title = row.wardId?"Annulla riduzione":"Togli la reazione: niente viene speso";
      remove.setAttribute("aria-label", remove.title);
      remove.addEventListener("click", () => {
        castDamageReactions = castDamageReactions.filter((other) => other.key !== row.key);
        damageReactionsSignature = "";
        refreshCastPrompt();
        update();
      });
      line.append(remove);
      return line;
    });
    const caption=rows.some(row=>row.wardId) ? "Riduzioni al danno" : "Reazioni al danno";
    damageReactionsBox.replaceChildren(...(lines.length?[node("span",caption,"damage-reactions-caption")]:[]),...lines,
      ...bastionButtons(node,offers,busy,addCastDamageReaction));
    damageReactionsBox.hidden=!offers.length && !lines.length;
    placeReactionBoxes();
  }
  // Synchronous, so that a double click never casts twice (L4): "go" casts now (no prompt here, or the prompt is
  // answered: Lancia again counts as Ignora), "stop" waits for the check in progress, "check" reads the scene.
  const castReactionStep = () => {
    if (!reactionBox) return "go";
    if (castReactionChecking) return "stop";
    if (castReaction.key === castReactionKey() && castReaction.phase) {
      castReactionPrompt.dismiss();
      castReactionPrompt.update({ event: null });
      hideReactionWait();
      castReaction = idleCastReaction();
      return "go";
    }
    castReaction = idleCastReaction();
    hideReactionWait();
    castReactionChecking = true;
    return "check";
  };
  // true: the cast waits (the prompt is open). Called after castReactionStep said "check".
  const castReactionGate = async () => {
    const key = castReactionKey();
    try {
      const obr = runtimeOverrides.obr || OBR;
      // Lot R4: the monsters' reactions from their stat blocks, only with the "Mostri" switch on.
      const [scene, monsterReactions] = await Promise.all([loadReactionSceneContext(obr), loadMonsterReactions(obr).catch(() => ({}))]);
      const context = { ...scene, monsterReactions };
      castReactionItems = context.items;
      const spell = state.contract?.spell || {};
      const caster=context.items.find(item=>item.id===state.session?.casterId);
      const block=spellCastingLimit(caster?.metadata?.[ID+"/meta"],spell.id);
      if (block && key===castReactionKey()) {
        patchSession({feedback:{state:"error",message:block}},{clearFeedback:false});
        return true;
      }
      // Lot R3b-5 (decision F2): the reactions to the cast's damage in the same prompt, at the same click.
      const event = [{ trigger: "spell-cast", casterId: state.session?.casterId || "", spellId: spell.id || "",
        spellName: castSpellName(), spellLevel: castSpellLevel(),
        ...(selectedMetamagic()?.unseenCast || (state.slotSource==="psionic" && psionicPayment(caster)?.unseenCast) ? {unseenCast:true} : {}),
        spellTargetIds: Array.isArray(state.session?.targetIds) ? state.session.targetIds : [] }, ...castDamageEvents()];
      const skip = reactionPromptCandidates({ ...context, event }).filter((candidate) => !castPromptHandles(candidate))
        .map((candidate) => candidate.key);
      castReactionContext = { ...context, draftKey: `${key}|${++castReactionAttempt}`, event, skip };
      castReactionPrompt.update({ ...castReactionContext,
        skip: [...skip, ...activeCastDamageReactions().map((row) => row.key)] });
    } catch (error) {
      console.warn("[spell-panel] reaction prompts:", error?.message || error);
      return false;
    } finally {
      castReactionChecking = false;
    }
    if (key !== castReactionKey()) {
      castReactionPrompt.update({ event: null });
      return true;
    }
    if (!castReactionPrompt.current().length) return false;
    castReaction = { ...idleCastReaction(), key, phase: "asked", turn: reactionTurn(castReactionContext.state) };
    patchSession({ feedback: { state: "info",
      message: "Reazione disponibile." } }, { clearFeedback: false });
    return true;
  };

  const commit = async () => {
    if (!sceneAvailable()
      || commitPreparing
      || state.committing
      || state.session.commitState.state === "committing") return;
    if (grantId && (!grantOwner || grantOwner !== state.session.casterId || initialSpellId !== state.contract?.spell?.id)) {
      patchSession({ feedback:{state:"error",message:"Lancio non più disponibile. Riapri la capacità sul PG di origine."} }, {clearFeedback:false});
      return;
    }
    const operation = captureSceneOperation("spell-panel-lifecycle-commit");
    if (!sceneLifecycle.isCurrent(operation)) return;
    const model = state.model || render();
    if (model?.workflow?.validation?.firstInvalidField) {
      if (model.workflow.validation.firstInvalidField === "execution") {
        patchSession({
          feedback: {
            state: "info",
            message: state.session.executionGate.message || "Workflow dedicato richiesto.",
          },
        }, { clearFeedback: false });
      } else {
        focusFirstInvalid(model);
      }
      return;
    }
    const actionId = model?.workflow?.primaryAction?.id;
    if (!["apply", "prepare"].includes(actionId)) return;
    const summonProblem = actionId==="apply" && summons.problem(state.session);
    if (summonProblem) {
      patchSession({feedback:{state:"error",message:summonProblem}}, {clearFeedback:false});
      return;
    }
    const saveOption = selectedMetamagic()?.id;
    if ([CAREFUL,HEIGHTENED].includes(saveOption) && !savePicks.size) {
      const message = saveOption === CAREFUL ? "Scegli chi proteggere con Incantesimo Preciso."
        : "Scegli il bersaglio di Incantesimo Intensificato.";
      patchSession({feedback:{state:"info", message}}, {clearFeedback:false});
      return;
    }
    // Counterspell names what it counters in its own popup (counterspell.html), which casts it with the slot and
    // the reaction: the panel hands it the caster and the slot chosen here.
    if (actionId === "apply" && isCounterspell(state.contract?.spell?.id) && slotSpendApplies()) {
      await openCounterspellPopover({
        sourceId: state.session.casterId,
        quickActionId: route?.quickActionId || "",
        slotLevel: state.session.slotLevel,
        slotSource: state.slotSource,
      }).catch(() => {});
      patchSession({
        feedback: { state: "info", message: "Controincantesimo: scegli nel popup cosa viene annullato." },
      }, { clearFeedback: false });
      return;
    }
    // Avvisi di reazione, lot R2: who can counter this cast, before anything is written. A readied spell is cast at its
    // hold (lot T6b of docs/STUDIO_AZIONI_DI_TURNO.md, decision P9): Counterspell then, never at the release (lot T6c).
    const readiedHold = actionId === "prepare" && state.session.castContext?.readied === true;
    const readiedRelease = actionId === "apply" && !!state.session.readiedRelease;
    let resuming="";
    if ((actionId === "apply" && !readiedRelease) || readiedHold) {
      if (castReaction.phase && castReaction.key === castReactionKey() && !await checkCastPause()) return;
      // Only this paused cast may finish after the theft. A new cast must see the block.
      if (castReaction.key===castReactionKey() && castReaction.phase==="proceed" && castReaction.excluded) {
        if (state.session.targetIds?.includes(castReaction.excluded)) {
          patchSession({feedback:{state:"error",message:"Rimuovi il Ladro dai bersagli."}},{clearFeedback:false});
          return;
        }
        resuming=castReaction.stolen;
      }
      const step = castReactionStep();
      if (step === "stop") return;
      if (step === "check") {
        if (await castReactionGate()) return;
        if (!sceneLifecycle.isCurrent(operation)) return;
      }
    }
    if (usesPersistentCastAdapter()) {
      await commitArea(resuming);
      return;
    }
    let ownerSceneContext = null;
    let slotSpend = null;
    commitPreparing = true;
    try {
      if (!runtimeOverrides.lifecycleExecutor) {
        try {
          ownerSceneContext = await getEffectsMutationSceneContext({
            commandId: operation.operationId,
          });
        } catch (error) {
          if (sceneLifecycle.isCurrent(operation)) {
            patchSession({
              feedback: { state: "error", message: "La scena non è disponibile per la mutazione." },
            }, { clearFeedback: false });
          }
          return;
        }
        if (!sceneLifecycle.isCurrent(operation)) return;
      }
      if (!await confirmConcentrationReplacement(operation)) return;
      slotSpend = await prepareSpellSlotSpend(operation,resuming);
    } finally {
      commitPreparing = false;
    }
    if (!slotSpend) return;
    const changedSummon = actionId==="apply" && summons.problem(state.session);
    if (changedSummon) {
      patchSession({feedback:{state:"error",message:changedSummon}}, {clearFeedback:false});
      return;
    }
    state.committing = true;
    // A spell the plugin does not automate: the cast is recorded with what it spends (spellCastRecord.js).
    const recordOnly = state.contract?.execution?.recordOnly === true;
    const gustVisual = gust.consume(state);
    const cantripVisual = cantrips.consume(state);
    const thornVisual = thorns.consume(state);
    const attackVisual = attackVisuals.consume(state);
    const mockeryTarget = mockeryConfirmed && mockeryConfirmed === mockeryKey() ? state.session.targetIds[0] : "";
    mockeryConfirmed = "";
    state.session = updateSpellPanelSession(state.session, {
      commitState: { state: "committing" },
      feedback: { state: "loading", message: recordOnly ? "Registrazione in corso…" : "Applicazione in corso…" },
    });
    state.revision += 1;
    render();
    const caster = state.casters.find((item) => item.id === state.session.casterId);
    const spellSaveDC = Number.isInteger(slotSpend.spellSaveDC) ? slotSpend.spellSaveDC : castSaveDC();
    // The readied spell of a creature not on the players' side stays the GM's (decision P10, as Hidden).
    const readiedGmOnly = readiedHold
      && !["pc", "ally"].includes(String(caster?.metadata?.[`${ID}/meta`]?.attitude || "").trim().toLowerCase());
    const spentSession=sessionAtSpentSlot(slotSpend);
    const castSession=actionId==="apply"?summons.withSummon(spentSession):spentSession;
    const result = await executeSpellUnifiedLifecycle({
      contract: targetsForCast(spentSession,slotSpend.elderCast?.twinned),
      session: castSession,
        runtime: {
          sceneEpoch: operation.epoch,
          visualSceneEpoch: currentSceneEpoch(),
          sceneIdentity: ownerSceneContext?.sceneIdentity || null,
          isCurrent: () => sceneLifecycle.isCurrent(operation),
          spell: getSpellDefinition(state.contract?.spell?.id),
          casterName: caster?.name || "",
          ...(spellSaveDC === null && !readiedGmOnly && !mockeryTarget && !gustVisual && !cantripVisual && !attackVisual && !thornVisual && !slotSpend.castContext ? {} : { castContext: {
            ...slotSpend.castContext,
            ...(mockeryTarget ? { mockeryTarget } : {}),
            ...(gustVisual ? { gustVisual } : {}),
            ...(cantripVisual ? { cantripVisual } : {}),
            ...(attackVisual ? { attackVisual } : {}),
            ...(thornVisual ? { thornVisual } : {}),
            ...(spellSaveDC === null ? {} : { spellSaveDC }), ...(readiedGmOnly ? { readiedGmOnly: true } : {}) } }),
          getAppliedAt: () => provider.getAppliedAt?.(),
          resolveActiveConcentration: ({ casterId, spell }) =>
            provider.getActiveConcentration?.(casterId, spell),
          ...(runtimeOverrides.lifecycleExecutor
            ? { executor: runtimeOverrides.lifecycleExecutor }
            : {}),
          validateCasterRange: (input) => provider.validateCasterRange?.(input),
          elderCast:slotSpend.elderCast,companionId:slotSpend.companionId,
          extraOperations: slotSpend.extraOperations,
          castCost: slotSpend.spellCost,
      },
    });
    if (!sceneLifecycle.isCurrent(operation)) return;
    state.committing = false;
    if (result.status === SPELL_UNIFIED_LIFECYCLE_STATUS.COMMITTED) {
      summons.reset();
      sharedBond=null; elderChoice=""; bookChoice=""; metamagicChoice=""; seeking=null; empowered=null; overchannel=null;
      const hasUndo = result.undoAvailable === true && !!result.historyEntryId;
      state.session = updateSpellPanelSession(state.session, {
        commitState: {
          state: "committed",
          activationId: result.historyEntryId || null,
        },
        undoState: {
          state: hasUndo ? "available" : "unavailable",
          available: hasUndo,
          activationId: result.historyEntryId || null,
        },
        feedback: {
          state: "success",
          message: `${result.notes?.length ? result.notes.join(" ") : recordOnly ? (castSession.castContext?.pack?"Lancio registrato":"Lancio registrato: effetti al tavolo")
            : readiedHold ? "Incantesimo preparato: si rilascia con la reazione"
              : readiedRelease ? "Incantesimo rilasciato" : "Incantesimo applicato"}${spentText(slotSpend)}.`,
        },
      });
      await refreshScene();
      await offerVoice(slotSpend.authority,operation);
      return;
    }
    if (result.status === SPELL_UNIFIED_LIFECYCLE_STATUS.NOOP) {
      const pending = result.pending === true;
      state.session = updateSpellPanelSession(state.session, {
        commitState: { state: "idle" },
        feedback: {
          state: "info",
          message: pending
            ? "Attacco mancato: la preparazione resta disponibile."
            : "La risoluzione è già stata consumata.",
        },
      });
      await refreshScene();
      state.revision += 1;
      render();
      return;
    }
    state.session = updateSpellPanelSession(state.session, {
      commitState: {
        state: "failed",
        error: messageForResult(result),
      },
      feedback: {
        state: "error",
        message: messageForResult(result),
      },
    });
    state.revision += 1;
    render();
  };

  const callbacks = {
    onReference: (spellId) => {
      if (!String(spellId || "").trim()) return;
      const openReference = runtimeOverrides.openReferencePopover || openReferencePopover;
      void Promise.resolve(openReference({ tab: "spells", entry: spellId })).catch((error) => {
        patchSession({
          feedback: {
            state: "error",
            message: "Il riferimento dell'incantesimo non è disponibile.",
          },
        }, { clearFeedback: false });
        console.warn("[spell-unified-panel] reference:", error?.message || error);
      });
    },
    onQueryChange: (query) => {
      state.catalogState = { ...state.catalogState, query, activeIndex: 0, expanded: true };
      state.focusCatalog = true;
      render();
    },
    onActiveIndexChange: (activeIndex) => {
      state.catalogState = { ...state.catalogState, activeIndex, expanded: true };
      state.focusCatalog = true;
      render();
    },
    onSelect: async (spellKey) => {
      if (grantId) {
        patchSession({ feedback:{state:"info",message:"Per cambiare incantesimo, riapri il lancio da Capacità o dal libro."} }, {clearFeedback:false});
        return;
      }
      if (state.session.monsterActionContext && spellKey !== state.session.spellId) {
        patchSession({ feedback: { state: "info", message: "Questa risoluzione appartiene a Spellcasting del boss. Apri il catalogo normale per un altro incantesimo." } }, { clearFeedback: false });
        return;
      }
      // Preparing (lot T6b): another spell the Ready action can hold is prepared too.
      const preparing = state.session.phase === "prepare" && state.session.castContext?.readied === true;
      const nextContract = buildContract(spellKey, preparing ? { phase: "prepare" } : {});
      if (!nextContract) {
        patchSession({
          feedback: {
            state: "error",
            message: "L'incantesimo selezionato non ha un contratto disponibile.",
          },
        }, { clearFeedback: false });
        return;
      }
      if (state.slotSource==="psionic" && state.contract.spell.id!==nextContract.spell.id) state.slotSource="";
      const intruder = state.glyphIntruder;
      state.glyphIntruder = "";
      state.contract = nextContract;
      state.session = changeSpellPanelSpell(state.session, nextContract, {
        validCasterIds: validCasterIds(),
        validSlotLevels: slotOptions(nextContract),
      });
      const operation = captureSceneOperation("spell-panel-spell-change");
      if (sceneLifecycle.isCurrent(operation)) {
        const targetItems = await provider.getTargetCandidates?.(nextContract.spell.id) || null;
        if (!sceneLifecycle.isCurrent(operation)) return;
        const candidateItems = Array.isArray(targetItems) ? targetItems : state.casters;
        state.targetCandidates = candidateItems
          .map((item) => item?.key ? item : provider.targetCandidate?.(item))
          .filter(Boolean);
        await refreshTeleportPassengerCandidates(operation);
      }
      state.catalogState = { ...state.catalogState, expanded: false, query: "", activeIndex: -1 };
      ++targetingSelectionSequence;
      provider.clearTargetingReference?.();
      await clearSelection();
      if (intruder && sceneLifecycle.isCurrent(operation)) {
        await OBR.player.select([intruder], true);
        state.session = updateSpellPanelSession(state.session, { targetIds: [intruder] });
      }
      updateEligibility();
      render();
    },
    onEscape: () => {
      state.catalogState = { ...state.catalogState, expanded: false, activeIndex: -1 };
      state.focusCatalog = true;
      render();
    },
    onToggle: () => {
      state.catalogState = {
        ...state.catalogState,
        expanded: !state.catalogState.expanded,
        activeIndex: -1,
      };
      state.focusCatalog = true;
      render();
    },
    onFilterChange: (filter) => {
      state.catalogState = { ...state.catalogState, filter, activeIndex: -1, expanded: true };
      state.focusCatalog = true;
      render();
    },
    onCasterChange: async (casterId) => {
      if (grantId && casterId !== grantOwner) return;
      if (casterId!==state.session.casterId) setBookChoice("");
      if (["shadow","psionic"].includes(state.slotSource) && casterId!==state.session.casterId) state.slotSource="";
      if (state.session.monsterActionContext && casterId !== state.session.casterId) {
        patchSession({ feedback: { state: "info", message: "Questa azione appartiene al token reale del boss." } }, { clearFeedback: false });
        return;
      }
      if (state.contract?.spell?.id==="tasha-evoca-folletto" && state.session.castContext?.feyMinute) setFeyMinute(false);
      state.session = reconcileSavePicks(state.session, null, savePicks);
      state.session = reconcileSavePicks(state.session, null, sculptPicks);
      const isArea = usesPersistentCastAdapter();
      ++targetingSelectionSequence;
      provider.clearTargetingReference?.();
      if (isTeleportSpell(state.contract?.spell?.id)) {
        state.teleportPassengerCandidateIds = [];
      }
      patchSession({
        casterId,
        // The exception to the range was given for the distance from the other caster.
        rangeRefusedIds: [],
        rangeOverrideIds: [],
        ...(isTeleportSpell(state.contract?.spell?.id)
          ? { passengerId: "", targetIds: [] }
          : {}),
        ...(isArea ? {
          placement: null,
          targetIds: [],
          primaryTargetId: "",
          outcomes: {},
          targetContext: {},
        } : {}),
      });
      const operation = captureSceneOperation("spell-panel-teleport-passenger-refresh");
      if (sceneLifecycle.isCurrent(operation)) {
        await refreshTeleportPassengerCandidates(operation);
      }
      const concentrations = await provider.getCasterConcentrations?.(casterId) || {};
      state.concentrationSummary = concentrationSummary(concentrations);
      await enforceCasterRange();
      render();
    },
    onBlockedDoor: blocked => {
      if (state.contract?.spell?.id === "dimension-door" && !state.committing && !commitPreparing) {
        patchSession({ castContext: { ...state.session.castContext, blocked } });
      }
    },
    onPassengerSide: passengerSide => {
      if (!state.committing && !commitPreparing && state.contract?.spell?.id==="misty-step")
        patchSession({castContext:{passengerSide}});
    },
    onPassengerChange: async (passengerId) => {
      if (!isTeleportSpell(state.contract?.spell?.id)) return;
      await applyTeleportPassengerSelection(passengerId ? [passengerId] : []);
    },
    onFeyMinute: checked => {
      if (!state.committing && !commitPreparing && state.contract?.spell?.id==="tasha-evoca-folletto") setFeyMinute(checked);
    },
    onBookDamage: value=>{
      if (state.committing || commitPreparing || state.session.placement?.state==="pending") return;
      setBookChoice(value);
      state.revision+=1;
      render();
    },
    onMetamagic: value=>{
      if (state.committing || commitPreparing || elderChoice) return;
      if (state.session.placement?.state==="pending") return;
      const previous=selectedMetamagic();
      const wasDistant=previous?.id===DISTANT;
      state.session = reconcileSavePicks(state.session, null, savePicks);
      twinRolls.clear();
      seeking=null; empowered=null;
      metamagicChoice=value;
      if (selectedMetamagic()?.transmutedType) setBookChoice("");
      if (selectedMetamagic()?.id===TWINNED) state.session={...state.session,ignoreTargetLimit:false};
      if (previous?.transmutedType!==selectedMetamagic()?.transmutedType) {
        castDamageReactions=[];
        state.session={...state.session,ignoredDefenses:{}};
      }
      if (distantStepDestination && state.session.teleportDestination && !selectedDistant()) {
        distantStepDestination=null;
        patchSession({teleportDestination:null});
        return;
      }
      if (distantPlacementId && distantPlacementId===state.session.placement?.requestId && !selectedDistant()) {
        distantPlacementId="";
        patchSession({placement:null,targetIds:[],primaryTargetId:"",outcomes:{},targetContext:{}});
        return;
      }
      state.revision+=1;
      render();
      if (wasDistant && !selectedDistant()) {
        if (usesPrimarySecondarySelection()) void recheckChainPrimary();
        else void enforceCasterRange();
      }
    },
    onElderCast: offer=>{
      if (state.committing || commitPreparing) return;
      seeking=null; empowered=null;
      elderChoice=offer;
      state.revision+=1;
      render();
    },
    onShareCompanion: (offer) => {
      if (state.committing || commitPreparing) return;
      sharedBond=offer;
      state.revision+=1;
      render();
    },
    onSlotSourceChange: (value) => {
      setBookChoice("");
      state.slotSource = ["pact", "none", "shadow", "psionic", "standard"].includes(value) ? value : "";
      state.revision += 1;
      render();
    },
    onSlotChange: (value) => {
      setBookChoice("");
      const slotLevel = numeric(value);
      if (state.slotSource==="psionic" && slotLevel!==state.session.slotLevel) state.slotSource="";
      const nextContract = buildContract(state.contract.spell.id, {
        phase: state.session.phase,
        actionId: state.session.activeActionId,
        variant: state.session.variant,
        slotLevel,
        castContext: { ...state.session.castContext, slotLevel },
      });
      state.contract = nextContract;
      patchSession({ slotLevel, castContext: { slotLevel } });
    },
    onDurationChange: (value) => patchSession({ durationTurns: numeric(value) }),
    onCompositionChange: (sizeId, value) => {
      const key = String(state.contract?.presentation?.composition?.key || "composition").trim();
      const current = state.session.castContext?.[key];
      const counts = current?.counts && typeof current.counts === "object"
        ? current.counts
        : {};
      patchSession({
        castContext: {
          [key]: {
            ...(current && typeof current === "object" ? current : {}),
            counts: {
              ...counts,
              [sizeId]: Math.max(0, Math.floor(Number(value) || 0)),
            },
          },
        },
      });
    },
    onAutomationChange: (enabled) => patchSession({ applyAutomatedConditions: enabled }),
    onPhaseChange: async (phase) => {
      const nextContract = buildContract(state.contract.spell.id, {
        phase,
        castContext: state.session.castContext,
      });
      ++targetingSelectionSequence;
      provider.clearTargetingReference?.();
      state.session = changeSpellPanelPhase(state.session, nextContract, phase, {
        validCasterIds: validCasterIds(),
        validSlotLevels: slotOptions(nextContract),
      });
      state.contract = nextContract;
      await clearSelection();
      updateEligibility();
      render();
    },
    onVariantChange: async (variant) => {
      state.session = reconcileSavePicks(state.session, null, sculptPicks);
      state.session = reconcileSavePicks(state.session, null, savePicks);
      const nextContract = buildContract(state.contract.spell.id, {
        phase: state.session.phase,
        variant,
        castContext: state.session.castContext,
      });
      // A variant that only names a damage type (Destructive Wave's radiant or necrotic): the area, the targets, their
      // outcomes and the damage written stay; only the second box changes its name.
      if (nextContract?.presentation?.variant?.damageTypeOnly === true) {
        state.session = updateSpellPanelSession(state.session, { variant });
        state.contract = nextContract;
        render();
        return;
      }
      ++targetingSelectionSequence;
      provider.clearTargetingReference?.();
      state.session = changeSpellPanelVariant(
        state.session,
        nextContract,
        variant,
        {
          validCasterIds: validCasterIds(),
          validSlotLevels: slotOptions(nextContract),
        },
      );
      state.contract = nextContract;
      await clearSelection();
      updateEligibility();
      render();
    },
    onTargetToggle: async (key, checked) => {
      const selectionMode = state.contract?.presentation?.targeting?.selectionMode || "";
      const isAreaSubset = selectionMode === "area-subset";
      const isPostPlacement = selectionMode === "post-placement";
      if (state.session.placement?.targetLocked === true && !isAreaSubset && !isPostPlacement) return;
      if (isAreaSubset && state.session.placement?.confirmed === true && state.session.placement?.targetsEdited !== true) {
        const candidates = new Set(
          Array.isArray(state.session.placement?.targetIds)
            ? state.session.placement.targetIds
            : (Array.isArray(state.session.placement?.preview?.targetIds)
              ? state.session.placement.preview.targetIds
              : []),
        );
        if (!candidates.has(key)) return;
      }
      if (usesPrimarySecondarySelection()) {
        const targetIds = new Set(state.session.targetIds || []);
        if (checked) targetIds.add(key);
        else targetIds.delete(key);
        await applyPrimarySecondarySelection([...targetIds]);
        return;
      }
      const targetIds = new Set(state.session.targetIds || []);
      if (checked) targetIds.add(key);
      else targetIds.delete(key);
      let nextIds = uniqueIds([...targetIds]);
      if (usesCasterRange()) {
        const operation = captureSceneOperation("spell-panel-target-selection");
        if (!sceneLifecycle.isCurrent(operation)) return;
        const excepted = checked && (state.session.rangeRefusedIds || []).includes(key);
        if (excepted) grantCasterRangeException(key);
        else if (!checked) dropCasterRangeException(key);
        const validation = await validateTargetSelection({
          contract: state.contract,
          session: { ...state.session, targetIds: nextIds },
          targetIds: nextIds,
        });
        if (!sceneLifecycle.isCurrent(operation)) return;
        await applyCasterRangeValidation(nextIds, validation);
        if (excepted && !validation?.invalidDistanceTargetIds?.length) {
          patchSession({
            feedback: { state: "info", message: `Gittata ignorata per ${targetLabels([key]).join(", ")}.` },
          }, { clearFeedback: false });
        }
        return;
      }
      if (isPostPlacement) {
        const validation = await validateTargetSelection({
          contract: state.contract,
          session: { ...state.session, targetIds: nextIds },
          targetIds: nextIds,
        });
        const invalidIds = new Set(validation?.invalidDistanceTargetIds || []);
        if (invalidIds.size) {
          nextIds = nextIds.filter((id) => !invalidIds.has(id));
          patchSession({
            feedback: {
              state: "error",
              message: "Afferra può scegliere solo una creatura entro 1,5 m dalla mano.",
            },
          }, { clearFeedback: false });
          await writeSelection(nextIds);
          return;
        }
      }
      const outcomes = { ...(state.session.outcomes || {}) };
      if (!checked) delete outcomes[key];
      const targetContext = { ...(state.session.targetContext || {}) };
      if (!checked) delete targetContext[key];
      patchSession({
        targetIds: nextIds,
        primaryTargetId: nextIds.includes(state.session.primaryTargetId)
          ? state.session.primaryTargetId
          : "",
        outcomes,
        targetContext,
      });
      await writeSelection(nextIds);
    },
    onIgnoreTargetLimitChange: (checked) => patchSession({
      ignoreTargetLimit: checked === true,
    }),
    // A click on a defense's chip: it does not count in this cast, or counts again.
    onDefenseToggle: (targetId, type) => {
      const ignored = state.session.ignoredDefenses?.[targetId] || [];
      const next = ignored.includes(type) ? ignored.filter((entry) => entry !== type) : [...ignored, type];
      const ignoredDefenses = { ...(state.session.ignoredDefenses || {}), [targetId]: next };
      if (!next.length) delete ignoredDefenses[targetId];
      patchSession({ ignoredDefenses });
    },
    onTargetNameFilter: (name) => {
      state.targetFilters = { ...state.targetFilters, name };
      render();
    },
    onTargetFactionToggle: (faction) => {
      const factions = new Set(state.targetFilters.factions || []);
      if (factions.has(faction)) factions.delete(faction);
      else factions.add(faction);
      state.targetFilters = {
        ...state.targetFilters,
        factions: [...factions],
      };
      render();
    },
    onPrimaryTargetChange: (primaryTargetId) => patchSession({ primaryTargetId }),
    onPrimaryReset: async () => {
      if (!usesPrimarySecondarySelection()) return;
      ++targetingSelectionSequence;
      provider.clearTargetingReference?.();
      patchSession({
        targetIds: [],
        primaryTargetId: "",
        outcomes: {},
        targetContext: {},
      });
      await writeSelection([]);
    },
    counterGuard: () => {
      const revision=state.revision;
      return ()=>!destroyed && !state.committing && sceneAvailable() && revision===state.revision;
    },
    onOverchannel: () => {
      const offer=state.model?.effects?.overchannel || state.model?.targets?.context?.magicMissile?.overchannel;
      if (!offer || state.committing || commitPreparing) return;
      overchannel=overchannel ? null : offer;
      castDamageReactions=[];
      state.revision+=1;
      render();
    },
    onEmpowered: value => {
      if (state.committing || commitPreparing || elderChoice) return;
      const offer=state.model?.effects?.empowered?.find(o=>o.value===value);
      if (!offer) return;
      empowered=empowered ? null : offer;
      state.revision+=1;
      render();
    },
    onSeeking: (key,value) => {
      if (state.committing || commitPreparing || elderChoice) return;
      const row=state.model?.targets?.candidates.find(t=>t.key===key);
      const offer=row?.seeking?.find(o=>o.value===value);
      if (!offer) return;
      seeking=seeking ? null : {...offer,key};
      state.revision+=1;
      render();
    },
    onSculpt: key => {
      if (state.committing || commitPreparing || !state.session.targetIds.includes(key) || savePicks.has(key)) return;
      if (!state.model?.targets?.candidates?.find(t=>t.key===key)?.sculpt) return;
      const outcomes={...state.session.outcomes};
      if (sculptPicks.has(key)) {
        const previous=sculptPicks.get(key);
        if (previous===undefined) delete outcomes[key];
        else outcomes[key]=previous;
        sculptPicks.delete(key);
      } else {
        if (sculptPicks.size>=protectionLimit() || outcomes[key]==="immune" || key===state.session.casterId) return;
        sculptOwner=saveOwnerKey();
        sculptPicks.set(key,outcomes[key]);
        outcomes[key]="passed";
      }
      patchSession({outcomes,targetContext:pruneInactiveTargetContext(state.contract,state.session.targetContext,outcomes)});
    },
    onSaveMetamagic: key => {
      if (sculptPicks.has(key)) return;
      if (state.committing || commitPreparing || !state.session.targetIds.includes(key)) return;
      const option = selectedMetamagic();
      if (usingTwinSaves() && twinRolls.has(key)) {
        const outcome=twinRolls.get(key).outcome==="critical"?"hit":"critical";
        setTwinOutcome([key],outcome,state.session.targetIds);
        return;
      }
      if (![CAREFUL,HEIGHTENED].includes(option?.id)) return;
      const outcomes = {...state.session.outcomes};
      if (savePicks.has(key)) {
        const old = savePicks.get(key);
        if (old === undefined) delete outcomes[key];
        else if (old !== PHYSICAL_SAVE) outcomes[key] = old;
        savePicks.delete(key);
      } else {
        if (savePicks.size >= option.limit || outcomes[key] === "immune") return;
        saveOwner = saveOwnerKey();
        savePicks.set(key, option.id === HEIGHTENED ? PHYSICAL_SAVE : outcomes[key]);
        if (option.id === CAREFUL) outcomes[key] = "passed";
      }
      patchSession({outcomes, targetContext:pruneInactiveTargetContext(state.contract,state.session.targetContext,outcomes)});
    },
    onOutcomeChange: async (key, value) => {
      if (sculptPicks.has(key) || (savePicks.has(key) && savePicks.get(key) !== PHYSICAL_SAVE)) return;
      if (value === "immune") savePicks.delete(key);
      const candidate = state.model?.targets?.candidates?.find((entry) => entry.key === key);
      if (!candidate || candidate.eligible === false
        || (candidate.disabled && candidate.selected !== true)) return;
      const wasSelected = state.session.targetIds.includes(key);
      if (usesPrimarySecondarySelection() && !wasSelected) {
        await applyPrimarySecondarySelection([...state.session.targetIds, key]);
        if (!state.session.targetIds.includes(key)) return;
      }
      const targetIds = uniqueIds([...(state.session.targetIds || []), key]);
      if (usingTwinAttacks()) {
        setTwinOutcome([key],value,targetIds);
        if (!wasSelected) await writeSelection(targetIds);
        return;
      }
      if (state.model?.targets?.outcomes?.mode === "attack") {
        patchSession({
          targetIds,
          attackOutcome: value,
        });
        if (!wasSelected) await writeSelection(targetIds);
        return;
      }
      const nextOutcomes = { ...state.session.outcomes, [key]: value };
      patchSession({
        targetIds,
        outcomes: nextOutcomes,
        targetContext: pruneInactiveTargetContext(
          state.contract,
          state.session.targetContext,
          nextOutcomes,
        ),
      });
      if (!wasSelected) await writeSelection(targetIds);
    },
    onAttackOutcomeChange: (value) => {
      if (!["attack", "attack-and-save"].includes(state.model?.targets?.outcomes?.mode)) return;
      patchSession({ attackOutcome: value });
    },
    onOutcomeBulkChange: (value) => {
      const selectedIds = uniqueIds(state.session.targetIds || []);
      if (!selectedIds.length) return;
      if (usingTwinAttacks()) return setTwinOutcome(selectedIds,value,selectedIds);
      if (state.model?.targets?.outcomes?.mode === "attack") {
        patchSession({ attackOutcome: value });
        return;
      }
      if (value === "immune" && selectedMetamagic()?.id === HEIGHTENED) savePicks.clear();
      const nextOutcomes = Object.fromEntries(selectedIds.map((key) =>
        [key, sculptPicks.has(key) || (savePicks.has(key) && savePicks.get(key) !== PHYSICAL_SAVE) ? "passed" : value]));
      patchSession({
        outcomes: nextOutcomes,
        targetContext: pruneInactiveTargetContext(
          state.contract,
          state.session.targetContext,
          nextOutcomes,
        ),
      });
    },
    onAttackOutcomeBulkChange: (value) => {
      if (!["attack", "attack-and-save"].includes(state.model?.targets?.outcomes?.mode)) return;
      patchSession({ attackOutcome: value });
    },
    // Trasformazioni, lotto W7: the «Forma» of a row reads the caster's quick forms and the limits of the spell.
    transformationCaster: () => state.casters.find((item) => item.id === state.session?.casterId) || null,
    // «Altra forma…» from a monster's token in the room: the scene's creatures, as the caster's list has them.
    transformationCreatures: () => state.casters,
    transformationContext: (targetId) => transformationSpellFieldContext({
      sourceFeatureId:grantId,
      spellId: state.contract?.spell?.id,
      targetLevel: state.targetCandidates.find((candidate) => candidate?.key === targetId)?.characterLevel,
      casterLevel: characterTotalLevel(state.casters.find((item) => item.id === state.session?.casterId)
        ?.metadata?.[`${ID}/meta`]?.initiativeCard?.characterBuild),
    }),
    onTransformationStatus: (message, tone) => patchSession({ feedback: { state: tone === "error" ? "error" : "info",
      message: String(message || "") } }, { clearFeedback: false }),
    // Several fields of a row at once (the «Forma» and its portrait).
    onTargetContextFields: (targetId, fields) => patchSession({
      targetContext: {
        ...state.session.targetContext,
        [targetId]: {
          ...(state.session.targetContext?.[targetId] || {}),
          ...(fields && typeof fields === "object" ? fields : {}),
        },
      },
    }),
    onTargetContextChange: (targetId, field, value) => patchSession({
      targetContext: {
        ...state.session.targetContext,
        [targetId]: {
          ...(state.session.targetContext?.[targetId] || {}),
          [field]: value,
        },
      },
    }),
    onPlacement: () => void startPlacement(),
    // Thunder Step (CAP-TELEPORT, lotto T2): the passenger leaves the thunder's targets (the session sees to it).
    onTeleportStepPassenger: (passengerId) => patchSession({ stepPassengerId: String(passengerId || "").trim() }),
    onTeleportStepDestination: () => void pickTeleportStepDestination(),
    onPlacementConfirm: () => void sendPlacementControl("confirm"),
    onPlacementCancel: () => {
      const requestIds = pendingPlacementRequests.size
        ? [...pendingPlacementRequests]
        : [state.session?.placement?.requestId].filter(Boolean);
      void Promise.all(requestIds.map((requestId) => (
        cancelSpellAreaPlacementRequest(requestId, {
          broadcast: runtimeOverrides.broadcast || OBR.broadcast,
        }).catch(() => false)
      )));
    },
    onPlacementUnlock: () => {
      if (state.committing || !usesPersistentCastAdapter()) return;
      // A confirmed area stays: the GM edits the targets by hand from the list (in or out of the area), and the
      // command takes the ones chosen. "Riposiziona area" draws it again.
      if (state.session.placement?.confirmed === true) {
        patchSession({
          placement: { ...state.session.placement, targetLocked: false, targetsEdited: true },
          commitState: { state: "idle" },
          feedback: {
            state: "info",
            message: "Scegli i bersagli dalla lista; «Riposiziona area» per rifare la sagoma.",
          },
        }, { clearFeedback: false });
        return;
      }
      patchSession({
        placement: null,
        targetIds: [],
        primaryTargetId: "",
        outcomes: {},
        targetContext: {},
        commitState: { state: "idle" },
        feedback: {
          state: "info",
          message: "Correzione: ripeti il posizionamento dell'area.",
        },
      }, { clearFeedback: false });
    },
    onActiveActionChange: async (selection) => {
      if (selection && typeof selection === "object" && selection.instanceId) {
        const instanceId = String(selection.instanceId || "").trim();
        const actionId = String(selection.actionId || "").trim();
        const overview = state.activeOverview.find((entry) => (
          String(entry?.instanceId || "").trim() === instanceId
        ));
        const action = (Array.isArray(overview?.actions) ? overview.actions : [])
          .find((entry) => String(entry?.id || "").trim() === actionId);
        if (!overview || !actionId || !action) return;
        const context = overview.context || overview;
        const spellId = String(context.spellId || state.contract?.spell?.id || "").trim();
        // A readied spell: «Rilascia» opens its release here (lot T6c).
        if (action.type === "resolve" && action.readied === true) {
          enterReadiedRelease(overview);
          await clearSelection();
          return;
        }
        if (action.type === "resolve" && PREPARED_AREA_RESOLUTION_SPELL_IDS.has(spellId)) {
          enterPreparedAreaResolution(overview, String(context.castContext?.choice || "").trim());
          await clearSelection();
          return;
        }
        const phase = String(context.castContext?.phase || state.session.phase || "cast").trim();
        const slotLevel = numeric(context.castContext?.slotLevel);
        const nextContract = buildContract(spellId, {
          phase,
          actionId: action.type === "resolve" ? "" : actionId,
          slotLevel,
        });
        if (!nextContract) return;
        state.contract = nextContract;
        state.session = updateSpellPanelSession(state.session, {
          spellId: nextContract.spell.id,
          phase: nextContract.presentation.phase.selected,
          activeInstanceId: instanceId,
          activeActionId: actionId,
          activeActionState: {
            state: "selected",
            instanceId,
            actionId,
            choiceValue: String(selection.choiceValue || "").trim(),
          },
          casterId: firstValidCaster(state.casters, context.casterId || state.session.casterId),
          ...(slotLevel === null ? {} : {
            slotLevel,
            castContext: { ...state.session.castContext, slotLevel },
          }),
          variant: "",
          targetIds: [],
          primaryTargetId: "",
          outcomes: {},
          targetContext: {},
          placement: null,
          feedback: { state: "idle" },
          commitState: { state: "idle" },
        });
        await clearSelection();
        updateEligibility();
        state.revision += 1;
        render();
        if (
          spellId === "prismatic-wall"
          && ["prismatic-wall-traversal", "prismatic-wall-layers"]
            .includes(String(action.resolutionKind || "").trim())
        ) {
          await executeActiveAction();
        } else if (spellActionRunsDirectly(action)) {
          // Lotto B: an action with nothing to fill here runs at once (its popup asks the rest), Annulla after.
          await executeActiveAction();
        }
        return;
      }
      const actionId = String(selection || "").trim();
      const nextContract = buildContract(state.contract.spell.id, {
        phase: state.session.phase,
        actionId,
        variant: "",
        castContext: state.session.castContext,
      });
      state.session = changeSpellPanelActiveAction(
        state.session,
        nextContract,
        actionId,
        {
          validCasterIds: validCasterIds(),
          validSlotLevels: slotOptions(nextContract),
        },
      );
      state.contract = nextContract;
      await clearSelection();
      updateEligibility();
      render();
    },
    onZoneTrigger: async () => {
      const currentTrigger = state.session.triggerRuntime;
      const pending = await provider.getPendingZoneTriggers?.({
        spellId: state.contract?.spell?.id,
        casterId: state.session.casterId,
        activationId: currentTrigger?.activationId || currentTrigger?.id || "",
      }) || [];
      const activation = pending[0] || null;
      if (!activation) {
        patchSession({
          triggerRuntime: null,
          placement: null,
          targetIds: [],
          primaryTargetId: "",
          outcomes: {},
          targetContext: {},
          feedback: {
            state: "error",
            message: "Nessuna attivazione della zona è più disponibile.",
          },
        }, { clearFeedback: false });
        return;
      }
      const targetIds = uniqueIds(activation.targetIds);
      patchSession({
        casterId: activation.casterId || state.session.casterId,
        variant: activation.ruleChoice || state.session.variant,
        targetIds,
        primaryTargetId: "",
        outcomes: {},
        targetContext: {},
        placement: {
          state: "confirmed",
          status: "confirmed",
          policy: state.contract?.presentation?.placement?.policy || null,
          ruleId: activation.ruleId || state.contract?.presentation?.placement?.ruleId || null,
          spellId: state.contract?.spell?.id || null,
          casterId: activation.casterId || state.session.casterId || null,
          confirmed: true,
          targetLocked: true,
          targetIds,
          preview: activation.preview || activation.previewSnapshot || null,
        },
        triggerRuntime: activation,
        feedback: {
          state: "info",
          message: [
            `${activation.label || "Trigger della zona"}: completa gli esiti e risolvi l'attivazione.`,
            activation.damage?.dice
              ? `Danno suggerito: ${activation.damage.dice}${activation.damage.type ? ` ${activation.damage.type}` : ""}.`
              : "",
          ].filter(Boolean).join(" "),
        },
      }, { clearFeedback: false });
    },
    onHpChange: (field,value) => {
      if ((usingTwinAttacks() || usingTwinSaves()) && /^twin[01]$/.test(field)) {
        const id=state.session.targetIds[Number(field.at(-1))];
        if (!twinRolls.has(id)) return;
        twinRolls.set(id,{...twinRolls.get(id),damage:numeric(value)});
        castDamageReactions=[];
        patchSession({});
        return;
      }
      delete surgeDefaults[field];
      patchSession({hpValues:{...state.session.hpValues,[field]:numeric(value)}});
    },
    onSharedHpChange: (sharedHp) => patchSession({ sharedHp }),
    onBoardTokenUpdate: (payload) => void updateBoardToken(payload),
    onBoardTokenRecreate: (overview) => void recreateBoardToken(overview),
    onActiveTerminate: (overview) => void terminateActiveSpell(overview),
    onCancel: async () => {
      if (!sceneAvailable()) return;
      if (state.session?.activeActionState?.state === "opened") {
        const operation = captureSceneOperation("spell-panel-popup-cancel");
        if (!sceneLifecycle.isCurrent(operation)) return;
        await closeActiveResolutionPopover();
        if (!sceneLifecycle.isCurrent(operation)) return;
        activePopupOperation = null;
        const { overview } = activeActionForSession();
        patchSession({
          activeActionState: {
            state: "selected",
            instanceId: overview?.instanceId || state.session.activeInstanceId,
            actionId: state.session.activeActionId,
          },
          commitState: { state: "idle" },
          feedback: { state: "info", message: "Risoluzione annullata; nessuna modifica eseguita." },
        }, { clearFeedback: false });
        return;
      }
      const placementState = String(state.session?.placement?.state || "").trim();
      const placementRequestIds = pendingPlacementRequests.size
        ? [...pendingPlacementRequests]
        : ["pending", "placing", "review"].includes(placementState)
          ? [state.session?.placement?.requestId].filter(Boolean)
          : [];
      if (placementRequestIds.length) {
        await Promise.all(placementRequestIds.map((requestId) => (
          cancelSpellAreaPlacementRequest(requestId, {
            broadcast: runtimeOverrides.broadcast || OBR.broadcast,
          }).catch(() => false)
        )));
        return;
      }
      resetConfiguration();
    },
    onUndo: () => void undo(),
    onPrimaryAction: (actionId) => {
      if (actionId === "place") void startPlacement();
      else if (actionId === "teleport-destination") void pickTeleportStepDestination();
      else if (actionId === "apply" || actionId === "prepare") void commit();
      else if (actionId === "resolve-active-action") void executeActiveAction();
      else if (state.model) focusFirstInvalid(state.model);
    },
  };

  const load = async () => {
    if (!sceneAvailable()) return false;
    try {
      await refreshScene({ initial: true });
      if (!sceneAvailable()) return false;
      const selectedSceneIds = await provider.getSelection?.();
      if (!sceneAvailable()) return false;
      const selectedIds = targetIdsForCandidates(
        selectedSceneIds,
        state.targetCandidates,
      );
      if (selectedIds.length && !state.session.targetIds.length) {
        if (isTeleportSpell(state.contract?.spell?.id)) {
          const casterId = String(state.session.casterId || selectedIds[0] || "").trim();
          const eligiblePassengerIds = Array.isArray(state.teleportPassengerCandidateIds)
            ? new Set(state.teleportPassengerCandidateIds)
            : null;
          const passengerId = state.contract.spell.id==="misty-step" ? "" : selectedIds.find((id) => (
            id !== casterId
            && (!eligiblePassengerIds || eligiblePassengerIds.has(id))
          )) || "";
          patchSession({
            passengerId,
            targetIds: passengerId ? [passengerId] : [],
          });
        } else {
          patchSession({ targetIds: selectedIds });
        }
      }
      await enforceCasterRange();
      if (!sceneAvailable()) return false;
      if (spellUnifiedPanelShouldAutoStartPlacement(route)) {
        await startPlacement();
      }
      return true;
    } catch (error) {
      if (!sceneAvailable()) return false;
      state.loading = false;
      state.session = updateSpellPanelSession(state.session, {
        feedback: {
          state: "error",
          message: "Scena non disponibile. Riprova dal pannello Incantesimi.",
        },
      });
      render();
      console.warn("[spell-unified-panel] load:", error?.message || error);
    }
  };

  unsubscribeSceneLifecycle = sceneLifecycle.subscribe((event) => {
    if (event.phase === "unavailable") {
      resetSceneBaseline("Scena cambiata: riapri il pannello per una nuova baseline.");
      return;
    }
    if (event.phase === "ready" && event.reason !== "scene-bootstrap-ready") {
      resetSceneBaseline("Nuova scena pronta: seleziona di nuovo caster e bersagli.", { ready: true });
      void load();
    }
  });
  sceneLifecycle.registerSceneCleanup(() => {
    if (refreshTimer) clearTimeout(refreshTimer);
    refreshTimer = null;
  });

  unsubscribeSelection = provider.onSelectionChange?.((ids) => {
    if (selectionWriteDepth > 0) return;
    if (usesPrimarySecondarySelection()) void applyPrimarySecondarySelection(ids, { fromMap: true });
    else applySelection(ids);
  });
  unsubscribeInitiativeState = provider.onInitiativeStateChange?.((initiativeState) => {
    const operation = captureSceneOperation("spell-panel-initiative-state");
    if (destroyed || !sceneLifecycle.isCurrent(operation)) return;
    metamagicState=initiativeState || {};
    if (typeof provider.reprojectOverviewForInitiativeState === "function") {
      const overview = provider.reprojectOverviewForInitiativeState(
        state.activeOverview,
        initiativeState,
      );
      if (!sceneLifecycle.isCurrent(operation)) return;
      state.activeOverview = Array.isArray(overview) ? overview : state.activeOverview;
      state.revision += 1;
      render();
      return;
    }
    void refreshScene().catch((error) => {
      console.warn("[spell-unified-panel] initiative state refresh:", error?.message || error);
    });
  }) || null;
  unsubscribeItems = provider.onSceneItemsChange?.(() => {
    if (refreshTimer) clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
      refreshTimer = null;
      void refreshScene().catch((error) => {
        console.warn("[spell-unified-panel] scene refresh:", error?.message || error);
      });
    }, 80);
  });
  const popupBroadcast = runtimeOverrides.broadcast || OBR.broadcast;
  unsubscribePopup = popupBroadcast?.onMessage?.(
    SPELL_UNIFIED_PANEL_POPUP_CHANNEL,
    (event) => void handlePopupResult(event),
  ) || null;
  globalThis.addEventListener?.("pagehide", destroy, { once: true });
  globalThis.addEventListener?.("beforeunload", () => {
    void destroy();
  }, { once: true });

  documentRef.getElementById("spell-unified-close")?.addEventListener("click", () => {
    void destroy().finally(() => {
      void OBR.broadcast.sendMessage(
        TOGGLE_CHANNEL,
        { type: "closed", id: MODAL_ID },
        { destination: "LOCAL" },
      ).catch(() => {});
      void OBR.popover.close(MODAL_ID).catch(() => {});
    });
  });
  updateEligibility();
  render();
  void sceneLifecycle.mount().then(() => load());
  return { state, render, refreshScene: load, destroy };
}

function start() {
  if (typeof document !== "undefined") bootSpellUnifiedPanel(document);
}

if (typeof document !== "undefined") {
  if (typeof OBR?.onReady === "function") OBR.onReady(start);
  else start();
}
