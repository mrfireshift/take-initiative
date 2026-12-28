import { phase, spell } from "./cataloguePhases.js";
import { guiding, toll } from "./catalogueBellFacts.js";

// party-special/review-001, review-003 and provini-jb2a R2. Relative to T, at 30 fps.
// The dart is a moving, centred sprite. Its source movie loops but the
// approved pass ends four frames after contact, even on a missed attack.
const cast = { bell: true, attempts: true, attempt: true, visibleOnly: true, variant: "R" };
export const bellScores = [
  spell(guiding, "Dardo Tracciante", 1, [
    phase("mark-dart-A", "t", 0, "flight", { phase: "cast", fade: 3, fadeOut: 4, stop: 18, arrival: 14 }),
    phase("mark-sunburst-R", "t", 12, "hit"),
    phase("mark-beacon-A", "t", 14, "mark", { fade: 4, fadeOut: 6 }),
  ], cast),
  spell(toll, "Rintocco dei Morti", 0, [
    phase("mark-passing-R", "t", 0, "bell"),
    phase("mark-blight-R", "t", 24, "failed"),
  ], cast),
];

const ms = frame => frame * 1000 / 30;
const point = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);

export function bellLayers({ score, effects, mode, targets, source, dpi, facts = {} }) {
  if (mode === "end" || facts.cue || !targets?.length) return [];
  const [first, burst, sign] = score.phases;
  const layers = [];
  for (const { id, center, diameter } of targets) {
    if (!id || !point(center)) continue;
    const outcome = facts.outcomes?.[id];
    const add = (phase, props) => layers.push({
      effectId: phase.id, effect: effects[phase.id], targetId: id, delay: ms(phase.at),
      kind: "circle", layer: "ATTACHMENT", anchor: "target", attachedTo: "target",
      center, radius: (diameter || dpi) / 2, scale: 1, persistent: false, oneShot: true, ...props,
    });
    if (score.id === toll) {
      // The book records a cast, the attack console resolves a WIS save.
      // Neither a save nor a recorded cast alone implies a hit.
      if (!facts.restoring && (facts.recorded || outcome === "failed" || outcome === "passed")) {
        add(first, { quiet: true });
        if (outcome === "failed") add(burst, { struck: [id] });
      }
      continue;
    }
    const hit = outcome === "hit" || outcome === "critical";
    if (!facts.restoring && !hit && outcome !== "miss") continue;
    if (!facts.restoring && point(source)) {
      const dx = center.x - source.x, dy = center.y - source.y;
      const rotation = Math.atan2(dy, dx) * 180 / Math.PI;
      if (Math.hypot(dx, dy) >= 1) add(first, {
        attachedTo: "", center: source, radius: dpi / 2, rotation, quiet: true,
        flight: { from: source, to: center, ms: ms(first.arrival), lift: 0 },
        cut: true, duration: ms(first.stop), fadeOutMs: ms(first.fadeOut),
      });
      if (hit) add(burst, { rotation, struck: [id] });
    }
    const beacon = facts.beacons?.[id];
    if ((hit || facts.restoring) && beacon)
      add(sign, { beacon, persistent: true, oneShot: false, fadeOutMs: ms(sign.fadeOut) });
  }
  return layers;
}
