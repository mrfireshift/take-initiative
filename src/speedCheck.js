import { tokenPortraitUrl } from "./tokenPortraitCore.js";
import OBR from "@owlbear-rodeo/sdk";
import { secondStory } from "./rogueThief.js";
import { ETHEREAL } from "./rangerHorizon.js";
import { ID } from "./constants.js";
import { getInitiativeCard, loadInitiativeCard } from "./initiativeCards.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { dragonFlight } from "./druidStars.js";
import { STARRY } from "./druidOptions.js";
import { STORMBORN, stormFlight } from "./clericOptions.js";
import { classFeaturePassiveMovementMechanics } from "./classFeatureCore.js";
import { getConditionInstances } from "./conditions.js";
import { ambushMovement } from "./rangerGloom.js";
import { monsterSpeedsMovementInstance } from "./monsterProfileCore.js";
import {
  proneStandingCostMeters,
  resolveConditionSpeed,
} from "./conditionSpeedCore.js";
import { readSceneItemsSnapshot, subscribeSceneItemChanges } from "./sceneItemEvents.js";
import { suppressMovementHistory } from "./history.js";
import { aimLimitsMovement } from "./rogueAim.js";
import { companionOf } from "./rangerCompanionLink.js";
import { landRunAfter } from "./rangerPrimalCharge.js";
import { consoleDashCount, consoleMovementCost, consolePounce } from "./pcAttackTurnDashCore.js";
import { getSpellBoardTokenRule, SPELL_BOARD_TOKEN_META_KEY } from "./spellBoardTokenCore.js";
import { currentSceneEpoch, isCurrentSceneEpoch, subscribeSceneEpoch } from "./sceneEpoch.js";
import {
  advanceSpeedCycle,
  buildSpeedCheckSnapshot,
  countSpeedLimitCrossings,
  climbingMovementCostMultiplier,
  elevationMovementCells,
  measureSquareGridCells,
  limitedMovementRejection,
  SPEED_CHECK_METERS_PER_CELL,
  movementCostForSegment,
  resolveSpeedCheckTurn,
  retreatSpeedCycle,
  reversedPathStart,
  shouldRetreatSpeedMovement,
  speedSnapshotForPlayers,
  speedWarningDestination,
  startingMovementMode,
} from "./speedCheckCore.js";
import { normalizeElevation } from "./distance3dCore.js";
import { floorRebased } from "./floorFlightCore.js";
import { activeBossSeamTerrainAreas, bossSeamTerrainSourceItems } from "./bossSeamTerrainCore.js";
import { ghostTerrain, usesGhostTerrain } from "./ghostTerrain.js";
import { wildTerrainAreas, wildTerrainSources } from "./barbarianWildTerrain.js";
import { activePrimalBlizzardTerrainAreas, primalBlizzardTerrainCenter, primalBlizzardTerrainSources } from "./bossAuraTerrainCore.js";
import { getSpatialSceneSnapshotService } from "./spatialSceneSnapshot.js";
import {
  SPELL_STATIC_ZONE_META_KEY,
  translatedZoneArea,
} from "./spellStaticZoneCore.js";
import { runtimeOptionsService, startRuntimeOptions } from "./options/optionsRuntime.js";
import { selectMovementReminderEnabled } from "./options/optionsSelectors.js";
import {
  METADATA_OWNERSHIP,
  writeRoomMetadataKey,
} from "./metadataKeyScoped.js";

const META_KEY = ID + "/meta";
const SPELLS_META_KEY = ID + "/spells";
const STATE_KEY = ID + "/state";
const SPEED_WARNING_CHANNEL = ID + "/speed-warning";
const SPEED_WARNING_MODAL_ID = ID + "/speed-warning-modal";
const SPEED_DRAG_CHANNEL = ID + "/speed-drag";
const SPEED_STATE_CHANNEL = ID + "/speed-state";
const SPEED_CHECK_CONTROL_KEY = METADATA_OWNERSHIP.SPEED_CHECK_CONTROL.key;
const SPEED_CHECK_META_FIELD = "speedCheckMovement";
const ELEVATION_META_FIELD = "elevation";
const CLIMBING_META_FIELD = "climbing";
const SPEED_CHECK_META_VERSION = 2;
const MAX_MOVEMENT_SEGMENTS = 500;

function isMovementReminderEnabled() {
  try {
    return runtimeOptionsService.get(selectMovementReminderEnabled) !== false;
  } catch {
    return true;
  }
}


let movementState = null;
let movementStatePromise = null;
let movementStatePrefetch = null;
let currentTurn = null;
let movementQueue = Promise.resolve();
let processorEnabled = false;
let speedCheckEnabled = false;
let movementLimitEnabled = false;
let warningLayerPromise = null;
let speedWarningBroadcastQueue = Promise.resolve();
let speedWarningSequence = 0;
let speedDragListenerMounted = false;
let speedStateListenerMounted = false;
let speedMetadataListenerMounted = false;
let speedCheckControlMounted = false;
let speedCheckControlAuthority = false;
let speedCheckControlUpdatedAt = 0;
let speedCheckControlWriteQueue = Promise.resolve();
let remoteMovementSnapshot = null;
// The GM publishes the new turn's movement as soon as it changes the turn, which reaches the players before the turn
// itself (metadata arrive ~1 s later). The latest snapshot for a turn not reached yet waits here, so a player does not
// ask every client for it once the turn arrives (audit online, ON-13).
let earlyRemoteMovementSnapshot = null;
let movementPersistQueue = Promise.resolve();
let movementGeneration = 0;
let speedSceneListenerMounted = false;
const trackedDrags = new Map();
const rejectedMovementRollbacks = new Map();
const rejectedElevationRollbacks = new Map();
const suppressedElevationResets = new Map();
const movementStateListeners = new Set();
const speedCheckEnabledListeners = new Set();
const pendingMovementOrigins = new Map();
// A spell's token that moves on its caster's turn (Mano arcana): its own movement budget, apart from the caster's.
let boardTokenMovementState = null;
let boardTokenMovementPromise = null;
const boardTokenMoverChecks = new Map();

function isCurrentSpeedOperation(sceneEpoch, generation) {
  return isCurrentSceneEpoch(sceneEpoch) && generation === movementGeneration;
}

function invalidateSpeedMovementRuntime({ clearTurn = false } = {}) {
  movementGeneration += 1;
  movementState = null;
  movementStatePromise = null;
  movementStatePrefetch = null;
  remoteMovementSnapshot = null;
  earlyRemoteMovementSnapshot = null;
  pendingMovementOrigins.clear();
  boardTokenMovementState = null;
  boardTokenMovementPromise = null;
  boardTokenMoverChecks.clear();
  trackedDrags.clear();
  rejectedMovementRollbacks.clear();
  rejectedElevationRollbacks.clear();
  suppressedElevationResets.clear();
  if (clearTurn) currentTurn = null;
}

function mountSpeedSceneLifecycle() {
  if (speedSceneListenerMounted) return;
  speedSceneListenerMounted = true;
  subscribeSceneEpoch(({ phase }) => {
    if (phase !== "unload") return;
    invalidateSpeedMovementRuntime({ clearTurn: true });
    notifyMovementState();
  });
}

function notifySpeedCheckEnabled() {
  for (const listener of speedCheckEnabledListeners) {
    try { listener(speedCheckEnabled); } catch {}
  }
}

function applySpeedCheckEnabled(enabled) {
  const next = !!enabled;
  if (speedCheckEnabled === next) return false;
  speedCheckEnabled = next;
  invalidateSpeedMovementRuntime();
  notifySpeedCheckEnabled();
  notifyMovementState();
  if (next && processorEnabled) {
    void ensureSpeedCheckMovementState().catch((error) => {
      console.warn("[speed-check] state activation:", error?.message || error);
    });
  }
  return true;
}

function applySpeedCheckControlMetadata(metadata) {
  const control = metadata?.[SPEED_CHECK_CONTROL_KEY];
  if (!control || typeof control.enabled !== "boolean") return false;
  const updatedAt = Math.max(0, Math.floor(Number(control.updatedAt) || 0));
  if (updatedAt < speedCheckControlUpdatedAt) return false;
  speedCheckControlUpdatedAt = updatedAt;
  return applySpeedCheckEnabled(control.enabled);
}

function persistSpeedCheckEnabled(enabled) {
  if (!speedCheckControlAuthority) return;
  const updatedAt = Math.max(Date.now(), speedCheckControlUpdatedAt + 1);
  speedCheckControlUpdatedAt = updatedAt;
  const payload = { version: 1, enabled: !!enabled, updatedAt };
  const write = () => writeRoomMetadataKey(
    OBR.room,
    METADATA_OWNERSHIP.SPEED_CHECK_CONTROL,
    payload,
    { runtime: "speedCheck" },
  );
  speedCheckControlWriteQueue = speedCheckControlWriteQueue.then(write, write);
  void speedCheckControlWriteQueue.catch((error) => {
    console.warn("[speed-check] activation sync:", error?.message || error);
  });
}

export function subscribeSpeedCheckEnabled(listener, { emitCurrent = true } = {}) {
  if (typeof listener !== "function") return () => {};
  speedCheckEnabledListeners.add(listener);
  if (emitCurrent) listener(speedCheckEnabled);
  return () => speedCheckEnabledListeners.delete(listener);
}

export async function mountSpeedCheckEnabledSync({ authority = false } = {}) {
  speedCheckControlAuthority = authority === true;
  if (!speedCheckControlMounted) {
    speedCheckControlMounted = true;
    OBR.room.onMetadataChange((metadata) => {
      applySpeedCheckControlMetadata(metadata);
    });
  }
  const metadata = await OBR.room.getMetadata().catch(() => ({}));
  applySpeedCheckControlMetadata(metadata);
  return speedCheckEnabled;
}

function broadcastSpeedWarning(payload, destination = "ALL") {
  if (!isMovementReminderEnabled()) return Promise.resolve();
  const warning = {
    type: "show-speed-warning",
    ...payload,
    warningId: `${String(payload?.turnKey || currentTurn?.turnKey || "movement")}:${++speedWarningSequence}`,
    createdAt: Date.now(),
  };
  const send = () => OBR.broadcast.sendMessage(
    SPEED_WARNING_CHANNEL,
    warning,
    { destination },
  );
  speedWarningBroadcastQueue = speedWarningBroadcastQueue.then(send, send);
  return speedWarningBroadcastQueue.catch(() => {});
}

