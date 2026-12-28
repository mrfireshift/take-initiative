// Local portrait tracks only. The actors come from the already filtered VTT
// event. Each clock starts on its own film's first frame at 30 fps.
const valid = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);
const center = actor => actor?.center;
const film = layer => String(layer?.effectId || "").split("--")[0];
const smooth = (a, b, f) => {
  const x = Math.max(0, Math.min(1, (f - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
const through = (end, point, from = 0) => Array.from({ length: end - from + 1 },
  (_, i) => [i + from, ...point(i + from)]);

// As in monkPose, mirror a left-facing stance first and then rotate. The
// transverse component of a blow keeps its sign when aiming to the left.
function axis(from, to) {
  if (!valid(from) || !valid(to)) return;
  const dx = to.x - from.x, dy = to.y - from.y, distance = Math.hypot(dx, dy);
  if (!(distance > 0) || !Number.isFinite(distance)) return;
  const sign = dx < 0 ? -1 : 1;
  return { sign, offset: (x, y = 0) => [
    (dx * x - sign * dy * y) / distance, (dy * x + sign * dx * y) / distance,
  ] };
}

function track(input, actor, keys, sustain = false) {
  const { event, layer, layers, actors } = input;
  if (!actor?.id || actor.visible === false || (actors && !actors.has(actor.id))
    || layer.slide || layers.some(l => l.slide?.id === actor.id)
    || (!sustain && (layer.restored || /(?:^|:)rehydrate:|^personal:/.test(event.eventId || "")))) return [];
  return [{ id: actor.id, keys, ...(sustain ? { sustain: true } : {}) }];
}

function fade(input, actor, start, end, a, b, hold = end) {
  const keys = through(end, f => [0, 0, a + (b - a) * smooth(start, end, f)]);
  if (hold > end) keys.push([hold, 0, 0, b]);
  return track(input, actor, keys);
}

// Show the departure only when this picture still matches one of the two ends
// of a committed trip. A token moved again since then must stay where it is.
function cross(input, actor, from, to, leave, gone, enter, back) {
  const pos = center(actor);
  if (!valid(pos) || !axis(from, to)) return [];
  const near = point => Math.hypot(point.x - pos.x, point.y - pos.y) < 1;
  if (!near(from) && !near(to)) return [];
  const keys = through(back, f => f <= gone
    ? [from.x - pos.x, from.y - pos.y, 1 - smooth(leave, gone, f)]
    : [0, 0, smooth(enter, back, f)]);
  // Both ends of the change in position must be transparent, even when
  // fading back in starts immediately (Implosione). Keep hard cuts sharp.
  if (gone === enter) keys.splice(gone + 1, 0, [gone + .001, 0, 0, 0]);
  if (enter % 1) keys.splice(back, 0, [enter, 0, 0, 0]);
  if (leave % 1) keys.splice(gone, 0, [leave, from.x - pos.x, from.y - pos.y, 1]);
  const crossing = { from:[from.x,from.y], to:[to.x,to.y], at:(gone+enter)/2 };
  return track(input, actor, keys).map(t => ({ ...t, crossing }));
}

// Monaco 004/010, anatomia.py:83-87. A direct strike and a cross differ
// in angle, share the same damped impulse, and are at rest by frame eight.
const recoil = t => t > 0 && t < 8 ? 3.65 * (t / 1.48) * Math.exp(1 - t / 1.48) * smooth(8, 4, t) : 0;
const monkBlows = new Map([
  ["f-monk-raffica-diretto-A", 9], ["f-monk-raffica-incrocio-A", 10],
  ["f-monk-raffica-diretto-A-arms", 9], ["f-monk-raffica-diretto-A-sway", 9],
  ["f-monk-zanne-A", 9], ["f-monk-aria-A", 18], ["f-monk-palmo-dolore-A", 18],
]);

// Monaco 006 scena.py:101-109. Collapse the strip mask to its mean opacity
// on the 69.47 px portrait disc. Read the same 15 frames backwards on return.
const breath = [1, 1, 1, 0.998983, 0.980806, 0.910535, 0.794627, 0.641212, 0.465708, 0.281615, 0.106533, 0.009924, 0, 0, 0, 0];

function monk(input) {
  const { clip, layer, layers, caster, target, targets, cell } = input;
  const unit = cell / 160;
  const origin = layer.flight?.start || (clip.endsWith("-sway") ? center(targets[0]) : center(caster));
  const direction = axis(origin, layer.flight?.end || center(target));
  const contact = monkBlows.get(clip);
  if (contact != null) {
    if (!direction || !target || target.id === caster?.id) return [];
    // The failed save's pressure film is the signal for a confirmed Air Fist
    // push. The game has already translated the token by the chosen distance.
    if (clip === "f-monk-aria-A" && !layers.some(l => film(l) === "f-monk-spinta-A" && l.targetId === target.id)) return [];
    const angle = clip === "f-monk-raffica-incrocio-A" ? -.415 : .221;
    return track(input, target, through(contact + 8, f => {
      const d = unit * recoil(f - contact);
      return direction.offset(d * Math.cos(angle), d * Math.sin(angle));
    }));
  }
  switch (clip) {
    case "f-monk-dardo-A-shield": {
      // Scudo Solare, Monaco 005:203-208. The triggering blow is at
      // F64. The counterattack's projectile starts four frames later.
      const incoming = axis(center(target), center(caster));
      if (!incoming || !layers.some(l => film(l) === "f-monk-riverbero-A-shield"
        && l.targetId === target.id)) return [];
      return track(input, caster, through(4, f => {
        const d = unit * recoil(f + 4);
        return incoming.offset(d * Math.cos(.221), d * Math.sin(.221));
      }, -4));
    }
    case "f-monk-capogiro-A": {
      // Monaco 010 regia_palmo.reazione and motion.assetto("capogiro").
      // The palm starts at F0. Stars begin at F17 and contact is F18,
      // not F26 (maximum brightness). The palm does not apply another hit.
      if (!direction || !target || target.id === caster?.id) return [];
      return track(input, target, through(27, f => {
        const t = f - 1, impulse = recoil(t);
        const hold = smooth(26, 15, t) * smooth(1, 4, t);
        const z = Math.sin(.363 * t - .23) * Math.exp(-.052 * (t - 3)) * hold;
        const x = impulse * Math.cos(.221) + 6.6 * z;
        const y = impulse * Math.sin(.221) + 2.1 * Math.sin(.65 * t - .18) * hold;
        return [...direction.offset(x * unit, y * unit), 1, 1, direction.sign * -14 * z];
      }));
    }
    case "f-monk-dirotta-A":
    case "f-monk-secondo-arco-A": {
      // Monaco 006 scena.py:167-170. At F44 the 27-frame redirection
      // ends. Finish the same dodge on the longer arc, with no overlap.
      const direct = layers.find(l => film(l) === "f-monk-dirotta-A");
      const arc = layers.find(l => film(l) === "f-monk-secondo-arco-A" && l.targetId === targets[1]?.id);
      const line = axis(center(targets[0]), center(targets[1]));
      if (!line || !direct || !arc || targets.some(t => t.id === caster?.id)) return [];
      const tail = clip === "f-monk-secondo-arco-A";
      if (tail && layer !== arc) return [];
      const keys = through(tail ? 25 : 26, f => {
        const i = f + (tail ? 24 : 17);
        const lean = f === 0 ? 0 : smooth(15, 26, i) * smooth(49, 31, i);
        return [...line.offset(0, 61 * unit * lean), 1, 1, line.sign * 17 * lean];
      }, tail ? 20 : 0);
      if (!tail) keys.push([26.999, ...keys.at(-1).slice(1)]);
      return track(input, caster, keys);
    }
    case "f-monk-ritorno-A":
      // Monaco 007 scena.py:219-227. Already down, then raised once.
      if (!target || target.id === caster?.id) return [];
      return track(input, target, through(64, f => {
        const life = smooth(56, 64, f);
        return [0, 0, .45 + .55 * life, 1, 90 * (1 - life)];
      }));
    case "f-monk-svuota-A":
      return track(input, caster, [[0, 0, 0, 1], ...breath.map((a, i) => [17 + i, 0, 0, a]), [52, 0, 0, 0]]);
    case "f-monk-inspira-A":
      return track(input, caster, [[0, 0, 0, 0], ...breath.map((_, i) => [10 + i, 0, 0, breath[15 - i]])]);
    case "f-monk-scompare-A": return fade(input, caster, 23, 26, 1, 0, 46);
    case "f-monk-riappare-A": return fade(input, caster, 5, 8, 0, 1);
    case "f-monk-parte-A": {
      const land = layers.find(l => film(l) === "f-monk-arriva-A");
      return cross(input, caster, layer.center, land?.center, 23, 26, 39, 42);
    }
    default: return [];
  }
}

// Warlock 001–003. Hard cuts are intentional in these scores. Hold the
// last alpha until the picture disappears or its live loop takes over.
function cut(input, actor, at, before, after, end = at) {
  const keys = [[0, 0, 0, before], [at - .001, 0, 0, before], [at, 0, 0, after]];
  if (end > at) keys.push([end, 0, 0, after]);
  return track(input, actor, keys);
}

function steady(input, actor, value) {
  return input.layer.persistent === true
    ? track(input, actor, [[0, 0, 0, value], [1, 0, 0, value]], true) : [];
}

function warlock(input) {
  const { clip, layer, layers, caster, target, cell } = input;
  switch (clip) {
    case "f-hurl-A": return cut(input, target, 13, 1, 0, 80);
    case "f-hurl-scar-A": return steady(input, target, 0);
    case "f-hurl-back-A": return cut(input, target, 14, 0, 1);
    case "f-shadows-close-A": return cut(input, caster, 26, 1, 0, 46);
    case "f-shadows-open-A":
    case "f-shadows-open-A-misty": return cut(input, caster, 7, 0, 1);
    case "f-misty-puff-A": return cut(input, caster, 9, 1, 0, 46);
    case "f-vessel-A": return cut(input, caster, 14, 1, 0, 56);
    case "f-vessel-ends-A": return cut(input, caster, 22, 0, 1);
    case "f-searing-A": return fade(input, caster, 18, 24, .45, 1);
    case "f-specter-A": return fade(input, target, 34, 42, .45, 0, 66);
    case "f-plunge-leaves-A": return cut(input, caster, 16, 1, 0, 48);
    case "f-plunge-leaves-A-ally": return cut(input, target, 16, 1, 0, 48);
    case "f-relentless-leaves-A": {
      const land = layers.find(l => film(l) === "f-relentless-lands-A");
      return cross(input, caster, layer.center, land?.center, 11.999, 12, 29.999, 30);
    }
    case "f-repelling-A": {
      // Only a confirmed manual repulsion. A measured transfer has already
      // moved the token. Warlock 003, scene F30–40, two cells, clip from F22.
      if (layer.manualPush !== true || target?.id === caster?.id) return [];
      const line = axis(center(caster), center(target));
      if (!line) return [];
      const keys = through(18, f => line.offset(2 * cell * smooth(8, 18, f)));
      keys.push([39, ...line.offset(2 * cell)], [40, 0, 0]);
      return track(input, target, keys);
    }
    default: return [];
  }
}

const bladeContacts = new Map([
  ["f-rogue-stocco-A", 16], ["f-rogue-lama-mischia-A", 40],
  ["f-rogue-lama-lancio-A", 50], ["f-rogue-lama-seconda-A", 61],
]);

function rogue(input) {
  const { clip, layer, caster, target, cell } = input;
  // Ladro 012–013. The weapon owns the recoil. The wound and the
  // psychic pulse may be admitted alongside it but never strike again.
  const contact = bladeContacts.get(clip);
  const line = axis(center(caster), center(target));
  if (contact != null) {
    if (!line) return [];
    return track(input, target, through(contact + 9, f => {
      const t = f - contact;
      return line.offset(.069 * cell * smooth(0, 2, t) * (1 - smooth(2, 9, t)));
    }));
  }
  switch (clip) {
    // Ladro 008, two distinct finishing motions.
    case "f-rogue-agguato-A":
    case "f-rogue-mortale-A": {
      if (!line) return [];
      const mortal = clip === "f-rogue-mortale-A";
      const hit = mortal ? 16 : 13;
      return track(input, target, through(hit + 8, f => {
        const t = f - hit;
        return line.offset(.06 * cell * smooth(-1, 2, t) * (1 - smooth(2, 8, t)),
          (mortal ? .086 : -.021) * cell * smooth(0, 3, t) * (1 - smooth(3, 7, t)));
      }));
    }
    case "f-rogue-cammino-entra-A": return fade(input, caster, 10, 22, 1, .51, 48);
    case "f-rogue-cammino-ciclo-A": return steady(input, caster, .51);
    case "f-rogue-cammino-fine-A": return fade(input, caster, 6, 18, .51, 1);
    // Percezione 012. Only the original portrait is dimmed here. The
    // displaced reflections are already drawn locally by roguePortrait.
    case "f-rogue-mente-entra-A": return fade(input, target, 2, 13, 1, .58, 48);
    case "f-rogue-mente-ciclo-A": return steady(input, target, .58);
    case "f-rogue-mente-fine-A": return fade(input, target, 8, 18, .58, 1);
    case "f-rogue-velo-entra-A": return fade(input, caster, 47, 50, 1, 0, 54);
    case "f-rogue-velo-esce-A": return fade(input, caster, 1, 5, 0, 1);
    case "f-rogue-passo-A":
      return cross(input, caster, layer.source, layer.destination, 7, 16, 23, 34);
    default: return [];
  }
}

function wizardJump(input) {
  // Mago 001 scena.py:101–111. The order of the pairs in wizardMotion
  // identifies the mage first, then the consenting ally for a real swap.
  const { layers, layer, caster, targets } = input;
  const starts = layers.filter(l => film(l) === "f-wizard-scambio-parte-A-jump");
  const ends = layers.filter(l => film(l) === "f-wizard-scambio-arriva-A-jump");
  if (layer !== starts[0] || starts.length !== ends.length) return [];
  const travelers = starts.length === 2 && targets.length === 1 ? [caster, targets[0]] : [caster];
  return travelers.flatMap((actor, i) => {
    const pos = center(actor), from = starts[i].center, to = ends[i].center;
    if (!valid(pos) || !valid(from) || !valid(to) || !axis(from, to)) return [];
    if (Math.min(Math.hypot(pos.x - from.x, pos.y - from.y), Math.hypot(pos.x - to.x, pos.y - to.y)) >= 1) return [];
    const dx = from.x - pos.x, dy = from.y - pos.y;
    return track(input, actor, [[0, dx, dy], [9.999, dx, dy], [10, dx, dy, 0], [11, 0, 0, 0],
      [22.999, 0, 0, 0], [23, 0, 0, 1]]);
  });
}

export function arcaneMotion({ event = {}, layer = {}, clip = film(layer), layers = [layer],
  actors, caster, target, targets = [], cell } = {}) {
  if (!clip?.startsWith("f-") || !(cell > 0) || !Number.isFinite(cell)) return [];
  const same = l => film(l) === clip && l.targetId === layer.targetId;
  if (layers.includes(layer) && layers.find(same) !== layer) return [];
  if (layer.targetId) target = actors ? actors.get(layer.targetId) : target?.id === layer.targetId
    ? target : targets.find(t => t.id === layer.targetId);
  const input = { event, layer, clip, layers, actors, caster, target, targets, cell };
  if (clip.startsWith("f-monk-")) return monk(input);
  if (clip.startsWith("f-rogue-")) return rogue(input);
  if (clip === "f-wizard-scambio-parte-A-jump") return wizardJump(input);
  // Stregone 002. Gale already owns a slide. Only the two teleports
  // change a portrait. The arrival film of the hound has no token yet.
  if (clip === "f-shadow-walk-leaves-A" || clip === "f-implosion-A") {
    const shadow = clip === "f-shadow-walk-leaves-A";
    const land = layers.find(l => film(l) === (shadow ? "f-shadow-walk-lands-A" : "f-implosion-lands-A"));
    return shadow ? cross(input, caster, layer.center, land?.center, 26, 29, 41, 44)
      : cross(input, caster, layer.center, land?.center, 10, 11, 11, 14);
  }
  return warlock(input);
}
