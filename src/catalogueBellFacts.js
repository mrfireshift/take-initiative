import { ID } from "./constants.js";
import { getEffectiveConditionInstances } from "./conditionRulesCore.js";

export const chill = "chill-touch";
export const guiding = "guiding-bolt";
export const toll = "xanathar-rintocco-dei-morti";
const list = value => Array.isArray(value) ? value : [];

// The attack console stores a spell and its linked pill. The spell panel
// can store just the pill. In both cases its real id identifies the mark.
export function attackMarks(conditions, spells, holder, spellId = guiding, effectId = spellId === chill ? "healing-blocked" : "next-attack-advantage") {
  const all = list(conditions?.instances ?? conditions);
  if (!all.some(c => c?.effectId === effectId)) return [];
  return getEffectiveConditionInstances(all).filter(c => {
    if (!c.id || !c.sourceId || c.derived || c.effectId !== effectId
      || (c.targetId && c.targetId !== holder) || (c.spellId && c.spellId !== spellId)) return false;
    if (!c.parentEffectId) return c.spellId === spellId;
    return list(spells).some(s => s?.instanceId === c.parentEffectId && s.active !== false
      && s.spellId === spellId && (!s.casterId || s.casterId === c.sourceId));
  });
}

// The PC attack reply omits all snapshots. A bare condition id cannot
// prove which shot applied it; include the id of the new parent as well.
export function compactBeacon(change, spellId = guiding) {
  const { before, after, id } = change || {};
  if (!id || !Array.isArray(before?.spells) || !Array.isArray(after?.spells)) return;
  const parents = new Set(before.spells.map(s => s?.instanceId));
  const fresh = attackMarks(after.conditions, after.spells, id, spellId).find(c =>
    c.parentEffectId && !parents.has(c.parentEffectId) &&
    !list(before.conditions?.instances ?? before.conditions).some(old => old?.id === c.id));
  if (fresh) return { instanceId: fresh.parentEffectId, id: fresh.id };
}

export function attackMarkFacts(changes, instanceId, casterId, selected, outcomes, spellId) {
  const entries = [];
  for (const { id, before, after, attackVisual } of changes) {
    if (!selected.has(id) || !["hit", "critical"].includes(outcomes[id])) continue;
    const token = spellId === chill ? attackVisual?.clasp : attackVisual?.beacon;
    if (!after && token?.id && instanceId && token.instanceId === instanceId) {
      entries.push([id, token.id]);
      continue;
    }
    const old = new Set(list(before?.conditions?.instances ?? before?.conditions).map(c => c?.id));
    const mark = attackMarks(after?.conditions, after?.spells, id, spellId).find(c =>
      c.sourceId === casterId && !old.has(c.id) && (!c.parentEffectId || c.parentEffectId === instanceId));
    if (mark) entries.push([id, mark.id]);
  }
  const beacons = Object.fromEntries(entries);
  return { outcomes, beacons, applied: Object.keys(beacons) };
}

export function restoredBeacons(meta, holder, spellId = guiding) {
  return attackMarks(meta.conditions, meta[ID + "/spells"], holder, spellId).map(c => ({
    lifecycleId: c.parentEffectId || c.id + ":film", spellId,
    casterId: c.sourceId, targetIds: [holder], film: !c.parentEffectId,
    facts: { restoring: true, applied: [holder], beacons: { [holder]: c.id } },
  }));
}

export function holdsBeacon(item, id, spellId = guiding) {
  const meta = item?.metadata?.[ID + "/meta"];
  return !!id && !!meta && attackMarks(meta.conditions, meta[ID + "/spells"], item.id, spellId).some(c => c.id === id);
}