function emitMovementSnapshot(snapshot) {
  for (const listener of movementStateListeners) {
    try { listener(snapshot); } catch {}
  }
}

function broadcastMovementSnapshot(snapshot) {
  if (!processorEnabled) return;
  const send = (data, destination) => {
    void OBR.broadcast.sendMessage(SPEED_STATE_CHANNEL, {
      type: "speed-state",
      snapshot: data,
    }, { destination }).catch(() => {});
  };
  const forPlayers = speedSnapshotForPlayers(snapshot);
  if (forPlayers === snapshot) {
    send(snapshot, "ALL");
    return;
  }
  // The GM's own pages (the compact tab) keep all of it.
  send(snapshot, "LOCAL");
  send(forPlayers, "REMOTE");
}

function requestMovementSnapshot(turnKey = currentTurn?.turnKey || "") {
  void OBR.broadcast.sendMessage(SPEED_STATE_CHANNEL, {
    type: "request-speed-state",
    turnKey: String(turnKey || ""),
  }, { destination: "ALL" }).catch(() => {});
}

// The dashes registered in the attack console (Azioni → Scatto) count with the panel's own: its count and the limit of
// the movement read this snapshot. They live in the actor's console state, so a History Undo takes them back
// (pcAttackTurnDashCore.js); the panel's ＋ and − change only its own.
function movementSnapshot(state, enabled, limited) {
  const extra = Number(state?.actionDashCount) || 0;
  return buildSpeedCheckSnapshot(extra > 0 ? { ...state, dashCount: (Number(state.dashCount) || 0) + extra } : state, enabled, limited);
}

// The console's dashes of the movement turn, read again from the actor's token after a change (or its Undo).
function syncConsoleDashes(state, item) {
  if (!state || state.disabled || state.boardToken) return false;
  const dashes = consoleDashCount(item, state.turnKey);
  const cost = consoleMovementCost(item, state.turnKey);
  const pounce=consolePounce(item,state.turnKey);
  const aim=aimLimitsMovement(item,state.turnKey);
  if (dashes === (Number(state.actionDashCount) || 0) && cost === (state.actionCostMeters || 0)
      && pounce===!!state.instinctivePounce && aim===!!state.steadyAim) return false;
  state.steadyAim=aim;
  state.instinctivePounce=pounce;
  state.actionCostMeters = cost;
  state.actionDashCount = dashes;
  return true;
}

function notifyMovementState() {
  const snapshot = movementSnapshot(
    movementState || currentTurn,
    speedCheckEnabled,
    movementLimitEnabled,
  );
  emitMovementSnapshot(snapshot);
  broadcastMovementSnapshot(snapshot);
}

export function subscribeSpeedCheckState(listener) {
  if (typeof listener !== "function") return () => {};
  movementStateListeners.add(listener);
  const local = movementSnapshot(movementState, speedCheckEnabled, movementLimitEnabled);
  listener(local.available ? local : remoteMovementSnapshot || local);
  return () => movementStateListeners.delete(listener);
}

export function mountSpeedCheckStateBroadcast() {
  mountSpeedSceneLifecycle();
  if (speedStateListenerMounted) return;
  speedStateListenerMounted = true;
  OBR.broadcast.onMessage(SPEED_STATE_CHANNEL, (event) => {
    const data = event?.data;
    if (data?.type === "request-speed-state") {
      const requestedTurnKey = String(data.turnKey || "");
      if (processorEnabled && (!requestedTurnKey || requestedTurnKey === currentTurn?.turnKey)) {
        broadcastMovementSnapshot(movementSnapshot(movementState, speedCheckEnabled, movementLimitEnabled));
      }
      return;
    }
    if (data?.type !== "speed-state" || processorEnabled) return;
    const snapshotTurnKey = String(data.snapshot?.turnKey || "");
    if (currentTurn?.turnKey && snapshotTurnKey !== currentTurn.turnKey) {
      if (snapshotTurnKey && data.snapshot && typeof data.snapshot === "object") {
        earlyRemoteMovementSnapshot = { ...data.snapshot };
      }
      return;
    }
    remoteMovementSnapshot = data.snapshot && typeof data.snapshot === "object"
      ? { ...data.snapshot }
      : null;
    if (remoteMovementSnapshot) emitMovementSnapshot(remoteMovementSnapshot);
  });

  requestMovementSnapshot();

}

function portraitUrl(item) {
  return tokenPortraitUrl(item);
}

function validPoint(value) {
  const x = Number(value?.x);
  const y = Number(value?.y);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

function samePosition(a, b) {
  return !!a && !!b
    && Math.abs((Number(a.x) || 0) - (Number(b.x) || 0)) <= 0.1
    && Math.abs((Number(a.y) || 0) - (Number(b.y) || 0)) <= 0.1;
}

function movementTotalMeters(state) {
  return (Math.max(0, Number(state?.cycle) || 0) * Math.max(0, Number(state?.speedMeters) || 0))
    + Math.max(0, Number(state?.cycleMeters) || 0);
}

function isNonPlayerCreature(item) {
  return String(item?.metadata?.[META_KEY]?.attitude || "").toLowerCase() !== "pc";
}

// The players see the movement of their own side only (velocità dei mostri, D2): not a hidden token's, not an enemy's
// or a neutral's. A token with no attitude is a neutral, as in the tracker.
function isHiddenFromPlayers(item) {
  const attitude = String(item?.metadata?.[META_KEY]?.attitude || "").toLowerCase();
  return item?.visible === false || !["pc", "ally"].includes(attitude);
}

// Who the movement is for follows the token (D2): hidden or shown by the GM, or its attitude edited, during its turn.
function syncMovementAudience(state, item) {
  if (state.disabled) return;
  const hiddenFromPlayers = isHiddenFromPlayers(item);
  const nonPlayerCreature = isNonPlayerCreature(item);
  if (state.hiddenFromPlayers === hiddenFromPlayers && state.nonPlayerCreature === nonPlayerCreature) return;
  Object.assign(state, { hiddenFromPlayers, nonPlayerCreature });
  notifyMovementState();
}

function parseSpeedMeters(rawSpeed) {
  const num = Number(rawSpeed);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 10) / 10;
}

// speedProfile: the card the base speed was read from, where the stat block's other speeds are too (a namesake may have
// it only in the room's registry, not on its token).
// Lot F2-1 of docs/STUDIO_TALENTI.md (decision M3): Mobile's record (featCatalog.js, featFeatureId("mobilita")). After a
// Dash in the turn, difficult terrain costs it no extra movement: the profile is resolved a second time without that
// cost (mobileDashCostMultiplier), and the step's cost picks it while the turn has a Dash, the panel's or the console's.
export const MOBILE_FEATURE_ID = "talento-mobilita";
const MOBILE_DASH_INSTANCE = Object.freeze({ id: "feat-mobile-dash", effectId: MOBILE_FEATURE_ID, condition: "Mobilità", active: true,
  mechanics: Object.freeze({ movement: Object.freeze({ ignoreDifficultTerrain: true }) }) });
const turnDashCount = (state) => (Number(state?.dashCount) || 0) + (Number(state?.actionDashCount) || 0);

function conditionSpeedForItem(item, baseSpeedMeters, preferredMode = "walk", speedProfile = null, turnKey = "") {
  const meta = item?.metadata?.[META_KEY] || {};
  const conditions = meta.conditions || {};
  const spells = meta[SPELLS_META_KEY] || [];
  const card = getInitiativeCard(item);
  const features = getEnabledClassFeatures(card);
  const passiveFeatureInstances = features
    .map((feature) => {
      const movement = feature.id===STORMBORN ? stormFlight(meta.classFeatureState)
        : feature.id===STARRY ? dragonFlight(item)
        : classFeaturePassiveMovementMechanics(feature, card, features, meta.classFeatureState);
      if (!movement) return null;
      return {
        id: `class-feature-passive:${feature.id}`,
        effectId: feature.id,
        condition: feature.name,
        active: true,
        mechanics: { movement },
      };
    })
    .filter(Boolean);
  const statblockSpeeds = monsterSpeedsMovementInstance(speedProfile || card, baseSpeedMeters);
  const instances = [
    ...passiveFeatureInstances,
    ...(statblockSpeeds ? [statblockSpeeds] : []),
    ...ambushMovement(getConditionInstances(conditions),features,item.id,turnKey),
  ];
  const ethereal = instances.some(entry => entry?.effectId === ETHEREAL && entry.active !== false);
  if (ethereal) instances.push({ id: "ethereal-terrain", effectId: ETHEREAL, active: true,
    condition: "Passo Etereo", mechanics: { movement: { ignoreDifficultTerrain: true } } });
  const resolved = { ...resolveConditionSpeed(baseSpeedMeters, instances, spells, preferredMode),
    secondStory: secondStory(features), ethereal };
  if (!features.some((feature) => feature?.id === MOBILE_FEATURE_ID)) return resolved;
  const dashed = resolveConditionSpeed(baseSpeedMeters, [...instances, MOBILE_DASH_INSTANCE], spells, preferredMode);
  return { ...resolved, mobileDashCostMultiplier: dashed.movementCostMultiplier };
}

// FQ-2 of the VTT (docs/STUDIO_FRECCETTE_QUOTA.md): whether a token has a flying speed, from its card, its stat block's
// speeds, its class features, conditions and spells, resolved as for its turn (a blocked flight still counts: it has one).
// A spell's token that is a creature on the map (Mano arcana) flies when its rule says so, as on its caster's turn.
export async function tokenHasFlyingSpeed(item, { checkSupport = false } = {}) {
  const board = item?.metadata?.[SPELL_BOARD_TOKEN_META_KEY];
  if (item?.layer === "PROP" && board?.kind === "spell-board-token") {
    const rule = getSpellBoardTokenRule(board.spellId);
    return rule?.flies === true && Number(rule.movementMeters) > 0;
  }
  const profile = await loadInitiativeCard(item, { hydrate: false }).catch(() => null);
  const baseSpeedMeters = Math.max(0, Number(profile?.speed) || 0);
  const resolved = conditionSpeedForItem(item, baseSpeedMeters, "walk", profile);
  if (checkSupport) {
    const { staysAloft } = await import("./floorFallCore.js");
    return staysAloft(resolved, profile || getInitiativeCard(item), getConditionInstances(item?.metadata?.[META_KEY]?.conditions || {}));
  }
  return (resolved?.movementModes || []).some((mode) => mode?.id === "fly" && Number(mode?.baseSpeedMeters) > 0);
}

