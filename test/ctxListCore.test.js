// UR-10 of the VTT: «Boss ›» and «Aure ›» in the token menu (ctxListCore.js).
import assert from "node:assert/strict";
import test from "node:test";
import { bossModePlan, ctxListRows, tokenBossMode } from "../src/ctxListCore.js";

test("Boss: the four modes of the card, the shared one marked", () => {
  const rows = ctxListRows("boss", [{ legendary: { max: 3 } }, { legendary: { max: 3, current: 1 } }]);
  assert.deepEqual(rows.map((row) => row.label), ["Nessuno", "Azioni Leggendarie", "Boss Paragon", "Boss Epico"]);
  assert.deepEqual(rows.map((row) => row.trailing), ["", "Attivo", "", ""]);
  assert.deepEqual(ctxListRows("boss", [{}, { epic: { enabled: 1 } }]).map((row) => row.trailing), ["", "", "", ""]);
});

test("Boss: as the card reads a mode", () => {
  assert.equal(tokenBossMode({ epic: { enabled: 1 } }), "epic");
  assert.equal(tokenBossMode({ paragon: { actions: 2 } }), "paragon");
  assert.equal(tokenBossMode({ paragon: { actions: 1 } }), "none");
  assert.equal(tokenBossMode({ legendary: { max: 3 } }), "legendary");
  assert.equal(tokenBossMode(undefined), "none");
});

test("Boss: the modes in the way go off, the new one goes on where missing", () => {
  const plan = bossModePlan([
    { id: "a", meta: { legendary: { max: 3 } } },
    { id: "b", meta: { epic: { enabled: 1 } } },
    { id: "c", meta: { paragon: { actions: 2 } } },
    { id: "d", meta: {} },
  ], "paragon");
  assert.deepEqual(plan, { off: { legendary: ["a"], paragon: [], epic: ["b"] }, on: ["a", "b", "d"] });
  assert.deepEqual(bossModePlan([{ id: "a", meta: { legendary: { max: 3 } } }], "none"), { off: { legendary: ["a"], paragon: [], epic: [] }, on: [] });
});

test("Aure: the editor for one token, the presets for any", () => {
  assert.deepEqual(ctxListRows("aura", [{}]).map((row) => [row.label, !!row.disabled]), [["Gestisci…", false], ["Applica preset…", false]]);
  assert.equal(ctxListRows("aura", [{}, {}])[0].disabled, true);
});
