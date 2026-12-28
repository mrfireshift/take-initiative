// The Barbarian's approved clips: who plays what, on the approved timing, and how each one ends.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test, { mock } from "node:test";
import { produce } from "immer";
import { createVersionedIndexedDB, versionedKeyRange } from "../test-support/fakeVersionedIndexedDb.js";
import { ID } from "../src/constants.js";

const META_KEY = `${ID}/meta`;
const path = (subclass, feature) => `barbaro-cammino-${subclass}-${feature}`;
const RAGE = "barbaro-ira";
const RELENTLESS = "barbaro-ira-implacabile";
const MENACE = path("del-berserker", "presenza-intimidatoria");
const ANCESTORS = path("del-guardiano-ancestrale", "protettori-ancestrali");
const SHIELD = path("del-guardiano-ancestrale", "spiriti-protettori");
const AVENGE = path("del-guardiano-ancestrale", "antenati-vendicativi");
const STORM = path("dell-araldo-della-tempesta", "aura-tempestosa");
const FURY = path("dell-araldo-della-tempesta", "tempesta-furibonda");
const totem = (animal) => path("del-combattente-totemico", `spirito-totemico-${animal}`);
const attuned = (animal) => path("del-combattente-totemico", `sintonia-totemica-${animal}`);
const ZEAL = path("dello-zelota", "presenza-zelante");
const DIVINE = path("dello-zelota", "furia-divina");
const BEAST = path("della-bestia", "forma-della-bestia");
const INFECT = path("della-bestia", "furia-contagiosa");
const HUNT = path("della-bestia", "chiamata-alla-caccia");
const SURGE = path("della-magia-selvaggia", "impeto-selvaggio");
const UNSTABLE = path("della-magia-selvaggia", "reazione-instabile");
const BOLSTER = path("della-magia-selvaggia", "magia-corroborante");
const CHANNEL = `${ID}/embers-matched-visual`;
const clone = (value) => (value === undefined ? undefined : structuredClone(value));

globalThis.indexedDB = createVersionedIndexedDB();
globalThis.IDBKeyRange = versionedKeyRange;
globalThis.location = { pathname: "/background.html" };

const token = (tokenId, x, meta = {}) => ({
  id: tokenId, name: tokenId, type: "IMAGE", layer: "CHARACTER", visible: true, position: { x, y: 0 },
  metadata: { [META_KEY]: { hp: 40, hpMax: 40, conditions: { version: 2, instances: [] }, ...meta } },
});
const barbarian = (tokenId, x, subclass, enabledClassFeatureIds) => token(tokenId, x, {
  initiativeCard: { classFeaturesConfigured: true, enabledClassFeatureIds: [RAGE, ...enabledClassFeatureIds], abilityModifiers: { str: 4, con: 4, cha: 1 }, level: 20, ac: 15, spellbook: {},
    characterBuild: [{ classId: "barbaro", level: 20, subclassId: `barbaro-cammino-${subclass}` }],
    quickActions: [{ id: "axe", label: "Ascia", kind: "attack", range: "melee", components: [{ type: "slashing", formula: "1d12+4" }] }] },
  classFeatureState: { version: 1, resources: {}, instances: [] },
});
// One square is 150 px: the ogre stands two squares from every Barbarian.
const scene = { metadata: { [`${ID}/state`]: { order: ["berserker", "ogre"], current: 0, round: 1 } }, items: [
  barbarian("berserker", 0, "del-berserker", [RELENTLESS, MENACE]),
  barbarian("guardian", 0, "del-guardiano-ancestrale", [ANCESTORS, SHIELD, AVENGE]),
  barbarian("herald", 0, "dell-araldo-della-tempesta", [STORM, `${STORM}-tundra`, FURY]),
  barbarian("bear", 0, "del-combattente-totemico", [totem("orso"), attuned("aquila"), attuned("lupo")]),
  barbarian("eagle", 0, "del-combattente-totemico", [totem("aquila"), attuned("aquila")]),
  barbarian("zealot", 0, "dello-zelota", [ZEAL, DIVINE]),
  barbarian("beast", 0, "della-bestia", [BEAST, INFECT, HUNT, `${BEAST}-morso`, `${BEAST}-coda`]),
  barbarian("wild", 0, "della-magia-selvaggia", [SURGE, UNSTABLE, BOLSTER]),
  token("ogre", 300, { attitude: "enemy" }), token("wolf", 450, { attitude: "enemy" }), token("ally", 150, { attitude: "ally", hp: 10 }), token("far", 6000),
] };
let selection = [];
const channels = new Map();
const events = [];
const itemsFor = (ids) => scene.items.filter((item) => (typeof ids === "function" ? ids(item) : !Array.isArray(ids) || ids.includes(item.id))).map(clone);

