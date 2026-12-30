import { ID } from "./constants.js";
import { roundAnchoredDelta } from "./effectsMutationCore.js";
import { consumeBarrierBreak } from "./catalogueBarrierControls.js";
import { barrierCutMs, holdMissingWall, turnGate } from "./catalogueBarrierPlayback.js";
import { formEvents } from "./catalogueFormsFacts.js";
import { gestureChanges, missingGestureLayer, staleGesture } from "./catalogueGesturesFacts.js";
import { meteors, meteorEnd, meteorObserver, missingMeteors, remainingMeteors, restoredMeteors, nearestMeteor, launchMeteor } from "./catalogueMeteors.js";
import { dancingState, lightsSignature } from "./catalogueLights.js";
import { resolveOutside } from "./catalogueAmbientFacts.js";
import { outsideObserver } from "./catalogueAmbientView.js";
import { mountHand, handCommitted } from "./catalogueHandRuntime.js";
import { SPELL_BOARD_TOKEN_RULES } from "./spellBoardTokenCore.js";
import { dragonDepartures, mountSpirits } from "./revSpiritRuntime.js";
import { silkGripLive } from "./catalogueSilkFacts.js";
import { silkObserver } from "./catalogueSilkPlayback.js";
import { mountSensor } from "./catalogueAmbientSensorSession.js";
import { mountStride } from "./revStride.js";
import { groundMask, groundSignature } from "./catalogueGround.js";
import { jetPose } from "./catalogueTerrain.js";
import { terrainObserver } from "./catalogueTerrainFacts.js";
import { revNatureObserver } from "./revNatureFacts.js";
import { isRevZone } from "./revZonesData.js";
import { liveRevZone, revWindObserver } from "./revZonesFacts.js";
import { revWallsObserver, resizeCurtain } from "./revWallsFacts.js";
import { marshGripLive } from "./catalogueMarshFacts.js";
import { marshObserver } from "./catalogueMarshPlayback.js";
import { frostChanges, frostObserver, holdsFrost } from "./catalogueFrostFacts.js";
import { thunderBlade, bladeContact } from "./catalogueCantripBranches.js";
import { coverTerrainHand } from "./catalogueTerrainPlayback.js";
import { thornContact } from "./catalogueThorn.js";
import { prepareThorn, followThorn } from "./catalogueThornPlayback.js";
import { departingStar, prepareLocalGesture, followLocalGesture, synchronizeOrbit } from "./catalogueGesturesPlayback.js";
import { seesThrough } from "./portraitSight.js";
import { followBond, sendReservedVisual, sendVisualUndo, visiblePartyLayers } from "./partyView.js";
import { independentRays, layerAnchors, publicRays, publicAnchors, publicToken, publicWall, reservedVisual, visualAnchors, visualOwner, wallSurface } from "./visualAudience.js";
import { hasIndividualFlashes, visibleFlashes } from "./revHitsAudience.js";
import { holdsPoison, sickness } from "./catalogueRay.js";
import { holdsBeacon } from "./catalogueBellFacts.js";
import { appliedClassPill, changedEchoes, distractionExpired, distractionSpent, flightFacts, frenzyJoined, primalVisual, rageClosing } from "./classCatalogueFacts.js";
import { NIMBUS } from "./paladinAura.js";
import { countercharm, frenzy, lethargy, primal } from "./classCatalogueScores.js";
import { resolveRogueCue, sendRogueVisual } from "./rogueView.js";
import { followPortrait } from "./roguePortrait.js";
import { currentInitiativeTurnKey as bladeTurnKey } from "./turnBoundaryCore.js";
import { revArmsCommitted, holyVeils } from "./revArmsFacts.js";
import { committedStrike, visualChoice } from "./partySecondary.js";
import { dispatchSummons } from "./catalogueSummonsEvents.js";
import { floodAction, floodRoots } from "./cataloguePartialEvents.js";
import { reactionVisuals } from "./partyResults.js";
import { showDamageReactions } from "./damageReactionVisuals.js";
import { showGuardianHealing } from "./classHealingVisuals.js";
import { directionFor } from "./spellDirection.js";
import { privateWizardAnchorsVisible, sendWizardVisual, showWizardPortrait } from "./wizardView.js";
import { wizard } from "./wizardScores.js";
import { STARRY } from "./druidOptions.js";
import { FEATURE_STAYS_META_KEY, wizardVisualLifecycle } from "./wizardVisualState.js";
import { flightPose, flightPath } from "./flight.js";
import { managedMonkLoop, monkSignature, wind, windStep, tranquilityLoops } from "./monkVisualState.js";
import { PALM as QUIVERING_PALM } from "./monkOptions.js";
import OBR, { buildImage } from "@owlbear-rodeo/sdk";
import { currentSceneEpoch, isCurrentSceneEpoch, subscribeSceneEpoch } from "./sceneEpoch.js";
import { getCasterCenter } from "./embersBridge.js";
import { broadcastDestinationForTokens } from "./hiddenTokenBroadcast.js";
import { embersItemGeometry } from "./embersGeometryCore.js";
import {
  EMBERS_MATCHED_VISUAL_CHANNEL,
  EMBERS_MATCHED_VISUAL_EVENT_TYPE,
  buildMatchedVisualEvent,
  isMatchedClassFeatureVisual,
  isMatchedSpellVisualSpell as hasVisualScore,
  layerHeight,
  matchedVisualLayerPlan,
  ownMatchedVisual,
} from "./embersMatchedVisualCore.js";
import { CLASS_FEATURE_STATE_FIELD } from "./classFeatureCore.js";
import { activeHarm, activeHeld, activeMatchedVisualLifecycles, featureCopyIds, featureStays, rehydrationLayers, removedZonePreview, zoneRootVisual } from "./embersVisualRehydrationCore.js";
import {
  EMBERS_MATCHED_VISUAL_UNDO_EVENT_TYPE,
  extractUndoVisualReconciliation,
  undoRestoredZoneLifecycleIds,
} from "./embersUndoVisualCore.js";
import { SPELL_STATIC_ZONE_META_KEY } from "./spellStaticZoneCore.js";
import { runtimeOptionsService, startRuntimeOptions } from "./options/optionsRuntime.js";
import { selectEmbersAnimationsEnabled } from "./options/optionsSelectors.js";
import { cubeStay, spiritStay } from "./druidOptions.js";
import { wildShapeFacts, wildShapePills, wildShapeShift, wornCells } from "./wildShapeVisual.js";
import { hostAnimation, hostClock } from "#platform";
import { ANIMATION_META_KEY, openingLead, layerSchedule, remainingLife, timingMetadata } from "./animationClockCore.js";
import { animationLightFor } from "./animationLightCore.js";
import { animationClipArea } from "./areaWallsCore.js";
import { shownByAnimation } from "./zoneEnvironmentCore.js";
import { IMPACT_CHANNEL, announceImpacts, receiveImpacts } from "./consoleImpacts.js";
import { featureImpactTimings } from "./consoleImpactCore.js";
import { hitReactions, shakeReaction } from "./animationReactionCore.js";

const LOCAL_META = "com.thebigpicture.initiative/embersMatchedVisual";
// AN-1 of the VTT: the host's common clock, or null (Owlbear): then every timing is the client's own, as before.
function clockNow() {
  const clock = hostClock();
  return clock ? clock() : null;
}
// A fire on a creature, with a last clip of its own (fireScores.js, and Searing Smite).
const burnsOut = (id) => {
  const score = directionFor(id);
  return !!score?.endsUnder && !!(score.elemental || score.encounter);
};
const LOCAL_NAME = "Effetto locale: Embers matched";
const MAX_RENDERED_EVENTS = 512;
const OUTRO_CROSSFADE_MS = 180;
// The head start a clip has to open before its first frame shows: at the cast, and before a fire goes out.
const PREPARE_MS = 350;
// Three frames: a hushed loop is gone before the clip that takes its place has grown.
const HUSH_FADE_MS = 100;
// VFX-D3 (a): brief clean fade when Undo removes a cast's visuals, without playing an end/outro clip.
const UNDO_FADE_MS = 120;
// Smooth fade-out when a spell or concentration ends without an explicit end/outro clip.
const DEFAULT_END_FADE_MS = 400;
const TRANSIENT_CLEANUP_MARGIN_MS = 120;
const TRANSIENT_SWEEP_INTERVAL_MS = 1000;
const renderedEvents = new Set();
const pendingTimers = new Set();
const activeLocalVideoIds = new Set();
// Includes short-lived trajectories and endings, even if they have no token attachment.
const guardedVideos = new Map();
const portraitViews = new Map();
const obscuredLifecycles = new Map();
const fadingOutLocalIds = new Set();
const bondSubscriptions = new Map();
const transientVisualExpiries = new Map();
const pendingLifecycleTimers = new Map();
const activeLifecycleVisuals = new Map();
const startedLifecycles = new Set();
const endedLifecycles = new Set();
const endedLifecycleTargets = new Map();
let unsubscribe = null;
let epochUnsubscribe = null;
let transientSweepTimer = null;
const REHYDRATION_DELAY_MS = 800;
// Temporary table policy. Keep the scores available to Studio and leave auras alone.
const pausedPiece = id => Object.hasOwn(SPELL_BOARD_TOKEN_RULES, String(id || "").trim());
const isMatchedSpellVisualSpell = id => !pausedPiece(id) && hasVisualScore(id);
const SCENE_STATE_KEY = "com.thebigpicture.initiative/state";
let rehydrationTimer = null;
let rehydrationRunning = false;
let rehydrationQueued = false;
let undoRehydrationSeq = 0;
const pendingUndoRehydrations = new Map();
const PENDING_UNDO_REHYDRATION_TTL_MS = 2500;
let sceneReadyUnsubscribe = null;

let hand = null;
let spirits = null;
let sensor = null;
const outsideView = outsideObserver((id,event,layer,fade) => {
  const entry = fade && activeLifecycleVisuals.get(event.lifecycleId)?.find(row => row.itemId === id);
  if (entry && layer.persistent) leave(entry);
  else void deleteLocalItem(id,event.sceneEpoch);
}, () => { undoRehydrationSeq += 1; scheduleRehydration(110); });
const terrainView = terrainObserver();
const natureView = revNatureObserver();
const windView = revWindObserver();
const wallView = revWallsObserver();
const silkView = silkObserver({
  api:OBR, active:activeLifecycleVisuals, schedule:scheduleIndependent, clock:clockNow,
  clear:id=>{ clearLifecycleTimers(id); void clearLifecycleVisuals(id,[],false,"",currentSceneEpoch()); },
  recover:()=>scheduleRehydration(0),
});
const marshView = marshObserver({ zoneKey:SPELL_STATIC_ZONE_META_KEY, place:zoneRootVisual, schedule:scheduleIndependent });
const frostView = frostObserver();
function resetRendererStateForSceneUnload() {
  terrainView.reset();
  natureView.reset();
  windView.reset();
  wallView.reset();
  marshView.reset();
  frostView.reset();
  outsideView.reset();
  sensor?.reset();
  hand?.reset();
  spirits?.reset();
  silkView.reset();
  for (const timer of pendingTimers) clearTimeout(timer);
  pendingTimers.clear();
  pendingLifecycleTimers.clear();
  activeLifecycleVisuals.clear();
  transientVisualExpiries.clear();
  for (const stop of bondSubscriptions.values()) stop?.();
  bondSubscriptions.clear();
  activeLocalVideoIds.clear();
  guardedVideos.clear();
  portraitViews.clear();
  obscuredLifecycles.clear();
  fadingOutLocalIds.clear();
  startedLifecycles.clear();
  endedLifecycles.clear();
  endedLifecycleTargets.clear();
  pendingUndoRehydrations.clear();
  renderedEvents.clear();
}

function setupSceneEpochSubscription() {
  if (epochUnsubscribe) return;
  epochUnsubscribe = subscribeSceneEpoch((event) => {
    if (event?.phase === "unload") {
      resetRendererStateForSceneUnload();
    }
    // Back on a scene (or a room reopened): its active loops are local items no longer on screen.
    if (event?.phase === "ready") scheduleRehydration();
  });
}

async function animationsEnabled() {
  try {
    await startRuntimeOptions();
    return runtimeOptionsService.get(selectEmbersAnimationsEnabled) !== false;
  } catch {
    return true;
  }
}

function eventKey(eventId) {
  const normalized = String(eventId || "").trim();
  return normalized ? `embers-matched:${normalized}` : "";
}

function markEvent(eventId) {
  const key = eventKey(eventId);
  if (!key) return true;
  if (renderedEvents.has(key)) return false;
  renderedEvents.add(key);
  if (renderedEvents.size > MAX_RENDERED_EVENTS) {
    renderedEvents.delete(renderedEvents.values().next().value);
  }
  return true;
}

function schedule(callback, delay = 0, lifecycleId = "") {
  const normalizedLifecycleId = String(lifecycleId || "").trim();
  const timer = setTimeout(() => {
    pendingTimers.delete(timer);
    if (normalizedLifecycleId) {
      const timers = pendingLifecycleTimers.get(normalizedLifecycleId);
      timers?.delete(timer);
      if (timers && !timers.size) pendingLifecycleTimers.delete(normalizedLifecycleId);
    }
    void callback();
  }, Math.max(0, Number(delay) || 0));
  pendingTimers.add(timer);
  if (normalizedLifecycleId) {
    const timers = pendingLifecycleTimers.get(normalizedLifecycleId) || new Set();
    timers.add(timer);
    pendingLifecycleTimers.set(normalizedLifecycleId, timers);
  }
  return timer;
}

function scheduleIndependent(callback, delay = 0) {
  // Once a visual item has been created, its cleanup belongs to that item,
  // not to the spell lifecycle timer bucket. Likewise, an end/outro already
  // emitted must survive later end events for the same lifecycle.
  return schedule(callback, delay);
}

function hasOneShotLayers(event) {
  return Array.isArray(event?.layers)
    && event.layers.some((layer) => layer?.oneShot === true);
}

function clearLifecycleTimers(lifecycleId) {
  const normalized = String(lifecycleId || "").trim();
  if (!normalized) return;
  const timers = pendingLifecycleTimers.get(normalized);
  if (!timers) return;
  for (const timer of timers) {
    clearTimeout(timer);
    pendingTimers.delete(timer);
  }
  pendingLifecycleTimers.delete(normalized);
}

function markEndedLifecycleTargets(lifecycleId, targetIds) {
  const normalizedLifecycleId = String(lifecycleId || "").trim();
  if (!normalizedLifecycleId) return;
  const normalizedTargets = normalizeIdList(targetIds);
  if (!normalizedTargets.length) {
    endedLifecycles.add(normalizedLifecycleId);
    if (endedLifecycles.size > MAX_RENDERED_EVENTS) {
      endedLifecycles.delete(endedLifecycles.values().next().value);
    }
    return;
  }
  const targets = endedLifecycleTargets.get(normalizedLifecycleId) || new Set();
  for (const targetId of normalizedTargets) targets.add(targetId);
  endedLifecycleTargets.set(normalizedLifecycleId, targets);
  if (endedLifecycleTargets.size > MAX_RENDERED_EVENTS) {
    endedLifecycleTargets.delete(endedLifecycleTargets.keys().next().value);
  }
}

function lifecycleTargetEnded(lifecycleId, layer, casterId) {
  const normalizedLifecycleId = String(lifecycleId || "").trim();
  if (!normalizedLifecycleId) return false;
  if (endedLifecycles.has(normalizedLifecycleId)) return true;
  const endedTargets = endedLifecycleTargets.get(normalizedLifecycleId);
  if (!endedTargets?.size) return false;
  const targetId = String(layer?.targetId || "").trim();
  if (targetId && endedTargets.has(targetId)) return true;
  const attachedTo = layer?.attachedTo === "caster"
    ? String(casterId || "").trim()
    : layer?.attachedTo === "target"
      ? String(layer?.targetId || "").trim()
      : "";
  if (attachedTo) return endedTargets.has(attachedTo);
  return String(layer?.anchor || "") === "caster"
    && endedTargets.has(String(casterId || "").trim());
}

function layerAttachmentId(event, layer) {
  // On the return to a smaller footprint the GM can snap the centre after
  // sending the clip. Follow the actual portrait through that single change.
  const returning = event?.mode === "end" && hostAnimation()?.portraitMotion && directionFor(event.spellId)?.form
    && ["animal-shapes","polymorph","xanathar-metamorfosi-di-massa","true-polymorph","shapechange"].includes(event.spellId);
  if (event?.mode === "end" && event.spellId === "web" && layer?.attachedTo === "target")
    return String(layer.targetId || "").trim();
  if (event?.mode !== "start" && !returning) return "";
  if (layer?.attachedTo === "caster") return String(event?.casterId || "").trim();
  if (layer?.attachedTo === "target") return String(layer?.targetId || "").trim();
  if (layer?.attachedTo === "zone") return String(event?.zoneId || "").trim();
  return "";
}

async function refreshAttachedPlan(event, layer, plan) {
  const attachmentId = layerAttachmentId(event, layer);
  if (!attachmentId) return plan;
  // Static spell zones store their geometry in path commands and use the
  // item's position as a translation delta. Keep the preview center as the
  // local item's initial pose; attachedTo then carries it with the zone root.
  if (layer?.attachedTo === "zone") return plan;
  const [geometry] = await readGeometry([attachmentId], event?.dpi || 1);
  return geometry?.center
    ? { ...plan, position: geometry.center }
    : plan;
}

function buildLocalVideoItem(event, layer, plan, playAt = null, portraitMotion) {
  const image = buildImage(
    {
      width: plan.width,
      height: plan.height,
      // Resolve against the extension, also when the map itself lives on Owlbear's origin.
      url: plan.url.startsWith("/vfx/") && globalThis.location?.origin
        ? new URL(plan.url, globalThis.location.origin).href : plan.url,
      mime: "video/webm",
    },
    {
      dpi: layer.effect?.dpi || event.dpi || 1,
      offset: {
        x: plan.height * (plan.offset?.x || 0),
        y: plan.height * (plan.offset?.y || 0),
      },
    },
  );
  const attachedTo = layerAttachmentId(event, layer);
  const builder = image
    .scale({
      x: (layer.mirror ? -1 : 1) * (Number.isFinite(Number(plan.scaleX)) ? Number(plan.scaleX) : plan.scale),
      y: Number.isFinite(Number(plan.scaleY)) ? Number(plan.scaleY) : plan.scale,
    })
    .position(layer.shift ? { x: plan.position.x + layer.shift.x, y: plan.position.y + layer.shift.y } : plan.position)
    .rotation(layer.flight && playAt !== null ? 0 : plan.rotation || 0)
    .disableHit(true)
    // Embers leaves duration:-1 attached loops unlocked. This is important
    // for OBR to keep the local item following its moving attachment.
    .locked(layer.persistent !== true)
    .layer(layer.layer || "ATTACHMENT")
    .disableAutoZIndex(true)
    .visible(true)
    .zIndex(layerHeight(layer, event.mode, event.layers.indexOf(layer)))
    .metadata({
      [LOCAL_META]: {
        version: 1,
        eventId: String(event.eventId || ""),
        lifecycleId: String(event.lifecycleId || ""),
        mode: String(event.mode || "start"),
        spellId: String(event.spellId || ""),
        effectId: String(layer.effectId || ""),
        ...(layer.gesture ? { gesture:layer.gesture } : {}),
        oneShot: layer.oneShot === true,
        targetId: String(layer.targetId || ""),
        anchor: String(layer.anchor || ""),
        casterId: String(event.casterId || ""),
        attachmentId: attachedTo,
        ...(layer.opacity != null ? { opacity: layer.opacity } : {}),
        ...(layer.ember != null ? { ember: layer.ember } : {}),
      },
      // AN-1: when the clip plays on the host's clock (nothing on Owlbear); AN-2: the light it casts meanwhile.
      ...timingMetadata(playAt, layer.persistent === true && event.mode === "start", playAt === null || layer.portraitOnly ? null : animationLightFor({
        url: plan.url, kind: layer.lightTo ? "line" : layer.kind, position: plan.position, radius: layer.radius, destination: layer.lightTo || layer.destination,
        dpi: event.dpi, duration: Array.isArray(plan.duration) ? plan.duration[0] : plan.duration, loop: layer.persistent === true && event.mode === "start",
      }), playAt === null ? null : animationClipArea(layer, event.spellId), layer.effect?.fadeInMs, {
        ...(layer.flight ? flightPath(layer.flight, plan.scale) : {}),
        ...(layer.terrainHand ? { pose:"replace" } : layer.pose ? { pose: layer.pose } : {}),
        ...(layer.pose==="replace" && layer.handSubject ? {poseOver:layer.handSubject} : {}),
        ...(layer.offsetMs ? { offsetMs: layer.wisp ? (layer.offsetMs + (playAt || 0)) % 2000 : layer.offsetMs } : {}),
        ...(layer.additive ? { additive: true } : {}),
        ...(layer.blur ? { portrait: "shutter" } : {}),
        ...(portraitMotion?.length ? { portraitMotion } : {}),
        ...(layer.portraitOnly ? { portraitOnly:true } : {}),
        ...((layer.effectId === "f-monk-capogiro-A" || layer.targetId === layer.followPortrait) && layer.targetId
          ? { followPortrait:layer.targetId } : {}),
        ...(layer.reel ? { reel:layer.reel } : {}),
        ...(layer.cutCells ? { cutCells:layer.cutCells } : {}),
        // R3 passes the same footage back over the rim of a visible portrait.
        ...(layer.silkArea && event.spellId === "phb2014-nube-di-pugnali"
          ? { portraitRim:{ inner:24/160, outer:46/160, range:.74, opacity:.84 } } : {}),
        ...(layer.hold ? { hold:true, ...(layer.restored ? { restored:true } : {}) } : {}),
        ...(layer.reverse ? { reverse:true } : {}),
        ...(layer.orbit ? { orbit:layer.orbit } : {}),
        ...(layer.duration ? { stopMs: layer.duration } : {}),
        ...(layer.fadeOutMs ? { fadeOutMs: layer.fadeOutMs } : {}),
      }),
    })
    .name(LOCAL_NAME);
  // Embers applies attachedTo after position/scale/rotation. Keeping that
  // order lets OBR register the final pose and then bind it to the target.
  if (layer.portraitOnly) builder.opacity(0);
  else if (layer.opacity != null) builder.opacity(layer.opacity);
  if (attachedTo) builder.attachedTo(attachedTo);
  if (layer.ownScale) builder.disableAttachmentBehavior(["SCALE"]);
  if (layer.silkArea && attachedTo) builder.disableAttachmentBehavior(["DELETE"]);
  if (layer.drift) builder.disableAttachmentBehavior(["POSITION","DELETE"]);
  return builder.build();
}

