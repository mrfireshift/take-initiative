// The Sorcerer's approved clips (INT-24): who plays what, on the approved timing, and how each one ends.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test, { mock } from "node:test";
import { produce } from "immer";
import { createVersionedIndexedDB, versionedKeyRange } from "../test-support/fakeVersionedIndexedDb.js";
import { buildRectangleArea } from "../src/aoeGeometryCore.js";
import { ID } from "../src/constants.js";

const META_KEY = `${ID}/meta`;
const CHANNEL = `${ID}/embers-matched-visual`;
const clone = (value) => (value === undefined ? undefined : structuredClone(value));

globalThis.indexedDB = createVersionedIndexedDB();
globalThis.IDBKeyRange = versionedKeyRange;
globalThis.location = { pathname: "/background.html" };

const token = (tokenId, x, meta = {}) => ({
  id: tokenId, name: tokenId, type: "IMAGE", layer: "CHARACTER", visible: true, position: { x, y: 0 },
  metadata: { [META_KEY]: { hp: 40, hpMax: 40, conditions: { version: 2, instances: [] }, ...meta } },
});
const S = (feature) => `stregone-${feature}`;
const SURGE = S("magia-selvaggia-impulso-di-magia-selvaggia");
const AFFINITY = S("discendenza-draconica-affinita-elementale");
const DRAGON = S("discendenza-draconica-ali-di-drago");
const WALK = S("magia-delle-ombre-camminare-nelle-ombre");
const GRAVE = S("magia-delle-ombre-forza-della-tomba");
const HOUND = S("magia-delle-ombre-segugio-dei-presagi-nefasti");
const UMBRAL = S("magia-delle-ombre-forma-d-ombra");
const GALE = S("stregoneria-della-tempesta-magia-tempestosa");
const HEART = S("stregoneria-della-tempesta-cuore-della-tempesta");
const FURY = S("stregoneria-della-tempesta-furia-della-tempesta");
const BASTION = S("anima-meccanica-bastione-della-legge");
const CAVALCADE = S("anima-meccanica-cavalleria-meccanica");
const FAVORED = S("anima-divina-prescelto-dagli-dei");
const RECOVERY = S("anima-divina-recupero-ultraterreno");
const WINGS = S("anima-divina-ali-ultraterrene");
const IMPLOSION = S("mente-aberrante-implosione-distorcente");
const GOOD = S("anima-divina-magia-divina-bene"), CHAOS = S("anima-divina-magia-divina-caos"), NEUTRAL = S("anima-divina-magia-divina-neutralita"), LAW = S("anima-divina-magia-divina-legge");
const sorcerer = (tokenId, x, subclassId, enabledClassFeatureIds) => token(tokenId, x, {
  attitude: "pc",
  initiativeCard: { classFeaturesConfigured: true, enabledClassFeatureIds, abilityModifiers: { cha: 5 }, level: 20, ac: 15, spellbook: {},
    characterBuild: [{ classId: "stregone", level: 20, subclassId }], quickActions: [] },
  classFeatureState: { version: 1, resources: {}, instances: [] },
});
// One square is 150 px. The ogre is two squares from the sorcerers, the ally one, the goblin five.
const scene = { metadata: { [`${ID}/state`]: { order: ["divine", "ogre"], current: 0, round: 1 } }, items: [
  sorcerer("divine", 0, "stregone-anima-divina", [WINGS, FAVORED, RECOVERY, CHAOS]),
  sorcerer("drake", 0, "stregone-discendenza-draconica", [AFFINITY, DRAGON]),
  sorcerer("shadow", 0, "stregone-magia-delle-ombre", [WALK, GRAVE, HOUND, UMBRAL]),
  sorcerer("storm", 0, "stregone-stregoneria-della-tempesta", [GALE, HEART, FURY]),
  sorcerer("clock", 0, "stregone-anima-meccanica", [BASTION, CAVALCADE]),
  token("ally", 150, { attitude: "ally" }), token("ogre", 300, { attitude: "enemy" }), token("goblin", 750, { attitude: "enemy" }),
] };
let selection = [];
const channels = new Map();
const events = [];
const itemsFor = (ids) => scene.items.filter((item) => (typeof ids === "function" ? ids(item) : !Array.isArray(ids) || ids.includes(item.id))).map(clone);

