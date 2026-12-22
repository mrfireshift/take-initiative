import { sacredWeaponOptions } from "./sacredWeapon.js";
import { kenseiWeapon } from "./monkKensei.js";
import { SHARPEN } from "./monkOptions.js";
import { classActionTurn, monkBonusPlan } from "./monkTurn.js";

export function weaponTurnBlocker(item, turnState, featureId) {
  if (!turnState?.order?.length) return "";
  if (featureId===SHARPEN) return monkBonusPlan(item,turnState,featureId)?.reason || "";
  try {
    classActionTurn(item,turnState,featureId);
    return "";
  } catch (error) {
    return error.message;
  }
}

// Only an active instance may be ended. A missing actor has no sheet to configure.
export function weaponForm(feature, state, card, actions) {
  const instance = state.active?.[feature.id]?.[0];
  if (instance) return {kind:"end",label:"Termina",fields:[],instanceId:instance.instanceId};
  if (!card) return {kind:"reference",fields:[],label:"",note:"Serve la scheda del PG per scegliere l’arma."};
  const sharpen = feature.id===SHARPEN;
  const weapons = sharpen
    ? actions.filter(a=>a?.kind==="attack" && a.id && !a.kenseiFixed && kenseiWeapon(a,card))
    : sacredWeaponOptions({quickActions:actions});
  if (!weapons.length) return {
    kind:"sheet",label:"Configura in scheda",configureFeatureId:feature.id,fields:[],
    note:sharpen ? "Associa un’arma da kensei senza bonus magico a tiro e danni in Modifica → Attacchi."
      : "Aggiungi un’arma in Modifica → Attacchi o scegli l’arma al tavolo nella scheda."
  };
  const fields = [{
    id:sharpen?"weaponId":"choiceId",type:"select",label:sharpen?"Arma da affilare":"Arma da consacrare",
    required:true,options:[{value:"",label:"Scegli l’arma…"},...weapons.map(a=>({value:a.id,label:a.label}))]
  }];
  const pool = state.resources?.[feature.id]?.[0];
  const available = pool?.unlimited ? 3 : pool?.current;
  if (sharpen) {
    const limit = Math.min(3,available ?? 0);
    fields.push({id:"value",type:"select",label:"Bonus",required:true,
      options:[{value:"",label:"Scegli i ki…"},...Array.from({length:limit},(_,i)=>({value:String(i+1),label:(i+1)+" ki · +"+(i+1)}))]});
  }
  return {kind:"activate",weapon:true,label:sharpen?"Affila":"Consacra",call:"activateClassFeature",fields,
    note:sharpen?"Il bonus si applica al tiro per colpire e ai danni con l’arma scelta per 1 minuto."
      :"Il bonus di Carisma si applica solo al tiro per colpire con l’arma scelta per 1 minuto.",
    disabledReason:sharpen && !available ? "Nessun punto ki disponibile."
      : available===0 ? "Nessun uso di Incanalare Divinità disponibile." : ""};
}
