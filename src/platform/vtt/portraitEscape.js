import { bearing, near, pos, wind, sphere } from "../../catalogueWindEscape.js";
import { waterQueue } from "../../catalogueWindEscapeWater.js";

// VTT only. A second genuine movement, including a manual landing after a
// Whirlwind check, immediately supersedes the local display.
export const escapeView = {
  ...waterQueue(),
  valid(items,event,layer) {
    const t = items.find(t => t.id === layer.targetId);
    return !!event.zoneId && items.some(r => r.id === event.zoneId)
      && near(t?.position,layer.escape.expected);
  },
  watch(api,event,layer,stop) {
    return api.scene.items.onChange((items,meta) => {
      if (meta?.origin || !this.valid(items,event,layer)) stop();
    });
  },
};

export function escapeMotion({ event, layer, clip, layers = [], target }) {
  const shot = layer?.escape;
  if (!shot || !layer.portraitOnly || layer.restored || layer.persistent || layer.slide
    || event?.mode !== "start" || !event.zoneId || !target?.id || !pos(shot.expected)
    || /(?:^|:)rehydrate:|^personal:/.test(event.eventId || "")
    || target.id !== layer.targetId || target.id !== shot.id || target.visible === false
    || event.targetIds?.length !== 1 || event.targetIds[0] !== target.id || !near(target.center,layer.center)
    || layers.some(l => l.slide?.id === target.id)) return [];

  let dx, dy, duration;
  const water = event.spellId === sphere;
  if (water) {
    // water-family/012/src/scenes.py F47–57 and F60–71: the old picture
    // converges on the actual, already committed landing. No second push.
    duration = shot.frames;
    if (clip !== "s-water-orb-A" || ![10,11].includes(duration) || layer.portraitFrames !== duration+1
      || !pos(shot.origin) || near(shot.origin,shot.expected)) return [];
    dx = shot.origin.x-shot.expected.x;
    dy = shot.origin.y-shot.expected.y;
  } else {
    // wind-family/010/src/scenes.py F58–75. The table gives the heading
    // and 3d6 x 10 ft. The example's 30 ft east is not a fallback.
    if (event.spellId !== wind || clip !== "s-wind-funnel-A" || layer.portraitFrames !== 58
      || !bearing(shot) || !(layer.radius > 0) || !Number.isFinite(layer.radius)) return [];
    duration = 17;
    const distance = shot.total * 4 * layer.radius;
    const a = shot.degrees * Math.PI / 180;
    dx = Math.sin(a) * distance;
    dy = -Math.cos(a) * distance;
  }
  if (![dx,dy].every(v => Number.isFinite(v) && Math.abs(v) <= 32768)) return [];
  const keys = Array.from({length:duration+1},(_,frame)=>{
    const u = frame/duration, smooth = u*u*(3-2*u);
    const k = water ? 1-smooth : smooth;
    return [frame,k*dx || 0,k*dy || 0];
  });
  // Escape has no displacement command. Keep the approved pose to the
  // end of the shot, then leave the token at its true square.
  if (!water) keys.push([56,dx,dy],[57,0,0]);
  return [{id:target.id,keys}];
}
