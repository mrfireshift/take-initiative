import { timingMetadata } from "./animationClockCore.js";

// party-special 002/sensor-A. Only the player's ephemeral video gets
// a timing instruction. The decision, IDs and position never go in metadata.
export const sensorFilm = Object.freeze({ url:"/vfx/s-ambient-sensor-A.webm",
  side:288, dpi:288, frames:60, fade:10, fadeOut:8 });

export function sensorImage(buildImage, context, view) {
  const { url, side, dpi, fade } = sensorFilm;
  const src = globalThis.location?.origin ? new URL(url,globalThis.location.origin).href : url;
  const scale = context.cell / context.dpi;
  return buildImage({ url:src, width:side, height:side, mime:"video/webm" },{ dpi, offset:{ x:side/2, y:side/2 } })
    .position({ x:view.at.x, y:view.at.y }).scale({ x:scale, y:scale })
    .disableHit(true).locked(true).layer("ATTACHMENT").disableAutoZIndex(true)
    .visible(true).zIndex(800000).name("Effetto locale")
    .metadata(timingMetadata(view.start,true,null,null,fade*1000/30)).build();
}
