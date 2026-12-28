// Portrait poses from the approved stage scripts. Geometry is read only:
// the board owns teleport destinations, physical pushes and changes of wild shape.
// Times are relative to the visible clip, not to the start of the command.
function fade(start, end, from, to) {
  const keys = start > 0 ? [[0,0,0,from]] : [];
  for (let frame=Math.max(0,start); frame<=end; frame++) {
    const t = (frame-start)/(end-start);
    keys.push([frame,0,0,from+(to-from)*t*t*(3-2*t)]);
  }
  return keys;
}

function transit(layer, arrival, fallback, hideStart, showStart, showEnd) {
  if (!arrival) return [];
  const gap = Math.round((arrival.delay-layer.delay)*30/1000);
  const at = Number.isFinite(gap) ? gap : fallback;
  if (at+showStart <= hideStart+4) return [];
  return [...fade(hideStart,hideStart+4,1,0), ...fade(at+showStart,at+showEnd,0,1).slice(1)];
}

function lightningPush(source, victim, cell) {
  const dx = victim?.center?.x - source?.center?.x, dy = victim?.center?.y - source?.center?.y;
  const distance = Math.hypot(dx,dy);
  if (!Number.isFinite(distance) || distance < 1 || !Number.isFinite(cell) || cell <= 0) return [];
  // Chierico 002, scena.py 99–102. Two cells over 16 frames from F9.
  // The token itself stays put. Return the portrait under the last eight frames.
  const pose = [...fade(9,25,0,1), ...fade(25,33,1,0).slice(2)];
  return pose.map(([f,,,s]) => [f,2*cell*dx/distance*s,2*cell*dy/distance*s,1]);
}

export function divineMotion({ event={}, layer, clip, layers=[], actors, caster, target, targets=[], cell } = {}) {
  if (!layer || layer.persistent || layer.restored || layer.slide || String(event.eventId || "").startsWith("rehydrate:")) return [];
  const sameRole = l => l.effectId === clip && l.targetId === layer.targetId;
  if (layers.includes(layer) && layers.find(sameRole) !== layer) return [];
  function track(actor,keys) {
    if (!actor?.id || actor.visible === false || !keys.length || layers.some(l => l.slide?.id === actor.id)) return [];
    return [{ id:actor.id, keys }];
  }
  // An absent selected creature must never fall back to the first bystander.
  const resolved = id => id && (actors ? actors.get(id)
    : [caster,target,...targets].find(t => t?.id === id));
  const recipient = () => layer.targetId !== event.casterId && resolved(layer.targetId);
  const owner = () => resolved(event.casterId || caster?.id);
  const paired = name => layers.find(l => l.effectId === name);
  switch (clip) {
    // Bardo 003, scena.py 48–49 and 69. The object appears in a single frame.
    case "f-create-B":
      return track(recipient(),[[0,0,0,0],[41.999,0,0,0],[42,0,0,1]]);

    // Chierico 002, scena.py 52–55. The lesser turn and saves have no such layer.
    case "f-destroyed-A":
      return track(recipient(),fade(19,25,1,0));
    // 64–72. Copies alone appear and disappear, even on a shared end event.
    case "f-double-A-copy": {
      if (layer.targetId === event.casterId) return [];
      const start = layers.filter(l => l.effectId === clip).length > 1 ? 10 : 8;
      return track(recipient(),fade(start,start+8,0,1));
    }
    case "f-undouble-A":
      return layer.targetId === event.casterId ? [] : track(recipient(),fade(7,12,1,0));
    case "f-shroud-A":
      return track(owner(),fade(23,29,1,0));
    case "f-unshroud-A":
      return track(owner(),fade(6,11,0,1));
    // 91–94. Only the protector vanishes. The shield on the ally is the
    // timing reference for reentry, never another portrait track.
    case "f-step-A":
      return track(owner(),transit(layer,paired("f-shield-A"),13,10,7,13));
    // Only the confirmed push has this layer, never ordinary lightning.
    case "f-storm-push-A":
      return track(recipient(),lightningPush(owner(),recipient(),cell));
    // 104–107. The fallen creature dims to 38%, the healed one stays visible.
    case "f-soul-A":
      return track(recipient(),fade(12,36,1,.38));

    // Druido 003, scena.py 49–54. The rules already perform the actual jump.
    case "f-hidden-path-leaves-A":
      return track(owner(),transit(layer,paired("f-hidden-path-lands-A"),16,10,8,12));
    case "f-hidden-path-leaves-A-ally": {
      const other = event.targetIds?.[0];
      if (!other || other === event.casterId) return [];
      return track(resolved(other),transit(layer,paired("f-hidden-path-lands-A-ally"),16,10,8,12));
    }
    // 63–71. A point or the enemy who failed a save is not the summoned
    // spirit. These require the explicit subject id on the visual layer.
    case "f-wildfire-rises-A":
      return track(recipient(),fade(18,22,0,1));
    case "f-wildfire-yields-A":
      return track(recipient(),fade(8,18,1,0));
    case "f-ember-rises-A":
      return track(recipient(),fade(-2,12,1,0));
    // 75–77. A spore attack alone does not establish a death or a revival.
    case "f-infestation-A":
      return track(recipient(),fade(28,36,.38,1));
    default:
      return [];
  }
}
