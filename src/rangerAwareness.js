import { ID } from "./constants.js";
import { CREATURE_TYPES, creatureTypeOf } from "./transformationFormsCore.js";
import { spellSlotStatus } from "./spellSlotCore.js";

export const PRIMEVAL="ranger-consapevolezza-primordiale";
const sensed=new Set(["aberration","celestial","dragon","elemental","fey","fiend","undead"]);

export function withPrimevalAwareness(feature) {
  if (feature.id!==PRIMEVAL) return feature;
  return {...feature,activation:{primary:"azione"},automationLevel:"assistita",completenessStatus:"implemented",
    runtimeSupport:{status:"implemented",adapter:"condition",reason:null},missingForExecution:[],
    effectPlan:{kind:"condition",conditionName:feature.name,detail:"Percepisci tipi di creature entro 1,5 km, fino a 9 km nel terreno prescelto."}};
}

export function primevalUse(feature,card,state,level,pact) {
  const slot=!pact && spellSlotStatus(card.characterBuild,state.resources)
    .find(row=>!row.pact && row.level===Number(level) && row.current>0);
  if (!slot) throw new Error("Scegli uno slot da incantatore disponibile.");
  return {...feature,duration:{rounds:10*slot.level},resourceCosts:[{poolId:slot.poolId,amount:1}]};
}

export function sensedCreatures(items,source,distance,meters) {
  const result=new Set();
  for (const item of items) {
    if (item.layer!=="CHARACTER" || item.attachedTo || !item.position) continue;
    const meta=item.metadata?.[ID+"/meta"];
    const {type}=creatureTypeOf(meta?.creatureType || meta?.creatureTypeName || meta?.creatureTypeLabel || meta?.initiativeCard?.monster?.type);
    if (!sensed.has(type)) continue;
    const range=distance(source,item);
    if (Number.isFinite(range) && range<=meters) result.add(CREATURE_TYPES[type]);
  }
  return [...result].sort();
}
