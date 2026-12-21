import { ID } from "./constants.js";

export const ELDRITCH_STRIKE="guerriero-cavaliere-mistico-colpo-mistico";
export const STRIKE_NOTE="Svantaggio al TS · Colpo Mistico";

// Keep each knight's deadline and use independent of other knights on the same target.
export function eldritchMarks(item) {
  const value=item?.metadata?.[ID+"/meta"]?.conditions;
  const list=Array.isArray(value)?value:value?.instances;
  return Array.isArray(list)?list.filter(i=>i?.effectId===ELDRITCH_STRIKE && i.active!==false && i.sourceId && i.id):[];
}

export function spendEldritchMark(item,casterId) {
  const removals=eldritchMarks(item).filter(i=>i.sourceId===casterId).map(i=>({itemId:item.id,instanceId:i.id}));
  return removals.length?[{type:"condition:remove-instances",removals}]:[];
}
