import { isActorIdentityCandidate } from "./actorIdentityCore.js";
import { ID } from "./constants.js";
import { EMISSARY } from "./paladinRedemption.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";

const key=ID+"/meta";
export function hasEmissary(item) {
  const card=item?.metadata?.[key]?.initiativeCard;
  return card?.characterBuild?.some(c=>c?.subclassId==="paladino-giuramento-di-redenzione" && c.level>=20)
    && getEnabledClassFeatures(card).some(f=>f.id===EMISSARY);
}

// A linked character keeps their identity on a different map. Unlinked monsters only have a token.
export function creatureKey(item) {
  const meta=item?.metadata?.[key];
  const actor=meta?.actorProfileId || meta?.initiativeCard?.actorProfileId;
  return actor && isActorIdentityCandidate(item) ? "actor:"+actor : item?.id ? "token:"+item.id : "";
}

export function emissaryProtects(target,source) {
  if (!source?.id || !target?.id || target.id===source.id || !hasEmissary(target)) return false;
  const other=source.creatureKey || creatureKey(source);
  return other!==creatureKey(target) && !target.metadata[key].redemptionExcluded?.includes(other);
}

// Use the original command, before concentration, shared pools and returned damage add other HP writes.
export function emissaryExclusions(items,record,operations=[],fallbackId="") {
  const sourceId=record?.casterId || record?.actor?.tokenId || fallbackId || record?.actor?.id;
  if (!sourceId) return null;
  const actor=items.find(i=>i.id===sourceId);
  if (!hasEmissary(actor)) return null;
  const meta=actor.metadata[key];
  const previous=meta.redemptionExcluded;
  const excluded=new Set(Array.isArray(previous)?previous:[]);
  const before=excluded.size;
  function add(id) {
    if (!id || id===actor.id) return;
    const target=items.find(i=>i.id===id);
    const other=creatureKey(target);
    if (other && other!==creatureKey(actor)) excluded.add(other);
  }
  const spell=record?.source==="spell-area" || record?.cause?.spellId;
  const attack=record?.attack || record?.action?.attackOutcome || record?.attackOutcome ||
    ["grapple","shove","grapple-pin"].includes(record?.maneuver?.kind);
  for (const row of record?.targets || []) {
    const attacked=attack && !["secondary","burst"].includes(row.outcome) &&
      (!record.primaryTargetId || record.primaryTargetId===row.id);
    if (spell || attacked || row.requestedDamage>0 || row.appliedHpDelta<0) add(row.id);
  }
  for (const op of operations) {
    if (op.type!=="hp:set") continue;
    for (const update of op.updates || []) {
      const intents=update.hpIntents?.length ? update.hpIntents : [update.hpIntent];
      if (intents.some(i=>i?.mode==="damage" && i.amount>0 && !String(i.eventId).endsWith(":emissary"))) add(update.itemId);
    }
  }
  if (excluded.size===before) return null;
  return {id:actor.id,fields:{redemptionExcluded:{mode:"set",value:[...excluded].sort(),
    expected:previous===undefined?{present:false}:{present:true,value:previous}}}};
}
