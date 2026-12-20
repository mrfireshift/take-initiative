// The approved fire spells (INT-19 of the VFX studio): which clip, where, when, and what never shows.
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import test from "node:test";
import { ID } from "../src/constants.js";
import { buildMatchedVisualEvent, matchedVisualAssetUrls, matchedVisualLayerPlan } from "../src/embersMatchedVisualCore.js";
import { fireballVideoPlan } from "../src/fireballVisualCore.js";
import { fireScores } from "../src/fireScores.js";
import { emberCount, emberTurn } from "../src/fireLayers.js";
import { spellDirections } from "../src/spellDirection.js";
import { elementTint } from "../src/elementScores.js";
import { hitReactions } from "../src/animationReactionCore.js";
import { confirmedVisual, elementAction, fireShieldVisual, manualVisuals, reminderVisual } from "../src/partySecondary.js";
import { areaVisualFacts } from "../src/partyResults.js";
import { activeMatchedVisualLifecycles, rehydrationLayers } from "../src/embersVisualRehydrationCore.js";

const META = `${ID}/meta`, SPELLS = `${ID}/spells`;
const at = (id, x, y = 75) => ({ id, center: { x, y }, diameter: 150 });
const caster = at("caster", 75), ogre = at("ogre", 975), wolf = at("wolf", 975, 375), rat = at("rat", 1500);
const build = (spellId, { targets = [ogre], facts = {}, preview = null, mode = "start", zoneId = "", placementChoice = "" } = {}) => buildMatchedVisualEvent({
  spellId, casterId: "caster", caster, targets, targetIds: targets.map((t) => t.id), eventId: "cast", lifecycleId: "cast",
  sceneDpi: 150, gridScale: { multiplier: 1.5, unit: "m" }, facts, preview, mode, zoneId, placementChoice });
const name = (layer) => layer.effect.asset.slice(5, -7).replace(/^fire-/, "");
const clips = (event) => (event?.layers || []).map(name);
const frame = (layer) => Math.round(layer.delay * 30 / 1000);
const staged = (event) => event.layers.map((layer) => [name(layer), frame(layer)]);
const circle = (x, y, radius) => ({ type: "circle", start: { x, y }, end: { x: x + radius, y }, radius, dpi: 150 });
const square = (x, y, side) => ({ type: "square", start: { x, y }, end: { x: x + side, y: y + side }, dpi: 150 });
const line = (x, y, length) => ({ type: "line", start: { x, y }, end: { x: x + length, y }, dpi: 150 });
const drawn = (layer) => { const plan = matchedVisualLayerPlan(layer, 150); return [plan.width, plan.height].map((px) => Math.round(px * plan.scale / layer.effect.dpi * 100) / 100); };

test("the approved fire spells: every clip on disk is used, every clip used is on disk, none of the old ones left", () => {
  assert.equal(fireScores.length, 26);
  const used = new Set(spellDirections.flatMap((score) => score.phases.map((p) => p.clip)).filter((clip) => clip.startsWith("fire-")));
  const ball = fireballVideoPlan({ center: { x: 0, y: 0 }, source: { x: 900, y: 0 }, radius: 600, dpi: 150 });
  for (const { url } of [ball.beam, ball.explosion]) used.add(url.slice(5, -5));
  const disk = readdirSync(new URL("../public/vfx/", import.meta.url)).filter((file) => file.startsWith("fire-")).map((file) => file.slice(0, -5));
  assert.equal(disk.length, 100);
  assert.deepEqual([...used].sort(), disk.sort());
  assert.ok(!matchedVisualAssetUrls().some((url) => /BurningHands|FlamingSphere|ScorchingRay|WallOfFire|FireBolt|Fireball|Bonfire/i.test(url)));
  for (const score of fireScores) if (!["faerie-fire", "continual-flame"].includes(score.id)) assert.notEqual(elementTint(score.id), "#ffffff", score.id);
});

