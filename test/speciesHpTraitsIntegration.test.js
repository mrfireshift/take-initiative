// Species traits that change hit points, through the runtime and the effects coordinator: the HP write and the
// use in one command, the 0 HP automation, the history read by Stone's Endurance, Shifting's temporary hit points.
import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { produce } from "immer";
import {
  createVersionedIndexedDB,
  versionedKeyRange,
} from "../test-support/fakeVersionedIndexedDb.js";

const ID = "com.thebigpicture.initiative";
const META_KEY = `${ID}/meta`;
const STATE_KEY = `${ID}/state`;
const HISTORY_KEY = `${ID}/history`;

const clone = (value) => value === undefined ? undefined : structuredClone(value);
const previousIndexedDB = globalThis.indexedDB;
const previousKeyRange = globalThis.IDBKeyRange;
const previousLocation = globalThis.location;
globalThis.indexedDB = createVersionedIndexedDB();
globalThis.IDBKeyRange = versionedKeyRange;
globalThis.location = { pathname: "/background.html" };

const scene = { ready: true, metadata: {}, items: [] };
// The GM's selection on the map, and the notices shown in Owlbear (resetScene clears both).
let selection = [];
const notices = [];
const readyListeners = new Set();
const metadataListeners = new Set();
const broadcastListeners = new Map();
const itemListeners = new Set();

function itemsFor(ids) {
  if (typeof ids === "function") return scene.items.filter(ids).map(clone);
  const wanted = Array.isArray(ids) ? new Set(ids) : null;
  return scene.items.filter((item) => !wanted || wanted.has(item.id)).map(clone);
}

const sdkStub = {
  onReady() {},
  player: { getRole: async () => "GM", getId: async () => "species-hp-gm", getSelection: async () => [...selection] },
  room: { id: "species-hp-room", getMetadata: async () => ({}), setMetadata: async () => {} },
  scene: {
    isReady: async () => scene.ready,
    onReadyChange(listener) { readyListeners.add(listener); return () => readyListeners.delete(listener); },
    onMetadataChange(listener) { metadataListeners.add(listener); return () => metadataListeners.delete(listener); },
    getMetadata: async () => clone(scene.metadata),
    setMetadata: async (update) => {
      scene.metadata = { ...scene.metadata, ...clone(update) };
      for (const listener of [...metadataListeners]) listener(clone(scene.metadata));
    },
    items: {
      getItems: async (ids) => itemsFor(ids),
      // One bounding box around the items, as the SDK returns it (tokens of one 150 px cell).
      getItemBounds: async (ids) => {
        const boxes = itemsFor(ids).map((item) => ({ x: Number(item.position?.x || 0), y: Number(item.position?.y || 0) }));
        const min = { x: Math.min(...boxes.map((box) => box.x)), y: Math.min(...boxes.map((box) => box.y)) };
        const max = { x: Math.max(...boxes.map((box) => box.x)) + 150, y: Math.max(...boxes.map((box) => box.y)) + 150 };
        return { min, max, width: max.x - min.x, height: max.y - min.y, center: { x: (min.x + max.x) / 2, y: (min.y + max.y) / 2 } };
      },
      updateItems: async (ids, updater) => {
        const drafts = produce(itemsFor(ids), updater);
        const byId = new Map(drafts.map((item) => [item.id, item]));
        scene.items = scene.items.map((item) => byId.get(item.id) || item);
        for (const listener of [...itemListeners]) listener(scene.items.map(clone));
      },
      // The movement History watcher (a teleport's Undo waits for its acknowledgment).
      onChange(listener) { itemListeners.add(listener); return () => itemListeners.delete(listener); },
      addItems: async (items) => { scene.items.push(...clone(items || [])); },
      deleteItems: async (ids) => {
        const wanted = new Set(ids || []);
        scene.items = scene.items.filter((item) => !wanted.has(item.id));
      },
    },
    grid: {
      getDpi: async () => 150,
      getScale: async () => ({ parsed: { multiplier: 1.5, unit: "m" } }),
    },
  },
  broadcast: {
    onMessage(channel, listener) {
      const listeners = broadcastListeners.get(channel) || new Set();
      listeners.add(listener);
      broadcastListeners.set(channel, listeners);
      return () => listeners.delete(listener);
    },
    async sendMessage(channel, data) {
      for (const listener of [...(broadcastListeners.get(channel) || [])]) listener({ data: clone(data) });
    },
  },
  notification: { show: async (message, variant) => { notices.push({ message, variant }); } },
};

mock.module("@owlbear-rodeo/sdk", {
  exports: {
    default: sdkStub,
    buildLabel: () => ({ build: () => ({ id: "label" }) }),
    buildImage: () => ({ build: () => ({ id: "image" }) }),
    buildText: () => ({ build: () => ({ id: "text" }) }),
    buildShape: () => ({ build: () => ({ id: "shape" }) }),
    buildPath: () => ({ build: () => ({ id: "path" }) }),
    Command: class Command {},
  },
});

const effects = await import("../src/effectsMutations.js");
const history = await import("../src/history.js");
const historyOwner = await import("../src/historyOwner.js");
const classFeatureRuntime = await import("../src/classFeatureRuntime.js");
const { currentSceneEpoch } = await import("../src/sceneEpoch.js");

const PC = (id, name, x, hp, hpMax, species, extra = {}) => ({
  id, name, layer: "CHARACTER", position: { x, y: 0 },
  metadata: { [META_KEY]: { hp, hpMax, attitude: "pc", conditions: { version: 2, instances: [] },
    initiativeCard: { characterBuild: [{ classId: "guerriero", level: 5 }], abilityModifiers: { str: 3, dex: 1, con: 2, int: 0, wis: 0, cha: 1 }, species },
    ...extra } },
});

function resetScene() {
  selection = [];
  notices.length = 0;
  scene.ready = true;
  scene.metadata = { [STATE_KEY]: { order: ["grom", "zar", "kael", "tek", "ssa"], current: 0, round: 2 } };
  scene.items = [
    PC("grom", "Grom", 0, 5, 40, { id: "mezzorco" }),
    PC("zar", "Zar", 150, 30, 40, { id: "aasimar", ancestryId: "protettore" }),
    PC("kael", "Kael", 1000, 40, 44, { id: "goliath" }),
    PC("tek", "Tek", 2000, 40, 40, { id: "shifter", ancestryId: "pelle-bestiale" }),
    PC("ssa", "Ssa", 3000, 40, 40, { id: "lucertoloide" }),
    PC("hob", "Hob", 4000, 40, 40, { id: "hobgoblin-multiverso" }),
    PC("sk", "Sk", 5000, 40, 40, { id: "shadar-kai" }),
    PC("ela", "Ela", 6000, 40, 40, { id: "eladrin", ancestryId: "estate" }),
    PC("scourge", "Scourge", 7000, 40, 40, { id: "aasimar", ancestryId: "flagello" }),
    PC("yt", "Yt", 8000, 40, 40, { id: "yuan-ti" }),
  ];
}

