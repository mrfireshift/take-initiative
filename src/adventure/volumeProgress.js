import { el,button,hint,row,select,status,dialog,dismiss } from "./ui.js";
import { works } from "./shelves.js";
import { prepareVolumes,volumeCoverage } from "./volumeJob.js";

const count=p=>p.ready.toLocaleString("it")+" / "+p.total.toLocaleString("it");

export function volumeOptions(ws,current,get,launch) {
  const groups=works(ws.state.books.filter(b=>b.enabled));
  const options=[["","Tutte le fonti attive"]];
  for(const g of groups)if(g.books[0].shelf)options.push([g.key,g.name+" · Tutta l’opera"]);
  for(const g of groups)for(const b of g.books)options.push([b.id,b.name]);
  const initial=current?.book?.enabled?current.book.id:"";
  const message=hint("");
  const pick=select("Volumi da tradurre",options,initial,()=>update());
  const go=button("Traduci volume",()=>launch({key:pick.value}),"","book");
  go.disabled=true;
  const panel=el("details","lexicon whole-volume",el("summary","","Traduci volumi interi"),
    pick,row(message,go),
    hint("Titoli, testo, tabelle e schede. Le note e le letture personali sono escluse. Le correzioni hanno precedenza. Puoi usare il lettore durante la preparazione e riprendere i brani mancanti dopo una pausa."));
  let supported=false;
  function update(available=supported) {
    supported=available;
    const prefs=get();
    const p=volumeCoverage(ws,prefs,pick.value);
    const complete=p.ready===p.total;
    go.disabled=!supported || complete;
    go.textContent=complete?"Pronto":p.ready?"Riprendi traduzione":p.books>1?"Traduci volumi":"Traduci volume";
    message.textContent=count(p)+" titoli e brani";
  }
  return {panel,update};
}

export function volumeProgress(app) {
  let job;
  function start(options,model,key) {
    const controller=new AbortController();
    const signal=controller.signal;
    const label=el("span","grow");
    const bar=el("progress");
    bar.setAttribute("aria-label","Avanzamento dei volumi");
    const pause=button("Pausa",()=>{pause.disabled=true;return halt();});
    const panel=row(bar,label,pause);
    panel.classList.add("volume-progress");
    document.getElementById("workspace").before(panel);
    const active={controller,options,key};
    job=active;
    let last=0;
    function onProgress(p) {
      if(signal.aborted || job!==active)return;
      active.progress=p;
      const now=performance.now();
      if(last && now-last<150 && !p.saving && p.ready<p.total)return;
      last=now;
      bar.max=p.total;bar.value=p.ready;
      label.textContent=(p.saving?"Salvo":"Traduzione "+options.to.toUpperCase())+" · "+count(p)+" · "+p.name;
      label.title=label.textContent;
    }
    const stop=()=>controller.abort();
    window.addEventListener("pagehide",stop,{once:true});
    active.result=prepareVolumes(app.ws,options,key,model,{signal,onProgress}).then(p=>{
      if(job!==active)return;
      const title=p.paused?"In pausa":p.failed?"Preparazione parziale":"Traduzione salvata";
      const pending=p.total-p.ready;
      status(title+" · "+count(p)+(pending?" · "+pending+" in originale. Riprendi da Traduci.":""),!!p.failed);
    }).catch(error=>{
      if(job===active)status(error.message||"Salvataggio interrotto. Verifica le traduzioni disponibili.",true);
    }).finally(()=>{
      window.removeEventListener("pagehide",stop);
      try{model.destroy();}catch{/* The browser may already have discarded the model. */}
      panel.remove();
      if(job!==active)return;
      job=null;
      app.refresh();
    });
  }
  async function halt() {
    if(!job)return;
    job.controller.abort();
    return job.result;
  }
  function show() {
    const active=job;
    if(!active)return;
    const p=active.progress;
    dialog("Preparazione dei volumi",p && el("strong","",p.name+" · "+count(p)),
      hint("Il lettore resta disponibile. Le traduzioni vengono salvate progressivamente. Per altre lingue o file, metti in pausa la preparazione."),
      row(button("Continua",dismiss,"primary"),button("Salva e metti in pausa",async()=>{
        if(job===active)await halt();
        dismiss();
      })));
  }
  return {start,show,halt,get active(){return !!job;}};
}
