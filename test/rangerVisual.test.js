// The Ranger's approved clips: who plays what, on the approved timing, and how each one ends.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test, { mock } from "node:test";
import { produce } from "immer";
import { createVersionedIndexedDB, versionedKeyRange } from "../test-support/fakeVersionedIndexedDb.js";
import { ID } from "../src/constants.js";

const META_KEY = `${ID}/meta`;
const PREY = "ranger-uccisore-di-mostri-preda-dell-uccisore";
const horizon = (feature) => `ranger-viandante-dell-orizzonte-${feature}`;
const fey = (feature) => `ranger-viandante-fatato-${feature}`;
const swarm = (feature) => `ranger-custode-degli-sciami-${feature}`;
const PLANAR = horizon("combattente-planare");
const ETHEREAL = horizon("passo-etereo");
const DISTANT = horizon("colpo-distante");
const SPECTRAL = horizon("difesa-spettrale");
const TWIST = fey("scambio-seducente");
const MISTY = fey("viandante-velato");
const DREADFUL = fey("colpi-terribili");
const BITES = swarm("sciame-riunito-danni-aggiuntivi");
const PUSH = swarm("sciame-riunito-spostare-il-bersaglio");
const STEP = swarm("sciame-riunito-muovere-il-ranger");
const TIDE = swarm("marea-avvolgente");
const DISPERSE = swarm("dispersione-brulicante");
const WHIRL = "ranger-cacciatore-multiattacco-attacco-turbinante";
const STORM = "ranger-revised-conclave-della-bestia-tempesta-di-artigli-e-zanne";
const CHANNEL = `${ID}/embers-matched-visual`;
const clone = (value) => (value === undefined ? undefined : structuredClone(value));

globalThis.indexedDB = createVersionedIndexedDB();
globalThis.IDBKeyRange = versionedKeyRange;
globalThis.location = { pathname: "/background.html" };

const token = (tokenId, x, meta = {}) => ({
  id: tokenId, name: tokenId, type: "IMAGE", layer: "CHARACTER", visible: true, position: { x, y: 0 },
  metadata: { [META_KEY]: { hp: 40, hpMax: 40, conditions: { version: 2, instances: [] }, ...meta } },
});
const ranger = (tokenId, x, subclassId, enabledClassFeatureIds) => token(tokenId, x, {
  attitude: "pc",
  initiativeCard: { classFeaturesConfigured: true, enabledClassFeatureIds, abilityModifiers: { dex: 4, wis: 3 }, level: 20, ac: 15, spellbook: {},
    characterBuild: [{ classId: "ranger", level: 20, subclassId }],
    quickActions: [{ id: "bow", label: "Arco", kind: "attack", range: "ranged", components: [{ type: "piercing", formula: "1d8+4" }] }] },
  classFeatureState: { version: 1, resources: {}, instances: [] },
});
// One square is 150 px: the ogre stands four squares from every Ranger, the goblin one.
const scene = { metadata: { [`${ID}/state`]: { order: ["slayer", "ogre"], current: 0, round: 1 } }, items: [
  ranger("slayer", 0, "ranger-uccisore-di-mostri", [PREY]),
  ranger("walker", 0, "ranger-viandante-dell-orizzonte", [PLANAR, ETHEREAL, DISTANT, SPECTRAL]),
  ranger("wanderer", 0, "ranger-viandante-fatato", [TWIST, MISTY, DREADFUL]),
  ranger("keeper", 0, "ranger-custode-degli-sciami", [swarm("sciame-riunito"), BITES, PUSH, STEP, TIDE, DISPERSE]),
  token("ogre", 600, { attitude: "enemy" }), token("goblin", 150, { attitude: "enemy" }), token("wolf", 1200, { attitude: "enemy" }),
  token("bear", 900, { attitude: "ally" }), token("ally", -150, { attitude: "ally" }),
] };
let selection = [];
const channels = new Map();
const events = [];
const itemsFor = (ids) => scene.items.filter((item) => (typeof ids === "function" ? ids(item) : !Array.isArray(ids) || ids.includes(item.id))).map(clone);

