import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { createVersionedIndexedDB } from "../test-support/fakeVersionedIndexedDb.js";
import { createArchiveServerReference } from "../test-support/archiveServerReference.js";

// Archivio degli attori (docs/PIANO_ARCHIVIO_ATTORI.md), lotto A5: the play state (decision D3) between the scene's
// tokens and the room's working archive, and between the GM's two computers through the archive server.
mock.module("@owlbear-rodeo/sdk", {
  exports: { default: {
    onReady: () => {},
    room: { id: "", getMetadata: async () => ({}), setMetadata: async () => {} },
    notification: { show: async () => {} },
    scene: { items: { getItems: async () => [], onChange: () => () => {}, updateItems: async () => {} } },
  } },
});

const { createActorArchiveStore } = await import("../src/actorArchiveStore.js");
const { withServerActorArchiveSection } = await import("../src/actorArchiveCore.js");
const { createActorArchiveSync } = await import("../src/actorArchiveSync.js");
const { classifySceneItemChanges } = await import("../src/sceneItemChangeDispatcherCore.js");
const { actorStateFromMeta, actorStateRestoreMeta, carriedPillCopy, sameActorState } = await import("../src/actorStateArchiveCore.js");
const { createActorStateArchive } = await import("../src/actorStateArchive.js");
const { actorArchiveConflictNotice, actorArchivePrefersLocal } = await import("../src/actorArchiveSyncRuntime.js");
const { ACTOR_VITALS_ROOM_KEY, createActorVitalsStore } = await import("../src/actorVitalsStore.js");

const ROOM = "stanza-1";
const KEY = "chiave-di-prova-lunga-almeno-trentadue-caratteri";
const SERVER = { url: "https://archivio.test/archivio.php", key: KEY };
const META = "com.thebigpicture.initiative/meta";
const slots = (first, second = 3) => ({ "spell-slot-1": { current: first, maximum: 4, unlimited: false },
  "spell-slot-2": { current: second, maximum: 3, unlimited: false } });
const rage = { instanceId: "rage-1", featureId: "barbaro-ira", sourceId: "token-a", targetIds: ["token-a"] };

function token(id, meta, actorProfileId = "actor-a") {
  return { id, layer: "CHARACTER", metadata: { [META]: { actorProfileId, hp: 20, hpMax: 27, ...meta } } };
}

function scene(items) {
  let current = items;
  return {
    get: () => current,
    set: (next) => { current = next; },
    api: {
      getItems: async () => current,
      updateItems: async (ids, updater) => {
        const drafts = current.filter((item) => ids.includes(item.id)).map((item) => structuredClone(item));
        updater(drafts);
        const byId = new Map(drafts.map((item) => [item.id, item]));
        current = current.map((item) => byId.get(item.id) || item);
      },
    },
  };
}

function service(sceneHarness, { enabled = true, now = () => 1000, archiveStore = null } = {}) {
  const store = archiveStore || createActorArchiveStore({ indexedDB: createVersionedIndexedDB() });
  const counters = { dirty: 0, failures: [] };
  // Lot N2: the restores planned again, run by the test.
  const timers = [];
  let epoch = 1;
  const archive = createActorStateArchive({
    enabled: () => enabled,
    getRoomId: () => ROOM,
    createStore: () => store,
    itemsApi: sceneHarness.api,
    subscribeItems: () => () => {},
    subscribeEpoch: () => () => {},
    getSceneEpoch: () => epoch,
    isSceneEpochCurrent: (value) => Number(value) === epoch,
    now,
    notifyDirty: () => { counters.dirty += 1; },
    notifyFailure: (message) => { counters.failures.push(message); },
    logger: null,
    setTimer: (fn) => { timers.push(fn); },
  });
  return {
    archive,
    store,
    counters,
    timers,
    nextScene: () => { epoch += 1; return epoch; },
    stored: async (id = "actor-a") => (await store.get(ROOM, "actor", id))?.sections.state || null,
    // A change of the scene's tokens, as the dispatcher classifies it.
    change: async (mutate) => {
      const before = sceneHarness.get();
      const after = structuredClone(before);
      mutate(after);
      sceneHarness.set(after);
      await archive.handleItemEvent({ ...classifySceneItemChanges(before, after), sceneEpoch: epoch });
    },
  };
}

test("A5 regole: lo stato del token e il ripristino di risorse, PF temporanei e tiri salvezza", () => {
  const meta = { hp: 0, hpMax: 27, tempHp: 5, tempHpSource: "pill-1", deathSaves: { successes: 1, failures: 2 },
    classFeatureState: { version: 1, resources: slots(1), instances: [rage] } };
  const state = actorStateFromMeta(meta);
  assert.deepEqual(state, { resources: slots(1), tempHp: 5, deathSaves: { successes: 1, failures: 2 }, carriedEffects: [] });

  // A token of another scene, stale: full slots, no temporary HP, Rage on.
  const stale = { hp: 0, hpMax: 27, classFeatureState: { version: 1, resources: {}, instances: [rage] } };
  const restored = actorStateRestoreMeta(stale, { ...state, updatedAt: 9 });
  assert.deepEqual(restored.classFeatureState, { version: 1, resources: slots(1), instances: [rage] }, "Rage stays the scene's");
  assert.equal(restored.tempHp, 5);
  assert.equal(Object.hasOwn(restored, "tempHpSource"), false, "they come without the pill that gave them");
  assert.deepEqual(restored.deathSaves, { successes: 1, failures: 2 }, "at 0 HP the tally comes");
  assert.equal(actorStateRestoreMeta(restored, state), null, "already aligned: nothing to write");

  // Above 0 HP the tally goes; temporary HP that do not change keep their source.
  const healed = actorStateRestoreMeta({ ...meta, hp: 12 }, state);
  assert.deepEqual([Object.hasOwn(healed, "deathSaves"), healed.tempHpSource], [false, "pill-1"]);
  // Spent pools the archive does not hold are full again; temporary HP gone are deleted.
  const reset = actorStateRestoreMeta(meta, { resources: {}, tempHp: 0, deathSaves: {} });
  assert.deepEqual([reset.classFeatureState.resources, Object.hasOwn(reset, "tempHp")], [{}, false]);
  // A token that never had a class feature state does not get an empty one.
  assert.equal(actorStateRestoreMeta({ hp: 20, hpMax: 27 }, { resources: {}, tempHp: 0, deathSaves: {} }), null);
  assert.equal(sameActorState({ ...state, updatedAt: 1 }, { ...state, updatedAt: 2 }), true, "dates do not count");
});

