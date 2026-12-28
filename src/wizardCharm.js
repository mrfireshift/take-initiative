import { ID } from "./constants.js";
import { classSpellDC } from "./abilityModifiersCore.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { pcAttackTargetConditionImmune } from "./pcAttackCore.js";
import { creatureKey } from "./redemptionEmissary.js";

const meta=item=>item?.metadata?.[ID+"/meta"] || {};
export function charmSaveLabel(card) {
  const dc=classSpellDC(card,"int");
  return "TS Saggezza"+(dc!=null?" CD "+dc:"");
}

export function charmBlock(wizard,attacker,distance) {
  if (!attacker?.id || attacker.id===wizard?.id || attacker.attachedTo || attacker.layer!=="CHARACTER")
    return "Seleziona l’attaccante.";
  const meters=distance?.(wizard,attacker);
  if (!Number.isFinite(meters) || meters<0 || meters>9) return "L’attaccante deve essere entro 9 m.";
  const conditions=meta(wizard).conditions;
  if (hasEffectiveCondition(conditions?.instances ?? conditions,"Accecato")) return "Devi vedere l’attaccante.";
  if (pcAttackTargetConditionImmune(attacker,"Affascinato",wizard)) return "L’attaccante è immune al fascino.";
  if (meta(wizard).instinctiveCharmExcluded?.includes(creatureKey(attacker))) return "Ha già superato il TS. Attendi il riposo lungo.";
  return "";
}

export function charmReach(attack) {
  const feet=attack.range==="melee" ? attack.reachFeet || 5 : attack.rangeFeet?.long || attack.rangeFeet?.normal;
  return Number.isFinite(feet) && feet>0 ? feet*0.3 : null;
}

// Distance is from the attacker, including allies. A tie is the attacker's choice.
export function charmTargets(wizard,attacker,items,distance,reach) {
  let nearest=Infinity;
  const choices=[];
  for (const item of items) {
    if (!item.id || item.id===wizard.id || item.id===attacker.id || item.layer!=="CHARACTER" || item.attachedTo) continue;
    const meters=distance(attacker,item);
    if (!Number.isFinite(meters) || meters<0 || meters>nearest || (reach!=null && meters>reach)) continue;
    if (meters<nearest) choices.length=0;
    nearest=meters;
    choices.push({id:item.id,name:item.name || item.id});
  }
  return choices;
}
