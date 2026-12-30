import OBR, { buildPath, buildText, Command } from "@owlbear-rodeo/sdk";
import { enhancedBondParent, enhancedBondSpirit } from "./druidOptions.js";
import { getSpellDefinition } from "./spells-srd.js";
import { selfRange } from "./spellAreaCatalog.js";
import { ID, TRACKER_PANEL_REQUEST_CHANNEL } from "./constants.js";
import { openTrackedPopover } from "./popoverDragHost.js";
import {
  areaContainsBounds,
  areaHitsBounds,
  buildArea,
  buildCellBoundaryLoops,
  buildFootprintEmanationArea,
  nearestGridSnap,
  transformedAreaPoint,
} from "./aoeGeometryCore.js";
import {
  AOE_SETTINGS_POPOVER_ID,
  AOE_AREA_META_KEY,
  AOE_STYLE_CHANNEL,
  loadAoEStyle,
  normalizeAoEStyle,
} from "./aoeStyle.js";
import {
  SPELL_AREA_PLACEMENT_CHANNEL,
  completeSpellAreaPlacement as completePlacementSession,
  constrainedSpellAreaEnd,
  pointPlacementPreview,
  createSpellAreaPlacementSession,
  nearestGridCellCenter,
  nearestGridCellSideCenter,
  nearestGridCorner,
  nearestGridFootprintCenter,
  reviewSpellAreaPlacement,
  spellAreaPlacementParentUnavailable,
  spellAreaGridCells,
  spellAreaRangeCells,
  spellAreaOriginAdjacentToCaster,
  spellCastPointsInRange,
  spellAreaRangeRetry,
} from "./spellAreaPlacementCore.js";
import {
  BOSS_ACTION_AREA_SPELL_ID,
  getSpellAreaRuleById,
  getSpellAreaRuleForPlacement,
} from "./spellAreaRules.js";
import {
  SPELL_STATIC_ZONE_META_KEY,
  translatedZoneArea,
} from "./spellStaticZoneCore.js";
import { SPELL_BOARD_TOKEN_META_KEY } from "./spellBoardTokenCore.js";
import { getAnimatedObjectSize } from "./animatedObjectsCore.js";
import {
  clipChildZoneAreaToParent,
  validateChildZoneContainment,
} from "./spellChildZoneCore.js";
import {
  snappedSpellZoneMovementDelta,
  spellZoneMovementDistanceMeters,
} from "./spellZoneMovementCore.js";
import { spellAreaStyle } from "./spellAreaStyleCore.js";
import {
  createSpellMultiAreaRuntime,
  spellMultiAreaConfirmProblem,
  spellMultiAreaFreeOrdinal,
  spellMultiAreaMessage,
  spellMultiAreaPreview,
  spellMultiAreaProgress,
  spellMultiAreaShapeAt,
  spellMultiAreaShapeLabel,
  spellMultiAreaShapeMiddle,
} from "./spellMultiAreaCore.js";
import { subscribeSceneItemChanges } from "./sceneItemEvents.js";
import { currentSceneEpoch, subscribeSceneEpoch } from "./sceneEpoch.js";
import { areaCentreHeight, areaSolid, splitByHeight } from "./areaHeightCore.js";
import { readAbsoluteElevation } from "./distance3d.js";
import { currentFloorBase, floorBaseOf } from "./floorHeightCore.js";
import { floors, hasCapability, spatial } from "#platform";
import { areaWallBlock, splitByWalls } from "./areaWallsCore.js";

const TOOL_ID = `${ID}/aoe-target-tool`;
const MODE_IDS = {
  circle: `${ID}/aoe-target-circle`,
  square: `${ID}/aoe-target-square`,
  cone: `${ID}/aoe-target-cone`,
  line: `${ID}/aoe-target-line`,
};
const META_KEY = `${ID}/meta`;
const STATE_KEY = `${ID}/state`;
const PREVIEW_META_KEY = `${ID}/aoePreview`;
const AREA_META_KEY = AOE_AREA_META_KEY;
const STYLE_ACTION_ID = `${ID}/aoe-style-action`;
const RESELECT_CONTEXT_ID = `${ID}/aoe-reselect-targets`;
const CONDITIONS_CONTEXT_ID = `${ID}/aoe-select-conditions`;
const SPELLS_CONTEXT_ID = `${ID}/aoe-select-spells`;
const QUICK_HP_CONTEXT_ID = `${ID}/aoe-select-quick-hp`;
const SPELL_PLACEMENT_META_KEY = `${ID}/spellAreaPlacement`;
const SPELL_MOVEMENT_META_KEY = `${ID}/spellZoneMovement`;
const SPELL_PLACEMENT_CONFIRM_ACTION_ID = `${ID}/spell-area-confirm`;
const SPELL_PLACEMENT_CANCEL_ACTION_ID = `${ID}/spell-area-cancel`;
const SPELL_MOVEMENT_CONFIRM_ACTION_ID = `${ID}/spell-zone-move-confirm`;
const SPELL_MOVEMENT_CANCEL_ACTION_ID = `${ID}/spell-zone-move-cancel`;
let activeDrag = null;
// The extra-damage circle of a batch; the frost theme uses a deep ice core instead of orange.
const AREA_BATCH_INNER_STYLES = Object.freeze({
  default: Object.freeze({ fillColor: "#f97316", strokeColor: "#f97316", fillOpacity: 0.38 }),
  frost: Object.freeze({ fillColor: "#1e3a8a", strokeColor: "#bfdbfe", fillOpacity: 0.45 }),
});

// Only a Boss Action area may request a theme (the console sends it, e.g. frost for Auril).
function requestedAreaTheme(state) {
  return state?.rule?.spellId === BOSS_ACTION_AREA_SPELL_ID ? String(state?.context?.areaTheme || "") : "";
}
let spellPlacementSession = null;
let spellMovementSession = null;
const spellPlacementStartingRequests = new Set();
// The panel reviews a frozen placement after the tool has returned to the pointer.
// The range belongs to the tool. Only the pieces and their footprints survive.
const boardReviews = new Map();
function releaseBoardReview(requestId) {
  const interactions = boardReviews.get(requestId);
  boardReviews.delete(requestId);
  for (const interaction of interactions || []) interaction?.[1]?.();
}
subscribeSceneEpoch(({ phase }) => {
  if (phase === "unload") for (const id of boardReviews.keys()) releaseBoardReview(id);
});
let currentStyle = loadAoEStyle();
let areaSelectionRevision = 0;
let areaSelectionTimer = null;
let pendingMovedArea = null;
const areaTransforms = new Map();

function areaModeId(shape) {
  return MODE_IDS[shape === "rectangle" ? "line" : shape];
}

function isBoardTokenPlacement(value = spellPlacementSession?.rule) {
  return value?.kind === "board-token";
}

function isPointPlacement(value = spellPlacementSession?.rule) {
  return value?.placement?.mode === "point";
}

function isCenteredPointPlacement(value = spellPlacementSession?.rule) {
  return isPointPlacement(value) && value?.placement?.centered === true;
}

function pointPlacementPosition(state) {
  return point(state?.pointPosition)
    || point(state?.originCellCenter)
    || point(state?.start);
}

function isDirectPointSelection(state) {
  return isPointPlacement(state?.rule)
    && state?.context?.directPointSelection === true;
}

