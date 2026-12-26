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
const SLASHING = `${BLADE}-virtuosismo-tagliente`;
const MOBILE = `${BLADE}-virtuosismo-mobile`;
const MANTLE = `${COLLEGE}dell-incanto-manto-di-ispirazione`;
const PSYCHIC = `${COLLEGE}dei-sussurri-lame-psichiche`;
const DREAD = `${COLLEGE}dei-sussurri-parole-di-terrore`;
const SECRETS = `${COLLEGE}dei-sussurri-conoscenze-dell-ombra`;
const CUTTING = `${COLLEGE}della-sapienza-parole-taglienti`;
const CREATING = `${COLLEGE}della-creazione-compimento-della-creazione`;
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
const scene = { metadata: { [`${ID}/state`]: { order: ["voice", "charm", "maker", "blade", "whisper", "sage", "ogre", "chair"], current: 3, round: 1 } }, items: [
  bard("voice", 0, `${COLLEGE}dell-eloquenza`, [CONTAGIOUS, UNSETTLING, "bardo-ispirazione-bardica"]),
  bard("charm", 150, `${COLLEGE}dell-incanto`, [ENTHRALLING, MAJESTY, UNBREAKABLE, MANTLE]),
  bard("maker", 300, `${COLLEGE}della-creazione`, [ANIMATING, CREATING]),
  bard("blade", 450, `${COLLEGE}delle-spade`, [BLADE, DEFENSIVE, SLASHING, MOBILE]),
  bard("whisper", 900, `${COLLEGE}dei-sussurri`, [PSYCHIC, DREAD, SECRETS]),
  bard("sage", 1050, `${COLLEGE}della-sapienza`, [CUTTING]),
  token("ogre", 600), token("chair", 300), token("far", 6000),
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
// The scene's items are frozen once written: a thawed copy takes their place.
const edit = (id, change) => { scene.items = scene.items.map((item) => { if (item.id !== id) return item;
  const copy = structuredClone(item); change(copy.metadata[META_KEY]); return copy; }); };
const rested = (id) => edit(id, (value) => { value.classFeatureState.resources = {}; value.conditions = { version: 2, instances: [] }; delete value.pcAttackState; });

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
    const previous=scene.metadata;
    if (featureId===CONTAGIOUS) {
      rested("voice");
      scene.metadata={...previous,[ID+"/state"]:{...previous[ID+"/state"],current:0}};
      const first=await activateClassFeature({sourceId,featureId:"bardo-ispirazione-bardica",targetIds:["chair"]});
      more.renewInstanceId=first.instance.instanceId;
      await until(()=>events.some(e=>e.lifecycleId===more.renewInstanceId));
      events.length=0;
      scene.metadata=previous;
    }
    if (featureId===UNSETTLING) scene.metadata={...previous,[ID+"/state"]:{...previous[ID+"/state"],current:0}};
    if (featureId===MAJESTY || featureId===UNBREAKABLE) {
      rested("charm");
      const turn={...previous[ID+"/state"],current:1};
      scene.metadata={...previous,[ID+"/state"]:turn};
      const {currentInitiativeTurnKey}=await import("../src/turnBoundaryCore.js");
      if (featureId===MAJESTY) more.majesty={id:"ogre",word:"fermo",outcome:"passed",active:"",turn:currentInitiativeTurnKey(turn),concentration:"[]"};
    }
    await activateClassFeature({ sourceId, featureId, targetIds, ...more });
    scene.metadata=previous;
    if (featureId===CONTAGIOUS) {
      await until(()=>events.length===3,featureId);
      assert.ok(events.some(e=>e.mode==="end" && e.lifecycleId===more.renewInstanceId));
      assert.ok(events.some(e=>clips(e).includes("f-spent-B")));
      const start=events.find(e=>e.mode==="start" && e.targetIds.includes("ogre"));
      events.splice(0,events.length,start);
    }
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
  const original=scene.metadata;
  scene.metadata={...original,[ID+"/state"]:{...original[ID+"/state"],current:0,round:2}};
  await activateClassFeature({ sourceId: "voice", featureId: UNSETTLING, targetIds: ["ogre"], value: 5 });
  scene.metadata=original;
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
  rested("charm");
  const previous=scene.metadata;
  scene.metadata={...previous,[ID+"/state"]:{...previous[ID+"/state"],current:1}};
  await activateClassFeature({ sourceId: "charm", featureId: UNBREAKABLE });
  scene.metadata=previous;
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
  scene.metadata[ID+"/state"].current = 2;
  selection = ["maker", "chair"];
  await activateClassFeature({ sourceId: "maker", featureId: ANIMATING });
  await until(() => events.length === 1);
  assert.deepEqual([events[0].targetIds, clips(events[0])], [["chair"], ["f-voice-B", "f-animate-B", "f-dance-B"]]);
  assert.deepEqual(meta("chair").conditions.instances.map((entry) => entry.condition), ["Creazione Animata"]);
  assert.deepEqual(meta("maker").conditions?.instances || [], []);
  const animation=instances("maker").find(i=>i.featureId===ANIMATING);
  assert.equal(meta("chair").hp,85);
  await deactivateClassFeature("maker",animation.instanceId);
  await until(()=>events.some(e=>e.mode==="end" && e.lifecycleId===animation.instanceId),"chair");
  assert.equal(meta("chair").hp,40);
  assert.ok(!meta("chair").conditions?.instances?.some(i=>i.effectId===ANIMATING));
  scene.metadata[ID+"/state"].current = 3;
  rested("maker");
});

