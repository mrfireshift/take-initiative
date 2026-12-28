import { ID } from "./constants.js";
import { GATE, GLOBE, SPHERE, WALL } from "./catalogueBarrier.js";

const zone = item => item?.metadata?.[ID + "/spellStaticZone"];
const meta = item => item?.metadata?.[ID + "/meta"];
const array = v => Array.isArray(v) ? v : [];
const point = p => Number.isFinite(p?.x) && Number.isFinite(p?.y) ? { x:p.x, y:p.y } : null;
const moves = result => array(result?.sideEffectChanges || result?.commitResult?.sideEffectChanges);
const committed = result => result?.status === "applied" && result.committed !== false && !result.duplicate;
const distance = (a,b) => Math.hypot(a.x - b.x, a.y - b.y);
export const GATE_TURN = ID + "/arcaneGateVisual";

export function barrierSpells(item) {
  return array(meta(item)?.[ID + "/spells"]).filter(s => s?.instanceId && s.active !== false
    && s.castContext?.phase !== "prepare" && [GATE, GLOBE, SPHERE, WALL].includes(s.spellId));
}

export function barrierRoot(items, spell) {
  return items.find(item => {
    const z = zone(item);
    return z?.role === "root" && z.spellId === spell.spellId && z.instanceId === spell.instanceId
      && z.casterId === spell.casterId;
  });
}

// Static zone path positions are offsets from the original point, not centres.
// Older scenes may predate the optional Embers preview on the zone.
export function barrierPreview(item) {
  const shape = item?.metadata?.[ID + "/aoeArea"] || zone(item)?.geometry;
  if (!["line","circle"].includes(shape?.type) || !point(shape.start) || !point(shape.end)) return null;
  const base = point(shape.basePosition) || { x:0, y:0 };
  const position = point(item.position) || base;
  const translate = p => ({ x: p.x + position.x - base.x, y: p.y + position.y - base.y });
  const start = translate(shape.start), end = translate(shape.end);
  return { type:shape.type, start, end, dpi:shape.dpi, radius:distance(start,end) };
}

export function farPortal(items, root) {
  const parent = zone(root);
  return root?.id && items.find(item => {
    const z = zone(item);
    return z?.role === "subzone" && z.spellId === GATE && z.childKind === "portal"
      && z.casterId === parent.casterId && (z.parentZoneId || z.parentId) === root.id
      && (z.parentInstanceId || z.instanceId) === parent.instanceId;
  });
}

export function gateRotation(caster, instanceId, far) {
  const kept = caster?.metadata?.[GATE_TURN];
  const turn = kept?.instanceId === instanceId ? kept[far ? "far" : "near"] : null;
  return Number.isFinite(turn) ? turn : far ? 180 : 0;
}

// A child can be replaced while its parent remains open. Its local video
// follows that particular path and is swept when the child disappears.
function ringVisual(item, caster, far) {
  const z = zone(item), preview = barrierPreview(item);
  if (!item?.id || !z?.instanceId || preview?.type !== "circle" || !(preview.radius > 0)) return null;
  const rotation = gateRotation(caster, z.instanceId, far);
  return {
    spellId: GATE, zoneId: item.id, targetIds: [], casterId: z.casterId, preview,
    lifecycleId: far ? z.instanceId + ":portal:" + item.id : z.instanceId,
    facts: { ring: { far, rotation, instanceId: z.instanceId } },
  };
}

export function restoredBarriers(entry, items) {
  if (entry.spellId === SPHERE) {
    // A concentration alone is not evidence that a creature was enclosed.
    const targetIds = [...entry.targetIds].filter(id => entry.facts?.applied?.includes(id));
    return targetIds.length ? [{ ...entry, targetIds }] : [];
  }
  if (![GATE, GLOBE].includes(entry.spellId)) return null;
  const root = barrierRoot(items,{ spellId:entry.spellId, instanceId:entry.lifecycleId, casterId:entry.casterId });
  if (!root?.id || root.visible === false) return [];
  if (entry.spellId === GLOBE) {
    const preview = barrierPreview(root) || entry.preview;
    return preview ? [{ ...entry, targetIds: [], zoneId:root.id, preview, facts: { restoring: true } }] : [];
  }
  const caster = items.find(t => t.id === entry.casterId);
  const far = farPortal(items, root);
  return [ringVisual(root,caster,false), far?.visible !== false && ringVisual(far,caster,true)]
    .filter(Boolean).map(row => ({ ...row, facts: { ...row.facts, restoring: true } }));
}