function point(value) {
  const x = Number(value?.x);
  const y = Number(value?.y);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

function gridFootprintCells(bounds, dpi) {
  const min = point(bounds?.min);
  const max = point(bounds?.max);
  const safeDpi = Math.max(1, Number(dpi) || 1);
  if (!min || !max) return { widthCells: 1, heightCells: 1 };
  return {
    widthCells: Math.max(1, Math.round(Math.abs(max.x - min.x) / safeDpi)),
    heightCells: Math.max(1, Math.round(Math.abs(max.y - min.y) / safeDpi)),
  };
}

async function setSpellPlacementToolState(active) {
  await OBR.tool.setMetadata(TOOL_ID, {
    [SPELL_PLACEMENT_META_KEY]: active === true,
  }).catch(() => {});
}

async function setSpellMovementToolState(active) {
  await OBR.tool.setMetadata(TOOL_ID, {
    [SPELL_MOVEMENT_META_KEY]: active === true,
  }).catch(() => {});
}

async function sendSpellPlacementResult(payload) {
  await OBR.broadcast.sendMessage(
    SPELL_AREA_PLACEMENT_CHANNEL,
    { type: "result", ...payload },
    { destination: "LOCAL" },
  ).catch(() => {});
}

async function sendSpellPlacementAccepted(payload = {}) {
  await OBR.broadcast.sendMessage(
    SPELL_AREA_PLACEMENT_CHANNEL,
    {
      type: "accepted",
      requestId: String(payload?.requestId || "").trim(),
      ruleId: String(payload?.ruleId || "").trim(),
    },
    { destination: "LOCAL" },
  ).catch(() => {});
}

function normalizedBatchObjects(context) {
  return (Array.isArray(context?.batch?.objects) ? context.batch.objects : [])
    .map((object) => ({
      id: String(object?.id || "").trim(),
      label: String(object?.label || object?.id || "oggetto").trim(),
      ...(context.pack && Number.isInteger(object?.cells) && object.cells>=1 && object.cells<=4
        ? {cells:object.cells,art:object.art} : {}),
    }))
    .filter((object) => object.id);
}

function currentBatchObject(runtime) {
  const objects = runtime?.batch?.objects || [];
  const index = Number(runtime?.batch?.positions?.length) || 0;
  return objects[index] || null;
}

// A line laid on two given points (Strappare la Cucitura on the seam): the pointer never moves it.
// Only a line placement whose context carries presetLine uses it; every other placement is unchanged.
function normalizedPresetLine(context, rule) {
  const start = point(context?.presetLine?.start);
  const end = point(context?.presetLine?.end);
  if (rule?.geometry?.shape !== "line" || !start || !end || (start.x === end.x && start.y === end.y)) return null;
  return { start, end };
}

// A line that starts on a given point (Cucitura Spezzata: each segment starts where the previous one ended):
// the start is not snapped and the pointer moves only the end. Only a line placement whose context carries
// lineStart uses it; every other placement is unchanged.
function normalizedLineStart(context, rule) {
  const start = point(context?.lineStart);
  return rule?.geometry?.shape === "line" && start && !context?.presetLine ? start : null;
}

// A confirmed shape kept on the map as a plain area (Cucitura del Non-Luogo): the requester names the item,
// so it can remove exactly that drawing later. Only a placement whose context carries keepOnMap uses it.
function normalizedKeepOnMap(context) {
  const id = String(context?.keepOnMap?.id || "").trim();
  const metadata = context?.keepOnMap?.metadata;
  if (!/^[A-Za-z0-9:_-]{8,120}$/.test(id) || !metadata || typeof metadata !== "object" || Array.isArray(metadata)) return null;
  return { id, name: String(context.keepOnMap.name || "Area").slice(0, 80), metadata };
}

// Several shapes of one rule drawn before a single confirmation (e.g. Meteor Swarm).
// Only a placement whose context carries areaBatch uses it; every other placement is unchanged.
function normalizedAreaBatch(context, rule) {
  const count = Math.round(Number(context?.areaBatch?.count));
  if (!(count >= 2 && count <= 12) || isBoardTokenPlacement(rule) || isPointPlacement(rule)) return null;
  return {
    count,
    minDistanceFeet: Math.max(0, Number(context.areaBatch.minDistanceFeet) || 0),
    innerRadiusFeet: Math.max(0, Number(context.areaBatch.innerRadiusFeet) || 0),
    shapes: [],
  };
}

function gridFeetPerCell(multiplier, unit) {
  const value = Number(multiplier);
  const normalized = String(unit || "").trim().toLowerCase();
  if (!(value > 0)) return null;
  if (["ft", "feet", "piedi"].includes(normalized)) return value;
  if (normalized === "m") return (value / 1.5) * 5;
  return null;
}

// Index of the fixed shape whose origin is closer than minDistanceFeet, or -1.
function areaBatchTooClose(areaBatch, state) {
  const feetPerCell = gridFeetPerCell(state?.multiplier, state?.unit);
  if (!(areaBatch?.minDistanceFeet > 0) || !feetPerCell || !(state?.dpi > 0) || !state?.start) return -1;
  return areaBatch.shapes.findIndex((shape) => (
    Math.hypot(shape.start.x - state.start.x, shape.start.y - state.start.y) / state.dpi * feetPerCell
  ) < areaBatch.minDistanceFeet);
}

// The handle of a fixed shape is its inner circle (without one, one cell around the origin):
// inner circles never overlap, so a pointer picks at most one shape. Index or -1.
function areaBatchShapeAt(areaBatch, pointer) {
  let found = -1;
  let nearest = Infinity;
  areaBatch?.shapes.forEach((shape, index) => {
    const handleFeet = Math.max(areaBatch.innerRadiusFeet, shape.feetPerCell || 0);
    const distanceFeet = Math.hypot(shape.start.x - pointer.x, shape.start.y - pointer.y) / shape.dpi * (shape.feetPerCell || 0);
    if (shape.feetPerCell && distanceFeet <= handleFeet && distanceFeet < nearest) {
      found = index;
      nearest = distanceFeet;
    }
  });
  return found;
}

function freeAreaBatchOrdinal(areaBatch) {
  for (let ordinal = 1; ordinal <= areaBatch.count; ordinal += 1) {
    if (!areaBatch.shapes.some((shape) => shape.ordinal === ordinal)) return ordinal;
  }
  return 0;
}

// The extra-damage circle around the origin, on the same cells the hit test uses.
function areaBatchInnerArea(state) {
  const innerRadiusFeet = spellPlacementSession?.areaBatch?.innerRadiusFeet;
  const feetPerCell = gridFeetPerCell(state?.multiplier, state?.unit);
  if (!(innerRadiusFeet > 0) || !feetPerCell || !state?.start) return null;
  const radius = (innerRadiusFeet / feetPerCell) * state.dpi;
  return buildArea("circle", state.start, { x: state.start.x + radius, y: state.start.y }, state.dpi, state.gridOrigin);
}

function releaseAreaBatchShape(runtime, shape) {
  if (!shape?.interaction) return;
  shape.interaction[1]?.();
  runtime.previewInteractions = (runtime.previewInteractions || []).filter((entry) => entry !== shape.interaction);
}

// A released shape stays on the map with its number; dragging its inner circle moves it again.
async function fixAreaBatchShape(state, area) {
  const runtime = spellPlacementSession;
  const areaBatch = runtime?.areaBatch;
  if (!areaBatch || areaBatch.shapes.length >= areaBatch.count) return;
  const close = areaBatchTooClose(areaBatch, state);
  if (close >= 0) {
    // It stays the active shape: the next drag replaces it and the confirmation refuses it.
    state.finishing = false;
    await OBR.notification.show(
      `Troppo vicina all'esplosione ${areaBatch.shapes[close].ordinal}: i centri devono distare almeno ${formatMeasure(areaBatch.minDistanceFeet / 5 * 1.5)} m. Ridisegnala.`,
      "WARNING",
    );
    return;
  }
  const ordinal = areaBatch.shapes.some((shape) => shape.ordinal === state.batchOrdinal)
    ? freeAreaBatchOrdinal(areaBatch)
    : state.batchOrdinal || freeAreaBatchOrdinal(areaBatch);
  const shape = {
    ordinal,
    castPoint: pointPlacementPosition(state),
    type: state.type,
    start: point(state.start),
    end: point(state.end),
    dpi: state.dpi,
    feetPerCell: gridFeetPerCell(state.multiplier, state.unit),
    gridOrigin: point(state.gridOrigin),
    area,
    interaction: state.interaction,
  };
  areaBatch.shapes.push(shape);
  areaBatch.shapes.sort((a, b) => a.ordinal - b.ordinal);
  if (state.interaction) runtime.previewInteractions.push(state.interaction);
  state.interaction = null;
  activeDrag = null;
  shape.interaction?.[0]?.((items) => {
    if (items[2]?.text) items[2].text.plainText = `${ordinal}/${areaBatch.count}`;
  });
  runtime.session = reviewSpellAreaPlacement(runtime.session, {
    type: shape.type,
    start: shape.start,
    end: shape.end,
    ...(area.type === "circle" ? { radius: area.radius } : {}),
    dpi: shape.dpi,
    gridOrigin: shape.gridOrigin,
    targetIds: [],
  });
  await sendSpellPlacementProgress(runtime);
  if (areaBatch.shapes.length === areaBatch.count) {
    await OBR.notification.show(
      `Tutte le ${areaBatch.count} esplosioni sono sulla mappa: conferma, oppure trascina il centro di una per spostarla.`,
      "INFO",
    );
  }
}

// CAP-MULTIAREA, the general rule (spellMultiAreaCore.js): an area rule with placement.multiArea draws its shapes one
// by one; a released shape stays on the map with its number, pressing on the number takes it off, and one confirmation
// takes them together. Its own path: the Boss Actions' areaBatch above is a case of its own and stays as it is.
async function sendMultiAreaProgress(runtime) {
  const multiArea = runtime?.multiArea;
  if (!multiArea) return;
  await OBR.broadcast.sendMessage(
    SPELL_AREA_PLACEMENT_CHANNEL,
    {
      type: "progress",
      requestId: runtime.session.requestId,
      ruleId: runtime.session.ruleId,
      spellId: runtime.session.spellId,
      casterId: runtime.session.casterId,
      status: "placing",
      context: runtime.context,
      preview: runtime.session.preview,
      batchIndex: multiArea.shapes.length,
      batchTotal: multiArea.count,
      multiArea: spellMultiAreaProgress(multiArea),
      message: spellMultiAreaMessage(multiArea),
    },
    { destination: "LOCAL" },
  ).catch(() => {});
}

async function fixMultiAreaShape(state, area) {
  const runtime = spellPlacementSession;
  const multiArea = runtime?.multiArea;
  if (!multiArea || multiArea.shapes.length >= multiArea.count) return;
  const ordinal = spellMultiAreaFreeOrdinal(multiArea);
  const shape = {
    ordinal,
    castPoint: pointPlacementPosition(state),
    type: state.type,
    start: point(state.start),
    end: point(state.end),
    dpi: state.dpi,
    gridOrigin: point(state.gridOrigin),
    area,
    middle: spellMultiAreaShapeMiddle(area),
    interaction: state.interaction,
  };
  multiArea.shapes.push(shape);
  multiArea.shapes.sort((a, b) => a.ordinal - b.ordinal);
  if (state.interaction) runtime.previewInteractions.push(state.interaction);
  state.interaction = null;
  activeDrag = null;
  shape.interaction?.[0]?.((items) => {
    if (items[2]?.text) items[2].text.plainText = spellMultiAreaShapeLabel(multiArea, ordinal);
  });
  runtime.session = reviewSpellAreaPlacement(runtime.session, {
    type: shape.type,
    start: shape.start,
    end: shape.end,
    ...(area.type === "circle" ? { radius: area.radius } : {}),
    dpi: shape.dpi,
    gridOrigin: shape.gridOrigin,
    targetIds: [],
  });
  await sendMultiAreaProgress(runtime);
  if (multiArea.shapes.length === multiArea.count) {
    await OBR.notification.show(spellMultiAreaMessage(multiArea, "full"), "INFO");
  }
}

// Pressing on a placed shape's number takes it off the map; the next one drawn takes its number back.
function removeMultiAreaShapeAt(pointer) {
  const runtime = spellPlacementSession;
  const multiArea = spellMovementSession ? null : runtime?.multiArea;
  const index = multiArea ? spellMultiAreaShapeAt(multiArea, pointer) : -1;
  if (index < 0) return false;
  const [shape] = multiArea.shapes.splice(index, 1);
  shape.interaction?.[1]?.();
  runtime.previewInteractions = (runtime.previewInteractions || []).filter((entry) => entry !== shape.interaction);
  void sendMultiAreaProgress(runtime);
  void OBR.notification.show(spellMultiAreaMessage(multiArea, "removed", { ordinal: shape.ordinal }), "INFO");
  return true;
}

async function confirmMultiAreaPlacement(runtime) {
  const multiArea = runtime.multiArea;
  const problem = spellMultiAreaConfirmProblem(multiArea);
  if (problem) {
    await OBR.notification.show(problem, "WARNING");
    return;
  }
  const hitTargetIds = [];
  for (const shape of multiArea.shapes) {
    hitTargetIds.push(await findHitTargetIds(shape.area, runtime.rule));
    if (spellPlacementSession !== runtime) return;
  }
  const preview = spellMultiAreaPreview(multiArea, hitTargetIds, {
    includeCaster: runtime.rule.targeting.includeCaster === true,
    casterId: runtime.session.casterId,
  });
  const [first] = multiArea.shapes;
  runtime.session = reviewSpellAreaPlacement(runtime.session, {
    type: first.type,
    start: first.start,
    end: first.end,
    ...(first.area.type === "circle" ? { radius: first.area.radius } : {}),
    dpi: first.dpi,
    gridOrigin: first.gridOrigin,
    targetIds: preview.targetIds,
    areas: preview.areas,
  });
  await closeSpellPlacement("confirmed");
}

async function sendSpellPlacementProgress(runtime) {
  const batch = runtime?.batch;
  const areaBatch = runtime?.areaBatch;
  const anchoredPreview = runtime?.context?.autoConfirmAnchor === true;
  if (!batch?.objects?.length && !anchoredPreview && !areaBatch) return;
  const placed = batch?.positions?.length || 0;
  const next = currentBatchObject(runtime);
  await OBR.broadcast.sendMessage(
    SPELL_AREA_PLACEMENT_CHANNEL,
    {
      type: "progress",
      requestId: runtime.session.requestId,
      ruleId: runtime.session.ruleId,
      spellId: runtime.session.spellId,
      casterId: runtime.session.casterId,
      status: "placing",
      context: runtime.context,
      preview: runtime.session.preview,
      batchIndex: areaBatch ? areaBatch.shapes.length : placed,
      batchTotal: areaBatch ? areaBatch.count : batch?.objects?.length || 0,
      message: areaBatch
        ? areaBatch.shapes.length < areaBatch.count
          ? `Esplosioni sulla mappa: ${areaBatch.shapes.length}/${areaBatch.count}. Disegna la successiva.`
          : `Tutte le ${areaBatch.count} esplosioni sono sulla mappa: conferma.`
        : anchoredPreview
        ? "Area ancorata al bersaglio dell'attacco."
        : next
          ? `Posiziona ${next.label.toLocaleLowerCase("it")} (${placed + 1}/${batch.objects.length}).`
          : "Tutti gli oggetti sono posizionati. Conferma il gruppo.",
    },
    { destination: "LOCAL" },
  ).catch(() => {});
}

async function casterGeometry(casterId) {
  if (!casterId) return null;
  try {
    const [bounds, items] = await Promise.all([
      OBR.scene.items.getItemBounds([casterId]),
      OBR.scene.items.getItems([casterId]).catch(() => []),
    ]);
    const min = point(bounds?.min);
    const max = point(bounds?.max);
    const center = point(bounds?.center)
      || (min && max ? {
        x: (Number(bounds.min.x) + Number(bounds.max.x)) / 2,
        y: (Number(bounds.min.y) + Number(bounds.max.y)) / 2,
      } : null);
    if (center && min && max) {
      return {
        center,
        bounds: { min, max },
        name: String(items?.[0]?.name || "").trim(),
        item: items?.[0],
      };
    }
  } catch {}
  return null;
}

async function wildfireOrigin(caster, rule, context) {
  const flame=context?.phase==="species-trait" && context.cauterizingFlames===true;
  if (!flame && (context?.phase !== "cast" || context.recreation || context.spiritOrigin || context.anchorTargetId ||
      rule.placement.origin !== "point" || !rule.placement.range || context.spellId !== rule.spellId)) return null;
  const parent = enhancedBondParent(caster?.item, META_KEY);
  if (!parent) return null;
  const range = getSpellDefinition(rule.spellId)?.range;
  if (!flame && (!range || selfRange(range))) return null;
  const spirit = await casterGeometry(parent.mechanics.wildfireId);
  return spirit?.item && enhancedBondSpirit(caster.item, [spirit.item], META_KEY) ? spirit.center : null;
}

function castPoints(runtime) {
  const spiritOrigin = runtime?.wildfireOrigin;
  if (!spiritOrigin) return {};
  const shapes = runtime.multiArea?.shapes || runtime.areaBatch?.shapes || [];
  const previous = runtime.batch
    ? runtime.batch.positions.map(object => object.position)
    : shapes.map(shape => shape.castPoint);
  return { spiritOrigin, previous };
}

async function restoreSpellPlacementTool(previousTool) {
  const toolId = String(previousTool?.id || "");
  const modeId = String(previousTool?.modeId || "");
  if (!toolId) return;
  await OBR.tool.activateTool(toolId).catch(() => {});
  if (modeId) await OBR.tool.activateMode(toolId, modeId).catch(() => {});
}

// The exception to the range (spellAreaPlacementCore.spellAreaRangeRetry): true on the second try on a refused point, and the
// placement says so to whoever measures it again (a teleport's destination, a board token).
function grantRangeException(origin, dpi) {
  const runtime = spellPlacementSession;
  if (!runtime) return false;
  const now = Date.now();
  if (spellAreaRangeRetry(runtime.refusedRangePoint, { origin, dpi, now })) {
    runtime.refusedRangePoint = null;
    runtime.rangeOverride = true;
    return true;
  }
  runtime.refusedRangePoint = { origin, at: now };
  return false;
}

async function closeSpellPlacement(status, {
  error = "",
  reason = "",
  restoreTool = true,
} = {}) {
  const runtime = spellPlacementSession;
  if (!runtime) return;
  if (status === "confirmed" && isBoardTokenPlacement(runtime.rule) && runtime.context?.holdBoardPreview === true) {
    const id = runtime.session.requestId;
    const held = runtime.previewInteractions.splice(0);
    if (activeDrag?.spellPlacementRequestId === id && activeDrag.boardTokenReviewed && activeDrag.interaction) {
      held.push(activeDrag.interaction);
      activeDrag.interaction = null;
    }
    boardReviews.set(id, held);
  }
  cancelDrag();
  for (const interaction of runtime.previewInteractions || []) interaction?.[1]?.();
  runtime.previewInteractions = [];
  runtime.rangePreview?.[1]?.();
  runtime.rangePreview = null;
  spellPlacementSession = null;
  const completed = completePlacementSession(runtime.session, status, error);
  await setSpellPlacementToolState(false);
  await sendSpellPlacementResult({
    requestId: completed.requestId,
    ruleId: completed.ruleId,
    spellId: completed.spellId,
    casterId: completed.casterId,
    ...(completed.ruleChoice ? { ruleChoice: completed.ruleChoice } : {}),
    ...(runtime.context && typeof runtime.context === "object"
      ? { context: runtime.context }
      : {}),
    status: completed.phase,
    preview: (runtime.rangeOverride || runtime.reviewKey) && completed.preview
      ? { ...completed.preview, ...(runtime.rangeOverride ? { rangeOverride: true } : {}),
        ...(runtime.reviewKey ? { reviewKey: runtime.reviewKey } : {}) }
      : completed.preview,
    ...(completed.error ? { error: completed.error } : {}),
    ...(reason ? { reason } : {}),
  });
  if (restoreTool) await restoreSpellPlacementTool(completed.previousTool);
}

async function closeSpellZoneMovement(status, {
  error = "",
  reason = "",
  restoreTool = true,
} = {}) {
  const runtime = spellMovementSession;
  if (!runtime) return;
  cancelDrag();
  runtime.previewInteraction?.[1]?.();
  runtime.previewInteraction = null;
  spellMovementSession = null;
  await setSpellMovementToolState(false);
  await sendSpellPlacementResult({
    requestId: runtime.requestId,
    ruleId: runtime.ruleId,
    spellId: runtime.rule?.spellId || "",
    casterId: runtime.casterId,
    instanceId: runtime.instanceId,
    zoneItemId: runtime.zoneItemId,
    status,
    ...(runtime.preview ? { preview: runtime.preview } : {}),
    ...(error ? { error } : {}),
    ...(reason ? { reason } : {}),
  });
  if (restoreTool) await restoreSpellPlacementTool(runtime.previousTool);
}

async function beginSpellPlacement(data) {
  const requestId = String(data?.requestId || "").trim();
  const ruleId = String(data?.ruleId || "").trim();
  const casterId = String(data?.casterId || "").trim();
  const ruleChoice = String(data?.ruleChoice || "").trim();
  if (!requestId || !ruleId) {
    await sendSpellPlacementResult({
      requestId,
      ruleId,
      status: "error",
      error: "placement-request-invalid",
    });
    return;
  }
  if (spellPlacementSession) {
    await sendSpellPlacementResult({
      requestId,
      ruleId,
      status: "error",
      error: "placement-session-busy",
    });
    return;
  }
  const placementContext = data?.context && typeof data.context === "object"
    ? data.context
    : null;
  const autoAnchor = placementContext?.autoConfirmAnchor === true;
  const anchorTargetId = String(placementContext?.anchorTargetId || "").trim();
  const baseRule = getSpellAreaRuleById(ruleId);
  const rule = getSpellAreaRuleForPlacement(ruleId, ruleChoice, placementContext);
  const anchorBounds = anchorTargetId
    ? await OBR.scene.items.getItemBounds([anchorTargetId]).catch(() => null)
    : null;
  if (anchorTargetId && !anchorBounds?.center) {
    await sendSpellPlacementResult({
      requestId,
      ruleId,
      status: "error",
      error: "placement-anchor-target-unavailable",
      context: placementContext,
    });
    return;
  }
  const parentZoneId = String(placementContext?.parentZoneId || "").trim();
  const [parentZone] = parentZoneId
    ? await OBR.scene.items.getItems([parentZoneId]).catch(() => [])
    : [];
  const parentArea = parentZone ? translatedZoneArea(parentZone) : null;
  if (spellAreaPlacementParentUnavailable(placementContext, parentZone, parentArea)) {
    await sendSpellPlacementResult({
      requestId,
      ruleId,
      status: "error",
      error: "placement-parent-zone-unavailable",
      context: placementContext,
    });
    return;
  }
  if (
    baseRule?.placementChoices?.length
    && ruleChoice
    && !baseRule.placementChoices.some((choice) => choice.id === ruleChoice)
  ) {
    await sendSpellPlacementResult({
      requestId,
      ruleId,
      status: "error",
      error: "placement-choice-invalid",
    });
    return;
  }
  if (!rule) {
    await sendSpellPlacementResult({
      requestId,
      ruleId,
      status: "error",
      error: "placement-rule-unknown",
    });
    return;
  }
  const needsCaster = ["caster", "caster-adjacent"].includes(rule.placement.origin)
    || !!rule.placement.range
    || placementContext?.snapToItemCenter === true;
  const caster = needsCaster ? await casterGeometry(casterId) : null;
  if (needsCaster && !caster) {
    await sendSpellPlacementResult({
      requestId,
      ruleId,
      status: "error",
      error: "placement-caster-unavailable",
    });
    return;
  }

  const [previousToolId, previousModeId] = await Promise.all([
    OBR.tool.getActiveTool().catch(() => ""),
    OBR.tool.getActiveToolMode().catch(() => ""),
  ]);
  const previousTool = {
    id: previousToolId,
    modeId: previousModeId,
  };
  let runtime = null;
  try {
    runtime = {
      session: createSpellAreaPlacementSession({
        requestId,
        rule,
        casterId,
        ruleChoice,
        previousToolId,
        previousModeId,
      }),
      rule,
      casterName: caster?.name || "",
      secretSpirit: !!(rule.boardToken?.spirit || rule.boardToken?.pack) &&
        (caster?.item?.visible === false || data?.context?.privatePack===true),
      context: data?.context && typeof data.context === "object"
        ? data.context
        : null,
      parentArea,
      wildfireOrigin: await wildfireOrigin(caster, rule, placementContext),
      casterOrigin: point(placementContext?.spiritOrigin) || caster?.center || null,
      casterBounds: point(placementContext?.spiritOrigin) ? null : caster?.bounds || null,
      anchorOrigin: anchorBounds?.center || null,
      rangePreview: null,
      batch: normalizedBatchObjects(data?.context).length
        ? {
          objects: normalizedBatchObjects(data?.context),
          positions: [],
        }
        : null,
      areaBatch: normalizedAreaBatch(data?.context, rule),
      // A count that grows with the slot (Bones of the Earth) reads the slot the panel sends.
      multiArea: createSpellMultiAreaRuntime(rule, { slotLevel: data?.context?.slotLevel }),
      presetLine: normalizedPresetLine(data?.context, rule),
      lineStart: normalizedLineStart(data?.context, rule),
      previewInteractions: [],
      // Public, random and unrelated to the request, caster and spell instance.
      reviewKey: data?.context?.holdBoardPreview && isBoardTokenPlacement(rule)
        ? Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, "0")).join("")
        : "",
    };
    spellPlacementSession = runtime;
    const [dpiValue, scale] = await Promise.all([
      OBR.scene.grid.getDpi().catch(() => 150),
      OBR.scene.grid.getScale().catch(() => ({ parsed: { multiplier: 1.5, unit: "m" } })),
    ]);
    if (spellPlacementSession !== runtime) return;
    const dpi = Math.max(1, Number(dpiValue) || 150);
    const gridScale = {
      multiplier: Math.max(0, Number(scale?.parsed?.multiplier) || 1.5),
      unit: String(scale?.parsed?.unit || "m").trim(),
    };
    const rangePreview = autoAnchor
      ? null
      : await startSpellRangePreview({
        origin: runtime.casterOrigin,
        wildfireOrigin: runtime.wildfireOrigin,
        range: rule.placement.range,
        dpi,
        scale: gridScale,
        strokeWidth: Math.max(2, dpi * 0.035 * currentStyle.strokeWidth),
      });
    if (spellPlacementSession !== runtime) {
      rangePreview?.[1]?.();
      return;
    }
    runtime.rangePreview = rangePreview;
    if (!autoAnchor) {
      await setSpellPlacementToolState(true);
      await OBR.tool.activateTool(TOOL_ID);
      await OBR.tool.activateMode(TOOL_ID, areaModeId(rule.geometry.shape));
    }
    if (autoAnchor) {
      // A target-anchored area has no independent placement decision: the
      // selected token supplies the origin and the live preview is prepared
      // without activating the interactive placement tool.
      startDrag(rule.geometry.shape, { pointerPosition: anchorBounds.center });
    } else if (runtime.presetLine) {
      // The line is already on its two points: the GM only reviews and confirms it.
      startDrag(rule.geometry.shape, { pointerPosition: runtime.presetLine.end });
      if (activeDrag?.presetLine) activeDrag.ended = true;
    }
    if (runtime.multiArea) await sendMultiAreaProgress(runtime);
  } catch (error) {
    if (spellPlacementSession !== runtime) return;
    const message = String(error?.message || error || "placement-start-failed");
    runtime?.rangePreview?.[1]?.();
    spellPlacementSession = null;
    await setSpellPlacementToolState(false);
    await sendSpellPlacementResult({
      requestId,
      ruleId,
      status: "error",
      error: message,
    });
    await restoreSpellPlacementTool(previousTool);
  }
}

