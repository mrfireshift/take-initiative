import { localPortrait } from "../../revSpiritPortrait.js";

// review-002/stage.py. Altitude is a scale on the portrait, never a scene
// elevation. Only the descent is illustrative. The GM confirms actual contact.
export function revBuffMotion({clip,target,targets}) {
  if (clip!=="s-rev-pinion-R" || !target) return [];
  const duration = targets.indexOf(target)%2===1 ? 102 : 71;
  return [{ id:target.id,keys:[[0,0,0,1,1.31],[duration,0,0,1,1]] }];
}

// will-family/022/optics.py, A. Three impressions, behind the actual token.
export function foresightPose(frame,slot,diameter) {
  function ease(t) {
    const x = Math.max(0,Math.min(1,t));
    return x*x*(3-2*x);
  }
  const m = ease(frame/9)*ease((28-frame)/11);
  const x = -.12*diameter*slot*m;
  return { x,y:-.11*x,opacity:(.518-.102*slot)*m };
}

// Keep the original framing and alpha. Only read an existing same-origin portrait.
async function gold(image) {
  if (typeof Image !== "function" || !image.url || !/^data:image\//i.test(image.url) &&
      new URL(image.url,location.href).origin !== location.origin) return null;
  const source = new Image();
  source.src = image.url;
  await source.decode();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 260;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(source,0,0,260,260);
  const pixels = ctx.getImageData(0,0,260,260),d=pixels.data;
  for (let i=0;i<d.length;i+=4) {
    const luma = (.299*d[i]+.587*d[i+1]+.114*d[i+2])/255;
    const h = Math.min(1,1.28*luma+.13);
    d[i] = 255*h;
    d[i+1] = 255*.714*h;
    d[i+2] = 255*.234*h;
  }
  ctx.putImageData(pixels,0,0);
  return { ...image,url:canvas.toDataURL(),mime:"image/png" };
}

export async function foresightEcho(api,buildImage,targetId,diameter,age,live) {
  if (!targetId || !(diameter>0) || !live() || age()>=28000/30) return;
  const read = async () => (await api.scene.items.getItems([targetId]))[0];
  const subject = await read();
  if (!subject?.image?.url || subject.visible===false || !live()) return;
  const image = await gold(subject.image).catch(()=>null);
  if (!image || !live() || age()>=28000/30) return;
  const local = api.scene.local;
  const ghosts = [3,2,1].map(n => {
    const item = localPortrait(buildImage,subject,{ position:subject.position,opacity:0,image,name:"Previsione" });
    if (item) {
      item.layer="DRAWING";
      item.disableAutoZIndex=true;
    }
    return item;
  });
  if (ghosts.some(g=>!g)) return;
  const ids = ghosts.map(item=>item.id);
  await local.addItems(ghosts);
  try {
    while (live()) {
      const holder = await read();
      const f=age()*.03;
      if (!live() || f>=28 || !holder || holder.visible===false || holder.image?.url!==subject.image.url) break;
      if (f>=0) await local.updateItems(ids,items=>{
        for (const item of items) {
          const pose=foresightPose(f,3-ids.indexOf(item.id),diameter);
          item.position = {x:holder.position.x+pose.x,y:holder.position.y+pose.y};
          item.opacity = pose.opacity;
        }
      });
      await new Promise(resolve=>setTimeout(resolve,1000/30));
    }
  } finally {
    await local.deleteItems(ids);
  }
}
