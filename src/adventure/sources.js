import { prepareSource, restoreNotebook, MAX_BACKUP } from "./workspace.js";
import { LANGUAGE_FILE, LANGUAGE_LIMIT } from "./languageVolumes.js";
import { inPrintOrder, nextVolumePosition } from "./shelves.js";
import { figureList, rasterName } from "./figureStore.js";
import { figureDialog } from "./figures.js";
import { arrangeVolume } from "./shelfView.js";
import { previewChanges,showChanges } from "./review.js";
import { PDF_LIMIT,pdfRows } from "./pdfLayout.js";
import { MAX_SOURCE, sourceFragment, fold } from "./import.js";
import { readText, inspectFiles } from "./batch.js";
import { byId, el, button, row, dialog, dismiss, download, status, run, hint, select } from "./ui.js";

const sectionsLabel=n=>n===1?"1 sezione":n+" sezioni";

export function showSource(ws,section) {
  const version=section.book.editions.find(v=>v.digest===section.digest);
  const original=ws.original(section.digest);
  if (version.format==="pdf") return import("./pdfReader.js").then(m=>m.showPdf(original,section,
    ()=>download(version.filename,original)));
  const next=ws.parsed.get(section.digest)[section.index+1];
  const text=sourceFragment(original,section,next);
  const preview=el("pre","source-text");
  const more=button("Continua",append);
  let end=0;
  function append() {
    preview.append(text.slice(end,end+32000));
    end+=32000;
    more.hidden=end>=text.length;
  }
  append();
  const location=section.page?"p. "+section.page:section.line?"riga "+section.line:"";
  dialog(section.title,el("small","origin",[version.filename,location,section.native && "ID "+section.native].filter(Boolean).join(" · ")),
    hint((version.format==="canvas"?"Scheda e collegamenti":version.format==="json"?"Dati della sezione con rientri":"Testo della sezione")+" · SHA-256 "+version.digest.slice(0,12)+"…"),
    preview,row(more,button("Scarica originale",()=>download(version.filename,original),"","book"),button("Torna al testo",dismiss)));
}

