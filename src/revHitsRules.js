// Only rules shared by the panel and the executor. Unknown creature types
// stay at the table's discretion. A known current form overrides the base.
export const wilting = "xanathar-orrido-avvizzimento-di-abi-dalzim";
export const destructiveWave = "phb2014-onda-distruttiva";
export const enervation = "xanathar-debilitazione";

export function unaffectedByWilting(type) {
  return type === "construct" || type === "undead";
}

// Keep the second damage box independent of the first one (thunder, or a
// metamagic replacement). Older single-roll commands only carry the variant.
export function waveEnergy(command) {
  const second = command?.hp?.parts?.[1]?.type;
  return (second || command?.spell?.choiceValue) === "necrotic" ? "necrotic" : "radiant";
}

// In the cast recorder the named hostile caster, not just a selected token,
// is the only possible source of the spell being unravelled.
export function counterspellFacts(context, targets) {
  if (!context?.targetId || targets.length !== 1 || targets[0] !== context.targetId ||
      !["countered", "failed"].includes(context.outcome)) return {};
  return { counterTarget: context.targetId, countered: context.outcome === "countered" };
}
