import {
  resolveSpellConcentration,
  spellForCastContext,
  resolveSpellSlotLevel,
  resolveSpellSubjectIds,
} from "./spellCastContextCore.js";
import {
  getSpellCastPhasePlan,
  readiedSpellReleaseHistoryLabel,
  spellPhaseAttackOutcomeRequired,
} from "./spellCastPhaseCore.js";
import { getSpellChoiceTiming, getSpellDefinition, getSpellDurationTurns } from "./spells-srd.js";
import { spellExecutionHistoryDetails } from "./spellExecutionHistoryCore.js";
import {
  SPELL_UNIFIED_PANEL_LANES,
} from "./spellUnifiedPanelCore.js";
import { applyTargetingLimitState } from "./spellTargetingCapacityCore.js";

export const SPELL_UNIFIED_LIFECYCLE_STATUS = Object.freeze({
  COMMITTED: "committed",
  NOOP: "noop",
  REJECTED: "rejected",
  FAILED: "failed",
});

function text(value) {
  return String(value || "").trim();
}

function clone(value) {
  if (Array.isArray(value)) return value.map(clone);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, clone(item)]));
}

function uniqueIds(values = []) {
  return Array.from(new Set(
    (Array.isArray(values) ? values : [])
      .map((value) => text(value))
      .filter(Boolean),
  ));
}

function integerOrNull(value) {
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : null;
}

function hasValue(value) {
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value === "string") return value.trim() !== "" && Number.isFinite(Number(value));
  return value !== null && value !== undefined;
}

function placementConfirmed(contract, session) {
  const policy = text(contract?.presentation?.placement?.policy);
  if (policy === "automatic") return true;
  const placement = session?.placement;
  return placement?.confirmed === true
    || text(placement?.state || placement?.status) === "confirmed";
}

function normalizedError(error, fallbackCode = "spell-lifecycle-failed") {
  return {
    code: text(error?.code) || fallbackCode,
    message: text(error?.message || error) || "Operazione non riuscita.",
  };
}

export class SpellUnifiedLifecycleError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.name = "SpellUnifiedLifecycleError";
    this.code = code;
    this.details = details;
  }
}

export function getSpellUnifiedLifecycleEligibility(contract = null) {
  if (!contract) {
    return {
      eligible: false,
      code: "spell-required",
      message: "Seleziona un incantesimo.",
    };
  }

  const execution = contract.execution || {};
  const inputs = contract.presentation?.inputs || {};
  const placement = contract.presentation?.placement || {};
  const reject = (code, message) => ({ eligible: false, code, message });

  if (execution.lane !== SPELL_UNIFIED_PANEL_LANES.SPELL_LIFECYCLE) {
    return reject("lane-not-supported", "Questo workflow usa una lane dedicata.");
  }
  if (execution.hasZones === true) {
    return reject("zones-not-supported", "Le zone restano gestite dal workflow area.");
  }
  if (execution.hasTokens === true) {
    return reject("tokens-not-supported", "Le pedine restano gestite dal workflow dedicato.");
  }
  if (execution.activeResolution === true && text(execution.selectedActionId)) {
    return reject("active-resolution-not-supported", "La risoluzione attiva resta separata.");
  }
  if (execution.requiresCompositeUndo === true || execution.undo?.scope === "composite") {
    return reject("composite-undo-not-supported", "Questa applicazione richiede un annullamento composito.");
  }
  if (placement.policy === "required" || inputs.placement?.required === true) {
    return reject("placement-not-supported", "Il placement richiesto resta nella lane area.");
  }
  const preparedResolution = text(contract.presentation?.phase?.selected) === "resolve"
    && contract.presentation?.phase?.plan?.attack?.required === true;
  if ((inputs.hp?.required === true
    || inputs.damage?.required === true
    // CAP-REPEAT-HEAL: the healing of the cast of a tracked spell is written here (Regenerate's dice in the field).
    || (inputs.healing?.required === true && !inputs.healing.dice))
    && !preparedResolution) {
    return reject("hp-input-not-supported", "Gli input dei PF restano nella lane area.");
  }
  return { eligible: true, code: null, message: "" };
}

