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
  if (feature.id!==ARCANE_RECOVERY) return feature;
  return {...feature,description:"Una volta al giorno, al termine di un riposo breve, puoi recuperare slot spesi fino al 5° livello. La somma dei livelli recuperati non può superare metà del tuo livello da Mago, arrotondata per eccesso."};
}
