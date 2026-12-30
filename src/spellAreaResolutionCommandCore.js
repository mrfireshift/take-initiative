import {
  buildSpellUnifiedPanelContract,
  SPELL_PANEL_PLACEMENT_POLICIES,
  SPELL_UNIFIED_PANEL_LANES,
  SPELL_UNIFIED_TARGETING_MODES,
} from "./spellUnifiedPanelCore.js";
import { AREA_HEALING_SPELL_ID_SET } from "./areaSaveSpellRules.js";
import {
  getAreaSaveAutomation,
  getSpellAttackResolution,
  getSpellDefinition,
} from "./spells-srd.js";
import { sculptCapacity, sculptFactor, validSculpt } from "./wizardSculpt.js";
import { castSaveAvailable } from "./metamagicSaves.js";
import { pairedAttacks, twinnedSaveRule } from "./metamagicTwinned.js";
import { getSpellSaveWorkflowRule } from "./spellSaveWorkflowRules.js";
import {
  applyTargetingLimitState,
  resolveTargetingCapacity,
} from "./spellTargetingCapacityCore.js";
import {
  getSpellAreaRuleForPlacement,
  spellZoneInitialSaveForChoice,
  getSpellAreaRuleById,
  spellPlacedDamageCastAllowsEmptyTargets,
} from "./spellAreaRules.js";
import {
  getSpellTeleportRule,
  getSpellTeleportStepRule,
  isTeleportSpell,
  spellTeleportDestinationPosition,
} from "./spellTeleportCore.js";
import {
  spellBoardTokenPlacementPosition,
} from "./spellBoardTokenCore.js";
import {
  CHAIN_LIGHTNING_TARGETING,
  chainCastRule,
  resolveChainLightningTargeting,
} from "./chainLightningTargetingCore.js";
import { validateAnimatedObjectComposition } from "./animatedObjectsCore.js";
import {
  spellTargetContextFieldRequired,
} from "./spellSaveTargetingCore.js";
import {
  resolveSaveSpellResolution,
  SAVE_SPELL_OUTCOMES,
} from "./saveSpellCore.js";
import { QUICK_HP_FACTORS } from "./quickHpCore.js";
import { normalizeMonsterActionContext } from "./monsterActionContextCore.js";
import {
  getSpellCastResolutionRule,
  spellCastDamageParts,
  spellCastPrimaryHit,
  spellCastPrimaryHitTypes,
  spellCastSparesEveryTarget,
  spellSaveDamageFactor,
} from "./spellCastResolutionRules.js";
import {
  spellEffectConditionName,
  spellEffectConditionOptions,
} from "./spellEffectCore.js";
import {
  spellPhaseAttackOutcomeRequired,
} from "./spellCastPhaseCore.js";

export const SPELL_AREA_RESOLUTION_COMMAND_TYPE = "spell-area-resolution";

export const SPELL_AREA_RESOLUTION_SOURCE_KINDS = Object.freeze([
  "cast",
  "prepared-resolution",
  "active-action",
  "zone-trigger",
  "terminal-resolution",
]);

export const SPELL_AREA_RESOLUTION_ERROR_CODES = Object.freeze({
  SPELL_REQUIRED: "spell-required",
  SPELL_NOT_FOUND: "spell-not-found",
  SPELL_MISMATCH: "spell-mismatch",
  PHASE_MISMATCH: "phase-contract-mismatch",
  SOURCE_KIND_INVALID: "source-kind-invalid",
  SOURCE_PHASE_MISMATCH: "source-phase-mismatch",
  LANE_REQUIRED: "lane-required",
  LANE_INCOMPATIBLE: "lane-incompatible",
  ACTIVE_ACTION_INVALID: "active-action-invalid",
  ACTIVE_ACTION_MISMATCH: "active-action-mismatch",
  CASTER_REQUIRED: "caster-required",
  MONSTER_ACTION_CONTEXT_INVALID: "monster-action-context-invalid",
  SLOT_INVALID: "slot-level-invalid",
  CHOICE_REQUIRED: "choice-required",
  CHOICE_INVALID: "choice-invalid",
  TARGETS_REQUIRED: "targets-required",
  TARGET_LIMIT: "target-limit-exceeded",
  TELEPORT_DESTINATION_REQUIRED: "teleport-destination-required",
  TELEPORT_DESTINATION_OUT_OF_RANGE: "teleport-destination-out-of-range",
  PASSENGER_NOT_ALLOWED: "passenger-not-allowed",
  PASSENGER_LIMIT: "passenger-limit-exceeded",
  PASSENGER_IS_CASTER: "passenger-is-caster",
  PASSENGER_NOT_CREATURE: "passenger-not-creature",
  PASSENGER_NOT_ADJACENT: "passenger-not-adjacent",
  PASSENGER_OUT_OF_RANGE: "passenger-out-of-range",
  PRIMARY_REQUIRED: "primary-required",
  PRIMARY_NOT_SELECTED: "primary-not-selected",
  DUPLICATE_TARGETS: "duplicate-targets",
  OUTCOME_INVALID: "outcome-invalid",
  OUTCOMES_REQUIRED: "outcomes-incomplete",
  OUTCOME_TARGET_UNSELECTED: "outcome-target-unselected",
  ATTACK_OUTCOME_REQUIRED: "attack-outcome-required",
  ATTACK_OUTCOME_INVALID: "attack-outcome-invalid",
  TARGET_CONTEXT_REQUIRED: "target-context-required",
  PLACEMENT_UNEXPECTED: "placement-unexpected",
  PLACEMENT_REQUIRED: "placement-required",
  PLACEMENT_PENDING: "placement-pending",
  PLACEMENT_NOT_CONFIRMED: "placement-not-confirmed",
  PLACEMENT_RULE_REQUIRED: "placement-rule-required",
  PLACEMENT_RULE_MISMATCH: "placement-rule-mismatch",
  PLACEMENT_SPELL_MISMATCH: "placement-spell-mismatch",
  PLACEMENT_CASTER_MISMATCH: "placement-caster-mismatch",
  PLACEMENT_CHOICE_MISMATCH: "placement-choice-mismatch",
  PLACEMENT_PHASE_MISMATCH: "placement-phase-mismatch",
  PLACEMENT_ACTION_MISMATCH: "placement-action-mismatch",
  PLACEMENT_TARGETS_MISSING: "placement-targets-missing",
  PLACEMENT_TARGET_NOT_CANDIDATE: "placement-target-not-candidate",
  PLACEMENT_LOCK_REQUIRED: "placement-target-lock-required",
  PLACEMENT_ANCHOR_REQUIRED: "placement-anchor-required",
  PLACEMENT_ANCHOR_MISMATCH: "placement-anchor-mismatch",
  PLACEMENT_STALE: "placement-stale",
  PLACEMENT_POSITION_REQUIRED: "placement-position-required",
  COMPOSITION_REQUIRED: "composition-required",
  COMPOSITION_INVALID: "composition-invalid",
  TARGET_LOCK_REQUIRED: "target-lock-required",
  HP_REQUIRED: "hp-required",
  HP_INVALID: "hp-invalid",
  PRIMARY_DAMAGE_REQUIRED: "primary-damage-required",
  PRIMARY_DAMAGE_INVALID: "primary-damage-invalid",
  HP_UNEXPECTED: "hp-unexpected",
  ZONE_TRIGGER_REQUIRED: "zone-trigger-required",
  ZONE_TRIGGER_ACTIVATION_REQUIRED: "zone-trigger-activation-required",
  ZONE_TRIGGER_INSTANCE_REQUIRED: "zone-trigger-instance-required",
  ZONE_TRIGGER_INSTANCE_MISMATCH: "zone-trigger-instance-mismatch",
  ZONE_TRIGGER_SPELL_MISMATCH: "zone-trigger-spell-mismatch",
  ZONE_TRIGGER_CASTER_MISMATCH: "zone-trigger-caster-mismatch",
  ZONE_TRIGGER_RULE_MISMATCH: "zone-trigger-rule-mismatch",
  ZONE_TRIGGER_ACTION_MISMATCH: "zone-trigger-action-mismatch",
  ZONE_TRIGGER_TARGET_REQUIRED: "zone-trigger-target-required",
  ZONE_TRIGGER_TARGET_LOCK_REQUIRED: "zone-trigger-target-lock-required",
  SCENE_EPOCH_MISMATCH: "scene-epoch-mismatch",
  TRIGGER_CONTEXT_INCONSISTENT: "zone-trigger-context-inconsistent",
  PREPARED_INSTANCE_REQUIRED: "prepared-instance-required",
});

const SOURCE_KIND_SET = new Set(SPELL_AREA_RESOLUTION_SOURCE_KINDS);
const OUTCOME_SET = new Set(Object.values(SAVE_SPELL_OUTCOMES));
const ATTACK_OUTCOME_SET = new Set(["hit", "miss", "critical"]);
const PLACEMENT_POLICY_SET = new Set(Object.values(SPELL_PANEL_PLACEMENT_POLICIES));

const text = (value) => String(value ?? "").trim();

function firstDefined(...values) {
  const value = values.find((entry) => entry !== undefined && entry !== null);
  return value === undefined ? null : value;
}

function uniqueIds(values) {
  const source = values instanceof Set
    ? [...values]
    : Array.isArray(values)
      ? values
      : [];
  return [...new Set(source.map(text).filter(Boolean))];
}

function integerOrNull(value) {
  if (value === null || value === undefined || text(value) === "") return null;
  const number = Number(value);
  return Number.isInteger(number) ? number : null;
}

function hasProvidedValue(value) {
  return value !== null && value !== undefined && text(value) !== "";
}

