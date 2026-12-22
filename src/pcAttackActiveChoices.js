import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { STORM_AURA, STORM_FURY, stormFuryRule } from "./stormHerald.js";
import { PRESENCE } from "./berserker.js";
import { GAZE } from "./warlockCombat.js";
import { ETHEREAL, RETURN } from "./rangerHorizon.js";
import { choiceForm, selectChoice, invalid, oneTarget, totalField, reactionBlock } from "./pcAttackChoiceFields.js";

// Bind the option to its effect, even when two instances have the same title.
function followUp(instances,values,actions,build) {
  const options=[];
  for(const instance of instances) {
    for(const [key,label] of actions(instance)) {
      const suffix=instances.length>1?" · "+(instance.targetIds?.join(", ") || instance.instanceId):"";
      options.push({key,value:key+":"+instance.instanceId,label:label+suffix,instance});
    }
  }
  const field=selectChoice("follow","Effetto in corso",options.map(o=>[o.value,o.label]));
  const selected=options.find(o=>o.value===values.follow);
  if(!selected) return choiceForm("Scegli",[field],"",()=>invalid("Scegli l’effetto."));
  const {key,instance}=selected;
  const form=key==="end"
    ?choiceForm(instance.featureId===ETHEREAL?"Rientra":"Termina",[],"Concludi solo questo effetto.",
      (_,sourceId)=>({fn:"deactivateClassFeature",args:[sourceId,instance.instanceId]}))
    :build(key,instance);
  field.reset=form.fields.map(f=>f.id);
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
          {fn:"etherealReturnPreview",args:[sourceId,pending.id],preview:true});
    }
  }
  if(id===STORM_FURY) return fury(state,context);
  if(!instances.length) return null;
  if(id===STORM_AURA) return followUp(instances,values,
    i=>[["pulse","Impulso · "+i.choiceId],["end","Disattiva"]],(_,i)=>pulse(i,context));
  if([PRESENCE,GAZE,ETHEREAL].includes(id)) {
    const end=["end",id===ETHEREAL?"Rientro volontario":"Termina"];
    return followUp(instances,values,()=>id===ETHEREAL?[end]:[["renew","Rinnova"],end],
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
    choice+" · "+trigger+" · "+effect+". Seleziona una creatura "+(frost?"visibile ":"")+"entro 3 m.",
    (v,sourceId,ids)=>ids.length===1?{fn:"resolveStormFury",args:[sourceId,ids[0],choice,v.save,aura.instanceId]}:invalid(oneTarget),
    {selectionTargets:true,includeSource:frost,activeId:aura.instanceId,activeFeatureId:STORM_AURA,
      disabledReason:frost?"":reactionBlock(reaction),noReaction:frost,resetOnTurn:["save"],resetOnTarget:["save"]});
}
