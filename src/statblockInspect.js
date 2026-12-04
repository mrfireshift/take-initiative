// SB-1 of the VTT (docs/STUDIO_STATBLOCK_CLIC_CENTRALE.md, contract 1.12): the background offers the VTT's host its
// answer to a middle click on a token (statblockInspectCore.js): a monster's stat block popout. The GM's only (SB-D2 (a));
// on Owlbear nobody takes the answer and nothing mounts: the stat block opens from the token's menu.
import OBR from "@owlbear-rodeo/sdk";
import { offerItemInspect } from "#platform";
import { openStatblockPopout } from "./statblockPopout.js";
import { statblockInspectAnswer } from "./statblockInspectCore.js";

let mounted = false;

export async function mountStatblockInspect() {
  if (mounted) return true;
  const role = await OBR.player.getRole().catch(() => "");
  if (role !== "GM") return false;
  const answer = statblockInspectAnswer({
    getItem: async (id) => (await OBR.scene.items.getItems([id]).catch(() => []))?.[0] ?? null,
    open: (id) => openStatblockPopout(id),
  });
  const offer = (target) => answer(target).catch((error) => {
    console.warn("[statblock-popout] clic centrale:", error?.message || error);
    return false;
  });
  if (!offerItemInspect(offer)) return false;
  mounted = true;
  // The page going away takes its answer with it.
  globalThis.addEventListener?.("pagehide", () => { offerItemInspect(null); mounted = false; });
  return true;
}
