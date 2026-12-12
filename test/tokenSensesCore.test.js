// FV-8 of the VTT's docs/STUDIO_MURI_VISIONE_LUCI.md: a token's effective senses for the VTT's dynamic vision.
import { mock, test } from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { characterSenses, effectSenses, monsterSenses, parseSensesText, sceneTokenSenses, speciesDarkvision, tokenSensesOf } from "../src/tokenSensesCore.js";

const META = `${ID}/meta`;
const token = (id, meta = {}, extra = {}) => ({ id, layer: "CHARACTER", metadata: { [META]: meta, ...extra } });

test("FV-8: the senses of a stat block, in feet or metres, in English or Italian", () => {
  assert.deepEqual(parseSensesText("darkvision 60 ft., passive Perception 10"), { darkvision: 18 });
  assert.deepEqual(parseSensesText("{@sense blindsight|XPHB} 30 ft. (blind beyond this radius), {@sense darkvision|XPHB} 120 ft."), { blindsight: 9, darkvision: 36 });
  assert.deepEqual(parseSensesText("Sensi scurovisione 18 m, vista cieca 3 m, percezione tellurica 9 m, Percezione passiva 12"), { darkvision: 18, blindsight: 3, tremorsense: 9 });
  assert.deepEqual(monsterSenses({ kind: "5etools", data: { senses: ["truesight 120 ft."], trait: [{ name: "Devil's Sight" }] } }), { truesight: 36, devilsSight: 36 });
  assert.deepEqual(monsterSenses({ kind: "text", data: "Goblin\nSenses darkvision 60 ft., passive Perception 9\nLanguages Common" }), { darkvision: 18 });
  assert.deepEqual(monsterSenses(null), {});
});

test("FV-8: a character's darkvision from the species and its option, its features", () => {
  assert.equal(speciesDarkvision({ id: "nano", ancestryId: "colline" }), 18);
  assert.equal(speciesDarkvision({ id: "elfo", ancestryId: "drow" }), 36);
  assert.equal(speciesDarkvision({ id: "elfo", ancestryId: "alto" }), 18);
  assert.equal(speciesDarkvision({ id: "umano" }), 0);
  assert.equal(speciesDarkvision({ id: "marchio-del-drago", ancestryId: "ombra" }), 18);
  assert.equal(speciesDarkvision({ id: "marchio-del-drago", ancestryId: "passaggio" }), 0);
  assert.deepEqual(characterSenses({ species: { id: "tiefling" } }), { darkvision: 18 });
  assert.deepEqual(characterSenses({}), {});
});

test("FV-8: the effects: Darkvision and True Seeing by their instance, Blinded, the Mortal Bulwark", () => {
  const item = token("t", { conditions: { version: 2, instances: [
    { id: "c1", condition: "Scurovisione", active: true, parentEffectId: "i1" },
    { id: "c2", condition: "Accecato", active: true },
    { id: "c3", condition: "Baluardo dei Mortali", active: true },
  ] } }, { [`${ID}/spells`]: [{ instanceId: "i1", spellId: "darkvision" }] });
  assert.deepEqual(effectSenses(item), { darkvision: 18, truesight: 36, blind: true });
  const ended = token("t", { conditions: { version: 2, instances: [{ id: "c2", condition: "Accecato", active: false }] } });
  assert.deepEqual(effectSenses(ended), {});
});

test("FV-8: a token's senses: stat block, species, the GM's correction, the effects", () => {
  const goblin = token("g", { initiativeCard: { monster: { ref: "Goblin|MM" } } });
  const blocks = { "Goblin|MM": { kind: "5etools", data: { senses: ["darkvision 60 ft."] } } };
  assert.deepEqual(tokenSensesOf(goblin, (ref) => blocks[ref] ?? null), { id: "g", darkvision: 18 });
  assert.equal(tokenSensesOf(goblin), null, "the stat block not read yet");
  const nana = token("n", { initiativeCard: { species: { id: "nano" }, senses: { darkvision: 36, blindsight: 3 } } });
  assert.deepEqual(tokenSensesOf(nana), { id: "n", darkvision: 36, blindsight: 3 });
  const corrected = token("u", { initiativeCard: { species: { id: "nano" }, senses: { darkvision: 0 } } });
  assert.equal(tokenSensesOf(corrected), null, "0 takes it away");
  const blind = token("b", { conditions: [{ id: "c", condition: "Accecato" }] });
  assert.deepEqual(tokenSensesOf(blind), { id: "b", blind: true }, "a token without a card");
  assert.deepEqual(sceneTokenSenses([nana, { ...nana, id: "m", layer: "MAP" }, token("h", {})]).map((entry) => entry.id), ["n"]);
});

test("FV-8: the GM's correction is kept by the card, and taken away with null", async () => {
  mock.module("@owlbear-rodeo/sdk", { exports: { default: { onReady() {} }, buildLabel() {}, buildImage() {}, buildText() {}, buildPath() {}, buildShape() {}, Command: class {} } });
  const { sanitizeInitiativeCard } = await import("../src/initiativeCards.js");
  assert.deepEqual(sanitizeInitiativeCard({ senses: { darkvision: "36", blindsight: 0, truesight: "", tremorsense: -1 } }).senses, { darkvision: 36, blindsight: 0 });
  assert.equal(sanitizeInitiativeCard({ senses: null }).senses, null);
  assert.equal(Object.hasOwn(sanitizeInitiativeCard({}), "senses"), false);
});
