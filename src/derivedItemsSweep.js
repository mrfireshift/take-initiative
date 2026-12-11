// L6-5 of the VTT's docs/PIANO_FASE_5.md (F5-D10 (a), F5-D30 (b)): the campaigns imported from Owlbear still have the
// items Take Initiative drew there on the tokens (HP bars and numbers, elevation labels, the turn label, the GM's old
// shared effect pills). In the VTT those are decorations (L6-1…L6-4) and nobody writes the items any more: the GM's
// window takes them away in one step at each scene's opening, whatever the options. Nothing is lost: they are drawn
// from the tokens' own data. No copy and no Ctrl+Z (F5-D30 (b′)): put back, the other parts of Take Initiative would
// take most of them away again. On Owlbear nothing mounts.
import OBR from "@owlbear-rodeo/sdk";
import { hasCapability } from "#platform";
import { ACTIVE_TURN_LABEL_META, ID } from "./constants.js";
import { currentSceneEpoch, isCurrentSceneEpoch, subscribeSceneEpoch } from "./sceneEpoch.js";

const META_KEY = `${ID}/meta`;
export const DERIVED_ITEM_KEYS = Object.freeze([
  `${ID}/hpbar`, `${ID}/hptext`, `${ID}/elevationLabelOf`, ACTIVE_TURN_LABEL_META, `${ID}/condWidgetOf`, `${ID}/concWidgetOf`,
]);

// An item Take Initiative derived from a token; never a token (a token has its own data under `${ID}/meta`).
export function isDerivedItem(item) {
  const metadata = item?.metadata;
  if (!metadata || typeof metadata !== "object" || metadata[META_KEY]) return false;
  return DERIVED_ITEM_KEYS.some((key) => !!metadata[key]);
}

let mounted = false;
let running = null;

export async function sweepDerivedItems() {
  if (!hasCapability("tokenDecorations")) return 0;
  if (String(await OBR.player.getRole().catch(() => "")).toUpperCase() !== "GM") return 0;
  const epoch = currentSceneEpoch();
  const found = await OBR.scene.items.getItems(isDerivedItem);
  if (!found.length || !isCurrentSceneEpoch(epoch)) return 0;
  await OBR.scene.items.deleteItems(found.map((item) => item.id));
  return found.length;
}

function run() {
  if (running) return running;
  running = sweepDerivedItems()
    .catch((error) => { console.warn("[derived-items]", error?.message || error); return 0; })
    .finally(() => { running = null; });
  return running;
}

export async function mountDerivedItemsSweep() {
  if (mounted || !hasCapability("tokenDecorations")) return false;
  if (String(await OBR.player.getRole().catch(() => "")).toUpperCase() !== "GM") return false;
  mounted = true;
  subscribeSceneEpoch(({ phase }) => { if (phase === "ready") void run(); });
  await run();
  return true;
}
