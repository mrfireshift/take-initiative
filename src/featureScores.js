// Class features with approved local clips, apart from the spells: they are never listed or cast as one.
// Offsets in 30 fps frames from the activation. The spent die says nothing about the outcome of the roll.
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
];
