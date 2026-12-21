import { ID } from "./constants.js";
import { conditionKey } from "./conditionRulesCore.js";
import { isDiseaseInstance } from "./cleanseSpellRules.js";

export function layOnHandsChoices(item) {
  const conditions=item?.metadata?.[ID+"/meta"]?.conditions;
  const list=Array.isArray(conditions)?conditions:conditions?.instances;
  return (Array.isArray(list)?list:[]).filter(c=>c?.id && c.active!==false &&
    (isDiseaseInstance(c) || conditionKey(c)==="avvelenato"));
}

// The attack console passes only a count. Never guess which of several effects to end.
// An explicit empty list spends points for an effect handled entirely at the table.
export function layOnHandsRemovals(item,count,chosen) {
  const available=new Set(layOnHandsChoices(item).map(c=>c.id));
  if (chosen===undefined && available.size && count!==available.size)
    throw new Error("Scegli gli effetti in Capacità → Imposizione delle Mani.");
  const ids=chosen===undefined?[...available]:chosen;
  if (!Array.isArray(ids) || (ids.length && ids.length!==count) || new Set(ids).size!==ids.length ||
    ids.some(id=>!available.has(id))) throw new Error("Verifica gli effetti selezionati sul bersaglio.");
  return ids.map(instanceId=>({itemId:item.id,instanceId}));
}
