import { AIR_FIST, WHIP, ARMS, VISAGE, AWAKENED } from "./monkOptions.js";
import { monkSummary } from "./monkCore.js";
import { monkBonusPlan } from "./monkTurn.js";
import { choiceForm, endForm, invalid, oneTarget, selectChoice, totalField } from "./pcAttackChoiceFields.js";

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

function astral(id,state,context,monk) {
  const {item,turnState,values={}}=context;
  const instance=state.active?.[id]?.[0];
  if(instance) return endForm(instance);
  if(id===ARMS && state.active?.[AWAKENED]?.length)
    return {kind:"reference",fields:[],note:"Braccia già evocate con il Sé Astrale Risvegliato."};
  const aspects=id===AWAKENED?[["awake","Risveglio · 5 ki"]]:[["arms","Braccia · 1 ki"]];
  if(id===ARMS && state.enabledIds?.includes(VISAGE) && !state.active?.[VISAGE]?.length)
    aspects.push(["both","Braccia e Volto · 2 ki"]);
  const die=monk?.die?.slice(1) || "";
  const rolls=[["none","Nessun danno"],...Array.from({length:2*Number(die.slice(1))-1},(_,i)=>[i+2,"2"+die+" = "+(i+2)])];
  const burst=!!values.burstRoll && values.burstRoll!=="none";
  const cost=id===AWAKENED?5:values.aspect==="both"?2:1;
  const bonus=item && turnState?.order?.length ? monkBonusPlan(item,turnState,id)?.reason : "";
  return choiceForm("Evoca",[selectChoice("aspect","Forma e costo",aspects),selectChoice("burstRoll","Danni da forza",rolls)],
    "Azione bonus · 10 minuti. TS Destrezza CD "+(monk?.dc ?? "?")+". Seleziona solo i fallimenti visibili entro 3 m.",
    ({aspect,burstRoll},actor,ids)=>{
      if(burstRoll!=="none" && !ids.length) return invalid("Seleziona chi ha fallito il TS.");
      return {fn:"activateClassFeature",params:{sourceId:actor,featureId:id,withVisage:aspect==="both",requireInactive:true,
        burst:burstRoll==="none"?null:{failedIds:ids,roll:Number(burstRoll)}}};
    },{selectionTargets:burst,targetLabel:burst?"Fallimenti selezionati":"Su di sé",
      disabledReason:bonus || (!monk || monk.current<cost?"Ki insufficienti.":burst && !monk.dc?"Completa Saggezza.":"")});
}

export function monkChoices(id,state,context) {
  const {card,resources,values={}}=context;
  if(id===ARMS || id===AWAKENED) return astral(id,state,context,monkSummary(card,{resources}));
  if(id===WHIP || id===AIR_FIST) return discipline(id,monkSummary(card,{resources}),values);
  return null;
}
