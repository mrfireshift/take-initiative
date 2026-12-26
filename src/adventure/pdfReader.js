// Imported only for a PDF. Use the local worker and a byte array. No viewer,
// PDF scripting, embedded media, form handling, network URLs or annotation layer.
import {getDocument,GlobalWorkerOptions,Util,AnnotationMode} from "pdfjs-dist/build/pdf.mjs";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import {linesOf,MAX_PAGES} from "./pdfLayout.js";
import {button,dialog,dismiss,el,row,hint} from "./ui.js";

GlobalWorkerOptions.workerSrc=worker;
function open(bytes) {
  return getDocument({data:bytes.slice(),isEvalSupported:false,enableXfa:false,useWorkerFetch:false,
    stopAtErrors:false,maxImageSize:16000000,canvasMaxAreaInBytes:64000000,useWasm:false,
    disableAutoFetch:true,disableStream:true,disableRange:true,verbosity:0});
}
const message=error=>error?.name==="PasswordException"?"Il PDF richiede una password. Scegli una copia leggibile.":
  "PDF non leggibile. Verifica il file o usa la versione testuale.";

export async function extractPdf(bytes,{signal,progress}={}) {
  signal?.throwIfAborted();
  const task=open(bytes);
  const cancel=()=>{void task.destroy().catch(()=>{});};
  signal?.addEventListener("abort",cancel,{once:true});
  try {
    let doc;
    try {doc=await task.promise;} catch(e) {throw Error(message(e));}
    if (doc.numPages>MAX_PAGES) throw Error("Limite di "+MAX_PAGES+" pagine. Scegli un capitolo.");
    const pages=[];
    let size=0;
    for(let i=1;i<=doc.numPages;i++) {
      signal?.throwIfAborted();
      progress?.(i,doc.numPages);
      let lines;
      try {
        const page=await doc.getPage(i);
        const text=await page.getTextContent();
        if (text.items.length>30000) throw Error();
        lines=linesOf(text.items,page.getViewport({scale:1}),Util.transform);
        page.cleanup();
      } catch {throw Error("Non posso leggere la pagina "+i+". Verifica il file o usa un capitolo più breve.");}
      size+=new TextEncoder().encode(JSON.stringify(lines)).length;
      if (size>7*1024*1024) throw Error("Indice PDF troppo grande. Scegli un capitolo.");
      pages.push(lines);
    }
    return pages;
  } finally {
    signal?.removeEventListener("abort",cancel);
    await task.destroy().catch(()=>{});
  }
}

export async function showPdf(bytes,section,download) {
  const box=el("div","pdf-viewport");
  const place=el("small","grow origin");
  const prev=button("Precedente",()=>move(-1),"","prev");
  const next=button("Successiva",()=>move(1),"","next");
  const fit=button("Ingrandisci",()=>{big=!big;return draw();},"","resize");
  const here=button("Alla sezione",()=>{number=section.page;return draw();},"","pin");
  const modal=dialog(section.book.name,row(prev,place,next),box,row(fit,here,
    button("Scarica originale",download),button("Torna al testo",dismiss)));
  modal.className="pdf-source";
  let doc,number=section.page,big=false,closed=false,job;
  const task=open(bytes);
  const disable=value=>{prev.disabled=next.disabled=fit.disabled=here.disabled=value;};
  const move=step=>{number+=step;return draw();};
  const clear=()=>{
    if (closed) return;
    closed=true;
    job?.cancel();
    void task.destroy().catch(()=>{});
  };
  modal.onclose=clear;
  async function draw() {
    disable(true);
    try {
      const page=await doc.getPage(number);
      if (closed) return;
      place.textContent=number+" / "+doc.numPages;
      fit.lastChild.textContent=big?"Adatta":"Ingrandisci";
      const size=page.getViewport({scale:1});
      const width=Math.max(280,box.clientWidth-16)*(big?1.8:1);
      const zoom=Math.min(width/size.width*Math.min(2,window.devicePixelRatio||1.4),
        Math.sqrt(4200000/(size.width*size.height)),4096/Math.max(size.width,size.height));
      const view=page.getViewport({scale:zoom});
      const canvas=el("canvas");
      canvas.width=Math.ceil(view.width);
      canvas.height=Math.ceil(view.height);
      canvas.style.width=width+"px";
      canvas.setAttribute("aria-label","Pagina "+number);
      const wrap=el("div","pdf-paper",canvas);
      box.replaceChildren(wrap);
      box.scrollLeft=box.scrollTop=0;
      const rect=section.bounds;
      if (number===section.page && rect) {
        const marker=el("div","pdf-locator");
        const [x,y,r,b]=rect;
        Object.assign(marker.style,{left:x/10+"%",top:y/10+"%",width:(r-x)/10+"%",height:(b-y)/10+"%"});
        wrap.append(marker);
        marker.scrollIntoView({block:"center",inline:"center"});
      }
      job=page.render({canvas,viewport:view,annotationMode:AnnotationMode.DISABLE});
      await job.promise;
      job=null;
      page.cleanup();
    } finally {
      disable(false);
      prev.disabled=number<=1;
      next.disabled=number>=doc.numPages;
      here.disabled=number===section.page;
    }
  }
  disable(true);
  try {
    doc=await task.promise;
    if (!closed) await draw();
  } catch(e) {
    if (!closed) {box.replaceChildren(hint(message(e)));disable(true);clear();}
  }
}
