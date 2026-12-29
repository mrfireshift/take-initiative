import OBR from "@owlbear-rodeo/sdk";
import { adventureArchive, platformName, stageDesk } from "#platform";
import { manualStageCue } from "../stageCue.js";
import { ADVENTURE_ID } from "./open.js";
import { decision, openNotebook, search, agendaStop, readyReadings } from "./workspace.js";
import { topicIndex, followText } from "./topics.js";
import { fold } from "./import.js";
import { excerpt, indexRange } from "./reading.js";
import { itinerary, agendaMatches, highlights, moveStar, placeStar } from "./markers.js";
import { library } from "./sources.js";
import { contents, chapterMenu, sourceMenu } from "./shelfView.js";
import { reader, reminderButton, notebook } from "./reader.js";
import { recapButton } from "./recapView.js";
import { translationView } from "./translationView.js";
import { bindMap } from "./map.js";
import { readingPlace,restorePlace,revealPassage } from "./navigation.js";
import { el, button, byId, tool, row, icon, select, hint, run } from "./ui.js";

function mount(ws) {
  const panel=byId("panel"), side=byId("index"), workspace=byId("workspace");
  const history=[];
  let source="", filter="", stars=false, query="", location=null;
  let first=0,limit=80;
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
  const people=tool("people","Personaggi, eventi e lore",()=>topicIndex(app));
  const contentsButton=tool("book","Sommario · Alt+I",()=>contents(app));
  byId("bar").append(indexButton,back,contentsButton,searchBox,people,favorite);

  function toggleIndex(open=side.hidden) {
    side.hidden=!open;
    indexButton.setAttribute("aria-pressed",String(open));
  }
  // When the two columns become an overlay, keep the current passage
  // readable. Leave the index open during an explicit search.
  let reopenIndex=false;
  narrow.addEventListener("change",event=>{
    if(event.matches){
      reopenIndex=!side.hidden;
      if(document.activeElement!==input && !side.contains(document.activeElement))toggleIndex(false);
    }else if(reopenIndex && location && location.view!=="compare"){
      toggleIndex(true);
      revealCurrent();
    }
  });
  function matches() {
    const translations=query?app.translations.searchIndex():undefined;
    if (!stars) return search(ws,query,source,filter,translations);
    return agendaMatches(ws,query,translations,id=>decision(ws,ws.rows.get(id),"story").row.id);
  }
  const listedId=(hits,r)=>stars?agendaStop(ws,r,hits)?.id:r?.id;
  function list(keep=false,around=false) {
    const results=byId("results");
    const top=keep?results.scrollTop:0;
    const hits=matches();
    const current=listedId(hits,ws.rows.get(location?.id));
    const activeIndex=hits.findIndex(r=>r.id===current);
    if (!keep) {first=0;limit=80;}
    if (around && (activeIndex<first || activeIndex>=limit)) {
      const {start,end}=indexRange(activeIndex,hits.length);
      first=start;limit=end;
    }
    results.replaceChildren();
    byId("count").textContent=(stars?"Scaletta":query?"Risultati":"Indice")+" · "+hits.length;
    let last="", lastParent="",dragged="";
    const insert=async(id,to,after)=>{
      if (!id || id===to) return;
      await ws.edit(d=>placeStar(d,id,to,after));
      list(true,true);
      const position=matches().findIndex(r=>r.id===id);
      const moved=results.querySelectorAll(".agenda-item")[position-first];
      moved?.scrollIntoView({block:"nearest"});
      moved?.querySelector("button")?.focus({preventScroll:true});
    };
    if (first) results.append(button("Sezioni precedenti",()=>{
      const previous=results.scrollHeight;
      first=Math.max(0,first-80);list(true);
      results.scrollTop+=results.scrollHeight-previous;
    },"more"));
    for (const [offset,r] of hits.slice(first,limit).entries()) {
      if (last!==r.book.id && (!source || source.startsWith("work:")) && !stars) {
        results.append(el("h3","group",app.translations.bookName(r.book)));
        last=r.book.id;
      }
      const parent=r.parents?.length?app.translations.title(ws.rows.get(r.parents[0])):r.trail[0]??"";
      if (!stars && parent && parent!==lastParent && (query || filter || first)) results.append(el("small","path",parent));
      lastParent=parent||app.translations.title(r);
      const active=r.id===current;
      const item=button("",()=>result(r),"entry"+(r.depth===1?" chapter":"")+(active?" current":""));
      const card=ws.state.cards[r.id];
      const title=el("span","entry-title",app.translations.title(r));
      item.title=[r.book.name,...r.trail,r.title].join(" › ");
      const locate=!r.old && card?.locations?.some(p=>!p.review);
      item.append(row(title,!stars&&card?.star&&icon("star"),(!stars||query)&&locate&&icon("pin")));
      if (active) item.setAttribute("aria-current",r.id===location?.id?"page":"location");
      if (stars) item.append(el("small","origin",app.translations.bookName(r.book)));
      if (r.old) item.append(el("small","alert","Edizione precedente"));
      else if (query || (stars && card?.note && !card.marks?.length)) {
        const str=excerpt(ws,r,query,query?app.translations.searchIndex():undefined,title.textContent);
        if (str) item.append(el("small","excerpt",str));
      }
      if (!stars || query || !card?.star) {results.append(item);continue;}
      const position=first+offset;
      const shift=(step,glyph,label)=>{
        const to=hits[position+step];
        const control=tool(glyph,label,async()=>{
          await ws.edit(d=>moveStar(d,r.id,to.id));
          list(true);
          const moved=results.querySelectorAll(".agenda-item")[position+step-first];
          moved?.scrollIntoView({block:"nearest"});
          moved?.querySelector("button")?.focus({preventScroll:true});
        });
        control.disabled=!to || !ws.state.cards[to.id]?.star;
        return control;
      };
      const up=shift(-1,"up","Anticipa nella scaletta"),down=shift(1,"down","Posticipa nella scaletta");
      const box=el("div","agenda-item",item,el("span","shift",up,down));
      if (!r.old) {
        const label=r.code||app.translations.title(r);
        const actions=el("div","agenda-tools");
        if (locate) actions.append(tool("pin","Localizza · "+label,()=>{
          navigate(r);
          return app.map(r);
        }));
        if (card.links?.some(id=>ws.rows.get(id)?.book.enabled && !ws.rows.get(id)?.old)) {
          actions.append(tool("compare","Confronta · "+label,()=>navigate(r,"compare")));
        }
        if (readyReadings(ws,r)) actions.append(tool("voice","Solo da leggere · "+label,()=>navigate(r,"voice"),"quick-read"));
        if (card.plan) actions.append(tool("swords","Incontro · "+label,()=>app.encounter(r)));
        if (stageDesk()) actions.append(tool("music","Segnale narrativo · "+label+" · Attiva «Suggerisci» per Avventura in Regia",()=>manualStageCue("story"),"story-cue"));
        if (actions.childElementCount) box.insertBefore(actions,box.lastChild);
        const marks=highlights(ws,r);
        if (marks.length) {
          const quick=el("div","agenda-marks");
          // Keep the index usable even with a large number of saved passages.
          for (const mark of marks.slice(0,4)) quick.append(reminderButton(app,r,mark,true));
          if (marks.length>4) quick.append(button("Tutti · "+marks.length,()=>navigate(r)));
          box.append(quick);
        }
      }
      item.draggable=true;
      item.title+=" · Trascina o usa Alt+↑/↓";
      item.onkeydown=run(async e=>{
        if (!e.altKey || !["ArrowUp","ArrowDown","Home","End"].includes(e.key)) return;
        e.preventDefault();e.stopPropagation();
        if (e.key==="ArrowUp") up.click();
        if (e.key==="ArrowDown") down.click();
        if (e.key==="Home") await insert(r.id,hits[0].id,false);
        if (e.key==="End") await insert(r.id,hits.findLast(h=>ws.state.cards[h.id]?.star).id,true);
      });
      item.ondragstart=e=>{
        // The fallback drag handle cancels every other drag on the popover.
        e.stopPropagation();
        dragged=r.id;
        // Only a constant type marker leaves the frame, never a title or ID.
        e.dataTransfer.effectAllowed="move";
        e.dataTransfer.setData("application/x-ti-bookmark","1");
        box.classList.add("dragged");
      };
      const clear=()=>box.classList.remove("before","after");
      const below=e=>e.clientY>box.getBoundingClientRect().top+box.offsetHeight/2;
      box.ondragover=e=>{
        if (!dragged || dragged===r.id) return;
        e.preventDefault();
        e.dataTransfer.dropEffect="move";
        clear();box.classList.add(below(e)?"after":"before");
      };
      box.ondragleave=e=>{if(!box.contains(e.relatedTarget)) clear();};
      item.ondragend=()=>{
        dragged="";box.classList.remove("dragged");
        results.querySelectorAll(".before,.after").forEach(el=>el.classList.remove("before","after"));
      };
      box.ondrop=run(async e=>{
        if (!dragged) return;
        e.preventDefault();e.stopPropagation();clear();
        await insert(dragged,r.id,below(e));
      });
      results.append(box);
    }
    if (hits.length>limit) results.append(button("Altre sezioni",()=>{limit+=100;list(true);},"more"));
    if (!hits.length) results.append(hint(stars?"Aggiungi alla scaletta con la stella sulla sezione.":"Nessun risultato. Prova un nome o un codice stanza."));
    results.scrollTop=top;
  }
  function revealCurrent() {
    if (side.hidden) return;
    const current=side.querySelector(".current");
    const bounds=byId("results").getBoundingClientRect();
    const entry=current?.getBoundingClientRect();
    if (entry && (entry.top<bounds.top || entry.bottom>bounds.bottom)) current.scrollIntoView({block:"center"});
  }
  function refreshIndex(open=false, keep=false, around=false) {
    if (open) toggleIndex(true);
    favorite.setAttribute("aria-pressed",String(stars));
    input.placeholder=stars?"Filtra scaletta · Ctrl+F per tutto":"Cerca luoghi, persone, appunti…";
    input.setAttribute("aria-label",stars?"Filtra scaletta":"Cerca nell’avventura");
    const previous=byId("results")?.scrollTop ?? 0;
    const count=el("strong","grow"); count.id="count";
    const results=el("div","results"); results.id="results";
    const filters=row(count,tool("add","Aggiungi fonte",()=>sources.pick()));
    side.replaceChildren(filters);
    if (!stars) {
      const menu=sourceMenu(app,source,v=>{source=v;refreshIndex();});
      if(!menu.value)source="";
      side.append(menu,
        select("Filtra per contenuto",[["","Tutte le sezioni"],["read","Da leggere"],["combat","Incontri"],["secret","Segreti"],["stats","Statistiche"],["lore","Lore"],["profile","Personaggi"]],
          filter,v=>{filter=v;refreshIndex();}));
      if (!query && !filter && ws.current.length>80) {
        const chapters=chapterMenu(app,source,navigate);
        if(chapters)side.append(chapters);
      }
    }
    side.append(results);
    list(keep,keep || around);
    if (keep) results.scrollTop=previous;
    if (around) revealCurrent();
  }

  const offsets=()=>[...panel.querySelectorAll(".compare-column .content")].map(node=>node.scrollTop);
  function display(top=0,columns=[]) {
    recap.refresh();
    back.disabled=!history.length;
    panel.onscroll=null;
    document.querySelector("header .grow").textContent="";
    const base=ws.rows.get(location?.id);
    app.translations.begin();
    panel.replaceChildren();
    if (!base) {
      byId("bar").hidden=true;
      toggleIndex(false);
      panel.append(el("section","empty",icon("book"),el("h2","","La tua avventura"),
        hint(ws.state.books.length?"Le fonti sono sospese. Riattivale per riprendere la lettura.":"Apri un documento o trascinalo qui. Potrai cercare subito nel testo e aggiungere i tuoi appunti durante il gioco."),
        row(button(ws.state.books.length?"Gestisci fonti":"Importa documento",()=>ws.state.books.length?sources.show():sources.pick(),"primary","add"),
          !ws.state.books.length && button("Incolla testo",sources.paste),!ws.state.books.length && button("Ripristina copia",()=>sources.pick("",true))),
        hint("Markdown · TXT · JSON di avventura · Canvas di testo · PDF testuale")));
      return;
    }
    byId("bar").hidden=false;
    reader(app,panel,base,location);
    app.translations.mount(panel);
    panel.scrollTop=top;
    panel.querySelectorAll(".compare-column .content").forEach((node,i)=>{node.scrollTop=columns[i]??0;});
  }
  function navigate(r,view="read",other="",push=true) {
    if (!r?.book.enabled) return;
    if (push && location && (location.id!==r.id || view!==location.view || other!==location.other)) {
      history.push({...location,top:panel.scrollTop,columns:offsets(),place:readingPlace(panel),source,filter,stars,query,index:!side.hidden});
      if (history.length>60) history.shift();
    }
    location={id:r.id,view,other};
    const filtered=push && (query || source || filter || stars) ? matches() : null;
    if (filtered && (stars ? !agendaStop(ws,r,filtered) : !filtered.some(hit=>hit.id===r.id))) {
      input.value=query=source=filter="";stars=false;first=0;limit=80;
    }
    if (narrow.matches || view==="compare") toggleIndex(false);
    refreshIndex(false,true);
    display();
    if (query && view==="read") {
      const mark=panel.querySelector("mark:not([hidden] *)");
      (mark??panel.querySelector(".found-original"))?.scrollIntoView({block:"center"});
    }
    revealCurrent();
    app.changed?.();
  }
  function result(r) {
    if (!r) return;
    const story=decision(ws,r,"story").row;
    const term=fold(query).split(/\s+/)[0];
    if(term && !r.old && story.id!==r.id && !r.label.includes(term) && !stars){
      const match=app.translations.searchIndex()?.get(r.id)?.find(v=>fold(v.text).includes(term));
      if(match){passage({row:r,index:match.index});return;}
    }
    if (term && !r.old && story.id!==r.id && !r.label.includes(term) && r.body.includes(term)) {
      const index=r.blocks.findIndex(b=>fold(b.text).includes(term));
      if (index!==-1) {passage({row:r,index});return;}
    }
    navigate(r);
    if (term) {
      const mark=panel.querySelector("mark");
      const original=mark?.closest("details.original");
      if (original) {original.open=true;mark.scrollIntoView({block:"center"});}
    }
  }
  function goBack() {
    const item=history.pop();
    if (!item) return;
    input.value=query=item.query;source=item.source;filter=item.filter;stars=item.stars;
    toggleIndex(item.index);
    navigate(ws.rows.get(item.id),item.view,item.other,false);
    location.positions=item.positions;
    panel.scrollTop=item.top;
    panel.querySelectorAll(".compare-column .content").forEach((node,i)=>{node.scrollTop=item.columns[i]??0;});
    restorePlace(panel,item.place);
    revealCurrent();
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
    source="";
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
    stars=ws.state.agenda===true && !!agendaStop(ws,r,itinerary(ws));
    if (r) {toggleIndex(!narrow.matches);navigate(r);}
    else display();
    app.changed?.();
  }
  function passage({row,index,kind}) {
    const story=decision(ws,row,"story").row;
    if(index>=0 && story.id!==row.id) navigate(row,"compare",story.id);
    else navigate(row);
    const target=index>=0?panel.querySelector('[data-block="'+index+'"]'):
      kind==="fact"?panel.querySelector(".block.fact"):
      kind==="note"?panel.querySelector(".block.note,.block.fact,.block.personal"):null;
    if (target) {
      if (target.tagName==="DETAILS") target.open=true;
      const original=target.querySelector("details.original");
      if(original) original.open=true;
      revealPassage(panel,target);
    } else panel.scrollTop=0;
  }
  const app={ws,start,navigate,openBook,find,passage,
    creature:(...args)=>import("./encounter.js").then(m=>m.creature(app,...args)),
    spell:(base,ref)=>import("./readerSpells.js").then(m=>m.inspectSpell(app,base,ref)),
    encounter:(...args)=>import("./encounter.js").then(m=>m.encounter(app,...args)),
    get current(){return ws.rows.get(location?.id);},
    get query(){return query;},
    refresh(keep=true) {
      const place=keep?readingPlace(panel):null;
      refreshIndex(false,true);
      display(keep?panel.scrollTop:0,keep?offsets():[]);
      restorePlace(panel,place);
      revealCurrent();
      app.changed?.();
    },
    async edit(id,change,repaint=true) {
      await ws.edit(d=>{
        const card=d.cards[id] ??= {};
        change(card,d);
        d.last=id;
      });
      if (repaint) app.refresh();
    },
  };
  app.translations=translationView(app);
  const recap=recapButton(app);
  people.before(recap.opener);
  const sources=library(app);
  bindMap(app);
  input.oninput=()=>{
    query=input.value.trim();
    limit=80;
    refreshIndex(true,false,!query);
  };
  input.onkeydown=e=>{
    if (e.key==="Enter") {result(matches()[0]);panel.focus({preventScroll:true});}
    if (e.key==="Escape") {input.value=query="";input.blur();refreshIndex(false,false,true);e.stopPropagation();}
  };
  const bestiary=button("Bestiario",async()=>{
    const base=app.current,term=selectionSearch.dataset.text;
    if (!term || !base || base.old) return;
    const {lookupMonster}=await import("./encounter.js");
    await lookupMonster(app,base,term);
  },"","swords","Cerca nei modelli e nei libri locali");
  let lookupTranslation;
  const translate=tool("translate","Traduci selezione",()=>lookupTranslation?.());
  const lookup=button("Cerca",()=>find(selectionSearch.dataset.text),"","search");
  const context=button("Contesto",()=>followText(app,selectionSearch.dataset.text),"","people");
  const spells=button("Incantesimi",()=>{
    const name=selectionSearch.dataset.text;
    if(name && app.current)return app.spell(app.current,{name});
  },"","book","Cerca un incantesimo nel compendio");
  const selectionSearch=el("div","selection-search",lookup,context,bestiary,spells,translate);
  selectionSearch.hidden=true;
  workspace.append(selectionSearch);
  const selected=()=>{
    const s=window.getSelection();
    const text=s?.toString().trim();
    return text && text.length<=100 && panel.contains(s.anchorNode) && panel.contains(s.focusNode)?text:"";
  };
  selectionSearch.onpointerdown=e=>e.preventDefault();
  document.addEventListener("selectionchange",()=>{
    const term=byId("modal").open?"":selected();
    lookupTranslation=byId("modal").open?undefined:app.translations.selection(window.getSelection());
    translate.hidden=!lookupTranslation;
    lookup.hidden=context.hidden=spells.hidden=!term;
    selectionSearch.hidden=!term && !lookupTranslation;
    bestiary.hidden=!term || !app.current || app.current.old;
    selectionSearch.dataset.text=term;
    selectionSearch.title=term?"Cerca in tutte le fonti · "+term:"Traduci selezione";
  });
  document.addEventListener("keydown",event=>{
    if (byId("modal").open) return;
    if ((event.ctrlKey||event.metaKey) && event.key==="Enter" && app.current &&
        !event.repeat && !event.target.closest?.("input,select,textarea,[contenteditable]")) {
      event.preventDefault();
      notebook(app,app.current,"fact");
    } else if ((event.ctrlKey||event.metaKey) && event.key.toLowerCase()==="f") {
      event.preventDefault();
      if (selected()) find(selected());
      else if (stars || filter || source) find("");
      else {toggleIndex(true);input.focus();input.select();}
    } else if (event.altKey && !event.ctrlKey && event.key.toLowerCase()==="t" && byId("bar").querySelector(".switch-language")) {
      event.preventDefault();
      if(!event.repeat)byId("bar").querySelector(".switch-language").click();
    } else if (event.altKey && event.key.toLowerCase()==="i" && app.current) {
      event.preventDefault();contents(app);
    } else if (event.altKey && event.key==="ArrowLeft") {
      event.preventDefault();goBack();
    } else if (event.key==="Escape" && narrow.matches && !side.hidden) toggleIndex(false);
  });
  byId("close").onclick=run(()=>app.translations.close(async()=>{
    if (location && (location.id!==ws.state.last || stars!==!!ws.state.agenda)) {
      await ws.edit(d=>{d.last=location.id;d.agenda=stars;});
    }
    await OBR.popover.close(ADVENTURE_ID);
  }));
  start();
  return app;
}

byId("close").onclick=()=>OBR.popover.close(ADVENTURE_ID);
OBR.onReady(async()=>{
  const panel=byId("panel");
  try {
    if (await OBR.player.getRole()!=="GM") throw Error("Taccuino riservato al GM.");
    const archive=await adventureArchive(OBR.room.id,await OBR.player.getId());
    const ws=await openNotebook(archive,OBR.room.id ? platformName+"/"+OBR.room.id : "");
    if (await OBR.player.getRole()!=="GM") return;
    mount(ws);
  } catch(e) {
    panel.replaceChildren(hint(e.message || "Memoria privata non disponibile."),button("Riprova",()=>window.location.reload()));
  }
});
