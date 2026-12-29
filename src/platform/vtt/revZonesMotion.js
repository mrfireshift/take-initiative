// Water 012 R2, F43–57: two cells towards the real centre on a failed
// start-of-turn save. The movement arrows, if used, own actual positions.
export function revZonesMotion({ event, layer, clip, layers, target }) {
  if (clip !== "s-rev-mael-C" || event.spellId !== "xanathar-maelstrom" || event.mode !== "start" ||
      !layer.portraitOnly || layer.persistent || layer.restored || !layer.center || !(layer.radius > 0) ||
      !target?.id || !target.center || target.visible === false || target.id !== layer.targetId ||
      !event.targetIds?.includes(target.id) || !layer.shiftIds?.includes(target.id) ||
      layers.some(l => l.slide?.id === target.id)) return [];
  const x = layer.center.x - target.center.x, y = layer.center.y - target.center.y;
  const length = Math.hypot(x, y);
  if (!Number.isFinite(length) || length < 1) return [];
  const distance = Math.min(1, layer.radius * 4 / length);
  const keys = Array.from({ length: 15 }, (_, frame) => {
    const t = frame / 14, u = distance * t*t*(3-2*t);
    return [frame, x*u, y*u];
  });
  keys.push([15, 0, 0]);
  return [{ id: target.id, keys }];
}