async function beginSpellZoneMovement(data) {
  const requestId = String(data?.requestId || "").trim();
  const ruleId = String(data?.ruleId || "").trim();
  const casterId = String(data?.casterId || "").trim();
  const instanceId = String(data?.instanceId || "").trim();
  const zoneItemId = String(data?.zoneItemId || "").trim();
  if (!requestId || !ruleId || !instanceId || !zoneItemId) {
    await sendSpellPlacementResult({
      requestId,
      ruleId,
      status: "error",
      error: "movement-request-invalid",
    });
    return;
  }
  if (spellPlacementSession || spellMovementSession) {
    await sendSpellPlacementResult({
      requestId,
      ruleId,
      status: "error",
      error: "placement-session-busy",
    });
    return;
  }
  const rule = getSpellAreaRuleById(ruleId);
  const [zoneItem] = await OBR.scene.items.getItems([zoneItemId]).catch(() => []);
  const metadata = zoneItem?.metadata?.[SPELL_STATIC_ZONE_META_KEY];
  const movementMode = rule?.zonePolicy?.movement?.mode;
  if (
    !rule
    || !["action", "bonus-action"].includes(movementMode)
    || !zoneItem
    || metadata?.role !== "root"
    || String(metadata.instanceId || "") !== instanceId
    || (casterId && String(metadata.casterId || "") !== casterId)
  ) {
    await sendSpellPlacementResult({
      requestId,
      ruleId,
      status: "error",
      error: "movement-zone-stale",
    });
    return;
  }
  const [previousToolId, previousModeId, dpiValue, scale] = await Promise.all([
    OBR.tool.getActiveTool().catch(() => ""),
    OBR.tool.getActiveToolMode().catch(() => ""),
    OBR.scene.grid.getDpi().catch(() => 150),
    OBR.scene.grid.getScale().catch(() => ({ parsed: { multiplier: 1.5, unit: "m" } })),
  ]);
  const runtime = {
    requestId,
    ruleId,
    rule,
    casterId,
    instanceId,
    zoneItemId,
    zoneItem,
    initialPosition: point(zoneItem.position),
    // The point the pointer carries: the zone's center (its circle's, else its shape's), not where the drag starts.
    zoneCenter: (() => {
      const area = translatedZoneArea(zoneItem);
      return area ? point(areaLabelPosition(area)) : null;
    })(),
    contactTargetId: String(data?.contactTargetId || "").trim(),
    movementChoice: String(data?.movementChoice || "").trim(),
    sceneEpoch: Number.isFinite(Number(data?.sceneEpoch))
      ? Number(data.sceneEpoch)
      : currentSceneEpoch(),
    dpi: Math.max(1, Number(dpiValue) || 150),
    scale: {
      multiplier: Math.max(0, Number(scale?.parsed?.multiplier) || 1.5),
      unit: String(scale?.parsed?.unit || "m").trim(),
    },
    previousTool: { id: previousToolId, modeId: previousModeId },
    preview: null,
  };
  spellMovementSession = runtime;
  try {
    await setSpellMovementToolState(true);
    await OBR.tool.activateTool(TOOL_ID);
    await OBR.tool.activateMode(TOOL_ID, areaModeId(rule.geometry.shape));
  } catch (error) {
    if (spellMovementSession !== runtime) return;
    spellMovementSession = null;
    await setSpellMovementToolState(false);
    await sendSpellPlacementResult({
      requestId,
      ruleId,
      status: "error",
      error: String(error?.message || error || "movement-start-failed"),
    });
    await restoreSpellPlacementTool(runtime.previousTool);
  }
}

function boundaryCommands(cells) {
  const commands = [];
  for (const loop of buildCellBoundaryLoops(cells)) {
    if (!loop.length) continue;
    commands.push([Command.MOVE, loop[0].x, loop[0].y]);
    for (let index = 1; index < loop.length; index += 1) {
      commands.push([Command.LINE, loop[index].x, loop[index].y]);
    }
    commands.push([Command.CLOSE]);
  }
  return commands;
}

function geometryCommands(area) {
  if (area?.clippedToParent || area?.ring || area?.areaRole === "side-band") {
    return boundaryCommands(area.cells);
  }
  if (area?.type === "circle" && (area.footprint?.halfWidth > 0 || area.footprint?.halfHeight > 0)) {
    return footprintEmanationCommands(area);
  }
  if (area?.type === "circle") {
    const { x, y } = area.origin;
    const radius = area.radius;
    const handle = radius * 0.5522847498;
    return [
      [Command.MOVE, x + radius, y],
      [Command.CUBIC, x + radius, y + handle, x + handle, y + radius, x, y + radius],
      [Command.CUBIC, x - handle, y + radius, x - radius, y + handle, x - radius, y],
      [Command.CUBIC, x - radius, y - handle, x - handle, y - radius, x, y - radius],
      [Command.CUBIC, x + handle, y - radius, x + radius, y - handle, x + radius, y],
      [Command.CLOSE],
    ];
  }
  if (!Array.isArray(area?.points) || !area.points.length) return [];
  const commands = [[Command.MOVE, area.points[0].x, area.points[0].y]];
  for (let index = 1; index < area.points.length; index += 1) {
    commands.push([Command.LINE, area.points[index].x, area.points[index].y]);
  }
  commands.push([Command.CLOSE]);
  return commands;
}

// Boss Action emanations (Blinding Gleam, Divine Brilliance): centred on the boss token, which may be large.
function isBossEmanation(state) {
  return state?.rule?.spellId === BOSS_ACTION_AREA_SPELL_ID
    && state.rule.placement?.origin === "caster"
    && state.type === "circle"
    && !!state.casterBounds;
}

// The outline of an emanation from a large token: the rectangle through its edge-cell centres grown by
// the radius, with rounded corners.
function footprintEmanationCommands(area) {
  const { x: cx, y: cy } = area.origin;
  const x = area.footprint.halfWidth, y = area.footprint.halfHeight, r = area.radius;
  const k = r * 0.5522847498;
  return [
    [Command.MOVE, cx + x + r, cy - y],
    [Command.LINE, cx + x + r, cy + y],
    [Command.CUBIC, cx + x + r, cy + y + k, cx + x + k, cy + y + r, cx + x, cy + y + r],
    [Command.LINE, cx - x, cy + y + r],
    [Command.CUBIC, cx - x - k, cy + y + r, cx - x - r, cy + y + k, cx - x - r, cy + y],
    [Command.LINE, cx - x - r, cy - y],
    [Command.CUBIC, cx - x - r, cy - y - k, cx - x - k, cy - y - r, cx - x, cy - y - r],
    [Command.LINE, cx + x, cy - y - r],
    [Command.CUBIC, cx + x + k, cy - y - r, cx + x + r, cy - y - k, cx + x + r, cy - y],
    [Command.CLOSE],
  ];
}

