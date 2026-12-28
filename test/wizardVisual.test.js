// The Wizard gallery (mago/005). Test the committed events and isolated visual controls.
// The Wizard's approved clips (INT-25): who plays what, on the approved timing, and how each one ends.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test, { mock } from "node:test";
import { produce } from "immer";
import { createVersionedIndexedDB, versionedKeyRange } from "../test-support/fakeVersionedIndexedDb.js";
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
import { wizard as W } from "../src/wizardScores.js";
import { flightPath, flightPose } from "../src/flight.js";
import { damageReactionVisuals } from "../src/partyResults.js";
const mage = (tokenId, x, subclassId, enabledClassFeatureIds) => ({ ...token(tokenId, x, {
  attitude: "pc",
  initiativeCard: { classFeaturesConfigured: true, enabledClassFeatureIds: enabledClassFeatureIds, abilityModifiers: { int: 5 }, level: 20, ac: 15, spellbook: {},
    characterBuild: [{ classId: "mago", level: 20, subclassId }], quickActions: [] },
  classFeatureState: { version: 1, resources: {}, instances: [] },
}), position: { x: x + 75, y: 75 }, scale: { x: 1, y: 1 }, image: { url: "https://assets.test/mage.png", mime: "image/png", width: 300, height: 300 }, grid: { dpi: 300, offset: { x: 150, y: 150 } } });
const scene = { metadata: { [`${ID}/state`]: { order: ["mage", "ogre"], current: 0, round: 1 } }, items: [
  mage("mage", 0, "mago-canto-della-lama", [W.blade, W.song]),
  mage("scribe", 0, "mago-ordine-degli-scribi", [W.mind, W.text]),
  mage("illusion", 0, "mago-scuola-di-illusione", [W.double]),
  mage("war", 0, "mago-magia-della-guerra", [W.deflect, W.surge, W.shroud]),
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
    room: { id: "mage-room", getMetadata: async () => ({}), setMetadata: async () => {} },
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
      grid: { snapPosition: async ({ x, y }, _, corners) => { const to = (n) => (corners ? Math.round(n / 150) * 150 : Math.floor(n / 150) * 150 + 75); return { x: to(x), y: to(y) }; },
        getDpi: async () => 150, getScale: async () => ({ parsed: { multiplier: 1.5, unit: "m" } }) },
    },
    broadcast: {
      onMessage(channel, listener) {
        const set = channels.get(channel) || new Set();
        channels.set(channel, set.add(listener));
        return () => set.delete(listener);
      },
      async sendMessage(channel, data, options) {
        if (channel === CHANNEL) events.push({ ...clone(data), destination: options?.destination });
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
const { activeMatchedVisualLifecycles, FEATURE_STAYS_META_KEY } = await import("../src/embersVisualRehydrationCore.js");
const { featureDirections } = await import("../src/spellDirection.js");
const runtime = await import("../src/classFeatureRuntime.js");
const { showClassFeatureVisual, placeClassFeatureVisual } = runtime;
const at = (tokenId, x, y = 75) => ({ id: tokenId, center: { x, y }, diameter: 150 });
const squares = (n) => at(`s${n}`, 75 + 150 * n);
const build = (feature, targets = [squares(2)], facts = {}, mode = "start", preview = null, caster = at("mage", 75)) => buildMatchedVisualEvent({
  spellId: feature, casterId: "mage", caster, targets, targetIds: targets.map((t) => t.id),
  eventId: "use", lifecycleId: "use", sceneDpi: 150, gridScale: { multiplier: 1.5, unit: "m" }, facts, mode, preview,
});
const self = [at("mage", 75)];
const name = (layer) => layer.effect.asset.slice(5, -5);
const frame = (layer) => Math.round(layer.delay * 30 / 1000);
const item = (tokenId) => scene.items.find((entry) => entry.id === tokenId);
const meta = (tokenId) => item(tokenId).metadata[META_KEY];
const clips = event => event.layers.map(name);

test("every Wizard feature with approved clips has them in the catalog and on disk", async () => {
  const { CLASS_FEATURE_BY_ID } = await import("../src/classFeatureCatalog.js");
  const scores = featureDirections.filter((score) => score.id.startsWith("mago-"));
  assert.equal(scores.length, 17);
  const used = new Set();
  for (const { id: featureId, on, phases } of scores) {
    assert.ok(CLASS_FEATURE_BY_ID.has(on || featureId), featureId);
    for (const { clip } of phases) { used.add(clip); assert.ok(existsSync(new URL(`../public/vfx/${clip}.webm`, import.meta.url)), clip); }
  }
  assert.equal(used.size, 38);
});
const names = (e) => clips(e).map(x => x.replace(/^f-wizard-|\-A$/g, ""));
const use = (featureId, ids, element = "") => {
  events.length = 0;
  selection = ids;
  return showClassFeatureVisual({ sourceId: "mage", featureId, element });
};

test("Bladesong and the two control effects enter once and hold on the right token", () => {
  const song = build(W.blade, self);
  assert.deepEqual(names(song), ["lama-passo", "lama-ciclo"]);
  assert.equal(song.layers[1].persistent, true);
  assert.equal(frame(song.layers[1]), 38);
  assert.deepEqual(names(build(W.blade, self, {}, "end")), ["lama-fine"]);
  for (const [id, clip] of [[W.gaze, "ipnosi"], [W.command, "ordine"]]) {
    const event = build(id);
    assert.deepEqual(names(event), ["innesco", clip, clip + "-ciclo"]);
    assert.equal(event.layers[2].targetId, "s2");
    assert.equal(frame(event.layers[2]), 47);
    assert.equal(event.layers[2].persistent, true);
  }
});

test("The damage reaction names the defended mage and the attacker. The saving throw is directionless", () => {
  const [e] = damageReactionVisuals([{ reactionId: "song-of-defense", reactorId: "mage", id: "mage" }], "ogre", "cmd");
  assert.deepEqual(e.targetIds, ["mage", "ogre"]);
  assert.equal(e.featureId, W.song);
  assert.deepEqual(names(build(W.song, [...self, squares(2)], e.facts)), ["parata"]);
  assert.deepEqual(names(build(W.deflect, [], { element: "save" })), ["devia-ts"]);
  assert.deepEqual(names(build(W.deflect, [squares(2)])), ["devia"]);
});

test("Three staggered particles recoil then accelerate to the near edge of each target", () => {
  const ts = [squares(4), squares(5), squares(6)];
  const shroud = build(W.shroud, ts, { element: "full", affected: ts.map(t => t.id) });
  assert.deepEqual(names(shroud), ["devia", "globo", "globo", "globo", "impatto", "impatto", "impatto"]);
  assert.deepEqual(shroud.layers.map(frame), [0,8,10,12,20,22,24]);
  const f = shroud.layers[2].flight, x = i => flightPose(f, i * 1000 / 30).x;
  assert.ok(x(3) < x(0) && x(8) - x(3) < x(13) - x(8));
  assert.ok(x(13) < ts[1].center.x && x(13) > ts[1].center.x - 75);
  assert.deepEqual(names(build(W.shroud)), ["globo"]);
  assert.deepEqual(names(build(W.surge)), ["rilascio"]);
  assert.deepEqual(names(build(W.shroud, ts, { affected: [ts[1].id] })), ["globo", "globo", "globo", "impatto"]);
  assert.deepEqual(names(build(W.surge, [ts[0]], { affected: [ts[0].id] })), ["rilascio", "eco"]);
  assert.deepEqual(names(build(W.project)), ["volta", "volta", "sigillo-apre", "sigillo-assorbe"]);
});

test("Manual outcomes never mutate hit points, counters, position or conditions", async () => {
  const before = clone(scene.items);
  await use(W.stone, ["ally"], "heal");
  assert.deepEqual(names(events[0]), ["pietra", "p-recover-H"]);
  await use(W.stone, ["ally"], "youth");
  assert.deepEqual(names(events[0]), ["pietra", "tempo"]);
  await use(W.jump, ["ally"], "swap");
  assert.deepEqual(names(events[0]), ["scambio-parte", "scambio-parte", "scambio-arriva", "scambio-arriva"]);
  await assert.rejects(use(W.reap, ["ogre"]), /0 PF/);
  assert.deepEqual(scene.items, before);
  meta("ogre").hp = 0;
  await use(W.reap, ["ogre"]);
  assert.deepEqual(names(events[0]), ["raccolto", "soffio", "p-recover-H"]);
  meta("ogre").hp = 40;
  const double = build(W.double, []);
  assert.ok(double.layers[0].wizardPortrait);
  const { path } = flightPath(double.layers[0].flight);
  assert.equal(path.length, 36);
  assert.equal(path[7].x, 0);
  assert.equal(path[21].x, path.at(-1).x);
  assert.ok(path[21].x > 0);
  assert.deepEqual(double.layers[0].flight.to, double.layers[1].center);
  assert.equal(frame(double.layers[1]), 25);
});

test("V01 · il proprietario vede la mira solo con tutti i partecipanti visibili", async () => {
  const {privateWizardAnchorsVisible}=await import("../src/wizardView.js");
  const ids=["mage","ogre","ally"];
  assert.ok(privateWizardAnchorsVisible(scene.items,ids));
  assert.equal(privateWizardAnchorsVisible(scene.items,["mage","ogre","missing"]),false);
  const hidden=clone(scene.items);
  hidden.find(t=>t.id==="ally").visible=false;
  assert.equal(privateWizardAnchorsVisible(hidden,ids),false);
  const invisible=clone(scene.items);
  invisible.find(t=>t.id==="ogre").metadata[META_KEY].conditions.instances.push({condition:"Invisibile",active:true});
  assert.equal(privateWizardAnchorsVisible(invisible,ids),false);
});

test("The private retarget never goes to ALL. A hidden subject suppresses the entire public trajectory", async () => {
  await use(W.charm, ["goblin", "ogre"]);
  const e = events[0];
  assert.equal(e.destination, "LOCAL");
  assert.ok(e.layers.every(l => l.privateCaster));
  assert.equal(e.layers[0].targetId, "goblin");
  assert.ok(e.layers[1].flight.from.x > e.layers[1].flight.to.x);
  item("ogre").visible = false;
  await use(W.surge, ["ogre"]);
  assert.equal(events[0].destination, "LOCAL");
  item("ogre").visible = true;
  await use(W.surge, ["ogre"]);
  assert.equal(events[0].destination, "ALL");
});

test("The ward survives reconnection and recharge, and ends without leaving a second loop", async () => {
  const ward = moment => runtime.keepClassFeatureVisual({ sourceId: "mage", featureId: W.ward, moment });
  const held = () => activeMatchedVisualLifecycles(scene.items, { isFeatureVisual: id => id === W.ward });
  await ward("raise");
  assert.deepEqual(names(events.at(-1)), ["sigillo-apre", "sigillo-ciclo"]);
  const first = events.at(-1).lifecycleId;
  assert.ok(held().some(e => e.lifecycleId === first));
  selection = ["ogre"];
  await ward("hit");
  assert.deepEqual(names(events.at(-1)), ["sigillo-assorbe"]);
  await ward("recharge");
  assert.deepEqual(names(events.at(-2)), []);
  assert.equal(events.at(-2).mode, "end");
  assert.deepEqual(names(events.at(-1)), ["sigillo-ciclo", "sigillo-ricarica"]);
  assert.deepEqual(held().map(e => e.lifecycleId), [events.at(-1).lifecycleId]);
  assert.ok(!held().some(e => e.lifecycleId === first));
  await ward("end");
  assert.deepEqual(names(events.at(-1)), ["sigillo-cede"]);
  assert.ok(!held().some(e => e.lifecycleId === first));
  await ward("recharge");
  assert.deepEqual(names(events.at(-1)), ["sigillo-ciclo", "sigillo-ricarica"]);
  assert.deepEqual(events.at(-1).layers.map(frame), [35, 0]);
  await ward("dismiss");
  assert.equal(events.at(-1).mode, "end");
  assert.deepEqual(names(events.at(-1)), []);
});

test("Confirmed points are used for creation, teleport and the page that returns from the book", async () => {
  const sourceId = "scribe", position = { x: 225, y: 75 };
  assert.equal(build(W.mind, []), null);
  await assert.rejects(placeClassFeatureVisual({ sourceId, featureId: W.mind, position }), /prima attiva/);
  meta(sourceId).classFeatureState.instances.push({ featureId: W.mind, instanceId: "manifestation" });
  for (const featureId of [W.create, W.jump, W.mind]) {
    await placeClassFeatureVisual({ sourceId, featureId, position });
    assert.deepEqual(events.at(-1).layers.at(-1).center, position);
  }
  assert.deepEqual(names(events.at(-1)), ["innesco","scrittura","libro-apre","libro-ciclo"]);
  assert.equal(item(sourceId).metadata[FEATURE_STAYS_META_KEY][0].parentId, "manifestation");
  await showClassFeatureVisual({ sourceId, featureId: W.text, element: "book" });
  assert.deepEqual(names(events.at(-2)), ["libro-fine"]);
  assert.deepEqual(names(events.at(-1)), ["pagina", "comunione"]);
  assert.equal(item(sourceId).metadata[FEATURE_STAYS_META_KEY]?.length || 0, 0);
  await assert.rejects(showClassFeatureVisual({ sourceId, featureId: W.text, element: "book" }), /Mente/);
});
