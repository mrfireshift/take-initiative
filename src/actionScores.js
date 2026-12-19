// Transparent modules. Local frame markers stay in their native 30 or 60 fps.
function phase(name, kind, anchor, side, dpi, frames, options = {}) {
  const clip = "u-" + name;
  return { id: clip, clip, phase: kind, anchor, side, dpi, frames, ...options };
}
function score(id, name, level, variant, phases, extra = {}) {
  return { id, name, level, variant, count: 1, party: true, visibleOnly: true, phases, ...extra };
}
export const actionScores = [
  score("fire-bolt", "Dardo di fuoco", 0, "A", [
    phase("cinder-A", "cast", "flight", 288, 144, 30, { width: 576, anchorX: 288, fade: 2 }),
    phase("touch-A", "impact", "t", 432, 144, 31, { accent: 5, when: "struck" }),
  ]),
  score("produce-flame", "Produrre fiamma", 0, "C", [
    phase("palm-C", "loop", "c", 432, 144, 60, { fade: 9, fadeOut: 5 }),
    phase("cinder-C", "cast", "flight", 288, 144, 30, { width: 576, anchorX: 288, fade: 2 }),
    phase("touch-C", "impact", "t", 432, 144, 31, { accent: 5, when: "struck" }),
  ], { selfDefault: true }),
  score("shocking-grasp", "Stretta folgorante", 0, "Unica", [
    phase("reach-A", "travel", "ray", 432, 216, 29, { width: 648, distance: 216, fps: 60, accent: 14 }),
    phase("clutch-A", "impact", "t", 528, 264, 44, { fps: 60, at: 7, accent: 4, when: "struck" }),
  ]),
  score("magic-missile", "Dardo incantato", 1, "A", [
    phase("dart-A", "travel", "ray", 240, 120, 28, { width: 960, distance: 720, accent: 15 }),
    phase("glass-A", "impact", "t", 400, 160, 24, { at: 12, accent: 3 }),
    phase("parry-A", "impact", "t", 480, 160, 33, { at: 10, accent: 5, id: "u-block-A" }),
  ], { count: 3, perSlot: 1 }),
  score("shield", "Scudo", 1, "A", [
    phase("guard-A", "loop", "c", 400, 200, 72, { fade: 5, fadeOut: 7 }),
    phase("parry-A", "impact", "c", 480, 160, 33, { accent: 5, when: "parry" }),
  ], { selfOnly: true }),
  score("entangle", "Intralciare", 1, "R", [
    phase("sprout-R", "cast", "z2", 600, 100, 42, { layer: "MAP", accent: 16 }),
    phase("briar-R", "loop", "z2", 600, 100, 72, { layer: "MAP", at: 42, fadeOut: 19 }),
    phase("snare-R", "cast", "t", 400, 160, 28, { at: 9, accent: 11, when: "failed" }),
    phase("thorn-R", "loop", "t", 400, 160, 72, { at: 37, when: "failed", fadeOut: 13 }),
  ], { areaTargets: true, count: 16, concentration: true }),
  score("fog-cloud", "Nube di nebbia", 1, "R", [
    // Keep the opaque zone below the vapor. The host still masks sight and manual fog.
    phase("bank-R", "loop", "z4", 560, 58, 192, { fps: 60, layer: "NOTE", fade: 36, fadeOut: 15 }),
  ], { pointOnly: true, concentration: true }),
  score("grease", "Unto", 1, "A", [
    phase("spill-A", "cast", "z1", 512, 200, 22, { layer: "MAP" }),
    phase("oil-A", "loop", "z1", 512, 200, 96, { layer: "MAP", at: 22, fadeOut: 12 }),
    phase("slip-A", "impact", "t", 320, 160, 22, { at: 10, when: "slip" }),
  ], { areaTargets: true, count: 4 }),
];
