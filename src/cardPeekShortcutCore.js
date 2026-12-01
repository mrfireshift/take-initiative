// Alt+X, the switch of the key values on the tracker's cards (docs/STUDIO_INFO_SULLE_CARD.md). Pure: the tool, the
// shortcut, the local channel the tracker listens on, and the test of a key press.
import { ID } from "./constants.js";

export const CARD_PEEK_TOOL_ID = `${ID}/card-peek-toggle`;
export const CARD_PEEK_TOOL_SHORTCUT = "Alt+X";
export const CARD_PEEK_CHANNEL = `${ID}/card-peek`;

// Alt+X (Option+X), whatever the layout prints for it, once per press.
export function isCardPeekShortcut(event) {
  return !!event && event.altKey === true && !event.ctrlKey && !event.metaKey && event.code === "KeyX" && event.repeat !== true;
}
