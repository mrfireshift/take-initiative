// UR-12 of the VTT (its docs/STUDIO_REVISIONE_UI.md, UR-D5 (a)): one «Opzioni», the VTT's. The background page of the
// GM offers the host «Take Initiative» (its options window) and «Dati» (the centre of the data), and the GM's tracker
// size among the settings of this window. Nothing on Owlbear (the platform answers false).
import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { hasCapability, hasHostOptions, offerHostOptions, offerHostSettings } from "#platform";
import { openTrackedPopover } from "./popoverDragHost.js";
import { getReferenceAnchor } from "./referencePopover.js";
import { runtimeOptionsService, broadcastRuntimeOptionsInvalidation } from "./options/optionsRuntime.js";
import { selectGmTrackerScale } from "./options/optionsSelectors.js";
import { HOST_OPTION_ENTRIES, trackerScaleSetting, withGmTrackerScale } from "./hostOptionsCore.js";

const OPTIONS_POPUP_ID = `${ID}/options-modal`;
const TRACKER_POPOVER_TOGGLE_CHANNEL = `${ID}/tracker-popover-toggle`;
const OPTIONS_WIDTH = 720;

// Take Initiative's options window, from outside the tracker (the tracker's ⚙ opens the VTT's panel instead).
export async function openOptionsWindow() {
  const viewportHeight = await OBR.viewport.getHeight().catch(() => 900);
  await openTrackedPopover({
    id: OPTIONS_POPUP_ID,
    url: "/options-modal.html",
    width: OPTIONS_WIDTH,
    ...(hasCapability("fitWindows") ? { fit: { width: 460, height: 360 } } : {}),
    height: Math.max(360, Math.min(800, Math.floor(Number(viewportHeight) - 92))),
    anchorReference: "POSITION",
    anchorPosition: await getReferenceAnchor(),
    anchorOrigin: { horizontal: "LEFT", vertical: "TOP" },
    transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
    disableClickAway: true,
    marginThreshold: 12,
    hidePaper: true,
  });
  void OBR.broadcast.sendMessage(TRACKER_POPOVER_TOGGLE_CHANNEL, { type: "opened", id: OPTIONS_POPUP_ID }, { destination: "LOCAL" }).catch(() => {});
}

const OPENERS = Object.freeze({
  "take-initiative": () => openOptionsWindow(),
  dati: () => import("./dataCenterPopover.js").then(({ openDataCenter }) => openDataCenter({ section: "fonti" })),
});

async function setGmTrackerScale(value) {
  await runtimeOptionsService.updateLocal((local) => withGmTrackerScale(local, value));
  await broadcastRuntimeOptionsInvalidation("host-options-tracker-scale", { scope: "local" }).catch(() => {});
}

// Mounted once by the GM's background page, after the options started; returns the unmount.
export function mountHostOptions() {
  if (!hasHostOptions()) return () => {};
  offerHostOptions(HOST_OPTION_ENTRIES.map((entry) => ({
    ...entry,
    open: () => {
      void Promise.resolve(OPENERS[entry.id]?.()).catch((error) => console.warn(`[host-options] ${entry.label}:`, error?.message || error));
    },
  })));
  const offerScale = (value) => offerHostSettings([{
    ...trackerScaleSetting(value),
    set: (next) => {
      void setGmTrackerScale(next).catch((error) => console.warn("[host-options] Dimensione tracker:", error?.message || error));
    },
  }]);
  const unsubscribe = runtimeOptionsService.subscribe(selectGmTrackerScale, offerScale, { emitCurrent: true });
  return () => {
    unsubscribe?.();
    offerHostOptions(null);
    offerHostSettings(null);
  };
}
