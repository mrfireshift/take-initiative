import { strideDirection } from "./revStride.js";
import { actionScores } from "./actionScores.js";
import { utilityScores } from "./utilityScores.js";
import { partyScores } from "./partyScores.js";
import { encounterScores } from "./encounterScores.js";
import { featureScores } from "./featureScores.js";
import { classCatalogueScores } from "./classCatalogueScores.js";
import { elementScores } from "./elementScores.js";
import { fireScores } from "./fireScores.js";
import { catalogueScores } from "./catalogueScores.js";
// Frame zero is the cast (T), not the start of the reference movie. The game supplies
// the resolved beneficiaries and the lifetime. Slot limits below are for previews only.
const scores = [
  ...partyScores,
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
    id: "see-invisibility", name: "Vedere InvisibilitÃ ", level: 2, count: 1, selfOnly: true,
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
  ...encounterScores,
  // ART-03 · One-shot modules. Offsets measured from the first visible phase at 30 fps.
  { id: "vicious-mockery", name: "Beffa crudele", level: 0, count: 1, variant: "R", party: true, visibleOnly: true, phases: [
    // Leave room for the active turn label above the caster.
    { id: "b-mouth-R", anchorY: 418, clip: "b-mouth-R", phase: "cast", anchor: "c", side: 672, dpi: 192, frames: 60, accent: 15 },
    { id: "b-discord-R", clip: "b-discord-R", phase: "impact", anchor: "t", side: 384, dpi: 192, frames: 44, at: 12, accent: 12, when: "failed" },
  ] },
  { id: "cure-wounds", name: "Cura ferite", level: 1, count: 1, variant: "R", party: true, visibleOnly: true, phases: [
    { id: "b-stitch-R", clip: "b-stitch-R", phase: "impact", anchor: "t", side: 384, dpi: 192, frames: 48, accent: 20, when: "healed" },
    { id: "b-cure-recover-R", clip: "b-recover-R", phase: "impact", anchor: "t", side: 576, dpi: 192, frames: 51, at: 7, accent: 13, when: "healed" },
  ] },
  { id: "healing-word", name: "Parola guaritrice", level: 1, count: 1, variant: "R", party: true, visibleOnly: true, phases: [
    { id: "b-cadence-R", clip: "b-cadence-R", phase: "cast", anchor: "c", side: 480, dpi: 192, frames: 35, accent: 11 },
    { id: "b-reply-R", clip: "b-reply-R", phase: "impact", anchor: "t", side: 480, dpi: 192, frames: 39, at: 10, accent: 12, when: "healed" },
    { id: "b-word-recover-R", clip: "b-recover-R", phase: "impact", anchor: "t", side: 576, dpi: 192, frames: 51, at: 9, accent: 13, when: "healed" },
  ] },
  { id: "shatter", name: "Frantumare", level: 2, count: 1, variant: "R", party: true, visibleOnly: true, pointOnly: true, phases: [
    { id: "b-fault-R", clip: "b-fault-R", phase: "impact", anchor: "z2", side: 864, dpi: 144, frames: 54, accent: 18, layer: "DRAWING" },
    { id: "b-pulse-R", clip: "b-pulse-R", phase: "impact", anchor: "z2", side: 864, dpi: 144, frames: 34, accent: 5, layer: "DRAWING" },
  ] },
  ...utilityScores,
  ...actionScores,
  ...elementScores,
  ...fireScores,
  ...catalogueScores,
];

const frozen = entries => Object.freeze(entries.map(score => Object.freeze({
  ...score, phases: Object.freeze(score.phases.map(Object.freeze)),
})));
export const spellDirections = frozen(scores);
export const featureDirections = frozen([...featureScores, ...classCatalogueScores]);
// Movement observers have no fake start/end plates. Only video directions
// enter compileDirections and the WebM event channel.
export const dynamicSpellDirections = Object.freeze([strideDirection]);
const byId = new Map([...spellDirections, ...featureDirections, ...dynamicSpellDirections].map(score => [score.id, score]));
export const directionFor = id => byId.get(id);

// The same data feeds the SDK event, lifecycle restoration and the development studio.
// Each clip has a single reference unit (token diameter, or travel distance for a ray).
// order: what overlaps is drawn in the order of these tables, the later phase above, whatever the cast. What comes after the
// last loop of its score is a blow (BLOWS), above every loop.
export const BLOWS = 2000;
export function compileDirections(entries) {
  const effects = {}, starts = {}, ends = {};
  let order = 0;
  for (const { id, phases } of entries) {
    if (!id || Object.hasOwn(starts, id) || !phases.length) throw Error("Invalid score " + id);
    starts[id] = [];
    ends[id] = [];
    const lastLoop = phases.map(p => p.phase).lastIndexOf("loop");
    for (const [index, p] of phases.entries()) {
      const { phase, at = 0, frames, side, dpi = 320, fps = 30, fade = 0 } = p;
      const travel = phase === "travel" || p.anchor === "link";
      if (!["cast", "travel", "impact", "loop", "end"].includes(phase) ||
        !p.id || (Object.hasOwn(effects, p.id) && !(id === "hold-monster" && effects[p.id].asset === "/vfx/" + p.clip + ".webm")) || !/^[a-z0-9-]+-[A-Z]$/.test(p.clip) ||
        ![at, frames, side, dpi, fps, fade].every(Number.isInteger) ||
        Math.min(frames, side, dpi, fps) <= 0 || at < 0 || fade < 0 || fade > frames ||
        (p.accent != null && (!Number.isInteger(p.accent) || p.accent < 0 || p.accent >= frames)) ||
        [p.near, p.far].some(frame => frame !== undefined && !(Number.isInteger(frame) && frame >= 0)) ||
        (travel && !(p.distance > 0 && p.width > 0))) throw Error("Invalid phase " + id + "/" + p.id);
      const ms = frame => frame * 1000 / fps;
      const cells = /^[az]\d/.test(p.anchor) ? Number(p.anchor.slice(1)) * 2 + (p.anchor === "a1" ? 1 : 0) : 1;
      effects[p.id] = Object.freeze({
        type: travel ? "TARGET" : "CIRCLE", dpi, asset: "/vfx/" + p.clip + ".webm",
        phase, fadeInMs: ms(fade), feedback: p.feedback === true, order: order++ + (index > lastLoop ? BLOWS : 0),
        ...(p.accent != null ? { accentMs: ms(p.accent) } : {}),
        variants: Object.freeze([Object.freeze({
          distance: travel ? p.distance : dpi * cells, width: p.width || side, height: side, duration: ms(p.stop || frames),
          ...(p.anchorX ? { anchorX: p.anchorX } : {}),
          ...(p.anchorY ? { anchorY: p.anchorY } : {}),
        })]),
      });
      const anchor = p.caster || p.anchor === "c" || p.anchor?.startsWith("a") ? "caster"
        : p.anchor && !["t", "others", "double"].includes(p.anchor) ? "area" : "target";
      (phase === "end" ? ends : starts)[id].push(Object.freeze({
        effectId: p.id, kind: travel ? "target" : "circle", anchor, scale: 1,
        attachedTo: travel || anchor === "area" ? "" : anchor, delay: ms(at), persistent: phase === "loop",
      }));
    }
    Object.freeze(starts[id]);
    Object.freeze(ends[id]);
  }
  return { effects, starts, ends };
}

export const directed = compileDirections([...spellDirections, ...featureDirections]);
