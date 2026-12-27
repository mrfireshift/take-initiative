import { ID } from "./constants.js";
import { classFeatureResourceStatus, getClassFeatureResourcePool, getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { sorcererOriginSpells } from "./subclassSpellsCatalog.js";

const poolId="stregone-punti-stregoneria";
// Among the original grants and eligible replacements, these consume material.
const consumed=new Set(["divination","legend-lore"]);

export function psionicCost({caster,spellId,slotLevel,action,operationId,reserved=0,ritual=false}) {
  const meta=caster?.metadata?.[ID+"/meta"];
  const card=meta?.initiativeCard;
  if (!caster?.id || ritual || ["free","uses"].includes(action?.cost) ||
      !card?.characterBuild?.some(c=>c.classId==="stregone" && c.subclassId==="stregone-mente-aberrante" && c.level>=6) ||
      !getEnabledClassFeatures(card).some(f=>f.id==="stregone-mente-aberrante-stregoneria-psionica")) return null;
  const level=sorcererOriginSpells(card).find(row=>row.spellId===spellId)?.level;
  if (!(level>0) || Number(slotLevel ?? level)!==level) return null;
  const cost={resourceCosts:[{poolId,amount:level+reserved}]};
  if (!classFeatureResourceStatus(cost,card,meta.classFeatureState).ready) return null;
  return {slotLevel:level,unseenCast:!consumed.has(spellId),
    spent:level+(level===1?" punto":" punti")+" · Stregoneria Psionica",
    operation:{type:"class-feature:adjust-resource",sourceId:caster.id,operationId:operationId+":psionic",
      pool:getClassFeatureResourcePool(poolId),characterBuild:card.characterBuild,
      abilityModifiers:card.abilityModifiers,adjustment:{delta:-level},requireAvailable:true}};
}