async function deleteLocalItem(itemId, sceneEpoch = null) {
  const normalized = String(itemId || "").trim();
  if (!normalized) return true;
  outsideView.remove(normalized);
  bondSubscriptions.get(normalized)?.();
  bondSubscriptions.delete(normalized);
  const transientRecord = transientVisualExpiries.get(normalized);
  const targetEpoch = sceneEpoch ?? (
    typeof transientRecord === "object" ? transientRecord?.sceneEpoch : null
  );
  if (targetEpoch != null && !isCurrentSceneEpoch(targetEpoch)) {
    guardedVideos.delete(normalized);
    activeLocalVideoIds.delete(normalized);
    fadingOutLocalIds.delete(normalized);
    transientVisualExpiries.delete(normalized);
    for (const [lifecycleId, entries] of activeLifecycleVisuals) {
      const remaining = entries.filter((entry) => entry.itemId !== normalized);
      if (remaining.length) activeLifecycleVisuals.set(lifecycleId, remaining);
      else activeLifecycleVisuals.delete(lifecycleId);
    }
    return true;
  }
  try {
    await OBR.scene.local.deleteItems([normalized]);
    guardedVideos.delete(normalized);
  } catch (error) {
    console.warn("[embers-matched] local WebM cleanup:", error?.message || error);
    return false;
  }
  activeLocalVideoIds.delete(normalized);
  fadingOutLocalIds.delete(normalized);
  transientVisualExpiries.delete(normalized);
  for (const [lifecycleId, entries] of activeLifecycleVisuals) {
    const remaining = entries.filter((entry) => entry.itemId !== normalized);
    if (remaining.length) activeLifecycleVisuals.set(lifecycleId, remaining);
    else activeLifecycleVisuals.delete(lifecycleId);
  }
  return true;
}

async function sweepExpiredTransientVisuals() {
  const now = Date.now();
  const expiredIds = [...transientVisualExpiries.entries()]
    .filter(([, value]) => {
      const expiresAt = typeof value === "object" ? value?.expiresAt : value;
      return Number(expiresAt) <= now;
    })
    .map(([itemId]) => itemId);
  for (const itemId of expiredIds) {
    await deleteLocalItem(itemId);
  }
}

function startTransientVisualSweeper() {
  if (transientSweepTimer != null) return;
  transientSweepTimer = setInterval(() => {
    void sweepExpiredTransientVisuals();
  }, TRANSIENT_SWEEP_INTERVAL_MS);
}

function stopTransientVisualSweeper() {
  if (transientSweepTimer == null) return;
  clearInterval(transientSweepTimer);
  transientSweepTimer = null;
}

function matchesLifecycleStartItem(
  item,
  lifecycleId,
  targetFilter,
  partial,
  casterId,
) {
  const metadata = item?.metadata?.[LOCAL_META];
  if (
    String(metadata?.lifecycleId || "").trim() !== lifecycleId
    || String(metadata?.mode || "start") !== "start"
  ) return false;
  if (!partial || !targetFilter.size) return true;
  // The caster is the source of every layer. A partial end concerns only the actual anchor.
  const targetId = String(metadata?.targetId || "").trim();
  const attachmentId = String(metadata?.attachmentId || "").trim();
  return targetFilter.has(targetId) || targetFilter.has(attachmentId)
    || (!targetId && metadata?.anchor === "caster"
      && targetFilter.has(String(metadata?.casterId || casterId || "").trim()));
}

function starryLoop(item, lifecycleId) {
  const meta = item?.metadata?.[ID + "/meta"];
  const instance = meta?.[CLASS_FEATURE_STATE_FIELD]?.instances?.find(i => i.instanceId === lifecycleId && i.featureId === STARRY);
  const choice = instance?.choiceId;
  return directionFor(STARRY)?.phases.find(p => p.phase === "loop" && p.element === choice)?.id;
}

async function hasValidSceneAnchors(event, layer = null) {
  const candidateIds = normalizeIdList([
    layer?.attachedTo === "caster" ? event?.casterId : "",
    layer?.attachedTo === "target" ? (layer?.targetId || event?.targetIds) : "",
    layer?.attachedTo === "zone" ? event?.zoneId : "",
    layer?.targetId,
    ...layerAnchors(event,layer),
    event?.zoneId,
  ]);
  if (!candidateIds.length) return true;
  const items = await OBR.scene.items.getItems(candidateIds).catch(() => []);
  if (event.spellId === wizard.charm && await OBR.player.getRole().catch(() => "") !== "GM") {
    const ids = [event.casterId, ...event.targetIds];
    if (!privateWizardAnchorsVisible(items, ids)) return false;
  }
  if (event.spellId === STARRY && layer?.persistent) {
    const expected = starryLoop(items.find(item => item.id === event.casterId), event.lifecycleId);
    if (expected && expected !== layer.effectId) {
      scheduleRehydration(0);
      return false;
    }
  }
  if (layer && isRevZone(event.spellId) && !liveRevZone(items,event,layer)) {
    if (layer.persistent) scheduleRehydration(110);
    return false;
  }
  const ids = layerAnchors(event,layer);
  if (!publicAnchors(items, ids) && await OBR.player.getRole().catch(() => "") !== "GM") {
    if (layer?.persistent && event.lifecycleId) obscuredLifecycles.set(event.lifecycleId, ids);
    return false;
  }
  if (layer?.wisp) {
    const lights = dancingState(items,event.casterId,event.lifecycleId);
    if (lights?.shape !== layer.wisp.shape || !lights.slots.some(s => s.id === layer.targetId && s.i === layer.wisp.slot))
      return false;
  }
  if (layer?.silkGrip && !silkGripLive(items,event,layer)) return false;
  if (layer?.marshGrip && !marshGripLive(items,event,layer)) return false;
  if (layer?.beacon && !holdsBeacon(items.find(t => t.id === layer.targetId),layer.beacon,event.spellId)) return false;
  if (layer?.frost && !holdsFrost(items,layer.frost)) return false;
  if (layer?.escape && !hostAnimation()?.escapeView?.valid(items,event,layer)) return false;
  if (layer?.deposit && groundSignature(items,event.casterId,event.lifecycleId) !== (layer.cutCells?.holes.join(",") || ""))
    return false;
  const layerAnchor = layerAttachmentId(event, layer) || String(layer?.targetId || "").trim();
  if (layerAnchor) {
    return items.some((item) => item.id === layerAnchor);
  }
  return items.length > 0;
}

// AN-4: the tokens hit and the shake, on the host's clock (nothing on Owlbear); one shake per event.
const shakenEvents = new Set();
function reactTo(event, layer, plan, playAt, duration, loop) {
  const animation = playAt === null ? null : hostAnimation();
  if (!animation || event.mode === "end") return;
  const area = animationClipArea(layer, event.spellId) !== null;
  if (!event.consoleResolved) for (const hit of hitReactions({ layer, url: plan.url, casterId: event.casterId, targetIds: event.targetIds, playAt, duration, loop: !!loop, area })) {
    animation.hit(hit.tokenId, { color: hit.color, at: hit.at });
  }
  const shake = layer.quiet ? null : shakeReaction({ spellId: event.spellId, playAt, loop: !!loop, area,
    ...(burnsOut(event.spellId) && layer.effect?.accentMs ? { accentMs: layer.effect.accentMs } : {}) });
  const key = String(event.eventId || "");
  if (shake && key && !shakenEvents.has(key)) {
    if (shakenEvents.size > 64) shakenEvents.clear();
    shakenEvents.add(key);
    animation.shake({ strength: shake.strength, at: shake.at });
  }
}

// Without a host clock only the local overlay changes. Never edit a scene token.
function fadeLocalField(itemId, duration, epoch, out = false) {
  if (out) {
    if (fadingOutLocalIds.has(itemId)) return;
    fadingOutLocalIds.add(itemId);
  }
  const start = Date.now();
  const step = async () => {
    if (!activeLocalVideoIds.has(itemId) || (epoch != null && !isCurrentSceneEpoch(epoch))) return;
    const t = Math.min(1, Math.max(0, (Date.now() - start) / duration));
    try {
      await OBR.scene.local.updateItems([itemId], items => {
        for (const item of items) if (item.id === itemId) item.opacity = (item.metadata?.[LOCAL_META]?.opacity ?? 1) * (out ? 1 - t * t * (3 - 2 * t) : t * t * (3 - 2 * t));
      });
    } catch (error) {
      console.warn("[embers-matched] local fade:", error?.message || error);
    }
    if (t < 1) scheduleIndependent(step, 1000 / 30);
  };
  scheduleIndependent(step, 1000 / 30);
}

async function renderLayer(event, layer, playAt = null, tracks) {
  if (event?.sceneEpoch != null && !isCurrentSceneEpoch(event.sceneEpoch)) return false;
  if (!await animationsEnabled()) return false;
  if (event?.sceneEpoch != null && !isCurrentSceneEpoch(event.sceneEpoch)) return false;
  // There is no film to add to Owlbear or to a client without a valid local track.
  if (layer.portraitOnly && (playAt === null || !tracks?.get(layer)?.length
      || !Number.isInteger(layer.portraitFrames) || layer.portraitFrames < 1 || layer.portraitFrames > 1800)) return false;
  const plan = matchedVisualLayerPlan(layer, event.dpi);
  if (!plan?.url || !plan.position) return false;
  const lifecycleId = String(event.lifecycleId || "").trim();
  const isOneShot = layer.oneShot === true;
  if (
    event.mode === "start"
    && lifecycleId
    && !isOneShot
    && lifecycleTargetEnded(lifecycleId, layer, event.casterId)
  ) {
    return false;
  }
  const viewer = await OBR.player.getRole().catch(() => "") !== "GM";
  const outside = directionFor(event.spellId)?.outside;
  if (outside && !(await visiblePartyLayers(event,[layer])).length) return false;
  const privateCharm = event.spellId === wizard.charm && viewer;
  const currentPlan = await refreshAttachedPlan(event, layer, plan);
  if (event?.sceneEpoch != null && !isCurrentSceneEpoch(event.sceneEpoch)) return false;
  if (!await hasValidSceneAnchors(event, layer)) return false;
  if (event?.sceneEpoch != null && !isCurrentSceneEpoch(event.sceneEpoch)) return false;
  const isPersistentStart = event.mode === "start" && layer.persistent === true && lifecycleId;
  const rawDuration = layer.portraitOnly ? layer.portraitFrames * 1000 / 30
    : Array.isArray(plan.duration) ? plan.duration[0] : plan.duration;
  const cleanupDelay = isPersistentStart
    ? null
    : Math.max(250, Number(rawDuration) || 1000);
  // AN-1: with the host's clock the item lasts from when it plays; a clip already over (a late window) is not drawn.
  const life = cleanupDelay === null ? null : remainingLife({ duration: cleanupDelay, playAt, now: clockNow() });
  if (life !== null && life <= 0) return false;
  const item = buildLocalVideoItem(event, layer, currentPlan, playAt, tracks?.get(layer));
  if (playAt === null && layer.reel) prepareThorn(item,layer);
  if (playAt === null) prepareLocalGesture(item, layer);
  if (playAt === null && (layer.gate || layer.wisp) && layer.offsetMs > 0) item.image.url += "#t=" + layer.offsetMs / 1000;
  const localFade = playAt === null && layer.effect?.fadeInMs > 0 && typeof OBR.scene.local.updateItems === "function";
  if (localFade) item.opacity = 0;
  try {
    if (event?.sceneEpoch != null && !isCurrentSceneEpoch(event.sceneEpoch)) return false;
    await OBR.scene.local.addItems([item]);
    if (!layer.portraitOnly) reactTo(event, layer, plan, playAt, rawDuration, isPersistentStart);
    if (event?.sceneEpoch != null && !isCurrentSceneEpoch(event.sceneEpoch)) {
      return false;
    }
    if (
      event.mode === "start"
      && lifecycleId
      && !isOneShot
      && lifecycleTargetEnded(lifecycleId, layer, event.casterId)
    ) {
      await OBR.scene.local.deleteItems([item.id]).catch(() => {});
      return false;
    }
    activeLocalVideoIds.add(item.id);
    const localStart = Date.now();
    if (layer.silkArea) bondSubscriptions.set(item.id,silkView.follow(event,item,layer,playAt,() =>
      activeLocalVideoIds.has(item.id) && isCurrentSceneEpoch(event.sceneEpoch)));
    if (layer.drift) bondSubscriptions.set(item.id,marshView.follow(OBR,event,item,() =>
      activeLocalVideoIds.has(item.id) && isCurrentSceneEpoch(event.sceneEpoch)));
    if (playAt === null && layer.terrainHand && !layer.hold && !layer.reverse) {
      const stop = coverTerrainHand(OBR.scene.local,activeLifecycleVisuals,event,layer,() => isCurrentSceneEpoch(event.sceneEpoch));
      if (stop) bondSubscriptions.set(item.id,stop);
    }
    if (playAt === null && layer.reel) {
      const stop=followThorn(OBR.scene.local,item.id,layer,rawDuration,localStart,
        ()=>activeLocalVideoIds.has(item.id)&&isCurrentSceneEpoch(event.sceneEpoch));
      if(stop)bondSubscriptions.set(item.id,stop);
    }
    if (playAt === null && (layer.orbit || layer.hold || layer.reverse)) {
      const stop = followLocalGesture(OBR.scene.local, item.id, layer, rawDuration, localStart,
        () => activeLocalVideoIds.has(item.id) && isCurrentSceneEpoch(event.sceneEpoch));
      if (stop) bondSubscriptions.set(item.id, stop);
    }
    if (outside) outsideView.add(item.id,event,layer,{
      role:viewer ? "PLAYER" : "GM", player:viewer ? await OBR.player.getId().catch(() => "") : "",
    });
    if (viewer) {
      const score = directionFor(event.spellId);
      const personal = score?.private || layer.privateTarget ? layer.targetId || event.targetIds?.[0]
        : score?.casterOnly || layer.privateCaster ? event.casterId : "";
      const player = personal ? await OBR.player.getId().catch(() => "") : "";
      guardedVideos.set(item.id, { ids: layerAnchors(event,layer), lifecycleId: isPersistentStart ? lifecycleId : "",
        ...(isPersistentStart && (layer.marshGrip || layer.silkGrip || layer.silkArea || (layer.attachedTo === "zone" &&
          (score?.barrier || score?.rev === "Zones" || score?.rev === "Nature" || layer.drift || (layer.terrainHand && layer.hold))))
          ? { exitZone:event.zoneId } : {}),
        personal, player, epoch: event.sceneEpoch });
    }
    if (layer.effectId?.startsWith("f-rogue-")) {
      const start = performance.now();
      const stop = followPortrait(event, layer, item.zIndex,
        () => playAt === null ? performance.now() - start : (clockNow() ?? playAt) - playAt,
        () => activeLocalVideoIds.has(item.id) && isCurrentSceneEpoch(event.sceneEpoch));
      if (stop) bondSubscriptions.set(item.id, stop);
    }
    if (playAt !== null && event.spellId === "foresight" && layer.targetId && layer.oneShot) {
      const echo = hostAnimation()?.foresightEcho;
      if (echo) void echo(OBR,buildImage,layer.targetId,layer.radius*2,
        () => (clockNow() ?? playAt) - playAt,
        () => activeLocalVideoIds.has(item.id) && isCurrentSceneEpoch(event.sceneEpoch))
        .catch(error => console.warn("[spell] Previsione",error));
    }
    if (layer.wizardPortrait && layer.flight) {
      const start = performance.now();
      void showWizardPortrait(event.casterId, layer.flight,
        () => playAt === null ? performance.now() - start : clockNow() - playAt,
        () => activeLocalVideoIds.has(item.id) && isCurrentSceneEpoch(event.sceneEpoch))
        .catch(error => console.warn("Sosia Illusorio", error));
    }
    // Owlbear has no host clock. Only move its local overlay.
    if (layer.flight && playAt === null) {
      const start = performance.now();
      const advance = async () => {
        if (!activeLocalVideoIds.has(item.id) || !isCurrentSceneEpoch(event.sceneEpoch)) return;
        const age = performance.now() - start;
        const { x, y, rotation } = flightPose(layer.flight, age);
        try {
          await OBR.scene.local.updateItems([item.id], items => {
            if (items[0]) { items[0].position = { x, y }; items[0].rotation = rotation; }
          });
        } catch { return; }
        if (age < layer.flight.ms) requestAnimationFrame(advance);
      };
      requestAnimationFrame(advance);
    }
    if (layer.escape && playAt !== null) {
      const stop = hostAnimation()?.escapeView?.watch(OBR,event,layer,() => deleteLocalItem(item.id,event.sceneEpoch));
      if (stop) bondSubscriptions.set(item.id,stop);
    }
    if (layer.tether && isPersistentStart) {
      bondSubscriptions.set(item.id, followBond(event, layer, item.id, plan, readGeometry, () => activeLocalVideoIds.has(item.id)));
    }
    if (localFade) fadeLocalField(item.id, layer.effect.fadeInMs, event.sceneEpoch);
    // A clip cut short fades at its cut on the host's clock; without one, here.
    if (layer.cut && playAt === null && layer.fadeOutMs && typeof OBR.scene.local.updateItems === "function")
      scheduleIndependent(() => fadeLocalField(item.id, layer.fadeOutMs, event.sceneEpoch, true), Math.max(0, layer.duration - layer.fadeOutMs));
    if (event.mode === "start" && lifecycleId && !isOneShot) {
      const entries = activeLifecycleVisuals.get(lifecycleId) || [];
      const attachmentId = layerAttachmentId(event, layer);
      entries.push({
        itemId: item.id,
        fadeOutMs: isPersistentStart ? layer.fadeOutMs : 0,
        targetId: String(layer.targetId || "").trim(),
        anchor: String(layer.anchor || "").trim(),
        attachmentId,
        ...(isPersistentStart && layer.attachedTo === "zone" && !layer.terrainHand && directionFor(event.spellId)?.party
          ? { zoneId: event.zoneId } : {}),
        ...(isPersistentStart && event.spellId === "produce-flame" ? { hand: event.casterId, held: lifecycleId } : {}),
        ...(isPersistentStart && layer.beacon ? { beacon:layer.beacon, markSpell:event.spellId } : {}),
        ...(isPersistentStart && event.spellId === sickness ? { sickness:true } : {}),
        ...(isPersistentStart && layer.frost ? { frost:layer.frost } : {}),
        ...(isPersistentStart && layer.curtain ? { curtain:layer.curtain } : {}),
        ...(isPersistentStart && layer.wisp ? { wisp:{ ...layer.wisp, owner:event.casterId } } : {}),
        ...(isPersistentStart && event.spellId === "light" ? { lightOwner: event.casterId, lightInstance: lifecycleId } : {}),
        ...(isPersistentStart && event.spellId === "harm" ? { reductionId: layer.targetId } : {}),
        ...(directionFor(event.spellId)?.elemental ? { elemental: true } : {}),
        ...(isPersistentStart ? { loop: true, playAt, effectId: layer.effectId } : {}),
        ...(layer.gesture ? { gesture:layer.gesture } : {}),
        ...(isPersistentStart && event.spellId === "wall-of-force" ? { forceWall:true } : {}),
        ...(isPersistentStart && layer.jet ? { jet:{x:layer.center.x,y:layer.center.y,rotation:layer.rotation} } : {}),
        ...(isPersistentStart && layer.gate ? { gate: { ...layer.gate, casterId:event.casterId,
          instanceId:layer.gate.instanceId || lifecycleId } } : {}),
        ...(layer.orbit ? { orbit:layer.orbit, localStart } : {}),
        ...(isPersistentStart && event.spellId === STARRY ? { star: layer.effectId } : {}),
        ...(privateCharm ? { privateWizardAnchors: [event.casterId, ...event.targetIds] } : {}),
        ...(layer.ember != null ? { ember: layer.ember, turn: layer.rotation || 0, localStart } : {}),
        ...(isPersistentStart && layer.bladeTurn ? { bladeTurn:layer.bladeTurn } : {}),
        ...(isPersistentStart && layer.outro ? { outro: { event, layer } } : {}),
        ...(isPersistentStart && layer.deposit ? { deposit:{ owner:event.casterId,signature:layer.cutCells?.holes.join(",") || "" } } : {}),
        ...(isPersistentStart && layer.held ? { heldId: layer.targetId, held: layer.held } : {}),
        sceneEpoch: event.sceneEpoch,
      });
      activeLifecycleVisuals.set(lifecycleId, entries);
    }
    if (isPersistentStart) {
      // Persistent WebM items stay until the lifecycle end event.
    } else {
      // OBR loops video items. Delete slightly before the catalog duration so
      // event-loop jitter cannot expose the first frames of a second playback.
      // Keep an independent expiry map as a recovery path if the first delete
      // attempt fails or its timer is delayed.
      const effectiveDelay = (playAt !== null && layer.effect?.asset) || layer.reverse ? life : Math.max(0, life - Math.min(
        TRANSIENT_CLEANUP_MARGIN_MS,
        cleanupDelay / 4,
      ));
      transientVisualExpiries.set(item.id, {
        expiresAt: Date.now() + effectiveDelay,
        sceneEpoch: event.sceneEpoch,
      });
      scheduleIndependent(() => deleteLocalItem(item.id), effectiveDelay);
    }
    return true;
  } catch (error) {
    console.warn("[embers-matched] local WebM:", error?.message || error);
    return false;
  }
}

