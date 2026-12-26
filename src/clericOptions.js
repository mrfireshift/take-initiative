export const EXTRA_CLERIC="chierico-incantesimi-aggiuntivi";
export const CLERIC_VERSATILITY="chierico-versatilita-dei-trucchetti";
export const extraClericSpells=Object.freeze([
  "phb2014-aura-di-vitalita","tasha-sudario-spirituale","phb2014-aura-di-vita","phb2014-aura-di-purezza",
  "tasha-evoca-celestiale","sunbeam","sunburst","phb2014-parola-del-potere-guarire",
]);

const optional={
  classId:"chierico",subclassId:"",collection:"privilegi",source:"tasha",
  sourceLabel:"Calderone Omnicomprensivo di Tasha · opzionale",defaultEnabled:false,
  quickActionEligible:false,activation:{primary:"passiva"},trackingMode:"instant",targetMode:"self",
  automationLevel:"riferimento",runtimeSupport:{status:"not-automated",adapter:null,reason:"passive"},
  trackedResourcePoolIds:[],resourceCosts:[],
};
export const optionalClericFeatures=[
  {...optional,id:EXTRA_CLERIC,minimumLevel:1,name:"Incantesimi del Chierico aggiuntivi",
    description:"La lista del Chierico include gli otto incantesimi aggiuntivi di Tasha. Per usarli devi prepararli."},
  {...optional,id:CLERIC_VERSATILITY,minimumLevel:4,name:"Versatilità dei Trucchetti",
    description:"Al 4°, 8°, 12°, 16° e 19° da Chierico puoi sostituire un trucchetto appreso con Incantesimi di questa classe con un altro della lista del Chierico."},
];
