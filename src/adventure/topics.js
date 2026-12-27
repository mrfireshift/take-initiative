import {fold} from "./import.js";
import {termsOf,authoredTopics,occurrencesOf,topicKinds,mentions} from "./topicCore.js";
import {button,dialog,dismiss,el,hint,row,select,status,tool} from "./ui.js";

const draft=(name="")=>({name,kind:"person",aliases:[],links:[],note:""});
const origin=(app,section)=>[app.translations.bookName(section.book),section.page?"p. "+section.page:section.line?"riga "+section.line:"",app.translations.title(section)].filter(Boolean).join(" · ");
const type={profile:"Personaggio",lore:"Lore",stats:"Statistiche",read:"Da leggere",combat:"Incontro",secret:"Segreto",note:"Appunti GM",title:"Sezione"};

function edit(app,topic,id,back) {
  const name=el("input");
  name.maxLength=100;
  name.value=topic.name;
  const aliases=el("input");
  aliases.placeholder="Altri nomi separati da virgola";
  aliases.value=topic.aliases.join(", ");
  const kind=select("Tipo",Object.entries(topicKinds),topic.kind,()=>{});
  const note=el("textarea");
  note.rows=4;
  note.value=topic.note;
  note.maxLength=30000;
  const save=button("Salva",async()=>{
    const names=[...new Set(aliases.value.split(",").map(s=>s.trim()).filter(Boolean))];
    if (!name.value.trim()) throw Error("Scrivi un nome.");
    if (names.length>12 || names.some(s=>s.length>100)) throw Error("Usa al massimo 12 nomi da 100 caratteri.");
    await app.ws.edit(d=>{
      const list=d.topics??=[];
      const item={...topic,name:name.value.trim(),kind:kind.value,note:note.value.trim(),aliases:names};
      if (id<0) list.push(item);
      else list[id]=item;
    });
    app.refresh();
    const list=app.ws.state.topics;
    openTopic(app,list[id<0?list.length-1:id]);
  },"primary","check");
  const remove=()=>dialog("Rimuovi "+topic.name+"?",hint("Rimuove la voce, i suoi alias e la sua nota GM. Il testo e le note delle sezioni restano intatti."),
    row(button("Annulla",back),button("Rimuovi voce",async()=>{
      await app.ws.edit(d=>d.topics.splice(id,1));app.refresh();topicIndex(app);
    })));
  const pop=dialog(id<0?"Segui nelle fonti":"Modifica voce",
    el("label","field","Nome o espressione",name),kind,
    el("label","field","Alias",aliases),el("label","field","Nota GM",note),
    row(save,button("Annulla",back),id>=0 && button("Rimuovi…",remove)));
  pop.onkeydown=e=>{if ((e.ctrlKey||e.metaKey) && e.key==="Enter") save.click();};
  name.focus();name.select();
}

export function followText(app,text) {
  const saved=app.ws.state.topics?.filter(t=>termsOf(t).includes(fold(text)))??[];
  openTopic(app,saved.length===1?saved[0]:draft(text));
}

