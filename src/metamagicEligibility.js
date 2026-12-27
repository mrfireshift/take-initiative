import { ID } from "./constants.js";

// Keep the turn notice independent of the spell catalog until a caster needs it.
export function mayUseMetamagic(caster) {
  const card=caster?.metadata?.[ID+"/meta"]?.initiativeCard;
  return card?.characterBuild?.some(c=>c.classId==="stregone") ||
    card?.feats?.some(f=>f.id==="adepto-di-metamagia");
}

// An effect instance belongs to a condition. Its parent (or the zone's instance) is the casting.
export function reminderCastingId(resolution) {
  if (!/\d*d\d+/i.test(resolution?.damage?.dice || "")) return "";
  return resolution.effect?.parentEffectId ||
    (resolution.activation?.kind==="zone" ? resolution.activation.instanceId : "") || "";
}
