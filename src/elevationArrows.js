// FQ-2 of the VTT (docs/STUDIO_FRECCETTE_QUOTA.md): the background offers the VTT's host two arrows on the token the GM
// chose, when it flies (elevationArrowsCore.js); a press changes its elevation by one square of the grid, as the «Quota»
// popup does (writeElevationForItems: same History, same Ctrl+Z, same movement of the turn). On Owlbear nobody takes the
// buttons and nothing mounts: the elevation stays in the «Quota» menu.
import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { offerItemButtons } from "#platform";
import { isElevationToken, readElevation, writeElevationForItems } from "./distance3d.js";
import { tokenHasFlyingSpeed } from "./speedCheck.js";
import { subscribeSceneItemChanges } from "./sceneItemEvents.js";
import { ELEVATION_UP_BUTTON, elevationArrowButtons, isTurnOf, nextElevation } from "./elevationArrowsCore.js";

const SPEED_COMMAND_CHANNEL = `${ID}/compact-speed-readout`;
const INITIATIVE_STATE_KEY = `${ID}/state`;

let mounted = false;
let selection = [];
let generation = 0;
let timer = 0;

async function gridStep() {
  const scale = await OBR.scene.grid.getScale().catch(() => null);
  return { step: Math.max(0.01, Number(scale?.parsed?.multiplier) || 1.5), unit: String(scale?.parsed?.unit || "m") };
}

async function press({ id, item }) {
  const [token] = await OBR.scene.items.getItems([item]).catch(() => []);
  if (!token || !isElevationToken(token)) return;
  const { step } = await gridStep();
  const before = readElevation(token);
  const after = nextElevation(before, step, id);
  if (after === before) return;
  if (id === ELEVATION_UP_BUTTON) {
    // FQ-D3 (a): on its own turn the climb is flying; the tracker's speed check switches the mode, if it has one.
    const metadata = await OBR.scene.getMetadata().catch(() => ({}));
    if (isTurnOf(metadata?.[INITIATIVE_STATE_KEY], item)) {
      await OBR.broadcast.sendMessage(SPEED_COMMAND_CHANNEL, { type: "set-movement-mode", mode: "fly" }, { destination: "LOCAL" }).catch(() => {});
    }
  }
  await writeElevationForItems([item], after, null);
}

function offer(buttons) {
  offerItemButtons(buttons.length ? { buttons, press: (button) => press(button).catch((error) => {
    console.warn("[quota] freccette:", error?.message || error);
  }) } : null);
}

async function refresh() {
  const mine = ++generation;
  const ids = selection;
  if (ids.length !== 1) { offer([]); return; }
  const [items, grid] = await Promise.all([OBR.scene.items.getItems(ids).catch(() => []), gridStep()]);
  const item = items[0];
  const canFly = item && isElevationToken(item) ? await tokenHasFlyingSpeed(item).catch(() => false) : false;
  if (mine !== generation) return;
  offer(elevationArrowButtons({ itemId: item?.id, elevation: item ? readElevation(item) : 0, canFly, ...grid }));
}

function refreshSoon() {
  clearTimeout(timer);
  timer = setTimeout(() => { timer = 0; void refresh().catch(() => {}); }, 60);
}

export async function mountElevationArrows() {
  if (mounted) return true;
  const role = await OBR.player.getRole().catch(() => "");
  if (role !== "GM") return false;
  // Outside the VTT (Owlbear, an older host) nobody takes the buttons.
  if (!offerItemButtons(null)) return false;
  mounted = true;
  selection = (await OBR.player.getSelection().catch(() => [])) || [];
  const stopPlayer = OBR.player.onChange((player) => {
    const next = Array.isArray(player?.selection) ? player.selection : [];
    if (next.length === selection.length && next.every((id, index) => id === selection[index])) return;
    selection = next;
    refreshSoon();
  });
  // The token's elevation, conditions and spells change with its item.
  const stopItems = subscribeSceneItemChanges(() => { if (selection.length === 1) refreshSoon(); });
  globalThis.addEventListener?.("pagehide", () => {
    offerItemButtons(null);
    stopPlayer?.();
    stopItems?.();
    mounted = false;
  });
  refreshSoon();
  return true;
}
