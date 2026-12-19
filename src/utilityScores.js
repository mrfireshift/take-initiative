// Local transparent WebMs. Offsets in 30 fps frames relative to each committed action.
export const utilityScores = [
  { id: "mage-armor", name: "Armatura magica", level: 1, count: 1, variant: "A", party: true, visibleOnly: true, phases: [
    { id: "u-aegis-A", clip: "u-aegis-A", phase: "loop", anchor: "t", side: 440, dpi: 220, frames: 99, at: 3 },
  ] },
  { id: "charm-person", name: "Charme su persone", level: 1, count: 1, perSlot: 1, variant: "C", party: true, visibleOnly: true, phases: [
    { id: "u-familiar-C", clip: "u-familiar-C", phase: "loop", anchor: "t", side: 400, dpi: 160, frames: 80, at: 7, fade: 6, fadeOut: 18, when: "failed" },
  ] },
  { id: "guidance", name: "Guida", level: 0, count: 1, variant: "A", party: true, visibleOnly: true, concentration: true, phases: [
    { id: "u-guide-A", clip: "u-guide-A", phase: "loop", anchor: "t", side: 400, dpi: 160, frames: 60, fade: 12, fadeOut: 7 },
    { id: "u-choose-A", clip: "u-choose-A", phase: "impact", anchor: "t", side: 400, dpi: 160, frames: 33, accent: 12, when: "spend" },
  ] },
  { id: "goodberry", name: "Bacche benefiche", level: 1, count: 1, selfOnly: true, variant: "A", party: true, visibleOnly: true, phases: [
    { id: "u-fruit-A", clip: "u-fruit-A", phase: "cast", anchor: "c", side: 400, dpi: 160, frames: 56, accent: 31 },
    { id: "u-eat-A", clip: "u-eat-A", phase: "impact", anchor: "t", side: 320, dpi: 160, frames: 32, accent: 11, when: "eat" },
  ] },
  { id: "light", name: "Luce", level: 0, count: 1, variant: "A", party: true, visibleOnly: true, phases: [
    { id: "u-kindle-A", clip: "u-kindle-A", phase: "loop", anchor: "t", side: 320, dpi: 160, frames: 60, fade: 12, fadeOut: 6, when: "kindle" },
  ] },
  { id: "detect-magic", name: "Individuazione del magico", level: 1, count: 1, selfOnly: true, concentration: true, variant: "B", party: true, visibleOnly: true, casterOnly: true, phases: [
    { id: "u-scan-B", clip: "u-scan-B", phase: "cast", anchor: "a6", side: 576, dpi: 36, frames: 56, accent: 27 },
    { id: "u-reveal-B", clip: "u-reveal-B", phase: "loop", anchor: "t", side: 320, dpi: 160, frames: 48, fade: 11, when: "reveal" },
  ] },
];
