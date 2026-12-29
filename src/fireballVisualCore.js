import { ID } from "./constants.js";
import { SHORT_CLIP_LEAD_MS } from "./animationClockCore.js";

export const FIREBALL_VISUAL_CHANNEL = `${ID}/fireball-visual`;
export const FIREBALL_VISUAL_EVENT_TYPE = "fireball";
export const FIREBALL_LOCAL_ANIMATION_MS = 1200;
// The studio's clips (fire-family 003 and 008), 30 fps: the ray thins out where it lands, and the explosion swells from there.
const FRAME_MS = 1000 / 30;
const FIREBALL_BEAM = Object.freeze({ url: "/vfx/fire-palla-raggio-A.webm", width: 2240, height: 320, dpi: 160, squares: 12, duration: 30 * FRAME_MS });
const FIREBALL_EXPLOSION = Object.freeze({ url: "/vfx/fire-palla-scoppio-A.webm", width: 1008, height: 1008, dpi: 96, squares: 8, duration: 46 * FRAME_MS });
// The frame on which its fire has reached its edge.
export const FIREBALL_EXPLOSION_ACCENT_MS = 10 * FRAME_MS;
// The explosion starts on the ray's seventeenth frame.
export const FIREBALL_EXPLOSION_DELAY_MS = 17 * FRAME_MS;
// With the host's clock the cast waits this long, so every window has the clips open.
export const FIREBALL_PREPARE_MS = SHORT_CLIP_LEAD_MS;

function finitePoint(value) {
  const x = Number(value?.x);
  const y = Number(value?.y);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

function distanceBetween(left, right) {
  return Math.hypot(left.x - right.x, left.y - right.y);
}

export function fireballRadiusFromPreview(preview) {
  const explicitRadius = Number(preview?.radius);
  if (Number.isFinite(explicitRadius) && explicitRadius > 0) return explicitRadius;
  const center = finitePoint(preview?.start);
  const edge = finitePoint(preview?.end);
  if (!center || !edge) return null;
  const radius = distanceBetween(center, edge);
  return Number.isFinite(radius) && radius > 0 ? radius : null;
}

const targetIdsOf = (ids) => (Array.isArray(ids) ? [...new Set(ids.map((id) => String(id || "").trim()).filter(Boolean))] : []);

export function buildFireballVisualEvent({
  preview = null,
  casterId = "",
  eventId = "",
  source = null,
  sceneEpoch = null,
  targetIds = [],
} = {}) {
  const center = finitePoint(preview?.start);
  const radius = fireballRadiusFromPreview(preview);
  const dpi = Math.max(1, Number(preview?.dpi) || 1);
  if (!center || radius == null) return null;

  const normalizedCasterId = String(casterId || "").trim();
  const normalizedEventId = String(eventId || "").trim();
  const normalizedSource = finitePoint(source);
  return {
    type: FIREBALL_VISUAL_EVENT_TYPE,
    ...(normalizedEventId ? { eventId: normalizedEventId } : {}),
    center,
    radius,
    dpi,
    ...(normalizedCasterId ? { casterId: normalizedCasterId } : {}),
    ...(normalizedSource ? { source: normalizedSource } : {}),
    // AN-4 of the VTT: the creatures the explosion takes, tinted as it bursts.
    ...(targetIdsOf(targetIds).length ? { targetIds: targetIdsOf(targetIds) } : {}),
    ...(sceneEpoch != null && Number.isFinite(Number(sceneEpoch)) ? { sceneEpoch: Number(sceneEpoch) } : {}),
  };
}

export function fireballVideoPlan(event) {
  const center = finitePoint(event?.center);
  const radius = Number(event?.radius);
  const sceneDpi = Number(event?.dpi);
  if (!center || !Number.isFinite(radius) || radius <= 0 || !Number.isFinite(sceneDpi) || sceneDpi <= 0) {
    return null;
  }

  const source = finitePoint(event?.source);
  const distance = source ? distanceBetween(source, center) / sceneDpi : 0;
  // Both keep one square around what they draw: the ray is stretched along its way only.
  const placed = ({ url, width, height, dpi, duration }, rest) => ({ url, width, height, dpi, duration, offset: { x: 0.5, y: 0.5 }, ...rest });
  const size = (radius * 2) / sceneDpi / FIREBALL_EXPLOSION.squares;
  return {
    explosion: placed(FIREBALL_EXPLOSION, { scale: { x: size, y: size }, position: center, rotation: 0 }),
    beam: distance > 0
      ? placed(FIREBALL_BEAM, { scale: { x: distance / FIREBALL_BEAM.squares, y: 1 }, position: source,
        rotation: Math.atan2(center.y - source.y, center.x - source.x) * (180 / Math.PI) })
      : null,
    explosionDelay: distance > 0 ? FIREBALL_EXPLOSION_DELAY_MS : 0,
  };
}

export function fireballLocalVisualLayers(event) {
  const radius = Number(event?.radius);
  const dpi = Math.max(1, Number(event?.dpi) || 1);
  if (!Number.isFinite(radius) || radius <= 0) return null;

  return [
    {
      id: "shockwave",
      shape: "circle",
      radius: radius,
      fillColor: "#f97316",
      fillOpacity: 0.08,
      strokeColor: "#fb923c",
      strokeOpacity: 0.82,
      strokeWidth: Math.max(3, dpi * 0.06),
      zIndex: 0,
    },
    {
      id: "flame",
      shape: "blob",
      radius: radius * 0.84,
      fillColor: "#f97316",
      fillOpacity: 0.34,
      strokeColor: "#facc15",
      strokeOpacity: 0.9,
      strokeWidth: Math.max(2, dpi * 0.04),
      zIndex: 1,
    },
    {
      id: "core",
      shape: "blob",
      radius: radius * 0.5,
      fillColor: "#fff7ed",
      fillOpacity: 0.84,
      strokeColor: "#ffffff",
      strokeOpacity: 0.95,
      strokeWidth: Math.max(2, dpi * 0.022),
      zIndex: 2,
    },
    {
      id: "rays",
      shape: "rays",
      radius: radius * 0.98,
      fillColor: "#ffffff",
      fillOpacity: 0,
      strokeColor: "#fed7aa",
      strokeOpacity: 0.78,
      strokeWidth: Math.max(2, dpi * 0.032),
      zIndex: 3,
    },
  ];
}
