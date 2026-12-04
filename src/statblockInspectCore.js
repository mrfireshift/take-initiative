// SB-1 of the VTT (docs/STUDIO_STATBLOCK_CLIC_CENTRALE.md, SB-D1/SB-D3/SB-D4 (a)): the answer to a middle click on a
// token of the GM's map. A monster with a stat block opens its popout, or brings it to the front unfolded if it is open
// (openStatblockPopout); any other token (a PC, a token without a card) does nothing. The scene and the popout are handed
// in: pure but for them.
import { pcAttackHasStatblock } from "./pcAttackStatblockCore.js";

// ({ id }) => Promise<boolean>: true when a popout was opened.
export function statblockInspectAnswer({ getItem, open }) {
  return async (target) => {
    const id = String(target?.id || "").trim();
    if (!id) return false;
    const item = await getItem(id);
    if (!item || !pcAttackHasStatblock(item)) return false;
    return (await open(id)) === true;
  };
}
