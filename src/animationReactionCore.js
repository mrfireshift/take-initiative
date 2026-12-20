// AN-4 of the VTT (docs/STUDIO_ANIMAZIONI_INCANTESIMI.md, AN-D6 (a)): what an animation asks of the host around its
// clips. A token hit takes the colour of the clip for a moment (white when the clip has none), when the effect reaches
// it: a clip on a creature at once, a projectile or a ray halfway through its clip, an area on each of its targets as it
// bursts. The big spells shake the window (the host never shakes the table's). Nothing for loops, nothing for the
// caster's own effects. Pure; the instants on the host's clock.
import { clipLightColour } from "./animationLightCore.js";

// After how long a clip on a creature lands on it; a projectile lands halfway through its clip, within these bounds.
export const HIT_AFTER_MS = 120;
const TRAVEL_MIN_MS = 150;
const TRAVEL_MAX_MS = 1200;

// The spells that shake the window, and how hard (0…1).
export const SHAKING_SPELLS = Object.freeze(new Map([
  ["fireball", 0.8], ["delayed-blast-fireball", 0.8], ["meteor-swarm", 1], ["earthquake", 1], ["lightning-bolt", 0.5],
  ["destructive-wave", 0.7], ["shatter", 0.4], ["xanathar-rombo-di-tuono", 0.3],
]));

const id = (value) => String(value || "").trim();
const colourOf = (url) => clipLightColour(url) ?? "#ffffff";

// The tokens a layer hits and when: [{ tokenId, color, at }]. area: whether the layer draws an area (animationClipArea).
export function hitReactions({ layer, url, casterId = "", targetIds = [], playAt, duration, loop = false, area = false, accentMs = HIT_AFTER_MS }) {
  // The ice, lightning, acid, thunder and fire clips say whom they strike, and their contact frame when (elementLayers.js).
  if (!loop && Array.isArray(layer?.struck)) {
    return !Number.isFinite(playAt) ? [] : layer.struck.map((tokenId) => ({ tokenId, color: layer.tint || "#ffffff", at: playAt + (layer.effect?.accentMs || 0) }));
  }
  // Support clips carry their own accent. Do not tint a beneficiary as if hit.
  if (loop || layer?.effect?.feedback === false || layer?.effectId === "blessIntro" || !Number.isFinite(playAt)) return [];
  const caster = id(casterId);
  const color = colourOf(url);
  if (area) {
    const at = playAt + accentMs;
    return [...new Set((Array.isArray(targetIds) ? targetIds : []).map(id))].filter((tokenId) => tokenId && tokenId !== caster).map((tokenId) => ({ tokenId, color, at }));
  }
  const tokenId = id(layer?.targetId);
  const kind = String(layer?.kind || "");
  if (!tokenId || tokenId === caster) return [];
  if (kind === "circle") return layer?.anchor === "target" ? [{ tokenId, color, at: playAt + HIT_AFTER_MS }] : [];
  if (kind !== "target" && kind !== "chain") return [];
  const travel = Math.min(TRAVEL_MAX_MS, Math.max(TRAVEL_MIN_MS, (Number(duration) > 0 ? Number(duration) : 1000) / 2));
  return [{ tokenId, color, at: playAt + travel }];
}

// The shake of an area of a big spell as it bursts, or null.
export function shakeReaction({ spellId, playAt, loop = false, area = false, accentMs = HIT_AFTER_MS }) {
  const strength = SHAKING_SPELLS.get(id(spellId));
  if (!strength || !area || loop || !Number.isFinite(playAt)) return null;
  return { strength, at: playAt + accentMs };
}
