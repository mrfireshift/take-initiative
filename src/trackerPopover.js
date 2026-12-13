import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { openTrackedPopover } from "./popoverDragHost.js";
import { windowFit, windowView } from "#platform";
import { compactTrackerViewportWidth } from "./trackerCompactSizingCore.js";
import { localTrackerView, moveTrackerPlacement, normalizeTrackerPlacement, sharedTrackerView, toggleTrackerSide, trackerPlacementFrame,
  trackerSidePanelAnchor } from "./trackerPlacementCore.js";
import { runtimeOptionsService, startRuntimeOptions } from "./options/optionsRuntime.js";
import { selectGmTrackerScale, selectPlayerTrackerScale } from "./options/optionsSelectors.js";
import {
  classicTrackerScaledFrame,
  compactTrackerScale,
  compactTrackerScaledHeight,
  effectiveTrackerScale,
} from "./trackerScaleCore.js";

export const TRACKER_POPOVER_ID = `${ID}/tracker-popover`;
export const COMPACT_ROUND_TAB_POPOVER_ID = `${ID}/compact-round-tab`;
export const COMPACT_SPEED_READOUT_POPOVER_ID = `${ID}/compact-speed-readout`;
const COMPACT_EFFECTS_POPOVER_ID = `${ID}/compact-effects-popover`;
const COMPACT_ADMIN_MENU_POPOVER_ID = `${ID}/compact-admin-menu`;
export const TRACKER_LAYOUT_CHANNEL = `${ID}/tracker-layout-change`;
export const TRACKER_LAYOUT_CLASSIC = "classic";
export const TRACKER_LAYOUT_COMPACT = "compact";
const TRACKER_LAYOUT_KEY = `${ID}/tracker-layout`;
const TRACKER_COMPACT_POSITION_KEY = `${ID}/tracker-compact-position`;
const TRACKER_COMPACT_MANUAL_WIDTH_KEY = `${ID}/tracker-compact-manual-width`;
// Extended (classic) tracker: docked side and distance, per browser (online, e.g. away from OBR's extension panels).
const TRACKER_CLASSIC_PLACEMENT_KEY = `${ID}/tracker-classic-placement`;
const CLASSIC_WIDTH = 340;
const COMPACT_DEFAULT_WIDTH = 1180;
const COMPACT_MAX_WIDTH = 1180;
const COMPACT_HEIGHT = 156;
const COMPACT_SPEED_READOUT_WIDTH = 154;
const COMPACT_SPEED_READOUT_RIGHT_INSET = 18;
const COMPACT_ROUND_TAB_HEIGHT = 21;
const COMPACT_ROUND_TAB_OVERLAP = 4;
const COMPACT_EDGE_MARGIN = 18;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function compactAnchorPosition(viewportWidth, viewportHeight) {
  const fallback = {
    left: Math.round(viewportWidth / 2),
    top: Math.round(viewportHeight - COMPACT_EDGE_MARGIN),
  };
  try {
    const stored = JSON.parse(localStorage.getItem(TRACKER_COMPACT_POSITION_KEY) || "null");
    if (!Number.isFinite(stored?.left) || !Number.isFinite(stored?.top)) return fallback;
    return {
      left: clamp(Math.round(stored.left), COMPACT_EDGE_MARGIN, viewportWidth - COMPACT_EDGE_MARGIN),
      top: clamp(Math.round(stored.top), 90, viewportHeight - COMPACT_EDGE_MARGIN),
    };
  } catch {
    return fallback;
  }
}


export function getTrackerLayout() {
  return localStorage.getItem(TRACKER_LAYOUT_KEY) === TRACKER_LAYOUT_COMPACT
    ? TRACKER_LAYOUT_COMPACT
    : TRACKER_LAYOUT_CLASSIC;
}

export async function setTrackerLayout(layout) {
  const next = layout === TRACKER_LAYOUT_COMPACT
    ? TRACKER_LAYOUT_COMPACT
    : TRACKER_LAYOUT_CLASSIC;
  localStorage.setItem(TRACKER_LAYOUT_KEY, next);
  await OBR.broadcast.sendMessage(TRACKER_LAYOUT_CHANNEL, {
    type: "tracker-layout-change",
    layout: next,
  }, { destination: "LOCAL" });
  return next;
}

