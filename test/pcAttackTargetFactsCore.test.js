// The attack console's line under the target (docs/STUDIO_INFO_RAPIDE_PG.md, «Console attacchi»): the AC or the save, the
// d20 it needs, the effects on the AC named beside it.
import test from "node:test";
import assert from "node:assert/strict";
import { pcAttackTargetFacts, targetArmorClassEffects } from "../src/pcAttackTargetFactsCore.js";
import { pcAttackRollBonus, pcAttackSaveDC, pcAttackWeaponBonusTags } from "../src/pcAttackCore.js";

const META_KEY = "com.thebigpicture.initiative/meta";
const token = (meta, name = "Goblin") => ({ id: "t", name, metadata: { [META_KEY]: meta } });

test("Console: tiro per colpire, CA del bersaglio e il d20 che serve con il bonus noto", () => {
  const target = token({ attitude: "enemy", initiativeCard: { armorClass: 15 } });
  assert.deepEqual(pcAttackTargetFacts({ targetItem: target, rollsToHit: true, attackBonus: 5 }),
    { main: "CA 15", influence: "", need: "Serve 10 o più per colpire", effects: [],
      title: "Goblin: CA 15 sulla scheda. Con +5 al tiro: serve 10 o più per colpire." });
  const unknown = pcAttackTargetFacts({ targetItem: target, rollsToHit: true, attackBonus: null });
  assert.equal(unknown.main, "CA 15");
  assert.equal(unknown.need, "", "no bonus known: only the AC");
  assert.match(unknown.title, /confronta il totale con la CA/);
  assert.equal(pcAttackTargetFacts({ targetItem: target, rollsToHit: true, attackBonus: 14 }).need, "Colpisce con qualsiasi tiro tranne 1");
  assert.equal(pcAttackTargetFacts({ targetItem: target, rollsToHit: true, attackBonus: -6 }).need, "Colpisce solo con 20");
  assert.equal(pcAttackTargetFacts({ targetItem: token({ initiativeCard: {} }), rollsToHit: true, attackBonus: 5 }).main, "CA —");
  assert.equal(pcAttackTargetFacts({ targetItem: null, rollsToHit: true }), null);
});

test("Console: «CA 23. Serve 16 o più per colpire.» e «(Influenzata da …, +2)»: gli effetti che si possono contare entrano nella CA e nel d20", () => {
  const meta = { initiativeCard: { armorClass: 18 }, conditions: { instances: [
    { id: "a", condition: "Scudo della Fede", active: true, spellId: "shield-of-faith",
      summaryParts: [{ id: "shield-of-faith-armor-class", label: "CA +2" }], mechanics: { armorClass: { bonus: 2 } } },
    { id: "b", condition: "Velocità", active: true, summaryParts: [{ id: "haste-speed-double", label: "Vel ×2" }, { id: "haste-armor-class", label: "CA +2" }] },
    { id: "c", condition: "Pelle coriacea", active: false, summaryParts: [{ id: "barkskin-armor-class-floor", label: "CA min 16" }] },
    { id: "d", condition: "Benedizione", active: true, summaryParts: [{ id: "bless-attack", label: "+1d4 TxC e TS" }] },
    { id: "e", condition: "Vincolo di interdizione", active: true, mechanics: { armorClass: { bonus: 1 } } },
  ] } };
  assert.deepEqual(targetArmorClassEffects(meta), [
    { name: "Scudo della fede", label: "CA +2", bonus: 2 }, { name: "Velocità", label: "CA +2", bonus: 2 },
    { name: "Vincolo di interdizione", label: "CA +1", bonus: 1 },
  ]);
  const facts = pcAttackTargetFacts({ targetItem: token(meta, "Dars"), rollsToHit: true, attackBonus: 7 });
  assert.equal(facts.main, "CA 23", "18 + 2 + 2 + 1");
  assert.equal(facts.influence, "Influenzata da Scudo della fede, +2; Velocità, +2; Vincolo di interdizione, +1");
  assert.equal(facts.need, "Serve 16 o più per colpire");
  assert.deepEqual(facts.effects, ["Scudo della fede: CA +2", "Velocità: CA +2", "Vincolo di interdizione: CA +1"]);
  assert.match(facts.title, /CA 18 sulla scheda, 23 con gli effetti attivi/);
});

