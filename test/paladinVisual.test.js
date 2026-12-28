// The Paladin's approved clips: who plays what, on the approved timing, and how each one ends.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test, { mock } from "node:test";
import { produce } from "immer";
import { createVersionedIndexedDB, versionedKeyRange } from "../test-support/fakeVersionedIndexedDb.js";
import { ID } from "../src/constants.js";

const META_KEY = `${ID}/meta`;
const CD = "incanalare-divinita-";
const id = (oath, feature) => `paladino-giuramento-${oath}-${feature}`;
const SMITE = "paladino-punizione-divina";
const LAY = "paladino-imposizione-delle-mani";
const PURIFY = "paladino-tocco-purificatore";
const FAITHLESS = id("degli-antichi", `${CD}scacciare-gli-infedeli`);
const EXTRAPLANAR = id("delle-sentinelle", `${CD}abiurare-creature-extraplanari`);
const UNHOLY = id("di-devozione", `${CD}scacciare-i-sacrileghi`);
const VINES = id("degli-antichi", `${CD}collera-della-natura`);
const UNDYING = id("degli-antichi", "sentinella-imperitura");
const ELDER = id("degli-antichi", "campione-degli-antichi");
const WATCH = id("delle-sentinelle", `${CD}volonta-della-sentinella`);
const BULWARK = id("delle-sentinelle", "baluardo-dei-mortali");
const PRESENCE = id("di-conquista", `${CD}presenza-conquistatrice`);
const SCORN = id("di-conquista", "intimorire-sprezzante");
const CONQUEROR = id("di-conquista", "conquistatore-invincibile");
const HALLOW = id("di-devozione", `${CD}arma-consacrata`);
const NIMBUS = id("di-devozione", "nube-sacra");
const INSPIRE = id("di-gloria", `${CD}punizione-ispiratrice`);
const GLORY = id("di-gloria", "difesa-gloriosa");
const LEGEND = id("di-gloria", "leggenda-vivente");
const REBUKE = id("di-redenzione", `${CD}intimorire-i-violenti`);
const GUARDIAN = id("di-redenzione", "aura-del-guardiano");
const SPIRIT = id("di-redenzione", "spirito-protettivo");
const ABJURE = id("di-vendetta", `${CD}abiurare-nemico`);
const ENMITY = id("di-vendetta", `${CD}giuramento-di-inimicizia`);
const WINGS = id("di-vendetta", "angelo-vendicatore");
const CLERIC_SMITE = "chierico-dominio-della-vita-colpo-divino";
const CHANNEL = `${ID}/embers-matched-visual`;
const clone = (value) => (value === undefined ? undefined : structuredClone(value));

globalThis.indexedDB = createVersionedIndexedDB();
globalThis.IDBKeyRange = versionedKeyRange;
globalThis.location = { pathname: "/background.html" };

