import { ID } from "./constants.js";
import { activeClassFeatureInstances, normalizeClassFeatureState, planClassFeatureDeactivation } from "./classFeatureCore.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";

const sub="ladro-indagatore-";
export const STUDY=sub+"combattimento-intuitivo";
const WEAKNESS=sub+"individuare-il-punto-debole";
const meta=item=>item?.metadata?.[ID+"/meta"] || {};

export function studyContest(values) {
  const clean={};
  for (const key of ["insight","deception"]) {
    if (!String(values?.[key]??"").trim() || !Number.isInteger(Number(values[key])))
      throw new Error("Indica i totali di Intuizione e Inganno.");
    clean[key]=Number(values[key]);
  }
  return clean;
}

// A failed contest spends the bonus action but leaves the previous target alone.
export function replaceStudy(state) {
  const prior=normalizeClassFeatureState(state).instances.filter(instance=>instance.featureId===STUDY);
  for (const old of prior) state=planClassFeatureDeactivation(state,old.instanceId).state;
  const operations=prior.length?[{type:"condition:remove-parent-effects",conditionTypes:["class-feature"],
    parentEffectIds:prior.map(instance=>instance.instanceId)}]:[];
  return {state,operations};
}

export function studied(source,target,round) {
  const effects=meta(target).conditions?.instances;
  if (!source?.id || !Array.isArray(effects)) return false;
  const mark=effects.find(c=>c.effectId===STUDY && c.sourceId===source.id && c.active!==false);
  if (!mark) return false;
  return activeClassFeatureInstances(meta(source).classFeatureState,round)
    .some(c=>c.instanceId===mark.parentEffectId && c.featureId===STUDY && c.targetIds.includes(target.id));
}

export function studiedDice(dice,source,target,round) {
  if (!studied(source,target,round) || !getEnabledClassFeatures(meta(source).initiativeCard).some(f=>f.id===WEAKNESS))
    return dice;
  return dice.replace(/^(\d+)d6$/,(_,n)=>(Number(n)+3)+"d6");
}
