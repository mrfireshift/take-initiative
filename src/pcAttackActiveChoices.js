import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { STORM_AURA, STORM_FURY, stormFuryRule } from "./stormHerald.js";
import { WILD_SURGE, AWARENESS } from "./barbarianWild.js";
import { wildWeapons } from "./wildWeapon.js";
import { PRESENCE } from "./berserker.js";
import { HYPNOTIC_GAZE } from "./wizardEnchantment.js";
import { canMaintainGaze } from "./wizardGaze.js";
import { endForm } from "./pcAttackChoiceFields.js";
import { GAZE } from "./warlockCombat.js";
import { GRAVE_EYES } from "./clericOptions.js";
import { graveReportText, DIVINE_SENSE } from "./paladinSense.js";
import { FERAL } from "./rangerSenses.js";
import { ETHEREAL, RETURN, PORTAL } from "./rangerHorizon.js";
import { choiceForm, selectChoice, invalid, oneTarget, totalField, reactionBlock, spentPool } from "./pcAttackChoiceFields.js";

// Bind the option to its effect, even when two instances have the same title.
function followUp(instances,values,actions,build,ethereal=false) {
  const options=[];
  for(const [index,instance] of instances.entries()) {
    for(const [key,label] of actions(instance)) {
      const remaining=Number.isFinite(instance.remainingRounds)?" · "+instance.remainingRounds+" r":"";
      const suffix=instances.length>1?" · "+(index+1)+remaining:"";
      options.push({key,value:key+":"+instance.instanceId,label:label+suffix,instance});
    }
  }
  const field=selectChoice("follow","Effetto in corso",options.map(o=>[o.value,o.label]));
  const selected=options.find(o=>o.value===values.follow);
  if(!selected) return choiceForm("Scegli",[field],"",()=>invalid("Scegli l’effetto."));
  const {key,instance}=selected;
  const form=key==="end"
    ?choiceForm(ethereal?"Rientra · azione":"Termina",[],ethereal?"Rientro volontario prima della fine del turno.":"Concludi solo questo effetto.",
      (_,sourceId)=>({fn:"deactivateClassFeature",args:[sourceId,instance.instanceId,...(ethereal?[{voluntary:true}]:[])]}))
    :build(key,instance);
  field.reset=["effectPreview",...form.fields.map(f=>f.id)];
  return {...form,fields:[field,...form.fields],activeId:instance.instanceId,resetOnTurn:["follow",...field.reset]};
}

export function activeChoices({id},state,context) {
  const {values={},meta,inspection}=context;
  const instances=state.active?.[id] || [];
  if(id===ETHEREAL) {
    const conditions=meta?.conditions;
    const pending=(Array.isArray(conditions)?conditions:conditions?.instances || []).find(p=>p.effectId===RETURN && p.active!==false);
    if(pending) {
      const ready=inspection?.id===pending.id && Number.isFinite(inspection.feet);
      return choiceForm(ready?"Applica danni":"Verifica distanza",[],ready?
        "Rientro · "+inspection.feet+" piedi · "+2*inspection.feet+" danni da forza prima delle difese.":
        "Sposta il Ranger nello spazio libero più vicino, poi controlla la distanza del rientro.",
        (_,sourceId)=>ready?{fn:"resolveEtherealReturn",args:[sourceId,pending.id,inspection.feet]}:
          {fn:"etherealReturnPreview",args:[sourceId,pending.id],preview:true},{returnPending:true,resetOnTurn:["effectPreview"]});
    }
  }
  if(id===FERAL) return choiceForm("Localizza invisibili",[],
    "Entro 9 m · verifica vista e udito. Le creature nascoste restano escluse.",
    (_,sourceId)=>({fn:"feralReport",args:[sourceId]}));
  if(id===PORTAL) {
    const scan=values.portal==="scan";
    return choiceForm(scan?"Cerca portali":values.portal==="record"?"Registra uso":"Scegli",
      [selectChoice("portal","Un’azione · un uso",[["scan","Misura i portali selezionati"],["record","Registra solo l’uso al tavolo"]])],
      scan?"Seleziona solo i portali sulla mappa. Distanza e direzione del più vicino entro 1,5 km.":
        "Entrambe le opzioni consumano un uso. La sola registrazione non misura distanze.",
      (v,sourceId,ids)=>v.portal==="record"?{fn:"activateClassFeature",params:{sourceId,featureId:id}}:
        ids.length?{portalIds:ids}:invalid("Seleziona i portali da misurare."),
      {selectionTargets:scan,disabledReason:spentPool(state,id),resetOnTurn:["portal"]});
  }
  if(instances.length && (id===DIVINE_SENSE || id===GRAVE_EYES || id===AWARENESS)) {
    const magic=id===AWARENESS,label=magic?"Cerca magie":id===GRAVE_EYES?"Cerca non morti":"Cerca presenze";
    return followUp(instances,values,()=>[["scan",label+" · 18 m"],["end","Termina"]],
      (_,i)=>choiceForm(label,[],"Ricerca ripetibile entro 18 m senza altri usi. Verifica la copertura totale.",
        (v,sourceId)=>({fn:magic?"magicSchoolsNearby":"divineSenseReport",args:id===GRAVE_EYES?[sourceId,i.instanceId,true]:[sourceId,i.instanceId]})));
  }
  if(id===STORM_FURY) return fury(state,context);
  if(!instances.length) return null;
  if(id===WILD_SURGE) return wildFollowUp(instances,context);
  if(id===STORM_AURA) return followUp(instances,values,
    i=>[["pulse","Impulso · "+i.choiceId],["end","Disattiva"]],(_,i)=>pulse(i,context));
  if(id===ETHEREAL) return followUp(instances,values,()=>[["end","Rientro volontario"]],null,true);
  if(id===HYPNOTIC_GAZE) {
    if(!canMaintainGaze(context.item,context.turnState,instances[0])) return endForm(instances[0]);
    const expectedTurn=currentInitiativeTurnKey(context.turnState);
    return followUp(instances,values,()=>[["keep","Mantieni"],["end","Termina"]],
      (_,instance)=>choiceForm("Mantieni",[],"Usa l’azione sullo stesso bersaglio senza ripetere il TS.",
        (v,sourceId)=>({fn:"activateClassFeature",params:{sourceId,featureId:id,renewInstanceId:instance.instanceId,expectedTurn}})));
  }
  if(id===PRESENCE || id===GAZE) {
    return followUp(instances,values,()=>[["renew","Rinnova"],["end","Termina"]],
      (_,instance)=>choiceForm("Rinnova",[{id:"confirm",type:"checkbox",required:true,
        label:id===GAZE?"Confermo l’azione e lo stesso piano":"Confermo l’azione sullo stesso bersaglio"}],
        "Un’azione, senza un nuovo tiro.",(v,sourceId)=>({fn:"activateClassFeature",
          params:{sourceId,featureId:id,renewInstanceId:instance.instanceId,...(id===PRESENCE?{presenceSave:"renew"}:{})}})));
  }
  return null;
}

