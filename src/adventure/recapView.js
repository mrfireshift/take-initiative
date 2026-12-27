import { sessionRecap, dispatchSummary } from "./recap.js";
import { el, tool, button, row, hint, dialog, dismiss } from "./ui.js";

function group(app,id,reserve,at) {
  const {rows:members,label}=dispatchSummary(app.ws,id,reserve,at,app.translations.title);
  if (!members.length) return null;
  return el("div","group-line",el("strong","",reserve?"Riserva":"Inizio"),
    el("span","grow",members.map(m=>(m.count??"?")+" × "+m.name).join(" · ")),
    label && el("small","dispatch",label));
}

const sections=[
  ["fact","Fatti giocati","Con la sezione aperta premi Ctrl+Invio per annotare un esito. Salva con lo stesso comando."],
  ["note","Note GM","Aggiungi una nota con Appunti nella sezione che ti interessa."],
  ["plan","Bozze","Apri Incontro in una sezione e salva la bozza. Potrai ritrovarla qui."],
  ["review","Da verificare","Nessun rimando o gruppo sospeso nelle fonti attive."],
];

function detail(app,section,{base,card,source,issues},at) {
  const t=app.translations;
  const title=t.title(base);
  const name=base.code||title;
  const open=()=>{
    dismiss();
    if (section==="note" || section==="fact") app.passage({row:base,index:-1,kind:section});
    else app.navigate(base);
  };
  const top=row(button(title,open,"jump grow","book","Apri · "+name));
  const body=el("section","source recap-item",top,el("small","origin",
    [base.old?base.book.name:t.bookName(base.book),base.old?"Edizione precedente":"",base.page?"p. "+base.page:base.line?"riga "+base.line:""].filter(Boolean).join(" · ")));
  if (section==="fact" || section==="note") {
    body.append(el("div","prose",card[section]));
    return body;
  }
  if (card.plan) {
    if (!base.old) top.append(button("Incontro",()=>{dismiss();return app.encounter(base);},"","swords","Incontro · "+name));
    if (section==="plan") {
      const label=source && source.id!==base.id ? (source.old?source.book.name:t.bookName(source.book))+" › "+t.title(source) : "";
      body.querySelector(".origin").append(el("span","draft-origin"," · "+
        [card.plan.party+" PG",label].filter(Boolean).join(" · ")));
      for (const reserve of [false,true]) {
        const members=group(app,base.id,reserve,at);
        if (members) body.append(members);
      }
    }
  }
  if (issues.length) body.append(el("small","alert",issues.join(" · ")));
  return body;
}

export function recapButton(app) {
  const opener=tool("list","Riepilogo della sessione",open);
  opener.classList.add("recap-open");
  let state;
  function refresh() {
    // Recompute only on a committed change. Filtering the reader is independent.
    if (state===app.ws.state) return;
    state=app.ws.state;
    const count=sessionRecap(app.ws).review.length;
    opener.classList.toggle("attention",count>0);
    opener.setAttribute("aria-label",opener.title+(count?" · Da verificare "+count:""));
  }
  function open() {
    let list=sessionRecap(app.ws), checked=false, at, selected;
    const nav=row(),container=el("div","recap-list");
    const modal=dialog(opener.title,nav,container);
    modal.className="recap";
    function show(section) {
      selected=section;
      nav.replaceChildren();
      for (const [key,label] of sections) {
        const tab=button(label+" · "+list[key].length,()=>show(key),
          section===key?"active":key==="review" && list.review.length?"alert":"");
        tab.setAttribute("aria-pressed",String(key===section));
        nav.append(tab);
      }
      container.replaceChildren();
      if (section==="plan" || section==="review") {
        if (list.plan.length) {
          const check=button(checked?"Ricontrolla":"Verifica modelli",async()=>{
            check.disabled=true;
            check.textContent="Controllo…";
            try {
              const {catalog}=await import("./bestiary.js");
              const models=await catalog();
              if (!modal.open || !check.isConnected) return;
              list=sessionRecap(app.ws,models);
              checked=true;
              show(section);
            } finally {check.disabled=false;check.textContent="Verifica modelli";}
          },"","check");
          const scene=at ? "Pose registrate · "+(at.name||"Scena corrente") : "Solo preparazione · Scena non disponibile";
          container.append(row(el("small","grow",scene+(checked?" · Libreria controllata":"")),check));
        }
      }
      if (!list[section].length) container.append(hint(sections.find(([key])=>key===section)[2]));
      let end=0, star;
      const more=button("Mostra altri",append,"more");
      function append() {
        more.remove();
        for (const item of list[section].slice(end,end+25)) {
          if (star!==!!item.card.star) {
            star=!!item.card.star;
            container.append(el("h3","group",star?"In scaletta":"Altre sezioni"));
          }
          container.append(detail(app,section,item,at));
        }
        end+=25;
        if (end<list[section].length) container.append(more);
      }
      append();
      container.scrollTop=0;
    }
    const first=list.fact.length?"fact":list.review.length?"review":list.note.length?"note":list.plan.length?"plan":"fact";
    if (list.plan.length) {
      try {
        const current=app.where();
        if (current?.then) current.then(scene=>{
          if (!modal.open || !container.isConnected) return;
          at=scene;
          if (selected==="plan" || selected==="review") show(selected);
        }).catch(()=>{});
        else at=current;
      } catch { /* a scene is optional */ }
    }
    show(first);
  }
  return {opener,refresh};
}