function finiteOrNull(value) {
  if (value === null || value === undefined || text(value) === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function recordEntries(value) {
  if (value instanceof Map) return [...value.entries()];
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  return Object.entries(value);
}

function recordValue(value) {
  return Object.fromEntries(recordEntries(value)
    .map(([key, entry]) => [text(key), entry])
    .filter(([key]) => key));
}

function recordWithoutTeleportOutcome(value) {
  return Object.fromEntries(
    Object.entries(recordValue(value))
      .filter(([key]) => key !== "teleportOutcome"),
  );
}

function serializable(value, seen = new WeakSet()) {
  if (value === undefined || typeof value === "function") return null;
  if (value === null || typeof value !== "object") {
    if (typeof value === "number" && !Number.isFinite(value)) return null;
    return value;
  }
  if (seen.has(value)) return null;
  seen.add(value);
  if (value instanceof Map) {
    const result = Object.fromEntries([...value.entries()]
      .map(([key, entry]) => [text(key), serializable(entry, seen)])
      .filter(([key]) => key));
    seen.delete(value);
    return result;
  }
  if (value instanceof Set) {
    const result = [...value].map((entry) => serializable(entry, seen));
    seen.delete(value);
    return result;
  }
  if (Array.isArray(value)) {
    const result = value.map((entry) => serializable(entry, seen));
    seen.delete(value);
    return result;
  }
  const result = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === "function") continue;
    result[key] = serializable(entry, seen);
  }
  seen.delete(value);
  return result;
}

function freeze(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  for (const child of Object.values(value)) freeze(child);
  return Object.freeze(value);
}

function addError(errors, code) {
  if (code && !errors.includes(code)) errors.push(code);
}

function addErrors(errors, values = []) {
  for (const value of Array.isArray(values) ? values : []) addError(errors, text(value));
}

function normalizedSession(input) {
  return input?.session && typeof input.session === "object"
    ? input.session
    : {};
}

function inputOrSession(input, session, key, ...aliases) {
  const keys = [key, ...aliases];
  for (const candidate of keys) {
    if (input[candidate] !== undefined) return input[candidate];
  }
  for (const candidate of keys) {
    if (session[candidate] !== undefined) return session[candidate];
  }
  return undefined;
}

function normalizeTargetContexts(value) {
  const source = value?.contextByTarget && typeof value.contextByTarget === "object"
    ? value.contextByTarget
    : value;
  return Object.fromEntries(recordEntries(source)
    .map(([targetId, context]) => [
      text(targetId),
      context && typeof context === "object" ? serializable(context) : {},
    ])
    .filter(([targetId]) => targetId));
}

function normalizeOutcomes(value) {
  const source = value?.byTarget && typeof value.byTarget === "object"
    ? value.byTarget
    : value?.save && typeof value.save === "object"
      ? value.save
      : value;
  const byTarget = {};
  const invalidTargetIds = [];
  for (const [targetIdValue, outcomeValue] of recordEntries(source)) {
    const targetId = text(targetIdValue);
    if (!targetId) continue;
    if (["attack", "attackOutcome"].includes(targetId)) continue;
    const outcome = text(outcomeValue).toLocaleLowerCase("it");
    if (!OUTCOME_SET.has(outcome)) {
      invalidTargetIds.push(targetId);
      continue;
    }
    byTarget[targetId] = outcome;
  }
  return {
    byTarget,
    invalidTargetIds: uniqueIds(invalidTargetIds),
    attack: text(value?.attack || value?.attackOutcome).toLocaleLowerCase("it") || null,
  };
}

function normalizeAttackOutcome(input, session, outcomeValue) {
  const raw = firstDefined(
    input.attackOutcome,
    input.attack?.outcome,
    outcomeValue?.attack,
    session.attackOutcome,
  );
  const normalized = text(raw).toLocaleLowerCase("it");
  return normalized === "colpito"
    ? "hit"
    : normalized === "mancato"
      ? "miss"
      : normalized === "critico" || normalized === "crit"
        ? "critical"
        : normalized || null;
}

function normalizeTargetIds(input, session) {
  const value = firstDefined(input.targetIds, input.targets, session.targetIds);
  if (value instanceof Set) return uniqueIds([...value]);
  return uniqueIds(value);
}

function normalizeTrigger(value, activationId = "") {
  if (!value || typeof value !== "object") return null;
  if (value.activation && typeof value.activation === "object") {
    return normalizeTrigger(value.activation, activationId);
  }
  if (Array.isArray(value.pending)) {
    const wanted = text(activationId);
    const selected = value.pending.find((entry) =>
      !wanted || text(entry?.id || entry?.activationId) === wanted,
    );
    return selected ? normalizeTrigger(selected, wanted) : null;
  }
  const targetIds = uniqueIds([
    ...(Array.isArray(value.targetIds) ? value.targetIds : []),
    value.targetId,
  ]);
  return {
    activationId: text(value.activationId || value.id),
    ...(text(value.triggerId) ? {triggerId:text(value.triggerId)} : {}),
    instanceId: text(value.instanceId || value.zoneInstanceId),
    ...(text(value.zoneItemId) ? { zoneItemId: text(value.zoneItemId) } : {}),
    ...(uniqueIds([
      ...(Array.isArray(value.zoneItemIds) ? value.zoneItemIds : []),
      value.zoneItemId,
    ]).length
      ? {
        zoneItemIds: uniqueIds([
          ...(Array.isArray(value.zoneItemIds) ? value.zoneItemIds : []),
          value.zoneItemId,
        ]),
      }
      : {}),
    spellId: text(value.spellId),
    casterId: text(value.casterId),
    targetIds,
    targetLocked: value.targetLocked === true || value.locked === true,
    sceneEpoch: firstDefined(value.sceneEpoch, value.epoch, null),
    ruleId: text(value.ruleId),
    actionId: text(value.actionId),
    ruleChoice: text(value.ruleChoice),
    resolution: text(value.resolution),
    suggestedDamage: serializable(
      value.suggestedDamage
        ?? value.damage
        ?? value.resolutionData?.damage
        ?? null,
    ),
  };
}

function placementPayload(value) {
  if (!value || typeof value !== "object") return null;
  const result = value.result && typeof value.result === "object"
    ? value.result
    : value;
  const preview = result.preview && typeof result.preview === "object"
    ? result.preview
    : null;
  const context = result.context && typeof result.context === "object"
    ? result.context
    : null;
  const anchorTargetId = text(firstDefined(
    result.anchorTargetId,
    preview?.anchorTargetId,
    context?.anchorTargetId,
    "",
  ));
  return {
    raw: result,
    preview,
    status: text(result.status || result.state || result.phase).toLocaleLowerCase("it"),
    ruleId: text(result.ruleId || result.rule?.id),
    spellId: text(result.spellId || result.rule?.spellId),
    casterId: text(result.casterId),
    ruleChoice: text(
      result.ruleChoice
        || result.placementChoice
        || result.choiceValue
        || result.choice,
    ),
    phase: text(
      result.workflowPhase
        || result.spellPhase
        || result.castPhase
        || result.phaseId,
    ),
    actionId: text(result.actionId || result.activeActionId),
    sceneEpoch: firstDefined(result.sceneEpoch, preview?.sceneEpoch, null),
    requestId: text(result.requestId || result.placementRequestId),
    targetLocked: result.targetLocked === true
      || result.locked === true
      || preview?.targetLocked === true,
    explicitTargetLock: result.targetLocked !== undefined
      || result.locked !== undefined
      || preview?.targetLocked !== undefined,
    // Modifica bersagli: the GM's list replaces the area's own, or a creature unticked there would come back.
    targetIds: uniqueIds([
      ...(Array.isArray(result.confirmedTargetIds) ? result.confirmedTargetIds : []),
      ...(Array.isArray(result.targetIds) ? result.targetIds : []),
      ...(result.targetsEdited !== true && Array.isArray(preview?.targetIds) ? preview.targetIds : []),
    ]),
    ...(anchorTargetId ? { anchorTargetId } : {}),
    previewSnapshot: preview ? normalizePreview(preview) : null,
  };
}

function teleportPassengerId(input, session) {
  const explicitPassengerId = text(firstDefined(
    input?.passengerId,
    input?.teleport?.passengerId,
    session?.passengerId,
    session?.placement?.passengerId,
    session?.castContext?.passengerId,
    "",
  ));
  if (explicitPassengerId) return explicitPassengerId;

  // Keep the DTO resilient to callers that still carry the passenger in the
  // ordinary target selection while the dedicated field is empty. The caster
  // must never be inferred as its own passenger.
  const targetIds = normalizeTargetIds(input, session);
  const casterId = text(firstDefined(input?.casterId, session?.casterId, ""));
  return targetIds.length === 1 && targetIds[0] !== casterId && casterId
    ? targetIds[0]
    : "";
}

function normalizePreview(value) {
  if (!value || typeof value !== "object") return null;
  const preview = {};
  for (const key of [
    "type",
    "start",
    "end",
    "gridOrigin",
    "dpi",
    "position",
    "positions",
    "radius",
    "widthSquares",
    "parentClip",
    "targetIds",
    "anchorTargetId",
    "anchorOrigin",
    "rangeOverride",
    "reviewKey",
    // CAP-MULTIAREA: each shape of one cast, with its own hit targets; Bones of the Earth raises a pillar on each
    // (CAP-STRUCTURE, lotto S3).
    "areas",
  ]) {
    if (value[key] !== undefined) preview[key] = serializable(value[key]);
  }
  if (!Array.isArray(preview.targetIds)) preview.targetIds = [];
  return preview;
}

function placementRuleId(contract, activeAction, trigger) {
  return text(
    contract?.execution?.selectedActionRuleId
      || activeAction?.placementRuleId
      || contract?.presentation?.placement?.ruleId
      || contract?.presentation?.placement?.rules?.[0]?.ruleId
      || trigger?.ruleId,
  );
}

function selectedActionFor(contract, actionId) {
  const actions = Array.isArray(contract?.presentation?.activeActions)
    ? contract.presentation.activeActions
    : [];
  if (!actionId) return null;
  return actions.find((action) => text(action?.id) === actionId) || null;
}

function resolveAreaRule(ruleId, choiceValue) {
  if (!ruleId) return null;
  return getSpellAreaRuleForPlacement(ruleId, choiceValue)
    || getSpellAreaRuleById(ruleId)
    || null;
}

