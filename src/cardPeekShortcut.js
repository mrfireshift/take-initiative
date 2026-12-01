// Alt+X, the switch of the key values on the tracker's cards (docs/STUDIO_INFO_SULLE_CARD.md), from wherever the keyboard
// is. Owlbear hears it with the focus on the map (a stateless tool of background.js, as Alt+Z for Undo); the tracker with
// its own focus (initiativeList.js). With the focus in another popover of the plugin (the attack console, a stat block
// popout, a panel: 02/12, «Alt+X non è affidabile se ho aperto un popup») neither hears it: each of those pages loads
// this module, which passes the keys to the tracker on the local channel. Light on purpose.
import OBR from "@owlbear-rodeo/sdk";
import { CARD_PEEK_CHANNEL, isCardPeekShortcut } from "./cardPeekShortcutCore.js";

export function installCardPeekShortcut({ target = globalThis.window, obr = OBR } = {}) {
  if (!target || target.__cardPeekShortcut) return false;
  target.__cardPeekShortcut = true;
  target.addEventListener("keydown", (event) => {
    if (!isCardPeekShortcut(event)) return;
    event.preventDefault();
    // Only the GM's tracker listens (initiativeList.js): on a player's screen the message goes nowhere.
    void Promise.resolve()
      .then(() => obr.broadcast.sendMessage(CARD_PEEK_CHANNEL, { type: "toggle" }, { destination: "LOCAL" }))
      .catch(() => {});
  });
  return true;
}

// Loaded by a page's <script> tag (the build bundles it with the page): it listens at once. The tracker (index.html)
// handles the keys itself and does not load it.
if (typeof window !== "undefined" && typeof window.addEventListener === "function") installCardPeekShortcut();