function fallbackSpell(contract, session) {
  const id = text(contract?.spell?.id);
  const label = text(session?.enteredName || contract?.spell?.label || id);
  return {
    id,
    name: label,
    displayName: label,
    level: Number(contract?.spell?.level) || 0,
    concentration: contract?.spell?.concentration === true,
    targetMode: text(contract?.presentation?.subjectMode) || "selected",
    duration: contract?.presentation?.duration?.label || "",
    defaultTurns: contract?.presentation?.duration?.defaultTurns,
    effects: [],
    effectChoices: [],
  };
}

function resolveRuntimeSpell(contract, session, runtime = {}) {
  return spellForCastContext(runtime.spell
    || getSpellDefinition(contract?.spell?.id)
    || fallbackSpell(contract, session), session?.castContext);
}

function requiredTargetContextComplete(contract, targetIds, targetContext) {
  const fields = contract?.presentation?.targeting?.workflow?.context?.fields;
  const required = Array.isArray(fields)
    ? fields.filter((field) => field?.required === true)
    : [];
  if (!required.length) return true;
  return targetIds.every((targetId) => required.every((field) => hasValue(
    targetContext?.[targetId]?.[field.id],
  )));
}

function validationErrors(contract, session, targetIds, phasePlan, slotLevel, durationTurns) {
  const inputs = contract.presentation?.inputs || {};
  const preparedResolution = phasePlan?.phase === "resolve"
    && phasePlan?.attack?.required === true;
  const errors = [];
  const add = (field, code) => {
    if (!errors.some((entry) => entry.field === field)) errors.push({ field, code });
  };

  if (inputs.caster?.required && !text(session.casterId)) add("caster", "caster-required");
  if (inputs.slot?.required && integerOrNull(slotLevel) === null) {
    add("slot-level", "slot-level-required");
  }
  if (inputs.duration?.required && !hasValue(durationTurns)) {
    add("duration", "duration-required");
  }
  if (inputs.variant?.required && !text(session.variant)) add("variant", "variant-required");
  if (inputs.targets?.required && !targetIds.length) add("targets", "targets-required");
  const targetingCapacity = applyTargetingLimitState(
    contract.presentation?.targeting?.limit || {
      maximum: inputs.targets?.maximum,
    },
    {
      ignoreTargetLimit: session.ignoreTargetLimit === true,
      targetIds,
    },
  );
  if (targetingCapacity.exceeded) {
    add("targets", "target-limit-exceeded");
  }
  if (inputs.primaryTarget?.required && (
    !text(session.primaryTargetId)
    || !targetIds.includes(text(session.primaryTargetId))
  )) {
    add("primary-target", "primary-target-required");
  }
  if (inputs.targetContext?.required
    && !requiredTargetContextComplete(contract, targetIds, session.targetContext)) {
    add("target-context", "target-context-required");
  }
  if (contract.presentation?.targeting?.twinnedContagion &&
      (targetIds.length !== 2 || targetIds.some(id => !["failed","immune"].includes(session.outcomes?.[id])))) {
    add("outcomes", "attack-outcome-required");
  }
  if (inputs.placement?.required && !placementConfirmed(contract, session)) {
    add("placement", "placement-required");
  }
  if (inputs.outcomes?.required && !preparedResolution) {
    const outcomeMode = contract.presentation?.outcomes?.mode;
    if (["attack", "attack-and-save"].includes(outcomeMode)) {
      if (!text(session.attackOutcome)) add("outcomes", "attack-outcome-required");
    }
    if (outcomeMode !== "attack" && targetIds.some((id) => !session.outcomes?.[id])) {
      add("outcomes", "outcomes-required");
    }
  }
  if (inputs.damage?.required && !preparedResolution && !hasValue(session.hpValues?.damage)) {
    add("damage", "damage-required");
  }
  if (inputs.temporaryHp?.required && !hasValue(session.hpValues?.temporaryHp)) {
    add("temporaryHp", "temporary-hp-required");
  }
  if (inputs.healing?.required && !hasValue(session.hpValues?.healing)) {
    add("healing", "healing-required");
  }
  if (phasePlan?.phase === "prepare" && !text(session.casterId)) {
    add("caster", "prepared-caster-required");
  }
  return errors;
}

