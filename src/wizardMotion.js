// The same paths feed Owlbear local items and the VTT animation clock.
// Coordinates are in scene pixels, ages in milliseconds.
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const clamp = t => Math.max(0, Math.min(1, t));
const degrees = (x, y) => Math.atan2(y, x) * 180 / Math.PI;
const shift = (p, angle, d) => ({ x: p.x + d * Math.cos(angle), y: p.y + d * Math.sin(angle) });

export function wizardPose({ from, to, wizard, ms }, age) {
  const t = clamp(age / ms), f = t * wizard.frames;
  const dx = to.x - from.x, dy = to.y - from.y;
  if (wizard.kind === "shroud") {
    const { bx, by, recoil } = wizard;
    const p = clamp((f - 3) / 10) ** 2.15, curve = 4 * p * (1 - p);
    const back = smooth(clamp(f / 3));
    return {
      x: from.x + (dx + recoil.x) * p - recoil.x * back + curve * bx,
      y: from.y + (dy + recoil.y) * p - recoil.y * back + curve * by,
      rotation: degrees(dx + recoil.x + 4 * (1 - 2 * p) * bx, dy + recoil.y + 4 * (1 - 2 * p) * by),
    };
  }
  const portrait = wizard.kind === "double";
  const progress = portrait ? smooth(clamp((f - 7) / 14)) : .65 * t + .35 * smooth(t);
  return { x: lerp(from.x, to.x, progress), y: lerp(from.y, to.y, progress), rotation: portrait ? 0 : degrees(dx, dy) };
}

// Single-use square clips. Their centers move; a stretched beam would distort the particles.
export function wizardLayers(p, common, { source, targets, diameter, dpi, preview, facts }) {
  if (!source) return [];
  const first = targets[0], kind = p.wizard;
  const layer = (center, size, more = {}) => ({ ...common, kind: "circle", center, radius: size / 2,
    anchor: "area", attachedTo: "", ...more });
  const fly = (from, to, frames, path = {}, more = {}) => layer(from, dpi, { ...more,
    flight: { from, to, ms: frames * 1000 / 30, wizard: { kind, frames, ...path } } });
  if (kind === "absorb") {
    const striker = targets.find(t => t.id !== facts.fallen)?.center;
    return [layer(source, diameter, { anchor: "caster", attachedTo: "caster",
      rotation: striker ? degrees(source.x - striker.x, source.y - striker.y) : 0 })];
  }
  if (kind === "outside") {
    if (!first?.center) return [];
    return [layer(first.center, first.diameter || dpi, { targetId: first.id, anchor: "target", attachedTo: "target",
      rotation: degrees(source.x - first.center.x, source.y - first.center.y) })];
  }
  if (kind === "opening" || kind === "deflect") {
    const foe = targets.find(t => t.id !== facts.fallen);
    if (kind === "opening" && facts.element !== "full" || facts.element === "save") return [];
    return [layer(source, diameter, { anchor: "caster", attachedTo: "caster",
      rotation: foe?.center ? degrees(foe.center.x - source.x, foe.center.y - source.y) : 0 })];
  }
  if (kind === "depart" || kind === "arrive") {
    const dest = preview?.destination || first?.center;
    if (!dest) return [];
    const pair = (a, b, size) => {
      const mirror = b.x < a.x, sign = mirror ? -1 : 1;
      return layer(kind === "depart" ? a : b, size, { mirror, rotation: degrees(sign * (b.x - a.x), sign * (b.y - a.y)) });
    };
    return [pair(source, dest, diameter), ...(facts.element === "swap" && first ? [pair(dest, source, first.diameter || dpi)] : [])];
  }
  if (kind === "double" || kind === "dissolve") {
    const end = { x: source.x + diameter * 104 / 128, y: source.y };
    return [kind === "double" ? { ...fly(source, end, 35), radius: diameter / 2, wizardPortrait: true } : layer(end, diameter)];
  }
  if (kind === "shroud") return targets.slice(0, 3).flatMap((t, i) => {
    if (!t.center) return [];
    const side = i - (targets.length - 1) / 2;
    const angle = Math.atan2(t.center.y - source.y, t.center.x - source.x);
    const distance = Math.hypot(t.center.x - source.x, t.center.y - source.y);
    const near = Math.min(1, distance / (diameter + (t.diameter || dpi)));
    const heading = Math.atan2(targets.reduce((sum, t) => sum + t.center.y - source.y, 0),
      targets.reduce((sum, t) => sum + t.center.x - source.x, 0));
    const start = shift(source, heading + .72 * side - .12, near * diameter * 81 / 128);
    const recoil = shift({ x: 0, y: 0 }, angle, near * diameter * 7 / 128);
    const from = { x: start.x + recoil.x, y: start.y + recoil.y };
    const to = shift(t.center, angle, -near * (t.diameter || dpi) * 61 / 128);
    const bend = near * dpi * (side ? side * 38 : 9) / 128;
    return [fly(from, to, 13, { bx: -Math.sin(angle) * bend, by: Math.cos(angle) * bend, recoil },
      { delay: common.delay + 2 * i * 1000 / 30, targetId: t.id })];
  });
  const a = kind === "page" ? preview?.destination : kind === "gaze" ? targets.find(t => t.id === facts.from)?.center : first?.center;
  const b = kind === "gaze" ? targets.find(t => t.id !== facts.from)?.center : source;
  if (!a || !b) return [];
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const reach = Math.min(dpi, .72 * Math.hypot(b.x - a.x, b.y - a.y));
  return [fly(shift(a, angle, reach * 66 / 128), shift(b, angle, -reach * 62 / 128), p.frames - 1)];
}
