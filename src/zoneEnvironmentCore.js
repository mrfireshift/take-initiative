// L10-2 of the VTT's docs/PIANO_FASE_5.md (A1 of its docs/STUDIO_FUNZIONALITA_EVOLUTIVE.md): the physical effects of
// the spells' zones, for a host that draws them (contract 1.42, environment.setEffects). A closed vocabulary, neutral to
// the game's system: obscure (light, heavy), darkness (magical, level), light (bright and dim in metres, colour,
// magical, level), silence, block, terrain (difficult, magical). The rules are here, the drawing is the host's. The
// 2014 books, as the spells' catalog.
// FV-11 of the VTT (contract 1.44): the walls block, with the line of each: a panel of Wall of Stone or Wall of Ice (a
// panel destroyed is an item gone, and its wall with it), Wall of Force along its line or around its dome.
// Contract 1.55: the darkness and the clouds that spread (areaWallsCore.js) say from where, in the zone's own space: the
// host stops them at the walls and the closed doors.
// Contract 1.56: Incendiary Cloud is seen by its animation, as Darkness is, not by black squares (`animated`).
// Pure: no SDK.
import { SPELL_STATIC_ZONE_META_KEY } from "./spellStaticZoneCore.js";
import { AOE_AREA_META_KEY } from "./aoeStyle.js";
import { snappedAreaLength } from "./aoeGeometryCore.js";
import { SPREADING_SPELLS } from "./areaWallsCore.js";

const darkness = (level) => Object.freeze({ kind: "darkness", magical: true, level });
const heavy = Object.freeze({ kind: "obscure", grade: "heavy" });
const lightly = Object.freeze({ kind: "obscure", grade: "light" });
const difficult = Object.freeze({ kind: "terrain", difficult: true, magical: true });
const light = (bright, dim, level, color) => Object.freeze({ kind: "light", bright, dim, magical: true, level, ...(color ? { color } : {}) });

export const ZONE_EFFECTS_BY_SPELL = Object.freeze({
  // Darkness, magical: the light of a lower level does not get in (FV-9 of the VTT).
  darkness: Object.freeze([darkness(2)]),
  "phb2014-fame-di-hadar": Object.freeze([darkness(3), difficult]),
  "xanathar-oscurita-della-follia": Object.freeze([darkness(8)]),
  // Heavily obscured.
  "fog-cloud": Object.freeze([heavy]),
  "stinking-cloud": Object.freeze([Object.freeze({ ...heavy, animated: true })]),
  cloudkill: Object.freeze([heavy]),
  "incendiary-cloud": Object.freeze([Object.freeze({ ...heavy, animated: true })]),
  "sleet-storm": Object.freeze([heavy, difficult]),
  "xanathar-muro-di-sabbia": Object.freeze([Object.freeze({ ...heavy, animated: true })]),
  // Lightly obscured.
  "insect-plague": Object.freeze([lightly, difficult]),
  web: Object.freeze([lightly, difficult]),
  // Light: bright and dim radii in metres (60 ft = 18 m).
  daylight: Object.freeze([light(18, 36, 3)]),
  moonbeam: Object.freeze([light(0, 1.5, 2, "#dbe7ff")]),
  "flaming-sphere": Object.freeze([light(6, 12, 2, "#ffb347")]),
  "xanathar-alba": Object.freeze([light(9, 9, 5, "#fff4d6")]),
  "xanathar-fulgore-nauseante": Object.freeze([light(0, 9, 4, "#9be15d")]),
  "xanathar-muro-di-luce": Object.freeze([light(36, 72, 5)]),
  // Silence.
  silence: Object.freeze([Object.freeze({ kind: "silence" })]),
  // Difficult terrain.
  "spike-growth": Object.freeze([difficult]),
  "plant-growth": Object.freeze([difficult]),
  entangle: Object.freeze([difficult]),
  grease: Object.freeze([difficult]),
  "black-tentacles": Object.freeze([difficult]),
  "ice-storm": Object.freeze([difficult]),
  earthquake: Object.freeze([difficult]),
  "blade-barrier": Object.freeze([difficult]),
  "xanathar-scossa-tellurica": Object.freeze([difficult]),
  "xanathar-trasmutare-roccia": Object.freeze([difficult]),
  "xanathar-maelstrom": Object.freeze([difficult]),
});

