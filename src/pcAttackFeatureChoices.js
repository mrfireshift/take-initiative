import { COLOSSUS, GIANT, STORM, runeActive } from "./runeKnight.js";
import { SHIELD } from "./monkOptions.js";
import { sunShieldOff } from "./monkDefenseCore.js";
import { monkBonusPlan } from "./monkTurn.js";
import { abilitySaveDC } from "./abilityModifiersCore.js";
import { initiativeTurnCreatureId } from "./reactionTrackerCore.js";
import { STONE } from "./runeKnight.js";
import { TWIST } from "./rangerHunterDefense.js";

// These IDs also exist in catalogs that predate the Paladin's dedicated controls.
const VINES="paladino-giuramento-degli-antichi-incanalare-divinita-collera-della-natura";
const ABJURE="paladino-giuramento-di-vendetta-incanalare-divinita-abiurare-nemico";

export function selectChoice(id,label,entries) {
  return {id,label,type:"select",required:true,options:[{value:"",label:"Scegli…"},
    ...entries.map(([value,text])=>({value:String(value),label:text}))]};
}

export function missingChoice(form,values={}) {
  return form.fields?.find(field=>{
    if(!field.required) return false;
    const value=values[field.id];
    if(field.type==="number") return value==null || value==="" || !Number.isInteger(Number(value))
      || Number(value)<field.min || Number(value)>field.max;
    if(field.type==="checkbox") return value!==true;
    return !field.options.some(o=>o.value && o.value===String(value ?? ""));
  });
}

export const invalid=error=>({error});
export const oneTarget="Seleziona una sola creatura sulla mappa.";
export function choiceForm(label,fields,note,request,options={}) {
  return {kind:"choice",label,fields,note,request,...options};
}

export function choiceRequest(form,values,sourceId,targetIds=[]) {
  if(form.disabledReason) return invalid(form.disabledReason);
  const field=missingChoice(form,values);
  if(field) return invalid("Completa il campo «"+field.label+"».");
  const ids=[...new Set((targetIds || []).filter(id=>id && (form.includeSource || id!==sourceId)))];
  return form.request(values,sourceId,ids);
}

const turning=new Map([
  ["chierico-incanalare-divinita-scacciare-non-morti","Escludi i non morti già distrutti. Verifica vista o udito."],
  ["paladino-giuramento-di-devozione-incanalare-divinita-scacciare-i-sacrileghi","Immondi e non morti che ti vedono o ti sentono."],
  ["paladino-giuramento-degli-antichi-incanalare-divinita-scacciare-gli-infedeli","Folletti e immondi che ti sentono. Rivela la vera forma se celata."],
  ["paladino-giuramento-delle-sentinelle-incanalare-divinita-abiurare-creature-extraplanari","Aberrazioni, celestiali, elementali, folletti e immondi che ti sentono."]
]);

const save=id=>selectChoice(id,"Esito del TS",[["failed","Fallito"],["passed","Superato"]]);
export const reactionBlock=reaction=>reaction?.inCombat && reaction.used ? "Reazione già usata in questo round." : "";
export const spentPool=(state,id)=>state.resources?.[id]?.some(p=>!p.unlimited && p.current===0) ? "Nessun uso rimasto." : "";
export const endForm=instance=>({kind:"end",label:"Termina",fields:[],instanceId:instance.instanceId});

