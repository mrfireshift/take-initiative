import { destructiveWave, wilting } from "./revHitsRules.js";
import { publicAnchors } from "./visualAudience.js";

// Keep the cast and the chosen area separate from the individual flashes.
// A hidden creature cannot reveal its location or suppress the whole field.
export function hasIndividualFlashes(event) {
  return event.mode === "start" && (event.spellId === destructiveWave || event.spellId === wilting);
}

export function visibleFlashes(event, items) {
  if (!event.casterId || !publicAnchors(items, [event.casterId])) return null;
  const targetIds = event.targetIds.filter(id => publicAnchors(items, [id]));
  const layers = event.layers.filter(layer => layer.targetId
    ? targetIds.includes(layer.targetId)
    : layer.layer === "DRAWING" && layer.anchor === "area");
  return layers.length ? { ...event, targetIds, layers } : null;
}
