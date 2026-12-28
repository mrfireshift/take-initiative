// Ice, lightning, acid and thunder: the 28 spells approved by the Creative Director on 20/12/2026 (INT-18 of
// the VFX studio). Frame zero is the cast; the frames are the studio's, each phase in its own fps (30, lightning 60).
// `w` and `h` are the clip's squares at `ppc` pixels each; `how` places it (elementLayers.js); `cue` marks what answers
// a later moment of the spell. side, width and dpi feed compileDirections, as for every other score.
import { frostPhases } from "./catalogueFrost.js";
const phase = (how, clip, w, h, ppc, frames, more = {}) => {
  const { to, apex, ...rest } = more;
  const width = Math.round(w * ppc / 2) * 2, side = Math.round(h * ppc / 2) * 2;
  return {
    how, clip: `e-${clip}-A`, phase: "impact", dpi: ppc, side, width, frames,
    // to: a ray, the squares between its source and its end; otherwise the clip sits on its centre, or on its apex.
    ...(to ? { phase: "travel", anchor: "link", distance: to * ppc } : { anchorX: (apex ? apex[0] : w / 2) * ppc, anchorY: (apex ? apex[1] : h / 2) * ppc }),
    ...rest,
  };
};
const LOOP = { phase: "loop" };
// A frost that grows, then its loop from the very frame the growth ends.
const grown = (how, clip, w, h, ppc, grow, frames, at, fadeOut, more = {}) => [
  phase(how, `${clip}-grows`, w, h, ppc, grow, { at, ...more }),
  phase(how, clip, w, h, ppc, frames, { at: at + grow, fadeOut, follows: true, ...more, fade: 0, ...LOOP }),
];
const spell = (id, name, level, phases, more = {}) => ({
  id, name, level, count: 1, variant: "A", party: true, elemental: true, ...more,
  phases: phases.flat().map((entry, index) => ({ id: `e-${id}-${index}`, ...entry })),
});

