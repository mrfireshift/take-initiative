import { ID } from "./constants.js";
import { ORDER_WRATH, graveSide } from "./clericOptions.js";

const meta=item=>item?.metadata?.[ID+"/meta"];
export function wrathOnHit(actor,target,outcome) {
  if (!["hit","critical"].includes(outcome) || !actor?.id || !target?.id) return [];
  const side=graveSide(meta(actor)?.attitude);
  if (!side) return [];
  const list=meta(target)?.conditions;
  return (Array.isArray(list)?list:list?.instances || []).filter(c=>c.effectId===ORDER_WRATH && c.active!==false &&
    c.sourceId && c.sourceId!==actor.id && c.mechanics?.orderSide===side);
}

export async function spellWrath(actor,target,outcome,ask) {
  const [effect]=wrathOnHit(actor,target,outcome);
  if (!effect) return null;
  const dice=outcome==="critical" ? 4 : 2;
  const value=await ask?.({title:"Ira dell’Ordine",action:"Applica",targetIds:[target.id],
    field:{label:(target.name || "Bersaglio")+" · "+dice+"d8 psichici",integer:true,min:dice,max:dice*8}});
  if (value==null) return {reason:"Ira dell’Ordine annullata."};
  const result=wrathDamage(actor,target,outcome,{id:effect.id,amount:Number(value)});
  if (result.reason) return result;
  return {amount:result.amount,operation:{type:"condition:remove-instances",targetIds:[target.id],removals:result.removals}};
}

export function wrathDamage(actor,target,outcome,roll) {
  const pills=wrathOnHit(actor,target,outcome);
  if (!pills.length) return roll ? {reason:"Ira dell’Ordine non più disponibile."} : {};
  if (roll?.id!==pills[0].id || !Number.isInteger(roll.amount) || roll.amount<(outcome==="critical"?4:2) || roll.amount>(outcome==="critical"?32:16))
    return {reason:"Ira dell’Ordine · indica i danni psichici."};
  return {component:{id:"order-wrath",type:"psychic",source:{kind:"class-feature",featureId:ORDER_WRATH,name:"Ira dell’Ordine"}},
    amount:roll.amount,removals:pills.map(p=>({itemId:target.id,instanceId:p.id}))};
}
