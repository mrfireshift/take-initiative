export const EXTRA_DRUID="druido-incantesimi-aggiuntivi";
export const WILD_COMPANION="druido-compagno-selvatico";
export const WILD_SHAPE="druido-forma-selvatica";
export const THOUSAND_FORMS="druido-circolo-della-luna-mille-forme";
export function druidFeature(feature) {
  if (feature.id!==THOUSAND_FORMS) return feature;
  return {...feature,innateSpell:{spellId:"alter-self",slotLevel:2,self:true,ability:"wis"},
    activation:{primary:"azione"},quickActionEligible:true,trackingMode:"instant",automationLevel:"assistita",
    description:"Puoi lanciare Alterare Se Stesso su di te a volontà, senza spendere slot.",
    runtimeSupport:{status:"implemented",adapter:"resource-only"},missingForExecution:[],
    trackedResourcePoolIds:[],resourceCosts:[]};
}
export const COMBAT_SHAPE="druido-circolo-della-luna-forma-selvatica-da-combattimento";
export const ELEMENTAL_SHAPE="druido-circolo-della-luna-forma-selvatica-elementale";
export const wildForm=id=>id===WILD_SHAPE || id===ELEMENTAL_SHAPE;
export const WILD_USES="druido-forma-selvatica-usi";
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
  {...optional,id:WILD_COMPANION,minimumLevel:2,name:"Compagno Selvatico",
    description:"Con un’azione spendi un uso di Forma Selvatica per lanciare Trova Famiglio senza componenti materiali. Il famiglio è un folletto e scompare dopo un numero di ore pari a metà del tuo livello da Druido.",
    activation:{primary:"azione"},targeting:{mode:"self",rangeMeters:null,maxTargets:1,excludeSource:false},
    automationLevel:"assistita",runtimeSupport:{status:"implemented",adapter:"condition",reason:null},
    trackedResourcePoolIds:[WILD_USES],resourceCosts:[{poolId:WILD_USES,amount:1}],
    trackingMode:"active",duration:{rounds:null},breaksConcentration:false,
    effectPlan:{kind:"condition",conditionName:"Compagno Selvatico",detail:"Trova Famiglio · folletto."}},
  {...optional,id:EXTRA_DRUID,minimumLevel:1,name:"Incantesimi del Druido aggiuntivi",
    description:"La lista del Druido comprende i sedici incantesimi aggiuntivi di Tasha. Per usarli devi prepararli."},
  {...optional,id:DRUID_VERSATILITY,minimumLevel:4,name:"Versatilità dei Trucchetti",
    description:"Al 4°, 8°, 12°, 16° e 19° da Druido puoi sostituire un trucchetto appreso tramite Incantesimi di questa classe con un altro della lista del Druido."},
];