mock.module("@owlbear-rodeo/sdk", { exports: {
  default: {
    onReady() {},
    player: { getRole: async () => "GM", getId: async () => "gm", getSelection: async () => selection },
    room: { id: "sorcerer-room", getMetadata: async () => ({}), setMetadata: async () => {} },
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
const { activeMatchedVisualLifecycles, FEATURE_KEPT_META_KEY, FEATURE_PLACE_META_KEY } = await import("../src/embersVisualRehydrationCore.js");
const { featureDirections } = await import("../src/spellDirection.js");
const { featureLook, featureVisualElements, keptFeatureVisual, placedFeatureVisuals, repeatedFeatureVisual } = await import("../src/featureScores.js");
const { cubePreview } = await import("../src/partyLayers.js");
const effects = await import("../src/effectsMutations.js");
const historyOwner = await import("../src/historyOwner.js");
const runtime = await import("../src/classFeatureRuntime.js");
const { activateClassFeature, deactivateClassFeature, showClassFeatureVisual, placeClassFeatureVisual, placeTargetIds, keepClassFeatureVisual } = runtime;
test.after(() => { effects.unmountEffectsMutationCoordinatorService(); historyOwner.unmountHistoryOwner(); });

const at = (tokenId, x, y = 75) => ({ id: tokenId, center: { x, y }, diameter: 150 });
const squares = (n) => at(`s${n}`, 75 + 150 * n);
const build = (feature, targets = [squares(2)], facts = {}, mode = "start", preview = null, caster = at("sorcerer", 75)) => buildMatchedVisualEvent({
  spellId: feature, casterId: "sorcerer", caster, targets, targetIds: targets.map((t) => t.id),
  eventId: "use", lifecycleId: "use", sceneDpi: 150, gridScale: { multiplier: 1.5, unit: "m" }, facts, mode, preview,
});
const self = [at("sorcerer", 75)];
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

const cast = (event) => event.layers.map((layer) => [name(layer), layer.targetId || layer.attachedTo, frame(layer), layer.persistent]);
const side = (layer) => [layer.effect.variants[0].width, layer.effect.variants[0].height, layer.effect.dpi];

const OWN = (clip) => !["p-recover-H", "f-storm-lightning-A", "f-storm-thunder-A"].includes(clip);
const size = (event) => event.layers.map((layer) => [name(layer), Math.round(layer.effect.variants[0].width / layer.effect.variants[0].distance * layer.radius * 2 / 150 * 100) / 100]);
const lasting = (items, featureId) => activeMatchedVisualLifecycles(items, { isFeatureVisual: (id) => id === featureId });

test("every Sorcerer feature with approved clips has them in the catalog and on disk", async () => {
  const { CLASS_FEATURE_BY_ID } = await import("../src/classFeatureCatalog.js");
  const scores = featureDirections.filter((score) => score.id.startsWith("stregone-"));
  assert.equal(scores.length, 17);
  const used = new Set();
  for (const { id: featureId, on, phases } of scores) {
    assert.ok(CLASS_FEATURE_BY_ID.has(on || featureId), featureId);
    for (const { clip } of phases) { used.add(clip); assert.ok(existsSync(new URL(`../public/vfx/${clip}.webm`, import.meta.url)), clip); }
  }
  assert.equal([...used].filter(OWN).length, 42, "the rest are the app's: the crosses and the Tempest Domain's blows");
  assert.equal(scores.some((score) => /conversazione|telepatic/.test(score.id)), false, "Telepathic Speech is a secret bond: nothing on purpose");
});

test("on the sorcerer alone: the surge, the grave, the favour, the recovery with its crosses", () => {
  assert.deepEqual(cast(build(SURGE)), [["f-wild-magic-A", "caster", 0, false]]);
  assert.deepEqual(cast(build(GRAVE)), [["f-grave-strength-A", "caster", 0, false]]);
  assert.deepEqual(cast(build(FAVORED)), [["f-favored-A", "caster", 0, false]]);
  assert.deepEqual(cast(build(RECOVERY)), [["f-unearthly-A", "caster", 0, false], ["p-recover-H", "caster", 10, false]]);
});

test("the scales of each damage type, under one design; the dragon's wings stay under the token", () => {
  for (const element of ["fire", "cold", "lightning", "acid", "poison"]) {
    assert.deepEqual(cast(build(AFFINITY, self, { element })), [[`f-scales-${element}-A`, "caster", 0, false], [`f-scales-${element}-held-A`, "caster", 42, true]]);
  }
  const wings = build(DRAGON, self);
  assert.deepEqual(cast(wings), [["f-dragon-wings-A", "caster", 0, false], ["f-dragon-winged-A", "caster", 44, true]]);
  const fold = build(DRAGON, self, {}, "end");
  assert.deepEqual(cast(fold), [["f-dragon-wings-fold-A", "caster", 0, false]]);
  assert.ok([...wings.layers, ...fold.layers].every((layer) => layer.layer === "DRAWING"));
});

test("Otherworldly Wings: one score, three looks on the same offsets, chosen by the affinity on the sheet", () => {
  assert.deepEqual([[GOOD], [LAW], [CHAOS], [NEUTRAL], [], [GOOD, LAW], [GOOD, CHAOS]].map((ids) => featureLook(WINGS, ids)),
    ["eagle", "eagle", "bat", "dragonfly", "eagle", "eagle", "eagle"]);
  assert.equal(featureLook(DRAGON, [CHAOS]), "", "the others have no look");
  const looks = ["eagle", "bat", "dragonfly"].map((element) => build(WINGS, self, { element }).layers);
  for (const [i, look] of ["eagle", "bat", "dragonfly"].entries()) {
    assert.deepEqual(looks[i].map(name), [`f-wings-${look}-A`, `f-winged-${look}-A`]);
    assert.deepEqual(looks[i].map((layer) => [frame(layer), layer.persistent, layer.layer, layer.radius, layer.fadeOutMs]), looks[0].map((layer) => [frame(layer), layer.persistent, layer.layer, layer.radius, layer.fadeOutMs]));
    assert.deepEqual(looks[i].map(side), [[480, 480, 160], [480, 480, 160]]);
  }
  assert.deepEqual([looks[0].map(frame), looks[0][0].layer, Math.round(looks[0][1].fadeOutMs)], [[0, 40], "ATTACHMENT", 400]);
});

test("Shadow Magic: the walk leaps under its clips, the omen stays on the prey, the hound's pool is one square", () => {
  const leap = { start: { x: 975, y: 75 }, origin: { x: 75, y: 75 }, destination: { x: 975, y: 75 }, type: "circle" };
  assert.deepEqual(cast(build(WALK, [], {}, "start", leap)), [["f-shadow-walk-leaves-A", "", 0, false], ["f-shadow-walk-lands-A", "", 34, false]]);
  assert.deepEqual(cast(build(UMBRAL, self)), [["f-umbral-A", "caster", 0, false], ["f-umbral-held-A", "caster", 38, true]]);
  assert.deepEqual(cast(build(UMBRAL, self, {}, "end")), [["f-umbral-ends-A", "caster", 0, false]]);
  assert.deepEqual(cast(build(HOUND)), [["f-hound-omen-A", "s2", 0, false], ["f-hound-omen-held-A", "s2", 34, true]]);
  const [pool] = placedFeatureVisuals(HOUND);
  assert.equal(pool.place, "mark");
  const large = { ...at("sorcerer", 150, 150), diameter: 300 };
  assert.deepEqual(size(build(pool.id, [], {}, "start", { ...leap, origin: undefined }, large)), [["f-hound-rises-A", 3]], "three squares for a hound of one, whoever calls it");
});

test("Storm Sorcery: the flight carries the token, the burst is three metres wide, the blows turn to each creature", () => {
  const step = { start: { x: 375, y: 75 }, origin: { x: 75, y: 75 }, destination: { x: 375, y: 75 }, type: "circle" };
  const flight = build(GALE, [], {}, "start", step);
  assert.deepEqual(cast(flight), [["f-gale-leaves-A", "", 0, false], ["f-gale-lands-A", "", 16, false]]);
  assert.deepEqual([flight.layers[0].slide.by, Math.round(flight.layers[0].slide.from * .03), Math.round(flight.layers[0].slide.to * .03)], [{ x: 300, y: 0 }, 10, 20]);
  for (const element of ["lightning", "thunder"]) {
    const heart = build(HEART, [squares(1), squares(-2)], { element });
    assert.deepEqual(cast(heart), [[`f-storm-heart-${element}-A`, "caster", 0, false], [`f-storm-${element}-A`, "s1", 6, false], [`f-storm-${element}-A`, "s-2", 6, false]]);
    assert.equal(heart.layers[2].mirror, true);
  }
  assert.deepEqual(size(build(HEART, []))[0], ["f-storm-heart-lightning-A", 5.5]);
  assert.deepEqual(size(build(HEART, [], {}, "start", null, { ...at("sorcerer", 150, 150), diameter: 300 }))[0], ["f-storm-heart-lightning-A", 5.5], "as wide for a Large sorcerer");
  assert.deepEqual(featureVisualElements(HEART), ["lightning", "thunder"]);
  assert.deepEqual(cast(build(FURY)), [["f-storm-lightning-A", "s2", 0, false]]);
});

test("Clockwork Soul: the ward on whoever is protected, bent towards the striker; the cavalcade goes the way of its cube", () => {
  assert.deepEqual(cast(build(BASTION, [squares(1)])), [["f-law-A", "s1", 0, false], ["f-law-held-A", "s1", 38, true]]);
  const hit = build(BASTION, [squares(1), squares(-2)], { cue: "hit", fallen: "s1" });
  assert.deepEqual([cast(hit), hit.layers[0].mirror], [[["f-law-absorbs-A", "s1", 0, false]], true]);
  assert.deepEqual(cast(build(BASTION, [squares(1)], { cue: "hit", fallen: "s1" })), [["f-law-absorbs-A", "s1", 0, false]], "nobody selected: it bends its own way");
  assert.deepEqual(cast(build(BASTION, [squares(1)], {}, "end")), [["f-law-ends-A", "s1", 0, false]]);
  // The area tool's cube from the square beside: six squares, its face half a square back, half a square aside.
  for (const [end, center, turn] of [[{ x: 1125, y: 75 }, { x: 600, y: 150 }, [0, false]], [{ x: -675, y: 75 }, { x: -150, y: 0 }, [0, true]], [{ x: 225, y: 975 }, { x: 150, y: 450 }, [90, false]]]) {
    const preview = cubePreview({ start: { x: 225, y: 75 }, end, dpi: 150 });
    assert.deepEqual([Math.round(preview.destination.x), Math.round(preview.destination.y)], [center.x, center.y]);
    const event = build(CAVALCADE, [squares(2), squares(3)], {}, "start", preview);
    assert.deepEqual(cast(event), [["f-cavalcade-A", "", 0, false], ["p-recover-H", "s2", 30, false], ["p-recover-H", "s3", 34, false]]);
    assert.deepEqual(turned(event.layers[0]).slice(1), turn);
    assert.deepEqual([event.layers[0].center.x, event.layers[0].center.y].map(Math.round), [center.x, center.y]);
  }
  assert.equal(cubePreview({ start: { x: 0, y: 0 }, end: { x: 0, y: 0 }, dpi: 150 }), null);
  // The middle of the area the tool colours, whichever way it is dragged.
  for (let turn = 0; turn < 16; turn += 1) {
    const start = { x: 225, y: 75 }, angle = turn * Math.PI / 8, end = { x: 225 + Math.cos(angle) * 900, y: 75 + Math.sin(angle) * 900 };
    const { points } = buildRectangleArea(start, end, 150, start, 6), { destination } = cubePreview({ start, end, dpi: 150, widthSquares: 6 });
    for (const axis of ["x", "y"]) assert.ok(Math.abs(points.reduce((sum, corner) => sum + corner[axis], 0) / 4 - destination[axis]) < 1e-6, `${turn} ${axis}`);
  }
});

test("Warping Implosion is nine metres for a sorcerer of any size, and the token is back before it has collapsed", () => {
  const preview = { start: { x: 1575, y: 75 }, origin: { x: 75, y: 75 }, destination: { x: 1575, y: 75 }, type: "circle" };
  assert.deepEqual(cast(build(IMPLOSION, [], {}, "start", preview)), [["f-implosion-A", "", 0, false], ["f-implosion-lands-A", "", 8, false]]);
  assert.deepEqual(size(build(IMPLOSION, [], {}, "start", preview))[0], ["f-implosion-A", 13.5]);
  assert.deepEqual(size(build(IMPLOSION, [], {}, "start", preview, { ...at("sorcerer", 75), diameter: 300 })), [["f-implosion-A", 13.5], ["f-implosion-lands-A", 6]]);
});

test("in the game: the wings keep the look the sheet gives, the affinity its type, and each use its clips", async () => {
  assert.equal(await historyOwner.mountHistoryOwner(), true);
  assert.equal(await effects.mountEffectsMutationCoordinatorService(), true);
  fresh("divine");
  await activateClassFeature({ sourceId: "divine", featureId: WINGS });
  await until(() => events.length === 1, "the wings");
  assert.deepEqual(clips(events[0]), ["f-wings-bat-A", "f-winged-bat-A"], "Chaos");
  assert.equal(instances("divine")[0].choiceId, "bat");
  const [again] = lasting(scene.items, WINGS);
  assert.deepEqual([again.featureId, again.facts?.element], [WINGS, "bat"], "drawn again the same after a reload");
  // Another player reads the look from the condition: the state of the class is not theirs.
  const others = scene.items.map((entry) => { const copy = clone(entry); if (entry.id === "divine") delete copy.metadata[META_KEY].classFeatureState; return copy; });
  assert.deepEqual(lasting(others, WINGS).map((row) => row.facts?.element), ["bat"]);
  await deactivateClassFeature("divine", instances("divine")[0].instanceId);
  await until(() => events.length === 2, "their end");
  assert.deepEqual([events[1].mode, clips(events[1])], ["end", []], "they dissolve with their loop");
  fresh("divine");
  await activateClassFeature({ sourceId: "divine", featureId: FAVORED });
  await until(() => events.length === 1, "the favour");
  assert.deepEqual(clips(events[0]), ["f-favored-A"]);
  fresh("drake");
  await activateClassFeature({ sourceId: "drake", featureId: AFFINITY, choiceId: "acid" });
  await until(() => events.length === 1, "the affinity");
  assert.deepEqual(clips(events[0]), ["f-scales-acid-A", "f-scales-acid-held-A"]);
  fresh("shadow");
  turnOf(["shadow","ogre"]);
  const makeImage=(image,grid)=>{
    const item={type:"IMAGE",image,grid};
    const builder={build:()=>item};
    for (const key of ["name","id","plainText","position","layer","visible","metadata"])
      builder[key]=value=>{item[key]=value;return builder};
    return builder;
  };
  await activateClassFeature({ sourceId: "shadow", featureId: HOUND, targetIds: ["ogre"],position:{x:450,y:0},makeImage });
  assert.ok(scene.items.some(i=>i.metadata[META_KEY]?.shadowHound?.targetId==="ogre"));
  await until(() => events.length === 2, "the omen and the hound");
  assert.ok(events.some(e=>clips(e).includes("f-hound-rises-A")));
  const omen=events.find(e=>clips(e).includes("f-hound-omen-A"));
  assert.deepEqual(cast(omen).map((row) => row.slice(0, 2)), [["f-hound-omen-A", "ogre"], ["f-hound-omen-held-A", "ogre"]]);
});

test("the ward is raised, struck and ended from the card, and is still there after a reload", async () => {
  fresh("clock", ["ally"]);
  const kept = () => item("clock").metadata[FEATURE_KEPT_META_KEY];
  assert.equal(keptFeatureVisual(BASTION).kept.raise, "Alza il bastione");
  await assert.rejects(keepClassFeatureVisual({ sourceId: "clock", featureId: BASTION, moment: "hit" }), /non è attivo/);
  await keepClassFeatureVisual({ sourceId: "clock", featureId: BASTION });
  assert.deepEqual([kept().targetId, events.map(clips)], ["ally", [["f-law-A", "f-law-held-A"]]]);
  assert.deepEqual(lasting(scene.items, BASTION).map((row) => [row.lifecycleId, row.casterId, row.targetIds]), [[kept().instanceId, "clock", ["ally"]]]);
  const first = kept().instanceId;
  events.length = 0; selection = ["clock", "goblin"];
  await assert.rejects(keepClassFeatureVisual({ sourceId: "clock", featureId: BASTION }), /entro 9 m/, "two selected");
  await keepClassFeatureVisual({ sourceId: "clock", featureId: BASTION, moment: "hit" });
  assert.deepEqual([events[0].targetIds, clips(events[0]), events[0].lifecycleId === first], [["ally", "goblin"], ["f-law-absorbs-A"], false]);
  assert.equal(kept().instanceId, first, "a blow does not end it");
  // Raised again, on the sorcerer: the first one goes.
  events.length = 0; selection = [];
  await keepClassFeatureVisual({ sourceId: "clock", featureId: BASTION });
  assert.deepEqual([kept().targetId, events.map((event) => [event.mode, event.lifecycleId === first, clips(event)])], ["clock", [["end", true, ["f-law-ends-A"]], ["start", false, ["f-law-A", "f-law-held-A"]]]]);
  events.length = 0;
  await keepClassFeatureVisual({ sourceId: "clock", featureId: BASTION, moment: "end" });
  assert.deepEqual([kept(), events.map(clips)], [undefined, [["f-law-ends-A"]]]);
  assert.equal(meta("clock").classFeatureState.instances.length, 0, "nothing in the game");
});

test("a point and a cube only show their clips; the heart by hand asks its damage; the fury answers the striker", async () => {
  fresh("shadow");
  await placeClassFeatureVisual({ sourceId: "shadow", featureId: placedFeatureVisuals(HOUND)[0].id, position: { x: 900, y: 300 } });
  assert.deepEqual([clips(events[0]), events[0].layers[0].center, item("shadow").metadata[FEATURE_PLACE_META_KEY], item("shadow").position], [["f-hound-rises-A"], { x: 900, y: 300 }, undefined, { x: 0, y: 0 }]);
  fresh("clock", ["ally"]);
  assert.deepEqual(await placeTargetIds("clock", CAVALCADE), ["ally"]);
  await placeClassFeatureVisual({ sourceId: "clock", featureId: CAVALCADE, targetIds: ["ally"], area: { type: "rectangle", start: { x: 225, y: 75 }, end: { x: 975, y: 75 }, dpi: 150, widthSquares: 6 } });
  assert.deepEqual([cast(events[0]).map((row) => row.slice(0, 2)), item("clock").position], [[["f-cavalcade-A", ""], ["p-recover-H", "ally"]], { x: 0, y: 0 }]);
  await assert.rejects(placeClassFeatureVisual({ sourceId: "clock", featureId: CAVALCADE, area: null }), /cubo/);
  fresh("storm", ["ally", "ogre", "goblin"]);
  await showClassFeatureVisual({ sourceId: "storm", featureId: HEART, element: "thunder" });
  assert.deepEqual(cast(events[0]).map((row) => row.slice(0, 2)), [["f-storm-heart-thunder-A", "caster"], ["f-storm-thunder-A", "ally"], ["f-storm-thunder-A", "ogre"]], "within three metres");
  assert.deepEqual(["Vola", "Scegli il cubo", undefined], [GALE, CAVALCADE, WALK].map((featureId) => repeatedFeatureVisual(featureId)?.placeLabel));
});

test("the console applies the chosen Heart of the Storm damage to the selected targets", async () => {
  const { pcAttackFeatureForm, pcAttackFeatureRequest } = await import("../src/pcAttackFeatureFormCore.js");
  const { CLASS_FEATURE_BY_ID } = await import("../src/classFeatureCatalog.js");
  const feature = CLASS_FEATURE_BY_ID.get(HEART);
  const form = pcAttackFeatureForm(feature, {});
  assert.deepEqual([form.kind, form.fields.map((field) => [field.id, field.options.map((option) => option.value)])], ["choice", [["element", ["lightning", "thunder"]]]]);
  assert.deepEqual(pcAttackFeatureRequest(feature, form, { element: "thunder" }, { sourceId: "storm", targetIds:["ogre"] }).params, { sourceId: "storm", targetIds:["ogre"], element: "thunder" });
});
