import { ID } from "./constants.js";
import { bardSpellDC, UNBREAKABLE } from "./bardSongs.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";

const stopped=UNBREAKABLE+":stopped",passed=UNBREAKABLE+":passed";
const data=item=>item?.metadata?.[ID+"/meta"] || {};
function list(item) {
  const c=data(item).conditions;
  return Array.isArray(c) ? c : c?.instances || [];
}
export const MAJESTY_NOTE="Svantaggio al TS · Maestà Inviolabile";
export const majestySources=item=>list(item).filter(c=>c.effectId===passed && c.active!==false && !c.activation).map(c=>c.sourceId);

// An attempt, even if it is later redirected, counts for that attacker on this turn.
export function majestyAttempt(attacker,target,turn) {
  if (!attacker?.id || !target?.id || attacker.id===target.id) return null;
  const key=currentInitiativeTurnKey(turn);
  const marker=key && list(attacker).find(c=>[stopped,passed].includes(c.effectId) && c.sourceId===target.id &&
    c.appliedAt?.turnKey===key && (c.active!==false || c.activation));
  if (marker) return marker.effectId===stopped ? {blocked:true,short:"Maestà · cambia bersaglio",
    text:"TS fallito. Scegli un altro bersaglio o perdi l’attacco."} : null;
  const pill=list(target).find(c=>c.active!==false && c.effectId===UNBREAKABLE);
  if (!pill || hasEffectiveCondition(list(target),"Incapacitato")) return null;
  const dc=bardSpellDC(data(target).initiativeCard);
  return {attackerId:attacker.id,bardId:target.id,instanceId:pill.id,key,
    short:"Maestà · TS Carisma"+(dc?" CD "+dc:""),
    text:"Al primo tentativo nel turno, TS Carisma"+(dc?" CD "+dc:"")+". Se fallisce scegli un altro bersaglio o perdi l’attacco."};
}

export function majestySaveOperation(row,success,appliedAt) {
  const sourceTurn=mode=>({mode,actor:"source",actorId:row.bardId,remaining:1,anchor:"next-turn"});
  return {type:"condition:add",targetIds:[row.attackerId],
    conditionName:success?"Maestà · svantaggio ai TS":"Maestà · attacco impedito",
    options:{type:"automatic",effectId:success?passed:stopped,sourceId:row.bardId,appliedAt,manualRemoval:true,
      ...(success ? {activation:sourceTurn("turn-start"),expiry:sourceTurn("turn-end")}
        : {expiry:{mode:"turn-end",actor:"source",actorId:appliedAt.actorId,remaining:1}})}};
}