export const elementScores = [
  // The save panel encodes a missed attack as "immune" for this spell alone.
  spell("phb2014-raggio-di-infermita", "Raggio di Infermità", 1, [
    phase("saveRay", "acid-sick", 8, 2, 120, 23, { to: 6, accent: 8, hit: true }),
    phase("target", "acid-sepsis", 2.5, 2.5, 160, 32, { at: 8, accent: 7, when: "saveHit" }),
    phase("target", "acid-fever", 2.5, 2.5, 160, 60, { ...LOOP, at: 19, fade: 8, fadeOut: 9, when: "applied" }),
  ], { attempt: true, visibleOnly: true, areaTargets: true, confirmSpell: true }),
  // ---- Ice, 30 fps
  spell("ray-of-frost", "Raggio di gelo", 0, [
    phase("ray", "frost-ray", 8, 2, 120, 21, { to: 6, accent: 7, hit: true }),
    phase("target", "frost-etch", 2, 2, 160, 32, { at: 7, when: "struck" }),
  ], { attempt: true, splitRay: true, visibleOnly: true, count: 2 }),
  spell("cone-of-cold", "Cono di freddo", 5, [
    phase("apex", "cold-cone", 16, 16, 64, 54, { apex: [2, 8], accent: 18, hit: true }),
  ], { areaTargets: true }),
  spell("xanathar-coltello-di-ghiaccio", "Coltello di ghiaccio", 1, [
    phase("fly", "knife", 3, 1.5, 160, 15, { fade: 3, fadeOut: 4, flight: 11 }),
    phase("spot", "knife-burst", 3, 3, 160, 39, { at: 11, accent: 0, hit: true }),
  ], { areaTargets: true, near: true }),
  spell("xanathar-morsa-del-gelo", "Morsa del Gelo", 0, grown("target", "lace", 2, 2, 160, 20, 60, 2, 11, { fade: 3, when: "failed", accent: 8, hit: true })),
  spell("sleet-storm", "Tempesta di nevischio", 3, [
    ...grown("spot", "blackice", 22, 22, 40, 25, 60, 1, 12, { fade: 7, layer: "DRAWING" }),
    phase("spot", "sleet", 22, 22, 40, 72, { ...LOOP, at: 2, fade: 14, fadeOut: 14, layer: "DRAWING", z: 1 }),
  ], { areaTargets: true }),
  spell("freezing-sphere", "Sfera congelante", 6, frostPhases(phase,grown), { areaTargets:true }),
  spell("ice-storm", "Tempesta di ghiaccio", 4, [
    phase("spot", "hail-drift", 12, 12, 72, 57, { at: 37, fade: 14, fadeOut: 12 }),
    phase("spot", "hail", 12, 12, 80, 57, { accent: 23, hit: true, z: 1 }),
  ], { areaTargets: true }),
  spell("wall-of-ice", "Muro di ghiaccio", 6, [
    ...grown("panel", "ice-panel", 3, 1.5, 160, 15, 45, 3, 6, { fade: 3 }),
    phase("veil", "ice-veil", 3, 2, 160, 60, { ...LOOP, at: 2, fade: 11, fadeOut: 12 }),
    phase("breach", "ice-fracture", 4, 3, 160, 37, { cue: "breach", accent: 8 }),
    ...grown("iceDome", "ice-dome", 6, 6, 104, 26, 60, 2, 12, { fade: 4, layer: "DRAWING" }),
    ...grown("iceGlobe", "ice-globe", 6, 6, 104, 26, 60, 2, 12, { fade: 4, layer: "DRAWING" }),
  ], { areaTargets: true }),
  spell("xanathar-investitura-del-ghiaccio", "Investitura del Ghiaccio", 6, [
    ...grown("around", "ice-aura", 6, 6, 100, 21, 60, 1, 11, { fade: 6, layer: "DRAWING" }),
    ...grown("caster", "ice-mantle", 2, 2, 160, 12, 60, 1, 11, { fade: 4 }),
    phase("apex", "vest-cone", 16, 16, 40, 54, { cue: "cone", apex: [2, 8], size: .25, accent: 18, hit: true }),
  ], { selfDefault: true, areaTargets: true }),
  spell("xanathar-sciame-di-palle-di-neve-di-snilloc", "Sciame di Palle di Neve di Snilloc", 2, [
    phase("spot", "snowball", 3, 3, 160, 39, { accent: 11, hit: true }),
  ], { areaTargets: true }),
  spell("phb2014-armatura-di-agathys", "Armatura di Agathys", 1, [
    ...grown("caster", "mail", 2, 2, 160, 17, 60, 1, 9, { fade: 4 }),
    phase("target", "recoil", 2, 2, 160, 32, { cue: "recoil", accent: 7, hit: true }),
  ], { selfDefault: true }),
  // Round 4, then rounds 5 to 10: the two phases the studio drew, each on the caster's turn (stormVisuals).
  spell("storm-of-vengeance", "Tempesta di vendetta", 9, [
    phase("spot", "vengeance-hail", 20, 12, 48, 51, { cue: "hail", accent: 19 }),
    phase("spot", "vengeance-gale", 20, 12, 48, 72, { ...LOOP, cue: "gale", fade: 8, fadeOut: 15 }),
  ], { areaTargets: true }),
  // ---- Lightning, 60 fps
  spell("lightning-bolt", "Fulmine", 3, [
    phase("apex", "bolt", 21, 2, 96, 48, { fps: 60, apex: [.5, 1], accent: 7, hit: true }),
  ], { areaTargets: true }),
  spell("chain-lightning", "Catena di fulmini", 6, [
    phase("ray", "chain-stem", 10, 2, 120, 83, { fps: 60, to: 8, accent: 22, hit: true }),
    ...["a", "b", "c"].map((kind) => phase("fork", `chain-fork-${kind}`, 7, 2, 120, 41, { fps: 60, to: 5, at: 60, accent: 10, hit: true })),
  ], { count: 20 }),
  spell("tasha-lenza-elettrizzante", "Lenza Elettrizzante", 0, [
    phase("ray", "lure-lash", 5, 3, 160, 56, { fps: 60, to: 3, accent: 15, when: "failed" }),
    phase("target", "lure-snap", 2, 2, 160, 34, { fps: 60, at: 38, accent: 3, when: "damaged", hit: true }),
    phase("ray", "lure-release", 5, 3, 160, 28, { fps: 60, to: 3, accent: 15, when: "passed" }),
  ], { attempt: true }),
  spell("phb2014-dardo-stregato", "Dardo stregato", 1, [
    phase("ray", "witch-ignition", 8, 2, 120, 48, { fps: 60, to: 6, accent: 18, hit: true }),
    phase("tether", "witch-tether", 8, 2, 120, 96, { fps: 60, to: 6, at: 18, fade: 6, fadeOut: 6, ...LOOP, when: "struck" }),
    phase("ray", "witch-pulse", 8, 2, 120, 41, { fps: 60, to: 6, accent: 15, cue: "pulse", hit: true }),
    phase("ray", "witch-sever", 8, 2, 120, 27, { fps: 60, to: 6, phase: "end" }),
  ], { attempt: true, splitRay: true, visibleOnly: true, count: 2, confirmSpell: true, concentration: true }),
  spell("phb2014-freccia-folgorante", "Freccia folgorante", 3, [
    phase("caster", "arrow-prime", 2, 2, 160, 36, { fps: 60, accent: 13 }),
    phase("ray", "arrow-comet", 12, 2, 100, 35, { fps: 60, to: 10, cue: "arrow", accent: 22 }),
    phase("spot", "arrow-burst", 5, 5, 160, 52, { fps: 60, at: 22, cue: "arrow", accent: 5, hit: true }),
  ], { selfDefault: true, areaTargets: true, concentration: true, near: true }),
  spell("xanathar-sfera-della-tempesta", "Sfera della Tempesta", 4, [
    phase("spot", "storm-sphere", 10, 10, 80, 120, { fps: 60, fade: 24, fadeOut: 24, ...LOOP }),
    phase("ray", "storm-squall", 10, 2, 120, 51, { fps: 60, to: 8, cue: "squall", accent: 17, hit: true }),
  ], { areaTargets: true }),
  // Clouds under the tokens and rain above them, on one centre and one clock; a bolt at each call, turned so that it
  // comes down from outside towards the centre, as the rain does (elemental-family/005).
  spell("call-lightning", "Invocare il fulmine", 3, [
    phase("sky", "storm-clouds", 28, 28, 24, 300, { ...LOOP, fade: 20, fadeOut: 20, layer: "DRAWING" }),
    phase("sky", "storm-rain", 28, 28, 34, 150, { ...LOOP, fade: 20, fadeOut: 20 }),
    phase("bolt", "storm-strike", 8.5, 8.5, 128, 64, { fps: 60, accent: 17, hit: true }),
  ], { areaTargets: true, concentration: true }),
  // ---- Acid, 30 fps
  spell("acid-arrow", "Freccia acida", 2, [
    phase("ray", "acid-arrow", 8, 2, 120, 20, { to: 6, accent: 9 }),
    phase("target", "acid-splinter", 2.5, 2.5, 160, 33, { at: 9, accent: 0, hit: true }),
    phase("target", "acid-film", 2.5, 2.5, 160, 60, { ...LOOP, at: 17, fade: 6, fadeOut: 6, opacity: .78, when: "struck", held: "acid-arrow-delayed-acid" }),
    phase("target", "acid-etch", 2.5, 2.5, 160, 31, { cue: "etch", accent: 5, hit: true }),
  ], { attempt: true }),
  spell("xanathar-sfera-al-vetriolo", "Sfera al Vetriolo", 4, [
    phase("ray", "vitriol-pearl", 8, 2, 120, 21, { to: 6, accent: 10, aim: "spot" }),
    phase("spot", "vitriol", 10, 10, 96, 57, { at: 10, accent: 0, hit: true, layer: "DRAWING" }),
    phase("target", "vitriol-film", 2.5, 2.5, 160, 60, { ...LOOP, at: 23, fade: 6, fadeOut: 6, opacity: .78, when: "failed", held: "vitriolic-sphere-delayed-acid" }),
    phase("target", "vitriol-etch", 2.5, 2.5, 160, 31, { cue: "etch", accent: 5, hit: true }),
  ], { areaTargets: true }),
  spell("tasha-miscela-caustica-di-tasha", "Miscela Caustica di Tasha", 1, [
    phase("apex", "caustic-brew", 8, 2, 120, 42, { apex: [1, 1], accent: 11, hit: true }),
    phase("target", "acid-film", 2.5, 2.5, 160, 60, { ...LOOP, at: 5, reach: true, fade: 6, fadeOut: 6, opacity: .78, when: "failed", held: "caustic-acid" }),
    phase("target", "acid-etch", 2.5, 2.5, 160, 31, { cue: "etch", accent: 5, hit: true }),
  ], { areaTargets: true, concentration: true }),
  spell("acid-splash", "Fiotto acido", 0, [
    phase("ray", "acid-globule", 8, 2, 120, 23, { to: 6, accent: 11, aim: "spot" }),
    phase("between", "acid-splash", 2.5, 2.5, 160, 34, { at: 11, accent: 0, hit: true }),
    phase("target", "acid-etch", 2.5, 2.5, 160, 31, { at: 13, opacity: .56, when: "failed", pair: true }),
  ], { count: 2, near: true }),
  // Three cuts of liquid acid, along the line from the caster.
  spell("xanathar-ferocia-primordiale", "Ferocia Primordiale", 0, [
    phase("target", "primal-claws", 2.5, 2.5, 160, 46, { accent: 5, hit: true, turn: true }),
  ]),
  // ---- Thunder, 30 fps
  spell("thunderwave", "Onda tonante", 1, [
    phase("cube", "thunderwave", 6, 6, 128, 42, { accent: 10, hit: true }),
  ], { areaTargets: true }),
  // On the token's clock, which thunderStepPace sets: gone at the 15th frame, there at once.
  spell("xanathar-passo-del-tuono", "Passo del Tuono", 3, [
    phase("leaves", "step-vanish", 2.5, 2.5, 160, 17, { at: 7, accent: 8, opacity: .84 }),
    phase("arrives", "step-return", 2.5, 2.5, 160, 21, { at: 10, accent: 5, opacity: .85 }),
    phase("left", "step-boom", 6, 6, 128, 34, { at: 12, accent: 5, z: 1 }),
  ]),
  spell("xanathar-rombo-di-tuono", "Rombo di Tuono", 0, [
    phase("around", "clap", 3.5, 3.5, 160, 27, { accent: 3, hit: true, layer: "DRAWING" }),
    phase("target", "clap-shiver", 2, 2, 160, 17, { at: 2, accent: 2, when: "failed", turn: "each" }),
  ], { areaTargets: true }),
  spell("tasha-lama-roboante", "Lama Roboante", 0, [
    phase("caster", "boom-cut", 3, 3, 160, 33, { accent: 12, turn: true }),
    phase("target", "boom-hit", 2.5, 2.5, 160, 26, { at: 7, accent: 5, hit: true, turn: true }),
    phase("target", "boom-shell", 2.5, 2.5, 160, 54, { ...LOOP, at: 12, fade: 5, fadeOut: 5 }),
    phase("target", "boom-move", 2.5, 2.5, 160, 26, { cue: "boom", accent: 5, hit: true }),
  ]),
  // ---- Force, 30 fps. INT-23: Eldritch Blast is «Fenditura», variant A of force-family/004. Each beam is an attack of
  // its own: the fracture peaks a frame after contact; on a miss it goes out beside the creature, with no contact.
  spell("eldritch-blast", "Deflagrazione occulta", 0, [
    phase("ray", "eldritch-blast", 8, 2, 120, 21, { to: 6, accent: 8, hit: true }),
    phase("target", "eldritch-strike", 2.15, 2.15, 186, 27, { at: 5, accent: 4, when: "struck" }),
  ], { attempt: true }),
];

