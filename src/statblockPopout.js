// Opening a monster's stat block popout (docs/STUDIO_POPOUT_STATBLOCK.md): from the attack console, the card's menu and
// the monster's sheet (D1), and again after a reload for the ones left open (D4). GM only: the callers are the GM's.
import OBR from "@owlbear-rodeo/sdk";
import { hasCapability, keepWindowBesideItem, raiseWindow } from "#platform";
import { POPOVER_RAISE_WAIT_MS, forgetPopoverPosition, openTrackedPopover, raiseTrackedPopover } from "./popoverDragHost.js";
import {
  STATBLOCK_POPOUT_CHANNEL,
  STATBLOCK_POPOUT_HEIGHT,
  STATBLOCK_POPOUT_RAISE_WAIT_KEY,
  STATBLOCK_POPOUT_TOP_KEY,
  STATBLOCK_POPOUT_PILL,
  STATBLOCK_POPOUT_WIDTH,
  STATBLOCK_PEEK_ID,
  readStatblockPopouts,
  statblockBesideToken,
  statblockPeekUrl,
  statblockPopoutAnchor,
  statblockPopoutRaiseWait,
  statblockPopoutId,
  statblockPopoutUrl,
  statblockPopoutsStorageKey,
  withStatblockPopout,
  withoutStatblockPopout,
} from "./statblockPopoutCore.js";
import { pcAttackHasStatblock } from "./pcAttackStatblockCore.js";

function roomId(obr) {
  try { return String(obr.room.id || ""); } catch { return ""; }
}

export function readOpenStatblockPopouts(obr = OBR) {
  try { return readStatblockPopouts(localStorage.getItem(statblockPopoutsStorageKey(roomId(obr)))); } catch { return []; }
}

export function writeOpenStatblockPopouts(list, obr = OBR) {
  try { localStorage.setItem(statblockPopoutsStorageKey(roomId(obr)), JSON.stringify(readStatblockPopouts(list))); } catch {}
}

// The stat block popout on top of the others, as far as this browser knows: the last one opened or brought to the front.
export function readTopStatblockPopout() {
  try { return String(localStorage.getItem(STATBLOCK_POPOUT_TOP_KEY) || ""); } catch { return ""; }
}

function rememberTopStatblockPopout(itemId) {
  try { localStorage.setItem(STATBLOCK_POPOUT_TOP_KEY, String(itemId || "")); } catch {}
}

export function forgetStatblockPopout(itemId, obr = OBR) {
  writeOpenStatblockPopouts(withoutStatblockPopout(readOpenStatblockPopouts(obr), itemId), obr);
}

async function openPopover(itemId, { minimized = false, index = 0, beside = null, obr = OBR } = {}) {
  const [viewportWidth, viewportHeight] = await Promise.all([
    Promise.resolve().then(() => obr.viewport.getWidth()).catch(() => 1200),
    Promise.resolve().then(() => obr.viewport.getHeight()).catch(() => 800),
  ]);
  const height = minimized ? STATBLOCK_POPOUT_PILL.height
    : Math.max(240, Math.min(STATBLOCK_POPOUT_HEIGHT, Math.floor((Number(viewportHeight) || 800) - 120)));
  // The position the popout was dragged to wins (popoverDragHost.js keeps it per popover), but beside a token (SB-D6 of
  // the VTT) the token's place wins: the dragged one is forgotten.
  const besideToken = beside && !minimized
    ? statblockBesideToken(beside, { width: STATBLOCK_POPOUT_WIDTH, height }, { width: viewportWidth, height: viewportHeight }) : null;
  if (besideToken) forgetPopoverPosition(statblockPopoutId(itemId));
  await openTrackedPopover({
    id: statblockPopoutId(itemId),
    url: statblockPopoutUrl(itemId),
    width: minimized ? STATBLOCK_POPOUT_PILL.width : STATBLOCK_POPOUT_WIDTH,
    height,
    anchorReference: "POSITION",
    anchorPosition: besideToken ?? statblockPopoutAnchor(index, viewportWidth),
    anchorOrigin: { horizontal: "LEFT", vertical: "TOP" },
    transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
    disableClickAway: true,
    marginThreshold: 12,
    hidePaper: true,
  });
  // SB-D11 of the VTT: the host keeps it beside the token as the map moves, until it is moved by hand.
  if (besideToken) keepWindowBesideItem(statblockPopoutId(itemId), itemId);
}

