import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { openTrackedPopover } from "./popoverDragHost.js";
import { TRACKER_LAYOUT_COMPACT, getTrackerLayout, getTrackerSidePanelAnchor } from "./trackerPopover.js";

export const REFERENCE_POPUP_ID = `${ID}/reference-modal`;
const TRACKER_POPOVER_TOGGLE_CHANNEL = `${ID}/tracker-popover-toggle`;

export async function getReferenceAnchor() {
  let trackerWidth = 340;
  try { trackerWidth = Math.max(240, Number(await OBR.action.getWidth()) || trackerWidth); } catch {}
  const viewportWidth = Math.max(
    Number(window.innerWidth) || 0,
    Number(document.documentElement?.getBoundingClientRect?.().width) || 0,
    Number(document.body?.getBoundingClientRect?.().width) || 0,
  );
  // The extended tracker may dock right: the reference opens on its free side.
  if (getTrackerLayout() !== TRACKER_LAYOUT_COMPACT) {
    return getTrackerSidePanelAnchor({ trackerWidth: Math.max(trackerWidth, viewportWidth) });
  }
  return {
    left: Math.ceil(Math.max(trackerWidth, viewportWidth)) + 14,
    top: 52,
  };
}

export async function openReferencePopover({
  tab = "conditions",
  entry = "",
  closeId = "",
  anchorPosition = null,
} = {}) {
  if (closeId && closeId !== REFERENCE_POPUP_ID) {
    await OBR.popover.close(closeId).catch(() => {});
  }
  try { await OBR.modal.close(REFERENCE_POPUP_ID); } catch {}
  try { await OBR.popover.close(REFERENCE_POPUP_ID); } catch {}

  const params = new URLSearchParams();
  if (tab === "spells" || tab === "rules") params.set("tab", tab);
  if (entry) params.set("entry", entry);
  const query = params.toString();

  await openTrackedPopover({
    id: REFERENCE_POPUP_ID,
    url: `/reference-modal.html${query ? `?${query}` : ""}`,
    width: 680,
    height: 650,
    anchorReference: "POSITION",
    anchorPosition: anchorPosition || await getReferenceAnchor(),
    anchorOrigin: { horizontal: "LEFT", vertical: "TOP" },
    transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
    disableClickAway: true,
    marginThreshold: 12,
    hidePaper: true,
  });
  void OBR.broadcast.sendMessage(TRACKER_POPOVER_TOGGLE_CHANNEL, {
    type: "opened",
    id: REFERENCE_POPUP_ID,
  }, { destination: "LOCAL" }).catch(() => {});
}
