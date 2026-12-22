import { ID } from "./constants.js";
import { SPIRIT } from "./paladinRedemption.js";
import { randomDieValue } from "./diceCore.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { quickHPStateOf } from "./quickHpCore.js";
import { activeTransformation } from "./transformationFormsCore.js";

export function protectiveSpiritUpdates(items,boundaries,targetIds,roll=randomDieValue) {
  const updates=new Map(),seen=new Set();
  for (const boundary of boundaries) {
    const {phase,turnKey,actorId}=boundary || {};
    if (phase!=="end" || !turnKey || seen.has(turnKey) || !targetIds.includes(actorId)) continue;
    seen.add(turnKey);
    const item=items.find(i=>i.id===actorId);
    const meta=item?.metadata?.[ID+"/meta"];
    const card=meta?.initiativeCard;
    const level=card?.characterBuild?.find(c=>c?.subclassId==="paladino-giuramento-di-redenzione" && c.classId==="paladino")?.level;
    if (!(level>=15) || item.layer!=="CHARACTER" || item.attachedTo || activeTransformation(meta)) continue;
    const prior=updates.get(actorId);
    const {hp,hpMax,tempHp}=prior ?? quickHPStateOf(meta);
    const list=meta.conditions?.instances ?? meta.conditions;
    if (!hp || hp*2>=hpMax || hasEffectiveCondition(list,"Incapacitato") ||
      (Array.isArray(list) && list.some(c=>c?.active!==false && c?.summaryParts?.some(p=>p?.id==="no-healing"))) ||
      !getEnabledClassFeatures(card).some(f=>f.id===SPIRIT)) continue;
    const next=Math.min(hpMax,hp+roll(6)+Math.floor(level/2));
    updates.set(actorId,{itemId:actorId,hp:next,hpMax,tempHp,hpIntent:{mode:"heal",
      amount:(prior?.hpIntent.amount ?? 0)+next-hp,eventId:"spirito-protettivo-"+turnKey}});
  }
  return [...updates.values()];
}
