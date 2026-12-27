// An optional view over already rendered paragraphs. It has no scene, clipboard,
// network or tracker access. A cache entry is not an edit to a reading.
import { canTranslate,segment,translate,agendaSegments } from "./translationCore.js";
import { preferences,savedFor,saveTranslations,translationKey,readableText } from "./translationRecords.js";
import { reading } from "./reading.js";
import { translationOptions } from "./translationOptions.js";
import { translatedSearch } from "./translationTransfer.js";
import { previewTranslations } from "./translationFile.js";
import { volumeProgress } from "./volumeProgress.js";
import { hasVolumes,volumeText,volumeFor,volumeLabel } from "./languageVolumes.js";
import { button,el,hint,row,tool,dialog,dismiss,status,run } from "./ui.js";

function revise(item,entry,commit) {
  const box=el("textarea");
  const heading=item.ref.index===-1 || item.section.blocks[item.ref.index]?.kind==="heading";
  box.rows=heading?2:7;box.maxLength=heading?600:30000;box.lang=item.ref.target;
  box.value=entry?.text??"";
  const send=button("Salva correzione",async()=>{
    if(send.disabled)return;
    const text=box.value.trim();
    if(!readableText(text))throw Error("Inserisci una traduzione valida, senza segnaposto.");
    if(heading && /[\r\n]/.test(text))throw Error("Scrivi il titolo su una sola riga.");
    send.disabled=true;
    try{
      await commit(text);
      dismiss();status("Traduzione rivista dal GM");
    }finally{send.disabled=false;}
  },"primary","check");
  const modal=dialog("Traduzione del GM · "+(item.section.code||item.section.title),
    el("small","origin",item.section.book.name+" · "+item.ref.source.toUpperCase()+" → "+item.ref.target.toUpperCase()),
    el("div","sample",item.text),el("label","field","La mia traduzione",box),
    hint("Controlla nomi, numeri e condizioni. Un ricalcolo conserverà questa versione per lo stesso brano."),
    row(send,hint("Ctrl+Invio · Solo GM")));
  modal.onkeydown=e=>{
    if((e.ctrlKey||e.metaKey) && e.key==="Enter"){e.preventDefault();send.click();}
  };
  box.focus();
}