test("A5: la prima volta lo stato sale dal token, poi un token di un'altra scena lo prende", async () => {
  const first = scene([token("token-a", { classFeatureState: { version: 1, resources: slots(1, 0), instances: [] }, tempHp: 4 })]);
  const one = service(first);
  assert.deepEqual(await one.archive.restore(["token-a"], { sceneEpoch: 1 }), [], "its own state: nothing to write");
  const section = await one.stored();
  assert.deepEqual([section.value.resources, section.value.tempHp, section.dirty], [slots(1, 0), 4, true]);
  assert.equal(one.counters.dirty, 1);

  // Another scene, the same archive: a token prepared before, slots full and no temporary HP.
  const second = scene([token("token-b", {})]);
  const two = service(second, { archiveStore: one.store });
  assert.deepEqual(await two.archive.restore(["token-b"], { sceneEpoch: 1 }), ["token-b"]);
  const meta = second.get()[0].metadata[META];
  assert.deepEqual([meta.classFeatureState.resources, meta.tempHp], [slots(1, 0), 4]);
  assert.equal(two.counters.dirty, 0, "a restore writes no archive");
});

test("A5: durante la scena un cambio va nell'archivio; il ripristino e i token non ripristinati no", async () => {
  const harness = scene([token("token-a", { classFeatureState: { version: 1, resources: slots(4), instances: [] } }),
    token("token-x", {}, "actor-x")]);
  const live = service(harness, { now: () => 5000 });
  await live.archive.restore(["token-a"], { sceneEpoch: 1 });
  const dirtyAfterRestore = live.counters.dirty;

  await live.change((items) => { items[0].metadata[META].classFeatureState.resources["spell-slot-1"].current = 2; });
  assert.equal((await live.stored()).value.resources["spell-slot-1"].current, 2);
  assert.equal(live.counters.dirty, dirtyAfterRestore + 1);

  // A change that is not the state (the name, the HP) writes nothing.
  await live.change((items) => { items[0].metadata[META].hp = 10; });
  assert.equal(live.counters.dirty, dirtyAfterRestore + 1);
  // A token never restored in this scene stays out of the archive.
  await live.change((items) => { items[1].metadata[META].tempHp = 7; });
  assert.equal(await live.stored("actor-x"), null);
  // A new scene: nothing restored yet, nothing written.
  live.nextScene();
  await live.change((items) => { items[0].metadata[META].tempHp = 9; });
  assert.equal((await live.stored()).value.tempHp, 0);
});

test("A5: con l'interruttore spento non legge e non scrive", async () => {
  const harness = scene([token("token-a", { tempHp: 3 })]);
  const off = service(harness, { enabled: false });
  assert.deepEqual(await off.archive.restore(["token-a"], { sceneEpoch: 1 }), []);
  await off.change((items) => { items[0].metadata[META].tempHp = 1; });
  assert.equal(await off.stored(), null);
  assert.equal(off.counters.dirty, 0);
});

test("A5 con i PF: un PG a 0 PF arriva con i suoi fallimenti, uno curato sopra 0 senza conto", async () => {
  const run = async (archivedHp) => {
    const harness = scene([token("token-b", { hp: 20, hpMax: 27, deathSaves: { successes: 0, failures: 1 } })]);
    const state = service(harness);
    await state.store.update(ROOM, "actor", "actor-a", (record) => withServerActorArchiveSection(record, "state",
      { rev: 1, at: 1, value: { resources: {}, tempHp: 0, deathSaves: { successes: 0, failures: 2 }, updatedAt: 1 } }).record);
    let metadata = { [ACTOR_VITALS_ROOM_KEY]: { schemaVersion: 1, actors: { "actor-a": { hp: archivedHp, hpMax: 27, updatedAt: 50, revision: 1 } } } };
    const vitals = createActorVitalsStore({
      api: { getMetadata: async () => structuredClone(metadata), setMetadata: async (update) => { metadata = { ...metadata, ...update }; } },
      itemsApi: harness.api,
      storage: null,
      getSceneEpoch: () => 1,
      isSceneEpochCurrent: () => true,
      subscribeItems: () => () => {},
      subscribeEpoch: () => () => {},
      logger: null,
      restoreState: (ids, options) => state.archive.restore(ids, options),
    });
    await vitals.reconcileCurrentScene(1);
    return harness.get()[0].metadata[META];
  };
  const dying = await run(0);
  assert.deepEqual([dying.hp, dying.deathSaves], [0, { successes: 0, failures: 2 }], "after the HP: 0 HP, the tally comes");
  const healed = await run(15);
  assert.deepEqual([healed.hp, Object.hasOwn(healed, "deathSaves")], [15, false]);
});

