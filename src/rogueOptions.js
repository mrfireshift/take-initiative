const sub="ladro-indagatore-";
export const DETAILS=sub+"occhio-per-i-dettagli";
export const EYE=sub+"occhio-infallibile";
export const EAR=sub+"orecchio-per-l-inganno";
export const STEADY_EYE=sub+"occhio-di-lince";

export const eyePool={id:EYE+"-usi",name:"Occhio Infallibile",classId:"ladro",
  capacity:{type:"formula",expression:"max(1, modificatore_saggezza)"},
  refresh:[{event:"riposo_lungo",amount:"massimo"}]};

export function withRogueRules(feature) {
  if (feature.id!==EYE) return feature;
  return {...feature,trackingMode:"instant",effectPlan:{kind:"none"},
    description:"Se non sei accecato o assordato, percepisci gli inganni magici e i mutaforma trasformati entro 9 m. Il GM conferma la presenza senza svelarne la natura.",
    trackedResourcePoolIds:[eyePool.id],resourceCosts:[{poolId:eyePool.id,amount:1}],
    runtimeSupport:{status:"implemented",adapter:"resource-only",reason:null},missingForExecution:[]};
}

const mastermind="ladro-pianificatore-";
export const TACTICS=mastermind+"maestro-di-tattiche";
export const INTRIGUE=mastermind+"maestro-di-intrighi";
export const MANIPULATOR=mastermind+"manipolatore-intuitivo";
export const DECEIT=mastermind+"anima-ingannevole";

export function deceitNote(id) {
  if (id==="detect-thoughts") return "Anima Ingannevole · serve il consenso del Ladro. Per simulare pensieri opponi Inganno a Intuizione.";
  if (id==="zone-of-truth") return "Anima Ingannevole · nessuna costrizione magica a dire la verità. Verifica al tavolo il divieto di mentire.";
  return "";
}
