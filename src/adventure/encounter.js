import { openDataCenter } from "../dataCenterPopover.js";
import { offerGroups, propose, planStatus, planApplies, validatePlan, matchesFor, chooseModel } from "./encounterCore.js";
import { catalog, labelOf, summaryOf } from "./bestiary.js";
import { picker, inspect } from "./monsterPicker.js";
import { portraitRow } from "./tokenPreview.js";
import { decision, linkSections, choose } from "./workspace.js";
import { deploy, pieces, selectGroup, assertHere, possibleMatches, previewGroup } from "./deploy.js";
import { floors } from "#platform";
import { reapplyTable, receiptLocations, otherLevels } from "./roster.js";
import { availability, claim, checkRosterEdit } from "./arrivals.js";
import { countOf, groups, stagger } from "./groups.js";
import { localizedMembers, tableWarning } from "./readerHints.js";
import { MONSTER_TOKEN_SIZES, monsterTokenSizeText } from "../tokenSizeCore.js";
import { button, tool, el, dialog, subdialog, dismiss, row, hint, status, select, guardDraft } from "./ui.js";

// A selection in free prose, GM notes, an alternative or PDF text is just
// a local query. There is no inferred encounter or change of source.
export async function lookupMonster(app,base,term) {
  const active=()=>app.current?.id===base.id && !document.getElementById("modal").open;
  if (!active()) return;
  status("Apro il bestiario…");
  const models=await catalog();
  status("");
  if (!active()) return;
  const choose=m=>{
    dismiss();
    return encounter(app,base,-1,null,{m,ref:{name:m.name},manual:true});
  };
  picker(models,{name:term},dismiss,choose,catalog,base.code||app.translations.title(base));
}

// A monster may come from the right column, a joined passage or a reminder.
// The open room owns the draft. Changing its combat source requires consent.
export async function creature(app,section,ref,index,base=section) {
  status("Apro la libreria…");
  const list=await catalog();
  status("");
  if (app.current?.id!==base.id || document.getElementById("modal").open) return;
  const found=matchesFor(ref,list);
  const related=()=>{dismiss();app.find(ref.name);};
  const prepare=m=>{
    dismiss();
    return encounter(app,base,index,index<0?null:section,m?{ref,m}:null);
  };
  const action=!section.old && !base.old && {label:"Prepara incontro",run:prepare};
  function show() {
    dialog(ref.name+(ref.book?" · "+ref.book:""),
      row(button("Cerca nelle fonti",related,"","search"),
        button("Mostri",()=>openDataCenter({section:"mostri"}),"","book")),
      ...found.slice(0,30).map(m=>el("section","source",
        row(el("strong","grow",labelOf(m)),button("Scheda",()=>inspect(m,show,action),"","book")),
        summaryOf(m)&&hint(summaryOf(m)))),
      !found.length && hint("Nessuna corrispondenza esatta nei modelli e nei bestiari locali."),
      action && button("Prepara incontro",()=>prepare(),"primary","swords"));
  }
  show();
}

function afterPlacement(app,base,at,result) {
  document.querySelector(".placed")?.remove();
  const add=button("In iniziativa · "+result.count,async()=>{
    add.disabled=true;
    await result.addEnemies();
    bar.remove();
    try {
      const {openTrackerPopover,TRACKER_POPOVER_ID}=await import("../trackerPopover.js");
      await openTrackerPopover();
      // Private camera only. A shared view or a floor change must not turn a
      // successful addition into a retry, nor move the table to this group.
      try {
        const group=(await pieces(at)).filter(i=>result.ids.includes(i.id));
        if (group.length===result.count) await app.revealGroup(at,group,TRACKER_POPOVER_ID);
      } catch { /* The GM keeps the current framing. */ }
      status(result.count+" nemici in iniziativa");
    } catch { status("Nemici aggiunti. Apri il tracker per controllare."); }
  },"primary","swords","Aggiungi come nemici e apri il tracker");
  const bar=el("aside","placed",el("span","grow",(base.code||app.translations.title(base))+" · "+result.count+
    " pedine visibili"+(result.selected?" e selezionate":"")),add,tool("close","Lascia fuori iniziativa",()=>bar.remove()));
  document.getElementById("workspace").after(bar);
}

