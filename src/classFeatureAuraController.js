import OBR, { buildPath, Command } from "@owlbear-rodeo/sdk";
import { sendProjectedReminderPayload } from "./options/reminderProjectionBroadcast.js";
import { ID, SPELL_ZONE_TRIGGER_NOTICE_CHANNEL } from "./constants.js";
import { getConditionInstances } from "./conditions.js";
import { loadAoEStyle } from "./aoeStyle.js";
import { buildArea } from "./aoeGeometryCore.js";
import { spellAreaGridCells } from "./spellAreaPlacementCore.js";
import {
  CLASS_FEATURE_AURA_META_KEY,
  classFeatureAuraEndsOnSourceCondition,
  classFeatureAuraIsPassive,
  classFeatureAuraMembershipPlan,
  classFeatureAuraTargetIds,
  collectActiveClassFeatureAuras,
  staleClassFeatureAuraEffectRemovals,
} from "./classFeatureAuraCore.js";
import {
  CLASS_FEATURE_BY_ID,
} from "./classFeatureCatalog.js";
import { getInitiativeCard } from "./initiativeCards.js";
import { deactivateClassFeature } from "./classFeatureRuntime.js";
import { requireAppliedEffectsMutation, runEffectsMutation } from "./effectsMutations.js";
import {
  mergeClassFeatureAuraReminderMetadata,
  planClassFeatureAuraReminder,
} from "./classFeatureAuraReminderCore.js";
import { CONQUEST } from "./paladinConquest.js";
import { NIMBUS } from "./paladinAura.js";
import { nimbusVisuals } from "./partySecondary.js";
import { subscribeSceneItemChanges } from "./sceneItemEvents.js";
import { reconcileOwnedSceneItems } from "./sceneItemReconcileCore.js";
import { currentSceneEpoch, isCurrentSceneEpoch } from "./sceneEpoch.js";
import { getSpatialSceneSnapshotService } from "./spatialSceneSnapshot.js";
import { readAbsoluteElevation } from "./distance3d.js";
import { onFloorsChange } from "#platform";
import {
  createSceneMetadataKeyWatcher,
  sceneMetadataKeyDigest,
} from "./sceneMetadataDigest.js";

const META_KEY = `${ID}/meta`;
const STATE_KEY = `${ID}/state`;
const RECONCILE_DELAY_MS = 70;
const RECONCILE_RECOVERY_DELAY_MS = 250;

let mounted = false;
let running = false;
let requested = false;
let timer = null;
let recoveryTimer = null;
let unsubscribeItems = null;
let unsubscribeGrid = null;
let unsubscribeSceneReady = null;
let unsubscribeSceneMetadata = null;
let unsubscribeFloors = null;
let requestedReason = "event";
let requestedForce = false;
let completedSnapshotKey = null;
const stateMetadataWatcher = createSceneMetadataKeyWatcher(STATE_KEY);
// createSceneItemBoundsCache resta posseduta dal servizio condiviso, non dal controller.
const spatialSceneSnapshot = getSpatialSceneSnapshotService();