async function liveDirectionalMovementModifiers(state) {
  const declared = Array.isArray(state?.directionalCostModifiers)
    ? state.directionalCostModifiers
    : [];
  if (!declared.length) return [];
  const items = await OBR.scene.items.getItems().catch(() => []);
  const byId = new Map(items.map((item) => [String(item?.id || ""), item]));
  const zones = items.filter((item) => (
    item?.metadata?.[SPELL_STATIC_ZONE_META_KEY]?.role === "root"
  ));
  return declared.map((modifier) => {
    const sourceId = String(modifier?.sourceId || "").trim();
    const source = sourceId ? byId.get(sourceId) : null;
    const sourcePosition = validPoint(source?.position);
    if (!sourcePosition) return null;

    const zoneId = String(modifier?.zoneId || "").trim();
    const instanceId = String(modifier?.instanceId || "").trim();
    const zone = zoneId
      ? byId.get(zoneId)
      : instanceId
        ? zones.find((candidate) => {
          const metadata = candidate?.metadata?.[SPELL_STATIC_ZONE_META_KEY];
          return String(metadata?.instanceId || "").trim() === instanceId
            && (!sourceId || String(metadata?.casterId || "").trim() === sourceId);
        })
        : null;
    if ((zoneId || instanceId) && !zone) return null;
    const area = zone ? translatedZoneArea(zone) : undefined;
    if ((zoneId || instanceId) && !area) return null;
    return {
      ...modifier,
      sourcePosition,
      ...(area ? { area } : {}),
    };
  }).filter(Boolean);
}

// Cucitura (Boss Actions): the seams of the current round are difficult terrain for every creature that is not
// immune to it; only the part of a step inside a seam costs more. The items come from the last scene item event
// (no extra read per step): the seam drawing and the boss's seam record both arrive as item changes.
let seamTerrainItems = [];
async function livePrimalBlizzardTerrainModifiers(state) {
  // Use the current full read model: an item event may contain only a changed hero,
  // and no boss event is required before the first movement in a loaded scene.
  const sceneItems=readSceneItemsSnapshot(state.sceneEpoch).items;
  const ghost=usesGhostTerrain(sceneItems.find(i=>i.id===state.itemId)?.metadata?.[META_KEY]);
  if (!ghost && !primalBlizzardTerrainSources(sceneItems).length && !wildTerrainSources(sceneItems).length) return [];
  const spatial = getSpatialSceneSnapshotService();
  // The tracker runs in a different page from the background aura controller.
  // Its own read model must subscribe too, so radius/position edits invalidate the cache.
  spatial.mount();
  const snapshot = await spatial.getSnapshot({ sceneEpoch: state.sceneEpoch });
  if (!snapshot.complete || !spatial.isCurrent(snapshot)) return [];
  const sources = [...primalBlizzardTerrainSources(snapshot.items),...wildTerrainSources(snapshot.items)];
  const bounds = await spatial.ensureBounds(snapshot, sources.map(({ source }) => source), { consumer: "boss-aura-terrain" });
  if (!bounds.complete || !spatial.isCurrent(snapshot)) return [];
  const gridOrigins = new Map(await Promise.all(sources.map(async ({ source }) => {
    const center = primalBlizzardTerrainCenter(bounds.boundsById.get(source.id));
    const origin = center && await OBR.scene.grid.snapPosition(center, 1, true, false).catch(() => center);
    return [source.id, origin];
  })));
  if (!spatial.isCurrent(snapshot)) return [];
  const terrainContext={activeMode:state.activeMode,
    items: snapshot.items, target: snapshot.items.find((item) => item.id === state.itemId),
    movementImmunities: state.movementImmunities || [], boundsById: bounds.boundsById,
    dpi: snapshot.dpiValue, scale: snapshot.scale.parsed, gridOrigins,
  };
  const terrain=[...activePrimalBlizzardTerrainAreas(terrainContext),...wildTerrainAreas(terrainContext)];
  if (ghost) {
    const {readAbsoluteElevation}=await import("./distance3d.js");
    if (!spatial.isCurrent(snapshot)) return [];
    terrain.push(...ghostTerrain(snapshot.items,terrainContext.target,snapshot.dpiValue,readAbsoluteElevation));
  }
  return terrain;
}
async function liveTerrainMovementModifiers(state) {
  if ((Array.isArray(state?.movementImmunities) ? state.movementImmunities : []).includes("difficult-terrain")) return [];
  const blizzard = await livePrimalBlizzardTerrainModifiers(state).catch(() => []);
  if (!seamTerrainItems.length) return blizzard;
  const metadata = await OBR.scene.getMetadata().catch(() => ({}));
  return [...activeBossSeamTerrainAreas(seamTerrainItems, Number(metadata?.[STATE_KEY]?.round)), ...blizzard];
}

function movementResolutionSignature(source) {
  return JSON.stringify({
    baseSpeedMeters: source?.baseSpeedMeters,
    activeMode: source?.activeMode,
    climbing: source?.climbing === true,
    secondStory: source?.secondStory === true,
    ethereal: source?.ethereal === true,
    speedMeters: source?.speedMeters,
    blocked: source?.blocked,
    conditionSummary: source?.conditionSummary ?? source?.summary,
    prone: source?.prone,
    movementImmunities: source?.movementImmunities || [],
    directionalCostModifiers: source?.directionalCostModifiers || [],
    movementModes: (source?.movementModes || []).map((entry) => [
      entry.id,
      entry.baseSpeedMeters,
      entry.speedMeters,
      entry.blocked,
      entry.summary,
    ]),
  });
}

function applyResolvedMovementState(state, resolved, totalMeters) {
  Object.assign(state, {
    activeMode: resolved.activeMode,
    activeModeLabel: resolved.activeModeLabel,
    movementModes: resolved.movementModes,
    secondStory: resolved.secondStory,
    ethereal: resolved.ethereal,
    hasMovementModes: resolved.hasMovementModes,
    modeBaseSpeedMeters: resolved.modeBaseSpeedMeters,
    speedMeters: resolved.speedMeters,
    blocked: resolved.blocked,
    blocksSpeedBonuses: resolved.blocksSpeedBonuses,
    conditionSummary: resolved.summary,
    conditionReasons: resolved.reasons,
    prone: resolved.prone,
    movementCostMultiplier: resolved.movementCostMultiplier,
    mobileDashCostMultiplier: resolved.mobileDashCostMultiplier ?? null,
    movementImmunities: resolved.movementImmunities || [],
    directionalCostModifiers: resolved.directionalCostModifiers || [],
    blockedWarningSent: false,
  });
  state.cycle = resolved.speedMeters > 0
    ? Math.floor((totalMeters + 1e-9) / resolved.speedMeters)
    : 0;
  state.cycleMeters = resolved.speedMeters > 0
    ? Math.max(0, totalMeters - (state.cycle * resolved.speedMeters))
    : totalMeters;
}

async function applyConditionSpeedItem(item, { refreshProfile = false } = {}) {
  const state = movementState;
  if (!state || item?.id !== state.itemId) return;
  state.profileItem = item;
  if (state.disabled) {
    if (!refreshProfile || !currentTurn) return;
    movementState = null;
    movementStatePromise = null;
    await ensureMovementState({ ...currentTurn });
    return;
  }
  let baseSpeedMeters = state.baseSpeedMeters;
  if (refreshProfile) {
    const revision = (state.profileRevision || 0) + 1;
    state.profileRevision = revision;
    const profile = await loadInitiativeCard(item, { hydrate: false });
    if (movementState !== state || state.profileRevision !== revision
      || !isCurrentSpeedOperation(state.sceneEpoch, state.generation)) return;
    baseSpeedMeters = Math.max(0, Number(profile?.speed) || 0);
    state.speedProfile = profile;
    item = state.profileItem;
  }
  const totalMeters = movementTotalMeters(state);
  const wasProne = state.prone === true;
  const previousMode = state.activeMode;
  const climbing = item?.metadata?.[META_KEY]?.[CLIMBING_META_FIELD] === true;
  const resolved = conditionSpeedForItem(
    item,
    baseSpeedMeters,
    state.activeMode,
    state.speedProfile,
    state.turnKey,
  );
  // The speed was taken off the card: no tracking from now on, not a token that cannot move until its next turn.
  if (refreshProfile && !resolved.hasMovementModes && currentTurn) {
    movementState = null;
    movementStatePromise = null;
    await ensureMovementState({ ...currentTurn });
    return;
  }
  const previousSignature = movementResolutionSignature(state);
  const nextSignature = movementResolutionSignature({ ...resolved, climbing, baseSpeedMeters });
  if (previousSignature === nextSignature) return;

  state.baseSpeedMeters = baseSpeedMeters;
  applyResolvedMovementState(state, resolved, totalMeters);
  state.climbing = climbing;

  const standingCostMeters = wasProne && !resolved.prone
    ? proneStandingCostMeters(resolved.speedMeters)
    : 0;
  if (standingCostMeters > 0) {
    Object.assign(
      state,
      advanceSpeedCycle(
        state,
        standingCostMeters / SPEED_CHECK_METERS_PER_CELL,
        state.speedMeters
      )
    );
  }
  notifyMovementState();
  if (standingCostMeters > 0 || previousMode !== resolved.activeMode) {
    await persistMovementState(state);
  }
}

function persistedMovementPayload(state) {
  return {
    version: SPEED_CHECK_META_VERSION,
    turnKey: String(state?.turnKey || ""),
    totalMeters: Math.round(movementTotalMeters(state) * 1000) / 1000,
    activeMode: String(state?.activeMode || "walk"),
    ...(state.landBeast && state.landRun?{landRun:state.landRun}:{}),
    lastCell: validPoint(state?.lastCell),
    startPosition: validPoint(state?.startPosition),
    startCell: validPoint(state?.startCell),
    startElevation: normalizeElevation(state?.startElevation),
  };
}

