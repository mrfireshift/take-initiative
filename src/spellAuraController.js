import OBR, { buildPath, Command } from "@owlbear-rodeo/sdk";
import { sendProjectedReminderPayload } from "./options/reminderProjectionBroadcast.js";
import {
  ID,
  REMINDER_HISTORY_REARM_CHANNEL,
  SPELL_ZONE_TRIGGER_NOTICE_CHANNEL,
} from "./constants.js";
import { buildArea } from "./aoeGeometryCore.js";
import { loadAoEStyle } from "./aoeStyle.js";
import { queueSpellAreaEffectsMutation } from "./spellAreaMutationQueue.js";
import {
  collectActiveMobileAuras,
  mobileAuraLegacyCasterEffectRemovals,
  mobileAuraMembershipPlan,
  mobileAuraTargetIds,
  SPELL_AURA_META_KEY,
  staleMobileAuraEffectRemovals,
} from "./spellAuraCore.js";
import { spellAreaGridCells } from "./spellAreaPlacementCore.js";
import { SPELL_AREA_RULES } from "./spellAreaRules.js";
import { spellAreaStyle } from "./spellAreaStyleCore.js";
import {
  mergeMobileAuraReminderMetadata,
  planMobileAuraReminder,
  rearmedMobileAuraNotices,
} from "./spellAuraReminderCore.js";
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

export { SPELL_AURA_META_KEY } from "./spellAuraCore.js";

const META_KEY = `${ID}/meta`;
const SPELLS_META_KEY = `${ID}/spells`;
const STATE_KEY = `${ID}/state`;
const RECONCILE_DELAY_MS = 60;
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
let unsubscribeRuntimeHistoryRearm = null;
let requestedReason = "event";
let requestedForce = false;
let completedSnapshotKey = null;
const queuedRearmRequests = new Map();
const historyRestoredActivationIds = new Set();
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

