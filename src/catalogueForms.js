import { phase, spell } from "./cataloguePhases.js";

// 020 and the six revised scores of 021. Each new decision has its own T.
// The films stop at their last frame. Only a removal can play a return.
const form = (id, name, level, phases, extra) =>
  spell(id, name, level, phases, { form: true, concentration: true, ...extra });
const entrance = (clip, options) => phase(clip, "t", 2, "form", { opacity: .858, ...options });
const release = (clip, anchor = "t", options) => phase(clip, anchor, 0, "return", { phase: "end", ...options });
const self = { selfOnly: true, endsUnder: true };
const wings = (clip, choice) => phase(clip, "c", 10, "form", { choice, below: true, fade: 14, fadeOut: 14 });

export const formScores = [
  form("tasha-abito-ultraterreno-di-tasha", "Abito Ultraterreno di Tasha", 6, [
    phase("metamorphosis-vest-B", "c", 1, "form", { choice: "upper-planes", opacity: .858 }),
    phase("metamorphosis-ash-B", "c", 1, "form", { choice: "lower-planes", opacity: .858 }),
    wings("metamorphosis-upper-B", "upper-planes"),
    wings("metamorphosis-lower-B", "lower-planes"),
    release("illusion-silver-B", "c", { scale: 1.04 }),
  ], self),
  form("animal-shapes", "Forme animali", 8, [
    entrance("metamorphosis-pack-B", { opacity: .8 }),
    phase("metamorphosis-pack-B", "t", 0, "form", { cue: "change", opacity: .8 }),
    release("metamorphosis-release-B"),
  ], { count: 3, excludeSelf: true }),
  form("enlarge-reduce", "Ingrandire/ridurre", 2, [
    entrance("illusion-rise-A", { choice: "enlarge" }),
    entrance("illusion-fall-A", { choice: "reduce" }),
    release("illusion-fall-A", "t", { choice: "enlarge", opacity: .858 }),
    release("illusion-rise-A", "t", { choice: "reduce", opacity: .858 }),
  ]),
  form("giant-insect", "Insetto gigante", 4, [
    entrance("metamorphosis-shell-B", { choice: "wingless" }),
    entrance("metamorphosis-moult-B", { choice: "winged" }),
    release("illusion-silver-B"),
  ], { count: 10, excludeSelf: true }),
  form("polymorph", "Metamorfosi", 4, [
    entrance("illusion-silk-A"),
    release("metamorphosis-release-B"),
  ]),
  form("xanathar-metamorfosi-di-massa", "Metamorfosi di Massa", 9, [
    entrance("metamorphosis-swarm-A", { opacity: .8 }),
    release("metamorphosis-release-B"),
  ], { count: 10 }),
  form("true-polymorph", "Metamorfosi pura", 9, [
    entrance("metamorphosis-essence-B", { choice: "creature" }),
    entrance("metamorphosis-inlay-B", { choice: "object" }),
    release("metamorphosis-release-B"),
  ]),
  form("shapechange", "Trasformazione", 9, [
    phase("metamorphosis-jade-A", "c", 2, "form", { opacity: .858 }),
    phase("metamorphosis-turn-A", "c", 0, "form", { cue: "change", opacity: .858 }),
    release("metamorphosis-release-A", "c"),
  ], { selfOnly: true }),
  form("xanathar-trasformazione-di-tenser", "Trasformazione di Tenser", 6, [
    phase("illusion-temper-B", "c", 1, "form", { opacity: .858 }),
    phase("illusion-mettle-B", "c", 23, "form", { fade: 13, fadeOut: 11 }),
    phase("illusion-strike-B", "t", 0, "hit", { cue: "hit", when: "hit" }),
    release("illusion-silver-B", "c"),
  ], self),
];

const crowd = [72, -35, 156, -108, 20, 105, 4, 142, -54, 34];
const ms = frames => frames * 1000 / 30;

// Independent recipients use the same entrance marker. The angles and flips
// are those of the approved pack, mass, mass_ten and insect_wasps scenes.
function orientation(phase, index, count) {
  if (count < 2) return {};
  switch (phase.clip) {
    case "s-metamorphosis-pack-B":
      return { rotation: (index % 3 - 1) * (phase.cue ? 11 : 12) };
    case "s-metamorphosis-moult-B":
      return { rotation: -19 + 16 * (index % 3) };
    case "s-metamorphosis-swarm-A":
      return count > 3
        ? { rotation: crowd[index % 10], mirror: !!(index % 2) }
        : { rotation: -12 + 13 * (index % 3) };
    default: return {};
  }
}

export function formLayers({ score, effects, mode, source, diameter, casterId, targets, dpi, choice, facts = {} }) {
  const restoring = facts.restoring === true;
  const caster = { id: casterId, center: source, diameter };
  const rows = new Map((facts.forms || []).map(row => [row.id, row]));
  const layers = [];
  for (const p of score.phases) {
    const persistent = p.phase === "loop";
    if ((mode === "end") !== (p.phase === "end") || (p.cue || "") !== (facts.cue || "")) continue;
    if (restoring && (!persistent || !facts.active || !facts.applied?.includes(casterId))) continue;
    const onCaster = p.anchor === "c";
    const anchor = onCaster ? "caster" : "target";
    for (const token of onCaster ? [caster] : targets) {
      const { id, center } = token;
      if (!id || !Number.isFinite(center?.x) || !Number.isFinite(center?.y) || (score.excludeSelf && id === casterId)) continue;
      const row = rows.get(id);
      if (p.rule === "hit") {
        if (!facts.weaponHit || !["hit", "critical"].includes(facts.outcomes?.[id])) continue;
      } else if (!restoring && !row) continue;
      if (p.choice && p.choice !== (row?.choice || choice)) continue;
      // Form sizes are token footprints (grid squares), independent of the
      // distance unit. A resize may complete before or after this event.
      const size = Math.max(token.diameter || dpi, (row?.span || 0) * dpi);
      layers.push({
        effectId: p.id, effect: effects[p.id], kind: "circle", scale: 1,
        center, radius: (p.scale || 1) * size / 2,
        layer: p.below ? "DRAWING" : "ATTACHMENT", anchor, attachedTo: anchor,
        ...(!onCaster ? { targetId: id } : {}),
        ...(p.rule === "hit" ? { oneShot: true } : {}),
        persistent, delay: restoring ? 0 : ms(p.at),
        ...(p.fadeOut ? { fadeOutMs: ms(p.fadeOut) } : {}),
        ...(p.opacity != null ? { opacity: p.opacity } : {}),
        ...orientation(p, row?.index ?? 0, row?.count ?? 1),
      });
    }
  }
  return layers;
}