function persistedStartElevation(payload) {
  const value = Number(payload?.startElevation);
  return Number.isFinite(value) ? normalizeElevation(value) : null;
}

function persistedMovementSignature(payload) {
  const lastCell = validPoint(payload?.lastCell);
  const startElevation = persistedStartElevation(payload);
  return [
    String(payload?.turnKey || ""),
    Math.round(Math.max(0, Number(payload?.totalMeters) || 0) * 1000) / 1000,
    String(payload?.activeMode || "walk"),
    lastCell?.x ?? "",
    lastCell?.y ?? "",
    validPoint(payload?.startPosition)?.x ?? "",
    validPoint(payload?.startPosition)?.y ?? "",
    validPoint(payload?.startCell)?.x ?? "",
    validPoint(payload?.startCell)?.y ?? "",
    startElevation ?? "",
  ].join("|");
}

function trimMovementPathToTotal(state, targetTotal) {
  let excessMeters = Math.max(0, movementTotalMeters(state) - targetTotal);
  while (excessMeters > 0.0001 && state.path?.length) {
    const segment = state.path[state.path.length - 1];
    const segmentMeters = Math.max(0, Number(segment?.cells) || 0) * SPEED_CHECK_METERS_PER_CELL;
    if (segmentMeters <= excessMeters + 0.0001) {
      state.path.pop();
      excessMeters -= segmentMeters;
      continue;
    }
    segment.cells = Math.max(0, (segmentMeters - excessMeters) / SPEED_CHECK_METERS_PER_CELL);
    excessMeters = 0;
  }
}

function applyPersistedMovementItem(item) {
  if (!movementState || item?.id !== movementState.itemId) return;
  const payload = item?.metadata?.[META_KEY]?.[SPEED_CHECK_META_FIELD];
  if (!payload || String(payload.turnKey || "") !== movementState.turnKey) return;
  const signature = persistedMovementSignature(payload);
  if (signature === movementState.persistedSignature) return;

  const totalMeters = Math.max(0, Number(payload.totalMeters) || 0);
  trimMovementPathToTotal(movementState, totalMeters);
  const resolved = conditionSpeedForItem(
    item,
    movementState.baseSpeedMeters,
    payload.activeMode || movementState.activeMode,
    movementState.speedProfile,
    movementState.turnKey,
  );
  applyResolvedMovementState(movementState, resolved, totalMeters);
  movementState.climbing = item?.metadata?.[META_KEY]?.[CLIMBING_META_FIELD] === true;
  const storedStartElevation = persistedStartElevation(payload);
  if (storedStartElevation !== null) movementState.startElevation = storedStartElevation;
  movementState.lastCell = validPoint(payload.lastCell) || movementState.lastCell;
  movementState.startPosition = validPoint(payload.startPosition) || movementState.startPosition;
  movementState.startCell = validPoint(payload.startCell) || movementState.startCell;
  movementState.persistedSignature = signature;
  notifyMovementState();
}

function persistMovementState(state) {
  if (!state?.itemId || !state?.turnKey || state.disabled) return Promise.resolve();
  const { sceneEpoch, generation } = state;
  const payload = persistedMovementPayload(state);
  state.persistedSignature = persistedMovementSignature(payload);
  const write = () => {
    if (!isCurrentSpeedOperation(sceneEpoch, generation)) return;
    return OBR.scene.items.updateItems([state.itemId], (drafts) => {
      if (!isCurrentSpeedOperation(sceneEpoch, generation)) return;
      for (const item of drafts) {
        const previous = { ...(item.metadata?.[META_KEY] || {}) };
        item.metadata = {
          ...(item.metadata || {}),
          [META_KEY]: { ...previous, [SPEED_CHECK_META_FIELD]: payload },
        };
      }
    });
  };
  movementPersistQueue = movementPersistQueue.then(write, write);
  return movementPersistQueue;
}

function snapshotElevation(snapshot) {
  return normalizeElevation(snapshot?.item?.metadata?.[META_KEY]?.[ELEVATION_META_FIELD]);
}

function mountSpeedMetadataListener() {
  if (speedMetadataListenerMounted) return;
  speedMetadataListenerMounted = true;
  subscribeSceneItemChanges((event) => {
    if (event.sceneEpoch !== undefined && !isCurrentSceneEpoch(event.sceneEpoch)) return;
    // Only what the seam terrain needs: boss tokens with a seam record and the seam drawings.
    seamTerrainItems = bossSeamTerrainSourceItems(event.items);
    const pet=boardTokenMovementState;
    if (pet?.companion) {
      const current=event.items.find(entry=>entry.id===pet.itemId);
      if (current && companionOf(current.metadata?.[META_KEY])?.sourceId===currentTurn?.actorId) {
        syncConsoleDashes(pet,current);
        const mode=current.metadata[META_KEY][SPEED_CHECK_META_FIELD]?.activeMode || "walk";
        if (mode!==pet.activeMode || event.flags.conditions) {
          const resolved=conditionSpeedForItem(current,pet.baseSpeedMeters,mode,pet.speedProfile,pet.turnKey);
          applyResolvedMovementState(pet,resolved,movementTotalMeters(pet));
        }
      }
      else if (current) boardTokenMovementState=null;
    }
    if (event.flags.conditions && currentTurn) {
      for (const entry of event.items) if (companionOf(entry.metadata?.[META_KEY])?.sourceId===currentTurn.actorId)
        boardTokenMoverChecks.delete(currentTurn.turnKey+"|"+entry.id);
    }
    const state = movementState;
    const itemId = state?.itemId || currentTurn?.actorId;
    if (!itemId) return;
    const item = event.items.find((candidate) => candidate?.id === itemId);
    if (!item) return;
    const records = event.changedRecords || [];
    const refreshProfile = event.flags.tracker && (!records.length || records.some((record) => (
      record?.after?.id === item.id && (
        !record.before
        || record.before.cardSignature !== record.after.cardSignature
        || record.before.attitudeSignature !== record.after.attitudeSignature
        || record.before.actorProfileSignature !== record.after.actorProfileSignature
      )
    )));
    if (!state) {
      if (currentTurn && (refreshProfile || event.flags.conditions || event.flags.concentration || event.flags.visibility)) {
        movementStatePromise = null;
        movementStatePrefetch = null;
        void ensureMovementState({ ...currentTurn }).catch(() => {});
      }
      return;
    }
    syncMovementAudience(state, item);
    if (syncConsoleDashes(state, item)) notifyMovementState();
    if (event.flags.speedCheck) applyPersistedMovementItem(item);
    if (event.flags.conditions || event.flags.concentration || event.flags.tracker) {
      void applyConditionSpeedItem(item, { refreshProfile }).catch(() => {});
    }
    if (movementState !== state) return;
    for (const record of event.changedRecords || []) {
      const itemId = record?.after?.id || record?.before?.id;
      if (itemId !== movementState.itemId || !record?.before || !record?.after) continue;
      const beforeElevation = snapshotElevation(record.before);
      const afterElevation = snapshotElevation(record.after);
      if (Math.abs(afterElevation - beforeElevation) < 0.001) continue;
      // ME-8 of the VTT: the host's rewriting on another floor (the same absolute height) is not a climb.
      if (floorRebased(record.before.item, record.after.item, META_KEY)) continue;

      const reset = suppressedElevationResets.get(itemId);
      if (reset?.until <= Date.now()) {
        suppressedElevationResets.delete(itemId);
      } else if (reset && Math.abs(afterElevation - reset.elevation) < 0.001) {
        suppressedElevationResets.delete(itemId);
        continue;
      }

      const rollback = rejectedElevationRollbacks.get(itemId);
      if (rollback?.until <= Date.now()) {
        rejectedElevationRollbacks.delete(itemId);
      } else if (rollback && Math.abs(afterElevation - rollback.elevation) < 0.001) {
        rejectedElevationRollbacks.delete(itemId);
        continue;
      }
      const climbing = record.after.item?.metadata?.[META_KEY]?.[CLIMBING_META_FIELD] === true;
      const verticalMode = movementState.ethereal || movementState.activeMode === "fly"
        ? "fly"
        : climbing ? "climb" : "";
      if (!verticalMode) continue;
      queueSpeedCheckElevationChange({
        id: itemId,
        name: String(record.after.item?.name || movementState.name || "Personaggio"),
        position: validPoint(record.after.item?.position) || validPoint(movementState.lastCell),
        beforeElevation,
        afterElevation,
        activeMode: movementState.activeMode,
        verticalMode,
        climbing,
      });
    }
  }, { immediate: true });
}

async function snapToGridCell(position) {
  const fallback = validPoint(position);
  if (!fallback) return null;
  try {
    const snapped = await OBR.scene.grid.snapPosition(fallback, 1, false, true);
    return validPoint(snapped) || fallback;
  } catch {
    return fallback;
  }
}

async function prepareMovementSample(movement) {
  const suppliedBefore = validPoint(movement?.beforeCell);
  const suppliedAfter = validPoint(movement?.afterCell);
  if (suppliedBefore && suppliedAfter) {
    return { ...movement, beforeCell: suppliedBefore, afterCell: suppliedAfter };
  }
  const [beforeCell, afterCell] = await Promise.all([
    snapToGridCell(movement?.beforePosition),
    snapToGridCell(movement?.afterPosition),
  ]);
  return { ...movement, beforeCell, afterCell };
}

// The rule of a spell's token whose moves the speed check counts on its caster's turn (Mano arcana), or null.
function speedCheckedBoardTokenRule(item, casterId) {
  const token = item?.metadata?.[SPELL_BOARD_TOKEN_META_KEY];
  const rule = item?.layer === "PROP" && token?.kind === "spell-board-token"
    ? getSpellBoardTokenRule(token.spellId)
    : null;
  return rule?.speedCheck === true && Number(rule.movementMeters) > 0
    && String(token.casterId || "").trim() === String(casterId || "").trim()
    ? rule
    : null;
}