test("every area is drawn at its true size in squares, what lies on the ground under the tokens", () => {
  const cases = { "burning-hands": [line(150, 75, 450), "mani-soffio", [5, 5], "ATTACHMENT"], "xanathar-vampa-di-aganazzar": [line(150, 75, 900), "vampa-linea", [8, 2], "ATTACHMENT"],
    "flame-strike": [circle(900, 900, 300), "infuocato", [6.4, 6.4], "ATTACHMENT"], "incendiary-cloud": [circle(900, 900, 600), "nube-ciclo", [10.6, 10.6], "DRAWING"],
    "flaming-sphere": [square(600, 0, 150), "sfera-ciclo", [2.6, 2.6], "DRAWING"], "xanathar-creare-falo": [square(600, 0, 150), "falo-ciclo", [3, 3], "DRAWING"],
    "faerie-fire": [square(600, 0, 600), "luminescenza-pulviscolo", [4.8, 4.8], "ATTACHMENT"] };
  for (const [spellId, [preview, clip, size, where]] of Object.entries(cases)) {
    const layer = build(spellId, { preview, zoneId: "z" }).layers.find((entry) => name(entry) === clip);
    assert.deepEqual([drawn(layer), layer.layer], [size, where], spellId);
    assert.ok(!clips(build(spellId)).includes(clip), `${spellId}: nothing without its place`);
  }
});

test("a fire that lasts catches, then its loop starts from its own first frame, and it goes out with a clip of its own", () => {
  assert.deepEqual(staged(build("heat-metal")), [["metallo-accensione", 0], ["metallo-ciclo", 30]]);
  assert.deepEqual(clips(build("heat-metal", { mode: "end" })), ["metallo-fine"]);
  assert.deepEqual(staged(build("xanathar-creare-falo", { preview: square(900, 0, 150), zoneId: "z" })), [["falo-accensione", 0], ["falo-ciclo", 52]]);
  for (const id of ["xanathar-immolazione", "fire-shield", "xanathar-investitura-della-fiamma", "flame-blade", "heat-metal", "continual-flame", "produce-flame"]) {
    const event = build(id, { facts: {} }), [loop] = event.layers.filter((layer) => layer.persistent);
    assert.equal(event.layers.filter((layer) => layer.persistent).length, 1, id);
    assert.equal(Math.round(loop.offsetMs), 4000, `${id}: from its first frame`);
    assert.deepEqual(loop.struck, [], id);
    assert.equal(build(id, { mode: "end" }).layers.length, 1, id);
    assert.deepEqual(rehydrationLayers(event.layers).map(name), [name(loop)], id);
  }
});

test("a zone's last clip belongs to its loop: it never plays at the end of the spell", () => {
  for (const [id, preview, placementChoice, fine] of [["flaming-sphere", square(600, 0, 150), "", "sfera-fine"], ["xanathar-creare-falo", square(600, 0, 150), "", "falo-fine"],
    ["wall-of-fire", line(0, 0, 1800), "line-hot-left", "muro-fine"], ["wall-of-fire", circle(900, 900, 300), "ring-hot-inside", "anello-dentro-fine"],
    ["wall-of-fire", circle(900, 900, 300), "ring-hot-outside", "anello-fuori-fine"], ["incendiary-cloud", circle(900, 900, 600), "", "nube-fine"],
    ["xanathar-pirotecnica", circle(900, 900, 300), "smoke", "fumo-fine"]]) {
    const loop = build(id, { preview, placementChoice, zoneId: "z", targets: [] }).layers.find((layer) => layer.outro);
    assert.equal(name({ effect: loop.outro.effect }), fine);
    assert.equal(loop.attachedTo, "zone");
    assert.deepEqual(clips(build(id, { preview, placementChoice, zoneId: "z", targets: [], mode: "end" })), [], id);
  }
});

