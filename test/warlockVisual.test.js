// The Warlock's approved clips (INT-23): who plays what, on the approved timing, and how each one ends.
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
const W = (feature) => `warlock-${feature}`;
const CURSE = W("la-lama-del-sortilegio-maledizione-della-lama-del-sortilegio");
const HURL = W("l-immondo-scagliare-all-inferno");
const SMITE = W("suppliche-occulte-punizione-occulta");
const REPEL = W("suppliche-occulte-deflagrazione-respingente");
const TOMB = W("suppliche-occulte-tomba-di-levistus");
const SHADOWS = W("suppliche-occulte-tutt-uno-con-le-ombre");
const RELENTLESS = W("suppliche-occulte-sortilegio-implacabile");
const MADNESS = W("suppliche-occulte-sortilegio-della-pazzia");
const LIGHT = W("il-celestiale-luce-guaritrice");
const RESILIENCE = W("il-celestiale-resilienza-celestiale");
const SEARING = W("il-celestiale-vendetta-incandescente");
const VESSEL = W("il-genio-recipiente-del-genio");
const ENTROPIC = W("il-grande-antico-interdizione-entropica");
const PRESENCE = W("il-signore-fatato-presenza-fatata");
const MISTY = W("il-signore-fatato-fuga-velata");
const BEGUILING = W("il-signore-fatato-difese-seducenti");
const DELIRIUM = W("il-signore-fatato-delirio-oscuro");
const DARK = W("l-immondo-benedizione-dell-oscuro");
const TENTACLE = W("l-insondabile-tentacoli-delle-profondita");
const PLUNGE = W("l-insondabile-immersione-insondabile");
const SPECTER = W("la-lama-del-sortilegio-spettro-maledetto");
const ARMOR = W("la-lama-del-sortilegio-armatura-dei-sortilegi");
const warlock = (tokenId, x, subclassId, enabledClassFeatureIds) => token(tokenId, x, {
  attitude: "pc",
  initiativeCard: { classFeaturesConfigured: true, enabledClassFeatureIds, abilityModifiers: { cha: 5 }, level: 20, ac: 15, spellbook: {},
    characterBuild: [{ classId: "warlock", level: 20, subclassId }], quickActions: [] },
  classFeatureState: { version: 1, resources: {}, instances: [] },
});
// One square is 150 px. The ogre is two squares from the warlocks, the wolf beside the ogre, the goblin three squares from it.
const scene = { metadata: { [`${ID}/state`]: { order: ["hexblade", "ogre"], current: 0, round: 1 } }, items: [
  warlock("hexblade", 0, "warlock-la-lama-del-sortilegio", [CURSE, MADNESS, SHADOWS, SPECTER, ARMOR]),
  warlock("genie", 0, "warlock-il-genio", [VESSEL]),
  warlock("deep", 0, "warlock-l-insondabile", [TENTACLE, PLUNGE]),
  warlock("elder", 0, "warlock-il-grande-antico", [ENTROPIC]),
  warlock("fiend", 0, "warlock-l-immondo", [DARK]),
  token("ogre", 300, { attitude: "enemy" }), token("wolf", 450, { attitude: "enemy" }), token("goblin", 750, { attitude: "enemy" }),
] };
let selection = [];
const channels = new Map();
const events = [];
const itemsFor = (ids) => scene.items.filter((item) => (typeof ids === "function" ? ids(item) : !Array.isArray(ids) || ids.includes(item.id))).map(clone);