// Contract 1.56: whether a spell's zone is seen by its animation (`animated`), black until it is drawn.
export const shownByAnimation = (spellId) => (ZONE_EFFECTS_BY_SPELL[spellId] ?? []).some((effect) => effect.animated === true);

// FV-11: what the walls stop. Stone and ice: who passes, sight and the spells' effects; force, invisible: who passes and
// the effects.
const SOLID_WALL = Object.freeze({ kind: "block", movement: true, sight: true, effects: true });
const FORCE_WALL = Object.freeze({ kind: "block", movement: true, effects: true });
export const PANEL_WALLS = Object.freeze({ "wall-of-stone": SOLID_WALL, "wall-of-ice": SOLID_WALL });

const finitePoint = (point) => (point && Number.isFinite(Number(point.x)) && Number.isFinite(Number(point.y)) ? { x: Number(point.x), y: Number(point.y) } : null);
// A line of the scene in the item's own space (its path's points are the scene's less its position).
function lineOf(item, start, end) {
  const a = finitePoint(start), b = finitePoint(end);
  if (!a || !b || (a.x === b.x && a.y === b.y)) return null;
  const px = Number(item?.position?.x) || 0, py = Number(item?.position?.y) || 0;
  return [a.x - px, a.y - py, b.x - px, b.y - py];
}

// Wall of Force: a line along its drawn edge (as long as the squares it covers), or around its dome.
function forceWall(item) {
  const area = item?.metadata?.[AOE_AREA_META_KEY];
  if (area?.type !== "line") return [FORCE_WALL];
  const start = finitePoint(area.start), end = finitePoint(area.end), dpi = Number(area.dpi) || 0;
  if (!start || !end || !(dpi > 0)) return [];
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  if (!(length > 0)) return [];
  const reach = snappedAreaLength(start, end, dpi) * dpi;
  const line = lineOf(item, start, { x: start.x + ((end.x - start.x) / length) * reach, y: start.y + ((end.y - start.y) / length) * reach });
  return line ? [{ ...FORCE_WALL, line }] : [];
}

// A zone's point of origin in its own space (the same wherever the zone is moved).
function zoneOrigin(item) {
  const area = item?.metadata?.[AOE_AREA_META_KEY];
  const start = finitePoint(area?.start), base = finitePoint(area?.basePosition) || { x: 0, y: 0 };
  return start && [start.x - base.x, start.y - base.y];
}

// The effects of a zone's item: a zone's root (the shape of its cells), by its spell; FV-11: a wall's panel; [] for
// anything else.
export function zoneEffectsOf(item) {
  const zone = item?.metadata?.[SPELL_STATIC_ZONE_META_KEY];
  if (!zone || !zone.instanceId) return [];
  const spellId = String(zone.spellId || "").trim();
  if (zone.role === "subzone") {
    const wall = zone.childKind === "panel" ? PANEL_WALLS[spellId] : null;
    const line = wall ? lineOf(item, zone.geometry?.start, zone.geometry?.end) : null;
    return line ? [{ ...wall, line }] : [];
  }
  if (zone.role !== "root") return [];
  if (["darkness","daylight"].includes(spellId) && item.metadata?.["com.thebigpicture.initiative/spellSource"]?.covered) return [];
  if (spellId === "wall-of-force") return forceWall(item);
  const effects = ZONE_EFFECTS_BY_SPELL[spellId] ?? [];
  const spread = SPREADING_SPELLS.has(spellId) ? zoneOrigin(item) : null;
  return spread ? effects.map((effect) => (effect.kind === "darkness" || effect.kind === "obscure" ? { ...effect, spread } : effect)) : effects;
}

// The zones of a scene that have effects: [{ id, effects }].
export function sceneZoneEffects(items = []) {
  const out = [];
  for (const item of Array.isArray(items) ? items : []) {
    const effects = zoneEffectsOf(item);
    if (effects.length && item?.id) out.push({ id: String(item.id), effects });
  }
  return out;
}
