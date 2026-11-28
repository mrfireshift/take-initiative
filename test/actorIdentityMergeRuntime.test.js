import assert from "node:assert/strict";
import test from "node:test";
import { mock } from "node:test";
import { ID } from "../src/constants.js";

// Lot R2 of docs/STUDIO_RIUNIRE_IDENTITA.md: what «Riunisci» writes, in order, with Owlbear, the card registry and the
// players' memory simulated.
const calls = [];
mock.module("@owlbear-rodeo/sdk", { exports: { default: {} } });
mock.module("../src/initiativeCards.js", {
  namedExports: {
    mergeInitiativeCardActorIdentity: async (args) => { calls.push(["registry", args]); return { name: "Ezmerelda" }; },
  },
});
mock.module("../src/playerAssignmentMemory.js", {
  namedExports: {
    updatePlayerAssignmentMemory: async (update) => { calls.push(["players", update({})]); return true; },
  },
});
const { mergeActorIdentities } = await import("../src/actorIdentityMerge.js");
const { ACTOR_ARCHIVE_FLAG_KEY } = await import("../src/actorArchiveStore.js");

const META = `${ID}/meta`;
const A = "actor-keep";
const B = "actor-drop";

function harness({ role = "GM", intoSections = {}, fromSections = {} } = {}) {
  const records = new Map([
    [A, { kind: "actor", id: A, roomId: "room", sections: intoSections }],
    [B, { kind: "actor", id: B, roomId: "room", sections: { card: { value: { entry: { name: "Ezmerelda" }, keys: ["asset:ez.png"] } }, ...fromSections } }],
  ]);
  let items = [
    { id: "t1", layer: "CHARACTER", metadata: { [META]: { actorProfileId: B, hp: 0, hpMax: 0, initiativeCard: { actorProfileId: B } } } },
    { id: "t2", layer: "CHARACTER", metadata: { [META]: { actorProfileId: "actor-gunter", hp: 26, hpMax: 41 } } },
  ];
  const store = {
    get: async (_room, _kind, id) => structuredClone(records.get(id) || null),
    writeSection: async (_room, _kind, id, section, value) => {
      calls.push(["archive", id, section, value]);
      records.get(id).sections[section] = { value };
      return { changed: true };
    },
  };
  const obr = {
    player: { getRole: async () => role },
    room: { id: "room" },
    scene: {
      isReady: async () => true,
      items: {
        getItems: async () => structuredClone(items),
        updateItems: async (ids, updater) => {
          calls.push(["tokens", ids]);
          const drafts = structuredClone(items.filter((item) => ids.includes(item.id)));
          updater(drafts);
          items = items.map((item) => drafts.find((draft) => draft.id === item.id) || item);
        },
      },
    },
  };
  return { obr, store, records, items: () => items, notified: [] };
}

test("R2: Riunisci scrive registro, archivio, token, giocatori e poi riallinea la scena", async () => {
  globalThis.localStorage = { getItem: (key) => (key === ACTOR_ARCHIVE_FLAG_KEY ? "1" : null), setItem() {}, removeItem() {} };
  calls.length = 0;
  const h = harness({ intoSections: { card: { value: { entry: {}, keys: [] } } }, fromSections: { vitals: { value: { hp: 31, hpMax: 36 } } } });
  const result = await mergeActorIdentities({ fromId: B, intoId: A, obr: h.obr, store: h.store, notifyDirty: (type) => h.notified.push(type) });
  assert.deepEqual(result, { tokens: 1 });
  assert.deepEqual(calls.map((call) => call[0]), ["registry", "archive", "archive", "tokens", "players"]);
  assert.deepEqual(calls[0][1], { fromId: B, intoId: A, fromKeys: ["asset:ez.png"] });
  assert.deepEqual(calls[1].slice(1), [A, "vitals", { hp: 31, hpMax: 36 }], "A had no hit points: it takes B's");
  assert.deepEqual(calls[2].slice(1), [B, "card", { mergedInto: A }]);
  assert.deepEqual(calls[3][1], ["t1"]);
  const [t1, t2] = h.items();
  assert.deepEqual([t1.metadata[META].actorProfileId, t1.metadata[META].initiativeCard.actorProfileId], [A, A]);
  assert.equal(t2.metadata[META].actorProfileId, "actor-gunter");
  assert.deepEqual(h.notified, ["imported"]);
});

test("R2: solo il GM, con l'archivio acceso e due identità diverse", async () => {
  globalThis.localStorage = { getItem: (key) => (key === ACTOR_ARCHIVE_FLAG_KEY ? "1" : null), setItem() {}, removeItem() {} };
  const player = harness({ role: "PLAYER" });
  await assert.rejects(mergeActorIdentities({ fromId: B, intoId: A, obr: player.obr, store: player.store }), /Solo il GM/);
  await assert.rejects(mergeActorIdentities({ fromId: A, intoId: A, obr: player.obr, store: player.store }), /due identità diverse/);
  globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  const off = harness();
  await assert.rejects(mergeActorIdentities({ fromId: B, intoId: A, obr: off.obr, store: off.store }), /Accendi l'archivio/);
});