// An area written "within N feet" (rule geometry metric "grid"): a circle of that radius from the caster's space. The
// metric and the caster's footprint travel with the area (placement, stored metadata) so every rebuild finds the same cells.
function areaMetricFields(rule, state = {}) {
  return rule?.geometry?.metric === "grid"
    ? { metric: "grid", footprint: gridFootprintCells(state.casterBounds, state.dpi) }
    : {};
}

function spellAreaGeometryOptions(rule, state = {}) {
  return {
    ...areaMetricFields(rule, state),
    widthSquares: state.widthCells,
    widthAnchor: rule?.geometry?.widthAnchor,
    ...(rule?.geometry?.ring === true
      ? {
        ring: true,
        ringInnerSquares: state.ringInnerCells,
      }
      : {}),
  };
}

function previewPath(
  name,
  fillOpacity,
  strokeOpacity,
  strokeWidth,
  fillColor = currentStyle.fillColor,
  strokeColor = currentStyle.strokeColor,
) {
  return buildPath()
    .commands([])
    .fillRule("evenodd")
    .fillColor(fillColor)
    .fillOpacity(fillOpacity)
    .strokeColor(strokeColor)
    .strokeOpacity(strokeOpacity)
    .strokeWidth(strokeWidth)
    .locked(true)
    .disableHit(true)
    .layer("DRAWING")
    .metadata({ [PREVIEW_META_KEY]: true })
    .name(name)
    .build();
}

function spellRangePreviewPath(origin, radius, strokeWidth) {
  const preview = previewPath(
    "Portata incantesimo",
    0.04,
    0.9,
    Math.max(2, strokeWidth * 0.8),
    "#ef4444",
    "#ef4444",
  );
  // A range is the radius of a circle around the caster (spellAreaOriginWithinRange).
  preview.commands = geometryCommands({
    type: "circle",
    origin,
    radius,
  });
  return preview;
}

function radiusLabel(dpi, text = "", name = "Raggio AoE") {
  const width = Math.max(180, dpi * 3.2);
  const height = Math.max(64, dpi * 0.72);
  return buildText()
    .plainText(text)
    .textType("PLAIN")
    .width(width)
    .height(height)
    .padding(Math.max(4, dpi * 0.035))
    .fontFamily("Helvetica, Arial, sans-serif")
    .fontSize(Math.max(32, dpi * 0.31))
    .fontWeight(700)
    .textAlign("CENTER")
    .textAlignVertical("MIDDLE")
    .fillColor("#ffffff")
    .strokeColor("#0f172a")
    .strokeOpacity(0.95)
    .strokeWidth(Math.max(2, dpi * 0.018))
    .locked(true)
    .disableHit(true)
    .layer("TEXT")
    .metadata({ [PREVIEW_META_KEY]: true })
    .name(name)
    .build();
}

async function startSpellRangePreview({
  wildfireOrigin = null,
  origin = null,
  range = null,
  dpi = 150,
  scale = {},
  strokeWidth = 2,
} = {}) {
  const radius = spellAreaRangeCells(range, scale) * Math.max(1, Number(dpi) || 1);
  if (!origin || !(radius > 0)) return null;
  const path = spellRangePreviewPath(origin, radius, strokeWidth);
  const label = radiusLabel(
    dpi,
    `Gittata: ${formatMeasure(range.value)}m`,
    "Gittata incantesimo",
  );
  const width = Number(label.text?.width) || Math.max(180, dpi * 3.2);
  const height = Number(label.text?.height) || Math.max(64, dpi * 0.72);
  const gap = Math.max(8, dpi * 0.08);
  label.position = {
    x: origin.x - width / 2,
    y: origin.y - radius - height - gap,
  };
  const preview = [path, label];
  if (wildfireOrigin && (wildfireOrigin.x !== origin.x || wildfireOrigin.y !== origin.y)) {
    preview.push(spellRangePreviewPath(wildfireOrigin, radius, strokeWidth));
  }
  return OBR.interaction.startItemInteraction(preview);
}

function formatMeasure(value) {
  return new Intl.NumberFormat("it-IT", { maximumFractionDigits: 1 }).format(value);
}

function areaLabelPosition(area) {
  if (area.type === "circle") return area.origin;
  const points = Array.isArray(area.points) ? area.points : [area.origin];
  return points.reduce((result, entry) => ({
    x: result.x + entry.x / points.length,
    y: result.y + entry.y / points.length,
  }), { x: 0, y: 0 });
}

function updateConeOrigin(state) {
  if (state?.type !== "cone" || !state.originCellCenter) return;
  if (!state.spellPlacementRequestId && state.originSnapKind === "corner") {
    state.start = state.originCellCenter;
    return;
  }
  const sideDirection = state.rule?.placement?.origin === "caster-adjacent"
    && state.casterOrigin
    ? {
      x: state.casterOrigin.x - state.originCellCenter.x,
      y: state.casterOrigin.y - state.originCellCenter.y,
    }
    : {
      x: Number(state.rawEnd?.x) - state.originCellCenter.x,
      y: Number(state.rawEnd?.y) - state.originCellCenter.y,
    };
  if (!(Math.hypot(sideDirection.x, sideDirection.y) > 1e-9)) return;
  state.start = nearestGridCellSideCenter(
    state.originCellCenter,
    state.gridOrigin,
    state.dpi,
    sideDirection,
  ).position;
}

function fissureEndpoints(parentArea, rawStart, rawEnd) {
  const center = point(parentArea?.origin);
  const radius = Number(parentArea?.radius);
  if (!center || !Number.isFinite(radius) || radius <= 0) return null;
  const radial = {
    x: Number(rawStart?.x) - center.x,
    y: Number(rawStart?.y) - center.y,
  };
  const fallbackRadial = {
    x: Number(rawEnd?.x) - center.x,
    y: Number(rawEnd?.y) - center.y,
  };
  const radialLength = Math.hypot(radial.x, radial.y)
    || Math.hypot(fallbackRadial.x, fallbackRadial.y)
    || 1;
  const radialSource = Math.hypot(radial.x, radial.y) > 1e-9
    ? radial
    : fallbackRadial;
  const start = {
    x: center.x + radialSource.x * radius / radialLength,
    y: center.y + radialSource.y * radius / radialLength,
  };
  let direction = {
    x: Number(rawEnd?.x) - start.x,
    y: Number(rawEnd?.y) - start.y,
  };
  const inward = { x: center.x - start.x, y: center.y - start.y };
  if (
    !(Math.hypot(direction.x, direction.y) > 1e-9)
    || direction.x * inward.x + direction.y * inward.y <= 0
  ) {
    direction = inward;
  }
  const directionLength = Math.hypot(direction.x, direction.y) || 1;
  const normalized = {
    x: direction.x / directionLength,
    y: direction.y / directionLength,
  };
  const offset = { x: start.x - center.x, y: start.y - center.y };
  const distanceToExit = -2 * (
    offset.x * normalized.x + offset.y * normalized.y
  );
  if (!(distanceToExit > 0)) return null;
  return {
    start,
    end: {
      x: start.x + normalized.x * distanceToExit,
      y: start.y + normalized.y * distanceToExit,
    },
  };
}

function renderDrag(state) {
  if (!state?.ready || !state.interaction || !state.start || !state.end) return null;
  updateConeOrigin(state);
  if (state.spellPlacementRequestId) {
    if (
      state.context?.childKind === "fissure"
      && state.parentArea?.type === "circle"
      && point(state.parentArea.origin)
      && Number(state.parentArea.radius) > 0
    ) {
      const endpoints = fissureEndpoints(
        state.parentArea,
        state.rawStart,
        state.rawEnd,
      );
      if (endpoints) {
        state.start = endpoints.start;
        state.end = endpoints.end;
      }
    } else if (state.pointPreview) {
      // Use the same centre as range validation and the committed destination.
      state.start = state.pointPreview.start;
      state.end = state.pointPreview.end;
    } else if (state.presetLine) {
      state.start = state.presetLine.start;
      state.end = state.presetLine.end;
    } else {
      state.end = constrainedSpellAreaEnd({
        shape: state.type,
        start: state.start,
        pointer: state.rawEnd,
        dpi: state.dpi,
        sizeCells: state.sizeCells,
        upTo: state.rule?.geometry?.lengthUpTo === true,
      });
    }
  }
  let area = state.pointPreview || buildArea(
    state.type,
    state.start,
    state.end,
    state.dpi,
    state.gridOrigin,
    {
      ...spellAreaGeometryOptions(state.rule, state),
    },
  );
  // A Boss Action emanation radiates from the cells the boss token occupies, not from its centre
  // (same rule as the custom auras); a 1x1 token keeps exactly the circle above.
  if (isBossEmanation(state)) {
    area = buildFootprintEmanationArea(state.start, gridFootprintCells(state.casterBounds, state.dpi), state.sizeCells, state.dpi, state.gridOrigin);
  }
  if (state.context?.childKind === "fissure") {
    area = clipChildZoneAreaToParent({
      parentArea: state.parentArea,
      childArea: {
        ...area,
        centerlineStart: state.start,
        centerlineEnd: state.end,
      },
    });
  }
  state.area = area;
  const innerArea = state.spellPlacementRequestId && spellPlacementSession?.areaBatch?.innerRadiusFeet > 0 ? areaBatchInnerArea(state) : null;
  const [update] = state.interaction;
  update((items) => {
    if (items[0]) items[0].commands = state.pointPreview ? geometryCommands(area) : boundaryCommands(area.cells);
    if (items[1]) items[1].commands = geometryCommands(area);
    if (items[3] && innerArea) items[3].commands = boundaryCommands(innerArea.cells);
    if (items[2]) {
      const worldDistance = area.squares * state.multiplier;
      items[2].text.plainText = state.measureLabel
        || `${formatMeasure(worldDistance)} ${state.unit}`.trim();
      const center = areaLabelPosition(area);
      const width = Number(items[2].text?.width) || Math.max(120, state.dpi * 2.4);
      const height = Number(items[2].text?.height) || Math.max(44, state.dpi * 0.48);
      items[2].position = { x: center.x - width / 2, y: center.y - height / 2 };
    }
  });
  return area;
}

function boardTokenGridVertex(pointer, gridOrigin, dpi) {
  return nearestGridCorner(pointer, gridOrigin, dpi)?.position || null;
}

function boardTokenPlacementSnap(pointer, gridOrigin, dpi, rule) {
  const objectSize = getAnimatedObjectSize(
    activeDrag?.context?.objectSize || spellPlacementSession?.context?.objectSize,
  );
  const spaceCells = Math.max(0.5, Number(
    (rule?.boardToken?.pack && currentBatchObject(spellPlacementSession)?.cells) || objectSize?.spaceCells || rule?.boardToken?.spaceCells,
  ) || 1);
  const snapToVertex = spaceCells === 0.5 || spaceCells % 2 === 0;
  // nearestGridCellCenter searches only around its anchor. A hover or drag can span many cells.
  if (!snapToVertex) gridOrigin = boardTokenGridVertex(pointer, gridOrigin, dpi);
  return snapToVertex
    ? boardTokenGridVertex(pointer, gridOrigin, dpi)
    : nearestGridCellCenter(pointer, gridOrigin, dpi)?.position || null;
}

function boardTokenFootprint({ x, y }, halfSide) {
  return [
    [Command.MOVE, x - halfSide, y - halfSide],
    [Command.LINE, x + halfSide, y - halfSide],
    [Command.LINE, x + halfSide, y + halfSide],
    [Command.LINE, x - halfSide, y + halfSide],
    [Command.CLOSE],
  ];
}

function renderBoardTokenPlacement(state) {
  if (!state?.ready || !state.interaction || !state.gridOrigin) return null;
  const position = boardTokenPlacementSnap(
    state.rawEnd || state.rawStart,
    state.gridOrigin,
    state.dpi,
    state.rule,
  ) || state.start;
  if (!position) return null;
  state.start = position;
  state.end = position;
  if (state.boardTokenPosition?.x === position.x && state.boardTokenPosition.y === position.y) return position;
  state.boardTokenPosition = position;
  const [update] = state.interaction;
  update((items) => {
    if (items[0]) items[0].position = { ...position };
    if (items[1]) items[1].commands = boardTokenFootprint(position, state.boardTokenHalfSide);
  });
  return position;
}

function proposedMovementPosition(state) {
  const runtime = spellMovementSession;
  if (!runtime?.initialPosition || !state?.rawStart || !state?.rawEnd) return null;
  // The zone's center follows the pointer, wherever the drag starts, by whole squares within the zone's movement
  // (snappedSpellZoneMovementDelta): it stays on the grid it was placed on.
  const anchor = runtime.zoneCenter || state.rawStart;
  const delta = snappedSpellZoneMovementDelta(
    { x: state.rawEnd.x - anchor.x, y: state.rawEnd.y - anchor.y },
    { dpi: runtime.dpi, scale: runtime.scale, maximumMeters: runtime.rule?.zonePolicy?.movement?.maximumMeters },
  );
  return {
    x: runtime.initialPosition.x + delta.x,
    y: runtime.initialPosition.y + delta.y,
  };
}

function renderMovementDrag(state) {
  const runtime = spellMovementSession;
  if (
    !runtime
    || activeDrag !== state
    || !state?.ready
    || !state.interaction
    || !state.rawStart
    || !state.rawEnd
  ) return null;
  const proposed = proposedMovementPosition(state);
  const area = translatedZoneArea(runtime.zoneItem, proposed);
  if (!area) return null;
  state.proposedPosition = proposed;
  state.area = area;
  const distance = spellZoneMovementDistanceMeters(
    runtime.initialPosition,
    proposed,
    runtime.dpi,
    runtime.scale,
  );
  const [update] = state.interaction;
  update((items) => {
    if (items[0]) items[0].commands = boundaryCommands(area.cells);
    if (items[1]) items[1].commands = geometryCommands(area);
    if (items[2]) {
      const maximum = runtime.rule.zonePolicy.movement.maximumMeters;
      items[2].text.plainText = `${formatMeasure(distance)} / ${formatMeasure(maximum)} m`;
      const center = areaLabelPosition(area);
      const width = Number(items[2].text?.width) || Math.max(120, runtime.dpi * 2.4);
      const height = Number(items[2].text?.height) || Math.max(44, runtime.dpi * 0.48);
      items[2].position = { x: center.x - width / 2, y: center.y - height / 2 };
    }
  });
  return area;
}

