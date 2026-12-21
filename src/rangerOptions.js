import { COMPANION,PRIMAL_BEAST } from "./rangerCompanionLink.js";
import { rangerSpellOption } from "./rangerSpellOptions.js";

export const RANGER_STYLE="ranger-stile-di-combattimento";
export const DRUIDIC_WARRIOR=RANGER_STYLE+"-druidic-warrior";
export const RANGER_VERSATILITY="ranger-martial-versatility";
export const DRUIDIC_FOCUS="ranger-focus-druidico";
export const druidCantrips=Object.freeze([
  "druidcraft","guidance","mending","poison-spray","produce-flame","resistance","shillelagh","phb2014-frusta-di-spine",
  "xanathar-controllare-fiamme","xanathar-creare-falo","xanathar-ferocia-primordiale","xanathar-folata",
  "xanathar-infestazione","xanathar-modellare-acqua","xanathar-modellare-terra","xanathar-morsa-del-gelo",
  "xanathar-pietra-magica","xanathar-rombo-di-tuono",
]);

export function druidicChoices(training) {
  const values=Array.isArray(training?.cantrips)?training.cantrips:[];
  return [...new Set(values.filter(id=>druidCantrips.includes(id)))].slice(0,2);
}

export const DEFT="ranger-deft-explorer";
export const TIRELESS=DEFT+"-instancabile";
export const tirelessPool={id:TIRELESS+"-usi",classId:"ranger",name:"Instancabile",
  capacity:{type:"formula",expression:"bonus_competenza"},refresh:[{event:"riposo_lungo",amount:"massimo"}]};
export const NATURES_VEIL="ranger-natures-veil";
export const veilPool={...tirelessPool,id:NATURES_VEIL+"-usi",name:"Velo della Natura"};
export const FOE="ranger-favored-foe";
export const foePool={...tirelessPool,id:FOE+"-usi",name:"Avversario Prescelto"};
export const PRIMAL="ranger-primal-awareness";
const primalSpells=[
  [3,"speak-with-animals","Parlare con gli Animali",true],
  [5,"phb2014-percezione-delle-bestie","Percezione delle Bestie",false],
  [9,"speak-with-plants","Parlare con i Vegetali",false],
  [13,"locate-creature","Localizza Creatura",true],
  [17,"commune-with-nature","Comunione con la Natura",true],
].map(([minimumLevel,spellId,name,self],i)=>{
  const id=PRIMAL+"-"+spellId;
  return {...rangerSpellOption,id,minimumLevel,name,grantedByFeatureId:PRIMAL,
    description:"Consapevolezza Primeva · un lancio senza slot per riposo lungo. Dal libro puoi usare anche gli slot.",
    activation:{primary:"incantesimo"},automationLevel:"assistita",quickActionEligible:true,
    runtimeSupport:{status:"implemented",adapter:"resource-only",reason:null},
    innateSpell:{spellId,slotLevel:i+1,self,ability:"wis",primalAwareness:true,rangerFreeCast:"Consapevolezza Primeva"},
    trackedResourcePoolIds:[id+"-usi"],resourceCosts:[{poolId:id+"-usi",amount:1}]};
});
export const primalPools=primalSpells.map(f=>({id:f.id+"-usi",classId:"ranger",name:f.name,
  capacity:{type:"fixed",value:1},refresh:[{event:"riposo_lungo",amount:"massimo"}]}));