export function getCompactTrackerManualWidth() {
  const width = Number(localStorage.getItem(TRACKER_COMPACT_MANUAL_WIDTH_KEY));
  return Number.isFinite(width) && width > 0 ? Math.round(width) : null;
}

export function setCompactTrackerManualWidth(width) {
  const next = Number(width);
  if (!Number.isFinite(next) || next <= 0) {
    localStorage.removeItem(TRACKER_COMPACT_MANUAL_WIDTH_KEY);
    return null;
  }
  const rounded = Math.round(next);
  localStorage.setItem(TRACKER_COMPACT_MANUAL_WIDTH_KEY, String(rounded));
  return rounded;
}

async function refreshCompactTrackerPopoverAtStoredPosition() {
  const [width, height] = await Promise.all([
    OBR.popover.getWidth(TRACKER_POPOVER_ID).catch(() => undefined),
    OBR.popover.getHeight(TRACKER_POPOVER_ID).catch(() => undefined),
  ]);
  await openTrackerPopover({
    reposition: true,
    compactSize: { width, height },
  });
}

export async function moveCompactTrackerPopover(deltaX, deltaY) {
  const { viewportWidth, viewportHeight } = await viewportSize();
  const current = compactAnchorPosition(viewportWidth, viewportHeight);
  localStorage.setItem(TRACKER_COMPACT_POSITION_KEY, JSON.stringify({
    left: clamp(current.left + (Number(deltaX) || 0), COMPACT_EDGE_MARGIN, viewportWidth - COMPACT_EDGE_MARGIN),
    top: clamp(current.top + (Number(deltaY) || 0), 90, viewportHeight - COMPACT_EDGE_MARGIN),
  }));
  await refreshCompactTrackerPopoverAtStoredPosition();
}

export async function resetCompactTrackerPopoverPosition() {
  localStorage.removeItem(TRACKER_COMPACT_POSITION_KEY);
  await refreshCompactTrackerPopoverAtStoredPosition();
}
export function getClassicTrackerPlacement() {
  try {
    return normalizeTrackerPlacement(JSON.parse(localStorage.getItem(TRACKER_CLASSIC_PLACEMENT_KEY) || "null"));
  } catch {
    return normalizeTrackerPlacement(null);
  }
}

function storeClassicTrackerPlacement(placement) {
  localStorage.setItem(TRACKER_CLASSIC_PLACEMENT_KEY, JSON.stringify(normalizeTrackerPlacement(placement)));
}

function storedCompactPosition() {
  try {
    const stored = JSON.parse(localStorage.getItem(TRACKER_COMPACT_POSITION_KEY) || "null");
    return Number.isFinite(stored?.left) && Number.isFinite(stored?.top) ? { left: stored.left, top: stored.top } : null;
  } catch {
    return null;
  }
}

// GM -> players: this screen's tracker view as the proportional shared view (layout, side, positions).
export async function readSharedTrackerView() {
  const { viewportWidth, viewportHeight } = await viewportSize();
  return sharedTrackerView({ layout: getTrackerLayout(), classic: getClassicTrackerPlacement(),
    compact: storedCompactPosition(), viewportWidth, viewportHeight });
}

// A shared view stored on this screen (browser storage only, no reopening). Returns what changed: the layout
// (the caller also updates the local options) and whether the open tracker must be redrawn.
export async function storeSharedTrackerView(view) {
  const { viewportWidth, viewportHeight } = await viewportSize();
  const local = localTrackerView(view, { viewportWidth, viewportHeight });
  if (!local) return { layoutChanged: false, changed: false };
  const layoutChanged = local.layout !== getTrackerLayout();
  if (layoutChanged) localStorage.setItem(TRACKER_LAYOUT_KEY, local.layout);
  const classicChanged = JSON.stringify(local.classic) !== JSON.stringify(getClassicTrackerPlacement());
  if (classicChanged) storeClassicTrackerPlacement(local.classic);
  const compactNow = storedCompactPosition();
  const compactChanged = local.compact ? JSON.stringify(local.compact) !== JSON.stringify(compactNow) : !!compactNow;
  if (compactChanged) {
    if (local.compact) localStorage.setItem(TRACKER_COMPACT_POSITION_KEY, JSON.stringify(local.compact));
    else localStorage.removeItem(TRACKER_COMPACT_POSITION_KEY);
  }
  return { layoutChanged, layout: local.layout, changed: layoutChanged || (local.layout === TRACKER_LAYOUT_COMPACT ? compactChanged : classicChanged) };
}

