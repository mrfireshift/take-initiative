import { fold, codesIn } from "./import.js";
import { candidates, choose, decision, search } from "./workspace.js";
import { el, button, tool, row, hint, status, dialog, dismiss } from "./ui.js";

const kinds = {read:"Da leggere", combat:"Incontro", secret:"Segreto · GM", stats:"Statistiche", reference:"Rimando",
  profile:"Personaggio", lore:"Lore", aside:"Nota della fonte", quote:"Citazione", figure:"Figura", table:"Tabella"};

function marked(node, text, query) {
  const part=fold(query).split(/\s+/)[0];
  const pos=part?fold(text).indexOf(part):-1;
  if (pos>=0) node.append(text.slice(0,pos),el("mark","",text.slice(pos,pos+part.length)),text.slice(pos+part.length));
  else node.append(text);
}

function paragraph(app,section,block) {
  const {ws}=app;
  const text=el("div","prose");
  const words=new Map();
  for (const ref of block.refs ?? []) {
    const link=ws.targets.get(section.book.id+"/"+ref.to);
    if (link && link.id!==section.id) words.set(ref.label,{link});
  }
  for (const c of block.creatures ?? []) words.set(c.label,{creature:c});
  for (const code of codesIn(block.text)) {
    const link=ws.codes.get(section.book.id+"/"+code);
    const matches=link ? [link] : ws.current.filter(r=>r.book.enabled && r.code===code);
    if (matches.length===1 && matches[0].id!==section.id) words.set(code,{link:matches[0]});
    else if (matches.length>1) words.set(code,{});
  }
  // Match literal labels only. Imported strings are never used as HTML, URLs, CSS or regexes.
  const pieces=[];
  for (const [label,target] of words) {
    if (!label || pieces.length>200) continue;
    const pos=block.text.indexOf(label);
    if (pos>=0 && (!/^[\p{L}\d]$/u.test(block.text[pos+label.length] || ""))) pieces.push({pos,label,target});
  }
  let offset=0;
  for (const {pos,label,target} of pieces.sort((a,b)=>a.pos-b.pos||b.label.length-a.label.length)) {
    if (pos<offset) continue;
    marked(text,block.text.slice(offset,pos),app.query);
    const {link,creature}=target;
    text.append(button(label,()=>{
      if (link) app.navigate(link);
      else if (creature && app.creature) app.creature(section,creature);
      else app.find(creature?.name ?? label);
    },creature?"inline creature":"inline","",link?.title ?? (creature?"Creatura · "+creature.name:"Cerca rimando")));
    offset=pos+label.length;
  }
  marked(text,block.text.slice(offset),app.query);
  return text;
}

function renderTable(lines) {
  const table=el("table");
  let heading=true;
  for (const line of lines) {
    const cells=line.trim().replace(/^\||\|$/g,"").split("|");
    if (cells.every(s=>/^[-:\s]+$/.test(s))) continue;
    table.append(el("tr","",...cells.map(c=>el(heading?"th":"td","",c.trim()))));
    heading=false;
  }
  return el("div","grid-wrap",table);
}

