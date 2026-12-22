const oath="paladino-giuramento-di-redenzione-";
export const EMISSARY=oath+"emissario-di-redenzione";
export const SPIRIT=oath+"spirito-protettivo";
export const GUARDIAN=oath+"aura-del-guardiano";

export function withRedemption(feature) {
  if (feature.id===EMISSARY) return {...feature,automationLevel:"automatica",quickActionEligible:false,
    missingForExecution:[],runtimeSupport:{status:"implemented",adapter:"emissary",reason:null}};
  if (feature.id===SPIRIT) return {...feature,automationLevel:"automatica",quickActionEligible:false,
    missingForExecution:[],runtimeSupport:{status:"implemented",adapter:"protective-spirit",reason:null}};
  if (feature.id===GUARDIAN) return {...feature,automationLevel:"assistita",quickActionEligible:false,
    missingForExecution:[],runtimeSupport:{status:"implemented",adapter:"guardian",reason:null}};
  return feature;
}

export const VIOLENT=oath+"incanalare-divinita-intimorire-i-violenti";
export const PEACE=oath+"incanalare-divinita-emissario-di-pace";
