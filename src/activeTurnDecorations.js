// L6-2 of the VTT's docs/PIANO_FASE_5.md (F5-D27 (a), F5-D28 (a)): in a host that draws decorations (contract 1.34),
// the turn label «Turno di …» is no item. Every window's background reads the turn from the scene's state and gives
// the host the label of its own: the same label the GM's tracker writes on Owlbear (initiativeList.js,
// upsertActiveTurnLabel), above its token, by its offset from the token. The lair has none; an epic action is its boss's
// turn; a Paragon's extra turn its token's. A token this window does not have (hidden from a player) has none; the host
// hides it with a hidden token and fades it for the GM. On Owlbear, or with an older host, nothing mounts here.
import OBR, { buildLabel } from "@owlbear-rodeo/sdk";
import { hasCapability, offerDecorations } from "#platform";
import { decorationLook, onDecorationLookChange, withDecorationLook } from "./decorationLook.js";
import { ID } from "./constants.js";
import { _parseIndexedName } from "./initiativeOrderCore.js";
import { isEpicActionId, isLairId, splitParagonId } from "./initiativeSelectionProjectionCore.js";
import { subscribeSceneItemChanges } from "./sceneItemEvents.js";
import { hpBarDecorationAt, onHPBarDecorationsShown } from "./hpBarDecorations.js";
import { readElevation } from "./distance3d.js";

export const ACTIVE_TURN_DECORATION_SOURCE = "turn";
const STATE_KEY = `${ID}/state`;
// The look of initiativeList.js's ACTIVE_LABEL_* (kept the same there and here).
const LABEL_FONT = 22;
const LABEL_HEIGHT = 32;
const LABEL_MAX_WIDTH = 312;
const LABEL_BG = "#b91c1c";
const LABEL_BG_OPACITY = 0.94;
const LABEL_MAX_VIEW_SCALE = 1.35;
const LABEL_GAP_PX = 9;
const LABEL_POINTER_WIDTH = 14;
const LABEL_POINTER_HEIGHT = 10;
const ITEM_ONLY = ["id", "position", "createdUserId", "lastModified", "lastModifiedUserId", "attachedTo", "metadata"];

// The entry whose turn it is, from the scene's state.
export function activeTurnEntryId(state) {
  const order = Array.isArray(state?.order) ? state.order.filter(Boolean) : [];
  if (!order.length) return null;
  const current = Math.max(0, Math.min(order.length - 1, Math.floor(Number(state?.current) || 0)));
  const id = order[current];
  return typeof id === "string" && id ? id : null;
}

// The token the label sits on, as initiativeList.js's __resolveAnchorForActive.
export function activeTurnAnchorId(activeId) {
  if (typeof activeId !== "string" || !activeId) return null;
  if (isEpicActionId(activeId)) return activeId.split("::")[1] || null;
  if (isLairId(activeId)) return null;
  return splitParagonId(activeId).baseId || activeId;
}

function baseName(name) {
  try { return _parseIndexedName(String(name || "Unnamed")).base; } catch {}
  return String(name || "Unnamed").trim().replace(/^(\(\d+\)\s*)+/, "").trim();
}

