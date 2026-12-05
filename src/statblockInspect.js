// SB-1 and SB-4 of the VTT (docs/STUDIO_STATBLOCK_CLIC_CENTRALE.md, contracts 1.12 and 1.13): the background offers the
// VTT's host its answer to the middle button on a token (statblockInspectCore.js). With a 1.13 host the phases of the
// button: the preview beside the token while it is held, or the popout beside the token at the click, as the local option
// «Statblock con la rotella» says; with a 1.12 host the click opens the popout. The GM's only (SB-D2 (a)); on Owlbear
// nobody takes the answer and nothing mounts: the stat block opens from the token's menu.
import OBR from "@owlbear-rodeo/sdk";
import { offerItemInspect, offerItemPeek } from "#platform";
import { createLocalOptionsStore } from "./options/localOptionsStore.js";
import { closeStatblockPeek, openStatblockPeek, openStatblockPopout } from "./statblockPopout.js";
import { statblockInspectAnswer, statblockPeekAnswer } from "./statblockInspectCore.js";

let mounted = false;

export async function mountStatblockInspect() {
  if (mounted) return true;
  const role = await OBR.player.getRole().catch(() => "");
  if (role !== "GM") return false;
  const getItem = async (id) => (await OBR.scene.items.getItems([id]).catch(() => []))?.[0] ?? null;
  const warn = (error) => {
    console.warn("[statblock-popout] rotella:", error?.message || error);
    return false;
  };
  const options = createLocalOptionsStore();
  const peekAnswer = statblockPeekAnswer({
    getItem,
    // Read at every press: a change in the options panel holds from the next one.
    mode: () => options.readPersisted()?.vtt?.statblockWheel,
    openPeek: (id, box) => openStatblockPeek(id, box),
    closePeek: () => closeStatblockPeek(),
    openPopout: (id, box) => openStatblockPopout(id, { beside: box }),
  });
  const peek = (target) => peekAnswer(target).catch(warn);
  const inspectAnswer = statblockInspectAnswer({ getItem, open: (id) => openStatblockPopout(id) });
  const inspect = (target) => inspectAnswer(target).catch(warn);
  const offered = offerItemPeek(peek) ? offerItemPeek : offerItemInspect(inspect) ? offerItemInspect : null;
  if (!offered) return false;
  mounted = true;
  // The page going away takes its answer with it.
  globalThis.addEventListener?.("pagehide", () => { offered(null); mounted = false; });
  return true;
}
