import { proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";

export const PROJECTED_WARD="mago-scuola-di-abiurazione-interdizione-proiettata";
export const ARCANE_WARD="mago-scuola-di-abiurazione-interdizione-arcana";
export const WARD_HP="mago-interdizione-arcana-pf";
export function wardPool(pool) {
  return pool.id===WARD_HP ? {...pool,name:"Interdizione Arcana",forgetOnReset:true,
    refresh:[{event:"riposo_lungo",amount:"fine"}]} : pool;
}
export function abjurerLevel(card,feature=ARCANE_WARD) {
  if (card?.classFeaturesConfigured===true && !card.enabledClassFeatureIds?.includes(feature)) return 0;
  return Number(card?.characterBuild?.find(c=>c.classId==="mago" && c.subclassId==="mago-scuola-di-abiurazione")?.level) || 0;
}

export const SPELL_RESISTANCE="mago-scuola-di-abiurazione-resistenza-agli-incantesimi";
export const SPELL_SAVE_NOTE="TS con vantaggio · Abiurazione";
export const abjurerSave=card=>abjurerLevel(card,SPELL_RESISTANCE)>=14;
export const IMPROVED_ABJURATION="mago-scuola-di-abiurazione-abiurazione-migliorata";
export function improvedAbjuration(card) {
  if (abjurerLevel(card,IMPROVED_ABJURATION)<10) return 0;
  return proficiencyBonusForLevel(totalCharacterLevel(card.characterBuild));
}

export const EXPERT_DIVINATION="mago-scuola-di-divinazione-divinazione-esperta";
export const PORTENT="mago-scuola-di-divinazione-portento";
export const PORTENT_DICE="mago-portento-dadi";
export function portentSpent(state,turnKey) {
  return !!turnKey && state?.resources?.[PORTENT_DICE]?.spentTurn===turnKey;
}
export const THIRD_EYE="mago-scuola-di-divinazione-terzo-occhio";
export const MASTERY="mago-maestria-negli-incantesimi";
export const SIGNATURE="mago-incantesimi-personali";
export const signaturePools=[1,2].map(n=>({
  id:"mago-incantesimo-personale-"+n+"-usi",name:"Incantesimo Personale "+n,
  owner:{classId:"mago"},capacity:{type:"fixed",value:1},maximumByClassLevel:{"20":1},
  refresh:["riposo_breve","riposo_lungo"].map(event=>({event,amount:"massimo"})),
}));

export const ARCANE_RECOVERY="mago-recupero-arcano";

export const EXTRA_WIZARD="mago-incantesimi-aggiuntivi";
export const WIZARD_FORMULAS="mago-formule-per-trucchetti";
const optional={
  classId:"mago",subclassId:"",collection:"privilegi",source:"tasha",
  sourceLabel:"Calderone Omnicomprensivo di Tasha · opzionale",defaultEnabled:false,
  quickActionEligible:false,activation:{primary:"passiva"},trackingMode:"instant",targetMode:"self",
  automationLevel:"riferimento",runtimeSupport:{status:"not-automated",adapter:null,reason:"passive"},
  trackedResourcePoolIds:[],resourceCosts:[],
};
export const optionalWizardFeatures=[
  {...optional,id:WIZARD_FORMULAS,minimumLevel:3,name:"Formule per Trucchetti",
    description:"Al termine di un riposo lungo, consultando il libro, puoi sostituire un trucchetto da Mago con un altro della tua lista."},
  {...optional,id:EXTRA_WIZARD,minimumLevel:1,name:"Incantesimi del Mago aggiuntivi",
    description:"Puoi scegliere anche gli incantesimi aggiuntivi di Tasha quando impari un trucchetto o aggiungi un incantesimo al libro."},
];

export function wizardFeature(feature) {
  if (feature.id===PROJECTED_WARD) return {...feature,description:"Quando una creatura che vedi entro 9 m subisce danni, puoi usare la reazione per farli assorbire dalla tua Interdizione Arcana. La creatura subisce solo i danni in eccesso."};
  if (feature.id===ARCANE_WARD) return {...feature,trackedResourcePoolIds:[WARD_HP],
    description:"Quando lanci un’abiurazione di almeno 1° livello puoi creare una protezione con PF pari al doppio del livello da Mago più il modificatore di Intelligenza. Assorbe i danni prima di te. Ogni successiva abiurazione di almeno 1° le restituisce il doppio del livello dell’incantesimo in PF. Anche a zero resta fino al riposo lungo."};
  if (feature.id===SPELL_RESISTANCE) return {...feature,description:"Hai vantaggio ai tiri salvezza contro gli incantesimi e resistenza ai danni che infliggono."};
  if (feature.id===IMPROVED_ABJURATION) return {...feature,description:"Quando un incantesimo di abiurazione richiede una tua prova di caratteristica, aggiungi il bonus di competenza al tiro. Vale anche per Controincantesimo e Dissolvi Magie."};
  if (feature.id===EXPERT_DIVINATION) return {...feature,description:"Quando lanci una divinazione con uno slot di 2° o superiore, recuperi uno slot speso di livello inferiore, al massimo di 5°."};
  if (feature.id===PORTENT) return {...feature,description:"Al termine del riposo lungo tira e annota due d20, tre dal 14° livello. Prima di un tiro per colpire, di una prova o di un tiro salvezza tuo o di una creatura che vedi, puoi sostituire il d20 con uno dei risultati. Ogni risultato vale una volta, al massimo uno per turno."};
  if (feature.id===THIRD_EYE) return {...feature,description:"Con un’azione scegli un beneficio fino a quando sei incapacitato o completi un riposo breve o lungo. Puoi vedere al buio o nel Piano Etereo entro 18 m, leggere ogni lingua o vedere creature e oggetti invisibili in linea di vista entro 3 m."};
  if (feature.id===MASTERY) return {...feature,description:"Scegli dal libro un incantesimo di 1° e uno di 2°. Finché li prepari puoi lanciarli al livello base senza slot. Puoi cambiarne uno o entrambi dopo 8 ore di studio."};
  if (feature.id===SIGNATURE) return {...feature,description:"Scegli dal libro due incantesimi di 3°. Sono sempre preparati, senza contare nel limite. Puoi lanciare ciascuno al 3° senza slot una volta per riposo breve o lungo."};
  if (feature.id!==ARCANE_RECOVERY) return feature;
  return {...feature,description:"Una volta al giorno, al termine di un riposo breve, puoi recuperare slot spesi fino al 5° livello. La somma dei livelli recuperati non può superare metà del tuo livello da Mago, arrotondata per eccesso."};
}