export function library(app) {
  const {ws}=app;
  const input=byId("files");
  let target="", restore=false;

  function pick(book="", backup=false) {
    target=book;
    restore=backup;
    input.value="";
    input.multiple=!backup && !book;
    input.accept=backup?".json":".md,.markdown,.txt,.json,.pdf,.canvas";
    input.click();
  }

  async function read(file) {
    if (!file) return;
    if (!restore && /\.pdf$/i.test(file.name)) {
      if (file.size>PDF_LIMIT) throw Error("Limite di 16 MiB per PDF. Seleziona un capitolo.");
      const abort=new AbortController();
      const progress=el("progress");
      const text=hint("Apro il documento nel lettore locale…");
      const modal=dialog("Importa PDF",text,progress,button("Annulla",()=>{abort.abort();dismiss();}));
      modal.oncancel=()=>abort.abort();
      try {
        await previewSource(file.name,new Uint8Array(await file.arrayBuffer()),target,{
          signal:abort.signal,progress(i,total) {
            progress.max=total;progress.value=i;text.textContent="Lettura pagina "+i+" di "+total;
          }});
      } catch(e) {if (!abort.signal.aborted) {dismiss();throw e;}}
      return;
    }
    const candidate=!restore && !target && /\.json$/i.test(file.name);
    if (file.size > (restore ? MAX_BACKUP : candidate?LANGUAGE_LIMIT:MAX_SOURCE)) throw Error(restore?"Copia superiore a 88 MiB.":candidate?"Limite di 24 MiB per una raccolta di traduzioni.":"Limite di 8 MiB per documento.");
    const text=await readText(file);
    if(candidate && (text.slice(0,200).includes("ti-private-translations") || text.slice(0,200).includes(LANGUAGE_FILE))){
      let data;
      try {data=JSON.parse(text.replace(/^\uFEFF/,""));} catch {throw Error("File JSON non leggibile.");}
      if(data?.type==="ti-private-translations" || data?.type===LANGUAGE_FILE){
        if(!ws.state.books.length)throw Error("Importa prima i documenti originali e poi le traduzioni.");
        return app.translations.addFile(data,file.name);
      }
    }
    if (restore) {
      let copy;
      try { copy=JSON.parse(text.replace(/^\uFEFF/,"")); } catch { throw Error("Copia non leggibile."); }
      const confirm=button("Ripristina",async()=>{
        confirm.disabled=true;
        const modal=byId("modal");
        modal.oncancel=e=>e.preventDefault();
        try {
          await restoreNotebook(ws,copy);
          dismiss();
          app.translations.reset();
          app.start();
          status("Copia ripristinata. Verifica le scene collegate.");
        } finally { confirm.disabled=false;modal.oncancel=null; }
      },"primary");
      dialog("Ripristina copia privata",hint(file.name+" · Verifica di originali e collegamenti."),
        hint(ws.owns(copy)?"Stessa campagna. Ritroverai anche i riferimenti alle pedine e i punti mappa.":
          "Campagna diversa o non riconosciuta. Conservo le bozze senza le pose precedenti. Verifica ogni punto in Gestisci punti prima di usarlo."),confirm);
      return;
    }
    await previewSource(file.name,text,target);
  }

  async function previewSource(filename,text,book,options) {
    const source=await prepareSource(filename,text,options);
    if (options?.signal.aborted) return;
    if (ws.parsed.has(source.digest)) throw Error("Questa edizione è già presente.");
    const before=ws.state.books.find(b=>b.id===book);
    const {name,summary,preview,change}=sample(source,before);
    const cancel=button("Annulla",dismiss);
    const confirm=button(before?"Conferma edizione":"Importa fonte",async()=>{
      source.name=name.value.trim() || source.name;
      const modal=byId("modal");
      cancel.disabled=confirm.disabled=true;
      modal.oncancel=e=>e.preventDefault();
      try {
        const keep=change?.querySelector("input")?.checked===true;
        const current=app.current?.id;
        const saved=await ws.install(source,book,keep);
        dismiss();
        const anchor=before && ws.rows.get(current);
        if (anchor?.book.enabled && !anchor.old) app.navigate(anchor);
        else app.openBook(saved);
        status("Importazione completata · "+sectionsLabel(source.rows.length));
      } finally { cancel.disabled=confirm.disabled=false;modal.oncancel=null; }
    },"primary","check");
    dialog(before?"Nuova edizione":"Importa in Avventura",
      el("label","field","Nome della fonte",name),
      summary,preview,change,hint("Conserva l’originale e l’indice privati. Usa solo documenti che puoi importare."),
      row(confirm,cancel));
  }

  function sample(source,before) {
    const {filename}=source;
    const name=el("input");
    name.value=before?.name ?? source.name;
    name.maxLength=100;
    name.setAttribute("aria-label","Nome della fonte");
    const pdf=source.format==="pdf";
    const summary=hint(""),change=before && el("div","edition");
    const preview=el("div","sample");
    const excerpt=pdf && el("div","pdf-excerpt");
    if (before) name.disabled=true;
    let page=1;
    function previewPage() {
      const sections=source.rows.filter(r=>r.page===page);
      excerpt.replaceChildren(el("small","origin",sections[0]?.split?"Due colonne":"Una colonna"));
      for (const s of sections) {
        excerpt.append(el("strong","",s.title),...s.blocks.slice(0,60).map(b=>el("p","",b.text)));
      }
      if (sections.length===1 && !sections[0].blocks.length) excerpt.append(hint("Pagina senza testo estratto. Rimane nell’originale."));
      excerpt.scrollTop=0;
    }
    function paint() {
      const blocks=source.rows.flatMap(s=>s.blocks);
      const readings=blocks.filter(b=>b.kind==="read").length;
      summary.textContent=filename+" · "+sectionsLabel(source.rows.length)+" · "+(readings===1?"1 paragrafo":readings+" paragrafi")+" da leggere";
      if (pdf) {
        const empty=source.text.pages.filter(p=>!p.length).length;
        if (empty) summary.textContent+=" · Pagine senza testo "+empty;
        previewPage();
      } else preview.replaceChildren(...source.rows.slice(0,6).map(s=>el("div","",s.title)));
      if (before) change.replaceChildren(previewChanges(ws,before,source));
    }
    if (pdf) {
      const layout=select("Ordine di lettura",[["auto","Colonne automatiche"],["single","Riga per riga"],["double","Due colonne"]],
        "auto",value=>{source.rows=pdfRows(source.text.pages,value);source.layout=value;paint();});
      const selectPage=select("Pagina di anteprima",source.text.pages.map((_,i)=>[String(i+1),"Pagina "+(i+1)]),"1",
        value=>{page=Number(value);previewPage();});
      preview.append(el("div","pdf-options",layout,selectPage),excerpt,
        hint("Controlla l’ordine su più pagine. La scelta vale per tutto il documento. Dal titolo puoi aprire la pagina originale."));
    }
    paint();
    return {name,summary,preview,change};
  }

  async function readFiles(files) {
    if (files.length<2) return read(files[0]);
    if (target || restore) throw Error("Scegli un solo file per aggiornare un’edizione o ripristinare una copia.");
    const abort=new AbortController();
    const progress=el("progress");
    const info=hint("Verifico i documenti…");
    const modal=dialog("Importa fonti",info,progress,button("Annulla",()=>{abort.abort();dismiss();}));
    modal.oncancel=()=>abort.abort();
    let rows;
    try {
      rows=await inspectFiles(files,ws.parsed,prepareSource,{limit:MAX_BACKUP,signal:abort.signal,progress(i,n,page,total){
        progress.max=n;progress.value=i-1+(page?page/total:0);
        info.textContent="Documento "+i+" di "+n+(page?" · Pagina "+page+" di "+total:"");
      }});
    } catch (e) {
      if (!abort.signal.aborted) {dismiss();throw e;}
      return;
    }
    const list=el("div","sources");
    const items=[];
    const selected=()=>items.filter(item=>item.tick?.checked);
    const work=el("input");
    work.maxLength=100;
    work.placeholder="Lascia vuoto per fonti separate";
    work.setAttribute("aria-label","Titolo dell’opera");
    const names=el("datalist");
    names.id="batch-works";
    for(const title of new Set(ws.state.books.map(b=>b.shelf?.work).filter(Boolean)))names.append(new Option(title,title));
    work.setAttribute("list",names.id);
    const about=hint("");
    work.oninput=()=>{
      const title=work.value.trim();
      const existing=title && ws.state.books.some(b=>b.shelf?.work===title);
      about.textContent=existing?"Aggiungo i capitoli all’opera esistente dalla posizione "+nextVolumePosition(ws.state.books,title)+".":
        title?"Nuova opera · Un capitolo per file, nell’ordine qui sotto.":"Con un titolo puoi sfogliare e tradurre i file come un’unica opera.";
    };
    work.oninput();
    const order=select("Ordine dei file",[["input","Come selezionati"],["name","Per nome del file"]],"input",value=>{
      items.sort((a,b)=>value==="name"?a.filename.localeCompare(b.filename,"it",{numeric:true}):a.index-b.index);
      list.replaceChildren(...items.map(item=>item.view));
    });
    const cancel=button("Annulla",dismiss);
    const confirm=button("",async()=>{
      const active=selected();
      cancel.disabled=confirm.disabled=true;
      modal.oncancel=e=>e.preventDefault();
      try {
        const saved=await ws.installAll(active.map(({name,source})=>({...source,name:name.value.trim()||source.name})),"",false,work.value);
        dismiss();
        app.openBook(saved[0]);
        status("Importazione completata · "+(saved.length===1?"1 fonte":saved.length+" fonti"));
      } finally {cancel.disabled=false;modal.oncancel=null;count();}
    },"primary");
    const count=()=>{
      const n=selected().length;
      confirm.textContent=n===1?"Importa 1 fonte":"Importa "+n+" fonti";
      confirm.disabled=!n||cancel.disabled;
    };
    for (const [index,{source,error,filename}] of rows.entries()) {
      const view=el("section","source");
      list.append(view);
      if (!source) {
        view.append(el("strong","",filename),el("small","alert",error));
        items.push({index,filename,view});
        continue;
      }
      const {name,summary,preview}=sample(source);
      const tick=el("input");
      tick.type="checkbox";tick.checked=true;
      tick.setAttribute("aria-label","Importa "+filename);
      tick.onchange=()=>{name.disabled=!tick.checked;count();};
      const details=el("details","",el("summary","","Anteprima"),preview);
      if (source.format==="pdf") details.open=true;
      items.push({source,name,tick,index,filename,view});
      view.append(row(tick,name),summary,details);
    }
    count();
    dialog("Importa fonti",hint("Gli originali restano separati. Per sostituire un documento usa «Nuova edizione» in Fonti."),
      names,row(el("label","field grow","Opera (facoltativa)",work),el("label","field","Ordine",order)),
      about,list,row(confirm,cancel)).className="batch";
  }
  input.onchange=run(()=>readFiles(Array.from(input.files)));

  function paste() {
    const text=el("textarea");
    text.rows=12;
    text.spellcheck=false;
    text.placeholder="# Titolo\n## A1. Luogo\n> [!read] Testo da leggere\n\nSegreto. Indicazione per il GM";
    dialog("Incolla testo o Markdown",hint("Dai un titolo alla fonte nell’anteprima. Verrà salvata come Markdown privato."),
      el("label","field","Testo della fonte",text),
      row(button("Anteprima",()=>previewSource("Appunti.md",text.value,""),"primary","book"),button("Annulla",dismiss)));
    text.focus();
  }
  function rename(book) {
    const name=el("input");
    name.maxLength=100;
    name.value=book.name;
    const save=button("Salva nome",async()=>{
      if (!name.value.trim()) throw Error("Scrivi il nome della fonte.");
      await ws.edit(d=>{d.books.find(b=>b.id===book.id).name=name.value.trim();});
      app.refresh();show();
    },"primary","check");
    const pop=dialog("Rinomina fonte",el("label","field","Nome nel lettore",name),hint("Il nome del documento originale rimane invariato."),row(save,button("Annulla",show)));
    pop.onkeydown=e=>{if(e.key==="Enter" && e.target===name)save.click();};
    name.focus();name.select();
  }

  function show() {
    const list=el("div","sources");
    const filter=el("input");
    filter.type="search";
    filter.placeholder="Cerca fonte, file o opera…";
    filter.setAttribute("aria-label","Cerca nelle fonti");
    const catalog=[];
    for (const book of inPrintOrder(ws.state.books)) {
      const current=book.editions.find(v=>v.digest===book.head);
      const item=el("section","source",
        row(el("strong","grow",app.translations.bookName(book)),button(book.enabled?"Sospendi":"Riattiva",async()=>{
          await ws.edit(d=>{d.books.find(b=>b.id===book.id).enabled=!book.enabled;});
          app.start();
          show();
        })),hint(current.filename+" · "+sectionsLabel(current.ids.length)),
        row(book.enabled && button("Apri",()=>{dismiss();app.openBook(book);},"","book"),
          button("Rinomina",()=>rename(book)),button("Organizza",()=>arrangeVolume(app,book,show)),
          button("Nuova edizione",()=>pick(book.id)),button("Originale",()=>download(current.filename,ws.original(current.digest)))));
      if (book.editions.length>1) {
        const versions=el("details","",el("summary","","Edizioni · "+book.editions.length));
        for (const v of book.editions.slice().reverse()) {
          versions.append(row(el("small","grow",new Date(v.at).toLocaleDateString("it")+" · "+v.digest.slice(0,8)),
            button("Scarica",()=>download(v.filename,ws.original(v.digest))),
            v.digest!==book.head && button("Usa questa",async()=>{
              await ws.edit(d=>{d.books.find(b=>b.id===book.id).head=v.digest;});
              app.start(); show();
            })));
        }
        if (current.parent) item.append(button("Variazioni",()=>showChanges(app,book,current,show),"","compare"));
        item.append(versions);
      }
      const group=[book.shelf?.work,book.shelf?.part].filter(Boolean).join(" · ");
      if (group) item.prepend(el("small","group",group));
      const title=app.translations.bookName(book);
      catalog.push({item,label:fold([group,title,current.filename,book.name].join(" "))});
      list.append(item);
    }
    const none=hint("Nessuna fonte corrispondente.");
    none.hidden=true;
    list.append(none);
    filter.oninput=()=>{
      const active=fold(filter.value);
      for(const {item,label} of catalog)item.hidden=!label.includes(active);
      none.hidden=catalog.some(({item})=>!item.hidden);
      list.scrollTop=0;
    };
    const backup=button("Esporta copia privata",()=>download("avventura-privata.json",JSON.stringify(ws.export())));
    const pop=dialog("Fonti dell’avventura",row(filter),list,
      row(button("Aggiungi fonte",()=>pick(),"primary","add"),button("Incolla testo",paste),
        figureList(ws).size>0 && button("Collega figure",()=>figureDialog(app),"","link"),
        ws.state.books.length?backup:button("Ripristina copia",()=>pick("",true))),
      hint("Markdown, testo, JSON di avventura o Canvas di testo · UTF-8, max 8 MiB. PDF testuale · max 16 MiB e 360 pagine. La copia contiene testi, appunti e figure. Conservala in privato."));
    pop.classList.add("library-dialog");
    filter.hidden=catalog.length<5;
  }
  byId("sources").disabled=false;
  byId("sources").onclick=show;
  document.addEventListener("dragover",event=>{
    if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
  });
  document.addEventListener("drop",run(async event=>{
    event.preventDefault();
    if (byId("modal").open || !event.dataTransfer?.files.length) return;
    target="";restore=false;
    const files=Array.from(event.dataTransfer.files);
    if(files.every(f=>rasterName(f.name)) && figureList(ws).size)return figureDialog(app,files);
    await readFiles(files);
  }));
  return {show,pick,paste};
}
