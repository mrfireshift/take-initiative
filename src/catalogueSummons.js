import { phase, spell } from "./cataloguePhases.js";
import { shadowScore } from "./revSpirit.js";

// Summoning 019. Every track, including a dismissal, plays once. The existing
// spell instance holds the link to the ordinary spirit token between events.
function summoning(id, name, level, take, entries, actions, footprint = 1) {
  const forms = Object.entries(entries).map(([id, name]) => ({ id, name }));
  const film = (part, cue, { anchor = "t", at = 0, ...options } = {}) =>
    phase("summoning-" + part + "-" + take, anchor, at, cue, { cue, ...options });
  return spell("tasha-" + id, name, level, [
    ...forms.map(({ id }) => film(id, "arrival", { form: id, below: true })),
    ...actions.map(([part, cue, options]) => film(part, cue, options)),
    film("return", "departure", { phase: "end", footprint }),
    ...(entries.demon ? [film("throes", "departure", { phase: "end", form: "demon" })] : []),
  ], { summon: true, concentration: true, footprint, forms });
}

export const summonScores = [
  summoning("evoca-aberrazione", "Evoca Aberrazione", 4, "C",
    { star: "Progenie stellare", hover: "Affine ai beholder", slaad: "Slaad" },
    [["whisper", "whisper", { form: "star", below: true }]]),
  summoning("evoca-celestiale", "Evoca Celestiale", 5, "A",
    { bow: "Vendicatore", mace: "Difensore" }, [["touch", "touch"]], 2),
  summoning("evoca-costrutto", "Evoca Costrutto", 4, "A",
    { metal: "Metallo", clay: "Argilla", stone: "Pietra" },
    [["heat", "contact", { form: "metal" }]]),
  summoning("evoca-elementale", "Evoca Elementale", 4, "A",
    { flame: "Fuoco", sea: "Acqua", wind: "Aria", crag: "Terra" },
    [["impact", "attack", { form: "flame" }]]),
  summoning("evoca-folletto", "Evoca Folletto", 3, "B",
    { mirth: "Gioioso", fuming: "Furente", trick: "Ingannatore" },
    [["step", "step", { anchor: "origin" }], ["landfall", "step", { at: 10 }]]),
  summoning("evoca-immondo", "Evoca Immondo", 6, "C",
    { demon: "Demone", devil: "Diavolo", yugo: "Yugoloth" }, [], 2),
  summoning("evoca-non-morto", "Evoca Non Morto", 3, "A",
    { ghost: "Spettrale", putrid: "Putrido", bone: "Scheletrico" },
    [["grave", "attack", { anchor: "ray", form: "bone" }]]),
  summoning("evocare-bestia", "Evocare Bestia", 2, "B",
    { land: "Terra", air: "Aria", water: "Acqua" }, [["maul", "attack"]]),
];

export const summonScore = id => id === shadowScore.id ? shadowScore : summonScores.find(score => score.id === id);

const valid = point => Number.isFinite(point?.x) && Number.isFinite(point?.y);
const distinct = (a, b) => valid(a) && valid(b) && Math.hypot(a.x - b.x, a.y - b.y) >= 1;

export function summonLayers({ score, effects, mode, source, casterId, targets, dpi, gridScale, preview, facts = {} }) {
  const { cue, summon } = facts;
  const token = targets[0];
  if (facts.restoring || !summon?.id || !score.forms.some(f => f.id === summon.form)
    || targets.length !== 1 || !token?.id || !valid(token.center)
    || (mode === "end") !== (cue === "departure")) return [];

  // The casting mage targets self in the rules. On screen, only the explicitly
  // linked spirit is a valid anchor. The spirit itself acts in later cues.
  if (cue === "arrival" || cue === "departure") {
    if (summon.id !== token.id || casterId === token.id) return [];
  } else {
    if (casterId !== summon.id || (token.id === summon.id) !== ["step", "whisper"].includes(cue)) return [];
    if (cue === "attack" && !["hit", "critical"].includes(facts.outcomes?.[token.id])) return [];
    if (cue === "contact" && facts.contact !== true) return [];
    if (cue === "touch" && !facts.healed?.includes(token.id)) return [];
    if (cue === "step" && (!facts.moved || !distinct(preview?.origin, token.center))) return [];
  }

  const grid = Number(gridScale?.multiplier);
  const cell = grid > 0 ? dpi * (/^m/i.test(gridScale.unit) ? 1.5 : 5) / grid : dpi;
  if (!(cell > 0)) return [];
  const layers = [];
  for (const p of score.phases) {
    if (p.cue !== cue || (p.form && p.form !== summon.form)) continue;
    if (cue === "departure" && summon.form === "demon" && !p.form) continue;
    const common = { effectId: p.id, effect: effects[p.id], delay: p.at * 1000 / 30,
      persistent: false, oneShot: true, layer: p.below ? "DRAWING" : "ATTACHMENT",
      scale: 1, attachedTo: "", targetId: token.id };
    if (p.anchor === "ray") {
      if (distinct(source, token.center)) layers.push({ ...common, kind: "target", source,
        destination: token.center, scaleY: cell / dpi });
    } else {
      const center = p.anchor === "origin" ? preview.origin : token.center;
      layers.push({ ...common, kind: "circle", center, radius: (p.footprint || 1) * cell / 2, anchor: "area" });
    }
  }
  return layers;
}
