// The Fighter's approved clips: who plays what, on the approved timing, and how each one ends.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test, { mock } from "node:test";
import { produce } from "immer";
import { createVersionedIndexedDB, versionedKeyRange } from "../test-support/fakeVersionedIndexedDb.js";
import { ID } from "../src/constants.js";

const META_KEY = `${ID}/meta`;
const MASTER = "guerriero-maestro-di-battaglia-manovre", ADEPT = "talento-adepto-marziale";
const ARROWS = "guerriero-arciere-arcano-tiro-arcano", RUNES = "guerriero-cavaliere-runico-intagliatore-di-rune";
const PSIONIC = "guerriero-guerriero-psionico-potere-psionico";
const arrow = (name) => `${ARROWS}-freccia-${name}`;
const rune = (name) => `${RUNES}-runa-${name}`;
const SURGE = "guerriero-azione-impetuosa", BREATH = "guerriero-recuperare-energie", SPIRIT = "guerriero-samurai-spirito-combattivo";
const UNDYING = "guerriero-samurai-forza-di-fronte-alla-morte", SURVIVOR = "guerriero-campione-sopravvissuto", BOND = "guerriero-cavaliere-mistico-arma-vincolata";
const CHARGE = "guerriero-cavaliere-mistico-carica-arcana", BRAND = "guerriero-cavaliere-errante-marchio-incrollabile";
const WARDING = "guerriero-cavaliere-errante-manovra-protettrice", SHIELD = "guerriero-cavaliere-runico-scudo-runico";
const GIANT = "guerriero-cavaliere-runico-potenza-del-gigante", CURVING = "guerriero-arciere-arcano-tiro-curvo";
const FIELD = `${PSIONIC}-campo-protettivo`, STRIKE = `${PSIONIC}-colpo-psionico`, MOVING = `${PSIONIC}-movimento-telecinetico`;
const TELEKINETIC = "guerriero-guerriero-psionico-adepto-telecinetico", BULWARK = "guerriero-guerriero-psionico-baluardo-della-forza";
const PARRY = `${MASTER}-parata`;
const CHANNEL = `${ID}/embers-matched-visual`;
const clone = (value) => (value === undefined ? undefined : structuredClone(value));

globalThis.indexedDB = createVersionedIndexedDB();
globalThis.IDBKeyRange = versionedKeyRange;
globalThis.location = { pathname: "/background.html" };

const token = (tokenId, x, meta = {}) => ({
  id: tokenId, name: tokenId, type: "IMAGE", layer: "CHARACTER", visible: true, position: { x, y: 0 },
  image: { url: `https://assets.test/${tokenId}.png`, mime: "image/png", width: 300, height: 300 }, grid: { dpi: 300, offset: { x: 150, y: 150 } }, scale: { x: 1, y: 1 },
  metadata: { [META_KEY]: { hp: 40, hpMax: 40, conditions: { version: 2, instances: [] }, ...meta } },
});
const fighter = (tokenId, subclassId, enabledClassFeatureIds) => token(tokenId, 0, {
  attitude: "pc",
  initiativeCard: { classFeaturesConfigured: true, enabledClassFeatureIds, abilityModifiers: { str: 4, dex: 4, con: 3, int: 4 }, level: 20, ac: 18, spellbook: {},
    characterBuild: [{ classId: "guerriero", level: 20, subclassId }],
    quickActions: [{ id: "sword", label: "Spada", kind: "attack", range: "melee", components: [{ type: "slashing", formula: "1d8+4" }] },
      { version: 2, id: "bow", label: "Arco lungo", kind: "attack", targetMode: "selection", range: "ranged", components: [{ id: "c1", type: "piercing", formula: "1d8+4" }] }] },
  classFeatureState: { version: 1, resources: {}, instances: [] },
});
const SWUNG = ["attacco-minaccioso", "attacco-con-spinta", "attacco-disarmante", "attacco-con-spazzata", "incoraggiamento", "parata"];
// One square is 150 px: the ogre stands four squares from every Fighter, the goblin one, the wolf eight.
const scene = { metadata: { [`${ID}/state`]: { order: ["master", "ogre"], current: 0, round: 1 } }, items: [
  fighter("master", "guerriero-maestro-di-battaglia", [BREATH, SURGE, MASTER, ...SWUNG.map((name) => `${MASTER}-${name}`)]),
  fighter("archer", "guerriero-arciere-arcano", [ARROWS, CURVING, ...["afferrante", "ammaliante", "d-ombra", "esiliante", "indebolente", "esplosiva", "cercatrice", "perforante"].map(arrow)]),
  fighter("knight", "guerriero-cavaliere-runico", [RUNES, SHIELD, GIANT, ...["del-fuoco", "del-gelo", "della-pietra", "delle-nuvole", "delle-colline", "delle-tempeste"].map(rune)]),
  fighter("psi", "guerriero-guerriero-psionico", [PSIONIC, FIELD, STRIKE, MOVING, TELEKINETIC, BULWARK]),
  fighter("cavalier", "guerriero-cavaliere-errante", [BRAND, WARDING]),
  fighter("mystic", "guerriero-cavaliere-mistico", [BOND, CHARGE]),
  token("ogre", 600, { attitude: "enemy" }), token("goblin", 150, { attitude: "enemy" }), token("wolf", 1200, { attitude: "enemy" }),
  token("ally", -150, { attitude: "ally" }),
] };
let selection = [];
const channels = new Map();
const events = [];
const itemsFor = (ids) => scene.items.filter((item) => (typeof ids === "function" ? ids(item) : !Array.isArray(ids) || ids.includes(item.id))).map(clone);

