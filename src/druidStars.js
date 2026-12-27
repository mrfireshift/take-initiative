import { ID } from "./constants.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { initiativeTurnCreatureId } from "./reactionTrackerCore.js";
import { hasMoved } from "./rogueAim.js";
import { STARRY, TWINKLING, STAR_ARROW } from "./druidOptions.js";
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

export function starChangeTurn(item,turn,instanceId) {
  const key=currentInitiativeTurnKey(turn);
  const form=constellation(item,turn?.round);
  if (!key || !form || form.instanceId!==instanceId || form.startedTurnKey===key || initiativeTurnCreatureId(turn)!==item.id) return "";
  const meta=item.metadata[ID+"/meta"];
  const state=meta.pcAttackState,actions=state?.monkTurn;
  if (state?.starChangeTurn===key || state?.lastAttack?.turnKey===key || state?.turnActions?.turnKey===key ||
      hasMoved(item,key) || (actions?.turnKey===key && (actions.attacks || actions.bonus || actions.actionFeature || actions.surgeAttacks))) return "";
  const enabled=getEnabledClassFeatures(meta.initiativeCard);
  return [STARRY,TWINKLING].every(id=>enabled.some(f=>f.id===id)) ? key : "";
}

function dragonLevel(item) {
  if (constellation(item)?.choiceId!=="drago") return 0;
  const card=item.metadata[ID+"/meta"].initiativeCard;
  if (!getEnabledClassFeatures(card).some(f=>f.id===STARRY)) return 0;
  return card.characterBuild.find(c=>c.classId==="druido")?.level || 0;
}

export function dragonFlight(item) {
  return dragonLevel(item)>=10 ? {modes:{fly:{grantMeters:6}}} : null;
}

export function dragonConcentration(item,hint=null) {
  if (dragonLevel(item)<2) return hint;
  return {bonus:hint?.bonus ?? null,roll:["d20 minimo 10",hint?.roll].filter(Boolean).join(" · "),
    reason:["Drago · puoi trattare un risultato inferiore a 10 come 10.",hint?.reason].filter(Boolean).join(" ")};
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
