import { fold, codesIn } from "./import.js";
import { isIllustration, noteDestination, sheetTarget } from "./references.js";
import { nextInWork } from "./shelves.js";
import { mentions } from "./topicCore.js";
import { openTopic } from "./topics.js";
import { showSource } from "./sources.js";
import { illustrated } from "./figures.js";
import { suggested } from "./correspondence.js";
import { statName, statLead, tableLines } from "./readerStats.js";
import { noteLines, playerTable, tableWarning } from "./readerHints.js";
import { previewMember } from "./encounterSheets.js";
import { variationButton } from "./valueVariants.js";
import { plotNavigation } from "./plotView.js";
import { revealPassage } from "./navigation.js";
import { planApplies } from "./encounterCore.js";
import { reviewBlock } from "./editions.js";
import { candidates, choose, decision, search, linkSections, childrenOf, readyReadings } from "./workspace.js";
import { passages, reading, contextBefore, availableReadings, joinedReadings, priorReadings, adaptable } from "./reading.js";
import { reviewReadings } from "./readingReview.js";
import { customize, includeDialog } from "./customReading.js";
import { setStar, markPassage, highlights } from "./markers.js";
import { el, button, tool, row, hint, status, dialog, dismiss, guardDraft, select } from "./ui.js";

const kinds = {read:"Da leggere", combat:"Incontro", secret:"Segreto · GM", stats:"Statistiche", reference:"Rimando",
  profile:"Personaggio", lore:"Lore", aside:"Nota della fonte", quote:"Citazione", figure:"Figura", table:"Tabella"};

function marked(node, text, query) {
  const part=fold(query).split(/\s+/)[0];
  let at=0;
  for (const {start,end} of passages(text,part)) {
    node.append(text.slice(at,start),el("mark","",text.slice(start,end)));
    at=end;
  }
  node.append(text.slice(at));
}

// An inline action always comes from a link in the source. If a translation
// inflects or omits its label, keep that action next to the paragraph.
function linkActions(app,section,block,base,translated) {
  const {ws}=app,actions=[],used=new Set();
  const add=(label,target)=>{
    if(!label)return;
    const local=translated?app.translations.linkLabel(section,label):label;
    const name=local===label && translated && target.link && label===target.link.title?
      app.translations.title(target.link):local;
    actions.push({...target,label,name});
  };
  for (const ref of block.refs??[]) {
    const link=ws.targets.get(section.book.id+"/"+ref.to);
    if(link && link.id!==section.id)add(ref.label,{link});
  }
  for(const ref of block.links??[]){
    if(isIllustration(ref))continue;
    const dest=noteDestination(ws.references,section,ref);
    add(ref.label,{link:dest?.row,index:dest?.index,term:ref.title});
  }
  for(const creature of block.creatures??[])add(creature.label,{creature});
  for(const spell of block.spells??[])add(spell.label,{spell});

  function action(target,shown,compact=false) {
    const {link,index,creature,spell}=target;
    used.add(target);
    const title=link?app.translations.title(link):creature?"Creatura · "+creature.name:
      spell?"Incantesimo · "+spell.name:"Cerca rimando · "+(target.term??shown);
    const kind=creature?" creature":spell?" spell":"";
    const glyph=creature?"swords":spell?"book":link?"link":"search";
    const inline=button("",()=>{
      if(inline.closest("dialog[open]")){
        dismiss();
        if((creature || spell) && app.current?.id!==base.id)app.navigate(base);
      }
      if(link && index!=null)app.passage({row:link,index});
      else if(link)app.navigate(link);
      else if(creature && app.creature)return app.creature(section,creature,section.blocks.indexOf(block),base);
      else if(spell && app.spell)return app.spell(base,{...spell,local:target.name});
      else app.find(target.term??creature?.name??shown);
    },(compact?"link-action":"inline")+kind,compact?glyph:"",title);
    marked(inline,shown,app.query);
    return inline;
  }

  function attach(node) {
    if(!translated && !block.spells?.length)return;
    const extra=new Map();
    const destinations=new Set([...used].filter(a=>a.link && a.index==null).map(a=>a.link.id));
    const spellId=ref=>JSON.stringify([ref.name,ref.book]);
    const linkedSpells=new Set([...used].filter(a=>a.spell).map(a=>spellId(a.spell)));
    for(const a of actions){
      if(!translated && !a.spell)continue;
      if(a.spell && linkedSpells.has(spellId(a.spell)))continue;
      if(used.has(a))continue;
      if(a.link && a.index==null && destinations.has(a.link.id))continue;
      const key=a.spell?JSON.stringify(["spell",a.spell.name,a.spell.book]):
        a.creature?JSON.stringify([a.creature.name,a.creature.book]):a.link?a.link.id+":"+a.index:a.term;
      if(!extra.has(key))extra.set(key,a);
    }
    if(!extra.size)return;
    const buttons=()=>Array.from(extra.values(),a=>action(a,a.name,true));
    const links=el("div","link-actions");
    if(extra.size<=2)links.append(...buttons());
    else {
      const details=el("details","",el("summary","","Rimandi · "+extra.size));
      details.ontoggle=()=>{
        if(details.open && details.childElementCount===1)details.append(row(...buttons()));
      };
      links.append(details);
    }
    node.append(links);
  }
  return {actions,action,attach};
}

