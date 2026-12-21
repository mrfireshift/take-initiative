const KENSEI_PATH = "monaco-via-del-kensei-";
export const KENSEI = KENSEI_PATH+"cammino-del-kensei";
export const WEAPONS = KENSEI+"-armi-da-kensei";
export const PARRY = KENSEI+"-parata-agile";
export const SHOT = KENSEI+"-tiro-del-kensei";
export const BRUSH = KENSEI+"-via-del-pennello";
export const BLADE_STRIKE = KENSEI_PATH+"tutt-uno-con-la-lama";
export const SHARPEN = KENSEI_PATH+"affilare-la-lama";
export const ACCURACY = KENSEI_PATH+"precisione-infallibile";

const ASTRAL = "monaco-via-del-se-astrale-";
export const ARMS = ASTRAL+"braccia-del-se-astrale";
export const VISAGE = ASTRAL+"volto-del-se-astrale";
export const BODY = ASTRAL+"corpo-del-se-astrale";
export const AWAKENED = ASTRAL+"se-astrale-risvegliato";
export const astralForm = id => id===ARMS || id===VISAGE || id===AWAKENED;

const MERCY = "monaco-via-della-misericordia-";
export const HEALING = MERCY+"mano-guaritrice";
export const HARM = MERCY+"mano-del-dolore";
export const TOUCH = MERCY+"tocco-del-medico";
export const MERCY_FLURRY = MERCY+"raffica-di-guarigione-e-dolore";
export const ULTIMATE = MERCY+"mano-della-misericordia-suprema";

const SUN = "monaco-via-dell-anima-solare-";
export const BOLT = SUN+"dardo-del-sole-radioso";
export const ARC = SUN+"colpo-dell-onda-incandescente";
export const BURST = SUN+"esplosione-solare-incandescente";
export const SHIELD = SUN+"scudo-solare";
export const LIGHT_OFF = "Scudo Solare spento";

const MASTER = "monaco-via-del-maestro-ubriaco-";
export const DRUNKEN = MASTER+"tecnica-dell-ubriaco";
export const DRUNKEN_TRAINING = MASTER+"competenze-bonus";
export const SWAY = MASTER+"andatura-ondeggiante";
export const LUCK = MASTER+"fortuna-dell-ubriacone";
export const FRENZY = MASTER+"frenesia-intossicata";

export const DEDICATED = "monaco-dedicated-weapon";
export const FUELED = "monaco-ki-fueled-attack";
export const QUICK_HEAL = "monaco-quickened-healing";
export const FOCUS = "monaco-focused-aim";

export const optionalMonkFeatures = [
  [DEDICATED,"Arma dedicata",2,"passiva","A fine riposo breve o lungo tocca un’arma semplice o da guerra in cui sei competente, priva delle proprietà pesante e speciale. In Modifica → Attacchi scegli Arma dedicata. La nuova scelta sostituisce la precedente."],
  [FUELED,"Attacco alimentato dal ki",3,"azione_bonus","Dopo aver speso ki nell’azione del tuo turno, puoi effettuare come azione bonus un attacco senz’armi o con un’arma da monaco entro la fine del turno."],
  [QUICK_HEAL,"Guarigione rapida",4,"azione","Spendi 2 ki per recuperare PF pari a un dado di Arti Marziali più il tuo bonus di competenza."],
  [FOCUS,"Mira focalizzata",5,"innesco","Quando manchi, scegli nella console da 1 a 3 ki. Ogni punto aumenta di 2 il totale del tiro per colpire."],
].map(([id,name,minimumLevel,primary,description]) => ({
  id,name,minimumLevel,description,classId:"monaco",subclassId:"",parentFeatureId:"",
  source:"tasha",sourceLabel:"Calderone Omnicomprensivo di Tasha · opzionale",defaultEnabled:false,
  collection:"privilegi",activation:{primary},trackingMode:"instant",targetMode:"self",
  resourceCosts:id===QUICK_HEAL ? [{poolId:"monaco-punti-ki",amount:2}] : [],
  runtimeSupport:id===QUICK_HEAL ? {status:"implemented",adapter:"resource-only"}
    : {status:"not-automated",adapter:null,reason:"adapter-not-implemented"},
  automationLevel:id===QUICK_HEAL ? "assistita" : "riferimento",
}));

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
    const maximum = feature.id === ARC ? Math.floor(level/2) : spell.upcast && level >= 5 ? (level>=17?6:level>=13?5:level>=9?4:3) : spell.ki;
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
  if (feature.id === SHIELD) return {...feature,activation:{...feature.activation,primary:"reazione",secondary:"azione_bonus"}};
  if (feature.id === ARC) return {...feature,innateSpell:{spellId:"burning-hands",slotLevel:1,ability:"wis",ki:2,upcast:true,elemental:true}};
  if (feature.id === BURST) return {...feature,breath:{shape:"sphere",damageType:"radiant",save:"con",half:false,
    variants:Object.fromEntries([0,1,2,3].map(ki=>{
      const dice = (2+ki*2)+"d6";
      return ["ki"+ki,{ki,dice,label:ki+" ki · "+dice}];
    }))}};
  if (feature.id === PARRY || feature.id === AWAKENED) return {...feature,effectPlan:{...feature.effectPlan,
    mechanics:{...feature.effectPlan.mechanics,armorClass:{bonus:2}}}};
  if (feature.id === SHARPEN) return {...feature,automationLevel:"assistita",trackingMode:"duration",
    duration:{rounds:10},targetMode:"self",activation:{primary:"azione_bonus"},
    completenessStatus:"implemented",missingForExecution:[],runtimeSupport:{status:"implemented",adapter:"condition"}};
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