function effectivePlacementPolicy(descriptor, rule) {
  const value = text(descriptor?.policy).toLocaleLowerCase("it");
  if (PLACEMENT_POLICY_SET.has(value)) return value;
  if (rule?.kind === "aura" && rule?.placement?.origin === "caster") {
    return SPELL_PANEL_PLACEMENT_POLICIES.AUTOMATIC;
  }
  if (rule) return SPELL_PANEL_PLACEMENT_POLICIES.REQUIRED;
  return SPELL_PANEL_PLACEMENT_POLICIES.UNAVAILABLE;
}

function placementHasPendingState(payload) {
  return ["pending", "placing", "review", "loading"].includes(payload?.status)
    || payload?.raw?.pending === true;
}

function placementIsConfirmed(payload) {
  return payload?.raw?.confirmed === true || payload?.status === "confirmed";
}

function placementSnapshot(payload, {
  policy,
  rule,
  spellId,
  casterId,
  choiceValue,
  status = "confirmed",
  targetIds = [],
} = {}) {
  return {
    policy,
    status,
    ruleId: text(rule?.id || payload?.ruleId),
    spellId: text(rule?.spellId || payload?.spellId || spellId),
    casterId: text(payload?.casterId || casterId) || null,
    ruleChoice: text(payload?.ruleChoice || rule?.placementChoice || choiceValue) || null,
    ...(payload?.anchorTargetId ? { anchorTargetId: payload.anchorTargetId } : {}),
    preview: payload?.previewSnapshot || null,
    targetIds: uniqueIds(targetIds),
  };
}

function placementValidation({
  input,
  contract,
  spellId,
  casterId,
  choiceValue,
  activeAction,
  sourceKind,
  phase,
  trigger,
  sceneEpoch,
  expectedSceneEpoch,
  targetMode,
  errors,
}) {
  const descriptor = contract?.presentation?.placement || {};
  const expectedRuleId = placementRuleId(contract, activeAction, trigger);
  const rule = resolveAreaRule(expectedRuleId, choiceValue);
  const policy = effectivePlacementPolicy(descriptor, rule);
  const rawPlacement = firstDefined(input.placement, input.placementResult, null);
  const payload = placementPayload(rawPlacement);
  const confirmed = placementIsConfirmed(payload);
  const pending = placementHasPendingState(payload);
  const explicitAutomatic = policy === SPELL_PANEL_PLACEMENT_POLICIES.AUTOMATIC
    && payload?.status === "automatic";

  if (policy === SPELL_PANEL_PLACEMENT_POLICIES.UNAVAILABLE) {
    if (rawPlacement) addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PLACEMENT_UNEXPECTED);
    return {
      descriptor,
      policy,
      rule,
      expectedRuleId,
      payload,
      targetIds: [],
      locked: false,
      commandPlacement: null,
    };
  }

  if (policy === SPELL_PANEL_PLACEMENT_POLICIES.AUTOMATIC && !rawPlacement) {
    return {
      descriptor,
      policy,
      rule,
      expectedRuleId,
      payload: null,
      targetIds: [],
      locked: true,
      commandPlacement: {
        policy,
        status: "automatic",
        ruleId: text(rule?.id || expectedRuleId) || null,
        spellId: text(rule?.spellId || spellId) || null,
        casterId: casterId || null,
        ruleChoice: text(rule?.placementChoice || choiceValue) || null,
        preview: null,
        targetIds: [],
      },
    };
  }

  if (!payload) {
    if (policy === SPELL_PANEL_PLACEMENT_POLICIES.REQUIRED && !trigger) {
      addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PLACEMENT_REQUIRED);
    }
    return {
      descriptor,
      policy,
      rule,
      expectedRuleId,
      payload: null,
      targetIds: [],
      locked: false,
      commandPlacement: null,
    };
  }

  if (policy === SPELL_PANEL_PLACEMENT_POLICIES.AUTOMATIC && !explicitAutomatic) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PLACEMENT_UNEXPECTED);
  }
  if (pending) addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PLACEMENT_PENDING);
  else if (!confirmed && !explicitAutomatic) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PLACEMENT_NOT_CONFIRMED);
  }
  if (payload.raw?.stale === true) addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PLACEMENT_STALE);
  if (payload.requestId && text(input.placementRequestId)
    && payload.requestId !== text(input.placementRequestId)) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PLACEMENT_STALE);
  }
  if (payload.sceneEpoch !== null && expectedSceneEpoch !== null
    && String(payload.sceneEpoch) !== String(expectedSceneEpoch)) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PLACEMENT_STALE);
  }
  if (payload.sceneEpoch !== null && sceneEpoch !== null
    && String(payload.sceneEpoch) !== String(sceneEpoch)) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PLACEMENT_STALE);
  }
  if (!expectedRuleId) addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PLACEMENT_RULE_REQUIRED);
  if (payload.ruleId && expectedRuleId && payload.ruleId !== expectedRuleId) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PLACEMENT_RULE_MISMATCH);
  }
  if (payload.spellId && payload.spellId !== spellId) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PLACEMENT_SPELL_MISMATCH);
  }
  if (rule?.spellId && rule.spellId !== spellId) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PLACEMENT_SPELL_MISMATCH);
  }
  if (payload.casterId && casterId && payload.casterId !== casterId) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PLACEMENT_CASTER_MISMATCH);
  }
  if (payload.phase && payload.phase !== phase) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PLACEMENT_PHASE_MISMATCH);
  }
  if (payload.actionId && text(activeAction?.id) && payload.actionId !== text(activeAction.id)) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PLACEMENT_ACTION_MISMATCH);
  }
  if (payload.ruleChoice && choiceValue && payload.ruleChoice !== choiceValue) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PLACEMENT_CHOICE_MISMATCH);
  }
  if (rule?.placementChoice && choiceValue && rule.placementChoice !== choiceValue) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PLACEMENT_CHOICE_MISMATCH);
  }
  if (payload.explicitTargetLock && !payload.targetLocked && targetMode === "geometric") {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PLACEMENT_LOCK_REQUIRED);
  }
  if (
    rule?.kind === "board-token"
    && confirmed
    && !spellBoardTokenPlacementPosition(payload.preview || payload.raw)
  ) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PLACEMENT_POSITION_REQUIRED);
  }
  if (rule?.kind === "board-token" && rule?.composition && confirmed) {
    const positions = Array.isArray(payload.preview?.positions)
      ? payload.preview.positions
      : [];
    if (!positions.length) addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.COMPOSITION_INVALID);
  }

  const targetIds = confirmed ? payload.targetIds : [];
  const emptyDamageCastAllowed = spellPlacedDamageCastAllowsEmptyTargets({
    sourceKind,
    phase,
    activeActionId: activeAction?.id,
    damageRequired: contract?.presentation?.inputs?.damage?.required === true,
    targeting: contract?.presentation?.targeting,
    rule,
  });
  const requiresConfirmedTargets = targetMode === SPELL_UNIFIED_TARGETING_MODES.GEOMETRIC
    && contract?.presentation?.targeting?.confirmTargets === true
    && !["zone", "aura"].includes(rule?.kind)
    && !isTeleportSpell(spellId)
    && !emptyDamageCastAllowed;
  if (
    confirmed
    && requiresConfirmedTargets
    && contract?.presentation?.targeting?.selectionMode !== "post-placement"
    && !targetIds.length
  ) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PLACEMENT_TARGETS_MISSING);
  }

  const candidateTargetIds = uniqueIds(firstDefined(
    input.candidateTargetIds,
    input.candidateIds,
    input.availableTargetIds,
    [],
  ));
  if (candidateTargetIds.length) {
    for (const targetId of targetIds) {
      if (!candidateTargetIds.includes(targetId)) {
        addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PLACEMENT_TARGET_NOT_CANDIDATE);
        break;
      }
    }
  }

  return {
    descriptor,
    policy,
    rule,
    expectedRuleId,
    payload,
    targetIds,
    locked: confirmed || payload.targetLocked,
    commandPlacement: placementSnapshot(payload, {
      policy,
      rule,
      spellId,
      casterId,
      choiceValue,
      status: confirmed ? "confirmed" : payload.status || "pending",
      targetIds,
    }),
  };
}

function expectedContextFields(contract, workflowRule) {
  return contract?.presentation?.targeting?.workflow?.context?.fields
    || workflowRule?.targeting?.context?.fields
    || [];
}

function validateTargetContexts(
  contract,
  workflowRule,
  targetIds,
  targetContexts,
  outcomes,
  errors,
) {
  if (contract?.presentation?.inputs?.targetContext?.required !== true) return;
  const fields = expectedContextFields(contract, workflowRule);
  for (const targetId of targetIds) {
    const context = targetContexts[targetId];
    const requiredFields = fields.filter((field) => spellTargetContextFieldRequired(
      field,
      context || {},
      outcomes?.[targetId],
    ));
    if (requiredFields.length > 0 && (!context || requiredFields.some((field) => {
      const value = context[field.id];
      return value === null || value === undefined || text(value) === "";
    }))) {
      addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.TARGET_CONTEXT_REQUIRED);
      return;
    }
  }
}

function chainSpatialSnapshot(input, primaryTargetId, targetIds) {
  const spatial = input.spatialValidation && typeof input.spatialValidation === "object"
    ? input.spatialValidation
    : input.spatial && typeof input.spatial === "object"
      ? input.spatial
      : {};
  const secondaryIds = targetIds.filter((targetId) => targetId !== primaryTargetId);
  const secondaryDistances = firstDefined(
    input.secondaryDistancesMeters,
    spatial.secondaryDistancesMeters,
    {},
  );
  return {
    primaryDistanceMeters: firstDefined(
      input.primaryDistanceMeters,
      spatial.primaryDistanceMeters,
      input.casterDistancesMeters?.[primaryTargetId],
      null,
    ),
    secondaryDistancesMeters: Object.fromEntries(secondaryIds.map((targetId) => [
      targetId,
      finiteOrNull(secondaryDistances?.[targetId]),
    ])),
  };
}

