import { retaliationDamage, retaliationWardText } from "./wizardWardDamage.js";
import { ID } from "./constants.js";
import { EMISSARY } from "./paladinRedemption.js";
import { emissaryProtects } from "./redemptionEmissary.js";
import { attackDefensesFor, damageDefenseFor, damageDefensesForItem } from "./damageDefensesCore.js";

const key=ID+"/meta";

// Damage received includes temporary HP and excludes prevented damage. A save is never a hit.
export function emissaryReturn(item,attacker,outcome,received,wards=null) {
  if (!["hit","critical"].includes(outcome) || !(received>=2) || !emissaryProtects(item,attacker)) return null;
  const meta=attacker.metadata?.[key];
  const known=Number.isFinite(meta?.hp) && meta.hpMax>0;
  const defenses=attackDefensesFor(damageDefensesForItem(attacker,key),null,attacker,key,[],item);
  const returned=retaliationDamage(known?wards:null,attacker,Math.floor(received/2),damageDefenseFor(defenses,"radiant"));
  return {id:attacker.id,sourceId:item.id,featureId:EMISSARY,...returned,manual:!known,
    text:"Emissario di Redenzione · "+(item.name || item.id)+" · "+returned.damage+(returned.damage===1?" danno radioso a ":" danni radiosi a ")+
      (attacker.name || attacker.id)+(known?retaliationWardText(returned):" (PF al tavolo)")};
}
