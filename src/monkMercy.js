import { ID } from "./constants.js";
import { abilityModifier } from "./abilityModifiersCore.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { conditionKey } from "./conditionRulesCore.js";
import { isDiseaseInstance } from "./cleanseSpellRules.js";
import { creatureIsDead, planStabilizeTarget } from "./stabilizeSpellRules.js";
import { HEALING, TOUCH, MERCY_FLURRY, ULTIMATE } from "./monkOptions.js";
import { monkSummary } from "./monkCore.js";
import { kiActionTurn, monkAttackPlan } from "./monkTurn.js";

const meta = item => item.metadata?.[ID+"/meta"] || {};
const eligible = new Set(["accecato","assordato","paralizzato","avvelenato","stordito"]);
const active = card => new Set(getEnabledClassFeatures(card).map(f=>f.id));

export function mercyActivation(base,card,mode) {
  const enabled = active(card);
  return {...base,...(mode==="flurry" && enabled.has(MERCY_FLURRY) ? {cost:[]} : {}),
    ...(enabled.has(TOUCH) ? {choices:[
      {id:"damage",label:"Solo danni",effect:{}},
      {id:"poison",label:"Anche Avvelenato",effect:{condition:"Avvelenato",
        expiry:{mode:"turn-end",actor:"source",remaining:1,anchor:"next-turn"}}},
    ]} : {})};
}

export function mercyChoices(item) {
  const {conditions} = meta(item);
  return (Array.isArray(conditions)?conditions:conditions?.instances || []).filter(c=>
    c?.id && c.active!==false && (eligible.has(conditionKey(c)) || isDiseaseInstance(c)));
}

// A replacement is one of the two strikes, even when no attack roll is made.
// The first replacement can start and pay for Flurry in exactly the same way as a strike.
export function mercyPlan(source,target,turn,{featureId,roll,flurry,removeId,withinDay}) {
  const card = meta(source).initiativeCard;
  const enabled = active(card);
  const revive = featureId===ULTIMATE;
  if (!enabled.has(featureId) || !(revive || featureId===HEALING)) throw new Error("Capacità non disponibile.");
  const wis = abilityModifier(card.abilityModifiers,"wis");
  if (wis===null) throw new Error("Indica il modificatore di Saggezza.");
  const die = revive ? "4d10" : monkSummary(card).die;
  const [min,sides] = die.split("d").map(Number);
  if (!Number.isInteger(roll) || roll<min || roll>min*sides) throw new Error("Indica il risultato di "+die+".");
  const amount = Math.max(0,roll+wis);
  const choices = mercyChoices(target);
  let removals = [];
  if (revive) {
    if (!withinDay || flurry || !amount || source.id===target.id) throw new Error("Conferma una creatura morta da non più di 24 ore.");
    const back = planStabilizeTarget({spellId:"revivify",item:target});
    if (back.error) throw new Error(back.error);
    removals = [...new Set([...back.removeInstanceIds,...choices.filter(c=>eligible.has(conditionKey(c))).map(c=>c.id)])];
  } else {
    if (creatureIsDead(meta(target))) throw new Error("La creatura è morta.");
    if (removeId) {
      if (!enabled.has(TOUCH) || !choices.some(c=>c.id===removeId)) throw new Error("Effetto non valido per Tocco del Medico.");
      removals.push(removeId);
    }
  }
  if (flurry) {
    const plan = monkAttackPlan(source,turn,{monkWeapon:"unarmed"},"flurry");
    if (plan.reason) throw new Error(plan.reason);
    if (plan.next.mercyHeal && !enabled.has(MERCY_FLURRY)) throw new Error("Solo una cura per Raffica prima dell’11°.");
    return {amount,removals,ki:plan.spend?1:0,next:{...plan.next,mercyHeal:true}};
  }
  const state = kiActionTurn(source,turn) || monkAttackPlan(source,turn,null,"").next;
  return {amount,removals,ki:revive?5:1,next:state && {...state,immediate:false}};
}
