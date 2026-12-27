import { ID } from "./constants.js";
import { STARRY, STAR_ARROW } from "./druidOptions.js";
import { activeClassFeatureInstances } from "./classFeatureCore.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { abilityModifier, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";

export function constellation(item,round) {
  const meta=item?.metadata?.[ID+"/meta"];
  const active=meta?.classFeatureState?.instances?.some(i=>i.featureId===STARRY);
  if (!active) return null;
  const form=activeClassFeatureInstances(meta.classFeatureState,round).find(i=>i.featureId===STARRY);
  const pills=meta.conditions?.instances ?? meta.conditions;
  if (!form || !Array.isArray(pills) || !pills.some(c=>c.effectId===STARRY && c.active!==false &&
    c.parentEffectId===form.instanceId && (!c.choiceId || c.choiceId===form.choiceId))) return null;
  return form;
}

export function starArrow(item,turnState) {
  if (constellation(item,turnState?.round)?.choiceId!=="arciere") return null;
  const card=item.metadata[ID+"/meta"].initiativeCard;
  const level=card?.characterBuild?.find(c=>c.classId==="druido")?.level;
  const mod=abilityModifier(card?.abilityModifiers,"wis");
  if (!(level>=2) || mod===null || !getEnabledClassFeatures(card).some(f=>f.id===STARRY)) return null;
  const formula=(level>=10?"2d8":"1d8")+(mod?(mod>0?"+":"")+mod:"");
  return {id:STAR_ARROW,kind:"attack",label:"Arciere · Freccia luminosa",targetMode:"selection",range:"ranged",
    rangeFeet:{normal:60},magical:true,spellAttack:true,attackBonus:proficiencyBonusForLevel(totalCharacterLevel(card.characterBuild))+mod,
    components:[{id:"c1",type:"radiant",formula}]};
}
