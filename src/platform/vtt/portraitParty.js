const at = (p, q) => Math.hypot(p?.x-q?.x, p?.y-q?.y) < 1;
const ease = t => {
  const u = Math.max(0, Math.min(1, t));
  return u*u*(3-2*u);
};
const frames = (n, sample) => Array.from({ length:n }, (_,f) => [f,...sample(f)]);

// spatial-family/017, scenes.py::door. The actors disappear over five
// frames ending at F27 and return F33–37. The first film starts at F8.
// The game transports both tokens once. Keep the two visible portions at
// their approved ends even if a position update and a decoded frame drift.
function door({ event, layer, layers, actors }) {
  if (!Array.isArray(layer.travellers) || layer.travellers[0]?.id !== event.casterId
    || !event.casterId || !Array.isArray(layers) || layer.travellers.length > 2) return [];
  const land = layers?.find(l => l.effectId === "ti-dimension-door-1");
  if (!land || Math.round((land.delay-layer.delay)*.03) !== 12
    || layers.some(l => l.effectId === "ti-dimension-door-2")) return [];
  const allowed = new Set([event.casterId, ...(event.targetIds || [])]);
  const tracks = [];
  for (const trip of layer.travellers) {
    const { id, origin, destination } = trip || {};
    const actor = actors?.get(id);
    if (!actor?.center || !allowed.delete(id) || layers.some(l => l.slide?.id === id)) continue;
    if (![origin?.x, origin?.y, destination?.x, destination?.y].every(Number.isFinite)
      || at(origin,destination) || (!at(actor.center,origin) && !at(actor.center,destination))) continue;
    const dx = origin.x-actor.center.x, dy = origin.y-actor.center.y;
    tracks.push({ id, crossing:{ from:[origin.x,origin.y], to:[destination.x,destination.y], at:22 },
      keys:frames(30, f => f <= 19
      ? [dx,dy,ease((19-f)/5)] : [0,0,ease((f-25)/4)]) });
  }
  return tracks;
}

// spatial-family/017, steel_stay. An attack has no information about
// whether a later, separate teleport will be selected. The finite interval
// F5–53 leaves the actor visible even if the player closes the console.
function steel({ event, layer, clip, layers, actors }) {
  const actor = actors?.get(event.casterId);
  if (!actor?.center || !at(layer.center,actor.center) || layers?.some(l => l.slide?.id === actor.id)) return [];
  if (clip === "ti-xanathar-colpo-del-vento-dacciaio-0" && layer.portraitOnly && layer.portraitFrames === 49
    && layers?.some(l => l.effectId === clip && !l.portraitOnly && at(l.center,layer.center))
    && layers.some(l => l.effectId === "ti-xanathar-colpo-del-vento-dacciaio-1"
      && event.targetIds?.includes(l.targetId) && actors.has(l.targetId))) {
    return [{ id:actor.id, keys:frames(49, f => [0,0,f <= 16 ? ease((16-f)/5) : ease((f-44)/4)]) }];
  }
  // The actual teleport supplies the new position. The arrival film peaks
  // seven frames after its start. It never relocates or moves a target.
  if (clip === "ti-xanathar-colpo-del-vento-dacciaio-3" && layer.confirmedReturn)
    return [{ id:actor.id, keys:frames(30, f => [0,0,ease((f-7)/4)]) }];
  return [];
}

export function partyMotion(input) {
  const { event, layer, clip, actors } = input;
  if (!layer || layer.restored) return [];
  if (event?.mode === "start") {
    if (event.spellId === "dimension-door" && clip === "ti-dimension-door-0") return door(input);
    if (event.spellId === "xanathar-colpo-del-vento-dacciaio") return steel(input);
  }
  // party-special/002, scenes.py (exile, origin) and stage.py (pose, composite).
  // The gate opens at F7 and closes at F72 of the reference. Only scale belongs
  // here. The lasting opacity and its two transitions belong to tokenLooks.
  const opening = clip === "ti-banishment-0";
  if (!opening && clip !== "ti-banishment-1") return [];
  if (event?.spellId !== "banishment" || event.mode !== (opening ? "start" : "end")) return [];

  // Use only the admitted gate's own target. The cast can include creatures
  // which saved, or another subject that this observer cannot see.
  const subject = actors?.get(layer?.targetId);
  if (!subject?.id || subject.id !== layer.targetId) return [];

  // The outgoing portrait's last sample is F30. It reappears from F95.
  // Both one-shot films run for 47 frames. No automatic return on timeout.
  const keys = Array.from({ length: 47 }, (_, f) => {
    const t = Math.max(0, Math.min(1, (opening ? 23 - f : f - 23) / 11));
    return [f, 0, 0, 1, .2 + .8 * t * t * (3 - 2 * t)];
  });
  return [{ id: subject.id, keys }];
}
