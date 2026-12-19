// Approved transparent modules. All times and offsets are local 30 fps frames.
export const encounterScores = [
  {id: "hunters-mark", name: "Marchio del cacciatore", level: 1, variant: "R", party: true, encounter: "mark", count: 1, concentration: true, phases: [
    {id: "v-mark-write-R", clip: "v-mark-write-R", phase: "cast", anchor: "t", side: 480, dpi: 320, frames: 24, size: 0.917, accent: 10},
    {id: "v-mark-sign-R", clip: "v-mark-sign-R", phase: "loop", anchor: "t", side: 480, dpi: 320, frames: 84, at: 24, size: 0.917, fadeOut: 7},
    {id: "v-mark-strike-R", clip: "v-mark-strike-R", phase: "impact", anchor: "t", side: 480, dpi: 320, frames: 22, when: "hit", size: 0.917, accent: 4},
  ] },
  {id: "inflict-wounds", name: "Infliggi ferite", level: 1, variant: "R", party: true, encounter: "inflict", count: 1, phases: [
    {id: "v-inflict-rend-R", clip: "v-inflict-rend-R", phase: "impact", anchor: "t", side: 320, dpi: 160, frames: 48, accent: 27},
  ] },
  {id: "faerie-fire", name: "Luminescenza", level: 1, variant: "C", party: true, encounter: "faerie", count: 64, areaTargets: true, concentration: true, phases: [
    {id: "v-faerie-volume-C", clip: "v-faerie-volume-C", phase: "cast", anchor: "z2", side: 600, dpi: 130, frames: 46, accent: 19},
    {id: "v-faerie-outline-C", at: 9, clip: "v-faerie-outline-C", phase: "loop", anchor: "t", side: 320, dpi: 160, frames: 60, fade: 10, fadeOut: 14},
  ] },
  {id: "moonbeam", name: "Bagliore lunare", level: 2, variant: "R", party: true, encounter: "moonbeam", count: 1, pointOnly: true, concentration: true, phases: [
    {id: "v-moonbeam-luna-R", clip: "v-moonbeam-luna-R", phase: "loop", anchor: "z1", side: 544, dpi: 136, frames: 90, fade: 12},
    {id: "v-moonbeam-ghost-R", clip: "v-moonbeam-ghost-R", phase: "impact", anchor: "t", side: 320, dpi: 160, frames: 35, when: "pulse", accent: 11},
  ] },
  {id: "hellish-rebuke", name: "Intimorire infernale", level: 1, variant: "A", party: true, encounter: "rebuke", count: 1, phases: [
    {id: "v-rebuke-retort-A", clip: "v-rebuke-retort-A", phase: "impact", anchor: "t", side: 432, dpi: 144, frames: 39, accent: 11},
  ] },
  {id: "darkness", name: "Oscurità", level: 2, variant: "C", party: true, encounter: "dark", count: 1, pointOnly: true, concentration: true, phases: [
    {id: "v-dark-umbra-C", clip: "v-dark-umbra-C", phase: "loop", anchor: "z3", side: 600, dpi: 75, frames: 105, fade: 17, fadeOut: 14},
  ] },
  {id: "hypnotic-pattern", name: "Trama Ipnotica", level: 3, variant: "B", party: true, encounter: "pattern", count: 64, areaTargets: true, concentration: true, phases: [
    {id: "v-pattern-pattern-B", clip: "v-pattern-pattern-B", phase: "cast", anchor: "z3", side: 768, dpi: 96, frames: 86, accent: 24},
    {id: "v-pattern-trance-B", clip: "v-pattern-trance-B", phase: "loop", anchor: "t", side: 384, dpi: 192, frames: 84, at: 32, fade: 26, fadeOut: 6},
  ] },
  {id: "xanathar-colpo-dello-zefiro", name: "Colpo dello Zefiro", level: 1, variant: "A", party: true, encounter: "zephyr", count: 1, selfOnly: true, concentration: true, phases: [
    {id: "v-zephyr-cut-A", clip: "v-zephyr-cut-A", phase: "impact", anchor: "c", side: 432, dpi: 144, frames: 33, when: "hit", accent: 12},
    {id: "v-zephyr-miss-A", clip: "v-zephyr-miss-A", phase: "impact", anchor: "c", side: 432, dpi: 144, frames: 33, when: "miss", accent: 12},
    {id: "v-zephyr-run-A", clip: "v-zephyr-run-A", phase: "impact", anchor: "c", side: 280, dpi: 112, frames: 54, width: 672, anchorX: 530.88, when: "move", fade: 6, fadeOut: 12, stop: 46},
  ] },
  {id: "spiritual-weapon", name: "Arma spirituale", level: 2, variant: "A", party: true, encounter: "spirit", count: 1, pointOnly: true, phases: [
    {id: "v-spirit-spirit-A", clip: "v-spirit-spirit-A", phase: "loop", anchor: "root", side: 408, dpi: 136, frames: 48, offset: 37, fade: 8},
    {id: "v-spirit-spirit-cut-A", clip: "v-spirit-spirit-cut-A", phase: "impact", anchor: "root", side: 432, dpi: 144, frames: 33, when: "hit", accent: 12},
    {id: "v-spirit-spirit-hit-A", clip: "v-spirit-spirit-hit-A", phase: "impact", anchor: "t", side: 320, dpi: 128, frames: 26, at: 7, when: "hit", accent: 5},
    {id: "v-spirit-spirit-miss-A", clip: "v-spirit-spirit-miss-A", phase: "impact", anchor: "root", side: 432, dpi: 144, frames: 33, when: "miss", accent: 12},
  ] },
  {id: "phb2014-punizione-incandescente", name: "Punizione Incandescente", level: 1, variant: "R", party: true, encounter: "smite", count: 1, selfOnly: true, concentration: true, phases: [
    {id: "v-smite-ready-R", clip: "v-smite-ready-R", phase: "loop", anchor: "c", side: 408, dpi: 136, frames: 48, offset: 22, fade: 6},
    {id: "v-smite-swing-R", clip: "v-smite-swing-R", phase: "impact", anchor: "c", side: 432, dpi: 144, frames: 33, when: "hit", fadeOut: 6, stop: 23, accent: 12},
    {id: "v-smite-ignite-R", clip: "v-smite-ignite-R", phase: "impact", anchor: "t", side: 432, dpi: 144, frames: 30, at: 11, when: "hit", offset: 5, fade: 1, stop: 25, accent: 1},
    {id: "v-smite-ember-R", clip: "v-smite-ember-R", phase: "impact", anchor: "t", side: 440, dpi: 176, frames: 25, at: 11, when: "hit", offset: 4, fade: 1, stop: 21, accent: 1},
    {id: "v-smite-burn-R", clip: "v-smite-burn-R", phase: "loop", anchor: "t", side: 432, dpi: 144, frames: 60, at: 12, when: "hit", fade: 9, fadeOut: 12},
    {id: "v-smite-flare-R", clip: "v-smite-flare-R", phase: "impact", anchor: "t", side: 440, dpi: 176, frames: 23, when: "flare", accent: 5},
  ] },
  {id: "lesser-restoration", name: "Ristorare inferiore", level: 2, variant: "R", party: true, encounter: "lesser", count: 1, phases: [
    {id: "v-lesser-absolve-R", clip: "v-lesser-absolve-R", phase: "impact", anchor: "t", side: 520, dpi: 208, frames: 46, accent: 15},
  ] },
  {id: "bane", name: "Anatema", level: 1, variant: "R", party: true, encounter: "bane", count: 3, perSlot: 1, concentration: true, phases: [
    {id: "v-bane-blight-R", clip: "v-bane-blight-R", phase: "cast", anchor: "t", side: 400, dpi: 160, frames: 55, accent: 17},
    {id: "v-bane-debt-R", clip: "v-bane-debt-R", phase: "loop", anchor: "t", side: 400, dpi: 160, frames: 54, at: 31, fade: 16},
    {id: "v-bane-levy-R", clip: "v-bane-levy-R", phase: "impact", anchor: "t", side: 400, dpi: 160, frames: 26, when: "roll", accent: 8},
  ] },
  {id: "phb2014-duello-obbligato", name: "Duello Obbligato", level: 1, variant: "R", party: true, encounter: "duel", count: 1, concentration: true, phases: [
    {id: "v-duel-bindsteel-R", clip: "v-duel-bindsteel-R", phase: "loop", anchor: "t", side: 480, dpi: 320, frames: 96, fade: 4, fadeOut: 13},
    {id: "v-duel-bindsteel-R-c", clip: "v-duel-bindsteel-R", phase: "loop", anchor: "c", side: 480, dpi: 320, frames: 96, fade: 4, fadeOut: 13},
  ] },
  {id: "sanctuary", name: "Santuario", level: 1, variant: "R", party: true, encounter: "sanctuary", count: 1, phases: [
    {id: "v-sanctuary-haven-R", clip: "v-sanctuary-haven-R", phase: "loop", anchor: "t", side: 480, dpi: 192, frames: 90, fade: 11, fadeOut: 8},
    {id: "v-sanctuary-avert-R", clip: "v-sanctuary-avert-R", phase: "impact", anchor: "t", side: 400, dpi: 160, frames: 31, when: "avert", accent: 11},
  ] },
  {id: "revivify", name: "Rinascita", level: 3, variant: "R", party: true, encounter: "revivify", count: 1, phases: [
    {id: "v-revivify-homecoming-R", clip: "v-revivify-homecoming-R", phase: "impact", anchor: "t", side: 640, dpi: 160, frames: 122, accent: 60},
  ] },
  {id: "protection-from-poison", name: "Protezione dai veleni", level: 2, variant: "A", party: true, encounter: "ward", count: 1, phases: [
    {id: "v-ward-filter-A", clip: "v-ward-filter-A", phase: "impact", anchor: "t", side: 400, dpi: 160, frames: 43, when: "clean", accent: 12},
    {id: "v-ward-aegis-A", clip: "v-ward-aegis-A", phase: "loop", anchor: "t", side: 400, dpi: 160, frames: 84, fade: 13, fadeOut: 9},
  ] },
  {id: "beacon-of-hope", name: "Faro di Speranza", level: 3, variant: "A", party: true, encounter: "hope", count: 64, areaTargets: true, concentration: true, phases: [
    {id: "v-hope-kindle-A", clip: "v-hope-kindle-A", phase: "cast", anchor: "t", side: 480, dpi: 160, frames: 37, accent: 8},
    {id: "v-hope-vigil-A", clip: "v-hope-vigil-A", phase: "loop", anchor: "t", side: 480, dpi: 160, frames: 120, at: 9, fade: 12, fadeOut: 13},
  ] },
  {id: "blindness-deafness", name: "Cecità/Sordità", level: 2, variant: "A", party: true, encounter: "blind", count: 1, perSlot: 1, phases: [
    {id: "v-blind-eclipse-A", clip: "v-blind-eclipse-A", phase: "cast", anchor: "t", side: 480, dpi: 192, frames: 39, accent: 12},
    {id: "v-blind-blindfold-A", clip: "v-blind-blindfold-A", phase: "loop", anchor: "t", side: 320, dpi: 160, frames: 72, at: 24, fade: 12, fadeOut: 10},
    {id: "v-blind-still-A", clip: "v-blind-still-A", phase: "impact", anchor: "t", side: 480, dpi: 192, frames: 39, when: "deaf", accent: 12},
    {id: "v-blind-deafened-A", clip: "v-blind-deafened-A", phase: "loop", anchor: "t", side: 320, dpi: 160, frames: 72, at: 23, when: "deaf", fade: 12, fadeOut: 10},
  ] },
  {id: "bestow-curse", name: "Scagliare maledizione", level: 3, variant: "A", party: true, encounter: "curse", count: 1, concentration: true, phases: [
    {id: "v-curse-brand-A", clip: "v-curse-brand-A", phase: "cast", anchor: "t", side: 480, dpi: 192, frames: 50, accent: 12},
    {id: "v-curse-blight-A", clip: "v-curse-blight-A", phase: "loop", anchor: "t", side: 352, dpi: 176, frames: 84, at: 25, fade: 12, fadeOut: 10},
    {id: "v-curse-stifle-A", clip: "v-curse-stifle-A", phase: "impact", anchor: "t", side: 384, dpi: 192, frames: 32, when: "stifle", accent: 8},
    {id: "v-curse-thorn-A", clip: "v-curse-thorn-A", phase: "impact", anchor: "t", side: 440, dpi: 176, frames: 27, when: "thorn", accent: 5},
  ] },
  {id: "calm-emotions", name: "Calmare emozioni", level: 2, variant: "A", party: true, encounter: "calm", count: 64, areaTargets: true, concentration: true, phases: [
    {id: "v-calm-ebb-A", clip: "v-calm-ebb-A", phase: "cast", anchor: "z4", side: 720, dpi: 72, frames: 63, accent: 18},
    {id: "v-calm-cool-A", clip: "v-calm-cool-A", phase: "loop", anchor: "t", side: 320, dpi: 160, frames: 90, at: 19, size: 1.11, fade: 12, fadeOut: 10},
    {id: "v-calm-hush-A", clip: "v-calm-hush-A", phase: "loop", anchor: "t", side: 320, dpi: 160, frames: 90, at: 19, when: "truce", size: 1.11, fade: 12, fadeOut: 10},
  ] },
  {id: "daylight", name: "Luce diurna", level: 3, variant: "A", party: true, encounter: "day", count: 1, pointOnly: true, phases: [
    {id: "v-day-rise-A", clip: "v-day-rise-A", phase: "cast", anchor: "site", side: 576, dpi: 96, frames: 46, accent: 9},
    {id: "v-day-zenith-A", clip: "v-day-zenith-A", phase: "loop", anchor: "site", side: 400, dpi: 80, frames: 90, at: 16, fade: 12},
    {id: "v-day-lift-A", clip: "v-day-lift-A", phase: "impact", anchor: "z3", side: 600, dpi: 80, frames: 37, when: "dispel", accent: 5},
  ] },
  {id: "glyph-of-warding", name: "Glifo di interdizione", level: 3, variant: "A", party: true, encounter: "glyph", count: 1, pointOnly: true, phases: [
    {id: "v-glyph-seal-A", clip: "v-glyph-seal-A", phase: "impact", anchor: "site", side: 640, dpi: 256, frames: 37, when: "trigger", accent: 16},
    {id: "v-glyph-fire-A", clip: "v-glyph-fire-A", phase: "impact", anchor: "z4", side: 720, dpi: 72, frames: 47, at: 16, when: "fire", accent: 7},
    {id: "v-glyph-shock-A", clip: "v-glyph-shock-A", phase: "impact", anchor: "z4", side: 720, dpi: 72, frames: 31, at: 16, when: "shock", accent: 7},
    {id: "v-glyph-ice-A", clip: "v-glyph-ice-A", phase: "impact", anchor: "z4", side: 720, dpi: 72, frames: 42, at: 16, when: "ice", accent: 7},
    {id: "v-glyph-acid-A", clip: "v-glyph-acid-A", phase: "impact", anchor: "z4", side: 720, dpi: 72, frames: 45, at: 16, when: "acid", accent: 7},
    {id: "v-glyph-peal-A", clip: "v-glyph-peal-A", phase: "impact", anchor: "z4", side: 720, dpi: 72, frames: 38, at: 16, when: "peal", accent: 7},
    {id: "v-glyph-release-A", clip: "v-glyph-release-A", phase: "impact", anchor: "site", side: 480, dpi: 160, frames: 32, at: 18, when: "stored", accent: 5},
  ] },
  {id: "phb2014-punizione-collerica", name: "Punizione Collerica", level: 1, variant: "A", party: true, encounter: "wrath", count: 1, selfOnly: true, concentration: true, phases: [
    {id: "v-wrath-wrath-A", clip: "v-wrath-wrath-A", phase: "loop", anchor: "c", side: 408, dpi: 136, frames: 48, offset: 37, fade: 6},
    {id: "v-wrath-wrath-cut-A", clip: "v-wrath-wrath-cut-A", phase: "impact", anchor: "c", side: 432, dpi: 144, frames: 33, when: "hit", fadeOut: 9, accent: 12},
    {id: "v-wrath-wrath-hit-A", clip: "v-wrath-wrath-hit-A", phase: "impact", anchor: "t", side: 320, dpi: 128, frames: 26, at: 7, when: "hit", accent: 5},
    {id: "v-wrath-fear-A", clip: "v-wrath-fear-A", phase: "loop", anchor: "t", side: 360, dpi: 144, frames: 54, at: 13, when: "hit", fade: 5, fadeOut: 7},
  ] },
  {id: "phb2014-punizione-tonante", name: "Punizione Tonante", level: 1, variant: "A", party: true, encounter: "thunder", count: 1, selfOnly: true, concentration: true, phases: [
    {id: "v-thunder-thunder-A", clip: "v-thunder-thunder-A", phase: "loop", anchor: "c", side: 408, dpi: 136, frames: 48, offset: 37, fade: 6},
    {id: "v-thunder-thunder-cut-A", clip: "v-thunder-thunder-cut-A", phase: "impact", anchor: "c", side: 432, dpi: 144, frames: 33, when: "hit", fadeOut: 9, accent: 12},
    {id: "v-thunder-thunder-hit-A", clip: "v-thunder-thunder-hit-A", phase: "impact", anchor: "t", side: 448, dpi: 128, frames: 26, at: 7, when: "hit", accent: 5},
    {id: "v-thunder-evade-A", clip: "v-thunder-evade-A", phase: "impact", anchor: "c", side: 432, dpi: 144, frames: 33, when: "miss", accent: 12},
  ] },
  {id: "branding-smite", name: "Punizione Marchiante", level: 2, variant: "A", party: true, encounter: "brand", count: 1, selfOnly: true, concentration: true, phases: [
    {id: "v-brand-brand-A", clip: "v-brand-brand-A", phase: "loop", anchor: "c", side: 408, dpi: 136, frames: 48, offset: 37, fade: 6},
    {id: "v-brand-brand-cut-A", clip: "v-brand-brand-cut-A", phase: "impact", anchor: "c", side: 432, dpi: 144, frames: 33, when: "hit", fadeOut: 9, accent: 12},
    {id: "v-brand-brand-hit-A", clip: "v-brand-brand-hit-A", phase: "impact", anchor: "t", side: 320, dpi: 128, frames: 26, at: 7, when: "hit", accent: 5},
    {id: "v-brand-beacon-A", clip: "v-brand-beacon-A", phase: "loop", anchor: "t", side: 360, dpi: 144, frames: 54, at: 12, when: "hit", fade: 5, fadeOut: 7},
  ] },
  {id: "magic-weapon", name: "Arma magica", level: 2, variant: "A", party: true, encounter: "magic", count: 1, concentration: true, phases: [
    {id: "v-magic-magic-A", clip: "v-magic-magic-A", phase: "loop", anchor: "t", side: 408, dpi: 136, frames: 48, offset: 37, fade: 6},
    {id: "v-magic-magic-cut-A", clip: "v-magic-magic-cut-A", phase: "impact", anchor: "c", side: 432, dpi: 144, frames: 33, when: "hit", accent: 12},
  ] },
];
