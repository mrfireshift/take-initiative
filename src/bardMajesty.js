import { ID } from "./constants.js";
import { MAJESTY, bardSpellDC, silenced } from "./bardSongs.js";
import { hasEffectiveCondition, getEffectiveConditionInstances } from "./conditionRulesCore.js";
import { monkBonusPlan } from "./monkTurn.js";
import { rageCastingBlock } from "./barbarianRage.js";
import { choiceForm, selectChoice, invalid, oneTarget, spentPool } from "./pcAttackChoiceFields.js";
import { bossConditionAppliedAt, bossMetadataSnapshot } from "./bossActionExecutionCore.js";
import { getSpellSaveWorkflowChoiceOptions, getSpellSaveWorkflowRule } from "./spellSaveWorkflowRules.js";
import { getAreaSaveAutomation, getSpellDefinition } from "./spells-srd.js";
import { resolveSaveSpellResolution } from "./saveSpellCore.js";
import { saveSpellResolutionOperations } from "./saveSpellOperationsCore.js";
import { spellLifecycleOperations } from "./spellLifecycleOperationsCore.js";
import { oathTargetType } from "./paladinTurning.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";

const conc=ID+"/concentration",spells=ID+"/spells";
const data=item=>item?.metadata?.[ID+"/meta"] || {};
const conditions=item=>data(item).conditions?.instances ?? data(item).conditions;
const concentrating=item=>Object.values(data(item)[conc] || {}).filter(Boolean);
const signature=item=>JSON.stringify(concentrating(item).map(e=>[e.instanceId,e.spellId,e.name]).sort());
const charmed=(source,target)=>getEffectiveConditionInstances(conditions(target))
  .some(c=>c.condition==="Affascinato" && c.sourceId===source.id);

function blocker(item,turn) {
  const effects=conditions(item);
  if (silenced(effects)) return "Comando richiede la voce.";
  if (hasEffectiveCondition(effects,"Incapacitato") || hasEffectiveCondition(effects,"Accecato"))
    return "Devi poter agire e vedere il bersaglio.";
  return rageCastingBlock(data(item)) || monkBonusPlan(item,turn,MAJESTY)?.reason || "";
}

export function majestyForm(state,{item,turnState,selectedItems=[],card}) {
  const active=state.active?.[MAJESTY]?.[0];
  const old=active ? [] : concentrating(item);
  const targets=selectedItems.filter(t=>t.id!==item.id);
  const target=targets.length===1 ? targets[0] : null;
  const automatic=target && charmed(item,target);
  const dc=bardSpellDC(card);
  const fields=[selectChoice("word","Comando",getSpellSaveWorkflowChoiceOptions("command").map(o=>[o.value,o.label]))];
  if (!automatic) fields.push(selectChoice("outcome","TS Saggezza"+(dc?" CD "+dc:""),
    [["failed","Fallito"],["passed","Superato"],["immune","Nessun effetto"]]));
  if (old.length) fields.push({id:"replace",type:"checkbox",required:true,label:"Termina "+old.map(c=>c.name).join(", ")});
  return choiceForm(active?"Comando":"Attiva e lancia",fields,
    automatic?"Affascinato da te · TS fallito.":"Una creatura visibile entro 18 m che capisce l’ordine. Il comando non può essere direttamente dannoso.",
    (values,actor,ids)=>{
      if (!target || ids.length!==1 || ids[0]!==target.id) return invalid(oneTarget);
      return {fn:"activateClassFeature",params:{sourceId:actor,featureId:MAJESTY,
        majesty:{id:target.id,word:values.word,outcome:automatic?"charmed":values.outcome,
          active:active?.instanceId || "",turn:currentInitiativeTurnKey(turnState),concentration:signature(item),replace:values.replace===true}}};
    },{selectionTargets:true,resetOnTarget:true,targetLabel:"Comando · senza slot",
      disabledReason:blocker(item,turnState) || (active?"":spentPool(state,MAJESTY))});
}

// The mantle and the class feature share one instance. Ending concentration removes
// its linked condition. A command has its own expiry on the recipient's next turn.
export function majestyPlan(source,target,turn,request,active,eventId) {
  const reason=blocker(source,turn);
  if (reason) throw new Error(reason);
  if (!request || target?.id!==request.id || target.id===source.id || request.turn!==currentInitiativeTurnKey(turn) ||
    signature(source)!==request.concentration || request.active!==(active?.instanceId || ""))
    throw new Error("Controlla bersaglio, turno e concentrazione.");
  const old=concentrating(source);
  if (active && !old.some(e=>e.instanceId===active.instanceId && e.spellId===MAJESTY))
    throw new Error("Il Manto non è più in concentrazione.");
  if (!active && old.length && !request.replace) throw new Error("Conferma la fine della concentrazione.");
  if (oathTargetType(target)==="undead") throw new Error("Comando non ha effetto sui non morti.");
  const automatic=charmed(source,target);
  if (automatic!==(request.outcome==="charmed")) throw new Error("Il fascino è cambiato. Controlla il TS.");
  const outcome=automatic?"failed":request.outcome;
  if (!["failed","passed","immune"].includes(outcome)) throw new Error("Indica l’esito di Comando.");
  const spell=getSpellDefinition("command");
  const resolution=resolveSaveSpellResolution({spell,casterId:source.id,targetIds:[target.id],outcomes:{[target.id]:outcome},
    automation:getAreaSaveAutomation("command",request.word),saveWorkflowRule:getSpellSaveWorkflowRule("command"),
    slotLevel:1,choiceValue:request.word});
  if (!resolution.valid) throw new Error("Controlla l’ordine di Comando.");
  const appliedAt=bossConditionAppliedAt(turn);
  const operations=active ? [] : spellLifecycleOperations({casterId:source.id,targetIds:[source.id],name:"Manto di Maestà",
    instanceId:eventId,spellId:MAJESTY,concentration:true,turns:10,appliedAt});
  operations.push(...saveSpellResolutionOperations({resolution,instanceId:eventId+":command",casterName:source.name,
    spellExpiry:spell.expiry,appliedAt,castContext:{slotLevel:1,choice:request.word,sourceFeatureId:MAJESTY}}));
  const assertFields=(item,keys)=>Object.fromEntries(keys.map(key=>[key,{mode:"assert",expected:bossMetadataSnapshot(data(item),key)}]));
  return {operations,sourceFields:assertFields(source,[conc,spells,"conditions","initiativeCard"]),
    targetPatch:{id:target.id,fields:assertFields(target,["conditions",spells])},
    checks:["round","current","order"].map(field=>({key:ID+"/state",field,value:turn[field]}))};
}
