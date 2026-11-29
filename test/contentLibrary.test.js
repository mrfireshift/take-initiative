import test from "node:test";
import assert from "node:assert/strict";
import { createVersionedIndexedDB } from "../test-support/fakeVersionedIndexedDb.js";
import { createArchiveServerReference } from "../test-support/archiveServerReference.js";
import { createActorArchiveStore } from "../src/actorArchiveStore.js";
import {
  CONTENT_LIBRARY_CHANNEL,
  CONTENT_LIBRARY_SPACE,
  contentLibraryEnabled,
  contentLibraryErrorText,
  contentLibraryPrefersLocal,
  statblocksToKeep,
  statblocksToSend,
} from "../src/contentLibraryCore.js";
import { contentLibraryStatusText } from "../src/contentLibraryPanel.js";
import { mountContentLibrarySync } from "../src/contentLibrarySyncRuntime.js";
import { monsterStatblockTextRecord } from "../src/monsterStatblockTextCore.js";
import { createMonsterStatblockTextStore } from "../src/monsterStatblockTextStore.js";
import { createMonsterStatblockTextLoader } from "../src/monsterStatblockTextLoader.js";

// La libreria dei contenuti (docs/STUDIO_LIBRERIA_CONTENUTI.md), lotti L2 e L5: the GM's two computers, each with its own
// deposit of stat blocks and working archive, and the archive server (the reference, in memory) between them.
const KEY = "chiave-di-prova-lunga-almeno-trentadue-caratteri";
const SERVER = { url: "https://archivio.test/archivio.php", key: KEY };
const statblock = (ref, savedAt, text = `${ref} di prova.`) => monsterStatblockTextRecord({ ref, name: ref.split("|")[0], text }, savedAt);

function computer(server, { enabled = true, fetch = null } = {}) {
  const indexedDB = createVersionedIndexedDB();
  const statblocks = createMonsterStatblockTextStore({ indexedDB });
  const store = createActorArchiveStore({ indexedDB });
  const statuses = [];
  const notices = [];
  const calls = [];
  const flag = { on: enabled };
  const mirror = mountContentLibrarySync({
    obr: { notification: { show: async (message) => { notices.push(message); } } },
    store,
    statblocks,
    fetch: async (address, options) => {
      calls.push(new URL(address).searchParams.get("room"));
      return (fetch || server.fetch)(address, options);
    },
    enabled: () => flag.on,
    readServer: () => SERVER,
    writeStatus: (status) => statuses.push(status),
    host: null,
    // The rounds are started by the test.
    setTimer: () => null,
    clearTimer: () => {},
  });
  return {
    statblocks, store, statuses, notices, calls, flag,
    sync: () => mirror.syncNow(),
    stop: () => mirror.stop(),
    keys: async () => (await statblocks.list()).map((record) => record.key).sort(),
    savedAt: async (ref) => (await statblocks.list()).find((record) => record.key === ref)?.savedAt,
  };
}

test("L5: alla prima sincronizzazione i due computer finiscono con l'unione dei loro statblock", async () => {
  const server = createArchiveServerReference({ key: KEY });
  const laptop = computer(server);
  const workstation = computer(server);
  for (let index = 0; index < 14; index += 1) await laptop.statblocks.put(statblock(`mostro ${index}|mm`, 1000 + index));
  for (const ref of ["goblin warrior|xmm", "intellect devourer|xmm", "shadow|mm"]) await workstation.statblocks.put(statblock(ref, 500));

  const first = await laptop.sync();
  assert.deepEqual([first.ok, first.pushed, first.pending, first.statblocks], [true, 14, 0, 14]);
  const second = await workstation.sync();
  assert.deepEqual([second.ok, second.pushed, second.pulled, second.kept, second.statblocks], [true, 3, 14, 14, 17]);
  const third = await laptop.sync();
  assert.deepEqual([third.ok, third.pulled, third.kept, third.statblocks], [true, 3, 3, 17]);
  assert.equal((await laptop.keys()).length, 17);
  assert.deepEqual(await laptop.keys(), await workstation.keys());
  // A round with nothing new reads and writes nothing.
  const idle = await laptop.sync();
  assert.deepEqual([idle.pulled, idle.pushed, idle.kept], [0, 0, 0]);
  assert.deepEqual(laptop.statuses.at(-1), { at: laptop.statuses.at(-1).at, ok: true, error: "", pending: 0, pulled: 0, pushed: 0, kept: 0, statblocks: 17 });
  // Only the library's space is ever asked: no room of a campaign.
  assert.ok([...laptop.calls, ...workstation.calls].every((room) => room === CONTENT_LIBRARY_SPACE));
  laptop.stop();
  workstation.stop();
});

