export const COMPANION="ranger-signore-delle-bestie-compagno-del-ranger";

export const PRIMAL_BEAST="ranger-signore-delle-bestie-compagno-primordiale";
export const companionFeature=id=>id===COMPANION || id===PRIMAL_BEAST;

export function companionOf(meta) {
  const pills=Array.isArray(meta?.conditions)?meta.conditions:meta?.conditions?.instances;
  return Array.isArray(pills) ? pills.find(c=>c?.active!==false && companionFeature(c?.effectId)) : null;
}

export function keepPrimalField(meta) {
  const value={...meta.rangerCompanion};
  delete value.replacementReady;
  return {mode:"set",expected:{present:true,value:meta.rangerCompanion},value};
}