async function mountRuntime() {
  historyOwner.unmountHistoryOwner();
  effects.unmountEffectsMutationCoordinatorService();
  resetScene();
  assert.equal(await historyOwner.mountHistoryOwner(), true);
  assert.equal(await effects.mountEffectsMutationCoordinatorService(), true);
}

async function waitForHistoryCount(count) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const entries = await history.getHistoryEntries();
    if (entries.length >= count) return entries;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  assert.fail(`History did not reach ${count} entries`);
}

const metaOf = (id) => scene.items.find((item) => item.id === id).metadata[META_KEY];
const uses = (id, poolId) => metaOf(id).classFeatureState?.resources?.[poolId]?.current;
const conditionNames = (id) => (metaOf(id).conditions?.instances || []).map((instance) => instance.condition);

async function damage(id, amount) {
  const meta = metaOf(id);
  const mutation = await effects.runEffectsMutation([{ type: "hp:set", updates: [{ itemId: id, hp: Math.max(0, meta.hp - amount), hpMax: meta.hpMax,
    hpIntent: { mode: "damage", amount, eventId: `hit-${id}-${amount}` } }] }], { kind: "hp", label: `Danno a ${id}`, targetIds: [id] });
  effects.requireAppliedEffectsMutation(mutation);
}

test.beforeEach(async () => { await mountRuntime(); });

test.after(() => {
  effects.unmountEffectsMutationCoordinatorService();
  historyOwner.unmountHistoryOwner();
  globalThis.indexedDB = previousIndexedDB;
  globalThis.IDBKeyRange = previousKeyRange;
  globalThis.location = previousLocation;
});

test("Relentless Endurance: down to 0 HP, back to 1 with the use spent; one Undo restores both", async () => {
  await damage("grom", 9);
  assert.equal(metaOf("grom").hp, 0);
  assert.ok(conditionNames("grom").length > 0, "the 0 HP automation marked the PC");
  await waitForHistoryCount(1);
  await classFeatureRuntime.applySpeciesHpTrait({ sourceId: "grom", featureId: "specie-mezzorco-tenacia-implacabile" });
  const [, entry] = await waitForHistoryCount(2);
  assert.equal(metaOf("grom").hp, 1);
  assert.equal(uses("grom", "specie-mezzorco-tenacia-implacabile-usi"), 0);
  assert.ok(!conditionNames("grom").includes("Privo di sensi"), "back above 0 HP: no Unconscious");
  assert.deepEqual(conditionNames("grom"), ["Prono"], "still prone: standing up is the PC's own move");
  assert.equal(entry.kind, "hp-species-trait");
  assert.match(entry.label, /Grom: Tenacia implacabile/);
  await assert.rejects(classFeatureRuntime.applySpeciesHpTrait({ sourceId: "grom", featureId: "specie-mezzorco-tenacia-implacabile" }), /solo a 0 PF/);
  await history.undoHistoryThrough(entry.id, { sceneEpoch: currentSceneEpoch() });
  assert.equal(metaOf("grom").hp, 0);
  assert.equal(metaOf("grom").classFeatureState, undefined, "the use is back: no state, as before the first use (pool full)");
});

test("Healing Hands: the creature touched regains the aasimar's level; one farther away is refused", async () => {
  await classFeatureRuntime.applySpeciesHpTrait({ sourceId: "zar", featureId: "specie-aasimar-mani-guaritrici", targetIds: ["grom"] });
  assert.equal(metaOf("grom").hp, 10, "5 + level 5");
  assert.equal(uses("zar", "specie-aasimar-mani-guaritrici-usi"), 0);
  await mountRuntime();
  await assert.rejects(classFeatureRuntime.applySpeciesHpTrait({ sourceId: "zar", featureId: "specie-aasimar-mani-guaritrici", targetIds: ["kael"] }));
  assert.equal(metaOf("kael").hp, 40);
});

test("Stone's Endurance: the damage just taken is read from the history, and the reduction comes back", async () => {
  await damage("kael", 18);
  await waitForHistoryCount(1);
  assert.equal(metaOf("kael").hp, 22);
  const preview = await classFeatureRuntime.previewSpeciesHpTrait({ sourceId: "kael", featureId: "specie-goliath-resistenza-della-pietra" });
  assert.equal(preview.lastDamage.amount, 18);
  const result = await classFeatureRuntime.applySpeciesHpTrait({ sourceId: "kael", featureId: "specie-goliath-resistenza-della-pietra", value: "9" });
  assert.equal(metaOf("kael").hp, 31);
  assert.equal(result.lastDamage.amount, 18);
  const [, entry] = await waitForHistoryCount(2);
  assert.match(entry.payload.speciesTrait.detail, /Riduzione 9 su 18 danni: 9 PF restituiti/);
  assert.equal(entry.payload.speciesTrait.damageFrom, "history");
});

test("Shifting: the pill and the temporary hit points of Beasthide (level + Con + d6) in one command", async () => {
  await assert.rejects(classFeatureRuntime.activateClassFeature({ sourceId: "tek", featureId: "specie-shifter-mutazione-pelle-bestiale" }), /1d6 tirato/);
  await classFeatureRuntime.activateClassFeature({ sourceId: "tek", featureId: "specie-shifter-mutazione-pelle-bestiale", value: "4" });
  assert.deepEqual([metaOf("tek").hp, metaOf("tek").tempHp], [40, 11], "5 + 2 + 4 temporary");
  assert.equal(uses("tek", "specie-shifter-mutazione-usi"), 0);
  assert.ok(conditionNames("tek").some((name) => /Pelle bestiale/.test(name)), conditionNames("tek").join(","));
});

test("Hungry Jaws: a missed bite spends the use and leaves the hit points", async () => {
  scene.metadata[STATE_KEY].current=scene.metadata[STATE_KEY].order.indexOf("ssa");
  await classFeatureRuntime.applySpeciesHpTrait({ sourceId: "ssa", featureId: "specie-lucertoloide-fauci-fameliche", hit: false });
  assert.equal(metaOf("ssa").hp, 40);
  assert.equal(uses("ssa", "specie-lucertoloide-fauci-fameliche-usi"), 0);
  const [entry] = await waitForHistoryCount(1);
  assert.equal(entry.kind, "class-feature");
});

test("Stone's Endurance takes the goliath's reaction: marked with the reduction, given back by the same Undo", async () => {
  await damage("kael", 18);
  await waitForHistoryCount(1);
  const result = await classFeatureRuntime.applySpeciesHpTrait({ sourceId: "kael", featureId: "specie-goliath-resistenza-della-pietra", value: "9" });
  assert.deepEqual(result.reaction, { spent: true, alreadyUsed: false });
  assert.ok(conditionNames("kael").includes("Reazione usata"), conditionNames("kael").join(","));
  const [, entry] = await waitForHistoryCount(2);
  await history.undoHistoryThrough(entry.id, { sceneEpoch: currentSceneEpoch() });
  assert.equal(metaOf("kael").hp, 22);
  assert.ok(!conditionNames("kael").includes("Reazione usata"));
});

