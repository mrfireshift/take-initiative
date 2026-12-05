// SB-1 of the VTT (docs/STUDIO_STATBLOCK_CLIC_CENTRALE.md, SB-D1/SB-D3/SB-D4 (a)): the answer to a middle click on a
// token of the GM's map. A monster with a stat block opens its popout, or brings it to the front unfolded if it is open
// (openStatblockPopout); any other token (a PC, a token without a card) does nothing. The scene and the popout are handed
// in: pure but for them.
import { pcAttackHasStatblock } from "./pcAttackStatblockCore.js";
import { statblockWheelStep } from "./statblockPopoutCore.js";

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

// SB-4 of the VTT (contract 1.13, SB-D6–SB-D10): the answer to the phases of the middle button on a token ({ id, phase,
// box }). The mode is read at the press ("hold" or "click", the local option «Statblock con la rotella») and holds for
// the whole gesture. "hold": the press opens the preview beside the token, the release or the cancel closes it; "click":
// the release opens the popout beside the token. The phases run one after the other: a quick release closes the preview
// after it opened. Only monsters with a stat block (SB-D3).
export function statblockPeekAnswer({ getItem, mode, openPeek, closePeek, openPopout }) {
  let queue = Promise.resolve();
  let pressMode = null;
  let peeking = false;
  const run = async (peek) => {
    const id = String(peek?.id || "").trim();
    const phase = peek?.phase;
    if (phase === "press") pressMode = mode() === "click" ? "click" : "hold";
    const step = statblockWheelStep(pressMode ?? mode(), phase);
    if (phase !== "press") pressMode = null;
    if (step === "close-peek") {
      if (!peeking) return false;
      peeking = false;
      await closePeek();
      return true;
    }
    if (!step || !id) return false;
    const item = await getItem(id);
    if (!item || !pcAttackHasStatblock(item)) return false;
    if (step === "open-peek") {
      peeking = true;
      await openPeek(id, peek.box);
      return true;
    }
    return (await openPopout(id, peek.box)) === true;
  };
  return (peek) => {
    const result = queue.then(() => run(peek));
    queue = result.catch(() => {});
    return result;
  };
}
