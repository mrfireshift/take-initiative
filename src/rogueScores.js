// Ladro 013. One score per ability, frames counted from zero at 30 Hz.
// These ids are also the effects' keys on the confirmed attack or feature instance.
const soul = "ladro-lama-spirituale-";
export const rogue = Object.freeze({
  sneak: "ladro-attacco-furtivo",
  ambush: "ladro-assassino-assassinare",
  death: "ladro-assassino-colpo-mortale",
  opening: "ladro-esploratore-maestro-di-imboscate",
  wails: "ladro-fantasma-lamenti-dalla-tomba",
  tokens: "ladro-fantasma-pegni-dei-defunti",
  ghost: "ladro-fantasma-cammino-fantasma",
  study: "ladro-indagatore-combattimento-intuitivo",
  blades: soul + "lame-psichiche",
  leap: soul + "lame-dell-anima-teletrasporto-psichico",
  veil: soul + "velo-psichico",
  rend: soul + "squarciare-la-mente",
  trick: "ladro-mistificatore-arcano-ingannatore-versatile",
  steal: "ladro-mistificatore-arcano-ladro-di-incantesimi",
  panache: "ladro-spadaccino-spavalderia",
});

const phase = (name, anchor, frames, accent, at = 0, more = {}) => {
  const clip = "f-rogue-" + name + "-A";
  return { id: clip, clip, phase: "impact", anchor, side: 480, dpi: 160, frames, accent, at, ...more };
};
const sustained = (name, anchor, accent, more = {}, fadeOut = 9) => [
  phase(name + "-entra", anchor, 48, accent, 0, more),
  phase(name + "-ciclo", anchor, 120, undefined, 36, { phase: "loop", side: 400, fade: 10, fadeOut, ...more }),
];
const travel = (name, anchor, side, frames, accent, at) =>
  phase(name, anchor, frames, accent, at, { phase: "travel", width: 1120, distance: 800, side });
const weapon = (name, frames, accent, element) =>
  phase(name, "t", frames, accent, 0, { width: 640, anchorX: 320, moving: element, element });
const score = (id, name, level, phases, extra = {}) => ({
  id, name, level, count: 1, party: true, variant: "A", visibleOnly: true, excludeSelf: true, phases, ...extra,
});
const reserved = { casterOnly: true, localGeometry: true };
const hit = { eachLands: true };
export const rogueScores = [
  score(rogue.sneak, "Attacco Furtivo", 1, [
    phase("incisione", "t", 37, 16, 0, { aim: true }),
    phase("stocco", "t", 35, 16, 0, { width: 800, anchorX: 400, aim: true }),
  ], hit),
  score(rogue.ambush, "Assassinare", 3, [phase("agguato", "t", 35, 13, 0, { side: 640, aim: true })], hit),
  score(rogue.death, "Colpo Mortale", 17, [phase("mortale", "t", 43, 16, 0, { side: 640, aim: true })], hit),
  score(rogue.opening, "Maestro di Imboscate", 13, sustained("varco", "t", 18)),
  score(rogue.wails, "Lamenti dalla Tomba", 3, [
    { ...travel("sospiro", "pass", 320, 25, 11, 0), upright: true },
    phase("lamento", "t", 56, 22, 10, { who: "to" }),
  ], { ...hit, count: 2 }),
  score(rogue.tokens, "Pegni dei Defunti", 9, [
    phase("pegno", "c", 68, 25, 0, { element: "capture" }),
    phase("domanda", "c", 76, 42, 0, { element: "ask" }),
  ], { ...reserved, byChoice: true, excludeSelf: false }),
  score(rogue.ghost, "Cammino Fantasma", 13, [
    ...sustained("cammino", "c", 18, {}, 5),
    phase("cammino-fine", "c", 34, 11, 0, { phase: "end" }),
  ], { excludeSelf: false }),
  score(rogue.study, "Combattimento Intuitivo", 3, sustained("studio", "t", 19), reserved),
  score(rogue.blades, "Lame Psichiche", 3, [
    phase("incisione", "t", 37, 16, 0, { id: "f-rogue-incisione-A-blade", contact: "sneak" }),
    weapon("lama-mischia", 56, 40, "melee"),
    weapon("lama-lancio", 67, 50, "ranged"),
    weapon("lama-seconda", 78, 61, "second"),
    phase("impulso", "t", 28, 8, 0, { contact: "pulse" }),
  ], { ...hit, element: "melee" }),
  score(rogue.leap, "Teletrasporto Psichico", 9, [
    phase("soglia", "dest", 48, 22, 47, { aim: true }),
    phase("salto-lama", "origin", 77, 52, 0, { width: 640, anchorX: 320, moving: "leap" }),
    travel("passo", "crossing", 480, 46, 21, 49),
  ], { excludeSelf: false, pace: { hide: 61, move: 67, show: 74 } }),
  score(rogue.veil, "Velo Psichico", 13, [
    phase("velo-entra", "c", 54, 26),
    phase("velo-esce", "c", 45, 19, 0, { phase: "end" }),
  ], { excludeSelf: false }),
  score(rogue.rend, "Squarciare la Mente", 17, [
    ...sustained("mente", "t", 12, {}, 5),
    phase("mente-fine", "t", 32, 9, 0, { phase: "end" }),
  ]),
  score(rogue.trick, "Ingannatore Versatile", 13, [phase("inganno", "t", 73, 27)], reserved),
  score(rogue.steal, "Ladro di Incantesimi", 17, [
    phase("furto-strappo", "t", 58, 29, 0, { aim: "home" }),
    phase("furto-volo", "t", 72, 29, 0, { width: 1120, side: 800, anchorX: 560, moving: "hand" }),
    phase("furto-presa", "c", 38, 12, 46, { aim: "home" }),
  ]),
  score(rogue.panache, "Spavalderia", 9, [
    ...sustained("sfida", "t", 18, { element: "ostile" }),
    ...sustained("fascino", "t", 20, { element: "non-ostile" }),
  ], { byChoice: true }),
];
