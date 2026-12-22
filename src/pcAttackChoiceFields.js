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

export const reactionBlock=reaction=>reaction?.inCombat && reaction.used ? "Reazione già usata in questo round." : "";
export const spentPool=(state,id)=>state.resources?.[id]?.some(p=>!p.unlimited && p.current===0) ? "Nessun uso rimasto." : "";
export const endForm=instance=>({kind:"end",label:"Termina",fields:[],instanceId:instance.instanceId});


export const totalField=(id,label,min,max)=>({id,label,min,max,type:"number",required:true});