async function prepareMovementDrag(state) {
  const runtime = spellMovementSession;
  if (!runtime || activeDrag !== state || state.cancelled) return;
  try {
    const style = spellAreaStyle(runtime.rule.spellId, currentStyle);
    const outlineWidth = Math.max(2, runtime.dpi * 0.035 * style.strokeWidth);
    state.interaction = await OBR.interaction.startItemInteraction([
      previewPath("Area sagomata", style.fillOpacity, 0.95, outlineWidth, style.fillColor, style.strokeColor),
      previewPath("Sagoma geometrica", 0, 0.9, Math.max(2, outlineWidth * 0.72), style.fillColor, style.strokeColor),
      radiusLabel(runtime.dpi, "", "Distanza movimento zona"),
    ]);
    if (activeDrag !== state || spellMovementSession !== runtime || state.cancelled) {
      state.interaction?.[1]?.();
      return;
    }
    state.ready = true;
    renderMovementDrag(state);
    if (state.ended) finishMovementDrag(state);
  } catch (error) {
    if (activeDrag === state) activeDrag = null;
    console.warn("[aoe-target] movement preview error:", error?.message || error);
  }
}

async function prepareDrag(state) {
  try {
    const [dpi, cornerStart, scale] = await Promise.all([
      OBR.scene.grid.getDpi(),
      OBR.scene.grid.snapPosition(state.rawStart, 1, true, false),
      OBR.scene.grid.getScale().catch(() => ({ parsed: { multiplier: 1.5, unit: "m" } })),
    ]);
    if (activeDrag !== state || state.cancelled) return;
    state.dpi = Math.max(1, Number(dpi) || 150);
    state.multiplier = Math.max(0, Number(scale?.parsed?.multiplier) || 1.5);
    state.unit = String(scale?.parsed?.unit || "m").trim();
    const corner = point(cornerStart) || state.rawStart;
    const boardTokenPlacement = isBoardTokenPlacement(state.rule);
    const ruleWidthCells = state.rule?.geometry?.width
      ? spellAreaGridCells(state.rule.geometry.width, {
        multiplier: state.multiplier,
        unit: state.unit,
      })
      : 0;
    const pointPlacement = isPointPlacement(state.rule);
    const centeredPointPlacement = isCenteredPointPlacement(state.rule);
    const snapToVertex = state.rule?.placement?.snapOrigin === "vertex"
      || state.rule?.placement?.snap === "vertex"
      || (state.spellPlacementRequestId && state.type === "square")
      || (state.spellPlacementRequestId && state.type === "line" && ruleWidthCells > 1);
    // An anchored burst follows the actual token center, even between grid snaps.
    const snapped = state.type === "circle" && state.anchorOrigin && state.context?.anchorTargetId
      ? { position: state.anchorOrigin, gridOrigin: corner }
      : pointPlacement
      ? nearestGridFootprintCenter(
        state.rawStart,
        corner,
        state.dpi,
        centeredPointPlacement
          ? { widthCells: 1, heightCells: 1 }
          : gridFootprintCells(state.casterBounds, state.dpi),
      )
      : state.rule?.placement?.origin === "caster-adjacent"
      ? nearestGridCellCenter(state.rawStart, corner, state.dpi)
      : boardTokenPlacement
        ? {
          position: boardTokenPlacementSnap(state.rawStart, corner, state.dpi, state.rule),
          gridOrigin: corner,
        }
      : snapToVertex
        ? nearestGridCorner(state.rawStart, corner, state.dpi)
        : !state.spellPlacementRequestId && state.type === "cone"
          ? nearestGridSnap(state.rawStart, corner, state.dpi)
          : nearestGridSnap(state.rawStart, corner, state.dpi);
    state.originCellCenter = state.lineStart || snapped?.position || corner;
    state.originSnapKind = snapped?.kind || (pointPlacement ? "center" : snapToVertex ? "corner" : "center");
    state.pointPosition = state.originCellCenter;
    state.start = state.originCellCenter;
    state.gridOrigin = snapped?.gridOrigin || corner;
    if (state.spellPlacementRequestId) {
      state.sizeCells = spellAreaGridCells(state.rule.geometry.size, {
        multiplier: state.multiplier,
        unit: state.unit,
      });
      state.widthCells = spellAreaGridCells(state.rule.geometry.width, {
        multiplier: state.multiplier,
        unit: state.unit,
      });
      state.ringInnerCells = state.rule.geometry.ring === true
        ? Math.max(0, state.sizeCells - state.widthCells)
        : 0;
      state.hotBandCells = spellAreaGridCells(state.rule.geometry.hotBand?.width, {
        multiplier: state.multiplier,
        unit: state.unit,
      });
      if (pointPlacement && !isDirectPointSelection(state)) {
        state.pointPreview = pointPlacementPreview(state.rule, snapped, state.dpi);
      }
      // A line up to its size shows the length actually drawn.
      state.measureLabel = state.rule.geometry.lengthUpTo === true ? "" : `${formatMeasure(state.rule.geometry.size.value)} m`;
      if (
        state.rule.placement.origin === "caster-adjacent"
        && !spellAreaOriginAdjacentToCaster({
          origin: state.originCellCenter,
          casterBounds: state.casterBounds,
          dpi: state.dpi,
        })
      ) {
        state.cancelled = true;
        if (activeDrag === state) activeDrag = null;
        await OBR.notification.show(
          "Scegli una casella adiacente al caster come origine.",
          "WARNING",
        );
        return;
      }
      updateConeOrigin(state);
      // The board token follows the pointer. Only its chosen destination (finishDrag) counts as a range attempt.
      const inRange = boardTokenPlacement || spellCastPointsInRange({
        ...castPoints(spellPlacementSession),
        origin: pointPlacementPosition(state),
        casterOrigin: state.casterOrigin,
        range: state.rule.placement.range,
        dpi: state.dpi,
        scale: {
          multiplier: state.multiplier,
          unit: state.unit,
        },
      });
      if (!inRange && !grantRangeException(pointPlacementPosition(state), state.dpi)) {
        state.cancelled = true;
        if (activeDrag === state) activeDrag = null;
        await OBR.notification.show(
          "Il punto scelto supera la portata dell'incantesimo. Riprova sullo stesso punto per ignorarla.",
          "WARNING",
        );
        return;
      }
      if (!inRange) void OBR.notification.show("Gittata ignorata per questo punto.", "INFO");
    }
    if (isDirectPointSelection(state)) {
      state.ready = true;
      if (state.ended) await finishDrag(state);
      return;
    }
    state.style = state.spellPlacementRequestId
      ? spellAreaStyle(state.rule?.spellId, currentStyle, requestedAreaTheme(state))
      : { ...currentStyle };
    if (boardTokenPlacement) {
      const { buildSpellBoardTokenItem, buildSpiritPreview } = await import("./spellBoardToken.js");
      if (activeDrag !== state || state.cancelled) return;
      const position = boardTokenPlacementSnap(state.rawEnd, state.gridOrigin, state.dpi, state.rule) || state.start;
      const member=currentBatchObject(spellPlacementSession);
      const previewToken = state.rule.boardToken?.pack
        ? buildSpiritPreview({...state.rule,boardToken:{label:member.label,spaceCells:member.cells,spirit:member.art}},
          position,state.spellPlacementRequestId,spellPlacementSession.reviewKey,spellPlacementSession.batch.positions.length)
        : state.rule.boardToken?.spirit
        ? buildSpiritPreview(state.rule, position, state.spellPlacementRequestId, spellPlacementSession.reviewKey)
        : buildSpellBoardTokenItem({
        spellId: state.rule.spellId,
        reviewKey: spellPlacementSession?.reviewKey,
        reviewIndex: spellPlacementSession?.batch?.positions.length ?? 0,
        instanceId: `preview:${state.spellPlacementRequestId}`,
        casterId: spellPlacementSession?.session?.casterId || "preview-caster",
        casterName: spellPlacementSession?.casterName || "",
        casterHpMax: 1,
        objectSize: state.context?.objectSize || "",
        position,
      });
      previewToken.locked = true;
      previewToken.disableHit = true;
      const batch = spellPlacementSession?.batch;
      const currentObject = currentBatchObject(spellPlacementSession);
      previewToken.name = batch
        ? `Anteprima: ${currentObject?.label || state.rule.boardToken?.label || state.rule.spellId} (${batch.positions.length + 1}/${batch.objects.length})`
        : `Anteprima: ${state.rule.boardToken?.label || state.rule.spellId}`;
      // Use the ordinary area preview layer so that the footprint is shared even while the portrait loads.
      const footprint = previewPath(
        "Ingombro pedina", Math.min(0.12, state.style.fillOpacity), 1,
        Math.max(3, state.dpi * 0.035 * state.style.strokeWidth), state.style.fillColor, state.style.strokeColor,
      );
      state.boardTokenHalfSide = state.dpi * previewToken.scale.x / 2;
      state.boardTokenPosition = position;
      footprint.commands = boardTokenFootprint(position, state.boardTokenHalfSide);
      if (spellPlacementSession.secretSpirit) {
        previewToken.visible = false;
        footprint.visible = false;
      }
      state.interaction = await OBR.interaction.startItemInteraction([previewToken, footprint]);
      if (activeDrag !== state || state.cancelled) {
        state.interaction[1]();
        return;
      }
      state.ready = true;
      renderBoardTokenPlacement(state);
      if (state.ended) await finishDrag(state);
      return;
    }
    const outlineWidth = Math.max(2, state.dpi * 0.035 * state.style.strokeWidth);
    const innerPreview = state.spellPlacementRequestId
      && spellPlacementSession?.session?.requestId === state.spellPlacementRequestId
      && spellPlacementSession.areaBatch?.innerRadiusFeet > 0;
    state.interaction = await OBR.interaction.startItemInteraction([
      previewPath("Area sagomata", state.style.fillOpacity, 0.95, outlineWidth, state.style.fillColor, state.style.strokeColor),
      previewPath("Sagoma geometrica", 0, 0.9, Math.max(2, outlineWidth * 0.72), state.style.fillColor, state.style.strokeColor),
      radiusLabel(state.dpi),
      ...(innerPreview
        ? [(({ fillColor, strokeColor, fillOpacity }) => previewPath("Centro del danno extra", fillOpacity, 1, Math.max(3, outlineWidth * 1.4), fillColor, strokeColor))(
          AREA_BATCH_INNER_STYLES[requestedAreaTheme(state)] || AREA_BATCH_INNER_STYLES.default)]
        : []),
    ]);
    if (activeDrag !== state || state.cancelled) {
      state.interaction[1]();
      return;
    }
    state.ready = true;
    renderDrag(state);
    if (state.ended) await finishDrag(state);
  } catch (error) {
    if (activeDrag === state) activeDrag = null;
    console.warn("[aoe-target] preview error:", error?.message || error);
  }
}

function trackedInitiativeItem(item, orderedSet) {
  const meta = item?.metadata?.[META_KEY];
  const boardToken = item?.metadata?.[SPELL_BOARD_TOKEN_META_KEY];
  const isHPBoardToken = item?.layer === "PROP"
    && !item?.attachedTo
    && boardToken?.kind === "spell-board-token"
    && Number.isFinite(Number(meta?.hpMax));
  // La membership geometrica identifica i token nell'area; la disponibilità
  // di hp/hpMax appartiene alla validazione dell'effetto che verrà applicato.
  return isHPBoardToken || (
    item?.layer === "CHARACTER"
      && !item?.attachedTo
      && !!meta
      && (meta.inInitiative === true || orderedSet.has(item.id))
  );
}

// MP-7 of the VTT: the height of an area's centre (a sphere) or base (a column). An area on a creature (the spell's
// anchor) or from its caster starts at that creature's height; one laid on a point at the base of the floor it lies on
// (an area on the map: its own floor; else the floor the window works on, contract 1.10), plus its own elevation.
async function areaCentreHeightOf(rule, areaItem) {
  const runtime = rule && spellPlacementSession?.rule === rule ? spellPlacementSession : null;
  const anchorId = String(runtime?.context?.anchorTargetId || "").trim()
    || (rule?.placement?.anchor === "caster" ? String(runtime?.session?.casterId || "").trim() : "");
  if (anchorId) {
    const [anchor] = await OBR.scene.items.getItems([anchorId]).catch(() => []);
    if (anchor) return areaCentreHeight({ fromCaster: true, casterHeight: readAbsoluteElevation(anchor) });
  }
  const snapshot = floors();
  const elevation = Number(areaItem?.metadata?.[AREA_META_KEY]?.elevation);
  return areaCentreHeight({
    floorBase: areaItem?.id ? floorBaseOf(snapshot, areaItem.id) : currentFloorBase(snapshot),
    elevation: Number.isFinite(elevation) ? elevation : 0,
  });
}

// The creatures an area would take but for their height (MP-7), named.
function showOutOfHeight(ids, candidates) {
  if (!ids.length) return;
  const names = ids.map((id) => String(candidates.find((item) => item.id === id)?.name || "").trim() || "Token");
  void OBR.notification.show(`Fuori in altezza: ${names.join(", ")}`, "INFO").catch(() => {});
}

// FV-10b of the VTT: the creatures an area would take but for a wall between them and its origin, named.
function showBehindWall(ids, candidates) {
  if (!ids.length) return;
  const names = ids.map((id) => String(candidates.find((item) => item.id === id)?.name || "").trim() || "Token");
  void OBR.notification.show(`Dietro un muro: ${names.join(", ")}`, "INFO").catch(() => {});
}

