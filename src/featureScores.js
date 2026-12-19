// Class features with approved local clips, apart from the spells: they are never listed or cast as one.
// Offsets in 30 fps frames from the activation. The spent die says nothing about the outcome of the roll.
const SPENT_ON = "Per l'animazione, seleziona sulla mappa la creatura bersaglio.";
const own = { level: 1, count: 1, variant: "B", party: true, visibleOnly: true };
const gesture = (clip, anchor, frames, accent, at = 0, more = {}) =>
  ({ id: clip, clip, phase: "impact", anchor, side: 480, dpi: 160, frames, accent, ...(at ? { at } : {}), ...more });
const held = (clip, anchor, at, fadeOut = 9) =>
  ({ id: clip, clip, phase: "loop", anchor, side: 400, dpi: 160, frames: 120, at, fade: 10, fadeOut });
// The Bard's voice opens other features too: the same clip, with an id of its own in each score.
const voice = (use) => ({ id: `f-voice-B-${use}`, clip: "f-voice-B", phase: "cast", anchor: "c", side: 480, dpi: 160, frames: 36, accent: 8 });

// hint: what the sheet and the console say when the clips need a token selected on the map.
export const featureVisualHint = (featureId) => featureScores.find((score) => score.id === featureId)?.hint || "";

export const featureScores = [
  { id: "bardo-ispirazione-bardica", name: "Ispirazione Bardica", level: 1, count: 1, variant: "B", party: true, visibleOnly: true, excludeSelf: true, phases: [
    { id: "f-voice-B", clip: "f-voice-B", phase: "cast", anchor: "c", side: 480, dpi: 160, frames: 36, accent: 8 },
    { id: "f-gift-B", clip: "f-gift-B", phase: "impact", anchor: "t", side: 480, dpi: 160, frames: 66, at: 12, accent: 28 },
    { id: "f-die-B", clip: "f-die-B", phase: "loop", anchor: "t", side: 400, dpi: 160, frames: 120, at: 62, fade: 12, fadeOut: 7 },
    { id: "f-spent-B", clip: "f-spent-B", phase: "impact", anchor: "t", side: 480, dpi: 160, frames: 42, accent: 11, when: "spend" },
  ] },
  // The save is already failed when it starts (the console or the card). The fist leaves the Monk: aim turns it towards the
  // target, z keeps it over the wave. single: one held wave per creature, even when two Monks stun it.
  { id: "monaco-colpo-stordente", name: "Colpo Stordente", level: 5, count: 1, variant: "B", party: true, visibleOnly: true, excludeSelf: true, single: true, phases: [
    { id: "f-fist-B", clip: "f-fist-B", phase: "impact", anchor: "t", side: 480, dpi: 160, frames: 32, accent: 13, aim: true, z: 1 },
    { id: "f-wave-B", clip: "f-wave-B", phase: "impact", anchor: "t", side: 480, dpi: 160, frames: 38, at: 7, accent: 6 },
    { id: "f-held-B", clip: "f-held-B", phase: "loop", anchor: "t", side: 400, dpi: 160, frames: 120, at: 29, fade: 10, fadeOut: 5 },
    { id: "f-freed-B", clip: "f-freed-B", phase: "end", anchor: "t", side: 480, dpi: 160, frames: 26, accent: 9 },
  ] },
  // The same die as Bardic Inspiration, passed on: the same clips.
  { ...own, id: "bardo-collegio-dell-eloquenza-ispirazione-contagiosa", name: "Ispirazione Contagiosa", excludeSelf: true, phases: [
    voice("contagious"),
    gesture("f-gift-B", "t", 66, 28, 12, { id: "f-gift-B-contagious" }),
    { ...held("f-die-B", "t", 62, 7), id: "f-die-B-contagious", fade: 12 },
    gesture("f-spent-B", "t", 42, 11, 0, { id: "f-spent-B-contagious", when: "spend" }),
  ] },
  { ...own, id: "bardo-collegio-dell-eloquenza-parole-inquietanti", name: "Parole Inquietanti", phases: [
    voice("unsettling"),
    gesture("f-unsettle-B", "t", 40, 12, 12),
    held("f-unsettled-B", "t", 38, 7),
    gesture("f-subtracted-B", "t", 34, 8, 0, { when: "spend" }),
  ] },
  // Only the creatures that failed the save are selected.
  { ...own, id: "bardo-collegio-dell-incanto-esibizione-estasiante", name: "Esibizione Estasiante", count: 16, areaTargets: true, excludeSelf: true, phases: [
    gesture("f-enthrall-B", "t", 46, 22),
    held("f-enthralled-B", "t", 34),
  ] },
  { ...own, id: "bardo-collegio-dell-incanto-manto-di-maesta", name: "Manto di Maestà", phases: [
    gesture("f-majesty-B", "c", 48, 20),
    held("f-crown-B", "c", 36),
  ] },
  { ...own, id: "bardo-collegio-dell-incanto-maesta-inviolabile", name: "Maestà Inviolabile", phases: [
    gesture("f-inviolable-B", "c", 44, 18),
    held("f-rays-B", "c", 33),
  ] },
  // The target is the object's token, never the Bard.
  { ...own, id: "bardo-collegio-della-creazione-creazione-animata", name: "Creazione Animata", excludeSelf: true, phases: [
    voice("animating"),
    gesture("f-animate-B", "t", 50, 22, 12),
    held("f-dance-B", "t", 48),
  ] },
  // The guard closes and the label stays: no loop.
  { ...own, id: "bardo-collegio-delle-spade-virtuosismo-della-lama-virtuosismo-difensivo", name: "Virtuosismo Difensivo", phases: [
    gesture("f-guard-B", "c", 44, 19),
  ] },
  // strike: the attack console plays it on a hit. The arc goes on to the second creature the die damages.
  { ...own, id: "bardo-collegio-delle-spade-virtuosismo-della-lama-virtuosismo-tagliente", name: "Virtuosismo Tagliente", excludeSelf: true, strike: "secondary", phases: [
    gesture("f-slash-B", "t", 28, 9, 0, { aim: true }),
  ] },
  { ...own, id: "bardo-collegio-delle-spade-virtuosismo-della-lama-virtuosismo-mobile", name: "Virtuosismo Mobile", excludeSelf: true, strike: "target", phases: [
    gesture("f-thrust-B", "t", 34, 8, 0, { aim: true }),
  ] },
  // bySpend: also when the GM spends its die by hand, on the one creature selected on the map.
  { ...own, id: "bardo-collegio-dei-sussurri-lame-psichiche", name: "Lame Psichiche", excludeSelf: true, strike: "target", bySpend: true, hint: SPENT_ON, phases: [
    gesture("f-psyblade-B", "t", 38, 13, 0, { aim: true }),
  ] },
  // On the creature whose roll is cut, whoever it was about to hit.
  { ...own, id: "bardo-collegio-della-sapienza-parole-taglienti", name: "Parole Taglienti", excludeSelf: true, bySpend: true, hint: SPENT_ON, phases: [
    voice("cutting"),
    gesture("f-cutting-B", "t", 34, 11, 12, { aim: true }),
  ] },
  { ...own, id: "bardo-collegio-dell-incanto-manto-di-ispirazione", name: "Manto di Ispirazione", count: 16, areaTargets: true, phases: [
    gesture("f-mantle-B", "c", 42, 14),
    gesture("f-bestow-B", "t", 48, 20, 14),
  ] },
  // casterOnly: the GM and the Bard's player alone. The victim must not learn who did it.
  { ...own, id: "bardo-collegio-dei-sussurri-parole-di-terrore", name: "Parole di Terrore", excludeSelf: true, casterOnly: true, phases: [
    gesture("f-dread-B", "t", 54, 28),
    held("f-dreaded-B", "t", 42),
  ] },
  { ...own, id: "bardo-collegio-dei-sussurri-conoscenze-dell-ombra", name: "Conoscenze dell'Ombra", excludeSelf: true, casterOnly: true, phases: [
    gesture("f-secret-B", "t", 48, 24),
    held("f-secrets-B", "t", 36),
  ] },
  // The object takes shape on its token, when one is selected within 3 m; many objects have none, and the voice is enough.
  { ...own, id: "bardo-collegio-della-creazione-compimento-della-creazione", name: "Compimento della Creazione", excludeSelf: true, optionalTargetMeters: 3,
    hint: "Per l'animazione, seleziona la pedina dell'oggetto creato, entro 3 m dal Bardo.", phases: [
    voice("creating"),
    gesture("f-create-B", "t", 64, 36, 12),
  ] },
];
