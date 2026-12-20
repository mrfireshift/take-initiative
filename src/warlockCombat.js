import { ID } from "./constants.js";
import { planClassFeatureDeactivation } from "./classFeatureCore.js";

export const REPELLING = "warlock-suppliche-occulte-deflagrazione-respingente";
export const SHADOWS = "warlock-suppliche-occulte-tutt-uno-con-le-ombre";
export const GAZE = "warlock-suppliche-occulte-sguardo-delle-due-menti";

// Use the original ray's target. The GM chooses a clear path, including any shorter distance.
export function repellingMove({ source, target, meters, dpi, scale, activations }) {
  if (!meters || !activations?.some(a => a.featureId === REPELLING && a.effect?.applied)) return null;
  return pushAway({ source, target, meters, dpi, scale });
}

export function pushAway({ source, target, meters, dpi, scale }, maximum = 3) {
  if (!Number.isFinite(meters) || meters < 0 || meters > maximum) throw new Error("Spinta massima di " + maximum + " m.");
  const x = target.position?.x, y = target.position?.y;
  const dx = x - source.position?.x, dy = y - source.position?.y;
  const length = Math.hypot(dx, dy);
  const unit = String(scale?.parsed?.unit || "").toLowerCase();
  const factor = /^(ft|feet|foot|piedi|piede)\.?$/u.test(unit) ? .3 : /^(m|metri|meters?)\.?$/u.test(unit) ? 1 : 0;
  const grid = Number(scale?.parsed?.multiplier) * factor;
  if (!(grid > 0) || !(dpi > 0) || !(length > 0) || !Number.isFinite(length)) {
    throw new Error("Griglia o direzione non misurabile. Scegli la spinta manuale.");
  }
  const pixels = meters * dpi / grid;
  return { type:"token:teleport", targetId:target.id, skipAnimation:true,
    position:{ x:x + pixels * dx / length, y:y + pixels * dy / length } };
}

export function renewalState(state, featureId, instanceId) {
  if (!instanceId) return state;
  if (featureId !== GAZE || !state?.instances?.some(i => i.featureId === GAZE && i.instanceId === instanceId)) {
    throw new Error("Sguardo già terminato. Riapri la scheda.");
  }
  return planClassFeatureDeactivation(state, instanceId).state;
}

export function shadowEnds(item) {
  const conditions = item?.metadata?.[ID + "/meta"]?.conditions;
  const rows = Array.isArray(conditions) ? conditions : conditions?.instances || [];
  const removals = rows.filter(p => p?.id && p.effectId === SHADOWS && p.sourceId === item.id && p.active !== false)
    .map(p => ({itemId:item.id,instanceId:p.id}));
  return removals.length ? [{type:"condition:remove-instances",removals}] : [];
}
