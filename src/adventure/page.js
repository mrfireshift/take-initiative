import OBR from "@owlbear-rodeo/sdk";
import { adventureArchive } from "#platform";
import { ADVENTURE_ID } from "./open.js";
import { openNotebook, search } from "./workspace.js";
import { fold } from "./import.js";
import { library } from "./sources.js";
import { reader } from "./reader.js";
import { bindMap } from "./map.js";
import { el, button, byId, tool, row, icon, select, hint, run } from "./ui.js";

function mount(ws) {
  const panel=byId("panel"), side=byId("index"), workspace=byId("workspace");
  const history=[];
  let source="", filter="", stars=false, query="", location=null, limit=80;
  const input=el("input");
  input.type="search";
  input.placeholder="Cerca luoghi, persone, appunti…";
  input.setAttribute("aria-label","Cerca nell’avventura");
  input.autocomplete="off";
  const narrow=matchMedia("(max-width: 610px)");
  const indexButton=tool("index","Mostra o nascondi indice",()=>toggleIndex());
  const back=tool("back","Indietro · Alt+←",()=>goBack());
  const favorite=tool("star","Scaletta della sessione",()=>{
    stars=!stars;
    input.value=query=source=filter="";
    refreshIndex(true);
  });
  const searchBox=el("label","lookup grow",icon("search"),input);
  byId("bar").append(indexButton,back,searchBox,favorite);

  function toggleIndex(open=side.hidden) {
    side.hidden=!open;
    indexButton.setAttribute("aria-pressed",String(open));
  }
  function matches() {
    if (!stars) return search(ws,query,source,filter);
    const saved=[...ws.rows.values()].filter(r=>r.book.enabled && (ws.state.cards[r.id]?.star || (r.old && ws.state.cards[r.id])));
    return saved.filter(r=>!query || fold([r.title,r.body,ws.state.cards[r.id].note].join(" ")).includes(fold(query)));
  }
  function list(keep=false) {
    const results=byId("results");
    const top=keep?results.scrollTop:0;
    const hits=matches();
    results.replaceChildren();
    byId("count").textContent=(stars?"Scaletta":query?"Risultati":"Indice")+" · "+hits.length;
    let last="", lastParent="";
    for (const r of hits.slice(0,limit)) {
      if (last!==r.book.id && (!source || stars)) {
        results.append(el("h3","group",r.book.name));
        last=r.book.id;
      }
      const parent=r.trail[0] ?? "";
      if ((query || stars || filter) && parent && parent!==lastParent) results.append(el("small","path",parent));
      lastParent=parent;
      const active=r.id===location?.id;
      const item=button("",()=>navigate(r),"entry"+(r.depth===1?" chapter":"")+(active?" current":""));
      const card=ws.state.cards[r.id];
      const title=el("span","entry-title",r.title);
      item.title=[r.book.name,...r.trail,r.title].join(" › ");
      item.append(row(title,card?.star&&icon("star"),card?.locations?.length>0&&icon("pin")));
      if (active) item.setAttribute("aria-current","page");
      if (r.old) item.append(el("small","alert","Edizione precedente"));
      else if (query || stars) {
        const word=fold(query).split(/\s+/)[0];
        const str=[card?.note,card?.fact,card?.personal,...r.blocks.map(b=>b.text)].find(t=>t&&fold(t).includes(word));
        if (str) {
          const start=Math.max(0,fold(str).indexOf(word)-28);
          item.append(el("small","excerpt",(start?"…":"")+str.slice(start,start+115)));
        }
      }
      results.append(item);
    }
    if (hits.length>limit) results.append(button("Altre sezioni",()=>{limit+=100;list(true);},"more"));
    if (!hits.length) results.append(hint(stars?"Aggiungi alla scaletta con la stella sulla sezione.":"Nessun risultato. Prova un nome o un codice stanza."));
    results.scrollTop=top;
  }
  function refreshIndex(open=false, keep=false) {
    if (open) toggleIndex(true);
    favorite.setAttribute("aria-pressed",String(stars));
    const previous=byId("results")?.scrollTop ?? 0;
    const count=el("strong","grow"); count.id="count";
    const results=el("div","results"); results.id="results";
    const filters=row(count,tool("add","Aggiungi fonte",()=>sources.pick()));
    side.replaceChildren(filters);
    if (!stars) {
      const books=ws.state.books.filter(b=>b.enabled).map(b=>[b.id,b.name]);
      side.append(select("Filtra per fonte",[["","Tutte le fonti"],...books],source,v=>{source=v;limit=80;list();}),
        select("Filtra per contenuto",[["","Tutte le sezioni"],["read","Da leggere"],["combat","Incontri"],["secret","Segreti"],["stats","Statistiche"],["lore","Lore"],["profile","Personaggi"]],
          filter,v=>{filter=v;limit=80;list();}));
    }
    side.append(results);
    list();
    if (keep) results.scrollTop=previous;
  }

  function display(top=0) {
    back.disabled=!history.length;
    const base=ws.rows.get(location?.id);
    panel.replaceChildren();
    if (!base) {
      byId("bar").hidden=true;
      toggleIndex(false);
      panel.append(el("section","empty",icon("book"),el("h2","","La tua avventura"),
        hint(ws.state.books.length?"Le fonti sono sospese. Riattivale per riprendere la lettura.":"Apri un documento o trascinalo qui. Potrai cercare subito nel testo e aggiungere i tuoi appunti durante il gioco."),
        row(button(ws.state.books.length?"Gestisci fonti":"Importa documento",()=>ws.state.books.length?sources.show():sources.pick(),"primary","add"),
          !ws.state.books.length && button("Ripristina copia",()=>sources.pick("",true))),
        hint("Markdown · TXT · JSON di avventura")));
      return;
    }
    byId("bar").hidden=false;
    reader(app,panel,base,location);
    panel.scrollTop=top;
  }
  function navigate(r,view="read",other="",push=true) {
    if (!r?.book.enabled) return;
    if (push && location && (location.id!==r.id || view!==location.view || other!==location.other)) {
      history.push({...location,top:panel.scrollTop});
      if (history.length>60) history.shift();
    }
    location={id:r.id,view,other};
    if (narrow.matches || view==="compare") toggleIndex(false);
    refreshIndex(false,true);
    display();
    if (query && view==="read") panel.querySelector("mark")?.scrollIntoView({block:"center"});
    if (!side.hidden) side.querySelector(".current")?.scrollIntoView({block:"nearest"});
    app.changed?.();
  }
  function goBack() {
    const item=history.pop();
    if (!item) return;
    navigate(ws.rows.get(item.id),item.view,item.other,false);
    panel.scrollTop=item.top;
  }
  function find(term) {
    stars=false;
    input.value=query=term;
    filter=source="";
    limit=80;
    refreshIndex(true);
    input.focus(); input.select();
  }
  function openBook(book) {
    filter=query=input.value="";
    source=book.id;
    stars=false;
    limit=80;
    toggleIndex(!narrow.matches);
    navigate(ws.rows.get(book.editions.find(v=>v.digest===book.head).ids[0]));
  }
  function start() {
    history.length=0;
    source=filter=query=input.value="";
    stars=false;
    location=null;
    const last=ws.rows.get(ws.state.last);
    const r=last?.book.enabled ? last : ws.current.find(s=>s.book.enabled);
    if (r) {toggleIndex(!narrow.matches);navigate(r);}
    else display();
    app.changed?.();
  }
  const app={ws,start,navigate,openBook,find,
    get current(){return ws.rows.get(location?.id);},
    get query(){return query;},
    refresh(keep=true) {refreshIndex(false,true);display(keep?panel.scrollTop:0); app.changed?.();},
    async edit(id,change,repaint=true) {
      await ws.edit(d=>{
        const card=d.cards[id] ??= {};
        change(card,d);
        d.last=id;
      });
      if (repaint) app.refresh();
    },
  };
  const sources=library(app);
  bindMap(app);
  input.oninput=()=>{
    query=input.value.trim();
    limit=80;
    if (query) {stars=false;source=filter="";}
    refreshIndex(true);
  };
  input.onkeydown=e=>{
    if (e.key==="Enter") {navigate(matches()[0]);panel.focus();}
    if (e.key==="Escape") {input.value=query="";input.blur();list();e.stopPropagation();}
  };
  document.addEventListener("keydown",event=>{
    if (byId("modal").open) return;
    if ((event.ctrlKey||event.metaKey) && event.key.toLowerCase()==="f") {
      event.preventDefault();toggleIndex(true);input.focus();input.select();
    } else if (event.altKey && event.key==="ArrowLeft") {
      event.preventDefault();goBack();
    } else if (event.key==="Escape" && narrow.matches && !side.hidden) toggleIndex(false);
  });
  byId("close").onclick=run(async()=>{
    if (location && location.id!==ws.state.last) await ws.edit(d=>{d.last=location.id;});
    await OBR.popover.close(ADVENTURE_ID);
  });
  start();
  return app;
}

byId("close").onclick=()=>OBR.popover.close(ADVENTURE_ID);
OBR.onReady(async()=>{
  const panel=byId("panel");
  try {
    if (await OBR.player.getRole()!=="GM") throw Error("Taccuino riservato al GM.");
    const archive=await adventureArchive(OBR.room.id,await OBR.player.getId());
    const ws=await openNotebook(archive);
    if (await OBR.player.getRole()!=="GM") return;
    mount(ws);
  } catch(e) {
    panel.replaceChildren(hint(e.message || "Memoria privata non disponibile."),button("Riprova",()=>window.location.reload()));
  }
});
