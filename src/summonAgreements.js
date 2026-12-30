import {ID} from "./constants.js";
import {createButton} from "./spellUnifiedPanelDom.js";
import {allyLink} from "./summonCopies.js";
export async function renderAgreements({d,doc,obr,grid,hint,refresh,fresh}){
  const {casterId,spellId}=d;
  const items=await obr.scene.items.getItems();
  if(!fresh())return;
  hint("Il GM decide chi arriva, il prezzo, la durata e l’eventuale ingresso in iniziativa.");
  const button=(label,fn)=>{
    const b=createButton(doc,{label,className:"unified-secondary-button"});
    b.addEventListener("click",async()=>{
      if(!fresh() || b.disabled)return;
      b.disabled=true;
      try{await fn();}catch(e){d.message=e.message;}
      if(fresh())refresh();
    });
    grid.append(b);
  };
  if(d.linking){
    button("Collega la creatura selezionata",async()=>{
      const ids=await obr.player.getSelection();
      const t=ids?.length===1 && items.find(i=>i.id===ids[0]);
      allyLink(t,casterId,"pending");
      d.choices.link=t.id;d.message=t.name+" · Applica per collegare.";
    });
  }
  for(const t of items){
    const m=t.metadata?.[ID+"/meta"];
    const p=m?.planarAgreement || (m?.spellPack?.spellId===spellId?m.spellPack:null);
    if(p?.casterId!==casterId)continue;
    button(t.name+(m.planarAgreement?" · Scollega":" · Ritorno al piano di origine"),async()=>{
      const {runEffectsMutation,requireAppliedEffectsMutation}=await import("./effectsMutations.js");
      if(!fresh())return;
      requireAppliedEffectsMutation(await runEffectsMutation([],{kind:"spell",label:"Fine accordo · "+t.name,
        targetIds:[t.id],sideEffects:[{type:"pack:manage",spellId,casterId,targetId:t.id,expected:p.instanceId}]}));
    });
  }
  if(d.message && (d.manual || d.linking))hint(d.message);
}
