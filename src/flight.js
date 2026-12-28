import { monkPose } from "./monkMotion.js";
import { roguePose } from "./rogueFlight.js";

// The same parametric trajectory drives both local SDK overlays and the studio.
import { wizardPose } from "./wizardMotion.js";
export function flightPose(flight, age) {
  if (flight.monk) return monkPose(flight, age);
  if (flight.kind) return roguePose(flight, age);
  if (flight.wizard) return wizardPose(flight, age);
  const { from, to, ms, lift, drag } = flight;
  const t = Math.max(0, Math.min(1, age / ms));
  if (flight.frost) {
    const s = t*t*(3-2*t);
    return { x:from.x + (to.x-from.x)*s, y:from.y + (to.y-from.y)*s, rotation:0 };
  }
  const progress = drag ? -Math.expm1(-drag * t) / -Math.expm1(-drag) : t;
  const speed = drag ? drag * Math.exp(-drag * t) / -Math.expm1(-drag) : 1;
  const dx = to.x - from.x, dy = to.y - from.y;
  return {
    x: from.x + dx * progress,
    y: from.y + dy * progress - lift * t * (1 - t),
    rotation: Math.atan2(dy * speed - lift * (1 - 2 * t), dx * speed) * 180 / Math.PI,
  };
}

// Even samples, expressed in unrotated item coordinates for the host renderer.
export function flightPath(flight, scale = 1) {
  // The host accepts at most 64 points. Its container is already mirrored on the x axis.
  const count = flight.kind || flight.monk ? Math.min(63, flight.frames) : flight.wizard ? Math.min(63, flight.wizard.frames) : Math.ceil(flight.ms * .06);
  const sign = flight.mirror ? -1 : 1;
  return { travelMs: flight.ms, path: Array.from({ length: count + 1 }, (_, i) => {
    const { x, y, rotation } = flightPose(flight, flight.ms * i / count);
    return { x: sign * (x - flight.from.x) / scale, y: (y - flight.from.y) / scale, rotation: sign * rotation };
  }) };
}

export function missileLayers({ score, effects, source, targets, cell, dpi, facts }) {
  const layers = [];
  if (!source) return layers;
  const [dart, touch, parry] = score.phases;
  const layer = (p, id, fields) => layers.push({ effectId: p.id, effect: effects[p.id], targetId: id,
    persistent: false, layer: "ATTACHMENT", scale: 1, delay: (p.at || 0) * 1000 / 30, ...fields });
  for (const { id, center, diameter } of targets) {
    const packet = facts.darts?.[id];
    if (!center || !packet) continue;
    const dx = center.x - source.x, dy = center.y - source.y;
    const angle = Math.atan2(dy, dx);
    const radius = (diameter || cell) / 2;
    const retreat = packet.shielded ? Math.min(radius * 1.13, Math.hypot(dx, dy) * .75) : 0;
    const end = { x: center.x - retreat * Math.cos(angle), y: center.y - retreat * Math.sin(angle) };
    for (let i = 0; i < packet.count; i++) {
      const s = packet.count === 1 ? 0 : i / (packet.count - 1) - .5;
      const lateral = s * .69 * cell;
      const offset = { x: -lateral * Math.sin(angle), y: lateral * Math.cos(angle) };
      layer(dart, id, { kind: "target", attachedTo: "", source: { x: source.x + offset.x, y: source.y + offset.y },
        destination: { x: end.x + offset.x * .27, y: end.y + offset.y * .27 }, scaleY: cell / dpi });
      if (!packet.shielded) layer(touch, id, { kind: "circle", attachedTo: "target", anchor: "target",
        center, radius, rotation: angle * 180 / Math.PI + 110 * i });
    }
    if (packet.shielded) layer(parry, id, { kind: "circle", anchor: "target", attachedTo: "target",
      center, radius, rotation: angle * 180 / Math.PI + 180 });
  }
  return layers;
}
