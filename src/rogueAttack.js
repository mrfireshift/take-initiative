import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { AUDACITY } from "./rogueOptions.js";
import { distracted } from "./arcaneTrickster.js";
import { explorerAdvantage } from "./rangerRevised.js";
import { assassinView } from "./rogueAssassin.js";
import { attackAdvantageBlock } from "./attackAdvantageBlock.js";
import { studied } from "./rogueInquisitive.js";
import { ID } from "./constants.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { consumedAdvantagePills, hiddenPills } from "./attackAdvantagePillsCore.js";
import { beyondDeath } from "./zealot.js";

export const SNEAK="ladro-attacco-furtivo";
const meta=item=>item?.metadata?.[ID+"/meta"] || {};
function side(item) {
  const attitude=meta(item).attitude;
  return attitude==="pc" || attitude==="ally" ? 1 : attitude==="enemy" ? -1 : 0;
}

export function sneakRollError(option,amount,outcome) {
  if (option?.id!==SNEAK) return "";
  const count=Number(/^(\d+)d6$/.exec(option.dice)?.[1])*(outcome==="critical"?2:1);
  if (!count) return "";
  const n=Number(amount);
  return Number.isInteger(n) && n>=count && n<=6*count?"":"Attacco Furtivo · indica il tiro di "+count+"d6.";
}

// The table decides advantage after all sources cancel. Another enemy of the target need not be the rogue's ally.
export function sneakHint(attack,source,target,items=[],distance,turnState=null) {
  const notes=[];
  if (!attack.sneakWeapon) notes.push("Verifica l’arma accurata o a distanza.");
  const advantages=consumedAdvantagePills({attackerItem:source,targetItem:target,items}).map(p=>p.name);
  if (hiddenPills(source).length) advantages.push("Nascosto");
  if (distracted(target,source)) advantages.push("Ingannatore Versatile");
  if (hasEffectiveCondition(meta(target).conditions?.instances ?? meta(target).conditions,"Maestro di Imboscate"))
    advantages.push("Maestro di Imboscate");
  if (explorerAdvantage(source,target,turnState)) advantages.push("Esploratore Nato");
  if (assassinView(source,target,turnState)) advantages.push("Assassinare");
  const blocked=attackAdvantageBlock(target);
  if (!blocked && advantages.length) notes.push("Vantaggio da verificare · "+advantages.join(", ")+".");
  const near=side(target) && typeof distance==="function" && items.find(item=>{
    if (!item?.id || item.id===source.id || item.id===target.id || side(item)!==-side(target)) return false;
    const m=meta(item),pills=m.conditions?.instances ?? m.conditions;
    if (hasEffectiveCondition(pills,"Incapacitato") || hasEffectiveCondition(pills,"Morto")
      || (Number.isFinite(m.hp) && m.hp<=0 && !beyondDeath(m))) return false;
    const meters=distance(item,target);
    return Number.isFinite(meters) && meters>=0 && meters<=1.5;
  });
  if (near) notes.push("Nemico del bersaglio entro 1,5 m · "+(near.name || "presente")+".");
  const card=meta(source).initiativeCard;
  const duel=target && items.some(item=>item.id===target.id) && typeof distance==="function" && card?.characterBuild?.some(c=>c.subclassId==="ladro-spadaccino")
    && getEnabledClassFeatures(card).some(f=>f.id===AUDACITY)
    && items.every(item=>{
      if (item.id===source.id || item.id===target.id) return true;
      const meters=distance(source,item);
      return Number.isFinite(meters) && meters>1.5;
    }) ? distance(source,target):null;
  if (Number.isFinite(duel) && duel>=0 && duel<=1.5)
    notes.push("Audacia del Fanfarone · solo il bersaglio entro 1,5 m da te. Furtivo se non hai svantaggio.");
  else if (studied(source,target,turnState?.round)) notes.push("Combattimento Intuitivo · Furtivo anche senza vantaggio se non hai svantaggio.");
  else notes.push(near?"Conferma l’assenza di svantaggio.":blocked?"Per il Furtivo serve un altro nemico entro 1,5 m senza svantaggio al tiro.":"Serve vantaggio o un altro nemico non incapacitato entro 1,5 m dal bersaglio senza svantaggio al tiro.");
  return notes.join(" ");
}
