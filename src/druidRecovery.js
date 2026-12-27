import { characterClassLevel } from "./classFeatureCore.js";
import { classFeatureResourceStatus, getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { spellSlotStatus } from "./spellSlotCore.js";
import { NATURAL_RECOVERY } from "./druidOptions.js";

export function naturalRecoveryChoices(profile,state) {
  const build=profile.characterBuild;
  const level=characterClassLevel(build,"druido");
  if (level<2) return [];
  const feature=getEnabledClassFeatures(profile).find(f=>f.id===NATURAL_RECOVERY);
  if (!feature || !classFeatureResourceStatus(feature,profile,state).ready) return [];
  const slots=spellSlotStatus(build,state.resources).filter(s=>!s.pact && s.level<=5 && s.current<s.maximum);
  const choices=[];
  // Visit each multiset once. Never expose a quantity larger than the number actually spent.
  function visit(index,budget,levels) {
    for(let i=index;i<slots.length;i++) {
      const {level,maximum,current}=slots[i];
      for(let n=1;n<=maximum-current && n*level<=budget;n++) {
        const picked=levels.concat(Array(n).fill(level));
        choices.push({value:picked.join("+"),label:picked.join("° + ")+"°",levels:picked});
        visit(i+1,budget-n*level,picked);
      }
    }
  }
  visit(0,Math.ceil(level/2),[]);
  return choices;
}
