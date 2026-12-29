// Party Special 002 R, trail.js and shutter.py. Causal interpolation of actual
// samples: never infer a path across a teleport, an undo or an idle gap.
export function strideHistory() {
  const path = [];
  function at(t) {
    for (let i = path.length - 1; i > 0; i--) {
      const a = path[i-1], b = path[i];
      if (t < a.t) continue;
      const f = Math.min(1, (t-a.t)/(b.t-a.t));
      return { x:a.x + (b.x-a.x)*f, y:a.y + (b.y-a.y)*f };
    }
    return path[0];
  }
  return (time, { x, y }, radius) => {
    const old = path.at(-1);
    if (old && (time < old.t || time-old.t > 200 || Math.hypot(x-old.x,y-old.y) > 2*radius)) path.length = 0;
    if (!path.length || old.t < time) path.push({ t:time, x, y });
    while (path.length > 2 && path[1].t < time-200) path.shift();
    const prev = at(time - 1000/30);
    const speed = Math.hypot(x-prev.x, y-prev.y);
    const samples = [];
    if (speed < .25 || !(radius > 0)) return samples;
    const energy = 1.03 * Math.min(1, speed/(radius*.2));
    for (let j = 0; j < 42; j++) {
      const f = (j+.5)/42, p = at(time-f*200);
      if (Math.hypot(p.x-x,p.y-y) > 2.15*radius) break;
      samples.push({ x:p.x-x, y:p.y-y, alpha:(1.9-1.6*f)*energy/42 });
    }
    return samples;
  };
}

function tintPortrait(image, size) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d");
  g.drawImage(image, 0, 0, size, size);
  const rgba = g.getImageData(0,0,size,size);
  const p = rgba.data;
  for (let i=0; i<p.length; i+=4) {
    const light = 255 * ((.299*p[i]+.587*p[i+1]+.114*p[i+2])/255)**1.25 * 1.52;
    p[i] = p[i]*1.13 + light*.51;
    p[i+1] = p[i+1]*1.09 + light*.94;
    p[i+2] = p[i+2]*1.02 + light*1.42;
  }
  g.putImageData(rgba,0,0);
  return canvas;
}

// Keep one short-lived local layer behind the token. Coalesce SDK writes,
// and discard any creation that returned after its exposure already closed.
export function strideInk(local, buildImage, token, sceneDpi) {
  if (typeof Image === "undefined" || !(sceneDpi > 0) || !(token.grid?.dpi > 0)) return;
  const image = new Image();
  const spriteSize = 128, side = spriteSize*3;
  const sample = strideHistory();
  let tint, id, timer, pending, writing = false, closed = false;
  image.crossOrigin = "anonymous";
  image.onload = () => {
    if (closed) return;
    try { tint = tintPortrait(image, spriteSize); } catch { /* No readable cross-origin portrait. */ }
  };
  image.src = token.image.url;
  const canvas = document.createElement("canvas"), buffer = document.createElement("canvas");
  canvas.width = canvas.height = buffer.width = buffer.height = side;
  const g = canvas.getContext("2d"), pen = buffer.getContext("2d");
  const clear = () => {
    clearTimeout(timer);
    pending = null;
    const prior = id;
    id = null;
    if (prior) void local.deleteItems([prior]).catch(() => {});
  };
  async function flush() {
    if (writing || closed || !pending) return;
    writing = true;
    const frame = pending;
    try {
      if (!id) {
        const marker = buildImage(frame.image, frame.grid).position(frame.position)
          .layer("DRAWING").disableAutoZIndex(true).disableHit(true).locked(true).build();
        await local.addItems([marker]);
        if (closed || !pending) await local.deleteItems([marker.id]);
        else id = marker.id;
      } else {
        await local.updateItems([id], items => {
          if (items[0]) Object.assign(items[0], frame);
        });
      }
    } catch { clear(); }
    finally {
      writing = false;
      if (pending && pending !== frame) void flush();
    }
  }
  function move(actor) {
    if (closed) return;
    const diameter = Math.max(actor.image.width*Math.abs(actor.scale?.x || 1),
      actor.image.height*Math.abs(actor.scale?.y || 1))*sceneDpi/actor.grid.dpi;
    if (!(diameter > 0) || !Number.isFinite(diameter)) { clear(); return; }
    const taps = sample(performance.now(), actor.position, diameter/2);
    if (!tint || !taps.length) { clear(); return; }
    pen.clearRect(0,0,side,side);
    pen.globalCompositeOperation = "lighter";
    for (const tap of taps) {
      pen.globalAlpha = tap.alpha;
      pen.drawImage(tint,spriteSize+tap.x*spriteSize/diameter,spriteSize+tap.y*spriteSize/diameter);
    }
    g.clearRect(0,0,side,side);
    g.filter = "blur(1.6px)";
    g.drawImage(buffer,0,0);
    pending = {
      image:{ width:side, height:side, url:canvas.toDataURL(), mime:"image/png" },
      grid:{ dpi:sceneDpi*spriteSize/diameter, offset:{ x:side/2, y:side/2 } },
      position:{...actor.position},
    };
    clearTimeout(timer);
    timer = setTimeout(clear, 1000/30);
    void flush();
  }
  move(token);
  return { move, stop() { closed = true; image.onload = null; clear(); } };
}
