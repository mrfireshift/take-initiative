import { ID } from "./constants.js";
import { activeClassFeatureInstances } from "./classFeatureCore.js";
import { WILD_SURGE } from "./barbarianWild.js";

export function wildWeapons(card) {
  return (card?.quickActions || []).filter(a=>a.kind==="attack" && !a.source && !a.save &&
    a.monkWeapon!=="unarmed" && a.components?.length);
}

// Both attacks exist only while this particular roll and its parent Rage are active.
export function infusedWeapon(item,card,round) {
  const state=item?.metadata?.[ID+"/meta"]?.classFeatureState;
  const active=activeClassFeatureInstances(state,round);
  const surge=active.find(i=>i.featureId===WILD_SURGE && i.choiceId==="4" && i.wildWeaponId);
  if (!surge || !active.some(i=>i.featureId==="barbaro-ira" && i.instanceId===surge.parentInstanceId)) return null;
  const action=wildWeapons(card).find(a=>a.id===surge.wildWeaponId);
  if (!action) return null;
  const base={...action,magical:true,components:action.components.map(c=>({...c,type:"force"}))};
  const thrown={...base,id:"wild-throw-"+surge.instanceId.slice(-72),label:action.label.slice(0,44)+" · Lancio",
    range:"ranged",rangeFeet:{normal:20,long:60},reachFeet:undefined,magicArrow:false,fightingStyle:"thrown"};
  return {base,thrown};
}
