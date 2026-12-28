import { ID } from "./constants.js";
import { magicSchool } from "./barbarianWild.js";
import { getClassFeatureResourcePool } from "./classFeatureCatalog.js";
import { TRANSPOSITION_POOL, hasTransposition } from "./wizardOptions.js";

// Casting is the trigger, regardless of spell list, slot payment, or the attack's outcome.
// For a readied spell this belongs to preparation, never to the subsequent release.
export function transpositionRecharge(item,spell) {
  const meta=item?.metadata?.[ID+"/meta"];
  if (meta?.classFeatureState?.resources?.[TRANSPOSITION_POOL]?.current!==0 ||
      !hasTransposition(meta.initiativeCard) || !(spell?.level>=1) || magicSchool(spell)!=="Evocazione") return null;
  return {type:"class-feature:adjust-resource",operationId:"transposition:"+item.id+":"+Date.now().toString(36),
    sourceId:item.id,pool:getClassFeatureResourcePool(TRANSPOSITION_POOL),characterBuild:meta.initiativeCard.characterBuild,
    adjustment:{current:1},expectedTransposition:0};
}
