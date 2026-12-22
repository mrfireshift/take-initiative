import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
const META_KEY = ID + "/meta";
import { directionFor } from "./spellDirection.js";

// Filter before creating any local video, including after a reconnect. Only the GM
// and the assigned viewer see subjective cues. Other clients still process cleanup.
export async function visiblePartyLayers(event, layers) {
  const score = directionFor(event.spellId);
  if ((score?.encounter || score?.visibleOnly) && (event.mode !== "end" || score?.id.startsWith("ladro-")) && await OBR.player.getRole().catch(() => "") !== "GM") {
    const ids = [...new Set([event.casterId, ...(event.targetIds || []), ...(score.encounter === "spirit" ? [event.zoneId] : [])].filter(Boolean))];
    const visible = await OBR.scene.items.getItems(ids).catch(() => []);
    if (ids.some(id => !visible.some(t => t.id === id && t.visible !== false))) return [];
  }
  if (!score?.gmOnly && !score?.private && !layers.some(l => l.privateCaster)) return layers;
  const role = await OBR.player.getRole().catch(() => "");
  if (role === "GM") return layers;
  if (score?.gmOnly) return [];
  const ids = score?.private ? event.targetIds : [event.casterId];
  const player = await OBR.player.getId().catch(() => "");
  const tokens = await OBR.scene.items.getItems(ids).catch(() => []);
  const allowed = player && tokens.some(t => (t.metadata?.[META_KEY]?.assignedPlayer?.id || t.createdUserId) === player);
  return allowed ? layers : layers.filter(l => !score?.private && !l.privateCaster);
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
