import { reelFrame } from "./catalogueThornGuide.js";

const frame=1000/30;
const allowed=layer=>/^\/vfx\/s-(?:thorn-whi(?:p|ff)|rev-(?:tendril|glance))-A\.webm$/.test(layer.effect?.asset)
  && !!globalThis.document?.createElement && !!reelFrame(layer.reel,0);

// Solo Owlbear. L’elemento locale è il video dell’incantesimo. Non leggiamo
// né aggiorniamo posizioni o metadati delle pedine. Prima del primo
// fotogramma valido nascondiamo il poster a lunghezza intera.
export function prepareThorn(item,layer) {
  if(allowed(layer))item.opacity=0;
}

export function followThorn(local,id,layer,duration,start,live) {
  if(!id || !(duration>0) || !local?.updateItems || !allowed(layer) || !live())return;
  const video=document.createElement("video"),canvas=document.createElement("canvas");
  const ctx=canvas.getContext("2d");
  let closed=false,timer,chosen,last=-1,ready=-1,trim,drawn=-1,lastTrim;
  const stop=()=>{
    if(closed)return;
    closed=true;
    clearTimeout(timer);
    video.onloadedmetadata=video.onseeked=video.onerror=null;
    video.removeAttribute("src");
    video.load();
    canvas.width=canvas.height=0;
  };
  const error=e=>{if(!closed&&live())console.warn("[spell] frusta",e);stop()};
  const next=()=>{
    if(closed || !live() || (last+1)*frame>=duration-.5)return stop();
    timer=setTimeout(request,Math.max(1,Math.ceil(start+(last+1)*frame-Date.now())));
  };
  const paint=async()=>{
    if(closed || !live() || Date.now()-start>=duration)return stop();
    // Durante una presa ferma non ricodificare la stessa immagine
    // a ogni aggiornamento, né trasmetterla nuovamente al lettore.
    if(drawn===chosen && lastTrim===trim)return next();
    try{
      const w=canvas.width,h=canvas.height,x=trim*w,pad=layer.reel.lead*w;
      ctx.clearRect(0,0,w,h);
      // Se il materiale in eccesso è a sinistra della mano, scompare
      // alla base senza scalare il tratto rimasto.
      ctx.drawImage(video,-x,0);
      if(x>0)ctx.clearRect(0,0,pad,h);
      const url=canvas.toDataURL("image/png");
      await local.updateItems([id],drafts=>{
        if(closed || !live())return;
        const item=drafts.find(d=>d.id===id);
        if(!item?.image)return;
        item.image.url=url;
        item.image.mime="image/png";
        item.opacity=layer.opacity??1;
      });
      drawn=chosen;lastTrim=trim;next();
    }catch(e){error(e)}
  };
  const request=()=>{
    if(closed || !live() || Date.now()-start>=duration)return stop();
    last=Math.max(last+1,Math.floor((Date.now()-start)/frame));
    const row=reelFrame(layer.reel,last);
    if(!row)return stop();
    [chosen,trim]=row;
    if(ready===chosen)return void paint();
    video.currentTime=(chosen+.5)/30;
  };
  video.onloadedmetadata=()=>{
    canvas.width=video.videoWidth;canvas.height=video.videoHeight;
    request();
  };
  video.onseeked=()=>{ready=chosen;void paint()};
  video.onerror=error;
  video.preload="auto";video.muted=true;video.playsInline=true;
  video.src=layer.effect.asset;
  return stop;
}