// An Owlbear cue carries no coordinates, spell choice or target. The owner can rebuild
// the private part of a live instance, or close only what was already on this screen.
async function renderPersonalCue(cue, epoch) {
  const lifecycleId = String(cue.lifecycleId || "");
  if (!lifecycleId) return;
  if (cue.gmOnly) {
    if (!["start","end"].includes(cue.mode) || await OBR.player.getRole().catch(()=>"") !== "GM") return;
  } else if (!cue.player || cue.player !== await OBR.player.getId().catch(() => "")) return;
  const end = cue.mode === "end";
  let state;
  if (end) {
    const active = await OBR.scene.local.getItems(item => item.metadata?.[LOCAL_META]?.lifecycleId === lifecycleId);
    const layers = active.map(item => item.metadata[LOCAL_META]).filter(d => d.mode === "start");
    if (!layers.length) return;
    state = { casterId: layers[0].casterId, spellId: layers[0].spellId,
      targetIds: normalizeIdList(layers.map(l => l.targetId)) };
  } else {
    const items = await OBR.scene.items.getItems();
    state = activeMatchedVisualLifecycles(items, {
      isSpellVisual: isMatchedSpellVisualSpell, isFeatureVisual: isMatchedClassFeatureVisual,
      zoneMetaKey: SPELL_STATIC_ZONE_META_KEY,
    }).find(entry => entry.lifecycleId === lifecycleId);
  }
  if (!state || !isCurrentSceneEpoch(epoch)) return;
  const spellId = state.featureId || state.spellId;
  if (spellId === "message" && cue.mode === "secondary") state.facts = { ...state.facts, reply:true };
  const score = directionFor(spellId);
  if (cue.gmOnly && !score?.outside) return;
  if (!score?.casterOnly && !score?.private && !score?.phases.some(p => p.casterOnly || p.privateTarget || p.anchor === "double")) return;
  const { event } = await buildSceneVisualEvent({ ...state, spellId, mode: end ? "end" : "start",
    resolvedEventId: "personal:" + lifecycleId + ":" + cue.mode, resolvedLifecycleId: lifecycleId, originEpoch: epoch });
  if (!event) return;
  if (cue.gmOnly && Number.isFinite(cue.startAt)) event.startAt=cue.startAt;
  if (!score.private && !score.casterOnly) event.layers = event.layers.filter(l => l.privateCaster || l.privateTarget);
  if (end || event.layers.length) return renderEvent(event);
}

async function closeRage(event, layers) {
  const loop = activeLifecycleVisuals.get(event.lifecycleId)?.find(entry => entry.loop && entry.effectId === "f-raging-A");
  if (!loop || !layers.length || event.partial || fadingOutLocalIds.has(loop.itemId)) return [];
  const exit = rageClosing(hostAnimation()?.clipSeconds?.(loop.itemId), clockNow(), loop.playAt);
  const film = layers.find(layer => layer.effectId === exit?.clip);
  if (!film) return [];
  if (!exit.timing) {
    await deleteLocalItem(loop.itemId, event.sceneEpoch);
    return [film];
  }
  // Only modify the local visual. Nothing is written to the character or the campaign.
  let applied = false;
  try {
    await OBR.scene.local.updateItems([loop.itemId], ([item]) => {
      const timing = item?.metadata?.[ANIMATION_META_KEY];
      if (!timing?.loop || timing.startAt !== loop.playAt || !endedLifecycles.has(event.lifecycleId)) return;
      Object.assign(timing, exit.timing);
      applied = true;
    });
  } catch { return []; }
  if (!applied || !isCurrentSceneEpoch(event.sceneEpoch)) return [];
  fadingOutLocalIds.add(loop.itemId);
  scheduleIndependent(() => deleteLocalItem(loop.itemId, event.sceneEpoch), exit.timing.wipe.duration);
  return [{ ...film, additive: true }];
}

// The ice mantle has two short openings (12 and 21 frames) followed by
// two loops. Prepare all four together on the host clock. A later cone
// and a restored pair of loops have no opening on the caster.
function opensIceMantle(event) {
  return event.spellId === "xanathar-investitura-del-ghiaccio" && event.mode === "start" &&
    event.layers?.some(layer => !layer.persistent && layer.attachedTo === "caster");
}

// The terrain and the binding open together. Prepare the heavy briar
// loop too, without adding any delay to a restored area or its removal.
function prepareTogether(event) {
  // A later swing is a new short sequence. The idle weapon can already be
  // on the board, but the clips for a hit or miss may still be cold.
  if (event.mode === "start" && event.spellId === "spiritual-weapon") {
    return event.layers?.some(layer => !layer.persistent && /^v-spirit-spirit-(cut|hit|miss)-A$/.test(layer.effectId));
  }
  return opensIceMantle(event) || (event.mode === "start" && event.spellId === "entangle"
    && event.layers?.some(layer => layer.effectId === "u-sprout-R"));
}

async function renderEvent(event) {
  if (pausedPiece(event?.spellId)) return false;
  if (!event || event.type !== EMBERS_MATCHED_VISUAL_EVENT_TYPE) return false;
  if (event.sceneEpoch != null && !isCurrentSceneEpoch(event.sceneEpoch)) return false;
  if (!markEvent(event.eventId)) return false;
  const lifecycleId = String(event.lifecycleId || "").trim();
  if ((hasIndividualFlashes(event) || (independentRays(event) && event.targetIds?.length > 1))
      && await OBR.player.getRole().catch(() => "") !== "GM") {
    const items = await OBR.scene.items.getItems(visualAnchors(event)).catch(() => []);
    event = hasIndividualFlashes(event) ? visibleFlashes(event, items) : publicRays(event, items);
    if (!event || !isCurrentSceneEpoch(event.sceneEpoch)) return false;
  }
  let layers = await visiblePartyLayers(event, Array.isArray(event.layers) ? event.layers : []);
  // A reconnect can land on an already concealed root, before this client
  // has observed any change. Only restore the still-active loops on reveal.
  if (!layers.length && lifecycleId && (directionFor(event.spellId)?.marsh || directionFor(event.spellId)?.silk || isRevZone(event.spellId) || event.spellId==="spiritual-weapon")
      && event.mode === "start" && event.layers?.some(layer => layer.persistent)) {
    if (obscuredLifecycles.size >= MAX_RENDERED_EVENTS) obscuredLifecycles.delete(obscuredLifecycles.keys().next().value);
    obscuredLifecycles.set(lifecycleId, visualAnchors(event));
  }
  const lens = layers.find(layer => layer.blur);
  if (event.mode === "end") portraitViews.delete(lifecycleId);
  else if (lens && lifecycleId && await OBR.player.getRole().catch(() => "") !== "GM") {
    const [player, items] = await Promise.all([OBR.player.getId().catch(() => ""), OBR.scene.items.getItems().catch(() => [])]);
    if (event.sceneEpoch != null && !isCurrentSceneEpoch(event.sceneEpoch)) return false;
    const view = { player, casterId:event.casterId, cell:lens.cell };
    const exempt = seesThrough(items, view);
    portraitViews.set(lifecycleId, { ...view, exempt });
    if (exempt) layers = layers.filter(layer => !layer.blur);
  }
  if ((event.spellId === wizard.gaze || event.spellId === countercharm) && event.mode === "start" && layers.some(layer => !layer.persistent)) {
    // A new cast after a long rest may use the same pair of tokens.
    unlockRestoredLifecycle(lifecycleId);
  }
  // A host without local image substitution retains its single native weapon.
  if (!hostAnimation()) layers = layers.filter(l => l.pose !== "replace");
  if (event.spellId === "xanathar-nemici-in-abbondanza" && layers.some(l => l.localOthers)) {
    const people = await OBR.scene.items.getItems(t => t.type === "IMAGE" && t.layer === "CHARACTER"
      && !t.attachedTo && t.visible !== false && !event.targetIds.includes(t.id)).catch(() => []);
    const others = people.map(t => itemGeometry(t, null, event.dpi)).filter(Boolean);
    layers = layers.flatMap(l => l.localOthers ? others.map(t => ({
      ...l, center: t.center, radius: t.diameter / 2, targetId: t.id,
    })) : [l]);
  }
  if (event.sceneEpoch != null && !isCurrentSceneEpoch(event.sceneEpoch)) return false;
  if (event.mode === "end") {
    if (!event.partial) obscuredLifecycles.delete(lifecycleId);
    const locallyOwned = !!(lifecycleId && (
      activeLifecycleVisuals.has(lifecycleId) || startedLifecycles.has(lifecycleId)
    ));
    if (!locallyOwned && !await hasValidSceneAnchors(event)) {
      return false;
    }
    if (lifecycleId) {
      if (event.partial === true) {
        markEndedLifecycleTargets(lifecycleId, event.targetIds);
      } else {
        endedLifecycles.add(lifecycleId);
        endedLifecycleTargets.delete(lifecycleId);
      }
    }
    // A partial end may arrive while another beneficiary still awaits its loop.
    // renderLayer checks ended targets individually before and after addItems.
    if (!event.partial || !event.targetIds?.length) clearLifecycleTimers(lifecycleId);
    if (event.spellId === "barbaro-ira") layers = await closeRage(event, layers);
    if (directionFor(event.spellId)?.requiresLoop) {
      // Disappearing midway through the entry or changing patrons cannot create a new gesture.
      const live = activeLifecycleVisuals.get(lifecycleId) || [];
      layers = layers.filter(l => live.some(entry => entry.loop && (!l.targetId || entry.targetId === l.targetId)
        && entry.effectId === l.effectId.replace(/-(fine|consumo)-/, "-ciclo-")));
    }
    // A fire goes out where this window shows it burning, and nowhere else: not for a save that was passed, nor for a flame
    // already thrown.
    if (burnsOut(event.spellId)) {
      const burning = (activeLifecycleVisuals.get(lifecycleId) || []).filter((entry) => entry.loop && !entry.leaving);
      if (event.spellId === meteors) layers = meteorEnd(layers,burning,event.startAt ?? clockNow() ?? Date.now(),event.meteorThrown);
      else layers = layers.filter((layer) => burning.some((entry) => (layer.ember == null || entry.ember === layer.ember)
        && (layer.targetId ? entry.targetId === layer.targetId : entry.anchor === layer.anchor)));
    }
    const clear = (defaultFadeMs = 0) => {
      // An Undo can restore the book before the end clip's crossfade timer fires.
      if ((event.spellId === wizard.mind || directionFor(event.spellId)?.endsUnder)
        && !event.partial && !endedLifecycles.has(lifecycleId)) return;
      return clearLifecycleVisuals(
        lifecycleId,
        event.targetIds,
        event.partial === true,
        event.casterId,
        event.sceneEpoch,
        null,
        defaultFadeMs,
      );
    };
    if (layers.length > 0) {
      // Keep the outgoing loop and the catalog outro on screen together for
      // the crossfade window. Terminal cleanup is deliberately NOT registered
      // in the lifecycle timer bucket: a later end event for the same lifecycle
      // must not cancel this already-playing outro.
      // On the host's clock a single loop fades under its end clip from the first frame: held longer, the two add up.
      const score = directionFor(event.spellId);
      const now = clockNow();
      if (layers.some(layer => layer.barrierBreak)) {
        // Contact at F7. The shell or wall vanishes at F8, unless Undo restored it.
        const start = now !== null && event.startAt ? event.startAt - now : 0;
        scheduleIndependent(() => endedLifecycles.has(lifecycleId) &&
          clearLifecycleVisuals(lifecycleId, event.targetIds, false, event.casterId, event.sceneEpoch, 0), Math.max(0, start + barrierCutMs));
      } else if ((score?.single || score?.endsUnder) && now !== null) scheduleIndependent(() => clear(0), event.startAt ? Math.max(0, event.startAt - now) : 0);
      else scheduleIndependent(() => clear(0), OUTRO_CROSSFADE_MS);
    } else {
      // Persistent visuals without an explicit end/outro clip fade out smoothly
      // instead of disappearing abruptly (while respecting any per-clip fadeOutMs).
      await clear(DEFAULT_END_FADE_MS);
    }
  } else {
    if (directionFor(event.spellId)?.rev==="Nature") {
      // Separate public and private deliveries of the same briar field
      // may share the lifecycle but must never suppress one another.
      const live=activeLifecycleVisuals.get(lifecycleId);
      if (live) layers=layers.filter(l=>!l.persistent || !live.some(e=>e.loop && !e.leaving && e.effectId===l.effectId));
    }
    if ((event.spellId === wizard.ward || directionFor(event.spellId)?.marsh || directionFor(event.spellId)?.silk || isRevZone(event.spellId)) && layers.some(layer => layer.persistent)) {
      // Rehydration may have already drawn the sigil by the time the opening arrives.
      if (activeLifecycleVisuals.get(lifecycleId)?.some(entry => entry.loop))
        layers = layers.filter(layer => !layer.persistent);
    }
    if (
      event.spellId === "gust-of-wind" && layers.some(layer=>layer.jet)
      && lifecycleId
      && layers.length > 0
    ) {
      if (startedLifecycles.has(lifecycleId)) return false;
      startedLifecycles.add(lifecycleId);
    }
  }
  if (directionFor(event.spellId)?.single) {
    // Another use may still hold the creature: its loop gives way to the new strike, and comes back if that one ends first.
    if (event.mode === "end") scheduleRehydration(OUTRO_CROSSFADE_MS);
    else if (layers.some((layer) => !layer.persistent)) {
      const strike = layers.find((layer) => layer.effect?.accentMs && layer.delay > 0);
      const now = clockNow();
      const lead = now !== null && event.startAt ? Math.max(0, event.startAt - now) : 0;
      scheduleIndependent(() => yieldSingleLoops(event), lead + (strike?.delay || 0));
    }
  }
  // hushes: the loop of another feature of the same character leaves under this clip, and starts again at a frame of it.
  const hushes = event.mode === "start" && layers.length ? directionFor(event.spellId)?.hushes || layers.find((layer) => layer.hush)?.hush : null;
  if (hushes) {
    const now = clockNow();
    const lead = now !== null && event.startAt ? Math.max(0, event.startAt - now) : 0;
    scheduleIndependent(() => hushLoops(hushes.id, event), lead);
    scheduleIndependent(() => scheduleRehydration(0), lead + hushes.until * 1000 / 30);
  }
  const posed = layers.filter((layer) => layer.asLoop);
  if (posed.length) await poseAsLoops(event, posed);
  // Only after this observer's permission and phase checks. Do not copy tracks
  // from a packet. No local geometry or poses go back onto the wire.
  let tracks;
  const direct = hostAnimation()?.portraitMotion;
  if (direct && layers.length) {
    const subjects = visualAnchors({ ...event, layers });
    if (subjects.length) {
      const items = await OBR.scene.items.getItems(subjects).catch(() => []);
      if (event.sceneEpoch != null && !isCurrentSceneEpoch(event.sceneEpoch)) return false;
      const geometry = items.filter(item => item.type === "IMAGE" && item.layer === "CHARACTER")
        .map(item => itemGeometry(item, null, event.dpi)).filter(Boolean);
      tracks = direct(event, layers, geometry);
    }
  }
  for (const layer of layers) {
    if (event.mode === "start" && layer.over?.lifecycleId) replaceLoop(event, layer);
    if (event.mode === "start" && layer.slide) void slideToken(event, layer);
    if (event.mode === "start" && layer.release != null) releaseEmber(event, layer);
    if (event.mode === "start" && layer.spend?.of) {
      const now = clockNow(), at = now === null ? Date.now() : event.startAt ?? now;
      const star = departingStar(layer, activeLifecycleVisuals.get(layer.spend.of), at);
      if (star) {
        layer.source = star.source;
        scheduleIndependent(() => leave(star.entry, 0), now === null ? 0 : Math.max(0, at-now));
      }
    }
    // AN-1: on the host's clock each layer plays at startAt + its delay in every window, its item made a little ahead;
    // without it (Owlbear), after its delay from now.
    const { wait, playAt } = layerSchedule({ startAt: event.startAt, delay: layer.delay, now: clockNow() });
    if (playAt !== null && prepareTogether(event)) {
      const open = () => renderLayer(event, layer, playAt, tracks);
      if (layer.oneShot === true) scheduleIndependent(open, 0);
      else schedule(open, 0, lifecycleId);
    } else if (event.mode === "end" || layer.oneShot === true) {
      // One-shot sequences must survive a later lifecycle-end signal. Their
      // item cleanup is owned by the per-layer duration timer below.
      scheduleIndependent(() => renderLayer(event, layer, playAt, tracks), wait);
    } else if (playAt !== null && event.mode === "start" && layer.persistent && layer.attachedTo === "zone" && shownByAnimation(event.spellId)) {
      // Contract 1.56 of the VTT: a zone seen by its animation is black there until its loop is drawn, so the loop's item
      // is made at the cast (the host draws it when it plays) and the clips before it are not covered.
      schedule(() => renderLayer(event, layer, playAt, tracks), 0, lifecycleId);
    } else {
      schedule(() => renderLayer(event, layer, playAt, tracks), wait, lifecycleId);
    }
  }
  return layers.length > 0 || event.mode === "end";
}

