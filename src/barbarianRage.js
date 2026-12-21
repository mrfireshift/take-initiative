import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { ZERO_HP_UNCONSCIOUS_TYPE } from "./hpConditionRulesCore.js";

export function rageCastingBlock(meta) {
  const pills = meta?.conditions?.instances ?? meta?.conditions;
  return Array.isArray(pills) && pills.some(c=>c?.active!==false && c?.type==="class-feature" && c.effectId==="barbaro-ira")
    ? "Durante l’Ira non puoi lanciare incantesimi." : "";
}

// Death and unconsciousness end Rage. The automatic marker at 0 HP must leave
// time for Relentless Rage, or for the Zealot's Rage Beyond Death.
export function rageEnds(conditions,card) {
  if (hasEffectiveCondition(conditions,"Morto")) return true;
  if (!hasEffectiveCondition(conditions,"Privo di sensi")) return false;
  const barbarian = card?.characterBuild?.find(c=>c.classId==="barbaro");
  const enabled = id=>!card?.classFeaturesConfigured || card.enabledClassFeatureIds?.includes(id);
  const pending = barbarian?.level>=11 && enabled("barbaro-ira-implacabile")
    || barbarian?.level>=14 && barbarian.subclassId==="barbaro-cammino-dello-zelota" && enabled("barbaro-cammino-dello-zelota-ira-imperitura");
  return !pending || hasEffectiveCondition(conditions.filter(c=>c.type!==ZERO_HP_UNCONSCIOUS_TYPE),"Privo di sensi");
}

// The last qualifying event covers one end of the barbarian's turn, even if it
// occurred before entering Rage. The record participates in the event's Undo.
export function checkRageActivity(card) {
  const level = card?.characterBuild?.find(c=>c.classId==="barbaro")?.level;
  if (!level) return false;
  const enabled = id=>!card.classFeaturesConfigured || card.enabledClassFeatureIds?.includes(id);
  return enabled("barbaro-ira") && !(level >= 15 && enabled("barbaro-ira-persistente"));
}

export function rageActivityFields(id,meta,turn) {
  if (!turn?.order?.length || !checkRageActivity(meta.initiativeCard)) return {};
  const index = turn.order.indexOf(id);
  if (index < 0) return {};
  const round = Math.max(1,Math.floor(Number(turn.round)||1)) + (turn.current > index ? 1 : 0);
  return {rageActivity:{value:{round},expected:Object.hasOwn(meta,"rageActivity")
    ? {present:true,value:meta.rageActivity} : {present:false}}};
}

// Unrecorded attacks and damage are common at the table. Silence alone cannot end Rage.
export function rageEndCheck(meta,instance,eventKey) {
  if (!checkRageActivity(meta?.initiativeCard) || instance.type!=="class-feature") return null;
  const [round,,...actor] = eventKey.split(":");
  if (actor.join(":")!==instance.sourceId || meta.rageActivity?.round===Number(round)) return null;
  return {timing:"turn-end",actor:"target",mode:"choice",
    label:"Ira · Dal turno precedente hai attaccato una creatura ostile o subito danni?",
    resolution:{mode:"choice",choiceLabels:{passed:"Sì, mantieni",failed:"Fine Ira"},
      success:"keep-effect",failure:"remove-effect"}};
}
