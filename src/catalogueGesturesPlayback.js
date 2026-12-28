import { incomingMedia } from "./catalogueIncoming.js";

// The same orbit around the caster is used for picking up the projectile at
// launch and for drawing a local overlay when there is no host animation clock.
export function orbitOffset(orbit, elapsedMs) {
  const turn = (orbit.degrees + orbit.speed * Math.max(0,elapsedMs) / 1000) * Math.PI / 180;
  return { x:orbit.radius * Math.cos(turn), y:orbit.radius * Math.sin(turn) };
}

export function departingStar(layer, entries, at) {
  const entry = entries?.find(e => e.orbit && !e.leaving && e.ember === layer.spend?.slot);
  if (!entry || !layer.spend?.center) return;
  const delta = orbitOffset(entry.orbit,at - (entry.playAt ?? entry.localStart ?? at));
  const { x, y } = layer.spend.center;
  return { entry, source:{ x:x+delta.x, y:y+delta.y } };
}

const frame = 1000/30;
const cycle = incomingMedia["s-radiant-mote-B"].frames * frame;

// Spent slots always form a prefix. The highest surviving slot retains the
// original clock, even after several undo operations. New items alone inherit
// its elapsed angle and film phase. A fresh client starts all slots together.
export function synchronizeOrbit(layers, entries, at) {
  const anchor = entries?.filter(e => e.gesture === "orbit" && e.orbit && !e.leaving)
    .sort((a,b) => b.ember - a.ember)[0];
  const elapsed = at - (anchor?.playAt ?? anchor?.localStart);
  if (!(elapsed > 0) || !Number.isFinite(elapsed)) return;
  for (const layer of layers) {
    if (layer.gesture !== "orbit" || !layer.orbit || layer.effectId !== anchor.effectId) continue;
    const { degrees, speed } = layer.orbit;
    layer.orbit = { ...layer.orbit, degrees:(degrees + speed * elapsed / 1000) % 360 };
    layer.offsetMs = ((layer.offsetMs || 0) + elapsed) % cycle;
  }
}

const groups = new WeakMap();

// Batch all local stars together. Apply only the delta of each orbit so SDK
// attachments remain free to follow their owner. No reads or writes on tokens.
function followOrbit(local, id, orbit, start, live) {
  let group = groups.get(local);
  if (!group) {
    group = { stars:new Map(), timer:null };
    groups.set(local,group);
  }
  const stars = group.stars;
  const update = async () => {
    const now = Date.now();
    for (const [key,star] of stars) if (!star.live()) stars.delete(key);
    if (!stars.size) return;
    try {
      await local.updateItems([...stars.keys()], drafts => {
        for (const overlay of drafts) {
          const star = stars.get(overlay.id);
          if (!star?.live()) continue;
          const next = orbitOffset(star.orbit,now-star.start);
          overlay.position.x += next.x - star.last.x;
          overlay.position.y += next.y - star.last.y;
          star.last = next;
        }
      });
    } catch (error) {
      if (stars.size) console.warn("[spell] local orbit",error);
    } finally {
      if (stars.size) group.timer = setTimeout(update,Math.max(1,frame - (Date.now()-now)));
    }
  };
  stars.set(id,{ orbit, live, start, last:orbitOffset(orbit,0) });
  if (stars.size === 1) group.timer = setTimeout(update,frame);
  return () => {
    stars.delete(id);
    if (!stars.size) { clearTimeout(group.timer); groups.delete(local); }
  };
}

const canSeek = layer => (layer.hold || layer.reverse) && !!globalThis.document?.createElement &&
  /^\/vfx\/s-[a-z0-9-]+-[A-Z]\.webm$/.test(layer.effect?.asset);

// This item has just been built by the local overlay renderer. In particular
// the poster of a held effect must never flash the first frame after a reload.
export function prepareLocalGesture(item, layer) {
  if (layer.orbit) {
    const delta = orbitOffset(layer.orbit,0);
    item.position = { x:item.position.x+delta.x, y:item.position.y+delta.y };
    item.disableAttachmentBehavior = [...new Set([...(item.disableAttachmentBehavior || []),"ROTATION","SCALE"])];
  }
  if (layer.offsetMs > 0 && (layer.orbit || layer.effect?.asset === "/vfx/s-marsh-ebony-A.webm" || layer.effect?.asset === "/vfx/s-ambient-tame-A.webm" || layer.effect?.asset === "/vfx/s-radiant-nova-B.webm"))
    item.image.url += "#t=" + layer.offsetMs / 1000;
  if (canSeek(layer) && (layer.reverse || layer.restored)) item.opacity = 0;
}

// Native local WebM items repeat. Sample the approved clip at its own frame
// centres and replace the image on this local overlay only. Reverse playback
// follows real elapsed time, dropping frames on a slow client instead of drifting.
function followFrames(local, id, layer, duration, start, live) {
  const video = document.createElement("video"), canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  let closed = false, timer, sampled = 0, first = true;
  const stop = () => {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    video.onloadedmetadata = video.onseeked = video.onerror = null;
    video.removeAttribute("src");
    video.load();
    canvas.width = canvas.height = 0;
  };
  const error = cause => {
    if (!closed && live()) console.warn("[spell] local frame",cause);
    stop();
  };
  const seek = () => {
    if (closed || !live() || (layer.reverse && Date.now()-start >= duration)) return stop();
    sampled = layer.reverse ? Math.floor(Math.max(0,Date.now()-start)/frame) : 0;
    video.currentTime = Math.max(frame/2,duration - (sampled+.5)*frame) / 1000;
  };
  video.onloadedmetadata = () => {
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    seek();
  };
  video.onseeked = () => {
    if (closed || !live()) return stop();
    try {
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(video,0,0);
      if (layer.hold && layer.cutCells) {
        const { side, span, holes } = layer.cutCells;
        if ([4,8].includes(side) && span === (side === 4 ? 7 : 10) && Array.isArray(holes)) {
          const pad = (span - side) / 2, dx = canvas.width / span, dy = canvas.height / span;
          for (const i of holes.slice(0,side*side)) if (Number.isInteger(i) && i >= 0 && i < side*side) {
            ctx.clearRect((pad + i%side)*dx, (pad + Math.floor(i/side))*dy, dx, dy);
          }
        }
      }
      const url = canvas.toDataURL("image/png");
      const show = async () => {
        if (closed || !live()) return stop();
        try {
          await local.updateItems([id],drafts => {
            if (closed || !live()) return;
            const item = drafts.find(d => d.id === id);
            if (!item?.image) return;
            item.image.url = url;
            item.image.mime = "image/png";
            if ((layer.reverse || layer.restored) && first) item.opacity = layer.opacity ?? 1;
          });
          first = false;
          if (closed || !layer.reverse || !live() || (sampled+1)*frame >= duration-.1) return stop();
          timer = setTimeout(seek,Math.max(1,Math.ceil(start + (sampled+1)*frame - Date.now())));
        } catch (cause) { error(cause); }
      };
      if (layer.restored || layer.reverse) void show();
      else timer = setTimeout(show,Math.max(0,start + duration - frame - Date.now()));
    } catch (cause) { error(cause); }
  };
  video.onerror = error;
  video.preload = "auto";
  video.muted = true;
  video.playsInline = true;
  video.src = layer.effect.asset;
  return stop;
}

export function followLocalGesture(local, id, layer, duration, start, live) {
  if (!local?.updateItems || !id || !live()) return;
  if (layer.orbit) return followOrbit(local,id,layer.orbit,start,live);
  if (canSeek(layer) && duration > 0) return followFrames(local,id,layer,duration,start,live);
}