test("Fey Gift: Passage puts its pill on the hobgoblin too; Hospitality gives both PB + d6 temporary hit points", async () => {
  await classFeatureRuntime.activateClassFeature({ sourceId: "hob", featureId: "specie-hobgoblin-multiverso-dono-fatato", targetIds: ["zar"], choiceId: "passaggio" });
  assert.deepEqual(conditionNames("zar"), ["Passaggio"]);
  assert.deepEqual(conditionNames("hob"), ["Passaggio"], "the hobgoblin, not selected, gets it too");
  await mountRuntime();
  await assert.rejects(classFeatureRuntime.activateClassFeature({ sourceId: "hob", featureId: "specie-hobgoblin-multiverso-dono-fatato", targetIds: ["zar"],
    choiceId: "ospitalita" }), /1d6 tirato/);
  await classFeatureRuntime.activateClassFeature({ sourceId: "hob", featureId: "specie-hobgoblin-multiverso-dono-fatato", targetIds: ["zar"],
    choiceId: "ospitalita", value: "4" });
  assert.deepEqual([metaOf("hob").hp, metaOf("hob").tempHp], [40, 7], "3 + 4 temporary");
  assert.deepEqual([metaOf("zar").hp, metaOf("zar").tempHp], [30, 7], "a wounded creature keeps its HP (CAP-TEMP)");
  assert.deepEqual(conditionNames("zar"), ["Aiutato"]);
  assert.equal(uses("hob", "specie-hobgoblin-multiverso-dono-fatato-usi"), 2);
});

const positionOf = (id) => scene.items.find((item) => item.id === id).position;
async function waitForPosition(id, x) {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (positionOf(id)?.x === x) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  assert.fail(`${id} did not reach x = ${x}: ${JSON.stringify(positionOf(id))}`);
}

let movementWatcherMounted = false;
test("Blessing of the Raven Queen: the token moves, the use is spent, the resistance pill; one Undo brings all back", async () => {
  if (!movementWatcherMounted) { await history.mountMovementHistoryWatcher(); movementWatcherMounted = true; }
  await classFeatureRuntime.applySpeciesTeleport({ sourceId: "sk", featureId: "specie-shadar-kai-benedizione-della-regina-corvo", position: { x: 5300, y: 0 } });
  await waitForPosition("sk", 5300);
  assert.equal(uses("sk", "specie-shadar-kai-benedizione-della-regina-corvo-usi"), 0);
  const pill = (metaOf("sk").conditions?.instances || []).find((instance) => instance.condition === "Resistenza ai danni");
  assert.ok(pill?.mechanics?.damageDefenses?.resistances?.includes("fire"));
  const [entry] = await waitForHistoryCount(1);
  await history.undoHistoryThrough(entry.id, { sceneEpoch: currentSceneEpoch() });
  await waitForPosition("sk", 5000);
  assert.equal(metaOf("sk").classFeatureState, undefined, "the use is back");
  assert.deepEqual(conditionNames("sk"), []);
});

test("Fey Step in Summer: the eladrin moves and the creatures selected take its fire damage", async () => {
  await classFeatureRuntime.applySpeciesTeleport({ sourceId: "ela", featureId: "specie-eladrin-passo-fatato", targetIds: ["grom"], position: { x: 6300, y: 0 } });
  await waitForPosition("ela", 6300);
  assert.equal(metaOf("grom").hp, 4, "5 - 1: Charisma +1");
  assert.equal(uses("ela", "specie-eladrin-passo-fatato-usi"), 0);
});

test("Radiant Consumption: its pill carries the end-of-turn reminder with the damage worked out from the card", async () => {
  await classFeatureRuntime.activateClassFeature({ sourceId: "scourge", featureId: "specie-aasimar-consunzione-radiosa" });
  const pill = (metaOf("scourge").conditions?.instances || []).find((instance) => instance.condition === "Consunzione radiosa");
  assert.deepEqual([pill.saveReminder.timing, pill.saveReminder.mode, pill.saveReminder.damage], ["turn-end", "manual-damage", { dice: "3", type: "radiant" }],
    "level 5: half the level rounded up");
  assert.match(pill.saveReminder.label, /a ogni creatura entro 3 m/);
});

test("a yuan-ti pureblood is never poisoned, whoever applies the condition", async () => {
  const mutation = await effects.runEffectsMutation([{ type: "condition:add", targetIds: ["yt", "grom"], conditionName: "Avvelenato",
    instanceIds: { yt: "poison-yt", grom: "poison-grom" }, options: { sourceId: "grom", sourceName: "Grom" } }], { kind: "condition", label: "Veleno", targetIds: ["yt", "grom"] });
  effects.requireAppliedEffectsMutation(mutation);
  assert.deepEqual(conditionNames("yt"), []);
  assert.deepEqual(conditionNames("grom"), ["Avvelenato"]);
});

// CAP-TEMP, lotto T2a: a class feature's temporary hit points by its level, to the creatures selected on the map. The
// spirit is chosen at each summoning (Xanathar's): the Bear's card on the sheet does not choose it.
test("Spirit Totem, Bear: 5 + the druid's level in temporary hit points to the creatures selected, with the pill", async () => {
  scene.metadata[STATE_KEY].order.unshift("dru");
  scene.items.push({ id: "dru", name: "Dru", layer: "CHARACTER", position: { x: 1350, y: 0 },
    metadata: { [META_KEY]: { hp: 20, hpMax: 30, attitude: "pc", conditions: { version: 2, instances: [] },
      initiativeCard: { characterBuild: [{ classId: "druido", level: 4, subclassId: "druido-circolo-del-pastore" }],
        abilityModifiers: { str: 0, dex: 1, con: 1, int: 0, wis: 3, cha: 0 },
        // The Bear's card alone on the sheet: the spirit is still the GM's choice.
        classFeaturesConfigured: true, enabledClassFeatureIds: ["druido-circolo-del-pastore-totem-spirituale",
          "druido-circolo-del-pastore-totem-spirituale-spirito-orso"] } } } });
  await assert.rejects(classFeatureRuntime.activateClassFeature({ sourceId: "dru",
    featureId: "druido-circolo-del-pastore-totem-spirituale", targetIds: ["dru", "zar"] }), /Scegli una variante/);
  await classFeatureRuntime.activateClassFeature({ sourceId: "dru", featureId: "druido-circolo-del-pastore-totem-spirituale",
    choiceId: "orso", position: { x: 750, y: 0 }, targetIds: ["dru", "zar"] });
  assert.deepEqual([metaOf("dru").hp, metaOf("dru").tempHp], [20, 9], "the wounded druid keeps its HP");
  assert.deepEqual([metaOf("zar").hp, metaOf("zar").tempHp], [30, 9]);
  assert.ok(conditionNames("dru").some((name) => /Totem Spirituale/u.test(name)), conditionNames("dru").join(","));
  assert.equal(metaOf("dru").classFeatureState?.instances?.[0]?.choiceId, "orso");
});