// Height and width in one round trip, each falling back on its own default.
async function viewportSize() {
  const [height, width] = await Promise.all([
    Promise.resolve().then(() => OBR.viewport.getHeight()).catch(() => null),
    Promise.resolve().then(() => OBR.viewport.getWidth()).catch(() => null),
  ]);
  return { viewportWidth: Number(width) || 1200, viewportHeight: Number(height) || 900 };
}

// The extended tracker on this screen at its tracker scale: 340 px wide at 100%, narrower below and wider above,
// as far as the screen allows from the docked edge.
export function getClassicTrackerScaledFrame(scale, { viewportWidth = 1200, viewportHeight = 900 } = {}) {
  return classicTrackerScaledFrame(scale, {
    viewportWidth,
    viewportHeight,
    inset: Math.max(12, getClassicTrackerPlacement().inset),
  });
}

// The extended tracker's top-left corner on screen and its docked side, as it is opened (side, distance and scale).
// A page in the tracker cannot read its own frame's position: Owlbear's page is another origin (no frameElement).
export function getClassicTrackerFrameOrigin(scale, { viewportWidth = 1200, viewportHeight = 900 } = {}) {
  const frame = trackerPlacementFrame(getClassicTrackerPlacement(), {
    width: getClassicTrackerScaledFrame(scale, { viewportWidth, viewportHeight }).width,
    viewportWidth,
    viewportHeight,
  });
  return { left: frame.left, top: frame.top, side: frame.side };
}

// A drag of the extended tracker: it docks to the nearer side at the dropped distance.
export async function moveClassicTrackerPopover(deltaX, deltaY) {
  const [{ viewportWidth, viewportHeight }, scale] = await Promise.all([viewportSize(), getTrackerViewScale()]);
  const width = getClassicTrackerScaledFrame(scale, { viewportWidth, viewportHeight }).width;
  storeClassicTrackerPlacement(moveTrackerPlacement(getClassicTrackerPlacement(), deltaX, deltaY,
    { width, viewportWidth, viewportHeight }));
  await openTrackerPopover({ reposition: true });
}

// A click on the handle of the extended tracker: the other side of the screen.
export async function toggleClassicTrackerSide() {
  storeClassicTrackerPlacement(toggleTrackerSide(getClassicTrackerPlacement()));
  await openTrackerPopover({ reposition: true });
}

// Where a side panel (spells, references, effects) opens next to the extended tracker.
export async function getTrackerSidePanelAnchor({ trackerWidth = null, panelWidth = 560 } = {}) {
  const [{ viewportWidth, viewportHeight }, scale] = await Promise.all([
    viewportSize(),
    Number(trackerWidth) ? null : getTrackerViewScale(),
  ]);
  const width = Number(trackerWidth)
    || getClassicTrackerScaledFrame(scale, { viewportWidth, viewportHeight }).width;
  return trackerSidePanelAnchor(getClassicTrackerPlacement(), { trackerWidth: width, viewportWidth, panelWidth });
}

// Tracker scale of this screen: the room scale for players (table screen), the local one (this browser) for the GM.
export async function getTrackerViewScale() {
  const [role] = await Promise.all([
    Promise.resolve().then(() => OBR.player.getRole()).catch(() => null),
    startRuntimeOptions().catch(() => {}),
  ]);
  let scale = 1;
  let gmScale = 1;
  try { scale = runtimeOptionsService.get(selectPlayerTrackerScale); } catch {}
  try { gmScale = runtimeOptionsService.get(selectGmTrackerScale); } catch {}
  return effectiveTrackerScale(scale, role, gmScale);
}

const TRACKER_OPEN_KEY = `${ID}/tracker-popover-open`;

import { hostWindowOpen } from "./hostWindowOpen.js";

export function isTrackerPopoverOpen() {
  // Two pages can share storage while only one of them has a tracker.
  return hostWindowOpen(TRACKER_POPOVER_ID) ?? (localStorage.getItem(TRACKER_OPEN_KEY) === "1");
}

export function markTrackerPopoverClosed() {
  localStorage.setItem(TRACKER_OPEN_KEY, "0");
}

