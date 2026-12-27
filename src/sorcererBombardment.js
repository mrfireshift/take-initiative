import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { BOMBARDMENT } from "./sorcererOptions.js";

export function hasBombardment(card) {
  return !!card?.characterBuild?.some(c=>c.subclassId==="stregone-magia-selvaggia" && c.level>=18) &&
    getEnabledClassFeatures(card).some(f=>f.id===BOMBARDMENT);
}
