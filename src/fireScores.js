// Fire: the family approved by the Creative Director on 20/12/2026 (INT-19 of the VFX studio, fire-family 003 to 010).
// Frame zero is the cast; the frames are the studio's, 30 fps. Each clip: width and height in pixels, pixels for each
// square, frames, the frame of its contact (null for a loop), 1 when it lies under the tokens.
const CLIPS = {
  "anello-dentro-accensione": [560, 560, 112, 42, 10, 1], "anello-dentro-ciclo": [560, 560, 112, 120, null, 1],
  "anello-dentro-fine": [560, 560, 112, 34, 2, 1], "anello-fuori-accensione": [851, 851, 112, 42, 10, 1],
  "anello-fuori-ciclo": [851, 851, 112, 120, null, 1], "anello-fuori-fine": [851, 851, 112, 34, 2, 1],
  "controllo-divampa": [544, 544, 160, 44, 8, 1], "controllo-estendi": [576, 480, 160, 60, 9, 1],
  "controllo-forma-accensione": [384, 384, 160, 42, 10, 1], "controllo-forma-ciclo": [384, 384, 160, 120, null, 1],
  "controllo-forma-fine": [384, 384, 160, 34, 2, 1], "dardo-colpo": [480, 480, 160, 30, 3], "dardo-volo": [640, 320, 160, 18, 9],
  "falo-accensione": [480, 480, 160, 64, 9, 1], "falo-ciclo": [480, 480, 160, 120, null, 1], "falo-fine": [480, 480, 160, 44, 4, 1],
  "frecce-faretra": [384, 384, 160, 44, 14], "frecce-volo": [640, 192, 160, 14, 7], "fumo-ciclo": [763, 763, 72, 150, null, 1],
  "fumo-comparsa": [763, 763, 72, 72, 14, 1], "fumo-fine": [763, 763, 72, 54, 2, 1], "fumo-veli": [763, 763, 72, 150],
  "immolazione-accensione": [544, 544, 160, 42, 10, 1], "immolazione-ciclo": [544, 544, 160, 120, null, 1],
  "immolazione-fine": [544, 544, 160, 30, 2, 1], "infuocato": [1024, 1024, 160, 66, 12], "intimorire": [544, 544, 160, 40, 13, 1],
  "investitura-accensione": [640, 640, 160, 42, 10, 1], "investitura-ciclo": [640, 640, 160, 120, null, 1],
  "investitura-fine": [640, 640, 160, 30, 2, 1], "investitura-linea": [800, 320, 160, 36, 7], "lama-accensione": [416, 416, 160, 42, 10],
  "lama-ciclo": [416, 416, 160, 120], "lama-fine": [416, 416, 160, 22, 2], "lama-taglio": [544, 544, 160, 26, 6],
  "luminescenza-bordo-fine": [384, 384, 160, 36, 3], "luminescenza-bordo": [384, 384, 160, 36, 14],
  "luminescenza-pulviscolo": [768, 768, 160, 46, 19], "mani-soffio": [800, 800, 160, 34, 7], "mano-accensione": [320, 320, 160, 42, 6],
  "mano-ciclo": [320, 320, 160, 120], "mano-fine": [320, 320, 160, 20, 2], "mano-volo": [640, 320, 160, 34, 12],
  "melf-brace-accensione": [352, 352, 160, 42, 10], "melf-brace-ciclo": [352, 352, 160, 120], "melf-brace-fine": [352, 352, 160, 18, 2],
  "melf-scoppio": [480, 480, 160, 30, 6], "metallo-accensione": [384, 384, 160, 42, 13], "metallo-ciclo": [384, 384, 160, 120],
  "metallo-fine": [384, 384, 160, 42, 2], "metallo-impulso": [384, 384, 160, 44, 7], "muro-accensione": [1568, 560, 112, 42, 10, 1],
  "muro-ciclo": [1568, 560, 112, 120, null, 1], "muro-fine": [1568, 560, 112, 34, 2, 1], "nube-ciclo": [763, 763, 72, 150, null, 1],
  "nube-comparsa": [763, 763, 72, 72, 14, 1], "nube-fine": [763, 763, 72, 54, 2, 1], "nube-veli": [763, 763, 72, 150],
  "palla-raggio": [2240, 320, 160, 30, 7], "palla-scoppio": [1008, 1008, 96, 46, 10], "perenne-accensione": [192, 192, 160, 42, 10],
  "perenne-ciclo": [192, 192, 160, 120], "perenne-fine": [192, 192, 160, 20, 2], "pirotecnica-scintille": [1024, 1024, 160, 62, 6],
  "pirotecnica-spegnimento": [480, 480, 160, 24, 15, 1], "punizione-accensione": [416, 416, 160, 42, 10],
  "punizione-ciclo": [416, 416, 160, 120], "punizione-fine": [416, 416, 160, 34, 2], "punizione-vampata": [480, 480, 160, 30, 6],
  "ritardata-perla-accensione": [320, 320, 160, 42, 10], "ritardata-perla-ciclo": [320, 320, 160, 120],
  "ritardata-perla-stringe": [320, 320, 160, 66, 60], "ritardata-scoppio": [1008, 1008, 96, 54, 11], "rovente-1": [1280, 256, 160, 16, 3],
  "rovente-2": [1280, 256, 160, 16, 3], "rovente-3": [1280, 256, 160, 16, 3], "sciame-caduta": [1440, 480, 96, 24, 13],
  "sciame-impatto-1": [1008, 1008, 48, 46, 9], "sciame-impatto-2": [1008, 1008, 48, 46, 9], "sciame-impatto-3": [1008, 1008, 48, 46, 9],
  "sciame-impatto-4": [1008, 1008, 48, 46, 9], "scudo-caldo-accensione": [384, 384, 160, 42, 10], "scudo-caldo-ciclo": [384, 384, 160, 120],
  "scudo-caldo-fine": [384, 384, 160, 24, 2], "scudo-caldo-scatto": [480, 480, 160, 26, 6], "scudo-freddo-accensione": [384, 384, 160, 42, 10],
  "scudo-freddo-ciclo": [384, 384, 160, 120], "scudo-freddo-fine": [384, 384, 160, 24, 2], "scudo-freddo-scatto": [480, 480, 160, 26, 6],
  "sfera-accensione": [416, 416, 160, 42, 10, 1], "sfera-ciclo": [416, 416, 160, 120, null, 1], "sfera-fine": [416, 416, 160, 30, 2, 1],
  "sfera-scia": [1280, 320, 160, 48, 6, 1], "tempesta-1": [576, 576, 160, 56, 12], "tempesta-2": [576, 576, 160, 56, 12],
  "tempesta-3": [576, 576, 160, 56, 12], "vampa-linea": [1280, 320, 160, 40, 5], "verde-colpo": [480, 480, 160, 30, 3],
  "verde-salto": [480, 480, 160, 26, 9], "verde-taglio": [480, 480, 160, 30, 5],
};
// `how` places it: elementLayers.js, and fireLayers.js for what only fire does. to: a ray, the squares between its source
// and its end. apex: the point of the clip, in squares, that stays on its origin. head: how far ahead of its centre what
// flies carries its head.
const fire = (how, name, more = {}) => {
  const [width, side, dpi, frames, accent, under] = CLIPS[name];
  const { to, apex, head = 0, ...rest } = more;
  return {
    how, clip: `fire-${name}-A`, phase: "impact", dpi, side, width, frames, hit: false,
    ...(accent == null ? {} : { accent }), ...(under ? { layer: "DRAWING" } : {}),
    ...(to ? { phase: "travel", anchor: "link", distance: to * dpi }
      : { anchorX: apex ? apex[0] * dpi : width / 2 + head * dpi, anchorY: apex ? apex[1] * dpi : side / 2 }),
    ...rest,
  };
};
// A fire that lasts: it catches, its loop takes over from its own first frame, and it goes out with a clip of its own.
// On a zone the last clip plays where the zone was (after); on a creature it ends with the spell.
const lasting = (how, name, more = {}, loop = {}) => {
  const { at = 0, ...rest } = more;
  const zone = ["spot", "wall"].includes(how);
  return [
    fire(how, `${name}-accensione`, { ...rest, at }),
    fire(how, `${name}-ciclo`, { ...rest, phase: "loop", at: at + 30, fade: 10, fadeOut: 6, follows: true, hit: false, ...loop }),
    fire(how, `${name}-fine`, { ...rest, phase: "end", hit: false, ...(zone ? { after: `fire-${name}-ciclo-A` } : {}) }),
  ];
};
// What sits on a creature is never shown to a player who cannot see that creature; an area is the map's.
const worn = { visibleOnly: true };
const spell = (id, name, level, phases, more = {}) => ({
  id, name, level, count: 1, variant: "A", party: true, elemental: true, endsUnder: true, ...more,
  // z: two clips at the same height are drawn in no fixed order, so each lies above the one before it, and all above the loops.
  phases: phases.flat().map((entry, index) => ({ id: `e-${id}-${index}`, ...(entry.phase === "loop" ? {} : { z: index + 1 }), ...entry })),
});
// One turn of a loop, and the clip that puts it out.
const flame = (name, more, at, fade) => [
  fire("flame", `${name}-ciclo`, { ...more, at, fade, fadeOut: 6 }), fire("flame", `${name}-fine`, { ...more, at: at + 114 }),
];
// What the fire of a zone does to a creature, when it burns it after the cast.
const burn = (size) => fire("target", "dardo-colpo", { cue: "burn", size, hit: true, turn: true });
const cloud = (name, at, more = {}, first = {}) => [
  fire("spot", `${name}-comparsa`, { at, ...more, ...first }),
  fire("spot", `${name}-ciclo`, { phase: "loop", at: at + 60, fadeOut: 6, follows: true, ...more }),
  // The top of the same cloud, above the tokens: in step with the loop below.
  fire("spot", `${name}-veli`, { phase: "loop", at: at + 60, fade: 12, fadeOut: 16, follows: true, ...more }),
  fire("spot", `${name}-fine`, { phase: "end", after: `fire-${name}-ciclo-A`, ...more }),
];

