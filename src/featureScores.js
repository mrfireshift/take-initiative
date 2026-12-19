// Class features with approved local clips, apart from the spells: they are never listed or cast as one.
// Offsets in 30 fps frames from the activation. The spent die says nothing about the outcome of the roll.
const own = { level: 1, count: 1, variant: "B", party: true, visibleOnly: true };
const gesture = (clip, anchor, frames, accent, at = 0, more = {}) =>
  ({ id: clip, clip, phase: "impact", anchor, side: 480, dpi: 160, frames, accent, ...(at ? { at } : {}), ...more });
const held = (clip, anchor, at, fadeOut = 9) =>
  ({ id: clip, clip, phase: "loop", anchor, side: 400, dpi: 160, frames: 120, at, fade: 10, fadeOut });
// The Bard's voice opens other features too: the same clip, with an id of its own in each score.
const voice = (use) => ({ id: `f-voice-B-${use}`, clip: "f-voice-B", phase: "cast", anchor: "c", side: 480, dpi: 160, frames: 36, accent: 8 });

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
];
