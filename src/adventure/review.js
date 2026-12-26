import { assignIds, bookRows } from "./workspace.js";
import { compareEditions,firstChange } from "./editions.js";
import { el, hint, row, button, dialog, dismiss } from "./ui.js";

function image(ws,book,v) {
  return {format:v.format,rows:bookRows(ws,book,v.digest),text:v.format!=="pdf" && ws.original(v.digest)};
}

function review(ws,before,after,open) {
  const {same,changed,added,removed}=compareEditions(before,after);
  const known=new Set(Object.keys(ws.state.cards));
  for (const card of Object.values(ws.state.cards)) {
    for (const ref of [card.story,card.combat,...(card.marks??[]),...(card.inserts??[])]) if (ref) known.add(ref.id);
    if (card.plan) known.add(card.plan.source);
  }
  for (const topic of ws.state.topics??[]) for (const id of topic.links) known.add(id);
  const focus=changed.filter(({a})=>known.has(a.id)).length+removed.filter(a=>known.has(a.id)).length;
  const section=el("section","revision",
    el("strong","origin",same.size+" invariate · "+changed.length+" da verificare · +"+added.length+" / −"+removed.length),
    focus>0 && el("strong","alert","Sezioni con appunti o collegamenti da verificare · "+focus));
  const results=[...changed,...removed.map(a=>({a})),...added.map(b=>({b}))];
  results.sort((x,y)=>Number(known.has(y.a?.id))-Number(known.has(x.a?.id)));
  if (results.length) {
    const list=el("div","revision-list");
    const more=button("Altre variazioni",append,"more");
    let offset=0;
    function append() {
      for (const {a,b} of results.slice(offset,offset+30)) {
        const title=(known.has(a?.id)?"★ ":"")+(!a?"Nuova · ":!b?"Precedente · ":"")+(b??a).title;
        const item=el("details","",el("summary","",title));
        item.ontoggle=()=>{
          if (!item.open || item.children.length>1) return;
          const {index,removed,added}=firstChange(a?.blocks??[],b?.blocks??[]);
          if (!removed && !added)
            item.append(hint("Contesto o dati di origine da verificare. Testo indicizzato invariato."));
          else for (const [label,r,n] of [[added?"Prima":"Rimosso",a,removed],[removed?"Ora":"Aggiunto",b,added]]) if (r && n) {
            const block=r.blocks[index];
            const text=block.text;
            const line=block?.line??r.line;
            const location=r.page?" · p. "+r.page:line?" · riga "+line:"";
            item.append(el("small","origin",label+location),el("div","",text.slice(0,600)+(text.length>600?"…":"")));
          }
          if (b && open) item.append(button("Apri sezione",()=>open(b.id),"","book"));
        };
        list.append(item);
      }
      offset+=30;
      more.hidden=offset>=results.length;
    }
    append();
    const changes=el("details","revision-changes",el("summary","","Variazioni · "+results.length),
      hint("Primo paragrafo diverso per sezione. ★ indica appunti o collegamenti."),list,more);
    changes.open=!!open;
    section.append(changes);
  }
  return {section,same};
}

export function previewChanges(ws,book,source) {
  const current=book.editions.find(v=>v.digest===book.head);
  const before=image(ws,book,current);
  const ids=assignIds(before.rows,source.rows);
  const rows=source.rows.map((r,i)=>({...r,id:ids[i]}));
  const {section,same}=review(ws,before,{format:source.format,rows,text:source.text});
  if (same.size) {
    const choice=el("input");
    choice.type="checkbox";
    section.append(el("label","",choice,"Conserva le scelte nelle sezioni invariate"),
      hint("Vale per lettura, richiami, fonti e bozze. Senza conferma dovrai verificarli di nuovo. Appunti e fatti restano associati alle sezioni riconosciute."));
  } else section.append(hint("Verifica le scelte nella nuova edizione. Appunti e fatti restano nelle sezioni riconosciute."));
  return section;
}

export function showChanges(app,book,current,back) {
  const old=book.editions.find(v=>v.digest===current.parent);
  const open=id=>{dismiss();app.navigate(app.ws.rows.get(id));};
  const {section}=review(app.ws,image(app.ws,book,old),image(app.ws,book,current),book.enabled?open:null);
  dialog("Variazioni · "+book.name,
    hint(old.filename+" ("+old.digest.slice(0,8)+") → "+current.filename+" ("+current.digest.slice(0,8)+")"),
    section,hint(current.carry?"Scelte conservate per le sole sezioni invariate.":"Edizione importata senza riuso delle scelte."),
    row(button("Indietro",back,"","back")));
}
