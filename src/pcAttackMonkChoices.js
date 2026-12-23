import { AIR_FIST, WHIP, ARMS, VISAGE, AWAKENED, HEALING, ULTIMATE, STILLNESS, TOUCH } from "./monkOptions.js";
import { monkSummary } from "./monkCore.js";
import { stillnessChoices } from "./monkDefenseCore.js";
import { mercyChoices } from "./monkMercy.js";
import { monkAttackPlan, monkBonusPlan } from "./monkTurn.js";
import { choiceForm, endForm, invalid, oneTarget, selectChoice, totalField } from "./pcAttackChoiceFields.js";

function discipline(id,monk,values) {
  const water=id===WHIP;
  const ki=Number(values.ki);
  const dice=ki>=2 && ki<=monk?.current ? ki+1 : 3;
  const costs=Array.from({length:Math.max(0,(monk?.current || 0)-1)},(_,i)=>[i+2,(i+2)+" ki · "+(i+3)+"d10"]);
  const fields=[
    {...selectChoice("ki","Punti ki",costs),reset:["roll"]},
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
    },{selectionTargets:true,resetOnTarget:["outcome","prone","meters"],targetLabel:"Un bersaglio",disabledReason:!monk?.dc?"Completa livello e Saggezza.":monk.current<2?"Servono almeno 2 ki.":""});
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
  if(id===TOUCH) return {kind:"reference",fields:[],note:"In Mano Guaritrice scegli una condizione da rimuovere. In Mano del Dolore, dopo un colpo senz’armi, scegli Anche Avvelenato."};
  if(id===STILLNESS) {
    const choices=context.item?stillnessChoices(context.item):[];
    const effects=choices.map((c,i)=>[c.id,[c.condition || c.name,i+1,c.spellName,c.sourceName,c.effectDetail].filter(Boolean).join(" · ")]);
    return choiceForm("Termina effetto",[selectChoice("instanceId","Fascino o paura",effects)],"Un’azione per terminare un solo effetto.",
      ({instanceId},actor)=>({fn:"resolveMonkPrivilege",args:[actor,id,instanceId]}),
      {disabledReason:choices.length?"":"Nessun effetto di paura o fascino da terminare."});
  }
  if(id===HEALING || id===ULTIMATE) return mercy(id,state,context,monkSummary(card,{resources}));
  if(id===ARMS || id===AWAKENED) return astral(id,state,context,monkSummary(card,{resources}));
  if(id===WHIP || id===AIR_FIST) return discipline(id,monkSummary(card,{resources}),values);
  return null;
}

function mercy(id,state,{item,creatures=[],selectedItems=[],values={},turnState},monk) {
  const revive=id===ULTIMATE;
  const picked=selectedItems[0];
  const target=picked ? creatures.find(c=>c.id===picked.id) || picked : revive ? null : item;
  const die=revive?"4d10":monk?.die || "1d4";
  const [min,sides]=die.split("d").map(Number);
  const fields=[totalField("roll",die+" senza Saggezza",min,min*sides)];
  const flurry=!revive && values.healing==="flurry";
  const plan=flurry && item && turnState?.order?.length ? monkAttackPlan(item,turnState,{monkWeapon:"unarmed"},"flurry") : null;
  const cost=revive?5:plan?.next && !plan.spend?0:1;
  let disabledReason=flurry ? plan?.reason || (!plan?.next?"Serve una Raffica nel turno del Monaco.":"") : "";
  if(!disabledReason && (!monk || monk.current<cost)) disabledReason="Ki insufficienti.";
  if(revive) {
    fields.push({id:"withinDay",type:"checkbox",required:true,label:"Morte avvenuta entro le ultime 24 ore"});
    if(state.resources?.[id]?.some(p=>p.poolId===id+"-usi" && !p.current)) disabledReason="Rianimazione già usata.";
  } else {
    fields.unshift(selectChoice("healing","Come curare",[["action","Azione · 1 ki"],["flurry","Sostituisci un colpo di Raffica"]]));
    const removable=target && state.enabledIds?.includes(TOUCH) ? mercyChoices(target) : [];
    if(removable.length || values.removeId) fields.push(selectChoice("removeId","Tocco del Medico",
      [["none","Solo cura"],...removable.map(c=>[c.id,"Rimuovi "+[c.condition,c.sourceName,c.effectDetail].filter(Boolean).join(" · ")])]));
  }
  return choiceForm(revive?"Riporta in vita":"Cura",fields,
    (revive?"Seleziona il defunto a contatto.":"Seleziona una creatura a contatto, oppure nessuna per curarti.")+
      " "+cost+" ki · Saggezza viene aggiunta al tiro.",
    (v,actor,ids)=>{
      if(ids.length>1 || (revive && (!ids.length || ids[0]===actor))) return invalid(oneTarget);
      const targetId=ids[0] || actor;
      if(target && targetId!==target.id) return invalid("Bersaglio cambiato. Controlla la cura.");
      const removeId=!revive && v.removeId && v.removeId!=="none"?v.removeId:"";
      if(removeId && !fields.some(f=>f.id==="removeId")) return invalid("Condizione non più presente.");
      return {fn:"useMercy",params:{sourceId:actor,featureId:id,targetId,requireTouch:true,roll:Number(v.roll),
        flurry:v.healing==="flurry",expectedKi:cost,withinDay:revive && v.withinDay===true,removeId}};
    },{selectionTargets:true,includeSource:true,resetOnTarget:["withinDay","removeId"],selfFallback:!revive,targetLabel:"A contatto",disabledReason});
}