const label=opt=>opt.to.toUpperCase();
export function translationView(app) {
  const {ws}=app;
  const preparation=volumeProgress(app);
  let live=null,enabled,visible=[],task;
  let prefs=ws.state.translation?.prefs??preferences;
  // Machine output stays in memory until the GM deliberately saves it.
  // Stop before unbounded reading could fill a notebook or a browser tab.
  const pending=new Map();
  const paragraphs=new WeakMap();
  // Keep the text before rendering links, inline buttons and highlights.
  const rendered=new WeakMap();
  const shown=part=>rendered.get(part.querySelector(":scope > .translated:not([hidden])"));
  const cached=item=>{
    const saved=savedFor(ws.state.translation,item);
    if(saved?.edited)return saved;
    const text=!item.ref.own && volumeText(ws,item.section,item.ref.index,{from:item.ref.source,to:item.ref.target,scope:"all"});
    if(text)return {...item.ref,volume:true,text};
    const fresh=pending.get(translationKey(item.ref));
    return fresh?.terms===item.ref.terms?fresh:saved;
  };
  const cancel=()=>{task?.abort();task=null;};
  const stop=()=>{cancel();live?.destroy();live=null;};
  function reset(){
    stop();
    pending.clear();
    prefs=ws.state.translation?.prefs??preferences;
    enabled=!!ws.state.translation && !ws.state.translation.hidden;
  }
  reset();
  window.addEventListener("pagehide",stop,{once:true});

  const store=async(options,entries,hidden=false)=>{
    await saveTranslations(ws,options,entries,hidden);
    for(const entry of entries){
      const key=translationKey(entry);
      if(entry.edited || entry.loaded || pending.get(key)===entry)pending.delete(key);
    }
  };

  function show(part,item,entry) {
    const {source,render}=part;
    const output=entry?render(entry.text):null;
    const tag=el("span","grow",entry?
      label(prefs)+(entry.edited?(entry.loaded?" · Rivista da file":" · Rivista dal GM"):
        entry.volume?" · Volume":pending.has(translationKey(item.ref))?" · Automatica":entry.loaded?" · Automatica da file":" · Automatica salvata"):
      "Traduzione da verificare · Originale");
    if(output){
      rendered.set(output,entry.text);
      output.lang=item.ref.target;
      output.classList.add("translated");
      // A search in the source language locates the passage without
      // silently switching individual paragraphs out of the selected view.
      source.hidden=true;
      source.after(output);
    }else tag.classList.add("alert");
    const matched=output && source.querySelector("mark") && !output.querySelector("mark");
    const original=matched?"Trovato nell’originale":"Originale";
    const toggle=button("",()=>{
      source.hidden=!source.hidden;
      output.hidden=!source.hidden;
      toggle.textContent=source.hidden?original:"Traduzione";
    });
    toggle.textContent=original;
    if(matched)toggle.classList.add("found-original");
    const edit=button(entry?"Correggi":"Scrivi",()=>revise(item,entry,async text=>{
      await store(prefs,[{...item.ref,edited:true,text}]);
      app.refresh();
    }));
    const tools=row(tag,output && toggle,edit);
    tools.classList.add("translated-tools");
    if(entry?.volume || (!item.ref.own && volumeText(ws,item.section,item.ref.index,prefs))){
      if(!matched){
        tools.classList.add("volume-tools");
        source.parentNode.classList.add("with-volume");
      }
    }
    (output||source).after(tools);
  }

  async function prepare(options,model,progress,signal) {
    let omitted=0;
    const all=agendaSegments(ws,options,()=>omitted++);
    if(!all.length)throw Error("Nessuna lettura attiva nella scaletta con queste impostazioni.");
    const jobs=all.filter(item=>!savedFor(ws.state.translation,item) && (item.ref.own || !volumeText(ws,item.section,item.ref.index,options)));
    const entries=[];
    let failed=0;
    for(const [i,item] of jobs.entries()){
      signal.throwIfAborted();
      progress(Math.round(i*100/jobs.length),"Letture della scaletta · "+(i+1)+" / "+jobs.length);
      try {
        const previous=cached(item);
        entries.push(previous??{...item.ref,text:await translate(item.mask,model,signal),edited:false});
      }catch{signal.throwIfAborted();failed++;}
    }
    signal.throwIfAborted();
    if(failed===all.length)throw Error("Nessuna traduzione verificabile. Le letture restano in originale.");
    progress(100,"Salvo le letture private…",true);
    await store(options,entries);
    const unresolved=failed+omitted;
    return "Scaletta · "+(all.length-failed)+" / "+(all.length+omitted)+" letture disponibili"+(unresolved?" · "+unresolved+" in originale":"");
  }

  const hide=async()=>{
    if(ws.state.translation && !ws.state.translation.hidden)await ws.edit(d=>{d.translation.hidden=true;});
    stop();enabled=false;app.refresh();
  };
  const accept=async(options,entries,apply)=>{
    if(apply)await apply();
    else await store(options,entries);
    stop();prefs=options;enabled=true;app.refresh();
  };
  const open=()=>preparation.active?preparation.show():translationOptions({
    ws,prefs,available:enabled,saved:!!ws.state.translation,current:app.current,
    hasAgenda:Object.values(ws.state.cards).some(c=>c.star),
    hide,accept,
    showSaved(options){
      if(!hasVolumes(ws,options) && !ws.state.translation.entries.some(r=>r.source===options.from && r.target===options.to)){
        throw Error("Nessuna traduzione salvata per questa coppia di lingue.");
      }
      return accept(options,[]);
    },
    async start(options,model,batch,progress,signal) {
      cancel();
      if(batch?.key!=null){
        progress(0,"Salvo le opzioni del volume…",true);
        await store(options,[]);
        stop();
        prefs=options;enabled=true;
        return ()=>{
          app.refresh();
          preparation.start(options,model,batch.key);
        };
      }
      const report=batch?await prepare(options,model,progress,signal):"";
      stop();
      prefs=options;enabled=true;
      if(batch)model.destroy();
      else live=model;
      return ()=>{app.refresh();if(report)status(report);};
    },
  });


  // Pending items depend on the precise edition, language and wording. Never
  // let an import, a suspended book or a changed reading enter a later save.
  function prune() {
    for(const [key,ref] of pending){
      const section=ws.rows.get(ref.id);
      if(!section?.book.enabled || section.old || section.digest!==ref.digest){
        pending.delete(key);continue;
      }
      const own=ref.own?reading(ws,section,ref.index)?.text:undefined;
      if(ref.own && own==null){pending.delete(key);continue;}
      if(prefs.from===ref.source && prefs.to===ref.target){
        try {
          const fresh=segment(section,ref.index,prefs,ws.state.topics,own).ref;
          if(ref.input!==fresh.input || ref.terms!==fresh.terms)pending.delete(key);
        } catch {pending.delete(key);}
      }
    }
  }

  function register(part,section,index,personal,render) {
    if(section.old || !section.book.enabled)return;
    const block=section.blocks[index];
    const source=part.querySelector(":scope > .prose,:scope > .table-text");
    const stored=enabled && personal==null && entryFor(section,index);
    if(!source || (personal!=null?!prefs.personal:!stored && !canTranslate(block,"all")))return;
    paragraphs.set(source,{section,index});
    if(enabled && (stored || personal!=null || canTranslate(block,prefs.scope))){
      visible.push({source,render,section,index,personal,read:personal!=null||block.kind==="read"});
    }
  }

  // A phrase is a temporary lookup, never a translation of the whole block.
  // Use only one registered source paragraph. No comments, notes or sheets.
  function selection(s) {
    const text=s?.toString().trim();
    if(!text || text.length>3000)return;
    const prose=node=>(node?.nodeType===1?node:node?.parentElement)?.closest(".prose");
    const source=prose(s.anchorNode);
    if(!source || !source.isConnected || source!==prose(s.focusNode))return;
    const ref=paragraphs.get(source);
    if(!ref)return;
    return ()=>translationOptions({prefs,selection:text,async start(options,model,_,progress,signal){
      progress(100,"Traduco la selezione…");
      const item=segment(ref.section,ref.index,options,ws.state.topics,text);
      const rendered=await translate(item.mask,model,signal);
      model.destroy();
      return ()=>{
        const translated=el("div","prose",rendered);
        translated.lang=options.to;
        dialog("Traduzione della selezione",
          el("small","origin",ref.section.book.name+" · "+options.from.toUpperCase()+" → "+label(options)),
          el("div","sample",text),el("section","block read",translated),
          hint("Traduzione automatica temporanea. Usa Traduci nella sezione per salvare paragrafi interi."),
          button("Chiudi traduzione",dismiss,"primary"));
      };
    }});
  }

  function mount(panel) {
    const trigger=tool("translate","Traduci",open,"translate-open");
    trigger.setAttribute("aria-pressed",String(enabled));
    panel.querySelector(".source-title").after(trigger);
    const bulk=hasVolumes(ws,prefs);
    // Keep the language control within reach while the GM scrolls a long
    // section. The action does not depend on a translator being installed.
    if(bulk){
      const current=(enabled?prefs.to:prefs.from).toUpperCase();
      const target=(enabled?prefs.from:prefs.to).toUpperCase();
      const swap=button(target,enabled?hide:()=>accept(prefs,[]),"switch-language","swap",
        enabled?"Mostra originali":"Mostra traduzione salvata");
      swap.prepend(el("strong","",current));
      swap.setAttribute("aria-keyshortcuts","Alt+T");
      document.querySelector("#bar .lookup").after(swap);
    }
    if(!enabled || (bulk && !visible.length && !pending.size && panel.querySelector(".plot-links"))){
      return;
    }
    const tabs=panel.querySelector(".tabs");
    const line=el("span","grow");
    line.setAttribute("aria-live","polite");
    let working=false,done=0,ready=0,invalid=0;
    const total=visible.length;
    const save=button("",async()=>{
      if(save.disabled)return;
      save.disabled=true;
      try{
        prune();
        if(!pending.size){app.refresh();return;}
        await store(prefs,[...pending.values()]);
        app.refresh();
        status("Traduzioni salvate nel taccuino");
      }finally{save.disabled=false;}
    },"","", "Salva tutte le traduzioni in memoria nel taccuino privato");
    const finish=button("Traduci",open);
    const halt=!bulk && tool("close","Mostra originali",hide);
    const strip=row(line,finish,save,halt);
    strip.classList.add("translation-bar");
    tabs.after(strip);
    const repaint=()=>{
      const title=label(prefs)+" · "+(prefs.scope==="read"?"Letture":"Testo");
      const counts=total?(working?"In corso · ":"")+ready+" / "+total:
        panel.querySelector(".children")?"Vedi sottosezioni":"Nessun brano";
      line.textContent=title+" · "+counts+(invalid?" · "+invalid+" da verificare":"");
      save.hidden=!pending.size;
      save.textContent="Salva · "+pending.size;
      finish.hidden=!!live || !total || ready===total;
      strip.setAttribute("aria-busy",String(working));
    };
    const signal=(task=new AbortController()).signal;
    const jobs=[];
    for(const part of visible){
      let item;
      try{item=segment(part.section,part.index,prefs,ws.state.topics,part.personal);}
      catch{invalid++;continue;}
      const entry=cached(item);
      if(entry){show(part,item,entry);ready++;}
      else if(live)jobs.push({item,part});
    }
    working=!!jobs.length;
    repaint();
    // Read-aloud text first. Keep sequential calls for providers that share
    // a queue. Navigation aborts both the call and its late UI callback.
    const queue=async()=>{
      for(const {item,part} of jobs.sort((a,b)=>Number(b.part.read)-Number(a.part.read))){
        if(signal.aborted || !part.source.isConnected)return;
        let entry=cached(item);
        if(!entry && pending.size>=500){
          working=false;repaint();
          line.textContent=label(prefs)+" · Salva per continuare";
          return;
        }
        try{
          if(!entry)entry={...item.ref,edited:false,text:await translate(item.mask,live,signal)};
        }catch{
          if(signal.aborted)return;
          invalid++;
        }
        if(signal.aborted || !part.source.isConnected)return;
        if(entry){
          pending.set(translationKey(item.ref),entry);
          ready++;
        }
        show(part,item,entry);
        working=++done<jobs.length;
        repaint();
      }
    };
    run(queue)();
  }

  async function close(exit) {
    if(preparation.active)await preparation.halt();
    prune();
    if(!pending.size)return exit();
    const save=button("Salva ed esci",async()=>{
      if(save.disabled)return;
      save.disabled=true;
      try {
        cancel();
        await store(prefs,[...pending.values()],!enabled);
        dismiss();await exit();
      }finally{save.disabled=false;}
    },"primary","check");
    dialog("Traduzioni in memoria · "+pending.size,
      hint("Le traduzioni automatiche non salvate andranno perse. Le fonti e le correzioni già salvate restano nel taccuino."),
      row(save,button("Esci senza salvare",()=>{cancel();dismiss();return exit();}),button("Annulla",dismiss)));
  }

  let last,applied,index;
  function searchIndex() {
    if(!ws.state.translation || !enabled && !hasVolumes(ws,prefs))return;
    if(last!==ws.state || applied!==prefs){
      index=translatedSearch(ws,prefs);
      last=ws.state;applied=prefs;
    }
    return index;
  }
  function entryFor(section,n,own=false) {
    if(!enabled || section.old || !section.book.enabled)return;
    return searchIndex()?.get(section.id)?.find(v=>v.index===n && !!v.own===own);
  }
  const title=section=>entryFor(section,-1)?.text??section.title;
  const bookName=book=>enabled && prefs.scope==="all" && volumeFor(ws,book.head,prefs)?.name || book.name;
  const linkLabel=(section,label)=>enabled && !section.old && volumeLabel(volumeFor(ws,section.digest,prefs),label) || label;
  const text=(section,n,personal)=>entryFor(section,n,personal!=null)?.text??personal??section.blocks[n]?.text;
  function titleNode(section,n=-1) {
    const entry=entryFor(section,n);
    const original=n===-1?section.title:section.blocks[n].text;
    const node=n===-1?el("h2","",entry?.text??original):el("h3","subheading",entry?.text??original);
    node.title=original;
    if(entry){
      node.lang=prefs.to;
      node.append(tool("pen",n===-1?"Correggi titolo tradotto":"Correggi sottotitolo tradotto",()=>{
        const item=segment(section,n,prefs,ws.state.topics);
        revise(item,entry,async value=>{
          await store(prefs,[{...item.ref,edited:true,text:value}]);
          app.refresh();
        });
      },"edit-title"));
    }
    return node;
  }
  return {begin(){cancel();visible=[];document.querySelector("#bar .switch-language")?.remove();},
    get showing(){return enabled;},
    register,mount,close,reset,searchIndex,selection,titleNode,title,bookName,linkLabel,text,shown,
    addFile(data,name){
      if(preparation.active)throw Error("Metti in pausa la traduzione prima di importare un altro file di traduzioni.");
      return previewTranslations(ws,accept,data,name);
    }};
}