function chainTargeting({
  input,castContext,
  slotLevel,
  primaryTargetId,
  targetIds,
  errors,
  ignoreTargetLimit = false,
  rangeOverrideIds = [],
}) {
  const spatial = chainSpatialSnapshot(input, primaryTargetId, targetIds);
  const result = resolveChainLightningTargeting({
    spellId: CHAIN_LIGHTNING_TARGETING.spellId,
    slotLevel,
    primaryId: primaryTargetId,
    secondaryIds: targetIds.filter((targetId) => targetId !== primaryTargetId),
    primaryDistanceMeters: spatial.primaryDistanceMeters,
    secondaryDistancesMeters: spatial.secondaryDistancesMeters,
    rule: chainCastRule(castContext),
    validateDistances: input.validateSpatial !== false,
    ignoreTargetLimit,
    rangeOverrideIds,
  });
  addErrors(errors, result.errors);
  return result;
}

function targetingCapacity({
  contract,
  slotLevel,
  chainResult,
  workflowRule,
  targetIds,
  ignoreTargetLimit = false,
}) {
  if (chainResult) {
    return applyTargetingLimitState({
      maximum: chainResult.maximumTargets,
      effectiveMaximum: chainResult.effectiveMaximumTargets,
      baseMaximum: contract?.presentation?.targeting?.limit?.baseMaximum,
      additionalPerSlotAbove: contract?.presentation?.targeting?.limit?.additionalPerSlotAbove,
      baseSlot: contract?.presentation?.targeting?.limit?.baseSlot,
      source: "chain-lightning-targeting",
      classification: contract?.presentation?.targeting?.limit?.classification,
      bypassable: true,
    }, {
      ignoreTargetLimit,
      targetIds,
    });
  }
  if (workflowRule) {
    return resolveTargetingCapacity({
      mode: "discrete",
      declaration: workflowRule,
      slotLevel,
      targetIds,
      ignoreTargetLimit,
      initialTargeting: true,
      defaultDiscreteTargeting: false,
      source: "save-workflow",
    });
  }
  return applyTargetingLimitState(
    contract?.presentation?.targeting?.limit || {},
    { ignoreTargetLimit, targetIds },
  );
}

function normalizeHp(
  input,
  session,
  contract,
  rule,
  activeAction,
  targetIds,
  outcomes,
  errors,
  attackResolution = null,
  attackOutcome = null,
  spell = null,
  primaryTargetId = "",
  legacyPreparedArea = false,
  omitDamageInput = false,
  forceDamageInput = false,
  damageParts = [],
) {
  const rawHp = input.hp && typeof input.hp === "object" ? input.hp : {
    ...(input.hp === null || input.hp === undefined ? {} : { amount: input.hp }),
  };
  const healing = AREA_HEALING_SPELL_ID_SET.has(text(contract?.spell?.id));
  const boardTokenInitial = rule?.kind === "board-token" && !activeAction;
  const automaticAuraInitial = rule?.kind === "aura" && !activeAction;
  const contractHpRequired = contract?.presentation?.inputs?.hp?.required === true
    || forceDamageInput;
  const targeting = contract?.presentation?.targeting || {};
  const emptyInitialZone = targetIds.length === 0
    && rule?.kind === "zone"
    && targeting.mode === SPELL_UNIFIED_TARGETING_MODES.GEOMETRIC
    && targeting.confirmTargets !== true;
  const required = contractHpRequired
    && !(
      spell?.id === "phb2014-raffica-di-spine"
      && text(contract?.presentation?.phase?.selected) === "resolve"
      && attackOutcome === "miss"
    )
    && !boardTokenInitial
    && !automaticAuraInitial
    && !emptyInitialZone
    && !omitDamageInput
    && !spellCastSparesEveryTarget(contract?.spell?.id, targetIds, outcomes.byTarget);
  const mode = text(
    rawHp.mode
      || input.hpMode
      || (healing ? "heal" : contract?.presentation?.inputs?.healing?.required
        ? "heal"
      : forceDamageInput
        ? "damage"
        : contract?.presentation?.inputs?.damage?.required || contract?.execution?.hasHP
          ? "damage"
          : "none"),
  ).toLocaleLowerCase("it") || "none";
  const normalizedMode = mode === "healing" ? "heal" : mode;
  const validMode = ["damage", "heal", "none"].includes(normalizedMode)
    ? normalizedMode
    : "none";
  const amountValue = firstDefined(
    rawHp.amount,
    input.hpAmount,
    input.damageAmount,
    input.healingAmount,
    normalizedMode === "heal" ? session.hpValues?.healing : session.hpValues?.damage,
    session.hpValues?.hp,
    null,
  );
  const amountProvided = amountValue !== null
    && amountValue !== undefined
    && text(amountValue) !== "";
  const amount = amountValue === null || amountValue === undefined || text(amountValue) === ""
    ? null
    : finiteOrNull(amountValue);
  const primaryDamageValue = firstDefined(
    rawHp.primaryAmount,
    rawHp.primaryDamage,
    input.primaryDamageAmount,
    input.primaryDamageValue,
    input.primaryDamage,
    session.hpValues?.primaryDamage,
    null,
  );
  const primaryDamageProvided = primaryDamageValue !== null
    && primaryDamageValue !== undefined
    && text(primaryDamageValue) !== "";
  const primaryAmount = primaryDamageValue === null
    || primaryDamageValue === undefined
    || text(primaryDamageValue) === ""
    ? null
    : finiteOrNull(primaryDamageValue);
  // A cast's own hit on its primary target (Ice Knife's shard): its damage is asked only when the attack hits.
  const primaryHit = spell ? spellCastPrimaryHit(spell) : null;
  const primaryHitLands = ["hit", "critical"].includes(text(attackOutcome));
  const primaryDamageRequired = contract?.presentation?.inputs?.primaryDamage?.required === true
    && (contract?.presentation?.inputs?.primaryDamage?.onHitOnly !== true || primaryHitLands);
  if (primaryDamageRequired && !primaryDamageProvided && !legacyPreparedArea) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PRIMARY_DAMAGE_REQUIRED);
  }
  if (primaryDamageProvided && (primaryAmount === null || primaryAmount < 0)) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PRIMARY_DAMAGE_INVALID);
  }
  const effectiveAmountProvided = omitDamageInput ? false : amountProvided;
  const effectiveAmount = omitDamageInput ? null : amount;
  if (required && !effectiveAmountProvided) addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.HP_REQUIRED);
  if (effectiveAmountProvided
    && (effectiveAmount === null || effectiveAmount < 0 || !Number.isFinite(effectiveAmount))) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.HP_INVALID);
  }
  // Two types in one damage (spellCastDamageParts): the first box is the amount above, the second its own; each takes the
  // type of its part from the rules, never from the session, and the damage of the cast is their sum.
  const partsApply = Array.isArray(damageParts) && damageParts.length > 1 && validMode === "damage" && !omitDamageInput;
  const secondValue = partsApply
    ? firstDefined(rawHp.secondAmount, input.secondDamageAmount, session.hpValues?.secondDamage, null)
    : null;
  const secondProvided = secondValue !== null && secondValue !== undefined && text(secondValue) !== "";
  const secondAmount = secondProvided ? finiteOrNull(secondValue) : null;
  if (partsApply && required && !secondProvided) addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.HP_REQUIRED);
  if (partsApply && secondProvided && (secondAmount === null || secondAmount < 0)) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.HP_INVALID);
  }
  const parts = partsApply && effectiveAmount !== null && effectiveAmount >= 0 && secondAmount !== null && secondAmount >= 0
    ? [
      { type: damageParts[0].type, amount: Math.floor(effectiveAmount) },
      { type: damageParts[1].type, amount: Math.floor(secondAmount) },
    ]
    : null;
  if (!required && validMode === "none" && effectiveAmount !== null) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.HP_UNEXPECTED);
  }
  const outcomeFactors = {};
  for (const targetId of targetIds) {
    const outcome = outcomes.byTarget[targetId];
    outcomeFactors[targetId] = attackResolution && attackOutcome
      ? attackResolution.initialDamage?.factor === "zero"
        ? "zero"
        : attackResolution.initialDamage?.factor === "half"
          ? QUICK_HP_FACTORS.HALF
          : QUICK_HP_FACTORS.FULL
      : outcome === SAVE_SPELL_OUTCOMES.PASSED
      ? spellSaveDamageFactor(contract?.spell?.id, outcome) || QUICK_HP_FACTORS.HALF
      : outcome === SAVE_SPELL_OUTCOMES.IMMUNE
        ? "zero"
        : QUICK_HP_FACTORS.FULL;
  }
  // The defenses the GM ignores in this cast, for the targets of this cast.
  const requestedIgnoredDefenses = rawHp.ignoredDefenses || input.ignoredDefenses;
  const ignoredDefenses = Object.fromEntries(targetIds
    .map((targetId) => [targetId, uniqueIds(requestedIgnoredDefenses?.[targetId])])
    .filter(([, types]) => types.length));
  // Avvisi di reazione, lot R3b-5: the reactions to the damage, each on a target of this cast.
  const requestedReactions = rawHp.damageReactions || input.damageReactions;
  const damageReactions = (Array.isArray(requestedReactions) ? requestedReactions : [])
    .filter((row) => row && typeof row === "object" && targetIds.includes(text(row.targetId)) && text(row.reactorId) && text(row.reactionId))
    .map((row) => ({ reactionId: text(row.reactionId), reactorId: text(row.reactorId), reactorName: text(row.reactorName), featureId: text(row.featureId),
      targetId: text(row.targetId), ...(Number.isFinite(Number(row.amount)) && row.amount !== "" && row.amount !== null ? { amount: Math.max(0, Math.floor(Number(row.amount))) } : {}),
      ...(Number.isInteger(Number(row.slotLevel)) && Number(row.slotLevel) > 0 ? { slotLevel: Number(row.slotLevel) } : {}) }));
  return {
    required,
    mode: omitDamageInput ? "none" : required || effectiveAmount !== null ? validMode : "none",
    amount: parts
      ? parts.reduce((sum, part) => sum + part.amount, 0)
      : effectiveAmount === null ? null : Math.floor(effectiveAmount),
    ...(parts ? { parts } : {}),
    ...(validMode==="heal" && Number.isInteger(rawHp.graveHealing) && rawHp.graveHealing>=0
      ? {graveHealing:rawHp.graveHealing} : {}),
    ...(Object.keys(ignoredDefenses).length ? { ignoredDefenses } : {}),
    ...(damageReactions.length ? { damageReactions } : {}),
    ...(Array.isArray(rawHp.damageTypes) ? { damageTypes: uniqueIds(rawHp.damageTypes) } : {}),
    primaryAmount: primaryAmount === null ? null : Math.floor(primaryAmount),
    primaryRequired: primaryDamageRequired,
    primaryTargetId: text(primaryTargetId),
    primaryOutcomeFactor: attackOutcome === "miss"
      ? primaryHit && primaryHit.onMiss !== "half" ? "zero" : QUICK_HP_FACTORS.HALF
      : QUICK_HP_FACTORS.FULL,
    // Its type for the defenses, and its outcome: a miss deals nothing, a critical counts for the death saves.
    ...(primaryHit
      ? {
        primaryDamageTypes: spellCastPrimaryHitTypes(primaryHit),
        primaryAttackOutcome: text(attackOutcome),
        ...(text(attackOutcome) === "critical" ? { primaryCritical: true } : {}),
      }
      : {}),
    outcomeFactors,
    targetIds: uniqueIds(targetIds),
  };
}

