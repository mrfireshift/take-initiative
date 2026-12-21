export const HUNT="barbaro-cammino-della-bestia"+"-chiamata-alla-caccia";
export const huntPool={id:HUNT+"-usi",name:"Chiamata alla Caccia",
  capacity:{type:"formula",expression:"bonus_competenza",class_id:"barbaro"},
  refresh:[{event:"riposo_lungo",amount:"massimo"}]};
export function withBeastRules(feature) {
  if (feature.id!==HUNT) return feature;
  const detail="Entrando in Ira scegli altre creature consenzienti e visibili entro 9 m, fino al modificatore di Costituzione (minimo una). Ottieni 5 PF temporanei per creatura. Ognuna può aggiungere 1d6 ai danni di un colpo una volta nel proprio turno.";
  return {...feature,description:detail,effectPlan:{...feature.effectPlan,detail},
    resourceCosts:[{poolId:huntPool.id,amount:1}],trackedResourcePoolIds:[huntPool.id]};
}

export function huntRollError(rider,outcome) {
  if (rider.id!==HUNT) return "";
  const n=outcome==="critical"?2:1;
  return Number.isInteger(Number(rider.amount)) && rider.amount>=n && rider.amount<=6*n
    ? "" : "Chiamata alla Caccia · indica il tiro di "+n+"d6.";
}