test("Virtuosismo Difensivo from the console closes the guard on the Bard, not on the creature hit", async () => {
  events.length = 0;
  const attacks = createPcAttackRuntime({ postDamage: async () => [], refreshLabels: async () => {} });
  const { sceneIdentity } = await attacks.getPcAttackPresentation("blade", "sword");
  const strike = (outcome, more) => attacks.executePcAttack({ sourceId: "blade", actionId: "sword", targetId: "ogre", sceneIdentity, outcome, expectedDefenses: {}, ...more });
  await strike("miss", { componentAmounts: {}, activations: [] });
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(events.length, 0);
  await strike("hit", { monkMode:"attack", componentAmounts: { c1: 5 }, activations: [{ id: DEFENSIVE, amount: 4, type: "piercing" }] });
  await until(() => events.length === 1, "guard");
  assert.deepEqual([events[0].casterId, events[0].targetIds, clips(events[0])], ["blade", ["blade"], ["f-guard-B"]]);
});

test("the other college features on the approved timing, towards the right creature", () => {
  assert.deepEqual(plan(build(SLASHING)), [["f-slash-B", "target", 0, false]]);
  assert.deepEqual(plan(build(MOBILE)), [["f-thrust-B", "target", 0, false]]);
  assert.deepEqual(plan(build(PSYCHIC)), [["f-psyblade-B", "target", 0, false]]);
  assert.deepEqual(plan(build(CUTTING)), [["f-voice-B", "caster", 0, false], ["f-cutting-B", "target", 12, false]]);
  assert.deepEqual(plan(build(MANTLE, [at("a", 300), at("b", 450)])), [["f-mantle-B", "caster", 0, false], ["f-bestow-B", "target", 14, false], ["f-bestow-B", "target", 14, false]]);
  assert.deepEqual(plan(build(DREAD)), [["f-dread-B", "target", 0, false], ["f-dreaded-B", "target", 42, true]]);
  assert.deepEqual(plan(build(SECRETS)), [["f-secret-B", "target", 0, false], ["f-secrets-B", "target", 36, true]]);
  assert.deepEqual(plan(build(CREATING)), [["f-voice-B", "caster", 0, false], ["f-create-B", "target", 12, false]]);
  assert.deepEqual(plan(build(CREATING, [])), [["f-voice-B", "caster", 0, false]], "no object on the map: the voice alone");
  // The blades and the blows leave the Bard: to the left they are mirrored.
  for (const feature of [SLASHING, MOBILE, PSYCHIC]) {
    const right = build(feature).layers[0], left = build(feature, [at("ogre", -525)]).layers[0];
    assert.notDeepEqual([right.rotation, right.mirror, right.flip, right.scaleX, right.scaleY], [left.rotation, left.mirror, left.flip, left.scaleX, left.scaleY], feature);
  }
});

