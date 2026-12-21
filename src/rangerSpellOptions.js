export const ADDITIONAL="ranger-incantesimi-aggiuntivi";
export const rangerSpellOption={
  id:ADDITIONAL,classId:"ranger",subclassId:"",name:"Incantesimi del Ranger aggiuntivi",minimumLevel:2,
  collection:"privilegi",source:"tasha",sourceLabel:"Calderone Omnicomprensivo di Tasha · opzionale",
  defaultEnabled:false,quickActionEligible:false,activation:{primary:"passiva"},trackingMode:"instant",targetMode:"self",
  description:"Il libro propone anche le 14 aggiunte di Tasha. Scegli quali apprendere nel normale limite della classe.",
  automationLevel:"riferimento",runtimeSupport:{status:"not-automated",adapter:null,reason:"book"},
  trackedResourcePoolIds:[],resourceCosts:[],
};

export const rangerSpells=Object.freeze([
  // 1°
  "alarm","animal-friendship","cure-wounds","detect-magic",
  "detect-poison-and-disease","fog-cloud","goodberry","hunters-mark",
  "jump","longstrider","phb2014-colpo-intrappolante","phb2014-raffica-di-spine",
  "speak-with-animals","xanathar-assorbire-elementi","xanathar-colpo-dello-zefiro","xanathar-legame-con-le-bestie",
  "xanathar-trabocchetto",
  // 2°
  "animal-messenger","barkskin","darkvision","find-traps",
  "lesser-restoration","locate-animals-or-plants","locate-object","pass-without-trace",
  "phb2014-cordone-di-frecce","phb2014-percezione-delle-bestie","protection-from-poison","silence",
  "spike-growth","xanathar-spirito-guaritore",
  // 3°
  "conjure-animals","daylight","nondetection","phb2014-evoca-raffica",
  "phb2014-freccia-folgorante","plant-growth","protection-from-energy","speak-with-plants",
  "water-breathing","water-walk","wind-wall","xanathar-frecce-infuocate",
  // 4°
  "conjure-woodland-beings","freedom-of-movement","locate-creature","phb2014-rampicante-afferrante",
  "stoneskin","xanathar-guardiano-della-natura",
  // 5°
  "commune-with-nature","phb2014-evoca-pioggia-di-armi","phb2014-faretra-rapida","tree-stride",
  "xanathar-collera-della-natura","xanathar-colpo-del-vento-dacciaio",
]);
export const extraRangerSpells=Object.freeze([
  // 1°
  "entangle","phb2014-punizione-incandescente",
  // 2°
  "aid","enhance-ability","gust-of-wind","magic-weapon",
  "tasha-evocare-bestia",
  // 3°
  "meld-into-stone","phb2014-arma-elementale","revivify","tasha-evoca-folletto",
  // 4°
  "dominate-beast","tasha-evoca-elementale",
  // 5°
  "greater-restoration",
]);
