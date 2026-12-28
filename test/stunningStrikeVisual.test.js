// Stunning Strike's own clips: the Monk's open palm, the wave it raises, the wave held while stunned, and its end.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test, { mock } from "node:test";
import { produce } from "immer";
import { createVersionedIndexedDB, versionedKeyRange } from "../test-support/fakeVersionedIndexedDb.js";
import { ID } from "../src/constants.js";

const META_KEY = `${ID}/meta`;
const FEATURE = "monaco-colpo-stordente";
const LOCAL = `${ID}/embersMatchedVisual`;
const LOOP = "f-monk-vertigine-A";
const CHANNEL = `${ID}/embers-matched-visual`;
const clone = (value) => (value === undefined ? undefined : structuredClone(value));

globalThis.indexedDB = createVersionedIndexedDB();
globalThis.IDBKeyRange = versionedKeyRange;
globalThis.location = { pathname: "/background.html" };
// In Owlbear il filmato del palmo avanza sul clock locale anche senza orologio VTT.
globalThis.requestAnimationFrame = callback => setTimeout(() => callback(performance.now()), 16);

const fists = { id: "fists", label: "Colpo senz'armi", kind: "attack", range: "melee", components: [{ type: "bludgeoning", formula: "1d6+3" }] };
const monk = () => ({
  initiativeCard: { classFeaturesConfigured: true, enabledClassFeatureIds: [FEATURE], characterBuild: [{ classId: "monaco", level: 5, subclassId: "" }],
    abilityModifiers: { wis: 3 }, quickActions: [fists] },
  inInitiative: true,
});
const token = (id, x, meta = {}) => ({
  id, name: id, type: "IMAGE", layer: "CHARACTER", visible: true, position: { x, y: 0 },
  metadata: { [META_KEY]: { hp: 40, hpMax: 40, inInitiative: true, conditions: { version: 2, instances: [] }, ...meta } },
});
const scene = { metadata: { [`${ID}/state`]: { order: ["monk", "ogre", "monk2"], current: 0, round: 1 } },
  items: [token("monk", 0, monk()), token("ogre", 150), token("monk2", 300, monk())] };
const local = { items: [], added: [] };
let built = 0;
function imageBuilder(image) {
  const item = { id: `clip-${++built}`, image, metadata: {} };
  const builder = new Proxy({}, { get: (_, key) => key === "build" ? () => item
    : (value) => { item[key] = key === "metadata" ? { ...item.metadata, ...value } : value; return builder; } });
  return builder;
}
const channels = new Map();
const events = [];
const itemsFor = (ids) => scene.items.filter((item) => (typeof ids === "function" ? ids(item) : !Array.isArray(ids) || ids.includes(item.id))).map(clone);