function compactPartUrl(part, scale) {
  return scale !== 1 ? `/compact-round-tab.html?part=${part}&scale=${scale}` : `/compact-round-tab.html?part=${part}`;
}

// The round is part of the compact bar (its left column, initiativeList.js): the old tab above the bar is closed, in
// case an earlier version of the plugin left it open.
function closeCompactRoundTabPopover() {
  return OBR.popover.close(COMPACT_ROUND_TAB_POPOVER_ID).catch(() => {});
}

async function openCompactSpeedReadoutPopover(anchorPosition, trackerWidth, trackerHeight, scale = 1) {
  const top = Math.round(
    Number(anchorPosition?.top || 0)
      - Math.max(0, Number(trackerHeight) || COMPACT_HEIGHT)
      + COMPACT_ROUND_TAB_OVERLAP * scale,
  );
  const right = Math.round(
    (Number(anchorPosition?.left) || 0)
      + Math.max(0, Number(trackerWidth) || COMPACT_DEFAULT_WIDTH) / 2
      - COMPACT_SPEED_READOUT_RIGHT_INSET * scale,
  );
  try {
    await OBR.popover.open({
      id: COMPACT_SPEED_READOUT_POPOVER_ID,
      url: compactPartUrl("speed", scale),
      width: Math.round(COMPACT_SPEED_READOUT_WIDTH * scale),
      height: Math.round(COMPACT_ROUND_TAB_HEIGHT * scale),
      anchorReference: "POSITION",
      anchorPosition: { left: right, top: Math.max(0, top) },
      anchorOrigin: { horizontal: "RIGHT", vertical: "BOTTOM" },
      transformOrigin: { horizontal: "RIGHT", vertical: "BOTTOM" },
      disableClickAway: true,
      marginThreshold: 0,
      hidePaper: true,
    });
  } catch (error) {
    console.warn("[tracker-layout] tracker velocità micro non aperto:", error?.message || error);
  }
}

export async function syncCompactTrackerCompanionParts(width, height, scale = 1) {
  const anchor = await getCompactTrackerPopoverAnchor();
  await Promise.all([
    closeCompactRoundTabPopover(),
    openCompactSpeedReadoutPopover(anchor, width, height, scale),
  ]);
}