export function featureChoices(feature,state,context) {
  const {sourceId,card,turnState,creatures=[],reaction,inspection}=context;
  const id=feature.id;
  const active=state.active?.[id]?.[0];
  const remaining=spentPool(state,id);
  const dc=ability=>abilitySaveDC(card,ability) ?? "da verificare";
  const activate=(actor,params)=>({fn:"activateClassFeature",params:{sourceId:actor,featureId:id,...params}});
  if(id===GIANT) {
    if(active) return endForm(active);
    const sizes=[["large","Grande"]];
    if(state.enabledIds?.includes(COLOSSUS)) sizes.push(["huge","Enorme"]);
    return choiceForm("Attiva",[selectChoice("choiceId","Taglia",sizes)],"La crescita dipende dallo spazio disponibile.",
      ({choiceId},actor)=>activate(actor,{choiceId}),{disabledReason:remaining});
  }
  if(id===STORM) {
    if(!active && !runeActive(context.meta,id))
      return choiceForm("Attiva la runa",[],"Azione bonus · poi puoi usare Presagio come reazione.",
        (_,actor)=>activate(actor,{}),{disabledReason:remaining});
    const options=[["vantaggio","Vantaggio"],["svantaggio","Svantaggio"]];
    if(active) options.push(["end","Termina la runa"]);
    const end=context.values?.omen==="end";
    const blocked=reactionBlock(reaction) || (reaction?.inCombat===false?"Presagio richiede un combattimento.":"");
    return choiceForm(end?"Termina":"Presagio",[selectChoice("omen","Runa attiva",options)],
      "Seleziona chi tira entro 18 m. Senza selezione agisci su di te.",
      ({omen},actor,ids)=>{
        if(omen==="end") return {fn:"deactivateClassFeature",args:[actor,active.instanceId]};
        if(blocked) return invalid(blocked);
        return ids.length>1 ? invalid(oneTarget) : {fn:"useStormOmen",args:[actor,ids[0] || actor,omen],done:"Presagio · "+omen+"."};
      },{includeSource:true,selectionTargets:!end,targetLabel:end?"Su di sé":"Chi tira",disabledReason:end?"":blocked});
  }
  if(id===SHIELD) {
    const off=sunShieldOff(context.item);
    const light=off?"Riaccendi":"Spegni";
    const options=[["light",light+" · azione bonus"]];
    if(!off) options.push(["react","Reagisci a un colpo in mischia"]);
    const react=context.values?.shield==="react";
    const blocked=reactionBlock(reaction) || (reaction?.inCombat===false?"Reazione disponibile solo in combattimento.":"");
    const bonus=context.item && turnState?.order?.length ? monkBonusPlan(context.item,turnState,id)?.reason : "";
    return choiceForm(react?"Usa reazione":light,[selectChoice("shield","Scudo Solare",options)],
      "Luce intensa 9 m e fioca per altri 9 m. Per la reazione seleziona chi ti ha colpito in mischia.",
      ({shield},actor,ids)=>{
        if(shield==="light") return {fn:"toggleSunShield",args:[actor],done:off?"Scudo Solare acceso.":"Scudo Solare spento."};
        if(blocked) return invalid(blocked);
        return ids.length!==1 ? invalid(oneTarget) : {fn:"sunShieldReaction",args:[actor,ids[0]]};
      },{selectionTargets:react,targetLabel:react?"Attaccante":"Su di sé",disabledReason:react?blocked:bonus || ""});
  }
  if(turning.has(id)) {
    const adapter=feature.runtimeSupport?.adapter;
    if(!["turn-creatures","turn-undead"].includes(adapter))
      return {kind:"reference",fields:[],note:"Questa versione del giuramento non gestisce ancora i TS di gruppo."};
    const none=context.values?.mode==="no-targets";
    return choiceForm(none?"Spendi un uso":"Marca fallimenti",
      [selectChoice("mode","Esito dei TS",[["failed-targets","Applica ai fallimenti selezionati"],["no-targets","Nessun fallimento"]])],
      "TS Saggezza entro 9 m. "+turning.get(id)+" Un uso per l’intero gruppo.",
      ({mode},actor,targetIds)=>{
        if(mode==="no-targets") return {...activate(actor,{mode}),done:"Un uso consumato, nessun fallimento."};
        if(!targetIds.length) return invalid("Seleziona i fallimenti o conferma «Nessun fallimento».");
        return activate(actor,{mode,targetIds});
      },{selectionTargets:!none,targetLabel:none?"Nessun bersaglio":"Fallimenti selezionati",disabledReason:remaining});
  }
  if([STONE,VINES,TWIST,ABJURE].includes(id) && active) return endForm(active);
  if(id===STONE) {
    const target=initiativeTurnCreatureId(turnState);
    const name=creatures.find(c=>c.id===target)?.name || target;
    return choiceForm("Usa reazione",[save("runeSave")],
      "A fine turno della creatura attiva"+(name?" ("+name+")":"")+". Conferma visibilità e TS Saggezza CD "+dc("con")+".",
      ({runeSave},actor)=>activate(actor,{runeSave,targetIds:[target]}),
      {disabledReason:remaining || reactionBlock(reaction) || (!target || target===sourceId ? "Serve il turno di un’altra creatura." : "")});
  }
  if(id===VINES) return choiceForm("Conferma TS",[save("vineSave")],
    "Creatura visibile entro 3 m. TS Forza o Destrezza CD "+dc("cha")+". Ripete a fine turno.",
    ({vineSave},actor,targetIds)=>targetIds.length!==1 ? invalid(oneTarget)
      : {...activate(actor,{vineSave,targetIds}),needsVines:true},
    {selectionTargets:true,disabledReason:remaining});
  if(id===TWIST) {
    const subjects=[[sourceId,"Sé"],...creatures.filter(c=>c.id!==sourceId).map(c=>[c.id,c.name || c.id])];
    return choiceForm("Usa reazione",[selectChoice("passedById","Chi ha superato il primo TS",subjects),
      selectChoice("choiceId","Condizione",[["affascinato","Affascinato"],["spaventato","Spaventato"]]),save("twistSave")],
      "Seleziona un’altra creatura per il secondo TS Saggezza CD "+dc("wis")+". Entrambe visibili entro 36 m.",
      ({passedById,choiceId,twistSave},actor,targetIds)=>targetIds.length!==1 ? invalid(oneTarget)
        : targetIds.includes(passedById) ? invalid("Il secondo bersaglio deve essere diverso dal primo.")
        : activate(actor,{passedById,choiceId,twistSave,targetIds}),
      {selectionTargets:true,disabledReason:reactionBlock(reaction)});
  }
  if(id===ABJURE) {
    const choices=inspection?.immune ? [] : [["failed","TS fallito"],["succeeded","TS superato"]];
    choices.push(["immune","Immune · spendi un uso"]);
    return choiceForm(inspection?"Conferma e spendi":"Verifica bersaglio",
      inspection?[selectChoice("choiceId","Esito",choices)]:[],
      inspection ? inspection.label+". Conferma visibilità." : "Seleziona una creatura visibile. La verifica non consuma l’uso.",
      ({choiceId},actor,targetIds)=>{
        if(targetIds.length!==1) return invalid(oneTarget);
        if(!inspection) return {fn:"inspectAbjuration",targetIds};
        if(targetIds[0]!==inspection.id) return invalid("Selezione cambiata. Ripeti la verifica.");
        return {...activate(actor,{choiceId,targetIds}),inspection};
      },{selectionTargets:true,disabledReason:remaining});
  }
  return null;
}