function content(app,section,onlyRead=false) {
  const node=el("article","content");
  for (const [i,block] of section.blocks.entries()) {
    if (onlyRead && block.kind!=="read") continue;
    const {kind,text}=block;
    if (kind==="heading") {node.append(el("h3","subheading",text));continue;}
    const part=el(kind==="stats"?"details":"section","block "+kind);
    part.dataset.block=i;
    if (kinds[kind]) part.append(el(kind==="stats"?"summary":"strong","tag",kinds[kind]));
    if (kind==="stats" && app.query && fold(text).includes(fold(app.query))) part.open=true;
    if (kind==="table") part.append(renderTable(text.split("\n")));
    else if (text.includes("\n|")) {
      for (const fragment of text.split(/((?:^|\n)(?:\|[^\n]*(?:\n(?=\|)|(?=\n|$)))+)/)) {
        if (!fragment.trim()) continue;
        part.append(fragment.trim().startsWith("|")?renderTable(fragment.trim().split("\n")):
          paragraph(app,section,{...block,text:fragment.trim()}));
      }
    } else part.append(paragraph(app,section,block));
    if (block.groups?.length && app.encounter) part.append(button("Prepara incontro",()=>app.encounter(section,i),"","swords"));
    node.append(part);
  }
  if (!onlyRead && !section.old) {
    const children=app.ws.current.filter(r=>r.book.id===section.book.id && r.trail.length===section.trail.length+1 &&
      r.trail.at(-1)===section.title && r.index>section.index && section.trail.every((name,i)=>name===r.trail[i]));
    if (children.length) node.append(el("nav","children",el("h3","subheading","In questa sezione"),
      ...children.map(r=>button(r.title,()=>app.navigate(r),"jump"))));
  }
  if (!node.childElementCount) node.append(hint(onlyRead?"Nessun riquadro riconosciuto.":"Sezione senza testo."));
  return node;
}

const origin = section => section.book.name + (section.page?" · p. "+section.page:section.line?" · riga "+section.line:"") +
  (section.book.editions.length>1?" · ed. "+(section.book.editions.findIndex(v=>v.digest===section.digest)+1):"");

function notebook(app,base) {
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
  const pop=dialog("Appunti · "+base.title,...inputs.map(({label,area})=>el("label","field",label,area)),
    row(save,hint("Ctrl+Invio · Solo GM")));
  const key=e=>{if ((e.ctrlKey||e.metaKey)&&e.key==="Enter") save.click();};
  pop.addEventListener("keydown",key);
  pop.addEventListener("close",()=>pop.removeEventListener("keydown",key),{once:true});
  inputs[0].area.focus();
}

function manualMatch(app,base) {
  const field=el("input");
  field.type="search";
  field.placeholder="Nome, luogo o frammento di testo";
  field.setAttribute("aria-label","Cerca sezione da confrontare");
  const list=el("div","manual");
  function paint() {
    const hits=search(app.ws,field.value).filter(r=>r.id!==base.id).slice(0,40);
    list.replaceChildren(...hits.map(r=>button(r.title+" · "+origin(r),()=>{dismiss();app.navigate(base,"compare",r.id);},"jump")));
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
    head.append(hint("Nessun rimando sicuro. Puoi scegliere liberamente il secondo testo."));
    return head;
  }
  const link=matches.find(m=>m.row.id===target.id);
  if (matches.length) {
    const options=el("div","alternatives");
    for (const m of matches) options.append(button(m.row.title,()=>app.navigate(base,"compare",m.row.id,false),
      target.id===m.row.id?"active":"","",m.reason+" · "+origin(m.row)));
    head.prepend(options);
  }
  const forget=async()=>{
    await app.edit(base.id,c=>{
      c.links=(c.links??[]).filter(id=>id!==target.id);
      c.skipped=[...new Set([...(c.skipped??[]),target.id])];
      for (const f of ["story","combat"]) if (c[f]?.id===target.id) delete c[f];
    },false);
    app.navigate(base,"compare","",false);
  };
  const connect=c=>{
    c.links=[...new Set([...(c.links??[]),target.id])];
    c.skipped=c.skipped?.filter(id=>id!==target.id);
  };
  strip.prepend(el("small","grow",link?.reason??"Scelta manuale"));
  if (!card.links?.includes(target.id)) strip.append(button("Collega",()=>app.edit(base.id,connect),"","link"));
  strip.append(button(card.links?.includes(target.id)?"Scollega":"Scarta suggerimento",forget));
  for (const section of [base,target]) {
    const actions=row();
    for (const [key,label] of [["story","Testo"],["combat","Incontro"]]) {
      const current=decision(ws,base,key);
      const active=section.id===current.row.id && !["review","suspended"].includes(current.status);
      const pick=button(label,async()=>{
        await app.edit(base.id,c=>{
          if (section!==base) connect(c);
          choose(c,key,base,section===base?null:section);
        });
        status(label+" · "+section.book.name);
      },active?"active":"",active?"check":"","Usa per "+label.toLowerCase());
      pick.setAttribute("aria-pressed",String(active));
      actions.append(pick);
    }
    const col=el("div","compare-column",el("div","compare-heading",el("small","origin",origin(section)),
      el("h3","",section.title),actions),content(app,section));
    pair.append(col);
  }
  return el("div","comparison",head,pair);
}

