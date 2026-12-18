import { test, mock } from "node:test";
import assert from "node:assert/strict";

mock.module("@owlbear-rodeo/sdk", { exports: {
  default: { onReady() {} }, buildLabel() {}, buildText() {}, buildImage() {}, buildPath() {}, buildShape() {}, Command: class {},
} });
const { assetMonsterAnswer: answer } = await import("../src/assetMonsterCards.js");
const { ACTOR_META_KEY: META } = await import("../src/actorIdentityCore.js");
const { monsterModelIndex, monsterModelTokenTargets } = await import("../src/monsterModelCore.js");
const { monsterStatblockTextRecord } = await import("../src/monsterStatblockTextCore.js");
const { planHydratedMonsterExtras } = await import("../src/monsterHydrationExtrasCore.js");
const { initiativeCardRegistryKeys, findInitiativeCardRegistryEntry } = await import("../src/initiativeCardRegistryCore.js");
const { loadInitiativeCard } = await import("../src/initiativeCards.js");
const { monsterNamesakes } = await import("../src/monsterHitPointsImportCore.js");

const key = "guard|mm";
const card = { actorProfileId: "actor_old", armorClass: 16, exhaustion: 3, notes: "GM", quickActions: [],
  monster: { ref: "Guard|MM", source: "5etools", tokenSize: "large", hitPoints: { value: 30 }, legendary: { actions: 3 } } };
const exported = () => answer({ type: "export", key }, async () => [{ key, ref: card.monster.ref, card }],
  async ref => monsterStatblockTextRecord({ ref, text: "Private text" }));

test("LA-38: independent instances, read-only offline preview and no namesake or size hydration", async () => {
  const { value } = await exported();
  assert.equal(value.card.actorProfileId, undefined);
  assert.equal(value.card.exhaustion, undefined);
  const snapshot = JSON.parse(JSON.stringify(value));
  const preview = await answer({ type: "preview", value: snapshot });
  assert.equal(preview.cells, 2);
  assert.ok(preview.lines.includes("Private text"));
  const tokens = ["a", "b"].map(id => ({ id, index: 0 }));
  const { entries } = await answer({ type: "prepare", models: [snapshot], tokens });
  assert.doesNotMatch(JSON.stringify(entries), /Private text|actor_old/);
  const [a, b] = entries.map(({ id, meta }) => ({ id, layer: "CHARACTER", name: "Guard", image: { url: "same" }, metadata: { [META]: meta } }));
  const one = a.metadata[META], two = b.metadata[META];
  assert.notEqual(one.actorProfileId, two.actorProfileId);
  assert.equal(one.initiativeCard.actorProfileId, one.actorProfileId);
  assert.equal(one.hp, 30);
  assert.equal(one.hpMax, 30);
  assert.equal(one.inInitiative, undefined);
  one.hp = 0;
  one.legendary.current = 0;
  assert.equal(two.hp, 30);
  assert.equal(two.legendary.current, 3);
  assert.deepEqual(snapshot, value);
  const normal = { ...a, id: "c", metadata: {} };
  const registry = Object.fromEntries(initiativeCardRegistryKeys(normal).map(k =>
    [k, { name: normal.name, profile: { ...card, armorClass: 19 }, updatedAt: Date.now() + 1000 }]));
  assert.equal(findInitiativeCardRegistryEntry(registry, a), null);
  assert.ok(findInitiativeCardRegistryEntry(registry, normal));
  assert.notDeepEqual(initiativeCardRegistryKeys(a), initiativeCardRegistryKeys(b));
  const read = await loadInitiativeCard(a, { registry, hydrate: true, monsterModels: monsterModelIndex([]) });
  assert.equal(read.armorClass, 16);
  assert.equal(read.actorProfileId, one.actorProfileId);
  const items = [a, b, normal];
  assert.deepEqual(monsterNamesakes(items, a.id), []);
  assert.deepEqual(monsterNamesakes(items, normal.id), []);
  assert.deepEqual(monsterModelTokenTargets(items, a.id, card), [b]);
  const plan = planHydratedMonsterExtras({ items, hydratedIds: ["a", "b"] });
  assert.deepEqual([plan.sizes, plan.hitPoints.updates, plan.legendary], [[], [], []]);
});

test("LA-38: invalid input never produces a partial batch", async () => {
  const { value } = await exported();
  assert.equal(await answer({ type: "export", key }, async () => []), null);
  for (const bad of [{ ...value, version: 2 }, { ...value, key: "wrong" }, { ...value, text: { ...value.text, key: "other" } }]) {
    assert.equal(await answer({ type: "preview", value: bad }), null);
  }
  const token = { id: "one", index: 0 };
  for (const tokens of [[], [token, token], [token, { id: "two", index: 2 }], Array.from({ length: 65 }, (_, i) => ({ id: String(i), index: 0 }))]) {
    assert.equal(await answer({ type: "prepare", models: [value], tokens }), null);
  }
});