test("what overlaps has an order of its own: a blow above what burns, an explosion above its seal, a trail under the sphere", () => {
  const heights = (event) => Object.fromEntries(event.layers.map((layer) => [name(layer), layer.z || 0]));
  for (const score of fireScores) {
    const shots = score.phases.filter((p) => p.phase !== "loop" && p.cue !== "trail").map((p) => p.z);
    assert.deepEqual(shots, [...new Set(shots)].sort((a, b) => a - b), score.id);
    assert.ok(shots.every((z) => z > 0) && score.phases.every((p) => p.phase !== "loop" || !p.z), score.id);
  }
  const bolt = heights(build("fire-bolt", { facts: { outcomes: { ogre: "hit" } } }));
  assert.ok(bolt["dardo-colpo"] > bolt["dardo-volo"]);
  const glyph = heights(build("glyph-of-warding", { targets: [], preview: circle(600, 600, 600), facts: { cue: "fire" } }));
  assert.ok(glyph["palla-scoppio"] > glyph["v-glyph-seal"]);
  const trail = build("flaming-sphere", { targets: [], facts: { cue: "trail", from: { x: 75, y: 75 }, to: { x: 975, y: 75 } } });
  assert.ok(trail.layers[0].z < 0);
});

test("bolts and rays: each goes to its own target, what misses goes wide and lights nobody", () => {
  assert.deepEqual(staged(build("fire-bolt", { facts: { outcomes: { ogre: "hit" } } })), [["dardo-volo", 0], ["dardo-colpo", 8]]);
  const miss = build("fire-bolt", { facts: { outcomes: { ogre: "miss" } } });
  assert.deepEqual(clips(miss), ["dardo-volo"]);
  assert.ok(Math.abs(miss.layers[0].flight.to.y - ogre.center.y) > 60);
  const rays = build("scorching-ray", { targets: [ogre, wolf, rat], facts: {} });
  assert.deepEqual(rays.layers.filter((l) => l.kind === "target").map((l) => [name(l), l.targetId, frame(l)]), [["rovente-1", "ogre", 0], ["rovente-2", "wolf", 4], ["rovente-3", "rat", 8]]);
  assert.equal(build("scorching-ray", { facts: { slotLevel: 4 } }).layers.filter((l) => l.kind === "target").length, 5);
  // One attack of the console: its own ray, alone.
  assert.deepEqual(staged(build("scorching-ray", { facts: { ray: 1, outcomes: { ogre: "hit" } } })), [["rovente-2", 0], ["dardo-colpo", 3]]);
  assert.deepEqual(clips(build("scorching-ray", { facts: { ray: 2, outcomes: { ogre: "miss" } } })), ["rovente-3"]);
  assert.equal(areaVisualFacts({ spell: { id: "scorching-ray" }, command: { spell: { slotLevel: 3 } } }).slotLevel, 3);
  assert.equal(areaVisualFacts({ spell: { id: "fire-storm" }, command: { spell: { slotLevel: 7 } } }).slotLevel, undefined);
});

test("a save decides what burns", () => {
  assert.deepEqual(clips(build("xanathar-immolazione", { facts: { outcomes: { ogre: "failed" } } })), ["immolazione-accensione", "immolazione-ciclo"]);
  assert.deepEqual(clips(build("xanathar-immolazione", { facts: { outcomes: { ogre: "passed" } } })), ["dardo-colpo"]);
  const faerie = build("faerie-fire", { targets: [ogre, wolf], preview: square(600, 0, 600), facts: { outcomes: { ogre: "passed", wolf: "failed" } } });
  assert.deepEqual(faerie.layers.slice(1).map((l) => [name(l), l.targetId]), [["luminescenza-bordo", "wolf"], ["v-faerie-outline", "wolf"]]);
  assert.equal(frame(faerie.layers[2]) - frame(faerie.layers[1]), 36, "the app's outline takes over as its edge is lit");
  assert.deepEqual(clips(build("faerie-fire", { mode: "end" })), ["luminescenza-bordo-fine"]);
});

