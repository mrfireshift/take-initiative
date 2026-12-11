import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { createVersionedIndexedDB } from "../test-support/fakeVersionedIndexedDb.js";
import { CONTRACT_MAJOR } from "../src/platform/vtt/hostContractCore.js";

// DG-0 of the VTT (its docs/STUDIO_DATI_DI_GIOCO.md, DG-D6 (a)): in the VTT's GM window with the server's memory the
// actor archive is always on, with no outside server (PHP archive, library); the monsters' cards of the browser's old
// copy come into the campaign's archive once. On Owlbear, and in the VTT's other windows, the browser's switch decides.
const ID = "com.thebigpicture.initiative";
const FLAG_KEY = `${ID}/actor-archive`;
const SERVER_KEY = `${ID}/actor-archive/server`;
const LOCAL_KEY = `${ID}/initiativeCards/local`;
const MARK = "take-initiative-vtt/monster-cards-moved/room-a";
const clone = (value) => (value === undefined ? undefined : structuredClone(value));
const room = { metadata: {} };
const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => (storage.has(key) ? storage.get(key) : null),
  setItem: (key, value) => { storage.set(key, String(value)); },
  removeItem: (key) => { storage.delete(key); },
};
globalThis.indexedDB = createVersionedIndexedDB();
const builder = () => new Proxy({}, { get: (target, key) => (key === "build" ? () => ({ id: "built" }) : () => target) });
mock.module("@owlbear-rodeo/sdk", {
  namedExports: {
    buildLabel: builder, buildImage: builder, buildPath: builder, buildText: builder, buildShape: builder,
    Command: class Command {},
  },
  defaultExport: {
    onReady() {},
    player: { id: "gm", getRole: async () => "GM", getId: async () => "gm" },
    room: {
      id: "room-a",
      getMetadata: async () => clone(room.metadata),
      setMetadata: async (update) => { room.metadata = { ...room.metadata, ...clone(update) }; },
      onMetadataChange: () => () => {},
    },
    scene: { isReady: async () => true, onReadyChange: () => () => {}, items: { getItems: async () => [] } },
    notification: { show: async () => {} },
    broadcast: { onMessage: () => () => {}, sendMessage: async () => {} },
  },
});

const obr = await import("../src/platform/obr/index.js");
const vtt = await import("../src/platform/vtt/index.js");
const { actorArchiveStatusText } = await import("../src/actorArchivePanel.js");

const SERVER = { url: "https://archive.example/archivio.php", key: "k".repeat(40) };
const goblin = { name: "Goblin", updatedAt: 200, profile: { ac: 15, monster: { source: "5etools", ref: "goblin|mm" } } };
const orc = { name: "Orc", updatedAt: 100, profile: { ac: 13, monster: { source: "5etools", ref: "orc|mm" } } };
const lyra = { name: "Lyra", updatedAt: 300, profile: { ac: 16 } };

test("Owlbear: no policy, nothing to bring; the switch and the server stay the browser's", async () => {
  assert.equal(obr.actorArchivePolicy(), null);
  let asked = 0;
  assert.equal(await obr.bringLocalMonsterCards({ roomId: "room-a", adopt: async () => { asked += 1; return 3; } }), 0);
  assert.equal(asked, 0);
  const { actorArchiveEnabled, actorArchiveExternalServerAllowed } = await import("../src/actorArchiveStore.js");
  const { readActorArchiveServer } = await import("../src/actorArchiveConfig.js");
  storage.set(SERVER_KEY, JSON.stringify(SERVER));
  assert.equal(actorArchiveEnabled(), false);
  assert.equal(actorArchiveExternalServerAllowed(), true);
  assert.deepEqual(readActorArchiveServer(), SERVER);
  storage.set(FLAG_KEY, "1");
  assert.equal(actorArchiveEnabled(), true);
  storage.delete(FLAG_KEY);
  storage.delete(SERVER_KEY);
});

test("the VTT's layer: always on without outside server only where the host offers the server's memory", async () => {
  const restore = globalThis.window;
  try {
    globalThis.window = { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.22`, sdk: {}, capabilities: { serverStorage: true } } };
    assert.equal(vtt.actorArchivePolicy(), null, "no memory: the table, a player");
    assert.equal(await vtt.bringLocalMonsterCards({ roomId: "room-a", adopt: async () => 1 }), 0);
    globalThis.window.__tivttHost.memory = { open: async () => ({}) };
    assert.deepEqual(vtt.actorArchivePolicy(), { alwaysOn: true, externalServer: false });

    // Once per campaign and browser; a failure leaves no mark, so the next start tries again.
    await assert.rejects(vtt.bringLocalMonsterCards({ roomId: "room-a", adopt: async () => { throw new Error("archive down"); } }), /archive down/);
    assert.equal(storage.get(MARK), undefined);
    let asked = 0;
    assert.equal(await vtt.bringLocalMonsterCards({ roomId: "room-a", adopt: async () => { asked += 1; return 2; } }), 2);
    assert.ok(storage.get(MARK));
    assert.equal(await vtt.bringLocalMonsterCards({ roomId: "room-a", adopt: async () => { asked += 1; return 2; } }), 0);
    assert.equal(asked, 1);
    assert.equal(await vtt.bringLocalMonsterCards({ roomId: "", adopt: async () => 1 }), 0);
  } finally {
    storage.delete(MARK);
    if (restore === undefined) delete globalThis.window;
    else globalThis.window = restore;
  }
});

test("the monsters of the old copy come into this room's archive, never the characters, never over a newer card", async () => {
  const { adoptLocalMonsterCardsIntoArchive, readInitiativeCardRegistry } = await import("../src/initiativeCards.js");
  const { createActorArchiveStore } = await import("../src/actorArchiveStore.js");
  storage.set(LOCAL_KEY, JSON.stringify({ goblin, orc, lyra }));
  // Archive off (Owlbear's default): nothing to do.
  assert.equal(await adoptLocalMonsterCardsIntoArchive(), 0);

  storage.set(FLAG_KEY, "1");
  // The archive already holds a newer Orc: it stays.
  const newerOrc = { ...orc, updatedAt: 500, profile: { ac: 14, monster: orc.profile.monster } };
  const store = createActorArchiveStore();
  const { withLocalActorArchiveSection } = await import("../src/actorArchiveCore.js");
  await store.update("room-a", "card-key", "orc", (record) => withLocalActorArchiveSection(record, "card", { entry: newerOrc }, { name: "Orc" }).record);

  assert.equal(await adoptLocalMonsterCardsIntoArchive(), 1);
  const { registry } = await readInitiativeCardRegistry();
  assert.equal(registry.goblin?.profile?.ac, 15, "the Goblin is found by name with the old copy retired");
  assert.equal(registry.orc?.profile?.ac, 14, "the archive's newer Orc stays");
  assert.equal(registry.lyra, undefined, "a character of the old copy stays out: the copy holds every room's");
  // A second time there is nothing left to bring.
  assert.equal(await adoptLocalMonsterCardsIntoArchive(), 0);
  storage.delete(FLAG_KEY);
});

test("the options' line of an archive the VTT keeps on", () => {
  assert.equal(actorArchiveStatusText({ enabled: true, server: null, status: null, alwaysOn: true }), "Sempre acceso, sul server del VTT.");
  assert.match(actorArchiveStatusText({ enabled: true, server: null, status: null }), /^Acceso senza server/);
});
