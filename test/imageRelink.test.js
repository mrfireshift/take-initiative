import { test } from "node:test";
import assert from "node:assert/strict";
import { createActorArchiveStore } from "../src/actorArchiveStore.js";
import { createVersionedIndexedDB } from "../test-support/fakeVersionedIndexedDb.js";
import { ID } from "../src/constants.js";
import { packInitiativeCardRegistryForRoom, unpackInitiativeCardRegistryFromRoom } from "../src/initiativeCardRegistryCore.js";
import { performImageRelink, prepareImageRelinkEdits } from "../src/platform/vtt/imageRelinkCore.js";

const from = "/files/" + "a".repeat(64), to = "/files/" + "b".repeat(64);
const hp = ID + "/hpMemory", factions = ID + "/factionRegistry", cards = ID + "/initiativeCards", meta = ID + "/meta";
const name = "Dars", hpKey = name + "||" + from, newHpKey = name + "||" + to, card = "asset:" + from, newCard = "asset:" + to;
const hitPoints = { hp: 19, hpMax: 26, t: 9 };
const faction = { attitude: "pc", name, updatedAt: 12 };
const savedImage = { url: from, mime: "image/png", width: 256, height: 128 };
const registry = { [card]: { name, updatedAt: 5, profile: {} }, "name:dars": { sameAs: card, updatedAt: 4 } };
const request = { roomId: "one", pair: { from, to }, targets: [
  { col: "room", id: "room", metadata: { [hp]: { [hpKey]: hitPoints }, [factions]: { [from]: faction }, [cards]: packInitiativeCardRegistryForRoom(registry) } },
  { col: "item", id: "transformed", metadata: { [meta]: { hp: 7, transformationTokenBefore: { image: savedImage } } } },
] };

test("LA-RL-2: hit point and faction keys move, card aliases follow, and transformations keep their saved geometry", () => {
  const result = prepareImageRelinkEdits(request);
  assert.equal(result.ok, true);
  const edits = Object.fromEntries(result.edits.map((edit) => [edit.key, edit.value]));
  assert.deepEqual(edits[hp], { [newHpKey]: hitPoints });
  assert.deepEqual(edits[factions], { [to]: faction });
  const unpacked = unpackInitiativeCardRegistryFromRoom(edits[cards]);
  assert.ok(unpacked[newCard]);
  assert.equal(unpacked["name:dars"].sameAs, newCard);
  assert.deepEqual(edits[meta], { hp: 7, transformationTokenBefore: { image: { ...savedImage, url: to, mime: "image/webp" } } });
  const second = prepareImageRelinkEdits({ ...request, targets: [{ col: "room", id: "room", metadata: edits }] });
  assert.deepEqual(second, { ok: true, edits: [] });
});

test("LA-RL-2: conflicting keys and malformed addresses defer the file", () => {
  const conflict = { ...request, targets: [{ col: "room", id: "room", metadata: { [hp]: { [hpKey]: hitPoints, [newHpKey]: { ...hitPoints, hp: 2 } } } }] };
  assert.equal(prepareImageRelinkEdits(conflict).ok, false);
  assert.equal(prepareImageRelinkEdits({ ...request, pair: { from: "https://outside.test" + from, to } }).ok, false);
});

test("LA-RL-2: local HP and archive aliases survive retries and a failed archive write defers the file", async () => {
  const values = new Map([[hp + "/local", JSON.stringify({ [hpKey]: hitPoints })]]);
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const store = createActorArchiveStore({ indexedDB: createVersionedIndexedDB() });
  await store.writeSection("one", "card-key", card, "card", { keys: [card] }, { name });
  const deps = { storage, store, roomId: () => "one" };
  assert.equal((await performImageRelink(request, deps)).ok, true);
  assert.equal((await performImageRelink(request, deps)).ok, true);
  assert.deepEqual(JSON.parse(values.get(hp + "/local")), { [hpKey]: hitPoints });
  assert.deepEqual((await store.get("one", "card-key", newCard)).sections.card.value.keys, [newCard]);
  assert.deepEqual((await store.get("one", "card-key", card)).sections.card.value.keys, [card]);

  await store.remove("one", "card-key", newCard);
  assert.equal((await performImageRelink(request, { ...deps, store: { ...store, updateRoomCards: async () => { throw Error("offline"); } } })).ok, false);
});

test("LA-RL-2: a card alias cannot claim the portrait already owned by another archived actor", async () => {
  const values = new Map();
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const actors = [
    { kind: "actor", id: "dars", name, sections: { card: { value: { keys: [card] } } } },
    { kind: "actor", id: "other", name: "Altra scheda", sections: { card: { value: { keys: [newCard] } } } },
  ];
  let writes = 0;
  const store = { updateRoomCards: async (_room, update) => { writes += update(actors).length; } };
  const result = await performImageRelink(request, { storage, store, roomId: () => "one" });
  assert.equal(result.ok, false);
  assert.equal(writes, 0);
});

test("LA-RL-2: a local-only fallback becomes a key of this campaign, and differing data defer the file", async () => {
  const values = new Map([[hp + "/local", JSON.stringify({ [hpKey]: hitPoints })]]);
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: () => assert.fail("Global registry must not change") };
  const store = { updateRoomCards: async (_room, update) => { update([]); } };
  const deps = { storage, store, roomId: () => "one" };
  const emptyRoom = { ...request, targets: [{ col: "room", id: "room", metadata: {} }] };
  const edited = await performImageRelink(emptyRoom, deps);
  assert.deepEqual(edited, { ok: true, edits: [{ col: "room", id: "room", key: hp, value: { [newHpKey]: hitPoints } }] });
  const conflicting = { ...emptyRoom, targets: [{ col: "room", id: "room", metadata: { [hp]: { [hpKey]: { ...hitPoints, hp: 2 } } } }] };
  assert.equal((await performImageRelink(conflicting, deps)).ok, false);
});

