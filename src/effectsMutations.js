import OBR from "@owlbear-rodeo/sdk";
import { attackVisualResult } from "./catalogueAttack.js";
import { hostAnimation, hostClock } from "#platform";
import { companionOf } from "./rangerCompanionLink.js";
import { placementFloor } from "./classPlacementFloor.js";
import { etherealReturns } from "./rangerHorizon.js";
import { camouflageChanges } from "./rangerCamouflage.js";
import { emissaryExclusions } from "./redemptionEmissary.js";
import { panacheBreaks, panachePairs } from "./roguePanache.js";
import { presencePairs } from "./berserker.js";
import { hasPurity, wardSource } from "./paladinWard.js";
import { revisedCreatureType } from "./rangerRevised.js";
import { SHADOW_HOUND } from "./sorcererOptions.js";
import { FIRE_SPIRIT, hasNatureWard } from "./druidOptions.js";
import { ENMITY } from "./paladinVengeance.js";
import { forgeEnding } from "./clericForge.js";
import { SACRED_WEAPON } from "./sacredWeapon.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { checkRageActivity, rageActivityFields, rageEnds } from "./barbarianRage.js";
import { astralForm } from "./monkOptions.js";
import { current, isDraft } from "immer";
import { planSharedHpLinks, planSharedHpMutation } from "./sharedHpCore.js";
import { BOSS_LINK_RESISTANCE_FIELD, bossLinkResistanceNoticeText, planBossLinkResistance } from "./bossLinkResistanceCore.js";
import { createEffectsRecovery, createLocalEffectsRecoveryStorage, supportsEffectsRecovery } from "./effectsRecovery.js";
import { createLocalRecoveryDatabase, localStoreFlagEnabled } from "./historyLocalStore.js";
import {
  EFFECTS_MUTATION_COMMAND_CHANNEL,
  EFFECTS_MUTATION_RESULT_CHANNEL,
  ID,
} from "./constants.js";
import {
  CONDITION_LIST,
  getConditionInstances,
  reconcileExhaustionCondition,
} from "./conditions.js";
import { CLASS_FEATURE_STATE_FIELD } from "./classFeatureCore.js";
import { wizardVisualChanges } from "./wizardVisualState.js";
import { creatureConditionImmunities, diseaseImmune } from "./damageDefensesCore.js";
import { incapacitationRemovals } from "./conditionAutomationCore.js";
import {
  isClassFeatureStateMutationOperation,
  planClassFeatureStateMutations,
} from "./classFeatureStateMutationCore.js";
import { effectsDiagnostics } from "./effectsDiagnostics.js";
import {
  saveSpellResolutionOperations,
  saveSpellTriggerResolutionOperations,
} from "./saveSpellOperationsCore.js";
import { catalogSpellApplicationOperations } from "./spellLifecycleOperationsCore.js";
import {
  rageSavePending,
  rollsDeathSaves,
  resolveZeroHPUnconsciousAction,
  resolveDamageEndsConditionRemovals,
  ZERO_HP_UNCONSCIOUS_TYPE,
} from "./hpConditionRulesCore.js";
import {
  buildEffectsMutationPlan,
  roundAnchoredDelta,
  expiresAtBoundary,
  EFFECTS_MUTATION_CONDITION_VERSION,
} from "./effectsMutationCore.js";
import {
  SPELL_STATIC_ZONE_META_KEY,
  SPELL_ZONE_HOVER_META_KEY,
  SPELL_ZONE_MOVEMENT_CONTROL_FIELD,
  spellZoneHoverElevation,
  spellZoneHoverMaxSquares,
  translatedZoneArea,
} from "./spellStaticZoneCore.js";
import {
  isSpellChildZoneMetadata,
  validateChildZoneContainment,
} from "./spellChildZoneCore.js";
import { getSpellAreaRuleById } from "./spellAreaRules.js";
import { STORM } from "./runeKnight.js";
import { LAST_STAND } from "./classProgression.js";
import { BEYOND, beyondDeath } from "./zealot.js";
import { DEATH_SAVES_FIELD, deathDeferred, deathSaveConditionOperation, planDeathSaveHpChange } from "./deathSaveCore.js";
import { askFortitude, fortitudeResult } from "./druidFortitude.js";
import { fungalZombie } from "./druidOptions.js";
import { planDeathWard, planWardingBondDamage, priorWardBalances, wardingBondEnd } from "./reactionHpCore.js";
import {
  quickHPStateOf,
  quickHPTempHpChangeMode,
  quickHPTempHpPatchField,
  quickHPTempHpSourceAfter,
  quickHPTempHpSourcePatchField,
  quickHPWriteWithinMax,
} from "./quickHpCore.js";
import { spellAreaOriginWithinRange } from "./spellAreaPlacementCore.js";
import { planSpellZoneMovement } from "./spellZoneMovementCore.js";
import {
  SPELL_BOARD_TOKEN_META_KEY,
  getSpellBoardTokenRule,
  planSpellBoardTokenStateUpdate,
  spellBoardTokenItemsEndedByPlan,
} from "./spellBoardTokenCore.js";
import { SPELL_AURA_META_KEY } from "./spellAuraCore.js";
import { CLASS_FEATURE_AURA_META_KEY } from "./classFeatureAuraCore.js";
import { CUSTOM_AURA_META_KEY } from "./customAuraCore.js";
import { consumeSpellZoneTrigger, normalizeSpellZoneTriggerRuntime } from "./spellZoneTriggerCore.js";
import {
  createEffectsMutationCoordinator,
  EFFECTS_MUTATION_STATUS,
  mutationResultError,
} from "./effectsMutationCoordinator.js";
import { createEffectsMutationBackgroundBroker } from "./effectsMutationBroker.js";
import {
  buildHistoryUndoPlan,
  historyUndoItemMatches,
  historyUndoPlanConflicts,
  historyUndoSame,
} from "./historyUndoCore.js";
import {
  currentSceneEpoch,
  invalidateSceneEpoch,
  isCurrentSceneEpoch,
  markSceneEpochReady,
} from "./sceneEpoch.js";
import { emitMatchedVisualEndsFromMutation } from "./embersMatchedVisualRenderer.js";
import { initiativeTurnKeyAtOrdinal } from "./turnBoundaryCore.js";
import { suppressElevationHistory, suppressMovementHistory } from "./history.js";
import { carriageEjectionRequests, expandCarriageConditionAdd } from "./zoneCarriageCore.js";
import { planZoneEjections, ZONE_EJECTION_MAX_SQUARES } from "./zoneEjectionCore.js";
import { compactBackgroundReminderTransportResult } from "./effectsReminderTransportCore.js";
import { perfJsonBytes, perfNow, perfProbeEnabled, perfRecord, perfSetContext, perfSince } from "./perfProbe.js";
import {
  buildEffectsMutationCommandMessages,
  buildEffectsMutationResultMessages,
  createEffectsMutationCommandAssembler,
  createEffectsMutationResultAssembler,
  effectsMutationTransportJsonBytes,
  sendChunkedTransportMessages,
} from "./effectsMutationTransportCore.js";
import {
  elevationInputToCanonical,
  gridScaleParts,
  normalizeElevation,
} from "./distance3dCore.js";
import { planZoneLandings, zoneFallConditionOperation } from "./zoneLandingCore.js";
import { maxHpConditionOptionsAsLabel, planMaxHpChange } from "./maxHpModifierCore.js";
import {
  TRANSFORMATION_REVERTED_FLAG,
  isTransformationFormPill,
  lockedTemporaryHpPill,
  transformationTemporaryHpOf,
  planTransformationEnd,
  planTransformationRevert,
  planTransformationStart,
  transformationConditionOptionsAsLabel,
  transformationFormHpOf,
  transformationStashOf,
  transformationStashWithMaxHp,
  withTransformationStash,
} from "./transformationHpCore.js";
import {
  ELEVATION_FIELD,
  readElevation,
} from "./distance3d.js";

const META_KEY = `${ID}/meta`;
const SPELLS_META_KEY = `${ID}/spells`;
const CONC_META_KEY = `${ID}/concentration`;
const HISTORY_CONTROL_CHANNEL = `${ID}/history-control`;
const HISTORY_CONTROL_ACK_CHANNEL = `${ID}/history-control-ack`;
const HISTORY_UNDO_SUPPRESSION_ACK_MS = 1500;
const HISTORY_UNDO_SUPPRESSION_MS = 5000;
const activeTeleportAnimations = new Map();
// The local scheduler knows the exact time of a carried move. Report it
// with this commit only. Never persist timestamps in the map or in Undo.
const scheduledMoveTimes = new WeakMap();
const TELEPORT_PACE = Object.freeze({ hide: 1000, move: 1500, show: 3000 });
// since: when the clips set out (this browser's clock), so that the time the command took does not push the token behind them.
const teleportPace = (pace) => {
  const since = Number.isFinite(pace?.since) ? { since: pace.since } : {};
  if ([pace?.hide, pace?.move, pace?.show].every((ms, index, all) => Number.isFinite(ms) && ms > (all[index - 1] ?? 0)))
    return { hide: pace.hide, move: pace.move, show: pace.show, ...since };
  // move alone: a token carried there (the Gathered Swarm's), never out of sight.
  return Number.isFinite(pace?.move) && pace.move > 0 && pace.hide === undefined && pace.show === undefined ? { move: pace.move, ...since } : null;
};
// What is left of it now: each moment still after the one before. Past a second it is not the command that took long but
// another computer's clock: the pace as it was.
const PACE_LATE_MS = 1000;
const remainingPace = ({ hide, move, show, since }) => {
  const passed = since === undefined ? 0 : Date.now() - since;
  const late = passed > 0 && passed <= PACE_LATE_MS ? passed : 0;
  const left = { move: Math.max(hide === undefined ? 0 : 40, move - late) };
  return hide === undefined ? left : { hide: Math.min(Math.max(0, hide - late), left.move - 40), move: left.move, show: Math.max(left.move + 40, show - late) };
};

function activeTeleportAnimation(targetId) {
  return activeTeleportAnimations.get(String(targetId || "").trim()) || null;
}

function teleportAnimationIsActive(targetId, operationId) {
  const active = activeTeleportAnimation(targetId);
  return !!active && active.operationId === operationId;
}

// Whether it may have left the token out of sight.
function cancelActiveTeleportAnimation(targetId) {
  const normalizedTargetId = String(targetId || "").trim();
  const active = activeTeleportAnimations.get(normalizedTargetId);
  if (!active) return false;
  for (const timer of active.timers || []) clearTimeout(timer);
  activeTeleportAnimations.delete(normalizedTargetId);
  return active.carried !== true;
}

function clearActiveTeleportAnimations() {
  for (const targetId of [...activeTeleportAnimations.keys()]) {
    cancelActiveTeleportAnimation(targetId);
  }
}

const clone = (value) => {
  if (value === undefined) return undefined;
  if (typeof globalThis.structuredClone === "function") return globalThis.structuredClone(value);
  return JSON.parse(JSON.stringify(value));
};

const UNDO_TRANSPORT_MARKER_FIELDS = Object.freeze([
  "hp",
  "hpMax",
  "conditions",
  "initiativeCard",
]);

const UNDO_TRANSPORT_VISUAL_FIELDS = Object.freeze([
  "spells",
  "concentrations",
]);

const UNDO_TRANSPORT_SPELL_FIELDS = Object.freeze([
  "instanceId",
  "spellId",
  "casterId",
]);

const UNDO_TRANSPORT_CONCENTRATION_FIELDS = Object.freeze([
  "instanceId",
  "spellId",
  "targets",
  "pendingTermination",
]);

const UNDO_TRANSPORT_FEATURE_FIELDS = Object.freeze([
  "instanceId",
  "featureId",
  "targetIds",
]);

function hasOwnUndoTransportField(value, field) {
  return Object.prototype.hasOwnProperty.call(value || {}, field);
}

function compactUndoSpell(value) {
  if (!value || typeof value !== "object") return value;
  const output = {};
  for (const field of UNDO_TRANSPORT_SPELL_FIELDS) {
    if (hasOwnUndoTransportField(value, field)) output[field] = clone(value[field]);
  }
  return output;
}

function compactUndoConcentrations(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([key, entry]) => {
    if (!entry || typeof entry !== "object") return [key, entry];
    const compact = {};
    for (const field of UNDO_TRANSPORT_CONCENTRATION_FIELDS) {
      if (hasOwnUndoTransportField(entry, field)) compact[field] = clone(entry[field]);
    }
    return [key, compact];
  }));
}

function compactUndoFeatureState(value) {
  const source = value && typeof value === "object" ? value : {};
  const instances = Array.isArray(source.instances)
    ? source.instances.map((instance) => {
      if (!instance || typeof instance !== "object") return instance;
      const compact = {};
      for (const field of UNDO_TRANSPORT_FEATURE_FIELDS) {
        if (hasOwnUndoTransportField(instance, field)) compact[field] = clone(instance[field]);
      }
      return compact;
    })
    : [];
  return { instances };
}

function compactUndoFeatureSnapshot(value) {
  if (value && typeof value === "object" && hasOwnUndoTransportField(value, "present")) {
    return value.present === true
      ? { present: true, value: compactUndoFeatureState(value.value) }
      : { present: false };
  }
  return compactUndoFeatureState(value);
}

function compactUndoChangePart(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const output = {};
  for (const field of UNDO_TRANSPORT_MARKER_FIELDS) {
    if (hasOwnUndoTransportField(value, field)) output[field] = null;
  }
  for (const field of UNDO_TRANSPORT_VISUAL_FIELDS) {
    if (!hasOwnUndoTransportField(value, field)) continue;
    output[field] = field === "spells"
      ? (Array.isArray(value[field]) ? value[field].map(compactUndoSpell) : [])
      : compactUndoConcentrations(value[field]);
  }
  return Object.keys(output).length ? output : undefined;
}

function compactUndoMetadataPart(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const output = {};
  for (const field of UNDO_TRANSPORT_MARKER_FIELDS) {
    if (hasOwnUndoTransportField(value, field)) output[field] = null;
  }
  if (hasOwnUndoTransportField(value, CLASS_FEATURE_STATE_FIELD)) {
    output[CLASS_FEATURE_STATE_FIELD] = compactUndoFeatureSnapshot(value[CLASS_FEATURE_STATE_FIELD]);
  }
  return Object.keys(output).length ? output : undefined;
}

function compactUndoChange(change) {
  if (!change || typeof change !== "object") return null;
  const output = { id: change.id };
  const before = compactUndoChangePart(change.before);
  const after = compactUndoChangePart(change.after);
  const beforeMetadata = compactUndoMetadataPart(change.beforeMetadata);
  const afterMetadata = compactUndoMetadataPart(change.afterMetadata);
  if (before) output.before = before;
  if (after) output.after = after;
  if (beforeMetadata) output.beforeMetadata = beforeMetadata;
  if (afterMetadata) output.afterMetadata = afterMetadata;
  return output;
}

function compactUndoCommitResult(value) {
  if (!value || typeof value !== "object") return value;
  const output = {};
  for (const field of ["status", "committed", "reason", "failure", "recovery", "postCommitErrors"]) {
    if (hasOwnUndoTransportField(value, field)) output[field] = clone(value[field]);
  }
  return output;
}

function compactUndoPlan(plan, changedIds = []) {
  return {
    historyUndo: plan.historyUndo === true,
    changes: (Array.isArray(plan.changes) ? plan.changes : [])
      .map(compactUndoChange)
      .filter(Boolean),
    changedIds: clone(Array.isArray(plan.changedIds) ? plan.changedIds : changedIds),
    ...(plan.metadataKey ? { metadataKey: String(plan.metadataKey) } : {}),
    ...(plan.effectKeys && typeof plan.effectKeys === "object"
      ? { effectKeys: clone(plan.effectKeys) }
      : {}),
  };
}

// Keep Undo transport compaction local to the already-loaded coordinator module.
// This avoids adding a new startup dependency to background.html while preserving
// the compact cross-frame payload used after an Undo commit.
function compactBackgroundUndoTransportResult(result) {
  if (!result || typeof result !== "object" || !result.plan || typeof result.plan !== "object") {
    return result;
  }
  const plan = result.plan;
  const changedIds = Array.isArray(result.changedIds)
    ? result.changedIds
    : plan.changedIds || [];
  const compact = {
    status: result.status,
    commandId: result.commandId,
    correlationId: result.correlationId,
    sceneEpoch: result.sceneEpoch,
    sceneIdentity: result.sceneIdentity,
    kind: result.kind,
    committed: result.committed === true,
    changedIds: clone(changedIds),
    plan: compactUndoPlan(plan, changedIds),
    ...(hasOwnUndoTransportField(result, "commitResult")
      ? { commitResult: compactUndoCommitResult(result.commitResult) }
      : {}),
  };
  for (const field of [
    "reason",
    "error",
    "conflicts",
    "recovery",
    "postCommitErrors",
    "historyError",
    "historyPending",
    "historyRecovered",
    "historySkipped",
  ]) {
    if (hasOwnUndoTransportField(result, field)) compact[field] = clone(result[field]);
  }
  return compact;
}

// An initiative-card caller only needs the committed outcome and whether the
// exhaustion condition changed.  Returning the full metadata patch echoes the
// whole character profile (including every Quick Action) back over broadcast,
// which can exceed the transport payload budget after the canonical commit.
function compactInitiativeCardChange(change) {
  if (!change || typeof change !== "object") return null;
  const fields = {};
  for (const [field, changed] of Object.entries(change.fields || {})) {
    if (changed === true) fields[field] = true;
  }
  return { id: String(change.id || ""), fields };
}

function compactBackgroundInitiativeCardTransportResult(result) {
  if (!result || typeof result !== "object" || !result.plan || typeof result.plan !== "object") {
    return result;
  }
  const plan = result.plan;
  const changedIds = Array.isArray(result.changedIds)
    ? result.changedIds
    : plan.changedIds || [];
  const compact = {
    status: result.status,
    commandId: result.commandId,
    correlationId: result.correlationId,
    sceneEpoch: result.sceneEpoch,
    sceneIdentity: result.sceneIdentity,
    kind: result.kind,
    committed: result.committed === true,
    changedIds: clone(changedIds),
    changes: (Array.isArray(result.changes) ? result.changes : plan.changes || [])
      .map(compactInitiativeCardChange)
      .filter(Boolean),
  };
  for (const field of [
    "reason",
    "error",
    "conflicts",
    "postCommitErrors",
    "historyError",
    "historyPending",
    "historyRecovered",
    "historySkipped",
  ]) {
    if (hasOwnUndoTransportField(result, field)) compact[field] = clone(result[field]);
  }
  return compact;
}

// Any other apply: the full result repeats the changes several times (the plan's keys spread at the top level, the
// commit result's History and changes, the History's own changes) and can reach hundreds of kB with characters full
// of effects, sent in 6 kB chunks one after the other. Only copies and fields no caller reads are dropped: the client
// spreads the plan back (compatibilityPlan), the states keep the id and name the History reads, and the full
// History entry stays while it is pending (the client keeps it until the owner appends it).
const COMPACT_CHANGES_TRANSPORT_KINDS = new Set(["monster-action", "pc-attack"]);

export function compactBackgroundApplyTransportResult(result) {
  if (!result || typeof result !== "object" || !result.plan || typeof result.plan !== "object") {
    return result;
  }
  const { plan } = result;
  const compact = { ...result };
  for (const key of Object.keys(plan)) {
    if (key !== "plan" && key !== "operations" && compact[key] === plan[key]) delete compact[key];
  }
  delete compact.states;
  const { metadataAssertions: _metadataAssertions, ...planRest } = plan;
  compact.plan = {
    ...planRest,
    states: (Array.isArray(plan.states) ? plan.states : []).map((state) => ({ id: state?.id, name: state?.name })),
  };
  if (result.commitResult && typeof result.commitResult === "object") {
    const { historyEntry: _commitHistoryEntry, changes: commitChanges, ...commitRest } = result.commitResult;
    compact.commitResult = {
      ...commitRest,
      // A recovery result carries the changes here; the plan already does.
      ...(!Array.isArray(plan.changes) && commitChanges ? { changes: commitChanges } : {}),
    };
  }
  // A pending History entry goes back for the client to retry, unless it is too large for the client's broadcast to
  // the owner: then only the background, which keeps its own copy, can deliver it (historyBackgroundOnly).
  const historyPendingHere = result.historyPending && result.historySkipped !== true;
  const historyBackgroundOnly = historyPendingHere
    && jsonUtf8Bytes(result.historyEntry || null) > CLIENT_HISTORY_RETRY_MAX_BYTES;
  const historyKept = historyPendingHere && !historyBackgroundOnly;
  if (historyBackgroundOnly) compact.historyBackgroundOnly = true;
  // HP bars use the final totals. A PC attack also needs the direction of
  // the committed change for its film, without sharing the original snapshot.
  if (!historyKept && COMPACT_CHANGES_TRANSPORT_KINDS.has(String(result.kind || "")) && Array.isArray(plan.changes)) {
    compact.plan.changes = plan.changes.map((change) => ({
      id: change?.id,
      ...(change?.name ? { name: change.name } : {}),
      fields: Object.fromEntries(Object.entries(change?.fields || {}).filter(([, touched]) => touched)),
      metadataFields: Object.fromEntries(Object.entries(change?.metadataFields || {}).filter(([, touched]) => touched)),
      ...(result.kind === "pc-attack" ? attackVisualResult(change) : {}),
      afterMetadata: Object.fromEntries(["hp", "hpMax", "tempHp"]
        .filter((field) => change?.afterMetadata?.[field])
        .map((field) => [field, clone(change.afterMetadata[field])])),
    }));
  }
  const entry = result.historyEntry;
  if (entry && typeof entry === "object" && !historyKept) {
    compact.historyEntry = {
      id: entry.id,
      ...(entry.kind ? { kind: entry.kind } : {}),
      ...(entry.label ? { label: entry.label } : {}),
      ...(entry.effectsMutation?.sceneIdentity ? { effectsMutation: { sceneIdentity: entry.effectsMutation.sceneIdentity } } : {}),
    };
  }
  return compact;
}

function jsonUtf8Bytes(value) {
  let serialized = "";
  try {
    serialized = JSON.stringify(value) || "";
  } catch {
    return 0;
  }
  if (typeof globalThis.TextEncoder === "function") {
    return new globalThis.TextEncoder().encode(serialized).length;
  }
  try {
    return encodeURIComponent(serialized).replace(/%[0-9A-F]{2}|./gu, "x").length;
  } catch {
    return serialized.length;
  }
}

function backgroundResultDiagnostics({ requestId, kind, command, result }) {
  return {
    requestId,
    kind,
    "command.kind": command?.kind || null,
    commandId: command?.commandId || result?.commandId || null,
    status: result?.status || null,
    totalJsonBytes: jsonUtf8Bytes({ requestId, result }),
    planBytes: jsonUtf8Bytes(result?.plan),
    planStatesBytes: jsonUtf8Bytes(result?.plan?.states),
    historyEntryBytes: jsonUtf8Bytes(result?.historyEntry),
    commitResultBytes: jsonUtf8Bytes(result?.commitResult),
    changesBytes: jsonUtf8Bytes(result?.plan?.changes ?? result?.changes),
  };
}

// Owlbear refuses broadcasts sent too fast ("Too many requests"): a chunked answer waits and sends the same chunk
// again, within the caller's 8 s wait, instead of leaving the console to time out on a committed action.
const BACKGROUND_RESPONSE_RATE_LIMIT_DELAYS_MS = Object.freeze([250, 500, 1000, 2000]);

function isBroadcastRateLimitError(error) {
  const nested = error?.error && typeof error.error === "object" ? error.error : null;
  return /too many requests/iu.test(String(nested?.message || error?.message || ""));
}

async function sendBackgroundResponseMessage(channel, payload, delays = BACKGROUND_RESPONSE_RATE_LIMIT_DELAYS_MS) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await OBR.broadcast.sendMessage(channel, payload, { destination: "LOCAL" });
    } catch (error) {
      if (!isBroadcastRateLimitError(error) || attempt >= delays.length) throw error;
      if (perfProbeEnabled()) perfRecord("broadcast-rate-limited", { channel, attempt: attempt + 1 });
      await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
    }
  }
}

function backgroundResponseErrorDetails(error) {
  const nested = error?.error && typeof error.error === "object" ? error.error : null;
  return {
    errorName: String(error?.name || "Error"),
    errorMessage: String(error?.message || error || "Risposta coordinatore fallita."),
    nestedErrorCode: nested?.code ?? null,
    nestedErrorMessage: nested?.message ?? null,
  };
}

// The largest History entry a client page retries itself: the owner's broadcast must still fit 16 kB.
const CLIENT_HISTORY_RETRY_MAX_BYTES = 14 * 1024;

function isBackgroundRuntime(options = {}) {
  const pathname = String(globalThis.location?.pathname || "");
  return options.transport === "background"
    || backgroundServiceMounted
    || /background\.html$/iu.test(pathname);
}

function backgroundTransportAvailable() {
  return typeof OBR?.broadcast?.sendMessage === "function"
    && typeof OBR?.broadcast?.onMessage === "function";
}

function assertSerializableCommand(value) {
  const seen = new Set();
  const visit = (entry, path = "command") => {
    const type = typeof entry;
    if (["function", "symbol", "bigint"].includes(type)) {
      throw new TypeError(`${path}-must-be-json-safe`);
    }
    if (type === "undefined") return;
    if (type === "number" && !Number.isFinite(entry)) {
      throw new TypeError(`${path}-must-be-json-safe`);
    }
    if (!entry || type !== "object") return;
    if (seen.has(entry)) throw new TypeError(`${path}-must-not-be-cyclic`);
    seen.add(entry);
    if (Array.isArray(entry)) {
      entry.forEach((item, index) => visit(item, `${path}[${index}]`));
      seen.delete(entry);
      return;
    }
    const prototype = Object.getPrototypeOf(entry);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new TypeError(`${path}-must-be-a-plain-object`);
    }
    for (const [key, item] of Object.entries(entry)) visit(item, `${path}.${key}`);
    seen.delete(entry);
  };
  visit(value);
}

function jsonSafeClone(value) {
  return JSON.parse(JSON.stringify(value));
}

function backgroundResultError(commandId, message) {
  return {
    status: EFFECTS_MUTATION_STATUS.FAILED,
    commandId,
    correlationId: commandId,
    error: { name: "BackgroundTransportError", message },
    changedIds: [],
    changes: [],
  };
}

const BACKGROUND_TRANSPORT_MAX_ATTEMPTS = 2;

function isBackgroundTransportFailure(result) {
  return result?.status === EFFECTS_MUTATION_STATUS.FAILED
    && result?.error?.name === "BackgroundTransportError";
}

function mountBackgroundResultListener() {
  if (backgroundResultUnsubscribe || typeof OBR?.broadcast?.onMessage !== "function") return;
  backgroundResultUnsubscribe = OBR.broadcast.onMessage(
    EFFECTS_MUTATION_RESULT_CHANNEL,
    (event) => {
      const data = event?.data;
      const request = backgroundPendingRequests.get(data?.requestId);
      if (!request) return;
      const assembled = backgroundResultAssembler.push(data);
      if (!assembled.complete) return;
      backgroundPendingRequests.delete(data.requestId);
      backgroundResultAssembler.clear(data.requestId);
      clearTimeout(request.timer);
      request.resolve(
        assembled.result || backgroundResultError(
          request.commandId,
          assembled.error || "Risposta coordinatore mancante.",
        ),
      );
    },
  );
}

function requestBackgroundMutation(
  kind,
  payload,
  commandId,
  {
    timeoutMs = BACKGROUND_TRANSPORT_TIMEOUT_MS,
    maxAttempts = BACKGROUND_TRANSPORT_MAX_ATTEMPTS,
  } = {},
) {
  mountBackgroundResultListener();
  const attemptsLimit = Math.max(1, Math.min(
    BACKGROUND_TRANSPORT_MAX_ATTEMPTS,
    Math.floor(Number(maxAttempts) || BACKGROUND_TRANSPORT_MAX_ATTEMPTS),
  ));
  const requestAttempt = () => {
    const requestId = createId("effects-transport");
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        backgroundPendingRequests.delete(requestId);
        backgroundResultAssembler.clear(requestId);
        resolve(backgroundResultError(
          commandId,
          "Timeout del coordinatore effetti in background.",
        ));
      }, Math.max(100, Number(timeoutMs) || BACKGROUND_TRANSPORT_TIMEOUT_MS));
      backgroundPendingRequests.set(requestId, { resolve, timer, commandId });
      // An Undo of several History entries (7–15 kB each) does not fit one broadcast: it travels in chunks.
      void Promise.resolve().then(() => sendChunkedTransportMessages(
        (message) => OBR.broadcast.sendMessage(EFFECTS_MUTATION_COMMAND_CHANNEL, message, { destination: "LOCAL" }),
        buildEffectsMutationCommandMessages(requestId, { kind, ...payload }),
      )).catch((error) => {
        const request = backgroundPendingRequests.get(requestId);
        if (!request) return;
        backgroundPendingRequests.delete(requestId);
        backgroundResultAssembler.clear(requestId);
        clearTimeout(request.timer);
        request.resolve(backgroundResultError(
          commandId,
          String(error?.message || error || "Invio al coordinatore fallito."),
        ));
      });
    });
  };

  return (async () => {
    for (let attempt = 1; attempt <= attemptsLimit; attempt += 1) {
      const probeStartedAt = perfProbeEnabled() ? perfNow() : 0;
      const result = await requestAttempt();
      if (perfProbeEnabled()) {
        perfRecord("effects-transport", {
          kind,
          commandKind: payload?.command?.kind || null,
          attempt,
          status: result?.status || null,
          durationMs: perfSince(probeStartedAt),
          ...(isBackgroundTransportFailure(result) ? { error: String(result?.error?.message || "") } : {}),
        });
      }
      if (!isBackgroundTransportFailure(result) || attempt >= attemptsLimit) {
        return result;
      }
      console.debug("[effects-transport] retry", {
        kind,
        commandId,
        attempt,
        nextAttempt: attempt + 1,
      });
    }
    return backgroundResultError(commandId, "Transport effetti esaurito.");
  })();
}

async function requestBackgroundSceneIdentity(commandId) {
  const result = await requestBackgroundMutation("context", {}, commandId);
  if (result?.status !== EFFECTS_MUTATION_STATUS.APPLIED || !result.sceneIdentity) {
    throw mutationResultError(result);
  }
  return result.sceneIdentity;
}

// Clients use the existing background context handshake before a scene
// mutation. The returned identity is opaque and must not be compared with a
// numeric epoch from another iframe.
export async function getEffectsMutationSceneContext({
  commandId = "",
  sceneIdentity = null,
} = {}) {
  const resolvedCommandId = String(commandId || "").trim() || createId("effects-context");
  if (isBackgroundRuntime()) {
    return {
      commandId: resolvedCommandId,
      sceneIdentity: sceneIdentity || backgroundSceneIdentity,
    };
  }
  if (sceneIdentity) {
    return { commandId: resolvedCommandId, sceneIdentity: String(sceneIdentity) };
  }
  return {
    commandId: resolvedCommandId,
    sceneIdentity: await requestBackgroundSceneIdentity(resolvedCommandId),
  };
}

const uniqueIds = (values = []) => Array.from(new Set(
  (Array.isArray(values) ? values : []).map((value) => String(value || "").trim()).filter(Boolean)
));

function staticZoneCarriedItemIdentity(item) {
  return {
    type: String(item?.type || ""),
    layer: String(item?.layer || ""),
    topLevel: !item?.attachedTo,
  };
}

function staticZoneCarriedItemMatches(item, expected = {}) {
  if (!item) return false;
  if (
    Object.prototype.hasOwnProperty.call(expected, "type")
    && String(item.type || "") !== String(expected.type || "")
  ) return false;
  if (
    Object.prototype.hasOwnProperty.call(expected, "layer")
    && String(item.layer || "") !== String(expected.layer || "")
  ) return false;
  if (
    Object.prototype.hasOwnProperty.call(expected, "topLevel")
    && (!item.attachedTo) !== (expected.topLevel === true)
  ) return false;
  return true;
}

export function staticZoneCarriedItemIds(items = [], {
  instanceId = "",
  effectIds = [],
} = {}) {
  const parentEffectId = String(instanceId || "").trim();
  const carriedEffectIds = new Set(uniqueIds(effectIds));
  if (!parentEffectId || !carriedEffectIds.size) return [];

  return uniqueIds(
    (Array.isArray(items) ? items : [])
      .filter((item) => (
        item?.layer === "CHARACTER"
        && !item?.attachedTo
        && !!item?.metadata?.[META_KEY]
      ))
      .filter((item) => getConditionInstances(
        item.metadata[META_KEY]?.conditions || {},
      ).some((condition) => (
        condition?.active !== false
        && String(condition?.parentEffectId || "").trim() === parentEffectId
        && carriedEffectIds.has(String(condition?.effectId || "").trim())
      )))
      .map((item) => item?.id),
  );
}

function createId(prefix) {
  try {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  } catch {}
  return `${prefix}:${Date.now().toString(36)}:${Math.random().toString(36).slice(2)}`;
}

function normalizedSceneItem(item) {
  const meta = item?.metadata?.[META_KEY] || {};
  const conditions = getConditionInstances(meta.conditions || {}).map((instance) => {
    const next = clone(instance);
    delete next.legacy;
    return next;
  });
  return {
    id: item?.id,
    name: item?.name,
    spells: Array.isArray(meta[SPELLS_META_KEY]) ? meta[SPELLS_META_KEY] : [],
    concentrations: meta[CONC_META_KEY] && typeof meta[CONC_META_KEY] === "object"
      ? meta[CONC_META_KEY]
      : {},
    conditions,
    // The species' and class features' condition immunities (a yuan-ti, a monk of 10th level: never poisoned): read only, by
    // the immunity check.
    ...(hasPurity(meta.initiativeCard) ? {purity:true} : {}),
    ...(wardSource(meta) ? {wardSource:true,wardSourceType:revisedCreatureType(item)} : {}),
    ...(hasNatureWard(meta.initiativeCard) ? {natureWard:true} : {}),
    ...(diseaseImmune(meta.initiativeCard) ? {diseaseImmune:true} : {}),
    ...(creatureConditionImmunities(meta.initiativeCard).length
      ? { conditionImmunities: creatureConditionImmunities(meta.initiativeCard) } : {}),
  };
}

function prepareOperation(operation) {
  const next = clone(operation || {});
  next.operationId ||= createId("effect-operation");
  next.createdAt ||= Date.now();
  const targetIds = uniqueIds(next.targetIds);
  next.targetIds = targetIds;

  if (["condition:add", "condition:add-custom", "condition:toggle", "condition:set-instances"].includes(next.type)) {
    next.instanceIds = { ...(next.instanceIds || {}) };
    next.consequenceInstanceIds = { ...(next.consequenceInstanceIds || {}) };
    const consequenceTargetIds = uniqueIds([
      ...targetIds,
      ...Object.keys(next.instancesByTarget || {}),
    ]);
    for (const targetId of consequenceTargetIds) {
      if (next.type !== "condition:set-instances") {
        next.instanceIds[targetId] ||= createId("condition");
      }
      next.consequenceInstanceIds[targetId] = {
        ...(next.consequenceInstanceIds[targetId] || {}),
        prono: next.consequenceInstanceIds[targetId]?.prono || createId("condition-auto"),
      };
    }
  }

  if (next.type === "spell:upsert") {
    next.entryIds = { ...(next.entryIds || {}) };
    for (const targetId of targetIds) {
      next.entryIds[targetId] ||= createId("spell-entry");
    }
  }
  return next;
}

function metadataFieldSnapshot(meta, field) {
  const present = Object.prototype.hasOwnProperty.call(meta || {}, field);
  if (!present) return { present: false };
  const value = meta[field];
  // This reader also validates live SDK draft metadata during reminder consume.
  return { present: true, value: clone(isDraft(value) ? current(value) : value) };
}

// A critical hit among the damage intents of an HP write: two death save failures at 0 HP.
function hpWriteCritical(update) {
  const intents = update?.hpIntents?.length ? update.hpIntents : [update?.hpIntent].filter(Boolean);
  return intents.some((intent) => intent?.mode === "damage" && intent?.critical === true);
}

// The same write without its instant death (Death Ward negated it).
function withoutInstantDeath(update) {
  const strip = (intent) => (intent?.instantDeath === true ? { ...intent, instantDeath: false, deathDetail: undefined } : intent);
  return { ...update, ...(update.hpIntent ? { hpIntent: strip(update.hpIntent) } : {}),
    ...(Array.isArray(update.hpIntents) ? { hpIntents: update.hpIntents.map(strip) } : {}) };
}

// An instant death declared by the HP write (hpBranchSpellRules.js): the creature dies, whatever its HP.
function hpWriteInstantDeath(update) {
  const intents = update?.hpIntents?.length ? update.hpIntents : [update?.hpIntent].filter(Boolean);
  return intents.find((intent) => intent?.instantDeath === true) || null;
}

// CAP-TEMP: the temporary hit points an HP write leaves (quickHpCore.js): its own or, without one, the creature's
// field (its hp within hpMax overwrites the old encoding's part above).
function hpWriteTempHp(update, meta) {
  return update?.tempHp !== undefined && update?.tempHp !== null && Number.isFinite(Number(update.tempHp))
    ? Math.max(0, Math.floor(Number(update.tempHp)))
    : Math.max(0, Math.floor(Number(meta?.tempHp) || 0));
}