test("Wall of Fire burns on the side chosen, and stretches with its length", () => {
  const wall = (placementChoice, length = 1800) => build("wall-of-fire", { targets: [], preview: line(0, 0, length), placementChoice, zoneId: "z" }).layers[0];
  const left = wall("line-hot-left"), right = wall("line-hot-right");
  assert.deepEqual([left.center, left.rotation, left.mirror], [{ x: 900, y: 75 }, 0, undefined]);
  assert.deepEqual([right.center, right.rotation, right.mirror], [{ x: 900, y: 75 }, 180, true]);
  assert.deepEqual(drawn(wall("line-hot-left", 900)), [7, 2.5]);
  assert.deepEqual(clips(build("wall-of-fire", { targets: [], preview: circle(900, 900, 300), placementChoice: "ring-hot-outside", zoneId: "z" })), ["anello-fuori-accensione", "anello-fuori-ciclo"]);
});

test("the shape chosen at the cast: Fire Shield's two fires, Pyrotechnics' two effects", () => {
  for (const [placementChoice, kind] of [["warm", "caldo"], ["chill", "freddo"], ["", "caldo"]]) {
    assert.deepEqual(clips(build("fire-shield", { placementChoice })), [`scudo-${kind}-accensione`, `scudo-${kind}-ciclo`]);
    assert.deepEqual(clips(build("fire-shield", { placementChoice, mode: "end" })), [`scudo-${kind}-fine`]);
    assert.deepEqual(clips(build("fire-shield", { placementChoice, facts: { cue: "lash" } })), [`scudo-${kind}-scatto`]);
  }
  const show = (placementChoice) => staged(build("xanathar-pirotecnica", { preview: circle(900, 900, 300), placementChoice, zoneId: "z" }));
  assert.deepEqual(show("fireworks"), [["pirotecnica-spegnimento", 0], ["pirotecnica-scintille", 17]]);
  assert.deepEqual(show("smoke"), [["pirotecnica-spegnimento", 0], ["fumo-comparsa", 16], ["fumo-ciclo", 76], ["fumo-veli", 76]]);
});

test("several areas in one cast: a flame for each cube, a meteor for each point, one hit for each creature", () => {
  const storm = build("fire-storm", { preview: { ...square(0, 0, 300), areas: [0, 1, 2, 3, 4].map((i) => square(i * 300, 0, 300)) } });
  assert.deepEqual(storm.layers.map((l) => l.center.x).sort((a, b) => a - b), [150, 450, 750, 1050, 1350]);
  assert.deepEqual(storm.layers.filter((l) => l.struck.length).map((l) => l.center.x), [750], "from the middle outwards");
  const swarm = build("meteor-swarm", { preview: { ...circle(0, 900, 1200), areas: [0, 1, 2, 3].map((i) => circle(i * 3000, 900, 1200)) } });
  const craters = swarm.layers.filter((l) => name(l).startsWith("sciame-impatto"));
  assert.deepEqual(craters.map((l) => [name(l), l.center.x, frame(l), l.struck]), [["sciame-impatto-1", 0, 11, ["ogre"]], ["sciame-impatto-2", 3000, 24, []], ["sciame-impatto-3", 6000, 33, []], ["sciame-impatto-4", 9000, 49, []]]);
  assert.deepEqual(drawn(craters[0]), [21, 21]);
  assert.equal(swarm.layers.filter((l) => name(l) === "sciame-caduta").length, 4);
});