test("Parole di Terrore and Conoscenze dell'Ombra: the GM and the Bard's player alone, at once and after a reload", async () => {
  const { visiblePartyLayers } = await import("../src/partyView.js");
  const { default: OBR } = await import("@owlbear-rodeo/sdk");
  const before = [OBR.player.getRole, OBR.player.getId];
  edit("whisper", (value) => { value.assignedPlayer = { id: "lina", name: "Lina" }; });
  edit("ogre", (value) => { value.assignedPlayer = { id: "marco", name: "Marco" }; });
  const seenBy = async (role, id, layers, feature) => {
    OBR.player.getRole = async () => role;
    OBR.player.getId = async () => id;
    return (await visiblePartyLayers({ spellId: feature, mode: "start", casterId: "whisper", targetIds: ["ogre"] }, layers)).length;
  };
  try {
    for (const feature of [DREAD, SECRETS]) {
      const { layers } = buildMatchedVisualEvent({ spellId: feature, casterId: "whisper", caster: at("whisper", 975), targets: [at("ogre", 675)],
        targetIds: ["ogre"], eventId: "p", lifecycleId: "p", sceneDpi: 150, mode: "start" });
      const loops = rehydrationLayers(layers);
      assert.equal(loops.length, 1);
      for (const shown of [layers, loops]) {
        assert.equal(await seenBy("GM", "gm", shown, feature), shown.length);
        assert.equal(await seenBy("PLAYER", "lina", shown, feature), shown.length, "the Bard's player");
        assert.equal(await seenBy("PLAYER", "marco", shown, feature), 0, "the victim's player");
        assert.equal(await seenBy("PLAYER", "table", shown, feature), 0, "the table's screen");
      }
    }
  } finally {
    [OBR.player.getRole, OBR.player.getId] = before;
    for (const id of ["whisper", "ogre"]) edit(id, (value) => { delete value.assignedPlayer; });
  }
});

test("from the card: the two secrets hold and end; the creation lands on the object selected within 3 m, if any", async () => {
  scene.metadata = { ...scene.metadata, [ID+"/state"]: { ...scene.metadata[ID+"/state"], current: 4 } };
  for (const [featureId, loop] of [[DREAD, "f-dreaded-B"], [SECRETS, "f-secrets-B"]]) {
    events.length = 0;
    await activateClassFeature({ sourceId: "whisper", featureId, targetIds: [featureId === DREAD ? "ogre" : "chair"] });
    await until(() => events.length === 1, featureId);
    assert.equal(clips(events[0]).at(-1), loop);
    const { instanceId } = instances("whisper").find((entry) => entry.featureId === featureId);
    await deactivateClassFeature("whisper", instanceId);
    await until(() => events.length === 2, featureId);
    assert.deepEqual([events[1].mode, events[1].lifecycleId], ["end", instanceId]);
  }
  scene.metadata = { ...scene.metadata, [ID+"/state"]: { ...scene.metadata[ID+"/state"], current: 2 } };
  let previous;
  const pool = `${CREATING}-usi`;
  for (const [picked, targets, shown] of [[["maker", "blade"], ["blade"], ["f-voice-B", "f-create-B"]], [["maker"], [], ["f-voice-B"]], [["far"], [], ["f-voice-B"]]]) {
    events.length = 0;
    selection = picked;
    const { instance } = await activateClassFeature({ sourceId: "maker", featureId: CREATING });
    await until(() => events.length === (previous ? 2 : 1), picked.join());
    if (previous) assert.deepEqual(events.filter(e => e.mode === "end").map(e => e.lifecycleId), [previous]);
    const start = events.find(e => e.mode === "start");
    assert.deepEqual([start.lifecycleId, start.targetIds, clips(start)], [instance.instanceId, targets, shown], picked.join());
    previous = instance.instanceId;
    assert.equal(meta("maker").classFeatureState.resources[pool].current, 0, "the use is spent either way");
    rested("maker");
  }
  scene.metadata[ID+"/state"].current = 3;
});

