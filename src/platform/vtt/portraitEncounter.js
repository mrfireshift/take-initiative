// Martial 008-r1, scenes.py:70-74 and stage.py:108-113. A weapon hit
// alone is insufficient. The coordinator marks only the failed Strength
// save for which no token movement was committed or scheduled.
const hit = "v-thunder-thunder-hit-A";
const film = layer => String(layer?.effectId || "").split("--")[0];

export function encounterMotion({ event = {}, layer = {}, clip = film(layer), layers = [layer],
  actors, caster, target, cell } = {}) {
  if (clip !== hit || layer.manualPush !== true || !layer.targetId || layer.restored || layer.slide
    || /(?:^|:)rehydrate:|^personal:/.test(event.eventId || "")) return [];
  const id = layer.targetId;
  if (actors) target = actors.get(id);
  if (!caster?.id || !target || target.id !== id || caster.id === id || (actors && !actors.has(caster.id))
    || caster.visible === false || target.visible === false || layers.some(l => l.slide?.id === id)) return [];
  const first = layers.find(l => film(l) === hit && l.targetId === id && l.manualPush === true);
  if (first && first !== layer) return [];
  const dx = target.center?.x - caster.center?.x;
  const dy = target.center?.y - caster.center?.y;
  const range = Math.hypot(dx, dy), travel = layer.pushPixels ?? 2 * cell;
  if (!(range > 0) || !Number.isFinite(range) || !(travel > 0) || !Number.isFinite(travel)) return [];

  // Film starts at scene F21. Move F27–39 and hold until the film ends.
  // This portrait always goes back to its actual square.
  const x = (dx / range) * travel, y = (dy / range) * travel;
  const keys = [[0, 0, 0]];
  for (let frame = 6; frame <= 18; frame++) {
    const t = (frame - 6) / 12;
    const k = t * t * (3 - 2 * t);
    keys.push([frame, x * k, y * k]);
  }
  keys.push([25, x, y], [26, 0, 0]);
  return [{ id, keys }];
}
