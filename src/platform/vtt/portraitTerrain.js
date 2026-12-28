// wind-family/010/src/scenes.py and stage.py. The puff starts at F13.
// The column has already been running when its end-of-turn check resolves.
export function terrainMotion({ event, layer, clip, layers = [], caster, target, cell, actors }) {
  // wind-family/010, Cubo F40. The optional push starts at F50, ends
  // at F62, and holds until the blast clears. No off-centre direction is guessed.
  if (clip === "s-wind-blast-A" && Array.isArray(layer?.pushes) && layer.center && actors &&
      !layer.restored && !layer.persistent && event?.mode !== "end") {
    return layer.pushes.flatMap(({ id,cells }) => {
      const t = actors.get(id);
      if (!t || ![1,2].includes(cells) || !event.targetIds?.includes(id) || layers.some(l=>l.slide?.id===id)) return [];
      const x = t.center.x-layer.center.x, y = t.center.y-layer.center.y;
      const length = Math.hypot(x,y), dist = cells * 2 * layer.radius;
      if (!(length >= 1 && dist > 0) || !Number.isFinite(dist)) return [];
      const shift = f => {
        const u = Math.min(1, (f-10)/12), d = dist*u*u*(3-2*u)/length;
        return [f,x*d,y*d];
      };
      return [{ id,keys:[[0,0,0],...Array.from({length:13},(_,i)=>shift(10+i)),shift(33),[34,0,0]] }];
    });
  }
  const jet = clip === "s-wind-jet-A" && layer?.portraitOnly === true;
  const dust = clip === "s-wind-devil-A" && layer?.portraitOnly === true;
  if ((!jet && !dust && clip !== "s-wind-puff-A") || !target?.id || target.visible === false
    || target.id !== layer?.targetId || !Array.isArray(layer.shiftIds) || !layer.shiftIds.includes(target.id)
    || layer.slide || layers.some(l => l.slide?.id === target.id)
    || layer.restored || layer.persistent || event?.mode === "end"
    || /(?:^|:)rehydrate:|^personal:/.test(event?.eventId || "")) return [];
  if (jet) {
    // At turn start the illustration moves the portrait three squares during
    // F38–54, parallel to the actual zone even for an off-axis creature.
    if (!Number.isFinite(layer.rotation) || !(layer.radius>0)) return [];
    const angle=layer.rotation*Math.PI/180;
    const keys=Array.from({length:17},(_,frame)=>{
      const u=frame/16, d=6*layer.radius*u*u*(3-2*u);
      return [frame,d*Math.cos(angle),d*Math.sin(angle)];
    });
    return [{id:target.id,keys}];
  }
  const from = dust ? layer.center : caster?.center;
  if (!from || !target.center || (!dust && (caster.id === target.id || caster.visible === false))) return [];
  const x = target.center.x - from.x, y = target.center.y - from.y;
  const length = Math.hypot(x,y), step = (layer.radius ?? cell/2) * 2;
  if (!Number.isFinite(length) || length < 1 || !Number.isFinite(step) || step <= 0) return [];
  if (!dust && layer.center && Math.hypot(layer.center.x-target.center.x,layer.center.y-target.center.y) >= 1) return [];
  const [start,end,last] = dust ? [0,15,37] : [7,18,26];
  const distance = (dust ? 2 : 1) * step;
  const keys = [[0,0,0]];
  if (start) keys.push([start,0,0]);
  for (let frame=start+1;frame<=end;frame++) {
    const t = (frame-start)/(end-start);
    const d = distance*t*t*(3-2*t);
    keys.push([frame,x/length*d,y/length*d]);
  }
  keys.push([last-1,x/length*distance,y/length*distance],[last,0,0]);
  return [{ id:target.id,keys }];
}