export function gateAction({ payload, result, items, targetIds = [], eventId }) {
  if (!committed(result) || !eventId || payload?.spellId !== GATE || !payload.instanceId) return null;
  const root = barrierRoot(items, payload);
  const child = farPortal(items, root);
  if (!root || !child || root.visible === false || child.visible === false) return null;
  const caster = items.find(t => t.id === payload.casterId);
  const near = ringVisual(root,caster,false), far = ringVisual(child,caster,true);
  if (!near || !far) return null;
  const action = payload.action?.id || payload.actionId;
  if (action === "arcane-gate-far-portal") {
    const added = zone(child)?.activationId && moves(result).some(c => c.id === child.id && c.before === null && c.after?.id === child.id
      && zone(c.after)?.activationId === zone(child)?.activationId);
    return added ? { ...far, eventId: eventId + ":portal" } : null;
  }
  if (action !== "arcane-gate-traverse" || targetIds.length !== 1) return null;
  const [id] = targetIds;
  const change = moves(result).find(c => c.id === id && c.type === "token:teleport");
  const origin = point(change?.beforePosition || change?.before?.position);
  const destination = point(change?.afterPosition || change?.after?.position);
  if (!id || !origin || !destination || distance(origin,destination) < 1) return null;
  // Only the explicit active-side action reaches here. A walk through the
  // back face is silent. Support travel in either direction.
  const ring = e => ({ center: e.preview.start, rotation: e.facts.ring.rotation });
  const a = ring(near), b = ring(far);
  const forward = distance(origin,a.center) + distance(destination,b.center);
  const backward = distance(origin,b.center) + distance(destination,a.center);
  if (Math.abs(forward - backward) < 1) return null;
  const [entry, exit] = forward < backward ? [a,b] : [b,a];
  return { spellId:GATE, casterId:payload.casterId, targetIds:[id], persistent:false,
    eventId: eventId + ":transit", lifecycleId: eventId + ":transit",
    facts: { cue:"transit", transit: { id, origin, destination, entry, exit } } };
}

export async function showGateAction(api, send, payload, result, targetIds, commandId, sceneEpoch, current) {
  if (payload?.spellId !== GATE || !committed(result)) return;
  const items = await api.scene.items.getItems();
  const event = gateAction({ payload, result, items, targetIds, eventId: commandId || result.commandId });
  if (event && current()) await send({ ...event, sceneEpoch });
}

// A GM may label the next manual removal as Disintegrate. The duration, HP,
// target selection and zone lifetime remain the game's, even if a cue is armed.
export function brokenBarrier(entry, result, cue, now) {
  if (!committed(result) || !cue?.source || !cue.owner || !Number.isFinite(cue.until)
    || !(now <= cue.until && now >= cue.until - 60000) || entry.lifecycleId !== cue.instanceId
    || entry.casterId !== cue.casterId || entry.spellId !== cue.spellId
    || ![SPHERE,WALL].includes(cue.spellId)) return null;
  const operations = array(result.operations || result.plan?.operations);
  if (operations.some(op => ["effects:tick-round","effects:tick-boundaries","spell:adjust"].includes(op.type))
    || !operations.some(op => op.type === "spell:remove-instance" && op.instanceId === cue.instanceId
      && op.targetIds?.includes(cue.owner))) return null;
  const change = array(result.changes || result.plan?.changes).find(c => c.id === cue.owner);
  const same = s => s?.instanceId === cue.instanceId && s.spellId === cue.spellId && s.casterId === cue.casterId;
  if (!array(change?.before?.spells).some(same) || !Array.isArray(change.after?.spells)
    || change.after.spells.some(same)) return null;
  const facts = { cue:"barrier", destroyedBarrier:true };
  if (cue.spellId === SPHERE) return { casterId:cue.source, targetIds:[cue.owner], facts:{ ...facts, shell:cue.owner } };
  const root = barrierRoot(moves(result).filter(c => c.after === null && c.before).map(c => c.before), cue);
  const preview = barrierPreview(root);
  return preview ? { casterId:cue.source, targetIds:[], preview, facts } : null;
}
