// The Bard's colleges with approved clips: who plays what, on the approved timing, and how each one ends.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test, { mock } from "node:test";
import { produce } from "immer";
import { createVersionedIndexedDB, versionedKeyRange } from "../test-support/fakeVersionedIndexedDb.js";
import { ID } from "../src/constants.js";

const META_KEY = `${ID}/meta`;
const COLLEGE = "bardo-collegio-";
const CONTAGIOUS = `${COLLEGE}dell-eloquenza-ispirazione-contagiosa`;
const UNSETTLING = `${COLLEGE}dell-eloquenza-parole-inquietanti`;
const ENTHRALLING = `${COLLEGE}dell-incanto-esibizione-estasiante`;
const MAJESTY = `${COLLEGE}dell-incanto-manto-di-maesta`;
const UNBREAKABLE = `${COLLEGE}dell-incanto-maesta-inviolabile`;
const ANIMATING = `${COLLEGE}della-creazione-creazione-animata`;
const BLADE = `${COLLEGE}delle-spade-virtuosismo-della-lama`;
const DEFENSIVE = `${BLADE}-virtuosismo-difensivo`;
const POOL = "bardo-ispirazione-bardica-usi";
const CHANNEL = `${ID}/embers-matched-visual`;
const clone = (value) => (value === undefined ? undefined : structuredClone(value));

globalThis.indexedDB = createVersionedIndexedDB();
globalThis.IDBKeyRange = versionedKeyRange;
globalThis.location = { pathname: "/background.html" };

const token = (id, x, meta = {}) => ({
  id, name: id, type: "IMAGE", layer: "CHARACTER", visible: true, position: { x, y: 0 },
  metadata: { [META_KEY]: { hp: 40, hpMax: 40, conditions: { version: 2, instances: [] }, ...meta } },
});
const bard = (id, x, subclassId, enabledClassFeatureIds) => token(id, x, {
  initiativeCard: { classFeaturesConfigured: true, enabledClassFeatureIds, abilityModifiers: { cha: 3, dex: 3 }, level: 15, ac: 15, spellbook: {},
    characterBuild: [{ classId: "bardo", level: 15, subclassId }],
    quickActions: [{ id: "sword", label: "Stocco", kind: "attack", range: "melee", components: [{ type: "piercing", formula: "1d8+3" }] }] },
  classFeatureState: { version: 1, resources: { [POOL]: { current: 3, maximum: 3, unlimited: false } }, instances: [] },
});
const scene = { metadata: { [`${ID}/state`]: { order: ["voice", "charm", "maker", "blade", "ogre", "chair"], current: 3, round: 1 } }, items: [
  bard("voice", 0, `${COLLEGE}dell-eloquenza`, [CONTAGIOUS, UNSETTLING]),
  bard("charm", 150, `${COLLEGE}dell-incanto`, [ENTHRALLING, MAJESTY, UNBREAKABLE]),
  bard("maker", 300, `${COLLEGE}della-creazione`, [ANIMATING]),
  bard("blade", 450, `${COLLEGE}delle-spade`, [BLADE, DEFENSIVE]),
  token("ogre", 600), token("chair", 750), token("far", 6000),
] };
let selection = [];
const channels = new Map();
const events = [];
const itemsFor = (ids) => scene.items.filter((item) => (typeof ids === "function" ? ids(item) : !Array.isArray(ids) || ids.includes(item.id))).map(clone);