test("Cutting Words: on the creature that rolled, once a Bard, from the damage's own command or spent by hand", async () => {
  const { cuttingWordsVisuals } = await import("../src/partyResults.js");
  const record = { id: "voice", reactionId: "cutting-words", reactorId: "sage" };
  assert.deepEqual(cuttingWordsVisuals([record, { ...record, id: "charm" }, { id: "voice", reactionId: "parry", reactorId: "blade" }], "ogre", "cmd"),
    [{ featureId: CUTTING, casterId: "sage", targetIds: ["ogre"], eventId: "cmd:cutting-words:sage" }]);
  assert.deepEqual([cuttingWordsVisuals(undefined, "ogre", "cmd"), cuttingWordsVisuals([record], "", "cmd")], [[], []]);
  // An attack from the console, its damage cut by the Bard.
  events.length = 0;
  const attacks = createPcAttackRuntime({ postDamage: async () => [], refreshLabels: async () => {} });
  const { sceneIdentity } = await attacks.getPcAttackPresentation("blade", "sword");
  await attacks.executePcAttack({ sourceId: "blade", actionId: "sword", targetId: "voice", sceneIdentity, outcome: "hit", expectedDefenses: {},
    componentAmounts: { c1: 9 }, activations: [],
    damageReactions: [{ reactionId: "cutting-words", reactorId: "sage", reactorName: "Saggia", featureId: CUTTING, targetId: "voice", amount: 5 }] });
  await until(() => events.length === 1, "cut");
  assert.deepEqual([events[0].casterId, events[0].targetIds, clips(events[0])], ["sage", ["blade"], ["f-voice-B", "f-cutting-B"]]);
  assert.equal(meta("voice").hp, 36);
  // By hand, for an attack roll: the one other creature selected; none or several, no clip.
  const { adjustClassFeatureResource } = await import("../src/classFeatureRuntime.js");
  for (const [picked, count] of [[["sage", "ogre"], 1], [[], 0], [["ogre", "chair"], 0]]) {
    events.length = 0;
    selection = picked;
    rested("sage");
    await adjustClassFeatureResource("sage", POOL, { delta: -1 }, { featureId: CUTTING });
    await new Promise((resolve) => setTimeout(resolve, 60));
    assert.equal(events.length, count, picked.join());
    if (count) assert.deepEqual([events[0].targetIds, clips(events[0])], [["ogre"], ["f-voice-B", "f-cutting-B"]]);
  }
});

test("from the console: the psychic blade and the push on the target, the second arc on the second creature, the mantle on who moves", async () => {
  const impacts = [];
  const attacks = createPcAttackRuntime({ postDamage: async () => [], refreshLabels: async () => {},
    emitFeature: async (event) => { impacts.push(event); } });
  const used = async (sourceId, activation, more = {}) => {
    impacts.length = 0;
    rested(sourceId);
    const { sceneIdentity } = await attacks.getPcAttackPresentation(sourceId, "sword");
    await attacks.executePcAttack({ sourceId, actionId: "sword", targetId: "ogre", sceneIdentity, outcome: "hit", expectedDefenses: {},
      monkMode:sourceId==="blade"?"attack":"", componentAmounts: { c1: 1 }, activations: [activation], ...more });
    await until(() => impacts.length === 1, activation.id);
    return [impacts[0].featureId, impacts[0].casterId, impacts[0].targetIds, impacts[0].impactIds];
  };
  scene.metadata = { ...scene.metadata, [ID+"/state"]: { ...scene.metadata[ID+"/state"], current: 4 } };
  assert.deepEqual(await used("whisper", { id: PSYCHIC, amount: 18, type: "psychic" }), [PSYCHIC, "whisper", ["ogre"], ["ogre"]]);
  scene.metadata = { ...scene.metadata, [ID+"/state"]: { ...scene.metadata[ID+"/state"], current: 3 } };
  assert.deepEqual(await used("blade", { id: MOBILE, amount: 3, type: "piercing" }), [MOBILE, "blade", ["ogre"], ["ogre"]]);
  assert.deepEqual(await used("blade", { id: SLASHING, amount: 3, type: "piercing", secondaryTargetId: "chair" }, { expectedSecondaryDefenses: {} }),
    [SLASHING, "blade", ["chair"], ["chair"]]);
  impacts.length = 0;
  scene.metadata = { ...scene.metadata, [`${ID}/state`]: { ...scene.metadata[`${ID}/state`], current: 1 } };
  rested("charm");
  const { sceneIdentity } = await attacks.getPcAttackPresentation("charm", "sword");
  await attacks.executePcNoOpportunity({ sourceId: "charm", via: MANTLE, targetIds: ["voice", "blade"], sceneIdentity });
  await until(() => impacts.length === 1, "mantle");
  assert.deepEqual([impacts[0].featureId, impacts[0].casterId, impacts[0].targetIds], [MANTLE, "charm", ["voice", "blade"]]);
});

test("the sheet and the console say when the clips need a token selected", async () => {
  const { pcAttackFeatureForm } = await import("../src/pcAttackFeatureFormCore.js");
  const { CLASS_FEATURE_BY_ID } = await import("../src/classFeatureCatalog.js");
  assert.match(pcAttackFeatureForm(CLASS_FEATURE_BY_ID.get(CUTTING)).note, /Reazione .*seleziona sulla mappa la creatura bersaglio/);
  assert.match(pcAttackFeatureForm(CLASS_FEATURE_BY_ID.get(CREATING)).note, /pedina dell'oggetto creato, entro 3 m/);
  assert.equal(pcAttackFeatureForm(CLASS_FEATURE_BY_ID.get(MAJESTY)).note, undefined);
});