// The combat log's record of the temporary hit points a write changes (quickHPTempHpChangeMode), or null.
function hpWriteTempHpRecord(itemId, meta, update, tempHp) {
  const before = quickHPStateOf(meta || {}).tempHp;
  const mode = quickHPTempHpChangeMode({ before, after: tempHp,
    damage: hpWriteDeclaredDamage(update) > 0 || update?.tempHpCause === "damage",
    instantDeath: !!hpWriteInstantDeath(update) && !(hpWriteDeclaredDamage(update) > 0) });
  return mode ? { id: itemId, before, after: tempHp, mode } : null;
}

// CAP-TEMP, lotto T3a: the pill that ends when the temporary hit points it gave are gone (Armor of Agathys), as a
// removal, after a write that leaves none of them.
function tempHpSourcePillEnding(item, meta, beforeTemp, afterTemp, nextSource) {
  const source = String(meta?.tempHpSource || "").trim();
  const replaced = afterTemp > 0 && nextSource != null && nextSource !== source;
  if (!source || (afterTemp > 0 && !replaced) || !(beforeTemp > 0)) return null;
  const pill = getConditionInstances(meta?.conditions || {})
    .find((instance) => instance?.active !== false && String(instance?.id || "") === source
      && instance?.mechanics?.endsWhenTempHpGone === true
      && (!replaced || instance.mechanics.endsWhenTempHpReplaced === true));
  return pill ? { type: "condition:remove-instances", removals: [{ itemId: item.id, instanceId: pill.id }] } : null;
}

// The conditions of a plan's change, on one side, by id (active ones only).
function activeConditionIds(conditions) {
  const list = Array.isArray(conditions) ? conditions : getConditionInstances(conditions || {});
  return new Set(list.filter((instance) => instance && instance.active !== false).map((instance) => String(instance.id || "")));
}

function hpWriteDeclaredDamage(update) {
  const intents = update?.hpIntents?.length ? update.hpIntents : [update?.hpIntent].filter(Boolean);
  return intents.filter((intent) => intent?.mode === "damage")
    .reduce((sum, intent) => sum + Math.max(0, Math.floor(Number(intent.amount) || 0)), 0);
}

// A rest (lot U6' of the system UX audit, "Riposo del gruppo"): HP back up and, on a long rest, the temporary hit points
// gone. Losing them that way is no damage: no Warding Bond on the caster, no condition that ends on damage, no death save.
function hpWriteIsRest(update) {
  const intents = update?.hpIntents?.length ? update.hpIntents : [update?.hpIntent].filter(Boolean);
  return intents.some((intent) => intent?.mode === "rest");
}

// The damage of an HP write: its damage intents, or the HP and temporary hit points it takes away when it has none.
function hpWriteDamage(update, meta) {
  if (hpWriteIsRest(update)) return 0;
  const before = quickHPStateOf(meta || {});
  const after = Math.floor(Number(update?.hp) || 0) + hpWriteTempHp(update, meta);
  return hpWriteDeclaredDamage(update) || Math.max(0, before.hp + before.tempHp - after);
}

// The part of that damage that reaches the HP, past the temporary hit points (death saves, Death Ward): a creature at
// 0 HP whose temporary hit points take the hit fails no death save.
function hpWriteDamageToHp(update, meta) {
  if (hpWriteIsRest(update)) return 0;
  const before = quickHPStateOf(meta || {});
  const declared = hpWriteDeclaredDamage(update);
  if (!declared) return Math.max(0, before.hp - Math.floor(Number(update?.hp) || 0));
  return Math.max(0, declared - Math.max(0, before.tempHp - hpWriteTempHp(update, meta)));
}

// Death saves (deathSaveCore.js) in the same command as the HP write: back above 0 HP the tally goes
// back to zero and Stabile ends; down to 0 HP with damage left over equal to the HP maximum, Morto;
// damage while already at 0 HP (a declared damage intent) adds one failure, two on a critical hit.
function planDeathSaveHpWrite(item, update, hpOperations, instantDeathIds) {
  const meta = item?.metadata?.[META_KEY] || {};
  const consequence = planDeathSaveHpChange({
    meta,
    instances: getConditionInstances(meta.conditions || {}),
    hpAfter: update.hp,
    hpMax: update.hpMax,
    damage: hpWriteDamageToHp(update, meta),
    critical: hpWriteCritical(update),
    instantDeath: !!hpWriteInstantDeath(update),
    deathDetail: hpWriteInstantDeath(update)?.deathDetail || "",
  });
  if (!consequence) return {};
  if (consequence.removeInstanceIds.length) {
    hpOperations.push({
      type: "condition:remove-instances",
      removals: consequence.removeInstanceIds.map((instanceId) => ({ itemId: item.id, instanceId })),
    });
  }
  if (consequence.addCondition) {
    hpOperations.push(deathSaveConditionOperation(item.id, consequence.addCondition, consequence.deathDetail || ""));
  }
  if (consequence.instantDeath) instantDeathIds.add(item.id);
  return consequence.deathSaves
    ? { [DEATH_SAVES_FIELD]: { ...consequence.deathSaves, expected: metadataFieldSnapshot(meta, DEATH_SAVES_FIELD) } }
    : {};
}

// CAP-REACTION, lotto 2: Warding Bond's damage on the caster joins the HP writes of this command (reactionHpCore.js),
// before they are planned, so its death saves, its Death Ward and its History come with them. A caster already written
// by the command takes it on top of its own write. Returns the operations and the bonds that end.
function withWardingBondWrites(operations, itemsById) {
  const writes = [];
  const hpById = new Map();
  const tempHpById = new Map();
  for (const operation of operations) {
    if (operation?.type !== "hp:set" || operation.bondResolved) continue;
    for (const update of operation.updates || []) {
      const item = itemsById.get(update.itemId);
      if (!item || !Number.isFinite(update.hp)) continue;
      const meta = item.metadata?.[META_KEY] || {};
      hpById.set(update.itemId, update.hp);
      tempHpById.set(update.itemId, hpWriteTempHp(update, meta));
      if (update.sharedHpMirror === true || spellBoardTokenHpTarget(item)) continue;
      const damage = hpWriteDamage(update, meta);
      if (damage > 0) {
        writes.push({ itemId: update.itemId, damage });
      }
    }
  }
  if (!writes.length) return {operations,records:[]};
  const prior=priorWardBalances(operations,itemsById);
  const wards=new Map(prior);
  const bond = planWardingBondDamage({ writes, itemsById, hpById, tempHpById, wards });
  if (!bond.writes.length) return { operations, records: [] };
  const pending = new Map(bond.writes.filter(write=>write.damage>0).map((write) => [write.itemId, write]));
  const next = operations.map((operation) => {
    const direct=prior.get(operation?.sourceId);
    if (direct && direct.operation===operation && wards.get(operation.sourceId)!==direct) {
      return {...operation,adjustment:{...operation.adjustment,current:wards.get(operation.sourceId).after}};
    }
    if (operation?.type !== "hp:set") return operation;
    return { ...operation, updates: (operation.updates || []).map((update) => {
      const write = pending.get(update.itemId);
      if (!write) return update;
      pending.delete(update.itemId);
      const meta = itemsById.get(update.itemId)?.metadata?.[META_KEY] || {};
      const intents = update.hpIntents?.length ? update.hpIntents : [update.hpIntent].filter(Boolean);
      const declared = intents.some((intent) => intent?.mode === "damage");
      const { hpIntent: _ownIntent, ...rest } = update;
      return { ...rest, hp: write.hp, tempHp: write.tempHp, hpIntents: [
        ...(declared ? intents : [...intents, { mode: "damage", amount: hpWriteDamage(update, meta), eventId: "own-damage" }]),
        { mode: "damage", amount: write.damage, eventId: "warding-bond" },
      ] };
    }) };
  });
  for (const [id,entry] of wards) if (!prior.has(id)) next.push(entry.operation);
  const added = [...pending.values()].map((write) => {
    const meta = itemsById.get(write.itemId)?.metadata?.[META_KEY] || {};
    return { itemId: write.itemId, hp: write.hp, hpMax: write.hpMax, tempHp: write.tempHp,
      hpIntent: { mode: "damage", amount: write.damage, eventId: "warding-bond" },
      expectedHP: metadataFieldSnapshot(meta, "hp"), expectedHPMax: metadataFieldSnapshot(meta, "hpMax") };
  });
  return { operations: [...next, ...(added.length ? [{ type: "hp:set", updates: added }] : [])],
    records: bond.records };
}

// Trasformazioni, lotto W5b (docs/PIANO_TRASFORMAZIONI.md §5.3): a write that brings a form to 0 HP (its HP swapped, the
// pill holding the creature's own) brings the creature back with its own HP less the excess. The write becomes that one,
// with one damage intent for the excess and the temporary hit points it took (critical and death kept), and the creature
// is the one with its own HP for what follows: Death Ward, the death saves, the concentration at 0 (G34). null otherwise.
function transformationRevertedWrite(item, update, meta) {
  const death = hpWriteInstantDeath(update);
  // A fungal zombie dies on reversion. A ward on it must prevent that first.
  if (update.hp===0 && fungalZombie(meta) && planDeathWard({item,hpAfter:0,
    damage:hpWriteDamageToHp(update,meta),instantDeath:!!death})) return null;
  const revert = planTransformationRevert({ itemId: item.id, meta, hpAfter: update.hp,
    damageToHp: hpWriteDamageToHp(update, meta), instantDeath: !!death });
  if (!revert) return null;
  const intents = update.hpIntents?.length ? update.hpIntents : [update.hpIntent].filter(Boolean);
  const absorbed = Math.max(0, quickHPStateOf(meta).tempHp - hpWriteTempHp(update, meta));
  const { hpIntent: _ownIntent, ...rest } = update;
  const shapedMeta = { ...meta, hp: revert.stash.hp, hpMax: revert.stash.hpMax };
  return {
    revert,
    meta: shapedMeta,
    item: { ...item, metadata: { ...item.metadata, [META_KEY]: shapedMeta } },
    update: { ...rest, hp: revert.hp, hpMax: revert.hpMax, hpIntents: [
      ...intents.filter((intent) => intent?.mode !== "damage"),
      { mode: "damage", amount: revert.excess + absorbed, eventId: "transformation-excess",
        ...(hpWriteCritical(update) ? { critical: true } : {}),
        ...(death ? { instantDeath: true, ...(death.deathDetail ? { deathDetail: death.deathDetail } : {}) } : {}) },
    ] },
  };
}

// Trasformazioni, lotto W7e (decision of 16/11/2026): Mass Polymorph's temporary hit points, which no other source
// replaces. A write that would raise them keeps them as they are, and says why (the combat log and the writer's message).
// null when the write leaves them, or lowers them (damage, a rest, the GM taking them off).
function lockedTemporaryHpWrite(itemId, meta, tempHp) {
  if (tempHp === null || tempHp === undefined) return null;
  const pill = lockedTemporaryHpPill(meta);
  const before = quickHPStateOf(meta).tempHp;
  if (!pill || !(Number(tempHp) > before)) return null;
  const label = String(pill.displayLabel || pill.condition || "Forma").trim();
  return { tempHp: before, record: { id: String(itemId || ""), kind: "temp-hp-locked",
    text: `${label}: i PF temporanei della forma non si sostituiscono con altri` } };
}

// Lotto W7e: a creature that dies in its Mass Polymorph form is back to its own (the pill ends, and its temporary hit
// points with it, lotto T3a).
function temporaryFormPillRemovals(itemId, meta) {
  const removals = getConditionInstances(meta?.conditions || {})
    .filter((instance) => instance?.active !== false && transformationTemporaryHpOf(instance) !== null)
    .map((instance) => ({ itemId, instanceId: String(instance.id || "") }));
  return removals.length ? [{ type: "condition:remove-instances", removals }] : [];
}

// The form's pill ends with the return, marked: the planner of the pills that end (planCommandTransformationWrites) does
// not write the whole stash over the HP the return wrote.
function transformationRevertRemoval(itemId, revert) {
  return { type: "condition:remove-instances",
    removals: [{ itemId, instanceId: revert.instanceId, [TRANSFORMATION_REVERTED_FLAG]: true }] };
}

// A spell's token with hit points (Mano arcana, an animated object) is an object, not a creature: no death saves and
// no Privo di sensi. Brought to 0 HP by an HP write it leaves the map as it is (its HP are not written, so the
// Undo puts it back with them), and Mano arcana's spell ends, as executeSpellBoardTokenStateUpdate does.
function spellBoardTokenHpTarget(item) {
  const metadata = item?.metadata?.[SPELL_BOARD_TOKEN_META_KEY];
  return item?.layer === "PROP" && metadata?.kind === "spell-board-token" ? metadata : null;
}

function planZeroHpSpellBoardToken(item, metadata, hpOperations, zeroHpBoardTokenIds) {
  zeroHpBoardTokenIds.add(item.id);
  const casterId = String(metadata?.casterId || "").trim();
  const instanceId = String(metadata?.instanceId || "").trim();
  if (String(metadata?.spellId || "").trim() !== "arcane-hand" || !casterId || !instanceId) return;
  hpOperations.push(
    { type: "concentration:break", casterIds: [casterId], reference: instanceId },
    { type: "spell:remove-instance", targetIds: [casterId], instanceId },
  );
}

// A creature brought to 0 HP loses its concentration (decision D4 of the bugfix pass): a character falls unconscious
// or dies, a monster dies. Privo di sensi breaks it too, but only for a character, and Morto never did.
function planZeroHpConcentrationBreak(item, beforeHP, afterHP, hpOperations) {
  const concentration = item?.metadata?.[META_KEY]?.[CONC_META_KEY];
  if (!(Number(beforeHP) > 0) || !(Number(afterHP) <= 0)) return;
  if (!concentration || typeof concentration !== "object" || !Object.keys(concentration).length) return;
  hpOperations.push({ type: "concentration:break", casterIds: [item.id] });
}

// Bug of 27/11: a Vine Blight killed while it held a character left it Grappled and Restrained. A creature brought to 0
// HP is incapacitated, a monster dies: the grapples it holds end, with the Restrained that lasts while they hold
// (conditionAutomationCore.js). A character's Privo di sensi did it already (condition:automate); a monster's death did not.
function planZeroHpGrappleRelease(item, beforeHP, afterHP, hpOperations, sceneItems) {
  if (!(Number(beforeHP) > 0) || !(Number(afterHP) <= 0)) return;
  const removals = incapacitationRemovals(sceneItems, [item?.id],
    (candidate) => getConditionInstances(candidate?.metadata?.[META_KEY]?.conditions || {}));
  for (const c of getConditionInstances(item?.metadata?.[META_KEY]?.conditions || {})) {
    if (astralForm(c.effectId) || c.effectId===STORM ||
        c.effectId === "buff:wild-magic-41-42:plant" || c.effectId === "wild-magic-41-42:incapacitated") {
      removals.push({itemId:item.id,instanceId:c.id});
    }
  }
  if (removals.length) hpOperations.push({ type: "condition:remove-instances", removals });
}

function sceneItemMetadataSnapshot(item, field) {
  return metadataFieldSnapshot(item?.metadata || {}, field);
}

function metadataSnapshotMatches(actual, expected) {
  if (!expected || typeof expected !== "object") return true;
  if (!!actual?.present !== !!expected.present) return false;
  return !actual.present || sameValue(actual.value, expected.value);
}

function applyMetadataPatchesToPlan(plan, sceneItems, metadataPatches = []) {
  const itemsById = new Map(sceneItems.map((item) => [item.id, item]));
  const changesById = new Map((plan.changes || []).map((change) => [change.id, change]));
  const conflicts = [];
  for (const patch of Array.isArray(metadataPatches) ? metadataPatches : []) {
    const id = String(patch?.id || "").trim();
    const item = itemsById.get(id);
    if (!id || !item) {
      conflicts.push({ itemId: id || null, reason: "missing-item" });
      continue;
    }
    const meta = item.metadata?.[META_KEY] || {};
    let change = changesById.get(id) || {
      id,
      fields: { spells: false, concentrations: false, conditions: false },
      before: {
        spells: clone(normalizedSceneItem(item).spells),
        concentrations: clone(normalizedSceneItem(item).concentrations),
        conditions: clone(normalizedSceneItem(item).conditions),
      },
      after: {
        spells: clone(normalizedSceneItem(item).spells),
        concentrations: clone(normalizedSceneItem(item).concentrations),
        conditions: clone(normalizedSceneItem(item).conditions),
      },
    };
    change.metadataFields ||= {};
    change.beforeMetadata ||= {};
    change.afterMetadata ||= {};
    for (const [field, descriptor] of Object.entries(patch?.fields || {})) {
      // An effect operation may rely on the exact list the caller read. Allow
      // its read guard through to the SDK check, never a direct list write.
      if (["conditions", SPELLS_META_KEY, CONC_META_KEY].includes(field) && descriptor?.mode!=="assert") {
        conflicts.push({ itemId: id, field, reason: "effects-field-requires-operation" });
        continue;
      }
      const actual = metadataFieldSnapshot(meta, field);
      if (!metadataSnapshotMatches(actual, descriptor?.expected)) {
        conflicts.push({ itemId: id, field, reason: "current-value-mismatch" });
        continue;
      }
      if (descriptor?.mode === "assert") {
        // A read precondition must survive preparation and be checked again in the
        // SDK commit callback. It is never a mutation or an Undo/History field.
        plan.metadataAssertions ||= [];
        plan.metadataAssertions.push({ id, field, expected: clone(actual) });
        continue;
      }
      const after = descriptor?.mode === "delete"
        ? { present: false }
        : { present: true, value: clone(descriptor?.value) };
      if (sameValue(actual, after)) {
        // An unchanged maximum is not written, but the combat log still shows it beside the HP ("30/45"): History
        // keeps it as context, never as a field to undo.
        if (field === "hpMax" && after.present) (change.historyContext ||= {}).hpMax = clone(after.value);
        continue;
      }
      change.metadataFields[field] = true;
      change.commitBeforeMetadata ||= {};
      change.commitBeforeMetadata[field] = actual;
      // Alcuni metadata tecnici accumulativi (es. reminderResolutions) possono
      // fornire snapshot History per-key distinti dal valore live. Il commit
      // continua a validare `expected` contro `actual` e scrive sempre `after`.
      change.beforeMetadata[field] = descriptor?.historyBefore
        && typeof descriptor.historyBefore === "object"
        ? clone(descriptor.historyBefore)
        : actual;
      change.afterMetadata[field] = after;
      if (descriptor?.historyAfter && typeof descriptor.historyAfter === "object") {
        change.historyAfterMetadata ||= {};
        change.historyAfterMetadata[field] = clone(descriptor.historyAfter);
      }
    }
    if (Object.keys(change.metadataFields).length) {
      changesById.set(id, change);
    }
  }
  if (conflicts.length) return { status: EFFECTS_MUTATION_STATUS.CONFLICT, conflicts };
  plan.changes = [...changesById.values()];
  plan.changedIds = plan.changes.map((change) => change.id);
  return plan;
}

// CAP-MAXHP (docs/PIANO_CAP_MAXHP.md): the creatures in a pool of shared hit points, the source and the linked ones.
function sharedHpMemberIds(sceneItems = []) {
  const ids = new Set();
  for (const item of sceneItems) {
    const source = String(item?.metadata?.[META_KEY]?.sharedHpSourceId || "").trim();
    if (!source) continue;
    ids.add(String(item.id || "").trim());
    ids.add(source);
  }
  return ids;
}

// Where the coordinator writes a bonus to the maximum: tracked hit points, not a pool's, not a spell's token.
function maxHpWritable(item, sharedIds) {
  const meta = item?.metadata?.[META_KEY] || {};
  return !!item && meta.hp !== undefined && meta.hp !== null && Number.isFinite(Number(meta.hp))
    && Number(meta.hpMax) > 0 && !spellBoardTokenHpTarget(item) && !sharedIds.has(item.id);
}

// Decision M9: a pill that changes the maximum keeps its bonus only where the coordinator writes it; elsewhere it arrives
// as a label, and its detail says why (maxHpConditionOptionsAsLabel).
function withMaxHpTargetsChecked(operations, sceneItems) {
  if (!operations.some((operation) => operation?.type === "condition:add" && operation.options?.mechanics?.maxHp)) {
    return operations;
  }
  const byId = new Map(sceneItems.map((item) => [item.id, item]));
  const sharedIds = sharedHpMemberIds(sceneItems);
  return operations.flatMap((operation) => {
    if (operation?.type !== "condition:add" || !operation.options?.mechanics?.maxHp) return [operation];
    const targetIds = uniqueIds(operation.targetIds);
    const kept = targetIds.filter((targetId) => maxHpWritable(byId.get(targetId), sharedIds));
    if (kept.length === targetIds.length) return [operation];
    const labels = targetIds.filter((targetId) => !kept.includes(targetId));
    return [
      ...(kept.length ? [{ ...operation, targetIds: kept }] : []),
      { ...operation, operationId: createId("effect-operation"), targetIds: labels,
        options: maxHpConditionOptionsAsLabel(operation.options) },
    ];
  });
}

// Trasformazioni, decision G25: a form's pill swaps the HP only where planCommandTransformationWrites writes them; a boss
// mode, a spell's token, shared HP or HP not tracked get it as a label, with the reason (transformationConditionOptionsAsLabel).
// The forms with temporary HP (Mass Polymorph) are left as they are: their own writer decides.
function withTransformationTargetsChecked(operations, sceneItems) {
  const swaps = (operation) => operation?.type === "condition:add"
    && transformationFormHpOf({ mechanics: operation.options?.mechanics }) !== null;
  if (!operations.some(swaps)) return operations;
  const byId = new Map(sceneItems.map((item) => [item.id, item]));
  const sharedIds = sharedHpMemberIds(sceneItems);
  const reasonOf = (item) => {
    if (!item) return "";
    if (item.metadata?.[META_KEY]?.initiativeCard?.bossActionBinding) return "boss";
    if (spellBoardTokenHpTarget(item)) return "token";
    if (sharedIds.has(item.id)) return "shared";
    return maxHpWritable(item, sharedIds) ? "" : "untracked";
  };
  return operations.flatMap((operation) => {
    if (!swaps(operation)) return [operation];
    const groups = new Map();
    for (const targetId of uniqueIds(operation.targetIds)) {
      const reason = reasonOf(byId.get(targetId));
      if (!groups.has(reason)) groups.set(reason, []);
      groups.get(reason).push(targetId);
    }
    if (!groups.size || (groups.size === 1 && groups.has(""))) return [operation];
    return [...groups].map(([reason, targetIds]) => (reason
      ? { ...operation, operationId: createId("effect-operation"), targetIds,
        options: transformationConditionOptionsAsLabel(operation.options, reason) }
      : { ...operation, targetIds }));
  });
}

// The hit points a command leaves on a creature, from its own patches over the stored ones; aware: a patch already wrote
// them knowing the pills of the command (a rest, a cure: maxHpAware).
function maxHpProjectedFields(meta, patchLists, id) {
  const fields = {};
  for (const field of ["hp", "hpMax", "tempHp"]) {
    if (Object.prototype.hasOwnProperty.call(meta, field)) fields[field] = meta[field];
  }
  let aware = false;
  for (const list of patchLists) {
    for (const patch of list) {
      if (patch?.id !== id) continue;
      if (patch.maxHpAware === true) aware = true;
      for (const field of ["hp", "hpMax", "tempHp"]) {
        const descriptor = patch.fields?.[field];
        if (!descriptor || descriptor.mode === "assert") continue;
        if (descriptor.mode === "delete") delete fields[field];
        else fields[field] = descriptor.value;
      }
    }
  }
  return { fields, aware };
}

// Lotto X1 (decisions M1–M3): a pill that raises or lowers the maximum, arrived or ended in this command, writes the
// maximum and the hit points in this command too, on top of what the command writes for that creature (planMaxHpChange):
// the command's own patches are rewritten, so the last word is one, and a patch is added where there is none. The old
// encoding moves to its own field in the same write. A creature it raises from 0 HP leaves its death saves as with a
// cure: riseOperations end Stabile and the automatic Privo di sensi, and the plan is built again with them.
function planCommandMaxHpWrites({ plan, sceneItems, patchLists, skipIds = new Set() }) {
  const patches = [];
  const riseOperations = [];
  const byId = new Map(sceneItems.map((item) => [item.id, item]));
  const sharedIds = sharedHpMemberIds(sceneItems);
  for (const change of Array.isArray(plan?.changes) ? plan.changes : []) {
    const item = byId.get(change?.id);
    // Trasformazioni (W5b, G33): a creature in a form keeps the maximum's effects on its stash (planCommandTransformationWrites).
    if (!item || !maxHpWritable(item, sharedIds) || skipIds.has(item.id)) continue;
    const meta = item.metadata?.[META_KEY] || {};
    const { fields, aware } = maxHpProjectedFields(meta, patchLists, item.id);
    if (aware || !(Number(fields.hpMax) > 0) || !Number.isFinite(Number(fields.hp))) continue;
    const state = quickHPStateOf(fields);
    const write = planMaxHpChange({
      beforeInstances: change.before?.conditions,
      afterInstances: change.after?.conditions,
      state,
    });
    if (!write) continue;
    const rising = state.hp <= 0 && write.hp > 0;
    const consequence = rising ? planDeathSaveHpChange({
      meta: { ...meta, hp: state.hp, hpMax: state.hpMax },
      instances: change.after?.conditions || [],
      hpAfter: write.hp,
      hpMax: write.hpMax,
    }) : null;
    let wroteHp = false;
    let wroteMax = false;
    let wroteTemp = false;
    let wroteDeathSaves = false;
    for (const list of patchLists) {
      for (const [index, patch] of list.entries()) {
        if (patch?.id !== item.id) continue;
        const next = { ...patch.fields };
        let touched = false;
        if (next.hp && next.hp.mode !== "assert" && next.hp.mode !== "delete") {
          next.hp = { ...next.hp, value: write.hp };
          wroteHp = touched = true;
        }
        if (next.hpMax && next.hpMax.mode !== "assert" && next.hpMax.mode !== "delete") {
          next.hpMax = { ...next.hpMax, value: write.hpMax };
          wroteMax = touched = true;
        }
        if (next.tempHp && next.tempHp.mode !== "assert") wroteTemp = true;
        if (consequence?.deathSaves && next[DEATH_SAVES_FIELD] && next[DEATH_SAVES_FIELD].mode !== "assert") {
          next[DEATH_SAVES_FIELD] = { ...consequence.deathSaves, expected: next[DEATH_SAVES_FIELD].expected };
          wroteDeathSaves = touched = true;
        }
        if (touched) list[index] = { ...patch, fields: next };
      }
    }
    const added = {};
    if (!wroteHp) added.hp = { value: write.hp, expected: metadataFieldSnapshot(meta, "hp") };
    if (!wroteMax) added.hpMax = { value: write.hpMax, expected: metadataFieldSnapshot(meta, "hpMax") };
    // The old encoding keeps temporary hit points above the maximum: they go to their own field, never lost.
    if (!wroteTemp && Number(fields.hp) > Number(fields.hpMax)) {
      const tempHpField = quickHPTempHpPatchField(meta, state.tempHp);
      if (tempHpField) added.tempHp = tempHpField;
    }
    if (consequence?.deathSaves && !wroteDeathSaves) {
      added[DEATH_SAVES_FIELD] = { ...consequence.deathSaves, expected: metadataFieldSnapshot(meta, DEATH_SAVES_FIELD) };
    }
    if (Object.keys(added).length) patches.push({ id: item.id, fields: added });
    if (rising) {
      if (consequence?.removeInstanceIds?.length) {
        riseOperations.push({ type: "condition:remove-instances",
          removals: consequence.removeInstanceIds.map((instanceId) => ({ itemId: item.id, instanceId })) });
      }
      const risen = { ...item, metadata: { ...item.metadata, [META_KEY]: { ...meta, hp: write.hp, hpMax: write.hpMax,
        conditions: { instances: change.after?.conditions || [] } } } };
      riseOperations.push(...expandStateDependentOperations([{ type: "condition:reconcile-zero-hp", targetIds: [item.id] }],
        [risen]));
    }
  }
  // The History keeps the hit points and the maximum before and after: the combat log reads them there.
  return { patches, riseOperations: riseOperations.map(prepareOperation) };
}

// Trasformazioni, lotto W5b: the HP a form's start or end writes, over the command's own patches for the creature (the
// last word is one) or in a patch of its own; the old encoding's temporary hit points go to their field, as in X1.
function writeTransformationHp(patches, patchLists, item, meta, fields, hp, hpMax) {
  let wroteHp = false;
  let wroteMax = false;
  let wroteTemp = false;
  for (const list of patchLists) {
    for (const [index, patch] of list.entries()) {
      if (patch?.id !== item.id) continue;
      const next = { ...patch.fields };
      let touched = false;
      if (next.hp && next.hp.mode !== "assert" && next.hp.mode !== "delete") {
        next.hp = { ...next.hp, value: hp };
        wroteHp = touched = true;
      }
      if (next.hpMax && next.hpMax.mode !== "assert" && next.hpMax.mode !== "delete") {
        next.hpMax = { ...next.hpMax, value: hpMax };
        wroteMax = touched = true;
      }
      if (next.tempHp && next.tempHp.mode !== "assert") wroteTemp = true;
      if (touched) list[index] = { ...patch, fields: next };
    }
  }
  const added = {};
  if (!wroteHp) added.hp = { value: hp, expected: metadataFieldSnapshot(meta, "hp") };
  if (!wroteMax) added.hpMax = { value: hpMax, expected: metadataFieldSnapshot(meta, "hpMax") };
  if (!wroteTemp && Number(fields.hp) > Number(fields.hpMax)) {
    const tempHpField = quickHPTempHpPatchField(meta, quickHPStateOf(fields).tempHp);
    if (tempHpField) added.tempHp = tempHpField;
  }
  if (Object.keys(added).length) patches.push({ id: item.id, fields: added });
}

// The pills of a form a removal of this command ended with the mark: their HP are already written.
function transformationRevertedInstanceIds(operations) {
  return new Set(operations
    .filter((operation) => operation?.type === "condition:remove-instances")
    .flatMap((operation) => (Array.isArray(operation.removals) ? operation.removals : []))
    .filter((removal) => removal?.[TRANSFORMATION_REVERTED_FLAG] === true)
    .map((removal) => String(removal.instanceId || "").trim())
    .filter(Boolean));
}

// Trasformazioni, lotto W5b (docs/PIANO_TRASFORMAZIONI.md §5.3): the pills of a form that arrive, change or end in this
// command, with their HP, and the effects on the maximum that move a stash (G33).
// - A form that arrives: the stash is the creature's own HP as the command leaves them (or the one of the form it is
//   already in, G28, whose pill makes way), the form's HP are written, and the pill gets the stash in this same command
//   (operations: a condition:set-instances; the plan is built again with it, as for the falls and the rises).
// - A form that ends without the mark (its action, its duration, the ✕): the stash comes back whole.
// - A form that stays: Aid or Harm arriving or ending move its stash, never the form's HP.
// Creatures with shared hit points, a spell's token or a boss mode keep their HP (G25). handledIds: the creatures it
// decided, which planCommandMaxHpWrites leaves alone.
function planCommandTransformationWrites({ plan, sceneItems, patchLists, revertedInstanceIds = new Set() }) {
  const patches = [];
  const records = [];
  const handledIds = new Set();
  const instancesByTarget = {};
  const byId = new Map(sceneItems.map((item) => [item.id, item]));
  const sharedIds = sharedHpMemberIds(sceneItems);
  for (const change of Array.isArray(plan?.changes) ? plan.changes : []) {
    const item = byId.get(change?.id);
    if (!item || !change.fields?.conditions) continue;
    const before = Array.isArray(change.before?.conditions) ? change.before.conditions : [];
    const after = Array.isArray(change.after?.conditions) ? change.after.conditions : [];
    const activeBeforeIds = new Set(before.filter((instance) => instance && instance.active !== false)
      .map((instance) => String(instance.id || "")));
    const shapedBefore = before.find((instance) => isTransformationFormPill(instance) && transformationStashOf(instance)) || null;
    const arriving = [...after].reverse()
      .find((instance) => isTransformationFormPill(instance) && !activeBeforeIds.has(String(instance.id || ""))) || null;
    if (!arriving && !shapedBefore) continue;
    const meta = item.metadata?.[META_KEY] || {};
    if (!maxHpWritable(item, sharedIds) || meta.initiativeCard?.bossActionBinding) continue;
    const { fields, aware } = maxHpProjectedFields(meta, patchLists, item.id);
    const previous = shapedBefore ? transformationStashOf(shapedBefore) : null;
    if (arriving) {
      const state = quickHPStateOf(fields);
      const own = previous || { hp: state.hp, hpMax: state.hpMax };
      const stash = previous || !aware ? transformationStashWithMaxHp(own, before, after) : own;
      const start = planTransformationStart({ itemId: item.id, pill: arriving, state: stash, previous: previous ? stash : null,
        currentHp: state.hp });
      if (!start) continue;
      instancesByTarget[item.id] = after
        .filter((instance) => instance === arriving || !isTransformationFormPill(instance))
        .map((instance) => (instance === arriving ? withTransformationStash(instance, start.stash) : instance));
      writeTransformationHp(patches, patchLists, item, meta, fields, start.hp, start.hpMax);
      records.push(start.record);
      handledIds.add(item.id);
      continue;
    }
    const staying = after.find((instance) => String(instance?.id || "") === String(shapedBefore.id)
      && isTransformationFormPill(instance)) || null;
    if (staying) {
      const moved = transformationStashWithMaxHp(previous, before, after);
      if (moved !== previous) {
        instancesByTarget[item.id] = after.map((instance) => (instance === staying ? withTransformationStash(instance, moved) : instance));
      }
      handledIds.add(item.id);
      continue;
    }
    // Ended by the return at 0 (or a rest): those HP are the creature's own already, and X1 reads them as such.
    if (revertedInstanceIds.has(String(shapedBefore.id || ""))) continue;
    const end = planTransformationEnd({ itemId: item.id, pill: shapedBefore,
      stash: transformationStashWithMaxHp(previous, before, after) });
    writeTransformationHp(patches, patchLists, item, meta, fields, end.hp, end.hpMax);
    records.push(end.record);
    handledIds.add(item.id);
  }
  const operations = Object.keys(instancesByTarget).length
    ? [prepareOperation({ type: "condition:set-instances", instancesByTarget })]
    : [];
  return { patches, records, handledIds, operations };
}

// Trasformazioni, lotto W7e: a Mass Polymorph pill that arrives gives its creature the form's hit points as temporary ones,
// in this command, with the pill as their source: they end it when gone (endsWhenTempHpGone, lotto T3a), go with it when
// it ends, and no other source replaces them (tempHpLocked). The creature's own hit points stay. Over the command's own
// patches for the creature, or in a patch of its own; tempHpRecords for the combat log.
function planCommandTemporaryFormWrites({ plan, sceneItems, patchLists }) {
  const patches = [];
  const records = [];
  const tempHpRecords = [];
  const byId = new Map(sceneItems.map((item) => [item.id, item]));
  for (const change of Array.isArray(plan?.changes) ? plan.changes : []) {
    const item = byId.get(change?.id);
    if (!item || !change.fields?.conditions || spellBoardTokenHpTarget(item)) continue;
    const activeBeforeIds = new Set((change.before?.conditions || []).filter((instance) => instance && instance.active !== false)
      .map((instance) => String(instance.id || "")));
    const arriving = [...(change.after?.conditions || [])].reverse().find((instance) => instance && instance.active !== false
      && transformationTemporaryHpOf(instance) !== null && !activeBeforeIds.has(String(instance.id || "")));
    if (!arriving) continue;
    const meta = item.metadata?.[META_KEY] || {};
    const amount = transformationTemporaryHpOf(arriving);
    const source = String(arriving.id || "");
    let wrote = false;
    for (const list of patchLists) {
      for (const [index, patch] of list.entries()) {
        if (patch?.id !== item.id || !patch.fields?.tempHp || patch.fields.tempHp.mode === "assert") continue;
        list[index] = { ...patch, fields: { ...patch.fields, tempHp: { ...patch.fields.tempHp, mode: undefined, value: amount },
          tempHpSource: { value: source, ...(patch.fields.tempHpSource?.expected ? { expected: patch.fields.tempHpSource.expected } : {}) } } };
        wrote = true;
      }
    }
    if (!wrote) {
      patches.push({ id: item.id, fields: {
        tempHp: { value: amount, expected: metadataFieldSnapshot(meta, "tempHp") },
        tempHpSource: { value: source, expected: metadataFieldSnapshot(meta, "tempHpSource") },
      } });
    }
    const before = quickHPStateOf(meta).tempHp;
    const mode = quickHPTempHpChangeMode({ before, after: amount });
    if (mode) tempHpRecords.push({ id: item.id, before, after: amount, mode });
    const label = String(arriving.displayLabel || arriving.condition || "Forma").trim();
    records.push({ id: item.id, kind: "transformation", text: `${label}: ${amount} PF temporanei della forma, i suoi PF restano` });
  }
  return { patches, records, tempHpRecords };
}

