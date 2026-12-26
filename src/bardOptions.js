export const CREATION="bardo-collegio-della-creazione";
export const MOTE=CREATION+"-granello-di-potenziale";
export function creationFeature(feature) {
  if (feature.id!==MOTE) return feature;
  return {...feature,activation:{primary:"passiva"},trackedResourcePoolIds:[],resourceCosts:[],
    description:"Puoi accompagnare il dado con un granello. Su una prova il destinatario può ritirarlo e scegliere. Su un attacco il granello può infliggere danni da tuono. Su un TS dà PF temporanei. Dura quanto il dado."};
}

export const EXTRA_BARD="bardo-incantesimi-aggiuntivi";
export const MAGICAL_INSPIRATION="bardo-ispirazione-magica";
export const BARD_VERSATILITY="bardo-versatilita-bardica";
export const extraBardSpells=Object.freeze([
  "color-spray","command","aid","enlarge-reduce","mirror-image",
  "tasha-fortezza-della-mente","mass-healing-word","slow","phantasmal-killer","telepathic-bond",
  "heroes-feast","tasha-sogno-del-velo-celeste","prismatic-spray","antipathy-sympathy","prismatic-wall",
]);
export const magicDieNote="Anche su cure o danni di un tuo incantesimo per un solo bersaglio.";

const optional={
  classId:"bardo",subclassId:"",collection:"privilegi",source:"tasha",
  sourceLabel:"Calderone Omnicomprensivo di Tasha · opzionale",defaultEnabled:false,
  quickActionEligible:false,activation:{primary:"passiva"},trackingMode:"instant",targetMode:"self",
  automationLevel:"riferimento",runtimeSupport:{status:"not-automated",adapter:null,reason:"passive"},
  trackedResourcePoolIds:[],resourceCosts:[],
};
export const optionalBardFeatures=[
  {...optional,id:EXTRA_BARD,minimumLevel:1,name:"Incantesimi del Bardo aggiuntivi",
    description:"La lista del Bardo include i quindici incantesimi aggiuntivi di Tasha. Per usarli devi impararli."},
  {...optional,id:MAGICAL_INSPIRATION,minimumLevel:2,name:"Ispirazione Magica",
    description:"Chi riceve il tuo dado può spenderlo quando lancia un incantesimo. Aggiunge il risultato alle cure o ai danni per un solo bersaglio."},
  {...optional,id:BARD_VERSATILITY,minimumLevel:4,name:"Versatilità Bardica",
    description:"Al 4°, 8°, 12°, 16° e 19° da Bardo puoi sostituire un trucchetto da Bardo con un altro della lista oppure spostare una Maestria su un’altra abilità in cui sei competente e non hai già Maestria."},
];
