const HAND = "monaco-via-della-mano-aperta-";
export const OPEN_HAND = HAND + "tecnica-della-mano-aperta";
export const WHOLENESS = HAND + "integrita-del-corpo";
export const TRANQUILITY = HAND + "tranquillita";
export const PALM = HAND + "palmo-tremante";
export const monkPools = [{
  id:WHOLENESS + "-usi", name:"Integrità del Corpo", capacity:{type:"fixed",value:1},
  refresh:[{event:"riposo_lungo",amount:"massimo"}],
}];

export function withMonkRules(feature) {
  if (feature.id === TRANQUILITY) return {...feature, endsOnAttack:true};
  if (feature.id !== WHOLENESS) return feature;
  return {...feature, automationLevel:"assistita",completenessStatus:"implemented",missingForExecution:[],
    quickActionEligible:true,activation:{primary:"azione"},runtimeSupport:{status:"implemented",adapter:"resource-only"},
    resourceCosts:[{poolId:WHOLENESS+"-usi",amount:1}]};
}
