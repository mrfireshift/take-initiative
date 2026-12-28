import OBR from "@owlbear-rodeo/sdk";
import { hasCapability, sendTo } from "#platform";
import { publicAnchors, visualAnchors, receiverViews } from "./visualAudience.js";
import { ID } from "./constants.js";
const META_KEY = ID + "/meta";
import { directionFor } from "./spellDirection.js";

// The GM's copy never travels over a public channel. A host without addressed
// delivery still plays local cues and can restore an authorised persistent state.
export async function sendReservedVisual(channel, event) {
  const items = await OBR.scene.items.getItems(visualAnchors(event)).catch(() => []);
  const views = receiverViews(directionFor(event.spellId), event, items);
  await OBR.broadcast.sendMessage(channel, event, { destination: "LOCAL" });
  const gm = await OBR.player.getRole().catch(() => "") === "GM";
  for (const { players, remote, personal } of views) {
    if (remote) await OBR.broadcast.sendMessage(channel, remote, { destination: "REMOTE" });
    if (!personal) continue;
    if (hasCapability("addressedMessages")) {
      await sendTo({ players, gm: !gm }, channel, personal);
    } else if (personal.lifecycleId) {
      // Owlbear: an opaque notification, never the film, the target or its position.
      // The receiver reads only the confirmed state already available to that player.
      for (const player of players) await OBR.broadcast.sendMessage(channel, {
        personalCue: true, player, lifecycleId: personal.lifecycleId, mode: personal.mode,
      }, { destination: "REMOTE" });
    }
  }
}

// Undo normally carries just lifecycle IDs. A private target list is still private,
// even when there is no video URL in the message.
export async function sendVisualUndo(channel, event, scores, destination) {
  const secret = entry => {
    const score = scores.get(entry.lifecycleId);
    return score?.private || score?.casterOnly || score?.gmOnly;
  };
  if (destination === "LOCAL" || ![...event.removed,...event.restored].some(secret)) {
    return OBR.broadcast.sendMessage(channel, event, { destination });
  }
  await OBR.broadcast.sendMessage(channel, event, { destination: "LOCAL" });
  const remote = { ...event, removed: event.removed.filter(e => !secret(e)), restored: event.restored.filter(e => !secret(e)) };
  if (remote.removed.length || remote.restored.length) {
    await OBR.broadcast.sendMessage(channel, remote, { destination: "REMOTE" });
  }
  let suffix = 0;
  for (const key of ["removed", "restored"]) for (const entry of event[key].filter(secret)) {
    const score = scores.get(entry.lifecycleId);
    const ids = [...new Set([entry.casterId, ...entry.targetIds].filter(Boolean))];
    const items = await OBR.scene.items.getItems(ids).catch(() => []);
    const views = receiverViews(score, { ...entry, mode: "end", eventId: event.eventId, layers: [] }, items);
    for (const { personal, players } of views) {
      if (!personal) continue;
      const notice = { ...event, eventId: event.eventId + ":p" + ++suffix, removed: [], restored: [] };
      if (hasCapability("addressedMessages")) {
        notice[key] = [{ ...entry, targetIds: personal.targetIds }];
        await sendTo({ players }, channel, notice);
      } else {
        notice[key] = [{ lifecycleId: entry.lifecycleId, partial: false, targetIds: [] }];
        for (const player of players) await OBR.broadcast.sendMessage(channel, { ...notice, player }, { destination: "REMOTE" });
      }
    }
  }
}

// Filter before creating any local video, including after a reconnect. Only the GM
// and the assigned viewer see subjective cues. Other clients still process cleanup.
export async function visiblePartyLayers(event, layers) {
  const score = directionFor(event.spellId);
  const role = await OBR.player.getRole().catch(() => "");
  if (role === "GM") return layers;
  if (score?.gmOnly) return [];
  const ids = visualAnchors(event);
  if (score?.encounter === "spirit" && event.zoneId) ids.push(event.zoneId);
  const tokens = await OBR.scene.items.getItems(ids).catch(() => []);
  if (!publicAnchors(tokens, ids)) return [];
  if (!score?.private && !score?.casterOnly && !layers.some(l => l.privateCaster)) return layers;
  const player = await OBR.player.getId().catch(() => "");
  const allowed = id => player && tokens.some(t => t.id === id && (t.metadata?.[META_KEY]?.assignedPlayer?.id || t.createdUserId) === player);
  return layers.filter(l => {
    if (score?.private) return allowed(l.targetId || event.targetIds?.[0]);
    return (!score?.casterOnly && !l.privateCaster) || allowed(event.casterId);
  });
}

// The two ends of a bond can move independently. Recompute its pose on changes
// to the shared tokens only. Nothing here changes the scene or either token.
export function followBond(event, layer, id, plan, read, live) {
  if (!OBR.scene.items.onChange || !OBR.scene.local.updateItems) return () => {};
  let sequence = 0;
  let previous = "";
  return OBR.scene.items.onChange(async () => {
    const current = ++sequence;
    const records = await read([layer.targetId, event.casterId], event.dpi);
    if (!live() || sequence !== current) return;
    // forward: drawn from the caster (Witch Bolt); otherwise from the creature bound.
    const [a, b] = (layer.forward ? [event.casterId, layer.targetId] : [layer.targetId, event.casterId]).map(key => records.find(r => r.id === key)?.center);
    const length = a && b ? Math.hypot(b.x - a.x, b.y - a.y) : 0;
    const key = JSON.stringify([a,b]);
    if (key === previous) return;
    previous = key;
    await OBR.scene.local.updateItems([id], items => {
      if (!live() || sequence !== current) return;
      for (const t of items) {
        t.visible = length > 0;
        if (!length) continue;
        t.position = { ...a };
        t.rotation = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
        t.scale = { x: length * layer.effect.dpi / (event.dpi * plan.distance), y: plan.scaleY };
      }
    }).catch(() => {});
  });
}
