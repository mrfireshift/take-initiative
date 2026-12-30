import {ID} from "./constants.js";
import {packCast,packOptions,packSpells,fitsPack,packFallback} from "./summonPackCore.js";
import {placementFloor} from "./classPlacementFloor.js";
import {thrallLevel} from "./wizardThralls.js";
import {playerAssignmentOfItem} from "./playerAssignmentCore.js";
import {createNode,createButton,createField,createSelect} from "./spellUnifiedPanelDom.js";
import {SPELL_AREA_PLACEMENT_CHANNEL} from "./spellAreaPlacementCore.js";
import {cancelSpellAreaPlacementRequest,confirmSpellAreaPlacementRequest,createSpellAreaPlacementRequestId as uuid,
  requestSpellAreaPlacement} from "./spellAreaPlacementClient.js";

const prefs=ID+"/summon-presets";
function readPrefs(){
  try {return JSON.parse(localStorage.getItem(prefs)) || {};} catch {return {};}
}
export function createPackPanel({obr,documentRef:doc,root,refresh,captureSceneOperation,isCurrent}){
  let draft,seq=0;
  const transport={broadcast:obr.broadcast};
  function release(){
    if(!draft) return;
    for(const stop of draft.fixedStops || [])stop();
    draft.fixedStops=[];
    for(const id of draft.requests) void cancelSpellAreaPlacementRequest(id,transport).catch(()=>{});
    draft.requests.clear();
    draft.pending=null;
    draft.positions=[];
  }
  function reset(){release();draft=null;seq++;}
  function checkFloor(){
    if(!draft?.requests.size) return false;
    try{if(placementFloor(draft.casterId)===draft.floor)return false;}catch{}
    release();
    draft.message="Piano cambiato. Posiziona nuovamente le creature.";
    return true;
  }
  function problem(session){
    const d=draft;
    if(!d || d.manual)return "";
    if(!isCurrent(d.operation) || session.spellId!==d.spellId || session.casterId!==d.casterId ||
        Number(session.slotLevel || d.slot)!==d.slot)return "Controlla evocatore e slot.";
    if(d.loading)return "Attendi la lettura del bestiario.";
    if(d.blocked)return d.blocked;
    if(d.linking)return d.choices.link?"":"Seleziona un alleato planare sulla mappa.";
    if(d.spellId==="xanathar-creare-omuncolo" && !d.choices.recall &&
      !(Number.isInteger(d.choices.roll) && d.choices.roll>=2 && d.choices.roll<=8))return "Indica il risultato dei 2d4.";
    if(d.acting || d.choices.recall)return "Usa il comando di richiamo senza slot.";
    if(d.choices.renew)return d.members.length?"":"Scegli le pedine di cui rinnovare il controllo.";
    if(d.spellId==="xanathar-danza-macabra" && !Number.isInteger(d.choices.mod))return "Inserisci il modificatore da incantatore.";
    if(d.pending || checkFloor() || !d.positions.length || d.positions.length!==d.members.length)
      return "Posiziona le creature e conferma il gruppo.";
    return "";
  }
  function withSummon(session){
    return !draft || draft.manual || problem(session)?session:packCast(session,draft);
  }
  async function place(d,index){
    const subset=index==null?d.members:[d.members[index]];
    const requestId=uuid();
    const current=()=>draft===d && d.pending===requestId && isCurrent(d.operation);
    try{
      d.floor=placementFloor(d.casterId);
      d.pending=requestId;
      d.requests.add(requestId);
      d.message="Preparazione delle schede…";
      refresh();
      const models=await d.book.prepare(subset);
      const objects=await Promise.all(models.map(async({row,cells},i)=>({
        id:subset[i].id,label:row.name,cells,art:await d.book.picture(row.ref) || packFallback(row.type),
      })));
      if(!current())return;
      d.message="Posiziona "+objects[0].label+" sulla mappa.";
      refresh();
      if(d.fixed){
        const {buildSpiritPreview}=await import("./spellBoardToken.js");
        const key=uuid().replaceAll("-","");
        const previews=objects.map(({label,cells,art},i)=>{
          const target=d.fixed[i];
          if(placementFloor(target.id)!==d.floor)throw Error("Piano diverso.");
          const token=buildSpiritPreview({spellId:d.spellId,boardToken:{label,spaceCells:cells,spirit:art}},target.position,requestId,key,i);
          if(!d.public || target.visible===false || d.choices.visibility==="gm")token.visible=false;
          return token;
        });
        if(!current())return;
        const [,stop]=await obr.interaction.startItemInteraction(previews);
        if(!current()){stop();return;}
        d.fixedStops=[stop];
        d.positions=previews.map((t,i)=>({position:t.position,reviewKey:key+"."+i}));
        d.message="Anteprima sulla pedina. Applica per confermare.";
        return;
      }
      const result=await requestSpellAreaPlacement({requestId,ruleId:d.spellId+(d.choices.recall && d.spellId==="find-familiar"?":recall":"")+":pack",casterId:d.casterId,
        context:{pack:true,privatePack:d.choices.visibility==="gm",holdBoardPreview:true,spellId:d.spellId,phase:"cast",batch:{objects}}},
        {...transport,onProgress:p=>{if(current()){d.message=p.message;refresh();}}});
      if(!current()){await cancelSpellAreaPlacementRequest(requestId,transport);return;}
      if(result.status!=="confirmed" || result.preview?.positions?.length!==subset.length || checkFloor())
        throw Error("Posa interrotta. Riprova.");
      const next=result.preview.positions.map((p,i)=>({position:p.position,rangeOverride:p.rangeOverride===true,
        reviewKey:result.preview.reviewKey+"."+i,requestId,index:i}));
      if(index==null)d.positions=next;
      else {
        const old=d.positions[index];
        await obr.broadcast.sendMessage(SPELL_AREA_PLACEMENT_CHANNEL,
          {type:"release-member",requestId:old.requestId,index:old.index},{destination:"LOCAL"});
        d.positions[index]=next[0];
      }
      d.message="Posizione confermata. Applica per evocare.";
    }catch(error){
      d.requests.delete(requestId);
      await cancelSpellAreaPlacementRequest(requestId,transport).catch(()=>{});
      if(current())d.message=error.message;
    }finally{
      if(current()){d.pending=null;refresh();}
    }
  }

  async function render(state){
    if(state.committing)return;
    const spellId=state.contract?.spell?.id,casterId=state.session?.casterId;
    const slot=Number(state.session?.slotLevel || state.contract.spell.level);
    const scope=[casterId,spellId,slot].join(":");
    if(draft?.scope!==scope || !isCurrent(draft.operation)){
      reset();
      draft={scope,casterId,spellId,slot,loading:true,option:0,members:[],positions:[],requests:new Set(),
        choices:{},manual:!!packSpells[spellId].optional,control:"gm",initiative:"",operation:captureSceneOperation("summon-pack")};
    }
    const d=draft,n=++seq;
    const fresh=()=>n===seq && draft===d && !state.committing && isCurrent(d.operation);
    const grid=root.querySelector?.(".unified-context-grid");
    if(!grid)return;
    if(await obr.player.getRole()!=="GM"){if(fresh())d.manual=true;return;}
    if(!fresh())return;
    if(!packSpells[spellId].sign && !d.book && !d.error){
      try{d.book=spellId==="simulacrum"?(await import("./summonCopies.js")).copiesBook(await obr.scene.items.getItems()):
        spellId==="xanathar-servitore-minuscolo"?(await import("./summonUndead.js")).servantBook():
        await (await import("./summonBestiary.js")).loadSummonBook();}
      catch(error){d.error=error.message;}
    }
    if(!fresh())return;
    d.loading=false;
    const caster=state.casters?.find(t=>t.id===casterId);
    d.public=caster?.visible!==false;
    const owner=caster?.visible!==false && playerAssignmentOfItem(caster);
    const rule=packSpells[spellId];
    const choose=(id,label,options,value,fn)=>{
      const control=createSelect(doc,{id:"pack-"+id,options,value,disabled:!!d.pending});
      control.addEventListener("change",()=>{if(fresh()){fn(control.value);refresh();}});
      grid.append(createField(doc,{id:control.id,label,control}));
      return control;
    };
    const resetGroup=()=>{release();d.edit=0;d.members=[];d.message="";d.ref="";};
    const hint=text=>grid.append(createNode(doc,"small",{text}));
    if(rule.escape){
      const active=await obr.scene.items.getItems(i=>{
        const marker=i.metadata?.[ID+"/meta"]?.spellPack;
        return marker?.spellId===spellId && marker.casterId===casterId;
      });
      if(!fresh())return;
      for(const actor of active){
        const p=actor.metadata[ID+"/meta"].spellPack;
        if(p.detached)hint(actor.name+" · ostile per altri "+p.remaining+" round");
        else if(p.uncontrolled)hint(actor.name+" · fuori controllo");
        else if(!p.talisman && rule.escape!=="hour"){
          const button=createButton(doc,{className:"unified-secondary-button",
            label:actor.name+(rule.escape==="devil"?" · Ordine fallito":" · TS Carisma superato")});
          button.addEventListener("click",async()=>{
            if(!fresh())return;
            try{await (await import("./summonControl.js")).loseControl(obr,actor,fresh);refresh();}
            catch(error){d.message=error.message;refresh();}
          });
          grid.append(button);
        }
      }
    }
    if(rule.insect){
      const active=await obr.scene.items.getItems(t=>{
        const p=t.metadata?.[ID+"/meta"]?.spellPack;
        return p?.insect && p.casterId===casterId;
      });
      if(!fresh())return;
      for(const token of active){
        const b=createButton(doc,{className:"unified-secondary-button",label:token.name+" · Ripristina"});
        b.addEventListener("click",async()=>{
          if(!fresh() || b.disabled)return;
          b.disabled=true;
          const {runEffectsMutation,requireAppliedEffectsMutation}=await import("./effectsMutations.js");
          try{
            requireAppliedEffectsMutation(await runEffectsMutation([],{kind:"spell",label:"Insetto · ritorno",
              targetIds:[token.id],sideEffects:[{type:"pack:manage",spellId,casterId,targetId:token.id,
                expected:token.metadata[ID+"/meta"].spellPack.instanceId}]}));
          }catch(e){d.message=e.message;}
          refresh();
        });
        grid.append(b);
      }
    }
    if(spellId==="planar-ally"){
      const {renderAgreements}=await import("./summonAgreements.js");
      await renderAgreements({d,doc,obr,grid,hint,refresh,fresh});
      if(!fresh())return;
    }
    if(spellId==="simulacrum")hint("Scegli una bestia o un umanoide rimasto a contatto per il lancio. La copia nasce senza equipaggiamento e sostituisce la precedente.");
    choose("mode",rule.sign?"Segnalino":"Evocazione",[{value:"create",label:rule.sign?"Crea segnalino":rule.insect?"Trasforma selezione":spellId==="simulacrum"?"Duplica dalla scena":
      spellId==="xanathar-servitore-minuscolo"?"Anima oggetto":"Crea dal MM 2014"},
      ...(spellId==="planar-ally"?[{value:"link",label:"Collega dalla scena"}]:[]),
      ...(rule.renew?[{value:"renew",label:"Rinnova controllo · 24 ore"}]:[]),{value:"manual",label:"Gestisci al tavolo"}],
      d.manual?"manual":d.linking?"link":d.choices.renew?"renew":"create",v=>{
        resetGroup();d.manual=v==="manual";d.choices.renew=v==="renew";d.linking=v==="link";delete d.choices.link;
      });
    if(d.manual || d.linking)return;
    if(rule.sign){
      d.choices.visibility??=rule.secret || !d.public?"gm":"all";
      choose("visibility","Anteprima e segnalino",[{value:"gm",label:"Solo GM"},
        ...(d.public?[{value:"all",label:"Visibile al tavolo"}]:[])],d.public?d.choices.visibility:"gm",
        v=>{resetGroup();d.choices.visibility=v;});
      hint(rule.note);
      if(rule.fixed)d.fixed=[caster];
      const {signBook}=await import("./summonSigns.js");
      if(!fresh())return;
      d.book=signBook(spellId,caster,d.option);
    }
    if(rule.bond){
      const {renderBond}=await import("./summonBondPanel.js");
      if(!fresh() || !await renderBond({d,doc,obr,grid,choose,hint,resetGroup,refresh,fresh}))return;
    }
    if(!d.book && !d.choices.renew){hint(d.error);return;}
    if(spellId==="create-undead")hint("Solo di notte. Un cadavere umanoide Piccolo o Medio per ciascuna creatura.");
    if(spellId==="animate-dead")hint("Ossa per lo scheletro, cadavere per lo zombi. Verifica che i resti siano di umanoidi Piccoli o Medi.");
    if(spellId==="xanathar-servitore-minuscolo")hint("Posa su oggetti Minuscoli non magici, liberi e non trasportati. Applica all’oggetto gli eventuali danni in eccesso.");
    if(spellId==="xanathar-danza-macabra"){
      const mod=createNode(doc,"input",{id:"pack-mod",attributes:{type:"number",min:-15,max:15}});
      mod.value=String(d.choices.mod ?? "");
      mod.addEventListener("input",()=>{if(fresh())d.choices.mod=mod.value===""?null:Number(mod.value);});
      grid.append(createField(doc,{id:mod.id,label:"Modificatore da incantatore",control:mod}));
      hint("Un cadavere Piccolo o Medio per ciascuna pedina. A fine magia torna inanimato.");
    }
    if(spellId==="xanathar-evoca-demoni-minori")
      choose("roll","Risultato del d6",[{value:"",label:"Inserisci il tiro"},...[1,2,3,4,5,6].map(n=>({value:String(n),label:String(n)}))],
        String(d.choices.roll || ""),v=>{resetGroup();d.choices.roll=Number(v);});
    if(rule.escape==="devil")
      choose("talisman","Talismano del diavolo",[{value:"no",label:"Assente"},{value:"yes",label:"Presente · scegli il suo diavolo"}],
        d.choices.talisman?"yes":"no",v=>{resetGroup();d.choices.talisman=v==="yes";});
    if(spellId==="conjure-elemental"){
      choose("element","Origine · cubo di 3 m",["Air","Earth","Fire","Water"].map((value,i)=>({value,label:["Aria","Terra","Fuoco","Acqua"][i]})),
        d.choices.element || "Air",v=>{resetGroup();d.choices.element=v;});
      d.choices.element ||= "Air";
      hint("Scegli una creatura adatta e posala entro 3 m dal cubo. Verifica la sorgente sulla mappa.");
    }
    if(rule.escape==="hour")hint("Se perdi la concentrazione la creatura diventa ostile fino alla scadenza.");
    if(rule.type==="fiend")hint(rule.escape==="devil"?"Controllo del GM. Registra eventuali ordini falliti.":"Il GM gestisce il cerchio di sangue facoltativo e i bersagli.");
    if(spellId==="animate-dead")d.choices.thrall=thrallLevel(caster?.metadata?.[ID+"/meta"]?.initiativeCard)>0;
    const options=packOptions(spellId,slot,d.choices);
    if(!options.length){if(!rule.hostile)hint("Controlla lo slot.");return;}
    choose("option",rule.sign?"Aspetto":"Quantità e GS",options.map((o,i)=>({value:String(i),label:o.label ||
      o.count+" × GS ≤ "+({0.25:"¼",0.5:"½"}[o.cap] || o.cap)})),String(d.option),v=>{resetGroup();d.option=Number(v);});
    const option=options[d.option];
    if(rule.sign && !d.members.length)d.members=Array.from({length:option.count},()=>({id:uuid(),ref:"sign:"+spellId}));
    if(d.choices.renew){
      const {canRenew}=await import("./summonUndead.js");
      const valid=await obr.scene.items.getItems(t=>canRenew(t,casterId,spellId,option));
      if(!fresh())return;
      d.members=d.members.filter(m=>valid.some(t=>t.id===m.id));
      if(!valid.length)hint("Nessuna creatura idonea ancora sotto controllo.");
      for(const token of valid){
        const p=token.metadata[ID+"/meta"].spellPack;
        const selected=d.members.some(m=>m.id===token.id);
        const b=createButton(doc,{className:"unified-secondary-button",pressed:selected,
          label:(selected?"✓ ":"")+token.name+" · "+p.remaining+" round",disabled:!selected && d.members.length>=option.count});
        b.addEventListener("click",()=>{
          if(!fresh())return;
          if(selected)d.members=d.members.filter(m=>m.id!==token.id);
          else d.members.push({id:token.id,ref:p.ref});
          refresh();
        });
        grid.append(b);
      }
      return;
    }
    const rows=[...d.book.index.values()].filter(r=>fitsPack(r,option));
    if(owner && !rule.gm)choose("control","Controllo",[{value:"gm",label:"GM"},{value:owner.id,label:owner.name||"Giocatore"}],d.control,v=>d.control=v);
    const initiative=createNode(doc,"input",{id:"pack-initiative",attributes:{type:"number",min:-100,max:100,placeholder:"Da tirare"}});
    initiative.value=String(d.initiative);
    initiative.addEventListener("input",()=>{if(fresh())d.initiative=initiative.value===""?"":Number(initiative.value);});
    if(!rule.sign && !rule.follows && spellId!=="planar-ally")
      grid.append(createField(doc,{id:initiative.id,label:rule.group?"Iniziativa di gruppo":"Iniziativa",control:initiative}));
    const box=createNode(doc,"div",{className:"unified-field"});
    box.style?.setProperty("grid-column","1 / -1");
    const button=(id,label,fn,disabled=false)=>{
      const b=createButton(doc,{className:"unified-secondary-button",label,disabled});
      b.id="pack-"+id;
      b.addEventListener("click",()=>{if(fresh()&&!b.disabled){fn();refresh();}});
      box.append(b);
    };
    const saved=readPrefs(),stars=new Set(saved.stars || []);
    const save=()=>{try{localStorage.setItem(prefs,JSON.stringify(saved));}catch{d.message="Salvataggio locale non disponibile.";}};
    const key=scope.slice(casterId.length+1)+":"+d.option;
    const add=ref=>d.members.push({ref,id:uuid()});
    const remaining=option.count-d.members.length;
    if(rule.insect && !d.pending && !d.positions.length){
      hint("Seleziona in mappa gli insetti della specie scelta. Confermi specie e disponibilità mostrando l’anteprima.");
      const select=createButton(doc,{className:"unified-secondary-button",label:"Usa selezione"});
      select.id="pack-insects";
      select.addEventListener("click",async()=>{
        if(!fresh())return;
        try{
          const {insectSources}=await import("./summonInsects.js");
          const targets=insectSources(await obr.scene.items.getItems(),casterId,await obr.player.getSelection(),option.count);
          if(!fresh())return;
          d.fixed=targets;
          d.members=targets.map(t=>({id:t.id,ref:option.names[0]+"|MM"}));
          d.message="Controlla la selezione e mostra l’anteprima.";
        }catch(e){d.message=e.message;}
        refresh();
      });
      box.append(select);
    }else if(!rule.sign && !d.pending && !d.positions.length && !d.choices.recall && !(rule.bond==="steed" && d.choices.expected)){
      rows.sort((a,b)=>Number(stars.has(b.ref))-Number(stars.has(a.ref)) || b.cr-a.cr || a.name.localeCompare(b.name));
      if(d.choices.element)rows.sort((a,b)=>Number(b.name===d.choices.element+" Elemental")-Number(a.name===d.choices.element+" Elemental"));
      const search=createNode(doc,"input",{id:"pack-search",attributes:{type:"search",placeholder:"Cerca nel MM 2014"}});
      const filter=()=>rows.filter(r=>r.name.toLowerCase().includes(search.value?.trim().toLowerCase() || ""));
      const selection=choose("ref","Creatura",rows.map(r=>({value:r.ref,label:(stars.has(r.ref)?"★ ":"")+r.name+(r.rating?" · GS "+r.rating:"")})),
        d.ref || "",v=>d.ref=v);
      if(!rows.some(r=>r.ref===d.ref))d.ref=rows[0]?.ref || "";
      selection.value=d.ref;
      const image=createNode(doc,"img",{attributes:{width:54,height:54,alt:"Ritratto",referrerpolicy:"no-referrer"}});
      const update=()=>{
        const row=d.book.index.get(d.ref);
        image.hidden=!row;
        if(row)image.src=row.image || packFallback(row.type);
      };
      image.onerror=()=>{image.onerror=null;image.src=packFallback(d.book.index.get(d.ref)?.type);};
      update();
      search.addEventListener("input",()=>{
        const matches=filter();
        for(const o of selection.options)o.hidden=!matches.some(m=>m.ref===o.value);
        d.ref=selection.value=matches[0]?.ref || "";
        update();
      });
      box.append(search,image);
      button("favorite",stars.has(d.ref)?"★ Preferito":"☆ Preferiti",()=>{
        if(!d.ref)return;
        if(stars.has(d.ref))stars.delete(d.ref);else stars.add(d.ref);
        saved.stars=[...stars];save();
      });
      if(remaining>1)button("add","Aggiungi uno",()=>{if(d.ref)add(d.ref);});
      if(remaining)button("fill","Aggiungi ×"+remaining,()=>{if(d.ref)for(let i=0;i<remaining;i++)add(d.ref);});
      if(d.members.length)button("remove","Togli ultimo",()=>d.members.pop());
      if(!remaining)button("save","Salva composizione",()=>{saved[key]=d.members.map(m=>m.ref);save();d.message="Composizione salvata per questa opzione.";});
      if(saved[key]?.length===option.count && saved[key].every(ref=>fitsPack(d.book.index.get(ref),option)))
        button("load","Riprendi composizione",()=>{resetGroup();saved[key].forEach(add);});
    }
    box.append(createNode(doc,"div",{text:d.members.length+"/"+option.count+" · "+d.members.map((m,i)=>(i+1)+" "+(d.book.index.get(m.ref)?.name || m.ref)).join(", ")}));
    if(d.pending){
      button("confirm","Conferma posizione",()=>void confirmSpellAreaPlacementRequest(d.pending,transport));
      button("cancel","Annulla posizione",()=>{release();d.message="";});
    }else if(d.positions.length){
      choose("member","Pedina da spostare",d.members.map((m,i)=>({value:String(i),label:(i+1)+" "+d.book.index.get(m.ref).name})),
        String(d.edit || 0),v=>d.edit=Number(v));
      if(!d.fixed)button("move","Riposiziona pedina",()=>void place(d,d.edit || 0));
      button("reset","Modifica gruppo",()=>{if(rule.insect)resetGroup();else release();d.edit=0;d.message="";});
    }else button("place",d.fixed?"Mostra anteprima":"Posiziona sulla mappa",()=>void place(d),!d.members.length || (!rule.partial && remaining!==0));
    box.append(createNode(doc,"div",{text:d.message || "Scegli le creature, poi clicca una casella libera per ciascuna."}));
    grid.append(box);
  }
  return {render,reset,release,checkFloor,problem,withSummon};
}