function point(value) {
  const x = Number(value?.x);
  const y = Number(value?.y);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

function boundsCenter(bounds) {
  return point(bounds?.center) || (
    point(bounds?.min) && point(bounds?.max)
      ? {
        x: (Number(bounds.min.x) + Number(bounds.max.x)) / 2,
        y: (Number(bounds.min.y) + Number(bounds.max.y)) / 2,
      }
      : null
  );
}

function circleCommands(radius) {
  const handle = radius * 0.5522847498;
  return [
    [Command.MOVE, radius, 0],
    [Command.CUBIC, radius, handle, handle, radius, 0, radius],
    [Command.CUBIC, -handle, radius, -radius, handle, -radius, 0],
    [Command.CUBIC, -radius, -handle, -handle, -radius, 0, -radius],
    [Command.CUBIC, handle, -radius, radius, -handle, radius, 0],
    [Command.CLOSE],
  ];
}

function trackedCreature(item, orderedIds) {
  const meta = item?.metadata?.[META_KEY];
  return !!item?.id
    && !!meta
    && (meta.inInitiative === true || orderedIds.has(item.id));
}

function auraVisualMetadata(aura, dpi, sizeCells, style) {
  return {
    version: 2,
    instanceId: aura.instanceId,
    featureId: aura.featureId,
    sourceId: aura.sourceId,
    radiusMeters: aura.radiusMeters,
    dpi,
    sizeCells,
    fillColor: style.fillColor,
    strokeColor: style.strokeColor,
    theme: aura.theme,
  };
}

function classFeatureAuraStyle(aura) {
  const base = loadAoEStyle();
  const theme = aura?.theme && typeof aura.theme === "object"
    ? aura.theme
    : {};
  const color = (value, fallback) => /^#[0-9a-f]{6}$/iu.test(String(value || ""))
    ? value
    : fallback;
  return {
    ...base,
    fillColor: color(theme.background, base.fillColor),
    strokeColor: color(theme.accent, base.strokeColor),
  };
}

function buildAuraVisual({
  aura,
  center,
  caster,
  dpi,
  sizeCells,
  reminderUpdate = null,
}) {
  const style = classFeatureAuraStyle(aura);
  const radius = sizeCells * dpi;
  const metadata = mergeClassFeatureAuraReminderMetadata(
    auraVisualMetadata(aura, dpi, sizeCells, style),
    reminderUpdate,
  );
  return buildPath()
    .commands(circleCommands(radius))
    .fillRule("evenodd")
    .fillColor(style.fillColor)
    .fillOpacity(Math.min(0.18, Math.max(0.06, Number(style.fillOpacity) || 0.12)))
    .strokeColor(style.strokeColor)
    .strokeOpacity(0.9)
    .strokeWidth(Math.max(2, dpi * 0.025 * style.strokeWidth))
    .position(center)
    .attachedTo(aura.sourceId)
    .locked(true)
    .disableHit(true)
    .layer("DRAWING")
    .disableAttachmentBehavior(["ROTATION", "VISIBLE", "COPY", "SCALE"])
    // Hidden with its token (lot L16, AV-07): the GM still sees it, the players do not.
    .visible(caster?.visible !== false)
    .zIndex((Number(caster?.zIndex) || 0) - 1)
    .metadata({ [CLASS_FEATURE_AURA_META_KEY]: metadata })
    .name(`Aura capacità: ${aura.conditionName}`)
    .build();
}

function auraVisualIsCompatible(item, desired) {
  const style = classFeatureAuraStyle(desired.aura);
  const expected = auraVisualMetadata(
    desired.aura,
    desired.dpi,
    desired.sizeCells,
    style,
  );
  const actual = item?.metadata?.[CLASS_FEATURE_AURA_META_KEY] || {};
  return item.layer === "DRAWING"
    && item.attachedTo === desired.aura.sourceId
    && actual.featureId === expected.featureId
    && Number(actual.dpi) === expected.dpi
    && Number(actual.sizeCells) === expected.sizeCells
    && actual.fillColor === expected.fillColor
    && actual.strokeColor === expected.strokeColor;
}

function auraVisualNeedsUpdate(item, desired) {
  if ((item?.visible !== false) !== (desired.caster?.visible !== false)) return true;
  if (!desired.reminderUpdate?.changed) return false;
  const metadata = item?.metadata?.[CLASS_FEATURE_AURA_META_KEY] || {};
  const merged = mergeClassFeatureAuraReminderMetadata(
    metadata,
    desired.reminderUpdate,
  );
  return JSON.stringify(metadata) !== JSON.stringify(merged);
}

function auraVisualReconcilePerformedOwnedWrite(result) {
  const metrics = result?.metrics || {};
  return [metrics.addCalls, metrics.updateCalls, metrics.deleteCalls]
    .some((value) => Number(value) > 0);
}

async function reconcileAuraVisuals(desiredVisuals, sceneEpoch, snapshot = null) {
  return reconcileOwnedSceneItems({
    desired: desiredVisuals,
    identityOfDesired: (desired) => desired.aura.instanceId,
    readItems: () => OBR.scene.items.getItems(
      (item) => !!item?.metadata?.[CLASS_FEATURE_AURA_META_KEY],
    ),
    // The owned visuals of the spatial snapshot this pass planned from, while it is current: no extra scene read.
    // A write of ours makes it stale, and the core reads the scene again on its next pass.
    initialItems: snapshot && spatialSceneSnapshot.isCurrent(snapshot)
      ? snapshot.items.filter((item) => !!item?.metadata?.[CLASS_FEATURE_AURA_META_KEY])
      : null,
    identityOfItem: (item) => item?.metadata?.[CLASS_FEATURE_AURA_META_KEY]?.instanceId,
    isCompatible: auraVisualIsCompatible,
    needsUpdate: auraVisualNeedsUpdate,
    buildItem: buildAuraVisual,
    addItems: (items) => OBR.scene.items.addItems(items),
    updateItems: async (updates) => {
      const byId = new Map(updates.map(({ item, spec }) => [item.id, spec]));
      await OBR.scene.items.updateItems([...byId.keys()], (drafts) => {
        for (const item of drafts) {
          const desired = byId.get(item.id);
          const metadata = item.metadata?.[CLASS_FEATURE_AURA_META_KEY];
          if (!desired || !metadata) continue;
          item.visible = desired.caster?.visible !== false;
          if (!desired.reminderUpdate?.changed) continue;
          item.metadata = {
            ...(item.metadata || {}),
            [CLASS_FEATURE_AURA_META_KEY]: mergeClassFeatureAuraReminderMetadata(
              metadata,
              desired.reminderUpdate,
            ),
          };
        }
      });
    },
    deleteItems: (ids) => OBR.scene.items.deleteItems(ids),
    isCurrent: () => isCurrentSceneEpoch(sceneEpoch)
      && (!snapshot || spatialSceneSnapshot.isCurrent(snapshot)),
  });
}

async function clearStaleSuppressions(plans, isCurrent = () => true) {
  const bySource = new Map();
  for (const plan of plans) {
    if (!plan?.sourceId || !plan?.instanceId || !plan.staleTargetIds?.length) continue;
    const entry = bySource.get(plan.sourceId) || new Map();
    entry.set(plan.instanceId, new Set(plan.staleTargetIds));
    bySource.set(plan.sourceId, entry);
  }
  if (!bySource.size) return;
  if (!isCurrent()) return;
  const sourceIds = [...bySource.keys()];
  const operations = sourceIds.map((sourceId) => ({
    type: "class-feature:clear-stale-suppressions",
    sourceId,
    ignoreMissing: true,
    removals: [...bySource.get(sourceId)].map(([instanceId, targetIds]) => ({
      instanceId,
      targetIds: [...targetIds],
    })),
  }));
  const mutation = await runEffectsMutation(operations, {
    kind: "class-feature",
    label: "Aggiornata membership aura",
    // Written by the controller after a token moved: undone with that move, or it would be written again at once.
    history: { kind: "class-feature", label: "Aggiornata membership aura", payload: { automaticConsequence: true } },
    targetIds: sourceIds,
    sceneEpoch: currentSceneEpoch(),
  });
  if (isCurrent()) requireAppliedEffectsMutation(mutation);
}

async function currentRound(sceneMetadata) {
  return Math.max(1, Math.floor(Number(sceneMetadata?.[STATE_KEY]?.round) || 1));
}

function spatialSnapshotProcessingKey(snapshot) {
  return JSON.stringify({
    sceneEpoch: snapshot?.sceneEpoch,
    sceneIdentity: snapshot?.sceneIdentity,
    itemGeneration: snapshot?.itemGeneration,
    metadataRevision: snapshot?.metadataRevision,
    gridRevision: snapshot?.gridRevision,
    geometryRevision: snapshot?.geometryRevision,
    stateDigest: stateMetadataWatcher.digest,
  });
}

async function reconcileClassFeatureAuras({ reason = "event", force = false } = {}) {
  const sceneEpoch = currentSceneEpoch();
  if (!await OBR.scene.isReady().catch(() => false)) return;
  const snapshot = await spatialSceneSnapshot.getSnapshot({ sceneEpoch });
  if (
    !snapshot.complete
    || !isCurrentSceneEpoch(sceneEpoch)
    || !spatialSceneSnapshot.isCurrent(snapshot)
  ) {
    scheduleClassFeatureAuraRecovery();
    return;
  }
  if (!stateMetadataWatcher.initialized) stateMetadataWatcher.seed(snapshot.sceneMetadata);
  if (stateMetadataWatcher.initialized
      && sceneMetadataKeyDigest(snapshot.sceneMetadata, STATE_KEY) !== stateMetadataWatcher.digest) {
    scheduleClassFeatureAuraRecovery();
    return;
  }
  const processingKey = spatialSnapshotProcessingKey(snapshot);
  if (!force && completedSnapshotKey === processingKey) return;
  const {
    items,
    sceneMetadata,
    dpiValue,
    scale,
  } = snapshot;
  const round = await currentRound(sceneMetadata);
  if (!isCurrentSceneEpoch(sceneEpoch) || !spatialSceneSnapshot.isCurrent(snapshot)) return;
  const characterBuildBySourceId = new Map();
  const charismaBySourceId = new Map();
  for (const item of items) {
    const card=getInitiativeCard(item);
    characterBuildBySourceId.set(item.id,card.characterBuild);
    charismaBySourceId.set(item.id,card.abilityModifiers?.cha);
  }
  const collectedAuras = collectActiveClassFeatureAuras(items, {
    metaKey: META_KEY,
    featureById: CLASS_FEATURE_BY_ID,
    currentRound: round,
    characterBuildBySourceId,
    charismaBySourceId,
  });
  const byId = new Map(items.map((item) => [item.id, item]));
  const stoppedByCondition = collectedAuras.filter((aura) => (
    classFeatureAuraEndsOnSourceCondition(
      aura,
      getConditionInstances(byId.get(aura.sourceId)?.metadata?.[META_KEY]?.conditions),
    )
  ));
  // A passive aura (the Paladin's, always on while conscious) is suspended, not ended: it gives nothing while its
  // source is unconscious and comes back by itself when it stands up. Ending it wrote a History entry each time, and
  // undoing that entry while the source was still unconscious ended it again: Undo never got past it.
  const suspendedInstanceIds = new Set(stoppedByCondition
    .filter(classFeatureAuraIsPassive)
    .map((aura) => aura.instanceId));
  const endedAuras = stoppedByCondition.filter((aura) => !suspendedInstanceIds.has(aura.instanceId));
  if (endedAuras.length) {
    for (const aura of endedAuras) {
      if (!isCurrentSceneEpoch(sceneEpoch) || !spatialSceneSnapshot.isCurrent(snapshot)) return;
      await deactivateClassFeature(aura.sourceId, aura.instanceId, { automatic: true });
    }
    if (!isCurrentSceneEpoch(sceneEpoch) || !spatialSceneSnapshot.isCurrent(snapshot)) return;
    // La mutazione sopra innesca normalmente onChange; mantenere comunque
    // una nuova iterazione garantisce che area e pill spariscano subito.
    requested = true;
    return;
  }
  // Resolve overlapping Conquest auras in descending damage order. Only the strongest applies.
  const conquestDamage=a=>a.featureId===CONQUEST ? a.triggerPolicy.triggers[0].resolutionData.suggestedAmount : 0;
  const auras = collectedAuras.slice().sort((a,b)=>conquestDamage(b)-conquestDamage(a));
  const order = Array.isArray(sceneMetadata?.[STATE_KEY]?.order)
    ? sceneMetadata[STATE_KEY].order
    : [];
  const orderedIds = new Set(order.map((id) => String(id || "").split("::p")[0]));
  const creatures = items.filter((item) => trackedCreature(item, orderedIds));
  const requiredIds = new Set([
    ...creatures.map((item) => item.id),
    ...auras.map((aura) => aura.sourceId),
  ]);
  const boundedItems = [...requiredIds]
    .map((id) => byId.get(id))
    .filter(Boolean);
  const boundsResult = auras.length
    ? await spatialSceneSnapshot.ensureBounds(snapshot, boundedItems, {
      consumer: "class-feature-aura",
    })
    : {
      boundsById: new Map(),
      complete: true,
      missingIds: [],
      skipped: true,
    };
  if (!isCurrentSceneEpoch(sceneEpoch) || !spatialSceneSnapshot.isCurrent(snapshot)) return;
  if (!boundsResult.complete) {
    scheduleClassFeatureAuraRecovery();
    return;
  }
  const boundsById = boundsResult.boundsById;
  const candidates = creatures.map((item) => ({
    item,
    bounds: boundsById.get(item.id),
    // MP-7 of the VTT: an aura takes only the creatures at its height.
    height: readAbsoluteElevation(item),
  }));
  const dpi = Math.max(1, Number(dpiValue) || 150);
  const gridScale = {
    multiplier: Number(scale?.parsed?.multiplier) || 1.5,
    unit: String(scale?.parsed?.unit || "m"),
  };
  const operations = [];
  const desiredVisuals = [];
  const suppressionPlans = [];
  const existingAuraVisualByInstance = new Map(
    items
      .filter((item) => item?.metadata?.[CLASS_FEATURE_AURA_META_KEY]?.instanceId)
      .map((item) => [
        String(item.metadata[CLASS_FEATURE_AURA_META_KEY].instanceId),
        item,
      ]),
  );
  const newTriggerNotices = [];

  for (const aura of auras) {
    const caster = byId.get(aura.sourceId);
    const casterBounds = boundsById.get(aura.sourceId);
    const center = boundsCenter(casterBounds) || point(caster?.position);
    const cleanupAuraMembership = () => {
      if (!aura.targetEffect) return;
      const suppressed = new Set(aura.activation.suppressedTargetIds || []);
      suppressionPlans.push({
        sourceId: aura.sourceId,
        instanceId: aura.instanceId,
        staleTargetIds: [...suppressed],
      });
      operations.push(...classFeatureAuraMembershipPlan({
        aura,
        desiredTargetIds: [],
        items,
        metaKey: META_KEY,
      }).operations);
    };
    if (suspendedInstanceIds.has(aura.instanceId) || !caster || !center || !aura.radiusMeters) {
      cleanupAuraMembership();
      continue;
    }
    const sizeCells = spellAreaGridCells({ value: aura.radiusMeters, unit: "m" }, gridScale);
    if (!sizeCells) {
      cleanupAuraMembership();
      continue;
    }
    const gridOrigin = point(
      await OBR.scene.grid.snapPosition(center, 1, true, false).catch(() => center)
    ) || center;
    if (!isCurrentSceneEpoch(sceneEpoch) || !spatialSceneSnapshot.isCurrent(snapshot)) return;
    const area = buildArea(
      "circle",
      center,
      { x: center.x + sizeCells * dpi, y: center.y },
      dpi,
      gridOrigin,
    );
    const rawTargetIds = classFeatureAuraTargetIds({
      aura,
      area,
      candidates,
      metaKey: META_KEY,
      centreHeight: readAbsoluteElevation(caster),
      multiplier: gridScale.multiplier,
    });
    const suppressed = new Set(aura.activation.suppressedTargetIds || []);
    const staleTargetIds = [...suppressed].filter((targetId) => !rawTargetIds.includes(targetId));
    suppressionPlans.push({
      sourceId: aura.sourceId,
      instanceId: aura.instanceId,
      staleTargetIds,
    });
    const desiredTargetIds = rawTargetIds.filter((targetId) => !suppressed.has(targetId));
    operations.push(...classFeatureAuraMembershipPlan({
      aura,
      desiredTargetIds,
      items,
      metaKey: META_KEY,
    }).operations);
    const reminderUpdate = planClassFeatureAuraReminder({
      aura,
      auraItem: existingAuraVisualByInstance.get(aura.instanceId) || null,
      desiredTargetIds,
      initiativeState: sceneMetadata?.[STATE_KEY] || {},
      itemsById: byId,
      areaPosition: center,
      priorConquestTargets: aura.featureId===CONQUEST ? newTriggerNotices
        .filter(n=>n.spellId===CONQUEST).flatMap(n=>n.targets.map(t=>t.id)) : [],
      priorNimbusTargets: aura.featureId===NIMBUS ? newTriggerNotices
        .filter(n=>n.spellId===NIMBUS).flatMap(n=>n.targets.map(t=>t.id)) : [],
    });
    newTriggerNotices.push(...reminderUpdate.notices);
    desiredVisuals.push({
      aura,
      center,
      caster,
      dpi,
      sizeCells,
      reminderUpdate,
    });
  }

  const activeInstanceIds = auras.map((aura) => aura.instanceId);
  const staleRemovals = staleClassFeatureAuraEffectRemovals(items, {
    activeInstanceIds,
    suppressSourceCardPillInstanceIds: auras
      .filter((aura) => aura.feature?.suppressSourceCardPill === true)
      .map((aura) => aura.instanceId),
    metaKey: META_KEY,
  });
  if (staleRemovals.length) {
    operations.unshift({ type: "condition:remove-instances", removals: staleRemovals });
  }
  if (!isCurrentSceneEpoch(sceneEpoch) || !spatialSceneSnapshot.isCurrent(snapshot)) return;
  if (operations.length) {
    const mutation = await runEffectsMutation(operations, {
      history: false,
      kind: "class-feature-aura",
      label: "Aggiornata membership aura",
    });
    requireAppliedEffectsMutation(mutation);
  }
  if (!isCurrentSceneEpoch(sceneEpoch) || !spatialSceneSnapshot.isCurrent(snapshot)) return;
  await clearStaleSuppressions(
    suppressionPlans,
    () => isCurrentSceneEpoch(sceneEpoch) && spatialSceneSnapshot.isCurrent(snapshot),
  );
  if (!isCurrentSceneEpoch(sceneEpoch) || !spatialSceneSnapshot.isCurrent(snapshot)) return;
  const auraVisualReconcile = await reconcileAuraVisuals(desiredVisuals, sceneEpoch, snapshot);
  if (!isCurrentSceneEpoch(sceneEpoch)) return;
  // Writing triggerRuntime on the aura is this controller's own write, and it makes the snapshot stale on purpose: the
  // reminders it has just persisted still go out, as the spell and custom auras do (the next pass finds them handled).
  // Without that check the end of a turn in Twilight Sanctuary was never offered (docs/STUDIO_SANTUARIO_HOMEBREW.md).
  // A snapshot gone stale without a write of ours is a concurrent change, planned again on the next pass.
  if (!spatialSceneSnapshot.isCurrent(snapshot) && !auraVisualReconcilePerformedOwnedWrite(auraVisualReconcile)) return;
  if (newTriggerNotices.length) {
    void sendProjectedReminderPayload(
      SPELL_ZONE_TRIGGER_NOTICE_CHANNEL,
      {
        type: "show-zone-trigger-notices",
        activationIds: newTriggerNotices.map((notice) => notice.activationId),
        notices: newTriggerNotices,
      },
    ).catch((error) => {
      console.warn("[class-feature-aura] trigger notice:", error?.message || error);
    });
    for (const strike of nimbusVisuals(newTriggerNotices)) {
      void import("./embersMatchedVisualRenderer.js").then(({ emitMatchedClassFeatureVisual }) =>
        emitMatchedClassFeatureVisual({ ...strike, sceneEpoch })).catch((error) => console.warn("[class-feature-aura] visual:", error?.message || error));
    }
  }
  if (isCurrentSceneEpoch(sceneEpoch) && spatialSceneSnapshot.isCurrent(snapshot)) {
    completedSnapshotKey = processingKey;
  }
}

function scheduleClassFeatureAuraRecovery() {
  if (!mounted || recoveryTimer) return;
  recoveryTimer = setTimeout(() => {
    recoveryTimer = null;
    requestClassFeatureAuraReconcile({ reason: "recovery", force: true });
  }, RECONCILE_RECOVERY_DELAY_MS);
}

async function pump() {
  if (running) return;
  running = true;
  try {
    while (requested) {
      requested = false;
      const reason = requestedReason;
      const force = requestedForce;
      requestedReason = "event";
      requestedForce = false;
      try {
        await reconcileClassFeatureAuras({ reason, force });
      } catch (error) {
        console.error("[class-feature-aura] reconcile:", error);
        scheduleClassFeatureAuraRecovery();
      }
    }
  } finally {
    running = false;
  }
}

export function requestClassFeatureAuraReconcile(options = {}) {
  const normalized = typeof options === "string" ? { reason: options } : options || {};
  if (recoveryTimer) clearTimeout(recoveryTimer);
  recoveryTimer = null;
  requested = true;
  requestedReason = String(normalized.reason || "event");
  requestedForce ||= normalized.force === true || requestedReason === "recovery"
    || requestedReason === "runtime-cache-cleanup";
  if (running || timer) return;
  timer = setTimeout(() => {
    timer = null;
    void pump();
  }, RECONCILE_DELAY_MS);
}

export async function mountClassFeatureAuraController() {
  if (mounted) return true;
  const role = await OBR.player.getRole().catch(() => "PLAYER");
  if (role !== "GM") return false;
  spatialSceneSnapshot.mount();
  mounted = true;
  unsubscribeItems = subscribeSceneItemChanges(
    () => requestClassFeatureAuraReconcile({ reason: "items" }),
    {
      domains: ["aura"],
      filter: (event) => !event?.derived?.output,
    },
  );
  unsubscribeGrid = OBR.scene.grid.onChange(() => {
    requestClassFeatureAuraReconcile({ reason: "grid" });
  });
  // ME-0 of the VTT (docs/PIANO_MULTIPIANO_EVOLUTIVO.md): a token moved to another floor changes its height, not its
  // item: the floors' event measures the auras again.
  unsubscribeFloors = onFloorsChange(() => requestClassFeatureAuraReconcile({ reason: "floors", force: true }));
  unsubscribeSceneReady = OBR.scene.onReadyChange((ready) => {
    if (!ready) {
      if (recoveryTimer) clearTimeout(recoveryTimer);
      recoveryTimer = null;
      completedSnapshotKey = null;
      stateMetadataWatcher.reset();
      return;
    }
    requestClassFeatureAuraReconcile({ reason: "scene-ready", force: true });
  });
  unsubscribeSceneMetadata = OBR.scene.onMetadataChange((metadata) => {
    const observed = stateMetadataWatcher.initialized
      ? stateMetadataWatcher.observe(metadata)
      : stateMetadataWatcher.seed(metadata);
    if (observed.changed) requestClassFeatureAuraReconcile({ reason: "metadata" });
  });
  requestClassFeatureAuraReconcile({ reason: "mount", force: true });
  return true;
}

export function unmountClassFeatureAuraController() {
  unsubscribeItems?.();
  unsubscribeItems = null;
  unsubscribeGrid?.();
  unsubscribeGrid = null;
  unsubscribeSceneReady?.();
  unsubscribeSceneReady = null;
  unsubscribeSceneMetadata?.();
  unsubscribeSceneMetadata = null;
  unsubscribeFloors?.();
  unsubscribeFloors = null;
  if (timer) clearTimeout(timer);
  timer = null;
  if (recoveryTimer) clearTimeout(recoveryTimer);
  recoveryTimer = null;
  requested = false;
  requestedReason = "event";
  requestedForce = false;
  completedSnapshotKey = null;
  stateMetadataWatcher.reset();
  mounted = false;
  running = false;
}

globalThis.__tbpClassFeatureAuraController = {
  request: requestClassFeatureAuraReconcile,
  state: () => ({ mounted, running, requested }),
};
