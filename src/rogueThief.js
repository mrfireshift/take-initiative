import { STEADY_EYE } from "./rogueOptions.js";
import { ID } from "./constants.js";
import { abilityModifier } from "./abilityModifiersCore.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { resolveConditionSpeed } from "./conditionSpeedCore.js";
import { aimLimitsMovement } from "./rogueAim.js";

export const HANDS="ladro-furfante-mani-veloci";
export const secondStory=features=>features.some(f=>f.id==="ladro-furfante-lavoro-al-secondo-piano");
export function thiefJump(card,features) {
  const dex=abilityModifier(card.abilityModifiers,"dex");
  return secondStory(features) && dex!==null ? dex*3/10 : null;
}

// Use the current mode, never the allowance after Dash. A manual move still needs confirmation.
export function sneakNote(item,turnKey) {
  const meta=item?.metadata?.[ID+"/meta"];
  const card=meta?.initiativeCard;
  if (!card || !getEnabledClassFeatures(card).some(f=>f.id==="ladro-furfante-furtivita-suprema")) return "";
  return halfSpeedNote(meta,card,item,turnKey,"Furtività Suprema","Des (Furtività)");
}

export function steadyEyeNote(item,turnKey) {
  const meta=item?.metadata?.[ID+"/meta"];
  const card=meta?.initiativeCard;
  if (!card || !getEnabledClassFeatures(card).some(f=>f.id===STEADY_EYE)) return "";
  return halfSpeedNote(meta,card,item,turnKey,"Occhio di Lince","Sag (Percezione) e Int (Indagare)");
}

function halfSpeedNote(meta,card,item,turnKey,name,checks) {
  const record=meta.speedCheckMovement;
  const move=turnKey && record?.turnKey===turnKey ? record : null;
  const actions=meta.pcAttackState?.turnActions;
  const conditions=meta.conditions?.instances ?? meta.conditions;
  const speed=aimLimitsMovement(item,turnKey)?0:resolveConditionSpeed(card.speed,Array.isArray(conditions)?conditions:[],
    meta[ID+"/spells"] || [],move?.activeMode || "walk").speedMeters;
  if (!Number.isFinite(speed) || !Number.isFinite(card.speed))
    return name+" · vantaggio su "+checks+" se non superi metà velocità nel turno.";
  const half=speed/2;
  const total=(move?.totalMeters || 0)+(actions?.turnKey===turnKey ? actions?.costMeters || 0 : 0);
  return name+" · "+half.toLocaleString("it")+" m. "+(total>half
    ? "Limite superato nel turno." : "Hai vantaggio su "+checks+" se resti entro questo limite per tutto il turno.");
}

export function hasReflexes(card,conditions=[]) {
  if (!card?.characterBuild?.some(c=>c?.subclassId==="ladro-furfante" && c.level>=17)) return false;
  if (conditions.some(c=>c?.active!==false && /^(sorpreso|surprised)$/i.test(c?.condition))) return false;
  return getEnabledClassFeatures(card).some(f=>f.id==="ladro-furfante-riflessi-da-furfante");
}
