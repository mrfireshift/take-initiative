import { ID } from "./constants.js";
import { gridRangeSquares } from "./distance3dCore.js";

export const SPELL_AREA_PLACEMENT_CHANNEL = `${ID}/spell-area-placement`;

export function spellAreaPlacementParentUnavailable(
  context = null,
  parentZone = null,
  parentArea = null,
) {
  const parentZoneId = String(context?.parentZoneId || "").trim();
  return !!parentZoneId && (!parentZone || !parentArea);
}

const DEFAULT_METERS_PER_CELL = 1.5;
const CALL_LIGHTNING_CLOUD_RADIUS_RATIO = 18 / 1.5;
// Feet as D&D counts them (5 ft = 1,5 m), not the international foot: a "5 ft" cell is the 1,5 m square the rules and
// the rule geometry use. With 0.3048 a 150 ft range (45 m) was 29.5 cells (docs/AREE_SU_GRIGLIA.md, MP-09).
const UNIT_METERS = Object.freeze({
  m: 1,
  meter: 1,
  meters: 1,
  metro: 1,
  metri: 1,
  ft: 0.3,
  foot: 0.3,
  feet: 0.3,
  cm: 0.01,
  km: 1000,
});

function finitePoint(value, fallback = { x: 0, y: 0 }) {
  const x = Number(value?.x);
  const y = Number(value?.y);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : { ...fallback };
}

function gridMetersPerCell(scale = {}) {
  const multiplier = Number(scale?.multiplier);
  const unit = String(scale?.unit || "").trim().toLocaleLowerCase();
  const unitMeters = UNIT_METERS[unit];
  if (!Number.isFinite(multiplier) || multiplier <= 0 || !unitMeters) {
    return DEFAULT_METERS_PER_CELL;
  }
  return multiplier * unitMeters;
}

