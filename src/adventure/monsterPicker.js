import { windowState } from "#platform";
import { openDataCenter } from "../dataCenterPopover.js";
import { openMonsterModelEditor } from "../monsterModelEditor.js";
import { fold } from "./import.js";
import { ADVENTURE_ID } from "./open.js";
import { matchesFor } from "./encounterCore.js";
import { labelOf, summaryOf, resolveModel, statblock } from "./bestiary.js";
import { originOf, portraitRow } from "./tokenPreview.js";
import { button, el, byId, subdialog, row, hint, tool, run } from "./ui.js";

function beside() {
  const pos=windowState(ADVENTURE_ID);
  return pos && Number.isFinite(pos.left) && Number.isFinite(pos.width)?pos:null;
}

export async function inspect(m,back,action) {
  const modal=byId("modal"),parent=modal.firstElementChild;
  const [model,view]=await Promise.all([resolveModel(m),statblock(m)]);
  if (!modal.open || modal.firstElementChild!==parent) return;
  const origin=originOf(model);
  const body=el("section","card-details",portraitRow(model,el("div","",
    el("strong","origin",summaryOf(model)),origin && el("small","","Modello di partenza · "+origin.name+" · "+origin.book))));
  for (const f of view?.header??[]) body.append(el("div","",[f.label,f.text].filter(Boolean).join(" ")));
  if (model.card.notes) body.append(el("p","prose",model.card.notes));
  if (view?.sections?.length) {
    for (const section of view.sections) {
      body.append(el("h3","subheading",section.title));
      for (const entry of section.entries) body.append(el("p","prose",[entry.name,entry.text].filter(Boolean).join(" ")));
    }
  } else {
    for (const item of model.card.quickActions??[]) body.append(el("p","",item.label));
    body.append(hint("Il testo esteso non è presente in questa libreria."));
  }
  if(model.warnings?.length) body.append(hint("Controlla la conversione del libro · "+model.warnings.length+" avvisi."));
  subdialog(back,labelOf(m),row(button("Indietro",back,"","back"),
    !m.manual && button("Apri scheda",()=>openMonsterModelEditor(m.ref,{beside:beside()}),"","book"),
    action && button(action.label,()=>action.run(m),"primary","check")),body);
}

// Only typed search terms go through the catalogue, never the network.
// Books and variants remain separate rows in the picker.
export function picker(models,member,back,choose,refresh,room="") {
  const field=el("input");
  field.type="search";
  field.value=member.name;
  field.placeholder="Nome del mostro o sigla del libro";
  field.setAttribute("aria-label","Cerca mostro");
  const results=el("div","manual");
  function paint() {
    const words=fold(field.value).split(/\s+/);
    const exact=new Set(matchesFor({name:field.value},models));
    const list=models.filter(m=>exact.has(m) || words.every(w=>fold([m.name,m.book,...m.names??[]].join(" ")).includes(w)))
      .sort((a,b)=>Number(exact.has(b))-Number(exact.has(a)) || Number(!!a.manual)-Number(!!b.manual) || a.name.localeCompare(b.name));
    results.replaceChildren();
    for (const m of list.slice(0,80)) {
      const info=button(labelOf(m),()=>choose(m),"jump grow");
      if (m.key===member.key) info.setAttribute("aria-pressed","true");
      results.append(row(info,tool("book","Leggi scheda · "+m.name,()=>inspect(m,show,{label:room?"Usa nella bozza":"Usa",run:choose}))));
    }
    if (!list.length) results.append(hint("Nessuna corrispondenza. Prova il nome al singolare oppure importa un modello in Dati."));
    else if (list.length>80) results.append(hint("Prime 80 voci. Scrivi per restringere la ricerca."));
  }
  const show=()=>{
    subdialog(back,room?"Bestiario · "+room:"Scegli un mostro",row(button("Indietro",back,"","back"),button("Dati",()=>openDataCenter({section:"mostri"})),
      button("Nuovo mostro",()=>openMonsterModelEditor("",{beside:beside()})),
      button("Aggiorna",async()=>{models=await refresh();paint();})),
      room && hint("Il libro apre la scheda. Scegli un nome per usarlo nella bozza della sezione aperta."),field,results);
    paint();field.focus();field.select();
  };
  field.oninput=paint;
  field.onkeydown=run(async e=>{if(e.key==="Enter") results.querySelector(".jump")?.click();});
  show();
}