async function showSent(app,base,receipt,back) {
  const at=await app.where();
  if (!at || at.scene!==receipt.scene) throw Error("Torna alla scena della posa.");
  await assertHere(app,at);
  const live=async()=>(await pieces(null)).filter(i=>receipt.ids.includes(i.id));
  const present=await live();
  const groups=receiptLocations(receipt,present,at,floors());
  const nearby=groups.find(g=>g.floor===at.floor);
  const locate=async floor=>{
    await assertHere(app,at);
    const group=receiptLocations(receipt,await live(),at,floors()).find(g=>g.floor===floor);
    if (!group) return showSent(app,base,receipt,back);
    if (floor!==at.floor) {
      if (!await app.revealGroup(at,group.items,null,floor)) throw Error("Piano non disponibile. Riapri la ricevuta.");
      const target={...at,floor};
      await assertHere(app,target);
      const moved=receiptLocations(receipt,await live(),target,floors()).find(g=>g.floor===floor);
      if (!moved) return showSent(app,base,receipt,back);
      await assertHere(app,target);
      await selectGroup(moved.items.map(i=>i.id));dismiss();
      return;
    }
    await assertHere(app,at);
    await selectGroup(group.items.map(i=>i.id));dismiss();
    await app.revealGroup(at,group.items).catch(()=>status("Pedine selezionate · Inquadratura invariata"));
  };
  subdialog(back,receipt.reserve?"Rinforzi già inviati":"Gruppo già inviato",
    hint("Presenti nella scena · "+present.length+" di "+receipt.ids.length+" · Su questo piano · "+(nearby?.items.length??0)),
    row(nearby && button("Seleziona presenti",()=>locate(at.floor),"primary","check"),
      ...groups.filter(g=>g.floor!==at.floor).map(g=>button("Mostra su "+g.label+" · "+g.items.length,
        ()=>locate(g.floor),nearby?"":"primary","pin","Cambia il piano del GM e seleziona le pedine presenti")),
      button("Indietro",back)),
    !present.length && hint("Controlla la cronologia. Sblocca una nuova posa solo se le pedine sono state rimosse o la prima operazione è fallita."),
    !present.length && button("Sblocca nuova posa",async()=>{
      await assertHere(app,at);
      if ((await live()).length) return showSent(app,base,receipt,back);
      await app.edit(base.id,c=>{
        c.receipts=c.receipts.filter(r=>r.reserve!==receipt.reserve || r.scene!==at.scene ||
          JSON.stringify(r.ids)!==JSON.stringify(receipt.ids));
      },false);
      back();
    }));
}

function historyOfGroup(app,base,available,reserve,at,back) {
  const {receipts,pending}=available;
  if (receipts.length===1 && !pending.length) return showSent(app,base,receipts[0],back);
  const finish=()=>subdialog(back,"Chiudere gli arrivi?",
    hint("Nella scena il gruppo risulterà completo. Le righe rimaste non saranno posate. Le pedine già presenti non cambiano."),
    row(button("Annulla",back),button("Chiudi gli arrivi",async()=>{
      await assertHere(app,at);
      await app.edit(base.id,c=>{
        for (const r of c.receipts) if (r.scene===at.scene && r.reserve===reserve) {
          delete r.slots;delete r.signature;
        }
      },false);
      back();
    },"primary")));
  subdialog(back,reserve?"Rinforzi inviati":"Arrivi nella scena",
    ...receipts.map((r,i)=>button("Posa "+(i+1)+" · "+r.ids.length+" pedine",()=>showSent(app,base,r,back),"","pin")),
    row(button("Indietro",back),pending.length>0&&button("Chiudi senza le restanti",finish)));
}

