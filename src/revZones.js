import { phase, spell } from "./cataloguePhases.js";

import { zones } from "./revZonesData.js";
const { dawn, winds, hunger, vortex, gas, madness } = zones;
const zone = (id, name, level, phases) => spell(id, name, level, phases, {
  rev: "Zones", pointOnly: true, concentration: true,
});
const field = (name, at, fade, fadeOut, rule = "area") =>
  phase("rev-" + name, "zone", at, rule, { fade, fadeOut });
const contact = (name, cue) => phase("rev-" + name, "t", 0, cue, { cue });

// The start of a turn is a distinct event, never an offset on the cast clock.
// Offsets are relative to T in the approved editions, 30 fps.
export const revZonesScores = [
  zone(dawn, "Alba", 5, [
    field("daybreak-B", 3, 10, 0),
    phase("rev-sunfall-B", "zone", 3, "flash", { opacity: .77 }),
  ]),
  zone(winds, "Controllare Venti", 5, [
    field("drift-A", 0, 9, 10, "gusts"),
    field("sink-A", 1, 9, 10, "downdraft"),
    field("rise-A", 1, 9, 10, "updraft"),
  ]),
  zone(hunger, "Fame di Hadar", 3, [
    field("gulf-A", 0, 19, 0),
    contact("rime-A", "cold"),
    contact("etch-A", "acid"),
  ]),
  zone(vortex, "Maelstrom", 5, [
    field("mael-C", 1, 12, 10),
    // A clock for the target portrait on the VTT. Do not play a second vortex.
    phase("rev-mael-C", "zone", 0, "pull", { cue: "pull", phase: "impact", portraitOnly: true }),
  ]),
  zone(gas, "Nube maleodorante", 3, [field("foul-A", 0, 18, 21)]),
  zone(madness, "Oscurità della Follia", 8, [
    field("delirium-A", 0, 26, 20),
    contact("clamour-A", "scream"),
  ]),
];
export const revZonesSample = () => ({ active: true });
const ms = f => f * 1000 / 30;
const point = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);

export function revZonesLayers({ score, effects, mode, casterId, targets = [], placement, dpi, gridScale,
  zoneId, choice = "", facts = {} }) {
  if (!zoneId || !casterId || mode === "end" || !(dpi > 0) || !point(placement)) return [];
  const scale = Number(gridScale?.multiplier);
  const cell = scale > 0 ? dpi * (/^m/i.test(gridScale.unit) ? 1.5 : 5) / scale : dpi;
  const layers = [];
  for (const p of score.phases) {
    const persistent = p.phase === "loop";
    if (facts.restoring && !persistent) continue;
    if ((facts.cue || "") !== (p.cue || "")) continue;
    if (score.id === winds && p.rule !== (choice || "gusts")) continue;

    const base = {
      effectId: p.id, effect: effects[p.id], delay: facts.restoring ? 0 : ms(p.at),
      kind: "circle", radius: cell / 2, scale: 1, persistent,
      ...(persistent ? {} : { oneShot: true }),
      ...(p.fadeOut ? { fadeOutMs: ms(p.fadeOut) } : {}),
    };
    if (!p.cue) {
      // Only the loop moves with the root. Dawn's first flash stays at the cast location.
      layers.push({ ...base, layer: "DRAWING", anchor: "area", center: placement,
        attachedTo: persistent ? "zone" : "", ...(p.opacity ? { opacity: p.opacity } : {}) });
      continue;
    }
    for (const t of targets) {
      if (!t?.id || !point(t.center)) continue;
      const outcome = facts.outcomes?.[t.id];
      if (p.rule === "pull") {
        if (outcome === "failed") layers.push({ ...base, anchor: "area", attachedTo: "",
          center: placement, targetId: t.id, shiftIds: [t.id], quiet: true, portraitOnly: true, portraitFrames: 16 });
      } else if (facts.damaged?.includes(t.id) && (
        (p.rule === "cold" && outcome === "confirmed") ||
        (p.rule === "acid" && outcome === "failed") ||
        (p.rule === "scream" && ["failed", "passed"].includes(outcome))
      )) {
        layers.push({ ...base, layer: "ATTACHMENT", anchor: "target", attachedTo: "target",
          targetId: t.id, center: t.center, struck: [t.id], opacity: outcome === "passed" ? .67 : 1 });
      }
    }
  }
  return layers;
}
