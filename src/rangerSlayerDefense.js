import { ID } from "./constants.js";
import { PREY, SLAYER } from "./rangerHorizon.js";

export const DEFENSE=SLAYER+"-difesa-soprannaturale";
export const PREY_NOTE="Difesa Soprannaturale · +1d6";

export const COUNTER=SLAYER+"-contrattacco-dell-uccisore";
export function defendedPrey(item,feature=DEFENSE) {
  const meta=item?.metadata?.[ID+"/meta"];
  const card=meta?.initiativeCard;
  if (!card?.characterBuild?.some?.(c=>c.classId==="ranger" && c.subclassId===SLAYER && c.level>=(feature===COUNTER?15:7))) return "";
  if (card.classFeaturesConfigured && ![PREY,feature].every(id=>card.enabledClassFeatureIds?.includes(id))) return "";
  const mark=meta?.classFeatureState?.instances?.find?.(i=>i.featureId===PREY && i.instanceId && i.active!==false);
  return mark?.targetIds?.[0] || "";
}

export function preySaveNote(item,sourceId) {
  return sourceId && sourceId===defendedPrey(item) ? PREY_NOTE : "";
}
