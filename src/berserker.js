import { ID } from "./constants.js";
import { abilityModifier, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";

export const PRESENCE="barbaro-cammino-del-berserker-presenza-intimidatoria";
export const IMMUNE=PRESENCE+"-immune";
export const presenceCheck={
  timing:"turn-end",actor:"target",mode:"choice",
  label:"Presenza Intimidatoria · ancora in linea di vista ed entro 18 m a fine turno?",
  resolution:{mode:"choice",choiceLabels:{passed:"Mantieni paura",failed:"Termina paura"},
    success:"keep-effect",failure:"remove-effect"},
};

export function presenceNote(profile) {
  const cha=abilityModifier(profile.abilityModifiers,"cha");
  const bonus=proficiencyBonusForLevel(totalCharacterLevel(profile.characterBuild));
  const dc=cha===null || bonus===null ? "8 + competenza + Car" : 8+cha+bonus;
  return "Azione · scegli un bersaglio visibile entro 9 m che ti veda o senta. TS Saggezza CD "+dc+".";
}

const pills=item=>{
  const c=item.metadata?.[ID+"/meta"]?.conditions;
  return Array.isArray(c) ? c : c?.instances || [];
};

export function checkPresenceTarget(item,sourceId,renewInstanceId) {
  if (!item) throw new Error("Bersaglio assente.");
  if (pills(item).some(c=>c.active!==false && c.sourceId===sourceId && c.effectId===IMMUNE))
    throw new Error("Bersaglio immune per 24 ore. Rimuovi l’immunità solo alla scadenza.");
  if (renewInstanceId && !pills(item).some(c=>c.active!==false && c.sourceId===sourceId &&
      c.effectId===PRESENCE && c.parentEffectId===renewInstanceId))
    throw new Error("La paura è già terminata.");
}

export function presencePairs(items,tick) {
  const result=[];
  for (const boundary of tick.boundaries) {
    if (boundary.phase!=="end" || !tick.targetIds.includes(boundary.actorId)) continue;
    const target=items.find(i=>i.id===boundary.actorId);
    if (!target?.position) continue;
    for (const c of pills(target)) {
      if (c.active===false || c.effectId!==PRESENCE || c.condition!=="Spaventato") continue;
      const source=items.find(i=>i.id===c.sourceId);
      if (source?.position) result.push({source,target,instanceId:c.id});
    }
  }
  return result;
}
