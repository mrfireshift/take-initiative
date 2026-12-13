// UR-12 of the VTT (its docs/STUDIO_REVISIONE_UI.md, UR-D5 (a)): what Take Initiative puts in the VTT's «Opzioni»
// panel. Pure: the entries (each opens a window of Take Initiative) and the GM's tracker size, a setting of this window
// shown after «Scala». Owlbear has no such panel: Take Initiative keeps its own options there.
import { TRACKER_SCALE_CHOICES, normalizeTrackerScale } from "./trackerScaleCore.js";

export const HOST_OPTION_ENTRIES = Object.freeze([
  Object.freeze({ id: "take-initiative", label: "Take Initiative" }),
  Object.freeze({ id: "dati", label: "Dati" }),
]);

export const TRACKER_SCALE_SETTING_ID = "tracker-scale";

// The setting of the GM's tracker size, at `value` (normalized; a value off the choices is among them, in order).
export function trackerScaleSetting(value) {
  const scale = normalizeTrackerScale(value);
  const choices = TRACKER_SCALE_CHOICES.includes(scale)
    ? [...TRACKER_SCALE_CHOICES]
    : [...TRACKER_SCALE_CHOICES, scale].sort((a, b) => a - b);
  return { id: TRACKER_SCALE_SETTING_ID, label: "Dimensione tracker", value: scale, choices };
}

// The local options with the GM's tracker at `value`.
export function withGmTrackerScale(local, value) {
  const tracker = local && typeof local.tracker === "object" && local.tracker ? local.tracker : {};
  return { ...(local || {}), tracker: { ...tracker, scale: normalizeTrackerScale(value) } };
}
