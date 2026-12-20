const SHADOW = "monaco-via-dell-ombra-";
export const SHADOW_ARTS = SHADOW + "arti-dell-ombra";
export const SHADOW_STEP = SHADOW + "passo-dell-ombra";
export const CLOAK = SHADOW + "manto-di-ombre";
export const OPPORTUNIST = SHADOW + "opportunista";
export const shadowSpells = ["darkness","darkvision","pass-without-trace","silence","minor-illusion"];

export function monkSpellFeature(feature, spellId) {
  if (feature?.id !== SHADOW_ARTS || !shadowSpells.includes(spellId)) return null;
  const ki = spellId === "minor-illusion" ? 0 : 2;
  return {...feature, innateSpell:{spellId,slotLevel:ki,ability:"wis",ki,self:false},
    resourceCosts:ki ? [{poolId:"monaco-punti-ki",amount:ki}] : []};
}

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
  if (feature.id === SHADOW_STEP) return {...feature, speciesTeleport:{rangeFeet:60,shadow:true}};
  if (feature.id === TRANQUILITY) return {...feature, endsOnAttack:true};
  if (feature.id !== WHOLENESS) return feature;
  return {...feature, automationLevel:"assistita",completenessStatus:"implemented",missingForExecution:[],
    quickActionEligible:true,activation:{primary:"azione"},runtimeSupport:{status:"implemented",adapter:"resource-only"},
    resourceCosts:[{poolId:WHOLENESS+"-usi",amount:1}]};
}
