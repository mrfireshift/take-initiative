import { ANIMATION_META_KEY } from "./animationClockCore.js";
import { silkHolds, silkRoot, silkCells, burnedCells } from "./catalogueSilkFacts.js";
import { silkMask, web } from "./catalogueSilk.js";

// A client joining during the fire must wait for F27 too. Discard absurd
// timestamps rather than leaving a committed hole unapplied indefinitely.
export function currentSilk(root,now) {
  const parent = silkRoot(root)?.instanceId;
  const times = root?.metadata?.[silkCells]?.cutAt;
  const ready = [];
  let wait = Infinity;
  for (const index of burnedCells(root,parent)) {
    const delta = times?.[index] - now;
    if (delta > 0 && delta <= 3000) wait = Math.min(wait,delta);
    else ready.push(index);
  }
  return { mask:silkMask(ready),wait };
}

export function clipSilk(ctx,width,height,mask) {
  const x = width/5, y = height/5;
  for (const i of mask.holes) ctx.clearRect((i%4+.5)*x,(Math.floor(i/4)+.5)*y,x,y);
}

// Owlbear has no host animation renderer. Only an actually cut piece of
// silk needs a local canvas. Keep source time running at 1× even on a slow
// client. Never queue another frame while a local update is outstanding.
function localSilk(local,item,layer,live) {
  if (typeof document === "undefined") return;
  const start = Date.now(), original = {...item.image};
  let canvas,video,mask,revision = 0;
  function stop() {
    revision++;
    if (!video) return;
    video.onloadedmetadata = video.onplaying = null;
    video.pause();
    video.removeAttribute("src");
    video.load();
    canvas.width = canvas.height = 0;
    video = canvas = null;
  }
  const draw = async (version,ctx) => {
    if (version !== revision || !live() || !video || !mask) return;
    try {
      const w = canvas.width, h = canvas.height;
      ctx.clearRect(0,0,w,h);
      ctx.drawImage(video,0,0);
      clipSilk(ctx,w,h,mask);
      const url = canvas.toDataURL("image/png");
      await local.updateItems([item.id],([draft])=>{
        if (version === revision && live() && draft?.image) {
          draft.image.url = url;
          draft.image.mime = "image/png";
        }
      });
      if (version !== revision || !live() || !video || video.ended) return;
      const next = () => draw(version,ctx);
      if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(next);
      else setTimeout(next,1000/30);
    } catch { if (version === revision) stop(); }
  };
  function update(next) {
    mask = next;
    if (!mask) {
      stop();
      const version = revision;
      void local.updateItems([item.id],([draft])=>{
        if (version === revision && live() && draft?.image) Object.assign(draft.image,original);
      }).catch(()=>{});
      return;
    }
    if (video) return;
    const version = ++revision;
    video = document.createElement("video");
    canvas = document.createElement("canvas");
    video.muted = video.playsInline = true;
    video.loop = !!layer.persistent;
    video.onloadedmetadata = () => {
      if (version !== revision || !live()) return;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      if (video.duration > 0) video.currentTime = ((Date.now()-start)/1000)%video.duration;
      video.onplaying = () => {
        video.onplaying = null;
        void draw(version,canvas.getContext("2d"));
      };
      void video.play().catch(()=>{ if (version === revision) stop(); });
    };
    video.src = layer.effect.asset;
  }
  return { update,stop };
}

const signature = mask => mask?.holes?.join(",") || "";
export function silkObserver({api,active,clear,recover,schedule,clock}) {
  const slots = new Map();
  let epoch, known, roots = new Map();
  function reset() {
    known = epoch = null;
    for (const slot of slots.values()) slot.stop();
    slots.clear();
    roots.clear();
  }

  function follow(event,item,layer,playAt,live) {
    if (event.spellId !== web) return ()=>{};
    const local = api.scene.local;
    const native = playAt === null ? localSilk(local,item,layer,live) : null;
    const parent = event.lifecycleId;
    let version = 0, closed = false, previous = native ? "" : signature(layer.cutCells);
    function refresh() {
      if (closed || !live()) return;
      const id = ++version;
      const root = roots.get(parent);
      const {mask,wait} = root
        ? currentSilk(root,clock() ?? Date.now()) : { mask:layer.cutCells,wait:Infinity };
      if (Number.isFinite(wait)) schedule(()=>{if (version === id) refresh();},Math.ceil(wait));
      const key = signature(mask);
      if (previous === key) return;
      previous = key;
      // The local outro reuses this layer after the root has disappeared.
      layer.cutCells = mask;
      if (native) return native.update(mask);
      if (playAt === null) return;
      void local.updateItems([item.id],([draft])=>{
        if (closed || !live() || previous !== key) return;
        const animation = draft?.metadata?.[ANIMATION_META_KEY];
        if (!animation) return;
        if (mask) animation.cutCells = mask;
        else delete animation.cutCells;
      }).catch(()=>{ if (!closed && previous === key) previous = null; });
    }
    const stop = () => { closed = true; version++; native?.stop(); slots.delete(item.id); };
    slots.set(item.id,{refresh,stop});
    refresh();
    return stop;
  }

  function observe(items,current,undo = false) {
    if (!Array.isArray(items)) return;
    if (epoch != null && epoch !== current) reset();
    epoch = current;
    const next = new Map();
    for (const item of items) {
      const zone = silkRoot(item);
      if (zone) next.set(zone.instanceId,item);
    }
    const held = new Set(silkHolds(items).keys());
    const dropped = new Set(known);
    for (const id of active.keys()) if (id.startsWith("silk:")) dropped.add(id);
    const remove = [...dropped].filter(id=>!held.has(id));
    for (const id of roots.keys()) if (!next.has(id) && active.has(id)) remove.push(id);
    const added = [...held].some(id=>!known?.has(id));
    known = held;
    roots = next;
    for (const id of remove) {
      if (undo) for (const entry of active.get(id) || []) delete entry.outro;
      clear(id);
    }
    for (const slot of slots.values()) slot.refresh();
    // Normal entry is sent after the committed save. Recovery only fills
    // missing loops, and must not race the 28-frame opening on Owlbear.
    if (added) schedule(()=>{if (epoch === current) recover();},undo ? 90 : 1900);
  }
  return {observe,follow,reset};
}
