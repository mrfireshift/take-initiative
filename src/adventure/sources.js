import { prepareSource, assignIds, bookRows, restoreNotebook } from "./workspace.js";
import { MAX_SOURCE, sourceFragment } from "./import.js";
import { byId, el, button, row, dialog, dismiss, download, status, run, hint } from "./ui.js";

export function showSource(ws,section) {
  const version=section.book.editions.find(v=>v.digest===section.digest);
  const original=ws.original(section.digest);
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
    hint((version.format==="json"?"Dati della sezione con rientri":"Testo della sezione")+" · SHA-256 "+version.digest.slice(0,12)+"…"),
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
    input.accept=backup?".json":".md,.markdown,.txt,.json";
    input.click();
  }

  async function read(file) {
    if (!file) return;
    if (file.size > (restore ? 48*1024*1024 : MAX_SOURCE)) throw Error(restore?"Copia superiore a 48 MiB.":"Limite di 8 MiB per documento.");
    let text;
    try { text=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer()); }
    catch { throw Error("File non leggibile. Scegli un documento UTF-8."); }
    if (restore) {
      let copy;
      try { copy=JSON.parse(text); } catch { throw Error("Copia non leggibile."); }
      const confirm=button("Ripristina",async()=>{
        confirm.disabled=true;
        try {
          await restoreNotebook(ws,copy);
          dismiss();
          app.start();
          status("Copia ripristinata. Verifica le scene collegate.");
        } finally { confirm.disabled=false; }
      },"primary");
      dialog("Ripristina copia privata",hint(file.name+" · Verifica di originali e collegamenti."),
        hint(ws.owns(copy)?"Stessa campagna. Ritroverai anche i riferimenti alle pedine e i punti mappa.":
          "Campagna diversa o non riconosciuta. Conservo le bozze senza le pose precedenti. Verifica ogni punto in Gestisci punti prima di usarlo."),confirm);
      return;
    }
    await previewSource(file.name,text,target);
  }

  async function previewSource(filename,text,book) {
    const source=await prepareSource(filename,text);
    if (ws.parsed.has(source.digest)) throw Error("Questa edizione è già presente.");
    const before=ws.state.books.find(b=>b.id===book);
    const blocks=source.rows.flatMap(s=>s.blocks);
    const name=el("input");
    name.value=before?.name ?? source.name;
    name.maxLength=100;
    name.setAttribute("aria-label","Nome della fonte");
    const confirm=button(before?"Conferma edizione":"Importa fonte",async()=>{
      source.name=name.value.trim() || source.name;
      confirm.disabled=true;
      try {
        const saved=await ws.install(source,book);
        dismiss();
        app.openBook(saved);
        status("Importazione completata · "+source.rows.length+" sezioni");
      } finally { confirm.disabled=false; }
    },"primary","check");
    const preview=el("div","sample");
    for (const section of source.rows.slice(0,6)) preview.append(el("div","",section.title));
    let change;
    if (before) {
      name.disabled=true;
      const previous=bookRows(ws,before);
      const next=new Set(assignIds(previous,source.rows));
      const detached=previous.filter(s=>!next.has(s.id) && ws.state.cards[s.id]);
      change=hint("Le decisioni andranno verificate. Sezioni annotate che resteranno nella versione precedente: "+detached.length+".");
    }
    dialog(before?"Nuova edizione":"Importa in Avventura",
      el("label","field","Nome della fonte",name),
      hint(filename+" · "+source.rows.length+" sezioni · "+blocks.filter(b=>b.kind==="read").length+" paragrafi da leggere"),
      preview,change,hint("Conserva l’originale e l’indice privati. Usa solo documenti che puoi importare."),
      row(confirm,button("Annulla",dismiss)));
  }
  input.onchange=run(()=>read(input.files[0]));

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
    for (const book of ws.state.books) {
      const current=book.editions.find(v=>v.digest===book.head);
      const item=el("section","source",
        row(el("strong","grow",book.name),button(book.enabled?"Sospendi":"Riattiva",async()=>{
          await ws.edit(d=>{d.books.find(b=>b.id===book.id).enabled=!book.enabled;});
          app.start();
          show();
        })),hint(current.filename+" · "+current.ids.length+" sezioni"),
        row(book.enabled && button("Apri",()=>{dismiss();app.openBook(book);},"","book"),
          button("Rinomina",()=>rename(book)),button("Nuova edizione",()=>pick(book.id)),button("Originale",()=>download(current.filename,ws.original(current.digest)))));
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
        item.append(versions);
      }
      list.append(item);
    }
    const backup=button("Esporta copia privata",()=>download("avventura-privata.json",JSON.stringify(ws.export())));
    dialog("Fonti dell’avventura",list,
      row(button("Aggiungi fonte",()=>pick(),"primary","add"),button("Incolla testo",paste),ws.state.books.length?backup:button("Ripristina copia",()=>pick("",true))),
      hint("Markdown, testo o JSON di avventura · UTF-8, max 8 MiB ciascuno. La copia contiene i testi integrali e i tuoi appunti. Conservala in privato."));
  }
  byId("sources").disabled=false;
  byId("sources").onclick=show;
  document.addEventListener("dragover",event=>{
    if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
  });
  document.addEventListener("drop",run(async event=>{
    event.preventDefault();
    if (byId("modal").open || !event.dataTransfer?.files.length) return;
    if (event.dataTransfer.files.length>1) throw Error("Trascina un documento alla volta.");
    target="";restore=false;
    await read(event.dataTransfer.files[0]);
  }));
  return {show,pick,paste};
}
