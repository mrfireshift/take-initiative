import { phase, spell } from "./cataloguePhases.js";
import { destructiveWave, enervation, wilting } from "./revHitsRules.js";

// Acid 006 C, Thunder 009 R1 A, Party Special R1 and Nature 007 A.
// In these scenes the actors stay still. The timing belongs to the layers,
// including the advancing front of Destructive Wave, never to the HP writes.
const score = (id, name, level, phases, extra) =>
  spell(id, name, level, phases, { rev: "Hits", attempts: true, ...extra });
const tether = phase("rev-leech-A", "link", 10, "tether", { fade: 3, fadeOut: 6 });
export const revHitsScores = [
  score("circle-of-death", "Cerchio di morte", 6, [
    phase("rev-circle-C", "field", 0, "field", { ground: true }),
  ], { pointOnly: true }),
  score(wilting, "Orrido Avvizzimento di Abi-Dalzim", 8, [
    phase("rev-wilt-C", "field", 0, "field", { ground: true }),
    phase("rev-waterloss-C", "t", 0, "dry"),
  ], { pointOnly: true, occupants: true }),
  score(destructiveWave, "Onda Distruttiva", 5, [
    phase("rev-heave-A", "c", 5, "ground", { ground: true }),
    phase("rev-quake-A", "c", 5, "ground", { ground: true }),
    phase("rev-dawn-A", "t", 5, "radiant"),
    phase("rev-dusk-A", "t", 5, "necrotic"),
  ], { excludeSelf: true }),
  score("counterspell", "Controincantesimo", 3, [
    phase("rev-001_deny_A", "c", 0, "gesture"),
    phase("rev-unweave", "t", 7, "unravel"),
  ], { variant: "R", excludeSelf: true }),
  score(enervation, "Debilitazione", 5, [
    phase("rev-probe-A", "ray", 0, "probe"),
    { ...tether, distance: 6 * tether.dpi },
    phase("rev-draw-A", "ray", 10, "drain"),
    phase("rev-mend-A", "c", 29, "restore"),
  ], { confirmSpell: true, concentration: true, excludeSelf: true }),
];

export function revHitsSample(id, target, caster = "caster") {
  if (id === "counterspell") return { counterTarget: target, countered: true };
  if (id === enervation) return { applied: [target], damaged: [target], healed: [caster] };
  return {};
}

const point = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);
const ms = f => f * 1000 / 30;
const bearing = (a, b) => Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
const rolled = outcome => outcome === "passed" || outcome === "failed";

export function revHitsLayers({ score, effects, mode, source, diameter, casterId, targets, dpi,
  gridScale, preview, placement, choice, facts }) {
  if (mode === "end") return [];
  const grid = Number(gridScale?.multiplier);
  const cell = grid > 0 ? dpi * (/^m/i.test(gridScale.unit) ? 1.5 : 5) / grid : dpi;
  const layers = [];
  function common(p, frames = p.at) {
    return { effectId: p.id, effect: effects[p.id], delay: ms(frames), persistent: p.phase === "loop",
      scale: 1, layer: p.ground ? "DRAWING" : "ATTACHMENT" };
  }
  function circle(p, center, size, anchor, extra) {
    if (!point(center)) return;
    layers.push({ ...common(p), kind: "circle", center, radius: size / 2, anchor,
      attachedTo: anchor === "area" ? "" : anchor, ...extra });
  }
  const list = targets.filter(t => t.id && point(t.center));
  if (score.id === enervation) {
    const [probe, link, draw, mend] = score.phases;
    const repeat = facts.cue === "drain";
    if (!point(source)) return [];
    let restored = false;
    for (const t of list) {
      if (t.id === casterId || Math.hypot(source.x - t.center.x, source.y - t.center.y) < 1) continue;
      const outcome = facts.outcomes?.[t.id];
      const ray = (p, frames, extra) => layers.push({ ...common(p, frames), kind: "target", source,
        destination: t.center, targetId: t.id, attachedTo: "", scaleY: cell / dpi, ...extra });
      if (!repeat && !facts.restoring && rolled(outcome)) ray(probe);
      if (!repeat && facts.applied?.includes(t.id) && (facts.restoring || outcome === "failed"))
        ray(link, facts.restoring ? 0 : link.at, { tether: true, forward: true, fadeOutMs: ms(link.fadeOut) });
      if (facts.restoring || !(repeat || rolled(outcome)) || !facts.damaged?.includes(t.id)) continue;
      // The red return runs backwards inside the authored film, along the
      // same caster-to-target axis. A later action starts on that return.
      ray(draw, repeat ? 0 : draw.at);
      restored = true;
    }
    if (restored && facts.healed?.includes(casterId))
      circle(mend, source, diameter || cell, "caster", { delay: ms(mend.at - (repeat ? draw.at : 0)) });
    return layers;
  }
  if (facts.restoring || facts.cue) return [];
  if (score.id === "counterspell") {
    const target = list.find(t => t.id === facts.counterTarget);
    if (!target || !point(source) || target.id === casterId) return [];
    circle(score.phases[0], source, diameter || cell, "caster", { rotation: bearing(source, target.center) });
    if (facts.countered === true)
      circle(score.phases[1], target.center, target.diameter || cell, "target", { targetId: target.id });
    return layers;
  }
  if (score.id === destructiveWave) {
    if (!point(source)) return [];
    const [debris, pressure, dawn, dusk] = score.phases;
    circle(debris, source, cell, "area");
    circle(pressure, source, cell, "area");
    const flash = choice === "necrotic" ? dusk : dawn;
    for (const [i, t] of list.filter(t => t.id !== casterId && rolled(facts.outcomes?.[t.id])).entries()) {
      const cells = Math.hypot(t.center.x - source.x, t.center.y - source.y) / cell;
      circle(flash, t.center, 1.19 * (t.diameter || cell), "target", {
        targetId: t.id, delay: ms(flash.at + Math.min(9, Math.round(1.4 * cells))),
        rotation: [24, -14, 57][i % 3], opacity: .87,
      });
    }
    return layers;
  }
  if (!point(preview?.start) || !point(placement)) return [];
  circle(score.phases[0], placement, cell, "area");
  if (score.id === wilting) {
    const eligible = list.filter(t => rolled(facts.outcomes?.[t.id]));
    for (const [i, t] of eligible.entries())
      circle(score.phases[1], t.center, t.diameter || cell, "target",
        { targetId: t.id, rotation: [3, -13, 16][i % 3] });
  }
  return layers;
}