test("L5: vince lo statblock più recente, anche quando i due computer lo cambiano prima di allinearsi", async () => {
  const server = createArchiveServerReference({ key: KEY });
  const laptop = computer(server);
  const workstation = computer(server);
  await laptop.statblocks.put(statblock("orco|mm", 200, "Orco vecchio."));
  await laptop.sync();
  // Reimported on the workstation, which never saw the old one: it goes up and comes back to the laptop.
  await workstation.statblocks.put(statblock("orco|mm", 300, "Orco nuovo."));
  await workstation.sync();
  await laptop.sync();
  assert.equal(await laptop.savedAt("orco|mm"), 300);
  assert.equal(await workstation.savedAt("orco|mm"), 300);

  // Both change it before a round: the workstation sends first, the laptop's is newer and wins at its 409.
  await workstation.statblocks.put(statblock("orco|mm", 400, "Orco della workstation."));
  await laptop.statblocks.put(statblock("orco|mm", 500, "Orco del laptop."));
  await workstation.sync();
  const kept = await laptop.sync();
  assert.equal(kept.ok, true);
  assert.equal(kept.pending, 0);
  await workstation.sync();
  assert.equal(await workstation.savedAt("orco|mm"), 500);
  assert.equal((await workstation.statblocks.get("orco|mm")).data, "Orco del laptop.");

  // An older copy never covers a newer one: a computer that kept 500 does not take 450 back.
  await workstation.statblocks.put(statblock("orco|mm", 450, "Orco tornato indietro."));
  assert.equal(statblocksToSend(await workstation.statblocks.list(), await workstation.store.list(CONTENT_LIBRARY_SPACE)).length, 0);
  laptop.stop();
  workstation.stop();
});

test("L5: con la libreria spenta non parte nessuna richiesta e niente cambia", async () => {
  const server = createArchiveServerReference({ key: KEY });
  const laptop = computer(server, { enabled: false });
  await laptop.statblocks.put(statblock("goblin|mm", 100));
  assert.equal(await laptop.sync(), null);
  assert.deepEqual([laptop.calls, laptop.statuses, laptop.notices], [[], [], []]);
  assert.deepEqual(await laptop.store.list(CONTENT_LIBRARY_SPACE), []);
  assert.equal(contentLibraryEnabled({ getItem: () => null }), false);
  assert.equal(contentLibraryEnabled({ getItem: () => "1" }), true);
  laptop.stop();
});

test("L5: uno script vecchio lascia tutto in questo browser, lo dice e avvisa una volta sola", async () => {
  const old = createArchiveServerReference({ key: KEY, library: false });
  const laptop = computer(old);
  await laptop.statblocks.put(statblock("goblin|mm", 100));
  const first = await laptop.sync();
  await laptop.sync();
  assert.equal(first.ok, false);
  assert.equal(laptop.statuses.at(-1).error, "Il server dell'archivio va aggiornato: reinstalla lo script.");
  assert.equal(laptop.notices.length, 1);
  assert.match(laptop.notices[0], /va aggiornato/);
  assert.deepEqual(await laptop.keys(), ["goblin|mm"], "the deposit keeps its stat block");
  assert.equal((await laptop.store.listPending(CONTENT_LIBRARY_SPACE)).length, 1, "the outbox waits for the new script");
  laptop.stop();
});

