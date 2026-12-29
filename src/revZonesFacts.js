import { ID } from "./constants.js";
import { catalogueFacts } from "./catalogueFacts.js";
import { isRevZone, zones } from "./revZonesData.js";

const key = ID + "/spellStaticZone";
const root = (item, zoneKey = key) => {
  const z = item?.metadata?.[zoneKey];
  return item?.id && z?.instanceId && z.casterId && (z.role || "root") === "root" && isRevZone(z.spellId) ? z : null;
};
const winds = new Map([["gusts", "drift"], ["downdraft", "sink"], ["updraft", "rise"]]);
const flow = choice => winds.get(choice || "gusts");
const isFlow = (effectId, choice) => !!flow(choice) && effectId?.startsWith("s-rev-" + flow(choice) + "-A--");

// The held spell can survive the removal of its root. Only the root has
// authoritative geometry and, for Control Winds, the current action's mode.
export function revZonesLifecycles(entries, items, zoneKey) {
  return entries.flatMap(row => {
    if (!isRevZone(row.spellId)) return [row];
    if (!row.zoneId || !row.preview) return [];
    const z = root(items.find(t => t.id === row.zoneId), zoneKey);
    if (!z || z.spellId !== row.spellId || z.instanceId !== row.lifecycleId || z.casterId !== row.casterId) return [];
    const placementChoice = z.ruleChoice || row.placementChoice;
    if (row.spellId === zones.winds && !flow(placementChoice)) return [];
    return [{ ...row, placementChoice, targetIds: [], facts: { active: true, restoring: true } }];
  });
}

// Discard an in-flight packet if its area disappeared or its mode has changed.
export function liveRevZone(items, event, layer) {
  const z = root(items.find(t => t.id === event.zoneId));
  if (!z || z.spellId !== event.spellId || z.casterId !== event.casterId) return false;
  if (layer.persistent && z.instanceId !== event.lifecycleId) return false;
  return z.spellId !== zones.winds || isFlow(layer.effectId, z.ruleChoice || event.placementChoice);
}

// The action mutates ruleChoice in place. A pause consumes no concentration
// and keeps the instance id for resumption. Unrelated scene writes stay quiet.
export function revWindObserver() {
  let epoch, known = new Map();
  function observe(items, sceneEpoch) {
    if (!Array.isArray(items)) return false;
    const next = new Map();
    let changed = false;
    for (const item of items) {
      const z = root(item);
      if (z?.spellId !== zones.winds) continue;
      const choice = z.ruleChoice || "gusts";
      next.set(z.instanceId, choice);
      if (sceneEpoch === epoch && known.has(z.instanceId) && known.get(z.instanceId) !== choice) changed = true;
    }
    known = next;
    epoch = sceneEpoch;
    return changed;
  }
  function stale(live, shown) {
    const current = new Map(live.filter(row => row.spellId === zones.winds).map(row => [row.lifecycleId, row.placementChoice]));
    const removed = [];
    for (const [id, seen] of shown) {
      if (seen.some(row => row.spellId === zones.winds && (!current.has(id) || !isFlow(row.effectId, current.get(id)))))
        removed.push({ id, quiet: true, refresh: true, fadeMs: current.has(id) ? 0 : null });
    }
    return removed;
  }
  return { observe, stale, reset: () => { epoch = undefined; known.clear(); } };
}

function turnCue(spellId, triggerId, outcome) {
  if (spellId === zones.hunger) {
    if (triggerId === "hunger-of-hadar-damage-on-turn-start" && outcome === "confirmed") return "cold";
    if (triggerId === "hunger-of-hadar-save-on-turn-end" && outcome === "failed") return "acid";
  }
  if (spellId === zones.madness && triggerId === "maddening-darkness-save-on-turn-start" &&
    ["failed", "passed"].includes(outcome)) return "scream";
  if (spellId === zones.vortex && triggerId === "maelstrom-save-on-turn-start" && outcome === "failed") return "pull";
}

// Both the turn prompt and the area panel enter here after commit. Validate
// the spell instance and the exact activation, never the current occupant list.
function contact(a, id, outcome, owner, mutation, direct) {
  const z = root(owner);
  if (!z || !id || !a.activationId || z.instanceId !== a.instanceId || z.casterId !== a.casterId ||
    z.spellId !== a.spellId || (a.zoneItemId && a.zoneItemId !== owner.id) ||
    (a.targetIds?.length && !a.targetIds.includes(id))) return;
  const { spellId, casterId, instanceId } = z;
  const cue = turnCue(spellId, a.triggerId, outcome);
  if (!cue) return;
  const targetIds = [id];
  const facts = catalogueFacts({ spellId, casterId, instanceId, targetIds }, mutation, direct);
  const damaged = facts.damaged.includes(id) ? targetIds : [];
  if (cue !== "pull" && !damaged.length) return;
  const eventId = [instanceId, a.activationId, cue, id].join(":");
  return { spellId, casterId, targetIds, eventId, lifecycleId: eventId, zoneId: owner.id, persistent: false,
    facts: { cue, zoneOf: instanceId, outcomes: { [id]: outcome }, damaged } };
}

const applied = mutation => mutation?.status === "applied" && mutation.committed !== false && !mutation.duplicate;

export function revZonesReminder(notice, plan, items, mutation) {
  const a = notice?.resolution?.activation;
  if (!a || !applied(mutation) || !plan?.activationId || (a.activationId && a.activationId !== plan.activationId) ||
      (plan.sourceId && plan.sourceId !== a.casterId) || (notice.spellId && a.spellId && notice.spellId !== a.spellId)) return;
  const owner = items.find(t => t.id === a.zoneItemId);
  return contact({ ...a, activationId: plan.activationId, spellId: a.spellId || notice.spellId },
    plan.targetId, plan.outcome, owner, mutation);
}

export function revZonesPanel(plan, mutation, direct) {
  const spellId = plan.spell?.id;
  if (!isRevZone(spellId) || !plan.requestedZoneTrigger || (mutation ? !applied(mutation) : !direct)) return [];
  const trigger = plan.requestedZoneTrigger.activation || plan.requestedZoneTrigger;
  const a = { ...trigger, spellId, activationId: trigger.activationId || trigger.id,
    instanceId: plan.spellInstanceId, casterId: plan.caster?.id };
  if ((trigger.spellId && trigger.spellId !== spellId) || (trigger.casterId && trigger.casterId !== a.casterId) ||
      (trigger.instanceId && trigger.instanceId !== a.instanceId)) return [];
  const owner = plan.triggerRootItems?.find(t => root(t)?.instanceId === a.instanceId);
  const result = [];
  for (const id of new Set(plan.command?.targeting?.targetIds || [])) {
    const outcome = plan.visualOutcomes?.[id] || plan.command?.outcomes?.byTarget?.[id] ||
      (a.triggerId === "hunger-of-hadar-damage-on-turn-start" ? "confirmed" : "");
    const event = contact(a, id, outcome, owner, mutation, direct);
    if (event) result.push(event);
  }
  return result;
}