mock.module("@owlbear-rodeo/sdk", { exports: {
  default: {
    onReady() {},
    player: { getRole: async () => "GM", getId: async () => "gm", getSelection: async () => selection },
    room: { id: "fighter-room", getMetadata: async () => ({}), setMetadata: async () => {} },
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

const { buildMatchedVisualEvent, layerHeight } = await import("../src/embersMatchedVisualCore.js");
const { emitMatchedClassFeatureVisual } = await import("../src/embersMatchedVisualRenderer.js");
const { activeMatchedVisualLifecycles } = await import("../src/embersVisualRehydrationCore.js");
const { featureDirections } = await import("../src/spellDirection.js");
const { isManualFeatureVisual, orderedFacts, placeRangeFeet, placedFeatureVisuals, repeatedFeatureVisual } = await import("../src/featureScores.js");
const effects = await import("../src/effectsMutations.js");
const historyOwner = await import("../src/historyOwner.js");
const { activateClassFeature, adjustClassFeatureResource, deactivateClassFeature, showClassFeatureVisual, placeClassFeatureVisual, placeTargetIds, useClassFeatureReaction } = await import("../src/classFeatureRuntime.js");
const { createPcAttackRuntime } = await import("../src/pcAttackExecution.js");
test.after(() => { effects.unmountEffectsMutationCoordinatorService(); historyOwner.unmountHistoryOwner(); });

const at = (tokenId, x, y = 75) => ({ id: tokenId, center: { x, y }, diameter: 150 });
const squares = (n) => at(`s${n}`, 75 + 150 * n);
const self = [at("hero", 75)];
const build = (feature, targets = [squares(2)], facts = {}, mode = "start", preview = null, caster = self[0]) => buildMatchedVisualEvent({
  spellId: feature, casterId: "hero", caster, targets, targetIds: targets.map((t) => t.id),
  eventId: "use", lifecycleId: "use", sceneDpi: 150, gridScale: { multiplier: 1.5, unit: "m" }, facts, mode, preview,
});
const saved = (outcome, ids = ["s2"]) => ({ outcomes: Object.fromEntries(ids.map((id) => [id, outcome])) });
const name = (layer) => layer.effect.asset.slice(5, -5);
const frame = (layer) => Math.round(layer.delay * 30 / 1000);
const clips = (event) => (event?.layers || []).map(name);
const lands = (layer) => Math.round((layer.delay + layer.effect.accentMs) * 30 / 1000);
// The clips with who they are on: the frame each starts at, and whether it stays.
const cast = (event) => event.layers.map((layer) => [name(layer), layer.targetId || layer.attachedTo, frame(layer), layer.persistent]);
const angle = (layer) => [Math.round(layer.rotation || 0), layer.mirror === true];
const until = async (ready, label = "") => { for (let i = 0; i < 400 && !ready(); i++) await new Promise((r) => setTimeout(r, 5)); assert.ok(ready(), label); };
const settle = () => new Promise((resolve) => setTimeout(resolve, 80));
const item = (tokenId) => scene.items.find((entry) => entry.id === tokenId);
const instances = (tokenId) => item(tokenId).metadata[META_KEY].classFeatureState.instances;
const edit = (tokenId, change) => { scene.items = scene.items.map((entry) => { if (entry.id !== tokenId) return entry;
  const copy = structuredClone(entry); change(copy.metadata[META_KEY]); return copy; }); };
const rested = (tokenId) => edit(tokenId, (value) => { value.classFeatureState = { version: 1, resources: {}, instances: [] }; value.conditions = { version: 2, instances: [] };
  value.hp = 40; value.tempHp = 0; delete value.pcAttackState; });
const fresh = (tokenId, picked = []) => { events.length = 0; selection = picked; for (const id of [tokenId, "ogre", "goblin", "wolf", "ally"]) rested(id); };
const turnOf = (order, round = 1) => { scene.metadata = { ...scene.metadata, [`${ID}/state`]: { order, current: 0, round } }; };

test("every Fighter feature has its approved clips in the catalog", async () => {
  const { CLASS_FEATURE_BY_ID, getClassFeatureDefinition } = await import("../src/classFeatureCatalog.js");
  const scores = featureDirections.filter((score) => /^(?:guerriero|talento-adepto-marziale)-/.test(score.id));
  assert.equal(scores.length, 48);
  const used = new Set();
  for (const score of scores) {
    assert.ok(CLASS_FEATURE_BY_ID.has(score.on || score.id) || getClassFeatureDefinition(score.id), score.id);
    for (const { clip } of score.phases) { used.add(clip); assert.ok(existsSync(new URL(`../public/vfx/${clip}.webm`, import.meta.url)), clip); }
  }
  assert.equal(used.size, 68);
  const phaseIds = featureDirections.flatMap((score) => score.phases.map((phase) => phase.id));
  assert.equal(new Set(phaseIds).size, phaseIds.length);
});

test("what the Fighter does to itself: one clip on it, whatever is selected", () => {
  const alone = { [SURGE]: "f-action-surge-A", [BREATH]: "f-second-wind-A", [SPIRIT]: "f-fighting-spirit-A", [UNDYING]: "f-indomitable-A", [SURVIVOR]: "f-survivor-A", [BOND]: "f-bonded-weapon-A",
    [rune("del-gelo")]: "f-rune-frost-A", [rune("delle-colline")]: "f-rune-hill-A" };
  for (const [feature, clip] of Object.entries(alone)) for (const targets of [[], self]) assert.deepEqual(cast(build(feature, targets)), [[clip, "caster", 0, false]], feature);
  assert.deepEqual([BREATH, SPIRIT, SURVIVOR, BOND, SURGE].map(isManualFeatureVisual), [true, true, true, true, false]);
});

test("the maneuvers: one gesture towards the creature, then what the save says", () => {
  const gesture = ["f-maneuver-A", "caster", 0, false];
  const swung = (id, targets, facts) => cast(build(id, targets, facts));
  for (const prefix of [MASTER, ADEPT, "tecnica-superiore"]) {
    assert.deepEqual(swung(`${prefix}-attacco-minaccioso`, undefined, saved("failed")), [gesture, ["f-blade-menace-A", "s2", 1, false], ["f-blade-menace-held-A", "s2", 35, true]]);
    assert.deepEqual(swung(`${prefix}-attacco-con-spinta`, undefined, saved("failed")), [gesture, ["f-pushing-A", "s2", 2, false]]);
    assert.deepEqual(swung(`${prefix}-attacco-disarmante`, undefined, saved("failed")), [gesture, ["f-disarming-A", "s2", 1, false]]);
    for (const slug of ["attacco-minaccioso", "attacco-con-spinta", "attacco-disarmante"]) assert.deepEqual(swung(`${prefix}-${slug}`, undefined, saved("passed")), [gesture], slug);
    assert.deepEqual(swung(`${prefix}-attacco-con-spazzata`, [squares(1), at("next", 225, 225)], { from: "s1" }), [gesture, ["f-sweeping-A", "next", 6, false]]);
    assert.deepEqual(swung(`${prefix}-incoraggiamento`), [["f-rallying-A", "s2", 0, false]]);
  }
  const [first, sweep] = build(`${MASTER}-attacco-con-spazzata`, [squares(1), at("next", 225, 225)], { from: "s1" }).layers;
  assert.deepEqual([angle(first), angle(sweep)], [[0, false], [90, false]], "towards the first, then from the first to the second");
  assert.ok(layerHeight(first) < layerHeight(sweep), "the blow over the gesture");
  const [, pushed] = build(`${MASTER}-attacco-con-spinta`, [at("up", 75, -225)], saved("failed", ["up"])).layers;
  assert.deepEqual(angle(pushed), [-90, false], "away from the Fighter");
});

test("the guards stand on whoever is protected, towards whoever struck", () => {
  const foe = at("foe", 75, -225), ally = at("ally", -75);
  for (const [feature, clip] of [[PARRY, "f-parry-A"], [`${ADEPT}-parata`, "f-parry-A"], [WARDING, "f-parry-A"], [SHIELD, "f-runic-shield-A"]]) {
    const [guard] = build(feature, [ally, foe], { fallen: "ally" }).layers;
    assert.deepEqual([name(guard), guard.targetId, angle(guard)[0]], [clip, "ally", Math.round(Math.atan2(-300, 150) * 180 / Math.PI)], feature);
    const right = build(feature, self, { fallen: "hero" }).layers;
    assert.deepEqual([right.length, right[0].targetId, angle(right[0])], [1, "hero", [0, false]], "nobody named: to the right");
  }
  assert.deepEqual(cast(build(FIELD, [ally, foe], { fallen: "ally" })), [["f-psi-field-leaves-A", "caster", 0, false], ["f-psi-field-A", "ally", 10, false]]);
  assert.deepEqual(cast(build(FIELD, [self[0], foe], { fallen: "hero" })), [["f-psi-field-A", "hero", 0, false]]);
  assert.deepEqual(cast(build(FIELD, self, { fallen: "hero" })), [["f-psi-field-A", "hero", 0, false]]);
});

test("the arrows: whatever the distance, each lands as its tip arrives", () => {
  const failed = (slug, n, facts = saved("failed", [`s${n}`])) => build(arrow(slug), [squares(n)], facts).layers;
  const near = failed("ammaliante", 2), far = failed("ammaliante", 24);
  for (const layers of [near, far]) assert.deepEqual(layers.map(name), ["f-arrow-leaves-A", "f-arrow-flies-A", "f-arrow-charm-A", "f-arrow-charm-held-A"]);
  assert.deepEqual([frame(near[1]), near[1].kind], [7, "target"]);
  // The tip arrives within the sixteen frames of the flight, sooner the nearer the creature is.
  for (const layers of [near, far]) {
    assert.ok(lands(layers[2]) >= 7 + 4 && lands(layers[2]) <= 7 + 16, String(lands(layers[2])));
    assert.equal(frame(layers[3]) - frame(layers[2]), 36, "the loop takes the opening's last pose");
  }
  assert.ok(lands(near[2]) < lands(far[2]));
  assert.deepEqual(failed("afferrante", 6, {}).map(name), ["f-arrow-leaves-A", "f-arrow-flies-A", "f-brambles-A", "f-brambles-held-A"], "no save: the brambles always take");
  for (const slug of ["ammaliante", "d-ombra", "indebolente", "esiliante"]) {
    const passed = build(arrow(slug), [squares(6)], saved("passed", ["s6"]));
    assert.deepEqual(clips(passed), ["f-arrow-leaves-A", "f-arrow-flies-A", "f-arrow-lands-A"], slug);
    assert.equal(lands(passed.layers[2]), lands(failed(slug, 6)[2]), "the same arrow, with or without its magic");
  }
  assert.deepEqual(clips(build(arrow("esiliante"), [squares(6)], {}, "end")), ["f-arrow-banish-back-A"]);
  assert.deepEqual(failed("esplosiva", 6, {}).map(name), ["f-arrow-leaves-A", "f-arrow-flies-A", "f-arrow-bursts-A"]);
  assert.deepEqual(failed("cercatrice", 6, {}).map(name), ["f-arrow-leaves-A", "f-arrow-curves-A", "f-arrow-seeks-A"]);
});

test("Piercing Arrow: one line of nine metres, or longer, and each creature struck as the arrow passes", () => {
  const row = build(arrow("perforante"), [squares(5), squares(1), squares(3)]).layers;
  assert.deepEqual(row.map(name), ["f-arrow-leaves-A", "f-arrow-flies-A", "f-arrow-pierces-A", "f-arrow-pierces-A", "f-arrow-pierces-A"]);
  assert.deepEqual([row[1].source, row[1].destination], [{ x: 75, y: 75 }, { x: 975, y: 75 }], "six squares");
  const when = Object.fromEntries(row.slice(2).map((layer) => [layer.targetId, lands(layer)]));
  assert.ok(when.s1 < when.s3 && when.s3 < when.s5, JSON.stringify(when));
  assert.equal(build(arrow("perforante"), [squares(9)]).layers[1].destination.x, 1425);
  const aslant = build(arrow("perforante"), [at("far", 75, 975), at("beside", 125, 525)]).layers;
  assert.deepEqual(aslant.slice(2).map((layer) => angle(layer)[0]), [90, 90], "all along the arrow, not each from the archer");
});

test("Curving Shot: from the one it missed to the new one", () => {
  const curved = build(CURVING, [squares(2), squares(7)], { from: "s2" });
  assert.deepEqual(clips(curved), ["f-arrow-curves-A", "f-arrow-lands-A"]);
  assert.deepEqual([curved.layers[0].source.x, curved.layers[0].destination.x, curved.layers[1].targetId], [375, 1125, "s7"]);
  assert.ok(lands(curved.layers[1]) > 4 && lands(curved.layers[1]) <= 22);
});

test("the runes: they light on the knight, then reach the creature", () => {
  const lit = (clip) => [clip, "caster", 0, false];
  assert.deepEqual(cast(build(rune("del-fuoco"), undefined, saved("failed"))), [lit("f-rune-fire-A"), ["f-shackles-A", "s2", 14, false], ["f-shackles-held-A", "s2", 48, true]]);
  assert.deepEqual(cast(build(rune("del-fuoco"), undefined, saved("passed"))), [lit("f-rune-fire-A")]);
  assert.deepEqual(cast(build(rune("della-pietra"), undefined, {affected:["s2"]})), [lit("f-rune-stone-A"), ["f-stone-dream-A", "s2", 16, false], ["f-stone-dream-held-A", "s2", 50, true]]);
  assert.deepEqual(cast(build(rune("della-pietra"))), [lit("f-rune-stone-A")]);
  assert.deepEqual(cast(build(rune("del-fuoco"))), [lit("f-rune-fire-A")]);
  assert.deepEqual(clips(build(arrow("ammaliante"))), ["f-arrow-leaves-A", "f-arrow-flies-A"]);
  assert.deepEqual(clips(build(MASTER+"-attacco-minaccioso")), ["f-maneuver-A"]);
  const score = { ordered: 3 }, [foe, struck, next] = [at("foe", 375), at("struck", 75, 375), at("next", 675)];
  assert.deepEqual([orderedFacts(score, "hero", ["foe", "struck", "next"]), orderedFacts(score, "hero", ["foe", "next"]), orderedFacts(score, "hero", ["foe"])],
    [{ before: "foe", from: "struck" }, { before: "foe", from: "hero" }, {}]);
  assert.deepEqual(cast(build(rune("delle-nuvole"), [foe, struck, next], { before: "foe", from: "struck" })), [lit("f-rune-cloud-A"), ["f-cloud-opens-A", "struck", 18, false], ["f-cloud-closes-A", "next", 18, false]]);
  assert.deepEqual(cast(build(rune("delle-nuvole"), [foe, next], { before: "foe", from: "hero" })), [lit("f-rune-cloud-A"), ["f-cloud-opens-A", "hero", 18, false], ["f-cloud-closes-A", "next", 18, false]]);
  assert.deepEqual(clips(build(rune("delle-nuvole"), [])), ["f-rune-cloud-A"], "nobody named: the rune alone");
});

test("Storm Rune: its lighting is the knight's secret, its omen everyone's", () => {
  const [secret, ...rest] = build(rune("delle-tempeste"), self).layers;
  assert.deepEqual([name(secret), secret.privateCaster, rest.length], ["f-rune-storm-A", true, 0]);
  const omen = build(rune("delle-tempeste"), [squares(3)], { cue: "roll" }).layers;
  assert.deepEqual(omen.map((layer) => [name(layer), layer.targetId, layer.privateCaster === true]), [["f-omen-A", "s3", false]]);
});

test("what stays: the brand, the bulwark on each creature chosen", () => {
  assert.deepEqual(cast(build(BRAND)), [["f-brand-A", "s2", 0, false], ["f-brand-held-A", "s2", 34, true]]);
  const bulwark = cast(build(BULWARK, [...self, squares(1), squares(2)]));
  assert.deepEqual(bulwark.filter(([, , , stays]) => !stays).map(([clip, on]) => [clip, on]), ["hero", "s1", "s2"].map((id) => ["f-psi-bulwark-A", id]));
  assert.deepEqual(bulwark.filter(([, , , stays]) => stays).map(([, on, start]) => [on, start]), [["hero", 34], ["s1", 34], ["s2", 34]]);
  assert.deepEqual(cast(build(STRIKE)), [["f-psi-strike-A", "s2", 0, false]]);
});

test("the places: the leap, the thrust and the two movements, with the token carried by the clip", () => {
  const preview = (from, to) => ({ start: to, origin: from, destination: to, type: "circle" });
  const goal = { x: 975, y: 75 };
  const charge = build(CHARGE, [], {}, "start", preview(self[0].center, goal)).layers;
  assert.deepEqual(charge.map((layer) => [name(layer), layer.center.x, frame(layer), angle(layer)[0]]), [["f-charge-leaves-A", 75, 0, 0], ["f-charge-lands-A", 975, 11, 0]]);
  const ogre = squares(4), down = { x: ogre.center.x, y: ogre.center.y + 450 };
  const moved = build(MOVING, [ogre], {}, "start", preview(ogre.center, down)).layers;
  assert.deepEqual(moved.map((layer) => [name(layer), frame(layer)]), [["f-psi-lifts-A", 0], ["f-psi-lands-A", 25]]);
  assert.deepEqual([angle(moved[0])[0], moved[0].slide], [90, { id: "s4", at: ogre.center, by: { x: 0, y: 450 }, from: 500, to: 29 * 1000 / 30 }]);
  const [leap, thrust] = placedFeatureVisuals(TELEKINETIC);
  const flown = build(leap.id, [], {}, "start", preview(self[0].center, goal)).layers;
  assert.deepEqual(flown.map((layer) => [name(layer), layer.center.x, frame(layer), layer.slide?.id || ""]), [["f-psi-lifts-A", 75, 0, "hero"], ["f-psi-lands-A", 975, 25, ""]]);
  const pushed = build(thrust.id, [ogre], {}, "start", preview(ogre.center, { x: ogre.center.x + 300, y: 75 })).layers;
  assert.deepEqual(pushed.map((layer) => [name(layer), layer.slide.from, layer.slide.to]), [["f-psi-thrust-A", 200, 800]]);
  assert.deepEqual([CHARGE, MOVING, leap.id, thrust.id].map((id) => placeRangeFeet(repeatedFeatureVisual(id))), [30, 30, 60, 10]);
  for (const id of [CHARGE, MOVING, leap.id, thrust.id]) assert.deepEqual(clips(build(id, [ogre])), [], "without a cell, nothing");
});

test("Giant's Might: a token with room grows, another keeps its size, and each ends as it was", () => {
  const large = { ...self[0], diameter: 300 };
  const grown = build(GIANT, self, { grown: true }).layers, kept = build(GIANT, self, { grown: false }).layers;
  assert.deepEqual([cast({ layers: grown }), cast({ layers: kept })], [[["f-giant-rises-A", "caster", 0, false], ["f-giant-held-A", "caster", 42, true]], [["f-giant-stays-A", "caster", 0, false], ["f-giant-held-A", "caster", 42, true]]]);
  assert.equal(grown[1].radius, kept[1].radius * 2, "the loop is already the size the token takes");
  assert.deepEqual([grown.every((layer) => layer.ownScale), kept.some((layer) => layer.ownScale)], [true, false]);
  assert.equal(build(GIANT, [large], {}, "start", null, large).layers.at(-1).radius, grown[1].radius, "found again on the large token: the same size");
  assert.deepEqual([clips(build(GIANT, [large], {}, "end", null, large)), clips(build(GIANT, self, {}, "end"))], [["f-giant-ends-A"], []]);
});

test("Giant's Might: where there is room, and the size and the square given back", async () => {
  const { giantCue, giantResize, giantRoom, giantWait, planTransformationTokenSizes, startingGiants, TRANSFORMATION_TOKEN_BEFORE_FIELD } = await import("../src/transformationTokenSizeCore.js");
  const put = (tokenId, x, y, scale = 1) => ({ ...token(tokenId, x), position: { x, y }, scale: { x: scale, y: scale } });
  const hero = put("hero", 75, 75);
  assert.deepEqual(giantRoom(hero, [hero], 150), { x: 150, y: 150 }, "the first corner of its square");
  assert.deepEqual(giantRoom(hero, [hero, put("right", 225, 75)], 150), { x: 0, y: 150 }, "somebody to the right: the other way");
  const around = [put("e", 225, 75), put("w", -75, 75)];
  assert.equal(giantRoom(hero, [hero, ...around], 150), null);
  assert.deepEqual(giantRoom(hero, [hero, ...around.map((entry) => ({ ...entry, visible: false }))], 150), { x: 150, y: 150 }, "what is hidden is not given away");
  assert.equal(giantRoom(put("hero", 150, 150, 2), [], 150), null, "large already");
  const now = 50_000;
  const state = (entry, createdAt, before) => ({ ...entry, metadata: { [META_KEY]: { ...entry.metadata[META_KEY], ...(before ? { [TRANSFORMATION_TOKEN_BEFORE_FIELD]: before } : {}),
    classFeatureState: { version: 1, resources: {}, instances: createdAt === null ? [] : [{ instanceId: "giant", featureId: GIANT, targetIds: ["hero"], createdAt }] } } } });
  assert.deepEqual(startingGiants([state(hero, now - 200)], META_KEY, now), [{ id: "hero", instanceId: "giant" }]);
  assert.deepEqual(startingGiants([state(hero, now - 60_000)], META_KEY, now), [], "under way when the scene opens: as the GM left it");
  const { before, cells, position } = giantResize(hero, { x: 150, y: 150 });
  assert.deepEqual([before, cells, position], [{ scale: { x: 1, y: 1 }, giant: { x: 75, y: 75 } }, 2, { x: 150, y: 150 }]);
  const large = put("hero", 450, 150, 2);
  assert.deepEqual(planTransformationTokenSizes([state(large, now, before)], META_KEY), { resize: [], restore: [], portrait: [] }, "it stays large while it lasts");
  assert.deepEqual(planTransformationTokenSizes([state(large, null, before)], META_KEY).restore, [{ id: "hero", scale: { x: 1, y: 1 }, giant: true, position: { x: 375, y: 75 } }],
    "then its own size, in the square it grew from, wherever it has gone");
  // The clips come after the pill: the size follows their own instant, on the host's clock.
  assert.deepEqual([giantCue({ spellId: GIANT, mode: "start", casterId: "hero", startAt: 9000 }), giantCue({ spellId: GIANT, mode: "end", casterId: "hero", startAt: 9500 }),
    giantCue({ spellId: GIANT, mode: "start", casterId: "hero" }), giantCue({ spellId: BOND, mode: "start", casterId: "hero", startAt: 9000 })],
  [{ tokenId: "hero", moment: "grows", at: 9000 }, { tokenId: "hero", moment: "ends", at: 9500 }, null, null]);
  assert.deepEqual(giantWait("grows", { now: 8700, cue: 9000 }), { ms: 900, cued: true }, "eighteen frames after the clips start");
  assert.deepEqual(giantWait("ends", { now: 9700, cue: 9500 }), { ms: 167, cued: true }, "eleven frames");
  assert.deepEqual(giantWait("grows", { now: 8700 }), { ms: 2450, cued: false }, "until the clips' event comes: waiting for it");
  assert.deepEqual(giantWait("grows", { now: 20_000, cue: 9000 }), { ms: 2450, cued: false }, "an old one is not this use's");
  assert.deepEqual([giantWait("grows"), giantWait("ends")], [{ ms: 600, cued: false }, { ms: 367, cued: false }], "with no host clock, from the pill");
});

test("from the sheet: the spent uses, the guards chosen on the map, the order of the blow", async () => {
  assert.equal(await historyOwner.mountHistoryOwner(), true);
  assert.equal(await effects.mountEffectsMutationCoordinatorService(), true);
  const shown = async (sourceId, picked, use) => {
    fresh(sourceId, picked);
    await use();
    await until(() => events.length === 1, sourceId);
    return [events[0].targetIds, clips(events[0])];
  };
  const { CLASS_FEATURE_BY_ID } = await import("../src/classFeatureCatalog.js");
  const spend = (sourceId, featureId) => () => adjustClassFeatureResource(sourceId, CLASS_FEATURE_BY_ID.get(featureId).resourceCosts[0].poolId, { delta: -1 }, { featureId });
  const use = (sourceId, featureId) => () => activateClassFeature({ sourceId, featureId });
  const show = (sourceId, featureId) => () => showClassFeatureVisual({ sourceId, featureId });
  assert.deepEqual((await shown("master", ["ogre"], spend("master", BREATH)))[1], ["f-second-wind-A"]);
  assert.deepEqual((await shown("master", [], use("master", SURGE)))[1], ["f-action-surge-A"]);
  assert.deepEqual(await shown("master", ["ogre"], use("master", PARRY)), [["master", "ogre"], ["f-parry-A"]]);
  assert.deepEqual(await shown("master", [], use("master", PARRY)), [["master"], ["f-parry-A"]]);
  assert.deepEqual(await shown("knight", ["ogre", "ally"], spend("knight", SHIELD)), [["ally", "ogre"], ["f-runic-shield-A"]], "the enemy struck, whatever the order");
  assert.deepEqual(await shown("knight", ["ogre"], spend("knight", SHIELD)), [["knight", "ogre"], ["f-runic-shield-A"]], "the enemy alone: the knight is protected");
  assert.deepEqual(await shown("knight", ["wolf", "ally", "goblin"], show("knight", rune("delle-nuvole"))), [["wolf", "ally", "goblin"], ["f-rune-cloud-A", "f-cloud-opens-A", "f-cloud-closes-A"]]);
  assert.deepEqual(events[0].layers.slice(1).map((layer) => layer.targetId), ["ally", "goblin"], "in the order they were selected, not the scene's");
  assert.deepEqual((await shown("knight", ["ogre", "goblin"], () => useClassFeatureReaction({ sourceId: "knight", featureId: rune("delle-nuvole") })))[0], ["ogre", "goblin"]);
  assert.deepEqual(events[0].layers.slice(1).map((layer) => layer.targetId || layer.attachedTo), ["knight", "goblin"]);
  assert.deepEqual((await shown("master", ["wolf", "ogre"], use("master", `${MASTER}-attacco-con-spazzata`)))[0], ["wolf", "ogre"]);
  assert.equal(events[0].layers.at(-1).targetId, "ogre");
  assert.deepEqual((await shown("archer", ["wolf", "ogre"], show("archer", CURVING)))[0], ["wolf", "ogre"]);
  assert.equal(events[0].layers[0].source.x, 1200, "from the wolf");
  fresh("archer", ["ogre"]);
  await assert.rejects(showClassFeatureVisual({ sourceId: "archer", featureId: CURVING }), /in quest'ordine/);
  assert.deepEqual(await shown("knight", ["goblin"], show("knight", rune("delle-tempeste"))), [["goblin"], ["f-omen-A"]]);
});

test("Giant's Might from the sheet: the clips say whether the token had room", async () => {
  fresh("knight");
  const previous = scene.metadata[`${ID}/state`];
  turnOf(["knight","ogre"]);
  const crowd = scene.items;
  await activateClassFeature({ sourceId: "knight", featureId: GIANT });
  await until(() => events.length === 1);
  assert.equal(clips(events[0])[0], "f-giant-stays-A", "other Fighters share its square");
  fresh("knight");
  scene.items = scene.items.filter((entry) => ["knight", "ogre"].includes(entry.id));
  await activateClassFeature({ sourceId: "knight", featureId: GIANT });
  await until(() => events.length === 1);
  assert.equal(clips(events[0])[0], "f-giant-rises-A");
  const { instanceId } = instances("knight")[0];
  assert.deepEqual(activeMatchedVisualLifecycles(scene.items, { isFeatureVisual: (id) => id === GIANT }).map((entry) => entry.lifecycleId), [instanceId]);
  events.length = 0;
  await deactivateClassFeature("knight", instanceId);
  await until(() => events.length === 1);
  assert.deepEqual([events[0].mode, events[0].lifecycleId], ["end", instanceId]);
  scene.items = crowd;
  scene.metadata[`${ID}/state`] = previous;
});

const attackWith = () => {
  const shown = [];
  const attacks = createPcAttackRuntime({ postDamage: async () => [], postTempHp: async () => {}, refreshLabels: async () => {}, emitFeature: async (event) => { shown.push(event); } });
  const strike = async (sourceId, actionId, outcome, activations = [], more = {}) => {
    shown.length = 0; fresh(sourceId); turnOf([sourceId, "ogre"]);
    const { sceneIdentity } = await attacks.getPcAttackPresentation(sourceId, actionId);
    await attacks.executePcAttack({ sourceId, actionId, targetId: "ogre", sceneIdentity, outcome, expectedDefenses: {}, expectedSecondaryDefenses: {}, expectedBurstDefenses: {},
      componentAmounts: outcome === "miss" ? {} : { c1: 1 }, riders: [], activations, ...more });
    await settle();
    return shown.map(({ featureId, targetIds, facts, impactIds }) => [featureId, targetIds, facts, impactIds]);
  };
  return { attacks, shown, strike };
};

test("R01 · Tecnica Superiore usa il dado proprio e conserva bersagli ed esiti della manovra", async () => {
  await historyOwner.mountHistoryOwner();
  await effects.mountEffectsMutationCoordinatorService();
  const {strike,shown}=attackWith();
  const id=slug=>"tecnica-superiore-"+slug;
  const choose=slug=>edit("master",meta=>{
    meta.initiativeCard.characterBuild=[{classId:"guerriero",level:5}];
    meta.initiativeCard.enabledClassFeatureIds=["guerriero-stile-di-combattimento-superior-technique",id(slug)];
    meta.initiativeCard.abilityModifiers.cha=2;
  });
  const original=structuredClone(item("master").metadata[META_KEY]);
  try {
    for (const slug of SWUNG.slice(0,4)) {
      choose(slug);
      const sweeping=slug==="attacco-con-spazzata";
      const move={id:id(slug),amount:5,type:"slashing",...(sweeping?{secondaryTargetId:"goblin"}:{saveOutcome:"failed"})};
      const [[featureId,targets,facts]]=await strike("master","sword","hit",[move]);
      assert.equal(featureId,id(slug));
      assert.deepEqual(targets,sweeping?["ogre","goblin"]:["ogre"]);
      // With “Sposta a mano” the player has requested no move on the map.
      // Only a failed Pushing Attack can ask the VTT to animate the portrait.
      assert.deepEqual(facts,sweeping?{from:"ogre"}:{
        outcomes:{ogre:"failed"},...(slug==="attacco-con-spinta"?{manualPush:"ogre"}:{})
      });
      const state=item("master").metadata[META_KEY].classFeatureState;
      assert.equal(state.resources["tecnica-superiore-dado-usi"].current,0);
      assert.equal(state.resources["talento-adepto-marziale-dado-usi"],undefined);
      if(slug==="attacco-minaccioso") {
        assert.equal(instances("master")[0].instanceId,shown[0].lifecycleId);
        await deactivateClassFeature("master",shown[0].lifecycleId);
        assert.equal(instances("master").length,0);
        await until(()=>events.length>0);
        assert.equal(events.at(-1).mode,"end");
      }
    }
    choose("incoraggiamento");
    fresh("master",["ogre"]);
    await activateClassFeature({sourceId:"master",featureId:id("incoraggiamento"),targetIds:["ally"],value:4});
    await until(()=>events.length===1);
    assert.deepEqual([events[0].targetIds,clips(events[0])],[["ally"],["f-rallying-A"]]);
  } finally { edit("master",meta=>Object.assign(meta,original)); }
});

test("Goading and Distracting Attack follow the console's applied effect, for either fighting style", async () => {
  const { strike, shown } = attackWith();
  const old = structuredClone(item("master").metadata[META_KEY]);
  try {
    for (const prefix of [MASTER, "tecnica-superiore"]) {
      for (const [slug, saveOutcome] of [["attacco-adescante","passed"],["attacco-adescante","failed"],["colpo-distraente",""]]) {
        const id = prefix + "-" + slug;
        edit("master",meta => {
          meta.initiativeCard.enabledClassFeatureIds = [prefix === MASTER ? MASTER : "guerriero-stile-di-combattimento-superior-technique", id];
          meta.initiativeCard.abilityModifiers.cha = 2;
        });
        const move = { id, amount: 5, type: "slashing", ...(saveOutcome ? { saveOutcome } : {}) };
        const sent = await strike("master","sword","hit",[move]);
        const landed = saveOutcome !== "passed";
        assert.deepEqual(sent,[[id,["ogre"],{ swing:true, landed },["ogre"]]],id);
        const pill = item("ogre").metadata[META_KEY].conditions.instances.find(c => c.effectId === id);
        assert.equal(!!pill, landed, id);
        if (pill) assert.equal(pill.parentEffectId,shown[0].lifecycleId);
      }
    }
  } finally { edit("master",meta => Object.assign(meta,old)); }
});

test("from the console: the save's outcome, the second creature, the burst, the arrows with no attack roll", async () => {
  const { attacks, shown, strike } = attackWith();
  const menacing = `${MASTER}-attacco-minaccioso`, sweeping = `${MASTER}-attacco-con-spazzata`;
  const die = (id, saveOutcome, more = {}) => [{ id, type: "slashing", amount: 5, ...(saveOutcome ? { saveOutcome } : {}), ...more }];
  assert.deepEqual(await strike("master", "sword", "hit", die(menacing, "failed")), [[menacing, ["ogre"], { outcomes: { ogre: "failed" } }, ["ogre"]]]);
  const { lifecycleId } = shown[0];
  assert.deepEqual(activeMatchedVisualLifecycles(scene.items, { isFeatureVisual: (id) => id === menacing }).map((entry) => [entry.lifecycleId, [...entry.targetIds]]), [[lifecycleId, ["ogre"]]],
    "the loop is the one whoever reloads finds again");
  assert.deepEqual(await strike("master", "sword", "hit", die(menacing, "passed")), [[menacing, ["ogre"], { outcomes: { ogre: "passed" } }, ["ogre"]]]);
  assert.deepEqual(await strike("master", "sword", "hit", die(sweeping, "", { secondaryTargetId: "goblin" })), [[sweeping, ["ogre", "goblin"], { from: "ogre" }, ["ogre", "goblin"]]]);
  assert.deepEqual(await strike("archer", "bow", "hit", die(arrow("esplosiva"), "", { type: "force", burstTargetIds: ["goblin"] })), [[arrow("esplosiva"), ["ogre"], undefined, ["ogre", "goblin"]]]);
  assert.deepEqual(await strike("archer", "bow", "hit", die(arrow("ammaliante"), "failed", { type: "psychic" })), [[arrow("ammaliante"), ["ogre"], { outcomes: { ogre: "failed" } }, ["ogre"]]]);
  assert.deepEqual(await strike("archer", "bow", "hit", die(arrow("indebolente"), "passed", { type: "necrotic" })), [[arrow("indebolente"), ["ogre"], { outcomes: { ogre: "passed" } }, ["ogre"]]], "a save passed: the arrow alone");
  assert.deepEqual(await strike("archer", "bow", "miss"), []);
  const seeking = arrow("cercatrice");
  for (const outcome of ["failed", "passed"]) assert.deepEqual(await strike("archer", "bow", outcome, [], { attackMode: seeking, modeAmount: 4 }), [[seeking, ["ogre"], undefined, ["ogre"]]], outcome);
  shown.length = 0; fresh("archer"); turnOf(["archer", "ogre"]);
  const { sceneIdentity, action } = await attacks.getPcAttackPresentation("archer", "bow");
  await attacks.executePcAttackArea({ sourceId: "archer", actionId: "bow", attackMode: arrow("perforante"), expectedAction: action, sceneIdentity, modeAmount: 4, componentAmounts: { c1: 5 },
    members: [{ targetId: "ogre", outcome: "failed" }, { targetId: "goblin", outcome: "passed" }], expectedDefenses: { ogre: [], goblin: [] }, attackInstanceId: "lane" });
  await settle();
  assert.deepEqual(shown.map(({ featureId, targetIds, impactIds }) => [featureId, targetIds, impactIds]), [[arrow("perforante"), ["ogre", "goblin"], ["ogre", "goblin"]]]);
});

test("V04 · an accent leaves the main contact to the maneuver, once", async () => {
  const { strike } = attackWith();
  const original = structuredClone(item("master").metadata[META_KEY]);
  const blessed = "chierico-colpi-benedetti";
  const maneuver = MASTER + "-attacco-con-spinta";
  try {
    edit("master", meta => {
      const card = meta.initiativeCard;
      card.characterBuild[0].level = 4;
      card.characterBuild.push({classId:"chierico",level:14,subclassId:"chierico-dominio-della-vita"});
      card.enabledClassFeatureIds.push(blessed, "chierico-dominio-della-vita-colpo-divino");
      card.abilityModifiers.wis = 3;
    });
    const sent = await strike("master", "sword", "hit",
      [{id:maneuver, amount:5, type:"slashing", saveOutcome:"failed"}],
      {riders:[{id:blessed, amount:5, type:"radiant"}]});
    assert.deepEqual(sent.map(([id,,,impacts]) => [id, impacts]), [[blessed, undefined], [maneuver, ["ogre"]]]);
  } finally { edit("master", meta => Object.assign(meta, original)); }
});

test("V05 · missing saves stop the attack before any feature visual", async () => {
  const { strike, shown } = attackWith();
  const cases = [
    ["archer", "bow", arrow("ammaliante"), "psychic"],
    ["archer", "bow", arrow("d-ombra"), "psychic"],
    ["archer", "bow", arrow("esiliante"), "force"],
    ["archer", "bow", arrow("indebolente"), "necrotic"],
    ["knight", "sword", rune("del-fuoco"), "fire"],
    ...SWUNG.slice(0, 3).map(slug => ["master", "sword", `${MASTER}-${slug}`, "slashing"]),
  ];
  for (const [source, action, id, type] of cases) {
    const activation = { id, type, amount: 5, ...(id === arrow("ammaliante") ? { allyId: "ally" } : {}) };
    await assert.rejects(strike(source, action, "hit", [activation]), /esito del tiro salvezza/, id);
    assert.deepEqual(shown, [], id);
  }
});

test("each creature takes its colour as its own clip lands", async () => {
  fresh("archer");
  const sent = (featureId, targetIds, facts) => emitMatchedClassFeatureVisual({ featureId, casterId: "archer", targetIds, eventId: `e-${featureId}`, lifecycleId: `e-${featureId}`, facts });
  const lane = await sent(arrow("perforante"), ["wolf", "goblin"]);
  assert.ok(lane.contacts.goblin < lane.contacts.wolf && lane.contactMs === lane.contacts.wolf, JSON.stringify(lane));
  const burst = await sent(arrow("esplosiva"), ["ogre"]);
  assert.deepEqual([Object.keys(burst.contacts), burst.contactMs], [["ogre"], burst.contacts.ogre], "those around with the one it hit");
  const sweep = await sent(`${MASTER}-attacco-con-spazzata`, ["ogre", "wolf"], { from: "ogre" });
  assert.deepEqual([Math.round(sweep.contacts.wolf * 30 / 1000), sweep.contactMs], [11, undefined], "the first creature with the maneuver's gesture");
  const { featureImpactTimings } = await import("../src/consoleImpactCore.js");
  assert.deepEqual(featureImpactTimings(["ogre", "wolf"], 1000, { strike: "target", phases: [{ accent: 6 }] }, null, { wolf: 367 }), [{ tokenId: "ogre", at: 1200 }, { tokenId: "wolf", at: 1367 }]);
  assert.equal((await sent(`${MASTER}-attacco-con-spinta`, ["ogre"], { outcomes: { ogre: "failed" } })).contacts, undefined, "the others as before");
  const fire = (outcome) => sent(rune("del-fuoco"), ["ogre"], { outcomes: { ogre: outcome } }).then((result) => result.contacts?.ogre);
  assert.deepEqual([Math.round(await fire("failed") * 30 / 1000), await fire("passed")], [27, undefined], "the shackles close at 27; else the rune's own 15");
});

test("the reactions that lower the damage: on whoever is protected, towards whoever struck", async () => {
  const { damageReactionVisuals } = await import("../src/partyResults.js");
  const { reactionVisualTargetIds } = await import("../src/reactionPromptView.js");
  const record = (reactionId, id, reactorId) => ({ id, reactionId, reactorId, amount: 5 });
  assert.deepEqual(damageReactionVisuals([record("parry-maneuver", "master", "master"), record("protective-field", "ally", "psi")], "ogre", "cmd"), [
    { featureId: PARRY, casterId: "master", targetIds: ["master", "ogre"], eventId: "cmd:parry-maneuver:master:master", facts: { fallen: "master" } },
    { featureId: FIELD, casterId: "psi", targetIds: ["ally", "ogre"], eventId: "cmd:protective-field:psi:ally", facts: { fallen: "ally" } }]);
  assert.deepEqual(damageReactionVisuals([record("warding-maneuver", "ally", "cavalier")], "", "cmd")[0].targetIds, ["ally"]);
  const candidate = (featureId) => ({ featureId, reactorId: "knight", protectedId: "ally" });
  assert.deepEqual([reactionVisualTargetIds(candidate(SHIELD), "ogre"), reactionVisualTargetIds(candidate("other"), "ogre")], [["ally", "ogre"], ["ally"]]);
});

test("the tokens go where the clips take them", async () => {
  const [leap, thrust] = placedFeatureVisuals(TELEKINETIC);
  const home = scene.items;
  const go = async (sourceId, featureId, picked, position, moved) => {
    fresh(sourceId, picked);
    if (sourceId==="psi") {
      turnOf([sourceId,"ogre"]);
      edit(sourceId,m=>{m.initiativeCard.speed=6;});
    }
    if (featureId===CHARGE) {
      turnOf([sourceId,"ogre"]);
      edit(sourceId,m=>{m.pcAttackState={version:1,monkTurn:{turnKey:"1:0:mystic",surge:true,attacks:0}};});
    }
    const targetIds = await placeTargetIds(sourceId, featureId);
    await placeClassFeatureVisual({ sourceId, featureId, position, targetIds });
    await until(() => item(moved).position.x === position.x && item(moved).position.y === position.y && item(moved).visible, featureId);
  };
  await go("mystic", CHARGE, [], { x: 300, y: 300 }, "mystic");
  assert.equal(item("mystic").metadata[META_KEY].pcAttackState.monkTurn.arcaneCharge,true);
  await go("psi", MOVING, ["ogre"], { x: 600, y: 450 }, "ogre");
  const resources=()=>item("psi").metadata[META_KEY].classFeatureState.resources;
  const move=(id,x,y=450)=>placeClassFeatureVisual({sourceId:"psi",featureId:MOVING,position:{x,y},targetIds:[id]});
  assert.equal(resources()[MOVING+"-usi"].current,0);
  await assert.rejects(move("wolf",1350,0),/9 m/);
  await assert.rejects(move("psi",150,0));
  await assert.rejects(move("ogre",1650),/9 m/);
  assert.ok(!resources()[PSIONIC+"-usi"]);
  await move("ogre",750);
  await until(()=>item("ogre").position.x===750,"secondo movimento");
  assert.equal(resources()[PSIONIC+"-usi"].current,11);
  await assert.rejects(placeClassFeatureVisual({sourceId:"psi",featureId:leap.id,position:{x:0,y:1350}}),/12 m/);
  await go("psi", leap.id, [], { x: 0, y: 900 }, "psi");
  const user=item("psi").metadata[META_KEY];
  assert.equal(user.pcAttackState.monkTurn.bonus,"leap");
  assert.equal(resources()[leap.id+"-usi"].current,0);
  const grant=user.conditions.instances.find(c=>c.effectId===leap.id);
  assert.equal(grant.expiry.mode,"turn-end");
  const {resolveConditionSpeed}=await import("../src/conditionSpeedCore.js");
  assert.equal(resolveConditionSpeed(6,[grant],[],"fly").speedMeters,12);
  await assert.rejects(placeClassFeatureVisual({sourceId:"psi",featureId:leap.id,position:{x:0,y:750}}),/bonus/i);
  await assert.rejects(placeClassFeatureVisual({sourceId:"psi",featureId:thrust.id,targetIds:["goblin"],position:{x:600,y:0}}),/3 m/);
  await go("psi", thrust.id, ["goblin"], { x: 450, y: 0 }, "goblin");
  scene.items = home;
  selection = [];
  await assert.rejects(placeTargetIds("psi", MOVING), /Seleziona/);
});
