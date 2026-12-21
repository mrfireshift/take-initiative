import { paladinTargetType } from "./paladinSense.js";

export const SMITE="paladino-punizione-divina";
export const IMPROVED_SMITE=SMITE+"-migliorata";

export function thrownMeleeWeapon(rider,attack) {
  return rider.id===IMPROVED_SMITE && attack.range==="ranged" && attack.fightingStyle==="thrown" && attack.sneakWeapon!=="ranged";
}

export function smiteTarget(target) {
  const type=paladinTargetType(target);
  return type ? ["undead","fiend"].includes(type) : null;
}

export function smiteRollError(option,request,outcome) {
  if (option.id!==SMITE && option.id!==IMPROVED_SMITE) return "";
  if (option.smiteBonus===false && request.bonus) return "Il bersaglio non è un non morto o un immondo.";
  const bonus=option.smiteBonus ?? request.bonus===true;
  const dice=option.id===IMPROVED_SMITE?option.dice:(bonus?option.bonus.diceBySlot:option.diceBySlot)[request.slotLevel];
  if (!dice) return "";
  const count=Number(dice.split("d")[0])*(outcome==="critical"?2:1);
  const amount=Number(request.amount);
  return Number.isInteger(amount) && amount>=count && amount<=count*8 ? "" :
    option.label+" · indica il tiro di "+count+"d8.";
}