function historyAuraRearmRequest(data) {
  if (data?.type !== "restore-reminder-activation") return null;
  if (data?.owner !== "spell-aura" && data?.owner !== "static-zone") return null;
  if (Number(data?.sceneEpoch) !== currentSceneEpoch()) return null;
  const descriptor = data?.descriptor && typeof data.descriptor === "object"
    ? data.descriptor
    : null;
  const activation = descriptor?.notice?.resolution?.activation;
  if (!descriptor || activation?.metadataKey !== SPELL_AURA_META_KEY) return null;
  const activationId = String(data?.activationId || descriptor?.activationId || "").trim();
  const sourceActivationId = String(
    activation?.sourceActivationId
      || activation?.rootActivationId
      || activationId,
  ).trim();
  return activationId && sourceActivationId
    ? { activationId, sourceActivationId }
    : null;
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

function auraVisualMetadata(aura, dpi, sizeCells, style) {
  return {
    version: 2,
    instanceId: aura.instanceId,
    ruleId: aura.rule.id,
    spellId: aura.spellId,
    casterId: aura.casterId,
    dpi,
    sizeCells,
    fillColor: style.fillColor,
    strokeColor: style.strokeColor,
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
  const style = spellAreaStyle(aura.spellId, loadAoEStyle());
  const radius = sizeCells * dpi;
  const metadata = mergeMobileAuraReminderMetadata(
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
    .attachedTo(aura.casterId)
    .locked(true)
    .disableHit(true)
    .layer("DRAWING")
    .disableAttachmentBehavior(["ROTATION", "VISIBLE", "COPY", "SCALE"])
    // Hidden with its token (lot L16, AV-07): the GM still sees it, the players do not.
    .visible(caster?.visible !== false)
    .zIndex((Number(caster?.zIndex) || 0) - 1)
    .metadata({
      [SPELL_AURA_META_KEY]: metadata,
    })
    .name(`Aura mobile: ${aura.spellId}`)
    .build();
}

function trackedCreature(item, orderedIds) {
  const meta = item?.metadata?.[META_KEY];
  return !!item?.id
    && !!meta
    && (meta.inInitiative === true || orderedIds.has(item.id));
}

function auraVisualIsCompatible(item, desired) {
  const style = spellAreaStyle(desired.aura.spellId, loadAoEStyle());
  const expected = auraVisualMetadata(
    desired.aura,
    desired.dpi,
    desired.sizeCells,
    style,
  );
  const actual = item?.metadata?.[SPELL_AURA_META_KEY] || {};
  return item.layer === "DRAWING"
    && item.attachedTo === desired.aura.casterId
    && actual.ruleId === expected.ruleId
    && Number(actual.dpi) === expected.dpi
    && Number(actual.sizeCells) === expected.sizeCells
    && actual.fillColor === expected.fillColor
    && actual.strokeColor === expected.strokeColor;
}

function auraVisualNeedsUpdate(item, desired) {
  if ((item?.visible !== false) !== (desired.caster?.visible !== false)) return true;
  if (!desired.reminderUpdate?.changed) return false;
  const metadata = item?.metadata?.[SPELL_AURA_META_KEY] || {};
  const merged = mergeMobileAuraReminderMetadata(metadata, desired.reminderUpdate);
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
      (item) => !!item?.metadata?.[SPELL_AURA_META_KEY],
    ),
    // The owned visuals of the spatial snapshot this pass planned from, while it is current: no extra scene read.
    // A write of ours makes it stale, and the core reads the scene again on its next pass.
    initialItems: snapshot && spatialSceneSnapshot.isCurrent(snapshot)
      ? snapshot.items.filter((item) => !!item?.metadata?.[SPELL_AURA_META_KEY])
      : null,
    identityOfItem: (item) => item?.metadata?.[SPELL_AURA_META_KEY]?.instanceId,
    isCompatible: auraVisualIsCompatible,
    needsUpdate: auraVisualNeedsUpdate,
    buildItem: buildAuraVisual,
    addItems: (items) => OBR.scene.items.addItems(items),
    updateItems: async (updates) => {
      const byId = new Map(updates.map(({ item, spec }) => [item.id, spec]));
      await OBR.scene.items.updateItems([...byId.keys()], (drafts) => {
        for (const item of drafts) {
          const desired = byId.get(item.id);
          const metadata = item.metadata?.[SPELL_AURA_META_KEY];
          if (!desired || !metadata) continue;
          item.visible = desired.caster?.visible !== false;
          if (!desired.reminderUpdate?.changed) continue;
          item.metadata = {
            ...(item.metadata || {}),
            [SPELL_AURA_META_KEY]: mergeMobileAuraReminderMetadata(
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

async function reconcileSpellAuras({
  reason = "event",
  force = false,
  rearmRequests = [],
} = {}) {
  const sceneEpoch = currentSceneEpoch();
  if (!await OBR.scene.isReady().catch(() => false)) return;
  const snapshot = await spatialSceneSnapshot.getSnapshot({ sceneEpoch });
  if (
    !snapshot.complete
    || !isCurrentSceneEpoch(sceneEpoch)
    || !spatialSceneSnapshot.isCurrent(snapshot)
  ) {
    scheduleSpellAuraRecovery();
    return;
  }
  if (!stateMetadataWatcher.initialized) stateMetadataWatcher.seed(snapshot.sceneMetadata);
  if (stateMetadataWatcher.initialized
      && sceneMetadataKeyDigest(snapshot.sceneMetadata, STATE_KEY) !== stateMetadataWatcher.digest) {
    scheduleSpellAuraRecovery();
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
  const auras = collectActiveMobileAuras(items, {
    metaKey: META_KEY,
    spellsKey: SPELLS_META_KEY,
  });
  const byId = new Map(items.map((item) => [item.id, item]));
  const order = sceneMetadata?.[STATE_KEY]?.order || [];
  const orderedIds = new Set(order.map((id) => String(id || "").split("::p")[0]));
  const creatures = items.filter((item) => trackedCreature(item, orderedIds));
  const requiredIds = new Set([
    ...creatures.map((item) => item.id),
    ...auras.map((aura) => aura.casterId),
  ]);
  const boundedItems = [...requiredIds]
    .map((id) => byId.get(id))
    .filter(Boolean);
  const boundsResult = auras.length
    ? await spatialSceneSnapshot.ensureBounds(snapshot, boundedItems, {
      consumer: "spell-aura",
    })
    : {
      boundsById: new Map(),
      complete: true,
      missingIds: [],
      skipped: true,
    };
  if (!isCurrentSceneEpoch(sceneEpoch) || !spatialSceneSnapshot.isCurrent(snapshot)) return;
  if (!boundsResult.complete) {
    scheduleSpellAuraRecovery();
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
  const existingAuraVisualByInstance = new Map(
    items
      .filter((item) => item?.metadata?.[SPELL_AURA_META_KEY]?.instanceId)
      .map((item) => [
        String(item.metadata[SPELL_AURA_META_KEY].instanceId),
        item,
      ]),
  );
  const newTriggerNotices = [];
  const rearmedTriggerNotices = [];
  const canonicalPendingActivationIds = new Set();

  for (const aura of auras) {
    const caster = byId.get(aura.casterId);
    const legacyCasterEffectRemovals = mobileAuraLegacyCasterEffectRemovals({
      aura,
      items,
      metaKey: META_KEY,
    });
    if (legacyCasterEffectRemovals.length) {
      operations.push({
        type: "condition:remove-instances",
        removals: legacyCasterEffectRemovals,
      });
    }
    const casterBounds = boundsById.get(aura.casterId);
    const center = boundsCenter(casterBounds);
    if (!caster || !center) continue;
    const sizeCells = spellAreaGridCells(aura.rule.geometry.size, gridScale);
    if (!sizeCells) continue;
    const gridOrigin = point(
      await OBR.scene.grid.snapPosition(center, 1, true, false).catch(() => center)
    ) || center;
    if (!isCurrentSceneEpoch(sceneEpoch) || !spatialSceneSnapshot.isCurrent(snapshot)) return;
    const area = buildArea(
      aura.rule.geometry.shape,
      center,
      { x: center.x + sizeCells * dpi, y: center.y },
      dpi,
      gridOrigin,
    );
    const desiredTargetIds = mobileAuraTargetIds({
      aura,
      caster,
      area,
      candidates,
      metaKey: META_KEY,
      centreHeight: readAbsoluteElevation(caster),
      multiplier: gridScale.multiplier,
    });
    operations.push(...mobileAuraMembershipPlan({
      aura,
      desiredTargetIds,
      items,
      metaKey: META_KEY,
      sourceName: caster.name || "",
    }).operations);
    const reminderUpdate = planMobileAuraReminder({
      aura,
      auraItem: existingAuraVisualByInstance.get(aura.instanceId) || null,
      desiredTargetIds,
      initiativeState: sceneMetadata?.[STATE_KEY] || {},
      itemsById: byId,
      areaPosition: center,
      preservePendingActivationIds: [...historyRestoredActivationIds],
    });
    newTriggerNotices.push(...reminderUpdate.notices);
    for (const activation of reminderUpdate.runtime.pending) {
      const activationId = String(activation?.id || "").trim();
      if (activationId) canonicalPendingActivationIds.add(activationId);
    }
    rearmedTriggerNotices.push(...rearmedMobileAuraNotices({
      auraItem: existingAuraVisualByInstance.get(aura.instanceId) || null,
      pendingActivations: reminderUpdate.runtime.pending,
      rearmRequests,
      itemsById: byId,
    }));
    desiredVisuals.push({
      aura,
      center,
      caster,
      dpi,
      sizeCells,
      reminderUpdate,
    });
  }

  for (const activationId of [...historyRestoredActivationIds]) {
    if (!canonicalPendingActivationIds.has(activationId)) {
      historyRestoredActivationIds.delete(activationId);
    }
  }

  const activeInstanceIds = auras.map((aura) => aura.instanceId);
  const auraEffectIds = SPELL_AREA_RULES
    .filter((rule) => rule.kind === "aura")
    .map((rule) => rule.effectPolicy?.effect?.id)
    .filter(Boolean);
  const staleRemovals = staleMobileAuraEffectRemovals(items, {
    activeInstanceIds,
    auraEffectIds,
    metaKey: META_KEY,
  });
  if (staleRemovals.length) {
    operations.unshift({
      type: "condition:remove-instances",
      removals: staleRemovals,
    });
  }
  if (!isCurrentSceneEpoch(sceneEpoch) || !spatialSceneSnapshot.isCurrent(snapshot)) return;
  if (operations.length) await queueSpellAreaEffectsMutation(operations);
  if (!isCurrentSceneEpoch(sceneEpoch) || !spatialSceneSnapshot.isCurrent(snapshot)) return;
  const auraVisualReconcile = await reconcileAuraVisuals(
    desiredVisuals,
    sceneEpoch,
    snapshot,
  );
  if (!isCurrentSceneEpoch(sceneEpoch)) return;
  // Aggiornare triggerRuntime sull’aura è una scrittura posseduta da questo
  // controller e rende intenzionalmente stale lo snapshot di partenza. Non
  // scartare i reminder appena persistiti per questa auto-invalidazione. Se
  // invece lo snapshot è diventato stale senza alcuna nostra scrittura, una
  // modifica concorrente ha invalidato il piano: riconcilia da capo.
  if (
    !spatialSceneSnapshot.isCurrent(snapshot)
    && !auraVisualReconcilePerformedOwnedWrite(auraVisualReconcile)
  ) {
    scheduleSpellAuraRecovery();
    return;
  }
  const rearmedActivationIds = [...new Set(
    rearmedTriggerNotices
      .map((notice) => String(notice?.activationId || "").trim())
      .filter(Boolean),
  )];
  const deliveryNotices = [...new Map(
    [...newTriggerNotices, ...rearmedTriggerNotices]
      .map((notice) => [notice.activationId, notice]),
  ).values()];
  if (deliveryNotices.length) {
    void sendProjectedReminderPayload(
      SPELL_ZONE_TRIGGER_NOTICE_CHANNEL,
      {
        type: "show-zone-trigger-notices",
        activationIds: deliveryNotices.map((notice) => notice.activationId),
        notices: deliveryNotices,
        ...(rearmedActivationIds.length
          ? { rearmActivationIds: rearmedActivationIds }
          : {}),
      },
    ).catch((error) => {
      console.warn("[spell-aura] trigger notice:", error?.message || error);
    });
  }
  if (isCurrentSceneEpoch(sceneEpoch) && spatialSceneSnapshot.isCurrent(snapshot)) {
    completedSnapshotKey = processingKey;
  }
}

function scheduleSpellAuraRecovery() {
  if (!mounted || recoveryTimer) return;
  recoveryTimer = setTimeout(() => {
    recoveryTimer = null;
    requestSpellAuraReconcile({ reason: "recovery", force: true });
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
      const rearmRequests = [...queuedRearmRequests.values()];
      queuedRearmRequests.clear();
      requestedReason = "event";
      requestedForce = false;
      try {
        await reconcileSpellAuras({ reason, force, rearmRequests });
      } catch (error) {
        for (const request of rearmRequests) {
          queuedRearmRequests.set(request.activationId, request);
        }
        console.error("[spell-aura] reconcile:", error);
        scheduleSpellAuraRecovery();
      }
    }
  } finally {
    running = false;
  }
}

export function requestSpellAuraReconcile(options = {}) {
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

export async function mountSpellAuraController() {
  if (mounted) return true;
  const role = await OBR.player.getRole().catch(() => "PLAYER");
  if (role !== "GM") return false;
  spatialSceneSnapshot.mount();
  mounted = true;
  unsubscribeItems = subscribeSceneItemChanges(
    () => requestSpellAuraReconcile({ reason: "items" }),
    {
      domains: ["aura"],
      filter: (event) => !event?.derived?.output,
    },
  );
  unsubscribeGrid = OBR.scene.grid.onChange(() => {
    requestSpellAuraReconcile({ reason: "grid" });
  });
  // ME-0 of the VTT (docs/PIANO_MULTIPIANO_EVOLUTIVO.md): a token moved to another floor changes its height, not its
  // item: the floors' event measures the auras again.
  unsubscribeFloors = onFloorsChange(() => requestSpellAuraReconcile({ reason: "floors", force: true }));
  unsubscribeSceneReady = OBR.scene.onReadyChange((ready) => {
    if (!ready) {
      if (recoveryTimer) clearTimeout(recoveryTimer);
      recoveryTimer = null;
      queuedRearmRequests.clear();
      historyRestoredActivationIds.clear();
      completedSnapshotKey = null;
      stateMetadataWatcher.reset();
      return;
    }
    requestSpellAuraReconcile({ reason: "scene-ready", force: true });
  });
  unsubscribeSceneMetadata = OBR.scene.onMetadataChange((metadata) => {
    const observed = stateMetadataWatcher.initialized
      ? stateMetadataWatcher.observe(metadata)
      : stateMetadataWatcher.seed(metadata);
    if (observed.changed) requestSpellAuraReconcile({ reason: "metadata" });
  });
  unsubscribeRuntimeHistoryRearm = OBR.broadcast.onMessage(
    REMINDER_HISTORY_REARM_CHANNEL,
    (event) => {
      const request = historyAuraRearmRequest(event?.data);
      if (!request) return;
      queuedRearmRequests.set(request.activationId, request);
      historyRestoredActivationIds.add(request.sourceActivationId);
      requestSpellAuraReconcile({ reason: "reminder-history-rearm", force: true });
    },
  );
  requestSpellAuraReconcile({ reason: "mount", force: true });
  return true;
}

export function unmountSpellAuraController() {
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
  unsubscribeRuntimeHistoryRearm?.();
  unsubscribeRuntimeHistoryRearm = null;
  if (timer) clearTimeout(timer);
  timer = null;
  if (recoveryTimer) clearTimeout(recoveryTimer);
  recoveryTimer = null;
  requested = false;
  requestedReason = "event";
  requestedForce = false;
  queuedRearmRequests.clear();
  historyRestoredActivationIds.clear();
  completedSnapshotKey = null;
  stateMetadataWatcher.reset();
  mounted = false;
}

globalThis.__tbpSpellAuraController = {
  request: requestSpellAuraReconcile,
  state: () => ({ mounted, running, requested }),
};
