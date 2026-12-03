// UI-16 of take-initiative-vtt (contract 1.6): the background offers the VTT's host the rule of what the GM may copy
// (vttCopyRuleCore.js). On Owlbear nobody takes it: Owlbear copies everything, as before.
import OBR from "@owlbear-rodeo/sdk";
import { offerCopyRule } from "#platform";
import { vttCopyVerdict } from "./vttCopyRuleCore.js";

let mounted = false;

export async function mountVttCopyRule() {
  if (mounted) return true;
  const role = await OBR.player.getRole().catch(() => "");
  if (role !== "GM") return false;
  if (!offerCopyRule(vttCopyVerdict)) return false;
  mounted = true;
  // The page going away takes its rule with it: the host goes back to its own.
  globalThis.addEventListener?.("pagehide", () => { offerCopyRule(null); mounted = false; });
  return true;
}
