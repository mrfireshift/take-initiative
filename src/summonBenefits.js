import {ID} from "./constants.js";
import {getEnabledClassFeatures} from "./classFeatureCatalog.js";
import {MIGHTY_SUMMONER} from "./druidOptions.js";
import {DURABLE_SUMMONS,THRALLS} from "./wizardOptions.js";
import {thrallLevel} from "./wizardThralls.js";
import {proficiencyBonusForLevel,totalCharacterLevel} from "./abilityModifiersCore.js";
import {buildEffectsMutationPlan,EFFECTS_MUTATION_CONDITION_VERSION} from "./effectsMutationCore.js";
import {planMaxHpChange} from "./maxHpModifierCore.js";

// Derive benefits from the source at commit. A saved composition never grants a feature.
export function summonBenefits(caster) {
  const card=caster?.metadata?.[ID+"/meta"]?.initiativeCard;
  const enabled=new Set(getEnabledClassFeatures(card).map(f=>f.id));
  const level=thrallLevel(card);
  return {level,bonus:level?proficiencyBonusForLevel(totalCharacterLevel(card.characterBuild)):0,
    durable:enabled.has(DURABLE_SUMMONS),mighty:enabled.has(MIGHTY_SUMMONER)};
}

export function grantSummonBenefits(actor,id,row,caster,features) {
  const undead=row.type==="undead";
  if(!undead && row.type!=="construct" && features.durable)actor.tempHp=Math.max(30,actor.tempHp || 0);
  const shepherd=features.mighty && ["beast","fey"].includes(row.type);
  if(!shepherd && !(undead && features.level))return;
  const effectId=shepherd?MIGHTY_SUMMONER:THRALLS;
  const amount=shepherd?2*row.dice:features.level;
  const mechanics=amount?{maxHp:{amount,raisesCurrent:true,stack:effectId}}:{};
  if(undead)mechanics.thrallBonus=features.bonus;
  const op={type:"condition:add",targetIds:[id],instanceIds:{[id]:crypto.randomUUID()},
    conditionName:shepherd?"Evocatore Possente":"Servitori Non Morti",
    options:{sourceId:caster.id,sourceName:caster.name,effectId,type:"class-feature",expiry:{mode:"manual"},
      manualRemoval:true,mechanics,...(undead?{effectDetail:"PF massimi +"+amount+" · Danni con armi +"+features.bonus}:{})}};
  const instances=buildEffectsMutationPlan([{id}],[op]).changes[0].after.conditions;
  actor.conditions={version:EFFECTS_MUTATION_CONDITION_VERSION,instances};
  const hp=planMaxHpChange({afterInstances:instances,state:actor});
  if(hp)Object.assign(actor,{hp:hp.hp,hpMax:hp.hpMax});
}
