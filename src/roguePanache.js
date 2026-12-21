import { ID } from "./constants.js";

export const PANACHE="ladro-spadaccino-spavalderia";
const meta=item=>item?.metadata?.[ID+"/meta"] || {};
export function panacheContest(values) {
  const clean={};
  for (const key of ["persuasion","insight"]) {
    if (!String(values?.[key]??"").trim() || !Number.isInteger(Number(values[key])))
      throw new Error("Indica i totali di Persuasione e Intuizione.");
    clean[key]=Number(values[key]);
  }
  return clean;
}

export function panacheSide(item) {
  const group=meta(item).attitude;
  return group==="pc" || group==="ally"?1:group==="enemy"?-1:0;
}
export function panacheChoice(source,target,choice) {
  if (choice==="ostile" || choice==="non-ostile") return choice;
  return panacheSide(source)*panacheSide(target)===-1?"ostile":"non-ostile";
}
export function panacheEffects(item) {
  const list=meta(item).conditions?.instances ?? meta(item).conditions;
  return Array.isArray(list)?list.filter(c=>c?.active!==false && c.effectId===PANACHE && c.sourceId):[];
}
export function panacheAgainst(item,target) {
  return !!target?.id && panacheEffects(item).some(c=>c.condition==="Spavalderia" && c.sourceId!==target.id);
}
export const PANACHE_NOTE="Spavalderia · svantaggio contro questo bersaglio e niente attacchi di opportunità contro di lui.";

export function panachePairs(items,movedIds) {
  const moved=new Set(movedIds);
  const pairs=[];
  if (!moved.size) return pairs;
  for (const target of items) {
    for (const effect of panacheEffects(target)) {
      if (!effect.id || effect.condition!=="Spavalderia" || !(moved.has(target.id) || moved.has(effect.sourceId))) continue;
      const source=items.find(i=>i.id===effect.sourceId);
      if (target.position && source?.position) pairs.push({source,target,instanceId:effect.id});
    }
  }
  return pairs;
}

// Attack rolls count even on a miss. For spells without an attack roll, require an observed effect.
export function panacheBreaks(items,record,changes=[],sourceId="") {
  if (!Array.isArray(record?.targets)) return [];
  const spell=record.source==="spell-area" || !!record.cause?.spellId;
  const attack=!!(record.attack || record.action?.attackOutcome || record.attackOutcome ||
    ["grapple","shove","grapple-pin"].includes(record.maneuver?.kind));
  if (!spell && !attack) return [];
  const actorId=record.casterId || record.actor?.tokenId || sourceId || record.actor?.id;
  const actor=items.find(i=>i.id===actorId);
  if (!actor) return [];
  const removals=[];
  for (const row of record.targets) {
    if (!row?.id) continue;
    const target=items.find(i=>i.id===row.id);
    for (const effect of panacheEffects(target)) {
      if (!effect.id) continue;
      const own=actorId===effect.sourceId;
      if (!own && (!panacheSide(actor) || panacheSide(actor)!==panacheSide(items.find(i=>i.id===effect.sourceId)))) continue;
      const attacked=attack && !["secondary","burst"].includes(row.outcome) &&
        (!record.primaryTargetId || record.primaryTargetId===row.id);
      const harm=row.appliedHpDelta<0 || row.outcome==="failed" || (attacked &&
        (["hit","critical","success"].includes(row.outcome) || record.maneuver?.outcome==="success"));
      const change=changes.find(c=>c.id===row.id);
      const affected=spell && row.outcome!=="immune" && (harm || row.appliedHpDelta>0 ||
        !!change?.fields?.conditions || !!change?.fields?.spells);
      if (effect.condition==="Spavalderia"? !own && (attacked || affected) : effect.condition==="Affascinato" && harm)
        removals.push({itemId:row.id,instanceId:effect.id});
    }
  }
  return removals;
}
