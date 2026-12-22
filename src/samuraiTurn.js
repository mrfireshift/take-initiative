import { ID } from "./constants.js";
import { LAST_STAND, SPIRIT } from "./classProgression.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { resolveZeroHPUnconsciousAction, rollsDeathSaves, ZERO_HP_UNCONSCIOUS_TYPE } from "./hpConditionRulesCore.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { hasReactionUsed, reactionBlocked, reactionAppliedAt } from "./reactionTrackerCore.js";
import { quickHPStateOf } from "./quickHpCore.js";
import { readDeathSaves } from "./deathSaveCore.js";

const metaOf=item=>item?.metadata?.[ID+"/meta"] || {};
function active(meta) {
  const c=meta.conditions;
  return (Array.isArray(c)?c:c?.instances || []).filter(i=>i && i.active!==false);
}
export function samuraiMarker(item) {
  return active(metaOf(item)).find(c=>c.effectId===LAST_STAND);
}
export function samuraiExtraTurn(item,state) {
  const marker=samuraiMarker(item);
  return !!marker && marker.appliedAt?.turnKey===currentInitiativeTurnKey(state)
    && !hasEffectiveCondition(active(metaOf(item)),"Morto");
}
function automatic(meta) {
  return resolveZeroHPUnconsciousAction({...meta,hp:1},active(meta)).removeInstanceIds;
}
export function canDelay(item) {
  const meta=metaOf(item), ids=automatic(meta);
  const conditions=active(meta).filter(c=>!ids.includes(c.id));
  const saves=readDeathSaves(meta);
  if(meta.hp===0 && (saves.successes || saves.failures || hasEffectiveCondition(conditions,"Stabile"))) return false;
  return rollsDeathSaves(meta) && meta.hpMax>0 && Number.isFinite(meta.hp) && !samuraiMarker(item)
    && !hasEffectiveCondition(conditions,"Morto") && !hasEffectiveCondition(conditions,"Incapacitato")
    && !hasReactionUsed(meta.conditions) && !reactionBlocked(meta.conditions);
}
const expected=(meta,key)=>Object.hasOwn(meta,key)?{present:true,value:meta[key]}:{present:false};
const assertField=(meta,key)=>({mode:"assert",expected:expected(meta,key)});
function attackPatch(meta,next) {
  const value={...meta.pcAttackState,version:1};
  if (next) value.monkTurn=next;
  else delete value.monkTurn;
  return {mode:"set",expected:expected(meta,"pcAttackState"),value};
}

const turnGuards=turn=>["round","current","order"].map(field=>({key:ID+"/state",field,value:turn[field]}));

export function startSamuraiTurn(item,turn,damage,shown) {
  const meta=metaOf(item), id=item.id, turnKey=currentInitiativeTurnKey(turn);
  if(shown && (shown.turnKey!==turnKey || shown.hp!==meta.hp || shown.tempHp!==(meta.tempHp??0)))
    throw new Error("Turno o PF cambiati. Ricontrolla il danno.");
  if (!turnKey || !canDelay(item)) throw new Error("Verifica iniziativa, reazione e condizioni del Samurai.");
  const operations=[];
  const old=meta.pcAttackState?.monkTurn;
  const next={turnKey,attacks:0,...(old?.turnKey===turnKey ? {suspended:old} : {})};
  const fields={pcAttackState:attackPatch(meta,next),initiativeCard:assertField(meta,"initiativeCard"),
    conditions:assertField(meta,"conditions")};
  if (meta.hp>0) {
    const amount=Number(damage), {hp,hpMax,tempHp}=quickHPStateOf(meta);
    if (!Number.isInteger(amount) || amount<hp+tempHp) throw new Error("Indica il danno effettivo che ti porta a 0 PF.");
    if (amount>=hp+tempHp+hpMax) throw new Error("Il danno provoca morte istantanea. Registralo senza la reazione.");
    operations.push({type:"hp:set",updates:[{itemId:id,hp:0,hpMax,tempHp:0,delayUnconscious:LAST_STAND,
      expectedHP:expected(meta,"hp"),expectedHPMax:expected(meta,"hpMax"),priorTempHp:tempHp,
      hpIntent:{mode:"damage",amount,eventId:LAST_STAND+"-"+turnKey}}]});
  } else {
    if (Number(damage)>0) throw new Error("Danno già registrato. Riapri la scheda.");
    fields.hp=assertField(meta,"hp");
    const removals=automatic(meta).map(instanceId=>({itemId:id,instanceId}));
    if (removals.length) operations.push({type:"condition:remove-instances",removals});
  }
  operations.push({type:"condition:add",targetIds:[id],conditionName:"Forza di Fronte alla Morte",
    options:{effectId:LAST_STAND,type:"automatic",sourceId:id,appliedAt:reactionAppliedAt(turn),expiry:{mode:"manual"},
      effectDetail:"Turno extra. Concludilo in Capacità prima di riprendere l’iniziativa."}});
  return {operations,fields,sceneMetadataPreconditions:turnGuards(turn)};
}

export function closeSamuraiTurn(item,turn,expectedMarker,expectedTurn) {
  const marker=samuraiMarker(item);
  if (!marker) throw new Error("Turno extra già concluso.");
  const meta=metaOf(item), id=item.id, state=meta.pcAttackState?.monkTurn;
  const turnKey=currentInitiativeTurnKey(turn);
  if((expectedMarker!==undefined && marker.id!==expectedMarker) || (expectedTurn!==undefined && turnKey!==expectedTurn))
    throw new Error("Turno extra cambiato. Ricontrolla la capacità.");
  const fields={hp:assertField(meta,"hp"),conditions:assertField(meta,"conditions")};
  const removals=[{itemId:id,instanceId:marker.id}];
  if (state?.turnKey===marker.appliedAt?.turnKey) {
    // The tracker can already have moved on. Never restore counters belonging to a different turn.
    fields.pcAttackState=attackPatch(meta,!turn || state.turnKey===turnKey?state.suspended:null);
    if (state.bonus==="spirit") {
      const current=meta.classFeatureState;
      const instances=(current?.instances || []).filter(c=>c.featureId!==SPIRIT);
      if (instances.length!==current?.instances?.length && current)
        fields.classFeatureState={mode:"set",expected:expected(meta,"classFeatureState"),value:{...current,instances}};
      for (const c of active(meta)) if (c.effectId===SPIRIT) removals.push({itemId:id,instanceId:c.id});
    }
  }
  const operations=[{type:"condition:remove-instances",removals}];
  if (resolveZeroHPUnconsciousAction(meta,active(meta).filter(c=>c.id!==marker.id)).add) {
    operations.push({type:"condition:add",targetIds:[id],conditionName:"Privo di sensi",
      options:{type:ZERO_HP_UNCONSCIOUS_TYPE,expiry:{mode:"manual"}}},{type:"condition:automate",subjectIds:[id]});
  }
  return {operations,metadataPatches:[{id,fields}],sceneMetadataPreconditions:turn?turnGuards(turn):[]};
}
