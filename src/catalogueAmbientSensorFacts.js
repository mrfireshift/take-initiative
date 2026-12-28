import { ID } from "./constants.js";
import { assignedViewer, confirmedOutside, outsideActors, outsideState } from "./catalogueAmbientFacts.js";
import { publicToken } from "./visualAudience.js";
import { tokenSensesOf } from "./tokenSensesCore.js";

export const SENSOR_CONTROL = ID + "/scrying-control";
export const SENSOR_VIEW = ID + "/scrying-view";
const META = ID + "/meta", SPELLS = ID + "/spells";
const actor = t => t?.id && t.type === "IMAGE" && t.layer === "CHARACTER" && !t.attachedTo;
const live = s => s?.instanceId && s.active !== false && s.castContext?.phase !== "prepare";
const spells = t => t?.metadata?.[META]?.[SPELLS];
const point = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);

export const visibleSubject = t => actor(t) && publicToken(t) && point(t.position);

// Seeing through the Blur spell is a different test. Here the director
// specifies an observer who can see invisible *objects*. No blindsight,
// darkvision, ownership of the caster, or GM role grants this picture.
export function sensorSight(t) {
  if (!visibleSubject(t) || !assignedViewer(t)) return 0;
  const senses = tokenSensesOf(t, undefined, { excludeBlindsense:true });
  if (senses?.blind) return 0;
  if (Array.isArray(spells(t)) && spells(t).some(s => live(s) && s.spellId === "see-invisibility")) return Infinity;
  return senses?.truesight > 0 ? senses.truesight : 0;
}

export function seesSensor(t, player, at, cell) {
  const range = sensorSight(t);
  return !!player && player === assignedViewer(t) && range > 0 && point(at) && cell > 0 &&
    Math.hypot(t.position.x-at.x,t.position.y-at.y) * 1.5 / cell <= range + 1e-6;
}

export function scryActive({ metadata, items }, issuer) {
  return !!confirmedOutside(metadata,items,{ spellId:"scrying", restoring:true, casterId:issuer.casterId,
    targetIds:[issuer.casterId], lifecycleId:issuer.instance });
}

// The GM selects the observers by *character* and confirms actual visibility
// at the table, including obstacles, separately from the spell outcome.
// Pin each assignment at confirmation. Changing owners never transfers it.
export function approveSensor(context, request) {
  if (!request?.instance || !request.casterId || !context.map?.scene ||
      !scryActive(context,request) || !Array.isArray(request.eyes) || !request.eyes.length) return null;
  if (request.seesInvisible !== true || request.eyes.some(eye => !eye?.id || !eye.player)) return null;
  const eyes = request.eyes.map(({ id,player }) => ({ id,player }));
  const common = { instance:request.instance, casterId:request.casterId, eyes,
    scene:context.map.scene, floor:context.map.floor };
  let grant;
  if (request.outcome === "failed" && request.samePlane === true && request.subject && !request.site)
    grant = { ...common, subject:request.subject };
  if (request.outcome === "known-site" && !request.subject && point(request.site) &&
      request.site.scene === common.scene && request.site.floor === common.floor)
    grant = { ...common, at:{ x:request.site.x, y:request.site.y } };
  const accepted = grant && sensorAudience(context,grant);
  return accepted && accepted.eyes.length === eyes.length ? grant : null;
}

// party-special 002/src/scenes.py F3, F13. The small sphere follows the
// subject's real centre. For a known location the GM picks its exact point.
export function sensorAudience(context, grant) {
  const { items, map, cell } = context;
  if (!map?.scene || map.scene !== grant.scene || map.floor !== grant.floor || !(cell > 0)
      || !scryActive(context,grant)) return null;
  let at = grant.at;
  if (grant.subject) {
    const target = items.find(t => t.id === grant.subject);
    if (!visibleSubject(target)) return null;
    at = { x:target.position.x, y:target.position.y-.82*cell };
  }
  if (!point(at)) return null;
  const eyes = grant.eyes.filter(({ id,player }) => seesSensor(items.find(t => t.id === id),player,at,cell));
  return eyes.length ? { at, eyes } : null;
}

export function sensorVisibleHere({ metadata, items, player, cell }, view) {
  return outsideState(metadata) && outsideActors(items) && !!view?.eye &&
    seesSensor(items.find(t => t.id === view.eye),player,view.at,cell);
}
