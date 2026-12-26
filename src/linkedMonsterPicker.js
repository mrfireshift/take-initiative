import OBR from "@owlbear-rodeo/sdk";
import {catalogueToken} from "#platform";
import {ACTOR_META_KEY as K} from "./actorIdentityCore.js";
import {createMonsterModelStore} from "./monsterModelStore.js";
import {libraryAuthority} from "./modelAuthority.js";
import {createSheetSearch} from "./sheetSearch.js";
import {createFiveToolsArchiveStore} from "./fiveToolsArchiveStore.js";
import {createLocalOptionsStore} from "./options/localOptionsStore.js";
import {planModelRefresh} from "./linkedMonsterSync.js";
import {publishRefresh} from "./linkedMonsterRuntime.js";
import {saveEditorDraft} from "./linkedSheetEditor.js";
import {getEffectsMutationSceneContext} from "./effectsMutations.js";

const fingerprint=item=>JSON.stringify([item.id,item.name,item.metadata?.[K]?.actorProfileId,item.metadata?.[K]?.linkedMonster,
  item.metadata?.[K]?.initiativeCard,item.metadata?.[K]?.attitude]);

export async function openAssignment({search,list,close}) {
  const store=createMonsterModelStore(), api=libraryAuthority(store);
  const books=createFiveToolsArchiveStore(), options=createLocalOptionsStore();
  const index=createSheetSearch({loadModels:()=>store.listPersisted(),loadBooks:()=>books.allData(),
    allow2024:()=>options.readPersisted()?.tools?.fiveTools2024===true,resolveModel:api.resolveModel});
  const context=await getEffectsMutationSceneContext();
  const ids=[...new Set(await OBR.player.getSelection())];
  const initial=await OBR.scene.items.getItems(ids);
  const fingerprints=new Map(initial.map(item=>[item.id,fingerprint(item)]));
  const targets=ids.map(id=>({id}));
  const button=(label,action)=>{
    const node=document.createElement("button");
    node.type="button";node.textContent=label;
    node.addEventListener("click",action);
    return node;
  };
  const message=text=>{const p=document.createElement("p");p.className="message";p.textContent=text;return p;};
  let serial=0,busy=false;
  async function choose(hit) {
    if (busy) return;
    busy=true;search.disabled=true;
    try {
      const row=await index.resolveHit(hit);
      if (!row) throw Error("Risultato scaduto.");
      const plan=planModelRefresh(row,targets,initial,{assign:true});
      if (!ids.length || plan.excluded.length || plan.conflicts.length)
        throw Error("Seleziona solo mostri o pedine libere. PG, PNG ricorrenti e cloni sono protetti.");
      const names=initial.map(i=>i.name||i.id).join(", ");
      const replacing=initial.some(i=>i.metadata?.[K]?.initiativeCard);
      const keep=document.createElement("input");
      keep.type="checkbox";
      const choice=document.createElement("label");
      choice.append(keep," Salva anche come asset");
      list.replaceChildren(message(names),choice,message(row.name+" · CA "+(row.card.armorClass??"—")+" · PF base "+(row.card.monster?.hitPoints?.value??"—")),
        button((hit.source==="book"?"Salva nei Dati e ":"")+(replacing?"Sostituisci statblock":"Associa statblock"),()=>void apply(hit,row,keep.checked)),
        button("Indietro",()=>{search.disabled=false;void load();}));
    } catch (error) {search.disabled=false;list.replaceChildren(message(error.message));}
    finally {busy=false;}
  }
  async function apply(hit,row,keep) {
    if (busy) return;
    busy=true;
    try {
      if (await OBR.player.getRole()!=="GM") throw Error("Riservato al GM.");
      const items=await OBR.scene.items.getItems();
      if (items.filter(item=>fingerprints.get(item.id)===fingerprint(item)).length!==ids.length)
        throw Error("Destinatari cambiati. Riapri la selezione.");
      let model=row;
      if (hit.source==="book") {
        const saved=await saveEditorDraft(store,{mode:"book",name:row.name,card:row.card,text:row.text,portrait:row.portrait});
        if (saved.status!=="saved") throw Error("Controlla se è già presente nei Dati.");
        model=await api.resolveModel(saved.current.id);
      } else model=await index.resolveHit(hit);
      if (!model) throw Error("Modello cambiato. Ripeti la ricerca.");
      const plan=planModelRefresh(model,targets,items,{assign:true});
      await publishRefresh(plan,context,true);
      if (keep) {
        try {
          const outcome=await catalogueToken(ids[0],model.name);
          if (outcome) void OBR.notification.show(outcome,"SUCCESS");
        } catch(error) {
          void OBR.notification.show("Statblock assegnato. Asset non creato. "+error.message,"WARNING");
        }
      }
      close();
    } catch(error) {
      list.replaceChildren(message(error.message));
      search.disabled=false;
      index.invalidate();
    } finally {busy=false;}
  }
  async function load(cursor=null) {
    const current=++serial;
    try {
      const page=await index.searchSheets(search.value,cursor);
      if (current!==serial) return;
      if (!cursor) list.replaceChildren();
      for (const hit of page.rows) list.append(button([hit.name,hit.book,hit.label].filter(Boolean).join(" · "),()=>void choose(hit)));
      if (page.next) list.append(button("Altri risultati",e=>{e.currentTarget.remove();void load(page.next);}));
      if (!page.total) list.append(message("Nessun mostro trovato."));
    } catch {if(current===serial) list.replaceChildren(message("Ricerca non disponibile."));}
  }
  search.setAttribute("aria-label","Cerca nei Dati e nei bestiari");
  search.oninput=()=>void load();
  search.onkeydown=event=>{
    if(event.key==="Escape") close();
    if(event.key==="Enter" && !event.repeat) list.querySelector("button")?.click();
  };
  await load();
  search.focus();
}