function normalizeExecution(contract, {
  activeAction,
  placementRule,
  placementPolicy,
  phase,
  sourceKind,
  errors,
}) {
  const source = contract?.execution || {};
  const lane = text(source.lane);
  const execution = {
    lane: lane || null,
    requiresCompositeUndo: source.requiresCompositeUndo === true,
    hasHP: source.hasHP === true,
    hasZones: source.hasZones === true,
    hasTokens: source.hasTokens === true,
  };
  if (!lane) addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.LANE_REQUIRED);
  const boardTokenPlacement = placementRule?.kind === "board-token"
    || placementPolicy === SPELL_PANEL_PLACEMENT_POLICIES.REQUIRED
      && text(contract?.presentation?.placement?.mode) === "board-token";
  const activeArea = !!activeAction && (
    activeAction.capabilities?.placement === true
      || activeAction.capabilities?.save === true
      || activeAction.capabilities?.attack === true
      || activeAction.capabilities?.zone === true
      || ["save-area", "child-zone", "board-token", "single-attack"].includes(
        text(activeAction.resolutionKind),
      )
  );
  const areaTransaction = lane === SPELL_UNIFIED_PANEL_LANES.AREA_TRANSACTION;
  const activeResolution = lane === SPELL_UNIFIED_PANEL_LANES.ACTIVE_RESOLUTION
    && activeArea;
  const boardLifecycle = lane === SPELL_UNIFIED_PANEL_LANES.SPELL_LIFECYCLE
    && boardTokenPlacement;
  if (lane && !(areaTransaction || activeResolution || boardLifecycle)) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.LANE_INCOMPATIBLE);
  }
  if (phase === "prepare" && !boardLifecycle && !activeResolution) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.LANE_INCOMPATIBLE);
  }
  if (sourceKind === "zone-trigger" && execution.hasZones !== true) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.LANE_INCOMPATIBLE);
  }
  return execution;
}

function validateZoneTrigger(trigger, {
  input,
  session,
  spellId,
  casterId,
  actionId,
  expectedRuleId,
  sceneEpoch,
  expectedSceneEpoch,
  targetIds,
  errors,
}) {
  if (!trigger) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.ZONE_TRIGGER_REQUIRED);
    return null;
  }
  if (!trigger.activationId) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.ZONE_TRIGGER_ACTIVATION_REQUIRED);
  }
  if (!trigger.instanceId) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.ZONE_TRIGGER_INSTANCE_REQUIRED);
  }
  const expectedInstanceId = text(firstDefined(
    input.expectedZoneInstanceId,
    input.zoneInstanceId,
    input.parentInstanceId,
    session.activeConcentration?.instanceId,
  ));
  if (expectedInstanceId && trigger.instanceId && expectedInstanceId !== trigger.instanceId) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.ZONE_TRIGGER_INSTANCE_MISMATCH);
  }
  if (trigger.spellId && trigger.spellId !== spellId) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.ZONE_TRIGGER_SPELL_MISMATCH);
  }
  if (trigger.casterId && casterId && trigger.casterId !== casterId) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.ZONE_TRIGGER_CASTER_MISMATCH);
  }
  if (trigger.ruleId && expectedRuleId && trigger.ruleId !== expectedRuleId) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.ZONE_TRIGGER_RULE_MISMATCH);
  }
  if (trigger.actionId && actionId && trigger.actionId !== actionId) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.ZONE_TRIGGER_ACTION_MISMATCH);
  }
  if (!trigger.targetIds.length) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.ZONE_TRIGGER_TARGET_REQUIRED);
  }
  if (!trigger.targetLocked) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.ZONE_TRIGGER_TARGET_LOCK_REQUIRED);
  }
  if (trigger.sceneEpoch !== null && expectedSceneEpoch !== null
    && String(trigger.sceneEpoch) !== String(expectedSceneEpoch)) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.SCENE_EPOCH_MISMATCH);
  }
  if (trigger.sceneEpoch !== null && sceneEpoch !== null
    && String(trigger.sceneEpoch) !== String(sceneEpoch)) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.SCENE_EPOCH_MISMATCH);
  }
  if (targetIds.length && trigger.targetIds.length
    && targetIds.some((targetId) => !trigger.targetIds.includes(targetId))) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.TRIGGER_CONTEXT_INCONSISTENT);
  }
  return {
    activationId: trigger.activationId || null,
    ...(trigger.triggerId ? {triggerId:trigger.triggerId} : {}),
    instanceId: trigger.instanceId || null,
    ...(trigger.zoneItemId ? { zoneItemId: trigger.zoneItemId } : {}),
    ...(Array.isArray(trigger.zoneItemIds) && trigger.zoneItemIds.length
      ? { zoneItemIds: trigger.zoneItemIds }
      : {}),
    spellId: trigger.spellId || spellId,
    casterId: trigger.casterId || casterId || null,
    targetIds: trigger.targetIds,
    targetLocked: trigger.targetLocked,
    sceneEpoch: trigger.sceneEpoch,
    ruleId: trigger.ruleId || expectedRuleId || null,
    actionId: trigger.actionId || actionId || null,
    ruleChoice: trigger.ruleChoice || null,
    suggestedDamage: trigger.suggestedDamage,
    resolution: trigger.resolution || null,
  };
}

function resolutionProjection(result, fallbackTargeting = null, attackResolution = null) {
  if (!result && !fallbackTargeting && !attackResolution) return null;
  return {
    spellTargetIds: uniqueIds(result?.spellTargetIds),
    conditionApplications: serializable(result?.conditionApplications || []),
    targeting: serializable(result?.targeting || fallbackTargeting || null),
    choice: serializable(result?.choice || result?.targeting?.choice || null),
    ...(result?.persistence && typeof result.persistence === "object"
      ? { persistence: serializable(result.persistence) }
      : {}),
    ...(attackResolution ? { attackResolution: serializable(attackResolution) } : {}),
  };
}

function outputSourceKind(input, session, phase, activeActionId, trigger) {
  const explicit = text(input.source?.kind || input.sourceKind);
  if (explicit) return explicit;
  if (trigger) return "zone-trigger";
  if (activeActionId) return "active-action";
  if (phase === "resolve") return "prepared-resolution";
  return "cast";
}

function selectedValue(input, session, contract, trigger) {
  return text(firstDefined(
    input.choiceValue,
    input.variant,
    input.ruleChoice,
    input.spellChoice,
    session.variant,
    trigger?.ruleChoice,
    contract?.presentation?.variant?.selected,
    "",
  ));
}

function buildContract(input, session, spellId, phase, actionId, choiceValue) {
  if (input.contract && typeof input.contract === "object") return input.contract;
  return buildSpellUnifiedPanelContract({
    spellId,
    phase,
    actionId,
    choiceValue,
    castContext: input.castContext || session.castContext || {},
  });
}

