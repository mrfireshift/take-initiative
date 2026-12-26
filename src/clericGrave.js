import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { MORTALITY } from "./clericOptions.js";

export function circleOfMortality(card) {
  return !!card?.characterBuild?.some(c=>c.subclassId==="chierico-dominio-della-tomba")
    && getEnabledClassFeatures(card).some(f=>f.id===MORTALITY);
}
