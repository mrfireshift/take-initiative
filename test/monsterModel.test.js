// DG-4a of the VTT (its docs/STUDIO_DATI_DI_GIOCO.md, DG-D7 (a)): the monsters' models, one per reference in the GM's
// library, and the adoption of a room's monsters, once, without writing on tokens, registry or room.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRecordDatabase } from "../src/platform/vtt/recordDatabase.js";
import { recordDatabasePlace } from "../src/platform/vtt/recordMigration.js";
import { createMemoryStub } from "../test-support/memoryRecordDatabase.js";
import { isMonsterModel, monsterModelBook, monsterModelFromCard, monsterModelsToAdopt } from "../src/monsterModelCore.js";
import { MONSTER_MODEL_DB_NAME, createMonsterModelStore } from "../src/monsterModelStore.js";
import { adoptMonsterModels, monsterModelTokens } from "../src/monsterModelAdoption.js";

const META = "com.thebigpicture.initiative/meta";
const goblin = (extra = {}) => ({ armorClass: 15, notes: "Furtivo", quickActions: [], monster: { source: "5etools", ref: "Goblin|MM" }, exhaustion: 2, actorProfileId: "a1", updatedAt: 100, ...extra });

test("a model holds a monster's stat block, never the token's own state; only a monster's card with a reference", () => {
  const model = monsterModelFromCard({ name: "Goblin 2", card: goblin(), portrait: "/files/abc", updatedAt: 100 }, 5);
  assert.equal(isMonsterModel(model), true);
  assert.deepEqual([model.key, model.ref, model.name, model.book, model.source, model.portrait, model.edited, model.origin, model.updatedAt],
    ["goblin|mm", "Goblin|MM", "Goblin", "MM", "5etools", "/files/abc", false, "adopted", 100]);
  assert.equal(model.card.armorClass, 15);
  for (const own of ["exhaustion", "actorProfileId", "updatedAt"]) assert.equal(Object.hasOwn(model.card, own), false, own);
  assert.equal(monsterModelFromCard({ name: "Elara", card: { armorClass: 12 } }), null);
  assert.equal(monsterModelFromCard({ name: "X", card: { monster: { source: "manual" } } }), null);
  assert.equal(monsterModelFromCard({ card: goblin(), portrait: "data:image/png;base64,AAA" }).portrait, "");
  assert.equal(monsterModelBook("Strega|testo", "manual"), "");
  assert.equal(monsterModelBook("Strahd von Zarovich|CoS", "5etools"), "COS");
});

test("the monsters to adopt: the newest card per reference, a portrait from any, never a character, never a known one", () => {
  const registry = {
    "asset:https://cdn.example/goblin.webp": { name: "Goblin", profile: goblin({ updatedAt: 100 }), updatedAt: 100 },
    goblin: { name: "Goblin", profile: goblin({ updatedAt: 100 }), updatedAt: 100 },
    orco: { name: "Orco", profile: goblin({ monster: { source: "5etools", ref: "Orc|MM" } }), updatedAt: 50 },
    elara: { name: "Elara", profile: { armorClass: 14 }, updatedAt: 70 },
    vecchio: { name: "Vecchio", profile: goblin({ monster: { source: "5etools", ref: "Bugbear|MM" } }), updatedAt: 10, deleted: true },
  };
  const tokens = [
    { name: "Goblin 3", card: goblin({ armorClass: 17, updatedAt: 300 }), portrait: "" },
    { name: "Lupo", card: goblin({ monster: { source: "5etools", ref: "Wolf|MM" } }), portrait: "/files/wolf", attitude: "pc" },
  ];
  const models = monsterModelsToAdopt({ registry, tokens, known: new Set(["orc|mm"]) }, 1);
  assert.deepEqual(models.map((model) => model.key).sort(), ["goblin|mm"]);
  assert.equal(models[0].card.armorClass, 17);
  assert.equal(models[0].portrait, "https://cdn.example/goblin.webp");
});