function expandStateDependentOperations(operations, sceneItems, derived = null) {
  const byId = new Map(sceneItems.map((item) => [item.id, item]));
  return operations.flatMap((operation) => {
    // CAP-CARRIAGE: a carried effect entering a zone that may be full, with the creatures already held
    // (zoneCarriageCore.js): those that fall out are in the same command, and where they land
    // (derived.carriageEjections, placed by prepareZoneEjections).
    if (operation?.type === "condition:add" && operation?.options?.mechanics?.carriage) {
      const expansion = expandCarriageConditionAdd(operation, sceneItems);
      derived?.carriageEjections?.push(...carriageEjectionRequests(operation, expansion));
      // H-1: those it now holds go up to the zone's height (prepareZoneLifts).
      const instanceId = String(operation.options.parentEffectId || "").trim();
      if (instanceId) {
        derived?.carriageLifts?.push(...expansion.keptIds.map((targetId) => ({ targetId, instanceId })));
      }
      return expansion.operations;
    }
    if (operation?.type === "condition:reconcile-exhaustion") {
      const instancesByTarget = {};
      for (const targetId of uniqueIds(operation.targetIds)) {
        const item = byId.get(targetId);
        const next = reconcileExhaustionCondition(
          item?.metadata?.[META_KEY]?.conditions,
          operation.level,
          targetId,
        );
        instancesByTarget[targetId] = getConditionInstances(next || {});
      }
      return [{ type: "condition:set-instances", instancesByTarget }];
    }
    if (operation?.type === "condition:reconcile-zero-hp") {
      const addIds = [];
      const removals = [];
      for (const targetId of uniqueIds(operation.targetIds)) {
        const item = byId.get(targetId);
        if (!item) continue;
        const meta = item.metadata?.[META_KEY] || {};
        const action = resolveZeroHPUnconsciousAction(
          meta,
          getConditionInstances(meta.conditions || {}),
        );
        if (action.add) addIds.push(targetId);
        for (const instanceId of action.removeInstanceIds) removals.push({ itemId: targetId, instanceId });
      }
      return [
        ...(addIds.length ? [{
          type: "condition:add",
          targetIds: addIds,
          conditionName: "Privo di sensi",
          options: { type: ZERO_HP_UNCONSCIOUS_TYPE, expiry: { mode: "manual" } },
        }] : []),
        ...(removals.length ? [{ type: "condition:remove-instances", removals }] : []),
        ...(addIds.length ? [{ type: "condition:automate", subjectIds: addIds }] : []),
      ];
    }
    if (operation?.type === "spell:remove-requested") {
      const targetId = uniqueIds(operation.targetIds)[0];
      const item = byId.get(targetId);
      const spells = Array.isArray(item?.metadata?.[META_KEY]?.[SPELLS_META_KEY])
        ? item.metadata[META_KEY][SPELLS_META_KEY]
        : [];
      const requestedInstanceId = String(operation.instanceId || "").trim();
      const requestedName = String(operation.name || "").trim().toLocaleLowerCase();
      const spell = spells.filter((entry) => entry?.castContext?.staticZoneOwner !== true)
        .find((entry) => requestedInstanceId && String(entry?.instanceId || "").trim() === requestedInstanceId)
        || spells.filter((entry) => entry?.castContext?.staticZoneOwner !== true)
          .find((entry) => requestedName && String(entry?.name || "").trim().toLocaleLowerCase() === requestedName);
      const instanceId = String(spell?.instanceId || "").trim();
      if (!targetId || !spell || !instanceId) {
        return [{
          type: "operation:conflict",
          reason: "requested-spell-not-found",
          targetId,
          instanceId: requestedInstanceId,
        }];
      }
      return [
        ...(spell.conc === true && spell.casterId ? [{
          type: "concentration:break-targets",
          casterIds: [spell.casterId],
          reference: instanceId,
          targetIds: [targetId],
        }] : []),
        { type: "spell:remove-instance", targetIds: [targetId], instanceId },
      ];
    }
    return [operation];
  });
}

function projectedSceneItems(sceneItems, plan) {
  const changes = new Map((plan?.changes || []).map((change) => [change.id, change]));
  return sceneItems.map((item) => {
    const projected = clone(item);
    const change = changes.get(item.id);
    if (!change) return projected;
    const meta = { ...(projected.metadata?.[META_KEY] || {}) };
    if (change.fields?.spells) meta[SPELLS_META_KEY] = clone(change.after.spells || []);
    if (change.fields?.concentrations) {
      meta[CONC_META_KEY] = clone(change.after.concentrations || {});
    }
    if (change.fields?.conditions) {
      const instances = clone(change.after.conditions || []);
      if (instances.length) {
        meta.conditions = { version: EFFECTS_MUTATION_CONDITION_VERSION, instances };
      } else {
        delete meta.conditions;
      }
    }
    for (const [field, descriptor] of Object.entries(change.afterMetadata || {})) {
      if (!change.metadataFields?.[field]) continue;
      if (descriptor?.present) meta[field] = clone(descriptor.value);
      else delete meta[field];
    }
    projected.metadata = { ...(projected.metadata || {}), [META_KEY]: meta };
    return projected;
  });
}

function removedClassFeatureConditionsForPlan(plan) {
  const removed = [];
  const skipped = new Set(plan?.skipClassFeatureReconcileIds || []);
  for (const change of plan?.changes || []) {
    if (!change.fields?.conditions) continue;
    const before = Array.isArray(change.before?.conditions) ? change.before.conditions : [];
    const after = Array.isArray(change.after?.conditions) ? change.after.conditions : [];
    const afterIds = new Set(after.map((instance) => String(instance?.id || "")));
    const afterClassFeatures = after.filter((instance) =>
      ["class-feature", "class-feature-area"].includes(String(instance?.type || ""))
    );
    for (const instance of before) {
      const replaced = afterClassFeatures.some((next) =>
        String(next?.parentEffectId || "") === String(instance?.parentEffectId || "")
        && String(next?.sourceId || "") === String(instance?.sourceId || "")
        && String(next?.targetId || "") === String(instance?.targetId || "")
        && String(next?.effectId || "") === String(instance?.effectId || "")
      );
      if (
        ["class-feature", "class-feature-area"].includes(String(instance?.type || ""))
        && !afterIds.has(String(instance?.id || ""))
        && !replaced
        && !skipped.has(String(instance?.id || ""))
      ) {
        removed.push(instance);
      }
    }
  }
  return removed;
}

function mergeClassFeatureReconciliation(plan, details = []) {
  const byId = new Map((plan?.changes || []).map((change) => [change.id, change]));
  for (const detail of details) {
    let change = byId.get(detail.id);
    if (!change) {
      change = {
        id: detail.id,
        fields: { spells: false, concentrations: false, conditions: false },
        before: { conditions: clone(detail.beforeConditions) },
        after: { conditions: clone(detail.beforeConditions) },
      };
      plan.changes.push(change);
      byId.set(detail.id, change);
      if (!plan.changedIds.includes(detail.id)) plan.changedIds.push(detail.id);
    }
    if (!sameValue(detail.beforeConditions, detail.afterConditions)) {
      change.fields ||= {};
      change.fields.conditions = true;
      change.before ||= {};
      change.after ||= {};
      if (!Object.prototype.hasOwnProperty.call(change.before, "conditions")) {
        change.before.conditions = clone(detail.beforeConditions);
      }
      change.after.conditions = clone(detail.afterConditions);
    }
    if (!sameValue(detail.beforeState, detail.afterState)) {
      change.metadataFields ||= {};
      change.beforeMetadata ||= {};
      change.afterMetadata ||= {};
      change.metadataFields[CLASS_FEATURE_STATE_FIELD] = true;
      // Reconciliation reads the projected scene. Undo needs the state before any payment in this command.
      if (!Object.prototype.hasOwnProperty.call(change.beforeMetadata, CLASS_FEATURE_STATE_FIELD))
        change.beforeMetadata[CLASS_FEATURE_STATE_FIELD] = clone(detail.beforeState);
      change.afterMetadata[CLASS_FEATURE_STATE_FIELD] = clone(detail.afterState);
    }
  }
}

const mutationStats = {
  plans: 0,
  commits: 0,
  noChange: 0,
  failed: 0,
  commands: 0,
  changedItems: 0,
  updateCalls: 0,
  requestedItems: 0,
  lastPlan: null,
};

export function resetEffectsMutationDiagnostics() {
  Object.assign(mutationStats, {
    plans: 0,
    commits: 0,
    noChange: 0,
    failed: 0,
    commands: 0,
    changedItems: 0,
    updateCalls: 0,
    requestedItems: 0,
    lastPlan: null,
  });
}

export function getEffectsMutationDiagnostics() {
  return clone(mutationStats);
}

// Rimebound Link (Boss Actions): when a shared hit point group whose boss keeps a link record took damage, the link is
// planned in the same command (damage to the boss token breaks it until the next round) and the GM gets notices after
// the commit. Without such a group nothing is read and the plan is unchanged.
async function planBossLinkForGroups(sceneItems, groups, command, canPrepare) {
  const sourceIds = new Set((groups || []).map((group) => group.sourceId));
  const linked = sceneItems.some((item) => sourceIds.has(item.id) && item.metadata?.[META_KEY]?.[BOSS_LINK_RESISTANCE_FIELD]?.enabled === true);
  if (!linked) return { metadataPatches: [], notices: [] };
  const sceneMetadata = await OBR.scene.getMetadata().catch(() => null);
  if (!canPrepare()) return { status: EFFECTS_MUTATION_STATUS.REJECTED, reason: "stale-after-link-read" };
  return planBossLinkResistance({ items: sceneItems, groups, round: Number(sceneMetadata?.[`${ID}/state`]?.round),
    appliedIds: Array.isArray(command.bossLinkResisted) ? command.bossLinkResisted : [] });
}

// One patch per item: the link's field joins a patch the shared hit points already prepared for the boss token.
function mergeMetadataPatchFields(patches, extra) {
  const result = patches.map((patch) => ({ ...patch, fields: { ...patch.fields } }));
  for (const patch of extra) {
    const existing = result.find((entry) => entry.id === patch.id);
    if (existing) Object.assign(existing.fields, patch.fields);
    else result.push(patch);
  }
  return result;
}

async function showBossLinkNotices(notices) {
  try {
    if (await OBR.player.getRole() !== "GM") return;
  } catch {
    return;
  }
  // Our own popover (as the speed and concentration warnings); OBR's notification only if it cannot open.
  try {
    const { openBossLinkNotice } = await import("./bossLinkNoticeHost.js");
    if (await openBossLinkNotice(notices)) return;
  } catch {}
  for (const notice of notices) {
    const message = bossLinkResistanceNoticeText(notice);
    if (message) await OBR.notification.show(message, notice.kind === "broken" ? "WARNING" : "INFO").catch(() => {});
  }
}

export async function prepareEffectsMutation(operations = [], {
  command = {},
  isCurrent = null,
} = {}) {
  const canPrepare = () => typeof isCurrent !== "function" || isCurrent();
  const mutationId = createId("effects-mutation");
  const sceneItems = await OBR.scene.items.getItems();
  if (!canPrepare()) return { status: EFFECTS_MUTATION_STATUS.REJECTED, reason: "stale-after-read" };
  let metadataPatches = Array.isArray(command.metadataPatches) ? command.metadataPatches : [];
  const roundTick=operations.length===1 && operations[0]?.type==="effects:tick-round" ? operations[0] : null;
  if (roundTick && Number.isFinite(roundTick.delta)) {
    const targets=new Set(roundTick.targetIds);
    for (const item of sceneItems) {
      const meta=item.metadata?.[META_KEY], flames=meta?.wildfireFlames;
      if (!Array.isArray(flames) || !targets.has(item.id)) continue;
      const next=flames.map(s=>({...s,remaining:Math.min(10,s.remaining+roundAnchoredDelta(roundTick,s.startedRound))}))
        .filter(s=>s.remaining>0);
      if (next.length===flames.length && next.every((s,i)=>s.remaining===flames[i].remaining)) continue;
      const expected=metadataFieldSnapshot(meta,"wildfireFlames");
      metadataPatches=[...metadataPatches,{id:item.id,fields:{wildfireFlames:next.length
        ? {mode:"set",value:next,expected} : {mode:"delete",expected}}}];
    }
  }
  const exclusions=emissaryExclusions(sceneItems,command.history?.payload?.causality,operations,command.sourceId);
  if (exclusions) metadataPatches=[...metadataPatches,exclusions];
  let sharedHpGroups = [];
  let bossLinkNotices = [];
  // A turn's healing enters the ordinary HP path before shared groups and History are planned.
  const tick=operations.length===1 && operations[0]?.type==="effects:tick-boundaries" ? operations[0] : null;
  if (Array.isArray(tick?.boundaries) && Array.isArray(tick.targetIds) && tick.boundaries.some(b=>b?.phase==="start" || b?.phase==="end")) {
    const [{survivorUpdates},{protectiveSpiritUpdates},{guardianSpiritUpdates}]=await Promise.all([
      import("./fighterCore.js"),import("./protectiveSpirit.js"),import("./druidGuardian.js")]);
    if (!canPrepare()) return {status:EFFECTS_MUTATION_STATUS.REJECTED,reason:"stale-after-read"};
    const updates=survivorUpdates(sceneItems,tick.boundaries,tick.targetIds);
    updates.push(...protectiveSpiritUpdates(sceneItems,tick.boundaries,tick.targetIds));
    updates.push(...guardianSpiritUpdates(sceneItems,tick.boundaries,tick.targetIds));
    if (updates.length) operations=[tick,{type:"hp:set",updates}];
    if (tick.boundaries.some(b=>b?.phase==="end")) {
      const {lightAtTurnEnd}=await import("./wildMagicLight.js");
      const blindness=await lightAtTurnEnd(sceneItems,tick,OBR.scene.grid);
      if (!canPrepare()) return {status:EFFECTS_MUTATION_STATUS.REJECTED,reason:"stale-after-read"};
      if (blindness.length) operations=[...operations,...blindness];
    }
    if (tick.boundaries.at(-1)?.phase==="start") {
      const {alacrityAtStart}=await import("./alacrityTurn.js");
      const boost=await alacrityAtStart(sceneItems,tick,OBR.scene.grid);
      if (!canPrepare()) return {status:EFFECTS_MUTATION_STATUS.REJECTED,reason:"stale-after-read"};
      if (boost) operations=[...operations,boost];
      const {dancingDodgeAtStart,danceAtStart}=await import("./bardDancingItem.js");
      const dance=await danceAtStart(sceneItems,tick.boundaries.at(-1),OBR.scene.grid);
      if (dance) operations=operations.map(op=>op===tick?{...tick,dance}:op);
      if (!canPrepare()) return {status:EFFECTS_MUTATION_STATUS.REJECTED,reason:"stale-after-read"};
      const start=tick.boundaries.at(-1);
      const spirit=sceneItems.find(i=>i.id===start.actorId && i.metadata?.[META_KEY]?.wildfireSpirit);
      const dodge=spirit ? (await import("./druidWildfire.js")).wildfireDodgeAtStart(sceneItems,spirit,start)
        : dancingDodgeAtStart(sceneItems,start);
      if (dodge) operations=[...operations,dodge];
    }
  }
  // A companion may be outside the tracker. Advance only its conditions,
  // without inserting a turn or ticking any of the Ranger’s effects twice.
  if (Array.isArray(tick?.boundaries) && Array.isArray(tick.targetIds)) {
    const tracked=new Set(tick.targetIds);
    for (const item of sceneItems) {
      const pet=item.metadata?.[META_KEY];
      const owner=companionOf(pet)?.sourceId;
      if (!owner || !tracked.has(owner)) continue;
      if (pet.rangerSummon) {
        const pending=(pet.conditions?.instances ?? pet.conditions ?? []).find(c=>c.effectId==="ranger-primal-revival");
        if (pending && expiresAtBoundary(pending,tick.boundaries)) {
          const {primalRecovery}=await import("./rangerPrimalRevival.js");
          if (!canPrepare()) return {status:EFFECTS_MUTATION_STATUS.REJECTED,reason:"stale-after-read"};
          operations=[...operations,...primalRecovery(item,pending)];
        }
      }
      if (tracked.has(item.id)) continue;
      // Target-anchored effects (including Reazione usata) follow its shared turn.
      const shared=tick.boundaries.filter(b=>b.actorId===owner).map(b=>({...b,actorId:item.id}));
      operations=[...operations,{type:"condition:tick-boundaries",targetIds:[item.id],
        boundaries:[...tick.boundaries,...shared]}];
    }
  }
  const checkPanache=command.kind==="panache-distance";
  if (checkPanache || (Array.isArray(tick?.boundaries) && Array.isArray(tick.targetIds))) {
    const pairs=checkPanache?panachePairs(sceneItems,command.targetIds)
      :[...presencePairs(sceneItems,tick),...panachePairs(sceneItems,tick.targetIds)];
    if (pairs.length && OBR.scene.grid?.getDpi && OBR.scene.grid?.getScale) {
      const [dpi,scale]=await Promise.all([OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]).catch(()=>[]);
      if (dpi>0 && scale?.parsed?.multiplier>0) {
        const {reactionDistanceFunction}=await import("./reactionSceneContext.js");
        const distance=reactionDistanceFunction({dpi,scale});
        const removals=pairs.filter(p=>distance(p.source,p.target)>18)
          .map(p=>({itemId:p.target.id,instanceId:p.instanceId}));
        if (removals.length) operations=[...operations,{type:"condition:remove-instances",removals}];
      }
      if (!canPrepare()) return {status:EFFECTS_MUTATION_STATUS.REJECTED,reason:"stale-after-read"};
    }
  }
  const linkOperations = operations.filter(operation => ["shared-hp:link", "shared-hp:unlink", "shared-hp:visibility"].includes(operation?.type));
  if (linkOperations.length) {
    if (await OBR.player.getRole() !== "GM") return { status: EFFECTS_MUTATION_STATUS.REJECTED, reason: "shared-hp-gm-only" };
    if (!canPrepare()) return { status: EFFECTS_MUTATION_STATUS.REJECTED, reason: "stale-after-role" };
    if (linkOperations.length !== 1 || operations.length !== 1 || metadataPatches.length) {
      return { status: EFFECTS_MUTATION_STATUS.CONFLICT, conflicts: [{ reason: "shared-hp-incompatible-values" }] };
    }
    const linked = planSharedHpLinks(sceneItems, linkOperations[0]);
    if (linked.status) return linked;
    metadataPatches = linked.metadataPatches;
    // Linking copies HP without dealing damage. Reconcile automatic conditions
    // against those copied values in this same mutation and History entry.
    const sourceMeta = sceneItems.find(item => item.id === linkOperations[0].sourceId)?.metadata?.[META_KEY];
    operations = linkOperations[0].type === "shared-hp:link" ? [{ type: "hp:set", damageEnds: false,
      updates: linked.affectedIds.map(itemId => ({ itemId, ...quickHPStateOf(sourceMeta) })),
    }] : [];
  } else {
    const shared = planSharedHpMutation({ items: sceneItems, operations, metadataPatches, sharedHp: command.sharedHp });
    if (shared.status) return shared;
    operations = shared.operations;
    metadataPatches = shared.metadataPatches;
    sharedHpGroups = shared.groups;
    const linkPlan = await planBossLinkForGroups(sceneItems, sharedHpGroups, command, canPrepare);
    if (linkPlan.status) return linkPlan;
    metadataPatches = mergeMetadataPatchFields(metadataPatches, linkPlan.metadataPatches);
    bossLinkNotices = linkPlan.notices;
  }
  // HP and its condition consequences are planned at the head of the same
  // lane. Only the projection sees the new HP; History still sees sceneItems.
  const hpPatches = [];
  const hpOperations = [];
  const projectedAttitudes = new Map(metadataPatches.filter(patch => Object.hasOwn(patch.fields?.attitude || {}, "value"))
    .map(patch => [patch.id, patch.fields.attitude.value]));
  const hpProjectedItems = sceneItems.map((item) => ({ ...item, metadata: { ...item.metadata,
    ...(projectedAttitudes.has(item.id) ? { [META_KEY]: { ...item.metadata?.[META_KEY], attitude: projectedAttitudes.get(item.id) } } : {}),
  } }));
  const hpItemsById = new Map(hpProjectedItems.map((item) => [item.id, item]));
  const instantDeathIds = new Set();
  const rageDamage = new Set();
  const awaitingSave = new Set();
  function deferRageConsequences(id,meta,hp,hpMax) {
    if (hp!==0 || instantDeathIds.has(id)) return false;
    const pills=getConditionInstances(meta.conditions || {});
    if (!rageSavePending({...meta,hp,hpMax},pills) && !beyondDeath(meta,pills)) return false;
    awaitingSave.add(id);
    return true;
  }
  // Trasformazioni, lotto W5b: the creatures whose form a write of this command brought to 0 HP.
  const revertedIds = new Set();
  const zeroHpBoardTokenIds = new Set();
  const tempHpRecords = [];
  // Lot U3b: why the HP of a creature are not what its write asked (Warding Bond, Death Ward), for the combat log.
  const reactionRecords = [];
  // CAP-TEMP, lotto T3a: the temporary hit points and their source each written creature is left with.
  const tempHpAfterById = new Map();
  const tempHpSourceAfterById = new Map();
  // CAP-TEMP: a write of the old encoding (hp above hpMax) puts the part above in its temporary hit points.
  const bonded = withWardingBondWrites(operations.map((operation) => (operation?.type === "hp:set"
    ? { ...operation, updates: (operation.updates || []).map(quickHPWriteWithinMax) } : operation)), hpItemsById);
  reactionRecords.push(...bonded.records);
  for (const operation of bonded.operations) {
    if (operation?.type !== "hp:set") {
      hpOperations.push(operation);
      continue;
    }
    for (const plannedUpdate of operation.updates || []) {
      let update = plannedUpdate;
      const item = hpItemsById.get(update.itemId);
      if (!item || !Number.isFinite(update.hp) || !Number.isFinite(update.hpMax)) {
        return { status: EFFECTS_MUTATION_STATUS.CONFLICT, reason: "invalid-hp-target", conflicts: [{ itemId: update.itemId }] };
      }
      const formMeta = item.metadata?.[META_KEY] || {};
      const boardToken = spellBoardTokenHpTarget(item);
      if (checkRageActivity(formMeta.initiativeCard) && hpWriteDamage(update,formMeta)>0) rageDamage.add(item);
      // Trasformazioni, lotto W5b: a form brought to 0 HP ends first; what follows sees the creature with its own HP.
      const fortitude=fortitudeResult(item,update,command,reactionRecords,hpOperations);
      if (fortitude==="stale") return {status:EFFECTS_MUTATION_STATUS.CONFLICT,reason:"stale-fortitude"};
      if (fortitude==="saved") update={...update,hp:1};
      const shaped = boardToken || hpWriteIsRest(update) ? null : transformationRevertedWrite(item, update, formMeta);
      if (shaped) {
        update = shaped.update;
        reactionRecords.push(shaped.revert.record);
        hpOperations.push(transformationRevertRemoval(item.id, shaped.revert));
        revertedIds.add(item.id);
      }
      const meta = shaped ? shaped.meta : formMeta;
      // CAP-REACTION, lotto 2: Death Ward leaves 1 HP (or the HP it has, against a death without damage) and ends.
      const ward = boardToken ? null : planDeathWard({ item: shaped ? shaped.item : item, hpAfter: update.hp,
        damage: hpWriteDamageToHp(update, meta), instantDeath: !!hpWriteInstantDeath(update) });
      if (ward) {
        reactionRecords.push(ward.record);
        update = withoutInstantDeath({ ...update, hp: ward.hp });
        hpOperations.push({ type: "condition:remove-instances",
          removals: ward.removeInstanceIds.map((instanceId) => ({ itemId: item.id, instanceId })) });
      }
      if (boardToken && update.hp <= 0 && !(Number(meta.hp) <= 0)) {
        planZeroHpSpellBoardToken(item, boardToken, hpOperations, zeroHpBoardTokenIds);
        continue;
      }
      const deathSaveFields = boardToken ? {} : planDeathSaveHpWrite(shaped ? shaped.item : item, update, hpOperations,
        instantDeathIds);
      // CAP-TEMP: the temporary hit points the write leaves, when it says them (quickHpCore.js).
      let tempHp = update.tempHp === undefined || update.tempHp === null ? null : hpWriteTempHp(update, meta);
      // Lotto W7e: Mass Polymorph's temporary hit points stay.
      const lockedTemp = boardToken ? null : lockedTemporaryHpWrite(item.id, meta, tempHp);
      if (lockedTemp) {
        tempHp = lockedTemp.tempHp;
        update = { ...update, tempHp, tempHpSourceId: undefined };
        reactionRecords.push(lockedTemp.record);
      }
      const tempHpField = tempHp === null ? null : quickHPTempHpPatchField(meta, tempHp);
      const tempHpRecord = tempHp === null ? null : hpWriteTempHpRecord(item.id, meta, update, tempHp);
      if (tempHpRecord) tempHpRecords.push(tempHpRecord);
      // Their source (lotto T3a): the pill of a grant that takes over the pool, none when none are left.
      const beforeTempHp = quickHPStateOf(meta).tempHp;
      const tempHpSource = tempHp === null ? null : quickHPTempHpSourceAfter({ beforeTemp: beforeTempHp, afterTemp: tempHp,
        currentSource: meta.tempHpSource, grantSource: update.tempHpSourceId });
      const tempHpSourceField = tempHpSource === null ? null : quickHPTempHpSourcePatchField(meta, tempHpSource);
      if (tempHp !== null) {
        tempHpAfterById.set(item.id, tempHp);
        const ending = boardToken ? null : tempHpSourcePillEnding(item, meta, beforeTempHp, tempHp, tempHpSource);
        if (ending) hpOperations.push(ending);
      }
      if (tempHpSource !== null) tempHpSourceAfterById.set(item.id, tempHpSource);
      // CAP-MAXHP: a write that already knows the pills of the command (a rest that ends Aid) is left as it is.
      hpPatches.push({ id: item.id, ...(update.maxHpAware === true ? { maxHpAware: true } : {}), fields: {
        hp: { value: update.hp, ...(update.expectedHP ? { expected: update.expectedHP } : {}) },
        hpMax: { value: update.hpMax, ...(update.expectedHPMax ? { expected: update.expectedHPMax } : {}) },
        ...(tempHpField ? { tempHp: tempHpField } : {}),
        ...(tempHpSourceField ? { tempHpSource: tempHpSourceField } : {}),
        ...deathSaveFields,
      } });
      // Damage the temporary hit points took is damage too (a charm that ends when the creature takes damage). A form
      // brought to 0 took damage, even when none is left for the creature's own HP.
      const before = quickHPStateOf(meta);
      if (operation.damageEnds !== false && update.sharedHpMirror !== true && !hpWriteIsRest(update)
        && Number.isFinite(Number(meta.hp))
        && (shaped || update.hp + hpWriteTempHp(update, meta) < before.hp + before.tempHp)) {
        const removals = resolveDamageEndsConditionRemovals(getConditionInstances(meta.conditions || {}))
          .map((instanceId) => ({ itemId: item.id, instanceId }));
        if (removals.length) hpOperations.push({ type: "condition:remove-instances", removals });
      }
      // Only a Samurai entering the extra turn with this very damage postpones unconsciousness.
      const delayed = plannedUpdate.delayUnconscious === LAST_STAND && operations.some(op=>
        op.type==="condition:add" && op.options?.effectId===LAST_STAND && op.targetIds.includes(item.id));
      if (delayed && (shaped || boardToken || update.hp!==0 || instantDeathIds.has(item.id)
        || beforeTempHp!==plannedUpdate.priorTempHp)) {
        return {status:EFFECTS_MUTATION_STATUS.CONFLICT,reason:"invalid-hp-target",conflicts:[{itemId:item.id}]};
      }
      if (!boardToken && !delayed && !deferRageConsequences(item.id,meta,update.hp,update.hpMax)) {
        planZeroHpConcentrationBreak(item, meta.hp, update.hp, hpOperations);
        planZeroHpGrappleRelease(item, meta.hp, update.hp, hpOperations, sceneItems);
      }
      item.metadata[META_KEY] = { ...meta, hp: update.hp, hpMax: update.hpMax, ...(tempHp === null ? {} : { tempHp }),
        ...(tempHpSource === null ? {} : { tempHpSource }) };
      if (!boardToken && !delayed) hpOperations.push({ type: "condition:reconcile-zero-hp", targetIds: [item.id] });
    }
  }
  // The HP written by a metadata patch (area consoles, reminders), unless the patch already writes the tally.
  // A copy: Death Ward may rewrite a patch's HP, never the caller's own list.
  metadataPatches = [...metadataPatches];
  for (const [patchIndex, plannedPatch] of metadataPatches.entries()) {
    let patch = plannedPatch;
    const hpField = patch?.fields?.hp;
    if (!hpField || hpField.mode === "assert" || hpField.mode === "delete"
      || Object.prototype.hasOwnProperty.call(patch.fields, DEATH_SAVES_FIELD)) continue;
    const item = hpItemsById.get(patch.id);
    const meta = item?.metadata?.[META_KEY] || {};
    // CAP-REACTION, lotto 2: Death Ward, as in the hp:set block above.
    let tempHpField = patch.fields.tempHp;
    // Lotto W7e: Mass Polymorph's temporary hit points stay: the patch leaves them, and their source.
    const lockedTemp = item && tempHpField && tempHpField.mode !== "assert"
      ? lockedTemporaryHpWrite(item.id, meta, tempHpField.mode === "delete" ? 0 : Number(tempHpField.value)) : null;
    if (lockedTemp) {
      const { tempHp: _tempHp, tempHpSource: _tempHpSource, ...fields } = patch.fields;
      patch = { ...patch, tempHpSourceId: undefined, fields };
      metadataPatches[patchIndex] = patch;
      tempHpField = undefined;
      reactionRecords.push(lockedTemp.record);
    }
    const patchTempHp = !tempHpField || tempHpField.mode === "assert" ? undefined
      : tempHpField.mode === "delete" ? 0 : Number(tempHpField.value);
    let patchWrite = { hp: Number(hpField.value), tempHp: patchTempHp, hpIntent: patch.hpIntent, hpIntents: patch.hpIntents };
    // An explicit grant can replace a larger pool. Surrendered points aren't damage.
    const replacement=patch.tempHpSourceId && patch.tempHpSourceId===patch.fields.tempHpSource?.value && patchTempHp>0;
    if (item && !replacement && checkRageActivity(meta.initiativeCard) && hpWriteDamage(patchWrite,meta)>0) rageDamage.add(item);
    const patchTempHpRecord = item && patchTempHp !== undefined && Number.isFinite(patchTempHp)
      ? hpWriteTempHpRecord(item.id, meta, patchWrite, patchTempHp) : null;
    if (patchTempHpRecord) tempHpRecords.push(patchTempHpRecord);
    // Their source (lotto T3a), as in the hp:set block above: the patch's grant source is patch.tempHpSourceId.
    if (item && patchTempHp !== undefined && Number.isFinite(patchTempHp)) {
      const beforeTempHp = quickHPStateOf(meta).tempHp;
      const source = replacement ? patch.tempHpSourceId : quickHPTempHpSourceAfter({ beforeTemp: beforeTempHp, afterTemp: patchTempHp,
        currentSource: meta.tempHpSource, grantSource: patch.tempHpSourceId });
      const sourceField = source === null || patch.fields.tempHpSource ? null : quickHPTempHpSourcePatchField(meta, source);
      if (sourceField) {
        patch = { ...patch, fields: { ...patch.fields, tempHpSource: sourceField } };
        metadataPatches[patchIndex] = patch;
      }
      tempHpAfterById.set(item.id, patchTempHp);
      if (source !== null) tempHpSourceAfterById.set(item.id, source);
      const ending = spellBoardTokenHpTarget(item) ? null : tempHpSourcePillEnding(item, meta, beforeTempHp, patchTempHp, source);
      if (ending) hpOperations.push(ending);
    }
    // Trasformazioni, lotto W5b: the return of the hp:set block above, on the patch's copy: its HP, its maximum (the
    // creature's own, with the expectation the patch had) and its intents.
    const fortitude=item && fortitudeResult(item,patchWrite,command,reactionRecords,hpOperations);
    if (fortitude==="stale") return {status:EFFECTS_MUTATION_STATUS.CONFLICT,reason:"stale-fortitude"};
    if (fortitude==="saved") {
      patchWrite={...patchWrite,hp:1};
      patch={...patch,fields:{...patch.fields,hp:{...hpField,value:1}}};
      metadataPatches[patchIndex]=patch;
    }
    const shaped = item && !spellBoardTokenHpTarget(item) && !hpWriteIsRest(patchWrite)
      ? transformationRevertedWrite(item, patchWrite, meta) : null;
    if (shaped) {
      const hpMaxField = patch.fields.hpMax;
      const hpMaxExpected = hpMaxField?.expected ? hpMaxField.expected : metadataFieldSnapshot(meta, "hpMax");
      patch = { ...patch, hpIntent: undefined, hpIntents: shaped.update.hpIntents, fields: { ...patch.fields,
        hp: { ...hpField, value: shaped.update.hp }, hpMax: { value: shaped.update.hpMax, expected: hpMaxExpected } } };
      metadataPatches[patchIndex] = patch;
      patchWrite = { hp: shaped.update.hp, tempHp: patchTempHp, hpIntents: shaped.update.hpIntents };
      reactionRecords.push(shaped.revert.record);
      hpOperations.push(transformationRevertRemoval(item.id, shaped.revert));
      revertedIds.add(item.id);
    }
    const hpItem = shaped ? shaped.item : item;
    const hpMeta = shaped ? shaped.meta : meta;
    const ward = item && !spellBoardTokenHpTarget(item) ? planDeathWard({ item: hpItem, hpAfter: patchWrite.hp,
      damage: hpWriteDamageToHp(patchWrite, hpMeta), instantDeath: !!hpWriteInstantDeath(patchWrite) }) : null;
    if (ward) {
      reactionRecords.push(ward.record);
      patch = { ...withoutInstantDeath(patch), fields: { ...patch.fields, hp: { ...hpField, value: ward.hp } } };
      metadataPatches[patchIndex] = patch;
      hpOperations.push({ type: "condition:remove-instances",
        removals: ward.removeInstanceIds.map((instanceId) => ({ itemId: item.id, instanceId })) });
    }
    const hp = Number(patch.fields.hp.value);
    const hpMax = Number(patch.fields.hpMax?.mode === "assert" ? meta.hpMax : patch.fields.hpMax?.value ?? meta.hpMax);
    if (!item || !Number.isFinite(hp) || !Number.isFinite(hpMax)) continue;
    // A spell's token never has death saves (its own HP writers remove it at 0 HP).
    if (spellBoardTokenHpTarget(item)) continue;
    const deathSaveFields = planDeathSaveHpWrite(hpItem, { hp, hpMax, tempHp: patchTempHp, hpIntent: patch.hpIntent,
      hpIntents: patch.hpIntents }, hpOperations, instantDeathIds);
    if (Object.keys(deathSaveFields).length) hpPatches.push({ id: patch.id, fields: deathSaveFields });
    if (!deferRageConsequences(item.id,hpMeta,hp,hpMax)) {
      planZeroHpConcentrationBreak(item, hpMeta.hp, hp, hpOperations);
      planZeroHpGrappleRelease(item, hpMeta.hp, hp, hpOperations, sceneItems);
    }
    // After a return, Privo di sensi follows the creature's own HP (the writer's own, read on the form, goes below).
    if (shaped) {
      item.metadata[META_KEY] = { ...hpMeta, hp, hpMax };
      hpOperations.push({ type: "condition:reconcile-zero-hp", targetIds: [item.id] });
    }
  }
  // Use the effective HP after transformations and Death Ward, for both HP writers.
  // The token itself is removed only after the usual patch preconditions are checked.
  for (const {id,fields} of [...hpPatches,...metadataPatches]) {
    const damaged=sceneItems.find(t=>t.id===id)?.metadata?.[META_KEY];
    const steed=damaged?.spellPack;
    if(["simulacrum","unseen-servant","project-image"].includes(steed?.spellId) &&
       fields.hp?.mode!=="assert" && fields.hp?.value===0)
      hpOperations.push({type:"spell:remove-requested",targetIds:[steed.casterId],instanceId:steed.instanceId});
    if(steed?.spellId==="phantom-steed" && !steed.detached &&
        ["hp","tempHp"].some(k=>fields[k] && fields[k].mode!=="assert" && (fields[k].value??0)<damaged[k]))
      hpOperations.push({type:"spell:remove-instance",targetIds:[steed.casterId],instanceId:steed.instanceId});
    if (fields.hp?.mode==="assert" || fields.hp?.value!==0) continue;
    const source=sceneItems.find(i=>i.id===id);
    const ending=wardingBondEnd(source,fields.hp.value,sceneItems);
    if (ending) {
      hpOperations.push({ type: "condition:remove-instances", removals: ending.removals });
      reactionRecords.push(ending.record);
    }
    const spirit=source?.metadata?.[META_KEY];
    if (spirit?.spellSpirit) {
      const { fallenSpirit } = await import("./spellSpirit.js");
      hpOperations.push(...fallenSpirit(source,sceneItems));
    }
    const hound=spirit?.shadowHound;
    const target=hound ? sceneItems.find(i=>i.id===hound.targetId) : source;
    const marks=getConditionInstances(target?.metadata?.[META_KEY]?.conditions || {}).filter(c=>
      c.effectId===SHADOW_HOUND && c.active!==false && (!hound || (c.sourceId===hound.sourceId &&
        c.parentEffectId===hound.instanceId && c.mechanics?.houndId===id)));
    if (marks.length) hpOperations.push({type:"condition:remove-instances",
      removals:marks.map(c=>({itemId:target.id,instanceId:c.id}))});
    const link=spirit?.wildfireSpirit;
    if (!link?.instanceId || !link.sourceId || !(spirit.hp>0)) continue;
    const owner=hpItemsById.get(link.sourceId)?.metadata?.[META_KEY];
    const parent=getConditionInstances(owner?.conditions || {}).find(c=>c.effectId===FIRE_SPIRIT &&
      c.sourceId===link.sourceId && c.parentEffectId===link.instanceId && c.mechanics?.wildfireId===id && c.active!==false);
    if (parent) hpOperations.push({type:"condition:remove-instances",
      removals:[{itemId:link.sourceId,instanceId:parent.id}]});
  }
  // A new drop gets a new Relentless Rage choice, including after a natural 20.
  const recovered=new Set();
  for (const patch of [...hpPatches,...metadataPatches]) {
    if (!(patch.fields?.hp?.value>0) || recovered.has(patch.id)) continue;
    recovered.add(patch.id);
    const pills=getConditionInstances(hpItemsById.get(patch.id)?.metadata?.[META_KEY]?.conditions || {});
    const removals=pills.filter(c=>c.effectId===BEYOND).map(c=>({itemId:patch.id,instanceId:c.id}));
    if (removals.length) hpOperations.push({type:"condition:remove-instances",removals});
  }
  if (rageDamage.size) {
    const turn = (await OBR.scene.getMetadata())?.[`${ID}/state`];
    if (!canPrepare()) return {status:EFFECTS_MUTATION_STATUS.REJECTED,reason:"stale-after-rage-damage"};
    for (const item of rageDamage) {
      const fields = rageActivityFields(item.id,item.metadata[META_KEY],turn);
      if (fields.rageActivity) hpPatches.push({id:item.id,fields});
    }
  }
  // Trasformazioni, lotto W5b: a writer that saw the form at 0 HP added Privo di sensi; the creature is back with its own
  // HP, and the coordinator's reconcile above decides.
  if (revertedIds.size) {
    for (let index = hpOperations.length - 1; index >= 0; index -= 1) {
      const operation = hpOperations[index];
      if (operation?.type !== "condition:add" || operation.options?.type !== ZERO_HP_UNCONSCIOUS_TYPE) continue;
      const targetIds = uniqueIds(operation.targetIds).filter((id) => !revertedIds.has(id));
      if (targetIds.length) hpOperations[index] = { ...operation, targetIds };
      else hpOperations.splice(index, 1);
    }
  }
  // Lotto W7e: dead in a Mass Polymorph form, the creature is back to its own.
  for (const id of instantDeathIds) hpOperations.push(...temporaryFormPillRemovals(id, hpItemsById.get(id)?.metadata?.[META_KEY]));
  // Instant death: Morto, not Privo di sensi (neither the coordinator's nor one a writer adds with its HP, as a
  // reminder's damage does).
  // A writer may have requested the automatic pill directly (spell areas and reminders).
  if (instantDeathIds.size || awaitingSave.size) {
    for (let index = hpOperations.length - 1; index >= 0; index -= 1) {
      const operation = hpOperations[index];
      const zeroHpUnconscious = operation?.type === "condition:add"
        && operation.options?.type === ZERO_HP_UNCONSCIOUS_TYPE;
      if (operation?.type !== "condition:reconcile-zero-hp" && !zeroHpUnconscious) continue;
      const targetIds = uniqueIds(operation.targetIds).filter((id) => !instantDeathIds.has(id) && !awaitingSave.has(id));
      if (targetIds.length) hpOperations[index] = { ...operation, targetIds };
      else hpOperations.splice(index, 1);
    }
  }
  const carriageEjections = [];
  const carriageLifts = [];
  const preparedOperations = expandStateDependentOperations(
    hpOperations,
    hpProjectedItems,
    { carriageEjections, carriageLifts },
  ).map(prepareOperation).filter((operation) => operation.type);
  if (preparedOperations.some((op) => op.type === "operation:conflict")) {
    const conflictOp = preparedOperations.find((op) => op.type === "operation:conflict");
    return {
      status: EFFECTS_MUTATION_STATUS.CONFLICT,
      reason: conflictOp.reason || "operation-conflict",
      conflicts: [conflictOp],
    };
  }
  const classFeatureStateOperations = preparedOperations
    .filter(isClassFeatureStateMutationOperation);
  const effectsOperations = preparedOperations
    .filter((operation) => !isClassFeatureStateMutationOperation(operation));
  const classFeatureStateSourceIds = new Set(
    classFeatureStateOperations.map((operation) => String(operation.sourceId || "").trim()),
  );
  const duplicateClassFeatureStatePatches = (Array.isArray(command.metadataPatches)
    ? command.metadataPatches
    : [])
    .filter((patch) => classFeatureStateSourceIds.has(String(patch?.id || "").trim()))
    // A companion rest checks the bond and restores the Ranger's resources together.
    // Read guards are checked again at commit and do not write the field.
    .filter((patch) => patch?.fields?.[CLASS_FEATURE_STATE_FIELD]?.mode !== "assert")
    .filter((patch) => Object.prototype.hasOwnProperty.call(
      patch?.fields || {},
      CLASS_FEATURE_STATE_FIELD,
    ));
  if (duplicateClassFeatureStatePatches.length) {
    return {
      status: EFFECTS_MUTATION_STATUS.CONFLICT,
      conflicts: duplicateClassFeatureStatePatches.map((patch) => ({
        itemId: String(patch?.id || "").trim() || null,
        field: CLASS_FEATURE_STATE_FIELD,
        reason: "duplicate-class-feature-state-writer",
      })),
    };
  }
  const classFeatureStatePlan = planClassFeatureStateMutations(
    sceneItems,
    classFeatureStateOperations,
    { metadataKey: META_KEY },
  );
  if (classFeatureStatePlan?.status) return classFeatureStatePlan;
  // A monk spell or discipline paid during the action. Record eligibility with the same undoable spend.
  const kiActions = classFeatureStateOperations.filter(op => (op.kiAction || op.kiBonus) && op.adjustment?.delta < 0);
  if (kiActions.length) {
    const {kiActionTurn,monkBonusPlan} = await import("./monkTurn.js");
    const turn = (await OBR.scene.getMetadata())?.[`${ID}/state`];
    if (!canPrepare()) return {status:EFFECTS_MUTATION_STATUS.REJECTED,reason:"stale-after-ki-action"};
    for (const {sourceId,kiBonus} of kiActions) {
      const item = sceneItems.find(actor=>actor.id===sourceId);
      const patch = classFeatureStatePlan.patches.find(p=>p.id===sourceId);
      const bonus = item && kiBonus && monkBonusPlan(item,turn,kiBonus);
      if (bonus?.reason) return {status:EFFECTS_MUTATION_STATUS.REJECTED,reason:bonus.reason};
      const monkTurn = item && patch && (kiBonus ? bonus?.next : kiActionTurn(item,turn));
      if (!monkTurn) continue;
      const meta = item.metadata?.[META_KEY] || {};
      patch.fields.pcAttackState = {mode:"set",expected:metadataFieldSnapshot(meta,"pcAttackState"),
        value:{...meta.pcAttackState,version:1,monkTurn:{...monkTurn,immediate:false}}};
    }
  }
  const planOptions = {
    knownConditionNames: CONDITION_LIST,
    maxCustomConditions: 3,
  };
  const camouflage=camouflageChanges(sceneItems,command,effectsOperations);
  if (camouflage) effectsOperations.unshift(prepareOperation(camouflage));
  // CAP-MAXHP, decision M9: a bonus to the maximum only where the coordinator writes the hit points.
  effectsOperations.splice(0, effectsOperations.length, ...withMaxHpTargetsChecked(effectsOperations, sceneItems));
  // Trasformazioni, decision G25: the same for a form's hit points.
  effectsOperations.splice(0, effectsOperations.length, ...withTransformationTargetsChecked(effectsOperations, sceneItems));
  let plan = buildEffectsMutationPlan(
    sceneItems.map(normalizedSceneItem),
    effectsOperations,
    planOptions,
  );
  if(sceneItems.some(t=>t.metadata?.[META_KEY]?.spellPack?.bond==="homunculus")){
    const {homunculusEnd}=await import("./summonHomunculus.js");
    const end=homunculusEnd(sceneItems,plan,[...hpPatches,...metadataPatches]);
    if(end.length){
      effectsOperations.push(...end.map(op=>prepareOperation(op)));
      plan=buildEffectsMutationPlan(sceneItems.map(normalizedSceneItem),effectsOperations,planOptions);
    }
  }
  const brokenPanache=panacheBreaks(sceneItems,command.history?.payload?.causality,plan.changes,command.sourceId);
  if (brokenPanache.length) {
    effectsOperations.push(prepareOperation({type:"condition:remove-instances",removals:brokenPanache}));
    plan=buildEffectsMutationPlan(sceneItems.map(normalizedSceneItem),effectsOperations,planOptions);
  }
  // CAP-CARRIAGE (decisions H-3 and H-4 of 12/11/2026): who a zone lets go comes down in this command; a fall adds its
  // pill, so the plan is built again with it (zoneLandingCore.js). Only a command that takes such a pill off reads more.
  const zoneLandings = await planCommandZoneLandings(plan, sceneItems, command);
  if (!canPrepare()) return { status: EFFECTS_MUTATION_STATUS.REJECTED, reason: "stale-after-zone-landings" };
  const fallOperations = zoneLandings
    .map((landing) => zoneFallConditionOperation({ targetId: landing.id, heightText: landing.heightText, dice: landing.dice }))
    .filter(Boolean)
    .map(prepareOperation);
  const returns = etherealReturns(plan.changes, sceneItems, OBR);
  if (returns) {
    const pending = await returns;
    if (!canPrepare()) return { status: EFFECTS_MUTATION_STATUS.REJECTED, reason: "stale-after-ethereal-return" };
    fallOperations.push(...pending.map(prepareOperation));
  }
  if (fallOperations.length) {
    effectsOperations.push(...fallOperations);
    plan = buildEffectsMutationPlan(sceneItems.map(normalizedSceneItem), effectsOperations, planOptions);
  }
  // CAP-TEMP, lotto T3a: the temporary hit points of a pill that ends in this command go with it ("for the duration":
  // False Life, Armor of Agathys, Heroism), unless the command gave others. A patch of this command that writes them
  // is rewritten, so the last word is theirs being gone.
  const tempHpExpiryPatches = [];
  for (const change of Array.isArray(plan.changes) ? plan.changes : []) {
    const original = sceneItems.find((entry) => entry?.id === change?.id)?.metadata?.[META_KEY] || {};
    const source = String(tempHpSourceAfterById.has(change.id) ? tempHpSourceAfterById.get(change.id) : original.tempHpSource || "")
      .trim();
    const tempHp = tempHpAfterById.has(change.id) ? tempHpAfterById.get(change.id) : quickHPStateOf(original).tempHp;
    if (!source || !(tempHp > 0)) continue;
    if (!activeConditionIds(change.before?.conditions).has(source) || activeConditionIds(change.after?.conditions).has(source)) continue;
    let written = 0;
    for (const list of [hpPatches, metadataPatches]) {
      for (const [index, patch] of list.entries()) {
        if (patch?.id !== change.id || !patch.fields?.tempHp) continue;
        list[index] = { ...patch, fields: { ...patch.fields, tempHp: { mode: "delete" }, tempHpSource: { mode: "delete" } } };
        written += 1;
      }
    }
    if (!written) {
      const fields = {
        ...(quickHPTempHpPatchField(original, 0) ? { tempHp: quickHPTempHpPatchField(original, 0) } : {}),
        ...(quickHPTempHpSourcePatchField(original, "") ? { tempHpSource: quickHPTempHpSourcePatchField(original, "") } : {}),
      };
      // The old encoding (hp above hpMax) keeps its temporary hit points in hp: they go with the HP brought to hpMax.
      const state = quickHPStateOf(original);
      if (Number(original.hp) > state.hp) fields.hp = { value: state.hp };
      if (Object.keys(fields).length) tempHpExpiryPatches.push({ id: change.id, fields });
    }
    tempHpRecords.push({ id: change.id, before: tempHp, after: 0, mode: "expired" });
  }
  // CAP-MAXHP, lotto X1 (docs/PIANO_CAP_MAXHP.md): the maximum of a pill that arrives or ends, written in this command over
  // what it already writes (planCommandMaxHpWrites). A creature it raises from 0 HP leaves Privo di sensi: the plan is
  // built again with that, as for the falls above.
  // Trasformazioni, lotto W5b (§5.3): the forms that arrive, change or end in this command go first; a form that arrives
  // keeps its stash on its pill, so the plan is built again with it.
  const transformationPlan = planCommandTransformationWrites({ plan, sceneItems,
    patchLists: [hpPatches, metadataPatches, tempHpExpiryPatches],
    revertedInstanceIds: transformationRevertedInstanceIds(preparedOperations) });
  if (transformationPlan.operations.length) {
    effectsOperations.push(...transformationPlan.operations);
    plan = buildEffectsMutationPlan(sceneItems.map(normalizedSceneItem), effectsOperations, planOptions);
  }
  reactionRecords.push(...transformationPlan.records);
  // Lotto W7e: Mass Polymorph's temporary hit points, with its pill.
  const temporaryFormPlan = planCommandTemporaryFormWrites({ plan, sceneItems,
    patchLists: [hpPatches, metadataPatches, tempHpExpiryPatches] });
  reactionRecords.push(...temporaryFormPlan.records);
  tempHpRecords.push(...temporaryFormPlan.tempHpRecords);
  const maxHpPlan = planCommandMaxHpWrites({ plan, sceneItems, patchLists: [hpPatches, metadataPatches, tempHpExpiryPatches],
    skipIds: transformationPlan.handledIds });
  if (maxHpPlan.riseOperations.length) {
    effectsOperations.push(...maxHpPlan.riseOperations);
    plan = buildEffectsMutationPlan(sceneItems.map(normalizedSceneItem), effectsOperations, planOptions);
  }
  // Remove the parent in this command so its children, exhaustion and Undo follow it.
  const endedRages = [];
  for (const change of plan.changes || []) {
    if (!change.fields?.conditions) continue;
    const rage = change.after.conditions.find(c=>c.type==="class-feature" && c.effectId==="barbaro-ira");
    if (rage && rageEnds(change.after.conditions,hpItemsById.get(change.id)?.metadata?.[META_KEY]?.initiativeCard))
      endedRages.push({itemId:change.id,instanceId:rage.id});
  }
  if (endedRages.length) {
    effectsOperations.push(prepareOperation({type:"condition:remove-instances",removals:endedRages}));
    plan = buildEffectsMutationPlan(sceneItems.map(normalizedSceneItem),effectsOperations,planOptions);
  }
  // Also covers manual dismissal or expiry while the table is deciding the save.
  const fallen=[],expired=[],deaths=[];
  for (const change of plan.changes || []) {
    if (!change.fields?.conditions) continue;
    const meta=hpItemsById.get(change.id)?.metadata?.[META_KEY];
    if (meta?.hp!==0 || recovered.has(change.id)) continue;
    const before=getConditionInstances(meta.conditions || {});
    if (beyondDeath(meta,before)) {
      if (beyondDeath(meta,change.after.conditions)) continue;
      for (const c of change.after.conditions) {
        if (c.effectId===BEYOND) expired.push({itemId:change.id,instanceId:c.id});
      }
      if (deathDeferred(meta,before) && !change.after.conditions.some(c=>c.condition==="Morto")) {
        deaths.push(change.id);
        continue;
      }
    } else if (!rageSavePending(meta,before)) continue;
    if (resolveZeroHPUnconsciousAction(meta,change.after.conditions).add) fallen.push(change.id);
  }
  if (expired.length) effectsOperations.push(prepareOperation({type:"condition:remove-instances",removals:expired}));
  for (const id of deaths) effectsOperations.push(prepareOperation(deathSaveConditionOperation(id,"Morto","Ira Imperitura · fine Ira a 0 PF dopo tre fallimenti")));
  if (fallen.length || deaths.length || expired.length) {
    if (fallen.length) effectsOperations.push(prepareOperation({type:"condition:add",targetIds:fallen,conditionName:"Privo di sensi",
      options:{type:ZERO_HP_UNCONSCIOUS_TYPE,expiry:{mode:"manual"}}}),
      prepareOperation({type:"condition:automate",subjectIds:fallen}));
    if (deaths.length) effectsOperations.push(prepareOperation({type:"condition:automate",subjectIds:deaths}));
    plan=buildEffectsMutationPlan(sceneItems.map(normalizedSceneItem),effectsOperations,planOptions);
  }
  // Enmity also ends on a drop to zero when the target can remain conscious.
  const drops=new Set([...hpPatches,...metadataPatches].filter(p=>p.fields?.hp?.value===0).map(p=>p.id));
  const endedOaths=[];
  const affected=new Map();
  for (const id of drops) affected.set(id,getConditionInstances(hpItemsById.get(id)?.metadata?.[META_KEY]?.conditions || {}));
  for (const change of plan.changes || []) {
    if (change.fields?.conditions) affected.set(change.id,change.after.conditions);
  }
  for (const [itemId,pills] of affected) {
    if (hasEffectiveCondition(pills,"Morto")) {
      for (const ending of forgeEnding(sceneItems,itemId)) endedOaths.push(...ending.removals);
    }
    if (!pills.some(c=>c.effectId===SACRED_WEAPON || c.effectId===ENMITY)) continue;
    const unconscious=hasEffectiveCondition(pills,"Privo di sensi") || hasEffectiveCondition(pills,"Morto");
    for (const c of pills) {
      if (c.type!=="class-feature") continue;
      if ((c.effectId===SACRED_WEAPON && unconscious) || (c.effectId===ENMITY && (unconscious || drops.has(itemId))))
        endedOaths.push({itemId,instanceId:c.id});
    }
  }
  if (endedOaths.length) {
    effectsOperations.push(prepareOperation({type:"condition:remove-instances",removals:endedOaths}));
    plan=buildEffectsMutationPlan(sceneItems.map(normalizedSceneItem),effectsOperations,planOptions);
  }
  const packs=sceneItems.filter(i=>i.metadata?.[META_KEY]?.spellPack);
  if(packs.length){
    const {packClock}=await import("./summonControl.js");
    const clock=packClock(packs,plan,roundTick,operations);
    if(clock.expired.length)plan.expiredPack=clock.expired;
    if(clock.escaped.length)plan.escapedPack=clock.escaped;
    metadataPatches=[...metadataPatches,...clock.patches];
  }
  const patchedPlan = applyMetadataPatchesToPlan(
    plan,
    sceneItems,
    [
      ...hpPatches,
      ...metadataPatches,
      ...tempHpExpiryPatches,
      ...transformationPlan.patches,
      ...temporaryFormPlan.patches,
      ...maxHpPlan.patches,
      ...classFeatureStatePlan.patches,
    ],
  );
  if (patchedPlan?.status) return patchedPlan;
  plan.sharedHpGroups = sharedHpGroups;
  // CAP-TEMP: what the command did to the temporary hit points, for the combat log (History payload.tempHp).
  if (tempHpRecords.length) plan.tempHpChanges = tempHpRecords;
  if (reactionRecords.length) plan.reactionRecords = reactionRecords;
  if (bossLinkNotices.length) plan.bossLinkNotices = bossLinkNotices;
  if (zeroHpBoardTokenIds.size) plan.zeroHpBoardTokenIds = [...zeroHpBoardTokenIds];
  if (carriageEjections.length) plan.carriageEjections = carriageEjections;
  if (zoneLandings.length) plan.zoneLandings = zoneLandings;
  if (carriageLifts.length) plan.carriageLifts = carriageLifts;
  plan.classFeatureMutationResults = classFeatureStatePlan.results;
  plan.mutationId = mutationId;
  plan.scannedItems = sceneItems.length;
  plan.skipClassFeatureReconcileIds = preparedOperations
    .filter((operation) => operation.type === "condition:remove-instances")
    .flatMap((operation) => (Array.isArray(operation.removals) ? operation.removals : []))
    .filter((removal) => removal?.skipClassFeatureReconcile === true)
    .map((removal) => String(removal.instanceId || "").trim())
    .filter(Boolean);
  const removedClassFeatureConditions = removedClassFeatureConditionsForPlan(plan);
  if (removedClassFeatureConditions.length) {
    const { reconcileClassFeatureActivationsAfterConditionRemoval } =
      await import("./classFeatureRuntime.js");
    if (!canPrepare()) {
      return { status: EFFECTS_MUTATION_STATUS.REJECTED, reason: "stale-before-class-feature-plan" };
    }
    const reconciliation = await reconcileClassFeatureActivationsAfterConditionRemoval(
      removedClassFeatureConditions,
      {
        returnDetails: true,
        isCurrent: canPrepare,
        sourceItems: projectedSceneItems(sceneItems, plan),
      },
    );
    if (!canPrepare()) {
      return { status: EFFECTS_MUTATION_STATUS.REJECTED, reason: "stale-after-class-feature-plan" };
    }
    mergeClassFeatureReconciliation(plan, reconciliation?.details || []);
  }

  // Ordinary monsters die at zero without a Morto pill. PCs and recurring allies still roll death saves.
  // Read the final HP after wards, form changes and temporary hit points.
  const newDeaths=plan.changes.filter(c=>{
    if (c.fields?.conditions && hasEffectiveCondition(c.after.conditions,"Morto"))
      return !hasEffectiveCondition(c.before.conditions,"Morto");
    if (!c.metadataFields?.hp || !(c.beforeMetadata.hp?.value>0) || c.afterMetadata.hp?.value!==0) return false;
    const item=sceneItems.find(i=>i.id===c.id);
    const meta=item?.metadata?.[META_KEY];
    return !!meta && !rollsDeathSaves(meta) && !spellBoardTokenHpTarget(item) &&
      !hasEffectiveCondition(c.before.conditions,"Morto") && !hasEffectiveCondition(c.after.conditions,"Stabile") &&
      !hasEffectiveCondition(c.after.conditions,"Privo di sensi");
  }).map(c=>c.id);
  for (const id of newDeaths) {
    const change = plan.changes.find(c => c.id === id);
    if (!change.before.conditions?.some(c => c.active !== false && c.effectId === "buff:wild-magic-91-92:reincarnate")) continue;
    (plan.reincarnations ??= []).push(sceneItems.find(i => i.id === id)?.name || "Stregone");
  }
  if (newDeaths.length && sceneItems.some(i=>i.metadata?.[META_KEY]?.initiativeCard?.characterBuild?.some?.(c=>
      c.subclassId==="druido-circolo-della-fiamma" && c.level>=10))) {
    const [{flamesAtDeath},dpi,scale,scene]=await Promise.all([import("./druidFlames.js"),OBR.scene.grid.getDpi(),
      OBR.scene.grid.getScale(),OBR.scene.getMetadata()]);
    if (!canPrepare()) return {status:EFFECTS_MUTATION_STATUS.REJECTED,reason:"stale-after-read"};
    const round=Number(scene?.[ID+"/state"]?.round)||1;
    const patches=flamesAtDeath(sceneItems,newDeaths,{dpi,scale},round,createId).map(({id,flames})=>{
      const meta=sceneItems.find(i=>i.id===id).metadata[META_KEY];
      const expected=metadataFieldSnapshot(meta,"wildfireFlames");
      const change=plan.changes.find(c=>c.id===id);
      const kept=change?.metadataFields?.wildfireFlames ? change.afterMetadata.wildfireFlames?.value : meta.wildfireFlames;
      return {id,fields:{wildfireFlames:{mode:"set",expected,value:[...(Array.isArray(kept)?kept:[]),...flames]}}};
    });
    const applied=applyMetadataPatchesToPlan(plan,sceneItems,patches);
    if (applied.status) return applied;
  }
  // The snapshot used to plan a simultaneous hit must still match at removal.
  if (packs.length && (plan.expiredPack || command.sideEffects?.some(d=>["pack:cast","pack:manage"].includes(d?.type)) ||
      plan.changes.some(c=>c.before?.spells?.some(p=>p.castContext?.pack) ||
      ((c.metadataFields?.hp || c.metadataFields?.hpMax) && packs.some(t=>t.id===c.id && t.metadata[META_KEY].spellPack.bond)) ||
      (c.fields?.conditions && packs.some(t=>t.metadata[META_KEY].spellPack.casterId===c.id || t.id===c.id)) ||
      (c.metadataFields?.hp && c.afterMetadata.hp?.value===0 && packs.some(t=>t.id===c.id))))) plan.packSnapshots=packs;
  if (plan.changes.some(c=>c.before?.spells?.some(p=>p.castContext?.summon?.origin==="created"))) {
    plan.spiritSnapshots=sceneItems.filter(i=>i.metadata?.[META_KEY]?.spellSpirit);
  }
  if (plan.changes.some(c=>c.fields?.conditions && c.before?.conditions?.some(p=>p.mechanics?.wildfireId))) {
    plan.wildfireSnapshots=sceneItems.filter(i=>i.metadata?.[META_KEY]?.wildfireSpirit);
  }
  if (plan.changes.some(c=>c.fields?.conditions && c.before?.conditions?.some(p=>p.mechanics?.houndId))) {
    plan.houndSnapshots=sceneItems.filter(i=>i.metadata?.[META_KEY]?.shadowHound);
  }
  for (const change of plan.changes) {
    if (!change.metadataFields?.[CLASS_FEATURE_STATE_FIELD]) continue;
    const item = sceneItems.find(i => i.id === change.id);
    const visuals = wizardVisualChanges(item, change, mutationId);
    if (visuals.length) change.externalMetadata = visuals;
    if (change.wizardWard) {
      const projection = classFeatureStateOperations.find(op => op.sourceId === change.id && op.projectedWard);
      if (projection) change.wizardWard.projection = projection.projectedWard;
    }
  }
  mutationStats.plans += 1;
  mutationStats.commands += preparedOperations.length;
  mutationStats.changedItems += plan.changedIds.length;
  mutationStats.lastPlan = {
    mutationId,
    commands: preparedOperations.map((operation) => operation.type),
    changedIds: [...plan.changedIds],
    scannedItems: sceneItems.length,
  };
  effectsDiagnostics.event("mutation:plan", {
    mutationId,
    commands: preparedOperations.map((operation) => operation.type),
    changedItems: plan.changedIds.length,
    scannedItems: sceneItems.length,
  });
  return plan;
}