function paragraph(app,section,block,raw=block.text,base=section,shared) {
  const {ws}=app;
  const text=el("div","prose");
  const links=shared??linkActions(app,section,block,base,raw!==block.text);
  const words=new Map();
  for(const target of links.actions){
    for(const label of new Set([target.name,target.label])){
      const other=words.get(label);
      // A repeated label may denote two different places. Never let the
      // last one silently win the mapping.
      const collision=other && (other.link!==target.link || other.index!==target.index ||
        other.creature?.name!==target.creature?.name || other.creature?.book!==target.creature?.book ||
        other.spell?.name!==target.spell?.name || other.spell?.book!==target.spell?.book);
      words.set(label,collision?{term:target.label}:target);
    }
  }
  for (const code of codesIn(raw)) {
    if(words.has(code))continue;
    const link=ws.codes.get(section.book.id+"/"+code);
    const matches=link ? [link] : ws.references.codes.get(code)??[];
    if (matches.length===1 && matches[0].id!==section.id) words.set(code,{link:matches[0]});
    else if (matches.length>1) words.set(code,{});
  }
  // Match literal labels only. Imported strings are never used as HTML, URLs, CSS or regexes.
  const pieces=[];
  for (const [label,target] of words) {
    if (!label || pieces.length>200) continue;
    for (const {start:pos,end} of passages(raw,label,15)) {
      if (!/[\p{L}\d]/u.test((raw[pos-1]??"")+(raw[end]??""))) pieces.push({pos,label:raw.slice(pos,end),target});
    }
  }
  let offset=0;
  for (const {pos,label,target} of pieces.sort((a,b)=>a.pos-b.pos||b.label.length-a.label.length)) {
    if (pos<offset) continue;
    marked(text,raw.slice(offset,pos),app.query);
    text.append(links.action(target,label));
    offset=pos+label.length;
  }
  marked(text,raw.slice(offset),app.query);
  if(!shared)links.attach(text);
  return text;
}

function renderTable(lines,cell,party) {
  const table=el("table");
  if(party)table.className="party-table";
  let heading=true,member=0;
  for (const line of lines) {
    const cells=line.trim().replace(/^\||\|$/g,"").split("|");
    if (cells.every(s=>/^[-:\s]+$/.test(s))) continue;
    table.append(el("tr","",...cells.map((c,i)=>{
      const size=party?.sizes[i-1];
      const td=el(heading?"th":"td",size && size===party.current?"party-here":"");
      if(heading)td.scope="col";
      if(heading && size && party.canUse(size)){
        const label="Prepara incontro · "+size+" PG";
        const b=button(c.trim(),()=>party.open(size),"party-choice","",label);
        b.setAttribute("aria-label",label);
        td.append(b);
      }else if(!heading && i===0 && party?.creature)td.append(party.creature(member++,c.trim()));
      else td.append(cell(c.trim()));
      return td;
    })));
    heading=false;
  }
  return el("div","grid-wrap",table);
}

