// ME-3 of take-initiative-vtt (contract 1.18): the background of the GM's window offers the VTT's host its answer to a
// transfer between floors (floorTransferCore.js). Before answering yes it announces the move in the plane as a
// relocation, so the speed check and the History do not take it for a walk. On Owlbear nobody takes it: no floors.
import OBR from "@owlbear-rodeo/sdk";
import { provide } from "#platform";
import { suppressMovementHistory } from "./history.js";
import { answerFloorTransfer } from "./floorTransferCore.js";

let mounted = false;

export async function mountFloorTransfer() {
  if (mounted) return true;
  const role = await OBR.player.getRole().catch(() => "");
  if (role !== "GM") return false;
  if (!provide("transfer", (query) => answerFloorTransfer(query, suppressMovementHistory))) return false;
  mounted = true;
  // The page going away takes its answer with it: the host waits for the next one, then asks the GM.
  globalThis.addEventListener?.("pagehide", () => { provide("transfer", null); mounted = false; });
  return true;
}