// The acid that still has to burn is a condition on the creature: these two spells leave no pill their film can last with.
export const heldSpells = new Map(elementScores.flatMap((score) => score.concentration ? [] : score.phases.filter((p) => p.held).map((p) => [p.held, score.id])));

// What colours a creature as it is struck (animationReactionCore.js): cold, lightning, acid, force; thunder stays white.
const TINTS = [
  ["#a8dcff", ["ray-of-frost", "cone-of-cold", "xanathar-coltello-di-ghiaccio", "xanathar-morsa-del-gelo", "freezing-sphere", "ice-storm",
    "xanathar-investitura-del-ghiaccio", "xanathar-sciame-di-palle-di-neve-di-snilloc", "phb2014-armatura-di-agathys"]],
  ["#b9d4ff", ["lightning-bolt", "chain-lightning", "tasha-lenza-elettrizzante", "phb2014-dardo-stregato", "phb2014-freccia-folgorante",
    "xanathar-sfera-della-tempesta", "call-lightning"]],
  ["#ffb27a", ["fire-bolt", "produce-flame", "scorching-ray", "xanathar-frecce-infuocate", "burning-hands", "xanathar-vampa-di-aganazzar",
    "xanathar-immolazione", "hellish-rebuke", "xanathar-investitura-della-fiamma", "flame-blade", "heat-metal", "wall-of-fire", "flaming-sphere",
    "xanathar-creare-falo", "xanathar-controllare-fiamme", "incendiary-cloud", "xanathar-pirotecnica", "delayed-blast-fireball", "flame-strike", "fire-storm", "meteor-swarm",
    "xanathar-minuscole-meteore-di-melf", "fire-shield"]],
  ["#b9f08a", ["tasha-lama-verdefiamma"]],
  ["#c8a6ff", ["eldritch-blast"]],
  ["#b5dc5a", ["acid-arrow", "xanathar-sfera-al-vetriolo", "tasha-miscela-caustica-di-tasha", "acid-splash", "xanathar-ferocia-primordiale"]],
];
export const elementTint = (spellId) => TINTS.find(([, ids]) => ids.includes(spellId))?.[0] || "#ffffff";
