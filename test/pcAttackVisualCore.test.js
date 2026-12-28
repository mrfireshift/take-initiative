import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import {
  attackKindOf,
  classifyTargetNotes,
  compactSpellCostLabel,
  compactTurnPillLabel,
  formatNeedBadge,
  hpDeltaBarState,
  hpRatioState,
  maneuverVsSides,
  parseSpellComponents,
  parseTheoreticalExtraAc,
  resourcePipStates,
  slotGemStates,
  spellSlotNextCount,
  targetT4Model,
  turnPillCostKind,
} from "../src/pcAttackVisualCore.js";

const META = `${ID}/meta`;

test("attackKindOf distinguishes melee, ranged and magic attacks", () => {
  assert.equal(attackKindOf({ tab: "attacks" }, { range: "melee" }), "melee");
  assert.equal(attackKindOf({ tab: "attacks" }, { range: "ranged" }), "ranged");
  assert.equal(attackKindOf({ tab: "attacks", spellId: "fire-bolt", cantrip: true }, { range: "ranged" }), "magic");
  assert.equal(attackKindOf({ tab: "spells" }, { range: "melee" }), "magic");
});

test("compactTurnPillLabel shortens long turn mode options cleanly", () => {
  assert.equal(compactTurnPillLabel("Attacco isolato"), "Isolato");
  assert.equal(compactTurnPillLabel("1° attacco dell'azione (1/2)"), "1/2");
  assert.equal(compactTurnPillLabel("Raffica di colpi · 1/2"), "Raffica 1/2");
  assert.equal(compactTurnPillLabel("Attacco di opportunità"), "AdO");
  assert.equal(turnPillCostKind("Raffica di colpi", "flurry"), "bonus");
  assert.equal(turnPillCostKind("Attacco di opportunità", ""), "reaction");
  assert.equal(turnPillCostKind("Attacco isolato", ""), "action");
});

test("hpRatioState and hpDeltaBarState compute color tones and bar widths", () => {
  assert.deepEqual(hpRatioState(20, 20), { cur: 20, max: 20, temp: 0, pct: 100, tone: "ok" });
  assert.equal(hpRatioState(10, 20).tone, "mid");
  assert.equal(hpRatioState(4, 20).tone, "low");
  assert.deepEqual(hpDeltaBarState(20, 16, 20), { keepPct: 80, lossPct: 20, tone: "ok" });
  assert.deepEqual(hpDeltaBarState(4, 0, 13), { keepPct: 0, lossPct: 31, tone: "low" });
});

test("parseTheoreticalExtraAc and targetT4Model expose extra AC superscript and hover lines", () => {
  assert.deepEqual(parseTheoreticalExtraAc(["Mezza copertura (proposta): +2 alla CA."]), {
    total: 2,
    reasons: ["Mezza copertura (proposta): +2 alla CA."],
  });
  const target = { id: "bruno", name: "Bruno", metadata: { [META]: { initiativeCard: { armorClass: 16 } } } };
  const model = targetT4Model({
    targetItem: target,
    facts: { main: "CA 16", need: "Serve 10+", influence: "", effects: [], title: "CA 16" },
    targetNotes: ["Mezza copertura (proposta): +2 alla CA."],
    extraAttackNotes: ["Svantaggio · Gittata lunga"],
    rollsToHit: true,
    attackBonus: 6,
  });
  assert.equal(model.mode, "attack");
  assert.equal(model.acText, "16");
  assert.equal(model.extraAc, 2);
  assert.equal(model.needShort, "10+");
  assert.equal(model.advantageState, "dis");
  assert.ok(model.shieldLines.some((l) => l.text.includes("+2 teorici → 18")));
  assert.ok(model.dieLines.some((l) => l.text.includes("Svantaggio")));
  assert.deepEqual(model.blockingNotes, []);
});

test("targetT4Model adapts cleanly to single-target saving throws", () => {
  const target = { id: "skel", name: "Scheletro", metadata: { [META]: { initiativeCard: { savingThrows: { dex: 2 }, abilityModifiers: { dex: 2 } } } } };
  const model = targetT4Model({
    targetItem: target,
    facts: { main: "TS Des +2 · CD 15", need: "Supera con 13+", influence: "", effects: [], title: "TS Des +2" },
    rollsToHit: false,
    save: { ability: "dex", dc: 15 },
  });
  assert.equal(model.mode, "save");
  assert.equal(model.abilityShort, "DES");
  assert.equal(model.bonusText, "+2");
  assert.equal(model.needShort, "13+");
  assert.equal(formatNeedBadge("Supera sempre"), "✓");
  assert.equal(formatNeedBadge("Non può superare"), "✕");
});

test("slotGemStates, resourcePipStates, classifyTargetNotes and maneuverVsSides work within bounds", () => {
  assert.deepEqual(slotGemStates(3, 4), [true, true, true, false]);
  assert.equal(slotGemStates(2, 7), null);
  assert.deepEqual(resourcePipStates(1, 2), [true, false]);
  assert.equal(resourcePipStates(10, 45), null);
  assert.equal(classifyTargetNotes(["Vantaggio · Prono"], ["Svantaggio · Gittata lunga"]).advantageState, "none");
  assert.deepEqual(maneuverVsSides("Alessia", "Bruno", "Atletica +5", ""), {
    actorName: "Alessia",
    actorStat: "Atletica +5",
    targetName: "Bruno",
    targetStat: "Atletica o Acrobazia",
  });
});

test("spellSlotNextCount, compactSpellCostLabel and parseSpellComponents handle Magia helpers", () => {
  // 1-click fill/drain matching Character Sheet semantics
  assert.equal(spellSlotNextCount(2, 2, 4), 3); // empty 3rd socket -> restore to 3
  assert.equal(spellSlotNextCount(0, 3, 4), 4); // empty 4th socket -> restore all 4
  assert.equal(spellSlotNextCount(2, 1, 4), 1); // filled 2nd gem -> spend down to 1
  assert.equal(spellSlotNextCount(2, 0, 4), 0); // filled 1st gem -> spend down to 0
  // Compact casting time labels
  assert.equal(compactSpellCostLabel("azione bonus"), "Bonus");
  assert.equal(compactSpellCostLabel("1 minuto"), "1 min");
  assert.equal(compactSpellCostLabel("10 minuti"), "10 min");
  assert.equal(compactSpellCostLabel("azione"), "Azione");
  assert.equal(compactSpellCostLabel("1 ora"), "1 ora");
  // Components splitting without duplicating parenthetical material description
  assert.deepEqual(
    parseSpellComponents("V, S, M (un campanellino e un pezzo di prezioso filo d'argento)"),
    { short: "V, S, M", material: "un campanellino e un pezzo di prezioso filo d'argento" },
  );
  assert.deepEqual(parseSpellComponents("V, S"), { short: "V, S", material: "" });
});