test("LA-RL-2: a packed registry migrates the VTT origin and defers ambiguous absolute keys", () => {
  const origin = "https://vtt.example";
  const packed = packInitiativeCardRegistryForRoom({ ["asset:" + origin + from]: { name, updatedAt: 4, profile: {} } });
  const targets = [{ col: "room", id: "room", metadata: { [cards]: packed } }];
  assert.equal(prepareImageRelinkEdits({ ...request, targets }).ok, false);
  const moved = prepareImageRelinkEdits({ ...request, pair: { from, to, origin }, targets });
  assert.equal(moved.ok, true);
  assert.ok(unpackInitiativeCardRegistryFromRoom(moved.edits[0].value)["asset:" + origin + to]);
});

test("LA-RL-2: the copy may already be a room alias for the original card", () => {
  const targets = [{ col: "room", id: "room", metadata: { [cards]: { ...registry, [newCard]: { sameAs: card, updatedAt: 5 } } } }];
  const moved = prepareImageRelinkEdits({ ...request, targets });
  assert.equal(moved.ok, true);
  assert.deepEqual(moved.edits[0].value, { "name:dars": { sameAs: newCard, updatedAt: 4 }, [newCard]: registry[card] });
});

test("LA-RL-2: the old local fallback is ignored when the actor archive is authoritative", async () => {
  const storage = { getItem: () => assert.fail("Archived campaigns do not read global fallbacks") };
  const store = { updateRoomCards: async (_room, update) => { update([]); } };
  const answer = await performImageRelink(request, { roomId: () => "one", store, storage, useLocalFallbacks: false });
  assert.equal(answer.ok, true);
});

test("LA-RL-2: a room card cannot take over a portrait being migrated from the archive", async () => {
  const storage = { getItem: () => null };
  const store = { updateRoomCards: async (_room, update) => { assert.equal(update([
    { kind: "actor", id: "dars", name, sections: { card: { value: { keys: [card], entry: { name, updatedAt: 4, profile: { actorProfileId: "dars" } } } } } },
  ]).length, 0); } };
  const targets = [{ col: "room", id: "room", metadata: { [cards]: {
    [newCard]: { name: "Altra scheda", updatedAt: 12, profile: { actorProfileId: "other" } },
  } } }];
  assert.equal((await performImageRelink({ ...request, targets }, { storage, store, roomId: () => "one" })).ok, false);
});

// ET-5 of the VTT (docs/STUDIO_5ETOOLS_LOCALE.md): a token's 5eTools portrait on GitHub moves to the campaign's file.
const github = "https://raw.githubusercontent.com/5etools-mirror-3/5etools-img/main/bestiary/tokens/MM/Goblin.webp";
test("ET-5: a 5eTools portrait on GitHub moves to the campaign's file, with memory, factions, cards and pills", () => {
  const goblin = "Goblin", hpOld = goblin + "||" + github, hpNew = goblin + "||" + to;
  const pill = { active: true, mechanics: { transformation: { kind: "wildShape", portrait: { url: github, width: 280, height: 280, mime: "image/webp" } } } };
  const query = { roomId: "one", pair: { from: github, to }, targets: [
    { col: "room", id: "room", metadata: {
      [hp]: { [hpOld]: hitPoints }, [factions]: { [github]: faction },
      [cards]: packInitiativeCardRegistryForRoom({ ["asset:" + github]: { name: goblin, updatedAt: 5, profile: {} } }),
    } },
    { col: "item", id: "druid", metadata: { [meta]: { conditions: [pill], transformationTokenBefore: { image: savedImage } } } },
  ] };
  const result = prepareImageRelinkEdits(query);
  assert.equal(result.ok, true);
  const edits = Object.fromEntries(result.edits.map((edit) => [edit.key, edit.value]));
  assert.deepEqual(edits[hp], { [hpNew]: hitPoints });
  assert.deepEqual(edits[factions], { [to]: faction });
  assert.ok(unpackInitiativeCardRegistryFromRoom(edits[cards])["asset:" + to]);
  assert.equal(edits[meta].conditions[0].mechanics.transformation.portrait.url, to);
  assert.equal(edits[meta].conditions[0].mechanics.transformation.kind, "wildShape");
  assert.deepEqual(edits[meta].transformationTokenBefore, { image: savedImage });
  assert.deepEqual(prepareImageRelinkEdits({ ...query, targets: [{ col: "room", id: "room", metadata: edits }] }), { ok: true, edits: [] });
});

test("ET-5: only GitHub's 5eTools tokens may be the old address, and the new one is always a campaign file", () => {
  assert.equal(prepareImageRelinkEdits({ roomId: "one", pair: { from: "https://example.test/Goblin.webp", to }, targets: [] }).ok, false);
  assert.equal(prepareImageRelinkEdits({ roomId: "one", pair: { from: github, to: github.replace("MM", "MPMM") }, targets: [] }).ok, false);
  assert.equal(prepareImageRelinkEdits({ roomId: "one", pair: { from: github, to }, targets: [] }).ok, true);
});