test("A5: lo stato tra i due computer; nel conflitto vince il server (E4), con l'avviso", async () => {
  const server = createArchiveServerReference({ key: KEY });
  const computer = () => {
    const store = createActorArchiveStore({ indexedDB: createVersionedIndexedDB() });
    const sync = createActorArchiveSync({ store, fetch: server.fetch, preferLocal: actorArchivePrefersLocal });
    return {
      store,
      sync: () => sync.sync(ROOM, SERVER),
      spend: (current, updatedAt) => store.writeSection(ROOM, "actor", "actor-a", "state",
        { resources: slots(current), tempHp: 0, deathSaves: { successes: 0, failures: 0 }, updatedAt }, { name: "Brina" }),
      slot: async () => (await store.get(ROOM, "actor", "actor-a")).sections.state.value.resources["spell-slot-1"].current,
    };
  };
  const workstation = computer();
  const laptop = computer();
  await workstation.spend(3, 100);
  await workstation.sync();
  const pulled = await laptop.sync();
  assert.deepEqual(pulled.pulledSections.map((entry) => entry.section), ["state"]);
  assert.equal(await laptop.slot(), 3);

  // Even when the laptop's write is the later one, the server's wins: no other copy of the state contradicts it.
  await workstation.spend(2, 200);
  await laptop.spend(1, 300);
  await workstation.sync();
  const lost = await laptop.sync();
  assert.deepEqual(lost.conflicts.map((conflict) => conflict.section), ["state"]);
  assert.equal(await laptop.slot(), 2);
  assert.equal(actorArchiveConflictNotice(lost.conflicts), "Archivio: su un altro computer lo stato di gioco di Brina è più recente. Uso quello.");
});

test("A5 servizio: lo stato aspetta due secondi di quiete e riallinea una volta sola i personaggi arrivati", async () => {
  const { ACTOR_ARCHIVE_FLAG_KEY, notifyActorArchiveDirty } = await import("../src/actorArchiveStore.js");
  const { ACTOR_ARCHIVE_SERVER_KEY } = await import("../src/actorArchiveConfig.js");
  const { ACTOR_ARCHIVE_VITALS_QUIET_MS, mountActorArchiveSync } = await import("../src/actorArchiveSyncRuntime.js");
  const server = createArchiveServerReference({ key: KEY });
  const other = createActorArchiveStore({ indexedDB: createVersionedIndexedDB() });
  const state = { resources: slots(2), tempHp: 0, deathSaves: { successes: 0, failures: 0 }, updatedAt: 1 };
  await other.writeSection(ROOM, "actor", "actor-a", "vitals", { hp: 5, hpMax: 27, updatedAt: 1, revision: 1 });
  await other.writeSection(ROOM, "actor", "actor-a", "state", state);
  await other.writeSection(ROOM, "actor", "actor-b", "state", state);
  await createActorArchiveSync({ store: other, fetch: server.fetch }).sync(ROOM, SERVER);

  const values = new Map([[ACTOR_ARCHIVE_FLAG_KEY, "1"], [ACTOR_ARCHIVE_SERVER_KEY, JSON.stringify(SERVER)]]);
  const previousStorage = globalThis.localStorage;
  Object.defineProperty(globalThis, "localStorage", { configurable: true, writable: true,
    value: { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)), removeItem: (key) => values.delete(key) } });
  const timers = [];
  const callbacks = [];
  const calls = [];
  const settle = () => new Promise((resolve) => setTimeout(resolve, 30));
  const runtime = mountActorArchiveSync({
    obr: { room: { id: ROOM }, notification: { show: async () => {} } },
    store: createActorArchiveStore({ indexedDB: createVersionedIndexedDB() }),
    fetch: server.fetch,
    onVitalsPulled: async (ids) => { calls.push(["vitals", ids]); },
    onStatePulled: async (ids) => { calls.push(["state", ids]); },
    host: null,
    setTimer: (callback, delay) => { timers.push(delay); callbacks.push(callback); return timers.length; },
    clearTimer: () => {},
  });
  try {
    callbacks[0]();
    await settle();
    assert.deepEqual(calls, [["vitals", ["actor-a"]], ["state", ["actor-b"]]], "actor-a took its state with its hit points");
    timers.length = 0;
    notifyActorArchiveDirty("state");
    await settle();
    assert.deepEqual(timers, [ACTOR_ARCHIVE_VITALS_QUIET_MS]);
  } finally {
    runtime.stop();
    Object.defineProperty(globalThis, "localStorage", { configurable: true, writable: true, value: previousStorage });
  }
});