test("Console: in una forma la CA è della forma", () => {
  const form = { name: "Orso bruno", armorClass: 11, abilities: { str: 19, dex: 10, con: 16, int: 2, wis: 13, cha: 7 } };
  const meta = { attitude: "pc", initiativeCard: { armorClass: 15 }, conditions: { instances: [{ id: "f", condition: "Forma selvatica",
    active: true, mechanics: { transformation: { kind: "wild-shape", keepsMind: true, form } } }] } };
  const facts = pcAttackTargetFacts({ targetItem: token(meta, "Tara"), rollsToHit: true, attackBonus: 4 });
  assert.equal(facts.main, "CA 11");
  assert.equal(facts.need, "Serve 7 o più per colpire");
  assert.match(facts.title, /forma: Orso bruno/);
});

test("Console: tiro salvezza, il bonus del bersaglio, la CD e il d20 che lo supera", () => {
  const target = token({ attitude: "enemy", initiativeCard: { savingThrows: { dex: 2 }, abilityModifiers: { dex: 2 }, monster: { source: "manual" } } });
  assert.deepEqual(pcAttackTargetFacts({ targetItem: target, save: { ability: "dex", dc: 15 } }),
    { main: "TS Des +2 · CD 15", influence: "", need: "Lo supera con 13 o più", effects: [],
      title: "Goblin: tiro salvezza su Des +2 contro CD 15. Goblin lo supera con 13 o più." });
  assert.equal(pcAttackTargetFacts({ targetItem: target, save: { ability: "dex", dc: 3 } }).need, "Lo supera sempre");
  assert.equal(pcAttackTargetFacts({ targetItem: target, save: { ability: "dex", dc: 25 } }).need, "Non può superarlo");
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

// 19/12, Lost Mine of Phandelver: the characters' weapons have no «Bonus al tiro»; the console showed the AC only.
test("Console: il bonus di un'arma senza «Bonus al tiro», dal danno e dalla scheda", () => {
  const weapon = (formula, range = "melee", type = "piercing") => ({ range, components: [{ id: "c1", type, formula }] });
  const hero = (level, str, dex, extra = {}) => ({ characterBuild: [{ classId: "guerriero", level }], abilityModifiers: { str, dex }, ...extra });
  const nala = hero(2, -1, 3);
  assert.equal(pcAttackRollBonus(weapon("1d8+3", "ranged"), nala), 5, "arco lungo: Destrezza");
  assert.equal(pcAttackRollBonus(weapon("1d8+3"), nala), 5, "stocco: arma accurata, Destrezza");
  assert.equal(pcAttackRollBonus(weapon("1d6-1", "melee", "bludgeoning"), hero(2, -1, 2)), 1, "bastone: Forza −1");
  assert.equal(pcAttackRollBonus(weapon("1d8 + 4", "melee", "slashing"), hero(5, 4, 1)), 7, "la competenza del livello 5");
  assert.equal(pcAttackRollBonus(weapon("1d8+3", "ranged"), { ...nala, enabledClassFeatureIds: ["guerriero-stile-di-combattimento-tiro"] }), 7, "stile Tiro");
  // What the sheet cannot tell stays unknown.
  assert.equal(pcAttackRollBonus(weapon("1d8+4"), nala), null, "arma magica");
  assert.equal(pcAttackRollBonus(weapon("1d10", "ranged", "fire"), nala), null, "un trucchetto scritto come attacco");
  assert.equal(pcAttackRollBonus(weapon("1d8+3"), { abilityModifiers: { str: 3 } }), null, "senza livello");
  assert.equal(pcAttackRollBonus(weapon("1d6+3"), { ...nala, monster: { source: "manual" } }), null, "un mostro ha solo il bonus stampato");
  assert.equal(pcAttackRollBonus({ ...weapon("1d8+3"), attackBonus: 9 }, nala), 9, "il bonus scritto vince");
  assert.deepEqual(pcAttackWeaponBonusTags(weapon("1d8+3"), nala), ["+5 al tiro"]);
  assert.deepEqual(pcAttackWeaponBonusTags({ ...weapon("1d8+3"), attackBonus: 9 }, nala), [], "già mostrato con i dati dell'attacco");
  const facts = pcAttackTargetFacts({ targetItem: token({ initiativeCard: { armorClass: 15 } }), rollsToHit: true, attackBonus: pcAttackRollBonus(weapon("1d8+3"), nala) });
  assert.equal(facts.need, "Serve 10 o più per colpire");
});

test("Console: Pelle coriacea alza la CA al minimo, Armatura magica resta nominata ma non contata", async () => {
  const { targetEffectiveArmorClass } = await import("../src/pcAttackTargetFactsCore.js");
  const part = (id, condition, label) => ({ id, condition, active: true, summaryParts: [{ id: `${id}-armor-class`, label }] });
  const meta = { initiativeCard: { armorClass: 12 }, conditions: { instances: [
    part("barkskin", "Pelle coriacea", "CA min 16"), part("mage", "Armatura magica", "CA 13 + Des"), part("shield", "Scudo", "+5 CA"),
  ] } };
  const effects = targetArmorClassEffects(meta);
  assert.deepEqual(effects.map((effect) => [effect.name, effect.bonus ?? null, effect.floor ?? null]),
    [["Pelle coriacea", null, 16], ["Armatura magica", null, null], ["Scudo", 5, null]]);
  assert.deepEqual(targetEffectiveArmorClass(12, effects), { armorClass: 17, uncounted: ["Armatura magica"] }, "12 + 5, above the floor");
  assert.deepEqual(targetEffectiveArmorClass(9, effects.slice(0, 2)), { armorClass: 16, uncounted: ["Armatura magica"] });
  const facts = pcAttackTargetFacts({ targetItem: token(meta, "Dars"), rollsToHit: true, attackBonus: 5 });
  assert.equal(facts.main, "CA 17");
  assert.equal(facts.influence, "Influenzata da Pelle coriacea, minimo 16; Armatura magica, CA 13 + Des, non contata; Scudo, +5");
  assert.match(facts.title, /Non contati: Armatura magica/);
});

test("Console: la pill di un incantesimo si chiama come l'effetto («+2 CA»): la riga usa il nome dell'incantesimo", () => {
  const meta = { initiativeCard: { armorClass: 18 }, conditions: { instances: [
    { id: "a", condition: "+2 CA", active: true, spellId: "shield-of-faith", summaryParts: [{ id: "shield-of-faith-armor-class", label: "CA +2" }],
      mechanics: { armorClass: { bonus: 2 } } },
  ] } };
  const facts = pcAttackTargetFacts({ targetItem: token(meta, "Dars"), rollsToHit: true, attackBonus: 7 });
  assert.equal(facts.influence, "Influenzata da Scudo della fede, +2");
  assert.equal(facts.main, "CA 20");
});

test("Console: l'effetto di un incantesimo rimanda alla sua voce con parentEffectId («Influenzata da +5 CA» di Scudo, prova in stanza del 30/11)", () => {
  const meta = { initiativeCard: { armorClass: 10 },
    "com.thebigpicture.initiative/spells": [{ name: "Scudo", instanceId: "spell-1", spellId: "shield" },
      { name: "Benedizione", instanceId: "spell-2", spellId: "" }],
    conditions: { instances: [
      { id: "a", condition: "+5 CA", active: true, type: "spell", parentEffectId: "spell-1", effectId: "armor-class-bonus",
        summaryParts: [{ id: "shield-armor-class", label: "+5 CA" }], mechanics: { armorClass: { bonus: 5 } } },
      { id: "b", condition: "+1 CA", active: true, type: "spell", parentEffectId: "spell-2",
        summaryParts: [{ id: "custom-armor-class", label: "+1 CA" }] },
    ] } };
  const facts = pcAttackTargetFacts({ targetItem: token(meta, "Anyanca"), rollsToHit: true, attackBonus: 6 });
  assert.equal(facts.influence, "Influenzata da Scudo, +5; Benedizione, +1", "the spell's name, from the catalog or its entry");
  assert.equal(facts.main, "CA 16");
  assert.equal(facts.need, "Serve 10 o più per colpire");
});
