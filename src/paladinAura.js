export const NIMBUS="paladino-giuramento-di-devozione-nube-sacra";
const PROTECTION="paladino-aura-di-protezione";
const DEVOTION="paladino-giuramento-di-devozione-aura-di-devozione";
const COURAGE="paladino-aura-di-coraggio";

// Keep the value with its own area instance. A second Paladin can take over when the first leaves.
export function paladinAuraEffect(featureId,cha) {
  if (featureId===DEVOTION) return { mechanics:{conditionImmunities:["Affascinato"]} };
  if (featureId===COURAGE) return { mechanics:{conditionImmunities:["Spaventato"]} };
  if (featureId!==PROTECTION) return {};
  if (!Number.isFinite(cha)) return {detail:"Carisma del Paladino assente. Aggiungi al tavolo il modificatore, minimo +1."};
  const bonus=Math.max(1,Math.trunc(cha));
  return {mechanics:{protectionBonus:bonus},
    detail:"+"+bonus+" ai tiri salvezza. Fra più Aure di Protezione vale solo il bonus maggiore."};
}

export function protectedSave(meta,value) {
  const instances=meta?.conditions?.instances ?? meta?.conditions;
  if (!Number.isFinite(value) || !Array.isArray(instances)) return value;
  let best=0;
  for (const effect of instances) {
    if (effect?.active===false || effect?.effectId!==PROTECTION+":area") continue;
    const bonus=effect.mechanics?.protectionBonus;
    if (Number.isFinite(bonus)) best=Math.max(best,bonus);
  }
  return value+best;
}

export function auraImmunities(instances) {
  if (!Array.isArray(instances)) return [];
  return instances.flatMap(c=>c?.active!==false && (c?.effectId===COURAGE+":area" || c?.effectId===DEVOTION+":area") &&
    Array.isArray(c.mechanics?.conditionImmunities)?c.mechanics.conditionImmunities:[]);
}