function printBlock(app,section,block,base,text=block.text) {
  const {kind}=block;
  const part=el("div","table-text");
  const links=linkActions(app,section,block,base,text!==block.text);
  const fragment=str=>paragraph(app,section,block,str,base,links);
  const gallery=block.links && illustrated(app.ws,section,block,text,fragment);
  if(gallery){links.attach(gallery);return gallery;}
  const note=noteLines(block,text);
  if(note){
    for(const entry of note){
      const body=fragment(entry.text);
      if(entry.kind==="title")body.classList.add("callout-title");
      if(entry.kind==="excerpt")part.append(el("div","inset-reading",el("strong","tag","Da leggere"),body));
      else part.append(body);
    }
    links.attach(part);
    return part;
  }
  if (kind==="table") part.append(renderTable(text.split("\n"),fragment));
  else if ((kind==="stats" && text.includes("\n")) || text.startsWith("|") || text.includes("\n|")) {
    const stats=kind==="stats";
    if(stats)part.classList.add("stat-text");
    let rows=[];
    let start=0;
    const counts=!base.old && !section.old && app.encounter && playerTable(block,text);
    const warning=block.groups && tableWarning(block,text);
    if(warning)part.append(el("div","alert",warning));
    const table=()=>{
      if(!rows.length)return;
      let party;
      if(counts && start===counts.header && start+rows.length===counts.end){
        const index=section.blocks.indexOf(block);
        const saved=app.ws.state.cards[base.id]?.plan;
        const applies=saved && planApplies(saved,base,section) && saved.index===index;
        // A reminder can show the same table over a different room.
        const activate=fn=>{
          if(part.closest("dialog[open]")){
            dismiss();
            if(app.current?.id!==base.id)app.navigate(base);
          }
          return fn();
        };
        party={sizes:counts.sizes,current:applies?saved.party:app.ws.state.party,
          canUse:size=>index>=0 && (!saved || applies) && block.groups.some(g=>g.counts[size]>0),
          open:size=>activate(()=>app.encounter(base,index,section,null,size)),
          creature:app.creature && ((n,label)=>{
            const name=block.groups[n].name;
            const open=()=>activate(()=>previewMember(app,base,section,index,name,label,origin,
              (row,b,value)=>printBlock(app,row,b,row,value)));
            const b=button("",open,"inline creature table-member","","Statistiche e bestiario · "+label);
            marked(b,label,app.query);
            return el("div","prose",b);
          })};
      }
      part.append(renderTable(rows,fragment,party));
      rows=[];
    };
    for (const [n,line] of tableLines(text,stats).entries()) {
      if (line.startsWith("|")){if(!rows.length)start=n;rows.push(line);continue;}
      table();
      if(!line.trim())continue;
      const body=fragment(line);
      if(counts && !n && line.length<=140)body.classList.add("callout-title");
      if(stats){
        const {heading,label}=statLead(line);
        if(heading)body.classList.add("stat-heading");
        // Keep any search marks and inline references intact.
        const first=body.firstChild;
        if(label && first?.nodeType===Node.TEXT_NODE && first.data.startsWith(label)){
          first.data=first.data.slice(label.length);
          first.before(el("strong","stat-label",label));
        }
      }
      part.append(body);
    }
    table();
  } else {
    const line=fragment(text);
    links.attach(line);
    return line;
  }
  links.attach(part);
  return part;
}

function editMark(app,base,source,index,mark,text=app.translations.text(source,index)) {
  const field=el("input");
  field.maxLength=100;
  field.value=mark?.label || text.split("\n")[0].slice(0,60);
  const save=button("Salva richiamo",async()=>{
    await app.edit(base.id,c=>markPassage(c,base,source,index,field.value));
    dismiss();status("Richiamo salvato · "+(base.code||app.translations.title(base)));
  },"primary","bookmark");
  const modal=dialog("Richiamo GM · "+(base.code||app.translations.title(base)),el("small","origin",origin(app,source)+" › "+app.translations.title(source)),
    el("div","sample",text.slice(0,210)),el("label","field","Titolo breve",field),
    hint("Si apre sopra il testo della sezione. Resta fuori dalla lettura ad alta voce."),
    row(save,mark && button("Rimuovi",async()=>{await app.edit(base.id,c=>c.marks.splice(mark.number,1));dismiss();})));
  guardDraft(modal);
  modal.onkeydown=e=>{if(e.key==="Enter" && e.target===field){e.preventDefault();save.click();}};
  field.focus();field.select();
}

// A quick reference never changes rooms or scroll position. Only the explicit
// jump into the source pushes the current page onto the reader's history.
export function reminderButton(app,base,mark,quick=false) {
  const {source,index}=mark;
  const open=()=>{
    const block=source?.blocks[index];
    const detail=el("div","card-details");
    if (mark.active) detail.append(printBlock(app,source,block,base,app.translations.text(source,index)));
    const review=!mark.active && source?.book.enabled && reviewBlock(app.ws,source,mark.digest,index);
    const available=review?.index>=0 && !base.old && !highlights(app.ws,base).some(m=>
      m.active && m.id===source.id && m.index===review.index);
    if (review?.old) {
      detail.append(el("small","origin",source.book.name+" · Edizione del richiamo"),
        el("div","prose",review.old.text));
      if (available) detail.append(hint("Un solo paragrafo corrispondente in "+origin(app,source)+" › "+app.translations.title(source)+
        " · Paragrafo "+(review.index+1)+". Controlla il contesto prima di ricollegarlo."));
    }
    const jump=()=>{
      dismiss();
      if (base.id===source.id && decision(app.ws,base,"story").row.id===base.id) app.navigate(base);
      else if (base.id===source.id) app.navigate(base,"compare");
      else app.navigate(base,"compare",source.id);
      const panel=document.getElementById("panel");
      const col=base.id===source.id ? panel : panel.querySelectorAll(".compare-column")[1];
      if (mark.active || available) {
        const target=col?.querySelector('[data-block="'+(mark.active?index:review.index)+'"]');
        if (target?.tagName==="DETAILS") target.open=true;
        if(target)revealPassage(panel,target);
      }
    };
    dialog((quick?(base.code||app.translations.title(base))+" · ":"")+mark.label,
      mark.active ? el("small","origin",origin(app,source)+" › "+app.translations.title(source)) :
      hint("Richiamo sospeso. Verifica la fonte e l’edizione."),
      (mark.active || !!review?.old) && detail,row(
        available && button("Ricollega richiamo",async()=>{
          await app.edit(base.id,c=>{
            c.marks.splice(mark.number,1);
            markPassage(c,base,source,review.index,mark.label);
          });
          dismiss();
          status("Richiamo ricollegato");
        },"primary","link"),
        source?.book.enabled && !source.old && button(mark.active?"Vai al passaggio":"Verifica fonte",jump,"","book"),
        mark.active ? button("Modifica",()=>editMark(app,base,source,index,mark),"","pen") :
          button("Rimuovi",async()=>{await app.edit(base.id,c=>c.marks.splice(mark.number,1));dismiss();})));
  };
  return button(mark.label,open,mark.active?"":"alert","bookmark",mark.active?origin(app,source):"Richiamo sospeso");
}

