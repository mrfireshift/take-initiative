import { characterClassLevel, classFeatureResourceEntries } from "./classFeatureCore.js";
import { CLASS_FEATURE_RESOURCE_POOL_BY_ID } from "./classFeatureCatalog.js";
import { abilitySaveDC } from "./abilityModifiersCore.js";
import { martialArtsDie } from "./pcAttackActivationCatalog.js";

export const KI_POOL = "monaco-punti-ki";
const kiTracker = [{ trackedResourcePoolIds:[KI_POOL] }];

export function monkSummary(profile, state) {
  const build = profile?.characterBuild;
  const level = characterClassLevel(build, "monaco");
  if (!level) return null;
  const [{ current, maximum }] = classFeatureResourceEntries(state, kiTracker, CLASS_FEATURE_RESOURCE_POOL_BY_ID, build);
  return { level, die:martialArtsDie(build), current, maximum, dc:level >= 2 ? abilitySaveDC(profile, "wis") : null };
}