const saveOptions=[["failed","Fallito"],["passed","Superato"]];
const targetsOf=targets=>targets.map(t=>[t.id,t.name]);
const currentPreview=(inspection,instance,turnState)=>inspection?.id===instance.instanceId
  && inspection.choice===instance.choiceId && inspection.turnKey===currentInitiativeTurnKey(turnState);

function pulse(instance,{inspection,turnState}) {
  const {instanceId,choiceId}=instance;
  const preview=(_,sourceId)=>({fn:"stormPulsePreview",args:[{sourceId,instanceId}],preview:true});
  if(!currentPreview(inspection,instance,turnState))
    return choiceForm("Cerca bersagli",[],choiceId+" · verifica le creature entro 3 m.",preview);
  const {initial,turnKey,choice,targets,amount,dc,dice}=inspection;
  const sea=choice==="mare",desert=choice==="deserto";
  const note=sea?dice+"d6 fulmine · TS Des CD "+(dc??"da verificare")+" per dimezzare. Una creatura visibile entro 3 m.":
    desert?amount+" fuoco a tutti gli altri entro 3 m, alleati inclusi. Escludi solo chi ha copertura totale.":
    amount+" PF temporanei a scelta entro 3 m senza copertura totale.";
  if(!targets.length) return choiceForm("Aggiorna",[],"Nessun bersaglio entro 3 m.",preview);
  const fields=sea?[selectChoice("target","Bersaglio",targetsOf(targets)),totalField("roll","Totale "+dice+"d6",dice,6*dice),
    selectChoice("save","TS Destrezza",saveOptions)]:
    targets.map(t=>({id:"take:"+t.id,type:"checkbox",label:t.name,checked:desert}));
  fields.push({id:"refresh",type:"refresh",label:"Aggiorna elenco"});
  return choiceForm(initial?"Applica all’ingresso":"Usa azione bonus",fields,note,(v,sourceId)=>{
    const targetIds=sea?[v.target]:targets.filter(t=>v["take:"+t.id]).map(t=>t.id);
    if(!targetIds.length) return invalid("Scegli almeno una creatura.");
    return {fn:"resolveStormPulse",params:{sourceId,instanceId,initial,turnKey,choice,targetIds,candidates:targets.map(t=>t.id),
      ...(sea?{roll:Number(v.roll),save:v.save}:{})}};
  });
}

