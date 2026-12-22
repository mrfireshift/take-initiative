import { AIR_FIST, WHIP } from "./monkOptions.js";
import { monkSummary } from "./monkCore.js";
import { choiceForm, invalid, oneTarget, selectChoice, totalField } from "./pcAttackChoiceFields.js";

function discipline(id,monk,values) {
  const water=id===WHIP;
  const ki=Number(values.ki);
  const dice=ki>=2 && ki<=monk?.current ? ki+1 : 3;
  const costs=Array.from({length:Math.max(0,(monk?.current || 0)-1)},(_,i)=>[i+2,(i+2)+" ki · "+(i+3)+"d10"]);
  const fields=[
    selectChoice("ki","Punti ki",costs),
    totalField("roll",ki?"Totale "+dice+"d10":"Totale danni",dice,dice*10),
    {...selectChoice("outcome",water?"TS Destrezza":"TS Forza",[["failed","Fallito"],["passed","Superato"]]),reset:["meters","prone"]}
  ];
  if(values.outcome==="failed"){
    const distance=Array.from({length:water?6:5},(_,i)=>[i*1.5,i?(i*1.5).toLocaleString("it-IT")+" m":"Nessuno o a mano"]);
    fields.push({...selectChoice("meters",water?"Avvicina":"Spingi",distance),reset:water?["prone"]:[]});
    if(!water || !Number(values.meters)) fields.push({id:"prone",label:"Prono",type:"checkbox"});
  }
  return choiceForm("Risolvi",fields,
    "CD "+(monk?.dc ?? "?")+" · entro 9 m"+(water?", bersaglio visibile":"")+". Successo dimezza. Verifica che il percorso sia libero.",
    (v,actor,ids)=>{
      if(ids.length!==1) return invalid(oneTarget);
      const meters=Number(v.meters || 0),prone=v.prone===true;
      if((v.outcome==="passed" && (prone || meters)) || (prone && water && meters))
        return invalid("Conseguenze incompatibili con il TS o la disciplina.");
      return {fn:"applyMonkDiscipline",params:{sourceId:actor,featureId:id,targetId:ids[0],
        ki:Number(v.ki),roll:Number(v.roll),outcome:v.outcome,meters,prone}};
    },{selectionTargets:true,targetLabel:"Un bersaglio",disabledReason:!monk?.dc?"Completa livello e Saggezza.":monk.current<2?"Servono almeno 2 ki.":""});
}

export function monkChoices(id,state,{card,resources,values={}}) {
  if(id===WHIP || id===AIR_FIST) return discipline(id,monkSummary(card,{resources}),values);
  return null;
}
