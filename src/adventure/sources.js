import { prepareSource, assignIds, bookRows, restoreNotebook } from "./workspace.js";
import { MAX_SOURCE } from "./import.js";
import { byId, el, button, row, dialog, dismiss, download, status, run, hint } from "./ui.js";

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
      dialog("Ripristina copia privata",hint(file.name+" · Verifica di originali e collegamenti. Le posizioni valgono solo nelle scene di origine."),confirm);
      return;
    }
    const source=await prepareSource(file.name,text);
    if (ws.parsed.has(source.digest)) throw Error("Questa edizione è già presente.");
    const before=ws.state.books.find(b=>b.id===target);
    const blocks=source.rows.flatMap(s=>s.blocks);
    const name=el("input");
    name.value=before?.name ?? source.name;
    name.maxLength=100;
    name.setAttribute("aria-label","Nome della fonte");
    const confirm=button(before?"Conferma edizione":"Importa fonte",async()=>{
      source.name=name.value.trim() || source.name;
      confirm.disabled=true;
      try {
        const saved=await ws.install(source,target);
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
      hint(file.name+" · "+source.rows.length+" sezioni · "+blocks.filter(b=>b.kind==="read").length+" paragrafi da leggere"),
      preview,change,hint("Conserva l’originale e l’indice privati. Usa solo documenti che puoi importare."),
      row(confirm,button("Annulla",dismiss)));
  }
  input.onchange=run(()=>read(input.files[0]));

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
        item.append(versions);
      }
      list.append(item);
    }
    const backup=button("Esporta copia privata",()=>download("avventura-privata.json",JSON.stringify(ws.export())));
    dialog("Fonti dell’avventura",list,
      row(button("Aggiungi fonte",()=>pick(),"primary","add"),ws.state.books.length?backup:button("Ripristina copia",()=>pick("",true))),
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
  return {show,pick};
}
