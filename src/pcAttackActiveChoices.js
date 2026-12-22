import { PRESENCE } from "./berserker.js";
import { GAZE } from "./warlockCombat.js";
import { ETHEREAL, RETURN } from "./rangerHorizon.js";
import { choiceForm, selectChoice, invalid } from "./pcAttackChoiceFields.js";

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
  if(!instances.length) return null;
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
