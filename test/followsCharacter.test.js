import assert from "node:assert/strict";
import test, { mock } from "node:test";

// «PNG ricorrente» (docs/STUDIO_RIUNIRE_IDENTITA.md, 29/11): a card with a monster's stat block whose hit points, play
// state and card follow the character across scenes, as a PC's. Without it, decision D1 of the bugfix pass holds.
mock.module("@owlbear-rodeo/sdk", { exports: { default: { onReady() {}, room: { getMetadata: async () => ({}) }, scene: { items: { getItems: async () => [], onChange: () => () => {}, updateItems: async () => {} } } }, buildLabel() {}, buildImage() {}, buildText() {}, buildPath() {}, buildShape() {}, Command: class {} } });
const { FOLLOWS_CHARACTER_FIELD, isActorIdentityCandidate } = await import("../src/actorIdentityCore.js");
const { sanitizeInitiativeCard } = await import("../src/initiativeCards.js");
const { ACTOR_VITALS_ROOM_KEY, createActorVitalsStore } = await import("../src/actorVitalsStore.js");

const META = "com.thebigpicture.initiative/meta";
const statblock = { monster: { source: "manual" } };
const token = (id, { attitude = "ally", card = statblock, hp = 87, hpMax = 87 } = {}) => ({
  id, name: "Ezmerelda d'Avenir", layer: "CHARACTER",
  metadata: { [META]: { actorProfileId: "actor-ezmerelda", attitude, inInitiative: true, hp, hpMax, initiativeCard: card } },
});

test("PNG ricorrente: un alleato con statblock è un personaggio solo con l'interruttore; un PG lo è sempre", () => {
  assert.equal(FOLLOWS_CHARACTER_FIELD, "followsCharacter");
  assert.equal(isActorIdentityCandidate(token("a")), false, "D1 as before");
  assert.equal(isActorIdentityCandidate(token("a", { card: { ...statblock, followsCharacter: true } })), true);
  assert.equal(isActorIdentityCandidate(token("a", { card: { ...statblock, followsCharacter: false } })), false);
  assert.equal(isActorIdentityCandidate(token("a", { attitude: "pc" })), true);
  assert.equal(isActorIdentityCandidate(token("a", { card: { armorClass: 15 } })), true, "a card without a stat block");
});

test("PNG ricorrente: il campo resta sulla scheda che lo ha, solo vero o falso; le altre schede restano come prima", () => {
  assert.equal(sanitizeInitiativeCard({ ...statblock, followsCharacter: true }).followsCharacter, true);
  assert.equal(sanitizeInitiativeCard({ ...statblock, followsCharacter: "sì" }).followsCharacter, false);
  assert.equal(Object.hasOwn(sanitizeInitiativeCard({ ...statblock }), "followsCharacter"), false);
});

async function seededFrom(card) {
  let metadata = { [ACTOR_VITALS_ROOM_KEY]: { schemaVersion: 1, actors: {} } };
  const items = [token("t1", { card })];
  const store = createActorVitalsStore({
    api: { getMetadata: async () => structuredClone(metadata), setMetadata: async (update) => { metadata = { ...metadata, ...structuredClone(update) }; } },
    itemsApi: { getItems: async () => structuredClone(items), updateItems: async (ids, updater) => updater(items.filter((item) => ids.includes(item.id))) },
    storage: { getItem: () => null, setItem() {}, removeItem() {} },
    now: () => 5000,
    getSceneEpoch: () => 1,
    isSceneEpochCurrent: () => true,
    subscribeItems: () => () => {},
    subscribeEpoch: () => () => {},
    logger: null,
    setTimer: () => {},
  });
  await store.start({ authority: "GM" });
  return metadata[ACTOR_VITALS_ROOM_KEY].actors["actor-ezmerelda"] || null;
}

test("PNG ricorrente: con l'interruttore lo store dei PF prende i PF dal token; senza, come prima, no", async () => {
  const seeded = await seededFrom({ ...statblock, followsCharacter: true });
  assert.deepEqual([seeded?.hp, seeded?.hpMax, seeded?.updatedAt], [87, 87, 1]);
  assert.equal(await seededFrom(statblock), null);
});
