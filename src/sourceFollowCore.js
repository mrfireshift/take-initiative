// Darkness and Daylight cast on an object (PHB 2014: «the darkness emanates from the object and moves with it»): the
// spell's zone attached to the object or to who carries it. Shared by the question after the cast (sourceFollowHost.js,
// source-follow.html) and by the caster's card (sourceControls.js). Pure: no SDK.
import { ID } from "./constants.js";
import { AOE_AREA_META_KEY } from "./aoeStyle.js";
import { buildArea, buildCellBoundaryLoops } from "./aoeGeometryCore.js";
import { SPELL_STATIC_ZONE_META_KEY } from "./spellStaticZoneCore.js";

export const SPELL_SOURCE_META_KEY = `${ID}/spellSource`;
export const SOURCE_FOLLOW_POPOVER_ID = `${ID}/source-follow`;
export const SOURCE_SPELLS = Object.freeze({ darkness: "Oscurità", daylight: "Luce diurna" });
export const CARRIER_LAYERS = Object.freeze(["PROP", "MOUNT", "CHARACTER"]);
// The zone only goes where its carrier goes: hidden, copied or removed with it, the spell would go too.
const APART = Object.freeze(["ROTATION", "SCALE", "VISIBLE", "LOCKED", "DELETE", "COPY"]);
// A map or a piece of scenery laid as a prop carries nothing.
const MAX_CARRIER_SQUARES = 5;
const MAX_CARRIERS = 4;
// The path's verbs, as the SDK's Command.
const MOVE = 0, LINE = 1, CLOSE = 5;

const finite = (value) => (value && Number.isFinite(Number(value.x)) && Number.isFinite(Number(value.y)) ? { x: Number(value.x), y: Number(value.y) } : null);

export function sourceZoneOf(item) {
  const zone = item?.metadata?.[SPELL_STATIC_ZONE_META_KEY];
  return zone?.role === "root" && zone.instanceId && Object.hasOwn(SOURCE_SPELLS, String(zone.spellId || "")) ? zone : null;
}

export const isCarrier = (item, root) => !!finite(item?.position) && item.id !== root?.id && item.visible !== false
  && CARRIER_LAYERS.includes(item.layer) && !item.metadata?.[SPELL_STATIC_ZONE_META_KEY];

// The spell's point of origin on the scene, where the zone is now.
export function sourceOrigin(root) {
  const area = root?.metadata?.[AOE_AREA_META_KEY];
  const start = finite(area?.start), base = finite(area?.basePosition) || { x: 0, y: 0 }, position = finite(root?.position) || { x: 0, y: 0 };
  return start && { x: start.x + position.x - base.x, y: start.y + position.y - base.y };
}

// What the spell may have been cast on: the objects and the creatures over its point of origin, or that touch it (the
// origin is a corner of the grid), nearest first. `boundsOf(item)`: { min, max } or null.
export function sourceCarriers(root, items, boundsOf) {
  const origin = sourceOrigin(root);
  const dpi = Number(root?.metadata?.[AOE_AREA_META_KEY]?.dpi) || 0;
  if (!origin || !(dpi > 0)) return [];
  const near = dpi * 0.1;
  return (Array.isArray(items) ? items : []).flatMap((item) => {
    if (!isCarrier(item, root)) return [];
    const bounds = boundsOf(item), min = finite(bounds?.min), max = finite(bounds?.max);
    if (!min || !max || Math.max(max.x - min.x, max.y - min.y) > dpi * MAX_CARRIER_SQUARES) return [];
    if (origin.x < min.x - near || origin.x > max.x + near || origin.y < min.y - near || origin.y > max.y + near) return [];
    return [{ item, distance: Math.hypot((min.x + max.x) / 2 - origin.x, (min.y + max.y) / 2 - origin.y) }];
  }).sort((a, b) => a.distance - b.distance).slice(0, MAX_CARRIERS).map(({ item }) => item);
}

// On the draft of the zone's root: centred on its carrier, and from now on it moves with it. The squares stay on the
// scene's grid: round a creature of one square they are those round its square, not cut in half.
export function attachSource(root, carrier) {
  const origin = sourceOrigin(root), to = finite(carrier?.position);
  if (!origin || !to || !isCarrier(carrier, root)) return false;
  const area = root.metadata[AOE_AREA_META_KEY];
  const at = finite(root.position) || { x: 0, y: 0 };
  root.position = { x: at.x + to.x - origin.x, y: at.y + to.y - origin.y };
  const dpi = Number(area.dpi), start = finite(area.start), grid = finite(area.gridOrigin) || start;
  if (area.type === "circle" && dpi > 0) {
    const part = (value) => { const rest = ((value % dpi) + dpi) % dpi; return Math.abs(rest - dpi) < 0.01 ? 0 : rest; };
    // Where the scene's grid falls once the zone has moved.
    const gridOrigin = { x: start.x + part(grid.x + origin.x - to.x - start.x), y: start.y + part(grid.y + origin.y - to.y - start.y) };
    root.commands = buildCellBoundaryLoops(buildArea("circle", start, area.end, dpi, gridOrigin).cells).filter((loop) => loop.length).flatMap((loop) => [
      ...loop.map(({ x, y }, index) => [index ? LINE : MOVE, x, y]),
      [CLOSE],
    ]);
    root.metadata[AOE_AREA_META_KEY] = { ...area, gridOrigin };
  }
  root.metadata[SPELL_SOURCE_META_KEY] = { ...(root.metadata[SPELL_SOURCE_META_KEY] || {}), objectId: carrier.id };
  root.attachedTo = carrier.id;
  root.disableAttachmentBehavior = [...APART];
  return true;
}

// The zone stays where it is.
export function detachSource(root) {
  const source = { ...(root.metadata[SPELL_SOURCE_META_KEY] || {}) };
  delete source.objectId;
  root.metadata[SPELL_SOURCE_META_KEY] = source;
  delete root.attachedTo;
}
