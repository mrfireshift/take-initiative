import { openDataCenter } from "../dataCenterPopover.js";
import { offerGroups, propose, planStatus, validatePlan, matchesFor } from "./encounterCore.js";
import { catalog, labelOf, summaryOf } from "./bestiary.js";
import { picker, inspect } from "./monsterPicker.js";
import { decision, linkSections, choose } from "./workspace.js";
import { deploy, pieces, selectGroup, assertHere, possibleMatches } from "./deploy.js";
import { reapplyTable } from "./roster.js";
import { MONSTER_TOKEN_SIZES, monsterTokenSizeText } from "../tokenSizeCore.js";
import { button, tool, el, dialog, dismiss, row, hint, status, select } from "./ui.js";

const countOf=rows=>rows.reduce((n,r)=>n+(r.count||0),0);
const sent=(card,reserve,at)=>card?.receipts?.find(r=>r.scene===at?.scene && r.reserve===reserve);
const textOf=section=>section.book.name+" · "+section.title;
const details=wave=>wave.members.map(m=>(m.count??"?")+" × "+m.name).join(" · ");

export async function creature(app,section,ref,index) {
  status("Apro la libreria…");
  const list=await catalog();
  if (app.current?.id!==section.id && !document.querySelector(".comparison")) {
    // An alternative story can be read under another page's header.
    const active=app.current && decision(app.ws,app.current,"story").row;
    if (active?.id!==section.id) {status("");return;}
  }
  status("");
  const found=matchesFor(ref,list);
  const related=()=>{dismiss();app.find(ref.name);};
  const action={label:"Prepara incontro",run:async m=>{
    dismiss();
    await encounter(app,section,index,section,{ref,m});
  }};
  function show() {
    dialog(ref.name+(ref.book?" · "+ref.book:""),
      row(button("Cerca nelle fonti",related,"","search"),
        button("Mostri",()=>openDataCenter({section:"mostri"}),"","book")),
      ...found.slice(0,30).map(m=>el("section","source",
        row(el("strong","grow",labelOf(m)),button("Scheda",()=>inspect(m,show,action),"","book")),
        summaryOf(m)&&hint(summaryOf(m)))),
      !found.length && hint("Nessuna corrispondenza esatta nei modelli e nei bestiari locali."),
      !section.old && button("Prepara incontro",()=>{dismiss();return encounter(app,section,index,section);},"primary","swords"));
  }
  show();
}

function afterPlacement(base,result) {
  document.querySelector(".placed")?.remove();
  const add=button("In iniziativa · "+result.count,async()=>{
    add.disabled=true;
    await result.addEnemies();
    bar.remove();
    try {
      const {openTrackerPopover}=await import("../trackerPopover.js");
      await openTrackerPopover();
      status(result.count+" nemici in iniziativa");
    } catch { status("Nemici aggiunti. Apri il tracker per controllare."); }
  },"primary","swords","Aggiungi come nemici e apri il tracker");
  const bar=el("aside","placed",el("span","grow",(base.code||base.title)+" · "+result.count+
    " pedine visibili"+(result.selected?" e selezionate":"")),add,tool("close","Lascia fuori iniziativa",()=>bar.remove()));
  document.getElementById("workspace").after(bar);
}

async function showSent(app,base,receipt,back) {
  const at=await app.where();
  if (!at || at.scene!==receipt.scene) throw Error("Torna alla scena della posa.");
  await assertHere(app,at);
  const here=async p=>(await pieces(p)).filter(i=>receipt.ids.includes(i.id)).map(i=>i.id);
  const [present,ids]=await Promise.all([here(null),here(at)]);
  dialog(receipt.reserve?"Rinforzi già inviati":"Gruppo già inviato",
    hint("Presenti nella scena · "+present.length+" di "+receipt.ids.length+" · Su questo piano · "+ids.length),
    row(ids.length>0&&button("Seleziona presenti",async()=>{await assertHere(app,at);await selectGroup(ids);dismiss();},"primary","check"),
      button("Indietro",back)),
    !present.length && hint("Controlla la cronologia. Sblocca una nuova posa solo se le pedine sono state rimosse o la prima operazione è fallita."),
    !present.length && button("Sblocca nuova posa",async()=>{
      await assertHere(app,at);
      if ((await here(null)).length) return showSent(app,base,receipt,back);
      await app.edit(base.id,c=>{c.receipts=c.receipts.filter(r=>r.reserve!==receipt.reserve || r.scene!==at.scene);},false);
      back();
    }));
}