async function confirmDeployment(app,base,section,plan,reserve,models,back,requested) {
  dismiss();
  const at=await app.pick();
  if (!at) {back();return;}
  await assertHere(app,at);
  const {members,slots}=claim(app.ws.state,base.id,plan,reserve,at,requested);
  const count=countOf(members);
  const [existing,scene]=await Promise.all([pieces(at),pieces(null)]);
  const picked=members.map(member=>models.find(m=>m.key===member.key));
  const namesakes=possibleMatches(picked,existing);
  const floorIds=new Set(existing.map(i=>i.id));
  const elsewhere=possibleMatches(picked,scene.filter(i=>!floorIds.has(i.id)));
  const visible=namesakes.filter(i=>i.visible);
  const similar=namesakes.length-namesakes.filter(i=>i.exact).length;
  let preview,clear=()=>{};
  const cancel=button("Indietro",()=>{clear();back();});
  const retry=button("Altro punto",()=>{
    clear();
    return confirmDeployment(app,base,section,plan,reserve,models,back,requested);
  },"","pin");
  if (app.preview) {
    try {
      preview=await previewGroup(app,at,members,picked,existing);
      if (document.getElementById("modal").open) return;
      clear=app.preview(at,preview.marks);
    } catch (error) {
      if (document.getElementById("modal").open) return;
      dialog("Verifica la disposizione",el("p","alert",error.message),row(cancel,retry));
      return;
    }
  }
  const selectExisting=visible.length>0 && button("Seleziona le presenti visibili",async()=>{
    await assertHere(app,at);await selectGroup(visible.map(i=>i.id));clear();dismiss();status("Nessuna nuova pedina");
  },"","check");
  const send=button("Posa visibile · "+count,async()=>{
    send.disabled=true;
    const modal=document.getElementById("modal");
    modal.oncancel=e=>e.preventDefault();
    cancel.disabled=retry.disabled=true;
    if (selectExisting) selectExisting.disabled=true;
    try {
      const result=await deploy(app,base,section,plan,reserve,at,slots,preview);
      clear();dismiss();app.refresh();
      afterPlacement(app,base,at,result);
    } catch (e) {
      clear();back();
      status(e.message || "Verifica le pedine prima di riprovare.",true);
    }
  },"primary","swords");
  const locations=otherLevels(app.ws.state.cards[base.id],at);
  const area=preview?.enclosed?"Nella stanza indicata":preview?.walls?"Muri del piano verificati":"Piano senza muri di movimento";
  const modal=dialog("Conferma la posa visibile",
    el("strong","origin",[at.name,at.level].filter(Boolean).join(" · ") || "Mappa aperta"),
    locations.length>0 && el("p","alert","Piano diverso dalla stanza · "+(base.code||app.translations.title(base))+
      " è collegata a "+locations.join(", ")+". Conferma qui solo se il gruppo si è spostato."),
    preview && hint("Anteprima solo GM · "+area+". Controlla il terreno sulla mappa."),
    ...members.map((m,i)=>row(preview && el("span","footprint-number",String(i+1)),
      portraitRow(picked[i],m.count+" × "+labelOf(picked[i])+(m.size?" · "+monsterTokenSizeText(m.size):"")))),
    elsewhere.length>0 && el("p","alert","Possibili corrispondenze su altri piani · "+elsewhere.length+
      " · "+[...new Set(elsewhere.map(i=>i.name))].slice(0,5).join(" · ")),
    namesakes.length>0 && el("section","source",
      el("strong","alert","Possibili doppioni su questo piano · "+namesakes.length),
      hint("Stessa scheda · "+(namesakes.length-similar)+" · Nome o variante simile · "+similar+
        " · Visibili · "+visible.length+". La posa aggiunge altre pedine."),
      hint([...new Set(namesakes.map(i=>i.name))].slice(0,8).join(" · ")),
      selectExisting),
    hint("Giocatori e TV potranno vedere nomi e ritratti. Le statistiche di gioco seguiranno le normali regole delle schede. Appunti, testi e altre ondate restano privati."),
    !preview && hint("Le pedine occuperanno caselle libere attorno al punto scelto. Controlla pareti e terreno dopo la posa."),
    el("div","encounter-actions",cancel,preview && retry,send));
  modal.oncancel=()=>clear();
  modal.onclose=()=>{if (!modal.open) clear();};
}

