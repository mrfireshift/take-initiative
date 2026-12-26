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

test("LA-43: preview is private, reusable and deterministic, saving never replaces a namesake", async () => {
  const text = `Frost Raider
Medium humanoid (human), chaotic evil
Armor Class 14 (hide armor)
Hit Points 32 (5d8 + 10)
Speed 30 ft.
STR DEX CON INT WIS CHA
16 (+3) 12 (+1) 14 (+2) 9 (-1) 11 (+0) 10 (+0)
Senses passive Perception 10
Languages Common
Challenge 1 (200 XP)
Actions
Handaxe. Melee Weapon Attack: +5 to hit, reach 5 ft., one target. Hit: 6 (1d6 + 3) slashing damage.`;
  const saved = [];
  const call = request => answer(request, () => saved, null, { save(model, record) {
    assert.equal(record.key, model.key);
    saved.push(model);
    return "saved";
  } });
  assert.ok((await call({ type: "parseText", text: "???" })).error);
  const request = { type: "parseText", text };
  const { value } = await call(request);
  assert.ok(value);
  const {legacySheetDraft}=await import("../src/assetMonsterCards.js");
  const draft=legacySheetDraft(value);
  assert.equal(draft.mode,"new");
  assert.deepEqual(draft.row.text,value.text);
  assert.equal(legacySheetDraft({...value,key:"other"}),null);
  assert.equal(saved.length,0);
  assert.deepEqual((await call(request)).value, value);
  assert.equal(value.card.armorClass, 14);
  assert.ok(value.card.quickActions.some(action => action.label === "Handaxe"));
  const plan = await call({ type: "prepare", models: [value], tokens: [{ id: "one", index: 0 }] });
  assert.equal(plan.entries[0].meta.hp, 32);
  const save = { type: "saveText", text, key: value.key };
  assert.equal(await call({ ...save, key: "wrong" }), null);
  assert.equal(saved.length, 0);
  assert.equal((await call(save)).status, "saved");
  assert.equal((await call({ ...save, text: text.replace("14 (hide", "18 (hide") })).status, "exists");
  assert.equal(saved.length, 1);
  assert.equal(saved[0].card.armorClass, 14);
});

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