mock.module("@owlbear-rodeo/sdk", { exports: {
  default: {
    onReady() {},
    player: { getRole: async () => "GM", getId: async () => "gm", getSelection: async () => selection },
    room: { id: "warlock-room", getMetadata: async () => ({}), setMetadata: async () => {} },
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
  spellId: feature, casterId: "warlock", caster: at("warlock", 75), targets, targetIds: targets.map((t) => t.id),
  eventId: "use", lifecycleId: "use", sceneDpi: 150, gridScale: { multiplier: 1.5, unit: "m" }, facts, mode, preview,
});
const self = [at("warlock", 75)];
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

test("every Warlock feature with approved clips has them in the catalog and on disk", async () => {
  const { CLASS_FEATURE_BY_ID } = await import("../src/classFeatureCatalog.js");
  const scores = featureDirections.filter((score) => score.id.startsWith("warlock-"));
  assert.equal(scores.length, 22);
  const used = new Set();
  for (const { id: featureId, phases } of scores) {
    assert.ok(CLASS_FEATURE_BY_ID.has(featureId), featureId);
    for (const { clip } of phases) { used.add(clip); assert.ok(existsSync(new URL(`../public/vfx/${clip}.webm`, import.meta.url)), clip); }
  }
  // 43 of the Warlock's own; the crosses and the fey clips are the app's.
  assert.equal([...used].filter((clip) => !["p-recover-H", "f-sunstruck-A", "f-fey-charm-A", "f-fey-charmed-A"].includes(clip)).length, 43);
  assert.deepEqual(scores.filter((score) => /eclissi|piume|spirale/.test(score.id)), [], "the curses not chosen, and what waits for the tentacle's blows");
});

test("Eldritch Blast is the Fenditura: the beam stretched to the creature, the contact only on a hit", () => {
  const ogre = at("ogre", 75 + 150 * 4);
  const beam = (outcome) => buildMatchedVisualEvent({ spellId: "eldritch-blast", casterId: "warlock", caster: at("warlock", 75), targets: [ogre], targetIds: ["ogre"],
    eventId: "cast", lifecycleId: "cast", sceneDpi: 150, gridScale: { multiplier: 1.5, unit: "m" }, facts: { outcomes: { ogre: outcome } } });
  const hit = beam("hit");
  assert.deepEqual(cast(hit), [["e-eldritch-blast-A", "ogre", 0, false], ["e-eldritch-strike-A", "ogre", 5, false]]);
  assert.deepEqual([side(hit.layers[0]), Math.round(hit.layers[0].effect.accentMs * 30 / 1000)], [[960, 240, 120], 8]);
  assert.ok(hit.layers.every((layer) => !layer.effect.asset.includes("jb2a") && !layer.effect.asset.includes("Eldritch_Blast")));
  const miss = beam("miss");
  assert.deepEqual(cast(miss), [["e-eldritch-blast-A", "ogre", 0, false]], "no contact");
  assert.notEqual(miss.layers[0].destination.y, 75, "it goes out beside the creature");
});

test("Hexblade's Curse: written around the target, lit by each blow, burnt out when it ends", () => {
  assert.deepEqual(cast(build(CURSE)), [["f-curse-leaves-A", "caster", 0, false], ["f-curse-A", "s2", 16, false], ["f-curse-held-A", "s2", 56, true]]);
  assert.deepEqual(cast(build(CURSE, undefined, { cue: "hit" })), [["f-curse-strike-A", "s2", 0, false]]);
  assert.deepEqual(cast(build(CURSE, undefined, {}, "end")), [["f-curse-ends-A", "s2", 0, false]]);
  assert.deepEqual(side(build(CURSE).layers[1]), [720, 720, 160]);
});

test("Eldritch Smite falls like Divine Smite, the ground as wide as the slot; Repelling Blast peaks with the beam", () => {
  const smite = (slotLevel) => cast(build(SMITE, undefined, { slotLevel }));
  assert.deepEqual(smite(1), [["f-eldritch-smite-A", "s2", 0, false], ["f-eldritch-ground-1-A", "s2", 7, false]]);
  assert.deepEqual(smite(3).map(([clip]) => clip), ["f-eldritch-smite-A", "f-eldritch-ground-2-A"]);
  assert.deepEqual(smite(5).map(([clip]) => clip), ["f-eldritch-smite-A", "f-eldritch-ground-3-A"]);
  const [push] = build(REPEL).layers;
  assert.deepEqual([name(push), frame(push), frame(push) + Math.round(push.effect.accentMs * 30 / 1000), side(push)], ["f-repelling-A", 2, 8, [960, 480, 160]]);
  const [left] = build(REPEL, [at("left", -525)]).layers;
  assert.equal(left.mirror, true, "turned away from the warlock");
});

test("what stays on a creature ends with a clip of its own; Dark Delirium is the GM's and the warlock's", () => {
  assert.deepEqual(cast(build(TOMB, self)), [["f-levistus-A", "caster", 0, false], ["f-levistus-held-A", "caster", 44, true]]);
  assert.deepEqual(cast(build(TOMB, self, {}, "end")), [["f-levistus-ends-A", "caster", 0, false]]);
  assert.deepEqual(cast(build(HURL)), [["f-hurl-A", "s2", 0, false], ["f-hurl-scar-A", "s2", 68, true]]);
  assert.equal(build(HURL).layers[1].layer, "DRAWING", "the scar under the tokens");
  assert.deepEqual(cast(build(HURL, undefined, {}, "end")), [["f-hurl-back-A", "s2", 0, false]]);
  const delirium = build(DELIRIUM);
  assert.deepEqual(cast(delirium), [["f-delirium-A", "s2", 0, false], ["f-delirium-held-A", "s2", 48, true]]);
  assert.ok(delirium.layers.every((layer) => layer.privateCaster === true));
  assert.ok(build(DELIRIUM, undefined, {}, "end").layers.every((layer) => layer.privateCaster === true));
  assert.deepEqual(cast(build(MISTY, self)), [["f-misty-puff-A", "", 0, false]], "the puff stays where the warlock was, nothing stays on an invisible warlock");
  assert.deepEqual(cast(build(MISTY, self, {}, "end")), [["f-shadows-open-A", "caster", 0, false]]);
});

test("Healing Light: the lights leave the warlock, settle on whoever is healed, then the crosses", () => {
  assert.deepEqual(cast(build(LIGHT)), [["f-healing-light-leaves-A", "caster", 0, false], ["f-healing-light-A", "s2", 26, false], ["p-recover-H", "s2", 49, false]]);
  assert.ok(build(LIGHT).layers.slice(0, 2).every((layer) => layer.rotation === 0 && !layer.mirror));
  assert.equal(build(LIGHT, []), null, "nobody selected: nothing");
});

test("the gifts, the wave, the charm and the plunge reach each creature in its own time", () => {
  assert.deepEqual(cast(build(RESILIENCE, [squares(1), squares(2)])), [["f-celestial-gift-A", "caster", 0, false], ["f-celestial-gift-A", "s1", 11, false], ["f-celestial-gift-A", "s2", 14, false]]);
  assert.deepEqual(cast(build(SEARING, [squares(2), squares(4)])), [["f-searing-A", "caster", 0, false], ["f-sunstruck-A", "s2", 19, false], ["f-sunstruck-A", "s4", 23, false]]);
  assert.deepEqual(cast(build(PRESENCE, [squares(1), squares(2)])), [["f-fey-presence-A", "caster", 0, false], ["f-fey-charm-A", "s1", 12, false], ["f-fey-charm-A", "s2", 16, false],
    ["f-fey-charmed-A", "s1", 52, true], ["f-fey-charmed-A", "s2", 56, true]]);
  assert.deepEqual(cast(build(BEGUILING)), [["f-beguiling-A", "caster", 0, false], ["f-fey-charm-A", "s2", 26, false], ["f-fey-charmed-A", "s2", 66, true]]);
  assert.deepEqual(cast(build(PLUNGE, [squares(1), squares(2)])), [["f-plunge-leaves-A", "", 0, false], ["f-plunge-leaves-A", "s1", 4, false], ["f-plunge-leaves-A", "s2", 8, false]]);
  assert.deepEqual(cast(build(SPECTER)), [["f-specter-A", "s2", 0, false]]);
  assert.deepEqual(cast(build(ENTROPIC)), [["f-entropic-A", "caster", 0, false]]);
  assert.deepEqual(cast(build(ENTROPIC, undefined, { cue: "miss", fallen: "warlock" })), [["f-fortune-A", "caster", 0, false]]);
});

test("Relentless Hex leaps under its clips; the tentacle rises at a point and waits there until it is drawn back", async () => {
  const leap = { start: { x: 975, y: 75 }, origin: { x: 75, y: 75 }, destination: { x: 975, y: 75 }, type: "circle" };
  assert.deepEqual(cast(build(RELENTLESS, [], {}, "start", leap)), [["f-relentless-leaves-A", "", 0, false], ["f-relentless-lands-A", "", 20, false]]);
  assert.deepEqual(featureDirections.find((score) => score.id === RELENTLESS).pace, { hide: 12, move: 16, show: 30 });
  fresh("deep");
  turnOf(["deep", "ogre"], 2);
  await placeClassFeatureVisual({ sourceId: "deep", featureId: TENTACLE, position: { x: 600, y: 300 } });
  await until(() => events.length === 1);
  const placed = item("deep").metadata[FEATURE_PLACE_META_KEY];
  assert.deepEqual([clips(events[0]), placed.point], [["f-tentacle-rises-A", "f-tentacle-held-A"], { x: 600, y: 300 }]);
  assert.equal(await burstPlacedFeature("deep", { turnKey: "another" }), false, "the turn passes: it stays");
  assert.equal(await burstPlacedFeature("deep"), true, "drawn back from the sheet");
  await until(() => events.length === 2);
  assert.deepEqual([events[1].mode, clips(events[1])], ["end", ["f-tentacle-sinks-A"]]);
  assert.equal(repeatedFeatureVisual(TENTACLE)?.placeLabel, "Fai sorgere il tentacolo");
});

test("by hand: the shadow closes and opens, the vessel opens, the Celestial's gifts, Maddening Hex finds the cursed creature", async () => {
  const show = async (sourceId, featureId, picked = []) => {
    events.length = 0; selection = picked;
    await showClassFeatureVisual({ sourceId, featureId });
    await until(() => events.length === 1, featureId);
    return [events[0].targetIds, cast(events[0])];
  };
  fresh("hexblade");
  assert.deepEqual(await show("hexblade", SHADOWS), [[], [["f-shadows-close-A", "caster", 0, false]]]);
  assert.deepEqual(await show("hexblade", SHADOWS), [[], [["f-shadows-open-A", "caster", 0, false]]], "pressed again it opens");
  assert.equal(item("hexblade").metadata[`${ID}/featureToggle`], undefined, "and nothing is left on the token");
  assert.deepEqual((await show("genie", VESSEL))[1], [["f-vessel-ends-A", "caster", 0, false]]);
  assert.deepEqual(cast(build(VESSEL, self)), [["f-vessel-A", "", 0, false]], "the use pours the warlock in");
  assert.deepEqual(await show("hexblade", ARMOR, ["ogre"]), [["ogre"], [["f-hex-armor-A", "caster", 0, false]]]);
  // Neither Celestial feature is automated: the button shows them on whoever is selected, the light only on someone.
  assert.deepEqual(await show("hexblade", LIGHT, ["ogre"]), [["ogre"], [["f-healing-light-leaves-A", "caster", 0, false],
    ["f-healing-light-A", "ogre", 26, false], ["p-recover-H", "ogre", 49, false]]]);
  selection = [];
  await assert.rejects(showClassFeatureVisual({ sourceId: "hexblade", featureId: LIGHT }), /seleziona chi recupera/);
  assert.deepEqual(await show("hexblade", RESILIENCE), [[], [["f-celestial-gift-A", "caster", 0, false]]]);
  // Alone, the one selected is the cursed creature; with the curse, its target, and only those beside it.
  assert.deepEqual(await show("hexblade", MADNESS, ["ogre"]), [["ogre"], [["f-madness-A", "ogre", 0, false]]]);
  edit("hexblade", (value) => { value.classFeatureState.instances = [{ instanceId: "c1", featureId: CURSE, targetIds: ["ogre"] }]; });
  const [targets, plan] = await show("hexblade", MADNESS, ["wolf", "goblin", "ogre"]);
  assert.deepEqual([targets, plan], [["ogre", "wolf"], [["f-madness-A", "ogre", 0, false], ["f-madness-near-A", "wolf", 9, false]]]);
  selection = [];
  await assert.rejects(showClassFeatureVisual({ sourceId: "hexblade", featureId: MADNESS }), /Seleziona il maledetto/);
});

test("Dark One's Blessing: the gift rises when its button gives the temporary hit points", async () => {
  assert.equal(await historyOwner.mountHistoryOwner(), true);
  assert.equal(await effects.mountEffectsMutationCoordinatorService(), true);
  fresh("fiend");
  await activateClassFeature({ sourceId: "fiend", featureId: DARK });
  await until(() => events.length === 1, "the blessing");
  assert.deepEqual(cast(events[0]), [["f-dark-gift-A", "caster", 0, false]]);
  assert.equal(meta("fiend").tempHp, 25, "twenty warlock levels and Charisma");
});

test("Entropic Ward's luck answers the miss alone", async () => {
  const { reactionMissVisual, missVisualEvent } = await import("../src/reactionMissVisual.js");
  const kept = reactionMissVisual({ featureId: ENTROPIC, reactorId: "elder", protectedId: "" });
  assert.deepEqual(missVisualEvent(kept, { outcome: "miss", targetId: "elder", attackerId: "ogre", eventId: "a1" }).facts, { fallen: "elder", cue: "miss" });
  const glory = reactionMissVisual({ featureId: "paladino-giuramento-di-gloria-difesa-gloriosa", reactorId: "p", protectedId: "" });
  assert.deepEqual(missVisualEvent(glory, { outcome: "miss", targetId: "p", attackerId: "ogre", eventId: "a1" }).facts, { fallen: "p" }, "the others as before");
});
