import { embersItemGeometry } from "./embersGeometryCore.js";
import { assignedViewer, currentCharm, outsideActors, outsideState } from "./catalogueAmbientFacts.js";

const byId = (items,id) => items.find(t => t.id === id);
const valid = t => Number.isFinite(t?.x) && Number.isFinite(t?.y);

// A voice and an ear are different private views. No coordinates of the
// opposite endpoint, no room broadcast. Never use the token creator as
// the recipient in the absence of an explicit player assignment.
export function messageViews(event, items) {
  const groups = new Map();
  for (const id of new Set([event.casterId,...event.targetIds])) {
    const player = assignedViewer(byId(items,id));
    if (!player) continue;
    if (!groups.has(player)) groups.set(player,[]);
    groups.get(player).push(id);
  }
  return [...groups].flatMap(([player,ids],i) => {
    const layers = event.layers.filter(l => ids.includes(l.targetId));
    if (event.mode !== "end" && !layers.length) return [];
    const { casterId, ...body } = event;
    return [{ players:[player], remote:null, personal:{ ...body, eventId:event.eventId + ":endpoint:" + i,
      ...(ids.includes(casterId) ? { casterId } : {}), targetIds:event.targetIds.filter(id=>ids.includes(id)), layers } }];
  });
}

// A spectator has no point of view inside the dome. An assigned player
// sees one alternative only. Conflicting or uncertain viewpoints stay blank.
export function hutView(items, player, role, layer, dpi) {
  if (role === "GM") return "outside";
  if (!player || role !== "PLAYER" || !valid(layer.center) || !(layer.radius > 0)) return "";
  const eyes = items.filter(t => t.type === "IMAGE" && t.layer === "CHARACTER" && !t.attachedTo
    && assignedViewer(t) === player);
  if (!eyes.length) return "outside";
  let result;
  for (const t of eyes) {
    if (t.visible === false || !valid(t.position)) return "";
    const p = embersItemGeometry(t,null,dpi)?.center;
    if (!valid(p)) return "";
    const view = Math.hypot(p.x-layer.center.x,p.y-layer.center.y) <= layer.radius ? "inside" : "outside";
    if (result && result !== view) return "";
    result = view;
  }
  return result;
}

export function acceptsOutside(items, event, layer, { role, player }) {
  if (layer.hutView) {
    const root = byId(items,event.zoneId);
    if (!root || (role !== "GM" && root.visible === false)) return false;
    return layer.hutView === hutView(items,player,role,layer,event.dpi);
  }
  if (event.spellId === "animal-friendship" && !currentCharm(byId(items,layer.targetId),event)) return false;
  if (role === "GM") return true;
  if (role !== "PLAYER" || !player || layer.gmOnly) return false;
  if (event.spellId === "message" || layer.privateTarget)
    return !!layer.targetId && assignedViewer(byId(items,layer.targetId)) === player;
  if (event.spellId === "scrying" || layer.privateCaster)
    return assignedViewer(byId(items,event.casterId)) === player;
  return true;
}

// Recheck at playback, including queued films and fresh views after a reload.
// Local permissions are never taken from the transmitted event.
export async function visibleOutside(api,event,layers,publicAnchors,visualAnchors) {
  if (event.mode === "end" || !layers.length) return [];
  const [metadata,items,role,player] = await Promise.all([
    api.scene.getMetadata().catch(() => null), api.scene.items.getItems().catch(() => null),
    api.player.getRole().catch(() => ""), api.player.getId().catch(() => ""),
  ]);
  if (!outsideState(metadata) || !outsideActors(items) ||
      (role !== "GM" && !publicAnchors(items,visualAnchors(event)))) return [];
  const viewer = { role, player };
  return layers.filter(layer => acceptsOutside(items,event,layer,viewer));
}

// Local only. An initiative transition cuts any delayed shot as well as an
// established loop. On leaving, the renderer reconstructs surviving effects
// from the live spell records, never from a saved copy of the intro.
export function outsideObserver(drop, refresh) {
  const watched = new Map();
  let active = false, marked = false;
  function reconcile(items) {
    let repaint = false;
    for (const [id, row] of watched) {
      const { event,layer,viewer } = row;
      if (!active && !marked && (!items || acceptsOutside(items,event,layer,viewer))) continue;
      watched.delete(id);
      drop(id,event,layer,!active && !marked && event.spellId === "animal-friendship");
      repaint ||= !active && !marked && !!layer.hutView;
    }
    return repaint;
  }
  return {
    add(id,event,layer,viewer) { watched.set(id,{ event,layer,viewer }); },
    remove(id) { watched.delete(id); },
    reset() { watched.clear(); active = marked = false; },
    state(metadata) {
      const was = active;
      active = !outsideState(metadata);
      if (active) reconcile(null);
      if (was && !active && !marked) refresh();
    },
    items(items) {
      if (!Array.isArray(items)) return;
      const was = marked;
      marked = !outsideActors(items);
      const repaint = reconcile(items);
      if (!active && !marked && (was || repaint)) refresh();
    },
  };
}
