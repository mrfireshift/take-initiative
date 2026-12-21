export const STILLNESS = "monaco-mente-lucida";
export const DIAMOND = "monaco-anima-adamantina";
export const PERFECT = "monaco-perfezione-interiore";
export const EMPTY_BODY = "monaco-corpo-vuoto";
const SHADOW = "monaco-via-dell-ombra-";
export const SHADOW_ARTS = SHADOW + "arti-dell-ombra";
export const SHADOW_STEP = SHADOW + "passo-dell-ombra";
export const CLOAK = SHADOW + "manto-di-ombre";
export const OPPORTUNIST = SHADOW + "opportunista";
export const shadowSpells = ["darkness","darkvision","pass-without-trace","silence","minor-illusion"];

const ELEMENTS = "monaco-via-dei-quattro-elementi-discipline-elementali-";
export const WHIP = ELEMENTS + "frusta-d-acqua";
export const AIR_FIST = ELEMENTS + "pugno-dell-aria-inviolabile";
export const FANGS = ELEMENTS + "zanne-del-serpente-di-fuoco";
export const ATTUNEMENT = ELEMENTS + "sintonia-elementale";
export const RIVER = ELEMENTS + "forma-del-fiume-fluente";
// Spell level and ki cost are independent. Fly granted here can only affect the monk.
const elementalSpells = new Map([
  ["colpo-della-cenere-turbinante", ["burning-hands",1,true]],
  ["pugno-dei-quattro-tuoni", ["thunderwave",1,true]],
  ["spiriti-della-burrasca-impetuosa", ["gust-of-wind",2]],
  ["gong-della-sommita", ["shatter",2,true]],
  ["morsa-del-vento-del-nord", ["hold-person",2,true]],
  ["cavalcare-il-vento", ["fly",3,false,true]],
  ["fiamme-della-fenice", ["fireball",3,true]],
  ["postura-della-nebbia", ["gaseous-form",3,false,true]],
  ["difesa-della-montagna-eterna", ["stoneskin",4,false,true]],
  ["fiume-della-fiamma-famelica", ["wall-of-fire",4,true]],
  ["onda-della-terra-tumultuosa", ["wall-of-stone",5]],
  ["soffio-dell-inverno", ["cone-of-cold",5,true]],
]);

export function monkSpellFeature(feature, spellId, level, slotLevel) {
  if (feature?.id === EMPTY_BODY) {
    if (spellId !== "astral-projection") return null;
    return {...feature, innateSpell:{spellId,slotLevel:9,ability:"wis",ki:8,self:true},
      resourceCosts:[{poolId:"monaco-punti-ki",amount:8}]};
  }
  const spell = feature?.innateSpell;
  if (spell?.elemental) {
    if (spellId && spell.spellId !== spellId) return null;
    const maximum = spell.upcast && level >= 5 ? (level>=17?6:level>=13?5:level>=9?4:3) : spell.ki;
    const selected = Number(slotLevel ?? spell.slotLevel);
    const ki = spell.ki + selected - spell.slotLevel;
    if (!Number.isInteger(ki) || ki < spell.ki || ki > maximum) return null;
    const levels = Array.from({length:maximum-spell.ki+1},(_,i)=>({slotLevel:spell.slotLevel+i,ki:spell.ki+i}));
    return {...feature,innateSpell:{...spell,ki,slotLevel:selected,levels},resourceCosts:[{poolId:"monaco-punti-ki",amount:ki}]};
  }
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
  if (feature.id === "monaco-purezza-del-corpo") {
    return {...feature,passiveMechanics:{...feature.passiveMechanics,diseaseImmunity:true}};
  }
  if (feature.id === EMPTY_BODY) return {...feature,effectPlan:{...feature.effectPlan,
    detail:"Per 1 minuto invisibile e resistente a tutti i danni tranne forza. In alternativa, Proiezione Astrale personale per 8 ki."}};
  const element = feature.id.startsWith(ELEMENTS) && elementalSpells.get(feature.id.slice(ELEMENTS.length));
  if (element) {
    const [spellId,slotLevel,upcast=false,self=false] = element;
    const ki = feature.resourceCosts.find(cost=>cost.poolId==="monaco-punti-ki").amount;
    return {...feature,innateSpell:{spellId,slotLevel,ability:"wis",ki,self,upcast,elemental:true}};
  }
  if (feature.id === SHADOW_STEP) return {...feature, speciesTeleport:{rangeFeet:60,shadow:true}};
  if (feature.id === TRANQUILITY) return {...feature, endsOnAttack:true};
  if (feature.id !== WHOLENESS) return feature;
  return {...feature, automationLevel:"assistita",completenessStatus:"implemented",missingForExecution:[],
    quickActionEligible:true,activation:{primary:"azione"},runtimeSupport:{status:"implemented",adapter:"resource-only"},
    resourceCosts:[{poolId:WHOLENESS+"-usi",amount:1}]};
}
