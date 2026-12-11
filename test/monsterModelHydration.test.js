// DG-4d of the VTT's docs/STUDIO_DATI_DI_GIOCO.md (DG4-D2, DG4-D6, DG4-D7 (a)): the names a monster's model answers to,
// the index by name and the registry's entry a token's hydration reads. loadInitiativeCard itself: in
// initiativeCardSaveTransportRegression.test.js.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  monsterModelAfterSave, monsterModelForItem, monsterModelFromCard, monsterModelHasRef, monsterModelIndex,
  monsterModelRegistryEntry, monsterModelsToAdopt,
} from "../src/monsterModelCore.js";

const META = "com.thebigpicture.initiative/meta";
const card = (ref, armorClass = 15) => ({ armorClass, quickActions: [], monster: { source: "5etools", ref } });
const token = (name, extra = {}) => ({ id: name, name, metadata: { [META]: { attitude: "enemy", ...extra } } });

test("DG-4d: i nomi di un modello, senza il suo, dalla scheda, dall'adozione e dal Salva per tutti", () => {
  assert.deepEqual(monsterModelFromCard({ name: "Goblin", card: card("Goblin|MM") }).names, []);
  assert.deepEqual(monsterModelFromCard({ name: "(2) Goblin capo", names: ["Capo", "capo"], card: card("Goblin|MM") }).names, ["capo", "goblin capo"]);
  const [adopted] = monsterModelsToAdopt({ registry: {
    "goblin capo": { name: "Goblin capo", profile: card("Goblin|MM"), updatedAt: 5 },
    "goblin arciere": { name: "Goblin arciere", profile: card("Goblin|MM", 13), updatedAt: 9 },
  } });
  assert.deepEqual([...adopted.names].sort(), ["goblin arciere", "goblin capo"]);
  const previous = monsterModelFromCard({ name: "Goblin capo", card: card("Goblin|MM") });
  const { model } = monsterModelAfterSave({ previous, card: card("Goblin|MM", 16), name: "Goblin 2", changed: true });
  assert.deepEqual(model.names, ["goblin capo", "goblin 2"]);
  const { model: other } = monsterModelAfterSave({ previous, card: card("Hobgoblin|MM"), name: "Hob", importApplied: true });
  assert.deepEqual(other.names, ["hob"], "another monster does not take the previous one's names");
});

test("DG-4d: l'indice per nome, il più recente se due modelli hanno lo stesso nome, mai per un PG", () => {
  const old = monsterModelFromCard({ name: "Capo", card: card("Goblin|MM") }, 10);
  const recent = monsterModelFromCard({ name: "Capo", card: card("Hobgoblin|MM") }, 20);
  const index = monsterModelIndex([old, recent, { not: "a model" }]);
  assert.equal(monsterModelForItem(index, token("Capo")).ref, "Hobgoblin|MM");
  assert.equal(monsterModelForItem(index, token("goblin")).ref, "Goblin|MM");
  assert.equal(monsterModelForItem(index, token("Goblin", { attitude: "pc" })), null);
  assert.equal(monsterModelForItem(null, token("Goblin")), null);
  assert.equal(monsterModelHasRef(index, "goblin|mm"), true);
  assert.equal(monsterModelHasRef(index, "Orc|MM"), false);
});

test("DG-4d: la voce del registro letta all'idratazione (DG4-D2 e DG4-D7 (a))", () => {
  const index = monsterModelIndex([monsterModelFromCard({ card: card("Goblin|MM", 16) }, 30)]);
  const goblinEntry = { name: "Goblin", profile: card("Goblin|MM", 18), updatedAt: 99 };
  const orcEntry = { name: "Orco", profile: card("Orc|MM", 13), updatedAt: 99 };
  // A token with a card: a monster's entry the library has is ignored, another stays.
  assert.deepEqual(monsterModelRegistryEntry({ index, item: token("Goblin"), entry: goblinEntry, hasTokenCard: true, entryIsMonster: true }), { entry: null, source: "ignored" });
  assert.equal(monsterModelRegistryEntry({ index, item: token("Orco"), entry: orcEntry, hasTokenCard: true, entryIsMonster: true }).source, "registry");
  assert.equal(monsterModelRegistryEntry({ index, item: token("Goblin"), entry: goblinEntry, hasTokenCard: true, entryIsMonster: false }).source, "registry");
  // A token without a card: the model by its name, then the model of the entry found.
  const byName = monsterModelRegistryEntry({ index, item: token("Goblin"), entry: null });
  assert.equal(byName.source, "model");
  assert.equal(byName.entry.profile.armorClass, 16);
  assert.equal(byName.entry.updatedAt, 30);
  const byEntry = monsterModelRegistryEntry({ index, item: token("Goblin arciere"), entry: goblinEntry, entryIsMonster: true });
  assert.equal(byEntry.entry.profile.armorClass, 16);
  assert.equal(monsterModelRegistryEntry({ index, item: token("Orco"), entry: orcEntry, entryIsMonster: true }).entry, orcEntry);
  // No library: the registry as before.
  assert.equal(monsterModelRegistryEntry({ index: null, item: token("Goblin"), entry: goblinEntry, hasTokenCard: true, entryIsMonster: true }).entry, goblinEntry);
});

test("DG-4d: il tracker idrata anche i token senza scheda con un modello; il Salva per tutti dà il nome del token", () => {
  const cards = readFileSync(new URL("../src/initiativeCards.js", import.meta.url), "utf8");
  assert.match(cards, /lookup\?\.monsterModelForItem\(monsterModels, item\)/);
  assert.doesNotMatch(cards, /^import .*monsterModel/m, "loaded only when needed: no spell catalog in the light pages");
  assert.match(cards, /loadInitiativeCard\(item, \{ hydrate: true, registry, monsterModels \}\)/);
  assert.match(cards, /if \(roomSource !== "ignored"\) await updateRoomCards/);
  const modal = readFileSync(new URL("../src/initiative-card-modal.js", import.meta.url), "utf8");
  assert.match(modal, /changed: changed && differs, name: item\?\.name \}/);
});
