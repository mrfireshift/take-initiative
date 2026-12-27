export const EXTRA_DRUID="druido-incantesimi-aggiuntivi";
export const DRUID_VERSATILITY="druido-versatilita-dei-trucchetti";
export const LAND_CANTRIP="druido-circolo-della-terra-trucchetto-bonus";
export const extraDruidSpells=Object.freeze([
  "protection-from-evil-and-good","augury","continual-flame","enlarge-reduce",
  "tasha-evocare-bestia","phb2014-aura-di-vitalita","phb2014-arma-elementale","revivify",
  "tasha-evoca-folletto","divination","fire-shield","tasha-evoca-elementale",
  "cone-of-cold","flesh-to-stone","symbol","incendiary-cloud",
]);

const optional={
  classId:"druido",subclassId:"",collection:"privilegi",source:"tasha",
  sourceLabel:"Calderone Omnicomprensivo di Tasha · opzionale",defaultEnabled:false,
  quickActionEligible:false,activation:{primary:"passiva"},trackingMode:"instant",targetMode:"self",
  automationLevel:"riferimento",runtimeSupport:{status:"not-automated",adapter:null,reason:"passive"},
  trackedResourcePoolIds:[],resourceCosts:[],
};
export const optionalDruidFeatures=[
  {...optional,id:EXTRA_DRUID,minimumLevel:1,name:"Incantesimi del Druido aggiuntivi",
    description:"La lista del Druido comprende i sedici incantesimi aggiuntivi di Tasha. Per usarli devi prepararli."},
  {...optional,id:DRUID_VERSATILITY,minimumLevel:4,name:"Versatilità dei Trucchetti",
    description:"Al 4°, 8°, 12°, 16° e 19° da Druido puoi sostituire un trucchetto appreso tramite Incantesimi di questa classe con un altro della lista del Druido."},
];
