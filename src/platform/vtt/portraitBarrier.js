const transit = "s-spatial-transit-C";
const point = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);
const at = (p, q) => Math.hypot(p.x-q.x,p.y-q.y) < 1;
function ease(t) {
  const x = Math.max(0, Math.min(1, t));
  return x*x*(3-2*x);
}

// spatial-family/017/src/scenes.py::gate and stage.py::pose. F57 is the
// entrance film's first frame. F62–66 out, F68–72 in. The walks to/from the
// two circles are illustrative. The scene already holds the teleported token.
export function barrierMotion({ clip, layer, layers, actors }) {
  if (clip !== transit || layer?.gateSide !== "in" || !layer.targetId || !Array.isArray(layers)) return [];
  const { origin, destination } = layer.passage || {};
  const actor = actors?.get(layer.targetId);
  if (!actor?.id || !point(actor.center) || !point(origin) || !point(destination) || at(origin,destination)
    || (!at(actor.center,origin) && !at(actor.center,destination))) return [];
  const exit = layers.find(l => l.gateSide === "out" && l.targetId === actor.id
    && l.effectId?.split("--")[0] === transit);
  if (!exit || layers.some(l => l.slide?.id === actor.id)) return [];
  const offset = Math.round(((exit.delay || 0) - (layer.delay || 0)) * .03);
  if (offset !== 2) return [];
  const dx = origin.x - actor.center.x, dy = origin.y - actor.center.y;
  const keys = Array.from({ length:16 }, (_,f) => f <= 9
    ? [f,dx,dy,ease((9-f)/4)]
    : [f,0,0,ease((f-11)/4)]);
  return [{ id:actor.id, keys, crossing:{ from:[origin.x,origin.y], to:[destination.x,destination.y], at:10 } }];
}