// The token's speed from its rule (18 m for Mano arcana), flying too when the rule says so, then its own effects.
function boardTokenSpeedForItem(item, rule, preferredMode) {
  const meta = item?.metadata?.[META_KEY] || {};
  const flight = rule.flies === true
    ? [{
      id: `spell-board-token-fly:${item.id}`,
      effectId: `${rule.spellId}-fly`,
      condition: rule.label,
      active: true,
      mechanics: { movement: { modes: { fly: { grantMeters: Number(rule.movementMeters) } } } },
    }]
    : [];
  return resolveConditionSpeed(
    Number(rule.movementMeters),
    [...flight, ...getConditionInstances(meta.conditions || {})],
    [],
    preferredMode,
  );
}

// boardToken: the caster's own token (Mano arcana) instead of the turn's actor; null when itemId is not one.
async function loadMovementState(turn, { itemId: requestedItemId = "", boardToken = false } = {}) {
  const { actorId, turnKey } = turn || {};
  if (!actorId || !turnKey) return null;
  const itemId = boardToken ? requestedItemId : actorId;
  if (!itemId) return null;
  const sceneEpoch = currentSceneEpoch();
  const generation = movementGeneration;

  const [item] = await OBR.scene.items.getItems([itemId]);
  if (!isCurrentSpeedOperation(sceneEpoch, generation)) return null;
  const meta = item?.metadata?.[META_KEY] || {};
  const boardTokenRule = boardToken ? speedCheckedBoardTokenRule(item, actorId) : null;
  const companion=boardToken && !boardTokenRule && companionOf(meta)?.sourceId===actorId;
  if (boardToken && !boardTokenRule && !companion) return null;
  // Any creature with a speed on its card, PC or not (velocità dei mostri, D1); without one, hasMovementModes below.
  if (!item) {
    return { turnKey, itemId, sceneEpoch, generation, disabled: true, path: [] };
  }

  const [profile, gridDpi, lastCell] = await Promise.all([
    boardTokenRule ? null : loadInitiativeCard(item, { hydrate: false }),
    OBR.scene.grid.getDpi().catch(() => 150),
    snapToGridCell(item.position),
  ]);
  const baseSpeedMeters = boardTokenRule
    ? Number(boardTokenRule.movementMeters)
    : Math.max(0, Number(profile?.speed) || 0);
  const persisted = meta?.[SPEED_CHECK_META_FIELD];
  const persistedMatches = String(persisted?.turnKey || "") === turnKey;
  // A flying token starts the turn flying: its horizontal and vertical moves share the same 18 m.
  const resolvedSpeed = boardTokenRule
    ? boardTokenSpeedForItem(item, boardTokenRule, persistedMatches
      ? persisted.activeMode
      : boardTokenRule.flies === true ? "fly" : "walk")
    : conditionSpeedForItem(
      item,
      baseSpeedMeters,
      startingMovementMode(persisted, turnKey, meta.attitude),
      profile,
      turnKey,
    );
  if (!resolvedSpeed.hasMovementModes) {
    return { turnKey, itemId, sceneEpoch, generation, disabled: true, path: [] };
  }
  const nonPlayerCreature = !boardTokenRule && isNonPlayerCreature(item);
  const speedMeters = resolvedSpeed.speedMeters;
  const initialPosition = validPoint(item.position);
  const persistedStartPosition = persistedMatches ? validPoint(persisted.startPosition) : null;
  const startPosition = persistedStartPosition || initialPosition;
  const startCell = persistedMatches
    ? validPoint(persisted.startCell) || (persistedStartPosition ? await snapToGridCell(startPosition) : lastCell)
    : lastCell;
  const currentElevation = normalizeElevation(meta?.[ELEVATION_META_FIELD]);
  const storedStartElevation = persistedMatches ? persistedStartElevation(persisted) : null;
  const startElevation = storedStartElevation ?? currentElevation;
  const totalMeters = persistedMatches ? Math.max(0, Number(persisted.totalMeters) || 0) : 0;
  const cycle = speedMeters > 0 ? Math.floor((totalMeters + 1e-9) / speedMeters) : 0;
  return {
    turnKey,
    itemId,
    ...(boardTokenRule ? { boardToken: true } : companion ? { companion:true } : {}),
    ...(companion && companionOf(meta).mechanics?.companion?.form==="land"
      ? {landBeast:true,landRun:persistedMatches?persisted.landRun:null}:{}),
    sceneEpoch,
    generation,
    disabled: false,
    hiddenFromPlayers: isHiddenFromPlayers(item),
    nonPlayerCreature,
    speedProfile: profile,
    baseSpeedMeters,
    modeBaseSpeedMeters: resolvedSpeed.modeBaseSpeedMeters,
    speedMeters,
    activeMode: resolvedSpeed.activeMode,
    activeModeLabel: resolvedSpeed.activeModeLabel,
    movementModes: resolvedSpeed.movementModes,
    secondStory: resolvedSpeed.secondStory,
    ethereal: resolvedSpeed.ethereal,
    hasMovementModes: resolvedSpeed.hasMovementModes,
    blocked: resolvedSpeed.blocked,
    blocksSpeedBonuses: resolvedSpeed.blocksSpeedBonuses,
    conditionSummary: resolvedSpeed.summary,
    conditionReasons: resolvedSpeed.reasons,
    prone: resolvedSpeed.prone,
    movementCostMultiplier: resolvedSpeed.movementCostMultiplier,
    mobileDashCostMultiplier: resolvedSpeed.mobileDashCostMultiplier ?? null,
    movementImmunities: resolvedSpeed.movementImmunities || [],
    directionalCostModifiers: resolvedSpeed.directionalCostModifiers || [],
    climbing: meta?.[CLIMBING_META_FIELD] === true,
    blockedWarningSent: false,
    gridDpi: Math.max(1, Number(gridDpi) || 150),
    cycle,
    cycleMeters: Math.max(0, totalMeters - (cycle * speedMeters)),
    dashCount: 0,
    // The attack console's dashes of this turn (Azioni → Scatto), added to the count in movementSnapshot.
    actionDashCount: boardTokenRule ? 0 : consoleDashCount(item, turnKey),
    actionCostMeters: boardTokenRule ? 0 : consoleMovementCost(item, turnKey),
    steadyAim: !boardTokenRule && aimLimitsMovement(item,turnKey),
    instinctivePounce: !boardTokenRule && consolePounce(item,turnKey),
    bonusMeters: 0,
    name: String(item.name || "Personaggio").trim() || "Personaggio",
    portrait: portraitUrl(item),
    startPosition,
    startCell,
    startElevation,
    lastCell: persistedMatches ? validPoint(persisted.lastCell) || lastCell : lastCell,
    path: [],
    persistedSignature: persistedMatches ? persistedMovementSignature(persisted) : "",
    // A non-PC is written when it first moves, not at the start of each of its turns (velocità dei mostri, lotto 3):
    // a monster that stays put writes nothing. Unless a reminder may spend its movement before that, on this record.
    needsBaselinePersist: (!nonPlayerCreature || resolvedSpeed.hasMovementEscape) && (
      !persistedMatches
      || !persistedStartPosition
      || !validPoint(persisted.startCell)
      || storedStartElevation === null
    ),
    needsMovementOrigin: !persistedMatches,
    awaitingFirstMovement: !persistedMatches,
  };
}

async function ensureMovementState(turn) {
  const { actorId, turnKey } = turn || {};
  if (!actorId || !turnKey) return null;
  if (movementState?.turnKey === turnKey && movementState?.itemId === actorId) return movementState;

  if (movementStatePromise?.turnKey !== turnKey) {
    const promise = loadMovementState(turn);
    movementStatePromise = { turnKey, promise };
  }

  const pending = movementStatePromise;
  const generation = movementGeneration;
  const sceneEpoch = currentSceneEpoch();
  let loaded;
  try {
    loaded = await pending.promise;
  } catch (error) {
    if (movementStatePromise !== pending && currentTurn?.turnKey === turnKey
      && isCurrentSpeedOperation(sceneEpoch, generation)) return ensureMovementState(turn);
    if (movementStatePromise === pending) movementStatePromise = null;
    throw error;
  }
  if (currentTurn?.turnKey !== turnKey || !isCurrentSpeedOperation(sceneEpoch, generation)) return null;
  if (movementStatePromise !== pending && movementState !== loaded) return ensureMovementState(turn);
  if (loaded?.needsMovementOrigin) {
    const origin = pendingMovementOrigins.get(turnKey);
    if (origin?.actorId === actorId) {
      const sample = await origin.samplePromise;
      if (currentTurn?.turnKey !== turnKey || !isCurrentSpeedOperation(sceneEpoch, generation)) return null;
      if (movementStatePromise !== pending && movementState !== loaded) return ensureMovementState(turn);
      loaded.startPosition = validPoint(sample.beforePosition) || loaded.startPosition;
      loaded.startCell = validPoint(sample.beforeCell) || loaded.startCell;
      loaded.lastCell = loaded.startCell;
    }
    delete loaded.needsMovementOrigin;
  }
  pendingMovementOrigins.delete(turnKey);
  if (movementStatePromise === pending) movementStatePromise = null;
  movementState = loaded;
  if (movementState?.needsBaselinePersist) {
    delete movementState.needsBaselinePersist;
    void persistMovementState(movementState).catch(() => {});
  }
  notifyMovementState();
  return movementState;
}

