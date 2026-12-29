import { createField,createSelect } from "./spellUnifiedPanelDom.js";
import { thornEligible,thornOptions,thornOrigin } from "./catalogueThornFacts.js";
import { whip } from "./catalogueThorn.js";

function selection({contract,session}) {
  const spellId=contract?.spell?.id,casterId=session?.casterId,ids=session?.targetIds;
  if(!contract?.execution?.recordOnly || (session?.phase && session.phase!=="cast")
    || !thornEligible(spellId,casterId,ids))return;
  return {spellId,casterId,ids:[...ids]};
}

export function thornPanel(doc,root,vtt=false) {
  let selected="";
  const picks=new Map(),origins=new Map();
  function reset(){selected="";picks.clear();origins.clear()}
  function render(state) {
    const plan=selection(state),key=JSON.stringify(plan);
    if(selected!==key)reset();
    if(!plan)return;
    selected=key;
    const controls=[];
    for(const [i,id] of plan.ids.entries()){
      if(["hit","critical","miss","passed","failed","immune"].includes(state.session.outcomes?.[id])){
        picks.delete(i);origins.delete(id);continue;
      }
      const candidate=state.targetCandidates?.find(c=>c.key===id);
      const name=candidate?.label||"Bersaglio "+(i+1);
      const canPull=plan.spellId!==whip || candidate?.turbineSize==="large-or-smaller";
      const move=vtt && canPull && !!thornOrigin(state.casters,id)&&!!thornOrigin(state.casters,plan.casterId);
      const options=thornOptions(plan.spellId,move).map(([value,label])=>({value,label}));
      if(!options.some(o=>o.value===picks.get(i)))picks.delete(i);
      const code="thorn-result-"+i;
      const control=createSelect(doc,{id:code,disabled:!!state.committing,value:picks.get(i)||"",
        attributes:{"data-thorn-result":id},options:[{value:"",label:"Nessun esito indicato"},...options]});
      control.addEventListener("change",()=>{
        if(state.committing || key!==selected || key!==JSON.stringify(selection(state)))return;
        if(options.some(o=>o.value===control.value))picks.set(i,control.value);
        else picks.delete(i);
        if(move && /^(?:pull|step)/.test(picks.get(i)||"")){
          origins.set(id,thornOrigin(state.casters,id));
          if(!origins.has(plan.casterId))origins.set(plan.casterId,thornOrigin(state.casters,plan.casterId));
        }else origins.delete(id);
        if(origins.size===1&&origins.has(plan.casterId))origins.clear();
      });
      controls.push(createField(doc,{id:code,control,label:name+" · "+(plan.spellId===whip?"Attacco":"TS Costituzione"),
        hint:!i?"Facoltativo. Indica l’esito già risolto al tavolo. Usa le frecce per il movimento. I PF restano invariati.":""}));
    }
    if(controls.length)root.querySelector(".unified-target-filters")?.after(...controls);
  }
  function consume(state) {
    const plan=selection(state);
    const result=plan&&selected===JSON.stringify(plan)&&picks.size
      ?{...plan,picks:Object.fromEntries(picks),origins:Object.fromEntries(origins)}:null;
    reset();
    return result;
  }
  return {render,reset,consume};
}
