import { spellSlotStatus } from "./spellSlotCore.js";
import { powerSurgeLevel, surgePool, TRANSPOSITION_POOL, hasTransposition, canOverchannel, overchannelPool, THIRD_EYE, WARD_HP, abjurerLevel } from "./wizardOptions.js";
import { PREY } from "./rangerHorizon.js";
import {
  CLASS_FEATURE_STATE_FIELD,
  normalizeClassFeatureState,
  planClassFeatureActivation,
  planClassFeatureDeactivation,
  planClassFeatureResourceAdjustment,
  planClassFeatureResourceReset,
  planClassFeatureSpecialRefresh,
  storedResourceCurrent,
} from "./classFeatureCore.js";

export const CLASS_FEATURE_STATE_OPERATION_TYPES = Object.freeze([
  "class-feature:activate-state",
  "class-feature:adjust-resource",
  "class-feature:reset-resources",
  "class-feature:special-refresh",
  "class-feature:clear-stale-suppressions",
  "class-feature:set-expiry",
]);

const CLASS_FEATURE_STATE_OPERATION_TYPE_SET = new Set(
  CLASS_FEATURE_STATE_OPERATION_TYPES,
);

const clone = (value) => {
  if (value === undefined) return undefined;
  if (typeof globalThis.structuredClone === "function") return globalThis.structuredClone(value);
  return JSON.parse(JSON.stringify(value));
};

const sameValue = (left, right) => JSON.stringify(left) === JSON.stringify(right);

const uniqueIds = (values = []) => Array.from(new Set(
  (Array.isArray(values) ? values : [])
    .map((value) => String(value || "").trim())
    .filter(Boolean),
));

function metadataFieldSnapshot(meta, field) {
  const present = Object.prototype.hasOwnProperty.call(meta || {}, field);
  return present ? { present: true, value: clone(meta[field]) } : { present: false };
}

function poolsById(values = []) {
  return new Map((Array.isArray(values) ? values : [])
    .filter((pool) => pool?.id)
    .map((pool) => [String(pool.id), pool]));
}

function clearStaleSuppressions(stateValue, removals = []) {
  const state = normalizeClassFeatureState(stateValue);
  const byInstance = new Map();
  for (const removal of Array.isArray(removals) ? removals : []) {
    const instanceId = String(removal?.instanceId || "").trim();
    const targetIds = uniqueIds(removal?.targetIds);
    if (!instanceId || !targetIds.length) continue;
    const stale = byInstance.get(instanceId) || new Set();
    for (const targetId of targetIds) stale.add(targetId);
    byInstance.set(instanceId, stale);
  }
  let changed = false;
  const instances = state.instances.map((instance) => {
    const stale = byInstance.get(instance.instanceId);
    if (!stale?.size) return instance;
    const suppressedTargetIds = instance.suppressedTargetIds
      .filter((targetId) => !stale.has(targetId));
    if (suppressedTargetIds.length === instance.suppressedTargetIds.length) return instance;
    changed = true;
    return { ...instance, suppressedTargetIds };
  });
  return {
    changed,
    state: changed ? { ...state, instances } : state,
  };
}

export function isClassFeatureStateMutationOperation(operation) {
  return CLASS_FEATURE_STATE_OPERATION_TYPE_SET.has(String(operation?.type || ""));
}

function operationConflict(operation, reason, extra = {}) {
  return {
    itemId: String(operation?.sourceId || "").trim() || null,
    operationId: String(operation?.operationId || "").trim() || null,
    type: String(operation?.type || "").trim() || null,
    reason,
    ...extra,
  };
}

