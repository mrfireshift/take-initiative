import { phase, spell } from "./cataloguePhases.js";

export const GATE = "phb2014-portale-arcano";
export const GLOBE = "globe-of-invulnerability";
export const SPHERE = "resilient-sphere";
export const WALL = "wall-of-force";

const barrier = (id, name, level, phases, extra) =>
  spell(id, name, level, phases, { barrier: true, concentration: true, ...extra });

export const barrierScores = [
  barrier(GATE, "Portale Arcano", 6, [
    phase("spatial-threshold-C", "zone", 0, "ring", { fade: 14, fadeOut: 12 }),
    phase("spatial-transit-C", "zone", 0, "transit", { cue: "transit" }),
  ], { pointOnly: true }),
  barrier(GLOBE, "Globo di Invulnerabilità", 6, [
    phase("protection-globe-A", "zone", 1, "globe", { ground: true, fade: 14 }),
    phase("protection-refraction-A", "zone", 0, "excluded", { cue: "excluded" }),
  ], { pointOnly: true }),
  barrier(SPHERE, "Sfera elastica", 4, [
    phase("force-wrap-A", "t", 0, "confined"),
    phase("force-orb-A", "t", 4, "confined", { fade: 12, fadeOut: 16 }),
    phase("force-thread-A", "ray", 0, "barrier", { cue: "barrier", inset: .372 }),
    phase("force-fracture-A", "t", 7, "fracture", { cue: "barrier" }),
  ], { confirmSpell: true }),
];

const valid = point => Number.isFinite(point?.x) && Number.isFinite(point?.y);
const ms = f => f * 1000 / 30;
const distance = (a,b) => Math.hypot(a.x - b.x, a.y - b.y);
const bearing = (a,b) => Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
const along = (a,b,t) => ({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });

// The local normal of refraction and fracture points to -X. Only a source
// outside the shell can illuminate a point on the edge facing that source.
function rim(center, from, radius) {
  if (!valid(center) || !valid(from) || !(radius > 0)) return null;
  const length = distance(center, from);
  return length > radius ? along(center, from, radius / length) : null;
}

function wallContact(preview, from, cell) {
  if (!valid(from) || !valid(preview?.start)) return null;
  const { start, end, type } = preview;
  if (type === "circle") return rim(start, from, preview.radius || 2 * cell);
  if (type !== "line" || !valid(end)) return null;
  const dx = end.x - start.x, dy = end.y - start.y;
  if (dx * dx + dy * dy < 1) return null;
  const t = ((from.x - start.x) * dx + (from.y - start.y) * dy) / (dx * dx + dy * dy);
  return along(start, end, Math.min(1, Math.max(0, t)));
}

export function barrierLayers({ score, effects, mode, source, diameter, targets = [], dpi,
  gridScale, preview, facts = {}, zoneId }) {
  const scale = Number(gridScale?.multiplier);
  const cell = scale > 0 ? dpi * (/^m/i.test(gridScale.unit) ? 1.5 : 5) / scale : dpi;
  if (!(cell > 0) || !Number.isFinite(cell)) return [];
  const layers = [];
  const breaking = facts.cue === "barrier" && facts.destroyedBarrier === true;
  if (breaking !== (mode === "end") || (facts.cue && facts.restoring)) return [];
  for (const p of score.phases) {
    if ((p.cue || "") !== (facts.cue || "")) continue;
    const persistent = p.phase === "loop";
    if (facts.restoring && !persistent) continue;
    const base = {
      effectId: p.id, effect: effects[p.id], delay: facts.restoring ? 0 : ms(p.at), persistent,
      layer: p.ground ? "DRAWING" : "ATTACHMENT", scale: 1, quiet: true,
      ...(p.fadeOut ? { fadeOutMs: ms(p.fadeOut) } : {}),
      ...(p.cue ? { oneShot: true } : {}),
    };
    const circle = (center, size, fields) => {
      if (valid(center) && size > 0) layers.push({ ...base, kind: "circle",
        center, radius: size / 2, anchor: "area", attachedTo: "", ...fields });
    };
    const beam = (contact, targetId = "") => {
      if (!valid(contact) || !valid(source)) return;
      const length = distance(source, contact);
      if (length < 1) return;
      const start = along(source, contact, Math.min(.49, (p.inset || .394) * (diameter || cell) / length));
      layers.push({ ...base, kind: "target", source: start, destination: contact, targetId,
        attachedTo: "", scaleY: cell / dpi, barrierBreak: true });
    };
    if (p.rule === "ring" || p.rule === "globe") {
      // The confirmed zone survives movement of the caster, including on reload.
      if (!zoneId || preview?.type !== "circle" || !valid(preview.start)) continue;
      const far = facts.ring?.far === true;
      const rotation = Number.isFinite(facts.ring?.rotation) ? facts.ring.rotation : far ? 180 : 0;
      circle(preview.start, cell, { attachedTo: "zone", targetId: zoneId,
        ...(p.rule === "ring" ? { rotation, gate: { far, rotation, instanceId: facts.ring?.instanceId },
          ...(far ? { offsetMs: ms(39) } : {}) } : {}) });
    } else if (p.rule === "transit") {
      // The GM's travel action and its committed teleport supply both anchors.
      const { entry, exit, id, origin, destination } = facts.transit || {};
      if (!id || !targets.some(t => t.id === id) || !valid(origin) || !valid(destination)
        || !valid(entry?.center) || !valid(exit?.center) || !Number.isFinite(entry.rotation)
        || !Number.isFinite(exit.rotation) || distance(entry.center, exit.center) < 1) continue;
      circle(entry.center, cell, { rotation: entry.rotation, targetId: id,
        passage: { origin, destination }, gateSide: "in" });
      circle(exit.center, cell, { rotation: exit.rotation, targetId: id, delay: ms(2), gateSide: "out" });
    } else if (p.rule === "excluded") {
      if (!zoneId || facts.excluded !== true || preview?.type !== "circle") continue;
      const impact = rim(preview.start, source, 2 * cell);
      if (impact) circle(impact, cell, { rotation: bearing(source, preview.start), targetId: zoneId });
    } else if (p.rule === "confined") {
      for (const token of targets) {
        if (!token.id || !facts.applied?.includes(token.id)
          || ["passed", "immune", "miss"].includes(facts.outcomes?.[token.id])) continue;
        circle(token.center, token.diameter || dpi, { anchor: "target", attachedTo: "target", targetId: token.id });
      }
    } else if (breaking && score.id === WALL && p.rule === "barrier") {
      beam(wallContact(preview, source, cell));
    } else if (breaking && score.id === SPHERE && targets.length === 1) {
      const [token] = targets;
      if (!token.id || facts.shell !== token.id) continue;
      const size = token.diameter || dpi;
      const contact = rim(token.center, source, .6 * size);
      if (!contact) continue;
      if (p.rule === "barrier") beam(contact, token.id);
      if (p.rule === "fracture") circle(token.center, size, {
        rotation: bearing(source, token.center), targetId: token.id,
      });
    }
  }
  return layers;
}