export const optionalRangerFeatures=[
  rangerSpellOption,
  {...rangerSpellOption,id:PRIMAL_BEAST,name:"Compagno Primordiale",minimumLevel:3,
    subclassId:"ranger-signore-delle-bestie",replacesFeatureId:COMPANION,
    description:"Evoca una bestia della terra, del mare o del cielo. Agisce nel tuo turno. Puoi cambiarla alla fine di un riposo lungo.",
    activation:{primary:"scelta"},trackingMode:"active",automationLevel:"assistita",targetMode:"selection",
    targeting:{mode:"single-target",rangeMeters:null,maxTargets:1,excludeSource:true},
    runtimeSupport:{status:"implemented",adapter:"condition",reason:null},duration:{rounds:null},
    effectPlan:{kind:"condition",conditionName:"Compagno Primordiale"}},
  {...rangerSpellOption,id:PRIMAL,name:"Consapevolezza Primeva",minimumLevel:3,
    replacesFeatureId:"ranger-consapevolezza-primordiale",
    description:"Sostituisce Consapevolezza Primordiale. Al 3°, 5°, 9°, 13° e 17° aggiungi al libro una magia extra. Ogni magia ha un uso gratuito per riposo lungo."},
  ...primalSpells,
  {...rangerSpellOption,id:FOE,name:foePool.name,minimumLevel:1,replacesFeatureId:"ranger-nemico-prescelto",
    description:"Quando colpisci con un tiro per colpire puoi marcare il bersaglio per un minuto con concentrazione. Nel tuo turno il primo colpo che infligge danni aggiunge 1d4, 1d6 dal 6° o 1d8 dal 14°. Scegli il marchio nella console di attacco.",
    automationLevel:"assistita",runtimeSupport:{status:"implemented",adapter:"attack-rider",reason:null},
    trackedResourcePoolIds:[foePool.id]},
  {...rangerSpellOption,id:NATURES_VEIL,name:veilPool.name,minimumLevel:10,
    replacesFeatureId:"ranger-nascondersi-in-piena-vista",
    description:"Con un’azione bonus diventi invisibile fino all’inizio del tuo prossimo turno. Attaccare o lanciare una magia non interrompe il velo.",
    activation:{primary:"azione_bonus"},trackingMode:"active",automationLevel:"assistita",
    targeting:{mode:"self",rangeMeters:null,maxTargets:1,excludeSource:false},
    runtimeSupport:{status:"implemented",adapter:"condition",reason:null},
    trackedResourcePoolIds:[veilPool.id],resourceCosts:[{poolId:veilPool.id,amount:1}],
    duration:{rounds:null,timing:"next-turn"},
    effectPlan:{kind:"condition",conditionName:"Invisibile",displayLabel:"Invisibile · Velo della Natura",
      detail:"Fino all’inizio del prossimo turno del Ranger, anche dopo un attacco."}},
  {...rangerSpellOption,id:RANGER_VERSATILITY,name:"Versatilità Marziale",minimumLevel:4,
    description:"Agli aumenti di caratteristica del Ranger puoi sostituire uno stile con un altro disponibile per la classe."},
  {...rangerSpellOption,id:DRUIDIC_FOCUS,name:"Focus da incantatore",
    description:"Puoi utilizzare un focus druidico per le componenti materiali sostituibili degli incantesimi da Ranger."},
  ...[
    ["blind-fighting","Combattere alla Cieca","Vista cieca entro 3 m. Verifica copertura totale e creature nascoste."],
    ["thrown-weapon-fighting","Combattere con Armi da Lancio","Puoi estrarre l’arma durante l’attacco. In Attacchi scegli Da lancio per il +2 ai danni a distanza."],
    ["druidic-warrior","Guerriero Druidico","Scegli due trucchetti da Druido. Usi Saggezza e puoi cambiarne uno a ogni nuovo livello da Ranger."],
  ].map(([slug,name,description])=>({...rangerSpellOption,id:RANGER_STYLE+"-"+slug,name,description,
    parentFeatureId:RANGER_STYLE,optionGroup:RANGER_STYLE,collection:"opzioni"})),
  {...rangerSpellOption,id:DEFT,name:"Esploratore Esperto",minimumLevel:1,
    replacesFeatureId:"ranger-esploratore-nato",
    description:"Sostituisce Esploratore Nato. Scegli un’abilità competente da raddoppiare e due lingue. Dal 6° aggiungi 1,5 m al passo e puoi nuotare e scalare alla stessa velocità. Al 10° ottieni Instancabile."},
  {...rangerSpellOption,id:TIRELESS,name:"Instancabile",minimumLevel:10,grantedByFeatureId:DEFT,
    description:"Con un’azione ottieni 1d8 + Saggezza PF temporanei, almeno 1. Ogni riposo breve riduce di uno l’indebolimento.",
    activation:{primary:"azione"},automationLevel:"assistita",
    runtimeSupport:{status:"implemented",adapter:"resource-only",reason:null},
    trackedResourcePoolIds:[tirelessPool.id],resourceCosts:[{poolId:tirelessPool.id,amount:1}],
    effectPlan:{kind:"none",temporaryHp:{applyTo:"source",amount:{die:"1d8",plusAbility:"wis",minimum:1}}}},
];

// In an imported profile with both boxes checked the explicit optional choice takes precedence.
export function rangerReplacedIds(available,enabled) {
  return new Set(available.filter(f=>f.replacesFeatureId && enabled.has(f.id)).map(f=>f.replacesFeatureId));
}
