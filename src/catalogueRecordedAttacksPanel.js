import { ID } from "./constants.js";
import { createField,createNode,createSelect } from "./spellUnifiedPanelDom.js";
import { attackPlan,shotOptions } from "./catalogueRecordedAttacks.js";

function selection(state) {
  const {session,contract}=state;
  if (!contract?.execution?.recordOnly || (session?.phase && session.phase!=="cast")) return;
  return attackPlan({spellId:contract?.spell?.id,casterId:session?.casterId,ids:session?.targetIds,
    card:state.casters?.find(t=>t.id===session?.casterId)?.metadata?.[ID+"/meta"]?.initiativeCard,
    slotLevel:session?.slotLevel});
}

export function recordedAttackPanel(doc,root) {
  let selected="";
  const picks=new Map();
  const reset=()=>{selected="";picks.clear()};
  let expanded=false;
  function render(state) {
    const plan=selection(state), key=JSON.stringify(plan);
    if (key!==selected) { reset(); expanded=false; }
    if (!plan) return;
    selected=key;
    const name=id=>state.model?.targets?.candidates?.find(t=>t.key===id)?.label || "Bersaglio "+(plan.ids.indexOf(id)+1);
    const blast=plan.spellId==="eldritch-blast";
    const block=createNode(doc,plan.n>1 ? "details" : "div");
    if (plan.n>1) {
      block.open=expanded;
      block.append(createNode(doc,"summary",{text:"Esiti dei "+plan.n+" attacchi"+(blast?"":" · solo VFX")}));
      block.addEventListener("toggle",()=>{if (selected===key && block.isConnected) expanded=block.open});
    }
    for(let i=0;i<plan.n;i++){
      const code="recorded-attack-"+i;
      const options=shotOptions(plan,i).map(o=>({value:o.value,label:name(o.targetId)+
        (o.jump?" · colpito e salto su "+name(o.jump):o.outcome==="hit"?" · colpito":" · mancato")}));
      const control=createSelect(doc,{id:code,disabled:!!state.committing,value:picks.get(i)||"",
        attributes:{"data-visual-attack":i},options:[{value:"",label:"Nessun esito indicato"},...options]});
      control.addEventListener("change",()=>{
        if (state.committing || key!==selected || key!==JSON.stringify(selection(state))) return;
        if (control.value) picks.set(i,control.value);
        else picks.delete(i);
      });
      const beam=plan.spellId==="eldritch-blast"||plan.spellId==="scorching-ray";
      block.append(createField(doc,{id:code,control,label:plan.n===1 ? (blast?"Raggio":"Attacco · solo VFX") : (beam?"Raggio ":"Attacco ")+(i+1),
        hint:!i && blast?"Con Deflagrazione Respingente puoi spingere con le frecce a ogni colpo. Termina per rinunciare.":!i?"Facoltativo. Indica solo gli esiti risolti al tavolo. Nessun cambio a PF o posizione.":""}));
    }
    root.querySelector(".unified-target-filters")?.after(block);
  }
  function consume(state) {
    const plan=selection(state);
    const choice=plan && selected===JSON.stringify(plan) && picks.size ? {...plan,picks:Object.fromEntries(picks)} : null;
    reset();
    return choice;
  }
  return {render,reset,consume};
}
