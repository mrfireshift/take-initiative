import { ID } from "./constants.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { GIANT, runeActive } from "./runeKnight.js";

// The players roll. A hazard can be seen even when its caster is hidden, or vice versa.
export function classSaveHints(meta) {
  const hints = {};
  const card = meta?.initiativeCard;
  const level = card?.characterBuild?.find(c=>c.classId==="barbaro")?.level;
  const rage = runeActive(meta,"barbaro-ira") && card?.barbarianEquipment!=="heavy";
  const giant = runeActive(meta,GIANT);
  if (rage || giant) hints.str = "vant. ("+[rage && "Ira", giant && "Potenza del Gigante"].filter(Boolean).join(", ")+")";
  if (level>=2 && (!card.classFeaturesConfigured || card.enabledClassFeatureIds?.includes("barbaro-percezione-del-pericolo"))) {
    const pills = meta.conditions?.instances ?? meta.conditions;
    if (!["Accecato","Assordato","Incapacitato","Morto"].some(c=>hasEffectiveCondition(pills,c)))
      hints.dex = "vant. se vedi l’effetto (Percezione del Pericolo)";
  }
  return hints;
}

export function classSaveNote(item,ability) {
  return classSaveHints(item?.metadata?.[ID+"/meta"])[ability] || "";
}