function fury(state,{card,reaction}) {
  const aura=state.active?.[STORM_AURA]?.[0],choice=aura?.choiceId;
  if(!choice) return choiceForm("Tempesta",[],"",null,{disabledReason:"Serve l’Aura Tempestosa in Ira."});
  const frost=choice==="tundra";
  const {trigger,check,effect}=stormFuryRule(card,choice);
  return choiceForm(frost?"Applica gelo":"Usa reazione",[selectChoice("save",check,saveOptions)],
    choice+" · "+trigger+(frost?" senza reazione":"")+" · "+effect+". Seleziona una creatura "+(frost?"visibile ":"")+"entro 3 m.",
    (v,sourceId,ids)=>ids.length===1?{fn:"resolveStormFury",args:[sourceId,ids[0],choice,v.save,aura.instanceId]}:invalid(oneTarget),
    {selectionTargets:true,includeSource:frost,activeId:aura.instanceId,activeFeatureId:STORM_AURA,
      disabledReason:frost?"":reactionBlock(reaction),noReaction:frost,resetOnTurn:["save"],resetOnTarget:["save"]});
}

function wildFollowUp(instances,context) {
  const {values={},turnState,card}=context;
  const actions=i=>{
    const current=!i.wildResolved && i.startedTurnKey===currentInitiativeTurnKey(turnState);
    const extra=i.choiceId==="4" && current && !i.wildWeaponId?["infuse","Infondi arma"]:
      i.choiceId==="1" && current?["save","Viti Oscure"]:i.choiceId==="8"?["save","Dardo di Luce"]:null;
    return [...(extra?[extra]:[]),["end","Termina"]];
  };
  if(!instances.some(i=>actions(i).length>1)) return null;
  return followUp(instances,values,actions,(key,instance)=>{
    if(key==="save") return wildSaves(instance,context);
    const weapons=wildWeapons(card);
    return choiceForm("Infondi",[selectChoice("weapon","Arma impugnata",weapons.map(w=>[w.id,w.label]))],
      "Danni da forza, leggera, lancio 6/18 m. Torna in mano a fine turno.",
      (v,sourceId)=>({fn:"infuseWildWeapon",params:{sourceId,instanceId:instance.instanceId,weaponId:v.weapon}}),
      {disabledReason:weapons.length?"":"Nessuna arma disponibile in Attacchi."});
  });
}

function wildSaves(instance,{inspection,turnState,values={}}) {
  const {instanceId,choiceId}=instance;
  const bolt=choiceId==="8";
  const preview=(_,sourceId)=>({fn:"wildSavePreview",args:[{sourceId,instanceId}],preview:true});
  if(!currentPreview(inspection,instance,turnState) || (inspection.initial && instance.wildResolved))
    return choiceForm("Cerca bersagli",[],"Verifica le creature visibili entro 9 m.",preview);
  const {initial,choice,dc,targets,turnKey}=inspection;
  if(!targets.length && bolt) return choiceForm("Aggiorna",[],"Nessun bersaglio entro 9 m.",preview);
  const fields=targets.map(t=>({...selectChoice("save:"+t.id,t.name,saveOptions),required:false,live:true}));
  for(const field of fields) field.options[0].label="Escludi";
  const die=bolt?6:12;
  if(fields.some(f=>values[f.id]==="failed")) fields.push(totalField("roll","Danni · 1d"+die,1,die));
  if(!bolt && !targets.some(t=>values["save:"+t.id])) fields.push({id:"none",type:"checkbox",required:true,label:"Nessun bersaglio"});
  fields.push({id:"refresh",type:"refresh",label:"Aggiorna elenco"});
  return choiceForm(initial?"Risolvi TS":"Usa azione bonus",fields,"TS Costituzione CD "+(dc??"da verificare")+
    (bolt?" · una creatura visibile entro 9 m. Se fallisce è anche Accecata.":
      " · creature visibili entro 9 m. PF temporanei già conteggiati."),(v,sourceId)=>{
    const saves=targets.map(t=>({id:t.id,save:v["save:"+t.id]})).filter(s=>s.save);
    if(bolt && saves.length!==1) return invalid("Scegli una sola creatura.");
    const failed=saves.some(s=>s.save==="failed");
    if(failed && !(Number.isInteger(Number(v.roll)) && v.roll>=1 && v.roll<=die))
      return invalid("Indica il danno di 1d"+die+".");
    return {fn:"resolveWildSave",params:{sourceId,instanceId,initial,choice,turnKey,saves,...(failed?{roll:Number(v.roll)}:{})}};
  });
}

export function featureReport(fn,result,featureId) {
  switch(fn) {
    case "divineSenseReport":
      if(featureId===GRAVE_EYES) return graveReportText(result);
      return (result.length?"Caselle dal Paladino · "+result.join(" / "):"Nessuna presenza registrata")+
        ". Escludi chi è dietro copertura totale. Verifica tipi mancanti, oggetti e luoghi al tavolo.";
    case "magicSchoolsNearby":
      return result.join(" · ") || "Nessun incantesimo registrato in portata.";
    case "feralReport":
      return result.length?"Caselle dal Ranger · "+result.join(" / "):"Nessuna posizione rilevata. Verifica vista e udito.";
    case "primevalReport":
      return (result.join(", ") || "Nessun tipo rilevato")+". Verifica i tipi mancanti e le creature fuori mappa.";
    default:
      return result?.rangerReport;
  }
}
