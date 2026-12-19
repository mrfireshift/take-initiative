// Class features with approved local clips, apart from the spells: they are never listed or cast as one.
// Offsets in 30 fps frames from the activation. The spent die says nothing about the outcome of the roll.
export const featureScores = [
  { id: "bardo-ispirazione-bardica", name: "Ispirazione Bardica", level: 1, count: 1, variant: "B", party: true, visibleOnly: true, excludeSelf: true, phases: [
    { id: "f-voice-B", clip: "f-voice-B", phase: "cast", anchor: "c", side: 480, dpi: 160, frames: 36, accent: 8 },
    { id: "f-gift-B", clip: "f-gift-B", phase: "impact", anchor: "t", side: 480, dpi: 160, frames: 66, at: 12, accent: 28 },
    { id: "f-die-B", clip: "f-die-B", phase: "loop", anchor: "t", side: 400, dpi: 160, frames: 120, at: 62, fade: 12, fadeOut: 7 },
    { id: "f-spent-B", clip: "f-spent-B", phase: "impact", anchor: "t", side: 480, dpi: 160, frames: 42, accent: 11, when: "spend" },
  ] },
];