const updateSceneItemsForUndo = (...args) => OBR.scene.items.updateItems(...args);

async function commitEffectsMutationPlan(plan, { isCurrent = null } = {}) {
  const canCommit = () => typeof isCurrent !== "function" || isCurrent();
  if (!backgroundServiceMounted) throw new Error("effects-commit-requires-background-runtime");
  if (!canCommit()) return [];
  const changes = Array.isArray(plan?.changes) ? plan.changes : [];
  const mutationId = String(plan?.mutationId || createId("effects-mutation"));
  if (!changes.length) {
    mutationStats.noChange += 1;
    effectsDiagnostics.event("mutation:no-change", { mutationId });
    return { changedIds: [], committed: false };
  }

  const byId = new Map(changes.map((change) => [change.id, change]));
  const changedIds = [...byId.keys()];
  const assertions = Array.isArray(plan.metadataAssertions) ? plan.metadataAssertions : [];
  const ids = uniqueIds([...changedIds, ...assertions.map(assertion => assertion.id)]);
  let writeAuthorized = false;
  try {
    if (!canCommit()) {
      return {
        status: EFFECTS_MUTATION_STATUS.REJECTED,
        reason: "stale-before-effects-write",
        committed: false,
        changedIds: [],
      };
    }
    mutationStats.updateCalls += 1;
    mutationStats.requestedItems += ids.length;
    await OBR.scene.items.updateItems(ids, (drafts) => {
      if (!canCommit()) return;
      const conflicts = [];
      const draftsById = new Map(drafts.map((item) => [item.id, item]));
      for (const assertion of assertions) {
        const item = draftsById.get(assertion.id);
        if (!item) { conflicts.push({ itemId: assertion.id, reason: "missing-item" }); continue; }
        const snapshot = isDraft(item) ? current(item) : item;
        if (!metadataSnapshotMatches(metadataFieldSnapshot(snapshot.metadata?.[META_KEY], assertion.field), assertion.expected)) {
          conflicts.push({ itemId: assertion.id, field: assertion.field });
        }
      }
      for (const change of changes) {
        const item = draftsById.get(change.id);
        if (!item) {
          conflicts.push({ itemId: change.id, reason: "missing-item" });
          continue;
        }
        // SDK updateItems supplies Immer drafts. Snapshot the current draft
        // for validation: shallow condition normalization can retain nested
        // proxies (e.g. saveReminder), which structuredClone cannot accept.
        const snapshot = isDraft(item) ? current(item) : item;
        const actual = normalizedSceneItem(snapshot);
        for (const field of Object.keys(change.fields || {}).filter((key) => change.fields[key])) {
          if (!historyUndoSame(actual[field], change.before[field])) conflicts.push({ itemId: item.id, field });
        }
        for (const field of Object.keys(change.metadataFields || {})) {
          const expected = change.commitBeforeMetadata?.[field] || change.beforeMetadata?.[field];
          if (!metadataSnapshotMatches(metadataFieldSnapshot(snapshot.metadata?.[META_KEY], field), expected)) {
            conflicts.push({ itemId: item.id, field });
          }
        }
        for (const patch of change.externalMetadata || []) {
          if (!metadataSnapshotMatches(metadataFieldSnapshot(snapshot.metadata, patch.metadataKey), patch.before))
            conflicts.push({ itemId: item.id, field: patch.metadataKey });
        }
      }
      if (conflicts.length) {
        const error = new Error("stale-effects-plan");
        error.conflicts = conflicts;
        throw error;
      }
      writeAuthorized = true;
      for (const item of drafts) {
        const change = byId.get(item.id);
        if (!change) continue;
        const meta = { ...(item.metadata?.[META_KEY] || {}) };
        if (change.fields?.spells) {
          meta[SPELLS_META_KEY] = clone(change.after.spells || []);
        }
        if (change.fields?.concentrations) {
          meta[CONC_META_KEY] = clone(change.after.concentrations || {});
        }
        if (change.fields?.conditions) {
          const instances = clone(change.after.conditions || []);
          if (instances.length) {
            meta.conditions = {
              version: EFFECTS_MUTATION_CONDITION_VERSION,
              instances,
            };
          } else {
            delete meta.conditions;
          }
        }
        for (const [field, descriptor] of Object.entries(change.afterMetadata || {})) {
          if (!change.metadataFields?.[field]) continue;
          if (descriptor?.present) meta[field] = clone(descriptor.value);
          else delete meta[field];
        }
        item.metadata = { ...(item.metadata || {}), [META_KEY]: meta };
        for (const patch of change.externalMetadata || []) {
          if (patch.after.present) item.metadata[patch.metadataKey] = clone(patch.after.value);
          else delete item.metadata[patch.metadataKey];
        }
      }
    });
    if (!writeAuthorized) {
      return {
        status: EFFECTS_MUTATION_STATUS.REJECTED,
        reason: "stale-before-effects-write",
        committed: false,
        changedIds: [],
      };
    }
    mutationStats.commits += 1;
    effectsDiagnostics.event("mutation:commit", {
      mutationId,
      updateCalls: 1,
      changedItems: changedIds.length,
    });
    return { changedIds, committed: true };
  } catch (error) {
    if (error?.message === "stale-effects-plan" && !writeAuthorized) {
      return { status: EFFECTS_MUTATION_STATUS.CONFLICT, reason: "stale-effects-plan", committed: false, conflicts: error.conflicts };
    }
    if (writeAuthorized && canCommit()) {
      // A rejected SDK response is not proof that the draft was not applied.
      // Keep the lane occupied while recovering the actual committed values;
      // never replay a possibly committed action or discard its History plan.
      let actualItems;
      while (canCommit()) {
        try { actualItems = await OBR.scene.items.getItems(ids); break; }
        catch { await new Promise((resolve) => setTimeout(resolve, 250)); }
      }
      if (canCommit() && actualItems) {
        const actualById = new Map(actualItems.map((item) => [item.id, item]));
        const recovered = [];
        for (const change of changes) {
          const item = actualById.get(change.id);
          if (!item) continue;
          const actual = normalizedSceneItem(item);
          const next = { ...change, fields: {}, metadataFields: {}, after: { ...change.after }, afterMetadata: {} };
          for (const field of Object.keys(change.fields || {}).filter((key) => change.fields[key])) {
            if (historyUndoSame(actual[field], change.before[field])) continue;
            next.fields[field] = true;
            next.after[field] = clone(actual[field]);
          }
          for (const field of Object.keys(change.metadataFields || {})) {
            const value = metadataFieldSnapshot(item.metadata?.[META_KEY], field);
            if (metadataSnapshotMatches(value, change.commitBeforeMetadata?.[field] || change.beforeMetadata?.[field])) continue;
            next.metadataFields[field] = true;
            next.afterMetadata[field] = value;
          }
          if (Object.keys(next.fields).length || Object.keys(next.metadataFields).length) recovered.push(next);
        }
        if (recovered.length) {
          plan.changes = recovered;
          plan.changedIds = recovered.map((change) => change.id);
          mutationStats.commits += 1;
          return { committed: true, changedIds: plan.changedIds, postCommitErrors: [{
            phase: "canonical-commit-response", message: String(error?.message || error),
          }] };
        }
      }
    }
    mutationStats.failed += 1;
    effectsDiagnostics.event("mutation:failed", {
      mutationId,
      changedItems: ids.length,
      message: String(error?.message || error),
    });
    throw error;
  }
}

function historyPlanEntries(plan, phase) {
  return new Map(
    (Array.isArray(plan?.[phase === "final" ? "finalItems" : "initialItems"])
      ? plan[phase === "final" ? "finalItems" : "initialItems"]
      : [])
      .map((entry) => [entry?.id, entry?.item || null]),
  );
}

function historyPlanIds(plan) {
  return Array.from(new Set([
    ...(Array.isArray(plan?.initialItems) ? plan.initialItems : []).map((entry) => entry?.id),
    ...(Array.isArray(plan?.finalItems) ? plan.finalItems : []).map((entry) => entry?.id),
  ].filter(Boolean)));
}

function historyPlanChanges(plan) {
  return new Map((Array.isArray(plan?.changes) ? plan.changes : [])
    .map((change) => [change.id, change]));
}