function reminders(app,base,panel) {
  const list=highlights(app.ws,base);
  if (!list.length) return;
  panel.append(el("div","reminders",...list.map(mark=>reminderButton(app,base,mark))));
}

function content(app,section,base,onlyRead=false,compare=false) {
  const node=el("article","content");
  node.dataset.section=section.id;
  const story=decision(app.ws,base,"story").row;
  const joins=joinedReadings(app.ws,base,story);
  const marks=highlights(app.ws,base).filter(m=>m.active && m.id===section.id);
  const additions=after=>{
    if (compare) return;
    for (const join of joins.filter(j=>j.active && j.after===after)) {
      const {source,index}=join;
      const tag=button(origin(app,source)+" · "+app.translations.title(source),()=>app.navigate(base,"compare",source.id),"inline","link");
      const cue=join.cue||(contextBefore(source,index) && app.translations.text(source,index-1));
      const part=el("section","block read joined",row(el("strong","tag grow",tag),
        tool("pen","Cambia collegamento",()=>includeDialog(app,base,story,source,index,join))),
        cue && el("aside","cue",el("strong","tag","Condizione · GM"),el("div","prose",cue)),
        paragraph(app,source,source.blocks[index],source.blocks[index].text,base));
      node.append(part);
      app.translations.register(part,source,index,undefined,text=>paragraph(app,source,source.blocks[index],text,base));
    }
  };
  if (!compare) for (const join of joins.filter(j=>!j.active)) {
    node.append(el("div","paused",hint("Brano sospeso · "+(join.source?.book.name??"Fonte assente")+" · Verifica il testo e l’edizione."),
      row(join.source?.book.enabled && !join.source.old && button("Verifica",()=>app.navigate(base,"compare",join.id)),
        button("Rimuovi",()=>app.edit(base.id,c=>c.inserts.splice(join.number,1))))));
  }
  for (const [i,block] of section.blocks.entries()) {
    additions(i-1);
    const edit=compare?null:reading(app.ws,section,i);
    if (onlyRead && (edit?.skip || (!edit && block.kind!=="read"))) continue;
    if (onlyRead) {
      const before=contextBefore(section,i);
      if (before && !reading(app.ws,section,i-1)) node.append(el("aside","cue",
        el("strong","tag","Contesto · GM"),el("div","prose",app.translations.text(section,i-1))));
    }
    const {text}=block;
    const kind=edit?"read":block.kind;
    if (kind==="heading") {
      if(block.edgeLabel && section.plot && !section.old && section.book.enabled)continue;
      const heading=app.translations.titleNode(section,i);
      heading.dataset.block=i;
      node.append(heading);continue;
    }
    const part=el(kind==="stats"?"details":"section","block "+kind+(edit?" custom":""));
    part.dataset.block=i;
    const level=kind==="aside" && block.spells?.length && /^(?:Cantrips \(at will\)|[1-9](?:st|nd|rd|th) level(?: \(\d+ slots?\))?):/i.test(text);
    if(level)part.classList.add("spell-list");
    if(block.continued && !level && !edit){
      const previous=node.lastElementChild;
      if(previous?.dataset.block===String(i-1) && section.blocks[i-1]?.kind===kind &&
        !previous.matches(".custom,.spell-list")){
        previous.classList.add("box-more");
        part.classList.add("box-next");
      }
    }
    const name=kind==="stats" && statName(block,app.translations.text(section,i));
    if (kinds[kind]) part.append(el(kind==="stats"?"summary":"strong","tag",edit?.skip?"Escluso dalla lettura":
      edit?"La mia lettura":level?"Incantesimi":block.statRef?"Scheda · "+app.translations.text(section,i):name?
        el("span","","Statistiche",el("span","stat-collapsed"," · "+name)):kinds[kind]));
    if(kind==="stats" && block.statRef){
      const target=sheetTarget(app.ws.references,section,block);
      if(target)part.append(button("Apri scheda · "+app.translations.title(target),()=>app.navigate(target),"sheet-open","book"));
      else part.append(hint("Scheda esterna · "+block.statRef.source+" · Nessuna corrispondenza univoca nelle fonti attive."));
    }
    if (!onlyRead && !base.old && !section.old && !edit && !["figure","reference","read"].includes(kind)) {
      const differences=variationButton(app,section,i,origin);
      if(differences)part.append(differences);
      const mark=marks.find(m=>m.index===i);
      part.append(tool("bookmark",mark?"Modifica richiamo":"Fissa un richiamo GM",
        ()=>editMark(app,base,section,i,mark,app.translations.shown(part)??text),"mark-button"+(mark?" saved":"")));
    }
    if (!compare && !section.old && adaptable(kind)) {
      part.append(tool("pen",kind==="read"?"Adatta la lettura":"Segna come testo da leggere",
        ()=>customize(app,section,i,app.translations.shown(part)),"adapt"));
    }
    if (kind==="stats" && app.query && (fold(text).includes(fold(app.query)) || fold(app.translations.text(section,i)).includes(fold(app.query)))) part.open=true;
    if (edit) {
      if (edit.text) {const own=el("div","prose");marked(own,edit.text,app.query);part.append(own);}
      if (!onlyRead) part.append(el("details","original",el("summary","","Originale · "+origin(app,section)),paragraph(app,section,block,block.text,base)));
    } else part.append(printBlock(app,section,block,base));
    if (!edit?.skip) app.translations.register(part,section,i,edit?.text,value=>printBlock(app,section,block,base,value));
    if (kind==="read" && compare && section.id!==story.id) {
      const joined=joins.find(j=>j.active && j.id===section.id && j.index===i);
      part.append(button(joined?"Nella lettura":"Aggiungi alla lettura",()=>includeDialog(app,base,story,section,i,joined),
        "attach"+(joined?" active":""),joined?"check":"add"));
    }
    if (block.groups?.length && app.encounter && !section.old) part.append(button("Prepara incontro",()=>app.encounter(base,i,section),"","swords"));
    node.append(part);
  }
  additions(section.blocks.length-1);
  if(!onlyRead && section.plot && !section.old && section.book.enabled)node.append(plotNavigation(app,section));
  if (!onlyRead && !section.old) {
    const children=childrenOf(app.ws,section);
    if (children.length) node.append(el("nav","children",el("h3","subheading","In questa sezione"),
      ...children.map(r=>{
        const link=button(app.translations.title(r),()=>app.navigate(r),"jump");
        const count=readyReadings(app.ws,r);
        if (!count) return link;
        const label=count===1?"1 brano":count+" brani";
        const voice=button(label,()=>app.navigate(r,"voice"),"quick-read","voice","Solo da leggere · "+app.translations.title(r));
        voice.setAttribute("aria-label",voice.title+" · "+label);
        return el("div","section-links",link,voice);
      })));
  }
  if (!node.childElementCount) node.append(hint(onlyRead?"Nessun riquadro riconosciuto.":"Sezione senza testo."));
  return node;
}