// Room test of lot A6 bis: tokens taken from the asset library are already linked; the first opening wrote their play
// state into the archive dated now, and an import found the file's real state «older». A seed is now dated 1.
test("A6 bis prova in stanza: lo stato che un token porta in una stanza nuova cede a quello di un file", async () => {
  const { importActorArchiveRoomFile } = await import("../src/actorArchivePanel.js");
  const { actorArchiveFileContent } = await import("../src/actorArchiveFileCore.js");
  const harness = scene([token("token-a", { classFeatureState: { version: 1, resources: slots(4), instances: [] } })]);
  const fresh = service(harness, { now: () => 9_000 });
  await fresh.archive.restore(["token-a"], { sceneEpoch: 1 });
  assert.equal((await fresh.stored()).value.updatedAt, 1, "the token's state, dated the oldest possible");

  const fileState = { resources: slots(2), tempHp: 0, deathSaves: { successes: 0, failures: 0 }, updatedAt: 500 };
  const file = JSON.stringify(actorArchiveFileContent([
    { kind: "actor", id: "actor-a", name: "Anyanca", sections: { state: { rev: 2, at: 1, value: fileState } } },
  ], { roomId: "stanza-campagna", now: 600 }));
  const result = await importActorArchiveRoomFile({ store: fresh.store, roomId: ROOM, text: file, notifyDirty: () => {} });
  assert.equal(result.older, 0, "the file's state is taken");
  fresh.nextScene();
  await fresh.archive.restore(["token-a"], { sceneEpoch: 2 });
  assert.equal(harness.get()[0].metadata[META].classFeatureState.resources["spell-slot-1"].current, 2);

  // A real change during the scene is dated now, and an older file no longer goes over it.
  await fresh.change((items) => { items[0].metadata[META].classFeatureState.resources["spell-slot-1"].current = 1; });
  assert.equal((await fresh.stored()).value.updatedAt, 9_000);
  const again = await importActorArchiveRoomFile({ store: fresh.store, roomId: ROOM, text: file, notifyDirty: () => {} });
  assert.equal(again.older, 1);
});

// Lot S1 of docs/STUDIO_COSA_SEGUE_IL_PERSONAGGIO.md: the character's faction (PG or ally) follows it, but only to a
// token that appears in a scene or gets linked; a change made in a scene stays there.
test("S1 regole: la fazione ricordata è solo PG o alleato, e si scrive solo su un token comparso", () => {
  assert.equal(actorStateFromMeta({ attitude: "pc" }).attitude, "pc");
  assert.equal(actorStateFromMeta({ attitude: "ally" }).attitude, "ally");
  assert.equal(Object.hasOwn(actorStateFromMeta({ attitude: "neutral" }), "attitude"), false);
  assert.equal(Object.hasOwn(actorStateFromMeta({ attitude: "enemy" }), "attitude"), false);
  const state = { resources: {}, tempHp: 0, deathSaves: { successes: 0, failures: 0 }, attitude: "pc", updatedAt: 5 };
  assert.equal(actorStateRestoreMeta({ attitude: "neutral" }, state), null, "the scene opening leaves the faction alone");
  assert.equal(actorStateRestoreMeta({ attitude: "neutral" }, state, { appeared: true }).attitude, "pc");
  assert.equal(actorStateRestoreMeta({ attitude: "pc" }, state, { appeared: true }), null, "already PG: nothing");
  assert.equal(sameActorState({ ...state, attitude: "ally" }, state), false, "the faction counts in the comparison");
});

test("S1: un token comparso prende PG dall'archivio, uno già nella scena tiene la sua; un cambio in scena resta lì", async () => {
  const harness = scene([token("token-a", { attitude: "pc" })]);
  const live = service(harness, { now: () => 5000 });
  await live.archive.restore(["token-a"], { sceneEpoch: 1 });
  assert.equal((await live.stored()).value.attitude, "pc", "the first time the archive takes the token's");

  // Another scene: a token already there (neutral) and one that appears (from the asset, neutral).
  const other = scene([token("token-b", { attitude: "neutral" }), token("token-c", { attitude: "neutral" })]);
  const two = service(other, { archiveStore: live.store, now: () => 6000 });
  await two.archive.restore(["token-b"], { sceneEpoch: 1 });
  assert.equal(other.get()[0].metadata[META].attitude, "neutral", "the scene opening leaves it");
  await two.archive.restore(["token-c"], { sceneEpoch: 1, appeared: true });
  assert.equal(other.get()[1].metadata[META].attitude, "pc", "the token that appeared takes the character's");

  // As for the slots, the scene's primary token (the lowest id, token-b) writes the archive. Becoming an ally is a
  // change of the character, and is remembered; becoming an enemy (a charm, the room's registry) stays in the scene.
  await two.change((items) => { items[0].metadata[META].attitude = "ally"; });
  assert.equal((await two.stored()).value.attitude, "ally");
  await two.change((items) => { items[0].metadata[META].attitude = "enemy"; });
  assert.equal(other.get()[0].metadata[META].attitude, "enemy");
  assert.equal((await two.stored()).value.attitude, "ally");
});

test("S1: un archivio di prima, senza fazione, la prende dal token all'apertura della scena, con la sua data", async () => {
  const harness = scene([token("token-a", { attitude: "pc", classFeatureState: { version: 1, resources: slots(2), instances: [] } })]);
  const live = service(harness, { now: () => 9000 });
  await live.store.update(ROOM, "actor", "actor-a", (record) => withServerActorArchiveSection(record, "state",
    { rev: 3, at: 1, value: { resources: slots(1), tempHp: 0, deathSaves: { successes: 0, failures: 0 }, updatedAt: 700 } }).record);
  await live.archive.restore(["token-a"], { sceneEpoch: 1 });
  const section = await live.stored();
  assert.deepEqual([section.value.attitude, section.value.updatedAt, section.value.resources["spell-slot-1"].current],
    ["pc", 700, 1], "the faction is added, the date and the slots stay the archive's");
  assert.equal(harness.get()[0].metadata[META].classFeatureState.resources["spell-slot-1"].current, 1);
});