// The caster's token moved on the caster's turn (Mano arcana): its own state, loaded once per turn and item. Any
// other item a GM moves is checked once and then ignored for the rest of the turn.
async function ensureBoardTokenMovementState(turn, itemId) {
  const { actorId, turnKey } = turn || {};
  if (!actorId || !turnKey || !itemId) return null;
  if (boardTokenMovementState?.turnKey === turnKey && boardTokenMovementState?.itemId === itemId) {
    return boardTokenMovementState;
  }
  const key = `${turnKey}|${itemId}`;
  if (boardTokenMoverChecks.get(key) === false) return null;
  if (boardTokenMovementPromise?.key !== key) {
    boardTokenMovementPromise = { key, promise: loadMovementState(turn, { itemId, boardToken: true }) };
  }
  const pending = boardTokenMovementPromise;
  const generation = movementGeneration;
  const sceneEpoch = currentSceneEpoch();
  let loaded = null;
  try {
    loaded = await pending.promise;
  } finally {
    if (boardTokenMovementPromise === pending) boardTokenMovementPromise = null;
  }
  if (currentTurn?.turnKey !== turnKey || !isCurrentSpeedOperation(sceneEpoch, generation)) return null;
  if (!loaded) {
    boardTokenMoverChecks.set(key, false);
    return null;
  }
  // The token takes its origin from its first move (awaitingFirstMovement), not from the caster's.
  delete loaded.needsMovementOrigin;
  boardTokenMovementState = loaded;
  if (loaded.needsBaselinePersist) {
    delete loaded.needsBaselinePersist;
    void persistMovementState(loaded).catch(() => {});
  }
  return loaded;
}

export function prewarmSpeedCheckTurn(state) {
  const next = resolveSpeedCheckTurn(state);
  if (!processorEnabled || !speedCheckEnabled || !next.turnKey) return;
  if (next.turnKey === currentTurn?.turnKey) {
    movementStatePrefetch = null;
    return;
  }
  if (movementStatePrefetch?.turnKey === next.turnKey) return;
  const promise = loadMovementState(next).catch((error) => {
    console.warn("[speed-check] turn prefetch:", error?.message || error);
    return null;
  });
  movementStatePrefetch = { turnKey: next.turnKey, promise };
}

export function syncSpeedCheckTurn(state) {
  const next = resolveSpeedCheckTurn(state);
  const changed = !next.turnKey || next.turnKey !== currentTurn?.turnKey;
  if (changed) {
    const prefetched = movementStatePrefetch?.turnKey === next.turnKey
      ? movementStatePrefetch
      : null;
    movementState = null;
    movementStatePromise = prefetched
      ? { turnKey: prefetched.turnKey, promise: prefetched.promise }
      : null;
    movementStatePrefetch = null;
    pendingMovementOrigins.clear();
    boardTokenMovementState = null;
    boardTokenMovementPromise = null;
    boardTokenMoverChecks.clear();
  }
  currentTurn = next.turnKey ? next : null;
  if (changed && processorEnabled) {
    notifyMovementState();
    if (speedCheckEnabled && currentTurn) {
      void ensureMovementState({ ...currentTurn }).catch(() => {});
    }
  } else if (changed) {
    const early = earlyRemoteMovementSnapshot;
    earlyRemoteMovementSnapshot = null;
    if (early && currentTurn?.turnKey && early.turnKey === currentTurn.turnKey) {
      remoteMovementSnapshot = early;
      emitMovementSnapshot(early);
      return;
    }
    remoteMovementSnapshot = null;
    emitMovementSnapshot(buildSpeedCheckSnapshot(currentTurn, true, movementLimitEnabled));
    requestMovementSnapshot(currentTurn?.turnKey);
  }
}

function trackedDragFor(itemId) {
  const entry = trackedDrags.get(itemId);
  if (!entry) return null;
  if (entry.until && entry.until < Date.now()) {
    trackedDrags.delete(itemId);
    return null;
  }
  return entry;
}

function passiveMovementIsUndo(entry, movement) {
  if (entry.cancelled || !entry.segments.length) return false;
  const first = entry.segments[0];
  const last = entry.segments[entry.segments.length - 1];
  return samePosition(movement?.beforePosition, last.afterPosition)
    && samePosition(movement?.afterPosition, first.beforePosition);
}

function finishTrackedDrag(itemId, dragId) {
  const entry = trackedDrags.get(itemId);
  if (!entry || entry.dragId !== dragId) return;
  entry.until = Date.now() + 1000;
  const sceneEpoch = currentSceneEpoch();
  const generation = movementGeneration;
  void movementQueue.then(() => {
    if (!isCurrentSpeedOperation(sceneEpoch, generation)) return;
    if (movementState?.itemId === itemId) return persistMovementState(movementState);
    if (boardTokenMovementState?.itemId === itemId) return persistMovementState(boardTokenMovementState);
  }).catch(() => {});
  setTimeout(() => {
    if (trackedDrags.get(itemId) === entry) trackedDrags.delete(itemId);
  }, 1100);
}

function mountSpeedDragListener() {
  if (speedDragListenerMounted) return;
  speedDragListenerMounted = true;
  OBR.broadcast.onMessage(SPEED_DRAG_CHANNEL, (event) => {
    if (!speedCheckEnabled) return;
    const data = event?.data;
    const itemId = String(data?.itemId || "");
    const dragId = String(data?.dragId || "");
    if (!itemId || !dragId) return;

    if (data.type === "start") {
      trackedDrags.set(itemId, { dragId, segments: [], until: 0, cancelled: false });
      return;
    }

    const entry = trackedDrags.get(itemId);
    if (!entry || entry.dragId !== dragId) return;
    if (data.type === "segment") {
      const segment = {
        id: itemId,
        beforePosition: data.beforePosition,
        afterPosition: data.afterPosition,
        beforeCell: data.beforeCell,
        afterCell: data.afterCell,

        toolSynthetic: true,
        toolDragId: dragId,
      };
      entry.segments.push(segment);
      void queueSpeedCheckMovements([segment]);
      return;
    }

    if (data.type === "cancel") {
      entry.cancelled = true;
      const segments = entry.segments;
      if (segments.length) {
        const first = segments[0];
        const last = segments[segments.length - 1];
        void queueSpeedCheckMovements([{
          id: itemId,
          beforePosition: last.afterPosition,
          afterPosition: first.beforePosition,
          beforeCell: last.afterCell,
          afterCell: first.beforeCell,

          toolSynthetic: true,
          toolDragId: dragId,
          undo: true,
        }]);
      }
    }
    finishTrackedDrag(itemId, dragId);
  });
}

export function enableSpeedCheckProcessor() {
  if (processorEnabled) return;
  processorEnabled = true;
  mountSpeedSceneLifecycle();
  mountSpeedMetadataListener();
  mountSpeedDragListener();
  if (speedCheckEnabled) {
    void ensureSpeedCheckMovementState().catch((error) => {
      console.warn("[speed-check] initial state:", error?.message || error);
    });
  }
}

export function setSpeedCheckEnabled(enabled) {
  const next = !!enabled;
  const changed = applySpeedCheckEnabled(next);
  if (changed) persistSpeedCheckEnabled(next);
}

export function setSpeedCheckMovementLimit(enabled) {
  const next = !!enabled;
  if (movementLimitEnabled === next) return;
  movementLimitEnabled = next;
  notifyMovementState();
}

async function readSpeedCheckTurn() {
  const sceneEpoch = currentSceneEpoch();
  const generation = movementGeneration;
  if (!isCurrentSpeedOperation(sceneEpoch, generation)) return null;
  if (currentTurn?.turnKey) return { ...currentTurn };
  const metadata = await OBR.scene.getMetadata();
  if (!isCurrentSpeedOperation(sceneEpoch, generation)) return null;
  syncSpeedCheckTurn(metadata?.[STATE_KEY]);
  return currentTurn ? { ...currentTurn } : null;
}

async function ensureSpeedCheckMovementState() {
  if (!speedCheckEnabled) return null;
  const turn = await readSpeedCheckTurn();
  if (!turn || !speedCheckEnabled) return null;
  return ensureMovementState({ ...turn });
}


