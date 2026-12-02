// A monster's stat block in a popout of its own (docs/STUDIO_POPOUT_STATBLOCK.md): its id, its live header, the list of
// the popouts left open that a reload opens again, and the card menu's item.
import test from "node:test";
import assert from "node:assert/strict";
import {
  STATBLOCK_POPOUTS_MAX,
  readStatblockPopouts,
  statblockPopoutAnchor,
  statblockPopoutEffectNames,
  statblockPopoutHead,
  statblockPopoutId,
  statblockPopoutUrl,
  statblockPopoutsStorageKey,
  withStatblockPopout,
  withStatblockPopoutMinimized,
  withoutStatblockPopout,
  statblockPopoutRaiseWait,
  STATBLOCK_POPOUT_CHANNEL,
  STATBLOCK_POPOUT_TOP_KEY,
} from "../src/statblockPopoutCore.js";
import { buildInitiativeCardContextMenuPayload } from "../src/initiativeMenuActionsCore.js";
import { isAllowedInitiativeCardMenuAction } from "../src/menuPopoverProtocolCore.js";

const META_KEY = "com.thebigpicture.initiative/meta";
const SPELLS_KEY = "com.thebigpicture.initiative/spells";

test("Statblock a parte: un riquadro per mostro (D2), con il suo id e la sua pagina", () => {
  assert.equal(statblockPopoutId("goblin-a"), "com.thebigpicture.initiative/statblock-popout/goblin-a");
  assert.equal(statblockPopoutUrl("goblin a"), "/statblock-popout.html?item=goblin%20a");
  assert.deepEqual(statblockPopoutAnchor(0, 1400), { left: 948, top: 72 });
  assert.deepEqual(statblockPopoutAnchor(2, 1400), { left: 892, top: 128 }, "each new one a little lower and to the left");
  assert.equal(statblockPopoutAnchor(0, 300).left, 12, "never off the screen");
});

test("Statblock a parte: la testata viva (D3), con la CA che conta gli effetti e gli effetti per nome", () => {
  const item = { id: "a", name: "Anyanca", metadata: { [META_KEY]: { attitude: "enemy", hp: 28, hpMax: 105, tempHp: 5,
    initiativeCard: { armorClass: 15 },
    [SPELLS_KEY]: [{ name: "Scudo", instanceId: "s1", spellId: "shield" }],
    conditions: { instances: [
      { id: "1", condition: "+5 CA", active: true, parentEffectId: "s1", summaryParts: [{ id: "shield-armor-class", label: "+5 CA" }],
        mechanics: { armorClass: { bonus: 5 } } },
      { id: "2", condition: "Prono", active: true },
      { id: "3", condition: "Accecato", active: false },
    ] } } } };
  assert.deepEqual(statblockPopoutHead(item), {
    name: "Anyanca", hp: "PF 28/105 (+5 temp.)", armorClass: "CA 20", influence: "Influenzata da Scudo, +5",
    effects: ["Scudo", "Prono"], pill: "Anyanca · CA 20 · PF 28/105 (+5 temp.)",
  });
  assert.deepEqual(statblockPopoutEffectNames({}), []);
  assert.equal(statblockPopoutHead({ id: "x", metadata: {} }), null);
  assert.equal(statblockPopoutHead({ id: "g", name: "Goblin", metadata: { [META_KEY]: { initiativeCard: {} } } }).pill, "Goblin · CA — · PF —");
});

test("Statblock a parte: l'elenco dei riquadri aperti, riaperti dopo un ricaricamento ridotti o no come erano (D4)", () => {
  let list = withStatblockPopout([], "g1");
  list = withStatblockPopout(list, "g2", { minimized: true });
  assert.deepEqual(list, [{ itemId: "g1", minimized: false }, { itemId: "g2", minimized: true }]);
  assert.deepEqual(withStatblockPopout(list, "g1").map((entry) => entry.itemId), ["g2", "g1"], "opened again: last");
  assert.deepEqual(withStatblockPopoutMinimized(list, "g1", true), [{ itemId: "g1", minimized: true }, { itemId: "g2", minimized: true }]);
  assert.deepEqual(withoutStatblockPopout(list, "g2"), [{ itemId: "g1", minimized: false }]);
  assert.deepEqual(readStatblockPopouts("{rotto"), []);
  assert.deepEqual(readStatblockPopouts(JSON.stringify([{ itemId: "a" }, { itemId: "a" }, { nope: 1 }])), [{ itemId: "a", minimized: false }]);
  const many = Array.from({ length: STATBLOCK_POPOUTS_MAX + 3 }, (_, index) => ({ itemId: `m${index}` }));
  assert.equal(readStatblockPopouts(many).length, STATBLOCK_POPOUTS_MAX);
  assert.equal(statblockPopoutsStorageKey("room-1"), "com.thebigpicture.initiative/statblock-popouts/room-1");
});

test("Statblock a parte: non è più una voce del menu della card (01/12)", () => {
  const monster = { id: "g", name: "Goblin", attitude: "enemy", hasStatblock: true };
  assert.equal(buildInitiativeCardContextMenuPayload({ sourceEntry: monster, scopeIds: ["g"] }).showStatblockPopout, undefined);
  assert.equal(isAllowedInitiativeCardMenuAction("statblock-popout"), false);
});

test("Statblock a parte: le aperture (console e scheda, pulsanti con l'icona) e la riapertura sono collegate", async () => {
  const { readFileSync } = await import("node:fs");
  const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
  assert.match(read("src/pc-attack.js"), /statblock-popout\.svg[\s\S]*openStatblockPopout/);
  assert.match(read("src/initiative-card-modal.js"), /\$\("statblockPopout"\)[\s\S]*openStatblockPopout/);
  assert.doesNotMatch(read("src/initiative-card-context-menu.js"), /statblock-popout/);
  assert.match(read("src/background.js"), /reopenStatblockPopouts\(items\)/);
  assert.match(read("vite.config.js"), /statblock-popout\.html/);
});

test("Statblock a parte in primo piano (docs/STUDIO_ORDINE_RIQUADRI.md): il canale, il ricordo di chi è davanti, l'attesa tra chiusura e riapertura", async () => {
  assert.equal(STATBLOCK_POPOUT_CHANNEL, "com.thebigpicture.initiative/statblock-popout");
  assert.equal(STATBLOCK_POPOUT_TOP_KEY, "com.thebigpicture.initiative/statblock-popout-top");
  assert.equal(statblockPopoutRaiseWait(null), 150);
  assert.equal(statblockPopoutRaiseWait(""), 150);
  assert.equal(statblockPopoutRaiseWait("0"), 0, "way B, tried in the room");
  assert.equal(statblockPopoutRaiseWait("300"), 300);
  assert.equal(statblockPopoutRaiseWait("99999"), 2000);
  assert.equal(statblockPopoutRaiseWait("x", 150), 150);
  const { readFileSync } = await import("node:fs");
  const page = readFileSync(new URL("../src/statblock-popout.js", import.meta.url), "utf8");
  assert.match(page, /readTopStatblockPopout\(\) === itemId\) return/, "a click on the one on top does nothing");
  assert.match(page, /requestStatblockPopoutRaise\(itemId\)/);
  assert.match(readFileSync(new URL("../src/background.js", import.meta.url), "utf8"), /mountStatblockPopoutRaiser\(\)/);
});

