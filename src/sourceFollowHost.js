// The question after Darkness or Daylight is cast where an object or a creature is: whom the zone follows. In the GM's
// background page, whatever cast the spell (console, panel, a player online): a new zone, not one that a reload, an Undo
// or a change of scene brings back. No answer: the zone stays still; the caster's card can attach it later.
import OBR from "@owlbear-rodeo/sdk";
import { subscribeSceneItemChanges } from "./sceneItemEvents.js";
import { SOURCE_FOLLOW_POPOVER_ID, isCarrier, sourceCarriers, sourceZoneOf } from "./sourceFollowCore.js";

const WIDTH = 360;
const LIFETIME_MS = 30_000;
export const sourceFollowHeight = (rows) => 48 + 46 * Math.max(1, rows);

let mounted = false;
let seen = null;
let timer = null;
let queue = Promise.resolve();

async function ask(root) {
  if (root.attachedTo || sourceZoneOf(root)?.followCaster === true) return;
  const items = await OBR.scene.items.getItems((item) => isCarrier(item, root));
  const bounds = new Map(await Promise.all(items.map(async (item) => [item.id, await OBR.scene.items.getItemBounds([item.id]).catch(() => null)])));
  const carriers = sourceCarriers(root, items, (item) => bounds.get(item.id));
  if (!carriers.length) return;
  const [width, height] = await Promise.all([
    Promise.resolve(OBR.viewport.getWidth()).catch(() => 1200),
    Promise.resolve(OBR.viewport.getHeight()).catch(() => 800),
  ]);
  clearTimeout(timer);
  await OBR.popover.open({
    id: SOURCE_FOLLOW_POPOVER_ID,
    url: `/source-follow.html?${new URLSearchParams({ zone: root.id, carriers: carriers.map((item) => item.id).join(",") })}`,
    width: Math.min(WIDTH, (Number(width) || 1200) - 16),
    height: sourceFollowHeight(carriers.length),
    anchorReference: "POSITION",
    anchorPosition: { left: Math.round((Number(width) || 1200) / 2), top: Math.round((Number(height) || 800) * 0.12) },
    anchorOrigin: { horizontal: "CENTER", vertical: "TOP" },
    transformOrigin: { horizontal: "CENTER", vertical: "TOP" },
    hidePaper: true,
    disableClickAway: true,
    marginThreshold: 8,
  });
  timer = setTimeout(() => void OBR.popover.close(SOURCE_FOLLOW_POPOVER_ID).catch(() => {}), LIFETIME_MS);
}

async function look() {
  const roots = await OBR.scene.items.getItems((item) => !!sourceZoneOf(item));
  const known = seen;
  seen = new Set([...(known ?? []), ...roots.map((root) => sourceZoneOf(root).instanceId)]);
  if (known) for (const root of roots) if (!known.has(sourceZoneOf(root).instanceId)) await ask(root);
}

const next = () => { queue = queue.then(look).catch((error) => console.warn("[source-follow]", error?.message || error)); };

export async function mountSourceFollow() {
  if (mounted || await OBR.player.getRole().catch(() => "PLAYER") !== "GM" || mounted) return false;
  mounted = true;
  subscribeSceneItemChanges(next, { domains: ["zone"] });
  OBR.scene.onReadyChange((ready) => { seen = null; if (ready) next(); });
  if (await OBR.scene.isReady()) next();
  return true;
}
