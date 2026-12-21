const path="barbaro-cammino-della-bestia";
export const HUNT=path+"-chiamata-alla-caccia";
export const INFECTION=path+"-furia-contagiosa";
export function infectionError(request) {
  if (request.id!==INFECTION || request.choice!=="psychic" || request.saveOutcome!=="failed") return "";
  const n=Number(request.amount);
  return Number.isInteger(n) && n>=2 && n<=24 ? "" : "Furia Contagiosa · inserisci il tiro di 2d12.";
}
export const huntPool={id:HUNT+"-usi",name:"Chiamata alla Caccia",
  capacity:{type:"formula",expression:"bonus_competenza",class_id:"barbaro"},
  refresh:[{event:"riposo_lungo",amount:"massimo"}]};
export function withBeastRules(feature) {
  if (feature.id===path+"-forma-della-bestia") return {...feature,defaultEnabled:true};
  if (feature.id===INFECTION) return {...feature,activation:{primary:"innesco"},
    description:"Al colpo di Morso, Coda o Artigli attiva Furia Contagiosa in Attacchi. Su TS Sag fallito scegli 2d12 psichici o un attacco in mischia con la reazione del bersaglio."};
  if (feature.id!==HUNT) return feature;
  const detail="Entrando in Ira scegli altre creature consenzienti e visibili entro 9 m, fino al modificatore di Costituzione (minimo una). Ottieni 5 PF temporanei per creatura. Ognuna può aggiungere 1d6 ai danni di un colpo una volta nel proprio turno.";
  return {...feature,defaultEnabled:true,description:detail,effectPlan:{...feature.effectPlan,detail},
    resourceCosts:[{poolId:huntPool.id,amount:1}],trackedResourcePoolIds:[huntPool.id]};
}

export function huntRollError(rider,outcome) {
  if (rider.id!==HUNT) return "";
  const n=outcome==="critical"?2:1;
  return Number.isInteger(Number(rider.amount)) && rider.amount>=n && rider.amount<=6*n
    ? "" : "Chiamata alla Caccia · indica il tiro di "+n+"d6.";
}
