// No catalog imports here. The catalog applies these overrides during initialization.
export const SECOND_WIND = "guerriero-recuperare-energie";
export const SURGE = "guerriero-azione-impetuosa";
export const INDOMITABLE = "guerriero-indomito";
export const ASI_SUFFIX = "-aumento-dei-punteggi-di-caratteristica";

export function withFighterRules(feature) {
  if (feature.id!==SECOND_WIND) return feature;
  return {...feature,completenessStatus:"implemented",runtimeSupport:{status:"implemented",adapter:"resource-only"}};
}

export function secondWindAmount(profile,roll) {
  if (!Number.isInteger(roll) || roll<1 || roll>10) throw new Error("Indica il risultato di 1d10.");
  return roll+(profile.characterBuild?.find(c=>c.classId==="guerriero")?.level || 0);
}

export function increaseMilestones(profile,features) {
  const enabled = new Set(features.map(f=>f.id));
  return (profile.characterBuild || []).flatMap(({classId,level})=>{
    if (!enabled.has(classId+ASI_SUFFIX)) return [];
    const progression = classId==="guerriero" ? [4,6,8,12,14,16,19] : classId==="ladro" ? [4,8,10,12,16,19] : [4,8,12,16,19];
    const levels = progression.filter(n=>n<=level);
    return levels.length ? [{classId,levels}] : [];
  });
}
