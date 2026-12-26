import { abilityModifier, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";
import { ANIMATE_ITEM } from "./bardOptions.js";
import { activeTransformation, transformationPillParts } from "./transformationFormsCore.js";

// Keep the token, its appearance and its card. The existing form restores the object's own HP on exit.
export function animateObject(pill,profile,data) {
  const shape=activeTransformation(data);
  if (!pill || data?.initiativeCard?.bossActionBinding || data?.initiativeCard?.monster ||
      (shape && shape.instance.effectId!==ANIMATE_ITEM))
    throw new Error("Scegli una pedina libera per l’oggetto da animare.");
  const build=profile.characterBuild;
  const level=build.find(row=>row.classId==="bardo").level;
  const bonus=proficiencyBonusForLevel(totalCharacterLevel(build));
  const cha=abilityModifier(profile.abilityModifiers,"cha");
  const attackBonus=build.length===1 && Number.isInteger(profile.spellAttackBonus)?profile.spellAttackBonus
    :cha===null?null:cha+bonus+(profile.otherBonuses?.spellAttackBonus || 0);
  const form={
    name:"Oggetto Danzante",type:"construct",hitPoints:{average:10+5*level},armorClass:16,
    abilities:{str:18,dex:14,con:16,int:4,wis:10,cha:6},speeds:{walk:9,fly:9},hover:true,
    conditionImmunities:["Affascinato","Spaventato","Avvelenato","Indebolimento"],
    damageDefenses:{immunities:["poison","psychic"]},passivePerception:10,
    notes:"Scurovisione 18 m. Forma immutabile. Colpisce un bersaglio visibile entro 1,5 m.",
    actions:[{id:"slam",label:"Schianto di Forza",kind:"attack",range:"melee",attackBonus,
      components:[{id:"force",type:"force",formula:"1d10+"+bonus}]}]
  };
  const {mechanics}=transformationPillParts({form,label:"Creazione Animata",
    template:{kind:"monster-form",keepsMind:false,keepsFeatures:false,canCast:false}});
  pill.mechanics={...pill.mechanics,...mechanics,conditionImmunities:form.conditionImmunities};
}
