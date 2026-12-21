import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { abilityModifier, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";
import { randomDieValue } from "./diceCore.js";

export function fightingStyles(profile) {
  const styles=new Set();
  for (const feature of getEnabledClassFeatures(profile)) {
    const id=feature.sourceFeatureId || feature.id;
    const suffix=id.split("-stile-di-combattimento-")[1];
    if (suffix) styles.add(suffix);
  }
  return styles;
}

export function defenseAC(profile,base) {
  const ac=Number(base);
  return Number.isInteger(ac) && ac>0 && ac<99 && fightingStyles(profile).has("difesa") ? ac+1 : null;
}

export function unarmedStyleAttacks(card) {
  const str=abilityModifier(card?.abilityModifiers,"str");
  const proficiency=proficiencyBonusForLevel(totalCharacterLevel(card?.characterBuild));
  if (str===null || !proficiency || !fightingStyles(card).has("unarmed-fighting")) return [];
  return [6,8].map(n=>({id:"unarmed-style-"+n,kind:"attack",range:"melee",targetMode:"selection",monkWeapon:"unarmed",
    label:n===6?"Senz’armi · d6":"Senz’armi · d8 senza armi né scudo",attackBonus:str+proficiency,
    components:[{id:"c1",type:"bludgeoning",formula:"1d"+n+(str?(str>0?"+":"")+str:"")}]}));
}

export const styleOptions=[
  ["thrown","thrown-weapon-fighting","Da lancio · attacco a distanza con arma da lancio"],
  ["duel","duellare","Duellare · unica arma da mischia, a una mano"],
  ["off-str","combattere-con-due-armi","Seconda arma · aggiungi For"],
  ["off-dex","combattere-con-due-armi","Seconda arma · aggiungi Des"],
  ["great","combattere-con-armi-possenti","Armi Possenti · a due mani o versatile a due mani"],
];

// An imported weapon may already include the modifier. Apply only the adjustment chosen on this action.
export function fightingStyleDamage(profile,attack) {
  const plain={bonus:0};
  if (!attack?.fightingStyle || attack.source || attack.save || attack.mode || attack.monkWeapon==="unarmed") return plain;
  const option=styleOptions.find(([value])=>value===attack.fightingStyle);
  if (!option || !fightingStyles(profile).has(option[1])) return plain;
  if (option[0]==="thrown") return attack.range==="ranged" ? {bonus:2,note:"Armi da lancio · +2"} : plain;
  if (option[0]==="duel") return {bonus:2,note:"Duellare · +2"};
  if (option[0]==="great") return attack.range==="ranged" ? plain :
    {bonus:0,great:true,note:"Armi Possenti · ritira una volta gli 1 e i 2 dell’arma."};
  const ability=option[0].slice(4);
  const bonus=abilityModifier(profile?.abilityModifiers,ability);
  return bonus===null ? {bonus:0,reason:"Manca il modificatore della seconda arma in Statistiche."}
    : {bonus,ability,note:"Seconda arma · "+(bonus>=0?"+":"")+bonus};
}

export function greatWeaponDice(formula,critical) {
  const parts=/^\s*(\d{0,2})d(4|6|8|10|12)\s*(?:([+−-])\s*(\d{1,2}))?\s*$/iu.exec(formula);
  if (!parts) return null;
  const count=Number(parts[1] || 1)*(critical?2:1);
  if (count<1 || count>40) return null;
  return {count,sides:Number(parts[2]),modifier:Number(parts[4] || 0)*(parts[3]==="+"?1:-1)};
}

export function rollGreatWeapon(formula,critical,roll=randomDieValue) {
  const dice=greatWeaponDice(formula,critical);
  if (!dice) return null;
  const original=Array.from({length:dice.count},()=>roll(dice.sides));
  const final=original.map(n=>n<=2 ? roll(dice.sides) : n);
  return {original,final,total:Math.max(0,final.reduce((sum,n)=>sum+n,dice.modifier))};
}