mock.module("@owlbear-rodeo/sdk", { exports: {
  default: {
    onReady() {},
    player: { getRole: async () => "GM", getId: async () => "gm", getSelection: async () => ["ogre"] },
    room: { id: "stunning-strike-room", getMetadata: async () => ({}), setMetadata: async () => {} },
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
      local: {
        getItems: async (ids) => local.items.filter((item) => (typeof ids === "function" ? ids(item) : !ids || ids.includes(item.id))).map(clone),
        addItems: async (items) => { local.items.push(...clone(items)); local.added.push(...clone(items)); },
        updateItems: async () => {},
        deleteItems: async (ids) => { local.items = local.items.filter((item) => !ids.includes(item.id)); },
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
  buildLabel: () => ({ build: () => ({ id: "label" }) }), buildImage: imageBuilder,
  buildText: () => ({ build: () => ({ id: "text" }) }), buildShape: () => ({ build: () => ({ id: "shape" }) }),
  buildPath: () => ({ build: () => ({ id: "path" }) }), Command: class Command {},
} });

const { buildMatchedVisualEvent, isMatchedClassFeatureVisual, isMatchedSpellVisualSpell, matchedVisualLayerPlan } = await import("../src/embersMatchedVisualCore.js");
const { rehydrationLayers } = await import("../src/embersVisualRehydrationCore.js");
const renderer = await import("../src/embersMatchedVisualRenderer.js");
const effects = await import("../src/effectsMutations.js");
const historyOwner = await import("../src/historyOwner.js");
const { activateClassFeature, deactivateClassFeature } = await import("../src/classFeatureRuntime.js");
const { createPcAttackRuntime } = await import("../src/pcAttackExecution.js");
test.after(async () => {
  await renderer.unmountEmbersMatchedVisualRenderer();
  delete globalThis.requestAnimationFrame;
  effects.unmountEffectsMutationCoordinatorService(); historyOwner.unmountHistoryOwner();
});

const at = (id, x, y = 75) => ({ id, center: { x, y }, diameter: 150 });
const build = (caster, target, mode = "start", facts = {}) => buildMatchedVisualEvent({
  spellId: FEATURE, casterId: "monk", caster, targets: [target], targetIds: [target.id],
  eventId: "stun", lifecycleId: "stun", sceneDpi: 150, facts, mode,
});
const ids = (event) => (event?.layers || []).map((layer) => layer.effectId);
const until = async (ready, label = "") => { for (let i = 0; i < 400 && !ready(); i++) await new Promise((r) => setTimeout(r, 10)); assert.ok(ready(), label); };
const meta = (id) => scene.items.find((item) => item.id === id).metadata[META_KEY];
const shown = (effectId) => local.items.map((item) => item.metadata[LOCAL]).filter((data) => data.effectId === effectId);

test("the open palm lands as the wave bursts, then the wave is held, on the approved timing", () => {
  const { layers } = build(at("monk", 75), at("ogre", 225));
  assert.deepEqual(ids({ layers }), ["f-monk-palmo-dolore-A-stun", "f-monk-capogiro-A", LOOP]);
  const [fist, wave, held] = layers;
  assert.equal(Math.round(fist.delay + fist.effect.accentMs), Math.round(wave.delay + wave.effect.accentMs), "one impact");
  assert.equal(Math.round(wave.delay + wave.effect.accentMs), 600);
  assert.equal(Math.round(held.delay), 1133);
  assert.equal(Math.round(held.effect.fadeInMs), 333);
  assert.deepEqual(layers.map((layer) => layer.persistent), [false, false, true]);
  assert.equal(fist.flight.monk, "palm");
  assert.ok(layers.slice(1).every((layer) => layer.attachedTo === "target" && layer.targetId === "ogre"));
  assert.ok(fist.z > 0, "the open palm stays over the wave");
  for (const layer of [...layers, ...build(at("monk", 75), at("ogre", 225), "end").layers]) {
    const { url } = matchedVisualLayerPlan(layer, 150);
    assert.ok(url.startsWith("/vfx/f-") && existsSync(new URL(`../public${url}`, import.meta.url)), url);
  }
  assert.equal(isMatchedClassFeatureVisual(FEATURE), true);
  assert.equal(isMatchedSpellVisualSpell(FEATURE), false, "a class feature is not a spell");
});

test("the open palm comes from the Monk in every direction and is never upside down; the wave never turns", () => {
  for (const [dx, dy] of [[150, 0], [150, 150], [0, 150], [-150, 150], [-150, 0], [-150, -150], [0, -150], [150, -150]]) {
    const [fist, wave] = build(at("monk", 0, 0), at("ogre", dx, dy)).layers;
    const turn = fist.rotation * Math.PI / 180, side = fist.mirror ? -1 : 1;
    // Where the clip's own rightward strike points once mirrored and turned.
    assert.ok(Math.hypot(side * Math.cos(turn) - dx / Math.hypot(dx, dy), side * Math.sin(turn) - dy / Math.hypot(dx, dy)) < 1e-9, `${dx},${dy}`);
    assert.ok(Math.cos(turn) > -1e-9, "thumb up");
    assert.equal(wave.rotation || 0, 0);
    assert.equal(wave.mirror, dx < 0);
  }
});

test("a client that comes back sees only the held wave", () => {
  assert.deepEqual(rehydrationLayers(build(at("monk", 75), at("ogre", 225)).layers).map((layer) => [layer.effectId, layer.delay]), [[LOOP, 0]]);
  assert.deepEqual(ids(build(at("monk", 75), at("ogre", 225), "end", { cue: "held" })), [], "still stunned by another Monk: no end clip");
});

const runtime = () => createPcAttackRuntime({ postDamage: async () => [], refreshLabels: async () => {} });
async function strike(sourceId, saveOutcome, outcome = "hit") {
  const attacks = runtime();
  const { sceneIdentity } = await attacks.getPcAttackPresentation(sourceId, "fists");
  return attacks.executePcAttack({ sourceId, actionId: "fists", targetId: "ogre", sceneIdentity, outcome,
    componentAmounts: outcome === "hit" ? { c1: 5 } : {}, expectedDefenses: {},
    activations: saveOutcome ? [{ id: FEATURE, saveOutcome }] : [] });
}

test("the console shows the stun only after a failed save; its end plays the last clip", async () => {
  assert.equal(await historyOwner.mountHistoryOwner(), true);
  assert.equal(await effects.mountEffectsMutationCoordinatorService(), true);
  renderer.mountEmbersMatchedVisualRenderer();

  await strike("monk", "");
  await strike("monk", "passed");
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(events.length, 0, "no clip without the failed save");
  assert.deepEqual(meta("monk").classFeatureState.instances, []);

  await strike("monk", "failed");
  await until(() => events.length === 1);
  const [instance] = meta("monk").classFeatureState.instances;
  assert.deepEqual([events[0].mode, ids(events[0]), events[0].targetIds], ["start", ["f-monk-palmo-dolore-A-stun", "f-monk-capogiro-A", LOOP], ["ogre"]]);
  assert.equal(events[0].lifecycleId, instance.instanceId, "the loop lasts with the active stun");
  await until(() => shown(LOOP).length === 1, "held wave");

  await deactivateClassFeature("monk", instance.instanceId);
  await until(() => events.length === 2);
  assert.deepEqual([events[1].mode, ids(events[1])], ["end", ["f-freed-B"]]);
  await until(() => shown(LOOP).length === 0, "the wave is gone");
});

test("two Monks, one held wave: the last clip waits for the last stun", async () => {
  events.length = 0;
  await activateClassFeature({ sourceId: "monk", featureId: FEATURE, targetIds: ["ogre"] });
  await until(() => shown(LOOP).length === 1, "first wave");
  const first = meta("monk").classFeatureState.instances[0].instanceId;
  await strike("monk2", "failed");
  const second = meta("monk2").classFeatureState.instances[0].instanceId;
  await until(() => shown(LOOP).length === 1 && shown(LOOP)[0].lifecycleId === second, "the new strike takes over");
  assert.equal((await renderer.rehydratePersistentVisuals()).rendered, 0, "never a second loop");

  events.length = 0;
  await deactivateClassFeature("monk2", second);
  await until(() => events.length === 1);
  assert.deepEqual([events[0].mode, ids(events[0])], ["end", []], "still stunned");
  await until(() => shown(LOOP).length === 1 && shown(LOOP)[0].lifecycleId === first, "the first wave comes back");

  await deactivateClassFeature("monk", first);
  await until(() => events.length === 2);
  assert.deepEqual(ids(events[1]), ["f-freed-B"]);
  await until(() => shown(LOOP).length === 0, "nothing left");
});
