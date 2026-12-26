export const SWORDS="bardo-collegio-delle-spade";
export const SWORD_STYLE=SWORDS+"-stile-di-combattimento";
export const FLOURISH=SWORDS+"-virtuosismo-della-lama";
export const MASTER=SWORDS+"-virtuosismo-del-maestro";
export const bladeActionMode=mode=>["attack","surge","rapid","rapid-surge","rapid-extra","dread","dread-surge","ua-scout","ua-surge","distant","distant-surge","claws"].includes(mode);
const descriptions={
  [MASTER]:"Quando usi un Virtuosismo puoi tirare 1d6 senza spendere Ispirazione Bardica.",
  [SWORDS+"-competenze-bonus"]:"Ottieni competenza nelle armature medie e nella scimitarra. Puoi usare come focus da Bardo un’arma da mischia semplice o da guerra in cui sei competente.",
  [SWORD_STYLE]:"Scegli uno stile che non conosci già.",
  [SWORD_STYLE+"-duellare"]:"Con una sola arma da mischia a una mano aggiungi 2 ai danni. Indica lo stile sull’arma e inserisci i danni senza il +2.",
  [SWORD_STYLE+"-combattere-con-due-armi"]:"In Attacchi scegli Forza o Destrezza per la seconda arma. Inserisci i danni senza il modificatore.",
  [FLOURISH]:"Con l’azione Attacco nel tuo turno la velocità a piedi aumenta di 3 m fino a fine turno. Se colpisci con un’arma puoi usare un solo Virtuosismo per turno.",
};

export function swordFeature(feature) {
  const description=descriptions[feature.id];
  if (!description) return feature;
  if (feature.id!==FLOURISH) return {...feature,description,activation:{primary:"passiva"}};
  return {...feature,description,effectPlan:{...feature.effectPlan,mechanics:{movement:{addMeters:3,appliesTo:["walk"]}}}};
}

export function bladeSpeed(source,turn,attackId) {
  return {id:attackId+":blade-speed",type:"automatic",sourceId:source.id,targetId:source.id,effectId:FLOURISH,
    condition:"Virtuosismo della Lama",active:true,manualRemoval:true,appliedAt:turn,
    expiry:{mode:"turn-end",actor:"source",actorId:source.id,remaining:1},
    mechanics:{movement:{addMeters:3,appliesTo:["walk"]}}};
}
