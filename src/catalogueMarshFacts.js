import { ID } from "./constants.js";
import { catalogueFacts } from "./catalogueFacts.js";
import { ebony, mire } from "./catalogueMarsh.js";

const meta = ID + "/meta", marker = ID + "/spellStaticZone";
const list = value => Array.isArray(value) ? value : Array.isArray(value?.instances) ? value.instances : [];
const saves = new Set(["black-tentacles-save-on-entry", "black-tentacles-save-on-turn-start"]);
const automatic = "black-tentacles-restrained-damage-on-turn-start";
const root = (item, key = marker) => {
  const z = item?.metadata?.[key];
  return item?.id && z?.instanceId && z.casterId && (z.role || "root") === "root" && z.spellId === ebony ? z : null;
};
function belongs(pill, zone) {
  return pill?.active !== false && pill?.id && pill.condition === "Trattenuto"
    && pill.parentEffectId === zone.instanceId && pill.sourceId === zone.casterId
    && (!pill.spellId || pill.spellId === ebony)
    && (saves.has(pill.effectId) || (!pill.effectId && pill.spellId === ebony));
}
const lane = (parent, actor, pill) => "ebony:" + JSON.stringify([parent,actor,pill.id]);

// Ground and holds have independent audiences and lifetimes. If another
// spell has restrained this creature, that condition cannot feed this zone.
export function marshHolds(items, key = marker) {
  const roots = new Map(), actors = [];
  for (const item of items || []) {
    const z = root(item,key);
    if (z) roots.set(z.instanceId,{ zoneId:item.id, zone:z });
    else if (item?.id && item.metadata?.[meta]?.conditions) actors.push(item);
  }
  const live = new Map();
  if (!roots.size) return live;
  for (const actor of actors) {
    const seen = new Set();
    for (const pill of list(actor.metadata[meta].conditions)) {
      const field = roots.get(pill?.parentEffectId);
      if (!field || seen.has(pill.parentEffectId) || !belongs(pill,field.zone)) continue;
      const { instanceId, casterId } = field.zone;
      const id = lane(instanceId,actor.id,pill);
      seen.add(instanceId);
      live.set(id,{ lifecycleId:id, spellId:ebony, casterId, zoneId:field.zoneId, targetIds:[actor.id],
        facts:{ cue:"seize", parent:instanceId, applied:[actor.id], restoring:true } });
    }
  }
  return live;
}

export function marshLifecycles(entries, items, key, isSpellVisual) {
  const result = [];
  for (const entry of entries) {
    if (entry.spellId !== mire && entry.spellId !== ebony) result.push(entry);
    else if (entry.zoneId && entry.preview) result.push({ ...entry,
      targetIds:[], facts:{ active:true, restoring:true } });
  }
  if (key && isSpellVisual(ebony)) result.push(...marshHolds(items,key).values());
  return result;
}

export function marshGripLive(items, event, layer) {
  const live = marshHolds(items).get(event.lifecycleId);
  return live?.facts.parent === layer.marshGrip && live.casterId === event.casterId
    && live.zoneId === event.zoneId && live.targetIds[0] === layer.targetId;
}

function reaction(a, actor, outcome, target, owner, mutation, direct) {
  const zone = root(owner);
  if (!zone || a.spellId !== ebony || zone.instanceId !== a.instanceId || a.casterId !== zone.casterId
    || (a.zoneItemId && a.zoneItemId !== owner.id) || !a.activationId || !actor || actor !== target?.id
    || (a.targetIds?.length && !a.targetIds.includes(actor))) return;
  const repeated = a.triggerId === automatic;
  if (repeated ? outcome !== "confirmed" : !saves.has(a.triggerId) || outcome !== "failed") return;

  const changes = mutation?.changes || mutation?.commitResult?.changes || [];
  const change = changes.find(row => row.id === actor);
  const old = list(change?.before?.conditions ?? target.metadata?.[meta]?.conditions).find(p => belongs(p,zone));
  const held = list(change?.after?.conditions).find(p => belongs(p,zone));
  if (repeated && !old) return;
  const seized = !repeated && held && !old;
  const { spellId, casterId, instanceId } = zone;
  const targetIds = [actor];
  const facts = catalogueFacts({ spellId, casterId, instanceId, targetIds },mutation,direct);
  if (!seized && !facts.damaged.includes(actor)) return;
  const eventId = a.activationId + ":ebony:" + actor;
  return { spellId, casterId, targetIds, eventId, zoneId:owner.id,
    lifecycleId:seized ? lane(instanceId,actor,held) : eventId, persistent:!!seized,
    facts:{ cue:seized ? "seize" : "crush", parent:instanceId,
      applied:seized ? targetIds : [], damaged:facts.damaged.filter(id => id === actor) } };
}

// The two ways of resolving a pending zone activation both use the actual
// mutation. A save never restarts the ground. A later automatic hit never
// starts another hold.
export function marshReminder(notice, plan, items, mutation) {
  const a = notice?.resolution?.activation;
  if (!a || mutation?.status !== "applied" || mutation.committed === false || mutation.duplicate
    || !plan?.activationId || (a.activationId && a.activationId !== plan.activationId)
    || (plan.sourceId && plan.sourceId !== a.casterId)
    || (notice.spellId && notice.spellId !== ebony)) return;
  return reaction({ ...a, activationId:plan.activationId },plan.targetId,plan.outcome,
    items.find(t => t.id === plan.targetId),items.find(t => t.id === a.zoneItemId),mutation);
}

export function marshPanel(plan, mutation, direct) {
  if (plan.spell?.id !== ebony || !plan.requestedZoneTrigger || mutation?.duplicate
    || (mutation && (mutation.status !== "applied" || mutation.committed === false))) return [];
  const trigger = plan.requestedZoneTrigger.activation || plan.requestedZoneTrigger;
  const a = { ...trigger, spellId:ebony, activationId:trigger.activationId || trigger.id,
    instanceId:plan.spellInstanceId, casterId:plan.caster?.id };
  if ((trigger.spellId && trigger.spellId !== ebony) || (trigger.casterId && trigger.casterId !== a.casterId)
    || (trigger.instanceId && trigger.instanceId !== a.instanceId)) return [];
  const owner = plan.triggerRootItems?.find(t => root(t)?.instanceId === a.instanceId);
  const result = [];
  for (const actor of new Set(plan.command?.targeting?.targetIds || [])) {
    const target = plan.entries?.find(row => row.item?.id === actor)?.item;
    const outcome = plan.visualOutcomes?.[actor] || plan.command?.outcomes?.byTarget?.[actor];
    const event = reaction(a,actor,outcome,target,owner,mutation,direct);
    if (event) result.push(event);
  }
  return result;
}