async function confirmDeployment(app,base,section,plan,reserve,models,back) {
  const members=plan.rows.filter(m=>m.reserve===reserve);
  const count=countOf(members);
  dismiss();
  const at=await app.pick();
  if (!at) {back();return;}
  await assertHere(app,at);
  const card=app.ws.state.cards[base.id];
  const receipt=sent(card,reserve,at);
  if (receipt) return showSent(app,base,receipt,back);
  const [existing,scene]=await Promise.all([pieces(at),pieces(null)]);
  const picked=members.map(member=>models.find(m=>m.key===member.key));
  const namesakes=possibleMatches(picked,existing);
  const floorIds=new Set(existing.map(i=>i.id));
  const elsewhere=possibleMatches(picked,scene.filter(i=>!floorIds.has(i.id)));
  const visible=namesakes.filter(i=>i.visible);
  const similar=namesakes.length-namesakes.filter(i=>i.exact).length;
  const send=button("Posa visibile · "+count,async()=>{
    send.disabled=true;
    const modal=document.getElementById("modal");
    modal.oncancel=e=>e.preventDefault();
    cancel.disabled=true;
    try {
      const result=await deploy(app,base,section,plan,reserve,at);
      dismiss();app.refresh();
      afterPlacement(base,result);
    } catch (e) {
      back();
      status(e.message || "Verifica le pedine prima di riprovare.",true);
    }
  },"primary","swords");
  const cancel=button("Indietro",back);
  dialog("Conferma la posa visibile",
    el("strong","origin",[at.name,at.level].filter(Boolean).join(" · ") || "Mappa aperta"),
    ...members.map((m,i)=>el("div","",m.count+" × "+labelOf(picked[i])+(m.size?" · "+monsterTokenSizeText(m.size):""))),
    elsewhere.length>0 && el("p","alert","Possibili corrispondenze su altri piani · "+elsewhere.length+
      " · "+[...new Set(elsewhere.map(i=>i.name))].slice(0,5).join(" · ")),
    namesakes.length>0 && el("section","source",
      el("strong","alert","Possibili doppioni su questo piano · "+namesakes.length),
      hint("Stessa scheda · "+(namesakes.length-similar)+" · Nome o variante simile · "+similar+
        " · Visibili · "+visible.length+". La posa aggiunge altre pedine."),
      hint([...new Set(namesakes.map(i=>i.name))].slice(0,8).join(" · ")),
      visible.length>0 && button("Seleziona le presenti visibili",async()=>{
        await assertHere(app,at);await selectGroup(visible.map(i=>i.id));dismiss();status("Nessuna nuova pedina");
      },"","check")),
    hint("Giocatori e TV potranno vedere nomi e ritratti. Le statistiche di gioco seguiranno le normali regole delle schede. Appunti, testi e altre ondate restano privati."),
    hint("Le pedine occuperanno caselle libere attorno al punto scelto. Controlla pareti e terreno dopo la posa."),
    row(cancel,send));
}

