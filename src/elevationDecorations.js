// L6-1 of the VTT's docs/PIANO_FASE_5.md (F5-D27 (a), F5-D28 (a)): in a host that draws decorations (contract 1.34),
// the elevation labels are no items. Every window's background works out its own from what it sees and gives them to
// the host: the same label as on Owlbear (buildElevationLabelItem), placed by its offset from the token, so it moves
// with the token without asking again. The host hides it with a hidden token and fades it for the GM. On Owlbear, or
// with an older host, nothing mounts here: the GM's tracker writes the items (elevationLabel.js).
import OBR from "@owlbear-rodeo/sdk";
import { hasCapability, offerDecorations } from "#platform";
import { readElevation } from "./distance3d.js";
import { ID } from "./constants.js";
import { buildElevationLabelItem, elevationLabelTokens, labelSpec } from "./elevationLabel.js";
import { subscribeSceneItemChanges } from "./sceneItemEvents.js";
import { hpBarDecorationAt, onHPBarDecorationsShown } from "./hpBarDecorations.js";
import { decorationLook, onDecorationLookChange, withDecorationLook } from "./decorationLook.js";

export const ELEVATION_DECORATION_SOURCE = "elevation";
const HP_BAR_META = `${ID}/hpbar`;
// Fields of a built label that are the item's, not the decoration's.
const ITEM_ONLY = ["id", "position", "createdUserId", "lastModified", "lastModifiedUserId"];

// The decorations of these items: one label for each token raised or lowered, above its HP bar when it has one.
// hpBarAt: where a token's bar is when the bars are decorations too (L6-4c: hpBarDecorationAt); without, the bar items.
// look: the labels' look (L6-6: size and opacity).
export function elevationDecorationsOf(items = [], unit = "", hpBarAt = null, look = { size: 1, opacity: 1 }) {
  const hpBarsByOwner = hpBarAt ? new Map() : new Map(items
    .filter((item) => item?.metadata?.[HP_BAR_META]?.kind === "bg")
    .map((item) => [item.metadata[HP_BAR_META].targetId, item]));
  const decorations = [];
  for (const token of elevationLabelTokens(items)) {
    const elevation = readElevation(token);
    if (elevation === 0) continue;
    const decorationBar = hpBarAt ? hpBarAt(token) : null;
    const hpBar = decorationBar ? { position: decorationBar } : hpBarsByOwner.get(token.id);
    const spec = { ...labelSpec(token, elevation, unit, hpBar), visible: true };
    const label = buildElevationLabelItem(token, spec);
    for (const field of ITEM_ONLY) delete label[field];
    decorations.push(withDecorationLook({
      ...label,
      id: token.id,
      attachedTo: token.id,
      type: "LABEL",
      offset: { x: spec.x - (Number(token.position?.x) || 0), y: spec.y - (Number(token.position?.y) || 0) },
    }, look));
  }
  return decorations;
}

let mounted = false;
let timer = 0;
let revision = 0;
let unsubscribers = [];

async function offerNow() {
  const own = ++revision;
  try {
    const [items, scale, dpi] = await Promise.all([
      OBR.scene.items.getItems(),
      OBR.scene.grid.getScale().catch(() => ({ parsed: { unit: "" } })),
      OBR.scene.grid.getDpi().catch(() => 150),
    ]);
    if (!mounted || own !== revision) return;
    // The bars are decorations in every window that draws decorations: the label sits above the bar drawn here.
    const hpBarAt = (token) => hpBarDecorationAt(token, dpi);
    offerDecorations(ELEVATION_DECORATION_SOURCE, elevationDecorationsOf(items, String(scale?.parsed?.unit || "").trim(), hpBarAt, decorationLook("elevationLabels")));
  } catch (error) {
    console.warn("[elevation-decorations]", error);
  }
}

function schedule() {
  if (!mounted) return;
  clearTimeout(timer);
  timer = setTimeout(() => { timer = 0; void offerNow(); }, 80);
}

export async function mountElevationDecorations() {
  if (mounted || !hasCapability("tokenDecorations")) return false;
  mounted = true;
  unsubscribers = [
    subscribeSceneItemChanges(schedule, { domains: ["elevation", "hp", "token-scale"], immediate: true }),
    OBR.scene.grid.onChange(schedule),
    onHPBarDecorationsShown(schedule),
    onDecorationLookChange(schedule),
  ];
  window.addEventListener("pagehide", unmountElevationDecorations, { once: true });
  schedule();
  return true;
}

export async function unmountElevationDecorations() {
  if (!mounted) return;
  mounted = false;
  revision++;
  clearTimeout(timer);
  timer = 0;
  for (const stop of unsubscribers) stop?.();
  unsubscribers = [];
  offerDecorations(ELEVATION_DECORATION_SOURCE, null);
}

export async function reconcileElevationDecorations() {
  if (!mounted) return false;
  clearTimeout(timer);
  timer = 0;
  await offerNow();
  return true;
}
