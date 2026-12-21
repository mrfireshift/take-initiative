import { ID } from "./constants.js";

export const AIM="ladro-steady-aim";
export const optionalAim={
  id:AIM,name:"Mira Stabile",classId:"ladro",subclassId:"",minimumLevel:3,defaultEnabled:false,
  collection:"privilegi",source:"tasha",sourceLabel:"Calderone Omnicomprensivo di Tasha · opzionale",
  trackingMode:"instant",targetMode:"self",activation:{primary:"azione_bonus"},automationLevel:"assistita",
  completenessStatus:"implemented",runtimeSupport:{status:"implemented",adapter:"resource-only"},
  resourceCosts:[],trackedResourcePoolIds:[],
  description:"Confermi di non esserti mosso in questo turno. Hai vantaggio al prossimo tiro per colpire e velocità zero fino a fine turno.",
};

const meta=item=>item?.metadata?.[ID+"/meta"] || {};
export function aimLimitsMovement(item,turnKey) {
  const turn=meta(item).pcAttackState?.monkTurn;
  return !!turnKey && turn?.turnKey===turnKey && turn.bonus==="aim";
}
export function aimReady(item,turnKey) {
  return aimLimitsMovement(item,turnKey) && !meta(item).pcAttackState.monkTurn.aimUsed;
}
export function hasMoved(item,turnKey) {
  const {speedCheckMovement:movement,pcAttackState}=meta(item);
  const actions=pcAttackState?.turnActions;
  return !!turnKey && ((movement?.turnKey===turnKey && movement.totalMeters>0)
    || (actions?.turnKey===turnKey && actions.costMeters>0));
}