mock.module("@owlbear-rodeo/sdk", { exports: {
  default: {
    onReady() {},
    player: { getRole: async () => "GM", getId: async () => "gm", getSelection: async () => selection },
    room: { id: "ranger-room", getMetadata: async () => ({}), setMetadata: async () => {} },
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
const { activeMatchedVisualLifecycles, FEATURE_SPENT_META_KEY } = await import("../src/embersVisualRehydrationCore.js");
const { featureDirections } = await import("../src/spellDirection.js");
const { featurePassedByLabel, placeRangeFeet, repeatedFeatureVisual, strikesOnCue, whirlDelay } = await import("../src/featureScores.js");
const effects = await import("../src/effectsMutations.js");
const historyOwner = await import("../src/historyOwner.js");
const { activateClassFeature, deactivateClassFeature, showClassFeatureVisual, placeClassFeatureVisual, placeTargetIds } = await import("../src/classFeatureRuntime.js");
const { createPcAttackRuntime } = await import("../src/pcAttackExecution.js");
test.before(async()=>{
  assert.equal(await historyOwner.mountHistoryOwner(), true);
  assert.equal(await effects.mountEffectsMutationCoordinatorService(), true);
});
test.after(() => { effects.unmountEffectsMutationCoordinatorService(); historyOwner.unmountHistoryOwner(); });

const at = (tokenId, x, y = 75) => ({ id: tokenId, center: { x, y }, diameter: 150 });
const squares = (n) => at(`s${n}`, 75 + 150 * n);
const build = (feature, targets = [squares(2)], facts = {}, mode = "start", preview = null) => buildMatchedVisualEvent({
  spellId: feature, casterId: "ranger", caster: at("ranger", 75), targets, targetIds: targets.map((t) => t.id),
  eventId: "use", lifecycleId: "use", sceneDpi: 150, gridScale: { multiplier: 1.5, unit: "m" }, facts, mode, preview,
});
const self = [at("ranger", 75)];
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

// The clips with who they are on: the frame each starts at, and whether it stays.
const cast = (event) => event.layers.map((layer) => [name(layer), layer.targetId || layer.attachedTo, frame(layer), layer.persistent]);
const angle = (layer) => [Math.round(layer.rotation || 0), layer.mirror === true];

test("every Ranger feature has its approved clips in the catalog", async () => {
  const { CLASS_FEATURE_BY_ID } = await import("../src/classFeatureCatalog.js");
  const scores = featureDirections.filter((score) => score.id.startsWith("ranger-"));
  assert.equal(scores.length, 17);
  const used = new Set();
  for (const { id: featureId, phases } of scores) {
    assert.ok(CLASS_FEATURE_BY_ID.has(featureId), featureId);
    for (const { clip } of phases) { used.add(clip); assert.ok(existsSync(new URL(`../public/vfx/${clip}.webm`, import.meta.url)), clip); }
  }
  assert.equal(used.size, 44);
  const phaseIds = scores.flatMap((score) => score.phases.map((phase) => phase.id));
  assert.equal(new Set(phaseIds).size, phaseIds.length);
  // Without clips by choice: what reveals something secret, and what is resolved without a sign.
  assert.deepEqual(scores.filter((score) => /nemesi|consapevolezza|sensi-ferini|nascondersi|percezione|individuazione|svanire/.test(score.id)), []);
});

test("Slayer's Prey: the darts circle the prey, one strikes with the pose of the loop, another prey draws them away", () => {
  assert.deepEqual(cast(build(PREY)), [["f-silver-darts-A", "s2", 0, false], ["f-silver-darts-held-A", "s2", 36, true]]);
  assert.deepEqual(build(PREY, [at("up", 75, -525)]).layers.map(angle), [[-90, false], [-90, false]], "towards the prey");
  const [strike] = build(PREY, undefined, { cue: "hit" }).layers;
  assert.deepEqual([name(strike), strike.targetId, strike.asLoop, Math.round(strike.effect.accentMs * 30 / 1000)], ["f-silver-strike-A", "s2", "f-silver-darts-held-A", 7]);
  const passing = (gap) => build(PREY, [squares(2), squares(2 + gap)], { from: "s2" });
  assert.deepEqual(cast(passing(5)), [["f-silver-leaves-A", "s2", 0, false], ["f-silver-flies-A", "s7", 20, false],
    ["f-silver-darts-A", "s7", 28, false], ["f-silver-darts-held-A", "s7", 64, true]]);
  assert.deepEqual(cast(passing(2)), [["f-silver-leaves-A", "s2", 0, false], ["f-silver-darts-A", "s4", 22, false], ["f-silver-darts-held-A", "s4", 58, true]], "close by there is nothing to cross");
  const back = build(PREY, [squares(7), squares(2)], { from: "s7" }).layers;
  assert.ok(back.filter((layer) => layer.kind === "circle").every((layer) => layer.mirror === true), "all face the new prey, to the left");
  assert.deepEqual([back[1].source.x, back[1].destination.x], [1125, 375]);
});

test("Planar Warrior: both are marked, and the blow takes the two loops away", () => {
  assert.deepEqual(cast(build(PLANAR)), [["f-planar-A", "caster", 0, false], ["f-planar-held-A", "caster", 36, true], ["f-planar-mark-A", "s2", 20, false], ["f-planar-marked-A", "s2", 56, true]]);
  const blow = (cells) => build(PLANAR, [squares(cells)], { cue: "hit", spends: "i-planar" });
  assert.deepEqual(cast(blow(4)), [["f-planar-cast-A", "caster", 0, false], ["f-planar-flies-A", "s4", 7, false], ["f-planar-strike-A", "s4", 13, false]]);
  assert.deepEqual(cast(blow(1)), [["f-planar-cast-A", "caster", 0, false], ["f-planar-strike-A", "s1", 4, false]]);
  assert.deepEqual(blow(4).layers.map((layer) => layer.over || null), [{ lifecycleId: "i-planar", fadeMs: 100 }, null, { lifecycleId: "i-planar", fadeMs: 100 }]);
});

test("what stays on the Ranger ends with a clip of its own", () => {
  for (const [feature, clip, fadeOut] of [[ETHEREAL, "f-ethereal", 5], [TIDE, "f-tide", 6]]) {
    const opening = build(feature, self);
    assert.deepEqual(cast(opening), [[`${clip}-A`, "caster", 0, false], [`${clip}-held-A`, "caster", 36, true]]);
    assert.equal(Math.round(opening.layers[1].fadeOutMs * 30 / 1000), fadeOut);
    assert.deepEqual(cast(build(feature, self, {}, "end")), [[`${clip}-ends-A`, "caster", 0, false]]);
    assert.equal(featureDirections.find((score) => score.id === feature).endsUnder, true);
  }
});

test("Gathered Swarm: it crosses at once beside the Ranger, farther it flies there and back", () => {
  const near = build(BITES, [squares(2)]);
  assert.deepEqual(cast(near), [["f-swarm-leaves-A", "caster", 0, false], ["f-swarm-bites-A", "s2", 8, false], ["f-swarm-returns-A", "caster", 25, false]]);
  assert.ok(near.layers.every((layer) => !layer.cut));
  const far = build(BITES, [squares(5)]);
  assert.deepEqual(cast(far), [["f-swarm-leaves-A", "caster", 0, false], ["f-swarm-flies-A", "s5", 8, false], ["f-swarm-flies-A", "s5", 34, false],
    ["f-swarm-bites-A", "s5", 15, false], ["f-swarm-returns-A", "caster", 40, false]]);
  assert.deepEqual(far.layers.map((layer) => (layer.cut ? [Math.round(layer.duration * 30 / 1000), Math.round(layer.fadeOutMs * 30 / 1000)] : null)), [[18, 5], null, null, [28, 6], null]);
  const [, out, home] = far.layers;
  assert.deepEqual([out.source.x, out.destination.x, home.source.x, home.destination.x], [75, 825, 825, 75], "the same clip, the other way");
});

test("Gathered Swarm: it carries a creature, or the Ranger, to the cell chosen", () => {
  const preview = (from, to) => ({ start: to, origin: from, destination: to, type: "circle" });
  const ogre = squares(4), goal = { x: ogre.center.x, y: ogre.center.y + 450 };
  const pushed = build(PUSH, [ogre], {}, "start", preview(ogre.center, goal));
  assert.deepEqual(cast(pushed).map(([clip, , at]) => [clip, at]), [["f-swarm-leaves-A", 0], ["f-swarm-flies-A", 8], ["f-swarm-flies-A", 34], ["f-swarm-pushes-A", 15], ["f-swarm-returns-A", 40]]);
  const push = pushed.layers[3];
  assert.deepEqual([angle(push), push.slide], [[90, false], { id: "s4", at: ogre.center, by: { x: 0, y: 450 }, from: 500, to: 1100 }], "turned to where it goes, not to the Ranger's side");
  const stepped = build(STEP, [], {}, "start", preview(self[0].center, { x: 75, y: -75 }));
  assert.deepEqual(cast(stepped), [["f-swarm-pushes-A", "caster", 0, false], ["f-swarm-returns-A", "caster", 31, false]]);
  assert.deepEqual([angle(stepped.layers[0]), stepped.layers[0].slide], [[-90, false], { id: "ranger", at: self[0].center, by: { x: 0, y: -150 }, from: 500, to: 26 * 1000 / 30 }]);
  assert.deepEqual(clips(build(PUSH, [ogre])), [], "without a cell, nothing");
});

test("Beguiling Twist: what was resisted leaves whoever made the save and takes the next one", () => {
  const twist = (element, from, gap = 5) => cast(build(TWIST, from === "ranger" ? [squares(gap)] : [squares(2), squares(2 + gap)], { element, from }));
  assert.deepEqual(twist("affascinato", "s2"), [["f-beguile-leaves-A", "s2", 0, false], ["f-beguile-flies-A", "s7", 16, false], ["f-fey-charm-A", "s7", 24, false], ["f-fey-charmed-A", "s7", 60, true]]);
  assert.deepEqual(twist("spaventato", "ranger").map(([clip]) => clip), ["f-beguile-leaves-A", "f-beguile-flies-A", "f-fey-fear-A", "f-fey-feared-A"]);
  assert.deepEqual(twist("spaventato", "s2", 2).map(([clip, , at]) => [clip, at]), [["f-beguile-leaves-A", 0], ["f-fey-fear-A", 24], ["f-fey-feared-A", 60]], "close by there is nothing to cross");
  // Whoever reloads has the choice, not who made the save.
  assert.deepEqual(cast(build(TWIST, [squares(3)], { element: "spaventato" })).filter(([, , , stays]) => stays), [["f-fey-feared-A", "s3", 60, true]]);
  assert.equal(featurePassedByLabel(TWIST), "TS superato da");
});

test("the leaps: each at its own pace, and Misty Wanderer ties the ally in first", () => {
  const preview = { start: { x: 975, y: 75 }, origin: self[0].center, destination: { x: 975, y: 75 }, type: "circle" };
  const placed = (feature, targets = [], facts = {}) => build(feature, targets, facts, "start", preview).layers.map((layer) => [name(layer), layer.center.x, frame(layer)]);
  assert.deepEqual(placed(DISTANT), [["f-distant-leaves-A", 75, 0], ["f-distant-lands-A", 975, 5]]);
  assert.deepEqual(placed(DISPERSE), [["f-disperse-leaves-A", 75, 0], ["f-disperse-lands-A", 975, 24]]);
  assert.deepEqual(placed(MISTY), [["f-misty-leaves-A", 75, 0], ["f-misty-lands-A", 975, 14]]);
  assert.deepEqual(placed(MISTY, [at("ally", -75)], { from: "ally" }), [["f-misty-wraps-A", 0, 0], ["f-misty-leaves-A", 75, 16], ["f-misty-lands-A", 975, 30],
    ["f-misty-leaves-A", -75, 19], ["f-misty-lands-A", 825, 33]]);
  for (const feature of [DISTANT, DISPERSE, MISTY]) assert.deepEqual(clips(build(feature, self)), [], "without a cell, nothing");
  assert.deepEqual([DISTANT, DISPERSE, MISTY, PUSH, STEP].map((id) => placeRangeFeet(repeatedFeatureVisual(id))), [10, 30, 30, 15, 5]);
});

test("the blows: the gaze of the fey, the ghostly guard, the blades that pass over each creature, the claws", () => {
  assert.deepEqual(cast(build(DREADFUL)), [["f-dreadful-A", "s2", 0, false]]);
  assert.equal(build(DREADFUL, [at("left", -525)]).layers[0].mirror, undefined);
  assert.deepEqual(build(SPECTRAL, [at("left", -525)]).layers.map((layer) => [name(layer), layer.attachedTo, ...angle(layer)]), [["f-spectral-guard-A", "caster", 0, false]], "from the attacker towards the Ranger");
  const round = [at("e", 225), at("s", 75, 225), at("w", -75), at("n", 75, -75)];
  const whirl = build(WHIRL, round).layers;
  assert.deepEqual(clips({ layers: whirl }), ["f-whirl-A", ...round.map(() => "f-whirl-cut-A")]);
  assert.deepEqual(whirl.slice(1).map(frame), [0, 90, 180, -90].map((degrees) => whirlDelay(degrees * Math.PI / 180)));
  assert.ok(whirl.slice(1).every((layer) => frame(layer) >= 1 && frame(layer) <= 35));
  assert.deepEqual(build(STORM, round.slice(0, 3)).layers.map((layer) => [name(layer), frame(layer)]), [["f-claw-storm-A", 0], ["f-claw-bite-A", 7], ["f-claw-bite-A", 12], ["f-claw-bite-A", 17]]);
});

test("from the sheet: the prey, the second one within the session, and the loops found again", async () => {
  const prey = async (targetId) => {
    fresh("slayer");
    await activateClassFeature({ sourceId: "slayer", featureId: PREY, targetIds: [targetId] });
    await until(() => events.length === 1, targetId);
    return [events[0].targetIds, clips(events[0])];
  };
  const opening = ["f-silver-darts-A", "f-silver-darts-held-A"];
  assert.deepEqual(await prey("ogre"), [["ogre"], opening]);
  assert.deepEqual(await prey("ogre"), [["ogre"], opening], "the same one: nothing leaves it");
  assert.deepEqual(await prey("wolf"), [["ogre", "wolf"], ["f-silver-leaves-A", "f-silver-flies-A", ...opening]]);
  const { instanceId } = instances("slayer").find((entry) => entry.featureId === PREY);
  const [loop] = activeMatchedVisualLifecycles(scene.items, { isFeatureVisual: (id) => id === PREY });
  assert.deepEqual([loop.lifecycleId, [...loop.targetIds]], [instanceId, ["wolf"]], "only the new one has the loop");
  events.length = 0;
  await deactivateClassFeature("slayer", instanceId);
  await until(() => events.length === 1);
  assert.deepEqual([events[0].mode, events[0].lifecycleId, clips(events[0])], ["end", instanceId, []]);
  scene.items = scene.items.map((entry) => (entry.id === "wolf" ? { ...entry, visible: false } : entry));
  assert.deepEqual(await prey("ogre"), [["ogre"], opening], "nothing leaves a hidden creature");
  scene.items = scene.items.map((entry) => (entry.id === "wolf" ? { ...entry, visible: true } : entry));
});

test("from the sheet: the Twist from whoever made the save, and its choice after a reload", async () => {
  const twist = async (more) => {
    fresh("wanderer");
    await activateClassFeature({ sourceId: "wanderer", featureId: TWIST, targetIds: ["ogre"], choiceId: "spaventato", ...more });
    await until(() => events.length === 1);
    return [events[0].targetIds, events[0].layers.map((layer) => [name(layer), layer.targetId || layer.attachedTo])];
  };
  const taken = [["f-beguile-flies-A", "ogre"], ["f-fey-fear-A", "ogre"], ["f-fey-feared-A", "ogre"]];
  assert.deepEqual(await twist({ passedById: "wolf" }), [["wolf", "ogre"], [["f-beguile-leaves-A", "wolf"], ...taken]]);
  assert.deepEqual((await twist())[1].slice(1), taken);
  const [loop] = activeMatchedVisualLifecycles(scene.items, { isFeatureVisual: (id) => id === TWIST });
  assert.deepEqual([[...loop.targetIds], loop.facts], [["ogre"], { element: "spaventato" }]);
});

const attackWith = () => {
  const shown = [];
  const attacks = createPcAttackRuntime({ postDamage: async () => [], postTempHp: async () => {}, refreshLabels: async () => {}, emitFeature: async (event) => { shown.push(event); } });
  return async (sourceId, outcome, { riders = [], targetId = "ogre", prepare = null } = {}) => {
    shown.length = 0; fresh(sourceId); if (prepare) edit(sourceId, prepare);
    turnOf([sourceId, "ogre"]);
    const { sceneIdentity } = await attacks.getPcAttackPresentation(sourceId, "bow");
    await attacks.executePcAttack({ sourceId, actionId: "bow", targetId, sceneIdentity, outcome, expectedDefenses: {},
      componentAmounts: outcome === "miss" ? {} : { c1: 1 }, riders, activations: [] });
    await settle();
    return shown.map(({ featureId, casterId, targetIds, facts, impactIds }) => [featureId, casterId, targetIds, facts, impactIds]);
  };
};
const active = (featureId, targetIds, instanceId) => (value) => { value.classFeatureState = { version: 1, resources: {}, instances: [{ instanceId, featureId, targetIds, status: "active" }] }; };

test("from the console: the hit marks whom it strikes; the planes open once for each use", async () => {
  assert.deepEqual([strikesOnCue(PREY), strikesOnCue(DREADFUL)], [true, false]);
  const strike = attackWith();
  const planar = (instanceId) => active(PLANAR, ["ogre"], instanceId);
  assert.deepEqual(await strike("walker", "miss", { prepare: planar("p1") }), []);
  assert.deepEqual(await strike("walker", "hit", { prepare: planar("p1"), targetId: "goblin" }), [], "another creature: the mark stays");
  assert.deepEqual(await strike("walker", "hit", { prepare: planar("p1") }), [[PLANAR, "walker", ["ogre"], { cue: "hit", spends: "p1" }, ["ogre"]]]);
  assert.equal(item("walker").metadata[FEATURE_SPENT_META_KEY], "p1");
  assert.equal(instances("walker").length, 1, "the game's own effect ends with the turn, as before");
  assert.deepEqual(activeMatchedVisualLifecycles(scene.items, { isFeatureVisual: (id) => id === PLANAR }), [], "whoever reloads does not find the loops again");
  assert.deepEqual(await strike("walker", "hit", { prepare: planar("p1") }), [], "one blow for each use");
  assert.equal((await strike("walker", "critical", { prepare: planar("p2") })).length, 1);
  assert.deepEqual(await strike("wanderer", "hit", { riders: [{ id: DREADFUL, type: "psychic", amount: 3 }] }), [[DREADFUL, "wanderer", ["ogre"], { element: "psychic" }, ["ogre"]]]);
});

test("Spectral Defense: on the Ranger, against whoever struck", async () => {
  const { damageReactionVisuals } = await import("../src/partyResults.js");
  const record = { id: "walker", reactionId: "spectral-defense", reactorId: "walker", amount: 9 };
  assert.deepEqual(damageReactionVisuals([record], "ogre", "cmd"), [{ featureId: SPECTRAL, casterId: "walker", targetIds: ["ogre"], eventId: "cmd:spectral-defense:walker" }]);
  assert.deepEqual([damageReactionVisuals([record], "", "cmd"), damageReactionVisuals([{ ...record, reactionId: "shield" }], "ogre", "cmd")], [[], []]);
});

test("the tokens go where the clips take them: one command each, and nobody disappears who is only pushed", async () => {
  const put = (tokenId, x) => { scene.items = scene.items.map((entry) => (entry.id === tokenId ? { ...entry, position: { x, y: 0 }, visible: true } : entry)); };
  const seen = async (featureId, options) => {
    fresh(options.sourceId, options.picked);
    const targetIds = await placeTargetIds(options.sourceId, featureId);
    await placeClassFeatureVisual({ sourceId: options.sourceId, featureId, position: options.position, targetIds });
    const hidden = new Set();
    await until(() => { for (const entry of scene.items) if (!entry.visible) hidden.add(entry.id); return options.ready() && scene.items.every((entry) => entry.visible); }, featureId);
    return [[...hidden].sort(), events.map((event) => event.targetIds)];
  };
  const there = (tokenId, x, y) => () => item(tokenId).position.x === x && item(tokenId).position.y === y;
  turnOf(["walker","ogre"]);
  const step=(x,targetIds=[])=>placeClassFeatureVisual({sourceId:"walker",featureId:DISTANT,position:{x,y:0},targetIds});
  await assert.rejects(step(450),/3 m/);
  await assert.rejects(step(150),/occupata/);
  await assert.rejects(step(300,["ally"]),/solo/);
  assert.deepEqual(await seen(DISTANT, { sourceId: "walker", position: { x: 300, y: 0 }, ready: there("walker", 300, 0) }), [["walker"], [[]]]);
  await assert.rejects(step(450),/attacco/);
  turnOf(["keeper","ogre"]);
  assert.deepEqual(await seen(PUSH, { sourceId: "keeper", picked: ["ogre"], position: { x: 600, y: 450 }, ready: there("ogre", 600, 450) }), [[], [["ogre"]]]);
  assert.deepEqual(await seen(STEP, { sourceId: "keeper", position: { x: 0, y: 150 }, ready: there("keeper", 0, 150) }), [[], [[]]]);
  const both = () => there("wanderer", 900, 300)() && there("ally", 750, 300)();
  assert.deepEqual(await seen(MISTY, { sourceId: "wanderer", picked: ["ally"], position: { x: 900, y: 300 }, ready: both }), [["ally", "wanderer"], [["ally"]]], "side by side, as they were");
  for (const [tokenId, x] of [["walker", 0], ["ogre", 600], ["keeper", 0], ["wanderer", 0], ["ally", -150]]) put(tokenId, x);
  await assert.rejects((async () => { selection = []; await placeTargetIds("keeper", PUSH); })(), /Seleziona la creatura/);
  selection = ["ogre", "ally"];
  assert.deepEqual(await placeTargetIds("wanderer", MISTY), [], "two selected: nobody goes along");
});

test("a hidden creature is carried and stays hidden, and Undo puts it back", async () => {
  const { undoLastHistoryEntry } = await import("../src/history.js");
  // The History page, which the background answers for: it lets the token go back without writing it down as a step.
  const { default: OBR } = await import("@owlbear-rodeo/sdk");
  const away = OBR.broadcast.onMessage(`${ID}/history-control`, ({ data }) => {
    if (data?.type === "suppress-history-undo") void OBR.broadcast.sendMessage(`${ID}/history-control-ack`, { type: "suppress-history-undo-ack", requestId: data.requestId });
  });
  const hide = (visible) => { scene.items = scene.items.map((entry) => (entry.id === "goblin" ? { ...entry, position: { x: 150, y: 0 }, visible } : entry)); };
  hide(false);
  turnOf(["keeper","goblin"]);
  fresh("keeper", ["goblin"]);
  const push = () => placeClassFeatureVisual({ sourceId: "keeper", featureId: PUSH, position: { x: 150, y: 450 }, targetIds: ["goblin"] });
  await push();
  await until(() => item("goblin").position.y === 450, "carried");
  assert.equal(item("goblin").visible, false);
  await undoLastHistoryEntry();
  await until(() => item("goblin").position.y === 0, "back");
  assert.equal(item("goblin").visible, false);
  // Before it has got there: the move is called off.
  await push();
  await undoLastHistoryEntry();
  await new Promise((resolve) => setTimeout(resolve, 1500));
  assert.deepEqual([item("goblin").position.y, item("goblin").visible], [0, false]);
  hide(true);
  away();
});

test("shown by hand: the swarm on the creature struck, the storm from the beast", async () => {
  fresh("keeper", ["ogre"]);
  await showClassFeatureVisual({ sourceId: "keeper", featureId: BITES });
  assert.deepEqual([events[0].casterId, events[0].targetIds], ["keeper", ["ogre"]]);
  fresh("keeper", ["ogre", "wolf", "bear"]);
  const { ANIMAL } = await import("../src/revisedBond.js");
  const saved = structuredClone(scene.items), previous = scene.metadata;
  try {
    turnOf(["bear","keeper"]);
    await assert.rejects(showClassFeatureVisual({sourceId:"keeper",featureId:STORM}), /la bestia/);
    edit("keeper",m => m.classFeatureState.instances.push({featureId:ANIMAL, instanceId:"bond",targetIds:["bear"]}));
    edit("bear",m => m.conditions.instances.push({effectId:ANIMAL,parentEffectId:"bond",sourceId:"keeper",mechanics:{uaBeast:{features:[STORM]}}}));
    await assert.rejects(showClassFeatureVisual({sourceId:"keeper",featureId:STORM}), /la bestia/);
    item("ogre").position.x = 750;
    await showClassFeatureVisual({sourceId:"keeper",featureId:STORM});
    assert.deepEqual([events[0].casterId, events[0].targetIds, clips(events[0])], ["bear", ["ogre"], ["f-claw-storm-A", "f-claw-bite-A"]]);
    turnOf(["keeper","bear"]);
    await assert.rejects(showClassFeatureVisual({sourceId:"keeper",featureId:STORM}), /la bestia/);
  } finally { scene.items = saved; scene.metadata = previous; }
  selection = ["ogre", "wolf"];
  await assert.rejects(showClassFeatureVisual({ sourceId: "keeper", featureId: STORM }), /la bestia/);
  selection = [];
  await assert.rejects(showClassFeatureVisual({ sourceId: "keeper", featureId: BITES }), /creatura colpita/);
});

test("R11f · spinta, TS riuscito e passo condividono l’uso in turno e Annulla lo restituisce",async()=>{
  const {undoLastHistoryEntry}=await import("../src/history.js");
  const {pcAttackRiderOptions}=await import("../src/pcAttackCore.js");
  const {targetArmorClassEffects}=await import("../src/pcAttackTargetFactsCore.js");
  const {BULWARK,coverSave}=await import("../src/psiWarrior.js");
  const {default:OBR}=await import("@owlbear-rodeo/sdk");
  const away=OBR.broadcast.onMessage(ID+"/history-control",({data})=>{
    if(data?.type==="suppress-history-undo") void OBR.broadcast.sendMessage(ID+"/history-control-ack",
      {type:"suppress-history-undo-ack",requestId:data.requestId});
  });
  const available=()=>pcAttackRiderOptions({sourceItem:item("keeper"),targetItem:item("ogre"),
    action:meta("keeper").initiativeCard.quickActions[0],turnState:scene.metadata[ID+"/state"]}).find(o=>o.id===BITES)?.available;
  const push=(more={})=>placeClassFeatureVisual({sourceId:"keeper",featureId:PUSH,targetIds:["ogre"],
    position:{x:600,y:450},...more});
  const step=()=>placeClassFeatureVisual({sourceId:"keeper",featureId:STEP,position:{x:0,y:150}});
  fresh("keeper");
  turnOf(["ogre","keeper"]);
  await assert.rejects(step(),/turno/);
  turnOf(["keeper","ogre"],4);
  await assert.rejects(push({position:{x:600,y:600}}),/4,5/);
  await assert.rejects(push({prone:true}),/Possente/);
  assert.ok(available());
  await push({trackOnly:true});
  assert.equal(available(),false);
  assert.equal(item("ogre").position.y,0);
  await assert.rejects(step(),/usato/);
  await undoLastHistoryEntry();
  assert.ok(available());
  edit("keeper",m=>m.initiativeCard.enabledClassFeatureIds.push(swarm("sciame-possente")));
  await push({prone:true});
  await until(()=>item("ogre").position.y===450,"spinta");
  assert.ok(meta("ogre").conditions.instances.some(c=>c.condition==="Prono"));
  assert.equal(available(),false);
  await undoLastHistoryEntry();
  await until(()=>item("ogre").position.y===0,"annulla spinta");
  assert.ok(!meta("ogre").conditions?.instances?.some(c=>c.condition==="Prono"));
  await step();
  await until(()=>item("keeper").position.y===150,"passo");
  const ranger=meta("keeper");
  assert.equal(coverSave(ranger,"dex",4),6);
  assert.equal(coverSave(ranger,"wis",4),4);
  const shields=ranger.conditions.instances;
  assert.equal(shields.find(c=>c.effectId===STEP).expiry.mode,"turn-start");
  const both={conditions:[...shields,{effectId:BULWARK,condition:"Baluardo",mechanics:{armorClass:{bonus:2}}}]};
  assert.equal(targetArmorClassEffects(both).length,1);
  assert.deepEqual(targetArmorClassEffects(both,true),[]);
  assert.equal(available(),false);
  await undoLastHistoryEntry();
  await until(()=>item("keeper").position.y===0,"annulla passo");
  assert.equal(coverSave(meta("keeper"),"dex",4),4);
  away();
});

test("R11h · il passo dopo la resistenza chiude la scelta senza spendere una seconda reazione",async()=>{
  fresh("keeper");
  turnOf(["ogre","keeper"],7);
  const spend=(await import("../src/reactionFeatureRuntime.js")).planReactionFeatureSpend({
    reactorItem:item("keeper"),initiativeState:scene.metadata[ID+"/state"],operationId:"swarm-step",
    reaction:{featureId:DISPERSE,reactionId:"swarming-dispersal",reactorId:"keeper",targetId:"keeper"}});
  assert.ok(spend.ok,spend.message);
  await effects.runEffectsMutation(spend.operations,{commandId:"swarm-reaction",kind:"condition",targetIds:["keeper"]});
  const left=()=>meta("keeper").classFeatureState.resources[DISPERSE+"-usi"]?.current;
  const waiting=()=>meta("keeper").conditions.instances.some(i=>i.effectId===DISPERSE);
  assert.equal(left(),5);
  assert.ok(waiting());
  const jump=x=>placeClassFeatureVisual({sourceId:"keeper",featureId:DISPERSE,position:{x,y:150}});
  await assert.rejects(jump(1200),/9 m/);
  assert.ok(waiting());
  await jump(450);
  await until(()=>item("keeper").position.x===450,"dispersione");
  assert.equal(left(),5);
  assert.ok(!waiting());
  await assert.rejects(jump(300),/reazione/);
  await assert.rejects(placeClassFeatureVisual({sourceId:"keeper",featureId:DISPERSE,
    position:{x:150,y:150},externalDispersal:true}),/reazione/);
  fresh("keeper");
  turnOf(["ogre","keeper"],8);
  await placeClassFeatureVisual({sourceId:"keeper",featureId:DISPERSE,position:{x:150,y:150},externalDispersal:true});
  await until(()=>item("keeper").position.x===150,"dispersione esterna");
  assert.equal(left(),5);
  assert.ok(!waiting());
  assert.ok(meta("keeper").conditions.instances.some(i=>i.condition==="Reazione usata"));
});