async function processSpeedCheckMovement(movement, turn) {
  if (!speedCheckEnabled) return;
  const sceneEpoch = currentSceneEpoch();
  const generation = movementGeneration;
  const { actorId, turnKey } = turn || {};
  if (!actorId || !turnKey) return;
  if (currentTurn?.turnKey !== turnKey || !movement?.id) return;

  // The caster's own token (Mano arcana) moves on the caster's turn with a budget of its own.
  const state = movement.id === actorId
    ? await ensureMovementState(turn)
    : await ensureBoardTokenMovementState(turn, movement.id);
  if (!state || state.disabled || currentTurn?.turnKey !== turnKey
    || !isCurrentSpeedOperation(sceneEpoch, generation)) return;

  const verticalMode = String(
    movement?.verticalMode
      || (movement?.activeMode === "fly" ? "fly" : ""),
  ).trim().toLocaleLowerCase("it");
  const verticalMovement = movement?.kind === "elevation"
    && Number(movement?.verticalCells) > 0
    && (verticalMode === "fly" || verticalMode === "climb");
  if (verticalMovement && verticalMode === "fly" && !state.ethereal && state.activeMode !== "fly") return;
  if (verticalMovement && verticalMode === "climb" && state.climbing !== true) return;
  // History may deliver the first segment after the initial item read completed.
  // Only a fresh turn can adopt that segment's origin; restored turns keep theirs.
  if (state.awaitingFirstMovement && !verticalMovement && movement?.undo !== true && movement?.relocation !== true
    && validPoint(movement?.beforeCell) && validPoint(movement?.beforePosition)) {
    state.awaitingFirstMovement = false;
    if (!samePosition(state.startCell, movement.beforeCell)) {
      state.startPosition = validPoint(movement.beforePosition);
      state.startCell = validPoint(movement.beforeCell);
      state.lastCell = state.startCell;
      await persistMovementState(state);
      if (!isCurrentSpeedOperation(sceneEpoch, generation)) return;
    }
  }
  const beforeCell = state.lastCell || movement?.beforeCell;
  const afterCell = verticalMovement ? beforeCell : movement?.afterCell;
  const rawBefore = validPoint(movement?.beforePosition);
  const rawAfter = verticalMovement ? rawBefore : validPoint(movement?.afterPosition);
  if (!beforeCell || !afterCell || !rawBefore || !rawAfter) return;
  // A teleport (or its Undo) is not walked: nothing charged or given back, the next step starts where it landed.
  if (movement?.relocation === true && !verticalMovement) {
    // A transfer between floors of the VTT (ME-6) writes its cost in the same change that moves the token: adopt it
    // before persisting, so this write does not put back the total it had before.
    if (state === movementState) {
      const [item] = await OBR.scene.items.getItems([state.itemId]).catch(() => []);
      if (!isCurrentSpeedOperation(sceneEpoch, generation)) return;
      if (item && state === movementState) applyPersistedMovementItem(item);
    }
    state.lastCell = afterCell;
    if (state.landBeast) state.landRun=null;
    notifyMovementState();
    await persistMovementState(state);
    return;
  }

  const sample = { ...movement, beforeCell, afterCell };
  let movedCells;
  if (verticalMovement) {
    movedCells = Math.max(0, Number(movement.verticalCells) || 0);
  } else {
    try {
      const measured = await OBR.scene.grid.getDistance(beforeCell, afterCell);
      movedCells = Number.isFinite(measured) && measured >= 0
        ? Number(measured)
        : measureSquareGridCells(beforeCell, afterCell, state.gridDpi);
    } catch {
      movedCells = measureSquareGridCells(beforeCell, afterCell, state.gridDpi);
    }
  }
  if (!isCurrentSpeedOperation(sceneEpoch, generation)) return;
  if (movedCells < 0.001) return;

  const toolUndoIndex = movement?.undo === true && movement?.toolDragId
    ? state.path.findIndex((segment) => segment.toolDragId === movement.toolDragId)
    : -1;
  const reverseIndex = verticalMovement
    ? -1
    : toolUndoIndex >= 0 ? toolUndoIndex : reversedPathStart(state.path, sample);
  if (shouldRetreatSpeedMovement(reverseIndex, sample)) {
    const reverted = reverseIndex >= 0 ? state.path.splice(reverseIndex) : [];
    const revertedCells = reverted.length
      ? reverted.reduce((total, segment) => total + Math.max(0, Number(segment.cells) || 0), 0)
      : movedCells;
    Object.assign(state, retreatSpeedCycle(state, revertedCells, state.speedMeters));
    state.lastCell = afterCell;
    if (state.landBeast) state.landRun=reverted[0]?.previousRun ?? null;
    notifyMovementState();
    if (sample.undo === true || state.landBeast) await persistMovementState(state);
    return;
  }

  const directionalModifiers = verticalMovement
    ? []
    : await liveDirectionalMovementModifiers(state);
  if (!isCurrentSpeedOperation(sceneEpoch, generation)) return;
  // Mobile after a Dash (lot F2-1): neither the map's difficult terrain nor the profile's costs it extra.
  const mobileDash = Number.isFinite(state.mobileDashCostMultiplier) && turnDashCount(state) > 0;
  const terrainModifiers = verticalMovement || mobileDash
    ? []
    : await liveTerrainMovementModifiers(state).catch(() => []);
  if (!isCurrentSpeedOperation(sceneEpoch, generation)) return;
  const climbingMovement = !state.ethereal && (verticalMovement
    ? verticalMode === "climb"
    : state.climbing === true);
  const movementCost = movementCostForSegment({
    movedCells,
    beforePosition: rawBefore,
    afterPosition: rawAfter,
    // PHB: each extra cost adds a foot per foot. The profile's difficult terrain does not stack with the map's (the
    // higher one); Prone (crawling) and climbing add to either.
    baseMultiplier: Math.max(1, (Number(mobileDash ? state.mobileDashCostMultiplier : state.movementCostMultiplier) || 1)
      - (state.prone === true ? 1 : 0)),
    extraCost: (state.prone === true ? 1 : 0)
      + (verticalMovement && state.ethereal ? 1 : 0)
      + (climbingMovement ? climbingMovementCostMultiplier(state.climbing, state.movementModes, state.secondStory) - 1 : 0),
    directionalModifiers,
    terrainModifiers,
  });
  const chargedCells = movementCost.chargedCells;
  const beforeSnapshot = movementSnapshot(state, true, movementLimitEnabled);
  const rejection = limitedMovementRejection(beforeSnapshot, chargedCells);
  if (rejection) {
    if (verticalMovement) {
      const rollbackElevation = normalizeElevation(movement.beforeElevation);
      rejectedElevationRollbacks.set(state.itemId, {
        elevation: rollbackElevation,
        until: Date.now() + 2500,
      });
      await OBR.scene.items.updateItems([state.itemId], (drafts) => {
        if (!isCurrentSpeedOperation(sceneEpoch, generation)) return;
        for (const item of drafts) {
          const previous = { ...(item.metadata?.[META_KEY] || {}) };
          item.metadata = {
            ...(item.metadata || {}),
            [META_KEY]: { ...previous, [ELEVATION_META_FIELD]: rollbackElevation },
          };
        }
      });
    } else {
      const rollbackPosition = { ...rawBefore };
      rejectedMovementRollbacks.set(state.itemId, {
        position: rollbackPosition,
        until: Date.now() + 2500,
      });
      suppressMovementHistory(state.itemId, rollbackPosition, 2500);
      await OBR.scene.items.updateItems([state.itemId], (drafts) => {
        if (!isCurrentSpeedOperation(sceneEpoch, generation)) return;
        for (const item of drafts) item.position = { ...rollbackPosition };
      });
    }
    if (!isCurrentSpeedOperation(sceneEpoch, generation)) return;
    notifyMovementState();
    if (rejection.blocked) state.blockedWarningSent = true;
    await broadcastSpeedWarning({
      blocked: rejection.blocked,
      reason: rejection.blocked ? state.conditionSummary : "",
      name: state.name,
      portrait: state.portrait,
      speedMeters: rejection.blocked ? 0 : state.speedMeters,
      limitMeters: beforeSnapshot.allowanceMeters,
      cycle: beforeSnapshot.cycle,
      cyclesCrossed: 1,
      turnKey,
    }, speedWarningDestination(state));
    return;
  }
  const next = advanceSpeedCycle(state, chargedCells, state.speedMeters);
  Object.assign(state, next);
  const previousRun=state.landRun;
  if (state.landBeast) state.landRun=verticalMovement?null:
    landRunAfter(previousRun,rawBefore,rawAfter,movedCells*SPEED_CHECK_METERS_PER_CELL,state.gridDpi);
  if (!verticalMovement) {
    state.path.push({
      ...(state.landBeast?{previousRun}:{}),
      beforeCell: { ...beforeCell },
      afterCell: { ...afterCell },
      cells: chargedCells,
      baseCells: movementCost.baseCells,
      directionalCells: movementCost.directionalCells,
      toolDragId: movement?.toolDragId || "",
    });
    state.lastCell = afterCell;
  }
  if (state.path.length > MAX_MOVEMENT_SEGMENTS) {
    state.path.splice(0, state.path.length - MAX_MOVEMENT_SEGMENTS);
  }
  const afterSnapshot = movementSnapshot(state, true, movementLimitEnabled);
  if (state.blocked && state.speedMeters <= 0) {
    notifyMovementState();
    const persistTask = sample.toolSynthetic ? null : persistMovementState(state);
    state.blockedWarningSent = true;
    await broadcastSpeedWarning({
      blocked: true,
      reason: state.conditionSummary,
      name: state.name,
      portrait: state.portrait,
      speedMeters: 0,
      limitMeters: 0,
      cycle: 0,
      cyclesCrossed: 1,
      turnKey,
    }, speedWarningDestination(state));
    if (persistTask) await persistTask;
    return;
  }
  const limitCrossings = countSpeedLimitCrossings(
    beforeSnapshot.totalMeters,
    afterSnapshot.totalMeters,
    afterSnapshot.allowanceMeters,
    state.speedMeters,
  );
  notifyMovementState();
  const persistTask = sample.toolSynthetic ? null : persistMovementState(state);
  const overAllowance = afterSnapshot.totalMeters > afterSnapshot.allowanceMeters + 1e-9;
  if (!overAllowance) {
    if (persistTask) await persistTask;
    return;
  }

  await broadcastSpeedWarning({
    name: state.name,
    portrait: state.portrait,
    speedMeters: state.speedMeters,
    limitMeters: afterSnapshot.allowanceMeters,
    cycle: next.cycle,
    cyclesCrossed: Math.max(1, limitCrossings),
    turnKey,
  }, speedWarningDestination(state));
  if (persistTask) await persistTask;
}

export function queueSpeedCheckMovements(changes) {
  if (!processorEnabled || !speedCheckEnabled) return movementQueue;
  const sceneEpoch = currentSceneEpoch();
  const generation = movementGeneration;
  if (!isCurrentSpeedOperation(sceneEpoch, generation)) return movementQueue;
  for (const movement of Array.isArray(changes) ? changes : []) {
    const rejectedRollback = rejectedMovementRollbacks.get(movement?.id);
    if (rejectedRollback) {
      if (rejectedRollback.until < Date.now()) {
        rejectedMovementRollbacks.delete(movement.id);
      } else if (movement?.undo === true && samePosition(movement?.afterPosition, rejectedRollback.position)) {
        rejectedMovementRollbacks.delete(movement.id);
        continue;
      }
    }
    if (!movement?.toolSynthetic) {
      const tracked = trackedDragFor(movement?.id);
      if (tracked && !passiveMovementIsUndo(tracked, movement)) continue;
    }
    const turnPromise = (currentTurn?.turnKey
      ? Promise.resolve({ ...currentTurn })
      : readSpeedCheckTurn()).then((turn) => {
        if (isCurrentSpeedOperation(sceneEpoch, generation)
          && !movementState && turn?.actorId === movement?.id && movement?.undo !== true
          && !pendingMovementOrigins.has(turn.turnKey)) {
          pendingMovementOrigins.set(turn.turnKey, { actorId: turn.actorId, samplePromise });
        }
        return turn;
      });
    const samplePromise = prepareMovementSample(movement);
    const run = async () => {
      const [sample, turn] = await Promise.all([samplePromise, turnPromise]);
      if (!isCurrentSpeedOperation(sceneEpoch, generation)) return;
      await processSpeedCheckMovement(sample, turn);
    };
    movementQueue = movementQueue.then(run, run);
  }
  return movementQueue;
}

