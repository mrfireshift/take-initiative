import { characterClassLevel } from "./classFeatureCore.js";
import { classFeatureResourceStatus, getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { spellSlotStatus } from "./spellSlotCore.js";
import { ARCANE_RECOVERY } from "./wizardOptions.js";
import { NATURAL_RECOVERY } from "./druidOptions.js";

export function naturalRecoveryChoices(profile,state) {
  return recoveryChoices(profile,state,"druido",NATURAL_RECOVERY,2);
}

export function arcaneRecoveryChoices(profile,state,naturalChoice) {
  return recoveryChoices(profile,state,"mago",ARCANE_RECOVERY,1,naturalChoice);
}

function recoveryChoices(profile,state,classId,featureId,minimum,reserved) {
  const build=profile.characterBuild;
  const level=characterClassLevel(build,classId);
  if (level<minimum) return [];
  const feature=getEnabledClassFeatures(profile).find(f=>f.id===featureId);
  if (!feature || !classFeatureResourceStatus(feature,profile,state).ready) return [];
  const slots=spellSlotStatus(build,state.resources).filter(s=>!s.pact && s.level<=5 && s.current<s.maximum);
  // A multiclass caster can use both features, but a spent slot can be restored only once.
  for (const level of reserved ? reserved.split("+").map(Number) : []) {
    const slot=slots.find(s=>s.level===level);
    if (!slot || slot.current>=slot.maximum) return [];
    slot.current++;
  }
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
