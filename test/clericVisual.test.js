// The Cleric's approved clips: who plays what, on the approved timing, and how each one ends.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test, { mock } from "node:test";
import { produce } from "immer";
import { createVersionedIndexedDB, versionedKeyRange } from "../test-support/fakeVersionedIndexedDb.js";
import { ID } from "../src/constants.js";

const META_KEY = `${ID}/meta`;
const CD = "incanalare-divinita-";
const id = (domain, feature) => `chierico-dominio-${domain}-${feature}`;
const TURN = `chierico-${CD}scacciare-non-morti`;
const DESTROY = "chierico-distruggere-non-morti";
const MIRACLE = "chierico-intervento-divino";
const SANCTUARY = id("del-crepuscolo", `${CD}santuario-del-crepuscolo`);
const HOMEBREW = id("del-crepuscolo", `${CD}santuario-homebrew`);
const DAWN = id("della-luce", `${CD}fulgore-dell-alba`);
const WARD = id("della-luce", "lampo-di-interdizione");
const CORONA = id("della-luce", "corona-di-luce");
const DUPLICATE = id("dell-inganno", `${CD}invocare-duplicato`);
const CLOAK = id("dell-inganno", `${CD}manto-di-ombre`);
const DEMAND = id("dell-ordine", `${CD}pretesa-dell-ordine`);
const WRATH = id("dell-ordine", "ira-dell-ordine");
const CHARM = id("della-natura", `${CD}charme-su-animali-e-vegetali`);
const DAMPEN = id("della-natura", "mitigare-elementi");
const BOND = id("della-pace", "legame-incoraggiante");
const BALM = id("della-pace", `${CD}balsamo-della-pace`);
const PROTECT = id("della-pace", "legame-protettivo");
const STORM = id("della-tempesta", "collera-della-tempesta");
const PUSH = id("della-tempesta", "colpo-del-tuono-e-del-fulmine");
const DOOM = id("della-tomba", `${CD}verso-la-tomba`);
const SENTINEL = id("della-tomba", "sentinella-alla-porta-della-morte");
const SOUL = id("della-tomba", "custode-delle-anime");
const PRESERVE = id("della-vita", `${CD}preservare-vita`);
const BLESSED = id("della-vita", "guaritore-benedetto");
const smite = (domain) => id(domain, "colpo-divino");
const POOL = "chierico-incanalare-divinita-usi";
const CHANNEL = `${ID}/embers-matched-visual`;
const COPY_KEY = `${ID}/featureCopy`;
const clone = (value) => (value === undefined ? undefined : structuredClone(value));

globalThis.indexedDB = createVersionedIndexedDB();
globalThis.IDBKeyRange = versionedKeyRange;
globalThis.location = { pathname: "/background.html" };

const token = (tokenId, x, meta = {}) => ({
  id: tokenId, name: tokenId, type: "IMAGE", layer: "CHARACTER", visible: true, position: { x, y: 0 },
  metadata: { [META_KEY]: { hp: 40, hpMax: 40, conditions: { version: 2, instances: [] }, ...meta } },
});
const cleric = (tokenId, x, domain, enabledClassFeatureIds) => token(tokenId, x, {
  initiativeCard: { classFeaturesConfigured: true, enabledClassFeatureIds, abilityModifiers: { wis: 3, str: 3 }, level: 17, ac: 15, spellbook: {},
    characterBuild: [{ classId: "chierico", level: 17, subclassId: `chierico-dominio-${domain}` }],
    quickActions: [{ id: "mace", label: "Mazza", kind: "attack", range: "melee", components: [{ type: "lightning", formula: "1d6+3" }] }] },
  classFeatureState: { version: 1, resources: { [POOL]: { current: 3, maximum: 3, unlimited: false } }, instances: [] },
});
// One square is 150 px: the ogre stands two squares from every Cleric.
const scene = { metadata: { [`${ID}/state`]: { order: ["light", "ogre", "grave", "order", "nature", "trick", "peace", "dusk"], current: 0, round: 1 } }, items: [
  cleric("light", 0, "della-luce", [TURN, DESTROY, MIRACLE, DAWN, WARD, CORONA]),
  cleric("trick", 0, "dell-inganno", [DUPLICATE, CLOAK]),
  cleric("order", 0, "dell-ordine", [DEMAND, WRATH, smite("dell-ordine")]),
  cleric("nature", 0, "della-natura", [CHARM, DAMPEN, smite("della-natura")]),
  cleric("peace", 0, "della-pace", [BOND, BALM, PROTECT]),
  cleric("storm", 0, "della-tempesta", [STORM, PUSH, smite("della-tempesta")]),
  cleric("grave", 0, "della-tomba", [DOOM, SENTINEL, SOUL]),
  cleric("life", 0, "della-vita", [PRESERVE, BLESSED]),
  cleric("dusk", 0, "del-crepuscolo", [SANCTUARY]),
  token("ogre", 300), token("wolf", 450), token("copy1", 150), token("copy2", 600), token("dead", 150, { hp: 0 }), token("far", 6000),
] };
let selection = [];
const channels = new Map();
const events = [];
const itemsFor = (ids) => scene.items.filter((item) => (typeof ids === "function" ? ids(item) : !Array.isArray(ids) || ids.includes(item.id))).map(clone);

