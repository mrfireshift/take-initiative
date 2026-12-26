import { SUPERIOR_INSPIRATION, superiorInspiration } from "./bardInspiration.js";
import { ID } from "./constants.js";
import { EVER_READY, TIRELESS } from "./classProgression.js";
import { RELENTLESS, relentlessOperation } from "./battleMaster.js";
import { PERFECT } from "./monkOptions.js";
import { monkHighLevelOperation, stillnessChoices } from "./monkDefenseCore.js";
import { MIND, DICE } from "./psiWarrior.js";
import { initiativeTurnCreatureId } from "./reactionTrackerCore.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";

const meta=item=>item?.metadata?.[ID+"/meta"] || {};
const recoveries=[EVER_READY,TIRELESS,RELENTLESS,PERFECT,SUPERIOR_INSPIRATION];
export const initiativeFeature=id=>recoveries.includes(id) || id===MIND;
export const recoveryOperation=(item,id)=>id===SUPERIOR_INSPIRATION?superiorInspiration(item):id===PERFECT?monkHighLevelOperation(item,id):relentlessOperation(item,id);

// Only an explicit edit can propose an initiative roll. A correction still requires GM confirmation.
// Keep this separate from round transitions, seeded initiatives and virtual turns.
export function initiativeInputPatch(item,value) {
  const state=meta(item).pcAttackState;
  const eligible=recoveries.filter(id=>recoveryOperation(item,id));
  if(!eligible.length && !state?.initiativeRecovery) return {};
  const revision=globalThis.crypto?.randomUUID?.() || Date.now()+"-"+Math.random();
  return {pcAttackState:{...state,version:1,initiativeRecovery:{revision,value,eligible}}};
}

export function mindShieldBlocker(item,turn) {
  const data=meta(item),key=currentInitiativeTurnKey(turn);
  const state=data.pcAttackState,actions=state?.monkTurn;
  if(!key || initiativeTurnCreatureId(turn)!==item?.id || state?.mindShieldTurn===key ||
    state?.lastAttack?.turnKey===key || state?.turnActions?.turnKey===key ||
    (data.speedCheckMovement?.turnKey===key && data.speedCheckMovement.totalMeters>0) ||
    (actions?.turnKey===key && (actions.attacks || actions.bonus || actions.actionFeature || actions.surgeAttacks)))
    return "Solo a inizio del tuo turno, prima di agire.";
  const effects=stillnessChoices(item);
  if(!effects.length) return "Nessun effetto di fascino o paura da terminare.";
  if(effects.some(c=>c.appliedAt?.turnKey===key)) return "Effetto applicato durante il turno corrente.";
  if(data.classFeatureState?.resources?.[DICE]?.current===0) return "Dadi psionici esauriti.";
  return "";
}

export function initiativeChoice(id,item,turn) {
  const data=meta(item),shield=id===MIND,monk=id===PERFECT;
  const event=data.pcAttackState?.initiativeRecovery;
  const offered=event?.eligible?.includes(id) && event.value===data.initiative;
  const disabledReason=shield?mindShieldBlocker(item,turn):recoveryOperation(item,id)?"":"La riserva deve essere vuota.";
  const expected={revision:event?.revision || "",turn:currentInitiativeTurnKey(turn)};
  const name=shield?"start":"initiative";
  const label=shield?"Sono a inizio turno, prima di agire":offered?
    "Confermo il tiro di iniziativa ("+event.value+")":"Ho appena effettuato un nuovo tiro di iniziativa al tavolo";
  return {kind:"choice",label:shield?"Termina fascino e paura":monk?"Recupera 4 ki":"Recupera 1 uso",
    fields:[{type:"checkbox",id:name,required:true,label}],disabledReason,resetOnTurn:[name],
    offer:!disabledReason && (shield || !!offered),
    note:shield?"Spendi un dado psionico per terminare tutti gli effetti di fascino e paura.":
      "Solo se la riserva era vuota al tiro. Il cambio di round non concede recuperi.",
    request:(_,actor)=>shield?{fn:"usePsiPower",args:[actor,id,expected]}:
      monk?{fn:"resolveMonkPrivilege",args:[actor,id,undefined,expected]}:{fn:"regainSuperiority",args:[actor,id,expected]}};
}
