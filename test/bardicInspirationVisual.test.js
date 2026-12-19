// Bardic Inspiration's own clips: the Bard's voice, the gift, the die the ally keeps, and the die spent.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test, { mock } from "node:test";
import { produce } from "immer";
import { createVersionedIndexedDB, versionedKeyRange } from "../test-support/fakeVersionedIndexedDb.js";
import { ID } from "../src/constants.js";

const META_KEY = `${ID}/meta`;
const FEATURE = "bardo-ispirazione-bardica";
const POOL = "bardo-ispirazione-bardica-usi";
const CHANNEL = `${ID}/embers-matched-visual`;
const clone = (value) => (value === undefined ? undefined : structuredClone(value));

globalThis.indexedDB = createVersionedIndexedDB();
globalThis.IDBKeyRange = versionedKeyRange;
globalThis.location = { pathname: "/background.html" };

const token = (id, x, meta = {}) => ({
  id, name: id, type: "IMAGE", layer: "CHARACTER", visible: true, position: { x, y: 0 },
  metadata: { [META_KEY]: { hp: 12, hpMax: 12, conditions: { version: 2, instances: [] }, ...meta } },
});
const scene = { metadata: { [`${ID}/state`]: { order: ["bard", "ally"], current: 0, round: 1 } }, items: [
  token("bard", 0, {
    initiativeCard: { classFeaturesConfigured: true, enabledClassFeatureIds: [FEATURE], characterBuild: [{ classId: "bardo", level: 5, subclassId: "" }] },
    classFeatureState: { version: 1, resources: { [POOL]: { current: 3, maximum: 3, unlimited: false } }, instances: [] },
  }),
  token("ally", 300),
] };
const channels = new Map();
const events = [];
const itemsFor = (ids) => scene.items.filter((item) => (typeof ids === "function" ? ids(item) : !Array.isArray(ids) || ids.includes(item.id))).map(clone);

mock.module("@owlbear-rodeo/sdk", { exports: {
  default: {
    onReady() {},
    player: { getRole: async () => "GM", getId: async () => "gm", getSelection: async () => ["ally"] },
    room: { id: "bardic-inspiration-room", getMetadata: async () => ({}), setMetadata: async () => {} },
    scene: {
      isReady: async () => true,
      onReadyChange: () => () => {},
      onMetadataChange: () => () => {},
      getMetadata: async () => clone(scene.metadata),
      setMetadata: async (update) => { scene.metadata = { ...scene.metadata, ...clone(update) }; },
      items: {
        getItems: async (ids) => itemsFor(ids),
        getItemBounds: async ([id]) => {
          const { x, y } = scene.items.find((item) => item.id === id)?.position || { x: 0, y: 0 };
          return { min: { x, y }, max: { x: x + 150, y: y + 150 }, width: 150, height: 150, center: { x: x + 75, y: y + 75 } };
        },
        updateItems: async (ids, updater) => {
          const drafts = new Map(produce(itemsFor(ids), updater).map((item) => [item.id, item]));
          scene.items = scene.items.map((item) => drafts.get(item.id) || item);
        },
        addItems: async (items) => { scene.items.push(...clone(items || [])); },
        deleteItems: async (ids) => { scene.items = scene.items.filter((item) => !ids.includes(item.id)); },
      },
      grid: { getDpi: async () => 150, getScale: async () => ({ parsed: { multiplier: 1.5, unit: "m" } }) },
    },
    broadcast: {
      onMessage(channel, listener) {
        const set = channels.get(channel) || new Set();
        channels.set(channel, set.add(listener));
        return () => set.delete(listener);
      },
      async sendMessage(channel, data) {
        if (channel === CHANNEL) events.push(clone(data));
        for (const listener of [...(channels.get(channel) || [])]) listener({ data: clone(data) });
      },
    },
    notification: { show: async () => {} },
  },
  buildLabel: () => ({ build: () => ({ id: "label" }) }), buildImage: () => ({ build: () => ({ id: "image" }) }),
  buildText: () => ({ build: () => ({ id: "text" }) }), buildShape: () => ({ build: () => ({ id: "shape" }) }),
  buildPath: () => ({ build: () => ({ id: "path" }) }), Command: class Command {},
} });

const { buildMatchedVisualEvent, isMatchedClassFeatureVisual, isMatchedSpellVisualSpell, matchedVisualLayerPlan } = await import("../src/embersMatchedVisualCore.js");
const { activeMatchedVisualLifecycles, rehydrationLayers } = await import("../src/embersVisualRehydrationCore.js");
const { catalog } = await import("../src/studioDirection.js");
const effects = await import("../src/effectsMutations.js");
const historyOwner = await import("../src/historyOwner.js");
const { activateClassFeature, spendBardicInspirationDie } = await import("../src/classFeatureRuntime.js");
test.after(() => { effects.unmountEffectsMutationCoordinatorService(); historyOwner.unmountHistoryOwner(); });