test("S1 con lo store dei PF: solo i token comparsi o agganciati passano appeared al ripristino dello stato", async () => {
  const calls = [];
  const harness = scene([token("token-a", {})]);
  let metadata = {};
  const vitals = createActorVitalsStore({
    api: { getMetadata: async () => structuredClone(metadata), setMetadata: async (update) => { metadata = { ...metadata, ...update }; } },
    itemsApi: harness.api,
    storage: null,
    getSceneEpoch: () => 1,
    isSceneEpochCurrent: () => true,
    subscribeItems: () => () => {},
    subscribeEpoch: () => () => {},
    logger: null,
    restoreState: async (ids, options) => { calls.push({ ids, appeared: options?.appeared === true }); return []; },
  });
  await vitals.reconcileCurrentScene(1);
  await vitals.reconcileSceneItems(harness.get(), 1, { itemIds: new Set(["token-a"]), baseline: false, appeared: true });
  await vitals.realignActors(["actor-a"], 1);
  assert.deepEqual(calls.map((call) => call.appeared), [false, true, false],
    "scene opening no, a token that appeared yes, hit points pulled from the server no");
});

// Lot S4 of docs/STUDIO_COSA_SEGUE_IL_PERSONAGGIO.md: Aid and Heroes' Feast follow the character, the maximum by M0.
const aidPill = (amount = 5) => ({
  // As a cast writes it (spellLifecycleOperationsCore.js): no spellId, the effect «aid-vitality».
  id: "pill-aid-1", condition: "Aiuto", active: true, type: "spell", effectId: "aid-vitality",
  sourceId: "token-cleric", parentEffectId: "spell-aid-1", endsParentOnRemoval: true, manualRemoval: true,
  expiry: { mode: "manual" }, appliedAt: { round: 3, actorId: "token-cleric" },
  summaryParts: [{ id: "aid-max-hp", label: `PF max +${amount}` }],
  mechanics: { maxHp: { amount, raisesCurrent: true, restEnds: "long" } },
});
const feastPill = () => ({
  id: "pill-feast-1", condition: "Banchetto degli eroi", active: true, spellId: "heroes-feast", effectId: "heroes-feast-benefits",
  manualRemoval: true, expiry: { mode: "manual" },
  mechanics: { maxHp: { amount: 11, raisesCurrent: true, stack: "heroes-feast" }, damageDefenses: { immunities: ["poison"] } },
});
const blessPill = { id: "pill-bless", condition: "Benedizione", active: true, type: "spell", spellId: "bless", expiry: { mode: "concentration" } };
const conditionsOf = (...instances) => ({ version: 2, instances });
const SPELLS = "com.thebigpicture.initiative/spells";
// The record a cast writes on each target (spell:upsert): the tracker's «Aiuto (M) ×» chip.
const aidRecord = () => ({ name: "Aiuto", spellId: "aid", turns: 1, conc: false, casterId: "token-cleric", casterName: "Mirta",
  instanceId: "spell-aid-1", expiry: { mode: "manual" }, appliedAt: { round: 3 }, castContext: { slotLevel: 2 },
  summaryParts: [{ id: "aid-max-hp", label: "PF max +5" }] });

test("S4 regole: la copia staccata di Aiuto, e solo Aiuto e Banchetto seguono il personaggio", () => {
  const copy = carriedPillCopy(aidPill());
  assert.deepEqual([copy.id, copy.effectId, copy.mechanics.maxHp.amount], ["carried-aid", "aid-vitality", 5]);
  assert.equal(carriedPillCopy({ ...aidPill(), effectId: "", spellId: "aid" }).id, "carried-aid", "a pill that names the spell");
  for (const field of ["sourceId", "parentEffectId", "endsParentOnRemoval", "appliedAt"]) assert.equal(Object.hasOwn(copy, field), false, field);
  assert.equal(carriedPillCopy(blessPill), null);
  const state = actorStateFromMeta({ conditions: conditionsOf(aidPill(), feastPill(), blessPill), [SPELLS]: [aidRecord()] });
  assert.deepEqual(state.carriedEffects.map((entry) => [entry.key, entry.pill.id, entry.spell?.name ?? null]),
    [["aid", "carried-aid", "Aiuto"], ["heroes-feast", "carried-heroes-feast", null]]);
  const record = state.carriedEffects[0].spell;
  for (const field of ["casterId", "instanceId", "appliedAt", "castContext"]) assert.equal(Object.hasOwn(record, field), false, field);
  assert.deepEqual([record.casterName, record.expiry.mode, record.conc], ["Mirta", "manual", false]);
});