// asLoop: the blow falls on the loop this window shows on the creature, with its pose, wherever the attacker stands by now.
async function poseAsLoops(event, layers) {
  const loops = await OBR.scene.local.getItems((item) => {
    const data = item?.metadata?.[LOCAL_META];
    return data?.spellId === event.spellId && data.casterId === event.casterId && data.mode === "start";
  }).catch(() => []);
  for (const layer of layers) {
    const loop = loops.find((item) => item.metadata[LOCAL_META].targetId === layer.targetId && item.metadata[LOCAL_META].effectId.startsWith(layer.asLoop));
    if (loop) Object.assign(layer, { rotation: Number(loop.rotation) || 0, mirror: Number(loop.scale?.x) < 0 });
  }
}

// slide: the token goes with the clip, drawn by this window; the command that moves it in the scene lands meanwhile, under
// it. Owlbear shows an interaction to the whole room, so there only the window of whoever asked draws it (carrier).
const SLIDE_HOLD_MS = 1500;
const FOLLOWS = "POSITION";
const carriedWith = (items, id) => items.filter((item) => item.attachedTo === id && !item.disableAttachmentBehavior?.includes(FOLLOWS));
async function slideToken(event, layer) {
  const { id, at: origin, by, from, to } = layer.slide;
  if (typeof OBR.interaction?.startItemInteraction !== "function") return;
  if (clockNow() === null && (!event.carrier || event.carrier !== await OBR.player.getId().catch(() => ""))) return;
  // From when the clip plays, not from when its item is made ahead of it.
  const now = clockNow(), { wait, playAt } = layerSchedule({ startAt: event.startAt, delay: layer.delay, now });
  const begin = Math.max(0, (playAt === null ? wait : playAt - now) + from);
  scheduleIndependent(async () => {
    const begun = Date.now();
    let stop = () => {}, starts = new Map(), clips = [];
    // In the draft's own position: the map leaves at 0,0 an item whose position is an object made by another window (this one).
    const at = (drafts, t) => { for (const draft of drafts) { const start = starts.get(draft.id); if (start) Object.assign(draft.position, { x: start.x + by.x * t, y: start.y + by.y * t }); } };
    const finish = async () => {
      stop();
      // The clips follow their token by themselves again, from where it is.
      if (clips.length) await OBR.scene.local.updateItems(clips, (drafts) => { for (const draft of drafts) draft.disableAttachmentBehavior = draft.disableAttachmentBehavior?.filter((behavior) => behavior !== FOLLOWS); }).catch(() => {});
    };
    try {
      const local = carriedWith(await OBR.scene.local.getItems(), id);
      const all = await OBR.scene.items.getItems();
      const token = all.find((item) => item.id === id);
      if (!token) return;
      // A window that comes late finds the scene's token there already: carried from there, it would go the way twice.
      const far = (x, y) => Math.hypot(token.position.x - x, token.position.y - y);
      if (far(origin.x + by.x, origin.y + by.y) < far(origin.x, origin.y)) return;
      const items = [token, ...carriedWith(all, id)];
      starts = new Map([...items, ...local].map((item) => [item.id, { ...item.position }]));
      clips = local.map((item) => item.id);
      // Moved here one by one, not again when the scene's token moves.
      if (clips.length) await OBR.scene.local.updateItems(clips, (drafts) => { for (const draft of drafts) draft.disableAttachmentBehavior = [...(draft.disableAttachmentBehavior || []), FOLLOWS]; });
      const [update, end] = await OBR.interaction.startItemInteraction(items);
      stop = end;
      const step = async () => {
        if (event.sceneEpoch != null && !isCurrentSceneEpoch(event.sceneEpoch)) return finish();
        const elapsed = Date.now() - begun, t = Math.min(1, elapsed / (to - from)), eased = t * t * (3 - 2 * t);
        update((drafts) => at(drafts, eased));
        if (clips.length) await OBR.scene.local.updateItems(clips, (drafts) => at(drafts, eased));
        if (t < 1) return void scheduleIndependent(step, 1000 / 30);
        const [now] = await OBR.scene.items.getItems([id]).catch(() => []);
        if (!now || now.position.x !== token.position.x || now.position.y !== token.position.y || elapsed > to - from + SLIDE_HOLD_MS) return finish();
        scheduleIndependent(step, 50);
      };
      await step();
    } catch (error) {
      console.warn("[embers-matched] slide:", error?.message || error);
      void finish();
    }
  }, begin);
}

// La traiettoria va preparata alla stessa ora in cui la brace lascia il ciclo.
function releaseEmber(event, layer) {
  const now = clockNow(), at = event.startAt ?? now ?? Date.now();
  const nearest = nearestMeteor(activeLifecycleVisuals.get(layer.of) || [],layer,at);
  if (!nearest) return;
  launchMeteor(layer,nearest,at);
  nearest.departing = true;
  scheduleIndependent(() => leave(nearest,100),now === null ? 0 : Math.max(0,at-now));
}

// A loop that goes by itself: it fades, then its item is removed. A zone's fire has a last clip of its own, which starts
// where the loop stands now and under which it fades.
function leave(entry, fadeMs = entry.fadeOutMs || 200) {
  if (entry.leaving) return;
  entry.leaving = true;
  const go = () => {
    if (fadeMs > 0 && typeof OBR.scene.local?.updateItems === "function" && activeLocalVideoIds.has(entry.itemId)) {
      fadeLocalField(entry.itemId, fadeMs, entry.sceneEpoch, true);
      scheduleIndependent(() => deleteLocalItem(entry.itemId, entry.sceneEpoch), fadeMs);
    } else {
      void deleteLocalItem(entry.itemId, entry.sceneEpoch);
    }
  };
  if (!entry.outro) return go();
  const now = clockNow(), lead = now === null ? 0 : PREPARE_MS;
  void playOutro(entry, now === null ? null : now + lead);
  scheduleIndependent(go, lead);
}

async function playOutro({ itemId, outro: { event, layer }, sceneEpoch }, playAt) {
  const [loop] = await OBR.scene.local.getItems([itemId]).catch(() => []);
  if (sceneEpoch != null && !isCurrentSceneEpoch(sceneEpoch)) return;
  // A held hand includes its board piece among the targets for geometry.
  // Only release the pose that this player saw. Drop that single anchor if
  // deleted, never if hidden. renderLayer still checks every other actor.
  const silk = layer.silkArea || layer.silkGrip;
  const exitZone = silk ? event.zoneId : guardedVideos.get(itemId)?.exitZone;
  if (exitZone && exitZone === event.zoneId && (silk || event.targetIds?.includes(exitZone))) {
    const present = await OBR.scene.items.getItems([exitZone]).catch(() => null);
    if (present?.length === 0)
      event = { ...event, zoneId:"", targetIds:(event.targetIds || []).filter(id => id !== exitZone) };
  }
  const { outro, offsetMs, fadeOutMs, struck, ...pose } = layer;
  await renderLayer({ ...event, mode: "end" }, { ...pose, ...outro, persistent: false, attachedTo: layer.silkGrip ? "target" : "", delay: 0,
    center: loop?.position || layer.center, rotation: Number(loop?.rotation ?? layer.rotation) || 0 }, playAt);
}

// over: the clip takes the place of its creature's loop in another lifecycle, which fades under its first frames for good.
function replaceLoop(event, layer) {
  const { lifecycleId, fadeMs } = layer.over;
  const on = layer.targetId || event.casterId;
  markEndedLifecycleTargets(lifecycleId, [on]);
  const now = clockNow();
  const lead = now !== null && event.startAt ? Math.max(0, event.startAt - now) : 0;
  scheduleIndependent(() => clearLifecycleVisuals(lifecycleId, [on], true, event.casterId, event.sceneEpoch, fadeMs), lead + (layer.delay || 0));
}

async function yieldSingleLoops(event) {
  const targets = new Set(normalizeIdList(event.targetIds));
  const others = new Set((await OBR.scene.local.getItems((item) => {
    const data = item?.metadata?.[LOCAL_META];
    return data?.spellId === event.spellId && data.mode === "start" && data.lifecycleId !== event.lifecycleId && targets.has(data.targetId);
  }).catch(() => [])).map((item) => item.metadata[LOCAL_META].lifecycleId));
  for (const lifecycleId of others) await clearLifecycleVisuals(lifecycleId, [...targets], true, "", event.sceneEpoch);
}

async function hushLoops(featureId, event) {
  const loops = await OBR.scene.local.getItems((item) => {
    const data = item?.metadata?.[LOCAL_META];
    return data?.spellId === featureId && data.mode === "start" && data.casterId === event.casterId;
  }).catch(() => []);
  for (const lifecycleId of new Set(loops.map((item) => item.metadata[LOCAL_META].lifecycleId)))
    await clearLifecycleVisuals(lifecycleId, [event.casterId], true, event.casterId, event.sceneEpoch, HUSH_FADE_MS);
}

function endThrownBlades(state) {
  const turn=bladeTurnKey(state);
  for (const [id,entries] of activeLifecycleVisuals)
    if (entries.some(e=>e.bladeTurn && turn!==e.bladeTurn))
      void clearLifecycleVisuals(id,[],false,"",currentSceneEpoch());
}

async function clearLifecycleVisuals(
  lifecycleId,
  targetIds = [],
  partial = false,
  casterId = "",
  sceneEpoch = null,
  fadeMs = null,
  defaultFadeMs = 0,
) {
  const normalizedLifecycleId = String(lifecycleId || "").trim();
  if (!normalizedLifecycleId) return;
  if (sceneEpoch != null && !isCurrentSceneEpoch(sceneEpoch)) {
    if (!partial) {
      activeLifecycleVisuals.delete(normalizedLifecycleId);
      startedLifecycles.delete(normalizedLifecycleId);
      endedLifecycles.delete(normalizedLifecycleId);
      endedLifecycleTargets.delete(normalizedLifecycleId);
    }
    return;
  }
  const targetFilter = new Set(normalizeIdList(targetIds));
  const entries = activeLifecycleVisuals.get(normalizedLifecycleId) || [];
  const keep = [];
  const remove = [];
  const gone = new Set();
  for (const entry of entries) {
    const targetId = String(entry?.targetId || "").trim();
    const attachmentId = String(entry?.attachmentId || "").trim();
    const targetedRemoval = !partial
      || !targetFilter.size
      || (targetId && targetFilter.has(targetId))
      || (attachmentId && targetFilter.has(attachmentId))
      || (!targetId
        && String(entry?.anchor || "") === "caster"
        && targetFilter.has(String(casterId || "").trim()));
    if (!targetedRemoval) keep.push(entry);
    else if (entry.leaving || entry.outro) {
      // Already on its way out, or with a last clip to play first.
      gone.add(entry.itemId);
      leave(entry);
    } else remove.push(entry.itemId);
  }
  if (keep.length) activeLifecycleVisuals.set(normalizedLifecycleId, keep);
  else activeLifecycleVisuals.delete(normalizedLifecycleId);
  if (!partial) startedLifecycles.delete(normalizedLifecycleId);
  const localItems = await OBR.scene.local.getItems((item) => {
    return matchesLifecycleStartItem(
      item,
      normalizedLifecycleId,
      targetFilter,
      partial,
      casterId,
    );
  }).catch(() => []);
  if (sceneEpoch != null && !isCurrentSceneEpoch(sceneEpoch)) return;
  for (const item of localItems) {
    const itemId = String(item?.id || "").trim();
    if (itemId && !gone.has(itemId)) remove.push(itemId);
  }
  const uniqueRemoveIds = [...new Set(remove)];
  const canFade = typeof OBR.scene.local?.updateItems === "function";
  if (uniqueRemoveIds.length) {
    await Promise.all(uniqueRemoveIds.map(async itemId => {
      const entryFade = entries.find(entry => entry.itemId === itemId)?.fadeOutMs;
      const fade = fadeMs ?? (entryFade > 0 ? entryFade : defaultFadeMs);
      if (fade > 0 && canFade && activeLocalVideoIds.has(itemId)) {
        if (!fadingOutLocalIds.has(itemId)) {
          fadeLocalField(itemId, fade, sceneEpoch, true);
          scheduleIndependent(() => deleteLocalItem(itemId, sceneEpoch), fade);
        }
      } else await deleteLocalItem(itemId, sceneEpoch);
    }));
  }
}

function matchesLifecycleAnyItem(
  item,
  lifecycleId,
  targetFilter,
  partial,
  casterId,
) {
  const metadata = item?.metadata?.[LOCAL_META];
  if (String(metadata?.lifecycleId || "").trim() !== lifecycleId) return false;
  if (!partial || !targetFilter.size) return true;
  const targetId = String(metadata?.targetId || "").trim();
  const attachmentId = String(metadata?.attachmentId || "").trim();
  return targetFilter.has(targetId) || targetFilter.has(attachmentId)
    || (!targetId && metadata?.anchor === "caster"
      && targetFilter.has(String(metadata?.casterId || casterId || "").trim()));
}

async function clearLifecycleVisualsSilent(
  lifecycleId,
  targetIds = [],
  partial = false,
  casterId = "",
  sceneEpoch = null,
) {
  const normalizedLifecycleId = String(lifecycleId || "").trim();
  if (!normalizedLifecycleId) return;
  if (!partial || !targetIds?.length) clearLifecycleTimers(normalizedLifecycleId);
  if (sceneEpoch != null && !isCurrentSceneEpoch(sceneEpoch)) {
    if (!partial) {
      activeLifecycleVisuals.delete(normalizedLifecycleId);
      startedLifecycles.delete(normalizedLifecycleId);
    }
    return;
  }
  const targetFilter = new Set(normalizeIdList(targetIds));
  const entries = activeLifecycleVisuals.get(normalizedLifecycleId) || [];
  const keep = [];
  const remove = [];
  const loopIds = new Set();
  for (const entry of entries) {
    const targetId = String(entry?.targetId || "").trim();
    const attachmentId = String(entry?.attachmentId || "").trim();
    const targetedRemoval = !partial
      || !targetFilter.size
      || (targetId && targetFilter.has(targetId))
      || (attachmentId && targetFilter.has(attachmentId))
      || (!targetId
        && String(entry?.anchor || "") === "caster"
        && targetFilter.has(String(casterId || "").trim()));
    if (!targetedRemoval) keep.push(entry);
    else {
      remove.push(entry.itemId);
      if (entry.loop) loopIds.add(entry.itemId);
    }
  }
  if (keep.length) activeLifecycleVisuals.set(normalizedLifecycleId, keep);
  else activeLifecycleVisuals.delete(normalizedLifecycleId);
  if (!partial) startedLifecycles.delete(normalizedLifecycleId);
  const localItems = await OBR.scene.local.getItems((item) => (
    matchesLifecycleAnyItem(item, normalizedLifecycleId, targetFilter, partial, casterId)
  )).catch(() => []);
  if (sceneEpoch != null && !isCurrentSceneEpoch(sceneEpoch)) return;
  for (const item of localItems) {
    const itemId = String(item?.id || "").trim();
    if (itemId) remove.push(itemId);
  }
  const uniqueRemoveIds = [...new Set(remove)];
  const canFade = typeof OBR.scene.local?.updateItems === "function";
  if (uniqueRemoveIds.length) {
    await Promise.all(uniqueRemoveIds.map(async (itemId) => {
      if (canFade && loopIds.has(itemId) && activeLocalVideoIds.has(itemId)) {
        fadeLocalField(itemId, UNDO_FADE_MS, sceneEpoch, true);
        scheduleIndependent(() => deleteLocalItem(itemId, sceneEpoch), UNDO_FADE_MS);
      } else {
        await deleteLocalItem(itemId, sceneEpoch);
      }
    }));
  }
}

function unlockRestoredLifecycle(lifecycleId, targetIds = [], partial = false) {
  const normalizedLifecycleId = String(lifecycleId || "").trim();
  if (!normalizedLifecycleId) return;
  const targets = normalizeIdList(targetIds);
  if (!partial || !targets.length) {
    endedLifecycles.delete(normalizedLifecycleId);
    endedLifecycleTargets.delete(normalizedLifecycleId);
  } else {
    endedLifecycles.delete(normalizedLifecycleId);
    const ended = endedLifecycleTargets.get(normalizedLifecycleId);
    if (ended) {
      for (const id of targets) ended.delete(id);
      if (!ended.size) endedLifecycleTargets.delete(normalizedLifecycleId);
    }
  }
  startedLifecycles.delete(normalizedLifecycleId);
  const rehydratePrefix = `embers-matched:rehydrate:${normalizedLifecycleId}:`;
  const endPrefix = `embers-matched:${normalizedLifecycleId}:end`;
  for (const key of [...renderedEvents]) {
    if (key.startsWith(rehydratePrefix) || key.startsWith(endPrefix)) renderedEvents.delete(key);
  }
}

async function applyUndoVisualReconciliation(event) {
  if (!event || event.type !== EMBERS_MATCHED_VISUAL_UNDO_EVENT_TYPE) return false;
  if (event.player && event.player !== await OBR.player.getId().catch(() => "")) return false;
  if (event.sceneEpoch != null && !isCurrentSceneEpoch(event.sceneEpoch)) return false;
  if (!markEvent(event.eventId)) return false;
  const removed = Array.isArray(event.removed) ? event.removed : [];
  const restored = Array.isArray(event.restored) ? event.restored : [];
  for (const entry of removed) {
    const lifecycleId = String(entry?.lifecycleId || "").trim();
    if (!lifecycleId) continue;
    if (entry.partial === true && entry.targetIds?.length) {
      markEndedLifecycleTargets(lifecycleId, entry.targetIds);
    } else {
      endedLifecycles.add(lifecycleId);
      endedLifecycleTargets.delete(lifecycleId);
    }
    await clearLifecycleVisualsSilent(
      lifecycleId,
      entry.targetIds,
      entry.partial === true,
      entry.casterId || "",
      event.sceneEpoch,
    );
  }
  for (const entry of restored) {
    const id = String(entry?.lifecycleId || "").trim();
    if (id) {
      // A still-playing outro must neither cover the restored loop nor count as its presence.
      const outros = await OBR.scene.local.getItems(item => {
        const data = item.metadata?.[LOCAL_META];
        return data?.lifecycleId === id && data.mode === "end";
      }).catch(() => []);
      for (const item of outros) await deleteLocalItem(item.id, event.sceneEpoch);
      unlockRestoredLifecycle(id, entry.targetIds, entry.partial === true);
      pendingUndoRehydrations.set(id, Date.now() + PENDING_UNDO_REHYDRATION_TTL_MS);
      // If Undo happened while the previous loop was still fading out, drop the dying item
      // immediately so the restored loop rehydrates cleanly without overlap.
      if (fadingOutLocalIds.size > 0) {
        const dying = await OBR.scene.local.getItems((item) => (
          fadingOutLocalIds.has(item?.id)
          && String(item?.metadata?.[LOCAL_META]?.lifecycleId || "").trim() === id
        )).catch(() => []);
        for (const item of dying) await deleteLocalItem(item.id, event.sceneEpoch);
      }
    }
  }
  if (event.rehydrate || restored.length || removed.length) {
    undoRehydrationSeq += 1;
    scheduleRehydration(0);
    // Remote clients (table/players) can receive the undo broadcast slightly before the scene
    // item diff lands: keep a short follow-up pass (idempotent for loops already on screen).
    if (restored.length) {
      scheduleIndependent(() => {
        if (pendingUndoRehydrations.size > 0) scheduleRehydration(0);
      }, 250);
    }
  }
  return true;
}

function normalizeIdList(values) {
  return Array.from(new Set(
    (Array.isArray(values) ? values : [])
      .map((value) => String(value || "").trim())
      .filter(Boolean),
  ));
}

function itemGeometry(item, bounds, sceneDpi) {
  return embersItemGeometry(item, bounds, sceneDpi);
}

async function readGeometry(ids, sceneDpi) {
  const normalizedIds = normalizeIdList(ids);
  if (!normalizedIds.length) return [];
  const items = await OBR.scene.items.getItems(normalizedIds).catch(() => []);
  const byId = new Map(items.map((item) => [item.id, item]));
  const entries = [];
  for (const id of normalizedIds) {
    const item = byId.get(id);
    if (!item) continue;
    const bounds = await OBR.scene.items.getItemBounds?.([id]).catch(() => null);
    const geometry = itemGeometry(item, bounds, sceneDpi);
    if (geometry) entries.push(geometry);
  }
  return entries;
}

