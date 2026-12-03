// Owlbear Rodeo's implementation of Take Initiative's platform layer ("#platform", package.json "imports"; lotto L0 of
// the VTT's docs/STUDIO_VTT.md). Owlbear is the host the plugin was written for: none of the extra capabilities exists
// here, and the plugin keeps its own compensations. The "vtt" condition picks src/platform/vtt/index.js instead; the
// two must keep the same exports (mirror rule in AGENTS.md, checked by test/platformContract.test.js).
import { normalizeCapabilities } from "../capabilityNames.js";

export const platformName = "obr";

const CAPABILITIES = normalizeCapabilities({});

export function capabilities() {
  return CAPABILITIES;
}

export function hasCapability(name) {
  return CAPABILITIES[name] === true;
}

// Lot F3-6 of the VTT: where the pictures of the items came from, for the data Take Initiative keys by a picture's
// address. On Owlbear the addresses are the ones the data were written with: nothing to move.
export async function imageSources() {
  return null;
}

// F3-D9 of the VTT: the animations kept by the host ahead of play. On Owlbear the browser reads them from JB2A's
// server as they are needed: nothing to keep.
export async function cacheAnimations() {
  return null;
}

// F3-D10 of the VTT: Take Initiative's latest action offered to the host's Ctrl+Z. On Owlbear Ctrl+Z never reaches the
// plugin, and its undo is Alt+Z: nobody takes the offer.
export function offerUndo() {
  return false;
}

// UI-6 of the VTT: a window dragged live by its page. Owlbear moves a popover only when the plugin opens it again: the
// pages keep their HTML5 drag, and the popover moves at the end of it.
export function canDragWindow() {
  return false;
}

export function dragWindow() {
  return false;
}