export function buildSpellUnifiedLifecycleRequest({
  contract = null,
  session = {},
  spell = null,
  activeConcentration = null,
  appliedAt = undefined,
  casterName = "",
  castContext = {},
} = {}) {
  const eligibility = getSpellUnifiedLifecycleEligibility(contract);
  if (!eligibility.eligible) {
    throw new SpellUnifiedLifecycleError(
      eligibility.code,
      eligibility.message,
      { eligibility },
    );
  }

  const runtimeSpell = spell || resolveRuntimeSpell(contract, session, {});
  const phase = text(session.phase || contract.presentation?.phase?.selected) || "cast";
  const slotLevel = session.slotLevel ?? contract.presentation?.slot?.default ?? null;
  const selectedChoice = text(session.variant || contract.presentation?.variant?.selected);
  const mergedCastContext = {
    ...(castContext && typeof castContext === "object" ? clone(castContext) : {}),
    ...(session.castContext && typeof session.castContext === "object"
      ? clone(session.castContext)
      : {}),
    phase,
    ...(slotLevel !== null && slotLevel !== undefined ? { slotLevel } : {}),
    ...(selectedChoice ? { choice: selectedChoice } : {}),
    ...(text(session.primaryTargetId)
      ? { primaryTargetId: text(session.primaryTargetId) }
      : {}),
    ...(session.targetContext && Object.keys(session.targetContext).length
      ? { targetContext: clone(session.targetContext) }
      : {}),
  };
  const phasePlan = getSpellCastPhasePlan(
    runtimeSpell,
    phase === "cast" ? "" : phase,
    mergedCastContext,
  );
  const attackOutcomeRequired = phase === "resolve"
    && spellPhaseAttackOutcomeRequired(phasePlan);
  const targetIds = resolveSpellSubjectIds({
    spell: runtimeSpell,
    casterId: session.casterId,
    selectedIds: session.targetIds,
    subjectMode: phasePlan.subjectMode || contract.presentation.subjectMode,
  });
  const durationPolicy = contract.presentation?.duration?.policy;
  // A choice can have a duration of its own, and it wins over the spell's: Hex by its slot, the wedding of Ceremony.
  const choiceTurns = getSpellChoiceTiming(runtimeSpell, selectedChoice, mergedCastContext)?.defaultTurns;
  const durationTurns = durationPolicy === "manual"
    ? integerOrNull(session.durationTurns)
    : integerOrNull(
      choiceTurns
      ?? (mergedCastContext.extendedSpell ? getSpellDurationTurns(runtimeSpell,mergedCastContext) : null)
      ?? contract.presentation?.duration?.defaultTurns
      ?? runtimeSpell.defaultTurns
      ?? session.durationTurns
      ?? 1,
    );
  const normalizedSlot = integerOrNull(slotLevel) === null
    ? null
    : resolveSpellSlotLevel(runtimeSpell, slotLevel);
  const errors = validationErrors(
    contract,
    session,
    targetIds,
    phasePlan,
    normalizedSlot,
    durationTurns,
  );
  if (errors.length) {
    throw new SpellUnifiedLifecycleError(
      "session-incomplete",
      "Completa i campi richiesti prima dell'applicazione.",
      { fields: errors },
    );
  }

  // Range checks still see both attempted targets in the session. Only hits get the recurring saves.
  const pairedTouch = contract.presentation?.targeting?.twinnedContagion === true;
  const hits = pairedTouch ? targetIds.filter(id => session.outcomes[id] === "failed") : targetIds;
  return {
    spell: runtimeSpell,
    enteredName: text(session.enteredName)
      || text(runtimeSpell.displayName || runtimeSpell.name || contract.spell.label),
    turns: Math.max(1, durationTurns || 1),
    casterId: text(session.casterId),
    targetIds: uniqueIds(hits.length ? hits : targetIds),
    ignoreTargetLimit: session.ignoreTargetLimit === true,
    castContext: mergedCastContext,
    selectedChoice,
    phasePlan,
    applyAutomatedConditions: session.applyAutomatedConditions !== false,
    // A release takes an instance of its own (lot T6c): never the hold's.
    activeConcentration: text(session.readiedRelease?.instanceId)
      ? null
      : activeConcentration || session.activeConcentration || null,
    requestedConcentration: resolveSpellConcentration(
      runtimeSpell,
      session.requestedConcentration === true,
    ),
    attackOutcome: attackOutcomeRequired
      ? text(session.attackOutcome)
      : undefined,
    saveOutcomes: pairedTouch ? undefined : session.outcomes,
    damageValue: session.hpValues?.damage,
    // CAP-TEMP, lotto T3b: False Life's 1d4, rolled at the table.
    ...(hasValue(session.hpValues?.temporaryHp) ? { temporaryHpRoll: session.hpValues.temporaryHp } : {}),
    // CAP-REPEAT-HEAL: Regenerate's 4d8 + 15, rolled at the table.
    ...(hasValue(session.hpValues?.healing) ? { castHealingValue: session.hpValues.healing } : {}),
    manualAttackOutcomeRequired: attackOutcomeRequired,
    ...(appliedAt !== undefined ? { appliedAt } : {}),
    ...(text(casterName) ? { casterName: text(casterName) } : {}),
    // A spell the plugin does not automate: the executor records the cast (spellCastRecord.js).
    ...(contract.execution?.recordOnly === true || (pairedTouch && !hits.length) ? { recordOnly: true } : {}),
    // The release of a readied spell (lot T6c of docs/STUDIO_AZIONI_DI_TURNO.md): its hold, read again by the executor
    // and ended by the panel's operations, and its words in the History.
    ...(text(session.readiedRelease?.instanceId) ? {
      readiedRelease: { instanceId: text(session.readiedRelease.instanceId) },
      historyLabel: readiedSpellReleaseHistoryLabel(runtimeSpell),
    } : {}),
  };
}

