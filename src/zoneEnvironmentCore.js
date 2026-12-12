// L10-2 of the VTT's docs/PIANO_FASE_5.md (A1 of its docs/STUDIO_FUNZIONALITA_EVOLUTIVE.md): the physical effects of
// the spells' zones, for a host that draws them (contract 1.42, environment.setEffects). A closed vocabulary, neutral to
// the game's system: obscure (light, heavy), darkness (magical, level), light (bright and dim in metres, colour,
// magical, level), silence, block, terrain (difficult, magical). The rules are here, the drawing is the host's. The
// 2014 books, as the spells' catalog. Walls of stone, ice and force (block) come with FV-11 of the VTT.
// Pure: no SDK.
import { SPELL_STATIC_ZONE_META_KEY } from "./spellStaticZoneCore.js";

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
  "stinking-cloud": Object.freeze([heavy]),
  cloudkill: Object.freeze([heavy]),
  "incendiary-cloud": Object.freeze([heavy]),
  "sleet-storm": Object.freeze([heavy, difficult]),
  "xanathar-muro-di-sabbia": Object.freeze([heavy]),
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

// The effects of a zone's item: only a zone's root (the shape of its cells), by its spell; [] for anything else.
export function zoneEffectsOf(item) {
  const zone = item?.metadata?.[SPELL_STATIC_ZONE_META_KEY];
  if (!zone || zone.role !== "root" || !zone.instanceId) return [];
  return ZONE_EFFECTS_BY_SPELL[String(zone.spellId || "").trim()] ?? [];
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
