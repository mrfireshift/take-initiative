import { languages,checkSettings } from "./translationRecords.js";
import { languageSupport,createTranslator } from "./translationCore.js";
import { transferOptions } from "./translationFile.js";
import { volumeOptions } from "./volumeProgress.js";
import { button,el,hint,row,dialog,dismiss,tool,select,guardDraft } from "./ui.js";

function nativeApi() {
  try {
    if(!globalThis.Translator)return;
    return globalThis.isSecureContext && globalThis.document?.featurePolicy?.allowsFeature?.("translator")!==false ?
      globalThis.Translator : undefined;
  } catch {return undefined;}
}

export function translationOptions({ws,prefs,available,saved,showSaved,hide,start,accept,hasAgenda,selection,current}) {
  const api=nativeApi();
  let generation=0,controller,busy=false,saving=false;
  const get=()=>({from:from.value,to:to.value,scope:scope.value,personal:own.checked,glossary:terms.value.trim()});
  const message=hint("Verifico la disponibilità sul dispositivo…");
  const bar=el("progress");
  bar.hidden=true;bar.max=100;bar.setAttribute("aria-label","Preparazione della traduzione");
  const ready=el("div","translation-ready",bar,message);
  ready.setAttribute("aria-live","polite");
  const update=async()=>{
    const epoch=++generation,p=get();
    const equal=p.from===p.to;
    const support=equal?"unavailable":await languageSupport(api,p);
    if(epoch!==generation || busy || !message.isConnected)return;
    const missing=!["available","downloadable","downloading"].includes(support);
    go.disabled=batch.disabled=missing;
    whole?.update(!missing);
    message.className=missing?"alert":"hint";
    message.textContent=equal?"Scegli due lingue diverse.":missing?
      "Traduzione locale non disponibile qui. Prova Chrome su localhost o HTTPS. In una finestra incorporata l’host deve consentirla. Puoi usare le versioni salvate o aggiungerle da file.":
      support==="available"?"Il traduttore locale è pronto.":"Al primo uso il browser può scaricare il modello della lingua.";
  };
  const from=select("Traduci da",languages,prefs.from,update);
  const to=select("Traduci in",languages,prefs.to,update);
  const scope=select("Testo da tradurre",[["read","Solo brani da leggere"],["all","Testo della sezione"]],prefs.scope,()=>{});
  const own=el("input");
  own.type="checkbox";own.checked=prefs.personal;
  const terms=el("textarea");
  terms.maxLength=8000;terms.value=prefs.glossary;terms.rows=4;
  terms.placeholder="Porto del Sole\nBlack Cape = Capo Nero";
  const swap=tool("swap","Scambia le lingue",()=>{const v=from.value;from.value=to.value;to.value=v;return update();});
  const whole=selection?null:volumeOptions(ws,current,get,mode=>launch(mode));
  const fields=el("fieldset","translation-fields",
    el("div","language-pair",el("label","field","Da",from),swap,el("label","field","A",to)),
    !selection && el("label","field","Mentre leggo",scope),
    !selection && el("label","translation-own",own,"Includi le mie letture adattate"),
    whole?.panel,
    el("details","lexicon",el("summary","","Glossario del GM"+(terms.value?" · "+terms.value.split("\n").length:"")),
      hint("Un nome per riga per conservarlo. Usa = per imporre una traduzione. Restano protetti codici, dadi, cifre e nomi dei personaggi seguiti."),
      el("label","field","Termini per questa traduzione",terms)),
    !selection && transferOptions(ws,accept,get));
  const abort=button("Interrompi",()=>controller?.abort());
  abort.hidden=true;
  const progress=(percent,label,commit=false)=>{
    if(commit){saving=true;abort.disabled=true;}
    if(!controller || controller.signal.aborted || !ready.isConnected)return;
    message.textContent=label;
    bar.hidden=false;bar.value=percent;
  };
  const launch=async batchMode=>{
    if(busy)return;
    const options=get();
    if(batchMode?.key!=null)options.scope="all";
    try{checkSettings(options);}catch(error){
      message.className="alert";message.textContent=error.message;
      message.scrollIntoView({block:"nearest"});
      return;
    }
    busy=true;
    controller=new AbortController();
    const {signal}=controller;
    const version=++generation;
    const previous=modal.oncancel;
    modal.oncancel=e=>{e.preventDefault();if(!saving)controller.abort();};
    const disable=on=>{
      fields.disabled=on;
      for(const b of actions.querySelectorAll("button"))b.disabled=on && b!==abort;
      abort.hidden=!on;
    };
    disable(true);
    message.className="hint";
    progress(0,"Avvio del traduttore locale…");
    let instance;
    const cancel=()=>controller.abort();
    window.addEventListener("pagehide",cancel,{once:true});
    try{
      // Do not await feature detection here. Chrome needs this user gesture.
      instance=await createTranslator(api,options,signal,n=>progress(n,"Modello della lingua · "+n+"%"));
      signal.throwIfAborted();
      if(!ready.isConnected || version!==generation)return;
      const result=await start(options,instance,batchMode,progress,signal);
      instance=null; // ownership passes to the reader
      dismiss();
      result();
    }catch(error){
      if(!ready.isConnected)return;
      const stopped=signal.aborted;
      message.className=stopped?"hint":"alert";
      message.textContent=stopped?"Preparazione interrotta.":!instance?
        "Il traduttore non si è avviato. Controlla la rete per il primo download e i permessi del browser. Puoi riprovare.":
        error.message||"Traduzione interrotta. Resta l’originale.";
      message.scrollIntoView({block:"nearest"});
    }finally{
      instance?.destroy();
      window.removeEventListener("pagehide",cancel);
      busy=saving=abort.disabled=false;bar.hidden=true;
      disable(false);
      if(ready.isConnected && modal.open)modal.oncancel=previous;
    }
  };
  const go=button(selection?"Traduci ora":"Traduci mentre leggo",()=>launch(false),"primary","translate");
  const batch=button("Prepara scaletta",()=>launch(true),"","star");
  go.disabled=batch.disabled=true;
  const actions=row(go,hasAgenda && batch,abort,
    saved && button("Mostra salvate",async()=>{await showSaved(get());dismiss();}),
    available && button("Mostra originali",async()=>{await hide();dismiss();}));
  const modal=dialog(selection?"Traduci selezione":"Traduzione locale",
    selection && el("div","sample",selection),
    hint(selection?"Traduzione locale temporanea sul dispositivo del GM. Il testo e le impostazioni qui scelte non verranno salvati.":
      "Il browser traduce sul dispositivo del GM. Le fonti, le scelte e le note restano separate. Controlla la resa prima di leggere ad alta voce."),
    fields,ready,actions,
    !selection && hint("Mentre leggi vengono tradotti i paragrafi delle sezioni che apri. Per includere titoli, tabelle e schede usa Traduci volumi interi. Note ed esiti restano nella tua lingua."),
    hasAgenda && hint("Prepara scaletta salva solo i brani da leggere, inclusi quelli collegati e le sottosezioni delle tappe di solo indice. Le tue correzioni hanno precedenza."));
  modal.classList.add("translation-options");
  guardDraft(modal,()=>terms.value!==prefs.glossary);
  update();
}