mock.module("@owlbear-rodeo/sdk", { exports: {
  default: {
    onReady() {},
    player: { getRole: async () => "GM", getId: async () => "gm", getSelection: async () => selection },
    room: { id: "bard-colleges-room", getMetadata: async () => ({}), setMetadata: async () => {} },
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

const { buildMatchedVisualEvent, isMatchedSpellVisualSpell, matchedVisualLayerPlan } = await import("../src/embersMatchedVisualCore.js");
const { rehydrationLayers } = await import("../src/embersVisualRehydrationCore.js");
const { featureDirections } = await import("../src/spellDirection.js");
const effects = await import("../src/effectsMutations.js");
const historyOwner = await import("../src/historyOwner.js");
const { activateClassFeature, deactivateClassFeature, spendBardicInspirationDie, KEPT_DIE_SPENT_LABELS } = await import("../src/classFeatureRuntime.js");
const { createPcAttackRuntime } = await import("../src/pcAttackExecution.js");
test.after(() => { effects.unmountEffectsMutationCoordinatorService(); historyOwner.unmountHistoryOwner(); });

const at = (id, x) => ({ id, center: { x, y: 75 }, diameter: 150 });
const build = (feature, targets = [at("ogre", 675)], facts = {}, mode = "start") => buildMatchedVisualEvent({
  spellId: feature, casterId: "bard", caster: at("bard", 75), targets, targetIds: targets.map((t) => t.id),
  eventId: "use", lifecycleId: "use", sceneDpi: 150, facts, mode,
});
const clips = (event) => (event?.layers || []).map((layer) => layer.effect.asset.slice(5, -5));
const plan = (event) => event.layers.map((layer) => [layer.effect.asset.slice(5, -5), layer.attachedTo, Math.round(layer.delay * 30 / 1000), layer.persistent]);
const until = async (ready, label = "") => { for (let i = 0; i < 400 && !ready(); i++) await new Promise((r) => setTimeout(r, 5)); assert.ok(ready(), label); };
const meta = (id) => scene.items.find((item) => item.id === id).metadata[META_KEY];
const instances = (id) => meta(id).classFeatureState.instances;
const self = [at("bard", 75)];

test("each college feature on the approved timing, on the right creature", () => {
  assert.deepEqual(plan(build(CONTAGIOUS)), [["f-voice-B", "caster", 0, false], ["f-gift-B", "target", 12, false], ["f-die-B", "target", 62, true]]);
  assert.deepEqual(plan(build(UNSETTLING)), [["f-voice-B", "caster", 0, false], ["f-unsettle-B", "target", 12, false], ["f-unsettled-B", "target", 38, true]]);
  assert.deepEqual(plan(build(ENTHRALLING)), [["f-enthrall-B", "target", 0, false], ["f-enthralled-B", "target", 34, true]]);
  assert.deepEqual(plan(build(MAJESTY, self)), [["f-majesty-B", "caster", 0, false], ["f-crown-B", "caster", 36, true]]);
  assert.deepEqual(plan(build(UNBREAKABLE, self)), [["f-inviolable-B", "caster", 0, false], ["f-rays-B", "caster", 33, true]]);
  assert.deepEqual(plan(build(ANIMATING)), [["f-voice-B", "caster", 0, false], ["f-animate-B", "target", 12, false], ["f-dance-B", "target", 48, true]]);
  assert.deepEqual(plan(build(DEFENSIVE, self)), [["f-guard-B", "caster", 0, false]]);
  // Every charmed creature has its own loop.
  const crowd = build(ENTHRALLING, [1, 2, 3, 4, 5].map((n) => at(`c${n}`, 150 * n)));
  assert.equal(crowd.layers.filter((layer) => layer.persistent).length, 5);
  for (const { id, phases } of featureDirections) {
    assert.equal(isMatchedSpellVisualSpell(id), false, "a class feature is not a spell");
    for (const { clip } of phases) assert.ok(existsSync(new URL(`../public/vfx/${clip}.webm`, import.meta.url)), clip);
  }
  assert.ok(matchedVisualLayerPlan(build(UNSETTLING).layers[1], 150).url.startsWith("/vfx/f-unsettle-B"));
});

test("the used die has its own clip, and a client that comes back sees only the loops", () => {
  assert.deepEqual(clips(build(CONTAGIOUS, undefined, { cue: "spend" })), ["f-spent-B"]);
  assert.deepEqual(clips(build(UNSETTLING, undefined, { cue: "spend" })), ["f-subtracted-B"]);
  assert.deepEqual([KEPT_DIE_SPENT_LABELS[CONTAGIOUS], KEPT_DIE_SPENT_LABELS[UNSETTLING], KEPT_DIE_SPENT_LABELS[MAJESTY]], ["Dado speso", "Dado sottratto", undefined]);
  for (const [feature, targets, loops] of [[UNSETTLING, undefined, ["f-unsettled-B"]], [MAJESTY, self, ["f-crown-B"]], [DEFENSIVE, self, []]]) {
    assert.deepEqual(rehydrationLayers(build(feature, targets).layers).map((layer) => layer.effect.asset.slice(5, -5)), loops);
    assert.deepEqual(clips(build(feature, targets, {}, "end")), [], "no end clip of its own");
  }
});

test("from the card: the clips start with the feature and end with it", async () => {
  assert.equal(await historyOwner.mountHistoryOwner(), true);
  assert.equal(await effects.mountEffectsMutationCoordinatorService(), true);
  for (const [sourceId, featureId, targetIds, more] of [
    ["voice", UNSETTLING, ["ogre"], { value: 4 }], ["voice", CONTAGIOUS, ["ogre"], {}],
    ["charm", ENTHRALLING, ["ogre", "chair"], {}], ["charm", MAJESTY, ["charm"], {}], ["charm", UNBREAKABLE, ["charm"], {}],
  ]) {
    events.length = 0;
    await activateClassFeature({ sourceId, featureId, targetIds, ...more });
    await until(() => events.length === 1, featureId);
    assert.deepEqual([events[0].mode, events[0].targetIds], ["start", targetIds], featureId);
    const instance = instances(sourceId).find((entry) => entry.featureId === featureId);
    assert.equal(events[0].lifecycleId, instance.instanceId);
    await deactivateClassFeature(sourceId, instance.instanceId);
    await until(() => events.length === 2, featureId);
    assert.deepEqual([events[1].mode, events[1].lifecycleId, clips(events[1])], ["end", instance.instanceId, []], featureId);
  }
});

test("«Dado sottratto» ends the penalty, gives nothing back and plays its clip once", async () => {
  events.length = 0;
  await activateClassFeature({ sourceId: "voice", featureId: UNSETTLING, targetIds: ["ogre"], value: 5 });
  await until(() => events.length === 1);
  const [instance] = instances("voice");
  const uses = meta("voice").classFeatureState.resources[POOL].current;
  await spendBardicInspirationDie("voice", instance.instanceId);
  await until(() => events.length === 3);
  assert.deepEqual(clips(events.find((event) => event.mode === "start" && event !== events[0])), ["f-subtracted-B"]);
  assert.deepEqual(instances("voice"), []);
  assert.deepEqual(meta("ogre").conditions?.instances || [], []);
  assert.equal(meta("voice").classFeatureState.resources[POOL].current, uses);
  // Only a kept die can be confirmed.
  await activateClassFeature({ sourceId: "charm", featureId: UNBREAKABLE });
  await until(() => events.length === 4);
  await assert.rejects(spendBardicInspirationDie("charm", instances("charm")[0].instanceId), /già terminata/);
});

test("Creazione Animata acts on the object selected within 9 m, never on the Bard", async () => {
  events.length = 0;
  selection = [];
  await assert.rejects(activateClassFeature({ sourceId: "maker", featureId: ANIMATING }), /Seleziona almeno un bersaglio/);
  selection = ["maker"];
  await assert.rejects(activateClassFeature({ sourceId: "maker", featureId: ANIMATING }), /Seleziona almeno un bersaglio/);
  await assert.rejects(activateClassFeature({ sourceId: "maker", featureId: ANIMATING, targetIds: ["far"] }), /fuori portata/);
  assert.equal(events.length, 0);
  assert.deepEqual(instances("maker"), []);
  selection = ["maker", "chair"];
  await activateClassFeature({ sourceId: "maker", featureId: ANIMATING });
  await until(() => events.length === 1);
  assert.deepEqual([events[0].targetIds, clips(events[0])], [["chair"], ["f-voice-B", "f-animate-B", "f-dance-B"]]);
  assert.deepEqual(meta("chair").conditions.instances.map((entry) => entry.condition), ["Creazione Animata"]);
  assert.deepEqual(meta("maker").conditions?.instances || [], []);
});

test("Virtuosismo Difensivo from the console closes the guard on the Bard, not on the creature hit", async () => {
  events.length = 0;
  const attacks = createPcAttackRuntime({ postDamage: async () => [], refreshLabels: async () => {} });
  const { sceneIdentity } = await attacks.getPcAttackPresentation("blade", "sword");
  const strike = (outcome, more) => attacks.executePcAttack({ sourceId: "blade", actionId: "sword", targetId: "ogre", sceneIdentity, outcome, expectedDefenses: {}, ...more });
  await strike("miss", { componentAmounts: {}, activations: [] });
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(events.length, 0);
  await strike("hit", { componentAmounts: { c1: 5 }, activations: [{ id: DEFENSIVE, amount: 4, type: "piercing" }] });
  await until(() => events.length === 1, "guard");
  assert.deepEqual([events[0].casterId, events[0].targetIds, clips(events[0])], ["blade", ["blade"], ["f-guard-B"]]);
});
