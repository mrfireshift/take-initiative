// Development entry. The preview has no SDK, scene access, or turn state.
import { buildMatchedVisualEvent, matchedVisualLayerPlan } from "./embersMatchedVisualCore.js";
import { spellDirections, directionFor } from "./spellDirection.js";

export const catalog = spellDirections.map(s => ({
  id: s.id, name: s.name, level: s.level, concentration: !!s.concentration,
  variant: s.phases[0].clip.split("-").pop(),
  selfOnly: !!s.selfOnly, excludeSelf: !!s.excludeSelf,
  persistent: s.phases.some(p => p.phase === "loop"),
}));

export function limit(id, slot) {
  const score = directionFor(id);
  if (!score) return 0;
  const level = Number.isInteger(slot) ? Math.min(9, Math.max(score.level, slot)) : score.level;
  return score.count + (level - score.level) * (score.perSlot || 0);
}

export function preview({ id, slot, actors, selected, dpi, mode = "start" }) {
  if (!actors.length || !directionFor(id)) return [];
  const event = buildMatchedVisualEvent({
    spellId: id, sceneDpi: dpi, casterId: actors[0].id, caster: actors[0],
    targetIds: [...new Set(selected)].slice(0, limit(id, slot)),
    targets: actors.filter(a => selected.includes(a.id)), mode, lifecycleId: "studio",
  });
  return (event?.layers || []).map(layer => {
    const plan = matchedVisualLayerPlan(layer, dpi);
    const scale = plan.scale * dpi / layer.effect.dpi;
    return {
      id: layer.effectId, target: layer.targetId || actors[0].id, phase: layer.effect.phase,
      url: plan.url, start: layer.delay, duration: plan.duration, loop: layer.persistent,
      fade: layer.effect.fadeInMs, accent: layer.effect.accentMs ?? null,
      x: plan.position.x, y: plan.position.y, width: plan.width * scale, height: plan.height * scale,
      offsetX: plan.offset.x * plan.height * scale, offsetY: plan.offset.y * plan.height * scale,
      rotation: plan.rotation,
    };
  });
}