// refresh: the tracker and its parts close, then the tracker opens again as a new page. reposition: the same without
// closing an open tracker: opened again with its own id and URL, OBR moves and resizes the same page (room check D6),
// so it never shows empty; its parts close and open again as with refresh. A closed tracker just opens.
export async function openTrackerPopover({ refresh = false, reposition = false, compactSize = null } = {}) {
  const inPlace = reposition && !refresh && isTrackerPopoverOpen();
  if (isTrackerPopoverOpen() && !refresh && !inPlace) return;
  if (refresh || inPlace) {
    await Promise.all([
      inPlace ? null : OBR.popover.close(TRACKER_POPOVER_ID).catch(() => {}),
      OBR.popover.close(COMPACT_ROUND_TAB_POPOVER_ID).catch(() => {}),
      OBR.popover.close(COMPACT_SPEED_READOUT_POPOVER_ID).catch(() => {}),
      OBR.popover.close(COMPACT_EFFECTS_POPOVER_ID).catch(() => {}),
      OBR.popover.close(COMPACT_ADMIN_MENU_POPOVER_ID).catch(() => {}),
    ]);
  }
  const layout = getTrackerLayout();
  const compact = layout === TRACKER_LAYOUT_COMPACT;
  let viewportHeight = 900;
  let viewportWidth = 1200;
  // The tracker follows this screen's scale: the room one for players, the local one for the GM (1 by default).
  const [nextHeight, nextWidth, viewScale] = await Promise.all([
    Promise.resolve().then(() => OBR.viewport.getHeight()).catch(() => viewportHeight),
    Promise.resolve().then(() => OBR.viewport.getWidth()).catch(() => viewportWidth),
    getTrackerViewScale(),
  ]);
  viewportHeight = Number(nextHeight) || viewportHeight;
  viewportWidth = Number(nextWidth) || viewportWidth;
  const compactScale = compact ? compactTrackerScale(viewScale, { viewportHeight }) : 1;
  const preferredCompactWidth = Number(compactSize?.width)
    || getCompactTrackerManualWidth()
    || Math.round(COMPACT_DEFAULT_WIDTH * compactScale);
  // The extended tracker docks to its stored side (left at 22 px by default, as before). On the players' table
  // screen it follows the scale (wider as far as the screen allows from the docked edge).
  const classic = compact ? null : trackerPlacementFrame(getClassicTrackerPlacement(), {
    width: getClassicTrackerScaledFrame(viewScale, { viewportWidth, viewportHeight }).width,
    viewportWidth,
    viewportHeight,
  });
  const width = compact
    ? compactTrackerViewportWidth(
      Math.min(preferredCompactWidth, Math.round(COMPACT_MAX_WIDTH * compactScale)),
      viewportWidth,
      compactScale,
    )
    : classic.width;
  const height = compact
    ? compactTrackerScaledHeight(viewScale, { viewportHeight, currentHeight: compactSize?.height })
    : classic.height;
  const storedCompactAnchor = compactAnchorPosition(viewportWidth, viewportHeight);
  // A taller (scaled) bar still fits under the top edge, with its round tab above it.
  const compactAnchor = compactScale > 1
    ? {
      ...storedCompactAnchor,
      top: Math.max(
        storedCompactAnchor.top,
        Math.min(viewportHeight - COMPACT_EDGE_MARGIN, height + Math.round(COMPACT_ROUND_TAB_HEIGHT * compactScale) + 12),
      ),
    }
    : storedCompactAnchor;
  await openTrackedPopover({
    id: TRACKER_POPOVER_ID,
    url: "/?surface=tracker",
    width,
    height,
    anchorReference: "POSITION",
    anchorPosition: compact ? compactAnchor : classic.anchorPosition,
    anchorOrigin: compact
      ? { horizontal: "CENTER", vertical: "BOTTOM" }
      : { ...classic.origin },
    transformOrigin: compact
      ? { horizontal: "CENTER", vertical: "BOTTOM" }
      : { ...classic.origin },
    disableClickAway: true,
    marginThreshold: 12,
    hidePaper: true,
    // GG-18 of the VTT: the host keeps a size per view; nothing on Owlbear.
    ...windowView(compact ? TRACKER_LAYOUT_COMPACT : TRACKER_LAYOUT_CLASSIC),
    // GG-19 of the VTT: a window of any size, its page as large; nothing on Owlbear.
    ...windowFit(compact ? TRACKER_LAYOUT_COMPACT : TRACKER_LAYOUT_CLASSIC, height),
  });
  if (compact) {
    const [actualHeight, actualWidth] = await Promise.all([
      OBR.popover.getHeight(TRACKER_POPOVER_ID).catch(() => height),
      OBR.popover.getWidth(TRACKER_POPOVER_ID).catch(() => width),
    ]);
    await Promise.all([
      closeCompactRoundTabPopover(),
      openCompactSpeedReadoutPopover(
        compactAnchor,
        Number(actualWidth) || width,
        Number(actualHeight) || height,
        compactScale,
      ),
    ]);
  } else {
    await Promise.all([
      OBR.popover.close(COMPACT_ROUND_TAB_POPOVER_ID).catch(() => {}),
      OBR.popover.close(COMPACT_SPEED_READOUT_POPOVER_ID).catch(() => {}),
    ]);
  }
  localStorage.setItem(TRACKER_OPEN_KEY, "1");
}

export async function closeTrackerPopover() {
  try {
    await Promise.all([
      OBR.popover.close(TRACKER_POPOVER_ID).catch(() => {}),
      OBR.popover.close(COMPACT_ROUND_TAB_POPOVER_ID).catch(() => {}),
      OBR.popover.close(COMPACT_SPEED_READOUT_POPOVER_ID).catch(() => {}),
      OBR.popover.close(COMPACT_EFFECTS_POPOVER_ID).catch(() => {}),
      OBR.popover.close(COMPACT_ADMIN_MENU_POPOVER_ID).catch(() => {}),
    ]);
  } finally {
    localStorage.setItem(TRACKER_OPEN_KEY, "0");
  }
}

export async function setTrackerPopoverOpen(open, options) {
  if (open) await openTrackerPopover(options);
  else await closeTrackerPopover();
}

export async function getCompactTrackerPopoverAnchor() {
  const { viewportWidth, viewportHeight } = await viewportSize();
  return compactAnchorPosition(viewportWidth, viewportHeight);
}
