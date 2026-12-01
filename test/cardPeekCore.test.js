// The band of key values on the tracker's cards (docs/STUDIO_INFO_SULLE_CARD.md): AC, spell save DC and the six saves of
// every creature, built hidden in the card and shown while the GM holds it up.
import test from "node:test";
import assert from "node:assert/strict";
import { buildCardPeek, cardPeekLines, cardPeekValues } from "../src/cardPeekCore.js";
import { resolveCompactAdminMenuAction } from "../src/initiativeMenuActionsCore.js";

const META_KEY = "com.thebigpicture.initiative/meta";
const token = (meta) => ({ id: "t", metadata: { [META_KEY]: meta } });

test("Valori sulle card: un PG con CA, CD e TS dalla scheda", () => {
  const peek = cardPeekValues(token({ attitude: "pc", initiativeCard: { armorClass: 16, spellSaveDC: 15,
    savingThrows: { str: -1, dex: 2, con: 1, int: 3, wis: 6, cha: 2 } } }));
  assert.equal(peek.armorClass, 16);
  assert.equal(peek.spellSaveDC, 15);
  assert.deepEqual(cardPeekLines(peek), {
    armorClass: "CA 16", spellSaveDC: "CD 15", head: "CA 16 · CD 15",
    saves: [["For", "−1"], ["Des", "+2"], ["Cos", "+1"], ["Int", "+3"], ["Sag", "+6"], ["Car", "+2"]]
      .map(([label, value]) => ({ label, value })),
  });
});

test("Valori sulle card: un mostro senza CD usa il modificatore dove manca il TS", () => {
  const peek = cardPeekValues(token({ attitude: "enemy", initiativeCard: { armorClass: 15, savingThrows: { dex: 4 },
    abilityModifiers: { str: 2, dex: 1, con: 1, int: -2, wis: 0, cha: -1 }, monster: { source: "manual" } } }));
  const lines = cardPeekLines(peek);
  assert.equal(lines.head, "CA 15", "no DC: only the AC");
  assert.equal(lines.spellSaveDC, "");
  assert.deepEqual(lines.saves.map((save) => save.value), ["+2", "+4", "+1", "−2", "+0", "−1"]);
});

test("Valori sulle card: un valore che manca è un trattino, un token senza dati non ha fascia", () => {
  const lines = cardPeekLines(cardPeekValues(token({ attitude: "pc", initiativeCard: {} })));
  assert.equal(lines.head, "CA —");
  assert.ok(lines.saves.every((save) => save.value === "—"));
  assert.equal(cardPeekValues({ id: "x", metadata: {} }), null);
  assert.equal(cardPeekLines(null), null);
  assert.equal(buildCardPeek(null, { documentRef: {} }), null);
});

test("Valori sulle card: in una forma la CA è della forma", () => {
  const form = { name: "Orso bruno", armorClass: 11, abilities: { str: 19, dex: 10, con: 16, int: 2, wis: 13, cha: 7 } };
  const peek = cardPeekValues(token({ attitude: "pc", initiativeCard: { armorClass: 15 }, conditions: { instances: [
    { id: "f", condition: "Forma selvatica", active: true, mechanics: { transformation: { kind: "wild-shape", keepsMind: true, form } } },
  ] } }));
  assert.equal(peek.armorClass, 11);
});

test("Valori sulle card: il menu «…» della vista compatta accende e spegne le fasce dal pulsante nascosto", () => {
  assert.deepEqual(resolveCompactAdminMenuAction({ type: "action", action: "card-peek" }),
    { action: "card-peek", selector: "[data-card-peek-toggle='1']" });
});

test("Valori sulle card: Alt+X è uno strumento di Owlbear senza stato, che parla al tracker su un canale locale", async () => {
  const { CARD_PEEK_TOOL_SHORTCUT, CARD_PEEK_CHANNEL, CARD_PEEK_TOOL_ID } = await import("../src/cardPeekCore.js");
  assert.equal(CARD_PEEK_TOOL_SHORTCUT, "Alt+X");
  assert.equal(CARD_PEEK_CHANNEL, "com.thebigpicture.initiative/card-peek");
  assert.equal(CARD_PEEK_TOOL_ID, "com.thebigpicture.initiative/card-peek-toggle");
  const { readFileSync } = await import("node:fs");
  const background = readFileSync(new URL("../src/background.js", import.meta.url), "utf8");
  assert.match(background, /await mountCardPeekTool\(\)/, "mounted with the other tools, for the GM");
  assert.match(background, /destination: "LOCAL"/);
});
