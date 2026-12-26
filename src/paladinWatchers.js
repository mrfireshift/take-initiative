const oath="paladino-giuramento-delle-sentinelle-";
export const WATCHERS_WILL=oath+"incanalare-divinita-volonta-della-sentinella";
export const WATCHERS_AURA=oath+"aura-della-sentinella";
export const mentalSaves=["int","wis","cha"];
export const willSelection="Oltre a te, scegli creature che vedi entro 9 m, fino al tuo modificatore di Carisma (minimo 1).";

export function withWatchers(feature) {
  if (feature.id===WATCHERS_AURA) {
    const {effectPlan}=feature;
    return {...feature,description:"Quando tirate l’iniziativa, tu e le creature che scegli nell’aura aggiungete il tuo bonus di competenza. L’aura si sospende se sei incapacitato.",
      duration:{...feature.duration,endConditions:["incapacitato"]},
      effectPlan:{...effectPlan,targetEffect:{...effectPlan.targetEffect,targeting:{filter:"all",includeCaster:true}}}};
  }
  if (feature.id!==WATCHERS_WILL) return feature;
  return {...feature,description:willSelection+" Per 1 minuto avete vantaggio ai TS su Intelligenza, Saggezza e Carisma."};
}