function createEventId(spellId, eventId) {
  const normalized = String(eventId || "").trim();
  if (normalized) return normalized;
  return `embers-${String(spellId || "effect").trim()}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// The console decides who was struck. Use the same clip plans for timing even when a window
// cannot load the movie. Unmatched spells and layers without a target still give feedback.
export async function emitMatchedSpellVisual({ impactIds, ...options } = {}) {
  if (!Array.isArray(impactIds) || !hostAnimation()) return emitSpell(options);
  const epoch = options.sceneEpoch ?? currentSceneEpoch();
  const timings = [];
  try {
    return await emitSpell({ ...options, timings });
  } finally {
    announceImpacts(impactIds, epoch, timings);
  }
}

async function emitSpell({
  stepStartAt,
  facts,
  timings,
  spellId = "",
  casterId = "",
  targetIds = [],
  zoneId = "",
  placementChoice = "",
  preview = null,
  eventId = "",
  lifecycleId = "",
  mode = "start",
  partial = false,
  sceneEpoch = null,
  // false: only the one-shot layers (a cantrip that missed leaves no pill for its loop to last with).
  persistent = true,
} = {}) {
  const normalizedSpellId = String(spellId || "").trim();
  if (!isMatchedSpellVisualSpell(normalizedSpellId)) {
    return { sent: false, reason: "not-matched" };
  }
  if (normalizedSpellId === "fireball") {
    return { sent: false, reason: "fireball-owned-by-dedicated-renderer" };
  }
  return emitVisual({
    spellId: normalizedSpellId, timings, facts, stepStartAt,
    casterId,
    targetIds,
    zoneId,
    placementChoice,
    preview,
    eventId,
    lifecycleId,
    mode,
    partial,
    sceneEpoch,
    persistent,
  });
}

export async function emitMatchedSpellVisualEnd({
  spellId = "",
  facts,
  preview,
  casterId = "",
  targetIds = [],
  placementChoice = "",
  eventId = "",
  lifecycleId = "",
  partial = false,
  sceneEpoch = null,
} = {}) {
  return emitMatchedSpellVisual({
    spellId,
    facts,
    preview,
    casterId,
    targetIds,
    ...(placementChoice ? { placementChoice } : {}),
    eventId,
    lifecycleId,
    mode: "end",
    partial,
    sceneEpoch,
  });
}

export async function emitMatchedClassFeatureVisual({
  featureId = "",
  casterId = "",
  targetIds = [],
  eventId = "",
  lifecycleId = "",
  mode = "start",
  partial = false,
  sceneEpoch = null,
  facts,
  preview = null,
  persistent = true,
  impactIds,
} = {}) {
  const normalizedFeatureId = String(featureId || "").trim();
  if (!isMatchedClassFeatureVisual(normalizedFeatureId)) {
    return { sent: false, reason: "not-matched" };
  }
  const epoch = sceneEpoch ?? currentSceneEpoch();
  let sent = null;
  try {
    sent = await emitVisual({
      spellId: normalizedFeatureId,
      casterId,
      targetIds,
      eventId,
      lifecycleId: wizardVisualLifecycle(normalizedFeatureId, lifecycleId, casterId, targetIds),
      mode,
      partial,
      sceneEpoch,
      facts,
      preview,
      persistent,
    });
    return sent;
  } finally {
    // The creatures the console struck take their colour with the clips, or at once without them.
    if (Array.isArray(impactIds)) announceImpacts(impactIds, epoch, featureImpactTimings(impactIds, sent?.startAt, directionFor(normalizedFeatureId), sent?.contactMs, sent?.contacts));
  }
}

export async function emitMatchedClassFeatureVisualEnd({
  featureId = "",
  casterId = "",
  targetIds = [],
  eventId = "",
  lifecycleId = "",
  partial = false,
  sceneEpoch = null,
  facts,
  preview = null,
} = {}) {
  return emitMatchedClassFeatureVisual({
    featureId,
    casterId,
    targetIds,
    eventId,
    lifecycleId,
    mode: "end",
    partial,
    sceneEpoch,
    facts,
    preview,
  });
}

// Reads the anchors' geometry from the scene and builds the visual event, without sending it.
async function buildSceneVisualEvent({
  spellId,
  casterId,
  targetIds,
  zoneId = "",
  placementChoice = "",
  preview,
  resolvedEventId,
  resolvedLifecycleId,
  facts,
  mode = "start",
  originEpoch,
}) {
  const normalizedCasterId = String(casterId || "").trim();
  let selected = normalizeIdList(targetIds);
  if (pausedPiece(spellId)) return { event: null, reason: "piece-visual-paused" };
  const score = directionFor(spellId);
  if (spellId==="xanathar-guardiano-della-natura" && mode==="start" && !facts?.restoring) {
    const [actor]=await OBR.scene.items.getItems([normalizedCasterId]).catch(()=>[]);
    const meta=actor?.metadata?.[ID+"/meta"];
    facts={...facts,airborne:Number(meta?.elevation)>0 || meta?.climbing===true};
  }
  if (score?.outside && mode === "start") {
    const key = String(resolvedEventId);
    const confirmed = await resolveOutside(OBR,{
      spellId, casterId:normalizedCasterId, targetIds:selected, lifecycleId:resolvedLifecycleId,
      facts, zoneId, zoneKey:SPELL_STATIC_ZONE_META_KEY, restoring:key.startsWith("rehydrate:"), personal:key.startsWith("personal:"),
    });
    if (!confirmed) return { event:null, reason:"unconfirmed-outside" };
    selected = confirmed.targetIds;
    facts = confirmed.facts;
  }
  if (mode === "start" && spellId === thunderBlade && !facts?.cue && typeof facts?.bladeHit !== "boolean") {
    const [actor] = await OBR.scene.items.getItems([normalizedCasterId]).catch(() => []);
    facts = { ...facts, bladeHit:bladeContact(null,actor?.metadata?.[ID + "/meta"]?.initiativeCard) };
  }
  if (mode === "start" && (score?.appliedPill || score?.maneuver)) {
    const restored = String(resolvedEventId).startsWith("rehydrate:");
    if ((score.maneuver || spellId === lethargy) && !restored && !facts?.landed && !facts?.swing)
      return { event: null, reason: "unconfirmed-strike" };
    const records = await OBR.scene.items.getItems(score.selfOnly ? [normalizedCasterId] : selected).catch(() => []);
    const applied = facts?.landed === false ? [] : records.filter(t => appliedClassPill(t.metadata?.[ID + "/meta"], spellId, resolvedLifecycleId, normalizedCasterId));
    if (!applied.length && !facts?.swing) return { event: null, reason: "unconfirmed-feature" };
    facts = { ...facts, applied: applied.map(t => t.id) };
  }
  if (mode === "start" && spellId === frenzy && facts?.wait > 0) {
    const [barbarian] = await OBR.scene.items.getItems([normalizedCasterId]).catch(() => []);
    facts = { ...facts, joined: frenzyJoined(barbarian?.metadata?.[ID + "/meta"], resolvedLifecycleId) };
  }
  if (directionFor(spellId)?.appliedFlight) {
    const [token] = await OBR.scene.items.getItems([normalizedCasterId]).catch(() => []);
    facts = flightFacts(spellId, resolvedLifecycleId, normalizedCasterId, token?.metadata?.[ID + "/meta"], mode === "end");
    if (!facts && mode !== "end") return { event: null, reason: "unconfirmed-flight" };
    facts ||= {};
  }
  // A preview can contain bystanders. For directed spells only the resolved list counts.
  const normalizedTargetIds = (score?.barrier || score?.marsh || score?.silk || score?.rev === "Zones" || score?.rev === "Nature") && score.pointOnly && !facts?.cue
    ? [] : score ? selected
    : normalizeIdList([...selected, ...normalizeIdList(preview?.targetIds)]);
  const [gridDpi, gridScaleValue] = await Promise.all([
    preview?.dpi
      ? Promise.resolve(preview.dpi)
      : OBR.scene.grid?.getDpi?.().catch(() => 150),
    typeof OBR.scene.grid?.getScale === "function"
      ? OBR.scene.grid.getScale().catch(() => null)
      : Promise.resolve(null),
  ]);
  const sceneDpi = Math.max(1, Number(preview?.dpi) || Number(gridDpi) || 150);
  const parsedGridScale = gridScaleValue?.parsed || gridScaleValue || {};
  const gridScale = {
    multiplier: Number(parsedGridScale.multiplier) || 1.5,
    unit: String(parsedGridScale.unit || "m"),
  };
  const geometry = await readGeometry(
    normalizeIdList([normalizedCasterId, ...normalizedTargetIds, ...(spellId === "spiritual-weapon" ? [zoneId] : [])]),
    sceneDpi,
  );
  if (facts?.sacrificed && normalizedTargetIds.length===1 && !geometry.some(g=>g.id===normalizedTargetIds[0])) {
    geometry.push({id:normalizedTargetIds[0],center:facts.sacrificed,diameter:sceneDpi});
  }
  if (spellId === "spiritual-weapon" && zoneId) {
    const root = geometry.find(g => g.id === zoneId)?.center;
    if (root) facts = { ...facts, root };
    else if (facts?.cue) return { event: null, reason: "missing-root" };
  }
  if (facts?.zoneOf && !preview) {
    // A moment of a spell whose zone is on the map (a storm's next bolt, its wind): drawn from where the zone is now.
    const items = await OBR.scene.items.getItems().catch(() => []);
    const roots = spellId === "control-water" ? floodRoots(items, normalizedCasterId, SPELL_STATIC_ZONE_META_KEY) : items;
    const zone = zoneRootVisual(roots, facts.zoneOf, SPELL_STATIC_ZONE_META_KEY);
    if (!zone) return { event: null, reason: "missing-zone" };
    preview = zone.preview;
    zoneId = zone.id;
  }
  if (facts?.cloudOf) {
    const cloud = zoneRootVisual(await OBR.scene.items.getItems().catch(() => []), facts.cloudOf, SPELL_STATIC_ZONE_META_KEY);
    if (cloud) facts = { ...facts, cloud: cloud.preview.start };
  }
  const casterGeometry = geometry.find((entry) => entry.id === normalizedCasterId) || null;
  const caster = casterGeometry || (
    normalizedCasterId ? await getCasterCenter(normalizedCasterId) : null
  );
  const targetScope = new Set(normalizedTargetIds);
  const targets = geometry.filter((entry) => targetScope.has(entry.id));
  if (!isCurrentSceneEpoch(originEpoch)) {
    return { event: null, reason: "stale-scene-epoch" };
  }
  const event = buildMatchedVisualEvent({
    spellId,
    eventId: resolvedEventId,
    facts,
    casterId: normalizedCasterId,
    targetIds: normalizedTargetIds,
    zoneId,
    placementChoice,
    caster,
    targets,
    preview,
    sceneDpi,
    gridScale,
    mode,
    lifecycleId: resolvedLifecycleId,
    sceneEpoch: originEpoch,
  });
  if (!event) return { event: null, reason: "invalid-geometry" };
  if (spellId === meteors && mode === "end" && facts?.meteorThrown) event.meteorThrown = true;
  for (const layer of event.layers) if (layer.deposit && facts?.clearedCells?.length)
    layer.cutCells = groundMask(spellId,facts.clearedCells);
  if (wallSurface(event)) {
    const struck = normalizeIdList(event.layers.flatMap(layer => layer.struck || []));
    const items = struck.length ? await OBR.scene.items.getItems(struck).catch(() => []) : [];
    if (!isCurrentSceneEpoch(originEpoch)) return { event: null, reason: "stale-scene-epoch" };
    return { event: publicWall(event, items) };
  }
  return { event };
}

// A7: an ALL broadcast alone does not establish group vision. Only certify a direct cast if
// the caster and named targets cover the entire drawing. Ground shapes and paths require confirmation.
function actorVisual(event, casterId, targetIds) {
  const actors = new Set([casterId, ...targetIds]);
  return visualAnchors(event).every(id => actors.has(id)) && event.layers.every(layer => {
    if (animationClipArea(layer, event.spellId) || layer.flight || layer.slide || layer.reel ||
        (layer.struck != null && (!Array.isArray(layer.struck) || layer.struck.some(id => !actors.has(id))))) return false;
    if (layer.kind === "target") return !layer.anchor && actors.has(layer.targetId);
    return layer.kind === "circle" && (layer.anchor === "caster" || (layer.anchor === "target" && actors.has(layer.targetId)));
  });
}

async function emitVisual({
  stepStartAt,
  facts,
  timings,
  spellId,
  casterId,
  targetIds,
  zoneId = "",
  placementChoice = "",
  preview,
  eventId,
  lifecycleId = "",
  mode = "start",
  partial = false,
  sceneEpoch = null,
  persistent = true,
}) {
  const originEpoch = Number.isInteger(sceneEpoch) ? sceneEpoch : currentSceneEpoch();
  if (!await animationsEnabled()) {
    return { sent: false, reason: "disabled" };
  }
  if (!isCurrentSceneEpoch(originEpoch)) {
    return { sent: false, reason: "stale-scene-epoch" };
  }
  const resolvedEventId = createEventId(
    spellId,
    mode === "end" && lifecycleId
      ? `${eventId || lifecycleId}:end${partial ? ":" + JSON.stringify(normalizeIdList(targetIds).sort()) : ""}`
      : eventId,
  );
  const resolvedLifecycleId = String(
    lifecycleId || (mode === "start" ? resolvedEventId : ""),
  ).trim();
  const built = await buildSceneVisualEvent({
    facts,
    spellId,
    casterId,
    targetIds,
    zoneId,
    placementChoice,
    preview,
    resolvedEventId,
    resolvedLifecycleId,
    mode,
    originEpoch,
  });
  const event = built.event;
  if (!event) return { sent: false, reason: built.reason };
  if (persistent === false) {
    event.layers = event.layers.filter((layer) => layer.persistent !== true);
    if (!event.layers.length) return { sent: false, reason: "no-one-shot-layers" };
  }
  // A single illusion also owns secondary anchors outside its beneficiary list.
  if (partial && !["light", "detect-magic", "phb2014-duello-obbligato", "xanathar-nemici-in-abbondanza", "mislead", "warding-bond"].includes(spellId)) event.partial = true;
  // AN-1: the instant of the cast on the host's common clock, for every window (none on Owlbear).
  // Give both decoders time to open short clips before the first moving frame.
  // Keep the relative markers, the speed of the throw and the impact clock intact.
  const now = clockNow();
  // The solar counterstroke starts four frames before the dart. Its local
  // portrait track needs a preparation window even when this is a secondary hit.
  const prepare = event.layers.some(l => l.flight || l.reel || l.frost || l.effectId === "f-monk-dardo-A-shield" || l.effectId === "u-reach-A" || l.effectId === "u-dart-A" || l.effectId === "v-glyph-seal-A" || l.over || l.asLoop || (mode === "start" && l.effectId.startsWith("e-") && !l.persistent) || (mode === "end" && burnsOut(spellId)) || (mode === "start" && !facts?.cue && l.effectId.startsWith("f-") && !l.delay && !l.persistent));
  // The condition or second victim can have only delayed clips. Give them the same lead as the weapon.
  const score = directionFor(spellId);
  // A cold, short opening must leave time for the first video frame on
  // every client. Keep the existing clock for moves and secondary hits.
  const shortOpening = score?.thorn || ["xanathar-assorbire-elementi","animal-friendship","black-tentacles","eldritch-blast","scorching-ray","heat-metal","xanathar-investitura-della-fiamma"].includes(spellId) || independentRays(event) || spellId === "xanathar-colpo-del-vento-dacciaio" ||
    event.layers.some(l => l.effectId.startsWith("f-wildfire-rises-A")) ||
    event.layers.some(l => l.effectId.startsWith("f-maneuver-A-")) ||
    (!score?.teleport && !facts?.cue && event.layers.some(l =>
      (score?.catalogue || spellId === "wall-of-ice" || l.effectId.startsWith("e-")) &&
      !l.persistent && (l.delay ?? 0) <= 100 && (l.effect?.variants?.[0]?.duration || Infinity) <= 1000));
  // The departure fades the portrait from F0 or F3. Starting a cold decoder
  // on the removal timestamp would jump over the entire first gesture.
  const summoned = score?.summon && ["arrival","departure"].includes(facts?.cue);
  const scheduled = mode === "start" && score?.teleport && Number.isFinite(stepStartAt);
  const ray = mode === "start" && Number.isFinite(facts?.blastStart) &&
    (spellId === "eldritch-blast" || spellId === lethargy || event.layers.some(l => l.effectId === "f-repelling-A"));
  const joined = mode === "start" && Number.isFinite(facts?.healingStart) &&
    event.layers.some(l => l.effectId === "f-balm-A-chalice" || l.effectId === "f-balm-A-unicorn");
  const morphing = score?.form && !facts?.weaponHit &&
    !["tasha-abito-ultraterreno-di-tasha","xanathar-trasformazione-di-tenser"].includes(spellId);
  const burning = spellId === "web" && facts?.cue === "burn" && Number.isFinite(facts.silkStart);
  const castAt = now === null ? null : burning ? facts.silkStart : ray ? facts.blastStart : joined ? facts.healingStart : scheduled ? stepStartAt
    // A closing transition needs its existing overlap with the outgoing loop.
    : mode === "end" ? now + (prepare ? PREPARE_MS : 0)
    : now + openingLead({
      spellId, together: prepareTogether(event),
      crossing: mode === "start" && spellId === "dimension-door" && facts?.travellers?.length,
      short: summoned || morphing || (mode === "start" && shortOpening),
      prepare: prepare || (mode === "start" && (spellId.startsWith("ladro-") || score?.postContact || score?.catalogue)),
    });
  if (castAt !== null) event.startAt = castAt;
  else if (event.layers.some((layer) => layer.slide)) event.carrier = await OBR.player.getId().catch(() => "");
  if (timings && castAt !== null) {
    event.consoleResolved = true;
    for (const layer of event.layers) {
      const plan = matchedVisualLayerPlan(layer, event.dpi);
      if (!plan?.url || layer.persistent) continue;
      const duration = Array.isArray(plan.duration) ? plan.duration[0] : plan.duration;
      timings.push(...hitReactions({ layer:thornContact(layer,targetIds), url: plan.url, targetIds, duration,
        playAt: castAt + Math.max(0, Number(layer.delay) || 0), area: animationClipArea(layer, spellId) !== null }));
    }
  }
  try {
    // A hidden caster or target: only the GM sees the animation (lot L16).
    let publicCast = false;
    if (spellId === "spiritual-weapon" && zoneId) targetIds = [...(targetIds || []), zoneId];
    if (spellId.startsWith("ladro-")) {
      await sendRogueVisual(EMBERS_MATCHED_VISUAL_CHANNEL, event, directionFor(spellId)?.localGeometry);
    } else if (spellId.startsWith("mago-")) {
      if (!await sendWizardVisual(EMBERS_MATCHED_VISUAL_CHANNEL, event, directionFor(spellId)?.localChoice))
        return { sent: false, reason: "private" };
    } else if (wallSurface(event)) {
      // Partial endings name only the panel that broke, never the caster.
      if (event.partial && spellId === "wall-of-ice") event.targetIds = normalizeIdList(targetIds);
      await OBR.broadcast.sendMessage(EMBERS_MATCHED_VISUAL_CHANNEL, event, { destination: "ALL" });
    } else if (hasIndividualFlashes(event) || (independentRays(event) && event.targetIds.length > 1)) {
      const items = await OBR.scene.items.getItems(visualAnchors(event)).catch(() => []);
      if (!isCurrentSceneEpoch(originEpoch)) return { sent: false, reason: "stale-scene-epoch" };
      const publicView = hasIndividualFlashes(event) ? visibleFlashes(event,items) : publicRays(event,items);
      const full = publicView && publicView.targetIds.length === event.targetIds.length &&
        publicView.layers.length === event.layers.length;
      await OBR.broadcast.sendMessage(EMBERS_MATCHED_VISUAL_CHANNEL, full ? publicView : event, { destination:full ? "ALL" : "LOCAL" });
      publicCast = full && !reservedVisual(directionFor(spellId), event);
      if (publicView && !full) await OBR.broadcast.sendMessage(EMBERS_MATCHED_VISUAL_CHANNEL, publicView, { destination:"REMOTE" });
    } else if (reservedVisual(directionFor(spellId), event)) {
      await sendReservedVisual(EMBERS_MATCHED_VISUAL_CHANNEL, event);
    } else {
      const destination = await broadcastDestinationForTokens([casterId, ...(Array.isArray(targetIds) ? targetIds : []), ...visualAnchors(event)], publicToken);
      await OBR.broadcast.sendMessage(
        EMBERS_MATCHED_VISUAL_CHANNEL,
        event,
        { destination },
      );
      publicCast = destination === "ALL";
    }
    ownMatchedVisual(event);
    // ALL reaches this client's background renderer. A popover (spell panel, attack console) drawing its own copy
    // put two clips on the GM's screen, offset by the broadcast, and left that copy's cleanup to the popover's timers.
    if (unsubscribe) {
      const scheduleEvent = hasOneShotLayers(event) ? scheduleIndependent : schedule;
      scheduleEvent(() => renderEvent(event), 0, event.lifecycleId);
    }
    // contactMs: when the blow of a clip on a creature lands, for the features whose blow is not their first clip.
    // eachLands: each creature's own, by the clip on it; an arrow's burst (shot) reaches those around with the one it hit.
    const score = directionFor(spellId);
    const blows = facts?.cue === "hit" || (score?.eachLands && mode === "start")
      ? event.layers.filter((l) => l.targetId && !l.persistent && l.effect?.accentMs && (!score?.eachLands || l.kind === "circle"))
        .map((l) => [l.targetId, l.delay + l.effect.accentMs]) : [];
    const last = blows.length && (!score?.eachLands || score.phases.some((phase) => phase.shot)) ? Math.max(...blows.map(([, ms]) => ms)) : null;
    // A7: one local receipt per fully public cast. No cue on loops, endings, private or split views.
    let publicImpactAt;
    if (publicCast && casterId && mode === "start" && !partial && timings && Number.isFinite(castAt)) {
      const clips = event.layers.filter(layer => !layer.persistent);
      if (clips.length) publicImpactAt = timings.length
        ? Math.min(...timings.map(hit => hit.at))
        : castAt + Math.min(...clips.map(layer => Math.max(0, layer.delay || 0) + (layer.effect?.accentMs || 0)));
    }
    return { sent: true, eventId: event.eventId, sceneEpoch: originEpoch, ...(castAt !== null ? { startAt: castAt } : {}),
      ...(Number.isFinite(publicImpactAt) ? { publicImpactAt } : {}),
      ...(Number.isFinite(publicImpactAt) && !preview && !zoneId && Array.isArray(targetIds)
        && actorVisual(event, casterId, targetIds) ? { publicActorsOnly: true } : {}),
      ...(last !== null ? { contactMs: last } : {}), ...(score?.eachLands && blows.length ? { contacts: Object.fromEntries(blows) } : {}) };
  } catch (error) {
    const scheduleEvent = hasOneShotLayers(event) ? scheduleIndependent : schedule;
    scheduleEvent(() => renderEvent(event), 0, event.lifecycleId);
    console.warn("[embers-matched] broadcast:", error?.message || error);
    return { sent: false, reason: "broadcast-failed", error, sceneEpoch: originEpoch };
  }
}

function listValue(value) {
  return Array.isArray(value) ? value : [];
}

function metadataValue(snapshot) {
  if (snapshot && typeof snapshot === "object" && snapshot.present === true) {
    return snapshot.value;
  }
  return snapshot;
}

function stateInstances(snapshot, casterId) {
  const value = metadataValue(snapshot);
  return listValue(value?.instances).map(instance => instance?.featureId === wizard.gaze
    ? { ...instance, instanceId: wizardVisualLifecycle(instance.featureId, instance.instanceId, casterId, instance.targetIds) }
    : instance);
}

function concentrationEntries(value) {
  return value && typeof value === "object" ? Object.entries(value) : [];
}

function sameInstance(left, right) {
  const wanted = String(left?.instanceId || "").trim();
  return wanted && wanted === String(right?.instanceId || "").trim();
}

// The gate has no loop. Its reverse belongs only to a creature that returns.
// The plane was recorded at the cast even when no condition was applied.
function returningBanishmentTargets(entry, changes, operations) {
  const targets = [...entry.targetIds];
  const removed = [];
  for (const { id, before, after } of changes) {
    if (!entry.targetIds.has(id)) continue;
    const matches = s => s?.spellId === "banishment" && s.instanceId === entry.lifecycleId;
    const spell = listValue(before?.spells).find(matches);
    if (spell && !listValue(after?.spells).some(matches)) removed.push({ id, spell });
  }
  for (const op of listValue(operations)) {
    // An early end returns both kinds of creature, including on the last round.
    if (["concentration:break", "concentration:break-targets", "termination:request"].includes(op.type)
      && (op.casterIds || [op.casterId]).includes(entry.casterId)) break;
    if (op.type === "spell:remove-instance" && op.instanceId === entry.lifecycleId) break;
    if (op.type !== "effects:tick-round" && op.type !== "spell:adjust") continue;
    const expired = removed.some(({ id, spell }) => op.targetIds?.includes(id)
      && !["manual", "turn-start", "turn-end"].includes(spell.expiry?.mode)
      && spell.turns > 0 && roundAnchoredDelta(op, spell.appliedAt?.round) <= -spell.turns);
    if (!expired) continue;
    // The expiry of one holder can close the concentration for every holder.
    const away = new Set(removed.filter(({ id, spell }) =>
      spell.castContext?.targetContexts?.[id]?.planeOrigin === "other-plane").map(({ id }) => id));
    return targets.filter(id => !away.has(id));
  }
  return targets;
}

function addLifecycleEnd(map, {
  lifecycleId,
  spellId = "",
  featureId = "",
  casterId = "",
  targetIds = [],
  placementChoice = "",
  partial = true,
} = {}) {
  const normalizedLifecycleId = String(lifecycleId || "").trim();
  const normalizedSpellId = String(spellId || "").trim();
  const normalizedFeatureId = String(featureId || "").trim();
  if (!normalizedLifecycleId) return;
  if (normalizedSpellId && !isMatchedSpellVisualSpell(normalizedSpellId)) return;
  if (directionFor(normalizedSpellId)?.summon) return; // Ends on the spirit rather than the caster.
  if (normalizedSpellId==="xanathar-drago-illusorio" || normalizedSpellId==="mirror-image") return; // Real prop or remaining copies own their end.
  if (normalizedFeatureId && !isMatchedClassFeatureVisual(normalizedFeatureId)) return;
  if (!normalizedSpellId && !normalizedFeatureId) return;
  const key = `${normalizedFeatureId ? "feature" : "spell"}:${normalizedLifecycleId}`;
  const existing = map.get(key) || {
    lifecycleId: normalizedLifecycleId,
    spellId: normalizedSpellId,
    featureId: normalizedFeatureId,
    casterId: String(casterId || "").trim(),
    targetIds: new Set(),
    partial: true,
  };
  if (!existing.casterId && casterId) existing.casterId = String(casterId).trim();
  if (!existing.spellId && normalizedSpellId) existing.spellId = normalizedSpellId;
  if (!existing.featureId && normalizedFeatureId) existing.featureId = normalizedFeatureId;
  if (placementChoice) existing.placementChoice = placementChoice;
  for (const targetId of normalizeIdList(targetIds)) existing.targetIds.add(targetId);
  // A full lifecycle end always wins over a target-scoped end accumulated
  // from another changed item in the same mutation.
  existing.partial = existing.partial && partial === true;
  map.set(key, existing);
}

function removedTargetIds(beforeTargets, afterTargets) {
  const after = new Set(normalizeIdList(afterTargets));
  return normalizeIdList(beforeTargets).filter((id) => !after.has(id));
}

// A single loop (Stunning Strike) ends with its own clip only when no other use still holds the creature.
async function heldByAnother({ featureId, lifecycleId, targetIds }) {
  if (!directionFor(featureId)?.single) return false;
  const items = await OBR.scene.items.getItems().catch(() => []);
  return activeMatchedVisualLifecycles(items, { isFeatureVisual: (id) => id === featureId })
    .some((other) => other.lifecycleId !== lifecycleId && other.targetIds.some((id) => targetIds.has(id)));
}

function showWizardWard(change, commandId, attackerId, sceneEpoch) {
  const { balance, next, previous, instanceId, projection } = change.wizardWard;
  const casterId = change.id;
  const eventId = `${commandId}:ward:${casterId}`;
  const args = { casterId, sceneEpoch, targetIds: [casterId] };
  if (projection && next < balance) {
    void emitMatchedClassFeatureVisual({ ...args, featureId: wizard.project, targetIds: [projection.targetId],
      eventId: eventId + ":project", lifecycleId: eventId + ":project" });
  }
  if (!instanceId) {
    if (!previous) return;
    return emitMatchedClassFeatureVisualEnd({ ...args, featureId: wizard.ward, eventId, lifecycleId: previous,
      facts: { element: next === 0 ? "break" : "dismiss" } });
  }
  if (next > balance) {
    return emitMatchedClassFeatureVisual({ ...args, featureId: wizard.ward, eventId, lifecycleId: instanceId,
      persistent: !(balance > 0), facts: { element: balance === null ? "raise" : "recharge" } });
  }
  if (next >= balance || (projection && projection.amount === balance - next)) return;
  return emitMatchedClassFeatureVisual({ ...args, featureId: wizard.ward, eventId, lifecycleId: eventId,
    targetIds: attackerId && attackerId !== casterId ? [casterId, attackerId] : [casterId],
    facts: { cue: "hit", fallen: casterId } });
}

export async function emitMatchedVisualEndsFromMutation(
  mutation,
  { sceneEpoch = null, history = null, undo = false } = {},
) {
  if (undo === true) {
    return reconcileMatchedVisualsAfterUndo(mutation, { sceneEpoch });
  }
  if (String(mutation?.status || "") !== "applied") return { sent: 0 };
  const changes = Array.isArray(mutation?.changes)
    ? mutation.changes
    : Array.isArray(mutation?.plan?.changes)
      ? mutation.plan.changes
      : [];
  if (!mutation.duplicate) {
    if (!pausedPiece("arcane-hand")) void handCommitted(OBR,mutation).catch(error=>console.warn("[mano]",error));
    for (const event of dragonDepartures(mutation))
      void emitMatchedSpellVisual({ ...event, sceneEpoch }).catch(error=>console.warn("[drago]",error));
    void dispatchSummons(OBR, emitMatchedSpellVisual, mutation, history, sceneEpoch)
      .catch(error => console.warn("[evocazioni] visual", error));
    for (const event of formEvents(mutation, changes))
      void emitMatchedSpellVisual({ ...event, sceneEpoch }).catch(error => console.warn("[forms] visual", error));
    if (mutation.operations?.some(op => op.type === "effects:tick-boundaries"))
      void showGuardianHealing(OBR, emitMatchedClassFeatureVisual, mutation, sceneEpoch)
        .catch(error => console.warn("[druido] Spirito Guardiano:",error?.message || error));
    const maple = primalVisual(mutation, history);
    if (maple) void emitMatchedClassFeatureVisual({ ...maple, sceneEpoch }).catch(error => console.warn("[primal] visual", error));
    const wave = floodAction(mutation, history, SPELL_STATIC_ZONE_META_KEY);
    if (wave) void emitMatchedSpellVisual({ ...wave, sceneEpoch }).catch(error => console.warn("[spell] flood", error));
    for (const arm of revArmsCommitted(history, changes))
      void emitMatchedSpellVisual({ ...arm, sceneEpoch }).catch(error => console.warn("[spell] weapon", error));
    const strike = committedStrike(history, changes, mutation);
    if (strike) void emitMatchedSpellVisual({ ...strike, sceneEpoch }).catch(error => console.warn("[spell] smite", error));
    for (const cue of frostChanges(mutation,history))
      void emitMatchedSpellVisual({ ...cue,sceneEpoch }).catch(error => console.warn("[spell] globo",error));
    for (const cue of gestureChanges(mutation, history))
      void emitMatchedSpellVisual({ ...cue, sceneEpoch }).catch(error => console.warn("[spell] gesture", error));
    for (const reaction of reactionVisuals(mutation?.plan?.reactionRecords)) {
      void emitMatchedSpellVisual({ ...reaction, sceneEpoch }).catch(() => {});
    }
    // The attack and the monster consoles write it in their History; an area spell emits its own (spellAreaResolutionExecutor.js).
    const roller = history?.causality?.actor;
    showDamageReactions(emitMatchedClassFeatureVisual, history?.damageReactions, roller?.tokenId || roller?.id, mutation.commandId, sceneEpoch);
    for (const change of changes) {
      for (const echo of changedEchoes(change)) {
        void emitMatchedClassFeatureVisual({ ...echo, eventId: mutation.commandId + ":" + echo.lifecycleId, sceneEpoch })
          .catch(error => console.warn("[countercharm] visual", error));
      }
      if (change.wizardWard) {
        await showWizardWard(change, mutation.commandId, roller?.tokenId || roller?.id, sceneEpoch);
      }
    }
  }
  if (!changes.length) return { sent: 0 };
  const ends = new Map();
  const returns = new Map();
  const dismissedSpirits=new Map();
  for (const change of changes) {
    const itemId = String(change?.id || "").trim();
    const keptVeils = holyVeils(change.after?.conditions,itemId);
    for (const veil of holyVeils(change.before?.conditions,itemId)) {
      if (!keptVeils.some(next=>next.lifecycleId===veil.lifecycleId)) addLifecycleEnd(ends,{...veil,partial:false});
    }
    const wardsBefore = tranquilityLoops(change.before?.conditions,itemId);
    const wardsAfter = tranquilityLoops(change.after?.conditions,itemId);
    for (const ward of wardsBefore) {
      if (!wardsAfter.some(next=>next.lifecycleId===ward.lifecycleId))
        addLifecycleEnd(ends,{...ward,partial:false});
    }
    for (const ward of wardsAfter) {
      if (!mutation.duplicate && !wardsBefore.some(prev=>prev.lifecycleId===ward.lifecycleId))
        void emitMatchedSpellVisual({...ward,eventId:ward.lifecycleId,sceneEpoch})
          .catch(error=>console.warn("[monaco] Tranquillità",error));
    }
    const beforeSpells = listValue(change?.before?.spells);
    const afterSpells = listValue(change?.after?.spells);
    // The prepared popup may already be gone when its caster pill is replaced.
    // The applied target pill is the authoritative confirmation of a failed save.
    for (const spell of afterSpells) {
      if (mutation.duplicate || spell?.spellId !== "phb2014-colpo-intrappolante"
        || !spell.instanceId || !spell.casterId || !itemId || itemId === spell.casterId
        || spell.castContext?.phase !== "resolve"
        || beforeSpells.some(old => old?.instanceId === spell.instanceId)) continue;
      void emitMatchedSpellVisual({
        spellId: spell.spellId, casterId: spell.casterId, targetIds: [itemId],
        eventId: spell.instanceId + ":restrain", lifecycleId: spell.instanceId,
        facts: { cue: "restrain" }, sceneEpoch,
      }).catch(error => console.warn("[spell] snare visual", error));
    }
    const afterSpellIds = new Set(
      afterSpells.map((spell) => String(spell?.instanceId || "").trim()).filter(Boolean),
    );
    for (const spell of beforeSpells) {
      const lifecycleId = String(spell?.instanceId || "").trim();
      if (!lifecycleId || afterSpellIds.has(lifecycleId)) continue;
      if (spell.spellId === "maze" && !mutation.duplicate) {
        if (!returns.has(lifecycleId)) returns.set(lifecycleId, []);
        returns.get(lifecycleId).push(itemId);
      }
      addLifecycleEnd(ends, {
        lifecycleId,
        spellId: spell?.spellId,
        casterId: spell?.casterId || itemId,
        targetIds: [itemId],
        // Fire Shield goes out in the colour it burned in.
        ...(spell?.spellId === "fire-shield" ? { placementChoice: visualChoice(null, spell) } : {}),
        partial: true,
      });
    }

    const beforeConcentrations = change?.before?.concentrations || {};
    const afterConcentrations = change?.after?.concentrations || {};
    for (const [key, beforeEntry] of concentrationEntries(beforeConcentrations)) {
      const lifecycleId = String(beforeEntry?.instanceId || "").trim();
      if (!lifecycleId) continue;
      const afterEntry = concentrationEntries(afterConcentrations)
        .map(([, value]) => value)
        .find((value) => sameInstance(beforeEntry, value));
      if (afterEntry) {
        const targets = removedTargetIds(beforeEntry?.targets, afterEntry?.targets);
        if (!targets.length) continue;
        addLifecycleEnd(ends, {
          lifecycleId,
          spellId: beforeEntry?.spellId,
          casterId: itemId,
          targetIds: targets,
          partial: true,
        });
        continue;
      }
      addLifecycleEnd(ends, {
        lifecycleId,
        spellId: beforeEntry?.spellId,
        casterId: itemId,
        targetIds: beforeEntry?.targets,
        partial: false,
      });
    }

    // Wild Shape ends with its pill, which carries the form: at 0 hit points the use itself goes in a later command. A new
    // form over the old one shows its own clips alone.
    const spirit=spiritStay(change?.before?.conditions);
    if (spirit && !spiritStay(change?.after?.conditions)) {
      dismissedSpirits.set(spirit.parentId,spirit);
      addLifecycleEnd(ends,{lifecycleId:spirit.parentId,featureId:spirit.featureId,casterId:itemId,targetIds:[itemId],partial:false});
    }
    const keptFlames=listValue(metadataValue(change?.afterMetadata?.wildfireFlames));
    if (!mutation.duplicate) for (const flame of keptFlames) {
      if (flame.cells && !listValue(metadataValue(change?.beforeMetadata?.wildfireFlames)).some(s=>s.instanceId===flame.instanceId))
        void emitMatchedClassFeatureVisual({featureId:flame.featureId,casterId:itemId,targetIds:[],eventId:flame.instanceId,
          lifecycleId:flame.instanceId,sceneEpoch,preview:{start:flame.point,destination:flame.point,type:"circle"}}).catch(()=>{});
    }
    for (const flame of listValue(metadataValue(change?.beforeMetadata?.wildfireFlames))) {
      if (!keptFlames.some(s=>s.instanceId===flame.instanceId)) {
        void emitMatchedClassFeatureVisualEnd({featureId:flame.featureId,casterId:itemId,targetIds:[],
          eventId:mutation.commandId+":"+flame.instanceId,lifecycleId:flame.instanceId,sceneEpoch,
          preview:{start:flame.point,destination:flame.point,type:"circle"}}).catch(()=>{});
      }
    }
    const cube=cubeStay(change?.before?.conditions);
    if (cube && cube.instanceId!==cubeStay(change?.after?.conditions)?.instanceId) {
      dismissedSpirits.set(cube.parentId,cube);
      addLifecycleEnd(ends,{lifecycleId:cube.parentId,featureId:cube.featureId,casterId:itemId,targetIds:[itemId],partial:false});
    }
    const shapesAfter = wildShapePills(change?.after?.conditions);
    for (const pill of change?.before?.conditions && !shapesAfter.length ? wildShapePills(change.before.conditions) : []) {
      const lifecycleId = String(pill.parentEffectId || pill.id);
      addLifecycleEnd(ends, { lifecycleId, featureId: pill.effectId, casterId: itemId, targetIds: [itemId], partial: false });
      ends.get(`feature:${lifecycleId}`).form = pill.mechanics.transformation.form || null;
    }
    // endsWith: the temporary hit points a loop lives on are gone, the use may still be there.
    if (Number(metadataValue(change?.beforeMetadata?.tempHp)) > 0 && !(Number(metadataValue(change?.afterMetadata?.tempHp)) > 0)) {
      const [holder] = await OBR.scene.items.getItems([itemId]).catch(() => []);
      for (const feature of holder?.metadata?.[`${ID}/meta`]?.[CLASS_FEATURE_STATE_FIELD]?.instances || []) {
        if (directionFor(feature?.featureId)?.endsWith !== "tempHp") continue;
        addLifecycleEnd(ends, { lifecycleId: feature.instanceId, featureId: feature.featureId, casterId: itemId, targetIds: feature.targetIds || [itemId], partial: false });
      }
    }

    // Distraction can expire in the condition tick before the source's state catches up.
    for (const pill of listValue(change?.before?.conditions)) {
      if (!pill.parentEffectId || pill.type !== "class-feature" || pill.active === false
        || directionFor(pill.effectId)?.maneuver !== "distrae"
        || listValue(change?.after?.conditions).some(c => c.id === pill.id && c.active !== false)) continue;
      const lifecycleId = pill.parentEffectId;
      addLifecycleEnd(ends, { lifecycleId, featureId: pill.effectId, casterId: pill.sourceId, targetIds: [itemId], partial: false });
      if (distractionExpired(mutation.operations || mutation.plan?.operations, pill, itemId))
        ends.get("feature:" + lifecycleId).exit = "expired";
      else if (distractionSpent(mutation, history, pill, itemId))
        ends.get("feature:" + lifecycleId).exit = "spent";
    }

    const beforeFeatures = stateInstances(change?.beforeMetadata?.[CLASS_FEATURE_STATE_FIELD], itemId);
    const afterFeatures = stateInstances(change?.afterMetadata?.[CLASS_FEATURE_STATE_FIELD], itemId);
    for (const feature of beforeFeatures) {
      const lifecycleId = String(feature?.instanceId || "").trim();
      const featureId = String(feature?.featureId || "").trim();
      if (!lifecycleId || !featureId || featureId === QUIVERING_PALM || featureId === primal || directionFor(featureId)?.shapes) continue;
      const afterFeature = afterFeatures.find((entry) => sameInstance(feature, entry));
      if (featureId === wizard.mind) {
        if (afterFeature || mutation.duplicate) continue;
        const patch = change.externalMetadata?.find(p => p.metadataKey === FEATURE_STAYS_META_KEY);
        const stay = patch?.before?.value?.find(s => s.featureId === wizard.mind && !s.closed &&
          (!s.parentId || s.parentId === lifecycleId));
        if (stay) {
          await emitMatchedClassFeatureVisualEnd({ featureId, casterId: itemId, targetIds: [],
            eventId: `${mutation.commandId}:book-end:${stay.instanceId}`, lifecycleId: stay.instanceId, sceneEpoch,
            preview: { start: stay.point, destination: stay.point, type: "circle" } });
        }
        continue;
      }
      if (afterFeature) {
        const targets = removedTargetIds(feature?.targetIds, afterFeature?.targetIds);
        if (!targets.length) continue;
        addLifecycleEnd(ends, {
          lifecycleId,
          featureId,
          casterId: itemId,
          targetIds: targets,
          partial: true,
        });
      } else {
        addLifecycleEnd(ends, {
          lifecycleId,
          featureId,
          casterId: itemId,
          targetIds: feature?.targetIds || [itemId],
          partial: false,
        });
      }
    }
  }

  const commandId = String(mutation?.commandId || "mutation").trim() || "mutation";
  const results = await Promise.all([...ends.values()].filter(entry => !directionFor(entry.spellId)?.form).map(async (entry) => {
    const eventId = `${commandId}:visual-end:${entry.lifecycleId}`;
    // The Cleric's copies end with the feature that made them.
    const copies = entry.featureId && !entry.partial && directionFor(entry.featureId)?.copies
      ? featureCopyIds(await OBR.scene.items.getItems().catch(() => []), entry.lifecycleId) : [];
    const [holder] = entry.featureId && (entry.form !== undefined || directionFor(entry.featureId)?.during)
      ? await OBR.scene.items.getItems([entry.casterId]).catch(() => []) : [];
    // What the feature kept at a point of the map goes with it.
    const spirit=dismissedSpirits.get(entry.lifecycleId);
    for (const stay of spirit?[spirit]:featureStays(holder).filter((stay) => stay.parentId === entry.lifecycleId)) {
      void emitMatchedClassFeatureVisualEnd({ featureId: stay.featureId, casterId: entry.casterId, targetIds: [], eventId: `${eventId}:${stay.instanceId}`,
        lifecycleId: stay.instanceId, sceneEpoch, preview: { start: stay.point, destination: stay.point, type: "circle" } }).catch(() => {});
    }
    const barrier = await consumeBarrierBreak(OBR, entry, mutation,
      () => sceneEpoch == null || isCurrentSceneEpoch(sceneEpoch));
    const shape = entry.form === undefined ? null : wildShapeFacts(entry.featureId, entry.form, holder);
    const args = {
      preview: removedZonePreview(entry, mutation, SPELL_STATIC_ZONE_META_KEY),
      ...(entry.spellId === meteors && entry.lifecycleId === history?.instanceId && remainingMeteors(mutation,history) === 0
        ? { facts:{ meteorThrown:true } } : {}),
      ...(returns.has(entry.lifecycleId) ? { facts: { returned: returns.get(entry.lifecycleId) } } : {}),
      ...(entry.exit ? { facts: { exit: entry.exit } } : {}),
      ...(entry.featureId === NIMBUS && !entry.partial ? { facts: { fullRemoval: true } } : {}),
      ...(shape ? { facts: { ...shape, ...await wildShapeShift(holder, wornCells(holder), OBR.scene.grid) } } : {}),
      casterId: entry.casterId,
      targetIds: entry.spellId === "banishment"
        ? returningBanishmentTargets(entry, changes, mutation.operations || mutation.plan?.operations)
        : [...entry.targetIds, ...copies],
      eventId,
      lifecycleId: entry.lifecycleId,
      partial: entry.partial,
      sceneEpoch,
      ...barrier,
    };
    return entry.featureId
      ? emitMatchedClassFeatureVisualEnd({ featureId: entry.featureId, ...args,
        ...(await heldByAnother(entry) ? { facts: { cue: "held" } } : {}) })
      : emitMatchedSpellVisualEnd({ spellId: entry.spellId, placementChoice: entry.placementChoice, ...args });
  }));
  return { sent: results.filter((result) => result?.sent).length };
}

export async function reconcileMatchedVisualsAfterUndo(
  mutation,
  { sceneEpoch = null } = {},
) {
  if (String(mutation?.status || "") !== "applied") {
    return { sent: 0, removed: 0, restored: 0 };
  }
  const originEpoch = Number.isInteger(sceneEpoch) ? sceneEpoch : currentSceneEpoch();
  if (!isCurrentSceneEpoch(originEpoch)) {
    return { sent: 0, removed: 0, restored: 0 };
  }
  const plan = extractUndoVisualReconciliation(mutation, {
    isSpellVisual: isMatchedSpellVisualSpell,
    isFeatureVisual: isMatchedClassFeatureVisual,
    zoneMetaKey: SPELL_STATIC_ZONE_META_KEY,
  });
  if (!plan.removed.length && !plan.restored.length && !plan.rehydrate) {
    return { sent: 0, removed: 0, restored: 0 };
  }
  const commandId = String(mutation?.commandId || "undo").trim() || "undo";
  const event = {
    type: EMBERS_MATCHED_VISUAL_UNDO_EVENT_TYPE,
    eventId: `${commandId}:visual-undo:${Date.now()}:${Math.random().toString(36).slice(2, 6)}`,
    removed: plan.removed,
    restored: plan.restored,
    rehydrate: plan.rehydrate,
    sceneEpoch: originEpoch,
  };
  let sent = 0;
  try {
    const destination = await broadcastDestinationForTokens(plan.tokenIds, publicToken);
    const scores = new Map();
    for (const change of mutation.changes || mutation.plan?.changes || []) {
      for (const side of ["before","after"]) {
        const state = change[side];
        for (const pill of [...listValue(state?.spells), ...Object.values(state?.concentrations || {})]) {
          if (pill?.instanceId && pill.spellId) scores.set(pill.instanceId, directionFor(pill.spellId));
        }
        for (const use of stateInstances(change[side + "Metadata"]?.[CLASS_FEATURE_STATE_FIELD], change.id)) {
          if (use?.instanceId && use.featureId) scores.set(use.instanceId, directionFor(use.featureId));
        }
      }
    }
    await sendVisualUndo(EMBERS_MATCHED_VISUAL_CHANNEL, event, scores, destination);
    sent = 1;
  } catch (error) {
    console.warn("[embers-matched] undo reconcile broadcast:", error?.message || error);
  }
  if (unsubscribe) {
    await applyUndoVisualReconciliation(event);
  }
  return { sent, removed: plan.removed.length, restored: plan.restored.length };
}

// Each client redraws, for itself only, the loops of the spells and features still active in the
// scene: no broadcast, no intro or one-shot, the same lifecycle id so the end event still clears them.
function scheduleRehydration(delay = REHYDRATION_DELAY_MS) {
  if (rehydrationTimer != null) clearTimeout(rehydrationTimer);
  rehydrationTimer = setTimeout(() => {
    rehydrationTimer = null;
    void rehydratePersistentVisuals();
  }, delay);
}

export async function rehydratePersistentVisuals() {
  if (!unsubscribe) return { rendered: 0, reason: "not-mounted" };
  if (rehydrationRunning) {
    rehydrationQueued = true;
    return { rendered: 0, reason: "queued" };
  }
  rehydrationRunning = true;
  try {
    const sceneEpoch = currentSceneEpoch();
    if (!isCurrentSceneEpoch(sceneEpoch)) return { rendered: 0, reason: "stale-scene-epoch" };
    if (!await OBR.scene.isReady().catch(() => false)) return { rendered: 0, reason: "scene-not-ready" };
    if (!await animationsEnabled()) return { rendered: 0, reason: "disabled" };
    const [items, sceneMetadata, localItems] = await Promise.all([
      OBR.scene.items.getItems(),
      OBR.scene.getMetadata().catch(() => ({})),
      OBR.scene.local.getItems((item) => !!item?.metadata?.[LOCAL_META]).catch(() => []),
    ]);
    if (!isCurrentSceneEpoch(sceneEpoch)) return { rendered: 0, reason: "stale-scene-epoch" };
    const liveLocalItems = localItems.filter((item) => !fadingOutLocalIds.has(item?.id));
    const shownLifecycles = new Map();
    for (const item of liveLocalItems) {
      const data = item.metadata[LOCAL_META];
      if (!data.lifecycleId || data.mode === "end") continue;
      if (!shownLifecycles.has(data.lifecycleId)) shownLifecycles.set(data.lifecycleId, []);
      shownLifecycles.get(data.lifecycleId).push(data);
    }
    const lifecycles = activeMatchedVisualLifecycles(items, {
      isSpellVisual: isMatchedSpellVisualSpell,
      isFeatureVisual: isMatchedClassFeatureVisual,
      currentRound: sceneMetadata?.[SCENE_STATE_KEY]?.round ?? null,
      turn: sceneMetadata?.[SCENE_STATE_KEY],
      zoneMetaKey: SPELL_STATIC_ZONE_META_KEY,
    });
    // Solo i cicli delle forme e dello scudo dipendono anche dallo stato di altre capacità.
    frostView.observe(items,sceneEpoch);
    natureView.observe(items,sceneEpoch);
    windView.observe(items,sceneEpoch);
    silkView.observe(items,sceneEpoch);
    hand?.sync();
    spirits?.sync();
    frostView.tick(sceneMetadata?.[SCENE_STATE_KEY]);
    for (const { id,quiet,refresh,fadeMs } of [...terrainView.reconcile(lifecycles,shownLifecycles,sceneEpoch,items),
      ...windView.stale(lifecycles,shownLifecycles),
      ...wallView.reconcile(lifecycles,shownLifecycles,sceneEpoch),
      ...natureView.reconcile(lifecycles,shownLifecycles),
      ...marshView.stale(lifecycles,shownLifecycles),
      ...frostView.reconcile(lifecycles,shownLifecycles)]) {
      clearLifecycleTimers(id);
      if (refresh) { shownLifecycles.delete(id); undoRehydrationSeq += 1; }
      if (quiet) for (const entry of activeLifecycleVisuals.get(id) || []) delete entry.outro;
      await clearLifecycleVisuals(id,[],false,"",sceneEpoch,fadeMs);
    }
    const liveMonk = new Set(lifecycles.filter(l=>managedMonkLoop(l.featureId)).map(l=>l.lifecycleId));
    for (const [id,shown] of shownLifecycles) {
      if (liveMonk.has(id) || !shown.some(row=>managedMonkLoop(row.spellId) &&
        directionFor(row.spellId)?.phases.some(p=>p.id===row.effectId && p.phase==="loop"))) continue;
      clearLifecycleTimers(id);
      await clearLifecycleVisuals(id,[],false,"",sceneEpoch);
    }
    const singleKey = (id, targetId) => directionFor(id)?.single ? `${id}:${targetId}` : "";
    const shownSingles = new Set(liveLocalItems.map((item) => item.metadata[LOCAL_META])
      .filter((data) => data.mode !== "end").map((data) => singleKey(data.spellId, data.targetId)).filter(Boolean));
    let rendered = 0;
    for (const lifecycle of lifecycles) {
      const { lifecycleId } = lifecycle;
      // What is on screen decides: the bookkeeping of a scene left behind may still list the loop.
      // The film of acid: the cast's own, if this window drew it.
      if (lifecycle.film && localItems.some((item) => item.metadata[LOCAL_META].spellId === lifecycle.spellId
        && lifecycle.targetIds.includes(item.metadata[LOCAL_META].targetId))) continue;
      const shown = shownLifecycles.get(lifecycleId) || [];
      const missing = missingMeteors(lifecycle,shown);
      const missingTarget = shown.length > 0 && (missing || missingGestureLayer(lifecycle, shown) ||
        (lifecycle.targetIds.length > 1 && lifecycle.targetIds.some(id => !shown.some(row => row.targetId === id || row.attachmentId === id))));
      if ((shown.length && !missingTarget) || pendingLifecycleTimers.has(lifecycleId)
        || endedLifecycles.has(lifecycleId)) {
        if (shownLifecycles.has(lifecycleId)) pendingUndoRehydrations.delete(lifecycleId);
        continue;
      }
      if (lifecycle.spellId === "fireball") continue;
      const single = singleKey(lifecycle.featureId, lifecycle.targetIds[0]);
      if (single && shownSingles.has(single)) continue;
      const score = directionFor(lifecycle.featureId || lifecycle.spellId);
      const repeatable = lifecycle.spellId === "freezing-sphere" || missingTarget || single || managedMonkLoop(lifecycle.featureId) || lifecycle.featureId === STARRY || score?.yields;
      let facts = lifecycle.facts;
      if (score?.phases.some(p => p.phase === "loop" && ["failed","affected"].includes(p.when))) {
        const restored = items.filter(t => lifecycle.targetIds.includes(t.id) && (lifecycle.featureId
          ? appliedClassPill(t.metadata?.[ID + "/meta"], lifecycle.featureId, lifecycleId, lifecycle.casterId)
          : t.metadata?.[ID + "/meta"]?.[ID + "/spells"]?.some(s => s?.active !== false &&
              s?.spellId === lifecycle.spellId && s.instanceId === lifecycleId && (!s.casterId || s.casterId === lifecycle.casterId))
        )).map(t => t.id);
        facts = { ...facts, affected: restored, restored };
      }
      const built = await buildSceneVisualEvent({
        spellId: lifecycle.featureId || lifecycle.spellId,
        casterId: lifecycle.casterId,
        targetIds: lifecycle.targetIds,
        zoneId: lifecycle.zoneId,
        placementChoice: lifecycle.placementChoice,
        preview: lifecycle.preview,
        facts: lifecycle.featureId === STARRY ? { ...facts, renewed: true } : facts,
        // A single loop, or one that gives way to another clip (yields), may come back more than once.
        resolvedEventId: `rehydrate:${lifecycleId}:${sceneEpoch}${undoRehydrationSeq ? `:u${undoRehydrationSeq}` : ""}${repeatable ? `:${Date.now()}` : ""}`,
        resolvedLifecycleId: lifecycleId,
        mode: "start",
        originEpoch: sceneEpoch,
      });
      if (!isCurrentSceneEpoch(sceneEpoch)) return { rendered, reason: "stale-scene-epoch" };
      const event = built.event;
      if (!event) continue;
      event.layers = rehydrationLayers(event.layers, { hasPreview: !!lifecycle.preview, shown });
      if (!event.layers.length) continue;
      // AN-1: redrawn loops appear now; their phase is the host's clock.
      const redrawnAt = clockNow();
      if (missing && shown.length) event.layers = restoredMeteors(event.layers,missing,
        activeLifecycleVisuals.get(lifecycleId) || [],redrawnAt ?? Date.now());
      if (missingTarget && event.layers.some(l => l.gesture === "orbit"))
        synchronizeOrbit(event.layers, activeLifecycleVisuals.get(lifecycleId), redrawnAt ?? Date.now());
      if (facts?.afterRelease) for (const layer of event.layers)
        if (layer.terrainHand && layer.hold && layer.outro?.duration)
          layer.delay = layer.outro.duration + (redrawnAt === null ? 0 : PREPARE_MS);
      if (redrawnAt !== null) {
        const firstGrip = !facts?.afterRelease && event.layers.some(l=>l.terrainHand && l.hold && !l.restored);
        const growing = event.layers.some(l=>l.revWall && l.hold && !l.restored);
        event.startAt = redrawnAt + (firstGrip ? PREPARE_MS : growing ? openingLead({short:true}) : 0);
      }
      schedule(() => renderEvent(event), 0, lifecycleId);
      pendingUndoRehydrations.delete(lifecycleId);
      if (single) shownSingles.add(single);
      rendered += 1;
    }
    return { rendered };
  } catch (error) {
    console.warn("[embers-matched] rehydration:", error?.message || error);
    return { rendered: 0, reason: "error" };
  } finally {
    rehydrationRunning = false;
    if (rehydrationQueued) {
      rehydrationQueued = false;
      scheduleRehydration(0);
    }
  }
}

// Undo and removal of a zone or a max-HP condition may not carry a spell pill.
// Only watch anchors that live outside the normal spell/concentration lifecycle.
function pruneDetachedLayers(items) {
  if (!Array.isArray(items)) return;
  for (const [id, view] of portraitViews) {
    const exempt = seesThrough(items, view);
    if (exempt === view.exempt) continue;
    view.exempt = exempt;
    if (exempt) {
      for (const entry of activeLifecycleVisuals.get(id) || []) void deleteLocalItem(entry.itemId, entry.sceneEpoch);
    } else {
      undoRehydrationSeq += 1;
      scheduleRehydration(110);
    }
  }
  // Recheck local authorisation when a token disappears during a clip. No outro
  // and no fade at a concealed position. A later return can only restore a live loop.
  for (const [id, video] of guardedVideos) {
    // A removed zone or piece may finish its exit locally. A hidden one, or
    // an actor who no longer passes the visibility check, still cuts at once.
    const ids = video.exitZone && !items.some(t => t.id === video.exitZone)
      ? video.ids.filter(id => id !== video.exitZone) : video.ids;
    if (publicAnchors(items, ids) && (!video.personal ||
      (video.player && visualOwner(items.find(t => t.id === video.personal)) === video.player))) continue;
    if (video.lifecycleId) {
      if (obscuredLifecycles.size >= MAX_RENDERED_EVENTS) obscuredLifecycles.delete(obscuredLifecycles.keys().next().value);
      obscuredLifecycles.set(video.lifecycleId, video.ids);
    }
    void deleteLocalItem(id, video.epoch);
  }
  for (const [id, ids] of obscuredLifecycles) {
    if (!publicAnchors(items, ids)) continue;
    obscuredLifecycles.delete(id);
    undoRehydrationSeq += 1;
    scheduleRehydration(80);
  }
  for (const [lifecycleId, entries] of activeLifecycleVisuals) {
    for (const entry of entries) {
      if (entry.beacon && !entry.leaving && !holdsBeacon(items.find(t => t.id === entry.targetId),entry.beacon,entry.markSpell)) {
        leave(entry);
        continue;
      }
      if (entry.sickness && !entry.leaving && !holdsPoison(items.find(t=>t.id===entry.targetId),lifecycleId)) {
        leave(entry);
        continue;
      }
      if (entry.frost && !entry.leaving && !holdsFrost(items,entry.frost) && !entry.passing) {
        entry.passing=true;
        scheduleIndependent(() => { if (entry.passing) leave(entry,0); },clockNow() === null ? 0 : PREPARE_MS);
      } else if (entry.passing && holdsFrost(items,entry.frost)) entry.passing=false;
      if (entry.forceWall && !entry.leaving && holdMissingWall(entry, items, scheduleIndependent,
        () => activeLocalVideoIds.has(entry.itemId) && isCurrentSceneEpoch(entry.sceneEpoch)
          && !endedLifecycles.has(lifecycleId), leave)) continue;
      if (entry.jet && !entry.leaving) {
        const flow = jetPose(zoneRootVisual(items,lifecycleId,SPELL_STATIC_ZONE_META_KEY)?.preview);
        const root = items.find(item=>item.id===entry.zoneId);
        if (flow && root) {
          // attachedTo carries a translating root. Only a new bearing or a
          // change of origin relative to that root requires an immediate cut.
          const x=flow.start.x-(root.position?.x || 0), y=flow.start.y-(root.position?.y || 0);
          if (Math.abs(entry.jet.rotation-flow.rotation)>.001 || Math.hypot(entry.jet.x-x,entry.jet.y-y)>.01) {
            const last=entry.jet;
            const next=entry.jet={x,y,rotation:flow.rotation};
            void OBR.scene.local.updateItems([entry.itemId],drafts=>{
              if (!drafts[0] || entry.jet!==next || entry.leaving || !isCurrentSceneEpoch(entry.sceneEpoch)) return;
              drafts[0].position={...flow.start};
              drafts[0].rotation=flow.rotation;
            }).catch(()=>{ if (entry.jet===next) entry.jet=last; });
          }
        }
      }
      if (entry.gate && !entry.leaving) turnGate(OBR.scene.local, entry, items, scheduleIndependent,
        () => activeLocalVideoIds.has(entry.itemId) && isCurrentSceneEpoch(entry.sceneEpoch));
      if (entry.curtain && !entry.leaving) resizeCurtain(OBR.scene.local,entry,items,
        () => activeLocalVideoIds.has(entry.itemId) && isCurrentSceneEpoch(entry.sceneEpoch));
      if (entry.gesture && !entry.leaving) {
        const owner = items.find(t => t.id === entry.attachmentId);
        const stale = staleGesture(lifecycleId, entry, owner);
        if (stale && entry.orbit && !entry.spent) {
          // A concealed target can suppress the shot. Spend the star anyway.
          entry.spent = true;
          scheduleIndependent(() => { if (entry.spent) leave(entry, 0); }, PREPARE_MS + 450);
        } else if (stale && !entry.orbit) {
          leave(entry);
          scheduleRehydration(PREPARE_MS + 150);
        } else if (!stale && entry.spent) entry.spent = false;
      }
      // Changing constellation keeps the same instance, including on Undo.
      if (entry.star && !entry.leaving) {
        const expected = starryLoop(items.find(item => item.id === entry.attachmentId), lifecycleId);
        if (expected && expected !== entry.star) {
          leave(entry);
          scheduleRehydration(0);
        }
      }
      if (entry.privateWizardAnchors && !privateWizardAnchorsVisible(items, entry.privateWizardAnchors)) {
        void deleteLocalItem(entry.itemId, entry.sceneEpoch);
        continue;
      }
      if (entry.hand && !entry.leaving && items.find(t => t.id === entry.hand)?.metadata?.["com.thebigpicture.initiative/flameThrown"] === entry.held) {
        // The throw's own clip takes the flame from the hand: the loop waits for it.
        if (clockNow() === null) leave(entry);
        else if (!entry.thrown) { entry.thrown = true; scheduleIndependent(() => leave(entry), PREPARE_MS); }
      }
      if (entry.lightOwner && !entry.leaving) {
        const source = items.find(t => t.id === entry.lightOwner)?.metadata?.["com.thebigpicture.initiative/lightVisual"];
        const active = items.find(t => t.id === entry.lightOwner)?.metadata?.["com.thebigpicture.initiative/meta"]?.["com.thebigpicture.initiative/spells"];
        if (!active?.some(s => s.instanceId === entry.lightInstance) || source?.instanceId !== entry.lightInstance || source.covered || source.targetId !== entry.targetId
            || !items.some(t => t.id === entry.targetId && t.visible !== false)) {
          leave(entry, entry.fadeOutMs || DEFAULT_END_FADE_MS);
        }
      }
      if (entry.heldId && !entry.leaving && !activeHeld(items.find(t => t.id === entry.heldId), entry.held)) {
        // The acid has burned, or was washed off: its film goes out.
        leave(entry);
      }
      if (entry.leaving) continue;
      if (entry.wisp) {
        const lights = dancingState(items,entry.wisp.owner,lifecycleId);
        if (lights?.shape !== entry.wisp.shape || !lights.slots.some(s=>s.id===entry.targetId && s.i===entry.wisp.slot)) {
          leave(entry,0);
          continue;
        }
      }
      if (entry.deposit) {
        const signature = groundSignature(items,entry.deposit.owner,lifecycleId);
        if (signature !== entry.deposit.signature) {
          leave(entry,0);
          if (signature !== null) {
            undoRehydrationSeq += 1;
            scheduleRehydration(110);
          }
          continue;
        }
      }
      if (entry.zoneId && entry.fadeOutMs && entry.elemental && !items.some((t) => t.id === entry.zoneId)) {
        leave(entry);
        continue;
      }
      if ((entry.zoneId && !items.some(t => t.id === entry.zoneId && !t.metadata?.["com.thebigpicture.initiative/spellSource"]?.covered))
          || (entry.reductionId && !activeHarm(items.find(t => t.id === entry.reductionId)))) {
        leave(entry, entry.fadeOutMs || DEFAULT_END_FADE_MS);
      }
    }
  }
}

// Observe committed map positions on each client. No movement, attacks or visibility
// information are written back to the scene. The trail is silent on a fresh snapshot.
function movementObserver() {
  let previous = new Map(), covered = new Set(), epoch;
  let forms = "";
  const windTrail = async (token, old, current, now) => {
    const turn = (await OBR.scene.getMetadata())?.[SCENE_STATE_KEY];
    const rotation = windStep(token,old,turn);
    if (rotation===null || !isCurrentSceneEpoch(current)) return;
    const eventId = wind+":"+token.id+":"+now;
    const {event} = await buildSceneVisualEvent({spellId:wind,casterId:token.id,targetIds:[],
      resolvedEventId:eventId,resolvedLifecycleId:eventId,facts:{rotation},originEpoch:current});
    if (event && isCurrentSceneEpoch(current)) return renderEvent({...event,startAt:clockNow()});
  };
  // Flaming Sphere: its zone moves at once; the ground between the two places keeps burning a moment, and the sphere
  // faces the way it went.
  const rolled = (items, next, current) => {
    for (const root of items || []) {
      const zone = root.metadata?.[SPELL_STATIC_ZONE_META_KEY];
      if (zone?.spellId !== "flaming-sphere" || String(zone.role || "root") !== "root" || !zone.instanceId) continue;
      const place = zoneRootVisual(items, zone.instanceId, SPELL_STATIC_ZONE_META_KEY)?.preview;
      if (!place?.start) continue;
      const to = place.end && ["square", "rectangle"].includes(place.type)
        ? { x: (place.start.x + place.end.x) / 2, y: (place.start.y + place.end.y) / 2 } : { ...place.start };
      const from = epoch === current && previous.get(zone.instanceId);
      next.set(zone.instanceId, to);
      if (!from || Math.hypot(to.x - from.x, to.y - from.y) < 1) continue;
      const now = Date.now(), rotation = Math.atan2(to.y - from.y, to.x - from.x) * 180 / Math.PI;
      const loops = (activeLifecycleVisuals.get(zone.instanceId) || []).filter((entry) => entry.loop && !entry.leaving).map((entry) => entry.itemId);
      if (loops.length) void OBR.scene.local.updateItems(loops, (drafts) => { for (const draft of drafts) draft.rotation = rotation; }).catch(() => {});
      void buildSceneVisualEvent({ spellId: zone.spellId, casterId: zone.casterId, targetIds: [],
        resolvedEventId: zone.instanceId + ":trail:" + now, resolvedLifecycleId: zone.instanceId + ":trail:" + now,
        facts: { cue: "trail", from: { x: from.x, y: from.y }, to }, originEpoch: current,
      }).then(({ event }) => {
        if (event && isCurrentSceneEpoch(current)) return renderEvent({ ...event, startAt: clockNow() });
      }).catch((error) => console.warn("[spell] trail", error));
    }
  };
  return (items,undo) => {
    const current = currentSceneEpoch();
    const signature = monkSignature(items);
    if (signature!==forms && (forms || signature!=="[]")) scheduleRehydration(280);
    forms = signature;
    const next = new Map(), blocked = new Set();
    for (const token of items || []) {
      if (token.metadata?.["com.thebigpicture.initiative/spellSource"]?.covered) blocked.add(token.id);
      if (!token.position || token.visible === false || token.layer !== "CHARACTER") continue;
      if (token.metadata?.[ID+"/meta"]?.pcAttackState?.monkTurn?.bonus==="wind") {
        const key=wind+":"+token.id, prev=epoch===current && previous.get(key);
        const point={...token.position,last:prev?.last || 0};
        next.set(key,point);
        if (!undo && prev && Date.now()-point.last>1300 && Math.hypot(point.x-prev.x,point.y-prev.y)>=1) {
          point.last=Date.now();
          void windTrail(token,prev,current,point.last).catch(error=>console.warn("[monaco] Passo",error));
        }
      }
      const spells = token.metadata?.["com.thebigpicture.initiative/meta"]?.["com.thebigpicture.initiative/spells"];
      const spell = Array.isArray(spells) && spells.find(s => s.spellId === "xanathar-colpo-dello-zefiro" && s.casterId === token.id);
      if (!spell?.instanceId) continue;
      const old = epoch === current && previous.get(spell.instanceId);
      const now = Date.now();
      const last = old?.last || 0;
      const pos = { ...token.position, last };
      next.set(spell.instanceId, pos);
      if (!old || last + 1150 > now || Math.hypot(pos.x - old.x, pos.y - old.y) < 1) continue;
      pos.last = now;
      const rotation = Math.atan2(pos.y - old.y, pos.x - old.x) * 180 / Math.PI;
      void buildSceneVisualEvent({ spellId: spell.spellId, casterId: token.id, targetIds: [],
        resolvedEventId: spell.instanceId + ":move:" + now, resolvedLifecycleId: spell.instanceId,
        facts: { cue: "move", rotation }, originEpoch: current,
      }).then(({ event }) => {
        if (event && isCurrentSceneEpoch(current)) return renderEvent({ ...event, startAt: clockNow() });
      }).catch(error => console.warn("[spell] trail", error));
    }
    rolled(items, next, current);
    if (epoch === current && [...covered].some(id => !blocked.has(id))) scheduleRehydration(110);
    previous = next;
    covered = blocked;
    epoch = current;
  };
}

export function mountEmbersMatchedVisualRenderer() {
  if (unsubscribe) return true;
  startTransientVisualSweeper();
  setupSceneEpochSubscription();
  hand = pausedPiece("arcane-hand") ? null : mountHand(OBR,{
    buildLocalVideoItem, enabled:animationsEnabled, own:id=>activeLocalVideoIds.add(id),
    remove:itemId=>leave({itemId,sceneEpoch:currentSceneEpoch()},0), clockNow,
    motion:layer=>hostAnimation()?.handMotion?.(layer) || [],
  });
  spirits = mountSpirits(OBR,{
    allowSpell: id => !pausedPiece(id),
    buildImage, buildLocalVideoItem, enabled:animationsEnabled, own:id=>activeLocalVideoIds.add(id),
    remove:(itemId,fade)=>leave({itemId,sceneEpoch:currentSceneEpoch()},fade), clockNow,
  });
  sensor = mountSensor(OBR,{
    buildImage, enabled:animationsEnabled, own:id=>activeLocalVideoIds.add(id),
    remove:(itemId,fade)=>leave({itemId,sceneEpoch:currentSceneEpoch()},fade),
  });
  const stopHits = hostAnimation() ? OBR.broadcast.onMessage(IMPACT_CHANNEL, receiveImpacts) : null;
  const stopClips = OBR.broadcast.onMessage(EMBERS_MATCHED_VISUAL_CHANNEL, (event) => {
    const data = event?.data;
    if (!data) return;
    const localEpoch = currentSceneEpoch();
    if (!isCurrentSceneEpoch(localEpoch)) return;
    if (data.type === EMBERS_MATCHED_VISUAL_UNDO_EVENT_TYPE) {
      void applyUndoVisualReconciliation({ ...data, sceneEpoch: localEpoch })
        .catch((error) => console.warn("[embers-matched] undo reconcile:", error?.message || error));
      return;
    }
    if (data.personalCue) {
      void renderPersonalCue(data, localEpoch).catch(error => console.warn("[party] effetto privato:", error?.message || error));
      return;
    }
    if (typeof data.mirrorLoss==="string") {
      void spirits?.loss(data.mirrorLoss);
      return;
    }
    if (data.privateCue) {
      void resolveRogueCue(data, localEpoch, buildSceneVisualEvent).then(renderEvent)
        .catch(error => console.warn("[ladro] effetto privato:", error?.message || error));
      return;
    }
    const localEvent = { ...data, sceneEpoch: localEpoch };
    const scheduleEvent = hasOneShotLayers(localEvent) ? scheduleIndependent : schedule;
    scheduleEvent(() => renderEvent(localEvent), 0, localEvent?.lifecycleId);
  });
  const track = movementObserver();
  const stride = mountStride(OBR, { buildImage, native: !!hostAnimation(), enabled: animationsEnabled, epoch: currentSceneEpoch });
  const stopStrideOption = runtimeOptionsService.subscribe?.(selectEmbersAnimationsEnabled, stride.option, { emitCurrent: false });
  const water = hostAnimation()?.escapeView?.listen(OBR, {
    current:currentSceneEpoch, clock:clockNow,
    active:id => {
      const sphere = a => a?.some(v => v.loop && !v.leaving && v.effectId?.startsWith("s-water-orb-A--"));
      if (id) return sphere(activeLifecycleVisuals.get(id));
      for (const list of activeLifecycleVisuals.values()) if (sphere(list)) return true;
      return false;
    },
    show:(args,at) => {
      void buildSceneVisualEvent(args).then(({event}) => {
        if (event && isCurrentSceneEpoch(args.originEpoch)) return renderEvent({...event,startAt:at});
      }).catch(error => console.warn("[sfera] uscita",error));
    },
  });
  const watchMeteors = meteorObserver({
    schedule:scheduleIndependent, pending:id => pendingLifecycleTimers.has(id),
    entries:id => activeLifecycleVisuals.get(id) || [], leave, rehydrate:() => scheduleRehydration(0),
  });
  let knownSceneItemIds = null, knownLights = "";
  let visibility = new Map(), visibilityEpoch = currentSceneEpoch();
  const stopThaw = OBR.scene.onMetadataChange?.(metadata => {
    outsideView.state(metadata);
    sensor?.changed();
    endThrownBlades(metadata?.[SCENE_STATE_KEY]);
    if (frostView.tick(metadata?.[SCENE_STATE_KEY])) scheduleRehydration(40);
  });
  const stopAnchors = OBR.scene.items?.onChange?.((items, meta) => {
    stride.observe(items, meta);
    outsideView.items(items);
    sensor?.changed();
    watchMeteors(items,currentSceneEpoch());
    if (wallView.observe(items,SPELL_STATIC_ZONE_META_KEY,currentSceneEpoch(),meta?.origin==="undo"))
      scheduleRehydration(30);
    if (frostView.observe(items,currentSceneEpoch()))
      scheduleIndependent(() => scheduleRehydration(0),meta?.origin==="undo" ? 100 : 1800);
    silkView.observe(items,currentSceneEpoch(),meta?.origin==="undo");
    const marsh = marshView.observe(items,currentSceneEpoch(),meta?.origin==="undo",activeLifecycleVisuals.keys());
    for (const id of marsh.removed || []) {
      clearLifecycleTimers(id);
      void clearLifecycleVisuals(id,[],false,"",currentSceneEpoch());
    }
    if (marsh.added) scheduleIndependent(() => scheduleRehydration(0),meta?.origin==="undo" ? 90 : 1600);
    if (terrainView.observe(items,SPELL_STATIC_ZONE_META_KEY,currentSceneEpoch(),meta?.origin==="undo"))
      scheduleRehydration(110);
    if (windView.observe(items,currentSceneEpoch())) {
      undoRehydrationSeq += 1;
      scheduleRehydration(50);
    }
    pruneDetachedLayers(items);
    const flora=natureView.observe(items,currentSceneEpoch(),meta?.origin==="undo");
    if (flora==="cast") scheduleIndependent(()=>scheduleRehydration(0),2100);
    else if (flora) scheduleRehydration(110);
    water?.observe(items,meta);
    track(items,meta?.origin==="undo");
    // A cast entirely concealed at launch never sent this client an event. When its
    // participants become visible again only their currently active loops may return.
    if (Array.isArray(items)) {
      const epoch = currentSceneEpoch();
      const lights = lightsSignature(items);
      if (knownLights !== lights) {
        knownLights = lights;
        if (lights) { undoRehydrationSeq += 1; scheduleRehydration(110); }
      }
      if (epoch !== visibilityEpoch) { visibility.clear(); visibilityEpoch = epoch; }
      const next = new Map(items.filter(t => {
        if (t.layer === "CHARACTER") return true;
        if (t.layer === "PROP" && ["spiritual-weapon","phb2014-rampicante-afferrante"].includes(t.metadata?.[ID+"/spellBoardToken"]?.spellId)) return true;
        const zone = t.metadata?.[SPELL_STATIC_ZONE_META_KEY];
        return zone && (zone.role || "root") === "root" && (directionFor(zone.spellId)?.marsh || directionFor(zone.spellId)?.silk || isRevZone(zone.spellId) || directionFor(zone.spellId)?.rev==="Nature");
      })
        .map(t => [t.id, publicToken(t) ? String(visualOwner(t) || "public") : ""]));
      if ([...next].some(([id, owner]) => owner && visibility.has(id) && visibility.get(id) !== owner)) {
        undoRehydrationSeq += 1;
        scheduleRehydration(110);
      }
      visibility = next;
    }
    if (meta?.origin === "undo" && Array.isArray(items)) {
      const added = Array.isArray(meta?.diff?.added)
        ? meta.diff.added
        : knownSceneItemIds
          ? items.filter((item) => item?.id && !knownSceneItemIds.has(item.id)).map((item) => item.id)
          : null;
      const restoredIds = undoRestoredZoneLifecycleIds(items, added, {
        zoneMetaKey: SPELL_STATIC_ZONE_META_KEY,
        isSpellVisual: isMatchedSpellVisualSpell,
        isFeatureVisual: isMatchedClassFeatureVisual,
      });
      if (restoredIds.length) {
        for (const lifecycleId of restoredIds) unlockRestoredLifecycle(lifecycleId, [], false);
        undoRehydrationSeq += 1;
        scheduleRehydration(60);
      }
    }
    if (pendingUndoRehydrations.size > 0) {
      const now = Date.now();
      for (const [id, expiresAt] of pendingUndoRehydrations) {
        if (expiresAt <= now) pendingUndoRehydrations.delete(id);
      }
      if (pendingUndoRehydrations.size > 0) scheduleRehydration(0);
    }
    if (Array.isArray(items)) {
      knownSceneItemIds = new Set(items.map((item) => item?.id).filter(Boolean));
    }
  });
  unsubscribe = () => {
    stopStrideOption?.();
    stride.stop();
    hand?.dispose();
    hand=null;
    spirits?.dispose();
    spirits=null;
    sensor?.stop();
    sensor=null;
    stopHits?.(); stopClips?.(); water?.stop(); stopAnchors?.(); stopThaw?.();
  };
  // Every client follows the scene itself: on players the shared scene epoch is not driven by the
  // GM-only mutation service, so a scene change would otherwise leave the previous scene's state.
  if (!sceneReadyUnsubscribe && typeof OBR.scene?.onReadyChange === "function") {
    sceneReadyUnsubscribe = OBR.scene.onReadyChange((ready) => {
      if (ready) scheduleRehydration();
      else resetRendererStateForSceneUnload();
    });
  }
  scheduleRehydration();
  return true;
}

export async function unmountEmbersMatchedVisualRenderer() {
  const trackedVideoIds = [...activeLocalVideoIds];
  if (rehydrationTimer != null) clearTimeout(rehydrationTimer);
  rehydrationTimer = null;
  sceneReadyUnsubscribe?.();
  sceneReadyUnsubscribe = null;
  unsubscribe?.();
  unsubscribe = null;
  epochUnsubscribe?.();
  epochUnsubscribe = null;
  stopTransientVisualSweeper();
  resetRendererStateForSceneUnload();
  const ownedItems = await OBR.scene.local.getItems(
    (item) => !!item?.metadata?.[LOCAL_META],
  ).catch(() => []);
  const cleanupIds = [...new Set([
    ...trackedVideoIds,
    ...ownedItems.map((item) => String(item?.id || "").trim()).filter(Boolean),
  ])];
  if (cleanupIds.length) await OBR.scene.local.deleteItems(cleanupIds).catch(() => {});
}