export function reader(app,panel,base,location) {
  const {ws}=app, card=ws.state.cards[base.id] ?? {};
  const alternatives=candidates(ws,base);
  const edition=base.book.editions.find(v=>v.digest===base.digest);
  const step=inc=>ws.rows.get(edition.ids[base.index+inc]);
  const prev=tool("prev","Sezione precedente",()=>app.navigate(step(-1)));
  const next=tool("next","Sezione successiva",()=>app.navigate(step(1)));
  prev.disabled=!step(-1);next.disabled=!step(1);
  const star=tool("star",card.star?"Rimuovi dalla scaletta":"Aggiungi alla scaletta",()=>app.edit(base.id,c=>{c.star=!c.star;}),card.star?"saved":"");
  const heading=el("div","reader-head",row(el("small","origin grow",origin(base)),prev,next,star),
    base.trail.length>0&&el("div","crumbs",base.trail.join("  ›  ")),el("h2","",base.title));
  if (base.old) heading.append(hint("Edizione precedente · verifica il nuovo riferimento."));
  const tabs=el("nav","tabs");
  const tab=(view,text,glyph)=>button(text,()=>app.navigate(base,view),location.view===view?"active":"",glyph);
  tabs.append(tab("read","Leggi","book"));
  if (!base.old) tabs.append(tab("compare","Confronta"+(alternatives.length?" · "+alternatives.length:""),"compare"));
  tabs.append(button("Appunti",()=>notebook(app,base),"","pen"));
  if (app.map && !base.old) tabs.append(button(card.locations?.length ? "Localizza" : "Collega mappa",()=>app.map(base),"","pin"));
  if (app.encounter) tabs.append(button("Incontro",()=>app.encounter(base),"","swords"));
  panel.append(heading,tabs);
  if (card.locations?.length) panel.append(button("Gestisci punti · "+card.locations.length,()=>app.locations(base),"manage-points"));
  if (location.view==="compare") {
    panel.append(compare(app,base,location.other));
    return;
  }
  const story=decision(ws,base,"story");
  const combat=decision(ws,base,"combat");
  for (const [k,d] of [["Testo",story],["Incontro",combat]]) {
    if (d.status==="review" || d.status==="suspended") panel.append(el("p","alert",k+" · "+(d.status==="review"?"Nuova edizione da verificare.":"Fonte sospesa.")+" Mostro la base."));
    else if (d.row.id!==base.id) panel.append(button(k+" · "+origin(d.row)+" › "+d.row.title,()=>app.navigate(base,"compare",d.row.id),"choice"));
  }
  for (const [key,label] of [["note","Nota GM"],["personal","Testo personale"],["fact","Fatti giocati"]]) {
    if (card[key]) panel.append(el("section","block "+key,el("strong","tag",label),el("div","prose",card[key])));
  }
  if (alternatives.length && story.row===base) {
    const first=alternatives[0];
    panel.append(button(first.row.book.name+" · "+first.row.title,()=>app.navigate(base,"compare",first.row.id),"suggest","link",first.reason));
  }
  if (story.row.blocks.some(b=>b.kind==="read")) {
    const read=location.view==="voice";
    panel.append(button(read?"Mostra tutto":"Solo da leggere",()=>app.navigate(base,read?"read":"voice"),"voice-toggle"+(read?" active":"")));
  }
  panel.append(content(app,story.row,location.view==="voice"));
  if (step(1)) panel.append(button("Avanti · "+step(1).title,()=>app.navigate(step(1)),"next","next"));
}