const origin = (app,section) => app.translations.bookName(section.book) + (section.page?" · p. "+section.page:section.line?" · riga "+section.line:"") +
  (section.book.editions.length>1?" · ed. "+(section.book.editions.findIndex(v=>v.digest===section.digest)+1):"");

export function notebook(app,base,field="note") {
  const card=app.ws.state.cards[base.id] ?? {};
  const fields=[["note","Nota GM","Cosa ricordare qui"],["personal","Testo personale","La mia descrizione o traduzione"],["fact","Fatti giocati","Cosa è successo al tavolo"]];
  const inputs=fields.map(([name,label,placeholder])=>{
    const area=el("textarea");
    area.placeholder=placeholder;
    area.value=card[name] ?? "";
    area.rows=3;
    area.maxLength=30000;
    return {name,label,area};
  });
  const save=button("Salva appunti",async()=>{
    save.disabled=true;
    try {
      await app.edit(base.id,c=>{for (const {name,area} of inputs) c[name]=area.value;});
      dismiss();
      status("Appunti salvati");
    } finally {save.disabled=false;}
  },"primary","check");
  const pop=dialog("Appunti · "+app.translations.title(base),...inputs.map(({label,area})=>el("label","field",label,area)),
    row(save,hint("Ctrl+Invio · Solo GM")));
  const key=e=>{if ((e.ctrlKey||e.metaKey)&&e.key==="Enter") save.click();};
  pop.onkeydown=key;
  const editor=inputs.find(item=>item.name===field).area;
  editor.focus();
  editor.setSelectionRange(editor.value.length,editor.value.length);
  editor.scrollTop=editor.scrollHeight;
}

