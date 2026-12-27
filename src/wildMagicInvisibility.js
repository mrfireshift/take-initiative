import { ID } from "./constants.js";

export function surgeVeil(instance) {
  return instance?.active!==false && !!instance?.id &&
    (instance.effectId==="wild-magic-69-70" || instance.effectId==="wild-magic-89-90");
}

// The bearer ends only its own effects. Identically named spells on this token survive.
export function endSurgeVeil(item) {
  const conditions=item?.metadata?.[ID+"/meta"]?.conditions;
  const removals=(Array.isArray(conditions)?conditions:conditions?.instances || []).filter(surgeVeil)
    .map(c=>({itemId:item.id,instanceId:c.id}));
  return removals.length ? [{type:"condition:remove-instances",removals,targetIds:[item.id]}] : [];
}
