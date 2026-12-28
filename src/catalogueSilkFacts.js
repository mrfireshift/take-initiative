import { ID } from "./constants.js";
import { catalogueFacts } from "./catalogueFacts.js";
import { daggers, silkMask, web } from "./catalogueSilk.js";

const meta = ID + "/meta";
export const silkZoneKey = ID + "/spellStaticZone";
export const silkCells = ID + "/silkCells";
const saves = new Set(["web-save-on-entry","web-save-on-turn-start"]);
const blades = new Set(["cloud-of-daggers-damage-on-entry","cloud-of-daggers-damage-on-turn-start"]);
const list = value => Array.isArray(value) ? value : Array.isArray(value?.instances) ? value.instances : [];

export function silkRoot(item,key = silkZoneKey) {
  const z = item?.metadata?.[key];
  if (item?.id && z?.instanceId && z.casterId && (z.role || "root") === "root" &&
    (z.spellId === web || z.spellId === daggers)) return z;
}

export function burnedCells(item, parent) {
  const current = item?.metadata?.[silkCells];
  return parent && current?.instanceId === parent ? silkMask(current.holes)?.holes || [] : [];
}

function belongs(pill,z) {
  return pill?.id && pill.active !== false && pill.condition === "Trattenuto"
    && pill.sourceId === z.casterId && pill.parentEffectId === z.instanceId
    && (!pill.spellId || pill.spellId === web)
    && (saves.has(pill.effectId) || (!pill.effectId && pill.spellId === web));
}
const lane = (parent,actor,pill) => "silk:" + JSON.stringify([parent,actor,pill.id]);

// Resolve the zone first. A coincident second web, a different restraint,
// and a creature standing on the square have no claim on the same actor.
export function silkHolds(items,key = silkZoneKey) {
  const roots = new Map(), actors = [];
  for (const item of items || []) {
    const z = silkRoot(item,key);
    if (z?.spellId === web) roots.set(z.instanceId,{ z,zoneId:item.id });
    else if (item?.id && item.metadata?.[meta]?.conditions) actors.push(item);
  }
  const live = new Map();
  if (!roots.size) return live;
  for (const actor of actors) {
    const seen = new Set();
    for (const p of list(actor.metadata[meta].conditions)) {
      const field = roots.get(p?.parentEffectId);
      if (!field || seen.has(p.parentEffectId) || !belongs(p,field.z)) continue;
      const { instanceId,casterId } = field.z;
      const id = lane(instanceId,actor.id,p);
      seen.add(instanceId);
      live.set(id,{ lifecycleId:id, spellId:web, casterId, zoneId:field.zoneId, targetIds:[actor.id],
        facts:{ cue:"bind",parent:instanceId,applied:[actor.id],restoring:true } });
    }
  }
  return live;
}

export function silkLifecycles(entries,items,key,isSpellVisual) {
  const result = [];
  for (const entry of entries) {
    if (entry.spellId !== web && entry.spellId !== daggers) {
      result.push(entry);
      continue;
    }
    const root = entry.zoneId && items.find(item=>item.id === entry.zoneId);
    const zone = silkRoot(root,key);
    if (!zone || zone.spellId !== entry.spellId || zone.instanceId !== entry.lifecycleId ||
        zone.casterId !== entry.casterId) continue;
    result.push({...entry,targetIds:[],facts:{restoring:true,holes:burnedCells(root,zone.instanceId)}});
  }
  if (key && isSpellVisual(web)) result.push(...silkHolds(items,key).values());
  return result;
}

export function silkGripLive(items,event,layer) {
  const current = silkHolds(items).get(event.lifecycleId);
  return !!current && current.facts.parent === layer.silkGrip && current.casterId === event.casterId
    && current.zoneId === event.zoneId && current.targetIds[0] === layer.targetId;
}

function committed(a,id,outcome,target,owner,mutation,direct) {
  const z = silkRoot(owner);
  if (!z || a.spellId !== z.spellId || z.instanceId !== a.instanceId || a.casterId !== z.casterId
    || (a.zoneItemId && a.zoneItemId !== owner.id) || !a.activationId || !id || id !== target?.id
    || (a.targetIds?.length && !a.targetIds.includes(id))) return;
  const { spellId,casterId,instanceId } = z;
  const eventId = a.activationId + ":" + spellId + ":" + id;
  const targetIds = [id];
  const base = { spellId,casterId,targetIds,eventId,zoneId:owner.id };
  if (spellId === web) {
    if (outcome !== "failed" || !saves.has(a.triggerId)) return;
    const change = (mutation?.changes || mutation?.commitResult?.changes || [])
      .find(row=>row.id === id);
    const before = list(change?.before?.conditions ?? target.metadata?.[meta]?.conditions);
    const held = list(change?.after?.conditions).find(p=>belongs(p,z));
    if (!held || before.some(p=>belongs(p,z))) return;
    return { ...base,lifecycleId:lane(instanceId,id,held),persistent:true,
      facts:{cue:"bind",parent:instanceId,applied:targetIds,damaged:[]} };
  }
  if (!blades.has(a.triggerId) || (outcome && outcome !== "confirmed")) return;
  const facts = catalogueFacts({spellId,casterId,instanceId,targetIds},mutation,direct);
  if (facts.damaged.includes(id)) return { ...base,lifecycleId:eventId,persistent:false,
    facts:{cue:"cut",parent:instanceId,damaged:targetIds} };
}

export function silkReminder(notice,plan,items,mutation) {
  const a = notice?.resolution?.activation;
  if (!a || mutation?.status !== "applied" || mutation.committed === false || mutation.duplicate
    || !plan?.activationId || (a.activationId && a.activationId !== plan.activationId)
    || (plan.sourceId && plan.sourceId !== a.casterId) || (notice.spellId && notice.spellId !== a.spellId)
    || (a.spellId === daggers && plan.outcome !== "confirmed")) return;
  return committed({...a,activationId:plan.activationId},plan.targetId,plan.outcome,
    items.find(t=>t.id === plan.targetId),items.find(t=>t.id === a.zoneItemId),mutation);
}

export function silkPanel(plan,mutation,direct) {
  const spellId = plan.spell?.id;
  if (![web,daggers].includes(spellId) || !plan.requestedZoneTrigger || mutation?.duplicate
    || (mutation && (mutation.status !== "applied" || mutation.committed === false))) return [];
  const trigger = plan.requestedZoneTrigger.activation || plan.requestedZoneTrigger;
  const a = {...trigger,spellId,activationId:trigger.activationId || trigger.id,
    instanceId:plan.spellInstanceId,casterId:plan.caster?.id};
  if ((trigger.spellId && trigger.spellId !== spellId) || (trigger.casterId && trigger.casterId !== a.casterId)
    || (trigger.instanceId && trigger.instanceId !== a.instanceId)) return [];
  const owner = plan.triggerRootItems?.find(t=>silkRoot(t)?.instanceId === a.instanceId);
  const result = [];
  for (const actor of new Set(plan.command?.targeting?.targetIds || [])) {
    const target = plan.entries?.find(row=>row.item?.id === actor)?.item;
    const outcome = plan.visualOutcomes?.[actor] || plan.command?.outcomes?.byTarget?.[actor];
    const event = committed(a,actor,outcome,target,owner,mutation,direct);
    if (event) result.push(event);
  }
  return result;
}
