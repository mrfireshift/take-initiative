import { MORTAL_BULWARK } from "./paladinGlory.js";

const oath="paladino-giuramento-delle-sentinelle-";
export const WATCHERS_WILL=oath+"incanalare-divinita-volonta-della-sentinella";
export const WATCHERS_AURA=oath+"aura-della-sentinella";
export const VIGILANT=oath+"punizione-solerte";
export const mentalSaves=["int","wis","cha"];
export const willSelection="Oltre a te, scegli creature che vedi entro 9 m, fino al tuo modificatore di Carisma (minimo 1).";

export function withWatchers(feature) {
  if (feature.id===MORTAL_BULWARK) {
    const detail="Per 1 minuto hai vista pura entro 36 m e vantaggio agli attacchi contro aberrazioni, celestiali, elementali, folletti e immondi. Se colpisci e infliggi danni puoi imporre un TS su Carisma. Chi fallisce torna al piano natale se si trova altrove. Chi supera il TS è immune all’esilio per 24 ore.";
    return {...feature,description:detail,effectPlan:{...feature.effectPlan,detail}};
  }
  if (feature.id===VIGILANT) return {...feature,automationLevel:"assistita",missingForExecution:[],
    runtimeSupport:{status:"implemented",adapter:"vigilant-rebuke",reason:null},
    description:"Se tu o una creatura che vedi entro 9 m superate un TS su Intelligenza, Saggezza o Carisma, seleziona chi ha imposto il tiro. La reazione infligge 2d8 + il tuo modificatore di Carisma danni da forza."};
  if (feature.id===WATCHERS_AURA) {
    const {effectPlan}=feature;
    return {...feature,description:"Quando tirate l’iniziativa, tu e le creature che scegli nell’aura aggiungete il tuo bonus di competenza. L’aura si sospende se sei incapacitato.",
      duration:{...feature.duration,endConditions:["incapacitato"]},
      effectPlan:{...effectPlan,targetEffect:{...effectPlan.targetEffect,targeting:{filter:"all",includeCaster:true}}}};
  }
  if (feature.id!==WATCHERS_WILL) return feature;
  return {...feature,description:willSelection+" Per 1 minuto avete vantaggio ai TS su Intelligenza, Saggezza e Carisma."};
}
