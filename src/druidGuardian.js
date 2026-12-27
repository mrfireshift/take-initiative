import { ID } from "./constants.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { quickHPStateOf } from "./quickHpCore.js";
import { inSpiritAura } from "./druidSpiritAura.js";
import { GUARDIAN_SPIRIT, shepherdSummon, spiritStay } from "./druidOptions.js";

const metaOf=item=>item?.metadata?.[ID+"/meta"];

export function guardianSpiritUpdates(items,boundaries,targetIds) {
  const updates=new Map(),seen=new Set();
  for (const {phase,turnKey,actorId} of boundaries) {
    if (phase!=="end" || !turnKey || seen.has(turnKey) || !targetIds.includes(actorId)) continue;
    seen.add(turnKey);
    const item=items.find(i=>i.id===actorId);
    const meta=metaOf(item);
    const summon=shepherdSummon(meta);
    if (!summon || item.layer!=="CHARACTER" || item.attachedTo) continue;
    const owner=metaOf(items.find(i=>i.id===summon.sourceId));
    const spirit=spiritStay(owner?.conditions);
    if (!spirit || !inSpiritAura(spirit,item)) continue;
    const card=owner.initiativeCard;
    const level=card?.characterBuild?.find(c=>c.classId==="druido" && c.subclassId==="druido-circolo-del-pastore")?.level;
    if (!(level>=10) || !getEnabledClassFeatures(card).some(f=>f.id===GUARDIAN_SPIRIT)) continue;
    const list=meta.conditions?.instances ?? meta.conditions;
    const prior=updates.get(actorId);
    const {hp,hpMax,tempHp}=prior ?? quickHPStateOf(meta);
    if (hp>=hpMax || hasEffectiveCondition(list,"Morto") ||
        list.some(c=>c?.active!==false && c?.summaryParts?.some(p=>p?.id==="no-healing"))) continue;
    const next=Math.min(hpMax,hp+Math.floor(level/2));
    updates.set(actorId,{itemId:actorId,hp:next,hpMax,tempHp,hpIntent:{mode:"heal",
      amount:(prior?.hpIntent.amount ?? 0)+next-hp,eventId:"spirito-guardiano-"+turnKey}});
  }
  return [...updates.values()];
}