function planOperation(state, operation) {
  if (operation.type === "class-feature:activate-state") {
    const result = planClassFeatureActivation({
      state,
      feature: operation.feature,
      poolsById: poolsById(operation.pools),
      characterBuild: operation.characterBuild,
      abilityModifiers: operation.abilityModifiers,
      sourceId: operation.sourceId,
      targetIds: operation.targetIds,
      currentRound: operation.currentRound,
      currentTurnKey: operation.currentTurnKey,
      instanceId: operation.instanceId,
      choiceId: operation.choiceId,
      resourceValues: operation.resourceValues,
      enabledFeatureIds: operation.enabledFeatureIds,
      createdAt: operation.createdAt,
    });
    return result.ok
      ? { ok: true, changed: !sameValue(state, result.state), result }
      : { ok: false, reason: result.reason || "invalid-activation", result };
  }
  if (operation.type === "class-feature:adjust-resource") {
    if (!operation.pool?.id) return { ok: false, reason: "resource-pool-missing" };
    if (operation.requireSpentSlot && !spellSlotStatus(operation.characterBuild,state.resources)
      .some(row=>row.poolId===operation.pool.id && row.current<row.maximum)) {
      return {ok:false,reason:"slot-already-full"};
    }
    if (operation.requireEmpty && storedResourceCurrent(state,operation.pool.id,operation.characterBuild) !== 0) {
      return {ok:false, reason:"resource-not-empty"};
    }
    if (operation.requireAvailable && storedResourceCurrent(state,operation.pool.id,operation.characterBuild) < Math.max(1, -Number(operation.adjustment?.delta || 0))) {
      return { ok:false, reason:"resource-exhausted" };
    }
    const result = planClassFeatureResourceAdjustment(
      state,
      operation.pool,
      operation.characterBuild,
      operation.adjustment,
      operation.abilityModifiers,
    );
    return { ok: true, changed: result.changed, result };
  }
  if (operation.type === "class-feature:reset-resources") {
    const result = planClassFeatureResourceReset(
      state,
      poolsById(operation.pools),
      operation.characterBuild,
      operation.poolIds,
      operation.abilityModifiers,
    );
    const ending=operation.endRestIds ?? operation.endPreyIds;
    for (const id of Array.isArray(ending)?ending:[]) {
      if (!result.state.instances.some(i=>[PREY,THIRD_EYE].includes(i.featureId) && i.instanceId===id)) continue;
      result.state=planClassFeatureDeactivation(result.state,id).state;
      result.changed=true;
    }
    return { ok: true, changed: result.changed, result };
  }
  if (operation.type === "class-feature:special-refresh") {
    if (!operation.pool?.id) return { ok: false, reason: "resource-pool-missing" };
    const result = planClassFeatureSpecialRefresh(
      state,
      operation.pool,
      operation.characterBuild,
      { event: operation.event },
      operation.abilityModifiers,
    );
    return result.refresh
      ? { ok: true, changed: result.changed, result }
      : { ok: false, reason: result.reason || "special-refresh-unavailable", result };
  }
  // Manual duration override: the activation ends after `remaining` rounds from the current one,
  // or only by hand (remaining null). Its pills are updated by effects:set-duration in the same mutation.
  if (operation.type === "class-feature:set-expiry") {
    const instanceId = String(operation.instanceId || "").trim();
    if (!state.instances.some((instance) => instance.instanceId === instanceId)) {
      return { ok: false, reason: "class-feature-instance-missing" };
    }
    const round = Math.max(1, Math.floor(Number(operation.currentRound) || 1));
    const remaining = operation.remaining === null ? null : Math.floor(Number(operation.remaining));
    if (remaining !== null && !(remaining > 0)) return { ok: false, reason: "class-feature-duration-invalid" };
    const expiresRound = remaining === null ? null : Math.min(99999, round + remaining - 1);
    const next = {
      ...state,
      instances: state.instances.map((instance) => (
        instance.instanceId === instanceId ? { ...instance, expiresRound } : instance
      )),
    };
    return { ok: true, changed: !sameValue(state, next), result: { state: next } };
  }
  if (operation.type === "class-feature:clear-stale-suppressions") {
    const result = clearStaleSuppressions(state, operation.removals);
    return { ok: true, changed: result.changed, result };
  }
  return { ok: false, reason: "unsupported-class-feature-state-operation" };
}

