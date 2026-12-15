// DG-2 of the VTT (its docs/STUDIO_DATI_DI_GIOCO.md): the centre «Dati», a page of Take Initiative for the GM, where the
// data that come from outside are kept: sources, manuals, bestiaries, characters, transfer. Opened by its tool, by the
// Options' «Dati» row and by the Enciclopedia's «Manuali», each on its section. The same in the two versions.
import OBR from "@owlbear-rodeo/sdk";
import { windowFit } from "#platform";
import { ID } from "./constants.js";
import { openTrackedPopover } from "./popoverDragHost.js";
import { getReferenceAnchor } from "./referencePopover.js";

export const DATA_CENTER_ID = `${ID}/data-center`;
export const DATA_CENTER_SECTIONS = Object.freeze(["fonti", "manuali", "bestiari", "mostri", "personaggi", "trasferimento"]);
const TRACKER_POPOVER_TOGGLE_CHANNEL = `${ID}/tracker-popover-toggle`;
const WIDTH = 600;

export function dataCenterUrl(section = "") {
  return DATA_CENTER_SECTIONS.includes(section) ? `/data-center.html?sezione=${section}` : "/data-center.html";
}

export async function openDataCenter({ section = "", anchorPosition = null } = {}) {
  const viewportHeight = await OBR.viewport.getHeight().catch(() => 900);
  await openTrackedPopover({
    id: DATA_CENTER_ID,
    url: dataCenterUrl(section),
    width: WIDTH,
    ...windowFit("data"),
    height: Math.max(360, Math.min(760, Math.floor(Number(viewportHeight) - 92))),
    anchorReference: "POSITION",
    anchorPosition: anchorPosition || await getReferenceAnchor(),
    anchorOrigin: { horizontal: "LEFT", vertical: "TOP" },
    transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
    disableClickAway: true,
    marginThreshold: 12,
    hidePaper: true,
  });
  void OBR.broadcast.sendMessage(TRACKER_POPOVER_TOGGLE_CHANNEL, { type: "opened", id: DATA_CENTER_ID }, { destination: "LOCAL" }).catch(() => {});
}

export async function closeDataCenter() {
  void OBR.broadcast.sendMessage(TRACKER_POPOVER_TOGGLE_CHANNEL, { type: "closed", id: DATA_CENTER_ID }, { destination: "LOCAL" }).catch(() => {});
  await OBR.popover.close(DATA_CENTER_ID).catch(() => {});
}