test("S4 regole: arriva con il massimo e senza alzare i PF attuali, se ne va, resta se c'è già; una forma resta com'è", () => {
  const state = actorStateFromMeta({ conditions: conditionsOf(aidPill()), [SPELLS]: [aidRecord()] });
  const value = { ...state, updatedAt: 9 };
  // Scene B: the character at its base, 30/30: Aid arrives, 30/35 (M0, decision S4-D2), as the cast shows it: the spell
  // record (the «Aiuto (M) ×» chip) and the pill hanging on it, under an instance of this token alone.
  const arrived = actorStateRestoreMeta({ hp: 30, hpMax: 30, conditions: conditionsOf(blessPill) }, value, { tokenId: "token-b" });
  assert.deepEqual([arrived.hp, arrived.hpMax], [30, 35]);
  assert.deepEqual(arrived.conditions.instances.map((pill) => pill.id), ["pill-bless", "carried-aid:token-b"]);
  const pill = arrived.conditions.instances[1];
  assert.deepEqual([pill.parentEffectId, pill.endsParentOnRemoval], ["carried-aid:token-b", true]);
  assert.deepEqual(arrived[SPELLS].map((spell) => [spell.name, spell.instanceId, spell.casterName, spell.expiry.mode]),
    [["Aiuto", "carried-aid:token-b", "Mirta", "manual"]]);
  // Scene A, where it was cast: the pill is there already, nothing changes and nothing doubles.
  assert.equal(actorStateRestoreMeta({ hp: 35, hpMax: 35, conditions: conditionsOf(aidPill()), [SPELLS]: [aidRecord()] }, value), null);
  // Removed elsewhere (by hand or by the long rest): it goes here too with this token's record of the spell, and the
  // maximum goes back to 30; another spell's record stays.
  const none = { ...actorStateFromMeta({}), updatedAt: 10 };
  const other = { name: "Benedizione", instanceId: "spell-bless-1", casterId: "token-cleric" };
  const gone = actorStateRestoreMeta({ hp: 33, hpMax: 35, conditions: conditionsOf(aidPill(), blessPill), [SPELLS]: [aidRecord(), other] }, none);
  assert.deepEqual([gone.hp, gone.hpMax, gone.conditions.instances.map((pill) => pill.id)], [30, 30, ["pill-bless"]]);
  assert.deepEqual(gone[SPELLS].map((spell) => spell.name), ["Benedizione"]);
  // A token in a form (S4-D3): left alone.
  const form = { id: "form", condition: "Forma Selvatica", active: true, mechanics: { transformation: { kind: "wild-shape", form: { name: "Orso" }, formHp: 20, stash: { hp: 30, hpMax: 30 } } } };
  assert.equal(actorStateRestoreMeta({ hp: 20, hpMax: 20, conditions: conditionsOf(form) }, value), null);
  // A state written before S4 has no list: the pills are left alone.
  assert.equal(actorStateRestoreMeta({ hp: 35, hpMax: 35, conditions: conditionsOf(aidPill()) },
    { resources: {}, tempHp: 0, deathSaves: { successes: 0, failures: 0 }, updatedAt: 3 }), null);
});

test("S4: Aiuto lanciato in una scena arriva nell'altra; tolto (riposo lungo), se ne va anche lì; uno scatto di round non scrive", async () => {
  const first = scene([token("token-a", { hp: 35, hpMax: 35, conditions: conditionsOf(aidPill()) })]);
  const one = service(first, { now: () => 5000 });
  await one.archive.restore(["token-a"], { sceneEpoch: 1 });
  assert.deepEqual((await one.stored()).value.carriedEffects.map((entry) => entry.key), ["aid"]);

  const second = scene([token("token-b", { hp: 30, hpMax: 30 })]);
  const two = service(second, { archiveStore: one.store, now: () => 6000 });
  await two.archive.restore(["token-b"], { sceneEpoch: 1 });
  const arrived = second.get()[0].metadata[META];
  assert.deepEqual([arrived.hp, arrived.hpMax, arrived.conditions.instances.map((pill) => pill.id)], [30, 35, ["carried-aid:token-b"]]);

  // A tick of the round on scene A that does not touch Aid: no write (the signature in memory).
  await one.change((items) => { items[0].metadata[META].conditions.instances.push({ ...blessPill, expiry: { mode: "rounds", remaining: 9 } }); });
  const dirtyAfterBless = one.counters.dirty;
  await one.change((items) => { items[0].metadata[META].conditions.instances[1].expiry.remaining = 8; });
  assert.equal(one.counters.dirty, dirtyAfterBless, "the same Aid: nothing written");

  // The long rest ends Aid in scene A: at the opening of scene B it goes, and the maximum goes back to 30.
  await one.change((items) => { items[0].metadata[META].conditions.instances = items[0].metadata[META].conditions.instances.slice(1); items[0].metadata[META].hpMax = 30; items[0].metadata[META].hp = 30; });
  assert.deepEqual((await one.stored()).value.carriedEffects, []);
  two.nextScene();
  await two.archive.restore(["token-b"], { sceneEpoch: 2 });
  const after = second.get()[0].metadata[META];
  assert.deepEqual([after.hp, after.hpMax, after.conditions.instances.length], [30, 30, 0]);
});

test("S4: le liste delle versioni di prima (maxHpPills, carriedPills) valgono come assenti e si rileggono dal token", async () => {
  const harness = scene([token("token-a", { hp: 35, hpMax: 35, conditions: conditionsOf(aidPill()) })]);
  const live = service(harness, { now: () => 9000 });
  await live.store.update(ROOM, "actor", "actor-a", (record) => withServerActorArchiveSection(record, "state",
    { rev: 2, at: 1, value: { resources: {}, tempHp: 0, deathSaves: { successes: 0, failures: 0 }, attitude: "pc", maxHpPills: [], carriedPills: [], updatedAt: 1 } }).record);
  await live.archive.restore(["token-a"], { sceneEpoch: 1 });
  const meta = harness.get()[0].metadata[META];
  assert.deepEqual([meta.hp, meta.hpMax, meta.conditions.instances.length], [35, 35, 1], "Aid stays on the token");
  assert.deepEqual((await live.stored()).value.carriedEffects.map((entry) => entry.key), ["aid"]);
});