test("L5: un server irraggiungibile non toglie niente e il giro dopo manda tutto", async () => {
  const server = createArchiveServerReference({ key: KEY });
  let down = true;
  const laptop = computer(server, { fetch: async (address, options) => {
    if (down) throw new TypeError("Failed to fetch");
    return server.fetch(address, options);
  } });
  await laptop.statblocks.put(statblock("goblin|mm", 100));
  const failed = await laptop.sync();
  assert.deepEqual([failed.ok, laptop.statuses.at(-1).error], [false, "Server non raggiungibile."]);
  down = false;
  const back = await laptop.sync();
  assert.deepEqual([back.ok, back.pushed, back.pending], [true, 1, 0]);
  laptop.stop();
});

test("L5: putIfNewer scrive solo ciò che manca o è più recente", async () => {
  const statblocks = createMonsterStatblockTextStore({ indexedDB: createVersionedIndexedDB() });
  assert.equal((await statblocks.putIfNewer(statblock("goblin|mm", 200))).written, true);
  assert.equal((await statblocks.putIfNewer(statblock("goblin|mm", 100, "Più vecchio."))).written, false);
  assert.equal((await statblocks.putIfNewer(statblock("goblin|mm", 200, "Stessa data."))).written, false);
  assert.equal((await statblocks.get("goblin|mm")).data, "goblin|mm di prova.");
  assert.equal((await statblocks.putIfNewer(statblock("goblin|mm", 300, "Più recente."))).written, true);
  assert.equal((await statblocks.get("goblin|mm")).data, "Più recente.");
  await assert.rejects(() => statblocks.putIfNewer({ key: "x" }), /non valido/);
});

test("L5: un import salvato dal caricatore avvisa lo sfondo sul canale della libreria", async () => {
  const listener = new BroadcastChannel(CONTENT_LIBRARY_CHANNEL);
  const received = new Promise((resolve) => { listener.onmessage = (event) => resolve(event.data); });
  const loader = createMonsterStatblockTextLoader({ store: createMonsterStatblockTextStore({ indexedDB: createVersionedIndexedDB() }) });
  assert.equal((await loader.put(statblock("goblin|mm", 100))).persisted, true);
  assert.deepEqual(await received, { type: "statblock" });
  listener.close();
});

test("L2: regola della data, errori tradotti e riga di stato", () => {
  assert.equal(contentLibraryPrefersLocal("item", { savedAt: 2 }, { savedAt: 1 }), true);
  assert.equal(contentLibraryPrefersLocal("item", { savedAt: 1 }, { savedAt: 1 }), false, "same date: the server's");
  assert.equal(contentLibraryPrefersLocal("item", { updatedAt: 5 }, { updatedAt: 9 }), false);
  assert.equal(contentLibraryPrefersLocal("card", { savedAt: 2 }, { savedAt: 1 }), false);
  assert.equal(contentLibraryErrorText("actor-archive-server-401: chiave mancante o sbagliata"), "La chiave del server non è quella giusta.");
  assert.equal(contentLibraryErrorText("actor-archive-server-413: valore assente o troppo grande"), "Uno statblock è troppo grande per il server.");
  assert.equal(contentLibraryErrorText("actor-archive-server-500: cartella"), "Errore del server 500: cartella");
  const keep = statblocksToKeep([{ kind: "statblock", id: "a|mm", sections: { item: { value: statblock("a|mm", 9) } } },
    { kind: "statblock", id: "b|mm", sections: { item: { value: { key: "b|mm" } } } },
    { kind: "buff", id: "c", sections: { item: { value: statblock("c|mm", 9) } } }], [statblock("a|mm", 5)]);
  assert.deepEqual(keep.map((record) => record.key), ["a|mm"], "only valid stat blocks come down");
  assert.equal(contentLibraryStatusText({ enabled: false }), "Spenta: gli statblock restano solo in questo browser.");
  assert.match(contentLibraryStatusText({ enabled: true, server: null }), /Imposta/);
  assert.match(contentLibraryStatusText({ enabled: true, server: SERVER, status: { at: 1, ok: true, statblocks: 17, pending: 0 } }), /17 statblock nella libreria\.$/);
  assert.match(contentLibraryStatusText({ enabled: true, server: SERVER, status: { at: 1, ok: false, error: "Server non raggiungibile." } }), /^Non allineata .*Server non raggiungibile\.$/);
});
