import { ID } from "./constants.js";
import { INDOMITABLE } from "./classProgression.js";
import { getEnabledClassFeatures, getClassFeatureResourcePool, classFeatureResourceStatus } from "./classFeatureCatalog.js";

export function indomitableSpend(item) {
  const {initiativeCard:card,classFeatureState} = item?.metadata?.[ID+"/meta"] || {};
  const feature = card && getEnabledClassFeatures(card).find(f=>f.id===INDOMITABLE);
  if (!feature || !classFeatureResourceStatus(feature,card,classFeatureState).ready) return null;
  return {type:"class-feature:adjust-resource",sourceId:item.id,operationId:INDOMITABLE+"-"+item.id,
    pool:getClassFeatureResourcePool(feature.resourceCosts[0].poolId),characterBuild:card.characterBuild,
    adjustment:{delta:-1},requireAvailable:true};
}
