import {bondState} from "./summonBonds.js";
import {createButton} from "./spellUnifiedPanelDom.js";
import {createSpellAreaPlacementRequestId as uuid} from "./spellAreaPlacementClient.js";
import {packCast} from "./summonPackCore.js";

export async function renderBond({d,doc,obr,grid,choose,hint,resetGroup,refresh,fresh}){
  const {casterId,spellId}=d;
  const items=await obr.scene.items.getItems();
  const caster=items.find(t=>t.id===casterId);
  if(!fresh() || !caster)return false;
  const {family,saved,chain,live,conflict}=bondState(caster,spellId,items);
  const expected=saved?.instanceId || "";
  if(d.choices.expected!==undefined && d.choices.expected!==expected){
    resetGroup();d.choices={};
  }
  Object.assign(d.choices,{chain,expected});
  d.fixed=live && family==="familiar"?[live]:null;
  d.blocked="";
  if(conflict){
    d.blocked="Controlla il legame precedente e le eventuali copie della creatura nella scena.";
    hint(d.blocked);return false;
  }
  const action=(id,label,fn)=>{
    const b=createButton(doc,{label,className:"unified-secondary-button",disabled:!!(d.pending || d.acting)});
    b.id="pack-"+id;
    b.addEventListener("click",async()=>{
      if(!fresh() || d.acting || d.pending)return;
      d.acting=true;
      try{await fn();}catch(e){d.message=e.message;}
      finally{d.acting=false;refresh();}
    });
    grid.append(b);
  };
  async function manage(kind,label){
    const {requireAppliedEffectsMutation,runEffectsMutation}=await import("./effectsMutations.js");
    if(!fresh())return;
    const desc={type:"pack:manage",spellId,casterId,instanceId:uuid(),expected,action:kind};
    if(kind==="return"){
      const ctx=packCast({},d).castContext;
      desc.placement=ctx.packPlacement;
      desc.record={pack:ctx.pack,slotLevel:d.slot};
    }
    requireAppliedEffectsMutation(await runEffectsMutation([],{kind:"spell",targetIds:[casterId],label,sideEffects:[desc]}));
    resetGroup();d.choices={};d.message=label+" · nessuno slot speso.";
  }
  if(saved){
    const status=live?"in scena":saved.status==="away"?"congedato":saved.status==="fallen"?"a 0 PF":"fuori scena";
    hint(saved.name+" · "+status+" · "+saved.hp+"/"+saved.hpMax+" PF");
    if(!d.positions.length){
      if(live)action("dismiss","Congeda temporaneamente",()=>manage("dismiss","Congedo temporaneo"));
      action("release",d.confirmRelease?"Conferma scioglimento":"Sciogli legame",()=>{
        if(!d.confirmRelease){d.confirmRelease=true;return;}
        d.confirmRelease=false;return manage("release","Legame sciolto");
      });
    }
    if(family==="steed"){
      if(saved.spellId!==spellId){
        d.blocked="Un solo legame fra le due magie. Richiama con la magia originale o sciogli il legame.";
        hint(d.blocked);return false;
      }
      hint("Un nuovo lancio richiama la stessa cavalcatura a PF pieni.");
      if(!d.members.length)d.members=[{ref:saved.ref,id:uuid()}];
    }
    if(!live && (saved.status==="present" || (saved.status==="away" && family==="familiar"))){
      d.choices.recall??=true;
      choose("return-mode","Azione",[{value:"return",label:"Richiama senza slot"},{value:"cast",label:"Nuovo lancio"}],
        d.choices.recall?"return":"cast",v=>{resetGroup();d.choices.recall=v==="return";});
      if(d.choices.recall){
        if(!d.members.length)d.members=[{ref:saved.ref,id:uuid()}];
        if(d.positions.length)action("return","Richiama senza slot",()=>manage("return","Richiamo di "+saved.name));
        hint("Conferma la posa e usa Richiama senza slot.");
      }
    }
  }else{
    d.choices.nature??="celestial";
    choose("nature","Natura",[{value:"celestial",label:"Celestiale"},{value:"fey",label:"Folletto"},
      {value:"fiend",label:"Immondo"}],d.choices.nature,v=>d.choices.nature=v);
  }
  if(family==="familiar")hint(live?"Nuovo lancio · cambia forma sul posto.":chain?
    "Patto della Catena · può attaccare alle condizioni del Patto.":"Iniziativa autonoma. Non può attaccare. Lascia gli oggetti al congedo.");
  return true;
}
