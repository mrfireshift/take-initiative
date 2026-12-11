import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import {
  isTrackerPopoverOpen,
  markTrackerPopoverClosed,
  TRACKER_POPOVER_ID,
  setTrackerPopoverOpen,
} from "./trackerPopover.js";
import {
  METADATA_OWNERSHIP,
  writeRoomMetadataKey,
} from "./metadataKeyScoped.js";
import { createSceneLifecycleAdapter } from "./sceneLifecycle.js";
import { createActionLauncherReadinessCoordinator } from "./actionLauncherReadinessCore.js";
import { hostWindowOpen } from "./hostWindowOpen.js";
import { trackerDismissalFor, writeTrackerDismissal } from "./trackerDismissalCore.js";

const UI_KEY = `${ID}/ui`;
let handling = false;
const sceneLifecycle = createSceneLifecycleAdapter({ obr: OBR });
const actionReadiness = createActionLauncherReadinessCoordinator({
  isReady: () => sceneLifecycle.isReady(),
  runToggle: () => toggleTracker(),
});
let unsubscribeActionOpenChange = null;
const TRACKER_POPOVER_PROBE_TIMEOUT_MS = 750;
// A probe OBR did not answer in time: it says nothing about the tracker, unlike an error or a zero height.
const TRACKER_POPOVER_PROBE_TIMED_OUT = Symbol("tracker-popover-probe-timed-out");

function readTrackerPopoverHeightWithTimeout() {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      resolve(value);
    };
    const timeoutId = setTimeout(() => finish(TRACKER_POPOVER_PROBE_TIMED_OUT), TRACKER_POPOVER_PROBE_TIMEOUT_MS);
    Promise.resolve()
      .then(() => OBR.popover.getHeight(TRACKER_POPOVER_ID))
      .then(finish, () => finish(null));
  });
}

async function isTrackerPopoverActuallyOpen() {
  // L4-3 of the VTT: the host knows; the stored flag follows it.
  const known = hostWindowOpen(TRACKER_POPOVER_ID);
  if (known !== null) {
    if (!known) markTrackerPopoverClosed();
    return known;
  }
  if (!isTrackerPopoverOpen()) return false;
  if (typeof OBR.popover?.getHeight !== "function") return true;
  const height = await readTrackerPopoverHeightWithTimeout();
  // A slow OBR keeps the stored state (open), so the click closes the tracker instead of reopening it.
  if (height === TRACKER_POPOVER_PROBE_TIMED_OUT) return true;
  const open = Number.isFinite(Number(height)) && Number(height) > 0;
  if (!open) markTrackerPopoverClosed();
  return open;
}

async function toggleTracker() {
  const operation = sceneLifecycle.capture({ operationId: `action-launcher:${Date.now().toString(36)}` });
  if (!sceneLifecycle.isCurrent(operation) || handling) return false;
  handling = true;
  try {
    const trackerOpen = await isTrackerPopoverActuallyOpen();
    if (!sceneLifecycle.isCurrent(operation)) return false;
    const nextOpen = !trackerOpen;
    await setTrackerPopoverOpen(nextOpen);
    if (!sceneLifecycle.isCurrent(operation)) return false;
    if (await OBR.player.getRole() === "GM") {
      if (!sceneLifecycle.isCurrent(operation)) return false;
      // Merged: the shared record also carries the GM's tracker view (sync-open.js).
      const previous = (await OBR.room.getMetadata().catch(() => ({})))?.[UI_KEY];
      if (!sceneLifecycle.isCurrent(operation)) return false;
      await writeRoomMetadataKey(
        OBR.room,
        METADATA_OWNERSHIP.SHARED_UI,
        { ...(previous && typeof previous === "object" ? previous : {}), open: nextOpen, at: Date.now() },
        { runtime: "action-launcher" },
      );
    } else {
      // A player closing the tracker: in the Online profile sync-open keeps it closed until the GM opens it again or a
      // combat starts (trackerDismissalCore.js). Opening it by hand forgets the closing.
      const shared = nextOpen ? null : (await OBR.room.getMetadata().catch(() => ({})))?.[UI_KEY];
      writeTrackerDismissal(nextOpen ? null : trackerDismissalFor(shared));
    }
    return true;
  } finally {
    try { await OBR.action.close(); } catch {}
    handling = false;
  }
}

OBR.onReady(async () => {
  const onSceneState = (state) => {
    void actionReadiness.onSceneState(state).catch((error) => {
      console.warn("[action-launcher] readiness:", error?.message || error);
    });
  };
  const unsubscribeSceneLifecycle = sceneLifecycle.subscribe(onSceneState);
  unsubscribeActionOpenChange = OBR.action.onOpenChange((open) => {
    void actionReadiness.onActionOpenChange(open).catch((error) => {
      console.warn("[action-launcher] toggle:", error?.message || error);
    });
  });
  await sceneLifecycle.mount();
  await actionReadiness.setInitialOpen(await OBR.action.isOpen());
  window.addEventListener("pagehide", unsubscribeSceneLifecycle, { once: true });
});

window.addEventListener("pagehide", () => {
  if (typeof unsubscribeActionOpenChange === "function") unsubscribeActionOpenChange();
  unsubscribeActionOpenChange = null;
  actionReadiness.dispose();
  sceneLifecycle.dispose();
});