export function openTopic(app,topic) {
  const {ws,current}=app;
  const id=ws.state.topics?.indexOf(topic)??-1;
  const hits=occurrencesOf(ws,topic,app.translations.searchIndex(),app.translations.showing);
  const controls=row(button("Indice",()=>topicIndex(app),"","back"),
    button(id<0?"Segui":"Modifica",()=>edit(app,topic,id,()=>openTopic(app,topic)),id<0?"primary":"","pen"));
  if (id>=0 && current && !current.old) {
    const linked=topic.links.includes(current.id);
    controls.append(button(linked?"Scollega qui":"Collega qui",async()=>{
      await ws.edit(d=>{
        const item=d.topics[id];
        item.links=item.links.filter(key=>key!==current.id);
        if (!linked) item.links.push(current.id);
      });
      app.refresh();
      openTopic(app,ws.state.topics[id]);
      status((linked?"Scollegata":"Collegata")+" · "+app.translations.title(current));
    },linked?"active":"","link",app.translations.title(current)));
  }
  if (topic.kind==="person" && current && !current.old) controls.append(button("Bestiario",()=>{
    dismiss();return app.creature(current,{name:topic.name,book:""},-1);
  },"","book"));
  const body=el("div","topic-results");
  const books=new Map(hits.map(hit=>[hit.row.book.id,hit.row.book]));
  const count=el("small","grow");
  let source="",offset=0;
  function paint() {
    const matching=hits.filter(hit=>!source || hit.row.book.id===source);
    if (!offset) {
      body.replaceChildren();
      body.scrollTop=0;
    }
    count.textContent=matching.length+" passaggi";
    if (!matching.length) body.append(hint("Nessuna menzione nelle fonti attive. Aggiungi un alias oppure collega una sezione."));
    for (const hit of matching.slice(offset,offset+40)) {
      const item=button("",()=>{dismiss();app.passage(hit);},"topic-hit");
      const badge=type[hit.kind]??"";
      const match=hit.alternate==="source"?"Trovato nell’originale":hit.alternate==="translation"?"Trovato nella traduzione":"";
      item.append(el("small","origin",[hit.linked?"Collegata":"",origin(app,hit.row),badge,match].filter(Boolean).join(" · ")));
      if (hit.kind!=="title") {
        const text=hit.excerpt;
        if (hit.highlight) {
          const [start,end]=hit.highlight;
          item.append(el("span","",text.slice(0,start),el("mark","",text.slice(start,end)),text.slice(end)));
        } else item.append(el("span","",text));
      }
      body.append(item);
    }
    offset+=40;
    if (matching.length>offset) {
      const next=button("Altri passaggi",()=>{next.remove();paint();},"more");
      body.append(next);
    }
  }
  const filter=books.size>1 && select("Fonte dei passaggi",[["","Tutte le fonti · "+books.size],...[...books.values()].map(b=>[b.id,app.translations.bookName(b)])],"",
    v=>{source=v;offset=0;paint();});
  const modal=dialog(topic.name,controls,
    id>=0 && el("small","origin",[topicKinds[topic.kind],...topic.aliases].join(" · ")),
    topic.note && el("div","block note",el("strong","tag","Nota GM"),el("div","prose",topic.note)),
    row(count,filter),body);
  modal.className="topics";
  paint();
}

export function topicIndex(app) {
  const {ws,current}=app;
  const field=el("input");
  field.type="search";
  field.placeholder="Nome, alias, fatto o termine da cercare…";
  field.setAttribute("aria-label","Cerca nei personaggi e nella lore");
  const list=el("div","topic-results");
  const authored=authoredTopics(ws,app.translations.showing?app.translations.searchIndex():undefined);
  const topics=ws.state.topics??[];
  const active=new Set(current && topics.filter(t=>mentions(ws,current,t,app.translations.searchIndex())));
  function paint() {
    const term=fold(field.value);
    list.replaceChildren();
    if (term) list.append(button("Cerca nei testi · "+field.value,()=>followText(app,field.value.trim()),"jump","search"));
    const results=topics.filter(t=>!term || termsOf(t).some(s=>s.includes(term)) || fold(t.note).includes(term));
    for (const here of [true,false]) {
      const entries=results.filter(t=>active.has(t)===here);
      if (!entries.length) continue;
      list.append(el("h3","group",here?"In questa sezione":"Seguiti dal GM"));
      for (const t of entries) {
        const item=button(t.name,()=>openTopic(app,t),"jump");
        item.append(el("small","origin",topicKinds[t.kind]));
        list.append(item);
      }
    }
    const suggested=authored.filter(t=>!term || fold(t.name+" "+app.translations.title(t.row)+" "+t.row.title).includes(term));
    if (suggested.length) list.append(el("h3","group","Dalle fonti · "+suggested.length));
    for (const hit of suggested.slice(0,100)) {
      const item=button("",()=>{dismiss();app.passage(hit);},"topic-hit");
      item.append(el("strong","",hit.name),el("small","origin",origin(app,hit.row)));
      list.append(item);
    }
    if (!topics.length && !term) list.prepend(hint("Seleziona un nome nel testo o cercalo qui. Puoi seguirlo tra le fonti e aggiungere i nomi alternativi."));
  }
  field.maxLength=100;
  field.oninput=paint;
  field.onkeydown=e=>{if (e.key==="Enter" && field.value.trim()) followText(app,field.value.trim());};
  const add=()=>edit(app,draft(field.value.trim()),-1,()=>topicIndex(app));
  dialog("Personaggi, eventi e lore",row(field,tool("add","Nuova voce",add)),list).className="topics";
  paint();field.focus();
}