test("Delayed Blast Fireball: the ray leaves a pearl; it bursts later, from the pearl that tightens", () => {
  const preview = circle(900, 900, 600);
  const cast = build("delayed-blast-fireball", { preview, zoneId: "z" });
  assert.deepEqual(staged(cast), [["palla-raggio", 0], ["ritardata-perla-accensione", 4], ["ritardata-perla-ciclo", 34]]);
  assert.ok(cast.layers.every((l) => !l.struck.length), "nobody burns yet");
  const blast = build("delayed-blast-fireball", { preview, facts: { cue: "blast" } });
  assert.deepEqual(staged(blast), [["ritardata-perla-stringe", 0], ["ritardata-scoppio", 63]]);
  assert.deepEqual(hitReactions({ layer: blast.layers[1], playAt: 0 }).map(({ tokenId, at: when }) => [tokenId, Math.round(when * 30 / 1000)]), [["ogre", 11]]);
});

test("Melf's embers: six at the third level, two more for each slot above; the one thrown leaves its place", () => {
  assert.deepEqual([3, 4, 5].map(emberCount), [6, 8, 10]);
  const cast = build("xanathar-minuscole-meteore-di-melf", { targets: [], preview: circle(900, 900, 150), facts: { slotLevel: 3 } });
  const loops = cast.layers.filter((l) => l.persistent);
  assert.deepEqual(loops.map((l) => l.ember), [0, 1, 2, 3, 4]);
  assert.equal(new Set(loops.map((l) => l.rotation)).size, 5);
  assert.equal(cast.layers.filter((l) => name(l) === "melf-brace-accensione").length, 6, "the first thrown is lit too");
  const thrown = build("xanathar-minuscole-meteore-di-melf", { preview: circle(900, 75, 150), facts: { cue: "meteor", of: "cast" } });
  assert.deepEqual(staged(thrown), [["dardo-volo", 0], ["melf-scoppio", 8]]);
  assert.deepEqual([thrown.layers[0].release, thrown.layers[0].of], [0, "cast"]);
  assert.equal(build("xanathar-minuscole-meteore-di-melf", { targets: [], facts: { embers: 2 } }).layers.filter((l) => l.persistent).length, 2);
  assert.ok(Math.abs(emberTurn(1) - 60) < 12);
});

test("Searing Smite: the creature keeps burning; its turns flare, its end goes out on it and never on the caster", () => {
  const id = "phb2014-punizione-incandescente";
  const hit = build(id, { facts: { cue: "hit", range: "melee", outcomes: { ogre: "failed" } } });
  assert.deepEqual(staged(hit), [["v-smite-swing", 0], ["dardo-colpo", 9], ["punizione-accensione", 10], ["punizione-ciclo", 40]]);
  assert.deepEqual(clips(build(id, { facts: { cue: "flare" } })), ["punizione-vampata"]);
  assert.deepEqual(clips(build(id, { mode: "end" })), ["punizione-fine"]);
  assert.deepEqual(clips(build(id, { mode: "end", targets: [{ ...caster }] })), []);
});

test("Control Flames shows on the flame chosen what was done to it, then goes out; the cast alone shows nothing", () => {
  const show = (cue) => build("xanathar-controllare-fiamme", { facts: { cue } });
  assert.equal(show(""), null);
  assert.deepEqual(["extend", "swell", "douse", "shape"].map((cue) => clips(show(cue))), [["controllo-estendi", "falo-ciclo", "falo-fine"], ["controllo-divampa", "falo-ciclo", "falo-fine"],
    ["falo-fine"], ["controllo-forma-accensione", "controllo-forma-ciclo", "controllo-forma-fine"]]);
  assert.deepEqual(show("extend").layers.map((l) => l.center.x), [1125, 1125, 1125], "the next square, away from the caster");
  assert.ok(show("swell").layers.every((l) => !l.persistent && l.layer === "DRAWING"));
});

