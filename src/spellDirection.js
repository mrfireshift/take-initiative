// Frame zero is the cast (T), not the start of the reference movie. The game supplies
// the resolved beneficiaries and the lifetime. Slot limits below are for previews only.
const scores = [
  {
    id: "bless", name: "Benedizione", level: 1, count: 3, perSlot: 1, concentration: true,
    phases: [
      { id: "blessIntro", clip: "choir-A", phase: "cast", side: 640, frames: 55, accent: 17 },
      { id: "blessLoop", clip: "grace-A", phase: "loop", side: 640, frames: 54, at: 30, fade: 16 },
    ],
  },
  {
    id: "shield-of-faith", name: "Scudo della Fede", level: 1, count: 1, selfDefault: true, concentration: true,
    phases: [{ id: "shieldFaithLoop", clip: "faith-A", phase: "loop", side: 800, frames: 60, fade: 15 }],
  },
  {
    id: "aid", name: "Aiuto", level: 2, count: 3,
    phases: [
      { id: "aidIntro", clip: "bolster-C", phase: "cast", side: 800, frames: 46, accent: 16 },
      { id: "aidLoop", clip: "aid-C", phase: "loop", side: 640, frames: 66, at: 20, fade: 13 },
    ],
  },
  {
    id: "protection-from-evil-and-good", name: "Protezione dal Bene e dal Male", level: 1, count: 1, concentration: true,
    phases: [{ id: "wardLoop", clip: "ward-A", phase: "loop", side: 800, frames: 72, at: 3, fade: 12 }],
  },
  {
    id: "see-invisibility", name: "Vedere Invisibilità", level: 2, count: 1, selfOnly: true,
    phases: [
      { id: "irisCast", clip: "iris-C", phase: "cast", side: 960, frames: 56, accent: 21 },
      { id: "sightLoop", clip: "sight-C", phase: "loop", side: 640, frames: 48, at: 36, fade: 17 },
    ],
  },
  {
    id: "spare-the-dying", name: "Salvare i Morenti", level: 0, count: 1, excludeSelf: true,
    phases: [{ id: "steady", clip: "steady-C", phase: "impact", side: 800, frames: 53, accent: 24 }],
  },
  {
    id: "tasha-fortezza-della-mente", name: "Fortezza della Mente", level: 3, count: 1, perSlot: 1, concentration: true,
    phases: [{ id: "fortressLoop", clip: "synapse-A", phase: "loop", side: 760, dpi: 304, frames: 96, at: 1, fade: 13 }],
  },
];

export const spellDirections = Object.freeze(scores.map(score => Object.freeze({
  ...score, phases: Object.freeze(score.phases.map(Object.freeze)),
})));
const byId = new Map(spellDirections.map(score => [score.id, score]));
export const directionFor = id => byId.get(id);

// The same data feeds the SDK event, lifecycle restoration and the development studio.
// Each clip has a single reference unit (token diameter, or travel distance for a ray).
export function compileDirections(entries) {
  const effects = {}, starts = {}, ends = {};
  for (const { id, phases } of entries) {
    if (!id || Object.hasOwn(starts, id) || !phases.length) throw Error("Invalid score " + id);
    starts[id] = [];
    ends[id] = [];
    for (const p of phases) {
      const { phase, at = 0, frames, side, dpi = 320, fps = 30, fade = 0 } = p;
      const travel = phase === "travel";
      if (!["cast", "travel", "impact", "loop", "end"].includes(phase) ||
        !p.id || Object.hasOwn(effects, p.id) || !/^[a-z0-9-]+-[A-Z]$/.test(p.clip) ||
        ![at, frames, side, dpi, fps, fade].every(Number.isInteger) ||
        Math.min(frames, side, dpi, fps) <= 0 || at < 0 || fade < 0 || fade > frames ||
        (p.accent != null && (!Number.isInteger(p.accent) || p.accent < 0 || p.accent >= frames)) ||
        (travel && !(p.distance > 0 && p.width > 0))) throw Error("Invalid phase " + id + "/" + p.id);
      const ms = frame => frame * 1000 / fps;
      effects[p.id] = Object.freeze({
        type: travel ? "TARGET" : "CIRCLE", dpi, asset: "/vfx/" + p.clip + ".webm",
        phase, fadeInMs: ms(fade), feedback: p.feedback === true,
        ...(p.accent != null ? { accentMs: ms(p.accent) } : {}),
        variants: Object.freeze([Object.freeze({
          distance: travel ? p.distance : dpi, width: travel ? p.width : side, height: side, duration: ms(frames),
        })]),
      });
      const anchor = p.caster ? "caster" : "target";
      (phase === "end" ? ends : starts)[id].push(Object.freeze({
        effectId: p.id, kind: travel ? "target" : "circle", anchor, scale: 1,
        attachedTo: travel ? "" : anchor, delay: ms(at), persistent: phase === "loop",
      }));
    }
    Object.freeze(starts[id]);
    Object.freeze(ends[id]);
  }
  return { effects, starts, ends };
}

export const directed = compileDirections(spellDirections);