// FV-10b: the area's cells the host keeps from its origin, with its walls (null on Owlbear, or when it does not know).
function wallsSplit(area, rule, ids, candidates, bounds, hits) {
  if (!ids.length || !area?.origin || !Array.isArray(area.cells) || !hasCapability("spatialQueries")) return ids;
  const kept = spatial.clipCells(area.origin, area.cells, areaWallBlock(rule?.spellId));
  const { hit, behindWall } = splitByWalls({ area, ids, kept, hits, candidates: candidates.map((item, index) => ({ id: item.id, bounds: bounds[index] })) });
  showBehindWall(behindWall, candidates);
  return hit;
}

async function findHitTargetIds(area, rule = null, { areaItem = null } = {}) {
  const sceneMetadata = await OBR.scene.getMetadata().catch(() => ({}));
  const order = sceneMetadata?.[STATE_KEY]?.order || [];
  const orderedSet = new Set(order.map((id) => String(id).split("::p")[0]));
  const candidates = await OBR.scene.items.getItems((item) => trackedInitiativeItem(item, orderedSet));
  const bounds = await Promise.all(candidates.map(async (item) => {
    try { return await OBR.scene.items.getItemBounds([item.id]); }
    catch { return null; }
  }));
  const containsOnly = rule?.zonePolicy?.membershipTargeting?.containment === "fully-inside";
  const hits = containsOnly ? areaContainsBounds : areaHitsBounds;
  // MP-7: a sphere, a cylinder or a cube takes only the creatures at its height; cones and lines take every height.
  const solid = areaSolid({ rule, type: area?.type });
  if (!solid) return wallsSplit(area, rule, candidates.filter((item, index) => hits(area, bounds[index])).map((item) => item.id), candidates, bounds, hits);
  const [centreHeight, scale] = await Promise.all([
    areaCentreHeightOf(rule, areaItem),
    OBR.scene.grid.getScale().catch(() => ({ parsed: { multiplier: 1.5 } })),
  ]);
  const { hit, outOfHeight } = splitByHeight({
    area,
    solid,
    centreHeight,
    multiplier: Number(scale?.parsed?.multiplier) || 1.5,
    hits,
    candidates: candidates.map((item, index) => ({ id: item.id, bounds: bounds[index], height: readAbsoluteElevation(item) })),
  });
  showOutOfHeight(outOfHeight, candidates);
  return wallsSplit(area, rule, hit, candidates, bounds, hits);
}

async function selectAreaTargets(area, areaItem = null) {
  const revision = ++areaSelectionRevision;
  const targetIds = await findHitTargetIds(area, null, { areaItem });
  if (revision !== areaSelectionRevision) return [];
  if (targetIds.length) await OBR.player.select(targetIds, true);
  else await OBR.player.deselect();
  return targetIds;
}

async function selectAreaTargetsAndOpen(area, panel, areaItem = null) {
  const targetIds = await selectAreaTargets(area, areaItem);
  if (!targetIds.length) {
    await OBR.notification.show("Nessun token nell'area.", "INFO");
    return;
  }
  await OBR.broadcast.sendMessage(TRACKER_PANEL_REQUEST_CHANNEL, {
    type: "open",
    panel,
    // Decision D2: the area's effects console is a damage entry, so it opens on "Danno".
    ...(panel === "quick-hp" ? { mode: "damage" } : {}),
  }, { destination: "LOCAL" });
}

function persistentAreaMetadata(state) {
  return {
    version: 2,
    singlePath: true,
    type: state.type,
    start: state.start,
    end: state.end,
    dpi: state.dpi,
    gridOrigin: state.gridOrigin,
    basePosition: { x: 0, y: 0 },
    style: state.style,
    ...(state.widthCells > 0 ? { widthSquares: state.widthCells } : {}),
    ...(state.ringInnerCells > 0 ? { ring: true, ringInnerSquares: state.ringInnerCells } : {}),
    ...(state.hotBandCells > 0
      ? {
        hotBand: {
          side: String(state.rule?.geometry?.hotBand?.side || "").trim(),
          widthSquares: state.hotBandCells,
        },
      }
      : {}),
    ...(state.rule?.geometry?.widthAnchor === "edge" ? { widthAnchor: "edge" } : {}),
    ...areaMetricFields(state.rule, state),
  };
}

async function persistArea(state, area, keep = null) {
  // A kept area (keepOnMap) keeps the requester's id, name, metadata and themed style.
  const metadata = { ...persistentAreaMetadata(state), ...(keep ? { fixedStyle: true } : {}) };
  const outlineWidth = Math.max(2, state.dpi * 0.035 * state.style.strokeWidth);
  const fill = previewPath(keep?.name || "Area sagomata", state.style.fillOpacity, 0.95, outlineWidth, state.style.fillColor, state.style.strokeColor);
  if (keep) fill.id = keep.id;
  fill.locked = false;
  fill.disableHit = false;
  fill.commands = boundaryCommands(area.cells);
  fill.position = { x: 0, y: 0 };
  fill.metadata = { ...(keep ? keep.metadata : {}), [AREA_META_KEY]: metadata };
  const geometry = previewPath("Sagoma geometrica", 0, 0.9, Math.max(2, outlineWidth * 0.72), state.style.fillColor, state.style.strokeColor);
  if (keep) geometry.id = `${keep.id}-geometry`;
  geometry.commands = geometryCommands(area);
  geometry.position = { x: 0, y: 0 };
  geometry.attachedTo = fill.id;
  geometry.metadata = { ...(keep ? keep.metadata : {}), [AREA_META_KEY]: { parentId: fill.id, dpi: state.dpi, visual: "geometry", ...(keep ? { fixedStyle: true } : {}) } };
  await OBR.scene.items.addItems([fill, geometry]);
  areaTransforms.set(fill.id, { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 });
}

function translatedAreaFromItem(item) {
  const metadata = item?.metadata?.[AREA_META_KEY];
  if (!metadata?.type || !metadata?.start || !metadata?.end) return null;
  const position = point(item.position) || { x: 0, y: 0 };
  const base = point(metadata.basePosition) || { x: 0, y: 0 };
  const delta = { x: position.x - base.x, y: position.y - base.y };
  const translate = (entry) => ({ x: Number(entry.x) + delta.x, y: Number(entry.y) + delta.y });
  // Turned or resized on the map, not only moved (lot L20): its points follow the item's whole transform. The world's
  // grid never turns, so the cells stay on it; a square turned off the right angles stays the square of cells it covers.
  const rotation = Number(item.rotation) || 0;
  const scale = { x: Number(item?.scale?.x) || 1, y: Number(item?.scale?.y) || 1 };
  const transformed = rotation % 360 !== 0 || scale.x !== 1 || scale.y !== 1;
  const place = (entry) => transformedAreaPoint(
    { x: Number(entry.x) - base.x, y: Number(entry.y) - base.y },
    { position, rotation, scale },
  );
  const gridOrigin = metadata.gridOrigin || metadata.start;
  return buildArea(
    metadata.type,
    place(metadata.start),
    place(metadata.end),
    metadata.dpi,
    transformed ? { x: Number(gridOrigin.x), y: Number(gridOrigin.y) } : translate(gridOrigin),
    {
      widthSquares: metadata.widthSquares,
      widthAnchor: metadata.widthAnchor,
      ...(metadata.metric === "grid" ? { metric: "grid", footprint: metadata.footprint } : {}),
      ...(metadata.ring === true
        ? { ring: true, ringInnerSquares: metadata.ringInnerSquares }
        : {}),
    },
  );
}

async function applyStyleToExistingAreas(style) {
  await OBR.scene.items.updateItems(
    (item) => {
      const metadata = item?.metadata?.[AREA_META_KEY];
      // A spell's zone (Moonbeam, Wall of Fire) keeps its own theme: «Aspetto area» is for the areas drawn by hand.
      if (item?.metadata?.[SPELL_STATIC_ZONE_META_KEY]) return false;
      return (!!metadata?.type || !!metadata?.parentId) && metadata?.fixedStyle !== true;
    },
    (items) => {
      for (const item of items) {
        const metadata = item.metadata?.[AREA_META_KEY] || {};
        if (metadata.type) {
          item.style.fillColor = style.fillColor;
          item.style.strokeColor = style.strokeColor;
          item.style.fillOpacity = style.fillOpacity;
          item.style.strokeOpacity = metadata.singlePath ? 0.95 : 0;
          item.style.strokeWidth = metadata.singlePath
            ? Math.max(2, Number(metadata.dpi || 150) * 0.035 * style.strokeWidth)
            : 1;
          metadata.style = style;
        } else {
          item.style.fillColor = style.fillColor;
          item.style.strokeColor = style.strokeColor;
          item.style.fillOpacity = 0;
          item.style.strokeOpacity = 0.95;
          const baseWidth = Math.max(2, Number(metadata.dpi || 150) * 0.035 * style.strokeWidth);
          item.style.strokeWidth = metadata.visual === "geometry" ? Math.max(2, baseWidth * 0.72) : baseWidth;
        }
      }
    },
  );
}

async function openStyleSettings() {
  let viewportWidth = 1200;
  try { viewportWidth = Number(await OBR.viewport.getWidth()) || viewportWidth; } catch {}
  await OBR.popover.close(AOE_SETTINGS_POPOVER_ID).catch(() => {});
  await openTrackedPopover({
    id: AOE_SETTINGS_POPOVER_ID,
    url: "/aoe-settings.html",
    width: 304,
    height: 244,
    anchorReference: "POSITION",
    anchorPosition: { left: Math.max(12, viewportWidth - 390), top: 88 },
    anchorOrigin: { horizontal: "LEFT", vertical: "TOP" },
    transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
    disableClickAway: false,
    marginThreshold: 12,
    hidePaper: true,
  });
}

function transformSignature(item) {
  return {
    x: Number(item?.position?.x) || 0,
    y: Number(item?.position?.y) || 0,
    rotation: Number(item?.rotation) || 0,
    scaleX: Number(item?.scale?.x) || 1,
    scaleY: Number(item?.scale?.y) || 1,
    // MP-7: «Imposta quota…» on the area proposes its targets again, as a move does.
    elevation: Number(item?.metadata?.[AREA_META_KEY]?.elevation) || 0,
  };
}

function sameTransform(a, b) {
  return !!a && !!b
    && a.x === b.x && a.y === b.y
    && a.rotation === b.rotation
    && a.scaleX === b.scaleX && a.scaleY === b.scaleY
    && (a.elevation || 0) === (b.elevation || 0);
}

function scheduleMovedAreaSelection(item) {
  pendingMovedArea = item;
  if (areaSelectionTimer) window.clearTimeout(areaSelectionTimer);
  areaSelectionTimer = window.setTimeout(() => {
    areaSelectionTimer = null;
    const current = pendingMovedArea;
    pendingMovedArea = null;
    const area = translatedAreaFromItem(current);
    if (area) void selectAreaTargets(area, current);
  }, 90);
}

async function mountPersistentAreaListener() {
  const initialAreas = await OBR.scene.items.getItems(
    (item) => !!item?.metadata?.[AREA_META_KEY]?.type,
  ).catch(() => []);
  for (const item of initialAreas) {
    areaTransforms.set(item.id, transformSignature(item));
  }

  subscribeSceneItemChanges((event) => {
    for (const item of event?.removedItems || []) {
      if (item?.metadata?.[AREA_META_KEY]?.type) areaTransforms.delete(item.id);
    }
    for (const item of event?.items || []) {
      if (!item?.metadata?.[AREA_META_KEY]?.type) continue;
      const next = transformSignature(item);
      const previous = areaTransforms.get(item.id);
      areaTransforms.set(item.id, next);
      if (previous && !sameTransform(previous, next)) scheduleMovedAreaSelection(item);
    }
  }, {
    domains: ["zone"],
    immediate: true,
    filter: (event) => [
      ...(event?.items || []),
      ...(event?.removedItems || []),
    ].some((item) => !!item?.metadata?.[AREA_META_KEY]?.type),
  });
}

