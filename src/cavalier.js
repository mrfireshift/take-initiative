import { ID } from "./constants.js";
import { characterClassLevel, normalizeClassFeatureState, planClassFeatureDeactivation } from "./classFeatureCore.js";
import { classFeatureResourceStatus, getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { conditionInstancesNamed, initiativeTurnCreatureId, reactionAppliedAt, reactionBlocked,
  REACTION_USED_CONDITION, hasReadiedAction } from "./reactionTrackerCore.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { MARK, MARK_ATTACK, HOLD_LINE, VIGILANT } from "./classProgression.js";

const meta=item=>item?.metadata?.[ID+"/meta"] || {};
function pills(item,id) {
  const conditions=meta(item).conditions;
  const list=Array.isArray(conditions)?conditions:conditions?.instances;
  return Array.isArray(list)?list.filter(c=>c?.active!==false && c?.effectId===id && c.id):[];
}

export function renewMark(state,target) {
  const old=normalizeClassFeatureState(state).instances.filter(c=>c.featureId===MARK && c.targetIds.includes(target?.id));
  for (const prior of old) state=planClassFeatureDeactivation(state,prior.instanceId).state;
  const removals=pills(target,MARK).map(c=>({itemId:target.id,instanceId:c.id}));
  return {state,operations:removals.length?[{type:"condition:remove-instances",removals}]:[]};
}

export function markDisadvantage(item,target,others,distance) {
  if (!target || !distance) return "";
  const mark=pills(item,MARK).find(c=>c.sourceId!==target.id);
  const knight=mark && others.find(i=>i.id===mark.sourceId);
  if (!knight) return "";
  const meters=distance(item,knight);
  return Number.isFinite(meters) && meters<=1.5 ? "Svantaggio · Marchio di "+(knight.name || knight.id) : "";
}

// The marked creature's next attack against someone else can earn the knight a bonus attack.
// Track it on that creature so the choice follows the target, even on an area hit.
export function markTrigger(item,damagedIds,turn) {
  if (!damagedIds.length || !currentInitiativeTurnKey(turn)) return [];
  const mark=pills(item,MARK).find(c=>c.sourceId && damagedIds.some(id=>id!==c.sourceId));
  if (!mark || pills(item,MARK_ATTACK).some(c=>c.sourceId===mark.sourceId)) return [];
  return [{type:"condition:add",targetIds:[item.id],conditionName:"Marchio · attacco bonus",
    options:{type:"automatic",effectId:MARK_ATTACK,sourceId:mark.sourceId,sourceName:mark.sourceName,
      appliedAt:reactionAppliedAt(turn),manualRemoval:true,expiry:{mode:"turn-end",actor:"source",actorId:mark.sourceId,remaining:1,anchor:"next-turn"},
      effectDetail:"Ha danneggiato un altro. Attacco speciale in mischia nel prossimo turno del Cavaliere."}}];
}

export function markChoice(item,target,attack,turn,mode) {
  if (!enabled(item,MARK) || attack.range!=="melee" || attack.spellAttack || !target ||
    !pills(target,MARK).some(c=>c.sourceId===item.id)) return {reason:"Scegli una creatura marchiata e un’arma da mischia."};
  const ready=pills(target,MARK_ATTACK).find(c=>c.sourceId===item.id && c.appliedAt?.turnKey!==currentInitiativeTurnKey(turn));
  if (!ready && pills(target,MARK).some(c=>c.sourceId===item.id && c.appliedAt?.turnKey===currentInitiativeTurnKey(turn)))
    return {reason:"Attendi il prossimo turno del Cavaliere."};
  if (!ready && mode==="mark") return {reason:"Manca il danno a un’altra creatura."};
  if (ready && mode==="mark-table") return {reason:"Danno già registrato."};
  const {initiativeCard:card,classFeatureState}=meta(item);
  const status=classFeatureResourceStatus({resourceCosts:[{poolId:MARK+"-usi",amount:1}]},card,classFeatureState);
  const uses=status.entries[0]?.current;
  if (!status.ready || !(uses>0)) return {reason:"Verifica Forza e usi del Marchio Incrollabile."};
  const added=Math.floor(characterClassLevel(card.characterBuild,"guerriero")/2);
  return {markBonus:added,spentMark:ready?.id,label:"Marchio · "+(ready?"":"confermo danno ad altri · ")+"bonus con vantaggio, +"+added+" danni ("+uses+")"};
}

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
