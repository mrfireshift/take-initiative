// 05/12: the attack console's Incantesimi tab says the spell's save and DC, or its attack bonus, from the caster's sheet.
// And the caster's concentration pill carries its instance and spell, for the ⚡ of Hunter's Mark whose creature is gone.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pcAttackSpellCheckLabel } from "../src/pcAttackSpellCheckCore.js";
import { classicCardSpells } from "../src/initiativeCardClassic.js";

test("a save spell: its save and the sheet's DC", () => {
  assert.equal(pcAttackSpellCheckLabel("faerie-fire", { spellSaveDC: 12 }), "TS Destrezza CD 12");
  assert.equal(pcAttackSpellCheckLabel("hold-person", { spellSaveDC: 15 }), "TS Saggezza CD 15");
});

test("a spell attack: the sheet's attack bonus", () => {
  assert.equal(pcAttackSpellCheckLabel("guiding-bolt", { spellAttackBonus: 7 }), "Attacco +7");
});

test("nothing to say: a spell without save or attack, or a sheet without the number", () => {
  assert.equal(pcAttackSpellCheckLabel("bless", { spellSaveDC: 12, spellAttackBonus: 4 }), "");
  assert.equal(pcAttackSpellCheckLabel("faerie-fire", {}), "");
  assert.equal(pcAttackSpellCheckLabel("", { spellSaveDC: 12 }), "");
});

test("the caster's concentration pill carries the concentration's instance and spell", () => {
  const [pill] = classicCardSpells({ id: "ranger", isConcentrating: true, concSpellKey: "marchio del cacciatore",
    concSpellName: "Marchio del cacciatore", concInstanceId: "hm1", concSpellId: "hunters-mark", spells: [] });
  assert.equal(pill.trackerConcentrationOnly, true);
  assert.equal(pill.instanceId, "hm1");
  assert.equal(pill.spellId, "hunters-mark");
  const builder = readFileSync(new URL("../src/initiativeCardClassicBuilder.js", import.meta.url), "utf8");
  assert.match(builder, /if \(canTerminate && spell\.instanceId\s+&& typeof __openSpellPillActions === "function" && spellPillHasActions\(spell\)\)/);
});

test("the turn prompts are checked again when hit points change or a token leaves the scene", () => {
  const controller = readFileSync(new URL("../src/callLightningTurnPromptController.js", import.meta.url), "utf8");
  assert.match(controller, /\["effects", "zone", "hp"\]\.some\(\(domain\) => event\?\.domains\?\.includes\(domain\)\)/);
  assert.match(controller, /event\.removedItems\.length > 0/);
});