mock.module("@owlbear-rodeo/sdk", { exports: {
  default: {
    onReady() {},
    player: { getRole: async () => "GM", getId: async () => "gm", getSelection: async () => selection },
    room: { id: "cleric-room", getMetadata: async () => ({}), setMetadata: async () => {} },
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
const { activeMatchedVisualLifecycles, rehydrationLayers } = await import("../src/embersVisualRehydrationCore.js");
const { SPELL_STATIC_ZONE_META_KEY } = await import("../src/spellStaticZoneCore.js");
const { featureDirections } = await import("../src/spellDirection.js");
const effects = await import("../src/effectsMutations.js");
const historyOwner = await import("../src/historyOwner.js");
const runtime = await import("../src/classFeatureRuntime.js");
const { activateClassFeature, deactivateClassFeature, spendBardicInspirationDie, KEPT_DIE_SPENT_LABELS, useClassFeatureReaction, showClassFeatureVisual } = runtime;
const { createPcAttackRuntime } = await import("../src/pcAttackExecution.js");
test.after(() => { effects.unmountEffectsMutationCoordinatorService(); historyOwner.unmountHistoryOwner(); });

const at = (tokenId, x, y = 75) => ({ id: tokenId, center: { x, y }, diameter: 150 });
const squares = (n) => at(`s${n}`, 75 + 150 * n);
const build = (feature, targets = [squares(2)], facts = {}, mode = "start") => buildMatchedVisualEvent({
  spellId: feature, casterId: "cleric", caster: at("cleric", 75), targets, targetIds: targets.map((t) => t.id),
  eventId: "use", lifecycleId: "use", sceneDpi: 150, gridScale: { multiplier: 1.5, unit: "m" }, facts, mode,
});
const self = [at("cleric", 75)];
const name = (layer) => layer.effect.asset.slice(5, -5);
const frame = (layer) => Math.round(layer.delay * 30 / 1000);
const clips = (event) => (event?.layers || []).map(name);
const plan = (event) => event.layers.map((layer) => [name(layer), layer.attachedTo, frame(layer), layer.persistent]);
const until = async (ready, label = "") => { for (let i = 0; i < 400 && !ready(); i++) await new Promise((r) => setTimeout(r, 5)); assert.ok(ready(), label); };
const settle = () => new Promise((resolve) => setTimeout(resolve, 60));
const item = (tokenId) => scene.items.find((entry) => entry.id === tokenId);
const meta = (tokenId) => item(tokenId).metadata[META_KEY];
const instances = (tokenId) => meta(tokenId).classFeatureState.instances;
const edit = (tokenId, change) => { scene.items = scene.items.map((entry) => { if (entry.id !== tokenId) return entry;
  const copy = structuredClone(entry); change(copy.metadata[META_KEY]); return copy; }); };
const rested = (tokenId) => edit(tokenId, (value) => { value.classFeatureState.resources = {}; value.conditions = { version: 2, instances: [] }; delete value.pcAttackState; });

test("every Cleric feature has its approved clips in the catalog", async () => {
  const { CLASS_FEATURE_BY_ID } = await import("../src/classFeatureCatalog.js");
  const scores = featureDirections.filter((score) => score.id.startsWith("chierico-"));
  assert.equal(scores.length, 33);
  const used = new Set();
  for (const { id: featureId, phases } of scores) {
    assert.ok(CLASS_FEATURE_BY_ID.has(featureId), featureId);
    for (const { clip } of phases) { used.add(clip); assert.ok(existsSync(new URL(`../public/vfx/${clip}.webm`, import.meta.url)), clip); }
  }
  assert.equal(used.size, 54);
  // What was read or seen stays with whoever used it: never a clip.
  assert.deepEqual(scores.filter((score) => /lettura-del-pensiero|visioni-del-passato|occhi-della-tomba/.test(score.id)), []);
});

test("the light reaches each creature in its own time", () => {
  // 7 frames, then 3 for each square; the loop 30 after the answer.
  assert.deepEqual(plan(build(TURN, [squares(1), squares(4)])), [
    ["f-rebuke-A", "caster", 0, false],
    ["f-repel-A", "target", 10, false], ["f-repel-A", "target", 19, false],
    ["f-turn-A", "target", 10, false], ["f-turn-A", "target", 19, false],
    ["f-turned-A", "target", 40, true], ["f-turned-A", "target", 49, true]]);
  assert.deepEqual(plan(build(TURN, self)), [["f-rebuke-A", "caster", 0, false]], "nobody failed: the sign alone");
  assert.deepEqual(plan(build(DESTROY)), [["f-rebuke-A", "caster", 0, false], ["f-repel-A", "target", 13, false], ["f-destroyed-A", "target", 13, false]]);
  for (const [feature, sign, start, loop] of [[CHARM, "nature", "f-charm-A", "f-charmed-A"], [DEMAND, "order", "f-command-A", "f-commanded-A"]]) {
    assert.deepEqual(plan(build(feature)), [[`f-channel-${sign}-A`, "caster", 0, false], [start, "target", 11, false], [loop, "target", 47, true]], feature);
  }
  assert.deepEqual(plan(build(PRESERVE, [...self, squares(2)])), [["f-channel-life-A", "caster", 0, false], ["f-mend-A", "target", 11, false], ["f-mend-A", "target", 17, false]]);
  // A scene drawn in feet: two squares away just the same.
  const feet = buildMatchedVisualEvent({ spellId: CHARM, casterId: "cleric", caster: at("cleric", 75), targets: [squares(2)], targetIds: ["s2"], eventId: "f", lifecycleId: "f",
    sceneDpi: 150, gridScale: { multiplier: 5, unit: "ft" } });
  assert.equal(frame(feet.layers[1]), 11);
});

test("Radiance of the Dawn slows down towards its edge and tears the darkness it meets", () => {
  const front = build(DAWN, [1, 2, 3, 4, 5, 6].map(squares));
  assert.deepEqual(front.layers.map((layer) => [name(layer), frame(layer)]), [["f-dawn-A", 0], ...[6, 9, 12, 15, 19, 26].map((delay) => ["f-sunstruck-A", delay])]);
  assert.equal(front.layers[0].radius, 900, "nine metres");
  // A Darkness five squares away: its edge is two squares from the Cleric, where the light is at frame 21. The
  // clip starts 2 before; the creature inside shows 12 after, once uncovered.
  const dark = build(DAWN, [squares(1), squares(5)], { darkness: [{ x: 825, y: 75, radius: 450 }] });
  assert.deepEqual(plan(dark), [["f-dawn-A", "caster", 0, false], ["f-sunstruck-A", "target", 6, false], ["f-sunstruck-A", "target", 31, false], ["f-undark-A", "", 19, false]]);
  assert.deepEqual([dark.layers[3].center, dark.layers[3].radius], [{ x: 825, y: 75 }, 75]);
  assert.deepEqual(clips(build(DAWN, [])), ["f-dawn-A"]);
});

test("the other Cleric features on the approved timing, on the right creature", () => {
  for (const feature of [SANCTUARY, HOMEBREW]) {
    assert.deepEqual(plan(build(feature, self)), [["f-dusk-A", "caster", 0, false], ["f-twilight-A", "caster", 60, true]]);
    assert.deepEqual(plan(build(feature, [squares(2)], { cue: "gift" })), [["f-solace-A", "target", 0, false]]);
  }
  assert.deepEqual(plan(build(MIRACLE, [])), [["f-miracle-A", "caster", 0, false]]);
  assert.deepEqual(plan(build(CORONA, self)), [["f-corona-A", "caster", 0, false], ["f-corona-held-A", "caster", 42, true]]);
  assert.deepEqual(plan(build(CLOAK, self)), [["f-shroud-A", "caster", 0, false]], "no loop: it would show where the Cleric is");
  assert.deepEqual(clips(build(CLOAK, self, {}, "end")), ["f-unshroud-A"]);
  assert.deepEqual(plan(build(WRATH)), [["f-wrath-A", "target", 14, false], ["f-wrathful-A", "target", 46, true]]);
  assert.deepEqual(plan(build(DOOM)), [["f-channel-grave-A", "caster", 0, false], ["f-doom-A", "target", 18, false], ["f-doomed-A", "target", 50, true]]);
  assert.deepEqual([clips(build(WRATH, undefined, { cue: "spend" })), clips(build(DOOM, undefined, { cue: "spend" }))], [["f-wrath-strike-A"], ["f-doom-strike-A"]]);
  assert.deepEqual([KEPT_DIE_SPENT_LABELS[WRATH], KEPT_DIE_SPENT_LABELS[DOOM]], ["Colpo subito", "Colpo subito"]);
  assert.deepEqual(build(BOND, [...self, squares(2)]).layers.map((layer) => [name(layer), frame(layer)]),
    [["f-bond-A", 0], ["f-bond-A", 0], ["f-bonded-A", 34], ["f-bonded-A", 34]]);
  assert.deepEqual(plan(build(BALM)), [["f-channel-peace-A", "caster", 0, false], ["f-mend-A", "target", 17, false]]);
  assert.deepEqual(plan(build(DAMPEN, self)), [["f-dampen-A", "target", 0, false]], "also on the Cleric");
  assert.deepEqual(plan(build(SENTINEL)), [["f-sentinel-A", "target", 0, false]]);
  assert.deepEqual(plan(build(BLESSED, [])), [["f-mend-A", "caster", 0, false]]);
  assert.deepEqual([clips(build(STORM)), clips(build(STORM, undefined, { element: "thunder" }))], [["f-storm-lightning-A"], ["f-storm-thunder-A"]]);
});

test("Divine Strike: one gesture, the colour of the damage", () => {
  for (const [domain, clip] of [["del-crepuscolo", "radiant"], ["della-vita", "radiant"], ["della-forgia", "fire"], ["della-guerra", "weapon"],
    ["dell-inganno", "poison"], ["dell-ordine", "psychic"], ["della-tempesta", "thunder"]]) {
    assert.deepEqual(plan(build(smite(domain))), [[`f-smite-${clip}-A`, "target", 0, false]], domain);
  }
  for (const element of ["fire", "cold", "lightning"]) assert.deepEqual(clips(build(smite("della-natura"), undefined, { element })), [`f-smite-${element}-A`]);
  assert.deepEqual(clips(build(smite("della-natura"))), ["f-smite-fire-A"]);
});

test("what leaves the Cleric turns to the creature, mirrored to the left; the shield and the soul have their own ends", () => {
  for (const feature of [TURN, STORM, PUSH, WARD]) {
    const pose = (x) => { const { rotation, mirror } = build(feature, [at("t", x)]).layers.find((entry) => entry.rotation !== undefined);
      return [Math.abs(Math.round(rotation)), mirror]; };
    assert.deepEqual([pose(375), pose(-225)], [[0, false], [0, true]], feature);
  }
  assert.equal(build(WARD).layers[0].attachedTo, "caster");
  assert.deepEqual(clips(build(WARD, [])), [], "nobody attacks: no clip");
  // The shield rises in the square beside the creature, on the Cleric's side.
  const [step, shield] = build(PROTECT, [squares(4)]).layers;
  assert.deepEqual([step.center, step.attachedTo, shield.center, frame(shield)], [{ x: 75, y: 75 }, "", { x: 525, y: 75 }, 13]);
  // From the one that died to the one healed, whatever the order they were selected in.
  const soul = build(SOUL, [at("healed", 375), at("dead", 975)], { fallen: "dead" });
  assert.deepEqual(soul.layers.map((layer) => [name(layer), layer.targetId, frame(layer)]), [["f-soul-A", "dead", 0], ["f-mend-A", "healed", 36]]);
  assert.equal(soul.layers[0].mirror, true);
});

test("from the sheet: each feature starts and ends with its clips; the two sentences end with their blow", async () => {
  assert.equal(await historyOwner.mountHistoryOwner(), true);
  assert.equal(await effects.mountEffectsMutationCoordinatorService(), true);
  for (const [sourceId, featureId, targetIds, strike] of [["light", TURN, ["ogre", "wolf"]], ["grave", DOOM, ["ogre"], "f-doom-strike-A"], ["order", WRATH, ["ogre"], "f-wrath-strike-A"],
    ["peace", BOND, ["peace", "ogre"]], ["order", DEMAND, ["ogre"]], ["nature", CHARM, ["wolf"]], ["trick", CLOAK, ["trick"]], ["light", CORONA, ["light"]], ["dusk", SANCTUARY, ["dusk"]]]) {
    events.length = 0;
    const state=scene.metadata[ID+"/state"];
    const previous=state.current;
    if (featureId===CORONA) state.round++;
    if (featureId===SANCTUARY || featureId===BOND || featureId===DOOM || featureId===DEMAND || featureId===CHARM || featureId===CLOAK) state.current=state.order.indexOf(sourceId);
    await activateClassFeature({ sourceId, featureId, targetIds, ...([TURN,CHARM,DEMAND].includes(featureId) ? { mode: "failed-targets" } : {}) });
    scene.metadata[ID+"/state"].current=previous;
    await until(() => events.length === 1, featureId);
    const instance = instances(sourceId).find((entry) => entry.featureId === featureId);
    assert.deepEqual([events[0].mode, events[0].lifecycleId, events[0].targetIds], ["start", instance.instanceId, targetIds], featureId);
    if (strike) {
      await spendBardicInspirationDie(sourceId, instance.instanceId);
      await until(() => events.length === 3, featureId);
      assert.deepEqual(clips(events.find((event) => event.mode === "start" && event !== events[0])), [strike]);
    } else {
      await deactivateClassFeature(sourceId, instance.instanceId);
      await until(() => events.length === 2, featureId);
    }
    const end = events.find((event) => event.mode === "end");
    assert.deepEqual([end.lifecycleId, clips(end)], [instance.instanceId, featureId === CLOAK ? ["f-unshroud-A"] : []], featureId);
    assert.deepEqual(instances(sourceId), [], featureId);
  }
  events.length = 0;
  scene.metadata[ID+"/state"].round++;
  await activateClassFeature({ sourceId: "light", featureId: TURN, mode: "no-targets" });
  await until(() => events.length === 1);
  assert.deepEqual(clips(events[0]), ["f-rebuke-A"], "every save passed: the sign alone");
});

test("a player who reloads finds the loops of somebody else's Cleric, whose feature state the VTT does not send", async () => {
  scene.metadata[ID+"/state"].round++;
  const loops = (items, featureId) => activeMatchedVisualLifecycles(items, { isFeatureVisual: (value) => value === featureId })
    .map((entry) => [entry.lifecycleId, entry.featureId, entry.casterId, [...entry.targetIds].sort()]);
  for (const [sourceId, featureId, targetIds, mode] of [["light", TURN, ["ogre", "wolf"], "failed-targets"], ["dusk", SANCTUARY, ["dusk"]], ["order", WRATH, ["ogre"]], ["trick", DUPLICATE, ["trick"]]]) {
    rested(sourceId); selection = featureId === DUPLICATE ? ["copy1"] : [];
    events.length = 0;
    if (featureId===DUPLICATE || featureId===SANCTUARY) scene.metadata[ID+"/state"].current=scene.metadata[ID+"/state"].order.indexOf(sourceId);
    await activateClassFeature({ sourceId, featureId, targetIds, mode });
    if (featureId===DUPLICATE || featureId===SANCTUARY) scene.metadata[ID+"/state"].current=0;
    await until(() => events.length === 1, featureId);
    const [instance] = instances(sourceId);
    const others = structuredClone(scene.items);
    delete others.find((entry) => entry.id === sourceId).metadata[META_KEY].classFeatureState;
    const wanted = [[instance.instanceId, featureId, sourceId, [...targetIds, ...(featureId === DUPLICATE ? ["copy1"] : [])].sort()]];
    assert.deepEqual([loops(scene.items, featureId), loops(others, featureId)], [wanted, wanted], featureId);
    await deactivateClassFeature(sourceId, instance.instanceId);
    await until(() => events.length === 2, featureId);
    const after = structuredClone(scene.items);
    delete after.find((entry) => entry.id === sourceId).metadata[META_KEY].classFeatureState;
    assert.deepEqual(loops(after, featureId), [], featureId);
  }
  // The victim of a secret feature finds nothing.
  const secret = "bardo-collegio-dei-sussurri-parole-di-terrore";
  const victim = token("victim", 0, { conditions: { version: 2, instances: [{ id: "class-feature:i1:victim", type: "class-feature", active: true, effectId: secret, parentEffectId: "i1", sourceId: "bard", condition: "Spaventato" }] } });
  assert.deepEqual(loops([token("bard", 0), victim], secret), []);
});

test("Invoke Duplicity: the copies selected wear the same clips, are found after a reload and vanish alone", async () => {
  const active = () => activeMatchedVisualLifecycles(scene.items, { isFeatureVisual: (featureId) => featureId === DUPLICATE });
  events.length = 0;
  rested("trick");
  scene.metadata[ID+"/state"].current=scene.metadata[ID+"/state"].order.indexOf("trick");
  selection = ["trick", "copy1", "copy2", "far"];
  await activateClassFeature({ sourceId: "trick", featureId: DUPLICATE });
  await until(() => events.length === 1);
  const [instance] = instances("trick");
  assert.deepEqual(events[0].targetIds, ["copy1", "copy2"], "the Cleric has its own, the far token is out of reach");
  assert.deepEqual(clips(events[0]), ["f-double-A", "f-double-A", "f-double-A", "f-doubled-A", "f-doubled-A", "f-doubled-A"]);
  assert.deepEqual(instance.targetIds, ["trick"], "the rules know nothing of the copies");
  assert.deepEqual(item("copy1").metadata[COPY_KEY], { instanceId: instance.instanceId, sourceId: "trick" });
  assert.equal(meta("copy1").hp, 40, "the copy's own metadata stays");
  assert.deepEqual([...[...active()][0].targetIds], ["trick", "copy1", "copy2"]);
  assert.deepEqual(rehydrationLayers(build(DUPLICATE, [at("cleric", 75), squares(1), squares(2)]).layers).map(name), ["f-doubled-A", "f-doubled-A", "f-doubled-A"]);
  await deactivateClassFeature("trick", instance.instanceId);
  await until(() => events.length === 2);
  assert.deepEqual(events[1].layers.map((layer) => [name(layer), layer.targetId]), [["f-undouble-A", "copy1"], ["f-undouble-A", "copy2"]]);
  assert.deepEqual([...active()], []);
  // Without copies on the map the Cleric alone; five tokens were selected for something else.
  for (const picked of [[], ["copy1", "copy2", "ogre", "wolf", "dead"]]) {
    events.length = 0; selection = picked; rested("trick");
    await activateClassFeature({ sourceId: "trick", featureId: DUPLICATE });
    await until(() => events.length === 1);
    assert.deepEqual([events[0].targetIds, clips(events[0])], [[], ["f-double-A", "f-doubled-A"]]);
    await deactivateClassFeature("trick", instances("trick")[0].instanceId);
    await until(() => events.length === 2);
  }
  rested("trick");
  edit("trick",m=>{m.initiativeCard.characterBuild[0].level=16;});
  events.length=0; selection=["copy1","copy2"];
  await activateClassFeature({sourceId:"trick",featureId:DUPLICATE});
  await until(()=>events.length===1);
  assert.deepEqual(events[0].targetIds,["copy1"]);
  await deactivateClassFeature("trick", instances("trick")[0].instanceId);
  await until(()=>events.length===2);
  scene.metadata[ID+"/state"].current=0;
});

test("Radiance of the Dawn from the card: who is selected within 9 m, and the darkness in reach", async () => {
  const zone = (zoneId, x, { metadata = {}, ...more } = {}) => ({ id: zoneId, type: "SHAPE", layer: "DRAWING", visible: true, position: { x: 0, y: 0 }, ...more,
    metadata: { [SPELL_STATIC_ZONE_META_KEY]: { role: "root", spellId: "darkness", instanceId: zoneId, casterId: "ogre" }, ...metadata,
      [`${ID}/embersZoneVisual`]: { version: 1, preview: { start: { x, y: 75 }, radius: 450 }, zonePosition: { x: 0, y: 0 } } } });
  scene.items.push(zone("near", 975), zone("beyond", 1575), zone("covered", 975, { metadata: { [`${ID}/spellSource`]: { covered: true } } }), zone("hidden", 975, { visible: false }));
  events.length = 0; rested("light"); selection = ["light", "ogre", "wolf", "far"];
  await activateClassFeature({ sourceId: "light", featureId: DAWN });
  await until(() => events.length === 1);
  assert.deepEqual([events[0].targetIds, clips(events[0])], [["ogre", "wolf"], ["f-dawn-A", "f-sunstruck-A", "f-sunstruck-A", "f-undark-A"]]);
  assert.ok(item("near"), "the GM ends the spell");
  assert.equal(meta("ogre").hp, 40);
  scene.items = scene.items.filter((entry) => !entry.metadata[SPELL_STATIC_ZONE_META_KEY]);
});

test("Preserve Life: the sign when its use is spent, the healing on who is selected", async () => {
  const { pcAttackFeatureForm, pcAttackFeatureRequest } = await import("../src/pcAttackFeatureFormCore.js");
  const { CLASS_FEATURE_BY_ID } = await import("../src/classFeatureCatalog.js");
  const feature = CLASS_FEATURE_BY_ID.get(PRESERVE);
  const form = pcAttackFeatureForm(feature);
  assert.match(form.note, /entro 9 m/);
  assert.equal(form.selectionTargets,true);
  for (const [picked, targets] of [[["life", "ogre", "far"], ["life", "ogre"]], [[], []]]) {
    events.length = 0; selection = picked;
    await runtime.adjustClassFeatureResource("life",feature.resourceCosts[0].poolId,{delta:-1},{featureId:PRESERVE});
    await until(() => events.length === 1, picked.join());
    assert.deepEqual([[...events[0].targetIds].sort(), clips(events[0])], [[...targets].sort(), ["f-channel-life-A", ...targets.map(() => "f-mend-A")]]);
  }
});

test("reactions: from the prompt on the creature it names, by hand on the one selected, and nothing without one", async () => {
  const { useReactionFeature } = await import("../src/reactionFeatureRuntime.js");
  const { reactionVisualTargetIds } = await import("../src/reactionPromptView.js");
  assert.deepEqual([reactionVisualTargetIds({ reactorId: "storm", targetIds: ["ogre"] }), reactionVisualTargetIds({ reactorId: "grave", protectedId: "wolf", targetIds: [] }),
    reactionVisualTargetIds({ reactorId: "grave", protectedId: "", targetIds: [] })], [["ogre"], ["wolf"], ["grave"]]);
  const state = scene.metadata[`${ID}/state`];
  scene.metadata = { ...scene.metadata, [`${ID}/state`]: { ...state, order: [...state.order, "storm"] } };
  selection = ["wolf"];
  events.length = 0; rested("storm");
  assert.equal((await useReactionFeature({ sourceId: "storm", featureId: STORM, visualTargetIds: ["ogre"] })).ok, true);
  await until(() => events.length === 1);
  assert.deepEqual([events[0].casterId, events[0].targetIds, clips(events[0])], ["storm", ["ogre"], ["f-storm-lightning-A"]]);
  for (const [sourceId, featureId, element, shown] of [["storm", STORM, "thunder", ["f-storm-thunder-A"]], ["light", WARD, "", ["f-ward-A"]],
    ["peace", PROTECT, "", ["f-step-A", "f-shield-A"]], ["grave", SENTINEL, "", ["f-sentinel-A"]], ["nature", DAMPEN, "", ["f-dampen-A"]]]) {
    events.length = 0; rested(sourceId);
    await useClassFeatureReaction({ sourceId, featureId, element });
    await until(() => events.length === 1, featureId);
    assert.deepEqual([events[0].targetIds, clips(events[0])], [["wolf"], shown], featureId);
  }
  events.length = 0; selection = []; rested("light");
  await useClassFeatureReaction({ sourceId: "light", featureId: WARD });
  await settle();
  assert.equal(events.length, 0);
});

test("the console asks Wrath of the Storm's damage, and no other reaction's", async () => {
  const { pcAttackFeatureForm, pcAttackFeatureRequest } = await import("../src/pcAttackFeatureFormCore.js");
  const { CLASS_FEATURE_BY_ID } = await import("../src/classFeatureCatalog.js");
  const feature = CLASS_FEATURE_BY_ID.get(STORM);
  const form = pcAttackFeatureForm(feature, {}, { reaction: { inCombat: true } });
  assert.deepEqual(form.fields.map((field) => [field.id, field.options.map((option) => option.value)]), [["element", ["lightning", "thunder"]]]);
  assert.deepEqual(pcAttackFeatureRequest(feature, form, { element: "thunder" }, { sourceId: "storm" }).params, { sourceId: "storm", featureId: STORM, element: "thunder" });
  assert.deepEqual(pcAttackFeatureForm(CLASS_FEATURE_BY_ID.get(WARD), {}, { reaction: { inCombat: true } }).fields, []);
});

test("Dampen Elements goes to the creature protected, in the damage's own command", async () => {
  const { damageReactionVisuals } = await import("../src/partyResults.js");
  const record = { id: "wolf", reactionId: "dampen-elements", reactorId: "nature" };
  assert.deepEqual(damageReactionVisuals([record, { ...record, id: "nature" }], "ogre", "cmd"), ["wolf", "nature"].map((targetId) => (
    { featureId: DAMPEN, casterId: "nature", targetIds: [targetId], eventId: `cmd:dampen-elements:nature:${targetId}` })));
  assert.deepEqual(damageReactionVisuals(undefined, "ogre", "cmd"), []);
});

test("from the console: Divine Strike lands with the blow and the push waits for it", async () => {
  const shown = [];
  const attacks = createPcAttackRuntime({ postDamage: async () => [], refreshLabels: async () => {}, emitFeature: async (event) => { shown.push(event); } });
  const strike = async (sourceId, outcome, riders, activations = []) => {
    shown.length = 0; rested(sourceId);
    scene.metadata = { ...scene.metadata, [`${ID}/state`]: { order: [sourceId, "ogre"], current: 0, round: 1 } };
    const { sceneIdentity } = await attacks.getPcAttackPresentation(sourceId, "mace");
    await attacks.executePcAttack({ sourceId, actionId: "mace", targetId: "ogre", sceneIdentity, outcome, expectedDefenses: {},
      componentAmounts: outcome === "hit" ? { c1: 1 } : {}, riders, activations });
    if (riders.length + activations.length) await until(() => shown.length === riders.length + activations.length, sourceId); else await settle();
    return shown.map(({ featureId, targetIds, facts, impactIds }) => [featureId, targetIds, facts, impactIds]);
  };
  assert.deepEqual(await strike("nature", "hit", [{ id: smite("della-natura"), amount: 2, type: "cold" }]), [[smite("della-natura"), ["ogre"], { element: "cold" }, ["ogre"]]]);
  assert.deepEqual(await strike("storm", "hit", [{ id: smite("della-tempesta"), amount: 2, type: "thunder" }], [{ id: PUSH }]),
    [[smite("della-tempesta"), ["ogre"], { element: "thunder" }, ["ogre"]], [PUSH, ["ogre"], { wait: 16 }, undefined]]);
  assert.deepEqual(await strike("storm", "hit", [], [{ id: PUSH }]), [[PUSH, ["ogre"], undefined, ["ogre"]]]);
  assert.deepEqual(await strike("storm", "miss", []), []);
  assert.deepEqual(plan(build(PUSH, undefined, { wait: 16 })), [["f-storm-push-A", "target", 16, false]]);
});

test("Balm of Peace moves the Cleric and heals who is selected", async () => {
  const shown = [];
  const attacks = createPcAttackRuntime({ postDamage: async () => [], refreshLabels: async () => {}, emitFeature: async (event) => { shown.push(event); } });
  scene.metadata = { ...scene.metadata, [`${ID}/state`]: { order: ["peace", "ogre"], current: 0, round: 1 } };
  rested("peace"); selection = ["ogre", "wolf"];
  const { sceneIdentity } = await attacks.getPcAttackPresentation("peace", "mace");
  await attacks.executePcNoOpportunity({ sourceId: "peace", via: BALM, targetIds: [], sceneIdentity });
  await until(() => shown.length === 1);
  assert.deepEqual([shown[0].featureId, shown[0].casterId, shown[0].targetIds], [BALM, "peace", ["ogre", "wolf"]]);
});

test("Twilight Sanctuary's gift: only on the creature that gains something", async () => {
  const { sanctuaryVisual } = await import("../src/partySecondary.js");
  const notice = { spellId: SANCTUARY, resolution: { activation: { spellId: SANCTUARY, casterId: "dusk" } } };
  const done = { activationId: "a1", targetId: "ogre", sourceId: "dusk", outcome: "apply", hpChange: { beforeTempHp: 0, afterTempHp: 12 } };
  assert.deepEqual(sanctuaryVisual(notice, done), { featureId: SANCTUARY, casterId: "dusk", targetIds: ["ogre"], eventId: "a1:gift", lifecycleId: "a1:gift", facts: { cue: "gift" }, persistent: false });
  assert.ok(sanctuaryVisual(notice, { ...done, outcome: "remove-condition", hpChange: null, removedCondition: "Spaventato" }));
  assert.equal(sanctuaryVisual(notice, { ...done, outcome: "ignore", hpChange: null }), undefined);
  assert.equal(sanctuaryVisual(notice, { ...done, hpChange: { beforeTempHp: 15, afterTempHp: 15 } }), undefined);
  assert.equal(sanctuaryVisual({ ...notice, spellId: "moonbeam" }, done), undefined);
});

test("«Mostra animazione»: the features nothing starts, without writing anything", async () => {
  const { pcAttackFeatureForm, pcAttackFeatureRequest } = await import("../src/pcAttackFeatureFormCore.js");
  const { pcAttackFeatureEntries } = await import("../src/pcAttackPickerCore.js");
  const { CLASS_FEATURE_BY_ID } = await import("../src/classFeatureCatalog.js");
  const invoke=pcAttackFeatureForm(CLASS_FEATURE_BY_ID.get(MIRACLE));
  assert.equal(invoke.kind,"choice");
  assert.equal(pcAttackFeatureRequest(CLASS_FEATURE_BY_ID.get(MIRACLE),invoke,{result:"failure"},{sourceId:"x"}).params.mode,"failure");
  for (const featureId of [DESTROY, SOUL, BLESSED]) {
    const feature = CLASS_FEATURE_BY_ID.get(featureId), form = pcAttackFeatureForm(feature);
    assert.deepEqual([form.kind, form.label, pcAttackFeatureRequest(feature, form, {}, { sourceId: "x" }).fn], ["visual", "Mostra animazione", "showClassFeatureVisual"]);
  }
  assert.equal(pcAttackFeatureEntries(meta("light").initiativeCard).find((entry) => entry.featureId === MIRACLE).group, "usable");
  const show = async (sourceId, featureId, picked) => {
    events.length = 0; selection = picked;
    const before = JSON.stringify(scene.items);
    await showClassFeatureVisual({ sourceId, featureId });
    await until(() => events.length === 1, featureId);
    assert.equal(JSON.stringify(scene.items), before, featureId);
    return [events[0].targetIds, clips(events[0])];
  };
  assert.deepEqual(await show("light", MIRACLE, ["ogre"]), [[], ["f-miracle-A"]]);
  assert.deepEqual(await show("light", DESTROY, ["ogre", "wolf"]), [["ogre", "wolf"], ["f-rebuke-A", "f-repel-A", "f-repel-A", "f-destroyed-A", "f-destroyed-A"]]);
  assert.deepEqual(await show("life", BLESSED, []), [[], ["f-mend-A"]]);
  assert.deepEqual(await show("grave", SOUL, ["wolf", "dead"]), [["dead", "wolf"], ["f-soul-A", "f-mend-A"]]);
  assert.deepEqual(await show("grave", SOUL, ["dead"]), [["dead", "grave"], ["f-soul-A", "f-mend-A"]]);
  selection = [];
  await assert.rejects(showClassFeatureVisual({ sourceId: "light", featureId: DESTROY }), /Seleziona i non morti/);
  selection = ["wolf"];
  await assert.rejects(showClassFeatureVisual({ sourceId: "grave", featureId: SOUL }), /0 PF/);
  await assert.rejects(showClassFeatureVisual({ sourceId: "light", featureId: TURN }), /non ha un'animazione/);
});
