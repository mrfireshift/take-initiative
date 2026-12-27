import { ID } from "./constants.js";
import { classFeatureResourceStatus, getClassFeatureResourcePool, getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { SHADOW_EYES } from "./sorcererOptions.js";

const poolId="stregone-punti-stregoneria";

// The extra sense belongs to one cast. It is not Devil's Sight.
export function shadowCost({caster,spellId,slotLevel,action,operationId,reserved=0}) {
  if (spellId!=="darkness" || Number(slotLevel ?? 2)!==2 || ["free","uses"].includes(action?.cost)) return null;
  const meta=caster?.metadata?.[ID+"/meta"];
  const card=meta?.initiativeCard;
  if (!caster?.id || !card?.characterBuild?.some(c=>c.classId==="stregone" && c.level>=3) ||
      !getEnabledClassFeatures(card).some(f=>f.id===SHADOW_EYES)) return null;
  const cost={resourceCosts:[{poolId,amount:2+reserved}]};
  if (!classFeatureResourceStatus(cost,card,meta.classFeatureState).ready) return null;
  return {slotLevel:2,spent:"2 punti · Occhi dell’Oscuro",castContext:{shadowDarkness:caster.id},
    operation:{type:"class-feature:adjust-resource",sourceId:caster.id,operationId:operationId+":shadow",
      pool:getClassFeatureResourcePool(poolId),characterBuild:card.characterBuild,
      abilityModifiers:card.abilityModifiers,adjustment:{delta:-2},requireAvailable:true}};
}
