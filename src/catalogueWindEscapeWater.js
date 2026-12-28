import { ID } from "./constants.js";
import { near, pos, sphere, waterPill, list } from "./catalogueWindEscape.js";
import { publicAnchors } from "./visualAudience.js";

const channel = ID + "/portrait-water-exit";
const zoneKey = ID + "/spellStaticZone";
const held = (target,parent) => list(target?.metadata?.[ID + "/meta"]?.conditions)
  .some(c => c.active !== false && c.effectId === waterPill && c.parentEffectId === parent);
const TIMEOUT = 1500;
const character = item => item?.type === "IMAGE" && item.layer === "CHARACTER" && !item.attachedTo;

// The in-memory key is the very plan that will be committed. No change to a
// token, zone, command, recovery journal or undo entry. A failed plan leaves
// nothing a retry or a new scene can play.
export function exitsOf(plan, command, descriptors, items, prepared) {
  if (!command?.commandId || !["save-resolution","reminder-resolution"].includes(command.kind)) return [];
  if (command.kind === "reminder-resolution" && command.history?.payload?.outcome !== "passed") return [];
  const exits = [];
  for (const move of prepared) {
    if (move?.type !== "token:teleport" || !move.skipAnimation || !move.preserveVisibility || !move.id
      || !pos(move.beforePosition) || !pos(move.afterPosition) || near(move.beforePosition,move.afterPosition)) continue;
    // Explicit successful saves only. No carriage, over-capacity spill, automatic
    // size ejection, manual drag, ordinary teleport or zone displacement.
    const request = descriptors.find(d => d?.type === "token:eject-from-zone" && d.targetIds?.includes(move.id));
    if (!request?.instanceId || plan.carriageEjections?.some(e => e.targetId === move.id)) continue;
    const instance = request.instanceId;
    const root = items.find(item => {
      const z = item?.metadata?.[zoneKey];
      return z?.role === "root" && z.spellId === sphere && z.instanceId === instance && z.casterId;
    });
    if (!root?.id) continue; // Only the two uses of an existing sphere, not its first placement.
    const casterId = root.metadata[zoneKey].casterId, id = move.id;
    const target = items.find(t => t.id === id);
    if (!character(target) || !near(target.position,move.beforePosition)) continue;
    const release = held(target,instance);
    if (release) {
      const change = list(plan.changes).find(c => c.id === id);
      const here = c => c.active !== false && c.effectId === waterPill && c.parentEffectId === instance;
      if (!list(change?.before?.conditions).some(here) || !change.after || !("conditions" in change.after)
        || list(change.after.conditions).some(here)) continue;
    }
    const data = {
      id, casterId, instance, rootId:root.id, frames:release ? 10 : 11,
      eventId:command.commandId + ":water-exit:" + id,
      origin:{x:move.beforePosition.x,y:move.beforePosition.y},
      expected:{x:move.afterPosition.x,y:move.afterPosition.y},
    };
    exits.push({ data, destination:publicAnchors(items,[casterId,id]) ? "ALL" : "LOCAL" });
  }
  return exits;
}

export function waterQueue() {
  const planned = new WeakMap();
  return {
    remember(plan, command, descriptors, items, prepared) {
      try {
        const exits = exitsOf(plan,command,descriptors,items,prepared);
        if (exits.length) planned.set(plan,exits);
      } catch (error) { console.warn("[sfera] preparazione",error); }
    },
    // After the successful condition commit, just before the existing
    // ejections run. The message by itself cannot create a single frame.
    arm(api, plan, now) {
      const exits = planned.get(plan);
      if (!exits) return;
      planned.delete(plan);
      if (!Number.isFinite(now)) return;
      for (const { data,destination } of exits) {
        try {
          void api.broadcast.sendMessage(channel,{...data,at:now},{destination})
            .catch(error => console.warn("[sfera] avviso",error));
        } catch (error) { console.warn("[sfera] avviso",error); }
      }
    },
    listen(api,{ current,clock,active,show }) {
      const pending = new Map();
      let previous = new Map(), scene;
      const stopStage = api.broadcast.onMessage(channel,({data}) => {
        if (!data?.id || !data.casterId || !data.instance || !data.eventId || !data.rootId
          || ![10,11].includes(data.frames) || !Number.isFinite(data.at) || !pos(data.origin)
          || !pos(data.expected) || near(data.origin,data.expected) || pending.size >= 64
          || !active(data.instance) || scene !== current() || !near(previous.get(data.id),data.origin)) return;
        pending.set(data.id,{ data,epoch:current() });
      });
      function observe(items,meta) {
        const epochNow = current();
        const old = previous;
        previous = new Map();
        scene = epochNow;
        if (!Array.isArray(items) || !active()) { pending.clear(); return; }
        for (const t of items) if (character(t) && pos(t.position)) previous.set(t.id,{x:t.position.x,y:t.position.y});
        if (!pending.size) return;
        if (meta?.origin) { pending.clear(); return; }
        const now = clock();
        for (const [id,{data,epoch}] of pending) {
          const victim = items.find(t => t.id === id);
          const root = items.find(t => t.id === data.rootId)?.metadata?.[zoneKey];
          if (current() !== epoch || !Number.isFinite(now) || Math.abs(now-data.at) > TIMEOUT || !character(victim)
            || root?.spellId !== sphere || root.instanceId !== data.instance || root.casterId !== data.casterId
            || !active(data.instance)) { pending.delete(id); continue; }
          if (near(victim.position,data.origin)) continue;
          pending.delete(id);
          if (!near(old.get(id),data.origin) || !near(victim.position,data.expected) || held(victim,data.instance)) continue;
          // Only seeing the destination actually written starts the clock, at
          // this same scene update. A late packet never pulls a portrait back.
          show({ spellId:sphere, casterId:data.casterId, targetIds:[id], originEpoch:epoch,
            resolvedEventId:data.eventId, resolvedLifecycleId:data.eventId,
            facts:{ cue:"water-release", zoneOf:data.instance, escape:{
              id, origin:data.origin, expected:data.expected, frames:data.frames,
            } } },now);
        }
      }
      return { observe,stop() { pending.clear(); previous.clear(); stopStage?.(); } };
    },
  };
}
