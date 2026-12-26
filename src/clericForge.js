import { ID } from "./constants.js";
import { FORGE_BLESSING } from "./clericOptions.js";
import { sacredWeaponOptions, TABLE_WEAPON } from "./sacredWeapon.js";

const key=ID+"/meta";
const meta=item=>item?.metadata?.[key];
const blessings=item=>{
  const list=meta(item)?.conditions?.instances ?? meta(item)?.conditions;
  return Array.isArray(list)?list.filter(c=>c?.active!==false && c?.effectId===FORGE_BLESSING):[];
};
export const FORGE_ARMOR="forge:armor";
export function forgeOptions(item) {
  const prior=blessings(item);
  const choices=sacredWeaponOptions(meta(item)?.initiativeCard)
    .filter(a=>!a.magical && !a.pactWeapon && !prior.some(c=>c.mechanics?.forgeWeapon===a.id))
    .map(a=>({id:a.id,label:a.label}));
  if (!prior.some(c=>c.mechanics?.armorClass?.bonus))
    choices.unshift({id:FORGE_ARMOR,label:"Armatura"});
  return [...choices,{id:TABLE_WEAPON,label:"Altro oggetto al tavolo"}];
}
export function forgeBonus(item,action) {
  if (!action?.id || !blessings(item).some(c=>c.mechanics?.forgeWeapon===action.id)) return 0;
  return sacredWeaponOptions(meta(item)?.initiativeCard).some(a=>a.id===action.id && !a.magical && !a.pactWeapon)?1:0;
}
export function forgeEnding(items,sourceId) {
  const removals=items.flatMap(item=>blessings(item).filter(c=>c.sourceId===sourceId)
    .map(c=>({itemId:item.id,instanceId:c.id})));
  return removals.length?[{type:"condition:remove-instances",removals}]:[];
}
export function forgeApplying(source,target,choiceId) {
  if (!target || !choiceId) throw new Error("Scegli chi porta l’oggetto e cosa benedire.");
  if (choiceId===TABLE_WEAPON) return [];
  const choice=forgeOptions(target).find(o=>o.id===choiceId);
  if (!choice) throw new Error("Verifica l’oggetto non magico sulla scheda del portatore.");
  const armor=choiceId===FORGE_ARMOR;
  return [{type:"condition:add",targetIds:[target.id],conditionName:"Benedizione della Forgia",
    options:{sourceId:source.id,sourceName:source.name,effectId:FORGE_BLESSING,type:"class-feature",
      effectDetail:choice.label+(armor?" · CA +1":" · arma magica, +1 al tiro per colpire e ai danni"),
      mechanics:armor?{armorClass:{bonus:1}}:{forgeWeapon:choiceId},
      manualRemoval:true,expiry:{mode:"manual"}}}];
}
