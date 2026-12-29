// A cosmetic attachment. No initiative data, metadata, hit testing or source token mutation.
export function localPortrait(buildImage, token, { position, opacity, scale=1, name="Riflesso", image=token?.image }) {
  if (!token?.id || !image?.url || !token.grid || !Number.isFinite(position?.x) || !Number.isFinite(position?.y)) return null;
  const item = buildImage({ ...image }, { ...token.grid, offset: { ...token.grid.offset } })
    .scale({ x:(token.scale?.x || 1)*scale, y:(token.scale?.y || 1)*scale })
    .position({ ...position }).rotation(token.rotation || 0).opacity(opacity)
    .layer("ATTACHMENT").disableHit(true).locked(true).name(name)
    .attachedTo(token.id).disableAttachmentBehavior(["ROTATION","SCALE"]).build();
  return item;
}

// Will 022 optics.py. Sample the disk once, not once per animation frame.
// The approved silver film supplies the changing interference highlights.
// Never load a third-party portrait a second time to obtain its pixels.
export async function silverPortrait(image) {
  if (typeof Image!=="function" || !image?.url ||
    (!/^data:image\//i.test(image.url) && new URL(image.url,location.href).origin!==location.origin)) return image;
  const source=new Image();
  source.src=image.url;
  await source.decode();
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=260;
  const ctx=canvas.getContext("2d");
  ctx.drawImage(source,0,0,260,260);
  const raw=ctx.getImageData(0,0,260,260).data;
  const out=ctx.createImageData(260,260), pixels=out.data;
  const channel=(a,b)=>Math.max(0,Math.min(259,Math.round(a+b)));
  const lum=i=>(.37*raw[i]+.54*raw[i+1]+.09*raw[i+2])/255;
  for (let y=0;y<260;y++) for (let x=0;x<260;x++) {
    const dx=x/129.5-1,dy=y/129.5-1,r=Math.hypot(dx,dy);
    const ripple=Math.sin(28*dx+5*Math.sin(4*dy))+.73*Math.sin(44*dy+3*Math.cos(8*dx));
    const i=4*(y*260+x);
    const j=4*(260*channel(y,1.55*Math.sin(7*dx))+channel(x,.57*ripple));
    const g=Math.exp(-Math.pow((r-.739-.009*ripple)/.023,2));
    const L=lum(j), light=.93*L**.78+.22*Math.min(1,3*Math.abs(L-lum(i)))+.66*g;
    pixels[i]=255*(.032+.86*light);
    pixels[i+1]=255*(.176+1.14*light);
    pixels[i+2]=255*(.298+1.29*light);
    pixels[i+3]=raw[j]*Math.max(0,Math.min(1,7*(.82-r)+.26*ripple))*Math.min(.906,.445+.51*L+.075*ripple+.26*g);
  }
  ctx.putImageData(out,0,0);
  return {...image,mime:"image/png",url:canvas.toDataURL()};
}
