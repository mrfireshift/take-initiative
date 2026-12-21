export const KEEPER="ranger-custode-degli-sciami";
export const SWARM=KEEPER+"-sciame-riunito", BITES=SWARM+"-danni-aggiuntivi";
export const PUSH_SWARM=SWARM+"-spostare-il-bersaglio", STEP_SWARM=SWARM+"-muovere-il-ranger";
export const MIGHTY=KEEPER+"-sciame-possente";

export function swarmRollError(option,amount,outcome) {
  if (option?.id!==BITES) return "";
  const n=outcome==="critical"?2:1;
  const die=option.dice==="1d8"?8:6;
  return Number.isInteger(Number(amount)) && amount>=n && amount<=die*n ? "" :
    "Sciame Riunito · indica il tiro di "+n+"d"+die+".";
}

export const TIDE=KEEPER+"-marea-avvolgente";
export const tidePool={id:TIDE+"-usi",classId:"ranger",name:"Marea Avvolgente",
  capacity:{type:"formula",expression:"bonus_competenza"},refresh:[{event:"riposo_lungo",amount:"massimo"}]};
export const DISPERSE=KEEPER+"-dispersione-brulicante";
export const dispersePool={...tidePool,id:DISPERSE+"-usi",name:"Dispersione Brulicante"};
export function withSwarmRules(feature) {
  if (feature.id===DISPERSE) return {...feature,trackedResourcePoolIds:[dispersePool.id],
    resourceCosts:[{poolId:dispersePool.id,amount:1}],runtimeSupport:{status:"implemented",adapter:"resource-only",reason:null},
    description:"Usa la reazione quando subisci danni per ottenere resistenza a quei danni. Poi scegli uno spazio libero visibile entro 9 m. Recuperi gli usi al riposo lungo."};
  return feature.id===TIDE ? {...feature,trackedResourcePoolIds:[tidePool.id],resourceCosts:[{poolId:tidePool.id,amount:1}],
    description:"Azione bonus per volare a 3 m e fluttuare. Dura un minuto o finché non sei incapacitato. Recuperi gli usi al riposo lungo."} : feature;
}