export async function encounter(app,base,requested=-1,from=null,selected=null,size=null) {
  const {ws}=app;
  const textOf=section=>app.translations.bookName(section.book)+" · "+app.translations.title(section);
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
        dismiss();await encounter(app,base,requested,from,selected,size);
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
  // Only an existing source column may preselect a party. A saved draft
  // always goes through the same confirmation as the menu inside the dialog.
  const column=Number.isInteger(size) && size>=1 && size<=20 &&
    section.blocks[requested]?.groups?.some(g=>g.counts[size]>0 && g.counts[size]<=64)?size:null;
  let party=saved?.party??column??ws.state.party;
  const aliases=new Map();
  function localName(index,name){
    const b=section.blocks[index];
    if(!b?.groups)return name;
    if(!aliases.has(index))aliases.set(index,localizedMembers(b,app.translations.text(section,index)));
    return aliases.get(index).get(name)??name;
  }
  const details=wave=>wave.members.map(m=>(m.count??"?")+" × "+localName(wave.index,m.name)).join(" · ");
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
  let baseline=JSON.stringify(plan);
  const picked=selected && chooseModel(plan.rows,selected.m);
  const feedback={
    known:"Modello già nella bozza. Controlla la quantità.",
    ambiguous:"Più righe possibili. Scegli il modello sulla riga interessata.",
    resolved:"Modello scelto per la riga in attesa. Quantità e riserva conservate.",
    full:"La bozza contiene già 64 righe.",
    added:"Modello aggiunto alla bozza. Controlla la quantità prima di salvare.",
  };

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
      checkRosterEdit(card,plan);
      if (plan.rows.length) card.plan=structuredClone(plan);
      else delete card.plan;
      d.party=party;
    });
    baseline=JSON.stringify(plan);
  }
  function change(wave,keepSelected=false) {
    const apply=()=>{use(wave,keepSelected);show();};
    if (!plan.rows.length) {apply();return;}
    subdialog(show,"Sostituire le righe della bozza?",hint(wave?details(wave):"Prepara un gruppo vuoto."),
      hint("La mappa non cambia. Le modifiche restano provvisorie fino al salvataggio."),
      row(button("Indietro",show),button("Sostituisci",apply,"primary")));
  }

  function partySize(value){
    party=Number(value);
    waves=offerGroups(section,party);
    if (planApplies(plan,base,section) && plan.index>=0 && section.blocks[plan.index]?.groups?.length) {
      const next=waves.find(w=>w.index===plan.index);
      const cancel=()=>{party=plan.party;waves=offerGroups(section,party);show();};
      subdialog(cancel,"Aggiorna per "+party+" PG",
        hint(next?details(next):"Nessuna colonna della tabella per questo gruppo. Verifica le quantità a mano."),
        next && hint("La tabella sostituisce le quantità e rimuove le righe aggiunte. Per le righe riconosciute mantiene modelli e riserve."),
        row(button("Annulla",cancel),
        button("Mantieni quantità",()=>{plan.party=party;show();}),
        next && button("Usa tabella",()=>{
          const previous=plan.rows;
          use(next);
          plan.rows=reapplyTable(previous,plan.rows);
          show();
        },"primary")));
    } else {plan.party=party;show();}
  }

  function show() {
    const previous=!planApplies(plan,base,section);
    const rows=el("div","members");
    const controls=el("div","encounter-actions");
    const messages=el("div","issues");
    const group=el("div","waves");
    const footer=el("div","encounter-footer",messages,controls);
    const other=button("Gruppi",()=>{
      const open=()=>groups(app,base,at,show);
      if (JSON.stringify(plan)===JSON.stringify(ws.state.cards[base.id]?.plan)) return open();
      subdialog(show,"Salvare prima la bozza?",hint("I collegamenti fra stanze usano le quantità e i modelli salvati."),
        row(button("Annulla",show),button("Salva e vedi gruppi",async()=>{await save();open();},"primary","check")));
    },"","link","Confronta le altre bozze e collega lo stesso presidio fra più stanze");
    function totals() {
      const issues=planStatus(plan,base,section,models);
      const saveBtn=button(!plan.rows.length && saved?"Rimuovi bozza":"Salva bozza",async()=>{
        saveBtn.disabled=true;
        try {await save();dismiss();status(plan.rows.length?"Incontro salvato · Solo GM":"Bozza rimossa · Mappa invariata");} finally {saveBtn.disabled=false;}
      },issues.length?"primary":"","check");
      saveBtn.disabled=previous||!validatePlan(plan)||(!plan.rows.length && !saved);
      other.disabled=saveBtn.disabled || !plan.rows.length;
      controls.replaceChildren(saveBtn);
      messages.replaceChildren(...issues.slice(0,2).map(text=>el("small","alert",text)));
      for (const tag of rows.querySelectorAll(".arrival-state")) tag.remove();
      for(const reserve of [false,true]) {
        const available=availability(ws.state,base.id,plan,reserve,at);
        const {receipts,pending,reason,peer}=available;
        if (receipts.length) {
          const count=receipts.reduce((n,r)=>n+r.ids.length,0);
          controls.append(button((reserve?"Rinforzi inviati":"Già inviati")+" · "+count,
            ()=>historyOfGroup(app,base,available,reserve,at,show),"","check"));
          if (receipts.every(r=>r.signature===available.stamp)) {
            available.rows.forEach((member,i)=>{
              if (!pending.includes(i)) rows.children[plan.rows.indexOf(member)]?.querySelector(".grow")
                ?.append(el("small","origin arrival-state","✓ Già inviato"));
            });
          }
        }
        if (peer) {
          const target=ws.rows.get(peer.id);
          const label=target?.book.enabled && !target.old ? target.code||app.translations.title(target) : "Altra fonte";
          messages.append(el("small",reason && pending.length?"alert":"origin",
            (reserve?"Rinforzi":"Iniziale")+" ↔ "+label+(reason && pending.length?" · "+reason:"")));
        }
        if (!pending.length) continue;
        const part=pending.map(i=>available.rows[i]);
        const check=rows=>planStatus({...plan,rows},base,section,models,reserve);
        const send=async slots=>{
          await save();
          await confirmDeployment(app,base,section,plan,reserve,models,show,slots);
        };
        const pose=button((reserve?"Rinforzi":"Posa")+" · "+countOf(part),async()=>{
          pose.disabled=true;
          try {await send(pending);} finally {pose.disabled=false;}
        },reserve?"":"primary","swords",reason);
        pose.disabled=!!reason || saveBtn.disabled || !!check(part).length;
        if (pending.length>1 && !reason) {
          const split=tool("down",reserve?"Scagliona rinforzi":"Scagliona il gruppo",
            ()=>stagger(available,reserve,models,check,send,show));
          split.disabled=saveBtn.disabled;
          controls.append(el("span","arrival-actions",pose,split));
        } else controls.append(pose);
      }
    }
    function proposals() {
      group.replaceChildren();
      for (const wave of waves) {
        const description=app.translations.text(section,wave.index).split("\n")[0].slice(0,84);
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
      const local=previous?member.name:localName(plan.index,member.name);
      const subtitle=[local!==member.name && local!==m?.name && local,member.name!==m?.name && member.name,
        m && summaryOf(m),member.size && MONSTER_TOKEN_SIZES[member.size]?.label].filter(Boolean).join(" · ");
      const size=tool("resize","Dimensione sulla mappa · "+member.name,()=>{
        const sizes=[["","Dal modello"],...Object.keys(MONSTER_TOKEN_SIZES).map(s=>[s,monsterTokenSizeText(s)])];
        const choice=select("Dimensione della pedina",sizes,member.size||"",()=>{});
        subdialog(show,"Dimensione · "+member.name,choice,hint("Solo per le nuove pedine di questa riga. La libreria resta invariata."),
          row(button("Annulla",show),button("Conferma dimensione",()=>{
            if (choice.value) member.size=choice.value;
            else delete member.size;
            show();
          },"primary","check")));
      },member.size?"active":"");
      const details=el("div","grow",model,subtitle && el("small","",subtitle));
      const line=el("div","member",count,m?portraitRow(m,details):details,
        inspectBtn,size,reserve,tool("close","Togli "+member.name,()=>{plan.rows.splice(i,1);show();}));
      if (m && member.stamp!==m.stamp) line.append(button("Usa revisione corrente",()=>{member.stamp=m.stamp;show();},"review"));
      rows.append(line);
    }
    if (!plan.rows.length) rows.append(hint(waves.length?"Scegli una proposta o aggiungi un mostro.":"Aggiungi i mostri dalla tua libreria."));
    const sizes=Array.from({length:20},(_,i)=>[String(i+1),(i+1)+" PG"]);
    const menu=select("Numero di personaggi",sizes,String(party),partySize);
    const table=section.blocks[plan.index>=0?plan.index:requested];
    const warning=table?.groups && tableWarning(table,app.translations.text(section,section.blocks.indexOf(table)));
    const modal=dialog("Incontro · "+(base.code || app.translations.title(base)),
      row(el("small","origin grow",textOf(section)),menu),
      warning && el("div","alert",warning),
      waves.length>0 && group,
      previous && row(hint("Verifica l’incontro della nuova versione."),button("Conferma queste righe",()=>{
        plan={...blank(),rows:plan.rows};show();
      })),
      rows,row(button("Mostro",()=>pick(null),"","add"),button("Dati",()=>openDataCenter({section:"mostri"})),
        button("Aggiorna",async()=>{models=await catalog();show();}),other,
        plan.rows.length>0&&button("Svuota",()=>change(null))),
      hint("Bozza privata. Controlla le quantità. Le riserve si posano separatamente. La posa salva la bozza e richiede conferma."),
      footer);
    modal.className="encounter";
    guardDraft(modal,()=>JSON.stringify(plan)!==baseline);
    totals();
  }
  if (wanted && saved && (requested!==saved.index || selected || !planApplies(saved,base,section))) change(wanted,true);
  else if(column && saved && saved.index===requested && saved.party!==column && planApplies(saved,base,section))partySize(column);
  else {
    show();
    if (selected?.manual || ["full","ambiguous"].includes(picked)) status(feedback[picked]);
  }
}
