import { ID } from "./constants.js";
import { hiddenPills } from "./attackAdvantagePillsCore.js";
import { REACTION_USED_CONDITION } from "./reactionTrackerCore.js";

import { NATURES_VEIL } from "./rangerOptions.js";

const featureId="ranger-nascondersi-in-piena-vista";
export const camouflageLabel="Nascondersi in Piena Vista · +10. Confermo un minuto di preparazione, materiali naturali e superficie solida almeno della mia taglia.";
const meta=item=>item?.metadata?.[ID+"/meta"];

export function canCamouflage(item) {
  const card=meta(item)?.initiativeCard;
  return !!card?.characterBuild?.some?.(c=>c.classId==="ranger" && c.level>=10)
    && (!card.classFeaturesConfigured || (!!card.enabledClassFeatureIds?.includes(featureId)
      && !card.enabledClassFeatureIds.includes(NATURES_VEIL)));
}

export function camouflagePill(item) {
  return hiddenPills(item).find(p=>Number.isInteger(p.mechanics?.camouflage?.base));
}

export function camouflagedIds(items,moved) {
  const ids=new Set(moved);
  return ids.size ? items.filter(i=>ids.has(i.id) && camouflagePill(i)).map(i=>i.id) : [];
}

// Called before the other operations so an attack can still remove Hidden and Undo restores the original total.
export function camouflageChanges(items,command,operations) {
  const payload=command.history?.payload;
  const cause=payload?.causality;
  const actors=new Set(command.kind==="camouflage-move"?command.targetIds:[]);
  if (cause?.turnAction || cause?.attack || cause?.maneuver || cause?.action?.attackOutcome ||
      cause?.attackOutcome || cause?.cause?.spellId || cause?.source==="spell-area")
    actors.add(cause.casterId || cause.actor?.tokenId || command.sourceId || cause.actor?.id);
  if (command.camouflageAction) actors.add(command.camouflageAction.actor);
  for (const op of operations) {
    if (op?.type==="condition:add" && op.conditionName===REACTION_USED_CONDITION)
      for (const id of op.targetIds || []) actors.add(id);
  }
  if (!actors.size) return null;
  const instancesByTarget={};
  for (const item of items) {
    if (!actors.has(item.id)) continue;
    const pill=camouflagePill(item);
    if (!pill || (payload?.camouflageIds && payload.camouflageIds[item.id]!==pill.id)) continue;
    if (item.id===command.camouflageAction?.actor && command.camouflageAction.pill!==pill.id) continue;
    const {camouflage,...mechanics}=pill.mechanics;
    const conditions=meta(item).conditions;
    instancesByTarget[item.id]=(conditions.instances || conditions).map(p=>p.id!==pill.id?p:{
      ...p,mechanics,displayLabel:"Nascosto · Furtività "+camouflage.base,
      effectDetail:"Mimetizzazione finita. Percezione contro Furtività "+camouflage.base+". Il primo attacco rivela la posizione."
    });
  }
  return Object.keys(instancesByTarget).length?{type:"condition:set-instances",instancesByTarget}:null;
}
