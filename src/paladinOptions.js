import { proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";
import { spellSlotStatus } from "./spellSlotCore.js";

const STYLE="paladino-stile-di-combattimento";
export const BLESSED=STYLE+"-blessed-warrior";
export const EXTRA_PALADIN="paladino-incantesimi-aggiuntivi";
export const HARNESS="paladino-sfruttare-il-potere-divino";
export const HARNESS_POOL=HARNESS+"-usi";
export const PALADIN_CHANNEL="paladino-incanalare-divinita-usi";
export const PALADIN_VERSATILITY="paladino-martial-versatility";
export const extraPaladinSpells=Object.freeze(["gentle-repose","prayer-of-healing","warding-bond",
  "tasha-sudario-spirituale","tasha-evoca-celestiale"]);
export const clericCantrips=Object.freeze(["guidance","light","mending","resistance","sacred-flame","spare-the-dying",
  "thaumaturgy","xanathar-parola-radiosa","xanathar-rintocco-dei-morti"]);

export function blessedCantrips(values) {
  return [...new Set((Array.isArray(values)?values:[]).filter(id=>clericCantrips.includes(id)))].slice(0,2);
}

export function recoverableSlots(build,resources) {
  const limit=Math.ceil(proficiencyBonusForLevel(totalCharacterLevel(build))/2);
  return spellSlotStatus(build,resources).filter(s=>s.level<=limit && s.current<s.maximum);
}

export const harnessPool={
  id:HARNESS_POOL,name:"Sfruttare il Potere Divino",owner:{classId:"paladino"},
  capacity:{type:"by_level",class_id:"paladino"},
  maximumByClassLevel:Object.fromEntries(Array.from({length:18},(_,i)=>[i+3,i>=12?3:i>=4?2:1])),
  refresh:[{event:"riposo_lungo",amount:"massimo"}],
};

const optional={
  classId:"paladino",subclassId:"",minimumLevel:2,collection:"privilegi",source:"tasha",
  sourceLabel:"Calderone Omnicomprensivo di Tasha · opzionale",defaultEnabled:false,
  quickActionEligible:false,activation:{primary:"passiva"},trackingMode:"instant",targetMode:"self",
  automationLevel:"riferimento",runtimeSupport:{status:"not-automated",adapter:null,reason:"passive"},
  trackedResourcePoolIds:[],resourceCosts:[],
};

export const optionalPaladinFeatures=[
  {...optional,id:EXTRA_PALADIN,name:"Incantesimi del Paladino aggiuntivi",
    description:"La lista del Paladino include anche i cinque incantesimi aggiuntivi di Tasha. Si preparano normalmente."},
  ...[
    ["blind-fighting","Combattere alla Cieca","Vista cieca entro 3 m, salvo copertura totale e creature nascoste."],
    ["interception","Intercettazione","Con uno scudo o un’arma semplice o da guerra, puoi usare la reazione per ridurre di 1d10 + competenza i danni di un attacco che vedi colpire un altro bersaglio entro 1,5 m."],
    ["blessed-warrior","Guerriero Benedetto","Due trucchetti da Chierico usano il Carisma come incantesimi del Paladino. Puoi sostituirne uno a ogni nuovo livello da Paladino."],
  ].map(([slug,name,description])=>({...optional,id:STYLE+"-"+slug,name,description,
    parentFeatureId:STYLE,optionGroup:STYLE,collection:"opzioni",
    ...(slug==="interception"?{activation:{primary:"reazione"}}:{})})),
  {...optional,id:HARNESS,minimumLevel:3,name:harnessPool.name,activation:{primary:"azione_bonus"},
    description:"Tocca il simbolo sacro e recita una preghiera. Spendi un uso di Incanalare Divinità per recuperare uno slot fino a metà del bonus di competenza, arrotondata per eccesso.",
    targeting:{mode:"self",rangeMeters:null,maxTargets:1,excludeSource:false},
    automationLevel:"assistita",runtimeSupport:{status:"implemented",adapter:"harness",reason:null},
    trackedResourcePoolIds:[HARNESS_POOL,PALADIN_CHANNEL],
    resourceCosts:[{poolId:HARNESS_POOL,amount:1},{poolId:PALADIN_CHANNEL,amount:1}]},
  {...optional,id:PALADIN_VERSATILITY,name:"Versatilità Marziale",minimumLevel:4,
    description:"Al 4°, 8°, 12°, 16° e 19° livello da Paladino puoi sostituire lo stile con un altro disponibile per la classe."},
];
