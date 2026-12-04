// MP-7 of the VTT (docs/PIANO_MULTIPIANO.md, MP-D8 (a), card E4 of its evolutive study): an area of effect has a height.
// Until now an area took every creature over its cells, whatever its height: a Fireball on the battlements took the orc
// in the courtyard 9 m below. Pure.
//
// - The solid of an area: a sphere (a circle without a height: Fireball, and the circle of the area tool), a column (a
//   circle with a height, a cylinder: Ice Storm; a square, a cube as tall as its side or as the rule says, and the
//   rectangle as wide as it is long that a cube from the caster is; a wall or a line with a height in its rule), or none (cones, lines and rectangles without a height: they take every height, as
//   before).
// - A creature is a point at its absolute height (the base of its floor plus its elevation), as for Distanza 3D. The
//   area's centre (a sphere) or base (a column) has a height of its own: areaCentreHeight.
// - Heights are counted in squares of the grid, as the rules count them: 1,5 m and 5 ft are one square.

const EPSILON = 1e-6;
const SQUARE_METERS = 1.5;

// The cylinders whose height the spell's data does not give (the SRD's: a radius and nothing else), in meters.
export const CYLINDER_HEIGHT_METERS = Object.freeze({
  "flame-strike": 12,
  "ice-storm": 12,
  "magic-circle": 6,
  moonbeam: 12,
  "reverse-gravity": 30,
  "sleet-storm": 6,
});

// Circles that are not spheres and whose height nobody gives: no filter, as before.
const FLAT_CIRCLES = new Set(["guardian-of-faith", "spike-growth", "sunburst"]);

function measureMeters(measure) {
  const value = Number(measure?.value ?? measure);
  if (!Number.isFinite(value) || value <= 0) return null;
  return measure?.unit === "ft" ? value * 0.3048 : value;
}

// The solid of an area: from its rule (a spell's, a monster's), or from the area tool's type when there is no rule.
// { kind: "sphere" } | { kind: "column", squares } (squares: the height; null for a cube as tall as its side) | null.
export function areaSolid({ rule = null, type = "" } = {}) {
  const shape = String(rule?.geometry?.shape || type || "").trim();
  const spellId = String(rule?.spellId || "").trim();
  const ruleHeight = measureMeters(rule?.geometry?.height);
  if (ruleHeight !== null && ["circle", "square", "line", "rectangle"].includes(shape)) {
    return { kind: "column", squares: ruleHeight / SQUARE_METERS };
  }
  if (shape === "circle") {
    if (Number.isFinite(CYLINDER_HEIGHT_METERS[spellId])) {
      return { kind: "column", squares: CYLINDER_HEIGHT_METERS[spellId] / SQUARE_METERS };
    }
    if (FLAT_CIRCLES.has(spellId) || rule?.geometry?.ring === true) return null;
    return { kind: "sphere" };
  }
  if (shape === "square") return { kind: "column", squares: null };
  // A cube laid from the caster's side (Thunderwave): a rectangle as wide as it is long.
  const length = measureMeters(rule?.geometry?.size);
  if (shape === "rectangle" && length !== null && measureMeters(rule?.geometry?.width) === length) {
    return { kind: "column", squares: length / SQUARE_METERS };
  }
  return null;
}

const point = (value) => {
  const x = Number(value?.x);
  const y = Number(value?.y);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
};

const cellCentre = (cell) => ({ x: Number(cell.x) + Number(cell.width) / 2, y: Number(cell.y) + Number(cell.height) / 2 });

// The pixels of a square of the area's grid.
function areaDpi(area) {
  const squares = Number(area?.squares);
  if (area?.type === "circle" && Number(area?.radius) > 0 && squares > 0) return Number(area.radius) / squares;
  if (area?.type === "square" && Number(area?.side) > 0 && squares > 0) return Number(area.side) / squares;
  const cell = Array.isArray(area?.cells) ? area.cells[0] : null;
  return Number(cell?.width) > 0 ? Number(cell.width) : 1;
}

// The area as a creature `rise` squares above the area's centre or base sees it: the cells that reach it at that
// height. The same area without a solid; no cells when nothing reaches it.
export function areaAtHeight(area, solid, rise) {
  if (!area || !solid || !Array.isArray(area.cells)) return area;
  const dz = Number(rise);
  if (!Number.isFinite(dz)) return area;
  if (solid.kind === "column") {
    const height = solid.squares ?? Number(area.squares);
    const inside = dz >= -EPSILON && (!Number.isFinite(height) || dz <= height + EPSILON);
    return inside ? area : { ...area, cells: [] };
  }
  if (solid.kind !== "sphere") return area;
  const origin = point(area.origin);
  const squares = Number(area.squares);
  if (!origin || !(squares > 0)) return area;
  if (Math.abs(dz) > squares + EPSILON) return { ...area, cells: [] };
  const dpi = areaDpi(area);
  return {
    ...area,
    cells: area.cells.filter((cell) => {
      const centre = cellCentre(cell);
      const across = Math.hypot(centre.x - origin.x, centre.y - origin.y) / dpi;
      return Math.hypot(across, dz) <= squares + EPSILON;
    }),
  };
}

// How far above the area's centre or base a creature stands, in squares: heights in the scene's unit, `multiplier` the
// scene's units per square.
export function riseInSquares(creatureHeight, areaHeight, multiplier) {
  const perSquare = Number(multiplier) > 0 ? Number(multiplier) : 1;
  const rise = (Number(creatureHeight) || 0) - (Number(areaHeight) || 0);
  return Math.round((rise / perSquare) * 1e6) / 1e6;
}

// The height of an area's centre (a sphere) or base (a column), in the scene's unit: the caster's own height for an
// area that starts from the caster, else the base of the floor it is laid on plus the area's own elevation.
export function areaCentreHeight({ fromCaster = false, casterHeight = 0, floorBase = 0, elevation = 0 } = {}) {
  const value = fromCaster
    ? Number(casterHeight) || 0
    : (Number(floorBase) || 0) + (Number(elevation) || 0);
  return Math.round(value * 1e6) / 1e6;
}

// The candidates an area takes, split: `hit` the ones it takes, `outOfHeight` the ones it would take without the height.
// candidates: [{ id, bounds, height }]; hits(area, bounds) the 2D test (areaHitsBounds or areaContainsBounds).
export function splitByHeight({ area, solid, centreHeight = 0, multiplier = 1, candidates = [], hits }) {
  const hit = [];
  const outOfHeight = [];
  for (const candidate of Array.isArray(candidates) ? candidates : []) {
    if (!candidate?.id || !candidate.bounds || !hits(area, candidate.bounds)) continue;
    if (!solid) { hit.push(candidate.id); continue; }
    const seen = areaAtHeight(area, solid, riseInSquares(candidate.height, centreHeight, multiplier));
    if (seen.cells.length && hits(seen, candidate.bounds)) hit.push(candidate.id);
    else outOfHeight.push(candidate.id);
  }
  return { hit, outOfHeight };
}
