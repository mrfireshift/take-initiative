// Portrait opacity from class-features/arte/*/*/src/scena.py, in frames of
// the admitted clip. Never synthesize a missing token, a destination or a hit.
const fade = (f, start, end, a, b) => {
  if (f <= start) return a;
  if (f >= end) return b;
  const t = (f - start) / (end - start);
  return a + (b - a) * t * t * (3 - 2 * t);
};

function opacity(actor, last, at) {
  if (!actor?.id || actor.visible === false) return [];
  return [{ id: actor.id, keys: Array.from({ length: last + 1 }, (_, f) => [f, 0, 0, at(f)]) }];
}

function cut(actor, frame, from, to) {
  if (!actor?.id || actor.visible === false) return [];
  return [{ id: actor.id, keys: [[0, 0, 0, from], [frame - .001, 0, 0, from], [frame, 0, 0, to]] }];
}

// One curve on the departure layer covers both clips, including their overlap.
// The game already owns the teleport, grid snap and actual visibility. Frames
// are relative to each traveller's departure, including the ally's 3f delay.
const crossings = new Map([
  ["f-charge-leaves-A", [6, 9, 17, 21]],    // guerriero/002:90–92
  ["f-leap-leaves-A", [6, 10, 21, 25]],     // barbaro/004:90–93
  ["f-distant-leaves-A", [4, 7, 9, 13]],    // ranger/003:120–124
  ["f-misty-leaves-A", [9, 12, 22, 26]],    // ranger/003:109–114
  ["f-misty-leaves-A-paired", [9, 12, 22, 26]],
  ["f-misty-leaves-A-ally", [9, 12, 22, 26]],
]);

// guerriero/002:75–78. Only the individually confirmed manual push can
// illustrate the three-cell contact. A measured push already moved the token.
function push(caster, target, cell) {
  if (!target?.id || !caster?.id || target.visible === false || caster.visible === false || !(cell > 0) || !Number.isFinite(cell)) return [];
  const dx = target.center?.x - caster.center?.x, dy = target.center?.y - caster.center?.y;
  const distance = Math.hypot(dx, dy);
  if (!(distance > 0) || !Number.isFinite(distance)) return [];
  const keys = [[0, 0, 0], [8, 0, 0]];
  for (let frame = 9; frame <= 32; frame++) {
    const r = fade(frame, 8, 32, 0, 3 * cell) / distance;
    keys.push([frame, dx * r, dy * r]);
  }
  keys.push([33, 0, 0]);
  return [{ id: target.id, keys }];
}

export function martialMotion({ event, layer, clip, actors, caster, target, targets = [], cell }) {
  // A restored loop holds the current state without replaying the entrance.
  if (clip === "f-ethereal-held-A") {
    return caster?.id && caster.visible !== false
      ? [{ id: caster.id, keys: [[0, 0, 0, .58], [1, 0, 0, .58]], sustain: true }]
      : [];
  }
  if (layer?.slide || String(event?.eventId || "").startsWith("rehydrate:")) return [];
  function recipient() {
    const id = layer?.targetId || target?.id || targets[0]?.id;
    if (!id || id === (event?.casterId || caster?.id) || (event?.targetIds && !event.targetIds.includes(id))) return;
    if (actors) return actors.get(id);
    return target?.id === id ? target : targets.find(t => t?.id === id);
  }
  if (layer?.manualPush === true && /^f-pushing-A-attacco-con-spinta(?:-adept|-technique)?$/.test(clip))
    return push(caster, recipient(), cell);
  const trip = crossings.get(clip);
  if (trip) {
    const [a, b, c, d] = trip;
    const traveller = clip.endsWith("-ally") ? recipient() : caster;
    return opacity(traveller, d, f => f <= b ? fade(f, a, b, 1, 0) : fade(f, c, d, 0, 1));
  }
  switch (clip) {
    // ranger/003:96–99. The return falls beyond the departure film's end.
    // Separate tracks meet at frame 24, only if both clips actually ran.
    case "f-disperse-leaves-A": return opacity(caster, 24, f => fade(f, 9, 12, 1, 0));
    case "f-disperse-lands-A": return opacity(caster, 20, f => fade(f, 16, 20, 0, 1));
    // ranger/001:81–86. The loop takes over at frame 36.
    case "f-ethereal-A": return opacity(caster, 36, f => fade(f, 10, 22, 1, .58));
    case "f-ethereal-ends-A": return opacity(caster, 16, f => fade(f, 6, 16, .58, 1));
    // ranger/003:125–129. The attacker is only a facing reference.
    case "f-spectral-guard-A":
      return opacity(caster, 26, f => f <= 8 ? fade(f, 3, 8, 1, .58) : fade(f, 18, 26, .58, 1));
    // guerriero/002:62,99. Only the failed save has this impact. The
    // confirmed exile owns the interval between these independent events.
    case "f-arrow-banish-A": return opacity(recipient(), 49, f => fade(f, 22, 25, 1, 0));
    case "f-arrow-banish-back-A": return opacity(recipient(), 14, f => fade(f, 10, 14, 0, 1));
    // warlock/007:128–143 (Ranger 006). A cut on the companion, no fade.
    // On dismissal the companion is normally already gone: no proxy.
    case "f-acero-entra-A": return cut(recipient(), 10, 0, 1);
    case "f-acero-fine-A": return cut(recipient(), 12, 1, 0);
    default: return [];
  }
}
