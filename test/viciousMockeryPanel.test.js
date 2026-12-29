import test from "node:test";
import assert from "node:assert/strict";
import { runSpellSweep, SWEEP_DAMAGE } from "../test-support/spellSweepHarness.js";

const { buildSpellUnifiedPanelContract } = await import("../src/spellUnifiedPanelCore.js");
const { spellSaveDamageFormula, scaledCantripFormula } = await import("../src/spellCastResolutionRules.js");
const { spellPanelDamageTypes } = await import("../src/spellDamageDefenseCore.js");
const spellId = "vicious-mockery";

test("Vicious Mockery in the spell panel asks for Wisdom and psychic damage scaled by character level", () => {
  const panel = buildSpellUnifiedPanelContract({ spellId, phase: "cast", castContext: { slotLevel: 0 } });
  assert.equal(panel.execution.lane, "area-transaction");
  assert.equal(panel.presentation.outcomes.save.ability, "wis");
  assert.equal(panel.presentation.targeting.limit.maximum, 1);
  assert.equal(spellSaveDamageFormula(spellId, "failed", 0), "1d4");
  assert.deepEqual(spellPanelDamageTypes(spellId), ["psychic"]);
  assert.deepEqual([1, 5, 11, 17].map(level => scaledCantripFormula(spellId, level)), ["1d4", "2d4", "3d4", "4d4"]);
});

test("Vicious Mockery applies damage and next attack disadvantage only on a failed save", async () => {
  const runs = await runSpellSweep({ spellIds: [spellId] });
  const failed = runs.find(r => r.outcome === "failed");
  const passed = runs.find(r => r.outcome === "passed");
  assert.equal(failed.hp.one, 40 - SWEEP_DAMAGE);
  assert.deepEqual(failed.conditions.map(c => [c.name, c.expiry]), [["Prossimo attacco: svant.", "turn-end"]]);
  assert.equal(passed.hp.one, 40);
  assert.deepEqual(passed.conditions, []);
});
