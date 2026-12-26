import { ID } from "./constants.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { planReactionSpend } from "./reactionTrackerCore.js";
import { bossMetadataSnapshot } from "./bossActionExecutionCore.js";
import { calculateQuickHPChange, QUICK_HP_MODES, quickHPStateOf } from "./quickHpCore.js";
import { lockedTemporaryHpPill } from "./transformationHpCore.js";
import { monkBonusPlan } from "./monkTurn.js";

import { MANTLE } from "./bardSongs.js";
const data=item=>item?.metadata?.[ID+"/meta"] || {};
const affected=(item,name)=>hasEffectiveCondition(data(item).conditions?.instances ?? data(item).conditions,name);
const nameOf=item=>item.name || item.id;
const reaction=(item,turn)=>planReactionSpend({casterId:item.id,casterName:item.name,conditions:data(item).conditions,initiativeState:turn});
const amountFor=card=>{
  const level=card?.characterBuild?.find(c=>c.classId==="bardo")?.level;
  return level>=15?14:level>=10?11:level>=5?8:5;
};

function receives(item,amount) {
  const meta=data(item);
  return !lockedTemporaryHpPill(meta) && !affected(item,"No PF temporanei") && quickHPStateOf(meta).tempHp<amount;
}

function canMove(item,turn,amount) {
  return !!turn?.order?.length && receives(item,amount) && !affected(item,"Incapacitato")
    && !affected(item,"Afferrato") && !affected(item,"Trattenuto") && !reaction(item,turn).alreadyUsed;
}

export function mantleBlocker(item,turn,targets) {
  if (affected(item,"Incapacitato")) return "Non puoi esibirti mentre sei incapacitato.";
  if (affected(item,"Accecato") || targets.some(t=>affected(t,"Accecato"))) return "Serve visibilità reciproca.";
  if (targets.some(t=>!(Number(data(t).hpMax)>0))) return "Seleziona creature con punti ferita.";
  const amount=amountFor(data(item).initiativeCard);
  if (targets.length && !targets.some(t=>receives(t,amount))) return "Nessuno riceverebbe nuovi PF temporanei.";
  return monkBonusPlan(item,turn,MANTLE)?.reason || "";
}

export function mantleForm(form,{item,turnState,selectedItems=[]}) {
  const amount=amountFor(data(item).initiativeCard);
  const reason=form.disabledReason || mantleBlocker(item,turnState,selectedItems);
  return {...form,targetLabel:"Sulla selezione",disabledReason:reason,allowOutside:true,selection:selectedItems.map(t=>t.id),
    note:amount+" PF temporanei · visibilità reciproca entro 18 m. Chi li riceve può muoversi subito fino alla sua velocità senza provocare attacchi di opportunità.",
    fields:reason?[]:selectedItems.filter(t=>canMove(t,turnState,amount)).map(t=>({
      id:"move:"+t.id,type:"checkbox",label:nameOf(t)+" · muovi con reazione",
    }))};
}

export function mantlePlan(source,turn,targets,movingIds,distance,eventId) {
  const meta=data(source);
  const amount=amountFor(meta.initiativeCard);
  const bonus=monkBonusPlan(source,turn,MANTLE);
  const moving=new Set(movingIds);
  if ([...moving].some(id=>!targets.some(t=>t.id===id))) throw new Error("Selezione cambiata.");
  const updates=[], reactions=[], beneficiaries=[];
  const assertions=(m,keys)=>Object.fromEntries(keys.map(key=>[key,{mode:"assert",expected:bossMetadataSnapshot(m,key)}]));
  const fields=assertions(meta,["conditions","initiativeCard"]);
  if (bonus?.next) fields.pcAttackState={expected:bossMetadataSnapshot(meta,"pcAttackState"),
    value:{...meta.pcAttackState,version:1,monkTurn:bonus.next}};
  const patches=[{id:source.id,fields}];
  for (const target of targets) {
    const m=data(target);
    if (distance && target.id!==source.id) {
      const meters=distance(source,target);
      if (!Number.isFinite(meters) || meters>18) throw new Error(nameOf(target)+" deve trovarsi entro 18 m.");
    }
    const checks=assertions(m,["conditions","tempHp","tempHpSource"]);
    if (source.id===target.id) Object.assign(fields,checks);
    else patches.push({id:target.id,fields:checks});
    if (moving.has(target.id)) {
      if (!canMove(target,turn,amount)) throw new Error(nameOf(target)+" non può muoversi con la reazione.");
      reactions.push(...reaction(target,turn).operations);
    }
    if (!receives(target,amount)) continue;
    const change=calculateQuickHPChange({mode:QUICK_HP_MODES.TEMP,value:amount,hp:m.hp,hpMax:m.hpMax,tempHp:m.tempHp});
    updates.push({itemId:target.id,hp:change.afterHP,hpMax:change.hpMax,tempHp:change.afterTempHp,
      expectedHP:bossMetadataSnapshot(m,"hp"),expectedHPMax:bossMetadataSnapshot(m,"hpMax"),
      hpIntent:{mode:QUICK_HP_MODES.TEMP,amount,eventId}});
    beneficiaries.push(nameOf(target));
  }
  return {moving,detail:{amount,beneficiaries},operations:[{type:"hp:set",updates},...reactions],
    options:{metadataPatches:patches,sceneMetadataPreconditions:["round","current","order"]
      .map(field=>({key:ID+"/state",field,value:turn?.[field]}))}};
}
