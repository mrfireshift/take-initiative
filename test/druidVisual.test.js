// The Druid's approved clips (INT-25): who plays what, on the approved timing, and how each one ends.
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
const D = (feature) => `druido-${feature}`;
const SHAPE = D("forma-selvatica");
const ELEMENTAL = D("circolo-della-luna-forma-selvatica-elementale");
const COMBAT = D("circolo-della-luna-forma-selvatica-da-combattimento");
const BALM = D("circolo-dei-sogni-balsamo-della-corte-dell-estate");
const PATHS = D("circolo-dei-sogni-sentieri-nascosti");
const TOTEM = D("circolo-del-pastore-totem-spirituale");
const GUARDIAN = D("circolo-del-pastore-spirito-guardiano");
const SPIRIT = D("circolo-della-fiamma-evocare-spirito-della-fiamma");
const FLAMES = D("circolo-della-fiamma-fiamme-cauterizzanti");
const REVIVAL = D("circolo-della-fiamma-recupero-ardente");
const HALO = D("circolo-delle-spore-alone-di-spore");
const SYMBIOTIC = D("circolo-delle-spore-entita-simbiotica");
const INFEST = D("circolo-delle-spore-infestazione-fungina");
const SPREAD = D("circolo-delle-spore-diffusione-di-spore");
const STARRY = D("circolo-delle-stelle-forma-siderale");
const druid = (tokenId, x, subclassId, enabledClassFeatureIds) => ({ ...token(tokenId, x, {
  attitude: "pc",
  initiativeCard: { classFeaturesConfigured: true, enabledClassFeatureIds: [SHAPE, ...enabledClassFeatureIds], abilityModifiers: { wis: 5 }, level: 20, ac: 15, spellbook: {},
    characterBuild: [{ classId: "druido", level: 20, subclassId }], quickActions: [] },
  classFeatureState: { version: 1, resources: {}, instances: [] },
}), position: { x: x + 75, y: 75 }, scale: { x: 1, y: 1 }, image: { url: "https://assets.test/druid.png", mime: "image/png", width: 300, height: 300 }, grid: { dpi: 300, offset: { x: 150, y: 150 } } });
// One square is 150 px. The ogre is two squares from the druids, the ally one, the goblin five.
const scene = { metadata: { [`${ID}/state`]: { order: ["moon", "ogre"], current: 0, round: 1 } }, items: [
  druid("moon", 0, "druido-circolo-della-luna", [ELEMENTAL, COMBAT]),
  druid("dreams", 0, "druido-circolo-dei-sogni", [BALM, PATHS]),
  druid("shepherd", 0, "druido-circolo-del-pastore", [TOTEM, GUARDIAN]),
  druid("wildfire", 0, "druido-circolo-della-fiamma", [SPIRIT, FLAMES, REVIVAL]),
  druid("spores", 0, "druido-circolo-delle-spore", [HALO, SYMBIOTIC, INFEST, SPREAD]),
  druid("stars", 0, "druido-circolo-delle-stelle", [STARRY]),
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
    room: { id: "druid-room", getMetadata: async () => ({}), setMetadata: async () => {} },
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
const { activeMatchedVisualLifecycles, activeFeatureStays, FEATURE_STAYS_META_KEY } = await import("../src/embersVisualRehydrationCore.js");
const { featureDirections } = await import("../src/spellDirection.js");
const { featureVisualHint, isManualFeatureVisual, placedFeatureVisuals, repeatedFeatureVisual } = await import("../src/featureScores.js");
const effects = await import("../src/effectsMutations.js");
const historyOwner = await import("../src/historyOwner.js");
const runtime = await import("../src/classFeatureRuntime.js");
const { activateClassFeature, deactivateClassFeature, showClassFeatureVisual, placeClassFeatureVisual, placeTargetIds, useFeatureStay } = runtime;
test.after(() => { effects.unmountEffectsMutationCoordinatorService(); historyOwner.unmountHistoryOwner(); });

const at = (tokenId, x, y = 75) => ({ id: tokenId, center: { x, y }, diameter: 150 });
const squares = (n) => at(`s${n}`, 75 + 150 * n);
const build = (feature, targets = [squares(2)], facts = {}, mode = "start", preview = null, caster = at("druid", 75)) => buildMatchedVisualEvent({
  spellId: feature, casterId: "druid", caster, targets, targetIds: targets.map((t) => t.id),
  eventId: "use", lifecycleId: "use", sceneDpi: 150, gridScale: { multiplier: 1.5, unit: "m" }, facts, mode, preview,
});
const self = [at("druid", 75)];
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

const size = (event) => event.layers.map((layer) => [name(layer), Math.round(layer.effect.variants[0].width / layer.effect.variants[0].distance * layer.radius * 2 / 150 * 100) / 100]);
const lasting = (items, featureId) => activeMatchedVisualLifecycles(items, { isFeatureVisual: (id) => id === featureId });
const spot = (x, y = 75, origin = undefined) => ({ start: { x, y }, ...(origin ? { origin } : {}), destination: { x, y }, type: "circle" });
const stays = (tokenId) => tokenId==="shepherd" ? activeFeatureStays(item(tokenId)) : item(tokenId).metadata[FEATURE_STAYS_META_KEY] || [];
const form = (formName, formSize, type = "beast") => ({ name: formName, type, cr: "1", size: formSize, armorClass: 11, hitPoints: { average: 20 }, speeds: { walk: 12 },
  abilities: { str: 10, dex: 10, con: 10, int: 2, wis: 10, cha: 5 }, actions: [], source: "manual" });
const mounted = async () => { assert.equal(await historyOwner.mountHistoryOwner(), true); assert.equal(await effects.mountEffectsMutationCoordinatorService(), true); };

test("every Druid feature with approved clips has them in the catalog and on disk", async () => {
  const { CLASS_FEATURE_BY_ID } = await import("../src/classFeatureCatalog.js");
  const scores = featureDirections.filter((score) => score.id.startsWith("druido-"));
  assert.equal(scores.length, 19);
  const used = new Set();
  for (const { id: featureId, on, phases } of scores) {
    assert.ok(CLASS_FEATURE_BY_ID.has(on || featureId), featureId);
    for (const { clip } of phases) { used.add(clip); assert.ok(existsSync(new URL(`../public/vfx/${clip}.webm`, import.meta.url)), clip); }
  }
  assert.equal(used.size, 43);
});

test("Wild Shape: the roots by size, the elementals by their matter, as wide as the wider body, never growing with the token", () => {
  const large = { ...at("druid", 150, 150), diameter: 300 };
  const roots = build(SHAPE, self, { element: "medium", span: 1 });
  assert.deepEqual([cast(roots), size(roots)], [[["f-wild-shape-A", "caster", 0, false]], [["f-wild-shape-A", 3]]]);
  const wide = build(SHAPE, self, { element: "large", span: 2, shift: { x: 75, y: 75 } });
  assert.deepEqual([cast(wide), size(wide), wide.layers[0].center], [[["f-wild-shape-large-A", "", 0, false]], [["f-wild-shape-large-A", 6]], { x: 150, y: 150 }], "where the token is about to stand");
  assert.deepEqual(size(build(SHAPE, [large], { element: "large", span: 2 }, "end", null, large)), [["f-wild-shape-large-ends-A", 6]], "the same from the Large token");
  assert.deepEqual(size(build(SHAPE, self, { element: "large", span: 3 })), [["f-wild-shape-large-A", 9]], "a Huge form");
  for (const matter of ["earth", "fire", "water", "air"]) {
    assert.deepEqual(size(build(ELEMENTAL, self, { element: matter, span: 2 })), [[`f-wild-shape-${matter}-A`, 6]]);
    assert.deepEqual(size(build(ELEMENTAL, self, { element: matter, span: 2 }, "end")), [[`f-wild-shape-${matter}-ends-A`, 6]]);
  }
  assert.ok([roots, wide].every((event) => event.layers.every((layer) => layer.ownScale && layer.effect.accentMs === 800)));
});

test("the form's name and size say which clips", async () => {
  const { wildShapeFacts } = await import("../src/wildShapeVisual.js");
  assert.deepEqual(["Wolf|medium", "Giant Toad|large", "Mammoth|huge", "Cat|tiny"].map((entry) => { const [formName, formSize] = entry.split("|"); return Object.values(wildShapeFacts(SHAPE, form(formName, formSize), item("moon"))); }),
    [["medium", 1], ["large", 2], ["large", 3], ["medium", 1]]);
  assert.deepEqual(["Fire Elemental", "Elementale dell\u2019Acqua", "Elementale della Terra", "Air Elemental"].map((formName) => wildShapeFacts(ELEMENTAL, form(formName, "large"), item("moon")).element), ["fire", "water", "earth", "air"]);
  assert.equal(wildShapeFacts(ELEMENTAL, null, item("moon")), null, "not chosen yet: nothing to draw");
  assert.deepEqual(wildShapeFacts(SHAPE, null, item("moon")), { element: "medium", span: 1 });
});

test("a druid already Large: the clips stay on the larger body, both ways", async () => {
  const { wildShapeFacts, wildShapeShift, wornCells } = await import("../src/wildShapeVisual.js");
  const { TRANSFORMATION_TOKEN_BEFORE_FIELD } = await import("../src/transformationTokenSizeCore.js");
  const grid = { snapPosition: async ({ x, y }) => ({ x: x + 75, y: y + 75 }) };
  const large = { ...clone(item("moon")), scale: { x: 2, y: 2 } };
  assert.deepEqual([wildShapeFacts(SHAPE, form("Wolf", "medium"), large), await wildShapeShift(large, 1, grid)], [{ element: "large", span: 2 }, {}], "it shrinks: over the druid");
  const wolf = clone(item("moon")); wolf.metadata[META_KEY][TRANSFORMATION_TOKEN_BEFORE_FIELD] = { scale: { x: 2, y: 2 }, shape: true };
  assert.deepEqual([wornCells(wolf), wildShapeFacts(SHAPE, form("Wolf", "medium"), wolf), await wildShapeShift(wolf, wornCells(wolf), grid)], [2, { element: "large", span: 2 }, { shift: { x: 75, y: 75 } }], "and back: where it grows");
});

test("the swap waits for the clips to hide the token, both ways", async () => {
  const { giantCue, giantWait, planTransformationTokenSizes, wildShapedTokens, TRANSFORMATION_TOKEN_BEFORE_FIELD } = await import("../src/transformationTokenSizeCore.js");
  assert.deepEqual([SHAPE, ELEMENTAL].flatMap((spellId) => ["start", "end"].map((mode) => giantCue({ spellId, mode, casterId: "moon", startAt: 9000 }).moment)), ["shapes", "returns", "shapes", "returns"]);
  assert.deepEqual([giantWait("shapes", { now: 9000, cue: 9000 }), giantWait("returns", { now: 9000, cue: 9000 }), giantWait("shapes")], [{ ms: 800, cued: true }, { ms: 800, cued: true }, { ms: 800, cued: false }]);
  const now = 50_000;
  const worn = (createdAt, effectId = SHAPE, before) => { const copy = clone(item("moon")); copy.metadata[META_KEY] = { ...copy.metadata[META_KEY], ...(before ? { [TRANSFORMATION_TOKEN_BEFORE_FIELD]: before } : {}),
    conditions: { version: 2, instances: effectId ? [{ id: "pill", condition: "Forma Selvatica", active: true, effectId, parentEffectId: "use", mechanics: { transformation: { kind: "wild-shape", form: form("Giant Toad", "large") } } }] : [] },
    classFeatureState: { version: 1, resources: {}, instances: [{ instanceId: "use", featureId: SHAPE, targetIds: ["moon"], createdAt }] } }; return copy; };
  assert.deepEqual([...wildShapedTokens([worn(now - 200)], META_KEY, now)], [["moon", "use"]]);
  assert.deepEqual([...wildShapedTokens([worn(now - 60_000)], META_KEY, now)], [["moon", ""]], "found under way: at once");
  assert.deepEqual([...wildShapedTokens([worn(now, "polymorph")], META_KEY, now)], [], "a spell's form keeps its own way");
  assert.equal(planTransformationTokenSizes([worn(now, "", { scale: { x: 1, y: 1 }, shape: true })], META_KEY).restore[0].shape, true);
});

test("Dreams, Shepherd and Stars: the balm, the paths, the spirits, the arrow", () => {
  assert.deepEqual(cast(build(BALM)), [["f-balm-A", "s2", 0, false]]);
  assert.deepEqual(cast(build(COMBAT, self)), [["f-balm-A", "caster", 0, false]]);
  const way = build(PATHS, [], {}, "start", spot(-825, 75, { x: 75, y: 75 }));
  assert.deepEqual([cast(way), way.layers.map((layer) => layer.mirror)], [[["f-hidden-path-leaves-A", "", 0, false], ["f-hidden-path-lands-A", "", 16, false]], [true, true]]);
  for (const [choice, spirit] of [["falco", "hawk"], ["orso", "bear"], ["unicorno", "unicorn"]]) {
    const event = build(TOTEM, [], { element: choice }, "start", spot(900, 300));
    assert.deepEqual([cast(event), size(event), event.layers[0].center], [[[`f-spirit-${spirit}-A`, "", 0, false], [`f-spirit-${spirit}-held-A`, "", 46, true]],
      [[`f-spirit-${spirit}-A`, 3], [`f-spirit-${spirit}-held-A`, 2.5]], { x: 900, y: 300 }]);
  }
  assert.deepEqual(cast(build(TOTEM, [squares(1), squares(2)], { element: "orso", gained: ["s1", "s2"] })), [["f-bear-vigor-A", "s1", 0, false], ["f-bear-vigor-A", "s2", 6, false]], "no point yet: the strength alone");
  assert.equal(build(TOTEM, self, { element: "falco" })?.layers?.length || 0, 0);
  assert.deepEqual([placedFeatureVisuals(TOTEM, "unicorno").length, placedFeatureVisuals(TOTEM, "orso").length], [1, 0]);
  for (const [choice, star] of [["arciere", "archer"], ["calice", "chalice"], ["drago", "dragon"]]) {
    assert.deepEqual(cast(build(STARRY, self, { element: choice })), [[`f-starry-${star}-A`, "caster", 0, false], [`f-starry-${star}-held-A`, "caster", 46, true]]);
  }
  assert.deepEqual([1, 3, 4, 7, 12].map((n) => frame(build(`${STARRY}-arciere`, [squares(n)]).layers[1])), [12, 12, 13, 19, 29], "two frames for each square beyond 3.7");
  assert.deepEqual(["arciere", "calice", "drago"].map((choice) => repeatedFeatureVisual(STARRY, choice)?.name), ["Arciere", "Calice", undefined]);
});

test("Wildfire and Spores: the spirit, the flames, the revival, the cube", () => {
  const rise = build(SPIRIT, [squares(2), squares(3)], {}, "start", spot(375));
  assert.deepEqual([cast(rise), size(rise)[0]], [[["f-wildfire-rises-A", "", 0, false], ["f-wildfire-burns-A", "s2", 18, false], ["f-wildfire-burns-A", "s3", 24, false]], ["f-wildfire-rises-A", 6]]);
  const flame = build(FLAMES, [], {}, "start", spot(375));
  assert.deepEqual([cast(flame), Math.round(flame.layers[1].fadeOutMs)], [[["f-ember-rises-A", "", 0, false], ["f-ember-held-A", "", 38, true]], 400]);
  assert.deepEqual([cast(build(FLAMES, [squares(1)], { cue: "mend" })), cast(build(FLAMES, [squares(1)], { cue: "burn" }))], [[["f-ember-heals-A", "s1", 0, false]], [["f-wildfire-burns-A", "s1", 0, false]]]);
  const revival = build(REVIVAL, [squares(2)]);
  assert.deepEqual([cast(revival), revival.layers[0].mirror], [[["f-wildfire-yields-A", "s2", 0, false], ["f-blazing-revival-A", "caster", 12, false]], true], "towards the druid");
  assert.deepEqual(cast(build(SYMBIOTIC, self)), [["f-symbiotic-A", "caster", 0, false], ["f-symbiotic-held-A", "caster", 44, true]]);
  assert.deepEqual([cast(build(INFEST)), cast(build(HALO))], [[["f-infestation-A", "s2", 0, false]], [["f-spores-hit-A", "s2", 0, false]]]);
  const cube = build(SPREAD, [], {}, "start", spot(450, 150));
  assert.deepEqual([cast(cube), size(cube)], [[["f-spore-cube-A", "", 0, false], ["f-spore-cube-held-A", "", 42, true]], [["f-spore-cube-A", 4], ["f-spore-cube-held-A", 4]]]);
  const struck = build(SPREAD, [squares(-1), squares(1)], { cue: "spores" });
  assert.deepEqual([cast(struck), struck.layers.some((layer) => layer.mirror || layer.rotation)], [[["f-spores-hit-A", "s-1", 0, false], ["f-spores-hit-A", "s1", 6, false]], false], "straight inside the cube");
});

test("in the game: a form opens and closes with its own clips, also when its hit points run out", async () => {
  await mounted();
  fresh("moon");
  await activateClassFeature({ sourceId: "moon", featureId: SHAPE, transformationForm: form("Giant Toad", "large") });
  await until(() => events.length === 1, "the form");
  assert.deepEqual([clips(events[0]), events[0].layers[0].center], [["f-wild-shape-large-A"], { x: 150, y: 150 }]);
  await deactivateClassFeature("moon", instances("moon")[0].instanceId);
  await until(() => events.length === 2, "the return");
  await settle();
  assert.deepEqual(events.slice(1).map((event) => [event.mode, clips(event)]), [["end", ["f-wild-shape-large-ends-A"]]]);
  fresh("moon");
  await activateClassFeature({ sourceId: "moon", featureId: ELEMENTAL, transformationForm: form("Water Elemental", "large", "elemental") });
  await until(() => events.length === 1, "the elemental");
  assert.deepEqual(clips(events[0]), ["f-wild-shape-water-A"]);
  const pool = meta("moon").hp;
  assert.equal(pool, 20, "the form's hit points");
  await effects.runEffectsMutation([{ type: "hp:set", updates: [{ itemId: "moon", hp: 0, hpMax: 20, hpIntent: { mode: "damage", amount: 25, eventId: "blow" } }] }], { kind: "hp", label: "colpo", targetIds: ["moon"] });
  await until(() => events.some((event) => event.mode === "end"), "thrown out of the form");
  await settle();
  assert.deepEqual(events.slice(1).map((event) => [event.mode, clips(event)]), [["end", ["f-wild-shape-water-ends-A"]]], "once, with the elemental's own matter");
});

test("in the game: a new form over the old one opens alone", async () => {
  fresh("moon");
  await activateClassFeature({ sourceId: "moon", featureId: SHAPE, transformationForm: form("Wolf", "medium") });
  await until(() => events.length === 1);
  await activateClassFeature({ sourceId: "moon", featureId: SHAPE, transformationForm: form("Giant Toad", "large") }).catch(() => null);
  await settle();
  assert.equal(events.filter((event) => event.mode === "end" && event.layers.length).length, 0);
});

test("in the game: the spirit waits at its point and leaves with the totem", async () => {
  fresh("shepherd", ["ally", "shepherd"]);
  turnOf(["shepherd","ogre"]);
  await assert.rejects(placeClassFeatureVisual({ sourceId: "shepherd", featureId: TOTEM, position: { x: 900, y: 300 } }), /prima attiva/);
  await activateClassFeature({ sourceId: "shepherd", featureId: TOTEM, choiceId: "orso", position:{x:750,y:300} });
  await until(() => events.length === 2, "the strength and spirit");
  const strength=events.find(event=>clips(event).includes("f-bear-vigor-A"));
  assert.deepEqual(cast(strength).map((row) => row.slice(0, 2)).sort(), [["f-bear-vigor-A", "ally"], ["f-bear-vigor-A", "shepherd"]]);
  assert.deepEqual([clips(events.find(event=>event!==strength)), stays("shepherd").length], [["f-spirit-bear-A", "f-spirit-bear-held-A"], 1]);
  events.length=0;
  turnOf(["shepherd","ogre"],2);
  const first = stays("shepherd")[0].instanceId;
  await placeClassFeatureVisual({ sourceId: "shepherd", featureId: TOTEM, position: { x: 600, y: 300 } });
  assert.deepEqual([stays("shepherd").length, events.map((event) => [event.mode, event.lifecycleId === first])], [1, [["end", true], ["start", false]]], "it moves");
  const again = lasting(scene.items, TOTEM).filter((row) => row.preview);
  assert.deepEqual([again.length, again[0].facts, again[0].preview.start], [1, { element: "orso" }, { x: 600, y: 300 }], "drawn again after a reload");
  const others = scene.items.map((entry) => { const copy = clone(entry); if (entry.id === "shepherd") delete copy.metadata[META_KEY].classFeatureState; return copy; });
  assert.equal(lasting(others, TOTEM).filter((row) => row.preview).length, 1, "for another player too");
  events.length = 0;
  const { instanceId } = stays("shepherd")[0];
  await deactivateClassFeature("shepherd", instances("shepherd")[0].instanceId);
  await until(() => events.some((event) => event.lifecycleId === instanceId), "the spirit leaves");
  assert.equal(lasting(scene.items, TOTEM).filter((row) => row.preview).length, 0);
  turnOf(["moon","ogre"]);
});

test("in the game: the flames wait, more than one, and the nearest one is used", async () => {
  fresh("wildfire");
  await placeClassFeatureVisual({ sourceId: "wildfire", featureId: FLAMES, position: { x: 300, y: 0 } });
  await placeClassFeatureVisual({ sourceId: "wildfire", featureId: FLAMES, position: { x: 750, y: 0 } });
  assert.deepEqual([events.map(clips), stays("wildfire").length], [[["f-ember-rises-A", "f-ember-held-A"], ["f-ember-rises-A", "f-ember-held-A"]], 2]);
  const [near, far] = stays("wildfire").map((stay) => stay.instanceId);
  events.length = 0; selection = [];
  await assert.rejects(useFeatureStay({ sourceId: "wildfire", featureId: FLAMES, cue: "burn" }));
  selection = ["goblin"];
  await useFeatureStay({ sourceId: "wildfire", featureId: FLAMES, cue: "burn" });
  assert.deepEqual([stays("wildfire").map((stay) => stay.instanceId), events.map((event) => [event.mode, event.lifecycleId === far, clips(event)])],
    [[near], [["end", true, []], ["start", false, ["f-wildfire-burns-A"]]]]);
  await useFeatureStay({ sourceId: "wildfire", featureId: FLAMES });
  assert.equal(stays("wildfire").length, 0);
  fresh("wildfire", ["ogre"]);
  turnOf(["wildfire","ogre"]);
  await activateClassFeature({ sourceId: "wildfire", featureId: SPIRIT });
  await settle();
  assert.equal(events.length, 0, "the point first");
  assert.deepEqual(await placeTargetIds("wildfire", SPIRIT), ["ogre"]);
  await placeClassFeatureVisual({ sourceId: "wildfire", featureId: SPIRIT, position: { x: 300, y: 150 }, targetIds: ["ogre"] });
  assert.deepEqual(clips(events[0]), ["f-wildfire-rises-A", "f-wildfire-burns-A"]);
  fresh("wildfire", ["ally"]);
  await activateClassFeature({ sourceId: "wildfire", featureId: REVIVAL });
  await until(() => events.length === 1, "the revival");
  assert.deepEqual(cast(events[0]).map((row) => row.slice(0, 2)), [["f-wildfire-yields-A", "ally"], ["f-blazing-revival-A", "caster"]]);
});

test("in the game: the symbiosis goes with its temporary hit points, the cube with its feature", async () => {
  fresh("spores");
  turnOf(["spores","ogre"]);
  await activateClassFeature({ sourceId: "spores", featureId: SYMBIOTIC });
  await until(() => events.length === 1, "the symbiosis");
  assert.ok(meta("spores").tempHp > 0);
  assert.equal(lasting(scene.items, SYMBIOTIC).length, 1);
  const { instanceId } = instances("spores")[0];
  await activateClassFeature({ sourceId: "spores", featureId: SPREAD });
  events.length = 0;
  await placeClassFeatureVisual({ sourceId: "spores", featureId: SPREAD, position: { x: 375, y: 75 } });
  assert.deepEqual([clips(events[0]), stays("spores")[0].point], [["f-spore-cube-A", "f-spore-cube-held-A"], { x: 450, y: 150 }]);
  selection = ["ogre"];
  await useFeatureStay({ sourceId: "spores", featureId: SPREAD, cue: "spores" });
  assert.deepEqual([clips(events[1]), stays("spores").length], [["f-spores-hit-A"], 1], "a blow does not end the cloud");
  events.length = 0;
  await effects.runEffectsMutation([{ type: "hp:set", updates: [{ itemId: "spores", hp: 40, hpMax: 40, tempHp: 0 }] }], { kind: "hp", label: "colpo", targetIds: ["spores"] });
  await until(() => events.some((event) => event.lifecycleId === instanceId), "the loop goes");
  assert.equal(lasting(scene.items, SYMBIOTIC).length, 0, "and does not come back after a reload");
  assert.ok(!instances("spores").some((entry) => entry.featureId === SYMBIOTIC), "the symbiosis ends with its temporary hit points");
});

test("in the game: the constellation, the arrow, the balm by hand, the slot in a form, the paths", async () => {
  fresh("stars", ["ogre"]);
  turnOf(["stars","ogre"]);
  await activateClassFeature({ sourceId: "stars", featureId: STARRY, choiceId: "calice" });
  await until(() => events.length === 1, "the stars");
  assert.deepEqual([clips(events[0]), lasting(scene.items, STARRY)[0].facts], [["f-starry-chalice-A", "f-starry-chalice-held-A"], { element: "calice" }]);
  events.length = 0;
  await showClassFeatureVisual({ sourceId: "stars", featureId: `${STARRY}-arciere` });
  assert.deepEqual(clips(events[0]), ["f-star-arrow-leaves-A", "f-star-arrow-hits-A"]);
  fresh("dreams", ["ally"]);
  await showClassFeatureVisual({ sourceId: "dreams", featureId: BALM });
  assert.deepEqual(cast(events[0]).map((row) => row.slice(0, 2)), [["f-balm-A", "ally"]]);
  assert.ok(isManualFeatureVisual(HALO) && /fallisce/.test(featureVisualHint(HALO)));
  fresh("dreams");
  turnOf(["dreams","ogre"]);
  await placeClassFeatureVisual({ sourceId: "dreams", featureId: PATHS, position: { x: 975, y: 75 } });
  assert.deepEqual(clips(events[0]), ["f-hidden-path-leaves-A", "f-hidden-path-lands-A"]);
  await until(() => item("dreams").position.x === 975, "the token is there");
  assert.equal(meta("dreams").classFeatureState.resources[PATHS+"-usi"].current,4);
  turnOf(["moon","ogre"]);
  fresh("moon");
  await activateClassFeature({ sourceId: "moon", featureId: SHAPE, transformationForm: form("Wolf", "medium") });
  await until(() => events.length === 1);
  edit("moon", (value) => { value.hp = 5; });
  turnOf(["moon"], 2); // Combat Wild Shape already spent the first turn’s bonus action.
  events.length = 0;
  await activateClassFeature({ sourceId: "moon", featureId: COMBAT, slotLevel: 1, value: 6 });
  await until(() => events.length === 1, "the heal");
  assert.deepEqual([cast(events[0]).map((row) => row.slice(0, 2)), meta("moon").hp], [[["f-balm-A", "caster"]], 11]);
});
