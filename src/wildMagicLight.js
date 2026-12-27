import { ID } from "./constants.js";
import { reactionDistanceFunction } from "./reactionSceneContext.js";

const key = ID + "/meta";
const light = "buff:wild-magic-75-76:light";
const illuminated = item => {
  const conditions = item.metadata?.[key]?.conditions;
  const list = conditions?.instances ?? conditions;
  return Array.isArray(list) && list.some(c => c.active !== false && c.effectId === light);
};

// The light lasts a minute. Blindness lasts through the affected creature's
// following turn even if the source disappears or the creature moves away.
export async function lightAtTurnEnd(items, tick, grid) {
  const ends = tick.boundaries.filter(b => b?.phase === "end" && b.turnKey && tick.targetIds.includes(b.actorId));
  if (!ends.length) return [];
  const sources = items.filter(item => item.position && illuminated(item));
  if (!sources.length || !grid?.getDpi || !grid.getScale) return [];
  const [dpi,scale] = await Promise.all([grid.getDpi(),grid.getScale()]).catch(() => []);
  if (!(dpi > 0 && scale?.parsed?.multiplier > 0)) return [];
  const distance = reactionDistanceFunction({dpi,scale});
  const operations = [];
  for (const [id,end] of new Map(ends.map(b => [b.actorId,b]))) {
    const target = items.find(item => item.id === id);
    if (!target?.position || target.attachedTo) continue;
    const source = sources.find(item => item.id === id || (distance(item,target) ?? Infinity) <= 1.5);
    if (!source) continue;
    const { pcAttackTargetConditionImmune } = await import("./pcAttackCore.js");
    if (pcAttackTargetConditionImmune(target,"Accecato",source)) continue;
    operations.push({
      type:"condition:add", conditionName:"Accecato", targetIds:[id],
      instanceIds:{[id]:"wild-magic-blind:" + id + ":" + end.turnKey},
      options:{
        type:"automatic", magical:true, manualRemoval:true, effectId:"wild-magic-blind",
        sourceId:source.id, sourceName:source.name || "Luce radiosa",
        appliedAt:{ actorId:id, phase:"end", turnKey:end.turnKey, round:end.round || 1 },
        expiry:{ mode:"turn-end", actor:"target", actorId:id, remaining:1, anchor:"next-turn" },
      },
    });
  }
  return operations;
}
