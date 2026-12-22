// The portrait in the gallery belongs to the viewer. Reuse only a visible local image,
// never the sample portrait, a future movement, or a copy transmitted by the GM.
import OBR, { buildImage } from "@owlbear-rodeo/sdk";

const ease = t => { const u = Math.max(0, Math.min(1, t)); return u*u*(3-2*u); };
const bell = t => Math.exp(-t*t);
const windows = {
  "studio-entra": 48, "studio-ciclo": 116, "mente-entra": 45, "mente-fine": 25,
  "cammino-entra": 46, "cammino-fine": 25, "velo-entra": 42, "velo-esce": 40,
};
const step = (t, x, y, start, hold, end) => {
  const d = ease((t-start)/14), strength = d*(1-ease((t-hold)/(end-hold)));
  return [x*d,y*d,.38*strength];
};

// Offsets are relative to the token diameter. These are imagined alternatives, not moves.
export function portraitPoses(key, frame) {
  if (key === "studio-entra") return [step(frame, .49, .52, 18, 33, 48)];
  if (key === "studio-ciclo") return [step(frame, .43, -.56, 0, 32, 53),step(frame, -.29, 1.04, 60, 94, 116)];
  const end = key.endsWith("-fine") || key.endsWith("-esce");
  const t = end ? windows[key]-frame : frame;
  if (key.startsWith("mente")) {
    const burst = bell((frame-(end?7:14))/(end?4:6));
    const d = ease((t-2)/11)*(end?1:1-ease((t-29)/16));
    return [-1,1].map(s => [s*(.07*d+.23*burst),s*(.04*d+.10*burst),.16*d+.25*burst]);
  }
  if (key.startsWith("cammino")) {
    const v = ease((t-5)/16)*(end?1:1-ease((t-27)/19));
    return [.76,1.39].map(s => [-.06*s*v,-s*(.067+.04*Math.sin(t*Math.PI/60))*v,.24*v]);
  }
  const v = ease((t-4)/16)*(end?1:1-ease((t-23)/19));
  return [[.14*v,.08*v,.33*v]];
}

export function followPortrait(event, layer, z, elapsed, live) {
  const key = layer.effectId.slice(8,-2);
  if (!Object.hasOwn(windows,key) || event.eventId?.startsWith("rehydrate:") || !OBR.scene.local?.updateItems) return null;
  const id = layer.targetId || event.casterId;
  let stopped=false, ids=[], timer, unsubscribe;
  const stop = () => {
    stopped=true;
    clearTimeout(timer);
    unsubscribe?.();
    if (ids.length) void OBR.scene.local.deleteItems(ids.splice(0)).catch(()=>{});
  };
  const run = async () => {
    const [item] = await OBR.scene.items.getItems([id]);
    if (stopped || !live() || !item?.image?.url || !item.grid || item.visible === false || item.image.mime?.startsWith("video/")) return;
    let center = item.position;
    const copies = portraitPoses(key,0).map((_,i) => buildImage(item.image,item.grid)
      .position(center).scale(item.scale || {x:1,y:1}).rotation(item.rotation || 0).opacity(0)
      .locked(true).disableHit(true).layer("ATTACHMENT").disableAutoZIndex(true).zIndex(z-2+i)
      .name("Riflesso locale").attachedTo(id).build());
    unsubscribe = OBR.scene.items.onChange?.(rows => {
      const current = rows.find(row=>row.id===id);
      if (!current || current.visible===false || current.image?.url!==item.image.url) stop();
      else center=current.position;
    });
    await OBR.scene.local.addItems(copies);
    ids=copies.map(c=>c.id);
    const tick = async () => {
      const frame=elapsed()*.03;
      if (stopped || !live() || frame>=windows[key]) return stop();
      if (frame<0) {
        timer=setTimeout(()=>void tick().catch(stop),-frame*1000/30);
        return;
      }
      const poses=portraitPoses(key,frame);
      await OBR.scene.local.updateItems(ids, drafts=>{
        for (const draft of drafts) {
          const [dx,dy,alpha]=poses[ids.indexOf(draft.id)] || [0,0,0];
          draft.position={x:center.x+dx*layer.radius*2,y:center.y+dy*layer.radius*2};
          draft.opacity=alpha*(item.opacity ?? 1);
        }
      });
      if (!stopped) timer=setTimeout(()=>void tick().catch(stop),33);
    };
    await tick();
  };
  void run().catch(stop);
  return stop;
}
