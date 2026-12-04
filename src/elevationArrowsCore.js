// FQ-2 of the VTT (docs/STUDIO_FRECCETTE_QUOTA.md, FQ-D1–FQ-D3 (a)): the arrows of the elevation on a token that flies.
// Pure: elevationArrows.js reads the scene and hands the buttons to the host.
// - Only on a token chosen alone that has a flying speed (its card, its stat block, a feature, a spell such as Fly).
// - Up and down by one square of the grid (1,5 m); down is off on the ground.
// - On its own turn, up puts it in «Volare» first, so the climb counts as flying movement, as from the «Quota» popup.
import { resolveSpeedCheckTurn } from "./speedCheckCore.js";

export const ELEVATION_UP_BUTTON = "elevation-up";
export const ELEVATION_DOWN_BUTTON = "elevation-down";

const stepText = (step, unit) => `${String(Math.round(step * 100) / 100).replace(".", ",")} ${unit || ""}`.trim();

// The token the arrows are for: the one id of a selection of exactly one, or null.
export function selectedTokenId(selection) {
  if (!Array.isArray(selection) || selection.length !== 1) return null;
  const id = selection[0];
  return typeof id === "string" && id ? id : null;
}

// Whether a change of the scene's items concerns the chosen token: its id among the changed ones. An event that does not
// list them may concern it.
export function eventConcerns(event, itemId) {
  if (!itemId) return false;
  const ids = event?.changedIds;
  return Array.isArray(ids) ? ids.includes(itemId) : true;
}

// What its flying speed depends on, on the token: its id, name (a monster's namesake finds its card by name), layer, what
// it is attached to and all its metadata (the card and conditions, the spells under their own key, a spell token's
// rule), but for its elevation and climbing. Same key, same answer: a press on an arrow changes the height only, and the
// arrows follow it at once, without working out the speeds again.
export function flightKey(item, metaKey) {
  if (!item) return "";
  const metadata = { ...(item.metadata ?? {}) };
  const own = metadata[metaKey];
  if (own && typeof own === "object") {
    const { elevation: _elevation, climbing: _climbing, ...rest } = own;
    metadata[metaKey] = rest;
  }
  return JSON.stringify([item.id, item.name ?? "", item.layer ?? "", item.attachedTo ?? "", metadata]);
}

// The buttons for the selection: none unless one token is chosen, it can carry an elevation, and it flies.
export function elevationArrowButtons({ itemId, elevation, canFly, step, unit }) {
  if (!itemId || !canFly || !(step > 0)) return [];
  const amount = stepText(step, unit);
  return [
    { id: ELEVATION_UP_BUTTON, item: itemId, icon: "up", title: `Sali ${amount}` },
    { id: ELEVATION_DOWN_BUTTON, item: itemId, icon: "down", title: `Scendi ${amount}`, ...(elevation > 0 ? {} : { disabled: true }) },
  ];
}

// The elevation after a press: one step up or down, never below the ground, kept to a hundredth.
export function nextElevation(current, step, buttonId) {
  const now = Number.isFinite(Number(current)) ? Number(current) : 0;
  const direction = buttonId === ELEVATION_UP_BUTTON ? 1 : buttonId === ELEVATION_DOWN_BUTTON ? -1 : 0;
  if (!direction || !(step > 0)) return now;
  return Math.max(0, Math.round((now + direction * step) * 100) / 100);
}

// Whether the token is the one whose turn it is (its id in the initiative's order).
export function isTurnOf(initiativeState, itemId) {
  return !!itemId && resolveSpeedCheckTurn(initiativeState).actorId === itemId;
}
