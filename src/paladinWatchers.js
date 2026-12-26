const oath="paladino-giuramento-delle-sentinelle-";
export const WATCHERS_WILL=oath+"incanalare-divinita-volonta-della-sentinella";
export const mentalSaves=["int","wis","cha"];
export const willSelection="Oltre a te, scegli creature che vedi entro 9 m, fino al tuo modificatore di Carisma (minimo 1).";

export function withWatchers(feature) {
  if (feature.id!==WATCHERS_WILL) return feature;
  return {...feature,description:willSelection+" Per 1 minuto avete vantaggio ai TS su Intelligenza, Saggezza e Carisma."};
}
