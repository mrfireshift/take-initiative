// The 🎲 in Owlbear Rodeo's tool bar (docs/PIANO_DADI_ONLINE.md), the dice tray's only door: it opens and closes
// the tray, for the GM and the players, in the Online room profile only. The tray opens where it was last moved
// (popoverDragHost.js keeps the position), else on the right of the screen.
import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { DICE_BAR_LEFT, DICE_BAR_WIDTH, DICE_TRAY_POPOVER_ID, DICE_TRAY_STATE_CHANNEL, DICE_TRAY_WIDTH, diceTrayHeight } from "./diceTrayCore.js";
import { diceBoard } from "#platform";
import { openTrackedPopover } from "./popoverDragHost.js";
import { hostWindowOpen } from "./hostWindowOpen.js";
import { runtimeOptionsService, startRuntimeOptions } from "./options/optionsRuntime.js";
import { selectOnlineRoomProfile } from "./options/optionsSelectors.js";

export const DICE_TOOL_ID = `${ID}/dice-tool`;

// How long an open tray has to answer the toolbar's question.
const PING_TIMEOUT_MS = 300;

let mounted = false;
let active = false;
let toggling = false;

function trayIsOpen() {
  // L4-3 of the VTT: the host knows, no ping.
  const known = hostWindowOpen(DICE_TRAY_POPOVER_ID);
  if (known !== null) return Promise.resolve(known);
  return new Promise((resolve) => {
    const id = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
    let settled = false;
    let unsubscribe = null;
    const finish = (open) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { unsubscribe?.(); } catch {}
      resolve(open);
    };
    const timer = setTimeout(() => finish(false), PING_TIMEOUT_MS);
    unsubscribe = OBR.broadcast.onMessage(DICE_TRAY_STATE_CHANNEL, (event) => {
      if (event?.data?.type === "pong" && event.data.id === id) finish(true);
    });
    OBR.broadcast.sendMessage(DICE_TRAY_STATE_CHANNEL, { type: "ping", id }, { destination: "LOCAL" })
      .catch(() => finish(false));
  });
}

async function openTray() {
  const [width, height] = await Promise.all([
    OBR.viewport.getWidth().catch(() => 1200),
    OBR.viewport.getHeight().catch(() => 800),
  ]);
  // TD-12 of the VTT: where the host has a dice board, the page is the dice bar, a narrow column on the left (it fits
  // its own height, and falls back to the tray if the board cannot draw).
  const bar = Boolean(diceBoard());
  await openTrackedPopover({
    id: DICE_TRAY_POPOVER_ID,
    url: "/dice-tray.html",
    width: bar ? DICE_BAR_WIDTH : DICE_TRAY_WIDTH,
    height: diceTrayHeight(height),
    anchorReference: "POSITION",
    anchorPosition: bar ? { left: DICE_BAR_LEFT, top: 64 } : { left: Math.max(12, (Number(width) || 1200) - DICE_TRAY_WIDTH - 72), top: 64 },
    anchorOrigin: { horizontal: "LEFT", vertical: "TOP" },
    transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
    marginThreshold: 12,
    hidePaper: true,
    // The tray stays while the map is used; the ×, Esc and this 🎲 close it.
    disableClickAway: true,
  });
}

async function toggleTray() {
  if (toggling) return;
  toggling = true;
  try {
    if (await trayIsOpen()) await OBR.popover.close(DICE_TRAY_POPOVER_ID);
    else await openTray();
  } catch (error) {
    console.warn("[dice-tool] vassoio:", error?.message || error);
  } finally {
    toggling = false;
  }
}

async function start() {
  if (active) return;
  active = true;
  await OBR.tool.create({
    id: DICE_TOOL_ID,
    icons: [{ icon: "/dice-tool.svg", label: "Dadi" }],
    onClick: () => { void toggleTray(); return false; },
  }).catch((error) => console.warn("[dice-tool] creazione:", error?.message || error));
}

async function stop() {
  if (!active) return;
  active = false;
  await OBR.tool.remove(DICE_TOOL_ID).catch(() => {});
}

export function mountDiceTrayTool(service = runtimeOptionsService) {
  if (mounted) return;
  mounted = true;
  void startRuntimeOptions().then(() => {
    service.subscribe(selectOnlineRoomProfile, (online) => void (online === true ? start() : stop()));
  }).catch((error) => console.warn("[dice-tool] avvio:", error?.message || error));
}