function manualMatch(app,base) {
  const field=el("input");
  field.type="search";
  field.placeholder="Nome, luogo o frammento di testo";
  field.setAttribute("aria-label","Cerca sezione da confrontare");
  const list=el("div","manual");
  function paint() {
    const hits=search(app.ws,field.value,"","",app.translations.searchIndex()).filter(r=>r.id!==base.id).slice(0,40);
    list.replaceChildren(...hits.map(r=>button(app.translations.title(r)+" · "+origin(app,r),()=>{dismiss();app.navigate(base,"compare",r.id);},"jump")));
    if (!hits.length) list.append(hint("Nessuna sezione trovata."));
  }
  field.oninput=paint;
  dialog("Confronta con…",field,list);
  paint();field.focus();
}

function compare(app,base,other) {
  const {ws}=app, card=ws.state.cards[base.id] ?? {};
  const pair=el("div","compare");
  const matches=candidates(ws,base);
  const target=ws.rows.get(other) ?? matches[0]?.row;
  const strip=row(button("Cerca altra sezione",()=>manualMatch(app,base),"","search"));
  const head=el("div","compare-top",strip);
  if (!target?.book.enabled || target.old) {
    // Keep an explicit way back to the base when the only alternative was
    // suspended or no longer has a matching section in the newer edition.
    for (const [key,label] of [["story","Testo"],["combat","Incontro"]]) {
      if (!["review","suspended"].includes(decision(ws,base,key).status)) continue;
      head.append(row(hint(label+" · fonte da verificare"),button(label+" · Usa la base",
        ()=>app.edit(base.id,c=>choose(c,key,base,null)),"","check")));
    }
    head.append(hint("Nessun rimando sicuro. Puoi scegliere liberamente il secondo testo."));
    return head;
  }
  const link=matches.find(m=>m.row.id===target.id);
  if(matches.length>5){
    const shown=matches.findIndex(m=>m.row.id===target.id);
    const open=(id,focus)=>{
      if(!id)return;
      app.navigate(base,"compare",id,false);
      const picker=document.querySelector(".compare-picker");
      const button=picker?.querySelector(focus);
      (button?.disabled?picker.querySelector("select"):button)?.focus({preventScroll:true});
    };
    const options=matches.map((m,i)=>[m.row.id,(i+1)+" · "+app.translations.title(m.row)+" · "+origin(app,m.row)]);
    if(shown===-1)options.unshift(["","Scelta manuale · "+app.translations.title(target)]);
    const menu=select("Sezione da confrontare",options,shown===-1?"":target.id,id=>open(id,"select"));
    if(shown===-1)menu.options[0].disabled=true;
    const prev=tool("prev","Rimando precedente",()=>open(matches[shown-1]?.row.id,".prev"),"prev");
    const next=tool("next","Rimando successivo",()=>open(matches[shown+1]?.row.id,".next-match"),"next-match");
    prev.disabled=shown<1;
    next.disabled=shown===matches.length-1;
    head.prepend(el("div","compare-picker",prev,menu,next));
  } else if (matches.length>1 || matches[0] && matches[0].row.id!==target.id) {
    const options=el("div","alternatives");
    const labels=matches.map(m=>app.translations.title(m.row));
    const counts=new Map();
    for (const label of labels) counts.set(label,(counts.get(label)??0)+1);
    for (const [i,m] of matches.entries()) {
      const active=target.id===m.row.id;
      const sameName=counts.get(labels[i])>1;
      const title=sameName?labels[i]+" · "+origin(app,m.row):labels[i];
      const option=button(title,()=>app.navigate(base,"compare",m.row.id,false),
        active?"active":"","",m.reason+" · "+origin(app,m.row));
      option.setAttribute("aria-pressed",String(active));
      options.append(option);
    }
    requestAnimationFrame(()=>{
      if(!options.isConnected)return;
      const selected=options.querySelector(".active");
      if(selected)options.scrollLeft=selected.offsetLeft-options.offsetLeft-8;
    });
    head.prepend(options);
  }
  const forget=async()=>{
    await app.edit(base.id,(_,state)=>linkSections(state,base,target,false),false);
    app.navigate(base,"compare","",false);
  };
  const connect=(_,state)=>linkSections(state,base,target,true);
  strip.prepend(el("small","grow",link?.reason??"Scelta manuale"));
  if (!link?.linked) strip.append(button("Collega",()=>app.edit(base.id,connect),"","link"));
  strip.append(button(link?.linked?"Scollega":"Scarta suggerimento",forget));
  for (const section of [base,target]) {
    const actions=row();
    for (const [key,label] of [["story","Testo"],["combat","Incontro"]]) {
      const current=decision(ws,base,key);
      const active=section.id===current.row.id && !["review","suspended"].includes(current.status);
      const pick=button(label,async()=>{
        await app.edit(base.id,(c,state)=>{
          if (section!==base) connect(c,state);
          choose(c,key,base,section===base?null:section);
        });
        status(label+" · "+app.translations.bookName(section.book));
      },active?"active":"",active?"check":"","Usa per "+label.toLowerCase());
      pick.setAttribute("aria-pressed",String(active));
      actions.append(pick);
    }
    actions.append(tool("book","Vedi fonte originale",()=>showSource(ws,section),"source-open"));
    const body=content(app,section,base,false,true);
    body.tabIndex=0;
    body.setAttribute("aria-label",origin(app,section)+" · "+app.translations.title(section));
    const col=el("div","compare-column",el("div","compare-heading",el("small","origin",origin(app,section)),
      el("h3","",app.translations.title(section)),actions),body);
    pair.append(col);
  }
  return el("div","comparison",head,pair);
}

