// FQ-2 of the VTT (docs/STUDIO_FRECCETTE_QUOTA.md): the background offers the VTT's host two arrows on the token the GM
// chose, when it flies (elevationArrowsCore.js); a press changes its elevation by one square of the grid, as the «Quota»
// popup does (writeElevationForItems: same History, same Ctrl+Z, same movement of the turn). On Owlbear nobody takes the
// buttons and nothing mounts: the elevation stays in the «Quota» menu. The GM's only: the players' pages (and the
// table's, a player for Take Initiative) never mount it, and the host draws the buttons on the GM's map only.
//
// When they show (the arrows must follow the GM's hand, never another token's work):
// - the selection changes: the arrows of another token go away at once, then the new token's are worked out;
// - the chosen token changes (its card, conditions, spells, its height): only its own changes, not the scene's others
//   (auras, labels, the turn's marker change all the time and would hold the arrows back);
// - the cards' registry in the room changes (a stat block saved), or another scene is ready.
// One piece of work at a time: a request meanwhile runs once it is done, so the last one always answers. Whether the
// token flies is kept while what it depends on is the same (flightKey): a press, which changes the height only, gets
// the arrows back at once.
import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { offerElevationButtons as offerItemButtons } from "./tokenButtons.js";
import { isElevationToken, readElevation, TOKEN_META_KEY, writeElevationForItems } from "./distance3d.js";
import { tokenHasFlyingSpeed } from "./speedCheck.js";
import { subscribeSceneItemChanges } from "./sceneItemEvents.js";
import { subscribeSceneEpoch } from "./sceneEpoch.js";
import { ELEVATION_UP_BUTTON, elevationArrowButtons, eventConcerns, flightKey, isTurnOf, nextElevation, selectedTokenId } from "./elevationArrowsCore.js";

const SPEED_COMMAND_CHANNEL = `${ID}/compact-speed-readout`;
const INITIATIVE_STATE_KEY = `${ID}/state`;
const ITEM_CHANGE_DELAY_MS = 40;

let mounted = false;
let selection = [];
let offeredItem = null;
let running = false;
let again = false;
let timer = 0;
// Whether the token flies, for the key it was worked out with.
let flight = { key: "", canFly: false };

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

function offer(itemId, buttons) {
  offeredItem = buttons.length ? itemId : null;
  offerItemButtons(buttons.length ? { buttons, press: (button) => press(button).catch((error) => {
    console.warn("[quota] freccette:", error?.message || error);
  }) } : null);
}

function withdraw() {
  if (offeredItem !== null) offer(null, []);
}

// The arrows for a token now: none when it is not on the scene, cannot carry a height or does not fly.
async function buttonsFor(id) {
  const [items, grid] = await Promise.all([OBR.scene.items.getItems([id]).catch(() => []), gridStep()]);
  const item = items.find((candidate) => candidate?.id === id);
  if (!item || !isElevationToken(item)) return [];
  const key = flightKey(item, TOKEN_META_KEY);
  if (flight.key !== key) {
    const canFly = await tokenHasFlyingSpeed(item).catch(() => false);
    flight = { key, canFly };
  }
  return elevationArrowButtons({ itemId: id, elevation: readElevation(item), canFly: flight.canFly, ...grid });
}

async function refresh() {
  if (running) { again = true; return; }
  running = true;
  try {
    do {
      again = false;
      const id = selectedTokenId(selection);
      if (!id) { withdraw(); continue; }
      let buttons = null;
      try { buttons = await buttonsFor(id); } catch (error) { console.warn("[quota] freccette:", error?.message || error); }
      // The GM chose something else meanwhile: the next round answers for it.
      if (selectedTokenId(selection) !== id) { again = true; continue; }
      if (buttons) offer(id, buttons);
      else if (offeredItem !== id) withdraw();
    } while (again);
  } finally {
    running = false;
  }
}

function refreshSoon(delay = 0) {
  clearTimeout(timer);
  timer = setTimeout(() => { timer = 0; void refresh(); }, delay);
}

// The cards changed elsewhere: the flying speed is worked out again.
function forgetFlight() {
  flight = { key: "", canFly: false };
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
    const next = Array.isArray(player?.selection) ? [...player.selection] : [];
    if (next.length === selection.length && next.every((id, index) => id === selection[index])) return;
    selection = next;
    // Another token's arrows never stay on the map while the new one's are worked out.
    if (offeredItem !== null && offeredItem !== selectedTokenId(selection)) withdraw();
    refreshSoon();
  });
  const stopItems = subscribeSceneItemChanges((event) => {
    if (eventConcerns(event, selectedTokenId(selection))) refreshSoon(ITEM_CHANGE_DELAY_MS);
  });
  const stopRoom = OBR.room.onMetadataChange(() => {
    if (!selectedTokenId(selection)) return;
    forgetFlight();
    refreshSoon(ITEM_CHANGE_DELAY_MS);
  });
  const stopScene = subscribeSceneEpoch(({ phase }) => {
    forgetFlight();
    if (phase === "unload") withdraw();
    else if (phase === "ready") refreshSoon();
  });
  globalThis.addEventListener?.("pagehide", () => {
    offerItemButtons(null);
    for (const stop of [stopPlayer, stopItems, stopRoom, stopScene]) {
      try { stop?.(); } catch {}
    }
    mounted = false;
  });
  refreshSoon();
  return true;
}