test("later moments: the actions, the reminders, the shield that strikes back", () => {
  const placement = { start: { x: 10, y: 20 }, end: { x: 30, y: 20 } };
  const act = (actionId, more = {}) => elementAction({ actionId, instanceId: "i", placement, targetIds: ["ogre"], ...more });
  assert.deepEqual([act("flame-investiture-line").facts.cue, act("flame-investiture-line").preview], ["line", placement]);
  assert.deepEqual([act("melf-meteor").facts.cue, act("melf-meteor").facts.of], ["meteor", "i"]);
  assert.equal(act("heat-metal-repeat").facts.cue, "pulse");
  const burn = (spellId, amount) => reminderVisual({ resolution: { activation: { spellId, instanceId: "i", casterId: "caster" } } }, { activationId: "a", targetId: "ogre", damage: { amount } }, []);
  for (const spellId of ["flaming-sphere", "wall-of-fire"]) {
    assert.deepEqual([burn(spellId, 5).facts.cue, burn(spellId, 5).targetIds, burn(spellId, 0)], ["burn", ["ogre"], undefined]);
    assert.deepEqual(clips(build(spellId, { facts: burn(spellId, 5).facts })), ["dardo-colpo"]);
  }
  // The smite's pill hangs from the spell, and names only its own effect.
  const burning = { id: "ogre", metadata: { [META]: { [SPELLS]: [{ spellId: "phb2014-punizione-incandescente", instanceId: "smite", casterId: "caster", castContext: { phase: "resolve" } }],
    conditions: { version: 2, instances: [{ id: "pill", effectId: "searing-smite-burning", parentEffectId: "smite" }] } } } };
  const failed = (outcome) => reminderVisual({ resolution: { effect: { kind: "condition", instanceId: "pill", parentEffectId: "smite" } } }, { activationId: "a", targetId: "ogre", outcome }, [burning]);
  assert.deepEqual([failed("failed").facts.cue, failed("failed").targetIds, failed("passed")], ["flare", ["ogre"], undefined]);
  const holder = (spellId, castContext = {}) => ({ id: "w", metadata: { [META]: { [SPELLS]: [{ spellId, instanceId: "a", casterId: "w", castContext }] } } });
  const lash = fireShieldVisual("ogre", holder("fire-shield", { choiceValue: "chill" }), "melee", "hit", "blow");
  assert.deepEqual([lash.casterId, lash.targetIds, lash.facts.cue, lash.placementChoice], ["w", ["ogre"], "lash", "chill"]);
  for (const args of [["ogre", holder("fire-shield"), "ranged", "hit", "b"], ["ogre", holder("fire-shield"), "melee", "miss", "b"], ["ogre", { id: "w" }, "melee", "hit", "b"]]) assert.equal(fireShieldVisual(...args), null);
  // Flame Blade's and Flame Arrows' blows are rolled at the table: a button says they landed.
  const target = { id: "ogre", type: "IMAGE", layer: "CHARACTER", position: { x: 0, y: 0 }, metadata: {} };
  for (const spellId of ["flame-blade", "xanathar-frecce-infuocate"]) {
    const wearer = { ...holder(spellId), position: { x: 0, y: 0 } };
    assert.deepEqual(manualVisuals(wearer).map(({ when, select }) => [when, select]), [["hit", true]]);
    const event = confirmedVisual(wearer, "a", target, "key", "hit");
    assert.deepEqual([event.casterId, event.targetIds, event.facts.cue], ["w", ["ogre"], "hit"], spellId);
    assert.ok(clips(build(spellId, { facts: event.facts })).length, spellId);
  }
});

test("a reopened window finds the colour of the shield and the embers still to be thrown", () => {
  const pill = (spellId, castContext) => ({ id: "w", metadata: { [META]: { [SPELLS]: [{ spellId, instanceId: spellId, casterId: "w", castContext }] } } });
  const read = (item) => activeMatchedVisualLifecycles([item], { isSpellVisual: () => true })[0];
  assert.equal(read(pill("fire-shield", { choiceValue: "chill" })).placementChoice, "chill");
  assert.deepEqual(read(pill("xanathar-minuscole-meteore-di-melf", { uses: { remaining: 2 } })).facts, { embers: 2 });
});