async function finishDrag(state) {
  if (activeDrag !== state || state.finishing || !state.ready) return;
  state.finishing = true;
  if (
    state.spellPlacementRequestId
    && isBoardTokenPlacement(state.rule)
    && spellPlacementSession?.session?.requestId === state.spellPlacementRequestId
  ) {
    const position = renderBoardTokenPlacement(state);
    if (!position) return;
    const inRange = spellCastPointsInRange({
      ...castPoints(spellPlacementSession),
      origin: position,
      casterOrigin: spellPlacementSession.casterOrigin,
      range: state.rule.placement.range,
      dpi: state.dpi,
      scale: { multiplier: state.multiplier, unit: state.unit },
    });
    if (!inRange && !grantRangeException(position, state.dpi)) {
      state.finishing = false;
      await OBR.notification.show(
        "La casella scelta supera la portata dell'incantesimo. Riprova sulla stessa casella per ignorarla.",
        "WARNING",
      );
      return;
    }
    if (!inRange) void OBR.notification.show("Gittata ignorata per questa casella.", "INFO");
    const batch = spellPlacementSession.batch;
    if (batch?.objects?.length) {
      const object = currentBatchObject(spellPlacementSession);
      if (!object) {
        state.finishing = false;
        return;
      }
      batch.positions = [
        ...batch.positions,
        {
          position,
          objectSize: object.id,
          ...(state.rule.boardToken.pack ? {rangeOverride:!inRange} : {}),
          ordinal: batch.positions.length,
        },
      ];
      spellPlacementSession.session = reviewSpellAreaPlacement(
        spellPlacementSession.session,
        {
          type: "square",
          start: position,
          end: position,
          position,
          dpi: state.dpi,
          gridOrigin: state.gridOrigin,
          positions: batch.positions,
          targetIds: [],
        },
      );
      if (state.interaction) spellPlacementSession.previewInteractions.push(state.interaction);
      state.interaction = null;
      activeDrag = null;
      await sendSpellPlacementProgress(spellPlacementSession);
      return;
    }
    spellPlacementSession.session = reviewSpellAreaPlacement(
      spellPlacementSession.session,
      {
        type: "square",
        start: position,
        end: position,
        position,
        dpi: state.dpi,
        gridOrigin: state.gridOrigin,
        targetIds: [],
      },
    );
    state.boardTokenReviewed = true;
    return;
  }
  if (
    isDirectPointSelection(state)
    && state.spellPlacementRequestId
    && spellPlacementSession?.session?.requestId === state.spellPlacementRequestId
  ) {
    spellPlacementSession.session = reviewSpellAreaPlacement(
      spellPlacementSession.session,
      {
        type: state.type,
        start: state.start,
        end: state.start,
        position: pointPlacementPosition(state),
        dpi: state.dpi,
        gridOrigin: state.gridOrigin,
        targetIds: [],
      },
    );
    if (state.context?.autoConfirmPoint === true) {
      await closeSpellPlacement("confirmed");
    }
    return;
  }
  const area = renderDrag(state);
  if (
    area
    && state.spellPlacementRequestId
    && spellPlacementSession?.session?.requestId === state.spellPlacementRequestId
  ) {
    if (isPointPlacement(state.rule)) {
      spellPlacementSession.session = reviewSpellAreaPlacement(
        spellPlacementSession.session,
        {
          type: state.type,
          start: state.start,
          end: state.end,
          position: pointPlacementPosition(state),
          dpi: state.dpi,
          gridOrigin: state.gridOrigin,
          targetIds: [],
        },
      );
      if (state.context?.autoConfirmPoint === true) {
        await closeSpellPlacement("confirmed");
      }
      return;
    }
    if (state.context?.autoConfirmAnchor === true) {
      const targetIds = await findHitTargetIds(area, spellPlacementSession.rule);
      if (activeDrag !== state || spellPlacementSession?.session?.requestId !== state.spellPlacementRequestId) {
        return;
      }
      spellPlacementSession.session = reviewSpellAreaPlacement(
        spellPlacementSession.session,
        {
          type: state.type,
          start: state.start,
          end: state.end,
          ...(area.type === "circle" ? { radius: area.radius } : {}),
          ...areaMetricFields(state.rule, state),
          dpi: state.dpi,
          gridOrigin: state.gridOrigin,
          widthSquares: state.widthCells,
          ...(state.ringInnerCells > 0
            ? { ringInnerSquares: state.ringInnerCells }
            : {}),
          ...(state.hotBandCells > 0
            ? {
              hotBand: {
                side: String(state.rule?.geometry?.hotBand?.side || "").trim(),
                widthSquares: state.hotBandCells,
              },
            }
            : {}),
          ...(state.context?.anchorTargetId
            ? { anchorTargetId: String(state.context.anchorTargetId).trim() }
            : {}),
          ...(state.anchorOrigin ? { anchorOrigin: point(state.anchorOrigin) } : {}),
          targetIds,
        },
      );
      await sendSpellPlacementProgress(spellPlacementSession);
      return;
    }
    if (spellPlacementSession.areaBatch) {
      await fixAreaBatchShape(state, area);
      return;
    }
    if (spellPlacementSession.multiArea) {
      await fixMultiAreaShape(state, area);
      return;
    }
    spellPlacementSession.session = reviewSpellAreaPlacement(
      spellPlacementSession.session,
      {
        type: state.type,
        start: state.start,
        end: state.end,
        ...(area.type === "circle" ? { radius: area.radius } : {}),
        ...areaMetricFields(state.rule, state),
        dpi: state.dpi,
        gridOrigin: state.gridOrigin,
        widthSquares: state.widthCells,
        ...(state.ringInnerCells > 0
          ? { ringInnerSquares: state.ringInnerCells }
          : {}),
        ...(state.hotBandCells > 0
          ? {
            hotBand: {
              side: String(state.rule?.geometry?.hotBand?.side || "").trim(),
              widthSquares: state.hotBandCells,
            },
          }
          : {}),
        ...(state.context?.anchorTargetId
          ? { anchorTargetId: String(state.context.anchorTargetId).trim() }
          : {}),
        ...(state.anchorOrigin ? { anchorOrigin: point(state.anchorOrigin) } : {}),
      },
    );
    return;
  }
  state.interaction?.[1]?.();
  activeDrag = null;
  if (!area) return;
  try {
    await persistArea(state, area);
    await selectAreaTargets(area);
  } catch (error) {
    console.warn("[aoe-target] target error:", error?.message || error);
    await OBR.notification.show("Impossibile calcolare i bersagli dell'area.", "ERROR");
  }
}

function finishMovementDrag(state) {
  const runtime = spellMovementSession;
  if (activeDrag !== state || state.finishing || !state.ready || !runtime) return;
  state.finishing = true;
  const area = renderMovementDrag(state);
  // The preview stays where the zone would go until ✓ or ✕ (closeSpellZoneMovement), as a placement's sagoma does.
  runtime.previewInteraction?.[1]?.();
  runtime.previewInteraction = area && state.proposedPosition ? state.interaction : null;
  if (!runtime.previewInteraction) state.interaction?.[1]?.();
  state.interaction = null;
  activeDrag = null;
  if (!area || !state.proposedPosition) return;
  runtime.preview = {
    initialPosition: { ...runtime.initialPosition },
    proposedPosition: { ...state.proposedPosition },
    dpi: runtime.dpi,
    scale: { ...runtime.scale },
    ...(runtime.contactTargetId ? { contactTargetId: runtime.contactTargetId } : {}),
    ...(runtime.movementChoice ? { movementChoice: runtime.movementChoice } : {}),
    sceneEpoch: runtime.sceneEpoch,
  };
}

function cancelDrag() {
  const state = activeDrag;
  if (!state) return;
  state.cancelled = true;
  state.interaction?.[1]?.();
  activeDrag = null;
}

function startDrag(type, event) {
  if (!spellMovementSession && isBoardTokenPlacement()) {
    if (spellPlacementSession.batch && !currentBatchObject(spellPlacementSession)) return;
    if (activeDrag?.boardTokenHover) {
      activeDrag.boardTokenHover = false;
      moveDrag(event);
      return;
    }
  }
  const areaBatch = spellMovementSession ? null : spellPlacementSession?.areaBatch;
  let batchOrdinal = 0;
  if (areaBatch) {
    const batchPointer = point(event?.pointerPosition);
    const grabbed = batchPointer ? areaBatchShapeAt(areaBatch, batchPointer) : -1;
    if (grabbed >= 0) {
      // Dragging the inner circle of a fixed shape moves that shape, which keeps its number.
      const [shape] = areaBatch.shapes.splice(grabbed, 1);
      releaseAreaBatchShape(spellPlacementSession, shape);
      batchOrdinal = shape.ordinal;
    } else if (areaBatch.shapes.length >= areaBatch.count) {
      void OBR.notification.show(
        `Le ${areaBatch.count} esplosioni sono tutte sulla mappa: trascina il centro di una per spostarla, oppure conferma.`,
        "INFO",
      );
      return;
    }
  }
  const multiArea = spellMovementSession ? null : spellPlacementSession?.multiArea;
  if (multiArea) {
    const multiPointer = point(event?.pointerPosition);
    if (multiPointer && removeMultiAreaShapeAt(multiPointer)) return;
    if (multiArea.shapes.length >= multiArea.count) {
      void OBR.notification.show(spellMultiAreaMessage(multiArea, "full"), "INFO");
      return;
    }
  }
  cancelDrag();
  const pointer = point(event?.pointerPosition);
  if (!pointer) return;
  if (spellMovementSession) {
    // A new drag replaces the preview left by the previous one: the ✓ waits for this one.
    spellMovementSession.previewInteraction?.[1]?.();
    spellMovementSession.previewInteraction = null;
    spellMovementSession.preview = null;
    const state = {
      movement: true,
      rawStart: pointer,
      rawEnd: pointer,
      ready: false,
      ended: false,
      cancelled: false,
      finishing: false,
      interaction: null,
      area: null,
      proposedPosition: null,
    };
    activeDrag = state;
    void prepareMovementDrag(state);
    return;
  }
  const placement = spellPlacementSession;
  const constrained = !!placement;
  const effectiveType = constrained ? placement.rule.geometry.shape : type;
  const rawStart = constrained && placement.presetLine
    ? placement.presetLine.start
    : constrained && placement.lineStart
    ? placement.lineStart
    : constrained && placement.anchorOrigin
    ? placement.anchorOrigin
    : constrained && placement.rule.placement.origin === "caster"
      ? placement.casterOrigin
      : pointer;
  const batchObject = currentBatchObject(placement);
  const placementContext = placement
    ? {
      ...(placement.context && typeof placement.context === "object" ? placement.context : {}),
      ...(batchObject
        ? {
          objectSize: batchObject.id,
          objectIndex: placement.batch.positions.length,
          objectCount: placement.batch.objects.length,
        }
        : {}),
    }
    : null;
  const state = {
    type: effectiveType,
    rawStart,
    rawEnd: pointer,
    start: null,
    end: pointer,
    dpi: 150,
    gridOrigin: null,
    multiplier: 1.5,
    unit: "m",
    style: { ...currentStyle },
    ready: false,
    ended: placementContext?.autoConfirmAnchor === true,
    cancelled: false,
    finishing: false,
    interaction: null,
    area: null,
    originCellCenter: null,
    pointPosition: null,
    originSnapKind: "center",
    spellPlacementRequestId: constrained ? placement.session.requestId : "",
    rule: constrained ? placement.rule : null,
    context: placementContext,
    parentArea: constrained ? placement.parentArea : null,
    casterOrigin: constrained ? placement.casterOrigin : null,
    casterBounds: constrained ? placement.casterBounds : null,
    anchorOrigin: constrained ? placement.anchorOrigin : null,
    presetLine: constrained ? placement.presetLine || null : null,
    lineStart: constrained ? placement.lineStart || null : null,
    sizeCells: 0,
    widthCells: 0,
    measureLabel: "",
    ...(batchOrdinal ? { batchOrdinal } : {}),
  };
  activeDrag = state;
  void prepareDrag(state);
}

function moveDrag(event) {
  const pointer = point(event?.pointerPosition);
  if (!activeDrag || !pointer || activeDrag.presetLine) return;
  activeDrag.rawEnd = pointer;
  activeDrag.end = pointer;
  if (activeDrag.movement) renderMovementDrag(activeDrag);
  else if (isBoardTokenPlacement(activeDrag.rule)) renderBoardTokenPlacement(activeDrag);
  else renderDrag(activeDrag);
}

function hoverBoardToken(type, event) {
  if (spellMovementSession || !isBoardTokenPlacement()) return;
  if (!activeDrag) {
    startDrag(type, event);
    if (activeDrag) activeDrag.boardTokenHover = true;
  } else if (activeDrag.boardTokenHover) {
    moveDrag(event);
  }
}

function endDrag(event) {
  const state = activeDrag;
  if (!state || state.boardTokenHover) return;
  const pointer = state.presetLine ? null : point(event?.pointerPosition);
  state.rawEnd = pointer || state.rawEnd;
  state.end = pointer || state.end;
  state.ended = true;
  if (state.ready) {
    if (state.movement) finishMovementDrag(state);
    else void finishDrag(state);
  }
}

async function confirmSpellZoneMovement() {
  const runtime = spellMovementSession;
  if (!runtime?.preview) {
    await OBR.notification.show("Trascina la zona prima di confermare il movimento.", "WARNING");
    return;
  }
  await closeSpellZoneMovement("confirmed");
}

async function confirmSpellPlacement() {
  const runtime = spellPlacementSession;
  const state = activeDrag;
  if (runtime && isBoardTokenPlacement(runtime.rule)) {
    if (runtime.batch?.objects?.length) {
      if (runtime.batch.positions.length !== runtime.batch.objects.length || !runtime.session.preview) {
        await OBR.notification.show(
          `Posiziona tutti gli oggetti prima di confermare (${runtime.batch.positions.length}/${runtime.batch.objects.length}).`,
          "WARNING",
        );
        return;
      }
      await closeSpellPlacement("confirmed");
      return;
    }
    if (
      !state?.ended
      || !state?.boardTokenPosition
      || !state.boardTokenReviewed
      || state.spellPlacementRequestId !== runtime.session.requestId
      || !runtime.session.preview
    ) {
      await OBR.notification.show("Scegli prima la casella del token.", "WARNING");
      return;
    }
    await closeSpellPlacement("confirmed");
    return;
  }
  if (runtime?.areaBatch) {
    const areaBatch = runtime.areaBatch;
    if (areaBatch.shapes.length !== areaBatch.count) {
      await OBR.notification.show(
        `Posiziona tutte le sagome prima di confermare (${areaBatch.shapes.length}/${areaBatch.count}).`,
        "WARNING",
      );
      return;
    }
    const areas = [];
    for (const shape of areaBatch.shapes) {
      const hitTargetIds = await findHitTargetIds(shape.area, runtime.rule);
      if (spellPlacementSession !== runtime) return;
      areas.push({
        start: shape.start,
        end: shape.end,
        ...(shape.area.type === "circle" ? { radius: shape.area.radius } : {}),
        targetIds: runtime.rule.targeting.includeCaster
          ? hitTargetIds
          : hitTargetIds.filter((id) => id !== runtime.session.casterId),
      });
    }
    const [first] = areaBatch.shapes;
    runtime.session = reviewSpellAreaPlacement(runtime.session, {
      type: first.type,
      start: first.start,
      end: first.end,
      ...(first.area.type === "circle" ? { radius: first.area.radius } : {}),
      dpi: first.dpi,
      gridOrigin: first.gridOrigin,
      targetIds: areas.flatMap((entry) => entry.targetIds),
      areas,
    });
    await closeSpellPlacement("confirmed");
    return;
  }
  if (runtime?.multiArea) {
    await confirmMultiAreaPlacement(runtime);
    return;
  }
  if (
    !runtime
    || !state?.ended
    || !state?.area
    || state.spellPlacementRequestId !== runtime.session.requestId
  ) {
    await OBR.notification.show("Posiziona prima la sagoma dell'incantesimo.", "WARNING");
    return;
  }
  const area = renderDrag(state);
  if (isPointPlacement(runtime.rule)) {
    runtime.session = reviewSpellAreaPlacement(runtime.session, {
      type: state.type,
      start: state.start,
      end: state.end,
      position: pointPlacementPosition(state),
      dpi: state.dpi,
      gridOrigin: state.gridOrigin,
      targetIds: [],
    });
    await closeSpellPlacement("confirmed");
    return;
  }
  if (runtime.context?.childKind && !validateChildZoneContainment({
    parentArea: runtime.parentArea,
    childArea: area,
    childKind: runtime.context.childKind,
  })) {
    await OBR.notification.show(
      "La sottozona deve restare contenuta nella zona madre e attraversarla da bordo a bordo.",
      "WARNING",
    );
    return;
  }
  const hitTargetIds = await findHitTargetIds(area, runtime.rule);
  const targetIds = runtime.rule.targeting.includeCaster
    ? hitTargetIds
    : hitTargetIds.filter((id) => id !== runtime.session.casterId);
  runtime.session = reviewSpellAreaPlacement(runtime.session, {
    type: state.type,
    start: state.start,
    end: state.end,
    ...(area.type === "circle" ? { radius: area.radius } : {}),
    ...areaMetricFields(state.rule, state),
    dpi: state.dpi,
    gridOrigin: state.gridOrigin,
    widthSquares: state.widthCells,
    ...(state.ringInnerCells > 0
      ? { ringInnerSquares: state.ringInnerCells }
      : {}),
    ...(state.hotBandCells > 0
      ? {
        hotBand: {
          side: String(state.rule?.geometry?.hotBand?.side || "").trim(),
          widthSquares: state.hotBandCells,
        },
      }
      : {}),
    ...(state.context?.anchorTargetId
      ? { anchorTargetId: String(state.context.anchorTargetId).trim() }
      : {}),
    ...(state.anchorOrigin ? { anchorOrigin: point(state.anchorOrigin) } : {}),
    ...(state.context?.childKind === "fissure" && state.parentArea?.type === "circle"
      ? {
        parentClip: {
          type: "circle",
          origin: point(state.parentArea.origin),
          radius: Number(state.parentArea.radius),
        },
      }
      : {}),
    targetIds,
  });
  const keep = normalizedKeepOnMap(runtime.context);
  if (keep) {
    try {
      await persistArea(state, area, keep);
    } catch (error) {
      console.warn("[aoe-target] keep area error:", error?.message || error);
      await OBR.notification.show("La sagoma confermata non è rimasta sulla mappa.", "WARNING");
    }
    if (spellPlacementSession !== runtime) return;
  }
  await closeSpellPlacement("confirmed");
}