// The label for a token (its bounds and the grid's dpi place it above), or null. above: the top of what is drawn above
// the token (L6-6 of the VTT: the HP bar placed above it, and the elevation's label on it): the label goes over it.
export function activeTurnDecoration(anchor, bounds, dpi, above = null) {
  if (!anchor?.id) return null;
  const text = `Turno di ${baseName(anchor.name)}`;
  const width = Math.min(LABEL_MAX_WIDTH, Math.max(72, Math.ceil(text.length * LABEL_FONT * 0.58 + 24)));
  const minX = Number(bounds?.min?.x), maxX = Number(bounds?.max?.x), minY = Number(bounds?.min?.y);
  const ax = Number(anchor.position?.x) || 0, ay = Number(anchor.position?.y) || 0;
  const x = Number.isFinite(minX) && Number.isFinite(maxX) ? (minX + maxX) / 2 : ax;
  const tokenTop = Number.isFinite(minY) ? minY : ay - Math.max(1, Number(dpi) || 1) / 2;
  const top = Number.isFinite(above) ? Math.min(tokenTop, above) : tokenTop;
  const label = buildLabel()
    .plainText(text)
    .width(width)
    .height(LABEL_HEIGHT)
    .padding(0)
    .fontFamily('"Helvetica Neue", Helvetica, Arial, sans-serif')
    .fontSize(LABEL_FONT)
    .fontWeight(600)
    .lineHeight(1)
    .textAlign("CENTER")
    .textAlignVertical("MIDDLE")
    .fillColor("#f8fafc")
    .strokeColor("rgba(2,6,23,.55)")
    .strokeWidth(1)
    .layer("TEXT")
    .style({
      backgroundColor: LABEL_BG,
      backgroundOpacity: LABEL_BG_OPACITY,
      cornerRadius: LABEL_HEIGHT / 2,
      pointerDirection: "DOWN",
      pointerWidth: LABEL_POINTER_WIDTH,
      pointerHeight: LABEL_POINTER_HEIGHT,
      maxViewScale: LABEL_MAX_VIEW_SCALE,
    })
    .name("Turno attuale")
    .build();
  for (const field of ITEM_ONLY) delete label[field];
  return {
    ...label,
    id: "label",
    attachedTo: anchor.id,
    type: "LABEL",
    visible: true,
    offset: { x: x - ax, y: top - LABEL_GAP_PX - ay },
  };
}

let mounted = false;
let timer = 0;
let revision = 0;
let unsubscribers = [];

async function offerNow() {
  const own = ++revision;
  try {
    const metadata = await OBR.scene.getMetadata();
    const anchorId = activeTurnAnchorId(activeTurnEntryId(metadata?.[STATE_KEY]));
    const [anchor] = anchorId ? await OBR.scene.items.getItems([anchorId]) : [];
    let decoration = null;
    if (anchor) {
      const [bounds, dpi] = await Promise.all([
        OBR.scene.items.getItemBounds([anchorId]).catch(() => null),
        OBR.scene.grid.getDpi().catch(() => 150),
      ]);
      decoration = activeTurnDecoration(anchor, bounds, dpi, aboveTheToken(anchor, dpi));
    }
    if (!mounted || own !== revision) return;
    // L6-6: the look set in the Options (the label's tip stays on the token: it grows upwards).
    offerDecorations(ACTIVE_TURN_DECORATION_SOURCE, decoration ? [withDecorationLook(decoration, decorationLook("activeTurnLabel"))] : null);
  } catch (error) {
    console.warn("[turn-decoration]", error);
  }
}

// L6-6: the top of the HP bar placed above the token, or of the elevation's label on it (centred 24 above the bar, 21
// high times its size), with a gap of 3; null with the bar under the token.
function aboveTheToken(anchor, dpi) {
  if (decorationLook("hpBars").place !== "above") return null;
  const bar = hpBarDecorationAt(anchor, dpi);
  if (!bar) return null;
  const elevation = readElevation(anchor) !== 0 ? 24 + 10.5 * decorationLook("elevationLabels").size : 0;
  return bar.y - elevation - 3;
}

function schedule() {
  if (!mounted) return;
  clearTimeout(timer);
  timer = setTimeout(() => { timer = 0; void offerNow(); }, 40);
}

export async function mountActiveTurnDecorations() {
  if (mounted || !hasCapability("tokenDecorations")) return false;
  mounted = true;
  unsubscribers = [
    OBR.scene.onMetadataChange(schedule),
    subscribeSceneItemChanges(schedule, { domains: ["tracker", "token-scale", "movement"] }),
    onDecorationLookChange(schedule),
    onHPBarDecorationsShown(schedule),
    OBR.scene.grid.onChange(schedule),
  ];
  window.addEventListener("pagehide", unmountActiveTurnDecorations, { once: true });
  schedule();
  return true;
}

export async function unmountActiveTurnDecorations() {
  if (!mounted) return;
  mounted = false;
  revision++;
  clearTimeout(timer);
  timer = 0;
  for (const stop of unsubscribers) stop?.();
  unsubscribers = [];
  offerDecorations(ACTIVE_TURN_DECORATION_SOURCE, null);
}

export async function reconcileActiveTurnDecorations() {
  if (!mounted) return false;
  clearTimeout(timer);
  timer = 0;
  await offerNow();
  return true;
}