export function buildSpellAreaResolutionCommand(input = {}) {
  const sourceInput = input && typeof input === "object" ? input : {};
  const session = normalizedSession(sourceInput);
  const provisionalSpellId = text(firstDefined(
    sourceInput.spellId,
    session.spellId,
    sourceInput.contract?.spell?.id,
  ));
  const provisionalPhase = text(firstDefined(
    sourceInput.phase,
    session.phase,
    sourceInput.contract?.presentation?.phase?.selected,
    "cast",
  ));
  const provisionalActionId = text(firstDefined(
    sourceInput.activeActionId,
    sourceInput.actionId,
    session.activeActionId,
    sourceInput.contract?.execution?.selectedActionId,
    "",
  ));
  const triggerInput = firstDefined(
    sourceInput.zoneTrigger,
    sourceInput.triggerRuntime,
    session.triggerRuntime,
    null,
  );
  const activationId = text(firstDefined(
    sourceInput.activationId,
    sourceInput.source?.activationId,
    triggerInput?.activationId,
    triggerInput?.id,
    "",
  ));
  const trigger = normalizeTrigger(triggerInput, activationId);
  const choiceValue = selectedValue(sourceInput, session, sourceInput.contract, trigger);
  const contract = buildContract(
    sourceInput,
    session,
    provisionalSpellId,
    provisionalPhase,
    provisionalActionId,
    choiceValue,
  );
  const spellId = text(firstDefined(
    sourceInput.spellId,
    session.spellId,
    contract?.spell?.id,
    provisionalSpellId,
  ));
  const phase = text(firstDefined(
    sourceInput.phase,
    session.phase,
    contract?.presentation?.phase?.selected,
    provisionalPhase,
  ));
  const actionId = text(firstDefined(
    sourceInput.activeActionId,
    sourceInput.actionId,
    session.activeActionId,
    contract?.execution?.selectedActionId,
    provisionalActionId,
  ));
  const errors = [];
  if (!spellId) addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.SPELL_REQUIRED);
  if (sourceInput.contract?.spell?.id && sourceInput.spellId
    && text(sourceInput.contract.spell.id) !== text(sourceInput.spellId)) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.SPELL_MISMATCH);
  }
  const spell = getSpellDefinition(spellId) || (
    sourceInput.spell && typeof sourceInput.spell === "object"
      ? sourceInput.spell
      : null
  );
  const teleportRule = getSpellTeleportRule(spell || spellId,session?.castContext ?? sourceInput.castContext);
  // Thunder Step (CAP-TELEPORT, lotto T2): a teleport that is a step of the cast; the area keeps its own targets.
  const teleportStepRule = teleportRule ? null : getSpellTeleportStepRule(spell || spellId);
  const passengerId = teleportPassengerId(sourceInput, session);
  const commandId = text(firstDefined(
    sourceInput.commandId,
    sourceInput.operationId,
    sourceInput.source?.commandId,
    sourceInput.source?.operationId,
    "",
  ));
  const correlationId = text(firstDefined(
    sourceInput.correlationId,
    sourceInput.source?.correlationId,
    commandId,
    "",
  ));
  if (spellId && !spell) addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.SPELL_NOT_FOUND);
  if (!contract) addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.SPELL_REQUIRED);
  const contractPhase = text(contract?.presentation?.phase?.selected);
  if (sourceInput.phase !== undefined && contractPhase && phase !== contractPhase) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PHASE_MISMATCH);
  }
  const sourceKind = outputSourceKind(sourceInput, session, phase, actionId, trigger);
  if (!SOURCE_KIND_SET.has(sourceKind)) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.SOURCE_KIND_INVALID);
  }
  if (sourceKind === "prepared-resolution" && phase !== "resolve") {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.SOURCE_PHASE_MISMATCH);
  }
  if (sourceKind === "active-action" && !actionId) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.ACTIVE_ACTION_INVALID);
  }
  const parentInstanceId = text(firstDefined(
    sourceInput.parentInstanceId,
    sourceInput.source?.parentInstanceId,
    session.activeConcentration?.instanceId,
  ));
  if (sourceKind === "prepared-resolution" && !parentInstanceId) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PREPARED_INSTANCE_REQUIRED);
  }

  const ignoreTargetLimit = sourceInput.ignoreTargetLimit !== undefined
    ? sourceInput.ignoreTargetLimit === true
    : session.ignoreTargetLimit === true;
  // The GM's exception to the range, target by target (spell-unified-panel.js).
  const rangeOverrideIds = uniqueIds(firstDefined(sourceInput.rangeOverrideIds, session.rangeOverrideIds, []));

  const activeAction = selectedActionFor(contract, actionId);
  if (actionId && !activeAction) addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.ACTIVE_ACTION_INVALID);
  if (contract?.execution?.selectedActionId
    && actionId !== text(contract.execution.selectedActionId)) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.ACTIVE_ACTION_MISMATCH);
  }
  const casterId = text(firstDefined(sourceInput.casterId, session.casterId, ""));
  const monsterActionSource = sourceInput.monsterActionContext ?? session.monsterActionContext;
  const monsterActionContext = monsterActionSource == null
    ? null
    : normalizeMonsterActionContext(monsterActionSource, { casterId, spellId });
  if (monsterActionSource != null && !monsterActionContext) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.MONSTER_ACTION_CONTEXT_INVALID);
  }
  const slotLevel = integerOrNull(firstDefined(
    sourceInput.slotLevel,
    session.slotLevel,
    contract?.presentation?.slot?.default,
    null,
  ));
  const slotOptions = contract?.presentation?.slot?.options || [];
  const slotWasProvided = hasProvidedValue(sourceInput.slotLevel)
    || hasProvidedValue(session.slotLevel);
  const slotIsValid = Number.isInteger(slotLevel)
    && (!slotOptions.length || slotOptions.some((option) => Number(option.value) === slotLevel));
  if ((contract?.presentation?.inputs?.slot?.required === true && !slotIsValid)
    || (slotWasProvided && !slotIsValid)) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.SLOT_INVALID);
  }
  if (contract?.presentation?.inputs?.caster?.required === true && !casterId) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.CASTER_REQUIRED);
  }
  const variantOptions = contract?.presentation?.variant?.options || [];
  if (contract?.presentation?.inputs?.variant?.required === true && !choiceValue) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.CHOICE_REQUIRED);
  } else if (choiceValue && variantOptions.length
    && contract?.presentation?.inputs?.variant?.required === true
    && !variantOptions.some((option) => text(option.value) === choiceValue)) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.CHOICE_INVALID);
  }
  const boardComposition = contract?.presentation?.composition;
  if (boardComposition?.required === true) {
    const compositionKey = text(boardComposition.key) || "composition";
    const composition = firstDefined(
      sourceInput.castContext?.[compositionKey],
      session.castContext?.[compositionKey],
      sourceInput[compositionKey],
      session[compositionKey],
      null,
    );
    const compositionValidation = validateAnimatedObjectComposition(composition, { slotLevel });
    if (!composition) addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.COMPOSITION_REQUIRED);
    else if (!compositionValidation.valid) {
      addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.COMPOSITION_INVALID);
    }
  }

  const targetingContract = contract?.presentation?.targeting || {};
  const targetMode = text(targetingContract.mode) || SPELL_UNIFIED_TARGETING_MODES.NONE;
  const phasePlan = contract?.presentation?.phase?.plan || null;
  const phaseAttack = phasePlan?.attack || null;
  const areaAnchor = text(targetingContract.areaAnchor || phaseAttack?.areaAnchor);
  const preparedAttackOutcomeRequired = sourceKind === "prepared-resolution"
    && phase === "resolve"
    && spellPhaseAttackOutcomeRequired(phasePlan);
  const primaryTargetArea = phase === "resolve" && areaAnchor === "primary-target";
  const optionalPreparedAttackOutcome = sourceKind === "prepared-resolution"
    && phase === "resolve"
    && primaryTargetArea
    && phaseAttack?.outcomeRequired === false;
  const rawTargetIds = normalizeTargetIds(sourceInput, session);
  const rawTargetContexts = firstDefined(
    sourceInput.targetContexts,
    sourceInput.targetContext,
    session.targetContext,
    {},
  );
  const targetContexts = normalizeTargetContexts(rawTargetContexts);
  const outcomesInput = firstDefined(
    sourceInput.outcomes,
    sourceInput.saveOutcomes,
    session.outcomes,
    {},
  );
  const outcomes = normalizeOutcomes(outcomesInput);
  addErrors(errors, outcomes.invalidTargetIds.map(() => SPELL_AREA_RESOLUTION_ERROR_CODES.OUTCOME_INVALID));

  const sceneEpoch = firstDefined(
    sourceInput.source?.sceneEpoch,
    sourceInput.sceneEpoch,
    trigger?.sceneEpoch,
    null,
  );
  const expectedSceneEpoch = firstDefined(
    sourceInput.expectedSceneEpoch,
    sourceInput.currentSceneEpoch,
    sourceInput.appliedAt?.sceneEpoch,
    null,
  );
  if (sceneEpoch !== null && expectedSceneEpoch !== null
    && String(sceneEpoch) !== String(expectedSceneEpoch)) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.SCENE_EPOCH_MISMATCH);
  }

  const placement = placementValidation({
    input: sourceInput,
    contract,
    spellId,
    casterId,
    choiceValue,
    activeAction,
    sourceKind,
    phase,
    trigger,
    sceneEpoch,
    expectedSceneEpoch,
    targetMode,
    errors,
  });
  const teleportDestination = teleportRule
    ? spellTeleportDestinationPosition(placement.payload?.previewSnapshot)
    : null;
  const expectedRuleId = placement.expectedRuleId;
  const validatedTrigger = sourceKind === "zone-trigger"
    ? validateZoneTrigger(trigger, {
      input: sourceInput,
      session,
      spellId,
      casterId,
      actionId,
      expectedRuleId,
      sceneEpoch,
      expectedSceneEpoch,
      targetIds: rawTargetIds,
      errors,
    })
    : null;

  const isAreaSubset = targetingContract.selectionMode === "area-subset";
  const externalTargetSelection = ["manual", "post-placement"].includes(
    targetingContract.selectionMode,
  );
  let targetIds = validatedTrigger?.targetIds?.length
    ? validatedTrigger.targetIds
    : placement.payload && placementIsConfirmed(placement.payload)
      && targetMode === SPELL_UNIFIED_TARGETING_MODES.GEOMETRIC
      && !externalTargetSelection
      && !isAreaSubset
        ? placement.targetIds
        : rawTargetIds;
  targetIds = uniqueIds(targetIds);

  // Thunder Step (CAP-TELEPORT, lotto T2): the passenger travels with the caster and is out of the thunder (D1); the
  // destination is the second point chosen on the map, never the area's.
  const stepPassengerId = teleportStepRule
    ? text(firstDefined(sourceInput.teleportStep?.passengerId, session?.stepPassengerId, ""))
    : "";
  if (stepPassengerId) targetIds = targetIds.filter((id) => id !== stepPassengerId);
  const rawStepDestination = teleportStepRule
    ? firstDefined(sourceInput.teleportStep?.destination, session?.teleportDestination, null)
    : null;
  const stepDestination = rawStepDestination
    && Number.isFinite(Number(rawStepDestination.x)) && Number.isFinite(Number(rawStepDestination.y))
    ? { x: Number(rawStepDestination.x), y: Number(rawStepDestination.y) }
    : null;
  if (teleportStepRule) {
    if (contract?.presentation?.inputs?.teleportDestination?.required === true && !stepDestination) {
      addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.TELEPORT_DESTINATION_REQUIRED);
    }
    if (stepPassengerId && stepPassengerId === casterId) {
      addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PASSENGER_IS_CASTER);
    }
  }

  // Teleport subjects are explicit command data, not a consequence of the
  // placement preview. A legacy caller that still supplies one target can be
  // read as the optional passenger, but the normalized DTO keeps the role
  // separate from ordinary area targets.
  const selectedPassengerId = teleportRule
    ? passengerId || (rawTargetIds.length === 1 ? rawTargetIds[0] : "")
    : "";
  const requestedPassengerIds = firstDefined(
    sourceInput.passengerIds,
    sourceInput.teleport?.passengerIds,
    null,
  );
  if (teleportRule) {
    if (Array.isArray(requestedPassengerIds) && requestedPassengerIds.length > 1) {
      addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PASSENGER_LIMIT);
    }
    if (selectedPassengerId && teleportRule.allowPassenger !== true) {
      addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PASSENGER_NOT_ALLOWED);
    }
    if (selectedPassengerId && selectedPassengerId === casterId) {
      addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PASSENGER_IS_CASTER);
    }
    const passengerValue = firstDefined(
      sourceInput.passenger,
      sourceInput.teleport?.passenger,
      null,
    );
    if (selectedPassengerId
      && teleportRule.passenger?.requireCreature === true
      && passengerValue?.layer !== undefined
      && passengerValue.layer !== "CHARACTER") {
      addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PASSENGER_NOT_CREATURE);
    }
    if (placement.payload && !teleportDestination) {
      addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.TELEPORT_DESTINATION_REQUIRED);
    }
    const spatial = sourceInput.validateSpatial === false
      ? null
      : sourceInput.spatialValidation || sourceInput.spatial;
    if (spatial?.invalidDestination === true) {
      addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.TELEPORT_DESTINATION_OUT_OF_RANGE);
    }
    if (selectedPassengerId && spatial?.passengerAdjacent === false) {
      addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PASSENGER_NOT_ADJACENT);
    }
    if (Array.isArray(spatial?.invalidPassengerIds)
      && selectedPassengerId
      && spatial.invalidPassengerIds.includes(selectedPassengerId)) {
      addError(
        errors,
        spatial.passengerAdjacent === false
          ? SPELL_AREA_RESOLUTION_ERROR_CODES.PASSENGER_NOT_ADJACENT
          : SPELL_AREA_RESOLUTION_ERROR_CODES.PASSENGER_OUT_OF_RANGE,
      );
    }
    targetIds = selectedPassengerId ? [selectedPassengerId] : [];
  }

  if (isAreaSubset && placement.payload && placementIsConfirmed(placement.payload)) {
    const candidateTargetIds = uniqueIds(firstDefined(
      sourceInput.candidateTargetIds,
      sourceInput.candidateIds,
      sourceInput.availableTargetIds,
      placement.payload.targetIds,
      [],
    ));
    if (candidateTargetIds.length) {
      for (const targetId of targetIds) {
        if (!candidateTargetIds.includes(targetId)) {
          addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PLACEMENT_TARGET_NOT_CANDIDATE);
          break;
        }
      }
    }
  }
  const explicitAttackOutcome = hasProvidedValue(sourceInput.attackOutcome)
    || hasProvidedValue(sourceInput.attack?.outcome)
    || hasProvidedValue(session.attackOutcome);
  const legacyPreparedArea = optionalPreparedAttackOutcome
    && !explicitAttackOutcome;
  let primaryTargetId = text(firstDefined(
    sourceInput.primaryTargetId,
    sourceInput.primaryId,
    session.primaryTargetId,
    "",
  ));
  const isChainLightning = spellId === CHAIN_LIGHTNING_TARGETING.spellId;
  const requiresPrimary = targetingContract.primaryTarget?.required === true
    || isChainLightning
    || primaryTargetArea;
  if (requiresPrimary && !primaryTargetId && !legacyPreparedArea) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PRIMARY_REQUIRED);
  } else if (requiresPrimary && !primaryTargetId && legacyPreparedArea) {
    primaryTargetId = targetIds[0] || "";
  }
  if (primaryTargetId && !targetIds.includes(primaryTargetId)) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PRIMARY_NOT_SELECTED);
  }
  if (primaryTargetArea && placement.payload && placementIsConfirmed(placement.payload)) {
    const anchorTargetId = text(placement.payload.anchorTargetId);
    if (!anchorTargetId) {
      addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PLACEMENT_ANCHOR_REQUIRED);
    } else if (!primaryTargetId || anchorTargetId !== primaryTargetId) {
      addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.PLACEMENT_ANCHOR_MISMATCH);
    }
  }
  if (new Set(targetIds).size !== targetIds.length) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.DUPLICATE_TARGETS);
  }

  const paired=sourceKind==="cast" && contract?.presentation?.targeting?.twinnedAttack===true;
  const attacks=paired ? pairedAttacks(spellId,targetIds,sourceInput.twinAttacks,outcomes.byTarget) : null;
  if (paired && !attacks) addError(errors,SPELL_AREA_RESOLUTION_ERROR_CODES.ATTACK_OUTCOME_REQUIRED);
  const twinnedSave=sourceKind==="cast" && contract?.presentation?.targeting?.twinnedSave===true;
  const workflowRule = isChainLightning ? null : twinnedSaveRule(getSpellSaveWorkflowRule(spellId),twinnedSave);
  const castResolutionRule = spell
    ? getSpellCastResolutionRule(spell)
    : null;
  const directDamageCast = sourceKind === "cast"
    && phase === "cast"
    && castResolutionRule?.resolution === "manual-damage";
  const requestedAttackOutcome = normalizeAttackOutcome(sourceInput, session, outcomesInput);
  const transmutedType = session?.castContext?.transmutedType ?? sourceInput.castContext?.transmutedType;
  const attackResolution = spell
    ? getSpellAttackResolution(
      spell,
      requestedAttackOutcome || choiceValue,
      { slotLevel, transmutedType },
    )
    : null;
  const chainResult = isChainLightning
    ? chainTargeting({
      input: sourceInput,
      castContext: {...sourceInput.castContext,...session.castContext},
      slotLevel,
      primaryTargetId,
      targetIds,
      errors,
      ignoreTargetLimit,
      rangeOverrideIds,
    })
    : null;
  const targetCapacity = targetingCapacity({
    contract,
    slotLevel,
    chainResult,
    workflowRule,
    targetIds,
    ignoreTargetLimit,
  });
  if (targetCapacity.exceeded) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.TARGET_LIMIT);
  }
  addErrors(errors, targetCapacity.errors);
  const ruleKind = placement.rule?.kind;
  const emptyDamageCastAllowed = spellPlacedDamageCastAllowsEmptyTargets({
    sourceKind,
    phase,
    activeActionId: actionId,
    damageRequired: contract?.presentation?.inputs?.damage?.required === true,
    targeting: targetingContract,
    rule: placement.rule,
  });
  const nonConfirmedZoneAllowsEmptyTargets = ruleKind === "zone"
    && targetMode === SPELL_UNIFIED_TARGETING_MODES.GEOMETRIC
    && targetingContract.confirmTargets !== true;
  const allowEmptyTargets = emptyDamageCastAllowed
    || (targetMode === SPELL_UNIFIED_TARGETING_MODES.NONE
    || phase === "prepare"
    || ruleKind === "zone"
    || ruleKind === "aura"
    || ruleKind === "board-token" && contract?.presentation?.targeting?.confirmTargets !== true
    || isTeleportSpell(spellId)
      ? placement.rule?.zonePolicy?.targetScope !== "spell-targets"
        && placement.rule?.zonePolicy?.initialResolution !== "manual-save"
      : false)
    || nonConfirmedZoneAllowsEmptyTargets;
  if (contract?.presentation?.inputs?.targets?.required === true
    && !targetIds.length
    && !allowEmptyTargets) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.TARGETS_REQUIRED);
  }
  validateTargetContexts(contract, workflowRule, targetIds, targetContexts, outcomes.byTarget, errors);

  const attackChoice = text(choiceValue).toLocaleLowerCase("it");
  let attackOutcome = attackResolution
    ? requestedAttackOutcome
      || (ATTACK_OUTCOME_SET.has(attackChoice) ? attackChoice : null)
    : requestedAttackOutcome;
  if ((preparedAttackOutcomeRequired || optionalPreparedAttackOutcome)
    && !attackOutcome
    && legacyPreparedArea) attackOutcome = "hit";
  const attackRequired = activeAction?.capabilities?.attack === true
    || !!attackResolution
    || preparedAttackOutcomeRequired
    // Ice Knife: the outcome of its attack, hit or miss, before the burst.
    || (phase === "cast" && !!spell && !!spellCastPrimaryHit(spell));
  if (attackRequired && !attackOutcome && !legacyPreparedArea) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.ATTACK_OUTCOME_REQUIRED);
  }
  if (attackOutcome && !ATTACK_OUTCOME_SET.has(attackOutcome)) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.ATTACK_OUTCOME_INVALID);
  }
  const saveOutcomesRequired = (
    contract?.presentation?.capabilities?.saveOutcomes === true
    && !(sourceKind === "prepared-resolution"
      && spellId === "phb2014-raffica-di-spine"
      && attackOutcome === "miss")
  )
    || activeAction?.capabilities?.save === true
    || validatedTrigger?.resolution === "manual-save";
  if (saveOutcomesRequired) {
    for (const targetId of targetIds) {
      if (!outcomes.byTarget[targetId]) addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.OUTCOMES_REQUIRED);
    }
  }
  for (const targetId of Object.keys(outcomes.byTarget)) {
    if (!targetIds.includes(targetId)) addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.OUTCOME_TARGET_UNSELECTED);
  }

  const execution = normalizeExecution(contract, {
    activeAction,
    placementRule: placement.rule,
    placementPolicy: placement.policy,
    phase,
    sourceKind,
    errors,
  });
  const hp = normalizeHp(
    sourceInput,
    session,
    contract,
    placement.rule,
    activeAction,
    targetIds,
    outcomes,
    errors,
    attackResolution,
    attackOutcome,
    spell,
    primaryTargetId,
    legacyPreparedArea,
    emptyDamageCastAllowed && targetIds.length === 0,
    false,
    // Two types in one damage: the parts of the cast's own damage, with the type the variant chose (Destructive Wave).
    spell && contract?.presentation?.inputs?.secondDamage?.required === true
      ? spellCastDamageParts(spell, { slotLevel, choiceValue, transmutedType })
      : [],
  );

  const sculpted=sourceInput.sculptedIds;
  if (sculpted?.length) {
    if (phase!=="cast" || actionId || validatedTrigger || !castSaveAvailable(contract?.presentation) ||
        !validSculpt(sculpted,casterId,targetIds,outcomes.byTarget,sculptCapacity(spell,slotLevel))) {
      errors.push({code:"sculpt-targets",message:"Verifica i bersagli di Plasmare Incantesimi."});
    } else if (hp?.outcomeFactors) {
      for (const id of sculpted) hp.outcomeFactors[id]=sculptFactor(hp.outcomeFactors[id],sculpted,id);
    }
  }

  let resolutionResult = null;
  if (spell && teleportRule) {
    // Far Step (CAP-TELEPORT): a teleport that lasts keeps its pill, with the concentration, on the caster.
    const lastingTeleport = spell.concentration === true && !!casterId;
    resolutionResult = {
      valid: true,
      errors: [],
      spellId: spell.id,
      spellName: spell.displayName || spell.name,
      concentration: lastingTeleport,
      casterId,
      targetIds,
      spellTargetIds: lastingTeleport ? [casterId] : [],
      ...(lastingTeleport ? { persistence: { owner: "caster" } } : {}),
      conditionApplications: [],
    };
  } else if (spell && !attackRequired && directDamageCast) {
    const postDamageEffects = Array.isArray(castResolutionRule?.postDamageEffects)
      ? castResolutionRule.postDamageEffects
      : [];
    resolutionResult = {
      valid: true,
      errors: [],
      spellId: spell.id,
      spellName: spell.displayName || spell.name,
      concentration: spell.concentration === true,
      casterId,
      targetIds,
      spellTargetIds: [...targetIds],
      conditionApplications: postDamageEffects
        .map((effect) => {
          const conditionName = spellEffectConditionName(effect);
          if (!conditionName) return null;
          return {
            targetIds: [...targetIds],
            conditionName,
            options: spellEffectConditionOptions(
              effect,
              { expiry: effect.expiry || { mode: "manual" } },
              effect.parentEffectId || "",
            ),
          };
        })
        .filter(Boolean),
    };
  } else if (spell && !attackRequired) {
    const resolutionOutcomes = saveOutcomesRequired
      ? outcomes.byTarget
      : workflowRule?.manualSaveAtTable === true
        ? Object.fromEntries(targetIds.map((targetId) => [
          targetId,
          outcomes.byTarget[targetId]
            || workflowRule.assumedOutcome
            || SAVE_SPELL_OUTCOMES.FAILED,
        ]))
        : Object.fromEntries(targetIds.map((targetId) => [
          targetId,
          SAVE_SPELL_OUTCOMES.FAILED,
        ]));
    resolutionResult = resolveSaveSpellResolution({
      spell,
      casterId,
      targetIds,
      outcomes: resolutionOutcomes,
      automation: sourceInput.automation
        ?? getAreaSaveAutomation(spell, choiceValue, {transmutedType})
        ?? spell.saveAutomation
        ?? null,
      allowEmptyTargets,
      saveWorkflowRule: workflowRule,
      slotLevel,
      choiceValue,
      pairwiseDistancesMeters: sourceInput.pairwiseDistancesMeters
        ?? sourceInput.spatialValidation?.pairwiseDistancesMeters
        ?? [],
      casterDistancesMeters: sourceInput.casterDistancesMeters
        ?? sourceInput.spatialValidation?.casterDistancesMeters
        ?? {},
      validateSpatial: sourceInput.validateSpatial !== false,
      targetContexts,
      ignoreTargetLimit,
      rangeOverrideIds,
    });
    addErrors(errors, resolutionResult.errors);
  }
  if (chainResult) addErrors(errors, chainResult.errors);

  const spatialValidation = serializable(
    chainResult
      || resolutionResult?.targeting?.spatial
      || sourceInput.spatialValidation
      || sourceInput.spatial
      || null,
  );
  const rawPassengerRelativeOffset = teleportRule
    ? firstDefined(
      sourceInput.spatialValidation?.passengerRelativeOffset,
      sourceInput.spatial?.passengerRelativeOffset,
    )
    : null;
  const passengerRelativeOffset = rawPassengerRelativeOffset
    ? {
      x: finiteOrNull(rawPassengerRelativeOffset.x),
      y: finiteOrNull(rawPassengerRelativeOffset.y),
    }
    : null;
  const hasPassengerRelativeOffset = passengerRelativeOffset
    && passengerRelativeOffset.x !== null
    && passengerRelativeOffset.y !== null;
  if (
    contract?.presentation?.targeting?.spatialRules?.mode === "placement-range"
    && sourceInput.validateSpatial !== false
    && Array.isArray(spatialValidation?.invalidTargetIds)
    && spatialValidation.invalidTargetIds.length
  ) {
    addError(errors, "target-out-of-range");
  }
  const locked = validatedTrigger?.targetLocked === true
    || placement.locked === true
    || sourceInput.targetLocked === true
    || sourceInput.targetSelectionLocked === true;
  if (
    (targetMode === SPELL_UNIFIED_TARGETING_MODES.GEOMETRIC && targetIds.length)
    && !locked
    && (placement.payload || sourceKind === "zone-trigger")
  ) {
    addError(errors, SPELL_AREA_RESOLUTION_ERROR_CODES.TARGET_LOCK_REQUIRED);
  }
  const executionOutput = {
    ...execution,
    ...(validatedTrigger ? {
      zoneTrigger: validatedTrigger,
    } : {}),
    ...(validatedTrigger?.instanceId ? {
      ownerContext: { instanceId: validatedTrigger.instanceId, casterId: casterId || null },
    } : {}),
  };
  const effectiveCastContext = recordWithoutTeleportOutcome({
    ...recordValue(sourceInput.castContext),
    ...recordValue(session.castContext),
  });
  const command = {
    type: SPELL_AREA_RESOLUTION_COMMAND_TYPE,
    sharedHp: { policy: sourceInput.sharedHp?.policy === "per-token" ? "per-token" : "once",
      chosenTargetIds: recordValue(sourceInput.sharedHp?.chosenTargetIds) },
    ...(monsterActionContext ? { monsterActionContext } : {}),
    ...(commandId ? { commandId } : {}),
    ...(correlationId ? { correlationId } : {}),
    source: {
      kind: SOURCE_KIND_SET.has(sourceKind) ? sourceKind : null,
      sceneEpoch: sceneEpoch ?? null,
      ...(parentInstanceId ? { parentInstanceId } : {}),
      activationId: validatedTrigger?.activationId || activationId || null,
    },
    ...(sourceInput.automation && typeof sourceInput.automation === "object"
      ? { automation: serializable(sourceInput.automation) }
      : {}),
    ...(sourceInput.phaseResolution && typeof sourceInput.phaseResolution === "object"
      ? { phaseResolution: serializable(sourceInput.phaseResolution) }
      : {}),
    // The release of a readied spell (lot T6c of docs/STUDIO_AZIONI_DI_TURNO.md): the spell's own cast, its hold named.
    ...(text(sourceInput.readiedRelease?.instanceId)
      ? { readiedRelease: { instanceId: text(sourceInput.readiedRelease.instanceId) } }
      : {}),
    spell: {
      spellId: spellId || null,
      casterId: casterId || null,
      slotLevel,
      phase: phase || null,
      actionId: actionId || null,
      choiceValue: choiceValue || null,
      ...(Object.keys(effectiveCastContext).length
        ? { castContext: serializable(effectiveCastContext) }
        : {}),
    },
    ...(teleportRule ? {
      teleport: {
        spellId: spellId || null,
        destination: teleportDestination,
        passengerId: selectedPassengerId || null,
        ...(selectedPassengerId && teleportRule.passenger?.destinationPlacement==="choose-adjacent"
          ? {passengerSide:text(effectiveCastContext.passengerSide) || "n"} : {}),
        affectedTargetIds: uniqueIds([casterId, selectedPassengerId]),
        ...(teleportRule.passenger?.destinationPlacement
          ? { passengerPlacement: teleportRule.passenger.destinationPlacement }
          : {}),
        ...(hasPassengerRelativeOffset
          ? { passengerRelativeOffset }
          : {}),
      },
    } : {}),
    ...(teleportStepRule && stepDestination ? {
      teleportStep: {
        spellId: spellId || null,
        destination: stepDestination,
        passengerId: stepPassengerId || null,
      },
    } : {}),
    targeting: {
      mode: [
        SPELL_UNIFIED_TARGETING_MODES.DISCRETE,
        SPELL_UNIFIED_TARGETING_MODES.GEOMETRIC,
        SPELL_UNIFIED_TARGETING_MODES.NONE,
      ].includes(targetMode) ? targetMode : SPELL_UNIFIED_TARGETING_MODES.NONE,
      targetIds,
      primaryTargetId: primaryTargetId || null,
      ...(areaAnchor ? { areaAnchor } : {}),
      targetContexts,
      locked,
      spatialValidation,
      ...(twinnedSave ? {twinnedSave:true} : {}),
      ignoreTargetLimit,
      ...(rangeOverrideIds.length ? { rangeOverrideIds } : {}),
      capacity: targetCapacity,
      allowEmptyTargets,
    },
    placement: placement.commandPlacement,
    outcomes: {
      required: saveOutcomesRequired || attackRequired,
      byTarget: outcomes.byTarget,
      ...(sculpted?.length ? {sculptedIds:sculpted} : {}),
      ...(attackOutcome ? { attack: attackOutcome } : {}),
      ...(attacks ? {attacks} : {}),
      ...(placement.rule?.zonePolicy?.initialSave
        ? { save: serializable(spellZoneInitialSaveForChoice(placement.rule, choiceValue)) }
        : {}),
    },
    hp,
    execution: executionOutput,
    resolution: resolutionProjection(
      resolutionResult,
      chainResult,
      attackResolution,
    ),
    valid: errors.length === 0,
    errors,
  };
  return freeze(serializable(command));
}

export const buildSpellAreaResolutionModel = buildSpellAreaResolutionCommand;
