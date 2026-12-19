// The same parametric trajectory drives both local SDK overlays and the studio.
export function flightPose({ from, to, ms, lift, drag }, age) {
  const t = Math.max(0, Math.min(1, age / ms));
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
  const count = Math.ceil(flight.ms * .06);
  return { travelMs: flight.ms, path: Array.from({ length: count + 1 }, (_, i) => {
    const { x, y, rotation } = flightPose(flight, flight.ms * i / count);
    return { x: (x - flight.from.x) / scale, y: (y - flight.from.y) / scale, rotation };
  }) };
}

export function projectileLayers({ score, effects, source, targets, cell, diameter, facts }) {
  if (!source) return [];
  const flame = score.id === "produce-flame";
  const first = targets[0];
  const result = facts.outcomes?.[first?.id];
  const palm = { x: .44 * diameter, y: -.27 * diameter };
  const make = (i, center, radius, attrs) => {
    const p = score.phases[i];
    return { kind: "circle", layer: "ATTACHMENT", effectId: p.id, effect: effects[p.id], center,
      radius, scale: 1, attachedTo: "", anchor: "area", delay: 0, persistent: false, ...attrs };
  };
  if (flame && !result) {
    return [make(0, source, diameter / 2, { attachedTo: "caster", anchor: "caster", persistent: true,
      shift: palm, fadeOutMs: 500 / 3 })];
  }
  if (!first?.center) return [];
  const from = flame ? { x: source.x + palm.x, y: source.y + palm.y } : source;
  const to = { ...first.center };
  const hit = result === "hit" || result === "critical";
  if (result === "miss") {
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    to.x -= .86 * cell * Math.sin(angle);
    to.y += .86 * cell * Math.cos(angle);
  }
  const metres = Math.hypot(to.x - from.x, to.y - from.y) / cell * 1.5;
  // A hand throw starts at 16 m/s. Integrate linear drag and project the
  // vertical component of the ballistic arc onto the top-down camera.
  const drag = .36;
  const seconds = flame ? -Math.log1p(-drag * Math.min(metres, 10.5) / 16) / drag : .3;
  const ms = seconds * 1000;
  const flight = { from, to, ms, drag: flame ? drag * seconds : 0,
    lift: flame ? .5 * 9.81 * seconds ** 2 * cell / 1.5 * .64 : 0 };
  const layers = [make(flame ? 1 : 0, from, cell * (flame ? .82 : 1) / 2, {
    // A moving core must not inherit a static area mask at the launch point.
    anchor: "projectile", rotation: flightPose(flight, 0).rotation, flight, duration: ms + 400 / 3, fadeOutMs: 400 / 3,
    targetId: first.id,
  })];
  if (hit) layers.push(make(flame ? 2 : 1, to, cell * (flame ? .75 : 1) / 2,
    { targetId: first.id, delay: ms, anchor: "target", attachedTo: "target", rotation: flightPose(flight, ms).rotation }));
  return layers;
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