export function planClassFeatureStateMutations(
  sceneItems = [],
  operations = [],
  { metadataKey } = {},
) {
  const itemsById = new Map((Array.isArray(sceneItems) ? sceneItems : [])
    .filter((item) => item?.id)
    .map((item) => [String(item.id), item]));
  const stateBySource = new Map();
  const results = [];

  for (const operation of Array.isArray(operations) ? operations : []) {
    const sourceId = String(operation?.sourceId || "").trim();
    const item = itemsById.get(sourceId);
    if (!sourceId || !item) {
      if (sourceId && operation?.ignoreMissing === true) {
        results.push({
          operationId: String(operation.operationId || ""),
          type: operation.type,
          sourceId,
          changed: false,
          state: null,
        });
        continue;
      }
      return {
        status: "conflict",
        conflicts: [operationConflict(operation, "missing-item")],
        patches: [],
        results: [],
      };
    }
    let entry = stateBySource.get(sourceId);
    if (!entry) {
      const meta = item.metadata?.[metadataKey] || {};
      const before = metadataFieldSnapshot(meta, CLASS_FEATURE_STATE_FIELD);
      entry = {
        id: sourceId,
        before,
        state: normalizeClassFeatureState(before.present ? before.value : undefined),
        changed: false,
      };
      stateBySource.set(sourceId, entry);
    }
    if (operation.pool?.id===TRANSPOSITION_POOL && operation.expectedTransposition===0 &&
        (entry.state.resources[TRANSPOSITION_POOL]?.current!==0 || !hasTransposition(item.metadata?.[metadataKey]?.initiativeCard)))
      return {status:"conflict",conflicts:[operationConflict(operation,"transposition-changed")],patches:[],results:[]};
    if (operation.pool?.id===surgePool.id && Object.hasOwn(operation,"expectedSurges")) {
      const current=entry.state.resources[surgePool.id]?.current ?? 1;
      const card=item.metadata?.[metadataKey]?.initiativeCard;
      if (current!==operation.expectedSurges || !powerSurgeLevel(card) ||
          card.abilityModifiers?.int!==operation.abilityModifiers?.int)
        return {status:"conflict",conflicts:[operationConflict(operation,"power-surge-changed")],patches:[],results:[]};
    }
    if (operation.pool?.id===overchannelPool.id) {
      const current=entry.state.resources[overchannelPool.id]?.current ?? 0;
      if (current!==operation.expectedUses || !canOverchannel(item.metadata?.[metadataKey]?.initiativeCard))
        return {status:"conflict",conflicts:[operationConflict(operation,"overchannel-changed")],patches:[],results:[]};
    }
    if (operation.pool?.id===WARD_HP && Object.hasOwn(operation,"expectedWard")) {
      const current=entry.state.resources[WARD_HP]?.current ?? null;
      const card=item.metadata?.[metadataKey]?.initiativeCard;
      if (current!==operation.expectedWard || abjurerLevel(card)<2 ||
          abjurerLevel(card)!==operation.wardLevel || (card.abilityModifiers?.int ?? null)!==operation.wardInt) {
        return {status:"conflict",conflicts:[operationConflict(operation,"ward-changed")],patches:[],results:[]};
      }
    }
    const planned = planOperation(entry.state, operation);
    if (!planned.ok) {
      return {
        status: "conflict",
        conflicts: [operationConflict(operation, planned.reason, {
          ...(planned.result?.poolId ? { poolId: planned.result.poolId } : {}),
        })],
        patches: [],
        results: [],
      };
    }
    entry.state = planned.result.state;
    entry.changed ||= planned.changed;
    results.push({
      operationId: String(operation.operationId || ""),
      type: operation.type,
      sourceId,
      ...clone(planned.result),
    });
  }

  const patches = [...stateBySource.values()]
    .filter((entry) => entry.changed)
    .map((entry) => ({
      id: entry.id,
      fields: {
        [CLASS_FEATURE_STATE_FIELD]: {
          mode: "set",
          expected: entry.before,
          value: clone(entry.state),
        },
      },
    }));
  return { patches, results };
}
