import { ID } from "./constants.js";
import { abilitySaveDC, classSpellDC } from "./abilityModifiersCore.js";
import { activeTransformation, creatureTypeOf, CREATURE_TYPES } from "./transformationFormsCore.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { initiativeTurnCreatureId } from "./reactionTrackerCore.js";

const prefix="paladino-giuramento-";
const devotion=prefix+"di-devozione-incanalare-divinita-scacciare-i-sacrileghi";
const ancients=prefix+"degli-antichi-incanalare-divinita-scacciare-gli-infedeli";
const watchers=prefix+"delle-sentinelle-incanalare-divinita-abiurare-creature-extraplanari";
export const extraplanarTypes=["aberration","celestial","elemental","fey","fiend"];
export const TURN_UNDEAD="chierico-incanalare-divinita-scacciare-non-morti";
const types=new Map([[TURN_UNDEAD,["undead"]],[devotion,["fiend","undead"]],[ancients,["fey","fiend"]],
  [watchers,extraplanarTypes]]);
export const turnsCreatures=id=>types.has(id);

export function withTurning(feature) {
  if (!turnsCreatures(feature.id)) return feature;
  return {...feature,quickActionEligible:false,targetRemovalMode:"single",
    runtimeSupport:{...feature.runtimeSupport,adapter:feature.id===TURN_UNDEAD?"turn-undead":"turn-creatures"},
    effectPlan:{...feature.effectPlan,mechanics:{...feature.effectPlan.mechanics,endsOnDamage:true,
      ...(feature.id!==watchers?{noReactions:true}:{})}}};
}

export function paladinSpellDC(profile) {
  if (profile?.characterBuild?.length===1 && Number.isInteger(profile.spellSaveDC)) return profile.spellSaveDC;
  const dc=abilitySaveDC(profile,"cha");
  return dc===null ? null : dc+(profile.otherBonuses?.spellSaveDC || 0);
}

export function turningNote(featureId,profile) {
  const valid=types.get(featureId);
  if (!valid) return "";
  if (featureId===TURN_UNDEAD) {
    const dc=classSpellDC(profile,"wis");
    return "TS Saggezza"+(dc?" CD "+dc:"")+" · 9 m. Seleziona i non morti che ti vedono o ti sentono e hanno fallito. Escludi quelli distrutti. Il danno libera il singolo bersaglio.";
  }
  const dc=paladinSpellDC(profile);
  return "TS Saggezza"+(dc?" CD "+dc:"")+" · 9 m · "+valid.map(id=>CREATURE_TYPES[id]).join(", ")+
    ". Seleziona solo i fallimenti. Conferma il tipo se ignoto e che la creatura "+
    (featureId===devotion?"ti veda o ti senta.":"ti senta.")+
    " Il danno libera il singolo bersaglio."+(featureId===ancients?" Rivela la vera forma se celata.":"");
}

export function oathTargetType(item) {
  const meta=item?.metadata?.[ID+"/meta"];
  return activeTransformation(meta)?.form.type ||
    creatureTypeOf(meta?.creatureType || meta?.creatureTypeName || meta?.creatureTypeLabel || meta?.initiativeCard?.monster?.type).type;
}

export function checkTurnedTargets(featureId,items) {
  const valid=types.get(featureId);
  if (!valid) return;
  for (const item of items) {
    const meta=item.metadata?.[ID+"/meta"];
    const type=oathTargetType(item);
    if (type && !valid.includes(type)) throw new Error("Selezione con un tipo di creatura non ammesso.");
    const conditions=meta?.conditions?.instances ?? meta?.conditions;
    if (hasEffectiveCondition(conditions,"Assordato") && (![devotion,TURN_UNDEAD].includes(featureId) || hasEffectiveCondition(conditions,"Accecato")))
      throw new Error(featureId===TURN_UNDEAD?"Escludi chi non può percepire il Chierico.":"Escludi chi non può percepire il Paladino.");
  }
}

export function turnedActionBlock(item,turnState,kind="attack") {
  if (!item?.id || !turnState?.order?.length || initiativeTurnCreatureId(turnState)!==item.id ||
    ["dash","dodge","escape"].includes(kind)) return "";
  const conditions=item.metadata?.[ID+"/meta"]?.conditions;
  const list=conditions?.instances ?? conditions;
  return Array.isArray(list) && list.some(c=>c?.active!==false && turnsCreatures(c?.effectId))
    ? "Scacciato · puoi Scattare, liberarti o Schivare se non puoi fuggire." : "";
}