const token = (tokenId, x, meta = {}) => ({
  id: tokenId, name: tokenId, type: "IMAGE", layer: "CHARACTER", visible: true, position: { x, y: 0 },
  metadata: { [META_KEY]: { hp: 40, hpMax: 40, conditions: { version: 2, instances: [] }, ...meta } },
});
const paladin = (tokenId, x, oath, enabledClassFeatureIds, more = {}) => token(tokenId, x, {
  initiativeCard: { classFeaturesConfigured: true, enabledClassFeatureIds, abilityModifiers: { cha: 3, str: 3, wis: 3 }, level: 20, ac: 15, spellbook: {},
    characterBuild: [{ classId: "paladino", level: 20, subclassId: `paladino-giuramento-${oath}` }],
    quickActions: [{ id: "sword", label: "Spada", kind: "attack", range: "melee", components: [{ type: "slashing", formula: "1d8+3" }] }], ...more },
  classFeatureState: { version: 1, resources: {}, instances: [] },
});
// One square is 150 px: the ogre stands two squares from every Paladin.
const scene = { metadata: { [`${ID}/state`]: { order: ["glory", "ogre", "redemption"], current: 0, round: 1 } }, items: [
  paladin("ancients", 0, "degli-antichi", [LAY, PURIFY, FAITHLESS, VINES, UNDYING, ELDER]),
  paladin("watchers", 0, "delle-sentinelle", [EXTRAPLANAR, WATCH, BULWARK]),
  paladin("conquest", 0, "di-conquista", [PRESENCE, SCORN, CONQUEROR]),
  paladin("devotion", 0, "di-devozione", [UNHOLY, HALLOW, NIMBUS]),
  paladin("glory", 0, "di-gloria", [SMITE, INSPIRE, GLORY, LEGEND]),
  paladin("redemption", 0, "di-redenzione", [REBUKE, GUARDIAN, SPIRIT]),
  paladin("vengeance", 0, "di-vendetta", [ABJURE, ENMITY, WINGS]),
  paladin("mixed", 0, "di-gloria", [SMITE, CLERIC_SMITE], { level: 20, characterBuild: [
    { classId: "chierico", level: 14, subclassId: "chierico-dominio-della-vita" }, { classId: "paladino", level: 6, subclassId: "paladino-giuramento-di-gloria" }] }),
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
    room: { id: "paladin-room", getMetadata: async () => ({}), setMetadata: async () => {} },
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
const { activeMatchedVisualLifecycles } = await import("../src/embersVisualRehydrationCore.js");
const { featureDirections } = await import("../src/spellDirection.js");
const effects = await import("../src/effectsMutations.js");
const historyOwner = await import("../src/historyOwner.js");
const runtime = await import("../src/classFeatureRuntime.js");
const { activateClassFeature, deactivateClassFeature, applyLayOnHands, purifyClassFeatureSpell, useClassFeatureReaction, showClassFeatureVisual } = runtime;
const { createPcAttackRuntime } = await import("../src/pcAttackExecution.js");
test.after(() => { effects.unmountEffectsMutationCoordinatorService(); historyOwner.unmountHistoryOwner(); });

const at = (tokenId, x, y = 75) => ({ id: tokenId, center: { x, y }, diameter: 150 });
const squares = (n) => at(`s${n}`, 75 + 150 * n);
const build = (feature, targets = [squares(2)], facts = {}, mode = "start") => buildMatchedVisualEvent({
  spellId: feature, casterId: "paladin", caster: at("paladin", 75), targets, targetIds: targets.map((t) => t.id),
  eventId: "use", lifecycleId: "use", sceneDpi: 150, gridScale: { multiplier: 1.5, unit: "m" }, facts, mode,
});
const self = [at("paladin", 75)];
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

test("every Paladin feature has its approved clips in the catalog", async () => {
  const { CLASS_FEATURE_BY_ID } = await import("../src/classFeatureCatalog.js");
  const scores = featureDirections.filter((score) => score.id.startsWith("paladino-"));
  assert.equal(scores.length, 25);
  const used = new Set();
  for (const { id: featureId, phases } of scores) {
    assert.ok(CLASS_FEATURE_BY_ID.has(featureId), featureId);
    for (const { clip } of phases) { used.add(clip); assert.ok(existsSync(new URL(`../public/vfx/${clip}.webm`, import.meta.url)), clip); }
  }
  assert.equal(used.size, 43);
  // Without clips by choice: the passive auras, whose circle is enough, what the Paladin senses in private, and the die every blow has.
  assert.deepEqual(scores.filter((score) => /aura-di|percezione|migliorata/.test(score.id)), []);
});

test("Divine Smite: the light grows with the slot, under the blade", () => {
  for (const [slotLevel, light] of [[1, "low"], [2, "mid"], [3, "mid"], [4, "high"], [5, "high"], [undefined, "low"]]) {
    const event = build(SMITE, undefined, { element: "radiant", ...(slotLevel ? { slotLevel } : {}) });
    assert.deepEqual(plan(event), [["f-divine-blade-A", "target", 0, false], [`f-divine-${light}-A`, "target", 7, false]], String(slotLevel));
    assert.equal(event.layers[0].z, 1);
  }
  const pose = (x) => { const { rotation, mirror } = build(SMITE, [at("t", x)]).layers[0]; return [Math.abs(Math.round(rotation)), mirror]; };
  assert.deepEqual([pose(375), pose(-225)], [[0, false], [0, true]]);
});

test("each creature answers in its own time, by its distance from the Paladin", () => {
  for (const feature of [FAITHLESS, EXTRAPLANAR, UNHOLY]) {
    assert.deepEqual(plan(build(feature, [squares(1), squares(4)])), [
      ["f-abjure-A", "caster", 0, false],
      ["f-abjure-front-A", "target", 10, false], ["f-abjure-front-A", "target", 19, false],
      ["f-banish-A", "target", 10, false], ["f-banish-A", "target", 19, false],
      ["f-banished-A", "target", 40, true], ["f-banished-A", "target", 49, true]], feature);
  }
  assert.deepEqual(plan(build(PRESENCE)), [["f-gauntlet-A", "caster", 0, false], ["f-cow-A", "target", 16, false], ["f-cowed-A", "target", 46, true]]);
  assert.deepEqual(plan(build(WATCH, [...self, squares(2)])), [["f-watch-A", "target", 0, false], ["f-watch-A", "target", 6, false],
    ["f-watched-A", "target", 32, true], ["f-watched-A", "target", 38, true]]);
});

test("the other Paladin features on the approved timing, on the right creature", () => {
  for (const [feature, start, loop, from] of [[VINES, "f-vines-A", "f-vined-A", 32], [ABJURE, "f-chains-A", "f-chained-A", 32], [ENMITY, "f-enmity-A", "f-enmity-held-A", 30]]) {
    assert.deepEqual(plan(build(feature)), [[start, "target", 0, false], [loop, "target", from, true]], feature);
  }
  for (const [feature, start, loop, from] of [[ELDER, "f-antlers-A", "f-antlered-A", 42], [BULWARK, "f-bulwark-A", "f-bulwark-held-A", 40],
    [CONQUEROR, "f-conqueror-A", "f-conqueror-held-A", 40], [LEGEND, "f-legend-A", "f-legend-held-A", 40], [HALLOW, "f-hallow-A", "f-hallowed-A", 34], [WINGS, "f-wings-A", "f-winged-A", 44]]) {
    assert.deepEqual(plan(build(feature, self)), [[start, "caster", 0, false], [loop, "caster", from, true]], feature);
  }
  assert.deepEqual([clips(build(LAY, self)), clips(build(LAY)), clips(build(PURIFY))], [["f-lay-A"], ["f-lay-A"], ["f-purify-A"]]);
  assert.deepEqual(plan(build(UNDYING, [])), [["f-undying-A", "caster", 0, false]]);
  const cloud = build(NIMBUS, self);
  assert.deepEqual([plan(cloud), cloud.layers[0].radius], [[["f-nimbus-A", "caster", 0, false]], 900], "nine metres");
  assert.equal(build(NIMBUS, undefined, { cue: "turn" }), null);
});

test("the shield stands on the creature defended, towards the attacker; the wound goes from the ally to the Paladin", () => {
  const shield = (defended, attacker) => build(GLORY, [defended, attacker], { fallen: defended.id }).layers.map((layer) => [name(layer), layer.targetId, Math.abs(Math.round(layer.rotation)), layer.mirror]);
  assert.deepEqual(shield(at("ally", 225), at("ogre", 525)), [["f-glory-A", "ally", 0, false]]);
  assert.deepEqual(shield(at("ogre", 525), at("ally", 225)), [["f-glory-A", "ogre", 0, true]], "whatever their order");
  assert.deepEqual(shield(at("paladin", 75), at("ogre", 525)), [["f-glory-A", "paladin", 0, false]], "also on the Paladin");
  assert.deepEqual(clips(build(GLORY, self)), [], "spent by hand: nobody attacks");
  const wound = build(GUARDIAN, [at("ally", 375)]).layers;
  assert.deepEqual(wound.map((layer) => [name(layer), layer.attachedTo, frame(layer), layer.mirror]), [["f-wound-leaves-A", "target", 0, true], ["f-wound-taken-A", "caster", 9, true]]);
  assert.deepEqual(build(GUARDIAN, [at("ally", -225)]).layers.map((layer) => layer.mirror), [false, false]);
});

test("from the sheet: each feature starts and ends with its clips", async () => {
  assert.equal(await historyOwner.mountHistoryOwner(), true);
  assert.equal(await effects.mountEffectsMutationCoordinatorService(), true);
  let round=1;
  for (const [sourceId, featureId, targetIds, more, first] of [["ancients", FAITHLESS, ["ogre", "wolf"], {mode:"failed-targets"}, "f-abjure-A"], ["watchers", EXTRAPLANAR, ["ogre"], {mode:"failed-targets"}, "f-abjure-A"],
    ["devotion", UNHOLY, ["ogre", "wolf"], { mode: "failed-targets" }, "f-abjure-A"], ["ancients", VINES, ["ogre"], {}, "f-vines-A"], ["ancients", ELDER, ["ancients"], {}, "f-antlers-A"],
    ["watchers", WATCH, ["watchers", "ally"], {}, "f-watch-A"], ["watchers", BULWARK, ["watchers"], {}, "f-bulwark-A"], ["conquest", PRESENCE, ["ogre", "wolf"], {}, "f-gauntlet-A"],
    ["conquest", CONQUEROR, ["conquest"], {}, "f-conqueror-A"], ["devotion", HALLOW, ["devotion"], {choiceId:"sword"}, "f-hallow-A"], ["devotion", NIMBUS, ["devotion"], {}, "f-nimbus-A"],
    ["glory", LEGEND, ["glory"], {}, "f-legend-A"], ["vengeance", ABJURE, ["ogre"], { choiceId: "failed" }, "f-chains-A"], ["vengeance", ENMITY, ["ogre"], {}, "f-enmity-A"],
    ["vengeance", WINGS, ["vengeance"], {}, "f-wings-A"]]) {
    events.length = 0; rested(sourceId);
    const previous=scene.metadata[`${ID}/state`];
    scene.metadata[`${ID}/state`]={order:[sourceId,"ogre"],current:0,round:++round};
    await activateClassFeature({ sourceId, featureId, targetIds, ...more });
    scene.metadata[`${ID}/state`]=previous;
    await until(() => events.length === 1, featureId);
    const instance = instances(sourceId).find((entry) => entry.featureId === featureId);
    assert.deepEqual([events[0].mode, events[0].lifecycleId, events[0].targetIds, clips(events[0])[0]], ["start", instance.instanceId, targetIds, first], featureId);
    await deactivateClassFeature(sourceId, instance.instanceId);
    await until(() => events.length === 2, featureId);
    assert.deepEqual([events[1].mode, events[1].lifecycleId, clips(events[1])], ["end", instance.instanceId, featureId === NIMBUS ? ["f-nube-fine-A"] : []], featureId);
  }
  events.length = 0; rested("devotion");
  const before=scene.metadata[`${ID}/state`];
  scene.metadata[`${ID}/state`]={order:["devotion","ogre"],current:0,round:++round};
  await activateClassFeature({ sourceId: "devotion", featureId: UNHOLY, mode: "no-targets" });
  scene.metadata[`${ID}/state`]=before;
  await until(() => events.length === 1);
  assert.deepEqual(clips(events[0]), ["f-abjure-A"], "every save passed: the sign alone");
  events.length=0;
  rested("ancients");
  scene.metadata[`${ID}/state`]={order:["ancients","ogre"],current:0,round:++round};
  await activateClassFeature({sourceId:"ancients",featureId:VINES,targetIds:["ogre"],vineSave:"passed"});
  scene.metadata[`${ID}/state`]=before;
  await settle();
  assert.equal(events.length,0,"no vines when the save passed");
});

test("Abjure Enemy: a passed save slows and shows nothing, not even to whoever reloads", async () => {
  const loops = (items) => activeMatchedVisualLifecycles(items, { isFeatureVisual: (featureId) => featureId === ABJURE }).map((entry) => [...entry.targetIds].sort());
  const withoutState = () => { const items = structuredClone(scene.items); delete items.find((entry) => entry.id === "vengeance").metadata[META_KEY].classFeatureState; return items; };
  for (const [choiceId, shown, found] of [["failed", 1, [["ogre"]]], ["succeeded", 0, []]]) {
    events.length = 0; rested("vengeance");
    const previous=scene.metadata[`${ID}/state`];
    scene.metadata[`${ID}/state`]={order:["vengeance","ogre"],current:0,round:shown?24:25};
    await activateClassFeature({ sourceId: "vengeance", featureId: ABJURE, targetIds: ["ogre"], choiceId });
    scene.metadata[`${ID}/state`]=previous;
    await settle();
    assert.deepEqual([events.length, loops(scene.items), loops(withoutState())], [shown, found, found], choiceId);
    await deactivateClassFeature("vengeance", instances("vengeance")[0].instanceId);
    await settle();
  }
});

test("a player who reloads finds the loops of somebody else's Paladin", async () => {
  const loops = (items, wanted) => activeMatchedVisualLifecycles(items, { isFeatureVisual: (value) => value === wanted }).map((entry) => [entry.lifecycleId, entry.casterId, [...entry.targetIds].sort()]);
  for (const [sourceId, featureId, targetIds] of [["conquest", PRESENCE, ["ogre", "wolf"]], ["ancients", VINES, ["ogre"]], ["watchers", WATCH, ["ally", "watchers"]], ["glory", LEGEND, ["glory"]], ["vengeance", WINGS, ["vengeance"]]]) {
    rested(sourceId);
    const previous=scene.metadata[`${ID}/state`];
    scene.metadata[`${ID}/state`]={order:[sourceId,"ogre"],current:0,round:30};
    await activateClassFeature({ sourceId, featureId, targetIds });
    scene.metadata[`${ID}/state`]=previous;
    const [instance] = instances(sourceId);
    const others = structuredClone(scene.items);
    delete others.find((entry) => entry.id === sourceId).metadata[META_KEY].classFeatureState;
    const wanted = [[instance.instanceId, sourceId, targetIds]];
    assert.deepEqual([loops(scene.items, featureId), loops(others, featureId)], [wanted, wanted], featureId);
    await deactivateClassFeature(sourceId, instance.instanceId);
    await settle();
  }
});

test("Lay on Hands: on whoever is healed or cured, and nothing when nothing changes", async () => {
  const lay = async (targetId, values) => {
    events.length = 0; rested("ancients");
    const state=scene.metadata[`${ID}/state`];
    scene.metadata[`${ID}/state`]={order:["ancients","ogre"],current:0,round:state.round+1};
    await applyLayOnHands({ sourceId: "ancients", targetIds: [targetId], ...values });
    await settle();
    return events.map((event) => [event.casterId, event.targetIds, clips(event)]);
  };
  edit("ally", (value) => { value.hp = 10; });
  assert.deepEqual(await lay("ally", { value: 5 }), [["ancients", ["ally"], ["f-lay-A"]]]);
  assert.equal(meta("ally").hp, 15);
  assert.deepEqual(await lay("ally", { mode: "disease-poison", conditionCount: 1 }), [["ancients", ["ally"], ["f-lay-A"]]]);
  edit("ancients", (value) => { value.hp = 20; });
  assert.deepEqual(await lay("ancients", { value: 5 }), [["ancients", ["ancients"], ["f-lay-A"]]], "on the Paladin too");
  edit("ally", (value) => { value.hp = 40; });
  assert.deepEqual(await lay("ally", { value: 5 }), [], "full hit points");
});

test("Cleansing Touch: on the creature the spell leaves", async () => {
  events.length = 0; rested("ancients");
  edit("ally", (value) => { value[`${ID}/spells`] = [{ instanceId: "s1", spellId: "bane", name: "Anatema", casterId: "ogre" }]; });
  scene.metadata[`${ID}/state`]={order:["ancients","ogre"],current:0,round:scene.metadata[`${ID}/state`].round+1};
  await purifyClassFeatureSpell({ sourceId: "ancients", targetIds: ["ally"], spellInstanceId: "s1" });
  await until(() => events.some((event) => event.mode === "start"));
  const event = events.find((entry) => entry.mode === "start");
  assert.deepEqual([event.casterId, event.targetIds, clips(event)], ["ancients", ["ally"], ["f-purify-A"]]);
  assert.deepEqual(meta("ally")[`${ID}/spells`] || [], []);
});

const attackWith = () => {
  const shown = [], cantrips = [];
  const attacks = createPcAttackRuntime({ postDamage: async () => [], postTempHp: async () => {}, refreshLabels: async () => {}, emitFeature: async (event) => { shown.push(event); },
    emitVisual: async (event) => { cantrips.push(event.spellId); } });
  return { shown, cantrips, strike: async (sourceId, outcome, riders, activations = [], prepare = null) => {
    shown.length = 0; cantrips.length = 0; rested(sourceId); if (prepare) edit(sourceId, prepare);
    scene.metadata = { ...scene.metadata, [`${ID}/state`]: { order: [sourceId, "ogre"], current: 0, round: 1 } };
    const { sceneIdentity } = await attacks.getPcAttackPresentation(sourceId, "sword");
    await attacks.executePcAttack({ sourceId, actionId: "sword", targetId: "ogre", sceneIdentity, outcome, expectedDefenses: {},
      componentAmounts: outcome === "miss" ? {} : { c1: 1 }, riders, activations });
    await settle();
    return shown.map(({ featureId, targetIds, facts, impactIds }) => [featureId, targetIds, facts, impactIds]);
  } };
};
const smite = (slotLevel) => ({ id: SMITE, type: "radiant", amount: Math.min(5,slotLevel+1), slotLevel });

test("from the console: the smite lands with the blow, in the size of its slot", async () => {
  const { strike } = attackWith();
  for (const slotLevel of [1, 3, 5]) {
    assert.deepEqual(await strike("glory", "hit", [smite(slotLevel)]), [[SMITE, ["ogre"], { element: "radiant", slotLevel }, ["ogre"]]]);
  }
  assert.deepEqual(await strike("glory", "miss", []), []);
});

test("one sacred blow on a hit: Divine Smite silences the Cleric's Divine Strike", async () => {
  const { strike } = attackWith();
  const divine = { id: CLERIC_SMITE, type: "radiant", amount: 2 };
  assert.deepEqual((await strike("mixed", "hit", [divine, smite(1)])).map(([featureId]) => featureId), [SMITE]);
  assert.deepEqual((await strike("mixed", "hit", [divine])).map(([featureId]) => featureId), [CLERIC_SMITE]);
});

test("one sacred blow on a hit: Divine Smite silences Divine Favor's flash too, not its damage", async () => {
  const { strike, cantrips } = attackWith();
  const favored = (value) => {
    value[`${ID}/spells`] = [{ instanceId: "favor-inst", spellId: "divine-favor", name: "Favore Divino", casterId: "glory" }];
    value.conditions = [{ id: "favor", condition: "Favore Divino", sourceId: "glory", parentEffectId: "favor-inst", active: true, mechanics: { damageBonus: { dice: "1d4", type: "danni radiosi" } } }];
  };
  const favor = { id: "incantesimo-favore-divino", type: "radiant", amount: 2 };
  const hpBefore = meta("ogre").hp;
  assert.deepEqual((await strike("glory", "hit", [favor, smite(1)], [], favored)).map(([featureId]) => featureId), [SMITE]);
  assert.deepEqual([cantrips, hpBefore - meta("ogre").hp], [[], 5]);
  assert.deepEqual(await strike("glory", "hit", [favor], [], favored), []);
  assert.deepEqual(cantrips, ["divine-favor"]);
  edit("glory", (value) => { delete value[`${ID}/spells`]; }); rested("glory");
});

test("Inspiring Smite: the vigour after the light, on whoever gains temporary hit points", async () => {
  const { strike } = attackWith();
  edit("ally", (value) => { value.tempHp = 0; }); edit("glory", (value) => { value.tempHp = 30; });
  const shown = await strike("glory", "hit", [smite(1)], [{ id: INSPIRE, amount: 24, tempHp: [{ targetId: "ally", amount: 14 }, { targetId: "glory", amount: 10 }] }]);
  assert.deepEqual(shown, [[SMITE, ["ogre"], { element: "radiant", slotLevel: 1 }, ["ogre"]], [INSPIRE, ["ally"], { wait: 36 }, undefined]], "the Paladin already had more");
  assert.deepEqual(plan(build(INSPIRE, [...self, squares(2)], { wait: 36 })), [["f-heartened-A", "target", 36, false], ["f-heartened-A", "target", 42, false]]);
  edit("ally", (value) => { value.tempHp = 0; }); edit("glory", (value) => { value.tempHp = 0; });
});

test("uses registered by hand: the sentinel on the Paladin, the others on who is selected", async () => {
  const { pcAttackFeatureForm, pcAttackFeatureRequest } = await import("../src/pcAttackFeatureFormCore.js");
  const { CLASS_FEATURE_BY_ID } = await import("../src/classFeatureCatalog.js");
  const spend = async (sourceId, featureId, picked) => {
    events.length = 0; rested(sourceId); selection = picked;
    if (featureId===UNDYING) edit(sourceId,m=>{m.hp=0;});
    const feature = CLASS_FEATURE_BY_ID.get(featureId);
    const { fn, params } = pcAttackFeatureRequest(feature, pcAttackFeatureForm(feature), {}, { sourceId });
    await runtime[fn](params);
    await settle();
    const fromConsole = events.map((event) => [event.targetIds, clips(event)]);
    events.length = 0; rested(sourceId);
    if (featureId===UNDYING) edit(sourceId,m=>{m.hp=0;});
    await activateClassFeature({ sourceId, featureId });
    await settle();
    return [fromConsole, events.map((event) => [event.targetIds, clips(event)])];
  };
  assert.deepEqual(await spend("ancients", UNDYING, ["ogre"]), [[[[], ["f-undying-A"]]], [[[], ["f-undying-A"]]]], "never the creature selected");
  assert.deepEqual(await spend("redemption", REBUKE, ["ogre"]), [[[["ogre"], ["f-scorn-radiant-A"]]], [[["ogre"], ["f-scorn-radiant-A"]]]]);
  const previous=scene.metadata[`${ID}/state`];
  scene.metadata[`${ID}/state`]={order:["glory","ogre"],current:0,round:18};
  assert.deepEqual(await spend("glory", INSPIRE, ["ally", "far"]), [[[["ally"], ["f-heartened-A"]]], [[["ally"], ["f-heartened-A"]]]]);
  scene.metadata[`${ID}/state`]=previous;
  for (const [sourceId, featureId] of [["redemption", REBUKE], ["glory", GLORY]]) {
    const shown = (await spend(sourceId, featureId, [])).flat().flatMap(([, list]) => list);
    assert.deepEqual(shown, [], featureId);
  }
});

test("reactions: Rebuke the Violent from its prompt on whoever did the damage; the Guardian's wound by hand", async () => {
  const { useReactionFeature } = await import("../src/reactionFeatureRuntime.js");
  scene.metadata = { ...scene.metadata, [`${ID}/state`]: { order: ["redemption", "ogre"], current: 1, round: 1 } };
  events.length = 0; rested("redemption"); selection = ["wolf"];
  const before=meta("ogre").hp;
  const response=await useReactionFeature({ sourceId: "redemption", featureId: REBUKE, visualTargetIds: ["ogre"],
    violentDamage:5,violentSave:"passed" });
  assert.ok(response.ok,response.message);
  assert.equal(meta("ogre").hp,before-2);
  await until(() => events.length === 1);
  assert.deepEqual([events[0].casterId, events[0].targetIds, clips(events[0])], ["redemption", ["ogre"], ["f-scorn-radiant-A"]]);
  events.length = 0; rested("redemption"); selection = ["ally"];
  await useClassFeatureReaction({ sourceId: "redemption", featureId: GUARDIAN });
  await until(() => events.length === 1);
  assert.deepEqual([events[0].targetIds, clips(events[0])], [["ally"], ["f-wound-leaves-A", "f-wound-taken-A"]]);
});

test("Glorious Defense: nothing at «Usa», the shield when the attack is registered as missed", async () => {
  const { useReactionFeature } = await import("../src/reactionFeatureRuntime.js");
  const { reactionMissVisual, missVisualEvent } = await import("../src/reactionMissVisual.js");
  events.length = 0; rested("glory");
  assert.equal((await useReactionFeature({ sourceId: "glory", featureId: GLORY, visualTargetIds: ["ally"] })).ok, true);
  await settle();
  assert.deepEqual(events.filter((event) => event.layers.length), []);
  const kept = reactionMissVisual({ featureId: GLORY, reactorId: "glory", protectedId: "ally" });
  const attack = { outcome: "miss", targetId: "ally", attackerId: "ogre", eventId: "a1" };
  assert.deepEqual(missVisualEvent(kept, attack), { featureId: GLORY, casterId: "glory", targetIds: ["ally", "ogre"], eventId: `a1:${GLORY}`, lifecycleId: `a1:${GLORY}`, facts: { fallen: "ally" } });
  for (const change of [{ outcome: "hit" }, { outcome: "critical" }, { targetId: "wolf" }, { attackerId: "" }]) assert.equal(missVisualEvent(kept, { ...attack, ...change }), null, JSON.stringify(change));
  assert.equal(missVisualEvent(null, attack), null);
  assert.equal(reactionMissVisual({ featureId: GLORY, reactorId: "glory", protectedId: "" }).targetId, "glory");
  assert.equal(reactionMissVisual({ featureId: REBUKE, reactorId: "redemption" }), null);
});

test("Holy Nimbus never strikes from a reminder alone", async () => {
  const { nimbusVisuals } = await import("../src/partySecondary.js");
  const notice = { activationId: "n1", spellId: NIMBUS, casterId: "devotion", timing: "turn-start", targets: [{ id: "ogre" }] };
  assert.deepEqual(nimbusVisuals([notice]), []);
  assert.deepEqual(nimbusVisuals([notice],{ n1:["ogre"] }), [{ featureId: NIMBUS, casterId: "devotion", targetIds: ["ogre"], eventId: "n1:turn", lifecycleId: "n1:turn", facts: { cue: "turn", damaged:["ogre"] }, persistent: false }]);
  assert.deepEqual(nimbusVisuals([{ ...notice, spellId: WINGS }, { ...notice, timing: "enter" }]), []);
  assert.deepEqual(nimbusVisuals(undefined), []);
});

test("«Mostra animazione»: the two features nothing starts, without writing anything", async () => {
  const { pcAttackFeatureForm } = await import("../src/pcAttackFeatureFormCore.js");
  const { pcAttackFeatureEntries } = await import("../src/pcAttackPickerCore.js");
  const { CLASS_FEATURE_BY_ID } = await import("../src/classFeatureCatalog.js");
  for (const [sourceId, featureId, picked, shown] of [["conquest", SCORN, ["ogre"], [["ogre"], ["f-scorn-psychic-A"]]], ["redemption", SPIRIT, ["ogre"], [[], ["f-lay-A"]]]]) {
    assert.equal(pcAttackFeatureForm(CLASS_FEATURE_BY_ID.get(featureId)).label, "Mostra animazione");
    assert.equal(pcAttackFeatureEntries(meta(sourceId).initiativeCard).find((entry) => entry.featureId === featureId).group, "usable");
    events.length = 0; selection = picked;
    const before = JSON.stringify(scene.items);
    await showClassFeatureVisual({ sourceId, featureId });
    await until(() => events.length === 1, featureId);
    assert.deepEqual([JSON.stringify(scene.items), events[0].targetIds, clips(events[0])], [before, ...shown], featureId);
  }
  selection = [];
  await assert.rejects(showClassFeatureVisual({ sourceId: "conquest", featureId: SCORN }), /Seleziona chi ha colpito/);
});