// Room test of S4 (28/11): after a dragged token is linked, other writers change its pills at the same moment (the card's
// exhaustion, the 0 HP conditions); the restore saw a token changed since its plan and let Aid go.
test("S4: Aiuto arriva anche se un'altra scrittura cambia le pill tra il piano e la scrittura; gli slot no", async () => {
  let items = [token("token-a", { hp: 20, hpMax: 49, classFeatureState: { version: 1, resources: slots(4), instances: [] } })];
  const exhaustion = { id: "exh", condition: "Indebolimento", active: true, level: 1, type: "initiative-card", expiry: { mode: "manual" } };
  const harness = {
    get: () => items,
    set: (next) => { items = next; },
    api: {
      getItems: async () => items,
      updateItems: async (ids, updater) => {
        // Another writer, just before: the pills change, and a slot is spent.
        items = items.map((item) => {
          const meta = structuredClone(item.metadata[META]);
          meta.conditions = { version: 2, instances: [exhaustion] };
          meta.classFeatureState.resources["spell-slot-1"].current = 3;
          return { ...item, metadata: { [META]: meta } };
        });
        const drafts = items.filter((item) => ids.includes(item.id)).map((item) => structuredClone(item));
        updater(drafts);
        const byId = new Map(drafts.map((item) => [item.id, item]));
        items = items.map((item) => byId.get(item.id) || item);
      },
    },
  };
  const live = service(harness, { now: () => 9000 });
  const stored = { ...actorStateFromMeta({ hp: 20, hpMax: 54, attitude: "pc", classFeatureState: { version: 1, resources: slots(1), instances: [] },
    conditions: conditionsOf(aidPill()) }), updatedAt: 500 };
  await live.store.update(ROOM, "actor", "actor-a", (record) => withServerActorArchiveSection(record, "state", { rev: 1, at: 1, value: stored }).record);
  await live.archive.restore(["token-a"], { sceneEpoch: 1, appeared: true });
  const meta = items[0].metadata[META];
  assert.deepEqual([meta.hp, meta.hpMax, meta.conditions.instances.map((pill) => pill.id), meta.attitude], [20, 54, ["exh", "carried-aid:token-a"], "pc"]);
  assert.equal(meta.classFeatureState.resources["spell-slot-1"].current, 3, "the slot spent in between stays");
});