export const fireScores = [
  // ---- Blows and throws
  spell("fire-bolt", "Dardo di fuoco", 0, [
    fire("throw", "dardo-volo", { head: 1.12, flight: 9, gap: .46 }),
    fire("target", "dardo-colpo", { at: 8, when: "struck", hit: true, turn: true }),
  ], { attempt: true, ...worn }),
  // In the hand until it is thrown: the flame goes out there as the ball leaves.
  spell("produce-flame", "Produrre fiamma", 0, [
    fire("hand", "mano-accensione"),
    fire("hand", "mano-ciclo", { phase: "loop", at: 30, fade: 10, fadeOut: 6, follows: true }),
    fire("hand", "mano-fine", { phase: "end" }),
    fire("hand", "mano-fine", { thrown: true }),
    fire("lob", "mano-volo", { thrown: true, at: 1, head: 1.05, size: .9 }),
    fire("lob", "dardo-colpo", { thrown: true, lands: true, size: .85, hit: true }),
  ], { selfDefault: true, attempt: true, ...worn }),
  spell("scorching-ray", "Raggio rovente", 2, [
    ...[0, 1, 2].map((n) => fire("rays", `rovente-${n + 1}`, { to: 6, nth: n })),
    fire("rays", "dardo-colpo", { lands: true, size: .72, hit: true }),
  ], { attempt: true, perSlot: 1, count: 3 }),
  spell("tasha-lama-verdefiamma", "Lama verdefiamma", 0, [
    fire("pick", "verde-taglio", { nth: 0, hit: true }),
    fire("leap", "verde-salto", { at: 9, to: 1 }),
    fire("pick", "verde-colpo", { nth: 1, at: 18, size: .85, hit: true }),
  ], { count: 2, attempt: true }),
  spell("xanathar-frecce-infuocate", "Frecce infuocate", 3, [
    fire("target", "frecce-faretra"),
    fire("throw", "frecce-volo", { cue: "hit", head: 1.45, flight: 7, gap: .46 }),
    fire("target", "dardo-colpo", { cue: "hit", at: 6, size: .55, hit: true, turn: true }),
  ], { selfDefault: true, concentration: true }),
  // ---- Jets
  spell("burning-hands", "Mani brucianti", 1, [
    fire("apex", "mani-soffio", { apex: [1, 2.5], hit: true }),
  ], { areaTargets: true }),
  spell("xanathar-vampa-di-aganazzar", "Vampa di Aganazzar", 2, [
    fire("apex", "vampa-linea", { apex: [1, 1], hit: true }),
  ], { areaTargets: true }),
  // ---- On a creature
  spell("xanathar-immolazione", "Immolazione", 5, [
    lasting("target", "immolazione", { when: "failed", hit: true }),
    // Half the damage, and nothing keeps burning.
    fire("target", "dardo-colpo", { when: "passed", size: .85, hit: true, turn: true }),
  ], { concentration: true, ...worn }),
  spell("hellish-rebuke", "Intimorire infernale", 1, [
    fire("target", "intimorire", { hit: true }),
  ], worn),
  spell("fire-shield", "Scudo di fuoco", 4, ["caldo", "freddo"].flatMap((kind) => {
    const choice = kind === "caldo" ? "warm" : "chill";
    return [...lasting("caster", `scudo-${kind}`, { choice }), fire("caster", `scudo-${kind}-scatto`, { choice, cue: "lash", turn: true, hit: true })];
  }), { selfDefault: true, fallbackChoice: "warm", ...worn }),
  spell("xanathar-investitura-della-fiamma", "Investitura della fiamma", 6, [
    lasting("around", "investitura"),
    fire("apex", "investitura-linea", { cue: "line", apex: [1, 1], hit: true }),
  ], { areaTargets: true, concentration: true, ...worn }),
  spell("flame-blade", "Lama infuocata", 2, [
    lasting("caster", "lama"),
    // The blade in the hand is the one that cuts: its loop gives way, and comes back as the cut ends.
    fire("caster", "lama-taglio", { cue: "hit", turn: true, hit: true, hush: 14 }),
  ], { yields: true, selfDefault: true, concentration: true, ...worn }),
  spell("heat-metal", "Riscaldare il metallo", 2, [
    lasting("target", "metallo", { hit: true }, { fade: 0 }),
    fire("target", "metallo-impulso", { cue: "pulse", hit: true }),
  ], { concentration: true, ...worn }),
  // Not on an object of its own: beside the creature that carries it, clear of its digits.
  spell("continual-flame", "Fiamma perenne", 2, lasting("hand", "perenne"), { selfDefault: true, ...worn }),
  // ---- On the ground
  spell("wall-of-fire", "Muro di fuoco", 4, [
    lasting("wall", "muro", { choice: "line", hit: true }),
    lasting("spot", "anello-dentro", { choice: "ring-hot-inside", hit: true }),
    lasting("spot", "anello-fuori", { choice: "ring-hot-outside", hit: true }),
    burn(.8),
  ], { areaTargets: true, concentration: true, fallbackChoice: "line-hot-left" }),
  spell("flaming-sphere", "Sfera infuocata", 2, [
    lasting("spot", "sfera", { turn: true }),
    fire("trail", "sfera-scia", { cue: "trail", to: 6, z: -1 }),
    burn(.85),
  ], { areaTargets: true, concentration: true }),
  spell("xanathar-creare-falo", "Creare falò", 0, [
    fire("spot", "falo-accensione", { hit: true }),
    fire("spot", "falo-ciclo", { phase: "loop", at: 52, fade: 10, fadeOut: 6, follows: true }),
    fire("spot", "falo-fine", { phase: "end", after: "fire-falo-ciclo-A" }),
  ], { areaTargets: true, concentration: true }),
  spell("incendiary-cloud", "Nube incendiaria", 8, cloud("nube", 0, {}, { hit: true }), { areaTargets: true, concentration: true }),
  spell("xanathar-pirotecnica", "Pirotecnica", 2, [
    fire("spot", "pirotecnica-spegnimento"),
    fire("spot", "pirotecnica-scintille", { at: 17, choice: "fireworks", hit: true }),
    cloud("fumo", 16, { choice: "smoke" }),
  ], { areaTargets: true, fallbackChoice: "fireworks" }),
  // Control Flames: the app does not follow the flame, so what the caster did to it burns for one turn of its loop, then goes
  // out. cue: what was done, from the button on the caster's card (utilityControls.js).
  spell("xanathar-controllare-fiamme", "Controllare fiamme", 0, [
    fire("flame", "controllo-estendi", { cue: "extend", beside: true }),
    flame("falo", { cue: "extend", beside: true }, 52, 8),
    fire("flame", "controllo-divampa", { cue: "swell" }),
    flame("falo", { cue: "swell", size: 1.25 }, 36, 8),
    fire("flame", "falo-fine", { cue: "douse" }),
    fire("flame", "controllo-forma-accensione", { cue: "shape" }),
    flame("controllo-forma", { cue: "shape" }, 30, 10),
  ]),
  // ---- Explosions (Fireball's own two clips are in fireballVisualCore.js)
  spell("delayed-blast-fireball", "Palla di fuoco ritardata", 7, [
    fire("ray", "palla-raggio", { to: 12, aim: "spot" }),
    fire("spot", "ritardata-perla-accensione", { at: 4 }),
    // Twelve frames to leave: the pearl that tightens takes its place meanwhile.
    fire("spot", "ritardata-perla-ciclo", { phase: "loop", at: 34, fade: 10, fadeOut: 12, follows: true }),
    fire("spot", "ritardata-perla-stringe", { cue: "blast" }),
    fire("spot", "ritardata-scoppio", { cue: "blast", at: 63, hit: true }),
  ], { areaTargets: true, concentration: true }),
  spell("flame-strike", "Colpo infuocato", 5, [
    fire("spot", "infuocato", { hit: true }),
  ], { areaTargets: true }),
  spell("fire-storm", "Tempesta di fuoco", 7, [1, 2, 3].map((n) => fire("cubes", `tempesta-${n}`, { nth: n, hit: true })), { areaTargets: true }),
  spell("meteor-swarm", "Sciame di meteore", 9, [
    fire("falls", "sciame-caduta", { size: 1.5 }),
    ...[1, 2, 3, 4].map((n) => fire("craters", `sciame-impatto-${n}`, { nth: n, hit: true })),
  ], { areaTargets: true }),
  spell("xanathar-minuscole-meteore-di-melf", "Minuscole meteore di Melf", 3, [
    lasting("embers", "melf-brace"),
    fire("meteor", "dardo-volo", { head: 1.12, flight: 9, size: .5 }),
    fire("meteor", "melf-scoppio", { lands: true, hit: true }),
    fire("meteor", "dardo-volo", { cue: "meteor", head: 1.12, flight: 9, size: .5, release: true }),
    fire("meteor", "melf-scoppio", { cue: "meteor", lands: true, hit: true }),
  ], { areaTargets: true, concentration: true, ...worn }),
  // ---- Faerie Fire: the app's own outline, now lit and put out along the creature's edge
  spell("faerie-fire", "Luminescenza", 1, [
    fire("spot", "luminescenza-pulviscolo"),
    fire("target", "luminescenza-bordo", { at: 5, when: "failed", hit: true, stagger: [0, 4, 8, 2, 6] }),
    { how: "target", clip: "v-faerie-outline-C", phase: "loop", dpi: 160, side: 320, width: 320, frames: 60, anchorX: 160, anchorY: 160,
      at: 41, when: "failed", stagger: [0, 4, 8, 2, 6], fadeOut: 4, follows: true },
    fire("target", "luminescenza-bordo-fine", { phase: "end" }),
  ], { areaTargets: true, concentration: true, ...worn }),
];

// The clips of a spell that stays in another table (encounterScores.js).
export { fire as fireClip };