mock.module("@owlbear-rodeo/sdk", { exports: {
  default: {
    onReady() {},
    player: { getRole: async () => "GM", getId: async () => "gm", getSelection: async () => selection },
    room: { id: "barbarian-room", getMetadata: async () => ({}), setMetadata: async () => {} },
    scene: {
      isReady: async () => true,
      onReadyChange: () => () => {},
      onMetadataChange: () => () => {},
      getMetadata: async () => clone(scene.metadata),
      setMetadata: async (update) => { scene.metadata = { ...scene.metadata, ...clone(update) }; },
      items: {
        getItems: async (ids) => itemsFor(ids),
        getItemBounds: async ([itemId]) => {
          const { x, y } = scene.items.find((item) => item.id === itemId)?.position || { x: 0, y: 0 };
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

const { buildMatchedVisualEvent } = await import("../src/embersMatchedVisualCore.js");
const { activeMatchedVisualLifecycles, FEATURE_PLACE_META_KEY } = await import("../src/embersVisualRehydrationCore.js");
const { featureDirections } = await import("../src/spellDirection.js");
const { activationVisualHint, featureVisualElements, joinWait, repeatedFeatureVisual } = await import("../src/featureScores.js");
const effects = await import("../src/effectsMutations.js");
const historyOwner = await import("../src/historyOwner.js");
const runtime = await import("../src/classFeatureRuntime.js");
const { activateClassFeature, deactivateClassFeature, useClassFeatureReaction, showClassFeatureVisual, placeClassFeatureVisual, burstPlacedFeature } = runtime;
const { createPcAttackRuntime } = await import("../src/pcAttackExecution.js");
test.after(() => { effects.unmountEffectsMutationCoordinatorService(); historyOwner.unmountHistoryOwner(); });

const at = (tokenId, x, y = 75) => ({ id: tokenId, center: { x, y }, diameter: 150 });
const squares = (n) => at(`s${n}`, 75 + 150 * n);
const build = (feature, targets = [squares(2)], facts = {}, mode = "start", preview = null) => buildMatchedVisualEvent({
  spellId: feature, casterId: "barbarian", caster: at("barbarian", 75), targets, targetIds: targets.map((t) => t.id),
  eventId: "use", lifecycleId: "use", sceneDpi: 150, gridScale: { multiplier: 1.5, unit: "m" }, facts, mode, preview,
});
const self = [at("barbarian", 75)];
const name = (layer) => layer.effect.asset.slice(5, -5);
const frame = (layer) => Math.round(layer.delay * 30 / 1000);
const clips = (event) => (event?.layers || []).map(name);
const plan = (event) => event.layers.map((layer) => [name(layer), layer.attachedTo, frame(layer), layer.persistent]);
const turned = (layer) => [name(layer), Math.abs(Math.round(layer.rotation || 0)), layer.mirror === true];
const until = async (ready, label = "") => { for (let i = 0; i < 400 && !ready(); i++) await new Promise((r) => setTimeout(r, 5)); assert.ok(ready(), label); };
const settle = () => new Promise((resolve) => setTimeout(resolve, 80));
const item = (tokenId) => scene.items.find((entry) => entry.id === tokenId);
const meta = (tokenId) => item(tokenId).metadata[META_KEY];
const instances = (tokenId) => meta(tokenId).classFeatureState.instances;
const edit = (tokenId, change) => { scene.items = scene.items.map((entry) => { if (entry.id !== tokenId) return entry;
  const copy = structuredClone(entry); change(copy.metadata[META_KEY]); return copy; }); };
const rested = (tokenId) => edit(tokenId, (value) => { value.classFeatureState = { version: 1, resources: {}, instances: [] }; value.conditions = { version: 2, instances: [] };
  value.tempHp = 0; delete value.pcAttackState; });
const fresh = (tokenId, picked = []) => { events.length = 0; selection = picked; rested(tokenId); };
const turnOf = (order, round = 1) => { scene.metadata = { ...scene.metadata, [`${ID}/state`]: { order, current: 0, round } }; };

test("every Barbarian feature has its approved clips in the catalog", async () => {
  const { CLASS_FEATURE_BY_ID } = await import("../src/classFeatureCatalog.js");
  const scores = featureDirections.filter((score) => score.id.startsWith("barbaro-"));
  assert.equal(scores.length, 32);
  const used = new Set();
  for (const { id: featureId, phases } of scores) {
    assert.ok(CLASS_FEATURE_BY_ID.has(featureId), featureId);
    for (const { clip } of phases) { used.add(clip); assert.ok(existsSync(new URL(`../public/vfx/${clip}.webm`, import.meta.url)), clip); }
  }
  // Of the 48 approved, the ice that stays (f-ice-gripped) waits for a state of the app that ends it.
  assert.equal(used.size, 53);
  const phaseIds = scores.flatMap((score) => score.phases.map((phase) => phase.id));
  assert.equal(new Set(phaseIds).size, phaseIds.length);
  // Without clips by choice: what reveals something secret, and what the circle of an aura already shows.
  assert.deepEqual(scores.filter((score) => /consapevolezza|consultare|protettrice|avventato/.test(score.id)), []);
});

test("Rage is one opening: what starts with it joins at its frame, however late its command", () => {
  assert.deepEqual(plan(build(RAGE, self)), [["f-rage-A", "caster", 0, false], ["f-raging-A", "caster", 40, true]]);
  const score = (id) => featureDirections.find((entry) => entry.id === id);
  for (const id of [STORM, SURGE, BEAST, totem("orso"), totem("aquila"), totem("lupo")]) {
    assert.deepEqual([joinWait(score(id), 0), joinWait(score(id), 12.4), joinWait(score(id), 45)], [20, 8, 0], id);
  }
  assert.deepEqual([joinWait(score(HUNT), 5), joinWait(score(attuned("aquila")), 5, [totem("orso")]), joinWait(score(attuned("aquila")), 5)], [57, 65, 15]);
  assert.deepEqual([joinWait(score(RAGE), 5), joinWait(score(SURGE), NaN)], [0, 0]);
});

test("Storm Aura: the storm of its environment around the Barbarian, the answers on whom it reaches", () => {
  const desert = build(STORM, [...self, squares(1), squares(2)], { element: "deserto", wait: 20 });
  assert.deepEqual(plan(desert), [["f-tempest-desert-A", "caster", 20, false], ["f-scorched-A", "target", 24, false], ["f-scorched-A", "target", 24, false]], "never on the Barbarian");
  assert.equal(desert.layers[0].radius, 300);
  assert.deepEqual(clips(build(STORM, [squares(1)], { element: "mare" })), ["f-tempest-sea-A", "f-sea-bolt-A"]);
  assert.deepEqual(clips(build(STORM, [squares(1), squares(2)], { element: "mare" })), ["f-tempest-sea-A"], "one bolt, one creature");
  assert.deepEqual(build(STORM, [...self, squares(1), squares(2)], { element: "tundra", gained: ["barbarian", "s1"] }).layers.map((layer) => [name(layer), layer.targetId || ""]),
    [["f-tempest-tundra-A", ""], ["f-rimed-A", "barbarian"], ["f-rimed-A", "s1"]]);
  for (const [land, storm, answer] of [["deserto", "f-tempest-desert-A", "f-scorched-A"], ["mare", "f-tempest-sea-A", "f-sea-bolt-A"], ["tundra", "f-tempest-tundra-A", "f-rimed-A"]]) {
    assert.deepEqual(plan(build(`${STORM}-${land}`)), [[storm, "caster", 0, false], [answer, "target", 4, false]], `${land}: again on a later turn`);
  }
  for (const [land, clip] of [["deserto", "f-scorched-A"], ["mare", "f-sea-fells-A"], ["tundra", "f-ice-grip-A"]]) assert.deepEqual(clips(build(FURY, undefined, { element: land })), [clip]);
  assert.deepEqual([featureVisualElements(FURY), featureVisualElements(DIVINE)], [[], ["radiant", "necrotic"]], "the environment is the Aura's, the damage is chosen");
});

test("the ancestors stand around the creature hit; the one who protects faces the attacker and the avenger answers", () => {
  assert.deepEqual(plan(build(ANCESTORS)), [["f-ancestors-A", "target", 0, false], ["f-ancestors-held-A", "target", 34, true]]);
  const shown = (feature, targets) => build(feature, targets, { fallen: "ally" }).layers.map((layer) => [...turned(layer), layer.targetId, frame(layer)]);
  const east = [at("ally", 225), at("ogre", 525)], west = [at("ally", 525), at("ogre", 225, 375)];
  assert.deepEqual([shown(SHIELD, east), shown(AVENGE, east)], [[["f-spirit-shield-A", 0, false, "ally", 0]], [["f-spirit-avenge-A", 0, false, "ogre", 18]]]);
  assert.deepEqual([shown(SHIELD, west), shown(AVENGE, west)], [[["f-spirit-shield-A", 0, true, "ally", 0]], [["f-spirit-avenge-A", 0, true, "ogre", 18]]], "mirrored, never turned");
});

test("the other paths on the approved timing, on the right creature", () => {
  assert.deepEqual(plan(build(MENACE)), [["f-menace-A", "target", 0, false], ["f-menaced-A", "target", 42, true]]);
  assert.deepEqual(plan(build(MENACE, undefined, { renewed: true })), [["f-menaced-A", "target", 0, true]], "kept up: no second roar");
  assert.deepEqual(plan(build(RELENTLESS, [])), [["f-relentless-A", "caster", 0, false]]);
  const litany = build(ZEAL, [squares(1), squares(4), squares(6)]);
  assert.deepEqual(plan(litany), [["f-litany-A", "caster", 0, false], ["f-litany-heard-A", "target", 29, false], ["f-litany-heard-A", "target", 38, false], ["f-litany-heard-A", "target", 44, false]]);
  assert.deepEqual(litany.layers.slice(1).map((layer) => layer.mirror === true), [false, true, false], "a row of allies is not one image repeated");
  assert.deepEqual([clips(build(DIVINE)), clips(build(DIVINE, undefined, { element: "necrotic" }))], [["f-brand-radiant-A"], ["f-brand-necrotic-A"]]);
  assert.deepEqual(["morso", "artigli", "coda"].map((element) => plan(build(BEAST, self, { element }))), [[["f-beast-bite-A", "caster", 0, false]], [["f-beast-claws-A", "caster", 0, false]], [["f-beast-tail-A", "caster", 0, false]]]);
  assert.deepEqual(plan(build(HUNT, [squares(1), squares(2)], { wait: 62 })), [["f-blood-moon-A", "caster", 62, false], ["f-pack-eyes-A", "target", 116, false], ["f-pack-eyes-A", "target", 121, false]]);
  assert.deepEqual(plan(build(`${BEAST}-morso`, [])), [["f-bite-heals-A", "caster", 0, false]]);
  assert.deepEqual(build(`${BEAST}-coda`, [at("barbarian", 75), at("ogre", -225)], { fallen: "barbarian" }).layers.map((layer) => [...turned(layer), layer.targetId]), [["f-tail-parry-A", 0, true, "barbarian"]]);
  assert.deepEqual(build(attuned("lupo"), [at("ogre", -75, 225)]).layers.map(turned), [["f-wolf-fells-A", 0, true]], "the ground stays level");
  for (const [animal, clip] of [["orso", "f-totem-bear-A"], ["aquila", "f-totem-eagle-A"], ["lupo", "f-totem-wolf-A"]]) assert.deepEqual(plan(build(totem(animal), self, { wait: 20 })), [[clip, "caster", 20, false]]);
  assert.deepEqual([clips(build(INFECT)), clips(build(BOLSTER)), clips(build(UNSTABLE, []))], [["f-infected-A"], ["f-bolstered-A"], ["f-wild-surge-A"]]);
});

test("Wild Surge: the eruption opens every result, and what the roll gives comes out of it", () => {
  const surge = (element, targets = self, more = {}) => plan(build(SURGE, targets, { element, ...more }));
  const eruption = ["f-wild-surge-A", "caster", 0, false];
  assert.deepEqual(surge("1", [...self, squares(1), squares(2)], { gained: ["barbarian"] }), [eruption, ["f-tendrils-A", "target", 30, false], ["f-tendrils-A", "target", 30, false], ["f-tendrils-gift-A", "caster", 46, false]]);
  assert.deepEqual(surge("1"), [eruption], "no temporary hit points, no gift");
  for (const result of ["2", "3", "5", "7"]) assert.deepEqual(surge(result), [eruption], result);
  assert.deepEqual([surge("4"), surge("6")], [[eruption, ["f-infused-axe-A", "caster", 30, false]], [eruption, ["f-guard-lights-A", "caster", 30, false]]]);
  assert.deepEqual(surge("8", [squares(2)]), [eruption, ["f-chest-light-A", "caster", 30, false], ["f-chest-bolt-A", "target", 36, false]]);
  assert.deepEqual([surge("8"), surge("8", [squares(1), squares(2)])], [[eruption], [eruption]], "the bolt has one target");
  assert.deepEqual(plan(build(`${SURGE}-risultato-8`)), [["f-chest-light-A", "caster", 0, false], ["f-chest-bolt-A", "target", 6, false]]);
  assert.deepEqual([clips(build(`${SURGE}-risultato-5`)), clips(build(`${SURGE}-risultato-5`, undefined, { cue: "hit" }))], [[], ["f-force-back-A"]]);
});

test("the leap and the spirit stand at the points chosen", () => {
  const preview = { start: { x: 675, y: 75 }, origin: { x: 75, y: 75 }, destination: { x: 675, y: 75 }, type: "circle" };
  const placed = (feature, mode) => build(feature, [], {}, mode, preview).layers.map((layer) => [name(layer), layer.center.x, frame(layer), layer.persistent]);
  assert.deepEqual(placed(`${SURGE}-risultato-2`), [["f-leap-leaves-A", 75, 0, false], ["f-leap-lands-A", 675, 14, false]]);
  assert.deepEqual(placed(`${SURGE}-risultato-3`), [["f-wisp-A", 675, 0, false], ["f-wisp-held-A", 675, 28, true]]);
  assert.deepEqual(placed(`${SURGE}-risultato-3`, "end"), [["f-wisp-burst-A", 675, 0, false]]);
  for (const result of ["2", "3"]) assert.deepEqual(clips(build(`${SURGE}-risultato-${result}`, self)), [], "activated without a point: nothing");
});

test("from the sheet: Rage starts with everything the path adds to it, each thing in its time", async () => {
  assert.equal(await historyOwner.mountHistoryOwner(), true);
  assert.equal(await effects.mountEffectsMutationCoordinatorService(), true);
  const rage = async (sourceId, count, picked = [], more = {}) => {
    fresh(sourceId, picked);
    turnOf([sourceId, "ogre"]);
    await activateClassFeature({ sourceId, featureId: RAGE, ...more });
    if (more.then) await activateClassFeature({ sourceId, ...more.then });
    await until(() => events.length >= count, sourceId);
    await settle();
    assert.equal(events.length, count, sourceId);
    return events.map((event) => ({ feature: event.spellId, targets: [...event.targetIds].sort(), clips: clips(event), first: event.layers.length ? frame(event.layers[0]) : null }));
  };
  const opening = ["f-rage-A", "f-raging-A"];
  // The command of each child takes time: its clips count it, and never start after the frame of Rage they join.
  const joined = ({ first }, after, upTo) => assert.ok(first > after && first <= upTo, `${first}: ${after}-${upTo}`);
  assert.deepEqual((await rage("berserker", 1)).map((entry) => [entry.feature, entry.targets, entry.clips]), [[RAGE, ["berserker"], opening]]);
  const herald = await rage("herald", 2, ["ally", "ogre"]);
  assert.deepEqual([herald[0].clips, herald[1].clips[0]], [opening, "f-tempest-tundra-A"]);
  joined(herald[1], 0, 20);
  const bear = await rage("bear", 3);
  assert.deepEqual(bear.map((entry) => entry.clips), [opening, ["f-totem-bear-A"], ["f-totem-eagle-A"]]);
  joined(bear[1], 0, 20);
  joined(bear[2], 40, 70);
  assert.deepEqual((await rage("eagle", 2)).map((entry) => entry.clips), [opening, ["f-totem-eagle-A"]], "one eagle, not two");
  const beast = await rage("beast", 2, [], { then: { featureId: BEAST, choiceId: "artigli" } });
  assert.deepEqual(beast.map((entry) => entry.clips), [opening, ["f-beast-claws-A"]]);
  joined(beast[1], 0, 20);
  const hunt = await rage("beast", 2, ["ally"], { then: { featureId: HUNT, targetIds: ["ally"] } });
  assert.deepEqual(hunt.map((entry) => entry.clips), [opening, ["f-blood-moon-A", "f-pack-eyes-A"]]);
  joined(hunt[1], 30, 62);
  const wild = await rage("wild", 2, ["ogre", "far"], { autoChoiceIds: { [SURGE]: "1" }, autoChoiceValues: { [SURGE]: 7 } });
  assert.deepEqual(wild.map((entry) => entry.clips), [opening, ["f-wild-surge-A", "f-tendrils-A", "f-tendrils-gift-A"]]);
  assert.deepEqual([wild[1].targets, meta("wild").tempHp], [["ogre", "wild"], 7]);
  assert.deepEqual((await rage("wild", 2, ["ogre"], { autoChoiceIds: { [SURGE]: "8" } }))[1].clips, ["f-wild-surge-A", "f-chest-light-A", "f-chest-bolt-A"]);
});

test("the loops end with their feature, and whoever reloads finds them", async () => {
  const loops = (items, wanted) => activeMatchedVisualLifecycles(items, { isFeatureVisual: (value) => value === wanted }).filter((entry) => entry.casterId === "berserker").map((entry) => [entry.lifecycleId, entry.casterId, [...entry.targetIds].sort()]);
  for (const [sourceId, featureId, targetIds] of [["berserker", RAGE, ["berserker"]], ["berserker", MENACE, ["ogre"]]]) {
    fresh(sourceId);
    turnOf([sourceId, "ogre"]);
    await activateClassFeature({ sourceId, featureId, targetIds });
    await until(() => events.length === 1, featureId);
    const instance = instances(sourceId).find((entry) => entry.featureId === featureId);
    const others = structuredClone(scene.items);
    delete others.find((entry) => entry.id === sourceId).metadata[META_KEY].classFeatureState;
    const wanted = [[instance.instanceId, sourceId, targetIds]];
    assert.deepEqual([loops(scene.items, featureId), loops(others, featureId)], [wanted, wanted], featureId);
    await deactivateClassFeature(sourceId, instance.instanceId);
    await until(() => events.length === 2, featureId);
    // Each viewer chooses one of these alternatives from the phase of its own live loop.
    const alternatives = featureId === RAGE ? ["f-ira-fine-A", "f-ira-fine-braci-A"] : [];
    assert.deepEqual([events[1].mode, events[1].lifecycleId, clips(events[1])], ["end", instance.instanceId, alternatives], featureId);
  }
});

test("Intimidating Presence kept up the next round does not roar again; a pause, or another creature, does", async () => {
  const menace = async (round, targetId) => {
    fresh("berserker");
    turnOf(["berserker", "ogre"], round);
    await activateClassFeature({ sourceId: "berserker", featureId: MENACE, targetIds: [targetId] });
    await until(() => events.length === 1);
    return clips(events[0]);
  };
  const whole = ["f-menace-A", "f-menaced-A"];
  assert.deepEqual([await menace(10, "wolf"), await menace(11, "wolf"), await menace(12, "ogre"), await menace(15, "wolf")], [whole, ["f-menaced-A"], whole, whole]);
  turnOf(["berserker", "ogre"]);
});

const attackWith = () => {
  const shown = [];
  const attacks = createPcAttackRuntime({ postDamage: async () => [], postTempHp: async () => {}, refreshLabels: async () => {}, emitFeature: async (event) => { shown.push(event); } });
  return async (sourceId, outcome, { riders = [], activations = [], targetId = "ogre", prepare = null } = {}) => {
    shown.length = 0; fresh(sourceId); if (prepare) edit(sourceId, prepare);
    turnOf([sourceId, "ogre"]);
    const { sceneIdentity } = await attacks.getPcAttackPresentation(sourceId, "axe");
    await attacks.executePcAttack({ sourceId, actionId: "axe", targetId, sceneIdentity, outcome, expectedDefenses: {},
      componentAmounts: outcome === "miss" ? {} : { c1: 1 }, riders, activations });
    await settle();
    return shown.map(({ featureId, casterId, targetIds, facts }) => [featureId, casterId, targetIds, facts]);
  };
};
const active = (featureId, choiceId = "") => (value) => {
  value.classFeatureState = { version: 1, resources: {}, instances: [{ instanceId: `i-${featureId}`, featureId, ...(choiceId ? { choiceId } : {}), targetIds: [], status: "active" }] };
};

test("from the console: the blow marks whom it hits, and nothing when it misses", async () => {
  const strike = attackWith();
  assert.deepEqual(await strike("zealot", "hit", { prepare: active(RAGE), riders: [{ id: DIVINE, type: "necrotic", amount: 3 }] }), [[DIVINE, "zealot", ["ogre"], { element: "necrotic" }]]);
  assert.deepEqual((await strike("bear", "critical", { prepare: active(RAGE), activations: [{ id: attuned("lupo") }] })).map((entry) => entry.slice(0, 3)), [[attuned("lupo"), "bear", ["ogre"]]]);
  assert.deepEqual(await strike("zealot", "miss", { prepare: active(RAGE) }), []);
});

test("Retribution: whoever hits the Barbarian takes its force", async () => {
  const { retributionVisual } = await import("../src/partySecondary.js");
  const target = (featureId, choiceId) => { const copy = token("wild", 0); active(featureId, choiceId)(copy.metadata[META_KEY]); return copy; };
  const wanted = { featureId: `${SURGE}-risultato-5`, casterId: "wild", targetIds: ["ogre"], eventId: "a1:retribution:wild", lifecycleId: "a1:retribution:wild", facts: { cue: "hit" }, persistent: false };
  for (const struck of [target(SURGE, "5"), target(`${SURGE}-risultato-5`)]) assert.deepEqual(retributionVisual("ogre", struck, "hit", "a1"), wanted);
  assert.equal(retributionVisual("ogre", target(SURGE, "4"), "hit", "a1"), null);
  assert.equal(retributionVisual("ogre", target(SURGE, "5"), "miss", "a1"), null);
  assert.equal(retributionVisual("ogre", token("ally", 0), "hit", "a1"), null);
  rested("wild"); edit("wild", active(SURGE, "5"));
  const strike = attackWith();
  assert.deepEqual(await strike("berserker", "hit", { targetId: "wild" }), [[`${SURGE}-risultato-5`, "wild", ["berserker"], { cue: "hit" }]]);
  assert.deepEqual(await strike("berserker", "miss", { targetId: "wild" }), []);
  rested("wild");
});

test("Spirit Shield: the ancestor with the damage taken away, the avenger only for whoever has it", async () => {
  const { showDamageReactions } = await import("../src/damageReactionVisuals.js");
  const record = { id: "ally", reactionId: "spirit-shield", reactorId: "guardian", amount: 9 };
  const shown = async (records) => {
    const list = [];
    showDamageReactions(async (event) => { list.push([event.featureId, event.casterId, event.targetIds, event.facts, event.sceneEpoch]); }, records, "ogre", "cmd", 3);
    await settle();
    return list;
  };
  const event = (feature, reactor) => [feature, reactor, ["ally", "ogre"], { fallen: "ally" }, 3];
  assert.deepEqual(await shown([record]), [event(SHIELD, "guardian"), event(AVENGE, "guardian")]);
  assert.deepEqual(await shown([{ ...record, reactorId: "berserker" }]), [event(SHIELD, "berserker")]);
  assert.deepEqual([await shown([{ ...record, amount: 0 }]), await shown(undefined)], [[], []]);
});

test("reactions: Raging Storm in the Aura's environment, Unstable Backlash replaces the previous surge, the tail when the attack misses", async () => {
  fresh("herald", ["ogre"]);
  await useClassFeatureReaction({ sourceId: "herald", featureId: FURY });
  await until(() => events.length === 1);
  assert.deepEqual([events[0].targetIds, clips(events[0])], [["ogre"], ["f-ice-grip-A"]]);
  fresh("wild", ["ogre"]);
  turnOf(["wild","ogre"]);
  await activateClassFeature({sourceId:"wild",featureId:RAGE,autoChoiceIds:{[SURGE]:"6"}});
  await settle();
  events.length=0;
  await useClassFeatureReaction({sourceId:"wild",featureId:UNSTABLE,trigger:"damage",choiceId:"5",
    instanceId:instances("wild").find(i=>i.featureId===SURGE).instanceId});
  await until(()=>events.some(e=>e.mode==="start"));
  assert.deepEqual(events.map(e=>[e.mode,clips(e)]),[["end",[]],["start",["f-wild-surge-A"]]]);
  const { reactionMissVisual, missVisualEvent } = await import("../src/reactionMissVisual.js");
  const kept = reactionMissVisual({ featureId: `${BEAST}-coda`, reactorId: "beast", protectedId: "" });
  assert.deepEqual(missVisualEvent(kept, { outcome: "miss", targetId: "beast", attackerId: "ogre", eventId: "a1" }).targetIds, ["beast", "ogre"]);
  assert.equal(missVisualEvent(kept, { outcome: "hit", targetId: "beast", attackerId: "ogre", eventId: "a1" }), null);
});

test("by hand: the storm of the later turns, the bite that heals, the second bolt, the rage that does not fall", async () => {
  const show = async (sourceId, featureId, picked) => {
    fresh(sourceId, picked);
    const before = JSON.stringify(scene.items);
    await showClassFeatureVisual({ sourceId, featureId });
    await until(() => events.length === 1, featureId);
    assert.equal(JSON.stringify(scene.items), before, "nothing is written");
    return [events[0].targetIds, clips(events[0])];
  };
  assert.deepEqual(await show("herald", `${STORM}-tundra`, ["herald", "ally", "far"]), [["herald", "ally"], ["f-tempest-tundra-A", "f-rimed-A", "f-rimed-A"]]);
  assert.deepEqual(await show("herald", `${STORM}-deserto`, []), [[], ["f-tempest-desert-A"]], "nobody reached: the storm alone");
  assert.deepEqual(await show("beast", `${BEAST}-morso`, ["ogre"]), [[], ["f-bite-heals-A"]]);
  assert.deepEqual(await show("wild", `${SURGE}-risultato-8`, ["ogre"]), [["ogre"], ["f-chest-light-A", "f-chest-bolt-A"]]);
  assert.deepEqual(await show("berserker", RELENTLESS, []), [[], ["f-relentless-A"]]);
  selection = [];
  await assert.rejects(showClassFeatureVisual({ sourceId: "wild", featureId: `${SURGE}-risultato-8` }));
});

test("what a result lets the Barbarian do again is on the Surge's card while it lasts, or on its own card", () => {
  const offered = (...args) => repeatedFeatureVisual(...args)?.id.slice(SURGE.length + 1) || null;
  assert.deepEqual(["", "1", "2", "3", "4", "5", "6", "7", "8"].map((choice) => offered(SURGE, choice)), [null, null, "risultato-2", "risultato-3", null, null, null, null, "risultato-8"]);
  assert.equal(offered(SURGE, "2", [`${SURGE}-risultato-2`]), null, "its own card has it");
  assert.equal(offered(`${SURGE}-risultato-2`, "", [`${SURGE}-risultato-2`]), "risultato-2");
  assert.equal(repeatedFeatureVisual(STORM, "tundra", [])?.id, `${STORM}-tundra`);
  assert.equal(repeatedFeatureVisual(STORM, "tundra", [`${STORM}-tundra`]), null);
  assert.equal(repeatedFeatureVisual("paladino-punizione-divina"), null);
});

test("Rage's card says whom to select for what starts with it", async () => {
  const { CLASS_FEATURE_BY_ID } = await import("../src/classFeatureCatalog.js");
  const rage = CLASS_FEATURE_BY_ID.get(RAGE);
  assert.equal(activationVisualHint(rage, [RAGE, MENACE]), "");
  assert.match(activationVisualHint(rage, [RAGE, STORM]), /^Aura Tempestosa: Per l'animazione, seleziona/);
  assert.match(activationVisualHint(rage, [RAGE, SURGE]), /^Impeto Selvaggio: Per l'animazione, seleziona/);
});

test("the leap moves the token under its clips, in one command; the spirit waits on the map and bursts as the turn passes", async () => {
  async function enterWildRage(choice,round) {
    fresh("wild");
    turnOf(["wild","ogre"],round);
    await activateClassFeature({sourceId:"wild",featureId:RAGE,autoChoiceIds:{[SURGE]:choice}});
    await settle();
    events.length=0;
  }
  await enterWildRage("2",3);
  await placeClassFeatureVisual({ sourceId: "wild", featureId: `${SURGE}-risultato-2`, position: { x: 600, y: 150 } });
  await until(() => item("wild").position.x === 600 && item("wild").visible, "the token is there, and visible");
  assert.deepEqual([item("wild").position, events.map(clips)], [{ x: 600, y: 150 }, [["f-leap-leaves-A", "f-leap-lands-A"]]]);
  assert.deepEqual(events[0].layers.map((layer) => [layer.center.x, layer.center.y]), [[75, 75], [675, 225]], "centres, not corners");
  await assert.rejects(placeClassFeatureVisual({sourceId:"wild",featureId:`${SURGE}-risultato-2`,position:{x:0,y:0}}),/bonus/);
  await enterWildRage("3",4);
  await placeClassFeatureVisual({ sourceId: "wild", featureId: `${SURGE}-risultato-3`, position: { x: 300, y: 150 } });
  const placed = meta("wild").wildSpirit;
  assert.deepEqual([events.map(clips), placed.point], [[["f-wisp-A", "f-wisp-held-A"]], { x: 300, y: 150 }]);
  const [loop] = activeMatchedVisualLifecycles(scene.items, { isFeatureVisual: (id) => id === `${SURGE}-risultato-3` });
  assert.deepEqual([loop.lifecycleId, loop.casterId, loop.preview.start], [placed.instanceId, "wild", { x: 300, y: 150 }], "whoever reloads finds it there");
  assert.equal(await burstPlacedFeature("wild", { turnKey: placed.turnKey }), false, "the same turn: it waits");
  assert.equal(await burstPlacedFeature("wild", { turnKey: "another" }), true);
  assert.deepEqual([events[1].mode, events[1].lifecycleId, clips(events[1]), item("wild").metadata[FEATURE_PLACE_META_KEY]], ["end", placed.instanceId, ["f-wisp-burst-A"], undefined]);
  assert.equal(await burstPlacedFeature("wild"), false);
  assert.ok(meta("wild").wildSpirit.targets.some(t=>t.id==="ogre"));
  await assert.rejects(placeClassFeatureVisual({ sourceId: "wild", featureId: SURGE, position: { x: 0, y: 0 } }));
  await assert.rejects(placeClassFeatureVisual({ sourceId: "wild", featureId: `${SURGE}-risultato-2` }));
});