function finitePointOrNull(value) {
  const x = Number(value?.x);
  const y = Number(value?.y);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

export function buildCallLightningCloudPreview(preview = null) {
  if (!preview || (preview.type && preview.type !== "circle")) return null;
  const start = finitePointOrNull(preview.start);
  const end = finitePointOrNull(preview.end);
  if (!start || !end) return null;

  const direction = {
    x: end.x - start.x,
    y: end.y - start.y,
  };
  const castRadius = Number(preview.radius);
  const fallbackRadius = Math.hypot(direction.x, direction.y);
  const radius = Number.isFinite(castRadius) && castRadius > 0
    ? castRadius
    : fallbackRadius;
  if (!(radius > 0)) return null;

  const length = Math.hypot(direction.x, direction.y);
  const cloudRadius = radius * CALL_LIGHTNING_CLOUD_RADIUS_RATIO;
  return {
    ...preview,
    type: "circle",
    end: {
      x: start.x + direction.x / length * cloudRadius,
      y: start.y + direction.y / length * cloudRadius,
    },
    radius: cloudRadius,
    targetIds: [],
  };
}

export function nearestGridCellCenter(rawPosition, cornerAnchor, dpi = 1) {
  const raw = finitePoint(rawPosition);
  const anchor = finitePoint(cornerAnchor);
  const safeDpi = Math.max(1, Number(dpi) || 1);
  const candidates = [];
  for (let x = -1; x <= 1; x += 1) {
    for (let y = -1; y <= 1; y += 1) {
      const position = {
        x: anchor.x + (x + 0.5) * safeDpi,
        y: anchor.y + (y + 0.5) * safeDpi,
      };
      candidates.push({
        position,
        distance: (position.x - raw.x) ** 2 + (position.y - raw.y) ** 2,
      });
    }
  }
  const nearest = candidates.reduce((best, candidate) =>
    !best || candidate.distance < best.distance ? candidate : best
  , null);
  return {
    position: nearest.position,
    gridOrigin: anchor,
  };
}

export function nearestGridFootprintCenter(
  rawPosition,
  cornerAnchor,
  dpi = 1,
  footprint = {},
) {
  const raw = finitePoint(rawPosition);
  const anchor = finitePoint(cornerAnchor);
  const safeDpi = Math.max(1, Number(dpi) || 1);
  const widthCells = Math.max(1, Math.round(Number(footprint?.widthCells) || 1));
  const heightCells = Math.max(1, Math.round(Number(footprint?.heightCells) || widthCells));
  const offsetX = widthCells % 2 === 1 ? 0.5 : 0;
  const offsetY = heightCells % 2 === 1 ? 0.5 : 0;
  const col = Math.round((raw.x - anchor.x) / safeDpi - offsetX);
  const row = Math.round((raw.y - anchor.y) / safeDpi - offsetY);
  return {
    position: {
      x: anchor.x + (col + offsetX) * safeDpi,
      y: anchor.y + (row + offsetY) * safeDpi,
    },
    gridOrigin: anchor,
    widthCells,
    heightCells,
  };
}

export function nearestGridCellSideCenter(
  rawPosition,
  cornerAnchor,
  dpi = 1,
  sideDirection = { x: 1, y: 0 },
) {
  const snapped = nearestGridCellCenter(rawPosition, cornerAnchor, dpi);
  const safeDpi = Math.max(1, Number(dpi) || 1);
  const directionX = Number(sideDirection?.x) || 0;
  const directionY = Number(sideDirection?.y) || 0;
  const position = { ...snapped.position };
  if (Math.abs(directionX) >= Math.abs(directionY)) {
    position.x += (directionX < 0 ? -1 : 1) * safeDpi / 2;
  } else {
    position.y += (directionY < 0 ? -1 : 1) * safeDpi / 2;
  }
  return {
    position,
    gridOrigin: snapped.gridOrigin,
    cellCenter: snapped.position,
  };
}

export function nearestGridCorner(rawPosition, cornerAnchor, dpi = 1) {
  const raw = finitePoint(rawPosition);
  const anchor = finitePoint(cornerAnchor);
  const safeDpi = Math.max(1, Number(dpi) || 1);
  const col = Math.round((raw.x - anchor.x) / safeDpi);
  const row = Math.round((raw.y - anchor.y) / safeDpi);
  const position = {
    x: anchor.x + col * safeDpi,
    y: anchor.y + row * safeDpi,
  };
  return {
    position,
    gridOrigin: anchor,
  };
}

export function centeredSquarePlacementBounds(center, dpi = 1, sizeCells = 1) {
  const position = finitePointOrNull(center);
  if (!position) return null;
  const safeDpi = Math.max(1, Number(dpi) || 1);
  const cells = Math.max(1, Math.round(Number(sizeCells) || 1));
  const halfSide = cells * safeDpi / 2;
  return {
    position,
    start: {
      x: position.x - halfSide,
      y: position.y - halfSide,
    },
    end: {
      x: position.x + halfSide,
      y: position.y + halfSide,
    },
  };
}

// A point is the centre of an already snapped destination. Its fill and
// outline share these vertices. A zone, by contrast, starts on a corner.
export function pointPlacementPreview(rule, snapped, dpi) {
  if (rule?.placement?.mode !== "point" || rule.geometry?.shape !== "square") return null;
  const { position, widthCells = 1, heightCells = 1 } = snapped;
  const horizontal = centeredSquarePlacementBounds(position, dpi, widthCells);
  if (!horizontal) return null;
  const vertical = widthCells === heightCells ? horizontal : centeredSquarePlacementBounds(position, dpi, heightCells);
  const start = { x: horizontal.start.x, y: vertical.start.y };
  const end = { x: horizontal.end.x, y: vertical.end.y };
  return {
    type: "square", position, origin: start, start, end, squares: widthCells,
    points: [start, { x: end.x, y: start.y }, end, { x: start.x, y: end.y }],
  };
}

export function spellAreaOriginAdjacentToCaster({
  origin = null,
  casterBounds = null,
  dpi = 1,
  // A cone starts from the side of its adjacent cell that faces the caster: on the caster's own edge, not outside it.
  allowCasterEdge = false,
} = {}) {
  if (!origin || !casterBounds?.min || !casterBounds?.max) return false;
  const point = finitePoint(origin);
  const min = finitePoint(casterBounds.min);
  const max = finitePoint(casterBounds.max);
  if (max.x < min.x || max.y < min.y) return false;

  const distanceX = point.x < min.x
    ? min.x - point.x
    : point.x > max.x
      ? point.x - max.x
      : 0;
  const distanceY = point.y < min.y
    ? min.y - point.y
    : point.y > max.y
      ? point.y - max.y
      : 0;
  const outsideCaster = allowCasterEdge || distanceX > 1e-9 || distanceY > 1e-9;
  const adjacentThreshold = Math.max(1, Number(dpi) || 1) * 0.75;
  return outsideCaster
    && distanceX <= adjacentThreshold + 1e-9
    && distanceY <= adjacentThreshold + 1e-9;
}

export function spellAreaGridCells(measure, scale = {}) {
  const meters = Number(measure?.value);
  if (!Number.isFinite(meters) || meters <= 0 || measure?.unit !== "m") return 0;
  return Math.max(1, Math.round(meters / gridMetersPerCell(scale)));
}

export function spellAreaRangeCells(range, scale = {}) {
  const meters = Number(range?.value);
  if (!Number.isFinite(meters) || meters <= 0 || range?.unit !== "m") return 0;
  return meters / gridMetersPerCell(scale);
}

export function constrainedSpellAreaEnd({
  shape = "circle",
  start = null,
  pointer = null,
  dpi = 1,
  sizeCells = 1,
  upTo = false,
} = {}) {
  const origin = finitePoint(start);
  const cursor = finitePoint(pointer, { x: origin.x + 1, y: origin.y });
  const extent = Math.max(1, Number(dpi) || 1)
    * Math.max(1, Math.round(Number(sizeCells) || 1));
  const raw = {
    x: cursor.x - origin.x,
    y: cursor.y - origin.y,
  };

  if (shape === "square") {
    return {
      x: origin.x + (raw.x < 0 ? -extent : extent),
      y: origin.y + (raw.y < 0 ? -extent : extent),
    };
  }
  if (shape === "cone") {
    const denominator = Math.max(Math.abs(raw.x), Math.abs(raw.y)) || 1;
    if (raw.x === 0 && raw.y === 0) {
      return { x: origin.x + extent, y: origin.y };
    }
    return {
      x: origin.x + raw.x * extent / denominator,
      y: origin.y + raw.y * extent / denominator,
    };
  }
  if (["line", "rectangle"].includes(shape)) {
    const denominator = Math.hypot(raw.x, raw.y) || 1;
    // A line "up to" its size (a seam between two chosen points): whole cells, at least one.
    const cell = Math.max(1, Number(dpi) || 1);
    const length = upTo
      ? Math.max(1, Math.min(Math.round(extent / cell), Math.round(denominator / cell))) * cell
      : extent;
    if (raw.x === 0 && raw.y === 0) {
      return { x: origin.x + length, y: origin.y };
    }
    return {
      x: origin.x + raw.x * length / denominator,
      y: origin.y + raw.y * length / denominator,
    };
  }
  return {
    x: origin.x + extent,
    y: origin.y,
  };
}

// Keep one origin for a whole cast. A removed shape releases its restriction.
export function spellCastPointsInRange({ spiritOrigin, previous = [], ...placement }) {
  if (!spiritOrigin) return spellAreaOriginWithinRange(placement);
  return [placement.casterOrigin, spiritOrigin].some(casterOrigin =>
    [placement.origin, ...previous].every(origin => spellAreaOriginWithinRange({ ...placement, origin, casterOrigin })));
}

export function spellAreaOriginWithinRange({
  origin = null,
  casterOrigin = null,
  range = null,
  dpi = 1,
  scale = {},
} = {}) {
  if (!range) return true;
  const rangeMeters = Number(range?.value);
  if (!Number.isFinite(rangeMeters) || rangeMeters <= 0 || range?.unit !== "m") {
    return false;
  }
  if (!origin || !casterOrigin) return false;
  const point = finitePoint(origin);
  const caster = finitePoint(casterOrigin);
  // A range is the radius of a circle around the caster, as the crow flies (the owner's decision of 4/11, replacing D-C).
  const cell = Math.max(1, Number(dpi) || 1);
  const distanceCells = gridRangeSquares((point.x - caster.x) / cell, (point.y - caster.y) / cell);
  return distanceCells * gridMetersPerCell(scale) <= rangeMeters + 1e-9;
}

// The exception to a range on the map, for what the map does not know (Distant Spell): the same point tried again after its
// refusal, which says how. No button. A double click is not a second try: it is one gesture, gone before the refusal is read.
export const SPELL_AREA_RANGE_RETRY_MS = 500;

export function spellAreaRangeRetry(refused = null, { origin = null, dpi = 1, now = 0 } = {}) {
  const before = finitePointOrNull(refused?.origin);
  const point = finitePointOrNull(origin);
  if (!before || !point) return false;
  return Math.hypot(point.x - before.x, point.y - before.y) < Math.max(1, Number(dpi) || 1) / 2
    && Number(now) - Number(refused.at) >= SPELL_AREA_RANGE_RETRY_MS;
}

export function createSpellAreaPlacementSession({
  requestId = "",
  rule = null,
  casterId = "",
  ruleChoice = "",
  previousToolId = "",
  previousModeId = "",
} = {}) {
  const normalizedRequestId = String(requestId || "").trim();
  const normalizedCasterId = String(casterId || "").trim();
  if (!normalizedRequestId) throw new Error("placement-request-id-required");
  if (!String(rule?.id || "").trim()) throw new Error("placement-rule-required");
  if (!String(rule?.geometry?.shape || "").trim()) throw new Error("placement-shape-required");
  if (
    ["caster", "caster-adjacent"].includes(rule?.placement?.origin)
    && !normalizedCasterId
  ) {
    throw new Error("placement-caster-required");
  }
  return {
    requestId: normalizedRequestId,
    ruleId: rule.id,
    spellId: String(rule.spellId || ""),
    casterId: normalizedCasterId,
    ...(String(ruleChoice || "").trim()
      ? { ruleChoice: String(ruleChoice).trim() }
      : {}),
    shape: rule.geometry.shape,
    phase: "placing",
    previousTool: {
      id: String(previousToolId || ""),
      modeId: String(previousModeId || ""),
    },
    preview: null,
  };
}

export function reviewSpellAreaPlacement(session, preview) {
  if (!session || !["placing", "review"].includes(session.phase)) {
    throw new Error("placement-session-inactive");
  }
  if (!preview?.start || !preview?.end || !preview?.gridOrigin) {
    throw new Error("placement-preview-required");
  }
  const type = String(preview.type || session.shape);
  const radius = Number(preview.radius);
  return {
    ...session,
    phase: "review",
    preview: {
      type,
      start: finitePoint(preview.start),
      end: finitePoint(preview.end),
      gridOrigin: finitePoint(preview.gridOrigin),
      dpi: Math.max(1, Number(preview.dpi) || 1),
      ...(preview.position ? { position: finitePoint(preview.position) } : {}),
      ...(Array.isArray(preview.positions) && preview.positions.length
        ? {
          positions: preview.positions
            .map((entry) => ({
              ...(entry && typeof entry === "object" ? entry : {}),
              position: finitePointOrNull(entry?.position || entry),
            }))
            .filter((entry) => entry.position),
        }
        : {}),
      ...(type === "circle" && Number.isFinite(radius) && radius > 0
        ? { radius }
        : {}),
      // "Within N feet": a circle of that radius from the caster's space (aoeGeometryCore.buildFootprintEmanationArea).
      ...(type === "circle" && preview.metric === "grid"
        ? {
          metric: "grid",
          footprint: {
            widthCells: Math.max(1, Math.round(Number(preview.footprint?.widthCells) || 1)),
            heightCells: Math.max(1, Math.round(Number(preview.footprint?.heightCells) || 1)),
          },
        }
        : {}),
      ...(Number(preview.widthSquares) > 0
        ? {
          widthSquares: Math.max(
            1,
            Math.round(Number(preview.widthSquares)),
          ),
        }
        : {}),
      ...(preview.parentClip && typeof preview.parentClip === "object"
        ? { parentClip: preview.parentClip }
        : {}),
      ...(String(preview.anchorTargetId || "").trim()
        ? { anchorTargetId: String(preview.anchorTargetId).trim() }
        : {}),
      ...(preview.anchorOrigin ? { anchorOrigin: finitePoint(preview.anchorOrigin) } : {}),
      // Several shapes confirmed together: each keeps its own origin and hit targets.
      ...(Array.isArray(preview.areas) && preview.areas.length
        ? {
          areas: preview.areas
            .map((entry) => ({
              start: finitePointOrNull(entry?.start),
              end: finitePointOrNull(entry?.end),
              ...(Number(entry?.radius) > 0 ? { radius: Number(entry.radius) } : {}),
              targetIds: Array.from(new Set(
                (Array.isArray(entry?.targetIds) ? entry.targetIds : [])
                  .map((id) => String(id || "").trim())
                  .filter(Boolean)
              )),
            }))
            .filter((entry) => entry.start && entry.end),
        }
        : {}),
      targetIds: Array.from(new Set(
        (Array.isArray(preview.targetIds) ? preview.targetIds : [])
          .map((id) => String(id || "").trim())
          .filter(Boolean)
      )),
    },
  };
}

export function completeSpellAreaPlacement(session, status, error = "") {
  if (!session || !["placing", "review"].includes(session.phase)) {
    throw new Error("placement-session-inactive");
  }
  if (!["confirmed", "cancelled", "error"].includes(status)) {
    throw new Error("placement-status-invalid");
  }
  if (status === "confirmed" && !session.preview) {
    throw new Error("placement-preview-required");
  }
  return {
    ...session,
    phase: status,
    ...(error ? { error: String(error) } : {}),
  };
}
