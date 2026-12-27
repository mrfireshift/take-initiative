export const ARCANE_RECOVERY="mago-recupero-arcano";

export function wizardFeature(feature) {
  if (feature.id!==ARCANE_RECOVERY) return feature;
  return {...feature,description:"Una volta al giorno, al termine di un riposo breve, puoi recuperare slot spesi fino al 5° livello. La somma dei livelli recuperati non può superare metà del tuo livello da Mago, arrotondata per eccesso."};
}
