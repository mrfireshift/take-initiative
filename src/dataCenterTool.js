// DG-2 of the VTT (its docs/STUDIO_DATI_DI_GIOCO.md, DG-D1 (a)): the GM's tool «Dati», which opens and closes the centre
// (dataCenterPopover.js) as the Enciclopedia's tool does its page. Always there for the GM, in the two versions: it
// never becomes the active tool.
import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { DATA_CENTER_ID, closeDataCenter, openDataCenter } from "./dataCenterPopover.js";

export const DATA_CENTER_TOOL_ID = `${ID}/data-center-tool`;
const TRACKER_POPOVER_TOGGLE_CHANNEL = `${ID}/tracker-popover-toggle`;
let open = false;
let toggling = false;
let unsubscribe = null;

async function toggleDataCenter() {
  if (toggling) return;
  toggling = true;
  try {
    if (open) await closeDataCenter();
    else await openDataCenter();
    open = !open;
  } catch (error) {
    console.warn("[data-center] tool:", error?.message || error);
  } finally {
    toggling = false;
  }
}

// DG-D1 revised on 11/12 (the VTT's docs/STUDIO_DATI_DI_GIOCO.md): the centre opens from the Options, not from the
// tools' column. The tool of an older version is taken away; mountDataCenterTool stays for a later choice.
export async function removeDataCenterTool() {
  unsubscribe?.();
  unsubscribe = null;
  try { await OBR.tool.remove(DATA_CENTER_TOOL_ID); } catch {}
}

export async function mountDataCenterTool() {
  const role = await OBR.player.getRole().catch(() => "");
  if (role !== "GM") return false;
  unsubscribe?.();
  unsubscribe = OBR.broadcast.onMessage(TRACKER_POPOVER_TOGGLE_CHANNEL, (event) => {
    if (event?.data?.id !== DATA_CENTER_ID) return;
    if (event.data.type === "opened") open = true;
    if (event.data.type === "closed") open = false;
  });
  try { await OBR.tool.remove(DATA_CENTER_TOOL_ID); } catch {}
  await OBR.tool.create({
    id: DATA_CENTER_TOOL_ID,
    icons: [{ icon: "/data-center.svg", label: "Dati (Take Initiative)", filter: { roles: ["GM"] } }],
    onClick: () => {
      void toggleDataCenter();
      return false;
    },
  });
  return true;
}