// A narrow comparison is one continuous scroll. Keep a return point per
// source, even if an edit redraws the view. A short last section may never
// reach the top, so its switch point is the last possible scroll position.
function compactSources(panel,tabs,location) {
  const [a,b]=panel.querySelectorAll(".compare-column");
  const place=document.querySelector("header .grow");
  const labels=[a,b].map(col=>col.querySelector(".origin").textContent);
  const start=column=>Math.min(panel.scrollHeight-panel.clientHeight,Math.max(0,
    panel.scrollTop+column.getBoundingClientRect().top-panel.getBoundingClientRect().top-tabs.offsetHeight));
  const update=()=>{
    const text=labels[Number(panel.scrollTop+1>=start(b))];
    if (place.textContent!==text) place.textContent=text;
  };
  panel.onscroll=update;
  update();
  return ()=>{
    const boundary=start(b);
    const second=panel.scrollTop+1>=boundary;
    const saved=location.positions??=[];
    saved[Number(second)]=panel.scrollTop;
    panel.scrollTop=second ? Math.min(saved[0]??start(a),Math.max(0,boundary-2))
      : Math.max(saved[1]??boundary,boundary);
    (second?a:b).querySelector("article").focus({preventScroll:true});
    update();
  };
}

export function reader(app,panel,base,location) {
  const {ws}=app, card=ws.state.cards[base.id] ?? {};
  const alternatives=candidates(ws,base);
  const edition=base.book.editions.find(v=>v.digest===base.digest);
  const step=inc=>base.old?ws.rows.get(edition.ids[base.index+inc]):nextInWork(ws,base,inc);
  const prev=tool("prev","Sezione precedente",()=>app.navigate(step(-1)));
  const next=tool("next","Sezione successiva",()=>app.navigate(step(1)));
  prev.disabled=!step(-1);next.disabled=!step(1);
  const star=tool("star",card.star?"Rimuovi dalla scaletta":"Aggiungi alla scaletta",()=>app.edit(base.id,(_,d)=>setStar(d,base.id,!card.star)),card.star?"saved":"");
  const crumbs=el("div","crumbs");
  if (base.trail.length) {
    let before=base.index;
    for (const name of [...base.trail].reverse()) {
      const parent=edition.ids.slice(0,before).reverse().map(id=>ws.rows.get(id)).find(r=>r?.title===name);
      if(crumbs.childNodes.length) crumbs.prepend("  ›  ");
      crumbs.prepend(parent?button(app.translations.title(parent),()=>app.navigate(parent),"inline"):name);
      if (parent) before=parent.index;
    }
  }
  const heading=el("div","reader-head",row(button(origin(app,base),()=>showSource(ws,base),"origin grow source-title","book","Vedi fonte originale"),prev,next,star),
    crumbs,app.translations.titleNode(base));
  if (base.old) heading.append(hint("Edizione precedente · verifica il nuovo riferimento."));
  if (!base.index && base.book.shelf?.note) heading.append(el("aside","shelf-notice",base.book.shelf.note));
  const tabs=el("nav","tabs");
  const tab=(view,text,glyph)=>button(text,()=>app.navigate(base,view),location.view===view?"active":"",glyph);
  tabs.append(tab("read","Leggi","book"));
  const story=decision(ws,base,"story");
  const past=priorReadings(ws,story.row);
  if (past?.pending || availableReadings(ws,story.row).length || card.inserts?.length || card.personal || location.view==="voice") {
    const read=location.view==="voice";
    const speak=tool("voice",read?"Mostra tutto":"Solo da leggere",()=>app.navigate(base,read?"read":"voice"),read?"active":"");
    speak.setAttribute("aria-pressed",String(read));
    tabs.append(speak);
  }
  if (!base.old) tabs.append(tab("compare","Confronta"+(alternatives.length?" · "+alternatives.length:""),"compare"));
  tabs.append(button("Appunti",()=>notebook(app,base),"","pen","Appunti · Ctrl+Invio per i fatti giocati"));
  if (app.map && !base.old) tabs.append(el("span","map-actions",
    button(card.locations?.length ? card.locations.every(p=>p.review)?"Verifica punti":"Localizza" : "Collega mappa",()=>app.map(base),"","pin"),
    tool("more","Gestisci punti · "+(card.locations?.length??0),()=>app.locations(base),"manage-points")));
  if (app.encounter && !base.old) tabs.append(button(card.plan?"Incontro · "+card.plan.rows.reduce((n,r)=>n+(r.count||0),0):"Incontro",()=>app.encounter(base),"","swords"));
  panel.classList.toggle("comparing",location.view==="compare");
  panel.append(heading,tabs);
  if (location.view==="compare") {
    const comparison=compare(app,base,location.other);
    panel.append(comparison);
    if (comparison.querySelector(".compare-column")) {
      const current=tabs.querySelector(".active");
      current.classList.add("wide-compare");
      current.after(button("Cambia fonte",compactSources(panel,tabs,location),"compact-compare active","compare",
        "Passa all’altro testo conservando il punto"));
    }
    return;
  }
  const combat=decision(ws,base,"combat");
  if (location.view==="voice") panel.append(row(el("strong","origin grow","Solo da leggere"),button("Mostra tutto",()=>app.navigate(base),"voice-toggle active","book")));
  if (location.view!=="voice") reminders(app,base,panel);
  if (location.view!=="voice" && ws.state.topics?.length) {
    const strip=el("div","reminders related");
    for (const topic of ws.state.topics) {
      if ([...new Set([base,story.row,combat.row])].some(section=>mentions(ws,section,topic,app.translations.searchIndex()))) {
        strip.append(button(topic.name,()=>openTopic(app,topic),"",topic.kind==="person"?"people":"book"));
      }
    }
    if (strip.childElementCount) panel.append(strip);
  }
  const same=story.status==="chosen" && combat.status==="chosen" && story.row.id===combat.row.id;
  const choices=location.view==="voice"?[["Testo",story]]:same?[["Testo e incontro",story]]:[["Testo",story],["Incontro",combat]];
  for (const [k,d] of choices) {
    if (d.status==="review" || d.status==="suspended") panel.append(el("p","alert",k+" · "+(d.status==="review"?"Nuova edizione da verificare.":"Fonte sospesa.")+
      (location.view==="voice"?" Lettura in pausa.":" Mostro la base.")));
    else if (d.row.id!==base.id) panel.append(button(k+" · "+origin(app,d.row)+" › "+app.translations.title(d.row),()=>app.navigate(base,"compare",d.row.id),"choice"));
  }
  const active=story.row;
  const revisit=(section,prior)=>button("Rivedi lettura",()=>reviewReadings(app,base,section,prior),"","book");
  const suspended=story.status==="review" || story.status==="suspended";
  if (location.view==="voice" && suspended) {
    panel.append(button("Verifica la fonte del testo",()=>app.navigate(base,"compare"),"primary","compare"));
    return;
  }
  const review=(section,prior)=>panel.append(el("section","paused reading-check",
    row(el("strong","grow alert","Lettura da verificare · "+(section.code||section.book.name)),revisit(section,prior)),
    hint("L’edizione precedente contiene adattamenti o esclusioni. Controlla prima di leggere ad alta voce.")));
  if (past?.pending) {
    review(active,past);
    if (location.view==="voice") return;
  }
  if (location.view!=="voice" && active.id!==base.id) {
    const previous=priorReadings(ws,base);
    if (previous?.pending) review(base,previous);
  }
  for (const [key,label] of [["note","Nota GM"],["personal","Testo personale"],["fact","Fatti giocati"]]) {
    if (card[key] && (location.view!=="voice" || key==="personal")) {
      const body=el("div","prose");
      marked(body,card[key],app.query);
      panel.append(el("section","block "+key,el("strong","tag",label),body));
    }
  }
  const linkedPlot=m=>m.linked && (base.plot || m.row.plot);
  const routes=alternatives.filter(linkedPlot);
  if(routes.length && location.view==="read"){
    const open=({row:r})=>button(app.translations.title(r),()=>app.navigate(r),"jump plot-reference","book",origin(app,r));
    const linked=el("nav","plot-references");
    linked.setAttribute("aria-label","Passaggi collegati allo schema");
    if(routes.length===1)linked.append(open(routes[0]));
    else linked.append(el("details","",el("summary","",base.plot?"Passaggi collegati · "+routes.length:"Nello schema · "+routes.length),...routes.map(open)));
    panel.append(linked);
  }
  const first=suggested(routes.length?alternatives.filter(m=>!linkedPlot(m)):alternatives);
  if (first && story.row===base && first.row!==combat.row && location.view!=="voice") {
    panel.append(button(app.translations.bookName(first.row.book)+" · "+app.translations.title(first.row),()=>app.navigate(base,"compare",first.row.id),"suggest","link",first.reason));
  }
  panel.append(content(app,story.row,base,location.view==="voice"));
  if (past && !past.pending && location.view==="read") panel.append(revisit(active,past));
  if (!active.plot && step(1)) panel.append(button("Avanti · "+app.translations.title(step(1)),()=>app.navigate(step(1)),"next","next"));
}