function queueSpeedCheckElevationChange(change) {
  if (!processorEnabled || !speedCheckEnabled) return movementQueue;
  const sceneEpoch = currentSceneEpoch();
  const generation = movementGeneration;
  const turnPromise = currentTurn?.turnKey
    ? Promise.resolve({ ...currentTurn })
    : readSpeedCheckTurn();
  const run = async () => {
    if (!isCurrentSpeedOperation(sceneEpoch, generation)) return;
    const turn = await turnPromise;
    const state = await ensureMovementState(turn);
    if (!state || state.disabled) return;
    const verticalMode = state.ethereal || state.activeMode === "fly"
      ? "fly"
      : state.climbing === true ? "climb" : "";
    if (!verticalMode) return;
    const scale = await OBR.scene.grid.getScale()
      .catch(() => ({ parsed: { multiplier: SPEED_CHECK_METERS_PER_CELL } }));
    if (!isCurrentSpeedOperation(sceneEpoch, generation)) return;
    const verticalCells = elevationMovementCells(
      change.beforeElevation,
      change.afterElevation,
      scale?.parsed?.multiplier,
      verticalMode,
    );
    if (verticalCells < 0.001) return;
    const position = validPoint(change.position) || validPoint(state.lastCell);
    if (!position) return;
    await processSpeedCheckMovement({
      id: change.id,
      name: change.name,
      kind: "elevation",
      activeMode: change.activeMode,
      verticalMode,
      climbing: verticalMode === "climb",
      verticalCells,
      beforeElevation: change.beforeElevation,
      afterElevation: change.afterElevation,
      beforePosition: position,
      afterPosition: position,
      beforeCell: state.lastCell || position,
      afterCell: state.lastCell || position,
    }, turn);
  };
  movementQueue = movementQueue.then(run, run);
  return movementQueue;
}

export function adjustSpeedCheckDash(delta) {
  if (!movementState || movementState.disabled) return;
  const amount = Math.trunc(Number(delta) || 0);
  movementState.dashCount = Math.max(0, Math.min(9, (Number(movementState.dashCount) || 0) + amount));
  notifyMovementState();
}

export function adjustSpeedCheckBonus(deltaMeters) {
  if (!movementState || movementState.disabled) return;
  const next = (Number(movementState.bonusMeters) || 0) + (Number(deltaMeters) || 0);
  movementState.bonusMeters = Math.max(0, Math.min(999, Math.round(next * 10) / 10));
  notifyMovementState();
}

export function setSpeedCheckMovementMode(mode) {
  const requestedMode = String(mode || "").trim().toLocaleLowerCase("it");
  const sceneEpoch = currentSceneEpoch();
  const generation = movementGeneration;
  const changeMode = async () => {
    if (!isCurrentSpeedOperation(sceneEpoch, generation)) return;
    const state = movementState;
    if (!state || state.disabled || state.activeMode === requestedMode) return;
    const selected = state.movementModes?.find((entry) => entry.id === requestedMode);
    if (!selected) return;

    const totalMeters = movementTotalMeters(state);
    Object.assign(state, {
      activeMode: selected.id,
      activeModeLabel: selected.label,
      modeBaseSpeedMeters: selected.baseSpeedMeters,
      speedMeters: selected.speedMeters,
      blocked: selected.blocked,
      blocksSpeedBonuses: selected.blocksSpeedBonuses,
      conditionSummary: selected.summary,
      conditionReasons: selected.reasons,
      movementImmunities: selected.movementImmunities || [],
      directionalCostModifiers: selected.directionalCostModifiers || [],
      blockedWarningSent: false,
    });
    state.cycle = selected.speedMeters > 0
      ? Math.floor((totalMeters + 1e-9) / selected.speedMeters)
      : 0;
    state.cycleMeters = selected.speedMeters > 0
      ? Math.max(0, totalMeters - (state.cycle * selected.speedMeters))
      : totalMeters;
    notifyMovementState();
    await persistMovementState(state);
  };
  movementQueue = movementQueue.then(changeMode, changeMode);
  void movementQueue.catch((error) =>
    console.warn("[speed-check] movement mode:", error?.message || error)
  );
}

export function resetSpeedCheckMovement() {
  const sceneEpoch = currentSceneEpoch();
  const generation = movementGeneration;
  movementStatePromise = null;
  movementStatePrefetch = null;
  trackedDrags.clear();
  const reset = async () => {
    if (!isCurrentSpeedOperation(sceneEpoch, generation)) return;
    if (movementState && !movementState.disabled) {
      const state = movementState;
      state.cycle = 0;
      state.cycleMeters = 0;
      state.dashCount = 0;
      state.bonusMeters = 0;
      state.path = [];
      state.lastCell = validPoint(state.startCell) || state.lastCell;

      const startPosition = validPoint(state.startPosition);
      const startElevation = normalizeElevation(state.startElevation);
      if (startPosition) suppressMovementHistory(state.itemId, startPosition);
      rejectedElevationRollbacks.delete(state.itemId);
      suppressedElevationResets.set(state.itemId, {
        elevation: startElevation,
        until: Date.now() + 2500,
      });
      await OBR.scene.items.updateItems([state.itemId], (drafts) => {
        if (!isCurrentSpeedOperation(sceneEpoch, generation)) return;
        for (const item of drafts) {
          if (startPosition) item.position = { ...startPosition };
          const previous = { ...(item.metadata?.[META_KEY] || {}) };
          item.metadata = {
            ...(item.metadata || {}),
            [META_KEY]: { ...previous, [ELEVATION_META_FIELD]: startElevation },
          };
        }
      });
      if (!isCurrentSpeedOperation(sceneEpoch, generation)) return;
      notifyMovementState();
      await persistMovementState(state);
      return;
    }

    movementState = null;
    notifyMovementState();
    if (processorEnabled && speedCheckEnabled && currentTurn) {
      await ensureMovementState({ ...currentTurn });
    }
  };
  movementQueue = movementQueue.then(reset, reset);
  void movementQueue.catch((error) => console.warn("[speed-check] reset movement:", error?.message || error));
}

export async function clearSpeedCheckCombatMovement(itemIds, { sceneEpoch = currentSceneEpoch() } = {}) {
  if (!isCurrentSceneEpoch(sceneEpoch)) return false;
  invalidateSpeedMovementRuntime({ clearTurn: true });
  const generation = movementGeneration;
  notifyMovementState();
  // Drain writes already submitted before deleting the old combat counters.
  await movementPersistQueue.catch(() => {});
  if (!isCurrentSpeedOperation(sceneEpoch, generation)) return false;
  const ids = [...new Set((itemIds || []).filter(Boolean))];
  if (ids.length) {
    await OBR.scene.items.updateItems(ids, (drafts) => {
      if (!isCurrentSpeedOperation(sceneEpoch, generation)) return;
      for (const item of drafts) {
        const previous = { ...(item.metadata?.[META_KEY] || {}) };
        delete previous[SPEED_CHECK_META_FIELD];
        item.metadata = { ...(item.metadata || {}), [META_KEY]: previous };
      }
    });
  }
  return isCurrentSpeedOperation(sceneEpoch, generation);
}

export function mountSpeedWarningBroadcast() {
  if (warningLayerPromise) return warningLayerPromise;
  warningLayerPromise = (async () => {
    await startRuntimeOptions().catch(() => {});
    await Promise.all([
      OBR.modal.close(SPEED_WARNING_MODAL_ID).catch(() => {}),
      OBR.popover.close(SPEED_WARNING_MODAL_ID).catch(() => {}),
    ]);
    let warningPumpRunning = false;
    let warningPumpRequested = false;
    let pendingWarning = null;
    let renderRevision = 0;
    let movementReminderEnabled = isMovementReminderEnabled();
    runtimeOptionsService.subscribe(
      selectMovementReminderEnabled,
      (enabled) => {
        movementReminderEnabled = enabled !== false;
        if (movementReminderEnabled) return;
        pendingWarning = null;
        warningPumpRequested = false;
        renderRevision += 1;
        void OBR.popover.close(SPEED_WARNING_MODAL_ID).catch(() => {});
      },
      { emitCurrent: false },
    );

    const openWarning = async (warning) => {
      const revision = ++renderRevision;
      let viewportWidth = 1200;
      let viewportHeight = 800;
      const [reportedWidth, reportedHeight] = await Promise.all([
        OBR.viewport.getWidth().catch(() => viewportWidth),
        OBR.viewport.getHeight().catch(() => viewportHeight),
      ]);
      if (!movementReminderEnabled || revision !== renderRevision) return;
      viewportWidth = Number(reportedWidth) || viewportWidth;
      viewportHeight = Number(reportedHeight) || viewportHeight;
      const cardWidth = Math.min(500, Math.max(312, viewportWidth - 40));
      const width = cardWidth + 8;
      const top = Math.max(12, Math.round(viewportHeight * 0.09));
      const payload = encodeURIComponent(JSON.stringify(warning));
      await OBR.popover.close(SPEED_WARNING_MODAL_ID).catch(() => {});
      if (!movementReminderEnabled || revision !== renderRevision) return;
      await OBR.popover.open({
        id: SPEED_WARNING_MODAL_ID,
        url: `/speed-warning.html?payload=${payload}`,
        width,
        height: 122,
        anchorReference: "POSITION",
        anchorPosition: { left: viewportWidth / 2, top: Math.max(8, top - 4) },
        anchorOrigin: { horizontal: "CENTER", vertical: "TOP" },
        transformOrigin: { horizontal: "CENTER", vertical: "TOP" },
        hidePaper: true,
        disableClickAway: true,
        marginThreshold: 12,
      });
    };

    const requestWarningPump = () => {
      warningPumpRequested = true;
      if (warningPumpRunning) return;
      warningPumpRunning = true;
      const run = async () => {
        try {
          while (warningPumpRequested) {
            warningPumpRequested = false;
            const warning = pendingWarning;
            pendingWarning = null;
            if (movementReminderEnabled && warning) await openWarning(warning);
          }
        } catch (error) {
          console.warn("[speed-check] warning popover:", error?.message || error);
        } finally {
          warningPumpRunning = false;
          if (warningPumpRequested) requestWarningPump();
        }
      };
      void run();
    };

    OBR.broadcast.onMessage(SPEED_WARNING_CHANNEL, (event) => {
      if (event?.data?.type !== "show-speed-warning") return;
      if (!movementReminderEnabled) return;
      pendingWarning = { ...event.data };
      requestWarningPump();
    });
  })().catch((error) => {
    warningLayerPromise = null;
    throw error;
  });
  return warningLayerPromise;
}