const barbarian = (id, subclassId, enabledClassFeatureIds) => ({ id, name: id, layer: "CHARACTER", position: { x: 9500, y: 0 },
  metadata: { [META_KEY]: { hp: 30, hpMax: 40, attitude: "pc", conditions: { version: 2, instances: [] },
    initiativeCard: { characterBuild: [{ classId: "barbaro", level: 5, subclassId }], abilityModifiers: { str: 3, dex: 1, con: 2, int: 0, wis: 0, cha: 0 },
      classFeaturesConfigured: true, enabledClassFeatureIds } } } });

test("Rage with Shadowy Tendrils: the 1d12 entered at the table becomes the barbarian's temporary hit points", async () => {
  const SURGE = "barbaro-cammino-della-magia-selvaggia-impeto-selvaggio";
  scene.metadata[STATE_KEY].order.unshift("wb");
  scene.items.push(barbarian("wb", "barbaro-cammino-della-magia-selvaggia", ["barbaro-ira", SURGE]));
  await classFeatureRuntime.activateClassFeature({ sourceId: "wb", featureId: "barbaro-ira", autoChoiceIds: { [SURGE]: "1" },
    autoChoiceValues: { [SURGE]: 8 } });
  assert.deepEqual([metaOf("wb").hp, metaOf("wb").tempHp], [30, 8]);
  assert.ok(conditionNames("wb").some((name) => /Viti Oscure/u.test(name)), conditionNames("wb").join(","));
});

// Tasha's rolls Wild Surge's d8 each time Rage starts: an outcome's card enabled on the sheet fixes nothing. The outcome
// is the one entered at the table; with none entered, Rage starts alone.
test("Rage with Wild Surge: the outcome rolled at the table, whatever outcome card the sheet enables", async () => {
  const SURGE = "barbaro-cammino-della-magia-selvaggia-impeto-selvaggio";
  scene.metadata[STATE_KEY].order.unshift("wf");
  scene.items.push(barbarian("wf", "barbaro-cammino-della-magia-selvaggia", ["barbaro-ira", SURGE, `${SURGE}-risultato-2`]));
  const rolled = await classFeatureRuntime.activateClassFeature({ sourceId: "wf", featureId: "barbaro-ira", autoChoiceIds: { [SURGE]: "7" } });
  assert.deepEqual(rolled.autoResults.map((result) => [result.feature.id, result.instance.choiceId]), [[SURGE, "7"]]);
  assert.ok(conditionNames("wf").some((name) => /Rampicanti/u.test(name)), conditionNames("wf").join(","));
  scene.metadata[STATE_KEY].order.unshift("wn");
  scene.items.push(barbarian("wn", "barbaro-cammino-della-magia-selvaggia", ["barbaro-ira", SURGE, `${SURGE}-risultato-2`]));
  const open = await classFeatureRuntime.activateClassFeature({ sourceId: "wn", featureId: "barbaro-ira" });
  assert.deepEqual(open.autoResults, [], "no outcome entered: the card of the 2nd is not the roll");
  assert.deepEqual(metaOf("wn").classFeatureState.instances.map((instance) => instance.featureId), ["barbaro-ira"]);
});

// Xanathar's: the aura's effect starts when the barbarian enters rage. Rage starts Storm Aura with the sheet's
// environment, and the Tundra's temporary hit points go to the creatures selected inside its 3 m.
test("Rage starts Storm Aura with the sheet's environment: the Tundra's temporary hit points within its 3 m", async () => {
  const AURA = "barbaro-cammino-dell-araldo-della-tempesta-aura-tempestosa";
  scene.metadata[STATE_KEY].order.unshift("sh");
  scene.items.push(barbarian("sh", "barbaro-cammino-dell-araldo-della-tempesta", ["barbaro-ira", AURA, `${AURA}-tundra`]),
    PC("ally", "Ally", 9650, 30, 40, { id: "umano" }));
  selection = ["sh", "ally", "zar"];
  const rage = await classFeatureRuntime.activateClassFeature({ sourceId: "sh", featureId: "barbaro-ira" });
  assert.deepEqual(rage.autoResults.map((result) => [result.feature.id, result.instance.choiceId]), [[AURA, "tundra"]]);
  assert.deepEqual([metaOf("sh").tempHp, metaOf("ally").tempHp, metaOf("zar").tempHp], [3, 3, undefined],
    "3 at the 5th level, to the barbarian and the ally beside it; Zar, 90 m away, is outside the aura");
});

test("Rage with Storm Aura and no environment on the sheet: Rage starts, the aura does not, and the GM is told", async () => {
  const AURA = "barbaro-cammino-dell-araldo-della-tempesta-aura-tempestosa";
  scene.metadata[STATE_KEY].order.unshift("sx");
  scene.items.push(barbarian("sx", "barbaro-cammino-dell-araldo-della-tempesta", ["barbaro-ira", AURA]));
  const rage = await classFeatureRuntime.activateClassFeature({ sourceId: "sx", featureId: "barbaro-ira" });
  assert.deepEqual(rage.autoResults, []);
  assert.deepEqual(metaOf("sx").classFeatureState.instances.map((instance) => instance.featureId), ["barbaro-ira"]);
  assert.match(notices.at(-1)?.message || "", /^Aura Tempestosa: nessuna variante nella scheda/u);
  assert.equal(notices.at(-1)?.variant, "WARNING");
});

const pathOfStorm="barbaro-cammino-dell-araldo-della-tempesta",stormAura=pathOfStorm+"-aura-tempestosa";
function stormVisuals(t,featureId) {
  const events=[];
  t.after(sdkStub.broadcast.onMessage(ID+"/embers-matched-visual",({data})=>{
    if (data.spellId===featureId) events.push(data.layers.map(layer=>[layer.effectId,layer.targetId]));
  }));
  return events;
}

for (const [choice,area,answer] of [["deserto","desert","scorched"],["mare","sea","sea-bolt"],["tundra","tundra","rimed"]]) {
  test("T01 · "+choice+" · impulso successivo con risposta solo su chi riceve l’effetto",async t=>{
    const entry=await stormEntry(choice,15);
    await new Promise(resolve=>setImmediate(resolve));
    const events=stormVisuals(t,stormAura);
    scene.metadata[STATE_KEY].round++;
    const request={...entry,targetIds:["near"],roll:12,save:"passed"};
    await classFeatureRuntime.resolveStormPulse(request);
    scene.metadata[STATE_KEY].round++;
    await sdkStub.scene.items.updateItems(["near"],([item])=>{
      const near=item.metadata[META_KEY];
      if (choice==="tundra") near.tempHp=20;
      else near.initiativeCard.damageDefenses={immunities:[choice==="mare"?"lightning":"fire"]};
    });
    await classFeatureRuntime.resolveStormPulse(request);
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(events,[
      [["f-tempest-"+area+"-A",undefined],["f-"+answer+"-A","near"]],
      [["f-tempest-"+area+"-A",undefined]],
    ]);
  });
}
async function stormEntry(choice,level=5) {
  scene.metadata[STATE_KEY].order.unshift("herald");
  const actor=barbarian("herald",pathOfStorm,["barbaro-ira",stormAura,stormAura+"-"+choice]);
  actor.metadata[META_KEY].initiativeCard.characterBuild[0].level=level;
  scene.items.push(actor,PC("near","Vicino",9650,20,20,{id:"umano"}),PC("covered","Dietro il muro",9350,20,20,{id:"umano"}));
  const result=await classFeatureRuntime.activateClassFeature({sourceId:"herald",featureId:"barbaro-ira"});
  return {sourceId:"herald",instanceId:result.autoResults[0].instance.instanceId};
}