export async function executeSpellUnifiedLifecycle({
  contract = null,
  session = {},
  runtime = {},
} = {}) {
  let request = null;
  try {
    const runtimeSpell = resolveRuntimeSpell(contract, session, runtime);
    // A release (lot T6c of docs/STUDIO_AZIONI_DI_TURNO.md) never continues a concentration: the only one of its spell is
    // the hold it ends, whose instance the cast must not take.
    const release = !!text(session.readiedRelease?.instanceId);
    let resolvedActiveConcentration = release ? null : runtime.activeConcentration
      || session.activeConcentration
      || null;
    if (!release && !resolvedActiveConcentration && typeof runtime.resolveActiveConcentration === "function") {
      resolvedActiveConcentration = await runtime.resolveActiveConcentration({
        casterId: text(session.casterId),
        spell: runtimeSpell,
        contract,
        session,
      });
      if (typeof runtime.isCurrent === "function"
        && runtime.sceneEpoch != null
        && !runtime.isCurrent(runtime.sceneEpoch)) {
        return {
          status: SPELL_UNIFIED_LIFECYCLE_STATUS.REJECTED,
          changedIds: [],
          error: normalizedError({
            code: "scene-epoch-stale",
            message: "La scena è cambiata durante la preparazione.",
          }),
          request: null,
          stale: true,
        };
      }
    }
    let appliedAt = runtime.appliedAt;
    if (appliedAt === undefined && typeof runtime.getAppliedAt === "function") {
      appliedAt = await runtime.getAppliedAt();
      if (typeof runtime.isCurrent === "function"
        && runtime.sceneEpoch != null
        && !runtime.isCurrent(runtime.sceneEpoch)) {
        return {
          status: SPELL_UNIFIED_LIFECYCLE_STATUS.REJECTED,
          changedIds: [],
          error: normalizedError({
            code: "scene-epoch-stale",
            message: "La scena è cambiata durante la preparazione.",
          }),
          request: null,
          stale: true,
        };
      }
    }
    request = buildSpellUnifiedLifecycleRequest({
      contract,
      session,
      spell: runtimeSpell,
      activeConcentration: resolvedActiveConcentration,
      appliedAt,
      casterName: runtime.casterName,
      castContext: runtime.castContext,
    });
    request = {
      ...request,
      ...(runtime.sceneEpoch == null ? {} : { sceneEpoch: runtime.sceneEpoch }),
      ...(runtime.visualSceneEpoch == null
        ? {}
        : { visualSceneEpoch: runtime.visualSceneEpoch }),
      ...(runtime.sceneIdentity ? { sceneIdentity: runtime.sceneIdentity } : {}),
      ...(runtime.commandId ? { commandId: runtime.commandId } : {}),
      // Committed with the spell, in the same command (the spell slot spent: spellSlotSpendCore.js).
      ...(runtime.elderCast ? {elderCast:runtime.elderCast} : {}),
      ...(Array.isArray(runtime.extraOperations) && runtime.extraOperations.length
        ? { extraOperations: runtime.extraOperations }
        : {}),
      // What they spend, named in the combat log.
      ...(text(runtime.castCost) ? { castCost: text(runtime.castCost) } : {}),
    };
  } catch (error) {
    const normalized = normalizedError(error, "session-incomplete");
    return {
      status: SPELL_UNIFIED_LIFECYCLE_STATUS.REJECTED,
      changedIds: [],
      error: normalized,
      request: null,
    };
  }

  // The spell's range from its caster: beyond it nothing is applied and nothing is spent. A failed read stays with the GM.
  if (typeof runtime.validateCasterRange === "function") {
    const range = await Promise.resolve()
      .then(() => runtime.validateCasterRange({ contract, session }))
      .catch(() => null);
    if (range?.valid === false) {
      return {
        status: SPELL_UNIFIED_LIFECYCLE_STATUS.REJECTED,
        changedIds: [],
        error: normalizedError({
          code: "caster-range-exceeded",
          message: "Un bersaglio supera la portata del caster.",
        }),
        request: null,
      };
    }
  }

  if (typeof runtime.isCurrent === "function"
    && runtime.sceneEpoch != null
    && !runtime.isCurrent(runtime.sceneEpoch)) {
    return {
      status: SPELL_UNIFIED_LIFECYCLE_STATUS.REJECTED,
      changedIds: [],
      error: normalizedError({
        code: "scene-epoch-stale",
        message: "La scena è cambiata prima del commit.",
      }),
      request,
      stale: true,
    };
  }

  const executor = typeof runtime.executor === "function"
    ? runtime.executor
    : (await import("./spellApplicationExecutor.js")).executeSpellApplication;
  try {
    // Validate the ordinary targets first. Only the companion is additional.
    if (runtime.companionId && request.targetIds.includes(request.casterId) && !request.targetIds.includes(runtime.companionId)) {
      request={...request,targetIds:[...request.targetIds,runtime.companionId],ignoreTargetLimit:true};
    }
    const executionResult = await executor(request);
    const changedIds = Array.isArray(executionResult)
      ? executionResult
      : executionResult?.changedIds;
    const history = spellExecutionHistoryDetails(executionResult);
    const executionStatus = text(executionResult?.status).toLocaleLowerCase("it");
    const noOp = executionStatus === "miss" || executionStatus === "stale";
    const stale = typeof runtime.isCurrent === "function"
      && runtime.sceneEpoch != null
      && !runtime.isCurrent(runtime.sceneEpoch);
    return {
      status: noOp
        ? SPELL_UNIFIED_LIFECYCLE_STATUS.NOOP
        : SPELL_UNIFIED_LIFECYCLE_STATUS.COMMITTED,
      changedIds: uniqueIds(changedIds),
      ...history,
      error: null,
      request,
      // What the GM should know about the cast (Power Word Stun above its threshold: no effect).
      ...(Array.isArray(executionResult?.notes) && executionResult.notes.length ? { notes: executionResult.notes } : {}),
      ...(noOp ? {
        reason: executionResult?.reason || executionStatus,
        pending: executionResult?.pending === true,
        stale: executionStatus === "stale" || executionResult?.stale === true,
      } : {}),
      ...(stale ? { stale: true, postCommitPending: true } : {}),
    };
  } catch (error) {
    if (typeof runtime.isCurrent === "function"
      && runtime.sceneEpoch != null
      && !runtime.isCurrent(runtime.sceneEpoch)) {
      return {
        status: SPELL_UNIFIED_LIFECYCLE_STATUS.COMMITTED,
        changedIds: [],
        error: normalizedError(error),
        request,
        stale: true,
        postCommitPending: true,
      };
    }
    return {
      status: SPELL_UNIFIED_LIFECYCLE_STATUS.FAILED,
      changedIds: [],
      error: normalizedError(error),
      request,
    };
  }
}
