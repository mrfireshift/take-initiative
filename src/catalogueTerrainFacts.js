import { ID } from "./constants.js";
import { terrain } from "./catalogueTerrain.js";

const { devil, radiance, hand } = terrain;
const marker = spell => spell === hand ? "maximilian-earth-grasp-restrained" : "sickening-radiance-no-invisibility";
const pieceKey = ID + "/spellBoardToken";
const metaKey = ID + "/meta";
const conditions = item => {
  const pills = item?.metadata?.[metaKey]?.conditions;
  return Array.isArray(pills) ? pills : Array.isArray(pills?.instances) ? pills.instances : [];
};
const belongs = (pill, spellId, casterId, parent) => pill?.active !== false && parent && casterId
  && pill?.effectId === marker(spellId) && pill.parentEffectId === parent
  && (!pill.sourceId || pill.sourceId === casterId) && (!pill.spellId || pill.spellId === spellId);
const lane = (kind,parent,id) => "terrain:" + JSON.stringify([kind,parent,id]);
const managed = id => typeof id === "string" && id.startsWith("terrain:[");
const isPiece = p => p?.kind === "spell-board-token" && p.spellId === hand && p.instanceId && p.casterId;

// A pass over the shared scene. Each local continuation has its own lifetime
// and audience. Neither an area occupant nor a concentration target alone
// counts as an exposed or restrained creature.
function continuations(items, zoneKey) {
  const roots = new Map(), clouds = [], marked = [], live = new Map();
  for (const item of Array.isArray(items) ? items : []) {
    if (!item?.id) continue;
    const piece = item.metadata?.[pieceKey], zone = zoneKey && item.metadata?.[zoneKey];
    if (isPiece(piece)) roots.set(piece.instanceId,{ ...piece,id:item.id });
    if (zone?.instanceId && zone.casterId && [devil,radiance].includes(zone.spellId)) {
      if ((zone.role || "root") === "root") roots.set(zone.instanceId,{ ...zone,id:item.id });
      else if (zone.role === "subzone" && zone.spellId === devil && zone.subzoneType === "dust-cloud")
        clouds.push({ item,zone });
    }
    for (const pill of conditions(item)) if (pill?.parentEffectId && pill.active !== false
      && (pill.effectId === marker(hand) || pill.effectId === marker(radiance))) marked.push({ item,pill });
  }
  for (const { item,zone } of clouds) {
    const root = roots.get(zone.instanceId);
    if (root?.spellId !== devil || zone.casterId !== root.casterId || zone.parentId !== root.id) continue;
    const id = lane("cloud",zone.instanceId,item.id);
    live.set(id,{ lifecycleId:id,spellId:devil,casterId:root.casterId,zoneId:root.id,targetIds:[],
      facts:{ cue:"cloud",restoring:true },parent:zone.instanceId });
  }
  for (const { item,pill } of marked) {
    const root = roots.get(pill.parentEffectId);
    if (!root || ![hand,radiance].includes(root.spellId)
      || !belongs(pill,root.spellId,root.casterId,root.instanceId) || item.id === root.id) continue;
    const grip = root.spellId === hand, cue = grip ? "grasp" : "trace";
    // Repeated failures add exhaustion, not more traces. A new restraint
    // may seize the same target after the previous restraint ended.
    const id = lane(cue,root.instanceId,grip ? [item.id,pill.id || ""] : item.id);
    live.set(id,{ lifecycleId:id,spellId:root.spellId,casterId:root.casterId,
      targetIds:grip ? [item.id,root.id] : [item.id], ...(grip ? { zoneId:root.id } : {}),
      facts:{ cue,applied:[item.id],restoring:true } });
  }
  return live;
}

// Called after the ordinary zone translation. Keep the public veil separate
// from the privately filtered trace on each affected actor.
export function terrainLifecycles(entries, items, zoneKey, isSpellVisual) {
  const base = [], fields = new Map();
  for (const entry of entries) {
    if (entry.spellId === hand) continue;
    if (entry.spellId === devil || entry.spellId === radiance) {
      if (!entry.zoneId || !entry.preview) continue;
      fields.set(entry.lifecycleId,entry);
      base.push({ ...entry,targetIds:[],facts:{ active:true,restoring:true } });
    } else base.push(entry);
  }
  for (const { parent,...entry } of continuations(items,zoneKey).values()) {
    if (!isSpellVisual(entry.spellId)) continue;
    if (parent) {
      const field = fields.get(parent);
      if (field?.zoneId !== entry.zoneId) continue;
      entry.preview = field.preview;
    }
    base.push(entry);
  }
  return base;
}

