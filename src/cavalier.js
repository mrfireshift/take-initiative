import { ID } from "./constants.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { conditionInstancesNamed, initiativeTurnCreatureId, reactionAppliedAt, reactionBlocked,
  REACTION_USED_CONDITION, hasReadiedAction } from "./reactionTrackerCore.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { HOLD_LINE, VIGILANT } from "./classProgression.js";

const meta=item=>item?.metadata?.[ID+"/meta"] || {};
const enabled=(item,id)=>getEnabledClassFeatures(meta(item).initiativeCard || {}).some(f=>f.id===id);
export function vigilantAvailable(item,turn,attack=null) {
  const active=initiativeTurnCreatureId(turn);
  if (!active || active===item?.id || !enabled(item,VIGILANT)) return false;
  if (attack && (attack.range!=="melee" || attack.source || attack.save || attack.mode || attack.cantrip || attack.spell || attack.spellAttack)) return false;
  const {conditions={},hp}=meta(item);
  const c=Array.isArray(conditions)?{instances:conditions}:conditions;
  if (hp===0 || hasEffectiveCondition(c.instances || [],"Incapacitato") || reactionBlocked(c)) return false;
  return !conditionInstancesNamed(c,REACTION_USED_CONDITION).some(i=>!i.appliedAt?.turnKey || i.appliedAt.turnKey===currentInitiativeTurnKey(turn));
}

export function cavalierOpportunity({sourceItem,targetItem,attack,outcome,turnState,vigilant,useReaction,otherReaction}) {
  const active=initiativeTurnCreatureId(turnState);
  const expiry={mode:"turn-end",actor:"source",actorId:active,remaining:1};
  const options={expiry,appliedAt:reactionAppliedAt(turnState),sourceId:sourceItem.id,sourceName:sourceItem.name,type:"automatic",manualRemoval:true};
  const operations=[];
  if (vigilant) {
    if (useReaction || otherReaction || !vigilantAvailable(sourceItem,turnState,attack))
      throw new Error("Difensore Vigile non disponibile. Verifica turno, arma e reazione.");
    operations.push({type:"condition:add",targetIds:[sourceItem.id],conditionName:"Niente reazioni",
      options:{...options,effectId:VIGILANT,displayLabel:"Difensore Vigile · reazione speciale usata"}});
  }
  const ordinary=useReaction && !otherReaction && !hasReadiedAction(meta(sourceItem).conditions);
  if ((ordinary || vigilant) && active && active!==sourceItem.id && attack.range==="melee"
      && !attack.cantrip && !attack.spell && !attack.spellAttack && ["hit","critical"].includes(outcome) && enabled(sourceItem,HOLD_LINE))
    operations.push({type:"condition:add",targetIds:[targetItem.id],conditionName:"Mantenere la Posizione",
      options:{...options,effectId:HOLD_LINE,effectDetail:"Velocità 0 fino alla fine del turno.",mechanics:{movement:{setMeters:0}}}});
  return operations;
}
