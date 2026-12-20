// FV-10b of the VTT's docs/STUDIO_MURI_VISIONE_LUCI.md: an area's effect stops at the walls (PHB, «Areas of effect»: a
// location the point of origin reaches by no unblocked straight line is not in the area), and a few spells spread around
// corners. The host clips the area's cells (spatial.clipCells, contract 1.43); here the creatures are split. Like the
// height (areaHeightCore.js), the ones behind a wall are named, and the GM may take them back («Modifica bersagli»).
// Pure.

import { gridFootprintCells } from "./aoeGeometryCore.js";

// The spells whose effect spreads around corners (the 2014 books).
export const SPREADING_SPELLS = Object.freeze(new Set(["fireball", "delayed-blast-fireball", "fog-cloud", "stinking-cloud", "cloudkill", "incendiary-cloud", "darkness", "xanathar-oscurita-della-follia"]));

export const areaWallBlock = (spellId) => (SPREADING_SPELLS.has(String(spellId || "").trim()) ? "spread" : "movement");

// AN-3 of the VTT (docs/STUDIO_ANIMAZIONI_INCANTESIMI.md, AN-D5 (a)): the clip of an area stops where the area does. An
// animation layer that draws an area (a circle on the area, a circle on the caster with a radius of its own such as
// Thunderclap, a cone or a line from the caster) says how the walls stop it, from the item's own position (its centre,
// or the cone's apex); an effect on a creature (Shield, Misty Step, Sacred Flame), a ray, a projectile or a spell's own
// wall says nothing (whole). The host masks the clip with it.
export function animationClipArea(layer, spellId) {
  const kind = String(layer?.kind || "");
  const anchor = String(layer?.anchor || "");
  const area = (kind === "circle" && (anchor === "area" || (anchor === "caster" && Number(layer?.radiusCells) > 0))) || kind === "cone";
  return area ? { block: areaWallBlock(spellId) } : null;
}

// Contract 1.55: the creatures of `candidates` ([{ bounds }]) a zone that spreads may hold, as the host cut it by the
// walls: those with the centre of one of their squares in what is left. `holds(points)`: the host's answer, null when no
// wall cuts the zone (or it does not know): every creature.
export function zoneCandidates(candidates, dpi, holds) {
  const list = Array.isArray(candidates) ? candidates : [];
  const points = [];
  const owners = [];
  list.forEach(({ bounds }, index) => {
    const { widthCells, heightCells } = gridFootprintCells(bounds, dpi);
    const x0 = Number(bounds?.min?.x), y0 = Number(bounds?.min?.y), x1 = Number(bounds?.max?.x), y1 = Number(bounds?.max?.y);
    if (![x0, y0, x1, y1].every(Number.isFinite)) return;
    for (let row = 0; row < heightCells; row += 1) for (let column = 0; column < widthCells; column += 1) {
      points.push({ x: x0 + ((column + 0.5) * (x1 - x0)) / widthCells, y: y0 + ((row + 0.5) * (y1 - y0)) / heightCells });
      owners.push(index);
    }
  });
  const answer = points.length ? holds(points) : null;
  if (!Array.isArray(answer)) return list;
  const inside = new Set(owners.filter((_, k) => answer[k] === true));
  return list.filter((_, index) => inside.has(index));
}

// ids: the creatures the area takes; candidates: [{ id, bounds }]; kept: the indices of the cells the host kept (null:
// it does not know, nothing is split). hits(area, bounds) the 2D test.
export function splitByWalls({ area, ids = [], candidates = [], kept = null, hits }) {
  const list = Array.isArray(ids) ? ids : [];
  if (!Array.isArray(kept) || !Array.isArray(area?.cells) || kept.length >= area.cells.length) return { hit: list, behindWall: [] };
  const clipped = { ...area, cells: kept.map((index) => area.cells[index]).filter(Boolean) };
  const boundsOf = new Map((Array.isArray(candidates) ? candidates : []).map((candidate) => [candidate?.id, candidate?.bounds]));
  const hit = [];
  const behindWall = [];
  for (const id of list) {
    const bounds = boundsOf.get(id);
    if (!bounds || hits(clipped, bounds)) hit.push(id);
    else behindWall.push(id);
  }
  return { hit, behindWall };
}
