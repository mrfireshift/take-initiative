// The two approved character paths in the elemental and fire films.
// Only the local picture moves. Keys are measured from the first decoded
// frame of the clip, in 30 fps units even for the 60 fps electrical master.
const wave = "e-thunderwave-0";
const lash = "e-tasha-lenza-elettrizzante-0";

function path(id, dx, dy, start, end, last, rate) {
  const keys = [[0, 0, 0]];
  for (let frame = start; frame <= end; frame++) {
    const t = (frame - start) / (end - start);
    const k = t * t * (3 - 2 * t);
    keys.push([frame / rate, dx * k, dy * k]);
  }
  keys.push([(last - 1) / rate, dx, dy], [last / rate, 0, 0]);
  return { id, keys };
}

const unchanged = (actor, point) => actor?.center && (!point ||
  Math.hypot(actor.center.x - point.x, actor.center.y - point.y) < 1);

export function elementsMotion({ event, layer, clip, layers = [], caster, targets = [], cell }) {
  if ((clip !== wave && clip !== lash) || !Array.isArray(layer?.shiftIds)
      || layer.slide || layer.restored || layer.persistent || event?.mode === "end"
      || /(?:^|:)rehydrate:|^personal:/.test(event?.eventId || "")) return [];
  const subjects = new Map(targets.filter(a => a?.id && a.visible !== false && a.id !== event?.casterId
    && a.id !== caster?.id && layer.shiftIds.includes(a.id)
    && !layers.some(l => l.slide?.id === a.id)).map(a => [a.id, a]));
  if (!subjects.size) return [];

  if (clip === wave) {
    // party-special/review-001, wave-R, shock P10. Both paths move along
    // the same cube axis F21–34. Its radius is half a five-foot unit.
    const span = (layer.radius ?? cell / 2) * 4;
    const turn = (layer.rotation || 0) * Math.PI / 180;
    if (!Number.isFinite(span) || span <= 0 || !Number.isFinite(turn)) return [];
    const dx = Math.round(Math.cos(turn)) * span, dy = Math.round(Math.sin(turn)) * span;
    return Array.from(subjects.keys(), id => path(id, dx, dy, 11, 24, 41, 1));
  }

  // electrical-family/001, lure, lash P16. The pull runs F37–54 at
  // 60 fps. Do not pull again if the table has moved either character.
  const subject = subjects.get(layer.targetId);
  if (!subject || !caster?.id || caster.visible === false ||
      !unchanged(caster, layer.source) || !unchanged(subject, layer.destination)) return [];
  const unit = cell * (layer.scaleY ?? 1);
  const dx = caster.center.x - subject.center.x, dy = caster.center.y - subject.center.y;
  const distance = Math.hypot(dx, dy);
  const contact = ((caster.diameter || unit) + (subject.diameter || unit)) / 2;
  const pull = Math.min(2 * unit, distance - contact);
  if (!Number.isFinite(distance) || !Number.isFinite(pull) || distance < 1 || pull <= 0) return [];
  return [path(subject.id, dx / distance * pull, dy / distance * pull, 21, 38, 55, 2)];
}
