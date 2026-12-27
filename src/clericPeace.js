import { ID } from "./constants.js";
import { PEACE_BOND } from "./clericOptions.js";

function bonds(item) {
  const conditions=item?.metadata?.[ID+"/meta"]?.conditions;
  return (Array.isArray(conditions)?conditions:conditions?.instances || []).filter(c=>
    c.effectId===PEACE_BOND && c.active!==false && c.parentEffectId && c.sourceId);
}

export function sharedBond(first,second,distance,protect=false) {
  if (!first?.id || !second?.id || first.id===second.id || typeof distance!=="function") return null;
  for (const link of bonds(first)) {
    if (protect && !link.mechanics?.protectiveBond) continue;
    if (!bonds(second).some(c=>c.parentEffectId===link.parentEffectId && c.sourceId===link.sourceId)) continue;
    const meters=distance(first,second);
    if (Number.isFinite(meters) && meters<=(link.mechanics?.bondMeters===18 ? 18 : 9)) return link;
  }
  return null;
}

export function bondHint(actor,items,distance) {
  if (bonds(actor).length && items.some(other=>sharedBond(actor,other,distance)))
    return "Legame Incoraggiante · +1d4 se non usato in questo turno.";
  return "";
}