// Lot N2 of docs/STUDIO_VALORI_VECCHI_IN_STANZA.md (I2): a token whose slots were left as they were, because it changed
// between the plan and the write, is restored again and is not counted restored until then.
test("N2: lo stato saltato per una scrittura in mezzo si riprova; fino ad allora il token non scrive l'archivio", async () => {
  let items = [token("token-a", { hp: 20, hpMax: 49, classFeatureState: { version: 1, resources: slots(4), instances: [] } })];
  let interfere = true;
  const harness = {
    get: () => items,
    set: (next) => { items = next; },
    api: {
      getItems: async () => items,
      updateItems: async (ids, updater) => {
        if (interfere) {
          // The tracker, at the same moment: the 0 HP conditions or the card's pills change the token.
          interfere = false;
          items = items.map((item) => {
            const meta = structuredClone(item.metadata[META]);
            meta.conditions = { version: 2, instances: [{ id: "exh", condition: "Indebolimento", active: true, level: 1, type: "initiative-card", expiry: { mode: "manual" } }] };
            return { ...item, metadata: { [META]: meta } };
          });
        }
        const drafts = items.filter((item) => ids.includes(item.id)).map((item) => structuredClone(item));
        updater(drafts);
        const byId = new Map(drafts.map((item) => [item.id, item]));
        items = items.map((item) => byId.get(item.id) || item);
      },
    },
  };
  const live = service(harness, { now: () => 9000 });
  const stored = { ...actorStateFromMeta({ classFeatureState: { version: 1, resources: slots(1), instances: [] } }), updatedAt: 500 };
  await live.store.update(ROOM, "actor", "actor-a", (record) => withServerActorArchiveSection(record, "state", { rev: 1, at: 1, value: stored }).record);
  await live.archive.restore(["token-a"], { sceneEpoch: 1, appeared: true });
  assert.equal(items[0].metadata[META].classFeatureState.resources["spell-slot-1"].current, 4, "skipped in the race");
  assert.equal(live.timers.length, 1);
  // Not restored yet: a change of the token does not write its full slots to the archive as the newest.
  await live.change((next) => { next[0].metadata[META].tempHp = 3; });
  assert.equal((await live.stored()).value.updatedAt, 500);
  // Half a second later: the archive's slots arrive, and from then on the token's play goes to the archive.
  live.timers.shift()();
  for (let turn = 0; turn < 50 && items[0].metadata[META].classFeatureState.resources["spell-slot-1"].current !== 1; turn += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
  assert.equal(items[0].metadata[META].classFeatureState.resources["spell-slot-1"].current, 1);
  // The check of the retry's write (verifica dei ripristini, 29/11): nothing undone, nothing written again.
  assert.equal(live.timers.length, 1);
  live.timers.shift()();
  for (let turn = 0; turn < 20; turn += 1) await new Promise((resolve) => setImmediate(resolve));
  assert.equal(live.timers.length, 0);
  await live.change((next) => { next[0].metadata[META].classFeatureState.resources["spell-slot-1"].current = 0; });
  assert.equal((await live.stored()).value.resources["spell-slot-1"].current, 0);
});

// 29/11, room test: Ezmerelda with Aid at 87/87 arrived in a new scene at 82/87. The hit points' restore had already cut
// the token to 82/82 (no pill yet); when Aid arrives, the token's hit points come from the registry (87/82, kept whole).
test("Aiuto in un'altra scena: i PF attuali vengono dal registro, interi; a 0 restano a 0", () => {
  const state = { ...actorStateFromMeta({ conditions: conditionsOf(aidPill()), [SPELLS]: [aidRecord()] }), updatedAt: 9 };
  const cut = { hp: 82, hpMax: 82 };
  const whole = actorStateRestoreMeta(cut, state, { tokenId: "t", vitals: { hp: 87, hpMax: 82 } });
  assert.deepEqual([whole.hp, whole.hpMax], [87, 87]);
  const hurt = actorStateRestoreMeta(cut, state, { tokenId: "t", vitals: { hp: 85, hpMax: 82 } });
  assert.deepEqual([hurt.hp, hurt.hpMax], [85, 87]);
  const down = actorStateRestoreMeta({ hp: 0, hpMax: 82 }, state, { tokenId: "t", vitals: { hp: 0, hpMax: 82 } });
  assert.deepEqual([down.hp, down.hpMax], [0, 87]);
  // Without the registry's values, as before: from the token.
  const before = actorStateRestoreMeta(cut, state, { tokenId: "t" });
  assert.deepEqual([before.hp, before.hpMax], [82, 87]);
});

// Verifica dei ripristini (docs/STUDIO_VALORI_VECCHI_IN_STANZA.md, 29/11): the tracker's card write at the entry into
// initiative sent back the token's metadata read before the restore, and Aid was gone. A moment later the restore is
// checked: a token back to its fields before the write is restored once more.
test("Verifica: Aiuto cancellato da un'altra scrittura subito dopo il ripristino torna una volta", async () => {
  let items = [token("token-b", { hp: 30, hpMax: 30 })];
  const harness = { get: () => items, set: (next) => { items = next; }, api: {
    getItems: async () => items,
    updateItems: async (ids, updater) => {
      const drafts = items.filter((item) => ids.includes(item.id)).map((item) => structuredClone(item));
      updater(drafts);
      const byId = new Map(drafts.map((item) => [item.id, item]));
      items = items.map((item) => byId.get(item.id) || item);
    },
  } };
  const live = service(harness, { now: () => 9000 });
  const stored = { ...actorStateFromMeta({ conditions: conditionsOf(aidPill()), [SPELLS]: [aidRecord()] }), updatedAt: 500 };
  await live.store.update(ROOM, "actor", "actor-a", (record) => withServerActorArchiveSection(record, "state", { rev: 1, at: 1, value: stored }).record);
  const before = structuredClone(items[0]);
  await live.archive.restore(["token-b"], { sceneEpoch: 1, appeared: true });
  assert.deepEqual(items[0].metadata[META].conditions.instances.map((pill) => pill.id), ["carried-aid:token-b"]);
  // Another page sends back the token as it read it before the restore.
  items = [structuredClone(before)];
  assert.equal(live.timers.length, 1);
  live.timers.shift()();
  for (let turn = 0; turn < 50 && !items[0].metadata[META].conditions; turn += 1) await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(items[0].metadata[META].conditions.instances.map((pill) => pill.id), ["carried-aid:token-b"]);
  assert.deepEqual([items[0].metadata[META].hp, items[0].metadata[META].hpMax], [30, 35]);
  assert.equal(live.timers.length, 0, "the second restore is not checked again");
});

test("L9l · i pegni del Fantasma seguono il personaggio tra scene, anche dopo aver speso l’ultimo",async()=>{
  const owned=[{id:"soul-1",spirit:"Eco",carried:true},{id:"soul-2",spirit:"Neve",carried:false}];
  const first=scene([token("a",{})]);
  const one=service(first);
  await one.archive.restore(["a"],{sceneEpoch:1});
  assert.equal((await one.stored()).value.phantomTrinkets,undefined);
  await one.change(items=>{items[0].metadata[META].phantomTrinkets=owned;});
  assert.deepEqual((await one.stored()).value.phantomTrinkets,owned);
  const local={hp:7,conditions:{instances:[{id:"local"}]}};
  const second=scene([token("b",local)]);
  const two=service(second,{archiveStore:one.store});
  assert.deepEqual(await two.archive.restore(["b"],{sceneEpoch:1}),["b"]);
  assert.deepEqual(second.get()[0],token("b",{...local,phantomTrinkets:owned}));
  await two.change(items=>{items[0].metadata[META].phantomTrinkets[0].carried=false;});
  assert.equal((await two.stored()).value.phantomTrinkets[0].carried,false);
  await two.change(items=>{items[0].metadata[META].phantomTrinkets=[];});
  assert.deepEqual(await one.archive.restore(["a"],{sceneEpoch:one.nextScene()}),["a"]);
  assert.deepEqual(first.get()[0].metadata[META].phantomTrinkets,[]);
  assert.deepEqual(await one.archive.restore(["a"],{sceneEpoch:2}),[]);
  await one.change(items=>{items[0].metadata[META].phantomTrinkets=owned;});
  await one.change(items=>{delete items[0].metadata[META].phantomTrinkets;});
  assert.deepEqual((await one.stored()).value.phantomTrinkets,[]);
});

test("L9l · un archivio precedente recupera i pegni del token senza copiare riferimenti alla scena",async()=>{
  const old=service(scene([token("a",{tempHp:3})]));
  await old.archive.restore(["a"],{sceneEpoch:1});
  const trinket={id:"soul",spirit:"Eco",carried:true};
  const local=scene([token("b",{phantomTrinkets:[{...trinket,scene:"old"}]})]);
  const live=service(local,{archiveStore:old.store});
  await live.archive.restore(["b"],{sceneEpoch:1});
  const saved=(await live.stored()).value;
  assert.equal(saved.updatedAt,1);
  assert.deepEqual(saved.phantomTrinkets,[trinket]);
  assert.equal(local.get()[0].metadata[META].tempHp,3);
  assert.equal(actorStateRestoreMeta({phantomTrinkets:[trinket]},{}),null);
  assert.equal(sameActorState(saved,{...saved,phantomTrinkets:[]}),false);
  assert.equal(sameActorState(saved,{...saved,phantomTrinkets:[{...trinket}]}),true);
});