test("the scene's tokens as the adoption reads them", () => {
  const items = [
    { id: "1", name: "Goblin", image: { url: "/files/g" }, metadata: { [META]: { initiativeCard: goblin(), attitude: "enemy" } } },
    { id: "2", name: "Albero", metadata: {} },
  ];
  assert.deepEqual(monsterModelTokens(items).map((token) => [token.name, token.portrait, token.attitude]), [["Goblin", "/files/g", "enemy"]]);
});

test("the models' database is the library's in the VTT, and the adoption runs once per room, never over a model", async () => {
  assert.equal(recordDatabasePlace(MONSTER_MODEL_DB_NAME), "library");
  const memory = createMemoryStub();
  const store = createMonsterModelStore({ indexedDB: createRecordDatabase(memory, { placeOf: recordDatabasePlace }) });
  const corrected = { ...monsterModelFromCard({ card: goblin({ armorClass: 20 }) }), edited: true };
  assert.deepEqual(await store.put(corrected), { persisted: true, reason: "" });
  let reads = 0;
  const readRegistry = async () => {
    reads += 1;
    return { registry: { goblin: { name: "Goblin", profile: goblin(), updatedAt: 999 }, orco: { name: "Orco", profile: goblin({ monster: { source: "5etools", ref: "Orc|MM" } }), updatedAt: 5 } } };
  };
  const items = [{ id: "t", name: "Wolf", metadata: { [META]: { initiativeCard: goblin({ monster: { source: "5etools", ref: "Wolf|MM" } }) } } }];
  assert.deepEqual(await adoptMonsterModels({ roomId: "room-1", items, readRegistry, store }), { adopted: 2, already: false });
  assert.deepEqual((await store.list()).map((model) => model.key).sort(), ["goblin|mm", "orc|mm", "wolf|mm"]);
  assert.equal((await store.get("Goblin|MM")).card.armorClass, 20);
  assert.equal((await store.get("goblin|mm")).edited, true);
  // The same room again: nothing read, nothing written.
  assert.deepEqual(await adoptMonsterModels({ roomId: "room-1", items, readRegistry, store }), { adopted: 0, already: true });
  assert.equal(reads, 1);
  // Another campaign shares the library: its own monsters are added, the others kept.
  const again = createMonsterModelStore({ indexedDB: createRecordDatabase(memory, { placeOf: recordDatabasePlace }) });
  assert.equal((await again.list()).length, 3);
  assert.deepEqual(await adoptMonsterModels({ roomId: "room-2", items: [], readRegistry: async () => ({ registry: {} }), store: again }), { adopted: 0, already: false });
  await again.remove("Wolf|MM");
  assert.equal(await again.get("Wolf|MM"), null);
});

test("a registry that cannot be read leaves the room unmarked, to be tried again", async () => {
  const memory = createMemoryStub();
  const store = createMonsterModelStore({ indexedDB: createRecordDatabase(memory, { placeOf: recordDatabasePlace }) });
  await assert.rejects(adoptMonsterModels({ roomId: "r", readRegistry: async () => { throw new Error("rete"); }, store }), /rete/);
  assert.deepEqual(await adoptMonsterModels({ roomId: "r", readRegistry: async () => ({ registry: { goblin: { name: "Goblin", profile: goblin(), updatedAt: 1 } } }), store }),
    { adopted: 1, already: false });
});

test("the background adopts the room's monsters at the GM's opening, without waiting and without writing on the scene", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../src/background.js", import.meta.url), "utf8");
  assert.match(source, /void \(async \(\) => \{\n\s+const \[\{ adoptMonsterModels \}, \{ createMonsterModelStore \}\]/);
  const adoption = readFileSync(new URL("../src/monsterModelAdoption.js", import.meta.url), "utf8");
  assert.doesNotMatch(adoption, /updateItems|setMetadata|saveInitiativeCard/);
});
