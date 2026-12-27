import { ID } from "./constants.js";
import { abilityModifier } from "./abilityModifiersCore.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { totalField } from "./pcAttackChoiceFields.js";
import { bossMetadataSnapshot } from "./bossActionExecutionCore.js";
import { initiativeTurnCreatureId } from "./reactionTrackerCore.js";
import { classActionTurn } from "./monkTurn.js";
import { calculateQuickHPChange, QUICK_HP_MODES, quickHPStateOf } from "./quickHpCore.js";

import { BALM } from "./clericOptions.js";
const data=item=>item?.metadata?.[ID+"/meta"] || {};
const wisdom=source=>abilityModifier(data(source).initiativeCard?.abilityModifiers,"wis");
const affected=(item,name)=>hasEffectiveCondition(data(item).conditions?.instances ?? data(item).conditions,name);
const field=id=>"balm-"+id;

function check(source,turn,targets) {
  if (affected(source,"Incapacitato")) throw new Error("Non puoi agire mentre sei incapacitato.");
  const next=classActionTurn(source,turn,BALM);
  if (targets.length && wisdom(source)===null) throw new Error("Indica il modificatore di Saggezza.");
  const seen=new Set([source.id,data(source).sharedHpSourceId || source.id]);
  for (const item of targets) {
    const m=data(item);
    const group=m.sharedHpSourceId || item.id;
    if (item.id===source.id || seen.has(group)) throw new Error("Solo altre creature, una volta per gruppo di PF.");
    seen.add(group);
    if (!Number.isInteger(m.hp) || !Number.isInteger(m.hpMax) || m.hp<0 || m.hpMax<=0 ||
        quickHPStateOf(m).hp>=m.hpMax || affected(item,"Morto") || item.attachedTo || item.layer!=="CHARACTER")
      throw new Error((item.name || item.id)+" non può recuperare PF.");
  }
  return next;
}

export function balmForm(form,{item,turnState,selectedItems=[],creatures=[]}) {
  const targets=selectedItems.filter(t=>t.id!==item.id).map(t=>creatures.find(c=>c.id===t.id) || t);
  let reason=form.disabledReason;
  if (!reason && initiativeTurnCreatureId(turnState)===item.id) try { check(item,turnState,targets); } catch(e) { reason=e.message; }
  const fields=reason?[]:targets.map(t=>totalField(field(t.id),(t.name || t.id)+" · 2d6",2,12));
  return {...form,fields,disabledReason:reason,selectionTargets:true,includeSource:false,
    note:"Muoviti fino alla tua velocità senza provocare attacchi di opportunità. Seleziona chi hai raggiunto entro 1,5 m. Tira 2d6 per ciascuno. Saggezza si somma automaticamente.",
    selection:targets.map(t=>({id:t.id,hp:data(t).hp,hpMax:data(t).hpMax})),
    resetOnTurn:fields.map(f=>f.id),resetOnTarget:fields.map(f=>f.id)};
}

export function balmRequest(form,ids,values) {
  if (ids.length!==form.selection.length || form.selection.some(t=>!ids.includes(t.id)))
    return {error:"Selezione cambiata. Verifica chi curare."};
  const balm=form.selection.map(t=>({...t,roll:Number(values[field(t.id)])}));
  if (balm.some(t=>!Number.isInteger(t.roll) || t.roll<2 || t.roll>12)) return {error:"Inserisci il totale dei 2d6."};
  return {noOpportunity:{via:BALM,targetIds:ids,balm}};
}

export function balmPlan(source,turn,targets,rolls,eventId) {
  if (!Array.isArray(rolls) || targets.length!==rolls.length) throw new Error("Controlla i destinatari.");
  const next=check(source,turn,targets);
  const meta=data(source);
  const fields={pcAttackState:{expected:bossMetadataSnapshot(meta,"pcAttackState"),
    value:{...meta.pcAttackState,version:1,monkTurn:next}}};
  const patches=[{id:source.id,fields}];
  const guard=(m,k)=>({mode:"assert",expected:bossMetadataSnapshot(m,k)});
  for (const k of ["conditions","initiativeCard"]) fields[k]=guard(meta,k);
  const updates=targets.map(t=>{
    const m=data(t),entry=rolls.find(r=>r.id===t.id);
    if (!entry || entry.hp!==m.hp || entry.hpMax!==m.hpMax || !Number.isInteger(entry.roll) || entry.roll<2 || entry.roll>12)
      throw new Error("Verifica i PF e il tiro per "+(t.name || t.id)+".");
    const amount=Math.max(1,entry.roll+wisdom(source));
    const change=calculateQuickHPChange({...quickHPStateOf(m),mode:QUICK_HP_MODES.HEAL,value:amount});
    patches.push({id:t.id,fields:{conditions:guard(m,"conditions"),tempHp:guard(m,"tempHp")}});
    return {itemId:t.id,hp:change.afterHP,hpMax:change.hpMax,tempHp:change.afterTempHp,
      expectedHP:bossMetadataSnapshot(m,"hp"),expectedHPMax:bossMetadataSnapshot(m,"hpMax"),
      hpIntent:{mode:"heal",amount,eventId}};
  });
  return {operations:updates.length?[{type:"hp:set",updates}]:[],
    options:{metadataPatches:patches,sceneMetadataPreconditions:["round","current","order"]
      .map(field=>({key:ID+"/state",field,value:turn?.[field]}))}};
}