const actors = ["bard", "ally"].map((id, i) => ({ id, center: { x: 75 + 300 * i, y: 75 }, diameter: 150 }));
const build = (facts = {}, targets = [actors[1]], mode = "start") => buildMatchedVisualEvent({
  spellId: FEATURE, casterId: "bard", caster: actors[0], targets, targetIds: targets.map((t) => t.id),
  eventId: "gift", lifecycleId: "gift", sceneDpi: 150, facts, mode,
});
const ids = (event) => (event?.layers || []).map((layer) => layer.effectId);
const until = async (ready) => { for (let i = 0; i < 200 && !ready(); i++) await new Promise((r) => setTimeout(r, 5)); assert.ok(ready()); };
const meta = (id) => scene.items.find((item) => item.id === id).metadata[META_KEY];

test("the voice rises on the Bard, the gift and the kept die on the ally, on the approved timing", () => {
  const { layers } = build();
  assert.deepEqual(ids({ layers }), ["f-voice-B", "f-gift-B", "f-die-B"]);
  assert.deepEqual(layers.map((layer) => layer.attachedTo), ["caster", "target", "target"]);
  assert.deepEqual(layers.map((layer) => Math.round(layer.delay)), [0, 400, 2067]);
  assert.deepEqual(layers.map((layer) => layer.persistent), [false, false, true]);
  assert.equal(Math.round(layers[2].effect.fadeInMs), 400);
  assert.ok(layers[2].fadeOutMs > 0);
  for (const layer of layers) {
    const { url } = matchedVisualLayerPlan(layer, 150);
    assert.ok(url.startsWith("/vfx/") && existsSync(new URL(`../public${url}`, import.meta.url)), url);
  }
  assert.equal(build({}, [actors[0]])?.layers.length || 0, 1, "never a die on the Bard");
});

test("the spent die is its own cue and never shows by itself", () => {
  assert.deepEqual(ids(build({ cue: "spend" })), ["f-spent-B"]);
  assert.deepEqual(ids(build({}, [actors[1]], "end")), []);
  assert.equal(isMatchedClassFeatureVisual(FEATURE), true);
  assert.equal(isMatchedSpellVisualSpell(FEATURE), false, "a class feature is not a spell");
  assert.equal(catalog.some((entry) => entry.id === FEATURE), false);
});

test("a client that comes back sees only the kept die", () => {
  const items = [{ id: "bard", metadata: { [META_KEY]: { classFeatureState: { version: 1, resources: {}, instances: [
    { featureId: FEATURE, instanceId: "gift", sourceId: "bard", targetIds: ["ally"], startedRound: 1, durationRounds: 100 }] } } } }];
  const [entry] = activeMatchedVisualLifecycles(items, { isFeatureVisual: isMatchedClassFeatureVisual, currentRound: 2 });
  assert.deepEqual([entry.featureId, entry.targetIds], [FEATURE, ["ally"]]);
  const layers = rehydrationLayers(build().layers);
  assert.deepEqual(layers.map((layer) => [layer.effectId, layer.delay]), [["f-die-B", 0]]);
});

test("«Dado speso» ends the gift, gives nothing back and plays its clip once", async () => {
  assert.equal(await historyOwner.mountHistoryOwner(), true);
  assert.equal(await effects.mountEffectsMutationCoordinatorService(), true);
  await activateClassFeature({ sourceId: "bard", featureId: FEATURE, targetIds: ["ally"] });
  await until(() => events.length === 1);
  assert.deepEqual([events[0].mode, ids(events[0])], ["start", ["f-voice-B", "f-gift-B", "f-die-B"]]);
  const instance = meta("bard").classFeatureState.instances[0];
  assert.equal(meta("ally").conditions.instances[0].effectId, FEATURE);
  const uses = meta("bard").classFeatureState.resources[POOL].current;
  assert.equal(uses, 2);

  events.length = 0;
  await spendBardicInspirationDie("bard", instance.instanceId);
  await until(() => events.length === 2);
  const end = events.find((event) => event.mode === "end");
  const spent = events.find((event) => event.mode === "start");
  assert.equal(end.lifecycleId, instance.instanceId);
  assert.deepEqual(ids(spent), ["f-spent-B"]);
  assert.notEqual(spent.lifecycleId, instance.instanceId, "the ended die does not silence it");
  assert.deepEqual(spent.targetIds, ["ally"]);
  assert.deepEqual(meta("bard").classFeatureState.instances, []);
  assert.deepEqual(meta("ally").conditions?.instances || [], []);
  assert.equal(meta("bard").classFeatureState.resources[POOL].current, uses);

  events.length = 0;
  await assert.rejects(spendBardicInspirationDie("bard", instance.instanceId), /già terminata/);
  assert.equal(events.length, 0);
});
