// FV-10b of the VTT's docs/STUDIO_MURI_VISIONE_LUCI.md: an area's effect stops at the walls (PHB, «Areas of effect»: a
// location the point of origin reaches by no unblocked straight line is not in the area), and a few spells spread around
// corners. The host clips the area's cells (spatial.clipCells, contract 1.43); here the creatures are split. Like the
// height (areaHeightCore.js), the ones behind a wall are named, and the GM may take them back («Modifica bersagli»).
// Pure.

// The spells whose effect spreads around corners (the 2014 books).
export const SPREADING_SPELLS = Object.freeze(new Set(["fireball", "delayed-blast-fireball", "fog-cloud", "stinking-cloud", "cloudkill", "darkness"]));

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