// Opens the popout of a token's stat block, unfolded. An open one stays the same page (Owlbear keeps a popover reopened
// with the same URL) and unfolds. `beside`: the token's box on the screen (the VTT's middle click, SB-D6), where it opens.
export async function openStatblockPopout(itemId, { beside = null, obr = OBR } = {}) {
  const id = String(itemId || "").trim();
  if (!id) return false;
  const list = readOpenStatblockPopouts(obr);
  const known = list.findIndex((entry) => entry.itemId === id);
  writeOpenStatblockPopouts(withStatblockPopout(list, id, { minimized: false }), obr);
  await openPopover(id, { index: known >= 0 ? known : list.length, beside, obr });
  rememberTopStatblockPopout(id);
  return true;
}

// SB-D10 of the VTT: the preview beside the token while the middle button is held, one window for every monster (a
// second monster takes it over), outside the list of the popouts and the tracked places.
export async function openStatblockPeek(itemId, beside, { obr = OBR } = {}) {
  const id = String(itemId || "").trim();
  if (!id) return false;
  const [viewportWidth, viewportHeight] = await Promise.all([
    Promise.resolve().then(() => obr.viewport.getWidth()).catch(() => 1200),
    Promise.resolve().then(() => obr.viewport.getHeight()).catch(() => 800),
  ]);
  const height = Math.max(240, Math.min(STATBLOCK_POPOUT_HEIGHT, Math.floor((Number(viewportHeight) || 800) - 24)));
  await obr.popover.open({
    id: STATBLOCK_PEEK_ID,
    url: statblockPeekUrl(id),
    width: STATBLOCK_POPOUT_WIDTH,
    height,
    anchorReference: "POSITION",
    anchorPosition: statblockBesideToken(beside, { width: STATBLOCK_POPOUT_WIDTH, height },
      { width: Number(viewportWidth) || 1200, height: Number(viewportHeight) || 800 }),
    anchorOrigin: { horizontal: "LEFT", vertical: "TOP" },
    transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
    disableClickAway: true,
    marginThreshold: 12,
    hidePaper: true,
  });
  keepWindowBesideItem(STATBLOCK_PEEK_ID, id);
  return true;
}

export async function closeStatblockPeek({ obr = OBR } = {}) {
  await Promise.resolve().then(() => obr.popover.close(STATBLOCK_PEEK_ID)).catch(() => {});
}

// D4: after a reload, the popouts left open in this room, for the monsters still in this scene, folded or not as they
// were. Those of another scene stay in the list for when it comes back.
export async function reopenStatblockPopouts(items = [], { obr = OBR } = {}) {
  const present = new Map((Array.isArray(items) ? items : []).map((item) => [String(item?.id || ""), item]));
  const list = readOpenStatblockPopouts(obr);
  let opened = 0;
  for (const [index, entry] of list.entries()) {
    const item = present.get(entry.itemId);
    if (!item || !pcAttackHasStatblock(item)) continue;
    await openPopover(entry.itemId, { minimized: entry.minimized, index, obr }).catch(() => {});
    rememberTopStatblockPopout(entry.itemId);
    opened += 1;
  }
  return opened;
}

// docs/STUDIO_ORDINE_RIQUADRI.md (02/12): the background brings a stat block popout to the front when the popout asks
// (a click on it while another is on top). The popout cannot do it itself: closing it ends its own page. One at a time.
export function mountStatblockPopoutRaiser({ obr = OBR } = {}) {
  let queue = Promise.resolve();
  return obr.broadcast.onMessage(STATBLOCK_POPOUT_CHANNEL, (event) => {
    const data = event?.data;
    if (data?.type !== "raise" || !String(data.itemId || "").trim()) return;
    const itemId = String(data.itemId).trim();
    queue = queue.then(async () => {
      // L4-2 of the VTT's docs/PIANO_FASE_5.md: the host raises the window itself, without closing it (no reload, no
      // flash, it stays beside its token). A window it does not have open is not opened again.
      if (hasCapability("windowManagement")) {
        if (raiseWindow(statblockPopoutId(itemId))) rememberTopStatblockPopout(itemId);
        return;
      }
      let raw = null;
      try { raw = localStorage.getItem(STATBLOCK_POPOUT_RAISE_WAIT_KEY); } catch {}
      if (await raiseTrackedPopover(statblockPopoutId(itemId), { waitMs: statblockPopoutRaiseWait(raw, POPOVER_RAISE_WAIT_MS) })) {
        rememberTopStatblockPopout(itemId);
      }
    }).catch((error) => console.warn("[statblock-popout] raise:", error?.message || error));
  });
}

// The popout's own request (statblock-popout.js).
export function requestStatblockPopoutRaise(itemId, { obr = OBR } = {}) {
  return obr.broadcast.sendMessage(STATBLOCK_POPOUT_CHANNEL, { type: "raise", itemId: String(itemId || "") }, { destination: "LOCAL" })
    .catch(() => {});
}

