import { READ_THOUGHTS } from "./clericOptions.js";
import { ID } from "./constants.js";
import { rageCastingBlock } from "./barbarianRage.js";
import { silenced } from "./bardSongs.js";
import { getConditionInstances } from "./conditions.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { pcAttackTargetConditionImmune } from "./pcAttackCore.js";
import { bossConditionAppliedAt } from "./bossActionExecutionCore.js";
import { getSpellSaveWorkflowRule } from "./spellSaveWorkflowRules.js";
import { getAreaSaveAutomation, getSpellDefinition } from "./spells-srd.js";
import { resolveSaveSpellResolution } from "./saveSpellCore.js";
import { saveSpellResolutionOperations } from "./saveSpellOperationsCore.js";

export function thoughtSuggestion(source,target,state,eventId) {
  const meta=source.metadata[ID+"/meta"];
  const casting=rageCastingBlock(meta);
  if (casting) throw new Error(casting);
  const own=getConditionInstances(meta.conditions || {});
  const other=getConditionInstances(target.metadata[ID+"/meta"]?.conditions || {});
  if (hasEffectiveCondition(own,"Accecato") || hasEffectiveCondition(own,"Incapacitato"))
    throw new Error("Devi poter agire e vedere il bersaglio.");
  if (silenced(own) || silenced(other) || hasEffectiveCondition(other,"Assordato"))
    throw new Error("Il bersaglio deve sentirti.");
  if (pcAttackTargetConditionImmune(target,"Affascinato",source))
    throw new Error("Il bersaglio è immune al fascino.");
  const spell=getSpellDefinition("suggestion");
  const resolution=resolveSaveSpellResolution({spell,casterId:source.id,targetIds:[target.id],outcomes:{[target.id]:"failed"},
    automation:getAreaSaveAutomation(spell.id),saveWorkflowRule:getSpellSaveWorkflowRule(spell.id),slotLevel:2});
  if (!resolution.valid || !resolution.concentration || !resolution.conditionApplications?.length)
    throw new Error("Controlla il bersaglio di Suggestione.");
  return saveSpellResolutionOperations({resolution,instanceId:eventId,casterName:source.name,turns:4800,
    spellExpiry:spell.expiry,appliedAt:bossConditionAppliedAt(state),castContext:{slotLevel:2,sourceFeatureId:READ_THOUGHTS}});
}
