// The attack console's line under the target (docs/STUDIO_INFO_RAPIDE_PG.md, «Console attacchi»): the AC or the save, the
// d20 it needs, the effects on the AC named beside it.
import test from "node:test";
import assert from "node:assert/strict";
import { pcAttackTargetFacts, targetArmorClassEffects } from "../src/pcAttackTargetFactsCore.js";
import { pcAttackRollBonus, pcAttackSaveDC } from "../src/pcAttackCore.js";

const META_KEY = "com.thebigpicture.initiative/meta";
const token = (meta, name = "Goblin") => ({ id: "t", name, metadata: { [META_KEY]: meta } });

test("Console: tiro per colpire, CA del bersaglio e il d20 che serve con il bonus noto", () => {
  const target = token({ attitude: "enemy", initiativeCard: { armorClass: 15 } });
  assert.deepEqual(pcAttackTargetFacts({ targetItem: target, rollsToHit: true, attackBonus: 5 }),
    { main: "CA 15", need: "serve 10+ sul d20", effects: [], title: "Goblin: CA 15. Con +5 al tiro serve 10+ sul d20." });
  const unknown = pcAttackTargetFacts({ targetItem: target, rollsToHit: true, attackBonus: null });
  assert.equal(unknown.main, "CA 15");
  assert.equal(unknown.need, "", "no bonus known: only the AC");
  assert.match(unknown.title, /confronta il totale con la CA/);
  assert.equal(pcAttackTargetFacts({ targetItem: target, rollsToHit: true, attackBonus: 14 }).need, "colpisce con 2+ sul d20");
  assert.equal(pcAttackTargetFacts({ targetItem: target, rollsToHit: true, attackBonus: -6 }).need, "colpisce solo con 20");
  assert.equal(pcAttackTargetFacts({ targetItem: token({ initiativeCard: {} }), rollsToHit: true, attackBonus: 5 }).main, "CA —");
  assert.equal(pcAttackTargetFacts({ targetItem: null, rollsToHit: true }), null);
});

test("Console: gli effetti sulla CA si nominano accanto, senza sommarli", () => {
  const meta = { initiativeCard: { armorClass: 18 }, conditions: { instances: [
    { id: "a", condition: "Scudo della Fede", active: true, spellId: "shield-of-faith",
      summaryParts: [{ id: "shield-of-faith-armor-class", label: "CA +2" }], mechanics: { armorClass: { bonus: 2 } } },
    { id: "b", condition: "Velocità", active: true, summaryParts: [{ id: "haste-speed-double", label: "Vel ×2" }, { id: "haste-armor-class", label: "CA +2" }] },
    { id: "c", condition: "Pelle coriacea", active: false, summaryParts: [{ id: "barkskin-armor-class-floor", label: "CA min 16" }] },
    { id: "d", condition: "Benedizione", active: true, summaryParts: [{ id: "bless-attack", label: "+1d4 TxC e TS" }] },
    { id: "e", condition: "Vincolo di interdizione", active: true, mechanics: { armorClass: { bonus: 1 } } },
  ] } };
  assert.deepEqual(targetArmorClassEffects(meta), [
    { name: "Scudo della Fede", label: "CA +2" }, { name: "Velocità", label: "CA +2" }, { name: "Vincolo di interdizione", label: "CA +1" },
  ]);
  const facts = pcAttackTargetFacts({ targetItem: token(meta, "Dars"), rollsToHit: true, attackBonus: 7 });
  assert.equal(facts.main, "CA 18", "the sheet's number, nothing added");
  assert.deepEqual(facts.effects, ["Scudo della Fede: CA +2", "Velocità: CA +2", "Vincolo di interdizione: CA +1"]);
  assert.match(facts.title, /non sommati/);
});

test("Console: in una forma la CA è della forma", () => {
  const form = { name: "Orso bruno", armorClass: 11, abilities: { str: 19, dex: 10, con: 16, int: 2, wis: 13, cha: 7 } };
  const meta = { attitude: "pc", initiativeCard: { armorClass: 15 }, conditions: { instances: [{ id: "f", condition: "Forma selvatica",
    active: true, mechanics: { transformation: { kind: "wild-shape", keepsMind: true, form } } }] } };
  const facts = pcAttackTargetFacts({ targetItem: token(meta, "Tara"), rollsToHit: true, attackBonus: 4 });
  assert.equal(facts.main, "CA 11");
  assert.equal(facts.need, "serve 7+ sul d20");
  assert.match(facts.title, /forma: Orso bruno/);
});

test("Console: tiro salvezza, il bonus del bersaglio, la CD e il d20 che lo supera", () => {
  const target = token({ attitude: "enemy", initiativeCard: { savingThrows: { dex: 2 }, abilityModifiers: { dex: 2 }, monster: { source: "manual" } } });
  assert.deepEqual(pcAttackTargetFacts({ targetItem: target, save: { ability: "dex", dc: 15 } }),
    { main: "TS Des +2 · CD 15", need: "lo supera con 13+ sul d20", effects: [],
      title: "Goblin: tiro salvezza su Des +2 contro CD 15. Goblin lo supera con 13+ sul d20." });
  assert.equal(pcAttackTargetFacts({ targetItem: target, save: { ability: "dex", dc: 3 } }).need, "lo supera sempre");
  assert.equal(pcAttackTargetFacts({ targetItem: target, save: { ability: "dex", dc: 25 } }).need, "non può superarlo");
  const noDc = pcAttackTargetFacts({ targetItem: target, save: { ability: "dex", dc: null } });
  assert.equal(noDc.main, "TS Des +2");
  assert.equal(noDc.need, "");
  const pc = token({ attitude: "pc", initiativeCard: {} }, "Mira");
  assert.equal(pcAttackTargetFacts({ targetItem: pc, save: { ability: "wis", dc: 14 } }).main, "TS Sag — · CD 14");
  assert.equal(pcAttackTargetFacts({ targetItem: target }), null, "an automatic hit says nothing");
});

test("Console: il bonus al tiro che la console conosce", () => {
  assert.equal(pcAttackRollBonus({ attackBonus: 6, range: "melee" }), 6, "a monster's or a typed bonus");
  assert.equal(pcAttackRollBonus({ range: "melee" }), null, "a weapon without its bonus");
  assert.equal(pcAttackRollBonus({ spell: { spellId: "guiding-bolt", level: 1 } }, { spellAttackBonus: 7 }), 7, "a spell: the card's");
  assert.equal(pcAttackRollBonus({ cantrip: { spellId: "sacred-flame", save: "dex" } }, { spellAttackBonus: 7 }), null, "a save rolls no attack");
  assert.equal(pcAttackRollBonus({ spell: { spellId: "magic-missile", delivery: "auto" } }, { spellAttackBonus: 7 }), null);
  assert.equal(pcAttackSaveDC({ saveDC: 13, save: "con" }), 13);
  assert.equal(pcAttackSaveDC({ cantrip: { spellId: "sacred-flame", save: "dex" } }, { spellSaveDC: 15 }), 15);
});
