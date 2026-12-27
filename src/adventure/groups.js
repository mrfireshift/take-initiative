// The link expresses a GM's choice between two published descriptions.
// It never rewrites another roster. Only receipts on this scene close a choice.
import { availability, groupRows, pairGroups, unpair, alternative } from "./arrivals.js";
import { button, el, subdialog, dismiss, row, hint, select } from "./ui.js";

export const countOf=rows=>rows.reduce((n,r)=>n+(r.count||0),0);
const kind=reserve=>reserve?"Rinforzi":"Iniziale";

export function groups(app,base,at,back,reserve=false) {
  const {ws}=app, {state}=ws;
  const card=state.cards[base.id];
  const options=[false,true].filter(r=>groupRows(card?.plan,r).length || alternative(state,base.id,r));
  if (!options.length) {back();return;}
  if (!options.includes(reserve)) reserve=options[0];
  const refresh=()=>groups(app,base,at,back,reserve);
  const title=id=>{
    const item=ws.rows.get(id);
    return item?.book.enabled && !item.old ? (item.code||app.translations.title(item))+" · "+app.translations.bookName(item.book) : "Fonte sospesa o sezione precedente";
  };
  const here=availability(state,base.id,card?.plan,reserve,at);
  const peer=here.peer;
  const describe=rows=>rows.map(m=>(m.count??"?")+" × "+m.name).join(" · ");
  const current={id:base.id,reserve};
  const link=other=>subdialog(refresh,"Stesso presidio?",
    hint("Dopo la prima posa, anche parziale, l’altra opzione resterà bloccata nella scena. Le due bozze e le loro quantità restano distinte."),
    ...[current,other].map(({id,reserve})=>el("section","source",
      el("strong","",title(id)+" · "+kind(reserve)),hint(describe(groupRows(state.cards[id]?.plan,reserve))))),
    row(button("Annulla",refresh),button("Conferma alternativa",async()=>{
      await app.edit(base.id,(_,d)=>pairGroups(d,current,other));refresh();
    },"primary","link")));
  function entry(other,linked=false) {
    const {id,reserve}=other;
    const item=ws.rows.get(id);
    const enabled=item?.book.enabled && !item.old;
    const plan=state.cards[id]?.plan;
    const roster=groupRows(plan,reserve);
    const sent=state.cards[id]?.receipts?.some(r=>r.scene===at?.scene && r.reserve===reserve);
    const canLink=!!(here.rows.length && enabled && roster.length);
    return el("section","source",
      el("strong","",title(id)+" · "+kind(reserve)+(sent?" · In scena":"")),
      enabled && hint(describe(roster)),
      row(enabled && roster.length>0 && button("Apri bozza",()=>{
          dismiss();app.navigate(item);return app.encounter(item);
        },"","swords"),
        linked && button("Scollega",async()=>{
          await app.edit(base.id,(_,d)=>unpair(d,base.id,current.reserve));refresh();
        }),
        linked && peer.review && canLink && button("Riconferma",()=>link(other),"primary"),
        !linked && !peer && canLink && !alternative(state,id,reserve) &&
          button("Stesso presidio",()=>link(other),"","link")));
  }
  const others=[];
  for (const [id,c] of Object.entries(state.cards)) {
    if (!c.plan || id===base.id || !ws.rows.get(id)?.book.enabled || ws.rows.get(id)?.old) continue;
    for (const r of [false,true]) if (groupRows(c.plan,r).length && !(peer?.id===id && peer.reserve===r))
      others.push(entry({id,reserve:r}));
  }
  subdialog(back,"Gruppi · "+(base.code||app.translations.title(base)),
    row(button("Indietro",back,"","back"),
      select("Gruppo da collegare",options.map(r=>[String(r),kind(r)]),String(reserve),r=>groups(app,base,at,back,r==="true"))),
    hint(describe(here.rows)||"Questa bozza non ha più il gruppo collegato."),
    peer && el("strong",peer.review?"alert":"origin",peer.review?"Alternativa da verificare":"Stesso presidio"),
    peer && entry(peer,true),
    !peer && hint("Se un’altra stanza descrive lo stesso gruppo, collegalo per impedire una doppia posa. Il vincolo vale per tutta la scena, anche fra piani."),
    others.length>0 && el("strong","origin","Altri gruppi preparati"),
    ...others,
    !others.length && !peer && hint("Salva una seconda bozza in un’altra sezione per collegare i gruppi."));
}

// Select complete rows, leaving every other row available on the next visit.
export function stagger(available,reserve,models,check,send,back) {
  const chosen=new Set();
  const summary=hint("");
  const go=button("Scegli il punto",async()=>{
    go.disabled=true;
    try {await send(slots());} finally {go.disabled=false;}
  },"primary","pin");
  const slots=()=>available.pending.filter(i=>chosen.has(i));
  function update() {
    const rows=slots().map(i=>available.rows[i]);
    const problem=check(rows)[0];
    go.disabled=!rows.length || !!problem;
    summary.textContent=problem||("Ora · "+countOf(rows)+"   ·   Righe per dopo · "+(available.pending.length-rows.length));
  }
  const choices=available.pending.map(i=>{
    const m=available.rows[i];
    const model=models.find(model=>model.key===m.key);
    const box=el("span","arrival-check","□");
    box.setAttribute("aria-hidden","true");
    const choice=button((m.count??"?")+" × "+(model?.name||m.name),()=>{
      if (!chosen.delete(i)) chosen.add(i);
      choice.classList.toggle("active",chosen.has(i));
      choice.setAttribute("aria-pressed",String(chosen.has(i)));
      box.textContent=chosen.has(i)?"☑":"□";
      update();
    },"wave");
    choice.prepend(box);
    choice.setAttribute("aria-pressed","false");
    if (model && model.name!==m.name) choice.append(el("small","",m.name));
    return choice;
  });
  update();
  subdialog(back,"Arrivi · "+kind(reserve),hint("Scegli le righe che entrano ora. Le altre resteranno in attesa."),
    ...choices,summary,row(button("Indietro",back),go));
}