// Shared scene events and a first snapshot have different meanings. Only
// a newly observed condition can play the entry of a held hand. Restarts,
// a change of observer and Undo go straight to the approved stationary pose.
export function terrainObserver() {
  let epoch, known, previous;
  const pending = new Set(), undone = new Set(), retired = new Set();
  function reset() {
    epoch = undefined;
    known = previous = null;
    pending.clear();
    undone.clear();
    retired.clear();
  }
  function snapshot(entries,items) {
    const next = new Map();
    let positions;
    for (const row of entries) if (managed(row.lifecycleId)) {
      let handId = "", pose = "";
      if (row.facts?.cue === "grasp") {
        handId = row.zoneId;
        if (items) {
          positions ||= new Map(items.map(item => [item?.id,item?.position]));
          const base = positions.get(handId), target = positions.get(row.targetIds[0]);
          if (base && target) pose = JSON.stringify([base.x,base.y,target.x,target.y]);
        }
      }
      next.set(row.lifecycleId,{ handId,pose });
    }
    return next;
  }
  function observe(items, zoneKey, current, undo = false) {
    if (!Array.isArray(items)) return false;
    if (current !== epoch) { reset(); epoch = current; }
    const next = snapshot(continuations(items,zoneKey).values(),items);
    let changed = false;
    if (known) {
      for (const [id,row] of next) {
        if (!known.has(id)) {
          changed = true;
          undone.delete(id);
          retired.delete(id);
          if (!undo) pending.add(id);
        } else if (row.pose && known.get(id).pose !== row.pose) changed = true;
      }
      for (const id of known.keys()) if (!next.has(id)) {
        changed = true;
        pending.delete(id);
        retired.add(id);
        if (undo) undone.add(id);
      }
    } else changed = next.size > 0;
    known = next;
    return changed;
  }
  function reconcile(live, shown, current, items) {
    if (current !== epoch) { reset(); epoch = current; }
    const next = snapshot(live,items);
    const removed = [];
    for (const entry of live) if (pending.delete(entry.lifecycleId)) {
      const row = next.get(entry.lifecycleId);
      const replacing = row?.handId && previous && [...previous].some(([old,prev]) =>
        prev.handId === row.handId && !next.has(old) && shown.has(old) && !undone.has(old));
      entry.facts = { ...entry.facts,restoring:false,...(replacing ? { afterRelease:true } : {}) };
    }
    // A hand may be dragged while its restraint pill is still on the token.
    // Recheck the endpoints without playing a new seizure or moving the token.
    // Cancel pending entries as well, even before the first frame was drawn.
    for (const id of new Set([...retired,...shown.keys()])) if (managed(id)) {
      if (!next.has(id)) removed.push({ id,quiet:undone.has(id) });
      else if (previous?.get(id)?.pose && previous.get(id).pose !== next.get(id).pose)
        removed.push({ id,quiet:true,refresh:true });
    }
    if (!known) known = next;
    previous = next;
    retired.clear();
    undone.clear();
    return removed;
  }
  return { observe,reconcile,reset };
}

export function recordedGust(spellId, casterId, targetIds, visual) {
  if (spellId !== terrain.gust || !casterId || !visual || targetIds?.length !== 1
      || targetIds[0] === casterId || targetIds[0] !== visual.targetId || casterId !== visual.casterId
      || !["passed","failed"].includes(visual.outcome)) return;
  return { outcomes:{ [visual.targetId]:visual.outcome } };
}

export function dustPush({ spellId, casterId, instanceId, activationId, triggerId, targetIds, outcomes, sceneEpoch }) {
  const jet = spellId === terrain.jet;
  if ((!jet && spellId !== devil) || !casterId || !instanceId || !activationId
    || triggerId !== (jet ? "gust-of-wind-save-on-turn-start" : "dust-devil-save-on-turn-end")) return;
  const failed = (targetIds || []).filter(id => id && outcomes?.[id] === "failed");
  if (!failed.length) return;
  const eventId = instanceId + (jet ? ":jet-push:" : ":dust-push:") + activationId;
  return { spellId,casterId,targetIds:failed,eventId,lifecycleId:eventId,persistent:false,sceneEpoch,
    facts:{ cue:"push",zoneOf:instanceId,outcomes:Object.fromEntries(failed.map(id => [id,"failed"])) } };
}

export function terrainReminder(notice, plan, mutation) {
  if (mutation?.status !== "applied" || mutation.duplicate || !plan?.targetId) return;
  const a = notice?.resolution?.activation;
  if (!a || (a.targetIds?.length && !a.targetIds.includes(plan.targetId))) return;
  return dustPush({ spellId:notice.spellId || a.spellId,casterId:a.casterId,instanceId:a.instanceId,
    activationId:plan.activationId,triggerId:a.triggerId,targetIds:[plan.targetId],outcomes:{ [plan.targetId]:plan.outcome } });
}

// Stritola is its own committed save. A successful save still takes the
// compression at half damage. The piece and its child restraint must coexist.
export async function terrainClamp(api, { payload, mutation, targetId, outcome, commandId, sceneEpoch }) {
  const { spellId,action,casterId,instanceId,zoneItemId } = payload || {};
  if (action?.id !== "maximilian-earth-grasp-crush" || spellId !== hand || !casterId || !instanceId
      || !targetId || !["failed","passed"].includes(outcome) || mutation?.status !== "applied" || mutation.duplicate) return;
  const items = await api.scene.items.getItems(t => t.id === targetId || t.metadata?.[pieceKey]?.instanceId === instanceId);
  const piece = items.find(t => {
    const p = t.metadata?.[pieceKey];
    return isPiece(p) && p.casterId === casterId && p.instanceId === instanceId && (!zoneItemId || t.id === zoneItemId);
  });
  const held = items.find(t => t.id === targetId);
  if (!piece || !conditions(held).some(p => belongs(p,hand,casterId,instanceId))) return;
  const operation = commandId || mutation.commandId;
  if (!operation) return;
  const eventId = operation + ":earth-clamp";
  return { spellId,casterId,targetIds:[targetId,piece.id],zoneId:piece.id,impactIds:[targetId],
    eventId,lifecycleId:eventId,sceneEpoch,persistent:false,facts:{ cue:"clamp",applied:[targetId] } };
}