function historyPlanMovementSuppression(plan) {
  const positions = {};
  for (const change of Array.isArray(plan?.changes) ? plan.changes : []) {
    if (change?.position !== true || !change?.id) continue;
    const x = Number(change?.afterPosition?.x);
    const y = Number(change?.afterPosition?.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    positions[change.id] = [{ x, y }];
  }
  return positions;
}

async function broadcastHistoryUndoSuppression({
  ids,
  positions,
  pushOnly = false,
  relocations = [],
  until,
  sceneEpoch = currentSceneEpoch(),
  sceneIdentity = null,
}) {
  const movementIds = Object.keys(positions || {});
  const requestId = movementIds.length
    ? `history-undo-suppression:${Date.now()}:${Math.random().toString(36).slice(2)}`
    : "";
  let unsubscribe = null;
  let timeout = null;
  const acknowledged = requestId
    ? new Promise((resolve) => {
      unsubscribe = OBR.broadcast.onMessage(HISTORY_CONTROL_ACK_CHANNEL, (event) => {
        const data = event?.data;
        if (data?.type !== "suppress-history-undo-ack" || data?.requestId !== requestId) return;
        resolve(true);
      });
      timeout = setTimeout(() => resolve(false), HISTORY_UNDO_SUPPRESSION_ACK_MS);
    })
    : null;

  try {
    await OBR.broadcast.sendMessage(HISTORY_CONTROL_CHANNEL, {
      type: "suppress-history-undo",
      ...(pushOnly ? { pushOnly:true } : {}),
      ids,
      positions,
      ...(relocations.length ? { relocations } : {}),
      until,
      ...(Number.isSafeInteger(sceneEpoch) ? { sceneEpoch } : {}),
      ...(sceneIdentity ? { sceneIdentity } : {}),
      ...(requestId ? { requestId } : {}),
    }, { destination: "LOCAL" });
    if (acknowledged && !await acknowledged) {
      throw new Error("history-undo-suppression-not-acknowledged");
    }
  } finally {
    if (timeout) clearTimeout(timeout);
    unsubscribe?.();
  }
}

function historyPlanLifecycle(plan) {
  return new Map((Array.isArray(plan?.lifecycle) ? plan.lifecycle : [])
    .map((change) => [change.id, change]));
}

function applyHistoryItemSnapshot(item, snapshot) {
  if (!snapshot || typeof snapshot !== "object") return;
  for (const key of new Set([...Object.keys(item || {}), ...Object.keys(snapshot)])) {
    if (key === "id") continue;
    if (Object.prototype.hasOwnProperty.call(snapshot, key)) item[key] = clone(snapshot[key]);
  }
}

function applyHistoryChangeToDraft(item, change, targetPhase) {
  if (change?.lifecycle) {
    applyHistoryItemSnapshot(
      item,
      targetPhase === "final" ? change.lifecycle.after : change.lifecycle.before,
    );
    return;
  }
  const targetEffects = targetPhase === "final" ? change?.after || {} : change?.before || {};
  const targetMetadata = targetPhase === "final"
    ? change?.afterMetadata || {}
    : change?.beforeMetadata || {};
  const meta = { ...(item.metadata?.[META_KEY] || {}) };
  for (const field of Object.keys(change?.fields || {}).filter((field) => change.fields[field])) {
    if (field === "conditions") {
      const values = Array.isArray(targetEffects[field]) ? clone(targetEffects[field]) : [];
      if (values.length) {
        meta.conditions = {
          version: EFFECTS_MUTATION_CONDITION_VERSION,
          instances: values,
        };
      } else {
        delete meta.conditions;
      }
    } else if (field === "spells") {
      meta[SPELLS_META_KEY] = Array.isArray(targetEffects[field])
        ? clone(targetEffects[field])
        : [];
    } else if (field === "concentrations") {
      meta[CONC_META_KEY] = targetEffects[field] && typeof targetEffects[field] === "object"
        ? clone(targetEffects[field])
        : {};
    }
  }
  for (const field of Object.keys(change?.metadataFields || {}).filter((field) => change.metadataFields[field])) {
    const descriptor = targetMetadata[field];
    if (descriptor?.present) meta[field] = clone(descriptor.value);
    else delete meta[field];
  }
  if (
    Object.keys(change?.fields || {}).length
    || Object.keys(change?.metadataFields || {}).length
  ) {
    item.metadata = { ...(item.metadata || {}), [META_KEY]: meta };
  }
  if (change?.position) {
    if (cancelActiveTeleportAnimation(item.id)) item.visible = true;
    item.position = clone(targetPhase === "final" ? change.afterPosition : change.beforePosition);
  }
  if (change?.commands) {
    item.commands = clone(targetPhase === "final" ? change.afterCommands : change.beforeCommands);
  }
  for (const patch of change?.externalMetadata || []) {
    const descriptor = targetPhase === "final" ? patch.after : patch.before;
    const nextMetadata = { ...(item.metadata || {}) };
    if (descriptor?.present) nextMetadata[patch.metadataKey] = clone(descriptor.value);
    else delete nextMetadata[patch.metadataKey];
    item.metadata = nextMetadata;
  }
  for (const patch of change?.zoneTriggerActivations || []) {
    const metadataKey = String(patch?.metadataKey || "").trim();
    const activationId = String(patch?.activationId || "").trim();
    if (!metadataKey || !activationId) continue;
    const shouldBePresent = targetPhase === "final"
      ? patch.afterPresent === true
      : patch.beforePresent === true;
    // OBR.updateItems espone i metadata del draft come Proxy Immer: non
    // passarli a structuredClone. Il payload metadata è JSON-safe.
    const metadataValue = item?.metadata?.[metadataKey] && typeof item.metadata[metadataKey] === "object"
      ? JSON.parse(JSON.stringify(item.metadata[metadataKey]))
      : {};
    const runtime = metadataValue.triggerRuntime && typeof metadataValue.triggerRuntime === "object"
      ? clone(metadataValue.triggerRuntime)
      : {};
    const pending = (Array.isArray(runtime.pending) ? runtime.pending : [])
      .filter((entry) => String(entry?.id || "").trim() !== activationId)
      .map(clone);
    const activationToWrite = targetPhase === "final"
      ? (Object.prototype.hasOwnProperty.call(patch, "afterActivation")
        ? patch.afterActivation
        : patch.activation)
      : (Object.prototype.hasOwnProperty.call(patch, "beforeActivation")
        ? patch.beforeActivation
        : patch.activation);
    if (shouldBePresent && activationToWrite) pending.push(clone(activationToWrite));
    runtime.pending = pending;
    metadataValue.triggerRuntime = runtime;
    item.metadata = {
      ...(item.metadata || {}),
      [metadataKey]: metadataValue,
    };
  }
}

async function readHistoryUndoPlanState(plan, isCurrent) {
  if (!isCurrent()) return { stale: true, items: [] };
  const ids = historyPlanIds(plan);
  const items = ids.length ? await OBR.scene.items.getItems(ids) : [];
  if (!isCurrent()) return { stale: true, items: [] };
  return {
    stale: false,
    items,
    conflicts: historyUndoPlanConflicts(plan, items, {
      phase: "before",
      normalizeConditions: getConditionInstances,
    }),
  };
}

async function writeHistoryUndoExistingItems(
  plan,
  targetPhase,
  isCurrent,
  onlyIds = null,
) {
  const initial = historyPlanEntries(plan, "before");
  const final = historyPlanEntries(plan, "final");
  const wanted = new Set(Array.isArray(onlyIds) ? onlyIds : historyPlanIds(plan));
  const ids = historyPlanIds(plan).filter((id) => initial.get(id) && final.get(id) && wanted.has(id));
  if (!ids.length) return { changedIds: [], committed: false };
  const changes = historyPlanChanges(plan);
  const lifecycle = historyPlanLifecycle(plan);
  let writeAuthorized = false;
  await updateSceneItemsForUndo(ids, (drafts) => {
    if (!isCurrent()) throw new Error("stale-before-history-undo-update");
    const validationErrors = [];
    const draftIds = new Set((drafts || []).map((draft) => draft?.id).filter(Boolean));
    for (const id of ids) {
      if (!draftIds.has(id)) validationErrors.push({ itemId: id, reason: "missing-item" });
    }
    for (const draft of drafts) {
      const change = changes.get(draft.id) || (lifecycle.has(draft.id)
        ? { id: draft.id, lifecycle: lifecycle.get(draft.id) }
        : null);
      const expectedPhase = targetPhase === "final" ? "before" : "after";
      const expected = targetPhase === "final" ? initial.get(draft.id) : final.get(draft.id);
      const matches = change?.lifecycle
        ? historyUndoSame(draft, expected)
        : historyUndoItemMatches(draft, change || {}, {
          phase: expectedPhase,
          metadataKey: plan.metadataKey,
          effectKeys: plan.effectKeys,
          normalizeConditions: getConditionInstances,
        });
      if (!matches) {
        validationErrors.push({
          itemId: draft.id,
          reason: "draft-value-mismatch",
          phase: expectedPhase,
        });
      }
    }
    if (validationErrors.length) {
      const error = new Error("history-undo-draft-conflict");
      error.conflicts = validationErrors;
      throw error;
    }
    if (!isCurrent()) throw new Error("stale-before-history-undo-update");
    for (const draft of drafts) {
      const change = changes.get(draft.id) || (lifecycle.has(draft.id)
        ? { id: draft.id, lifecycle: lifecycle.get(draft.id) }
        : null);
      applyHistoryChangeToDraft(draft, change || {}, targetPhase);
    }
    writeAuthorized = true;
  });
  if (!writeAuthorized) throw new Error("stale-before-history-undo-update");
  return { changedIds: ids, committed: true };
}

async function writeHistoryUndoLifecycle(plan, isCurrent) {
  const initial = historyPlanEntries(plan, "before");
  const final = historyPlanEntries(plan, "final");
  const deleteIds = historyPlanIds(plan).filter((id) => initial.get(id) && !final.get(id));
  const additions = historyPlanIds(plan)
    .filter((id) => !initial.get(id) && final.get(id))
    .map((id) => clone(final.get(id)));
  const lifecycleIds = [...deleteIds, ...additions.map((item) => item?.id).filter(Boolean)];
  if (lifecycleIds.length) {
    if (!isCurrent()) throw new Error("stale-before-history-undo-lifecycle-read");
    const current = await OBR.scene.items.getItems(lifecycleIds);
    if (!isCurrent()) throw new Error("stale-after-history-undo-lifecycle-read");
    const currentById = new Map(current.map((item) => [item?.id, item]));
    const lifecycleConflicts = [];
    for (const id of deleteIds) {
      if (!historyUndoSame(currentById.get(id), initial.get(id))) {
        lifecycleConflicts.push({ itemId: id, field: "scene-item", reason: "scene-item-snapshot-mismatch" });
      }
    }
    for (const item of additions) {
      if (currentById.has(item?.id)) {
        lifecycleConflicts.push({ itemId: item.id, field: "scene-item", reason: "item-id-collision" });
      }
    }
    if (lifecycleConflicts.length) {
      const error = new Error("history-undo-lifecycle-conflict");
      error.conflicts = lifecycleConflicts;
      throw error;
    }
  }
  if (deleteIds.length) {
    if (!isCurrent()) throw new Error("stale-before-history-undo-delete");
    await OBR.scene.items.deleteItems(deleteIds);
  }
  if (additions.length) {
    if (!isCurrent()) throw new Error("stale-before-history-undo-add");
    await OBR.scene.items.addItems(additions);
  }
  return { deleteIds, addedIds: additions.map((item) => item?.id).filter(Boolean) };
}

function historyUndoPhaseMatches(plan, items, phase) {
  return historyUndoPlanConflicts(plan, items, {
    phase,
    normalizeConditions: getConditionInstances,
  }).length === 0;
}

async function compensateHistoryUndoPlan(plan, isCurrent, currentItems) {
  const initial = historyPlanEntries(plan, "before");
  const final = historyPlanEntries(plan, "final");
  const changes = historyPlanChanges(plan);
  const lifecycle = historyPlanLifecycle(plan);
  const actualById = new Map(currentItems.map((item) => [item?.id, item]));
  const updateIds = [];
  const deleteIds = [];
  const additions = [];
  const nonConvergent = [];
  for (const id of historyPlanIds(plan)) {
    const actual = actualById.get(id) || null;
    const change = changes.get(id) || (lifecycle.has(id)
      ? { id, lifecycle: lifecycle.get(id) }
      : null);
    const matchesInitial = !initial.get(id)
      ? !actual
      : change?.lifecycle
        ? !!actual && historyUndoSame(actual, initial.get(id))
        : !!actual && historyUndoItemMatches(actual, change || {}, {
          phase: "before",
          metadataKey: plan.metadataKey,
          effectKeys: plan.effectKeys,
          normalizeConditions: getConditionInstances,
        });
    const matchesFinal = !final.get(id)
      ? !actual
      : change?.lifecycle
        ? !!actual && historyUndoSame(actual, final.get(id))
        : !!actual && historyUndoItemMatches(actual, change || {}, {
          phase: "after",
          metadataKey: plan.metadataKey,
          effectKeys: plan.effectKeys,
          normalizeConditions: getConditionInstances,
        });
    if (matchesInitial) continue;
    if (!matchesFinal) {
      nonConvergent.push({ itemId: id, reason: "state-not-at-plan-boundary" });
      continue;
    }
    if (initial.get(id) && final.get(id)) updateIds.push(id);
    else if (!initial.get(id) && final.get(id)) deleteIds.push(id);
    else if (initial.get(id) && !final.get(id)) additions.push(clone(initial.get(id)));
  }
  if (nonConvergent.length) return { converged: false, nonConvergent };
  try {
    if (updateIds.length) await writeHistoryUndoExistingItems(plan, "before", isCurrent, updateIds);
    if (deleteIds.length) {
      if (!isCurrent()) throw new Error("stale-before-history-undo-recovery-delete");
      await OBR.scene.items.deleteItems(deleteIds);
    }
    if (additions.length) {
      if (!isCurrent()) throw new Error("stale-before-history-undo-recovery-add");
      await OBR.scene.items.addItems(additions);
    }
    if (!isCurrent()) return { converged: false, nonConvergent: [{ reason: "stale-after-history-undo-recovery" }] };
    const readBack = await OBR.scene.items.getItems(historyPlanIds(plan));
    if (!isCurrent()) return { converged: false, nonConvergent: [{ reason: "stale-after-history-undo-recovery-read" }] };
    if (historyUndoPhaseMatches(plan, readBack, "before")) {
      return { converged: true, items: readBack };
    }
    return { converged: false, nonConvergent: [{ reason: "history-undo-recovery-readback-mismatch" }] };
  } catch (error) {
    return {
      converged: false,
      nonConvergent: [{ ...postCommitError("history-undo-recovery", error), phase: "compensation" }],
    };
  }
}

async function commitHistoryUndoPlan(plan, { isCurrent }) {
  if (!isCurrent()) {
    return {
      status: EFFECTS_MUTATION_STATUS.REJECTED,
      reason: "stale-before-history-undo-commit",
      committed: false,
      changedIds: [],
    };
  }
  const beforeState = await readHistoryUndoPlanState(plan, isCurrent);
  if (beforeState.stale) {
    return {
      status: EFFECTS_MUTATION_STATUS.REJECTED,
      reason: "stale-after-history-undo-prepare",
      committed: false,
      changedIds: [],
    };
  }
  if (beforeState.conflicts.length) {
    return {
      status: EFFECTS_MUTATION_STATUS.CONFLICT,
      conflicts: beforeState.conflicts,
      committed: false,
      changedIds: [],
    };
  }

  // Every History watcher must know that this is a restore before the first
  // item event arrives. In particular, a position restore must not be counted
  // as a new movement with the inverse distance.
  const suppressionIds = historyPlanIds(plan);
  if (suppressionIds.length) {
    const until = Date.now() + HISTORY_UNDO_SUPPRESSION_MS;
    const positions = historyPlanMovementSuppression(plan);
    const relocations = (Array.isArray(plan?.changes) ? plan.changes : [])
      .filter((change) => change?.relocation === true && positions[change.id]).map((change) => change.id);
    try {
      await broadcastHistoryUndoSuppression({
        ids: suppressionIds,
        positions,
        pushOnly: Object.keys(positions).length > 0 && Object.keys(positions).every(id =>
          plan.changes.some(change => change.id === id && change.relocation && change.metadataFields?.pendingSpellPushes)),
        relocations,
        until,
        sceneEpoch: currentSceneEpoch(),
        sceneIdentity: backgroundSceneIdentity,
      });
    } catch (error) {
      return {
        status: EFFECTS_MUTATION_STATUS.FAILED,
        reason: "history-undo-suppression-unavailable",
        committed: false,
        changedIds: [],
        error: postCommitError("history-undo-suppression", error),
      };
    }
    if (!isCurrent()) {
      return {
        status: EFFECTS_MUTATION_STATUS.REJECTED,
        reason: "stale-before-history-undo-suppression",
        committed: false,
        changedIds: [],
      };
    }
  }

  let phase = "update";
  try {
    await writeHistoryUndoExistingItems(plan, "final", isCurrent);
    phase = "lifecycle";
    await writeHistoryUndoLifecycle(plan, isCurrent);
    if (!isCurrent()) {
      return {
        status: EFFECTS_MUTATION_STATUS.RECOVERY_REQUIRED,
        reason: "scene-changed-during-history-undo-commit",
        committed: true,
        recoveryRequired: true,
        changedIds: [...(plan.changedIds || [])],
      };
    }
    phase = "read-back";
    const afterItems = await OBR.scene.items.getItems(historyPlanIds(plan));
    if (!isCurrent()) {
      return {
        status: EFFECTS_MUTATION_STATUS.RECOVERY_REQUIRED,
        reason: "scene-changed-during-history-undo-readback",
        committed: true,
        recoveryRequired: true,
        changedIds: [...(plan.changedIds || [])],
      };
    }
    const afterConflicts = historyUndoPlanConflicts(plan, afterItems, {
      phase: "final",
      normalizeConditions: getConditionInstances,
    });
    if (afterConflicts.length) {
      const recovery = await compensateHistoryUndoPlan(plan, isCurrent, afterItems);
      if (recovery.converged) {
        return {
          status: EFFECTS_MUTATION_STATUS.FAILED,
          reason: "history-undo-readback-mismatch-recovered",
          committed: false,
          changedIds: [],
          recovery: { state: "initial", compensated: true },
          conflicts: afterConflicts,
        };
      }
      return {
        status: EFFECTS_MUTATION_STATUS.RECOVERY_REQUIRED,
        reason: "history-undo-readback-mismatch",
        committed: true,
        recoveryRequired: true,
        changedIds: [...(plan.changedIds || [])],
        conflicts: afterConflicts,
        recovery,
      };
    }
    return {
      changedIds: [...(plan.changedIds || [])],
      committed: true,
      readBack: true,
      postCommitErrors: [],
      sideEffectChanges: [],
      sideEffectsPending: [],
    };
  } catch (error) {
    if (!isCurrent()) {
      return {
        status: EFFECTS_MUTATION_STATUS.RECOVERY_REQUIRED,
        reason: "scene-changed-during-history-undo-failure",
        committed: true,
        recoveryRequired: true,
        changedIds: [...(plan.changedIds || [])],
        failure: { ...postCommitError("history-undo-commit", error), phase },
      };
    }
    let currentItems = [];
    try {
      currentItems = await OBR.scene.items.getItems(historyPlanIds(plan));
    } catch (readError) {
      return {
        status: EFFECTS_MUTATION_STATUS.RECOVERY_REQUIRED,
        reason: "history-undo-readback-failed",
        committed: true,
        recoveryRequired: true,
        changedIds: [...(plan.changedIds || [])],
        failure: { ...postCommitError("history-undo-readback", readError), phase: "read-back" },
      };
    }
    if (!isCurrent()) {
      return {
        status: EFFECTS_MUTATION_STATUS.RECOVERY_REQUIRED,
        reason: "scene-changed-during-history-undo-readback",
        committed: true,
        recoveryRequired: true,
        changedIds: [...(plan.changedIds || [])],
      };
    }
    if (historyUndoPhaseMatches(plan, currentItems, "final")) {
      return {
        changedIds: [...(plan.changedIds || [])],
        committed: true,
        readBack: true,
        postCommitErrors: [{ ...postCommitError("history-undo-commit", error), phase }],
        sideEffectChanges: [],
        sideEffectsPending: [],
      };
    }
    if (historyUndoPhaseMatches(plan, currentItems, "before")) {
      return {
        status: EFFECTS_MUTATION_STATUS.FAILED,
        reason: "history-undo-not-applied",
        committed: false,
        changedIds: [],
        failure: { ...postCommitError("history-undo-commit", error), phase },
        recovery: { state: "initial", compensated: false },
      };
    }
    const recovery = await compensateHistoryUndoPlan(plan, isCurrent, currentItems);
    if (recovery.converged) {
      return {
        status: EFFECTS_MUTATION_STATUS.FAILED,
        reason: "history-undo-partial-recovered",
        committed: false,
        changedIds: [],
        failure: { ...postCommitError("history-undo-commit", error), phase },
        recovery: { state: "initial", compensated: true },
      };
    }
    return {
      status: EFFECTS_MUTATION_STATUS.RECOVERY_REQUIRED,
      reason: "history-undo-partial-recovery-required",
      committed: true,
      recoveryRequired: true,
      changedIds: [...(plan.changedIds || [])],
      failure: { ...postCommitError("history-undo-commit", error), phase },
      recovery,
    };
  }
}

const BACKGROUND_TRANSPORT_TIMEOUT_MS = 8000;
let backgroundServiceUnsubscribe = null;
let backgroundSceneReadyUnsubscribe = null;
let backgroundResultUnsubscribe = null;
let backgroundServiceMounted = false;
let backgroundSceneIdentity = null;
const backgroundPendingRequests = new Map();
const backgroundResultAssembler = createEffectsMutationResultAssembler();
// The background's side: a command a client page sent in chunks (an Undo of large History entries).
const backgroundCommandAssembler = createEffectsMutationCommandAssembler();
const pendingHistoryRecords = new Map();
const pendingSideEffectRecords = new Map();
const recoveredPostCommitResults = new Map();
let backgroundCommandBroker = null;
let pendingHistoryRetryTimer = null;
let pendingHistoryRetryQueue = Promise.resolve();

function sameValue(left, right) {
  try {
    return JSON.stringify(left) === JSON.stringify(right);
  } catch {
    return left === right;
  }
}

function nextCasterTurnKey(state, casterId) {
  const order = Array.isArray(state?.order) ? state.order : [];
  const wanted = String(casterId || "").trim();
  if (!order.length || !wanted) return "";
  const round = Math.max(1, Math.floor(Number(state?.round) || 1));
  const current = Math.max(
    0,
    Math.min(order.length - 1, Math.floor(Number(state?.current) || 0)),
  );
  for (let offset = 1; offset <= order.length; offset += 1) {
    const ordinal = ((round - 1) * order.length) + current + offset;
    const index = ordinal % order.length;
    const actorId = String(order[index] || "").replace(/::p\d+$/u, "");
    if (actorId === wanted) return initiativeTurnKeyAtOrdinal(order, ordinal);
  }
  return "";
}

export async function prepareEffectsMutationUndo(entryOrEntries, {
  sceneEpoch = null,
  isCurrent = null,
  sceneItems = null,
} = {}) {
  const canPrepare = () => (
    typeof isCurrent !== "function" || isCurrent()
  );
  if (!canPrepare()) return { status: EFFECTS_MUTATION_STATUS.REJECTED, reason: "stale-scene-epoch" };
  const currentSceneItems = Array.isArray(sceneItems)
    ? sceneItems
    : await OBR.scene.items.getItems();
  if (!canPrepare()) return { status: EFFECTS_MUTATION_STATUS.REJECTED, reason: "stale-after-read" };

  // Usa un unico planner canonico per metadata e side effect.
  const plan = buildHistoryUndoPlan({
    sceneItems: currentSceneItems,
    entryOrEntries,
    metadataKey: META_KEY,
    effectKeys: {
      conditions: "conditions",
      spells: SPELLS_META_KEY,
      concentrations: CONC_META_KEY,
    },
    normalizeConditions: getConditionInstances,
    conditionVersion: EFFECTS_MUTATION_CONDITION_VERSION,
    teleportAnimationLookup: activeTeleportAnimation,
  });
  if (plan.status) return plan;
  plan.mutationId = createId("effects-undo");
  plan.sceneEpoch = sceneEpoch;
  return plan;
}

async function zoneItemsForSelectors(selectors = []) {
  const { getStaticSpellZoneItems } = await import("./spellStaticZone.js");
  const byId = new Map();
  for (const selector of Array.isArray(selectors) ? selectors : []) {
    const items = selector?.all === true
      ? await getStaticSpellZoneItems()
      : await getStaticSpellZoneItems({
        instanceId: selector?.instanceId || "",
        casterId: selector?.casterId || "",
      });
    for (const item of items) if (item?.id) byId.set(item.id, item);
  }
  return [...byId.values()];
}

async function boardTokenItemsForSelectors(selectors = []) {
  const { getSpellBoardTokenItems } = await import("./spellBoardToken.js");
  const byId = new Map();
  for (const selector of Array.isArray(selectors) ? selectors : []) {
    const items = selector?.all === true
      ? await getSpellBoardTokenItems()
      : await getSpellBoardTokenItems({
        instanceId: selector?.instanceId || "",
        casterId: selector?.casterId || "",
      });
    for (const item of items) if (item?.id) byId.set(item.id, item);
  }
  return [...byId.values()];
}

async function auraItemsForSelectors(selectors = []) {
  const candidates = await OBR.scene.items.getItems(
    (item) => !!item?.metadata?.[SPELL_AURA_META_KEY],
  );
  const byId = new Map();
  for (const selector of Array.isArray(selectors) ? selectors : []) {
    const wantedInstanceId = String(selector?.instanceId || "").trim();
    const wantedCasterId = String(selector?.casterId || "").trim();
    for (const item of candidates) {
      const metadata = item?.metadata?.[SPELL_AURA_META_KEY] || {};
      if (selector?.all !== true) {
        if (wantedInstanceId && String(metadata.instanceId || "").trim() !== wantedInstanceId) {
          continue;
        }
        if (wantedCasterId && String(metadata.casterId || "").trim() !== wantedCasterId) {
          continue;
        }
      }
      if (item?.id) byId.set(item.id, item);
    }
  }
  return [...byId.values()];
}

function auraItemsEndedByPlan(auraItems = [], plan = null) {
  const beforeActive = new Set();
  const afterActive = new Set();
  for (const change of Array.isArray(plan?.changes) ? plan.changes : []) {
    for (const spell of Array.isArray(change?.before?.spells)
      ? change.before.spells
      : []) {
      const instanceId = String(spell?.instanceId || "").trim();
      if (instanceId) beforeActive.add(instanceId);
    }
    for (const concentration of Object.values(change?.before?.concentrations || {})) {
      const instanceId = String(concentration?.instanceId || "").trim();
      if (instanceId) beforeActive.add(instanceId);
    }
    for (const spell of Array.isArray(change?.after?.spells)
      ? change.after.spells
      : []) {
      const instanceId = String(spell?.instanceId || "").trim();
      if (instanceId) afterActive.add(instanceId);
    }
    for (const concentration of Object.values(change?.after?.concentrations || {})) {
      const instanceId = String(concentration?.instanceId || "").trim();
      if (instanceId) afterActive.add(instanceId);
    }
  }
  return (Array.isArray(auraItems) ? auraItems : []).filter((item) => {
    const instanceId = String(
      item?.metadata?.[SPELL_AURA_META_KEY]?.instanceId || "",
    ).trim();
    return instanceId && beforeActive.has(instanceId) && !afterActive.has(instanceId);
  });
}

function uniqueSceneItems(items = []) {
  const byId = new Map();
  for (const item of Array.isArray(items) ? items : []) {
    if (item?.id) byId.set(item.id, item);
  }
  return [...byId.values()];
}

function itemCenter(bounds, item) {
  const x = Number(bounds?.center?.x ?? item?.position?.x);
  const y = Number(bounds?.center?.y ?? item?.position?.y);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

function boardTokenStartPosition(bounds, item, dpi = 1) {
  const center = itemCenter(bounds, item);
  if (!center) return null;
  const safeDpi = Math.max(1, Number(dpi) || 1);
  const maximumX = Number(bounds?.max?.x);
  return {
    x: Number.isFinite(maximumX) ? maximumX + safeDpi / 2 : center.x + safeDpi,
    y: center.y,
  };
}

// CAP-CARRIAGE (decisions SA-D1 and SA-D2 of 12/11/2026): the creatures a zone that holds creatures puts out (a save
// made, one too large to be held, one fallen out because the zone is full) go to a free space next to it in this command,
// as an instant teleport: the same History, Undo and log (zoneEjectionCore.js). The zone's area is the descriptor's (a
// cast: its zone is added after the conditions) or the zone's own, found by its spell's instance. One with no room
// stays where it is, and the GM is told (plan.zoneEjectionNotices).
async function prepareZoneEjections(plan, command, descriptors = []) {
  const wanted = [];
  const areas = new Map();
  const spellNames = new Map();
  for (const descriptor of descriptors) {
    if (descriptor?.type !== "token:eject-from-zone") continue;
    const instanceId = String(descriptor.instanceId || "").trim();
    if (!instanceId) continue;
    if (Array.isArray(descriptor.area?.cells) && descriptor.area.cells.length && !areas.has(instanceId)) {
      areas.set(instanceId, { cells: descriptor.area.cells });
    }
    const spellName = String(descriptor.spellName || "").trim();
    if (spellName && !spellNames.has(instanceId)) spellNames.set(instanceId, spellName);
    const within = Number(descriptor.withinSquares);
    for (const targetId of uniqueIds(descriptor.targetIds)) {
      wanted.push({
        targetId,
        instanceId,
        withinSquares: descriptor.withinSquares !== null && Number.isInteger(within) && within >= 0 ? within : null,
        operationId: String(descriptor.operationId || "").trim(),
      });
    }
  }
  for (const request of Array.isArray(plan?.carriageEjections) ? plan.carriageEjections : []) {
    wanted.push({ ...request, operationId: "" });
  }
  // One place for each creature: its first request.
  const seen = new Set();
  const requests = wanted.filter((request) => {
    const id = String(request?.targetId || "").trim();
    if (!id || !request.instanceId || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  if (!requests.length) return { prepared: [], notices: [] };
  const items = await OBR.scene.items.getItems();
  const byId = new Map(items.map((item) => [item?.id, item]));
  for (const instanceId of uniqueIds(requests.map((request) => request.instanceId))) {
    const root = items.find((item) => {
      const metadata = item?.metadata?.[SPELL_STATIC_ZONE_META_KEY];
      return metadata?.role === "root" && String(metadata.instanceId || "").trim() === instanceId;
    });
    if (!areas.has(instanceId)) {
      const area = root ? translatedZoneArea(root) : null;
      if (Array.isArray(area?.cells) && area.cells.length) areas.set(instanceId, area);
    }
    if (root && !spellNames.has(instanceId)) {
      spellNames.set(instanceId, String(root.name || "").replace(/^Zona:\s*/u, "").trim());
    }
  }
  const placeable = requests.filter((request) => {
    const item = byId.get(request.targetId);
    return areas.has(request.instanceId) && item?.layer === "CHARACTER" && !item.attachedTo;
  });
  if (!placeable.length) return { prepared: [], notices: [] };
  // The creatures and the spell tokens near the zones take their squares; the search is local, so only those read.
  const boxes = [...areas.values()].map((area) => {
    const cells = area.cells.filter((cell) => [cell?.x, cell?.y, cell?.width, cell?.height].every((value) => (
      Number.isFinite(Number(value))
    )));
    const size = Math.max(0, ...cells.map((cell) => Number(cell.width)));
    const margin = (ZONE_EJECTION_MAX_SQUARES + 4) * size;
    return {
      minX: Math.min(...cells.map((cell) => Number(cell.x))) - margin,
      minY: Math.min(...cells.map((cell) => Number(cell.y))) - margin,
      maxX: Math.max(...cells.map((cell) => Number(cell.x) + Number(cell.width))) + margin,
      maxY: Math.max(...cells.map((cell) => Number(cell.y) + Number(cell.height))) + margin,
    };
  });
  const near = (item) => {
    const x = Number(item?.position?.x);
    const y = Number(item?.position?.y);
    return Number.isFinite(x) && Number.isFinite(y)
      && boxes.some((box) => x >= box.minX && x <= box.maxX && y >= box.minY && y <= box.maxY);
  };
  const occupant = (item) => !item?.attachedTo && (
    item?.layer === "CHARACTER"
    || (item?.layer === "PROP" && item?.metadata?.[SPELL_BOARD_TOKEN_META_KEY]?.kind === "spell-board-token")
  );
  const nearby = items.filter((item) => occupant(item) && near(item));
  const boundsById = new Map(await Promise.all(nearby.map(async (item) => [
    item.id,
    await OBR.scene.items.getItemBounds([item.id]).catch(() => null),
  ])));
  const destinations = planZoneEjections({
    requests: placeable.map((request) => ({
      id: request.targetId,
      position: byId.get(request.targetId)?.position,
      bounds: boundsById.get(request.targetId),
      area: areas.get(request.instanceId),
      withinSquares: request.withinSquares,
    })),
    obstacles: nearby
      .map((item) => ({ id: item.id, bounds: boundsById.get(item.id) }))
      .filter((entry) => entry.bounds),
  });
  const requestById = new Map(placeable.map((request) => [request.targetId, request]));
  const prepared = [];
  const notices = [];
  for (const destination of destinations) {
    const request = requestById.get(destination.id);
    const item = byId.get(destination.id);
    if (!request || !item) continue;
    const notice = { name: String(item.name || "").trim(), spellName: spellNames.get(request.instanceId) || "" };
    if (!destination.position) {
      notices.push({ ...notice, kind: "no-room" });
      continue;
    }
    if (destination.beyond) notices.push({ ...notice, kind: "beyond" });
    const beforePosition = clone(item.position);
    const afterPosition = { x: Number(destination.position.x), y: Number(destination.position.y) };
    if (sameValue({ x: Number(beforePosition?.x), y: Number(beforePosition?.y) }, afterPosition)) continue;
    prepared.push({
      type: "token:teleport",
      id: item.id,
      operationId: request.operationId || String(command?.commandId || "").trim(),
      name: String(item.name || "").trim(),
      beforePosition,
      afterPosition: clone(afterPosition),
      before: { id: item.id, name: item.name, position: clone(beforePosition) },
      after: { id: item.id, name: item.name, position: clone(afterPosition) },
      restoreVisible: item.visible !== false,
      // Pushed out, not teleported: no fade, and a token the GM keeps hidden stays hidden.
      skipAnimation: true,
      preserveVisibility: true,
    });
  }
  if (prepared.length) hostAnimation()?.escapeView?.remember(plan, command, descriptors, items, prepared);
  return { prepared, notices };
}

// CAP-CARRIAGE (decisions H-3 and H-4 of 12/11/2026): the creatures this command lets go from a zone that holds them up,
// with their height in squares of the grid and the dice of their fall (zoneLandingCore.js), and that height in the
// scene's unit for the pill ("6 m", "20 ft"). The scale is read only when a pill with a landing goes; those leaving with
// their save are the command's ejections.
async function planCommandZoneLandings(plan, sceneItems, command) {
  const changes = Array.isArray(plan?.changes) ? plan.changes : [];
  const exitIds = (Array.isArray(command?.sideEffects) ? command.sideEffects : [])
    .filter((descriptor) => descriptor?.type === "token:eject-from-zone")
    .flatMap((descriptor) => uniqueIds(descriptor.targetIds));
  if (!planZoneLandings({ changes, exitIds, heightOf: () => 1 }).length) return [];
  const scale = typeof OBR.scene?.grid?.getScale === "function"
    ? await OBR.scene.grid.getScale().catch(() => null)
    : null;
  const { multiplier, unit } = gridScaleParts(scale || {});
  const perSquare = Number(multiplier) > 0 ? Number(multiplier) : 1.5;
  const byId = new Map((Array.isArray(sceneItems) ? sceneItems : []).map((item) => [item?.id, item]));
  return planZoneLandings({
    changes,
    exitIds,
    heightOf: (id) => readElevation(byId.get(id)) / perSquare,
  }).map((landing) => ({
    ...landing,
    heightText: `${String(normalizeElevation(landing.squares * perSquare)).replace(".", ",")} ${unit || "m"}`,
  }));
}

// CAP-CARRIAGE (decisions H-1 and H-3 of 12/11/2026): the heights a command changes with a zone that holds creatures up,
// each an elevation:adjust, the History's and the Undo's as the Whirlwind's rise:
// - those it lets go come down to the ground (plan.zoneLandings);
// - those it now holds go up to its height (plan.carriageLifts, the zone's spellZoneHover);
// - Imposta quota… on the zone sets its height, up to its maximum, and that of the creatures it holds
//   (static-zone:set-hover, its own metadata entry for the Undo).
async function prepareZoneHeights(plan, descriptors = []) {
  const landings = Array.isArray(plan?.zoneLandings) ? plan.zoneLandings : [];
  const lifts = Array.isArray(plan?.carriageLifts) ? plan.carriageLifts : [];
  const hovers = descriptors.filter((descriptor) => descriptor?.type === "static-zone:set-hover");
  if (!landings.length && !lifts.length && !hovers.length) return { prepared: [] };
  const items = await OBR.scene.items.getItems();
  const byId = new Map(items.map((item) => [item?.id, item]));
  const rootOf = (instanceId) => items.find((item) => {
    const metadata = item?.metadata?.[SPELL_STATIC_ZONE_META_KEY];
    return metadata?.role === "root" && String(metadata.instanceId || "").trim() === String(instanceId || "").trim();
  });
  const wanted = new Map(landings.map((landing) => [landing.id, 0]));
  for (const lift of lifts) {
    if (wanted.has(lift.targetId)) continue;
    const root = rootOf(lift.instanceId);
    const height = root ? spellZoneHoverElevation(root) : 0;
    if (height > 0) wanted.set(lift.targetId, height);
  }
  const prepared = [];
  if (hovers.length) {
    const scale = typeof OBR.scene?.grid?.getScale === "function"
      ? await OBR.scene.grid.getScale().catch(() => null)
      : null;
    for (const descriptor of hovers) {
      const root = byId.get(String(descriptor.zoneItemId || "").trim()) || rootOf(descriptor.instanceId);
      const metadata = root?.metadata?.[SPELL_STATIC_ZONE_META_KEY];
      if (!root || metadata?.role !== "root") {
        return { conflict: { reason: "missing-static-zone", itemId: String(descriptor.zoneItemId || "").trim() || null } };
      }
      const maxSquares = spellZoneHoverMaxSquares(metadata.spellId);
      const requested = elevationInputToCanonical(descriptor.value, scale);
      const maximum = maxSquares ? elevationInputToCanonical({ value: maxSquares, unit: "square" }, scale) : NaN;
      if (!Number.isFinite(maximum) || !Number.isFinite(requested) || requested < 0) {
        return { conflict: { reason: "static-zone-hover-invalid", itemId: root.id } };
      }
      const height = normalizeElevation(Math.min(requested, maximum));
      prepared.push({
        type: "static-zone:set-hover",
        id: root.id,
        metadataKey: SPELL_ZONE_HOVER_META_KEY,
        before: sceneItemMetadataSnapshot(root, SPELL_ZONE_HOVER_META_KEY),
        after: { present: true, value: { elevation: height } },
      });
      const policy = getSpellAreaRuleById(metadata.ruleId)?.zonePolicy || {};
      const effectIds = [...(policy.movement?.carriedEffectIds || []), ...(policy.carriedEffectIds || [])];
      for (const id of staticZoneCarriedItemIds(items, { instanceId: metadata.instanceId, effectIds })) {
        wanted.set(id, height);
      }
    }
  }
  for (const [targetId, elevation] of wanted) {
    const item = byId.get(targetId);
    if (!item) continue;
    const beforeElevation = readElevation(item);
    if (beforeElevation === elevation) continue;
    prepared.push({
      type: "elevation:adjust",
      id: targetId,
      metadataKey: META_KEY,
      metadataField: ELEVATION_FIELD,
      beforeElevation,
      afterElevation: normalizeElevation(elevation),
      expectedElevation: beforeElevation,
      beforePresent: Object.prototype.hasOwnProperty.call(item.metadata?.[META_KEY] || {}, ELEVATION_FIELD),
    });
  }
  return { prepared };
}

function zoneEjectionNoticeText(notice) {
  const name = notice?.name || "la creatura";
  const prefix = notice?.spellName ? `${notice.spellName}: ` : "";
  return notice?.kind === "beyond"
    ? `${prefix}per ${name} niente spazio libero entro 1,5 m, il token è più lontano.`
    : `${prefix}per ${name} nessuno spazio libero vicino, sposta il token a mano.`;
}

async function showZoneEjectionNotices(notices) {
  try {
    if (await OBR.player.getRole() !== "GM") return;
  } catch {
    return;
  }
  for (const notice of notices) {
    await OBR.notification.show(zoneEjectionNoticeText(notice), "WARNING").catch(() => {});
  }
}

async function prepareEffectsSideEffects(plan, command) {
  const descriptors = Array.isArray(command?.sideEffects) ? command.sideEffects : [];
  const prepared = [];
  if (plan.packSnapshots || descriptors.some(d=>["pack:cast","pack:manage","pack:rise"].includes(d?.type))) {
    const {preparePacks}=await import("./summonPack.js");
    const {effects,items,patches}=await preparePacks(plan,descriptors,command.commandId);
    if(patches.length){
      const applied=applyMetadataPatchesToPlan(plan,items,patches);
      if(applied.status)return applied;
    }
    for (const effect of effects) if (effect.type==="pack:remove" || effect.type==="pack:form") {
      for (const token of effect.tokens || effect.forms.filter(f=>f.before.metadata?.[META_KEY]?.spellPack?.insect).map(f=>f.before)) {
        if (!sameValue(plan.packSnapshots?.find(i=>i.id===token.id),token)) throw Error("Gruppo cambiato.");
        plan.changes=plan.changes.filter(c=>c.id!==token.id);
        plan.changedIds=plan.changedIds.filter(id=>id!==token.id);
      }
    }
    prepared.push(...effects);
  }
  if (descriptors.some(d=>d?.type==="spirit:cast") || plan.spiritSnapshots?.length) {
    const { prepareSpirits } = await import("./spellSpirit.js");
    const spirits=await prepareSpirits(plan,descriptors);
    for (const {type,item} of spirits) {
      if (type!=="spirit:remove") continue;
      const snapshot=plan.spiritSnapshots?.find(i=>i.id===item.id);
      if (!snapshot || !sameValue(snapshot,item)) throw new Error("Legame dello spirito cambiato.");
      // One item snapshot restores the creature, including HP and conditions from before the hit.
      plan.changes=plan.changes.filter(c=>c.id!==item.id);
      plan.changedIds=plan.changedIds.filter(id=>id!==item.id);
    }
    prepared.push(...spirits);
  }
  if (descriptors.some(d=>d?.type==="hound:create") || plan.houndSnapshots?.length) {
    const {prepareHounds}=await import("./sorcererHound.js");
    const hounds=await prepareHounds(plan,descriptors);
    for (const {type,item} of hounds) {
      if (type!=="hound:remove") continue;
      const snapshot=plan.houndSnapshots?.find(i=>i.id===item.id);
      if (!snapshot || !sameValue(snapshot,item)) throw new Error("Segugio cambiato.");
      plan.changes=plan.changes.filter(c=>c.id!==item.id);
      plan.changedIds=plan.changedIds.filter(id=>id!==item.id);
    }
    prepared.push(...hounds);
  }
  if (descriptors.some(d=>d?.type==="wildfire:create") ||
      plan.changes.some(c=>c.fields?.conditions && c.before?.conditions?.some(p=>p.mechanics?.wildfireId))) {
    const {prepareWildfire}=await import("./druidWildfire.js");
    const wildfire=await prepareWildfire(plan,descriptors);
    for (const {type,item} of wildfire) {
      if (type!=="wildfire:remove") continue;
      const snapshot=plan.wildfireSnapshots?.find(i=>i.id===item.id);
      if (!snapshot || !sameValue(snapshot,item)) throw new Error("Legame dello spirito cambiato.");
      // A single item history entry restores its pre-hit HP and conditions.
      plan.changes=plan.changes.filter(c=>c.id!==item.id);
      plan.changedIds=plan.changedIds.filter(id=>id!==item.id);
    }
    prepared.push(...wildfire);
  }
  for (const descriptor of descriptors) {
    if (["pack:cast","pack:manage","pack:rise"].includes(descriptor?.type)) continue;
    if (descriptor?.type==="wildfire:create" || descriptor?.type==="hound:create" || descriptor?.type==="spirit:cast") continue;
    if (descriptor?.type === "spell-active-resolution:validate") {
      const { validateSpellActiveResolutionCommit } = await import(
        "./spellActiveResolutionValidation.js"
      );
      const validation = await validateSpellActiveResolutionCommit(descriptor);
      if (!validation.valid) {
        return {
          status: EFFECTS_MUTATION_STATUS.CONFLICT,
          conflicts: validation.errors.map((reason) => ({ reason })),
        };
      }
      prepared.push({ type: descriptor.type });
    } else if (descriptor?.type === "static-zone:remove-ended") {
      const candidates = await zoneItemsForSelectors(descriptor.selectors || []);
      const boardTokenCandidates = await boardTokenItemsForSelectors(
        descriptor.selectors || [],
      );
      const auraCandidates = await auraItemsForSelectors(descriptor.selectors || []);
      const { staticSpellZoneItemsEndedByPlan } = await import("./spellStaticZoneCore.js");
      prepared.push({
        type: descriptor.type,
        items: uniqueSceneItems([
          ...staticSpellZoneItemsEndedByPlan(candidates, plan),
          ...spellBoardTokenItemsEndedByPlan(boardTokenCandidates, plan),
          ...auraItemsEndedByPlan(auraCandidates, plan),
        ]),
      });
    } else if (["ranger-beast:create","ranger-beast:remove"].includes(descriptor?.type)) {
      const {preparePrimalChange}=await import("./rangerPrimalSummon.js");
      const effect=await preparePrimalChange(descriptor,plan);
      if (effect) prepared.push(effect);
    } else if (descriptor?.type === "spell-board-token:place") {
      const spellId = String(descriptor.spellId || "").trim();
      const instanceId = String(descriptor.instanceId || "").trim();
      const casterId = String(descriptor.casterId || "").trim();
      const entityId = String(descriptor.entityId || "").trim();
      const objectSize = String(descriptor.objectSize || "").trim();
      const batch = descriptor.batch === true;
      const position = {
        x: Number(descriptor.position?.x),
        y: Number(descriptor.position?.y),
      };
      const rule = getSpellBoardTokenRule(spellId);
      if (
        !rule
        || !instanceId
        || !casterId
        || !entityId
        || !Number.isFinite(position.x)
        || !Number.isFinite(position.y)
      ) {
        return {
          status: EFFECTS_MUTATION_STATUS.CONFLICT,
          conflicts: [{ reason: "spell-board-token-placement-required" }],
        };
      }
      const existing = await boardTokenItemsForSelectors([{ instanceId }]);
      if (!batch && existing.length > 1) {
        return {
          status: EFFECTS_MUTATION_STATUS.CONFLICT,
          conflicts: [{ reason: "duplicate-spell-board-token", itemId: existing[0]?.id || null }],
        };
      }
      const [caster] = await OBR.scene.items.getItems([casterId]);
      const [bounds, dpi, scale] = await Promise.all([
        caster
          ? OBR.scene.items.getItemBounds([casterId]).catch(() => null)
          : null,
        OBR.scene.grid.getDpi().catch(() => 150),
        OBR.scene.grid.getScale().catch(() => ({ parsed: { multiplier: 1.5, unit: "m" } })),
      ]);
      const casterOrigin = itemCenter(bounds, caster);
      if (!caster || !casterOrigin) {
        return {
          status: EFFECTS_MUTATION_STATUS.CONFLICT,
          conflicts: [{ reason: "spell-board-token-caster-missing", itemId: casterId || null }],
        };
      }
      if (descriptor.rangeOverride !== true && !spellAreaOriginWithinRange({
        origin: position,
        casterOrigin,
        range: { value: rule.creationRangeMeters, unit: "m" },
        dpi,
        scale: scale?.parsed || scale,
      })) {
        return {
          status: EFFECTS_MUTATION_STATUS.CONFLICT,
          conflicts: [{ reason: "spell-board-token-out-of-range", itemId: casterId }],
        };
      }
      const existingItem = existing.find((item) => item.id === entityId)
        || (!batch && existing.length === 1 ? existing[0] : null);
      if (existingItem) {
        const before = clone(existingItem);
        const after = { ...clone(existingItem), position: clone(position) };
        prepared.push({ type: descriptor.type, before, after });
        continue;
      }
      const [idCollision] = await OBR.scene.items.getItems([entityId]);
      if (idCollision) {
        return {
          status: EFFECTS_MUTATION_STATUS.CONFLICT,
          conflicts: [{ reason: "spell-board-token-id-conflict", itemId: entityId }],
        };
      }
      const { buildSpellBoardTokenItem } = await import("./spellBoardToken.js");
      const item = buildSpellBoardTokenItem({
        entityId,
        spellId,
        instanceId,
        casterId,
        slotLevel: descriptor.slotLevel,
        casterHpMax: caster?.metadata?.[META_KEY]?.hpMax,
        casterAttitude: caster?.metadata?.[META_KEY]?.attitude,
        casterName: caster?.name || "",
        objectSize,
        position,
        number: descriptor.number,
        reviewKey: descriptor.reviewKey,
        reviewIndex: descriptor.batch ? descriptor.number - 1 : 0,
      });
      prepared.push({ type: descriptor.type, before: null, after: item });
    } else if (descriptor?.type === "spell-board-token:remove") {
      const itemId = String(descriptor.itemId || "").trim();
      const [item] = itemId ? await OBR.scene.items.getItems([itemId]) : [];
      if (
        !item
        || item.layer !== "PROP"
        || item.metadata?.[SPELL_BOARD_TOKEN_META_KEY]?.kind !== "spell-board-token"
      ) {
        return {
          status: EFFECTS_MUTATION_STATUS.CONFLICT,
          conflicts: [{ reason: "spell-board-token-missing", itemId: itemId || null }],
        };
      }
      prepared.push({ type: descriptor.type, item: clone(item) });
    } else if (descriptor?.type === "spell-board-token:create") {
      const spellId = String(descriptor.spellId || "").trim();
      const instanceId = String(descriptor.instanceId || "").trim();
      const casterId = String(descriptor.casterId || "").trim();
      const entityId = String(descriptor.entityId || "").trim();
      const rule = getSpellBoardTokenRule(spellId);
      if (!rule || !instanceId || !casterId || !entityId) {
        return {
          status: EFFECTS_MUTATION_STATUS.CONFLICT,
          conflicts: [{ reason: "spell-board-token-context-required" }],
        };
      }
      const existing = await boardTokenItemsForSelectors([{ instanceId }]);
      if (existing.length > 1) {
        return {
          status: EFFECTS_MUTATION_STATUS.CONFLICT,
          conflicts: [{ reason: "duplicate-spell-board-token", itemId: existing[0]?.id || null }],
        };
      }
      if (existing.length === 1) {
        prepared.push({ type: descriptor.type, item: null });
        continue;
      }
      const [caster] = await OBR.scene.items.getItems([casterId]);
      const [bounds, dpi] = await Promise.all([
        caster
          ? OBR.scene.items.getItemBounds([casterId]).catch(() => null)
          : null,
        OBR.scene.grid.getDpi().catch(() => 150),
      ]);
      const position = boardTokenStartPosition(bounds, caster, dpi);
      if (!caster || !position) {
        return {
          status: EFFECTS_MUTATION_STATUS.CONFLICT,
          conflicts: [{ reason: "spell-board-token-caster-missing", itemId: casterId || null }],
        };
      }
      const [idCollision] = await OBR.scene.items.getItems([entityId]);
      if (idCollision) {
        return {
          status: EFFECTS_MUTATION_STATUS.CONFLICT,
          conflicts: [{ reason: "spell-board-token-id-conflict", itemId: entityId }],
        };
      }
      const { buildSpellBoardTokenItem } = await import("./spellBoardToken.js");
      const item = buildSpellBoardTokenItem({
        entityId,
        spellId,
        instanceId,
        casterId,
        slotLevel: descriptor.slotLevel,
        casterHpMax: caster?.metadata?.[META_KEY]?.hpMax,
        casterAttitude: caster?.metadata?.[META_KEY]?.attitude,
        casterName: caster?.name || "",
        position,
      });
      prepared.push({ type: descriptor.type, item });
    } else if (descriptor?.type === "spell-board-token:update-state") {
      const instanceId = String(descriptor.instanceId || "").trim();
      const itemId = String(descriptor.itemId || "").trim();
      const candidates = await boardTokenItemsForSelectors([{ instanceId }]);
      const items = itemId
        ? candidates.filter((candidate) => candidate.id === itemId)
        : candidates;
      const item = items[0] || null;
      if ((itemId && items.length !== 1) || (!itemId && candidates.length !== 1)) {
        return {
          status: EFFECTS_MUTATION_STATUS.CONFLICT,
          conflicts: [{ reason: "spell-board-token-missing", itemId: item?.id || null }],
        };
      }
      const statePlan = planSpellBoardTokenStateUpdate({
        item,
        instanceId,
        action: descriptor.action,
        hp: descriptor.hp,
        targetIds: descriptor.targetIds,
      });
      if (!statePlan.valid) {
        return {
          status: EFFECTS_MUTATION_STATUS.CONFLICT,
          conflicts: statePlan.errors.map((reason) => ({ reason, itemId: item.id })),
        };
      }
      const boardTokenRule = getSpellBoardTokenRule(
        item.metadata?.[SPELL_BOARD_TOKEN_META_KEY]?.spellId,
      );
      const syncCanonicalHp = descriptor.hp !== undefined && boardTokenRule?.hasHitPoints === true;
      const canonicalBefore = syncCanonicalHp
        ? sceneItemMetadataSnapshot(item, META_KEY)
        : null;
      const canonicalBase = canonicalBefore?.present && canonicalBefore.value
        && typeof canonicalBefore.value === "object"
        ? clone(canonicalBefore.value)
        : {};
      const canonicalAfter = syncCanonicalHp
        ? {
          present: true,
          value: {
            ...canonicalBase,
            hp: statePlan.after.hp,
            hpMax: statePlan.after.hpMax,
          },
        }
        : null;
      prepared.push({
        type: descriptor.type,
        id: item.id,
        metadataKey: SPELL_BOARD_TOKEN_META_KEY,
        before: sceneItemMetadataSnapshot(item, SPELL_BOARD_TOKEN_META_KEY),
        after: { present: true, value: clone(statePlan.metadata) },
        ...(syncCanonicalHp
          ? {
            canonicalMetadataKey: META_KEY,
            canonicalBefore,
            canonicalAfter,
          }
          : {}),
        ...(descriptor.removeWhenZero === true && statePlan.after.hp === 0
          ? { removeWhenZero: true, beforeItem: clone(item) }
          : {}),
      });
    } else if (descriptor?.type === "static-zone:set-rule-choice") {
      const items = await zoneItemsForSelectors([descriptor.selector || {}]);
      if (descriptor.requireMatch === true && !items.length) {
        return { status: EFFECTS_MUTATION_STATUS.CONFLICT, conflicts: [{ reason: "missing-static-zone" }] };
      }
      prepared.push({
        type: descriptor.type,
        items,
        ruleChoice: String(descriptor.ruleChoice || "").trim(),
      });
    } else if (descriptor?.type === "static-zone:child-zones") {
      const rootId = String(descriptor.parentZoneId || descriptor.rootId || "").trim();
      const instanceId = String(descriptor.parentInstanceId || descriptor.instanceId || "").trim();
      const casterId = String(descriptor.casterId || "").trim();
      const [root] = rootId ? await OBR.scene.items.getItems([rootId]) : [];
      const rootMetadata = root?.metadata?.[SPELL_STATIC_ZONE_META_KEY];
      const allItems = await OBR.scene.items.getItems();
      const existingChildren = allItems.filter((item) => {
        const metadata = item?.metadata?.[SPELL_STATIC_ZONE_META_KEY];
        return metadata?.role === "subzone"
          && String(metadata.parentZoneId || metadata.parentId || "") === rootId
          && String(metadata.parentInstanceId || metadata.instanceId || "") === instanceId;
      });
      if (
        !root
        || rootMetadata?.role !== "root"
        || String(rootMetadata.instanceId || "") !== instanceId
        || String(rootMetadata.casterId || "") !== casterId
        || !instanceId
        || !casterId
      ) {
        return {
          status: EFFECTS_MUTATION_STATUS.CONFLICT,
          conflicts: [{ reason: "child-zone-parent-missing", itemId: rootId || null }],
        };
      }
      const parentArea = translatedZoneArea(root);
      const requested = Array.isArray(descriptor.items)
        ? descriptor.items.filter(Boolean)
        : [];
      const requestedIds = new Set();
      for (const item of requested) {
        const metadata = item?.metadata?.[SPELL_STATIC_ZONE_META_KEY];
        if (
          !item?.id
          || requestedIds.has(item.id)
          || !isSpellChildZoneMetadata(metadata)
          || metadata.parentZoneId !== rootId
          || metadata.parentInstanceId !== instanceId
          || metadata.casterId !== casterId
          || !parentArea
          || !validateChildZoneContainment({
            parentArea,
            childArea: translatedZoneArea(item),
            childKind: metadata.childKind,
          })
        ) {
          return {
            status: EFFECTS_MUTATION_STATUS.CONFLICT,
            conflicts: [{ reason: "child-zone-geometry-invalid", itemId: item?.id || null }],
          };
        }
        requestedIds.add(item.id);
      }
      const replaceKind = String(descriptor.replaceChildKind || "").trim();
      const beforeItems = existingChildren.filter((item) =>
        descriptor.removeAllChildren === true
        || (replaceKind
          && String(item.metadata?.[SPELL_STATIC_ZONE_META_KEY]?.childKind || "") === replaceKind)
        || (Array.isArray(descriptor.removeChildKinds)
          && descriptor.removeChildKinds.includes(
            String(item.metadata?.[SPELL_STATIC_ZONE_META_KEY]?.childKind || ""),
          ))
        // CAP-STRUCTURE: one destroyed panel or pillar, by its own id.
        || (Array.isArray(descriptor.removeChildItemIds)
          && descriptor.removeChildItemIds.includes(String(item.id || "")))
      );
      if (descriptor.singleActivation === true && existingChildren.length) {
        return {
          status: EFFECTS_MUTATION_STATUS.CONFLICT,
          conflicts: [{ reason: "child-zone-activation-already-used", itemId: existingChildren[0]?.id || null }],
        };
      }
      for (const item of requested) {
        const collision = allItems.find((candidate) => candidate.id === item.id);
        if (collision && !beforeItems.some((before) => before.id === item.id)) {
          return {
            status: EFFECTS_MUTATION_STATUS.CONFLICT,
            conflicts: [{ reason: "child-zone-item-id-conflict", itemId: item.id }],
          };
        }
      }
      prepared.push({
        type: descriptor.type,
        parentZoneId: rootId,
        parentInstanceId: instanceId,
        beforeItems: beforeItems.map((item) => clone(item)),
        afterItems: requested.map((item) => clone(item)),
      });
    } else if (descriptor?.type === "static-zone:move") {
      const zoneItemId = String(descriptor.zoneItemId || "").trim();
      const instanceId = String(descriptor.instanceId || "").trim();
      const ruleId = String(descriptor.ruleId || "").trim();
      const casterId = String(descriptor.casterId || "").trim();
      const [root] = zoneItemId
        ? await OBR.scene.items.getItems([zoneItemId])
        : [];
      const rule = getSpellAreaRuleById(ruleId);
      const allItems = await OBR.scene.items.getItems();
      const candidates = allItems
        .filter((item) => (
          item?.layer === "CHARACTER"
          && !item?.attachedTo
          && !!item?.metadata?.[META_KEY]
        ))
        .map(async (item) => ({
          id: item.id,
          bounds: await OBR.scene.items.getItemBounds([item.id]).catch(() => null),
        }));
      const [dpi, scale, sceneMetadata] = await Promise.all([
        OBR.scene.grid.getDpi().catch(() => 150),
        OBR.scene.grid.getScale().catch(() => ({ parsed: { multiplier: 1.5, unit: "m" } })),
        OBR.scene.getMetadata().catch(() => ({})),
      ]);
      const movementPlan = planSpellZoneMovement({
        rule,
        zoneItem: root,
        initialPosition: descriptor.initialPosition,
        proposedPosition: descriptor.proposedPosition,
        dpi,
        scale,
        instanceId,
        casterId,
        sceneEpoch: command?.sceneEpoch,
        currentSceneEpoch: currentSceneEpoch(),
        contactCandidates: await Promise.all(candidates),
        contactTargetId: descriptor.contactTargetId,
        movementChoice: descriptor.movementChoice,
      });
      if (!movementPlan.valid) {
        return {
          status: EFFECTS_MUTATION_STATUS.CONFLICT,
          conflicts: movementPlan.errors.map((reason) => ({
            reason,
            itemId: zoneItemId || null,
          })),
        };
      }
      const metadata = root?.metadata?.[SPELL_STATIC_ZONE_META_KEY];
      const runtime = normalizeSpellZoneTriggerRuntime(metadata?.triggerRuntime);
      const contactTargets = movementPlan.firstContact?.targetId
        ? [movementPlan.firstContact.targetId]
        : [];
      const movementTargetIds = uniqueIds([
        ...contactTargets,
        ...(movementPlan.movement?.sweptArea === true
          ? movementPlan.crossingTargetIds
          : []),
      ]);
      const areaMoveTargetIds = Object.fromEntries(
        (rule?.zonePolicy?.triggers || [])
          .filter((trigger) => (
            trigger?.requiresAreaMove === true
            && trigger?.triggerOnAreaMove === true
          ))
          .map((trigger) => [trigger.id, movementTargetIds]),
      );
      const afterMetadata = {
        ...metadata,
        [SPELL_ZONE_MOVEMENT_CONTROL_FIELD]: {
          commandId: String(command?.commandId || "").trim(),
          position: clone(movementPlan.finalPosition),
        },
        triggerRuntime: {
          ...runtime,
          areaMoveTargetIds,
        },
      };
      if (!root || !metadata) {
        return {
          status: EFFECTS_MUTATION_STATUS.CONFLICT,
          conflicts: [{ reason: "missing-static-zone", itemId: zoneItemId || null }],
        };
      }
      const carriedItemIds = uniqueIds([
        ...(Array.isArray(descriptor.carriedItemIds) ? descriptor.carriedItemIds : []),
        ...staticZoneCarriedItemIds(allItems, {
          instanceId,
          effectIds: movementPlan.movement?.carriedEffectIds
            || rule?.zonePolicy?.carriedEffectIds,
        }),
      ])
        .filter((itemId) => itemId !== zoneItemId);
      const carriedItems = [];
      if (carriedItemIds.length) {
        const carriedSceneItems = await OBR.scene.items.getItems(carriedItemIds);
        const carriedById = new Map(carriedSceneItems.map((item) => [item?.id, item]));
        const missingIds = carriedItemIds.filter((itemId) => !carriedById.has(itemId));
        if (missingIds.length) {
          return {
            status: EFFECTS_MUTATION_STATUS.CONFLICT,
            conflicts: missingIds.map((itemId) => ({
              reason: "static-zone-carried-item-missing",
              itemId,
            })),
          };
        }
        const delta = {
          x: Number(movementPlan.finalPosition.x) - Number(root.position.x),
          y: Number(movementPlan.finalPosition.y) - Number(root.position.y),
        };
        for (const itemId of carriedItemIds) {
          const item = carriedById.get(itemId);
          if (item?.layer !== "CHARACTER" || item?.attachedTo) {
            return {
              status: EFFECTS_MUTATION_STATUS.CONFLICT,
              conflicts: [{
                reason: "static-zone-carried-item-not-top-level-character",
                itemId,
              }],
            };
          }
          const x = Number(item?.position?.x);
          const y = Number(item?.position?.y);
          if (!Number.isFinite(x) || !Number.isFinite(y)) {
            return {
              status: EFFECTS_MUTATION_STATUS.CONFLICT,
              conflicts: [{
                reason: "static-zone-carried-item-position-invalid",
                itemId,
              }],
            };
          }
          carriedItems.push({
            id: itemId,
            beforePosition: { x, y },
            afterPosition: { x: x + delta.x, y: y + delta.y },
            ...staticZoneCarriedItemIdentity(item),
          });
        }
      }
      let subzone = null;
      if (
        rule?.spellId === "xanathar-diavoletto-di-polvere"
        && movementPlan.movementChoice === "dust-terrain"
      ) {
        const { buildStaticSpellZoneSubzoneItem } = await import("./spellStaticZone.js");
        const existingSubzones = allItems.filter((item) => {
          const itemMetadata = item?.metadata?.[SPELL_STATIC_ZONE_META_KEY];
          return itemMetadata?.role === "subzone"
            && String(itemMetadata.instanceId || "") === instanceId;
        });
        const translated = translatedZoneArea(root, movementPlan.finalPosition);
        const center = translated?.origin || movementPlan.finalPosition;
        const expiresTurnKey = nextCasterTurnKey(
          sceneMetadata?.[`${ID}/state`],
          casterId,
        );
        const afterSubzone = buildStaticSpellZoneSubzoneItem({
          ruleId,
          instanceId,
          casterId,
          parentId: zoneItemId,
          spellName: root?.name?.replace(/^Zona:\s*/u, "") || rule.spellId,
          center,
          radiusMeters: 3,
          dpi,
          scale,
          expiresTurnKey,
          style: root?.metadata?.[`${ID}/aoeArea`]?.style,
        });
        subzone = {
          beforeItems: existingSubzones.map((item) => clone(item)),
          afterItem: clone(afterSubzone),
        };
      } else if (rule?.spellId === "xanathar-diavoletto-di-polvere") {
        const existingSubzones = allItems.filter((item) => {
          const itemMetadata = item?.metadata?.[SPELL_STATIC_ZONE_META_KEY];
          return itemMetadata?.role === "subzone"
            && String(itemMetadata.instanceId || "") === instanceId;
        });
        subzone = {
          beforeItems: existingSubzones.map((item) => clone(item)),
          afterItem: null,
        };
      }
      prepared.push({
        type: descriptor.type,
        id: zoneItemId,
        instanceId,
        ruleId,
        casterId,
        beforePosition: clone(root.position),
        afterPosition: clone(movementPlan.finalPosition),
        metadataKey: SPELL_STATIC_ZONE_META_KEY,
        beforeMetadata: sceneItemMetadataSnapshot(root, SPELL_STATIC_ZONE_META_KEY),
        afterMetadata: { present: true, value: clone(afterMetadata) },
        movementPlan,
        ...(carriedItems.length ? { carriedItems: clone(carriedItems) } : {}),
        ...(subzone ? { subzone } : {}),
      });
    } else if (descriptor?.type === "static-zone:reorient") {
      const zoneItemId = String(descriptor.zoneItemId || "").trim();
      const instanceId = String(descriptor.instanceId || "").trim();
      const ruleId = String(descriptor.ruleId || "").trim();
      const casterId = String(descriptor.casterId || "").trim();
      const allItems = await OBR.scene.items.getItems();
      const root = allItems.find((item) => item?.id === zoneItemId);
      const rootMetadata = root?.metadata?.[SPELL_STATIC_ZONE_META_KEY];
      const rule = getSpellAreaRuleById(ruleId);
      const geometry = allItems.find((item) => {
        const metadata = item?.metadata?.[SPELL_STATIC_ZONE_META_KEY];
        return metadata?.role === "geometry"
          && metadata.parentId === zoneItemId
          && metadata.instanceId === instanceId
          && metadata.ruleId === ruleId
          && metadata.casterId === casterId;
      });
      const caster = allItems.find((item) => item?.id === casterId);
      if (
        !root
        || !rootMetadata
        || rootMetadata.role !== "root"
        || rootMetadata.instanceId !== instanceId
        || rootMetadata.ruleId !== ruleId
        || rootMetadata.casterId !== casterId
        || !rule
        || rule.kind !== "zone"
        || !caster
      ) {
        return {
          status: EFFECTS_MUTATION_STATUS.CONFLICT,
          conflicts: [{ reason: "static-zone-reorientation-context-invalid", itemId: zoneItemId || null }],
        };
      }
      try {
        const { buildStaticSpellZoneReorientationItems } = await import(
          "./spellStaticZone.js"
        );
        const reorientation = buildStaticSpellZoneReorientationItems({
          root,
          geometry,
          preview: descriptor.preview,
          casterPosition: caster.position,
        });
        const items = [
          { before: clone(root), after: clone(reorientation.root) },
          ...(reorientation.geometry
            ? [{ before: clone(geometry), after: clone(reorientation.geometry) }]
            : []),
        ];
        prepared.push({
          type: descriptor.type,
          zoneItemId,
          instanceId,
          ruleId,
          casterId,
          items,
        });
      } catch (error) {
        return {
          status: EFFECTS_MUTATION_STATUS.CONFLICT,
          conflicts: [{
            reason: String(error?.message || "static-zone-reorientation-invalid"),
            itemId: zoneItemId || null,
          }],
        };
      }
    } else if (descriptor?.type === "reminder:consume-zone-activation") {
      const itemId = String(descriptor.itemId || "").trim();
      const metadataKey = String(descriptor.metadataKey || "").trim();
      const activationId = String(descriptor.activationId || "").trim();
      const allowedKeys = new Set([
        SPELL_STATIC_ZONE_META_KEY,
        SPELL_AURA_META_KEY,
        CLASS_FEATURE_AURA_META_KEY,
        CUSTOM_AURA_META_KEY,
      ]);
      const [item] = itemId ? await OBR.scene.items.getItems([itemId]) : [];
      const metadata = item?.metadata?.[metadataKey];
      const runtime = normalizeSpellZoneTriggerRuntime(metadata?.triggerRuntime);
      const activation = runtime.pending.find((entry) => entry.id === activationId);
      const targetId = String(descriptor.targetId || "").trim();
      if (
        !item
        || !allowedKeys.has(metadataKey)
        || !metadata
        || !activation
        || (targetId && !activation.targetIds.includes(targetId))
      ) {
        return {
          status: EFFECTS_MUTATION_STATUS.CONFLICT,
          conflicts: [{ reason: "stale-reminder-activation", itemId: itemId || null }],
        };
      }
      const after = {
        ...metadata,
        triggerRuntime: consumeSpellZoneTrigger(runtime, activationId, targetId),
      };
      prepared.push({
        type: descriptor.type,
        id: itemId,
        metadataKey,
        activationId,
        activation: clone(activation),
        before: { present: true, value: clone(metadata) },
        after: { present: true, value: clone(after) },
      });
    } else if (descriptor?.type === "token:teleport") {
      const targetId = String(descriptor.targetId || "").trim();
      const position = {
        x: Number(descriptor.position?.x),
        y: Number(descriptor.position?.y),
      };
      if (!targetId || !Number.isFinite(position.x) || !Number.isFinite(position.y)) {
        return {
          status: EFFECTS_MUTATION_STATUS.CONFLICT,
          conflicts: [{ reason: "token-teleport-invalid-position", itemId: targetId || null }],
        };
      }
      const [targetItem] = await OBR.scene.items.getItems([targetId]);
      if (!targetItem) {
        return {
          status: EFFECTS_MUTATION_STATUS.CONFLICT,
          conflicts: [{ reason: "token-teleport-target-missing", itemId: targetId }],
        };
      }
      if (descriptor.wildfireOrigin && !sameValue(descriptor.wildfireOrigin,targetItem.position))
        return {status:EFFECTS_MUTATION_STATUS.CONFLICT,reason:"wildfire-origin-changed"};
      const beforePosition = clone(targetItem.position);
      const afterPosition = clone(position);
      prepared.push({
        type: descriptor.type,
        id: targetId,
        operationId: String(descriptor.operationId || command.commandId || "").trim(),
        name: String(targetItem.name || "").trim(),
        beforePosition,
        afterPosition,
        before: { id: targetId, name: targetItem.name, position: beforePosition },
        after: { id: targetId, name: targetItem.name, position: afterPosition },
        restoreVisible: targetItem.visible !== false,
        skipAnimation: descriptor.skipAnimation === true,
        ...(descriptor.wildfireOrigin ? {preserveVisibility:true} : {}),
        // When the token vanishes, moves and is back, for the clips with a pace of their own (the Wild Surge's leap).
        ...(teleportPace(descriptor.pace) ? { pace: teleportPace(descriptor.pace) } : {}),
      });
    } else if (descriptor?.type === "elevation:adjust") {
      const targetId = String(descriptor.targetId || "").trim();
      const hasMax = Object.prototype.hasOwnProperty.call(descriptor, "max")
        && descriptor.max !== undefined
        && descriptor.max !== null;
      const [targetItem] = targetId
        ? await OBR.scene.items.getItems([targetId])
        : [];
      const scale = typeof OBR.scene?.grid?.getScale === "function"
        ? await OBR.scene.grid.getScale().catch(() => null)
        : null;
      // An absolute height instead of a step: a zone's (the Watery Sphere's), the ground (zoneLandingCore.js).
      const hasValue = descriptor.value !== undefined && descriptor.value !== null;
      const absolute = hasValue ? elevationInputToCanonical(descriptor.value, scale) : null;
      const delta = hasValue ? 0 : elevationInputToCanonical(descriptor.delta, scale);
      const maxElevation = hasMax
        ? elevationInputToCanonical(descriptor.max, scale)
        : null;
      const expectedElevation = descriptor.expectedElevation === undefined
        ? null
        : elevationInputToCanonical(descriptor.expectedElevation, scale);
      if (!targetId || !targetItem) {
        return {
          status: EFFECTS_MUTATION_STATUS.CONFLICT,
          conflicts: [{
            reason: "elevation-adjust-target-missing",
            itemId: targetId || null,
          }],
        };
      }
      if (
        !Number.isFinite(delta)
        || (hasValue && (!Number.isFinite(absolute) || absolute < 0))
        || (hasMax && !Number.isFinite(maxElevation))
      ) {
        return {
          status: EFFECTS_MUTATION_STATUS.CONFLICT,
          conflicts: [{
            reason: "elevation-adjust-value-invalid",
            itemId: targetId,
          }],
        };
      }
      const beforeElevation = readElevation(targetItem);
      if (expectedElevation !== null
        && (!Number.isFinite(expectedElevation) || expectedElevation !== beforeElevation)) {
        return {
          status: EFFECTS_MUTATION_STATUS.CONFLICT,
          conflicts: [{
            reason: "elevation-adjust-expected-value-mismatch",
            itemId: targetId,
            field: ELEVATION_FIELD,
            expected: expectedElevation,
            actual: beforeElevation,
          }],
        };
      }
      const proposedElevation = normalizeElevation(hasValue ? absolute : beforeElevation + delta);
      const afterElevation = hasMax
        ? normalizeElevation(Math.min(proposedElevation, maxElevation))
        : proposedElevation;
      prepared.push({
        type: descriptor.type,
        id: targetId,
        metadataKey: META_KEY,
        metadataField: ELEVATION_FIELD,
        beforeElevation,
        afterElevation,
        expectedElevation: beforeElevation,
        beforePresent: Object.prototype.hasOwnProperty.call(
          targetItem.metadata?.[META_KEY] || {},
          ELEVATION_FIELD,
        ),
      });
    }
  }
  // CAP-CARRIAGE: who leaves a zone that holds creatures, and where (prepareZoneEjections).
  const ejection = await prepareZoneEjections(plan, command, descriptors);
  prepared.push(...ejection.prepared);
  if (ejection.notices.length) plan.zoneEjectionNotices = ejection.notices;
  // CAP-CARRIAGE: the heights that go with it: landings, lifts, Imposta quota… on a zone (prepareZoneHeights).
  const heights = await prepareZoneHeights(plan, descriptors);
  if (heights.conflict) return { status: EFFECTS_MUTATION_STATUS.CONFLICT, conflicts: [heights.conflict] };
  prepared.push(...heights.prepared);
  // A spell's token brought to 0 HP by this command leaves the map (planZeroHpSpellBoardToken), unless the command
  // already removes it (a spell area, the token's own HP editor, the end of its spell).
  const handledTokenIds = new Set(prepared.flatMap((entry) => [
    entry?.item?.id,
    entry?.type === "spell-board-token:update-state" ? entry.id : "",
    ...(Array.isArray(entry?.items) ? entry.items.map((item) => item?.id) : []),
  ]).filter(Boolean));
  const zeroHpTokenIds = (plan.zeroHpBoardTokenIds || []).filter((id) => !handledTokenIds.has(id));
  if (zeroHpTokenIds.length) {
    for (const item of await OBR.scene.items.getItems(zeroHpTokenIds)) {
      if (spellBoardTokenHpTarget(item)) prepared.push({ type: "spell-board-token:remove", item: clone(item) });
    }
  }
  plan.preparedSideEffects = prepared;
  return plan;
}

async function restoreUpdatedSceneItems(snapshots = []) {
  const byId = new Map(snapshots.map((item) => [item?.id, item]).filter(([id]) => id));
  if (!byId.size) return;
  for (const snapshot of snapshots) {
    if (snapshot?.id && snapshot?.position) {
      suppressMovementHistory(snapshot.id, snapshot.position);
    }
  }
  await OBR.scene.items.updateItems([...byId.keys()], (drafts) => {
    for (const draft of drafts) {
      const snapshot = byId.get(draft.id);
      if (!snapshot) continue;
      if (Object.prototype.hasOwnProperty.call(snapshot, "position")) {
        draft.position = clone(snapshot.position);
      }
      if (Object.prototype.hasOwnProperty.call(snapshot, "visible")) {
        draft.visible = snapshot.visible !== false;
      }
      if (Object.prototype.hasOwnProperty.call(snapshot, "commands")) {
        draft.commands = clone(snapshot.commands);
      }
      if (snapshot.metadata && typeof snapshot.metadata === "object") {
        draft.metadata = {
          ...(draft.metadata || {}),
          ...Object.fromEntries(
            Object.entries(snapshot.metadata).map(([key, value]) => [key, clone(value)]),
          ),
        };
      }
    }
  });
}

async function restoreSceneItemMetadataFields(snapshots = []) {
  const byId = new Map(snapshots.map((entry) => [entry?.id, entry]).filter(([id]) => id));
  if (!byId.size) return;
  await OBR.scene.items.updateItems([...byId.keys()], (drafts) => {
    for (const draft of drafts) {
      const entry = byId.get(draft.id);
      if (!entry?.metadataKey) continue;
      const metadata = { ...(draft.metadata || {}) };
      if (entry.snapshot?.present) metadata[entry.metadataKey] = clone(entry.snapshot.value);
      else delete metadata[entry.metadataKey];
      draft.metadata = metadata;
    }
  });
}

function postCommitError(phase, error) {
  return {
    phase,
    name: String(error?.name || "Error"),
    message: String(error?.message || error || "Post-commit effects operation failed."),
  };
}

function staticZoneRuleChoiceAfterSnapshot(item, ruleChoice) {
  const metadata = clone(item?.metadata?.[SPELL_STATIC_ZONE_META_KEY]);
  if (!metadata || typeof metadata !== "object") return { present: false };
  const triggerRuntime = metadata.triggerRuntime
    && typeof metadata.triggerRuntime === "object"
    ? { ...metadata.triggerRuntime, pending: [] }
    : metadata.triggerRuntime;
  return {
    present: true,
    value: {
      ...metadata,
      ruleChoice: String(ruleChoice || "").trim(),
      ...(triggerRuntime ? { triggerRuntime } : {}),
    },
  };
}

async function applyPreparedSideEffect(sideEffect, isCurrent) {
  if(sideEffect.type==="pack:form"){
    const forms=sideEffect.forms;
    if(!isCurrent())throw Error("Scena cambiata.");
    if(sideEffect.referenceId){
      const {placementFloor}=await import("./classPlacementFloor.js");
      placementFloor(sideEffect.referenceId,sideEffect.floorId);
    }
    await OBR.scene.items.updateItems(forms.map(f=>f.before.id),drafts=>{
      if(!isCurrent() || drafts.length!==forms.length)throw Error("Selezione cambiata.");
      for(const draft of drafts){
        const {before,after}=forms.find(f=>f.before.id===draft.id);
        const actual=isDraft(draft)?current(draft):draft;
        if(sameValue(actual,after))continue;
        if(!sameValue(actual,before))throw Error("Insetto cambiato.");
        applyHistoryItemSnapshot(draft,after);
      }
    });
    return forms.map(({before,after})=>({id:before.id,type:"item",before,after}));
  }
  if (["pack:add","pack:remove"].includes(sideEffect.type)) {
    const {applyPack}=await import("./summonPack.js");
    return applyPack(sideEffect,isCurrent,sameValue);
  }
  if (!isCurrent()) throw new Error("stale-before-side-effect");
  if (sideEffect.type === "spell-active-resolution:validate") return [];
  if (sideEffect.type === "elevation:adjust") {
    const targetId = String(sideEffect.id || sideEffect.targetId || "").trim();
    const metadataKey = String(sideEffect.metadataKey || "").trim();
    const metadataField = String(sideEffect.metadataField || "").trim();
    const expectedElevation = Number(sideEffect.expectedElevation ?? sideEffect.beforeElevation);
    const afterElevation = Number(sideEffect.afterElevation);
    if (
      !targetId
      || metadataKey !== META_KEY
      || metadataField !== ELEVATION_FIELD
      || !Number.isFinite(expectedElevation)
      || !Number.isFinite(afterElevation)
    ) {
      throw new Error("elevation-adjust-invalid");
    }
    const [current] = await OBR.scene.items.getItems([targetId]);
    if (!current) throw new Error("elevation-adjust-target-missing");
    if (readElevation(current) !== expectedElevation) {
      throw new Error("elevation-adjust-stale");
    }
    if (!isCurrent()) throw new Error("stale-before-elevation-adjust");
    if (expectedElevation === afterElevation) return [];
    // This entry records the elevation itself: not a move of the token as well.
    suppressElevationHistory(targetId, 5000);
    await OBR.scene.items.updateItems([targetId], (drafts) => {
      const draft = drafts.find((item) => item?.id === targetId);
      if (!draft) throw new Error("elevation-adjust-target-missing");
      if (readElevation(draft) !== expectedElevation) {
        throw new Error("elevation-adjust-stale");
      }
      if (!isCurrent()) throw new Error("stale-before-elevation-adjust-update");
      const tokenMeta = { ...(draft.metadata?.[META_KEY] || {}) };
      tokenMeta[ELEVATION_FIELD] = normalizeElevation(afterElevation);
      draft.metadata = {
        ...(draft.metadata || {}),
        [META_KEY]: tokenMeta,
      };
    });
    if (!isCurrent()) throw new Error("stale-after-elevation-adjust");
    return [{
      id: targetId,
      type: "elevation:adjust",
      metadataKey: META_KEY,
      metadataField: ELEVATION_FIELD,
      beforeElevation: expectedElevation,
      afterElevation: normalizeElevation(afterElevation),
      beforePresent: sideEffect.beforePresent === true,
    }];
  }
  if (sideEffect.type === "token:teleport") {
    const targetId = String(sideEffect.id || "").trim();
    const afterPosition = sideEffect.afterPosition || null;
    const beforePosition = sideEffect.beforePosition || null;
    const hasPosition = (value) => (
      !!value
      && Number.isFinite(value.x)
      && Number.isFinite(value.y)
    );
    if (!targetId || !hasPosition(beforePosition) || !hasPosition(afterPosition)) {
      throw new Error("token-teleport-invalid");
    }
    const [actual] = await OBR.scene.items.getItems([targetId]);
    if (!actual) throw new Error("token-teleport-target-missing");
    if (!isCurrent()) throw new Error("stale-before-token-teleport");
    suppressMovementHistory(targetId, afterPosition, 5000, { relocation: true });
    const skipAnimation = sideEffect.skipAnimation === true;
    const operationId = String(sideEffect.operationId || "").trim();
    cancelActiveTeleportAnimation(targetId);
    if (!skipAnimation) {
      const pace = remainingPace(teleportPace(sideEffect.pace) || TELEPORT_PACE);
      const carried = pace.hide === undefined;
      const now = carried ? hostClock()?.() : null;
      if (Number.isFinite(now)) scheduledMoveTimes.set(sideEffect, now + pace.move);
      const animation = { operationId, timers: [], ...(carried ? { carried } : {}) };
      activeTeleportAnimations.set(targetId, animation);
      if (!carried) animation.timers.push(setTimeout(async () => {
        try {
          if (!isCurrent() || !teleportAnimationIsActive(targetId, operationId)) return;
          await OBR.scene.items.updateItems([targetId], (drafts) => {
            if (!teleportAnimationIsActive(targetId, operationId)) return;
            for (const draft of drafts) {
              if (draft.id === targetId) draft.visible = false;
            }
          });
        } catch {}
      }, pace.hide));
      animation.timers.push(setTimeout(async () => {
        try {
          if (!isCurrent() || !teleportAnimationIsActive(targetId, operationId)) return;
          suppressMovementHistory(targetId, afterPosition, 5000, { relocation: true });
          await OBR.scene.items.updateItems([targetId], (drafts) => {
            if (!teleportAnimationIsActive(targetId, operationId)) return;
            for (const draft of drafts) {
              if (draft.id === targetId) draft.position = clone(afterPosition);
            }
          });
          if (carried && teleportAnimationIsActive(targetId, operationId)) activeTeleportAnimations.delete(targetId);
        } catch {}
      }, pace.move));
      if (!carried) animation.timers.push(setTimeout(async () => {
        try {
          if (!isCurrent() || !teleportAnimationIsActive(targetId, operationId)) return;
          await OBR.scene.items.updateItems([targetId], (drafts) => {
            if (!teleportAnimationIsActive(targetId, operationId)) return;
            for (const draft of drafts) {
              if (draft.id === targetId) draft.visible = true;
            }
          });
          if (teleportAnimationIsActive(targetId, operationId)) {
            activeTeleportAnimations.delete(targetId);
          }
        } catch {}
      }, pace.show));
    } else {
      await OBR.scene.items.updateItems([targetId], (drafts) => {
        for (const draft of drafts) {
          if (draft.id === targetId) {
            if (sideEffect.recoveryExpectedPosition && !sameValue(draft.position, sideEffect.recoveryExpectedPosition)) {
              throw new Error("recovery-teleport-conflict");
            }
            draft.position = clone(afterPosition);
            // A creature pushed out of a zone keeps its visibility (prepareZoneEjections).
            if (sideEffect.preserveVisibility !== true) draft.visible = true;
          }
        }
      });
    }
    return [{
      id: targetId,
      type: "token:teleport",
      operationId,
      name: String(actual.name || sideEffect.name || "").trim(),
      beforePosition: clone(beforePosition),
      afterPosition: clone(afterPosition),
      before: { id: targetId, name: actual.name, position: clone(beforePosition) },
      after: { id: targetId, name: actual.name, position: clone(afterPosition) },
    }];
  }
  if (sideEffect.type === "spell-board-token:place") {
    const before = sideEffect.before || null;
    const after = sideEffect.after || null;
    if (!after?.id) return [];
    const [actual] = await OBR.scene.items.getItems([after.id]);
    if (before === null) {
      if (actual) throw new Error("spell-board-token-place-create-conflict");
      if (!isCurrent()) throw new Error("stale-before-spell-board-token-place-create");
      await OBR.scene.items.addItems([clone(after)]);
    } else {
      if (!actual || !sameValue(actual, before)) {
        throw new Error("spell-board-token-place-update-conflict");
      }
      if (!isCurrent()) throw new Error("stale-before-spell-board-token-place-update");
      await OBR.scene.items.updateItems([after.id], (drafts) => {
        for (const draft of drafts) {
          if (draft.id === after.id) draft.position = clone(after.position);
        }
      });
    }
    return [{
      id: after.id,
      type: "item",
      before: clone(before),
      after: clone(after),
    }];
  }
  if (sideEffect.type === "spell-board-token:create" || sideEffect.type==="ranger-beast:create" || sideEffect.type==="wildfire:create" || sideEffect.type==="hound:create" || sideEffect.type==="spirit:create") {
    const item = sideEffect.item;
    if (!item?.id) return [];
    const [existing] = await OBR.scene.items.getItems([item.id]);
    if (existing) {
      if (sameValue(existing, item)) return [];
      throw new Error("spell-board-token-create-conflict");
    }
    if (!isCurrent()) throw new Error("stale-before-spell-board-token-create");
    if (sideEffect.referenceId) placementFloor(sideEffect.referenceId,sideEffect.floorId);
    await OBR.scene.items.addItems([clone(item)]);
    return [{ id: item.id, type: "item", before: null, after: clone(item) }];
  }
  if (sideEffect.type === "spell-board-token:remove" || sideEffect.type==="ranger-beast:remove" || sideEffect.type==="wildfire:remove" || sideEffect.type==="hound:remove" || sideEffect.type==="spirit:remove") {
    const expected = sideEffect.item;
    if (!expected?.id) return [];
    const [actual] = await OBR.scene.items.getItems([expected.id]);
    if (!actual) return [];
    if (!sameValue(actual, expected)) throw new Error("spell-board-token-remove-conflict");
    if (!isCurrent()) throw new Error("stale-before-spell-board-token-remove");
    await OBR.scene.items.deleteItems([expected.id]);
    return [{
      id: expected.id,
      type: "item",
      before: clone(expected),
      after: null,
    }];
  }
  if (sideEffect.type === "spell-board-token:update-state") {
    const [item] = await OBR.scene.items.getItems([sideEffect.id]);
    if (!item) throw new Error("spell-board-token-update-missing");
    const actual = sceneItemMetadataSnapshot(item, sideEffect.metadataKey);
    if (!metadataSnapshotMatches(actual, sideEffect.before)) {
      throw new Error("spell-board-token-update-stale");
    }
    if (sideEffect.canonicalMetadataKey && !metadataSnapshotMatches(
      sceneItemMetadataSnapshot(item, sideEffect.canonicalMetadataKey),
      sideEffect.canonicalBefore,
    )) {
      throw new Error("spell-board-token-canonical-hp-stale");
    }
    if (!isCurrent()) throw new Error("stale-before-spell-board-token-update");
    if (sideEffect.removeWhenZero === true) {
      await OBR.scene.items.deleteItems([sideEffect.id]);
      return [{
        id: sideEffect.id,
        type: "item",
        before: clone(sideEffect.beforeItem || item),
        after: null,
      }];
    }
    await OBR.scene.items.updateItems([sideEffect.id], (drafts) => {
      for (const draft of drafts) {
        if (draft.id !== sideEffect.id) continue;
        const metadata = { ...(draft.metadata || {}) };
        metadata[sideEffect.metadataKey] = clone(sideEffect.after.value);
        if (sideEffect.canonicalMetadataKey) {
          metadata[sideEffect.canonicalMetadataKey] = clone(sideEffect.canonicalAfter.value);
        }
        draft.metadata = metadata;
      }
    });
    const changes = [{
      id: sideEffect.id,
      type: "metadata",
      metadataKey: sideEffect.metadataKey,
      before: clone(sideEffect.before),
      after: clone(sideEffect.after),
    }];
    if (sideEffect.canonicalMetadataKey) {
      changes.push({
        id: sideEffect.id,
        type: "metadata",
        metadataKey: sideEffect.canonicalMetadataKey,
        before: clone(sideEffect.canonicalBefore),
        after: clone(sideEffect.canonicalAfter),
      });
    }
    return changes;
  }
  if (sideEffect.type === "static-zone:remove-ended") {
    const items = sideEffect.items || [];
    const ids = items.map((item) => item?.id).filter(Boolean);
    const existing = ids.length ? await OBR.scene.items.getItems(ids) : [];
    if (!isCurrent()) throw new Error("stale-after-zone-removal-read");
    const existingIds = existing.map((item) => item?.id).filter(Boolean);
    if (existingIds.length) {
      await OBR.scene.items.deleteItems(existingIds);
      if (!isCurrent()) throw new Error("stale-after-zone-removal-delete");
    }
    return items.map((item) => ({ id: item.id, before: clone(item), after: null }));
  }
  if (sideEffect.type === "static-zone:reorient") {
    const entries = Array.isArray(sideEffect.items) ? sideEffect.items : [];
    const ids = entries.map((entry) => entry?.before?.id).filter(Boolean);
    const currentItems = ids.length ? await OBR.scene.items.getItems(ids) : [];
    if (
      currentItems.length !== entries.length
      || currentItems.some((item) => {
        const entry = entries.find((candidate) => candidate?.before?.id === item.id);
        return !entry || !sameValue(item, entry.before);
      })
    ) {
      throw new Error("static-zone-reorientation-stale");
    }
    if (!isCurrent()) throw new Error("stale-before-static-zone-reorientation");
    const afterById = new Map(
      entries.map((entry) => [entry.after?.id || entry.before?.id, entry.after]),
    );
    await OBR.scene.items.updateItems(ids, (drafts) => {
      for (const draft of drafts) {
        const after = afterById.get(draft.id);
        if (!after) continue;
        if (Object.prototype.hasOwnProperty.call(after, "position")) {
          draft.position = clone(after.position);
        }
        if (Object.prototype.hasOwnProperty.call(after, "commands")) {
          draft.commands = clone(after.commands);
        }
        if (after.metadata && typeof after.metadata === "object") {
          draft.metadata = {
            ...(draft.metadata || {}),
            ...Object.fromEntries(
              Object.entries(after.metadata).map(([key, value]) => [key, clone(value)]),
            ),
          };
        }
      }
    });
    if (!isCurrent()) throw new Error("stale-after-static-zone-reorientation");
    return entries.flatMap((entry) => {
      const beforeMetadata = entry.before?.metadata && typeof entry.before.metadata === "object"
        ? entry.before.metadata
        : {};
      const afterMetadata = entry.after?.metadata && typeof entry.after.metadata === "object"
        ? entry.after.metadata
        : {};
      const metadataKeys = new Set([
        ...Object.keys(beforeMetadata),
        ...Object.keys(afterMetadata),
      ]);
      const metadataChanges = [...metadataKeys]
        .filter((metadataKey) => !sameValue(beforeMetadata[metadataKey], afterMetadata[metadataKey]))
        .map((metadataKey) => ({
          metadataKey,
          before: Object.prototype.hasOwnProperty.call(beforeMetadata, metadataKey)
            ? { present: true, value: clone(beforeMetadata[metadataKey]) }
            : { present: false },
          after: Object.prototype.hasOwnProperty.call(afterMetadata, metadataKey)
            ? { present: true, value: clone(afterMetadata[metadataKey]) }
            : { present: false },
        }));
      return [{
        id: entry.before.id,
        type: "static-zone-reorient",
        beforePosition: clone(entry.before.position),
        afterPosition: clone(entry.after.position),
        beforeCommands: clone(entry.before.commands),
        afterCommands: clone(entry.after.commands),
        metadataChanges,
      }];
    });
  }
  // CAP-CARRIAGE (H-1): a zone's height, in its own metadata entry; the Undo restores it as any metadata change.
  if (sideEffect.type === "static-zone:set-hover") {
    const [current] = await OBR.scene.items.getItems([sideEffect.id]);
    if (!current) throw new Error("static-zone-hover-missing");
    if (!metadataSnapshotMatches(sceneItemMetadataSnapshot(current, sideEffect.metadataKey), sideEffect.before)) {
      throw new Error("static-zone-hover-stale");
    }
    if (!isCurrent()) throw new Error("stale-before-static-zone-hover");
    await OBR.scene.items.updateItems([sideEffect.id], (drafts) => {
      for (const draft of drafts) {
        if (draft.id !== sideEffect.id) continue;
        draft.metadata = { ...(draft.metadata || {}), [sideEffect.metadataKey]: clone(sideEffect.after.value) };
      }
    });
    if (!isCurrent()) throw new Error("stale-after-static-zone-hover");
    return [{
      id: sideEffect.id,
      type: "metadata",
      metadataKey: sideEffect.metadataKey,
      before: clone(sideEffect.before),
      after: clone(sideEffect.after),
    }];
  }
  if (sideEffect.type === "static-zone:set-rule-choice") {
    const items = sideEffect.items || [];
    if (!items.length || !sideEffect.ruleChoice) return [];
    const { setStaticSpellZoneRuleChoice } = await import("./spellStaticZone.js");
    if (!isCurrent()) throw new Error("stale-before-zone-rule-choice");
    await setStaticSpellZoneRuleChoice(items, sideEffect.ruleChoice);
    if (!isCurrent()) throw new Error("stale-after-zone-rule-choice");
    return items.map((item) => ({
      id: item.id,
      type: "metadata",
      metadataKey: SPELL_STATIC_ZONE_META_KEY,
      before: sceneItemMetadataSnapshot(item, SPELL_STATIC_ZONE_META_KEY),
      after: staticZoneRuleChoiceAfterSnapshot(item, sideEffect.ruleChoice),
    }));
  }
  if (sideEffect.type === "static-zone:child-zones") {
    const beforeItems = Array.isArray(sideEffect.beforeItems)
      ? sideEffect.beforeItems
      : [];
    const afterItems = Array.isArray(sideEffect.afterItems)
      ? sideEffect.afterItems
      : [];
    const beforeIds = beforeItems.map((item) => item?.id).filter(Boolean);
    const current = beforeIds.length
      ? await OBR.scene.items.getItems(beforeIds)
      : [];
    if (
      current.length !== beforeItems.length
      || current.some((item) => {
        const expected = beforeItems.find((candidate) => candidate?.id === item.id);
        return !expected || !sameValue(item, expected);
      })
    ) {
      throw new Error("child-zone-stale");
    }
    if (!isCurrent()) throw new Error("stale-before-child-zone");
    if (beforeIds.length) {
      await OBR.scene.items.deleteItems(beforeIds);
      if (!isCurrent()) throw new Error("stale-after-child-zone-delete");
    }
    if (afterItems.length) {
      if (!isCurrent()) throw new Error("stale-before-child-zone-add");
      await OBR.scene.items.addItems(afterItems.map((item) => clone(item)));
      if (!isCurrent()) throw new Error("stale-after-child-zone-add");
    }
    return [
      ...beforeItems.map((item) => ({
        id: item.id,
        type: "item",
        before: clone(item),
        after: null,
      })),
      ...afterItems.map((item) => ({
        id: item.id,
        type: "item",
        before: null,
        after: clone(item),
      })),
    ];
  }
  if (sideEffect.type === "static-zone:move") {
    const carriedItems = [];
    const seenCarriedIds = new Set([sideEffect.id]);
    for (const carried of Array.isArray(sideEffect.carriedItems) ? sideEffect.carriedItems : []) {
      const carriedId = String(carried?.id || "").trim();
      if (!carriedId || seenCarriedIds.has(carriedId)) continue;
      seenCarriedIds.add(carriedId);
      carriedItems.push(carried);
    }
    const itemIds = [sideEffect.id, ...carriedItems.map((item) => item.id)];
    const currentItems = await OBR.scene.items.getItems(itemIds);
    const currentById = new Map(currentItems.map((item) => [item?.id, item]));
    if (currentItems.length !== itemIds.length || itemIds.some((itemId) => !currentById.has(itemId))) {
      const missingId = itemIds.find((itemId) => !currentById.has(itemId));
      throw new Error(missingId && missingId !== sideEffect.id
        ? "static-zone-carried-item-missing"
        : "static-zone-move-item-missing");
    }
    const current = currentById.get(sideEffect.id);
    if (!current) throw new Error("static-zone-move-item-missing");
    if (!sameValue(current.position, sideEffect.beforePosition)) {
      throw new Error("static-zone-move-position-stale");
    }
    const actual = sceneItemMetadataSnapshot(current, sideEffect.metadataKey);
    if (!metadataSnapshotMatches(actual, sideEffect.beforeMetadata)) {
      throw new Error("static-zone-move-metadata-stale");
    }
    for (const carried of carriedItems) {
      const carriedCurrent = currentById.get(carried.id);
      if (!sameValue(carriedCurrent.position, carried.beforePosition)) {
        throw new Error("static-zone-carried-item-position-stale");
      }
      if (!staticZoneCarriedItemMatches(carriedCurrent, carried)) {
        throw new Error("static-zone-carried-item-identity-stale");
      }
    }
    if (!isCurrent()) throw new Error("stale-before-static-zone-move");
    const subzone = sideEffect.subzone;
    const beforeSubzones = Array.isArray(subzone?.beforeItems)
      ? subzone.beforeItems
      : [];
    const beforeSubzoneIds = beforeSubzones.map((item) => item?.id).filter(Boolean);
    const currentSubzones = beforeSubzoneIds.length
      ? await OBR.scene.items.getItems(beforeSubzoneIds)
      : [];
    if (beforeSubzoneIds.length && !isCurrent()) {
      throw new Error("stale-after-static-zone-subzone-read");
    }
    if (currentSubzones.length !== beforeSubzoneIds.length
      || currentSubzones.some((item) => {
        const expected = beforeSubzones.find((candidate) => candidate?.id === item.id);
        return !expected || !sameValue(item, expected);
      })) {
      throw new Error("static-zone-subzone-stale");
    }
    if (!isCurrent()) throw new Error("stale-before-static-zone-move-update");
    // The creatures it carries move with it in this command (CAP-CARRIAGE): their own movement stays out of History, as
    // a teleport's.
    for (const carried of carriedItems) {
      suppressMovementHistory(carried.id, carried.afterPosition, 5000, { relocation: true });
    }
    await OBR.scene.items.updateItems(itemIds, (drafts) => {
      const draftsById = new Map(drafts.map((draft) => [draft?.id, draft]));
      if (itemIds.some((itemId) => !draftsById.has(itemId))) {
        const missingId = itemIds.find((itemId) => !draftsById.has(itemId));
        throw new Error(missingId && missingId !== sideEffect.id
          ? "static-zone-carried-item-missing"
          : "static-zone-move-item-missing");
      }
      const rootDraft = draftsById.get(sideEffect.id);
      if (!sameValue(rootDraft.position, sideEffect.beforePosition)) {
        throw new Error("static-zone-move-position-stale");
      }
      const rootMetadata = sceneItemMetadataSnapshot(rootDraft, sideEffect.metadataKey);
      if (!metadataSnapshotMatches(rootMetadata, sideEffect.beforeMetadata)) {
        throw new Error("static-zone-move-metadata-stale");
      }
      for (const carried of carriedItems) {
        const carriedDraft = draftsById.get(carried.id);
        if (!sameValue(carriedDraft.position, carried.beforePosition)) {
          throw new Error("static-zone-carried-item-position-stale");
        }
        if (!staticZoneCarriedItemMatches(carriedDraft, carried)) {
          throw new Error("static-zone-carried-item-identity-stale");
        }
      }
      if (!isCurrent()) throw new Error("stale-before-static-zone-move-update");
      for (const draft of drafts) {
        if (draft.id === sideEffect.id) {
          draft.position = clone(sideEffect.afterPosition);
          draft.metadata = {
            ...(draft.metadata || {}),
            [sideEffect.metadataKey]: clone(sideEffect.afterMetadata.value),
          };
          continue;
        }
        const carried = carriedItems.find((item) => item.id === draft.id);
        if (carried) draft.position = clone(carried.afterPosition);
      }
    });
    if (!isCurrent()) throw new Error("stale-after-static-zone-move");
    const changes = [{
      id: sideEffect.id,
      type: "static-zone-move",
      metadataKey: sideEffect.metadataKey,
      beforePosition: clone(sideEffect.beforePosition),
      afterPosition: clone(sideEffect.afterPosition),
      beforeMetadata: clone(sideEffect.beforeMetadata),
      afterMetadata: clone(sideEffect.afterMetadata),
      instanceId: sideEffect.instanceId,
      ruleId: sideEffect.ruleId,
      ...(carriedItems.length ? { carriedItems: clone(carriedItems) } : {}),
    }];
    if (beforeSubzoneIds.length) {
      if (!isCurrent()) throw new Error("stale-before-static-zone-subzone-delete");
      await OBR.scene.items.deleteItems(beforeSubzoneIds);
      if (!isCurrent()) throw new Error("stale-after-static-zone-subzone-delete");
      changes.push(...beforeSubzones.map((item) => ({
        id: item.id,
        type: "item",
        before: clone(item),
        after: null,
      })));
    }
    if (subzone?.afterItem) {
      if (!isCurrent()) throw new Error("stale-before-static-zone-subzone-add");
      await OBR.scene.items.addItems([clone(subzone.afterItem)]);
      if (!isCurrent()) throw new Error("stale-after-static-zone-subzone-add");
      changes.push({
        id: subzone.afterItem.id,
        type: "item",
        before: null,
        after: clone(subzone.afterItem),
      });
    }
    return changes;
  }
  if (sideEffect.type === "reminder:consume-zone-activation") {
    const [item] = await OBR.scene.items.getItems([sideEffect.id]);
    if (!item) throw new Error("reminder-zone-item-missing");
    const actual = sceneItemMetadataSnapshot(item, sideEffect.metadataKey);
    if (!metadataSnapshotMatches(actual, sideEffect.before)) {
      throw new Error("reminder-zone-activation-stale-before-consume");
    }
    if (!isCurrent()) throw new Error("stale-before-reminder-zone-consume");
    await OBR.scene.items.updateItems([sideEffect.id], (drafts) => {
      for (const draft of drafts) {
        if (draft.id !== sideEffect.id) continue;
        if (!metadataSnapshotMatches(sceneItemMetadataSnapshot(draft, sideEffect.metadataKey), sideEffect.before)) {
          throw new Error("reminder-zone-activation-stale-before-consume");
        }
        draft.metadata = {
          ...(draft.metadata || {}),
          [sideEffect.metadataKey]: clone(sideEffect.after.value),
        };
      }
    });
    const afterRuntime = normalizeSpellZoneTriggerRuntime(
      sideEffect.after?.value?.triggerRuntime,
    );
    const beforeRuntime = normalizeSpellZoneTriggerRuntime(
      sideEffect.before?.value?.triggerRuntime,
    );
    const beforeActivation = beforeRuntime.pending.find((entry) => (
      String(entry?.id || "").trim() === String(sideEffect.activationId || "").trim()
    )) || null;
    const expectedActivation = afterRuntime.pending.find((entry) => (
      String(entry?.id || "").trim() === String(sideEffect.activationId || "").trim()
    )) || null;
    return [{
      id: sideEffect.id,
      type: "reminder-zone-activation",
      metadataKey: sideEffect.metadataKey,
      activationId: sideEffect.activationId,
      activation: clone(sideEffect.activation),
      beforeActivation: clone(beforeActivation),
      expectedActivation: clone(expectedActivation),
    }];
  }
  return [];
}

async function applyUndoSideEffect(sideEffect, isCurrent) {
  if (!isCurrent()) throw new Error("stale-before-undo-side-effect");
  const currentItems = await OBR.scene.items.getItems([sideEffect.id]);
  if (!isCurrent()) throw new Error("stale-after-undo-side-effect-read");
  const current = currentItems[0] || null;
  if (sideEffect.type === "metadata") {
    if (!current) throw new Error("undo-side-effect-item-missing");
    const actual = sceneItemMetadataSnapshot(current, sideEffect.metadataKey);
    if (metadataSnapshotMatches(actual, sideEffect.restore)) return [];
    if (!metadataSnapshotMatches(actual, sideEffect.expected)) {
      throw new Error("undo-side-effect-conflict");
    }
    if (!isCurrent()) throw new Error("stale-before-undo-metadata-restore");
    await restoreSceneItemMetadataFields([{
      id: sideEffect.id,
      metadataKey: sideEffect.metadataKey,
      snapshot: sideEffect.restore,
    }]);
    return [];
  }
  if (sideEffect.type === "static-zone-move") {
    if (!current) throw new Error("undo-side-effect-item-missing");
    if (sameValue(current.position, sideEffect.restorePosition)) return [];
    if (!sameValue(current.position, sideEffect.expectedPosition)) {
      throw new Error("undo-side-effect-conflict");
    }
    const metadata = sideEffect.restoreMetadata;
    if (!metadata?.present) throw new Error("undo-static-zone-metadata-missing");
    if (!isCurrent()) throw new Error("stale-before-undo-static-zone-move");
    await OBR.scene.items.updateItems([sideEffect.id], (drafts) => {
      for (const draft of drafts) {
        if (draft.id !== sideEffect.id) continue;
        draft.position = clone(sideEffect.restorePosition);
        const restoredMetadata = clone(metadata.value);
        restoredMetadata[SPELL_ZONE_MOVEMENT_CONTROL_FIELD] = {
          commandId: "undo",
          position: clone(sideEffect.restorePosition),
        };
        draft.metadata = {
          ...(draft.metadata || {}),
          [sideEffect.metadataKey]: restoredMetadata,
        };
      }
    });
    return [];
  }
  if (sideEffect.type === "token:teleport" || sideEffect.type === "token-position") {
    if (!current) throw new Error("undo-side-effect-item-missing");
    if (sameValue(current.position, sideEffect.restorePosition)) return [];
    if (!sameValue(current.position, sideEffect.expectedPosition)) {
      throw new Error("undo-side-effect-conflict");
    }
    if (!isCurrent()) throw new Error("stale-before-undo-token-teleport");
    suppressMovementHistory(sideEffect.id, sideEffect.restorePosition, 5000, { relocation: true });
    await OBR.scene.items.updateItems([sideEffect.id], (drafts) => {
      for (const draft of drafts) {
        if (draft.id !== sideEffect.id) continue;
        draft.position = clone(sideEffect.restorePosition);
      }
    });
    return [];
  }
  if (sideEffect.restore && sideEffect.expected === null) {
    if (current && sameValue(current, sideEffect.restore)) return [];
    if (current) throw new Error("undo-side-effect-conflict");
    if (!isCurrent()) throw new Error("stale-before-undo-item-add");
    await OBR.scene.items.addItems([sideEffect.restore]);
    return [];
  }
  if (sideEffect.restore === null && sideEffect.expected) {
    if (!current) return [];
    if (!sameValue(current, sideEffect.expected)) throw new Error("undo-side-effect-conflict");
    if (!isCurrent()) throw new Error("stale-before-undo-item-delete");
    await OBR.scene.items.deleteItems([sideEffect.id]);
    return [];
  }
  if (sideEffect.restore && sideEffect.expected) {
    if (current && sameValue(current, sideEffect.restore)) return [];
    if (!current || !sameValue(current, sideEffect.expected)) {
      throw new Error("undo-side-effect-conflict");
    }
    if (!isCurrent()) throw new Error("stale-before-undo-item-restore");
    await restoreUpdatedSceneItems([sideEffect.restore]);
  }
  return [];
}

async function runPostCommitSideEffects(sideEffects, isCurrent) {
  const changes = [];
  const work = Array.isArray(sideEffects) ? sideEffects : [];
  for (let index = 0; index < work.length; index += 1) {
    const entry = work[index];
    try {
      const nextChanges = entry.kind === "undo"
        ? await applyUndoSideEffect(entry.value, isCurrent)
        : await applyPreparedSideEffect(entry.value, isCurrent);
      changes.push(...nextChanges);
    } catch (error) {
      return {
        changes,
        pending: clone(work.slice(index)),
        errors: [postCommitError(
          entry.kind === "undo" ? "undo-side-effect" : "side-effect",
          error,
        )],
      };
    }
  }
  return { changes, pending: [], errors: [] };
}

function recoverySideEffectHistory(sideEffects) {
  return sideEffects.flatMap((effect) => {
    if (effect.type === "token:teleport") return [{
      id: effect.id, type: "token:teleport", operationId: effect.operationId,
      before: clone(effect.before), after: clone(effect.after),
      beforePosition: clone(effect.beforePosition), afterPosition: clone(effect.afterPosition),
    }];
    if (effect.type === "reminder:consume-zone-activation") return [{
      id: effect.id, type: "reminder-zone-activation", metadataKey: effect.metadataKey,
      activationId: effect.activationId, activation: clone(effect.activation),
      beforeActivation: clone(effect.before.value.triggerRuntime.pending.find((a) => a.id === effect.activationId) || null),
      expectedActivation: clone(effect.after.value.triggerRuntime.pending.find((a) => a.id === effect.activationId) || null),
    }];
    return [];
  });
}

async function inspectRecoveryCanonical(changes) {
  if (!changes.length) return "after";
  const items = await OBR.scene.items.getItems(changes.map((change) => change.id));
  const byId = new Map(items.map((item) => [item.id, item]));
  let before = true, after = true;
  for (const change of changes) {
    const item = byId.get(change.id);
    if (!item) return "conflict";
    const actual = normalizedSceneItem(item);
    for (const field of Object.keys(change.fields || {}).filter((key) => change.fields[key])) {
      before &&= historyUndoSame(actual[field], change.before[field]);
      after &&= historyUndoSame(actual[field], change.after[field]);
    }
    for (const field of Object.keys(change.metadataFields || {})) {
      const value = metadataFieldSnapshot(item.metadata?.[META_KEY], field);
      before &&= metadataSnapshotMatches(value, change.commitBeforeMetadata?.[field] || change.beforeMetadata[field]);
      after &&= metadataSnapshotMatches(value, change.afterMetadata[field]);
    }
  }
  return after ? "after" : before ? "before" : "conflict";
}

async function applyRecoverySideEffect(effect, isCurrent, { recovering = true } = {}) {
  if (!isCurrent()) throw new Error("recovery-scene-changed");
  if (effect.type === "spell-active-resolution:validate") return;
  const [item] = await OBR.scene.items.getItems([effect.id]);
  if (!isCurrent()) throw new Error("recovery-scene-changed");
  if (!item) throw new Error("recovery-side-effect-item-missing");
  if (effect.type === "token:teleport") {
    if (!sameValue(item.position, effect.afterPosition)) {
      if (!sameValue(item.position, effect.beforePosition)) throw new Error("recovery-teleport-conflict");
      // Recovery commits the physical result, never replays the animation.
      await applyPreparedSideEffect({ ...effect, skipAnimation: recovering ? true : effect.skipAnimation, recoveryExpectedPosition: effect.beforePosition }, isCurrent);
    }
    if (recovering && effect.skipAnimation !== true && item.visible !== effect.restoreVisible) {
      if (!isCurrent()) throw new Error("recovery-scene-changed");
      await OBR.scene.items.updateItems([effect.id], (drafts) => {
        if (!isCurrent()) throw new Error("recovery-scene-changed");
        for (const draft of drafts) {
          if (!sameValue(draft.position, effect.afterPosition)) throw new Error("recovery-teleport-conflict");
          draft.visible = effect.restoreVisible;
        }
      });
    }
    return;
  }
  if (effect.type === "reminder:consume-zone-activation") {
    const actual = sceneItemMetadataSnapshot(item, effect.metadataKey);
    const runtime = normalizeSpellZoneTriggerRuntime(actual.value?.triggerRuntime);
    const activation = runtime.pending.find((a) => a.id === effect.activationId) || null;
    const expected = normalizeSpellZoneTriggerRuntime(effect.after.value.triggerRuntime).pending.find((a) => a.id === effect.activationId) || null;
    const before = normalizeSpellZoneTriggerRuntime(effect.before.value.triggerRuntime).pending.find((a) => a.id === effect.activationId) || null;
    if (sameValue(activation, expected)) return;
    if (!sameValue(activation, before)) throw new Error("recovery-reminder-activation-conflict");
    const pending = runtime.pending.flatMap((a) => a.id !== effect.activationId ? [a] : expected ? [expected] : []);
    return applyPreparedSideEffect({ ...effect, before: actual, after: {
      present: true, value: { ...actual.value, triggerRuntime: { ...runtime, pending } },
    } }, isCurrent);
  }
  throw new Error("recovery-unsupported-side-effect");
}

const localRecoveryDatabase = createLocalRecoveryDatabase();
const localRecoveryWarnings = new Set();

function warnLocalRecovery(key, message) {
  if (localRecoveryWarnings.has(key)) return;
  localRecoveryWarnings.add(key);
  console.warn("[effects-recovery-local-store]", message);
  try { void OBR.notification?.show?.(message, "WARNING")?.catch?.(() => {}); }
  catch {}
}

async function mountEffectsRecovery() {
  const identity = backgroundSceneIdentity;
  const epoch = currentSceneEpoch();
  const isCurrent = () => backgroundServiceMounted && backgroundSceneIdentity === identity && isCurrentSceneEpoch(epoch);
  const recovery = createEffectsRecovery({
    obr: OBR,
    buildHistory: async (command, plan, sideEffectChanges) => {
      const { buildEffectsMutationHistoryEntry } = await import("./history.js");
      return buildEffectsMutationHistoryEntry({ command, plan, commitResult: { sideEffectChanges } });
    },
    appendHistory: async (historyEntry, commandId) => {
      const { recordEffectsMutationHistory } = await import("./history.js");
      if (!isCurrent()) throw new Error("recovery-scene-changed");
      return recordEffectsMutationHistory({ command: { commandId }, historyEntry, sceneEpoch: epoch });
    },
    inspectCanonical: inspectRecoveryCanonical,
    applySideEffect: applyRecoverySideEffect,
    // ARCH-009 step 4: the scene, unless the GM-local flag moves the journal to IndexedDB (off by default).
    storage: createLocalEffectsRecoveryStorage({
      obr: OBR,
      database: localRecoveryDatabase,
      isEnabled: localStoreFlagEnabled,
      onLocalJournalUnavailable: ({ scopeId }) => warnLocalRecovery(
        `unavailable:${scopeId}`,
        // UR-2 of the VTT (B5): the journal of this scene was written in another browser; what it says, briefly.
        "I comandi rimasti a metà su un altro browser non si riprendono qui.",
      ),
      onLocalStoreFailed: (error) => warnLocalRecovery(
        "store-failed",
        `Archivio locale del journal di recupero non disponibile (${error?.message || error}): il journal resta nella scena.`,
      ),
    }),
  });
  effectsRecovery = recovery;
  await recovery.load(isCurrent);
  await recovery.recover(isCurrent);
  if (effectsRecovery === recovery && recovery.retryPending()) schedulePendingEffectsHistoryRetry();
}

async function recoverPendingEffects() {
  const identity = backgroundSceneIdentity;
  const epoch = currentSceneEpoch();
  const isCurrent = () => backgroundServiceMounted && backgroundSceneIdentity === identity && isCurrentSceneEpoch(epoch);
  if (identity) await effectsRecovery?.recover(isCurrent);
  for (const [commandId, pending] of pendingHistoryRecords) {
    if (pending.commitResult?.recoveryManaged && !effectsRecovery?.has(commandId)) {
      pendingHistoryRecords.delete(commandId); pendingSideEffectRecords.delete(commandId);
    }
  }
}

async function checkEffectsSceneMetadataPreconditions(command, isCurrent) {
  const entries=Array.isArray(command?.sceneMetadataPreconditions) ? command.sceneMetadataPreconditions : [];
  if(!entries.length) return null;
  const metadata=await OBR.scene.getMetadata();
  if(!isCurrent()) return {status:EFFECTS_MUTATION_STATUS.REJECTED};
  const conflicts=entries.filter(entry=>{
    const actual=metadata?.[entry?.key];
    return !sameValue(entry?.field ? actual?.[entry.field] : actual,entry?.value);
  }).map(entry=>({key:entry?.key || null,...(entry?.field?{field:entry.field}:{}),reason:"scene-metadata-mismatch"}));
  return conflicts.length ? {status:EFFECTS_MUTATION_STATUS.CONFLICT,conflicts,committed:false,changedIds:[]} : null;
}
async function commitCoordinatedEffectsPlan(plan, { isCurrent, command = {} }) {
  if (!isCurrent()) {
    return {
      status: EFFECTS_MUTATION_STATUS.REJECTED,
      reason: "stale-before-effects-commit",
      committed: false,
      changedIds: [],
    };
  }
  if (plan?.historyUndo === true) {
    return commitHistoryUndoPlan(plan, { isCurrent });
  }
  const recovery = effectsRecovery;
  let recoveryRecord = null;
  if (recovery && supportsEffectsRecovery(command, plan)) {
    try {
      recoveryRecord = await recovery.prepare(command, plan, recoverySideEffectHistory(plan.preparedSideEffects || []), isCurrent);
    } catch (error) {
      // A record too large for the scene budget by itself (many effects on several targets) wrote nothing: the
      // command commits without durable recovery, like an unsupported one, and the coordinator records its History.
      // A journal full of pending records still refuses the command.
      if (String(error?.message || error) !== "effects-recovery-record-too-large") throw error;
    }
  }
  // Scene metadata and items are separate SDK writes: recheck immediately before item commit.
  const preconditionFailure=await checkEffectsSceneMetadataPreconditions(command,isCurrent);
  if(preconditionFailure) {
    if(recoveryRecord && isCurrent()) await recovery.abandon(recoveryRecord,isCurrent);
    return preconditionFailure;
  }
  const effectsCommit = await commitEffectsMutationPlan(plan, { isCurrent });
  if ([EFFECTS_MUTATION_STATUS.CONFLICT, EFFECTS_MUTATION_STATUS.REJECTED].includes(effectsCommit?.status)) {
    if (recoveryRecord && isCurrent()) await recovery.abandon(recoveryRecord, isCurrent);
    return effectsCommit;
  }
  if (plan?.bossLinkNotices?.length) void showBossLinkNotices(plan.bossLinkNotices);
  if (plan?.zoneEjectionNotices?.length) void showZoneEjectionNotices(plan.zoneEjectionNotices);
  if (isCurrent() && command?.sideEffects?.some(s => s.type === "token:eject-from-zone"))
    hostAnimation()?.escapeView?.arm(OBR,plan,hostClock()?.());
  if (plan?.reincarnations?.length) {
    const message = plan.reincarnations.join(", ") + " · Impulso 91–92. Risolvi subito Reincarnazione.";
    void OBR.notification.show(message, "INFO").catch(() => {});
  }
  if (recoveryRecord) {
    const deferHistory = command.deferRecoveryHistory === true;
    const recovered = await recovery.resume(recoveryRecord, isCurrent, {
      canonicalCommitted: !effectsCommit.postCommitErrors?.length,
      deferHistory,
    });
    if (isCurrent() && recovery.retryPending()) {
      // A deferred History is completed right after this command, on the same lane; the timer stays as a retry.
      if (deferHistory) void enqueuePendingEffectsPostCommitRetry().catch(() => {});
      schedulePendingEffectsHistoryRetry();
    }
    return { ...recovered, postCommitErrors: [...(effectsCommit.postCommitErrors || []), ...(recovered?.postCommitErrors || [])] };
  }
  const sideEffects = [
    ...(Array.isArray(plan?.undoSideEffects) ? plan.undoSideEffects : [])
      .map((value) => ({ kind: "undo", value })),
    ...(Array.isArray(plan?.preparedSideEffects) ? plan.preparedSideEffects : [])
      .map((value) => ({ kind: "apply", value })),
  ];
  const sideEffectResult = await runPostCommitSideEffects(sideEffects, isCurrent);
  const visualMoves = sideEffects.flatMap(({kind,value}) => {
    const at = kind === "apply" && scheduledMoveTimes.get(value);
    return Number.isFinite(at) && sideEffectResult.changes.some(c => c.type === "token:teleport" && c.id === value.id)
      ? [{ id:value.id, at }] : [];
  });
  return {
    ...(visualMoves.length ? { visualMoves } : {}),
    changedIds: effectsCommit.changedIds,
    committed: effectsCommit.committed || sideEffectResult.changes.length > 0,
    postCommitErrors: [...(effectsCommit.postCommitErrors || []), ...sideEffectResult.errors],
    sideEffectChanges: sideEffectResult.changes,
    sideEffectsPending: sideEffectResult.pending,
  };
}

let effectsMutationCoordinator = null;
let effectsRecovery = null;

// Perf probe only: time one coordinator phase and tag the SDK calls and writes made meanwhile with its command.
// Off, the phase runs exactly as before.
function probeEffectsPhase(phase, command, run) {
  if (!perfProbeEnabled()) return run();
  const context = { commandId: String(command?.commandId || ""), commandKind: command?.kind || null };
  const startedAt = perfNow();
  perfSetContext(context);
  const finish = () => {
    perfSetContext(null);
    perfRecord("effects-phase", {
      phase,
      commandId: context.commandId,
      commandKind: context.commandKind,
      durationMs: perfSince(startedAt),
    });
  };
  let result;
  try {
    result = run();
  } catch (error) {
    finish();
    throw error;
  }
  return Promise.resolve(result).finally(finish);
}

function createBackgroundEffectsMutationCoordinator() {
  return createEffectsMutationCoordinator({
  beforeCommand: (command, isCurrent) => probeEffectsPhase(
    "before-command",
    command,
    async () => {
      const recovered=await effectsRecovery?.beforeCommand(command,isCurrent);
      if(recovered || !isCurrent())return recovered;
      const cast=command.sideEffects?.find(d=>d?.type==="pack:cast");
      if(!cast || !command.commandId)return;
      // The local coordinator can receive a second submission after the
      // recovery journal has already been released. Never replace survivors.
      const existing=await OBR.scene.items.getItems(t=>{
        const p=t.metadata?.[META_KEY]?.spellPack;
        return p?.commandId===command.commandId && p.casterId===cast.casterId && p.spellId===cast.spellId;
      });
      if(existing.length && isCurrent())return {status:EFFECTS_MUTATION_STATUS.APPLIED,duplicate:true,
        changes:[],changedIds:[]};
    },
  ),
  prepare: (operations, context) => probeEffectsPhase("prepare", context?.command, async () => {
    const preconditionFailure=await checkEffectsSceneMetadataPreconditions(context.command,context.isCurrent);
    if(preconditionFailure) return preconditionFailure;
    const plan = await prepareEffectsMutation(operations, context);
    if (plan?.status) return plan;
    if (context.command?.requireChanges === true && !plan.changedIds?.length) {
      return { status: EFFECTS_MUTATION_STATUS.CONFLICT, conflicts: [{ reason: "required-effect-not-found" }] };
    }
    if (!context.isCurrent()) return { status: EFFECTS_MUTATION_STATUS.REJECTED };
    return prepareEffectsSideEffects(plan, context.command);
  }),
  commit: (plan, { isCurrent, command }) => probeEffectsPhase(
    "commit",
    command,
    () => commitCoordinatedEffectsPlan(plan, { isCurrent, command }),
  ),
  prepareUndo: (entries, { sceneEpoch, isCurrent }) => prepareEffectsMutationUndo(entries, {
    sceneEpoch,
    isCurrent,
  }),
  isCurrent: (sceneIdentity, command = {}) => {
    return !!backgroundServiceMounted
      && !!sceneIdentity
      && sceneIdentity === backgroundSceneIdentity
      && isCurrentSceneEpoch(command.sceneEpoch);
  },
  // I reminder che usano deferHistory=true costruiscono subito una History
  // entry immutabile prima di entrare nella lane di retry. In questo modo un
  // timeout ambiguo dell'owner non puo rigenerare lo stesso entryId con un
  // nuovo timestamp `at`, trasformando tutti i retry successivi in
  // `entry-id-payload-mismatch`. Le risoluzioni che richiedono un ACK gia
  // undoabile (per esempio la catena Turbine) usano invece l'append sincrono.
  buildHistoryEntry: ({ command, plan, commitResult, sceneEpoch }) => probeEffectsPhase("build-history", command, async () => {
    const { buildEffectsMutationHistoryEntry } = await import("./history.js");
    return buildEffectsMutationHistoryEntry({ command, plan, commitResult, sceneEpoch });
  }),
  recordHistory: ({ command, plan, commitResult, sceneEpoch }) => probeEffectsPhase("record-history", command, async () => {
    if (commitResult?.sideEffectsPending?.length) {
      throw new Error("effects-side-effects-pending");
    }
    const { recordEffectsMutationHistory } = await import("./history.js");
    return recordEffectsMutationHistory({ command, plan, commitResult, sceneEpoch });
  }),
  });
}

async function retryPendingEffectsSideEffects() {
  for (const [commandId, pending] of [...pendingSideEffectRecords]) {
    if (pending.commitResult?.recoveryManaged) continue;
    if (
      !backgroundSceneIdentity
      || pending.sceneIdentity !== backgroundSceneIdentity
      || !isCurrentSceneEpoch(pending.sceneEpoch)
    ) {
      pendingSideEffectRecords.delete(commandId);
      pendingHistoryRecords.delete(commandId);
      continue;
    }
    const retried = await runPostCommitSideEffects(
      pending.commitResult?.sideEffectsPending || [],
      () => (
        backgroundServiceMounted
        && pending.sceneIdentity === backgroundSceneIdentity
        && isCurrentSceneEpoch(pending.sceneEpoch)
      ),
    );
    pending.commitResult.sideEffectChanges = [
      ...(pending.commitResult.sideEffectChanges || []),
      ...retried.changes,
    ];
    pending.commitResult.sideEffectsPending = retried.pending;
    pending.commitResult.postCommitErrors = retried.errors;
    const historyPending = pendingHistoryRecords.get(commandId);
    if (historyPending) historyPending.commitResult = pending.commitResult;
    if (!retried.pending.length) {
      pendingSideEffectRecords.delete(commandId);
      recoveredPostCommitResults.set(commandId, clone(pending.commitResult));
      if (recoveredPostCommitResults.size > 256) {
        recoveredPostCommitResults.delete(recoveredPostCommitResults.keys().next().value);
      }
    }
  }
}

function pendingEffectsHistoryRecordIsCurrent(pending) {
  if (!pending || !Number.isInteger(pending.sceneEpoch)) return false;
  if (pending.runtime === "local") return isCurrentSceneEpoch(pending.sceneEpoch);
  return !!backgroundSceneIdentity
    && pending.sceneIdentity === backgroundSceneIdentity
    && isCurrentSceneEpoch(pending.sceneEpoch);
}

async function retryPendingEffectsHistory() {
  if (!pendingHistoryRecords.size) return;
  const { recordEffectsMutationHistory } = await import("./history.js");
  for (const [commandId, pending] of [...pendingHistoryRecords]) {
    if (pending.commitResult?.recoveryManaged) continue;
    if (!pendingEffectsHistoryRecordIsCurrent(pending)) {
      pendingHistoryRecords.delete(commandId);
      continue;
    }
    if (pendingSideEffectRecords.has(commandId)) continue;
    try {
      await recordEffectsMutationHistory({
        ...pending,
        historyEntry: pending.historyEntry || null,
      });
      pendingHistoryRecords.delete(commandId);
    } catch (error) {
      // requestHistoryOwnerAppend allega sempre la entry immutabile usata nel
      // tentativo. Se la risposta e ambigua (per esempio timeout dopo write),
      // conserva quel payload per i retry successivi: stesso id, stesso `at`,
      // stesso snapshot => l'owner puo rispondere DUPLICATE e liberare la
      // barrier invece di lasciarla pending per sempre.
      if (error?.historyEntry) pending.historyEntry = clone(error.historyEntry);
    }
  }
}

function enqueuePendingEffectsSideEffectRetry() {
  if (
    !effectsMutationCoordinator
    || !pendingSideEffectRecords.size
  ) return Promise.resolve();
  return effectsMutationCoordinator.enqueueMaintenance(retryPendingEffectsSideEffects);
}

function enqueuePendingEffectsHistoryRetry() {
  if (!pendingHistoryRecords.size) return Promise.resolve();
  const task = pendingHistoryRetryQueue.then(
    retryPendingEffectsHistory,
    retryPendingEffectsHistory,
  );
  pendingHistoryRetryQueue = task.catch(() => {});
  return task;
}

function enqueuePendingEffectsPostCommitRetry() {
  return Promise.all([
    effectsMutationCoordinator?.enqueueMaintenance(recoverPendingEffects),
    enqueuePendingEffectsSideEffectRetry(),
    enqueuePendingEffectsHistoryRetry(),
  ]);
}

export function hasPendingEffectsHistory(sceneEpoch = currentSceneEpoch()) {
  if (!Number.isInteger(sceneEpoch) || !isCurrentSceneEpoch(sceneEpoch)) return false;
  if (backgroundSceneIdentity && effectsRecovery?.pending()) return true;
  for (const pending of pendingHistoryRecords.values()) {
    if (pending?.sceneEpoch !== sceneEpoch) continue;
    if (pendingEffectsHistoryRecordIsCurrent(pending)) return true;
  }
  return false;
}

export function flushPendingEffectsHistory(sceneEpoch = currentSceneEpoch()) {
  if (!hasPendingEffectsHistory(sceneEpoch)) return false;
  void enqueuePendingEffectsPostCommitRetry().catch(() => {});
  return true;
}

// History UI lives in a separate iframe from background.html. A realm-local
// pending map is therefore not authoritative for Undo readiness. Query the
// background context before allowing a client-side History Undo to cross the
// causal barrier. If the background cannot answer quickly, fail closed: the
// user can retry once the coordinator is available instead of racing a late
// History append against an already committed Undo.
export async function hasPendingEffectsHistoryAuthoritative(
  sceneEpoch = currentSceneEpoch(),
) {
  if (!Number.isInteger(sceneEpoch) || !isCurrentSceneEpoch(sceneEpoch)) return false;
  if (hasPendingEffectsHistory(sceneEpoch)) return true;
  if (isBackgroundRuntime()) return false;
  if (!backgroundTransportAvailable()) return true;

  const commandId = createId("effects-history-status");
  const result = await requestBackgroundMutation(
    "context",
    {},
    commandId,
    { timeoutMs: 1000 },
  );
  if (result?.status !== EFFECTS_MUTATION_STATUS.APPLIED) return true;
  return result?.historyPending === true;
}

function schedulePendingEffectsHistoryRetry() {
  const hasRetry = () => effectsRecovery?.retryPending()
    || [...pendingHistoryRecords.keys(), ...pendingSideEffectRecords.keys()]
      .some((commandId) => !effectsRecovery?.has(commandId));
  if (
    pendingHistoryRetryTimer
    || !hasRetry()
  ) return;
  pendingHistoryRetryTimer = setTimeout(() => {
    pendingHistoryRetryTimer = null;
    void enqueuePendingEffectsPostCommitRetry().finally(() => {
      if (hasRetry()) {
        schedulePendingEffectsHistoryRetry();
      }
    });
  }, 750);
}

export async function mountEffectsMutationCoordinatorService() {
  if (backgroundServiceUnsubscribe) return true;
  if (typeof OBR?.broadcast?.onMessage !== "function") return false;
  try {
    if (await OBR.player.getRole() !== "GM") return false;
  } catch {
    return false;
  }
  backgroundServiceMounted = true;
  effectsMutationCoordinator = createBackgroundEffectsMutationCoordinator();
  let sceneReady = await OBR.scene.isReady().catch(() => false);
  if (sceneReady) {
    markSceneEpochReady("scene-ready-at-mount");
    backgroundSceneIdentity = createId("scene");
  } else {
    backgroundSceneIdentity = null;
    invalidateSceneEpoch("scene-unavailable-at-mount");
  }
  backgroundCommandBroker = createEffectsMutationBackgroundBroker({
    beforeExecute: enqueuePendingEffectsSideEffectRetry,
    getContextState: () => {
      const historyPending = hasPendingEffectsHistory(currentSceneEpoch());
      if (historyPending) void enqueuePendingEffectsPostCommitRetry().catch(() => {});
      return { historyPending };
    },
    // A missing movement-watcher ACK or a pending History barrier happens
    // before any Undo scene write. Do not pin those transient outcomes to the
    // deterministic command ID: a later retry must be allowed.
    shouldCacheResult: (result) => !(
      (
        result?.status === EFFECTS_MUTATION_STATUS.FAILED
        && result?.committed !== true
        && result?.commitResult?.reason === "history-undo-suppression-unavailable"
      )
      || (
        result?.status === EFFECTS_MUTATION_STATUS.REJECTED
        && result?.committed !== true
        && result?.reason === "history-pending"
      )
    ),
    executeApply: (operations, command) => {
      // sceneEpoch is realm-local: never reuse a numeric epoch received from
      // another iframe/runtime. The opaque sceneIdentity above is the
      // cross-realm scene guard; once accepted, bind the command to the
      // background runtime's own epoch for every async prepare/commit step.
      const {
        operations: _operations,
        sceneEpoch: _foreignSceneEpoch,
        ...options
      } = command;
      return runEffectsMutation(operations, {
        ...options,
        transport: "background",
        sceneEpoch: currentSceneEpoch(),
      });
    },
    executeUndo: async (entry, command) => {
      // A client iframe can have an empty realm-local pending map while the
      // background still owns a deferred History append. Never let Undo cross
      // that authoritative barrier: otherwise the late append can reinsert the
      // just-undone entry and the UI will show it as a false conflict.
      const backgroundEpoch = currentSceneEpoch();
      if (hasPendingEffectsHistory(backgroundEpoch)) {
        void enqueuePendingEffectsPostCommitRetry().catch(() => {});
        return {
          status: EFFECTS_MUTATION_STATUS.REJECTED,
          commandId: String(command?.commandId || ""),
          correlationId: String(command?.correlationId || command?.commandId || ""),
          reason: "history-pending",
          committed: false,
          changedIds: [],
          changes: [],
        };
      }

      // Same rule for Undo: sceneIdentity crosses realms, numeric epochs do not.
      const {
        entry: _entry,
        sceneEpoch: _foreignSceneEpoch,
        ...options
      } = command;
      return undoEffectsMutation(entry, {
        ...options,
        transport: "background",
        sceneEpoch: backgroundEpoch,
      });
    },
  });
  backgroundCommandBroker.setSceneIdentity(backgroundSceneIdentity);
  if (sceneReady) {
    await effectsMutationCoordinator.enqueueMaintenance(mountEffectsRecovery).catch((error) => {
      console.warn("[effects-recovery] initial bootstrap:", error?.message || error);
    });
  }

  backgroundServiceUnsubscribe = OBR.broadcast.onMessage(
    EFFECTS_MUTATION_COMMAND_CHANNEL,
    (event) => {
      const joined = backgroundCommandAssembler.push(event?.data);
      if (!joined.complete) return;
      if (joined.error) {
        console.warn("[effects-coordinator] chunked command:", joined.requestId, joined.error);
        return;
      }
      const data = joined.result;
      if (!data?.requestId || !["context", "apply", "undo"].includes(data.kind)) return;
      void (async () => {
        const probeStartedAt = perfProbeEnabled() ? perfNow() : 0;
        let probeHandleMs = null;
        let result;
        let handledCommand = null;
        try {
          const handled = await backgroundCommandBroker.handle(data);
          handledCommand = handled.command || null;
          result = handled.result;
          if (data.kind !== "context") {
            const commandId = String(handled.command?.commandId || data.requestId);
            const recoveredCommitResult = recoveredPostCommitResults.get(commandId);
            if (
              handled.duplicate
              && recoveredCommitResult
              && !pendingSideEffectRecords.has(commandId)
            ) {
              result = {
                ...result,
                commitResult: clone(recoveredCommitResult),
                postCommitErrors: [],
                sideEffectsPending: [],
                sideEffectsRecovered: true,
              };
            }
            if (
              handled.duplicate
              && result?.historyPending
              && !pendingHistoryRecords.has(commandId)
            ) {
              result = {
                ...result,
                historyPending: false,
                historyRecovered: true,
                historyError: null,
              };
            }
            if (!handled.duplicate && result?.plan) {
              const pending = {
                command: handled.command,
                plan: result.plan,
                commitResult: result.commitResult,
                historyEntry: clone(result.historyEntry || null),
                sceneEpoch: result.sceneEpoch,
                sceneIdentity: handled.command?.sceneIdentity,
              };
              if (result?.commitResult?.sideEffectsPending?.length) {
                pendingSideEffectRecords.set(commandId, pending);
              }
              if (result?.historyPending) pendingHistoryRecords.set(commandId, pending);
            }
            if (
              pendingHistoryRecords.has(commandId)
              || pendingSideEffectRecords.has(commandId)
            ) {
              schedulePendingEffectsHistoryRetry();
            }
          }
        } catch (error) {
          result = backgroundResultError(
            data.requestId,
            String(error?.message || error || "Coordinatore effetti fallito."),
          );
        }
        if (perfProbeEnabled()) probeHandleMs = perfSince(probeStartedAt);
        const transportResult = data.kind === "undo"
          ? compactBackgroundUndoTransportResult(result)
          : data.kind === "apply"
            && handledCommand?.kind === "reminder-resolution"
            ? compactBackgroundReminderTransportResult(result)
            : data.kind === "apply"
              && handledCommand?.kind === "initiative-card"
              ? compactBackgroundInitiativeCardTransportResult(result)
            : data.kind === "apply"
              ? compactBackgroundApplyTransportResult(result)
            : result;
        const responsePayloads = buildEffectsMutationResultMessages(
          data.requestId,
          transportResult,
        );
        console.debug("[effects-coordinator] response-size", backgroundResultDiagnostics({
          requestId: data.requestId,
          kind: data.kind,
          command: handledCommand,
          result: transportResult,
        }));
        for (const responsePayload of responsePayloads) {
          const sent = await sendBackgroundResponseMessage(
            EFFECTS_MUTATION_RESULT_CHANNEL,
            responsePayload,
          ).then(() => true).catch((error) => {
            console.warn("[effects-coordinator] response", {
              ...backgroundResponseErrorDetails(error),
              "command.kind": handledCommand?.kind || data.kind || null,
              responseBytes: jsonUtf8Bytes(responsePayload),
              responseChunks: responsePayloads.length,
            });
            return false;
          });
          if (!sent) break;
        }
        if (perfProbeEnabled()) {
          perfRecord("effects-command", {
            kind: data.kind,
            commandKind: handledCommand?.kind || null,
            commandId: handledCommand?.commandId || null,
            status: result?.status || null,
            handleMs: probeHandleMs,
            totalMs: perfSince(probeStartedAt),
            chunks: responsePayloads.length,
            responseBytes: responsePayloads.reduce((total, payload) => total + perfJsonBytes(payload), 0),
          });
        }
      })();
    },
  );

  if (typeof OBR?.scene?.onReadyChange === "function") {
    backgroundSceneReadyUnsubscribe = OBR.scene.onReadyChange((ready) => {
      if (ready && !sceneReady) {
        sceneReady = true;
        markSceneEpochReady("scene-ready");
        backgroundSceneIdentity = createId("scene");
        backgroundCommandBroker?.setSceneIdentity(backgroundSceneIdentity);
        pendingHistoryRecords.clear();
        pendingSideEffectRecords.clear();
        recoveredPostCommitResults.clear();
        clearTimeout(pendingHistoryRetryTimer);
        pendingHistoryRetryTimer = null;
        void effectsMutationCoordinator.enqueueMaintenance(mountEffectsRecovery).catch((error) => {
          console.warn("[effects-recovery] scene bootstrap:", error?.message || error);
        });
      } else if (!ready && sceneReady) {
        sceneReady = false;
        backgroundSceneIdentity = null;
        backgroundCommandBroker?.clear();
        pendingHistoryRecords.clear();
        pendingSideEffectRecords.clear();
        recoveredPostCommitResults.clear();
        clearTimeout(pendingHistoryRetryTimer);
        pendingHistoryRetryTimer = null;
        invalidateSceneEpoch("scene-unload");
      }
    });
  }
  return true;
}

export function unmountEffectsMutationCoordinatorService() {
  effectsRecovery = null;
  backgroundServiceUnsubscribe?.();
  backgroundServiceUnsubscribe = null;
  backgroundSceneReadyUnsubscribe?.();
  backgroundSceneReadyUnsubscribe = null;
  backgroundResultUnsubscribe?.();
  backgroundResultUnsubscribe = null;
  backgroundResultAssembler.clearAll();
  backgroundCommandAssembler.clearAll();
  backgroundServiceMounted = false;
  effectsMutationCoordinator = null;
  backgroundSceneIdentity = null;
  backgroundCommandBroker?.clear();
  backgroundCommandBroker = null;
  pendingHistoryRecords.clear();
  pendingSideEffectRecords.clear();
  recoveredPostCommitResults.clear();
  pendingHistoryRetryQueue = Promise.resolve();
  clearTimeout(pendingHistoryRetryTimer);
  pendingHistoryRetryTimer = null;
  clearActiveTeleportAnimations();
}

function compatibilityPlan(result) {
  const plan = result?.plan || {};
  return {
    ...plan,
    ...result,
    plan: result?.plan || null,
    operations: result?.operations || plan.operations || [],
    changes: result?.changes || plan.changes || [],
    changedIds: result?.changedIds || plan.changedIds || [],
    states: plan.states || [],
  };
}

// Trasformazioni, lotto W7e (decision of 16/11/2026): a write whose temporary hit points Mass Polymorph kept says why,
// wherever it came from (the HP popup, the attack console, the spell panel, the sheet), in Owlbear's notification.
function notifyLockedTemporaryHp(result) {
  const texts = [...new Set((Array.isArray(result?.plan?.reactionRecords) ? result.plan.reactionRecords : [])
    .filter((record) => record?.kind === "temp-hp-locked")
    .map((record) => String(record.text || "").trim())
    .filter(Boolean))];
  if (!texts.length) return;
  void Promise.resolve().then(() => OBR.notification?.show?.(`${texts.join(" · ")}.`, "WARNING")).catch(() => {});
}

export async function runEffectsMutation(operations = [], options = {}) {
  const sceneEpoch = Number.isInteger(options.sceneEpoch)
    ? options.sceneEpoch
    : currentSceneEpoch();
  const commandId = String(options.commandId || "").trim() || createId("effects-command");
  assertSerializableCommand({ operations, options });
  const serializableOperations = jsonSafeClone(operations);
  const serializableOptions = jsonSafeClone(options);
  if (!isBackgroundRuntime(options)) {
    // Numeric scene epochs are realm-local. Callers may even supply an epoch
    // owned by a private sceneLifecycle adapter, so the transport must not
    // compare or serialize it. Cross-realm scene ownership is carried by the
    // opaque background sceneIdentity handshake instead.
    if (!backgroundTransportAvailable()) return compatibilityPlan(backgroundResultError(
      commandId,
      "Runtime background non disponibile.",
    ));
    const sceneIdentity = options.sceneIdentity || await requestBackgroundSceneIdentity(commandId);
    const saves=await askFortitude(OBR,serializableOperations,serializableOptions);
    if (saves===null) throw new Error("Tiro salvezza a 0 PF annullato.");
    if (saves.length) serializableOptions.fortitudeSaves=saves;
    const {
      sceneEpoch: _clientSceneEpoch,
      transportTimeoutMs: _transportTimeoutMs,
      ...transportOptions
    } = serializableOptions;
    const result = await requestBackgroundMutation(
      "apply",
      {
        command: {
          operations: serializableOperations,
          ...transportOptions,
          commandId,
          sceneIdentity,
        },
      },
      commandId,
      { timeoutMs: options.transportTimeoutMs },
    );
    const compatible = compatibilityPlan(result);
    if (
      compatible?.historyPending
      && compatible?.historySkipped !== true
      && compatible?.plan
      && !(compatible?.commitResult?.sideEffectsPending?.length)
      // The background recovery journal owns that History: a local copy would never be released here.
      && compatible?.commitResult?.recoveryManaged !== true
      // An entry over Owlbear's 16 kB broadcast limit (many effects on several targets) can only reach the History
      // owner from the background, which keeps its own copy: a retry from here would fail forever.
      && compatible?.historyBackgroundOnly !== true
      && effectsMutationTransportJsonBytes(compatible.historyEntry || null) <= CLIENT_HISTORY_RETRY_MAX_BYTES
    ) {
      // Mantieni anche nel realm chiamante la History deferred finché l'owner
      // non conferma l'append; stessa commandId = append idempotente.
      pendingHistoryRecords.set(commandId, {
        command: {
          operations: serializableOperations,
          ...transportOptions,
          commandId,
          sceneIdentity,
        },
        plan: compatible.plan,
        commitResult: compatible.commitResult,
        historyEntry: clone(compatible.historyEntry || null),
        sceneEpoch,
        sceneIdentity,
        runtime: "local",
      });
      void enqueuePendingEffectsPostCommitRetry().catch(() => {});
    }
    notifyLockedTemporaryHp(compatible);
    return compatible;
  }
  if (!effectsMutationCoordinator) return compatibilityPlan(backgroundResultError(
    commandId,
    "Coordinatore effetti background non inizializzato.",
  ));
  const result = await effectsMutationCoordinator.enqueue({
    operations: serializableOperations,
    ...serializableOptions,
    commandId,
    sceneEpoch,
    sceneIdentity: options.sceneIdentity || backgroundSceneIdentity,
  });
  const compatible = compatibilityPlan(result);
  void emitMatchedVisualEndsFromMutation(compatible, {
    sceneEpoch, history: serializableOptions.history?.payload,
  }).catch((error) => {
    console.warn("[effects] matched visual end:", error?.message || error);
  });
  notifyLockedTemporaryHp(compatible);
  return compatible;
}

export async function undoEffectsMutation(entryOrEntries, options = {}) {
  const sceneEpoch = Number.isInteger(options.sceneEpoch)
    ? options.sceneEpoch
    : currentSceneEpoch();
  const commandId = String(options.commandId || "").trim() || createId("effects-undo-command");
  assertSerializableCommand({ entryOrEntries, options });
  const serializableEntries = jsonSafeClone(entryOrEntries);
  const serializableOptions = jsonSafeClone(options);
  if (!isBackgroundRuntime(options)) {
    if (!backgroundTransportAvailable()) return compatibilityPlan(backgroundResultError(
      commandId,
      "Runtime background non disponibile.",
    ));
    const sceneIdentity = options.sceneIdentity || await requestBackgroundSceneIdentity(commandId);
    const {
      sceneEpoch: _clientSceneEpoch,
      transportTimeoutMs: _transportTimeoutMs,
      ...transportOptions
    } = serializableOptions;
    const result = await requestBackgroundMutation(
      "undo",
      {
        entry: serializableEntries,
        options: {
          ...transportOptions,
          commandId,
          sceneIdentity,
        },
      },
      commandId,
      { timeoutMs: options.transportTimeoutMs },
    );
    return compatibilityPlan(result);
  }
  if (!effectsMutationCoordinator) return compatibilityPlan(backgroundResultError(
    commandId,
    "Coordinatore degli annullamenti in background non inizializzato.",
  ));
  const result = await effectsMutationCoordinator.enqueueUndo(serializableEntries, {
    ...serializableOptions,
    commandId,
    sceneEpoch,
    sceneIdentity: options.sceneIdentity || backgroundSceneIdentity,
  });
  const compatible = compatibilityPlan(result);
  void emitMatchedVisualEndsFromMutation(compatible, {
    sceneEpoch,
    undo: true,
  }).catch((error) => {
    console.warn("[effects] matched visual end after undo:", error?.message || error);
  });
  return compatible;
}

export function getEffectsMutationCoordinatorState() {
  return effectsMutationCoordinator?.getState() || {
    queued: 0,
    running: false,
    completed: 0,
    runtime: "client",
  };
}

export { EFFECTS_MUTATION_STATUS, mutationResultError };

export function requireAppliedEffectsMutation(result) {
  if (result?.status !== EFFECTS_MUTATION_STATUS.APPLIED) {
    throw mutationResultError(result);
  }
  return result;
}

export async function tickRoundEffects(itemIds, delta) {
  if (!itemIds?.length || !Number.isFinite(delta) || delta === 0) return new Map();
  const ids = uniqueIds(itemIds);
  const plan = await runEffectsMutation([{
    type: "effects:tick-round",
    targetIds: ids,
    delta,
  }], { history: false, kind: "effects:tick-round", targetIds: ids });
  requireAppliedEffectsMutation(plan);
  const updates = new Map();
  const scope = new Set(ids);
  for (const change of plan.changes) {
    if (scope.has(change.id)) {
      updates.set(change.id, change.after);
    }
  }
  return updates;
}

export async function advanceTurnBoundaryEffects(itemIds, boundaries = []) {
  if (!itemIds?.length || !boundaries?.length) return new Map();
  const ids = uniqueIds(itemIds);
  const plan = await runEffectsMutation([{
    type: "effects:tick-boundaries",
    targetIds: ids,
    boundaries,
  }], { history: false, kind: "effects:tick-boundaries", targetIds: ids });
  requireAppliedEffectsMutation(plan);
  const updates = new Map();
  const scope = new Set(ids);
  for (const change of plan.changes) {
    if (scope.has(change.id)) updates.set(change.id, change.after);
  }
  return updates;
}

export function conditionMutationOperations({
  targetIds = [],
  conditionName = "",
  options = {},
  mode = "add",
  automate = true,
} = {}) {
  const ids = uniqueIds(targetIds);
  const type = mode === "toggle"
    ? "condition:toggle"
    : mode === "custom"
    ? "condition:add-custom"
    : "condition:add";
  const operations = [{ type, targetIds: ids, conditionName, options }];
  if (automate) operations.push({ type: "condition:automate", subjectIds: ids });
  return operations;
}

export function spellApplicationOperations({
  targetIds = [],
  casterId = "",
  enteredName = "",
  name = "",
  storedName = "",
  turns = 1,
  concentration = false,
  instanceId = "",
  spellId = "",
  spellExpiry = null,
  appliedAt = null,
  castContext = null,
  proposedConditions = [],
  proposedEffects = [],
  conditionOptions = {},
  concentrationAction = "replace",
} = {}) {
  return catalogSpellApplicationOperations({
    targetIds,
    casterId,
    enteredName,
    name,
    storedName,
    turns,
    concentration,
    instanceId,
    spellId,
    spellExpiry,
    appliedAt,
    castContext,
    proposedConditions,
    proposedEffects,
    conditionOptions,
    concentrationAction,
  });
}

export {
  saveSpellResolutionOperations,
  saveSpellTriggerResolutionOperations,
};

globalThis.__tbpEffectsMutations = {
  reset: resetEffectsMutationDiagnostics,
  report: getEffectsMutationDiagnostics,
  coordinator: getEffectsMutationCoordinatorState,
};
