import { ID } from "./constants.js";
import { assignedViewer } from "./catalogueAmbientFacts.js";
import { isRevZone } from "./revZonesData.js";
import { messageViews } from "./catalogueAmbientView.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";

const meta = token => token?.metadata?.[ID + "/meta"];
export const visualOwner = token => meta(token)?.assignedPlayer?.id || token?.createdUserId;
export function publicToken(token) {
  if (!token || token.visible === false) return false;
  const conditions = meta(token)?.conditions;
  return !hasEffectiveCondition(conditions?.instances ?? conditions, "Invisibile");
}

export const publicAnchors = (items, ids) => ids.every(id => items.some(t => t.id === id && publicToken(t)));
export const visualAnchors = event => {
  // A wall's panels are structural IDs, not actors. Requiring all ten in
  // each individual layer's query would hide the whole wall from players.
  const structural = !event.casterId && wallSurface(event);
  // A hidden gas cloud or tentacle field also suppresses its reactions.
  // Its occupants are independent targets, never anchors of the ground.
  const field = event.mode !== "end" && (isRevZone(event.spellId) ||
    ["cloudkill","black-tentacles","spiritual-weapon","phb2014-rampicante-afferrante",
      "spike-growth","plant-growth","xanathar-collera-della-natura"].includes(event.spellId)) ? event.zoneId : "";
  return [...new Set([event.casterId, field, ...(event.targetIds || []),
    ...(structural ? [] : (event.layers || []).map(layer => layer.targetId))].filter(Boolean))];
};

// The only shared anchor of these rays is the caster. A missed ray has its
// own trajectory as well. Never reuse this for a chain, cone or paired area.
export function independentRays(event) {
  return ["phb2014-raggio-di-infermita", "ray-of-frost", "phb2014-dardo-stregato", "guiding-bolt", "chill-touch", "phb2014-frusta-di-spine", "xanathar-infestazione", "poison-spray", "xanathar-rintocco-dei-morti"].includes(event.spellId);
}

export function layerAnchors(event, layer) {
  if (layer?.targetId && (layer.wisp || independentRays(event))) return [event.casterId, layer.targetId].filter(Boolean);
  return visualAnchors(event);
}

export function publicRays(event, items) {
  if (!event.casterId || !publicAnchors(items, [event.casterId])) return null;
  const targetIds = event.targetIds.filter(id => publicAnchors(items, [id]));
  if (!targetIds.length && event.targetIds.length) return null;
  const layers = event.layers.filter(l => targetIds.includes(l.targetId)).map(l =>
    l.struck ? { ...l, struck:l.struck.filter(id => id === l.targetId) } : l);
  if (!layers.length && event.mode !== "end") return null;
  return { ...event, targetIds, layers };
}

const wallSpells = new Set([
  "wall-of-force", "wall-of-fire", "wall-of-ice", "wall-of-stone", "wall-of-thorns",
  "wind-wall", "prismatic-wall", "xanathar-muro-di-luce", "xanathar-muro-di-sabbia", "xanathar-muro-dacqua",
]);

// A placed wall is public at every stage, including when its caster is concealed.
// Only its surface can travel without actors. A separate burn on a creature or a
// ray from a character still needs the ordinary visibility check.
export function wallSurface(event) {
  return wallSpells.has(event?.spellId) && Array.isArray(event.layers) && event.layers.every(layer =>
    !["caster","target"].includes(layer.attachedTo)
    && (!layer.targetId || layer.anchor === "wall")
    && (layer.kind !== "target" || layer.attachedTo === "zone"));
}

export function publicWall(event, items) {
  const { casterId, ...surface } = event;
  const panelEnd = event.spellId === "wall-of-ice" && event.partial && event.mode === "end";
  return { ...surface, targetIds: panelEnd ? event.targetIds : [],
    layers: event.layers.map(layer => !layer.struck ? layer : {
      ...layer, struck: layer.struck.filter(id => publicAnchors(items, [id])),
    }) };
}

export function reservedVisual(score, event) {
  return !!(score?.private || score?.gmOnly || score?.casterOnly
    || event.layers.some(l => l.privateCaster || l.privateTarget || l.gmOnly)
    || (event.mode === "end" && score?.phases?.some(p => p.casterOnly || p.privateTarget || p.anchor === "double")));
}

export const personalTarget = score => !!(score?.private || score?.phases?.some(p => p.privateTarget));

// Deliver the receiver's view, never the GM's copy, even when the same message contains
// both a public gesture and a private trace. The caller has already checked token visibility.
export function visualAudience(score, event, items) {
  const local = { players: [], remote: null, personal: null };
  if (score?.gmOnly || !publicAnchors(items, visualAnchors(event))) return local;
  const everyone = !score?.private && !score?.casterOnly;
  const visible = everyone ? event.layers.filter(l => !l.privateCaster && !l.privateTarget && !l.gmOnly) : [];
  const secret = event.layers.filter(l => !l.gmOnly && (!everyone || l.privateCaster || l.privateTarget));
  const ids = personalTarget(score) ? event.targetIds : [event.casterId];
  const players = [...new Set(ids.map(id => (score?.outside ? assignedViewer : visualOwner)(items.find(t => t.id === id))).filter(Boolean))];
  const remote = visible.length ? { ...event, layers: visible } : null;
  const personal = players.length && (secret.length || event.mode === "end")
    ? { ...event, layers: secret, eventId: remote ? event.eventId + ":private" : event.eventId } : null;
  return { players, remote, personal };
}

// Each subjective view travels separately. Even two owners of targets of the same
// spell must never receive each other's coordinates, names or outcomes.
export function receiverViews(score, event, items) {
  if (score?.outside && score.id === "message")
    return publicAnchors(items,visualAnchors(event)) ? messageViews(event,items) : [];
  if (!personalTarget(score) || event.targetIds.length < 2) return [visualAudience(score, event, items)];
  return event.targetIds.map((id, i) => visualAudience(score, {
    ...event, eventId: event.eventId + ":view:" + i, targetIds: [id],
    layers: event.layers.filter(l => l.targetId === id),
  }, items));
}