export async function encounter(app,base,requested=-1,from=null,selected=null) {
  const {ws}=app;
  const combat=decision(ws,base,"combat");
  if (base.old || ["review","suspended"].includes(combat.status)) {
    dialog("Verifica la fonte",hint("Una fonte è sospesa o ha cambiato edizione. Conferma la scelta per l’incontro prima di preparare le pedine."),
      button("Confronta",()=>{dismiss();app.navigate(base,"compare");},"primary"));
    return;
  }
  if (from && from.id!==combat.row.id) {
    dialog("Cambiare la fonte per l’incontro?",hint(textOf(combat.row)+" → "+textOf(from)),
      hint("La scelta del testo narrativo resta invariata."),
      row(button("Annulla",dismiss),button("Usa questa fonte",async()=>{
        await app.edit(base.id,(c,d)=>{
          if (from.id!==base.id) linkSections(d,base,from,true);
          choose(c,"combat",base,from.id===base.id?null:from);
        });
        dismiss();await encounter(app,base,requested,from,selected);
      },"primary")));
    return;
  }
  const section=combat.row;
  const saved=ws.state.cards[base.id]?.plan;
  status("Apro la libreria…");
  let models=await catalog();
  let at;
  try {at=await app.where();} catch { /* Reading and preparing need no map. */ }
  status("");
  let party=saved?.party??ws.state.party;
  const blank=()=>({base:base.digest,source:section.id,digest:section.digest,index:-1,party,rows:[]});
  let plan=structuredClone(saved??blank());
  let waves=offerGroups(section,party);
  function use(wave,keepSelected=false) {
    plan=blank();
    if (!wave) return;
    plan.index=wave.index;
    plan.rows=wave.members.map(member=>{
      const result=propose(member,models);
      if (keepSelected && selected && member.name===selected.ref.name) {
        result.key=selected.m.key;result.stamp=selected.m.stamp;
      }
      return result;
    });
  }
  const wanted=waves.find(w=>w.index===requested);
  if (!saved) use(wanted ?? (!selected && waves.length===1 ? waves[0] : null),true);
  if (selected && !plan.rows.some(r=>r.key===selected.m.key)) {
    plan.rows.push({name:selected.ref.name,book:selected.ref.book??"",key:selected.m.key,
      stamp:selected.m.stamp,count:1,reserve:false});
  }

  function pick(member) {
    const original=member || {name:"",key:""};
    picker(models,original,show,m=>{
      const values={key:m.key,stamp:m.stamp};
      if (member) Object.assign(member,values);
      else plan.rows.push({...values,name:m.name,book:m.book??"",count:1,reserve:false});
      show();
    },async()=>models=await catalog());
  }

  async function save() {
    if (!validatePlan(plan)) throw Error("Controlla i valori inseriti.");
    await app.edit(base.id,(card,d)=>{
      if (plan.rows.length) card.plan=structuredClone(plan);
      else delete card.plan;
      d.party=party;
    });
  }
  function change(wave,keepSelected=false) {
    const apply=()=>{use(wave,keepSelected);show();};
    if (!plan.rows.length) {apply();return;}
    dialog("Sostituire le righe della bozza?",hint(wave?details(wave):"Prepara un gruppo vuoto."),
      hint("La mappa non cambia. Le modifiche restano provvisorie fino al salvataggio."),
      row(button("Indietro",show),button("Sostituisci",apply,"primary")));
  }

  function show() {
    const previous=plan.digest!==section.digest || plan.source!==section.id || plan.base!==base.digest;
    const rows=el("div","members");
    const controls=el("div","encounter-actions");
    const messages=el("div","issues");
    const group=el("div","waves");
    const footer=el("div","encounter-footer",messages,controls);
    function totals() {
      const issues=planStatus(plan,base.digest,section,models);
      const saveBtn=button(!plan.rows.length && saved?"Rimuovi bozza":"Salva bozza",async()=>{
        saveBtn.disabled=true;
        try {await save();dismiss();status(plan.rows.length?"Incontro salvato · Solo GM":"Bozza rimossa · Mappa invariata");} finally {saveBtn.disabled=false;}
      },issues.length?"primary":"","check");
      saveBtn.disabled=previous||!validatePlan(plan)||(!plan.rows.length && !saved);
      controls.replaceChildren(saveBtn);
      messages.replaceChildren(...issues.slice(0,2).map(text=>el("small","alert",text)));
      for(const reserve of [false,true]) {
        const part=plan.rows.filter(m=>m.reserve===reserve);
        const receipt=sent(ws.state.cards[base.id],reserve,at);
        if (receipt) {
          controls.append(button((reserve?"Rinforzi inviati":"Già inviati")+" · "+receipt.ids.length,
            ()=>showSent(app,base,receipt,show),"","check"));
          continue;
        }
        if (!part.length) continue;
        const deploy=button((reserve?"Rinforzi":"Posa")+" · "+countOf(part),async()=>{
          deploy.disabled=true;
          try {
            await save();
            await confirmDeployment(app,base,section,plan,reserve,models,show);
          } finally {deploy.disabled=false;}
        },reserve?"":"primary","swords");
        deploy.disabled=!!planStatus(plan,base.digest,section,models,reserve).length;
        controls.append(deploy);
      }
    }
    function proposals() {
      group.replaceChildren();
      for (const wave of waves) {
        const b=section.blocks[wave.index];
        const description=b.text.split("\n")[0].slice(0,84);
        const chooseWave=button(details(wave),()=>change(wave),"wave"+(wave.index===plan.index && !previous?" active":""),"",
          description);
        chooseWave.prepend(el("small","",wave.table?"Tabella · "+party+" PG":"Paragrafo "+(wave.index+1)));
        group.append(chooseWave);
      }
    }
    proposals();
    for (const [i,member] of plan.rows.entries()) {
      const m=models.find(m=>m.key===member.key);
      const count=el("input");
      count.type="number";count.min="1";count.max="64";count.step="1";count.placeholder="?";
      count.value=member.count??"";
      count.setAttribute("aria-label","Quantità · "+member.name);
      count.oninput=()=>{member.count=count.value===""?null:count.valueAsNumber;totals();};
      const model=button(m?labelOf(m):"Scegli modello",()=>pick(member),m?"pick-model":"pick-model missing");
      const reserve=button("Riserva",()=>{member.reserve=!member.reserve;show();},member.reserve?"active":"");
      reserve.setAttribute("aria-pressed",String(member.reserve));
      const inspectBtn=tool("book","Scheda · "+member.name,()=>inspect(m,show));
      inspectBtn.disabled=!m;
      const subtitle=[member.name!==m?.name && member.name,m && summaryOf(m),member.size && MONSTER_TOKEN_SIZES[member.size]?.label].filter(Boolean).join(" · ");
      const size=tool("resize","Dimensione sulla mappa · "+member.name,()=>{
        const sizes=[["","Dal modello"],...Object.keys(MONSTER_TOKEN_SIZES).map(s=>[s,monsterTokenSizeText(s)])];
        const choice=select("Dimensione della pedina",sizes,member.size||"",()=>{});
        dialog("Dimensione · "+member.name,choice,hint("Solo per le nuove pedine di questa riga. La libreria resta invariata."),
          row(button("Annulla",show),button("Conferma dimensione",()=>{
            if (choice.value) member.size=choice.value;
            else delete member.size;
            show();
          },"primary","check")));
      },member.size?"active":"");
      const line=el("div","member",count,el("div","grow",model,
        subtitle && el("small","",subtitle)),
        inspectBtn,size,reserve,tool("close","Togli "+member.name,()=>{plan.rows.splice(i,1);show();}));
      if (m && member.stamp!==m.stamp) line.append(button("Usa revisione corrente",()=>{member.stamp=m.stamp;show();},"review"));
      rows.append(line);
    }
    if (!plan.rows.length) rows.append(hint(waves.length?"Scegli una proposta o aggiungi un mostro.":"Aggiungi i mostri dalla tua libreria."));
    const sizes=Array.from({length:20},(_,i)=>[String(i+1),(i+1)+" PG"]);
    const menu=select("Numero di personaggi",sizes,String(party),value=>{
      party=Number(value);
      waves=offerGroups(section,party);
      if (!previous && plan.index>=0 && section.blocks[plan.index]?.groups?.length) {
        const next=waves.find(w=>w.index===plan.index);
        dialog("Aggiorna per "+party+" PG",
          hint(next?details(next):"Nessuna colonna della tabella per questo gruppo. Verifica le quantità a mano."),
          next && hint("La tabella sostituisce le quantità e rimuove le righe aggiunte. Per le righe riconosciute mantiene modelli e riserve."),
          row(button("Annulla",()=>{party=plan.party;waves=offerGroups(section,party);show();}),
          button("Mantieni quantità",()=>{plan.party=party;show();}),
          next && button("Usa tabella",()=>{
            const previous=plan.rows;
            use(next);
            plan.rows=reapplyTable(previous,plan.rows);
            show();
          },"primary")));
      } else {plan.party=party;show();}
    });
    const modal=dialog("Incontro · "+(base.code || base.title),
      row(el("small","origin grow",textOf(section)),menu),
      waves.length>0 && group,
      previous && row(hint("Verifica l’incontro della nuova versione."),button("Conferma queste righe",()=>{
        plan={...blank(),rows:plan.rows};show();
      })),
      rows,row(button("Mostro",()=>pick(null),"","add"),button("Dati",()=>openDataCenter({section:"mostri"})),
        button("Aggiorna",async()=>{models=await catalog();show();}),
        plan.rows.length>0&&button("Svuota",()=>change(null))),
      hint("Bozza privata. Controlla le quantità. Le riserve si posano separatamente. La posa salva la bozza e richiede conferma."),
      footer);
    modal.className="encounter";
    totals();
  }
  if (wanted && saved && (requested!==saved.index || selected || saved.digest!==section.digest)) change(wanted,true);
  else show();
}
