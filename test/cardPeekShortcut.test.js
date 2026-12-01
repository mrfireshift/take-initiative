// Alt+X from any popover of the plugin (docs/STUDIO_INFO_SULLE_CARD.md, 02/12): with the focus in the attack console, a
// stat block popout or a panel, neither Owlbear nor the tracker hears the keys; each page passes them to the tracker.
import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

mock.module("@owlbear-rodeo/sdk", { exports: { default: { onReady() {}, broadcast: { sendMessage: async () => {} } } } });
const { isCardPeekShortcut } = await import("../src/cardPeekShortcutCore.js");
const { installCardPeekShortcut } = await import("../src/cardPeekShortcut.js");

test("Alt+X: il tasto, una volta per pressione, con qualsiasi tastiera", () => {
  assert.equal(isCardPeekShortcut({ altKey: true, code: "KeyX" }), true);
  assert.equal(isCardPeekShortcut({ altKey: true, code: "KeyX", repeat: true }), false, "once per press");
  assert.equal(isCardPeekShortcut({ altKey: true, ctrlKey: true, code: "KeyX" }), false);
  assert.equal(isCardPeekShortcut({ altKey: false, code: "KeyX" }), false);
  assert.equal(isCardPeekShortcut({ altKey: true, code: "KeyV" }), false);
});

test("Alt+X: un riquadro del plugin lo passa al tracker sul canale locale", async () => {
  const listeners = {};
  const target = { addEventListener: (type, listener) => { listeners[type] = listener; } };
  const sent = [];
  const obr = { broadcast: { sendMessage: async (channel, data, options) => { sent.push([channel, data, options]); } } };
  assert.equal(installCardPeekShortcut({ target, obr }), true);
  assert.equal(installCardPeekShortcut({ target, obr }), false, "once per page");
  let prevented = false;
  listeners.keydown({ altKey: true, code: "KeyX", preventDefault: () => { prevented = true; } });
  listeners.keydown({ altKey: true, code: "KeyC", preventDefault: () => {} });
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(prevented, true);
  assert.deepEqual(sent, [["com.thebigpicture.initiative/card-peek", { type: "toggle" }, { destination: "LOCAL" }]]);
});

test("Alt+X: ogni pagina del plugin carica il modulo, tranne il tracker (che sente i tasti da sé), lo sfondo e i rimandi", () => {
  const root = new URL("../", import.meta.url);
  const pages = readdirSync(root).filter((name) => name.endsWith(".html"));
  const skipped = ["index.html", "background.html", "ctx-spells.html", "spells-modal.html"];
  const missing = pages.filter((name) => !skipped.includes(name) && !readFileSync(new URL(name, root), "utf8").includes("/src/cardPeekShortcut.js"));
  assert.deepEqual(missing, []);
  assert.equal(readFileSync(new URL("index.html", root), "utf8").includes("cardPeekShortcut.js"), false);
  assert.match(readFileSync(new URL("../src/initiativeList.js", import.meta.url), "utf8"), /isCardPeekShortcut\(event\)/);
});