test("BA7b1 · Deserto include alleati ed esclude il Barbaro e la copertura, un solo impulso per turno e Annulla",async()=>{
  const entry=await stormEntry("deserto",10);
  metaOf("near").initiativeCard.damageDefenses={resistances:["fire"]};
  const preview=await classFeatureRuntime.stormPulsePreview(entry);
  assert.deepEqual(preview.targets.map(t=>t.id).sort(),["covered","near"]);
  assert.equal(preview.initial,true);
  scene.metadata[STATE_KEY].round++;
  await assert.rejects(()=>classFeatureRuntime.resolveStormPulse({...entry,...preview,targetIds:["near"]}),/turno/);
  scene.metadata[STATE_KEY].round--;
  assert.equal(metaOf("near").hp,20);
  await assert.rejects(classFeatureRuntime.resolveStormPulse({...entry,...preview,targetIds:["near"],candidates:["near"]}),/bersagli/);
  const pulse=()=>classFeatureRuntime.resolveStormPulse({...entry,targetIds:["near"]});
  await pulse();
  assert.deepEqual([metaOf("herald").hp,metaOf("near").hp,metaOf("covered").hp],[30,18,20]);
  await assert.rejects(pulse,/bonus/);
  scene.metadata[STATE_KEY].current=1;
  await assert.rejects(pulse,/turno/);
  scene.metadata[STATE_KEY].current=0;
  scene.metadata[STATE_KEY].round++;
  await pulse();
  assert.equal(metaOf("near").hp,16);
  assert.equal(metaOf("herald").pcAttackState.monkTurn.bonus,"stormAura");
  await assert.rejects(pulse,/bonus/);
  const entryLog=(await waitForHistoryCount(4)).at(-1);
  await history.undoHistoryThrough(entryLog.id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(metaOf("near").hp,18);
  assert.equal((await classFeatureRuntime.stormPulsePreview(entry)).initial,false);
});

test("MG4b16 · Aura Tempestosa, Elusione prima della riserva e nessun consumo sul successo",async()=>{
  const entry=await stormEntry("mare",15);
  const ward="mago-interdizione-arcana-pf";
  const equip=(target,current)=>{
    target.initiativeCard={...target.initiativeCard,characterBuild:[{classId:"mago",level:9,subclassId:"mago-scuola-di-abiurazione"}],abilityModifiers:{int:4}};
    target.classFeatureState={resources:{[ward]:{current,maximum:22}}};
  };
  equip(metaOf("near"),6);
  metaOf("near").initiativeCard.characterBuild.push({classId:"ladro",level:7});
  metaOf("near").initiativeCard.damageDefenses={resistances:["lightning"]};
  const pulse=save=>classFeatureRuntime.resolveStormPulse({...entry,targetIds:["near"],roll:17,save});
  await pulse("passed");
  assert.equal(metaOf("near").classFeatureState.resources[ward].current,6);
  scene.metadata[STATE_KEY].round++;
  await pulse("failed");
  assert.equal(metaOf("near").hp,19);
  assert.equal(metaOf("near").classFeatureState.resources[ward].current,0);
});

test("BA7b1 · Mare ricontrolla distanza, scelta singola, tiro e salvezza con Elusione",async()=>{
  const entry=await stormEntry("mare",15);
  const {dice,dc}=await classFeatureRuntime.stormPulsePreview(entry);
  assert.deepEqual([dice,dc],[3,15]);
  const pulse=(targetIds,roll=17,save="failed")=>classFeatureRuntime.resolveStormPulse({...entry,targetIds,roll,save});
  await assert.rejects(()=>pulse(["near","covered"]),/una creatura/);
  await assert.rejects(()=>pulse(["near"],19),/3d6/);
  await assert.rejects(()=>pulse(["near"],12,""),/TS/);
  await assert.rejects(()=>pulse(["grom"]),/3 m/);
  metaOf("near").initiativeCard.characterBuild=[{classId:"ladro",level:7}];
  await pulse(["near"]);
  assert.equal(metaOf("near").hp,12);
  scene.metadata[STATE_KEY].round++;
  await pulse(["covered"],13,"passed");
  assert.equal(metaOf("covered").hp,14);
  scene.metadata[STATE_KEY].round++;
  await pulse(["near"],13,"passed");
  assert.equal(metaOf("near").hp,12);
  await classFeatureRuntime.deactivateClassFeature("herald",metaOf("herald").classFeatureState.instances[0].instanceId);
  await assert.rejects(()=>pulse(["near"]),/Aura/);
});

test("BA7b1 · Tundra non concede due volte i PF all’ingresso, poi usa il bonus senza sommare i PF",async()=>{
  const entry=await stormEntry("tundra",20);
  assert.equal(metaOf("herald").tempHp,6);
  const pulse=()=>classFeatureRuntime.resolveStormPulse({...entry,targetIds:["near","covered"]});
  await assert.rejects(pulse,/bonus/);
  scene.metadata[STATE_KEY].round++;
  metaOf("covered").tempHp=12;
  await pulse();
  assert.deepEqual([metaOf("near").tempHp,metaOf("covered").tempHp],[6,12]);
  await assert.rejects(pulse,/bonus/);
});

const soulId=pathOfStorm+"-anima-tempestosa";
function soulProfile(choice,level=6) {
  scene.metadata[STATE_KEY].order.unshift("herald");
  const actor=barbarian("herald",pathOfStorm,["barbaro-ira",stormAura,stormAura+"-"+choice,soulId]);
  actor.metadata[META_KEY].initiativeCard.characterBuild[0].level=level;
  scene.items.push(actor);
}

test("BA7b2 · Anima Tempestosa funziona senza Ira e registra un’azione con durata e Annulla sul ghiaccio",async()=>{
  soulProfile("tundra");
  const use=()=>classFeatureRuntime.useStormSoul("herald","tundra");
  await use();
  const ice=metaOf("herald").conditions.instances.find(c=>c.effectId===soulId);
  assert.equal(ice.expiry.mode,"rounds");
  assert.equal(ice.expiry.remaining,10);
  assert.equal(metaOf("herald").pcAttackState.monkTurn.actionFeature,soulId);
  await assert.rejects(use,/Azione/);
  const event=(await waitForHistoryCount(1)).at(-1);
  await history.undoHistoryThrough(event.id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(metaOf("herald").pcAttackState?.monkTurn?.actionFeature,undefined);
  assert.ok(!conditionNames("herald").includes(ice.condition));
});
test("BA7b2 · serve l’ambiente configurato e Deserto non crea ghiaccio",async()=>{
  soulProfile("deserto");
  await assert.rejects(()=>classFeatureRuntime.useStormSoul("herald","tundra"),/ambiente/);
  await classFeatureRuntime.useStormSoul("herald","deserto");
  assert.deepEqual(conditionNames("herald"),[]);
  assert.equal(metaOf("herald").pcAttackState.monkTurn.actionFeature,soulId);
});
test("BA7b2 · il Mare non richiede azioni per il nuoto e la respirazione",async()=>{
  soulProfile("mare");
  await assert.rejects(()=>classFeatureRuntime.useStormSoul("herald","mare"),/ambiente/);
});

const furyId=pathOfStorm+"-tempesta-furibonda";
const furious=async choice=>{
  const entry=await stormEntry(choice,15);
  scene.items=clone(scene.items);
  metaOf("herald").initiativeCard.enabledClassFeatureIds.push(furyId);
  return entry;
};
test("MG4b15 · Tempesta Furibonda applica il fuoco all’Interdizione prima della resistenza",async()=>{
  await furious("deserto");
  const target=metaOf("near");
  target.initiativeCard={characterBuild:[{classId:"mago",level:9,subclassId:"mago-scuola-di-abiurazione"}],
    abilityModifiers:{int:4},damageDefenses:{resistances:["fire"]}};
  const ward="mago-interdizione-arcana-pf";
  target.classFeatureState={resources:{[ward]:{current:3,maximum:22}}};
  scene.metadata[STATE_KEY].current=1;
  await classFeatureRuntime.resolveStormFury("herald","near","deserto","failed");
  assert.equal(metaOf("near").hp,18);
  assert.equal(metaOf("near").classFeatureState.resources[ward].current,0);
  await history.undoHistoryThrough((await waitForHistoryCount(3)).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(metaOf("near").hp,20);
  assert.equal(metaOf("near").classFeatureState.resources[ward].current,3);
  assert.ok(!conditionNames("herald").includes("Reazione usata"));
});

test("BA7b3 · Deserto spende una reazione, dimezza per resistenza al fuoco e Annulla ripristina i PF",async()=>{
  await furious("deserto");
  metaOf("near").initiativeCard.damageDefenses={resistances:["fire"]};
  scene.metadata[STATE_KEY].current=1;
  await assert.rejects(classFeatureRuntime.resolveStormFury("herald","near","deserto","failed","stale"),/ambiente/);
  const resolve=(save,target="near")=>classFeatureRuntime.resolveStormFury("herald",target,"deserto",save);
  await assert.rejects(()=>resolve("failed","grom"),/3 m/);
  await resolve("failed");
  assert.equal(metaOf("near").hp,17);
  assert.ok(conditionNames("herald").includes("Reazione usata"));
  await assert.rejects(()=>resolve("failed"),/eazione/);
  await history.undoHistoryThrough((await waitForHistoryCount(3)).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(metaOf("near").hp,20);
  assert.ok(!conditionNames("herald").includes("Reazione usata"));
  await resolve("passed");
  assert.equal(metaOf("near").hp,20);
  assert.ok(conditionNames("herald").includes("Reazione usata"));
});
test("T02 · Tempesta Furibonda mostra soltanto il fallimento con effetto applicato",async t=>{
  await furious("mare");
  const events=stormVisuals(t,furyId);
  await classFeatureRuntime.resolveStormFury("herald","near","mare","passed");
  await history.undoHistoryThrough((await waitForHistoryCount(3)).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  await classFeatureRuntime.resolveStormFury("herald","near","mare","failed");
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(events,[[["f-sea-fells-A","near"]]]);
});

test("BA7b3 · Mare richiede il TS, distingue l’ambiente e rende prono anche nel proprio turno",async()=>{
  await furious("mare");
  await assert.rejects(()=>classFeatureRuntime.resolveStormFury("herald","near","deserto","failed"),/ambiente/);
  await assert.rejects(()=>classFeatureRuntime.resolveStormFury("herald","near","mare",""),/TS/);
  await classFeatureRuntime.resolveStormFury("herald","near","mare","failed");
  assert.ok(conditionNames("near").includes("Prono"));
  assert.ok(conditionNames("herald").includes("Reazione usata"));
});
test("BA7b3 · Tundra una volta per impulso blocca il movimento fino al turno seguente senza reazione",async()=>{
  const entry=await furious("tundra");
  const use=()=>classFeatureRuntime.resolveStormFury("herald","near","tundra","failed");
  await use();
  const frozen=metaOf("near").conditions.instances.find(c=>c.effectId===furyId);
  assert.equal(frozen.mechanics.movement.setMeters,0);
  assert.equal(frozen.expiry.mode,"turn-start");
  assert.equal(frozen.expiry.actorId,"herald");
  assert.ok(!conditionNames("herald").includes("Reazione usata"));
  await assert.rejects(use,/aura/);
  scene.metadata[STATE_KEY].round++;
  await assert.rejects(use,/aura/);
  await classFeatureRuntime.resolveStormPulse({...entry,targetIds:["herald"]});
  await classFeatureRuntime.resolveStormFury("herald","covered","tundra","passed");
  assert.deepEqual(conditionNames("covered"),[]);
  await assert.rejects(use,/aura/);
});

const zealotPath="barbaro-cammino-dello-zelota",focusId=zealotPath+"-concentrazione-fanatica",zealId=zealotPath+"-presenza-zelante";
function zealotScene() {
  scene.metadata[STATE_KEY].order.unshift("zealot");
  const actor=barbarian("zealot",zealotPath,["barbaro-ira",focusId,zealId]);
  actor.metadata[META_KEY].initiativeCard.characterBuild[0].level=10;
  scene.items.push(actor,PC("near","Vicino",9650,20,20,{id:"umano"}),
    PC("deaf","Assordato",9350,20,20,{id:"umano"},{conditions:{version:2,instances:[{id:"d",condition:"Assordato",active:true}]}}));
}
const zeal=(featureId,targetIds)=>classFeatureRuntime.activateClassFeature({sourceId:"zealot",featureId,targetIds});
test("BA7c2 · Concentrazione Fanatica una volta per Ira, senza azione, anche fuori turno",async()=>{
  zealotScene();
  const {classSaveHints}=await import("../src/barbarianCore.js");
  await assert.rejects(()=>zeal(focusId),/Ira/);
  const rage=await zeal("barbaro-ira");
  scene.metadata[STATE_KEY].current=1;
  assert.match(classSaveHints(metaOf("zealot")).wis,/Fanatica/);
  const focus=await zeal(focusId);
  assert.equal(focus.instance.parentInstanceId,rage.instance.instanceId);
  assert.doesNotMatch(classSaveHints(metaOf("zealot")).wis||"",/Fanatica/);
  await assert.rejects(()=>zeal(focusId),/già/);
  assert.ok(!conditionNames("zealot").includes("Reazione usata"));
  await classFeatureRuntime.deactivateClassFeature("zealot",rage.instance.instanceId);
  assert.ok(!metaOf("zealot").conditions?.instances?.some(c=>c.effectId===focusId));
  scene.metadata[STATE_KEY].current=0;
  scene.metadata[STATE_KEY].round++;
  await zeal("barbaro-ira");
  await zeal(focusId);
  assert.equal(metaOf("zealot").conditions.instances.filter(c=>c.effectId===focusId).length,1);
});

test("BA7c2 · Presenza Zelante considera udito, distanza, azione bonus, vantaggio e Annulla",async()=>{
  zealotScene();
  const {classSaveHints}=await import("../src/barbarianCore.js");
  const {totemAttackNotes}=await import("../src/pcAttackCore.js");
  await assert.rejects(()=>zeal(zealId,["near","deaf"]),/Assordato/);
  await assert.rejects(()=>zeal(zealId,["grom"]));
  await zeal(zealId,["zealot","near"]);
  assert.deepEqual(conditionNames("zealot"),[]);
  assert.equal(metaOf("zealot").pcAttackState.monkTurn.bonus,"zealous");
  assert.equal(uses("zealot",zealId+"-usi"),0);
  for (const ability of ["str","dex","con","int","wis","cha"]) assert.match(classSaveHints(metaOf("near"))[ability],/Presenza Zelante/);
  assert.match(totemAttackNotes(itemsFor(["near"])[0],itemsFor(["deaf"])[0],"ranged").join(" "),/Presenza Zelante/);
  await assert.rejects(()=>zeal("barbaro-ira"),/bonus/);
  await history.undoHistoryThrough((await waitForHistoryCount(1)).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(metaOf("zealot").pcAttackState?.monkTurn,undefined);
  assert.deepEqual(conditionNames("near"),[]);
  await zeal("barbaro-ira");
  await assert.rejects(()=>zeal(zealId,["near"]),/bonus/);
});

for(const edition of ["shifter","shifter-multiverso"]) for(const variant of ["passo-rapido","pelle-bestiale","zanna-lunga","caccia-selvaggia"]){
  test("C1 · "+edition+" "+variant+" · attivazione unica e Annulla",async()=>{
    const meta=metaOf("tek");
    meta.initiativeCard.species={id:edition,ancestryId:variant};
    meta.tempHp=variant==="caccia-selvaggia"?20:2;
    const params={sourceId:"tek",featureId:"specie-"+edition+"-mutazione-"+variant,requireInactive:true,
      ...(variant==="pelle-bestiale"?{value:3}:{})};
    await classFeatureRuntime.activateClassFeature(params);
    await assert.rejects(classFeatureRuntime.activateClassFeature(params));
    const [entry]=await waitForHistoryCount(1);
    assert.equal(metaOf("tek").tempHp,Math.max(variant==="caccia-selvaggia"?20:2,(edition==="shifter"?7:6)+(params.value||0)));
    assert.equal(metaOf("tek").classFeatureState.instances.length,1);
    await history.undoHistoryThrough(entry.id,{sceneEpoch:currentSceneEpoch()});
    assert.equal(metaOf("tek").tempHp,variant==="caccia-selvaggia"?20:2);
    assert.equal(metaOf("tek").classFeatureState,undefined);
  });
}

for(const species of ["aasimar","aasimar-multiverso"]) for(const target of ["zar","grom"]){
  test("C2 · "+species+" su "+target+" · limite, uso e Annulla",async()=>{
    metaOf("zar").initiativeCard.species={id:species,ancestryId:species==="aasimar"?"protettore":"anima-radiosa"};
    metaOf(target).hp=38;
    const params={sourceId:"zar",featureId:"specie-"+species+"-mani-guaritrici",targetIds:[target],
      ...(species==="aasimar"?{}:{value:7})};
    await assert.rejects(classFeatureRuntime.applySpeciesHpTrait({...params,targetIds:["kael"]}));
    assert.equal((await history.getHistoryEntries()).length,0);
    await classFeatureRuntime.applySpeciesHpTrait(params);
    const [entry]=await waitForHistoryCount(1);
    assert.equal(metaOf(target).hp,40);
    assert.equal(uses("zar",params.featureId+"-usi"),0);
    await assert.rejects(classFeatureRuntime.applySpeciesHpTrait({...params,targetIds:[target==="zar"?"grom":"zar"]}));
    await history.undoHistoryThrough(entry.id,{sceneEpoch:currentSceneEpoch()});
    assert.equal(metaOf(target).hp,38);
    assert.equal(metaOf("zar").classFeatureState,undefined);
  });
}

const speciesReducers=["goliath","goliath-multiverso","hadozee"];
function reducer(species){
  metaOf("kael").initiativeCard.species={id:species};
  return {sourceId:"kael",featureId:"specie-"+species+(species==="hadozee"?"-schivata-hadozee":"-resistenza-della-pietra")};
}
for(const species of speciesReducers){
  test("C5 · "+species+" · anteprima obsoleta, reazione e danno già corretto",async()=>{
    const params=reducer(species);
    await damage("kael",8);
    await waitForHistoryCount(1);
    const stale=await classFeatureRuntime.previewSpeciesHpTrait(params);
    await damage("kael",6);
    await waitForHistoryCount(2);
    const correct=expectedDamage=>classFeatureRuntime.applySpeciesHpTrait({...params,damage:6,value:7,expectedDamage});
    await assert.rejects(correct(stale.revision),/cambiat/);
    const current=await classFeatureRuntime.previewSpeciesHpTrait(params);
    await correct(current.revision);
    const entries=await waitForHistoryCount(3);
    assert.equal(metaOf("kael").hp,32);
    assert.equal(entries.at(-1).payload.speciesTrait.damageEntryId,current.lastDamage.entryId);
    assert.ok((await classFeatureRuntime.previewSpeciesHpTrait(params)).corrected);
    await assert.rejects(correct(current.revision));
    await history.undoHistoryThrough(entries.at(-1).id,{sceneEpoch:currentSceneEpoch()});
    assert.equal(metaOf("kael").hp,26);
    assert.equal((await classFeatureRuntime.previewSpeciesHpTrait(params)).lastDamage.amount,6);
  });
  test("C5 · "+species+" · manuale senza Cronologia",async()=>{
    const params=reducer(species);
    metaOf("kael").hp=19;
    const context=await classFeatureRuntime.previewSpeciesHpTrait(params);
    assert.equal(context.lastDamage,null);
    await classFeatureRuntime.applySpeciesHpTrait({...params,damage:4,value:7,expectedDamage:context.revision});
    await waitForHistoryCount(1);
    assert.equal(metaOf("kael").hp,23);
    await assert.rejects(classFeatureRuntime.applySpeciesHpTrait({...params,damage:4,value:7}));
  });
}
for(const [hp,temp,amount,roll,expected] of [[19,2,3,7,[19,5]],[16,0,8,7,[19,4]]]){
  test("C5 · "+amount+" danni con PF temporanei e ferite preesistenti",async()=>{
    const params=reducer("hadozee");
    const m=metaOf("kael");m.hp=19;m.tempHp=5;
    effects.requireAppliedEffectsMutation(await effects.runEffectsMutation([{type:"hp:set",updates:[{
      itemId:"kael",hp,hpMax:m.hpMax,tempHp:temp,hpIntent:{mode:"damage",amount,eventId:"attack"}}]}],
      {kind:"hp",label:"riservato al GM",targetIds:["kael"]}));
    await waitForHistoryCount(1);
    const preview=await classFeatureRuntime.previewSpeciesHpTrait(params);
    assert.equal(preview.lastDamage?.amount,amount);
    assert.doesNotMatch(JSON.stringify(preview),/riservato/);
    await classFeatureRuntime.applySpeciesHpTrait({...params,value:roll,damage:amount,expectedDamage:preview.revision});
    const [,entry]=await waitForHistoryCount(2);
    assert.deepEqual([metaOf("kael").hp,metaOf("kael").tempHp],expected);
    await history.undoHistoryThrough(entry.id,{sceneEpoch:currentSceneEpoch()});
    assert.deepEqual([metaOf("kael").hp,metaOf("kael").tempHp??0],[hp,temp]);
  });
}

test("C5 · reazione già spesa su un colpo precedente e conferma concorrente",async()=>{
  const params=reducer("hadozee");
  await damage("kael",6);
  await waitForHistoryCount(1);
  const review=await classFeatureRuntime.previewSpeciesHpTrait(params);
  const apply=()=>classFeatureRuntime.applySpeciesHpTrait({...params,value:5,expectedDamage:review.revision});
  const responses=await Promise.allSettled([apply(),apply()]);
  assert.equal(responses.filter(r=>r.status==="fulfilled").length,1);
  await waitForHistoryCount(2);
  assert.equal(metaOf("kael").hp,39);
  await damage("kael",5);
  await waitForHistoryCount(3);
  await assert.rejects(classFeatureRuntime.applySpeciesHpTrait({...params,value:5}),/Reazione già usata/);
  assert.equal(metaOf("kael").hp,34);
});

test("C5 · a zero servono i danni effettivi anche oltre i PF residui",async()=>{
  const params=reducer("hadozee");
  metaOf("kael").hp=5;
  await damage("kael",12);
  await waitForHistoryCount(1);
  const review=await classFeatureRuntime.previewSpeciesHpTrait(params);
  assert.ok(review.lastDamage.needsTotal);
  await assert.rejects(classFeatureRuntime.applySpeciesHpTrait({...params,value:4}));
  await classFeatureRuntime.applySpeciesHpTrait({...params,damage:12,value:4});
  assert.equal(metaOf("kael").hp,0);
  assert.ok(conditionNames("kael").includes("Reazione usata"));
});
test("C5 · non si reagisce da storditi",async()=>{
  const params=reducer("hadozee");
  metaOf("kael").conditions.instances.push({id:"s",condition:"Stordito",active:true});
  await assert.rejects(classFeatureRuntime.applySpeciesHpTrait({...params,damage:8,value:6}));
});
test("C5 · la riduzione conserva la fonte dei PF temporanei rimasti",async()=>{
  const params=reducer("hadozee");
  const m=metaOf("kael");m.tempHp=5;m.tempHpSource="pill";
  effects.requireAppliedEffectsMutation(await effects.runEffectsMutation([{type:"hp:set",updates:[{
    itemId:"kael",hp:m.hp,hpMax:m.hpMax,tempHp:2,hpIntent:{mode:"damage",amount:3,eventId:"attack"}}]}],
    {kind:"hp",targetIds:["kael"]}));
  await waitForHistoryCount(1);
  await classFeatureRuntime.applySpeciesHpTrait({...params,value:6});
  assert.equal(metaOf("kael").tempHpSource,"pill");
});

test("C3 · un solo morso manuale per azione bonus anche con usi residui",async()=>{
  metaOf("ssa").initiativeCard.species={id:"lucertoloide-multiverso"};
  const bite=()=>classFeatureRuntime.applySpeciesHpTrait({sourceId:"ssa",featureId:"specie-lucertoloide-multiverso-fauci-fameliche",hit:false});
  await assert.rejects(bite(),/turno/);
  scene.metadata[STATE_KEY].current=scene.metadata[STATE_KEY].order.indexOf("ssa");
  await bite();
  await assert.rejects(bite(),/bonus/);
  const [entry]=await waitForHistoryCount(1);
  await history.undoHistoryThrough(entry.id,{sceneEpoch:currentSceneEpoch()});
  await bite();
});
test("C2 · Mani guaritrici richiede che la fonte possa agire, può curare un alleato a zero",async()=>{
  const heal=()=>classFeatureRuntime.applySpeciesHpTrait({sourceId:"zar",featureId:"specie-aasimar-mani-guaritrici",targetIds:["grom"]});
  metaOf("zar").hp=0;
  await assert.rejects(heal());
  metaOf("zar").hp=12;
  await damage("grom",6);
  await heal();
  assert.equal(metaOf("grom").hp,5);
});

test("D1 · teletrasporto oltre 9 metri o selezione scomparsa, nessuna spesa",async()=>{
  const move={sourceId:"sk",featureId:"specie-shadar-kai-benedizione-della-regina-corvo",position:{x:6050,y:0}};
  await assert.rejects(classFeatureRuntime.applySpeciesTeleport(move),/entro/);
  await assert.rejects(classFeatureRuntime.applySpeciesTeleport({...move,sourceId:"ela",featureId:"specie-eladrin-passo-fatato",
    targetIds:["missing"],position:{x:6300,y:0}}),/selezion/i);
  assert.equal(metaOf("sk").classFeatureState,undefined);
  assert.equal(positionOf("sk").x,5000);
});

for(const blocker of ["Accecato","Stordito","occupata"]) test("D1 · destinazione rifiutata senza spesa · "+blocker,async()=>{
  if(blocker==="occupata") scene.items.push(PC("occupied","Occupata",5300,10,10,{}));
  else metaOf("sk").conditions.instances.push({id:"limit",condition:blocker,active:true});
  await assert.rejects(classFeatureRuntime.applySpeciesTeleport({sourceId:"sk",
    featureId:"specie-shadar-kai-benedizione-della-regina-corvo",position:{x:5300,y:0}}),/visibilità|occupata/);
  assert.equal(metaOf("sk").classFeatureState,undefined);
  assert.equal(positionOf("sk").x,5000);
});

for(const changed of ["aura","conditions"]) test("E2 · annulla Tempesta Furibonda se cambia "+changed+" durante la misura",async()=>{
  const entry=await furious("deserto");
  const api=sdkStub.scene.items,read=api.getItemBounds;
  let once=true;
  api.getItemBounds=async ids=>{
    if(once) {
      once=false;
      scene.items=clone(scene.items);
      if(changed==="aura") metaOf("herald").classFeatureState.instances.find(i=>i.instanceId===entry.instanceId).instanceId="new";
      else metaOf("herald").conditions.instances.push({id:"reazione",active:true,condition:"Reazione usata"});
    }
    return read(ids);
  };
  try {
    await assert.rejects(classFeatureRuntime.resolveStormFury("herald","near","deserto","failed",entry.instanceId));
    assert.equal(once,false);
    assert.equal(metaOf("near").hp,20);
  } finally {api.getItemBounds=read;}
});