function modeDefinition(type, label, icon) {
  return {
    id: MODE_IDS[type],
    icons: [{ icon, label, filter: { activeTools: [TOOL_ID], roles: ["GM"] } }],
    cursors: [{ cursor: "crosshair", filter: { activeTools: [TOOL_ID], activeModes: [MODE_IDS[type]] } }],
    onToolMove: (_context, event) => hoverBoardToken(type, event),
    onToolDragStart: (_context, event) => startDrag(type, event),
    onToolDragMove: (_context, event) => moveDrag(event),
    onToolDragEnd: (_context, event) => endDrag(event),
    onToolDragCancel: () => cancelDrag(),
    // Choose a point or a board token's destination with a plain click, like a drag that does not move.
    onToolClick: (_context, event) => {
      const runtime = spellPlacementSession;
      if (!runtime || spellMovementSession || !isPointPlacement(runtime.rule) && !isBoardTokenPlacement(runtime.rule)) {
        // Several areas of one cast: a click on a placed shape's number takes it off the map, like a drag from it.
        return removeMultiAreaShapeAt(point(event?.pointerPosition)) ? false : undefined;
      }
      startDrag(type, event);
      endDrag(event);
      return false;
    },
    onDeactivate: () => cancelDrag(),
    onKeyDown: (_context, event) => {
      if (event?.key === "Escape" && (spellPlacementSession || spellMovementSession)) {
        if (spellPlacementSession) {
          void closeSpellPlacement("cancelled", { reason: "escape" });
        } else {
          void closeSpellZoneMovement("cancelled", { reason: "escape" });
        }
      }
    },
  };
}

OBR.onReady(async () => {
  if (await OBR.player.getRole() !== "GM") return;
  await mountPersistentAreaListener();
  OBR.broadcast.onMessage(AOE_STYLE_CHANNEL, (event) => {
    if (event?.data?.type !== "change") return;
    currentStyle = normalizeAoEStyle(event.data.style);
    void applyStyleToExistingAreas(currentStyle);
  });
  for (const id of Object.values(MODE_IDS)) {
    try { await OBR.tool.removeMode(id); } catch {}
  }
  try { await OBR.tool.remove(TOOL_ID); } catch {}
  try { await OBR.tool.removeAction(STYLE_ACTION_ID); } catch {}
  try { await OBR.tool.removeAction(SPELL_PLACEMENT_CONFIRM_ACTION_ID); } catch {}
  try { await OBR.tool.removeAction(SPELL_PLACEMENT_CANCEL_ACTION_ID); } catch {}
  try { await OBR.tool.removeAction(SPELL_MOVEMENT_CONFIRM_ACTION_ID); } catch {}
  try { await OBR.tool.removeAction(SPELL_MOVEMENT_CANCEL_ACTION_ID); } catch {}
  try { await OBR.contextMenu.remove(RESELECT_CONTEXT_ID); } catch {}
  try { await OBR.contextMenu.remove(CONDITIONS_CONTEXT_ID); } catch {}
  try { await OBR.contextMenu.remove(SPELLS_CONTEXT_ID); } catch {}
  try { await OBR.contextMenu.remove(QUICK_HP_CONTEXT_ID); } catch {}
  await OBR.tool.create({
    id: TOOL_ID,
    icons: [{ icon: "/aoe-target.svg", label: "Bersagli ad area", filter: { roles: ["GM"] } }],
    defaultMode: MODE_IDS.circle,
    defaultMetadata: {
      [SPELL_PLACEMENT_META_KEY]: false,
      [SPELL_MOVEMENT_META_KEY]: false,
    },
  });
  await OBR.tool.createMode(modeDefinition("circle", "Cerchio", "/aoe-circle.svg"));
  await OBR.tool.createMode(modeDefinition("square", "Quadrato", "/aoe-square.svg"));
  await OBR.tool.createMode(modeDefinition("cone", "Cono", "/aoe-cone.svg"));
  await OBR.tool.createMode(modeDefinition("line", "Linea", "/aoe-line.svg"));
  await OBR.tool.createAction({
    id: STYLE_ACTION_ID,
    icons: [{ icon: "/aoe-style.svg", label: "Aspetto area", filter: { activeTools: [TOOL_ID], roles: ["GM"] } }],
    onClick: () => void openStyleSettings(),
  });
  // The same ✓ and ✕ confirm and cancel a zone's movement (CAP-CARRIAGE: Watery Sphere's ⚡ Sposta la sfera), which
  // has no action of its own since the common Sposta zona went away.
  await OBR.tool.createAction({
    id: SPELL_PLACEMENT_CONFIRM_ACTION_ID,
    icons: [{
      icon: "/aoe-confirm.svg",
      label: "Conferma posizionamento",
      filter: {
        activeTools: [TOOL_ID],
        roles: ["GM"],
        metadata: [{
          key: SPELL_PLACEMENT_META_KEY,
          operator: "==",
          value: true,
        }],
      },
    }, {
      icon: "/aoe-confirm.svg",
      label: "Conferma movimento",
      filter: {
        activeTools: [TOOL_ID],
        roles: ["GM"],
        metadata: [{
          key: SPELL_MOVEMENT_META_KEY,
          operator: "==",
          value: true,
        }],
      },
    }],
    onClick: () => void (spellMovementSession && !spellPlacementSession
      ? confirmSpellZoneMovement()
      : confirmSpellPlacement()),
  });
  await OBR.tool.createAction({
    id: SPELL_PLACEMENT_CANCEL_ACTION_ID,
    icons: [{
      icon: "/aoe-cancel.svg",
      label: "Annulla sagoma",
      filter: {
        activeTools: [TOOL_ID],
        roles: ["GM"],
        metadata: [{
          key: SPELL_PLACEMENT_META_KEY,
          operator: "==",
          value: true,
        }],
      },
    }, {
      icon: "/aoe-cancel.svg",
      label: "Annulla movimento",
      filter: {
        activeTools: [TOOL_ID],
        roles: ["GM"],
        metadata: [{
          key: SPELL_MOVEMENT_META_KEY,
          operator: "==",
          value: true,
        }],
      },
    }],
    onClick: () => void (spellMovementSession && !spellPlacementSession
      ? closeSpellZoneMovement("cancelled", { reason: "action" })
      : closeSpellPlacement("cancelled", { reason: "action" })),
  });
  OBR.tool.onToolChange((toolId) => {
    if (spellPlacementSession && toolId !== TOOL_ID) {
      void closeSpellPlacement("cancelled", {
        reason: "tool-changed",
        restoreTool: false,
      });
    }
    if (spellMovementSession && toolId !== TOOL_ID) {
      void closeSpellZoneMovement("cancelled", {
        reason: "tool-changed",
        restoreTool: false,
      });
    }
  });
  OBR.broadcast.onMessage(SPELL_AREA_PLACEMENT_CHANNEL, (event) => {
    const data = event?.data || {};
    if (data.type==="release-member" && Number.isInteger(data.index)) {
      const group=boardReviews.get(data.requestId);
      group?.[data.index]?.[1]?.();
      if (group) group[data.index]=null;
      return;
    }
    if (data.type === "cancel") releaseBoardReview(String(data.requestId || "").trim());
    if (data.type === "start") {
      const requestId = String(data.requestId || "").trim();
      const activeRequestId = String(
        spellPlacementSession?.session?.requestId || "",
      ).trim();
      if (
        requestId
        && (
          boardReviews.has(requestId)
          || spellPlacementStartingRequests.has(requestId)
          || activeRequestId === requestId
        )
      ) {
        void sendSpellPlacementAccepted(data);
      } else if (
        requestId
        && spellPlacementStartingRequests.size
      ) {
        void sendSpellPlacementAccepted(data);
        void sendSpellPlacementResult({
          requestId,
          ruleId: String(data.ruleId || "").trim(),
          status: "error",
          error: "placement-session-busy",
        });
      } else {
        if (requestId) spellPlacementStartingRequests.add(requestId);
        void sendSpellPlacementAccepted(data);
        void beginSpellPlacement(data).finally(() => {
          if (requestId) spellPlacementStartingRequests.delete(requestId);
        });
      }
    }
    if (data.type === "move-start") void beginSpellZoneMovement(data);
    if (
      data.type === "cancel"
      && (
        spellPlacementSession?.session?.requestId === String(data.requestId || "")
        || spellMovementSession?.requestId === String(data.requestId || "")
      )
    ) {
      if (spellPlacementSession?.session?.requestId === String(data.requestId || "")) {
        void closeSpellPlacement("cancelled", { reason: "request" });
      } else {
        void closeSpellZoneMovement("cancelled", { reason: "request" });
      }
    }
    if (
      data.type === "confirm"
      && spellPlacementSession?.session?.requestId === String(data.requestId || "")
    ) {
      void confirmSpellPlacement();
    }
    if (
      data.type === "move-confirm"
      && spellMovementSession?.requestId === String(data.requestId || "")
    ) {
      void confirmSpellZoneMovement();
    }
  });
  await OBR.contextMenu.create({
    id: RESELECT_CONTEXT_ID,
    icons: [{
      icon: "/aoe-reselect.svg",
      label: "Riseleziona bersagli",
      filter: {
        roles: ["GM"],
        min: 1,
        every: [{
          key: ["metadata", AREA_META_KEY, "type"],
          operator: "!=",
          value: undefined,
        }],
      },
    }],
    onClick: (context) => {
      const item = context.items?.find((entry) => entry?.metadata?.[AREA_META_KEY]?.type);
      const area = translatedAreaFromItem(item);
      if (area) void selectAreaTargets(area, item);
    },
  });
  await OBR.contextMenu.create({
    id: CONDITIONS_CONTEXT_ID,
    icons: [{
      icon: "/conditions-panel.svg",
      label: "Seleziona e apri Condizioni",
      filter: {
        roles: ["GM"],
        min: 1,
        every: [{
          key: ["metadata", AREA_META_KEY, "type"],
          operator: "!=",
          value: undefined,
        }],
      },
    }],
    onClick: (context) => {
      const item = context.items?.find((entry) => entry?.metadata?.[AREA_META_KEY]?.type);
      const area = translatedAreaFromItem(item);
      if (area) void selectAreaTargetsAndOpen(area, "conditions", item);
    },
  });
  await OBR.contextMenu.create({
    id: SPELLS_CONTEXT_ID,
    icons: [{
      icon: "/spells-panel.svg",
      label: "Seleziona e apri Incantesimi",
      filter: {
        roles: ["GM"],
        min: 1,
        every: [{
          key: ["metadata", AREA_META_KEY, "type"],
          operator: "!=",
          value: undefined,
        }],
      },
    }],
    onClick: (context) => {
      const item = context.items?.find((entry) => entry?.metadata?.[AREA_META_KEY]?.type);
      const area = translatedAreaFromItem(item);
      if (area) void selectAreaTargetsAndOpen(area, "spells", item);
    },
  });
  await OBR.contextMenu.create({
    id: QUICK_HP_CONTEXT_ID,
    icons: [{
      icon: "/quick-damage.svg",
      label: "Seleziona e apri Console effetti ad area",
      filter: {
        roles: ["GM"],
        min: 1,
        every: [{
          key: ["metadata", AREA_META_KEY, "type"],
          operator: "!=",
          value: undefined,
        }],
      },
    }],
    onClick: (context) => {
      const item = context.items?.find((entry) => entry?.metadata?.[AREA_META_KEY]?.type);
      const area = translatedAreaFromItem(item);
      if (area) void selectAreaTargetsAndOpen(area, "quick-hp", item);
    },
  });
});
