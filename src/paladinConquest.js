import { ID } from "./constants.js";

const oath="paladino-giuramento-di-conquista-";
export const CONQUERING=oath+"incanalare-divinita-presenza-conquistatrice";

export const CONQUEROR=oath+"conquistatore-invincibile";
export const REBUKE=oath+"intimorire-sprezzante";
export const CONQUEST=oath+"aura-di-conquista";

export function withConquest(feature) {
  if (feature.id===REBUKE) return {...feature,automationLevel:"automatica",missingForExecution:[],
    runtimeSupport:{status:"implemented",adapter:"hit-retaliation",reason:null}};
  if (feature.id!==CONQUEST) return feature;
  const detail="Velocità 0 per chi teme il Paladino. A inizio turno conferma i danni psichici se il bersaglio non ha copertura totale.";
  return {...feature,automationLevel:"automatica",trackingMode:"active",suppressSourceCardPill:true,
    runtimeSupport:{status:"implemented",adapter:"aura",reason:null},
    duration:{rounds:null,endConditions:["Incapacitato"]},
    effectPlan:{kind:"aura",conditionName:feature.name,radiusByClassLevel:{7:3,18:9},detail,
      targetEffect:{conditionName:feature.name,effectKind:"debuff",detail,
        targeting:{filter:"all",includeCaster:false},mechanics:{movement:{setMeters:0}}}}};
}

export function conquestTrigger(level) {
  const amount=Math.floor(level/2);
  return {id:"conquista-inizio-turno",event:"turn-start",targetMode:"actor",frequency:"once-per-turn",
    resolution:"manual-effect",resolutionData:{damage:{dice:String(amount),type:"psichici"},suggestedAmount:amount},
    label:"Aura di Conquista · "+amount+" danni psichici a inizio turno. Verifica la copertura totale."};
}

export function invincibleConqueror(item) {
  const conditions=item?.metadata?.[ID+"/meta"]?.conditions;
  const list=conditions?.instances ?? conditions;
  return Array.isArray(list) && list.some(c=>c?.active!==false && c?.effectId===CONQUEROR);
}
