// The 28 approved ice, lightning, acid and thunder spells: which clip, where, when, and what never shows.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { ID } from "../src/constants.js";
import { buildMatchedVisualEvent, matchedVisualAssetUrls, matchedVisualLayerPlan } from "../src/embersMatchedVisualCore.js";
import { elementScores, heldSpells } from "../src/elementScores.js";
import { areaVisualFacts, areaVisualTargets } from "../src/partyResults.js";
import { agathysVisual, committedStrike, elementAction, reminderVisual, turnVisuals } from "../src/partySecondary.js";
import { activeMatchedVisualLifecycles, EMBERS_ZONE_VISUAL_KEY, icePanels, rehydrationLayers, zoneRootVisual } from "../src/embersVisualRehydrationCore.js";
import { hitReactions } from "../src/animationReactionCore.js";
import { animationClipArea } from "../src/areaWallsCore.js";

const META = `${ID}/meta`, ZONE = `${ID}/testZone`;
const at = (id, x, y = 75) => ({ id, center: { x, y }, diameter: 150 });
const caster = at("caster", 75), ogre = at("ogre", 975), wolf = at("wolf", 975, 375);
const build = (spellId, { targets = [ogre], facts = {}, preview = null, mode = "start", zoneId = "", placementChoice = "" } = {}) => buildMatchedVisualEvent({
  spellId, casterId: "caster", caster, targets, targetIds: targets.map((t) => t.id), eventId: "cast", lifecycleId: "cast",
  sceneDpi: 150, gridScale: { multiplier: 1.5, unit: "m" }, facts, preview, mode, zoneId, placementChoice });
const name = (layer) => layer.effect.asset.slice(5, -7);
const clips = (event) => event.layers.map(name);
const find = (event, clip) => event.layers.find((layer) => name(layer) === clip);
const frame = (layer, fps = 30) => Math.round(layer.delay * fps / 1000);
const circle = (x, y, radius) => ({ type: "circle", start: { x, y }, end: { x: x + radius, y }, dpi: 150 });
const drawn = (layer) => { const plan = matchedVisualLayerPlan(layer, 150); return [plan.width, plan.height].map((px) => Math.round(px * plan.scale / layer.effect.dpi * 100) / 100); };

test("the 28 approved spells, every clip on disk, none of the old ones left", () => {
  // With Eldritch Blast, the Warlock's Fenditura (INT-23), drawn the same way.
  assert.equal(elementScores.length, 30); // Includes Ray of Sickness (28 December).
  for (const score of elementScores) for (const p of score.phases) assert.ok(existsSync(new URL(`../public/vfx/${p.clip}.webm`, import.meta.url)), p.clip);
  assert.ok(!matchedVisualAssetUrls().some((url) => /CallLightning|LightningBolt|ChainLightning|SleetStorm|ConeOfCold|RayOfFrost|CreatureAttackClaw|EldritchBlast/.test(url)));
  assert.deepEqual([...heldSpells], [["acid-arrow-delayed-acid", "acid-arrow"], ["vitriolic-sphere-delayed-acid", "xanathar-sfera-al-vetriolo"]]);
});

test("every clip is drawn at its true size in squares", () => {
  const cases = { "ice-storm": ["e-hail", 12], "sleet-storm": ["e-sleet", 22], "freezing-sphere": ["e-pressure", 32], "xanathar-sfera-della-tempesta": ["e-storm-sphere", 10],
    "xanathar-sfera-al-vetriolo": ["e-vitriol", 10], "call-lightning": ["e-storm-clouds", 28], "xanathar-sciame-di-palle-di-neve-di-snilloc": ["e-snowball", 3] };
  for (const [spellId, [clip, squares]] of Object.entries(cases)) assert.deepEqual(drawn(find(build(spellId, { preview: circle(900, 900, 600) }), clip)), [squares, squares], spellId);
});

test("an area without its place, and a spell that missed or was saved against, invent nothing", () => {
  for (const id of ["ice-storm", "sleet-storm", "call-lightning", "xanathar-sfera-della-tempesta", "cone-of-cold", "lightning-bolt", "thunderwave"]) assert.equal(build(id), null, id);
  const miss = build("ray-of-frost", { facts: { outcomes: { ogre: "miss" } } });
  assert.deepEqual(clips(miss), ["e-frost-ray"]);
  assert.ok(Math.abs(miss.layers[0].destination.y - ogre.center.y) > 60, "the ray goes wide");
  assert.equal(miss.layers[0].struck, undefined);
  assert.deepEqual(clips(build("acid-arrow", { facts: { outcomes: { ogre: "miss" } } })), ["e-acid-arrow", "e-acid-splinter"]);
  assert.deepEqual(clips(build("acid-arrow", { facts: { outcomes: { ogre: "hit" } } })), ["e-acid-arrow", "e-acid-splinter", "e-acid-film"]);
  assert.deepEqual(clips(build("phb2014-dardo-stregato", { facts: { outcomes: { ogre: "miss" } } })), ["e-witch-ignition"]);
  // The panel records Witch Bolt's attack as a save: «Colpito» is failed, «Mancato» passed.
  assert.deepEqual(clips(build("phb2014-dardo-stregato", { facts: { outcomes: { ogre: "failed" } } })), ["e-witch-ignition", "e-witch-tether"]);
  assert.deepEqual(build("phb2014-dardo-stregato", { facts: { outcomes: { ogre: "passed" } } }).layers, build("phb2014-dardo-stregato", { facts: { outcomes: { ogre: "miss" } } }).layers);
  assert.deepEqual(clips(build("tasha-lenza-elettrizzante", { facts: { outcomes: { ogre: "passed" } } })), ["e-lure-release"]);
  assert.deepEqual(clips(build("tasha-lenza-elettrizzante", { facts: { outcomes: { ogre: "failed" }, damaged: [] } })), ["e-lure-lash"]);
});

test("Call Lightning: clouds under the tokens, rain above, one centre and one start; the first bolt waits, the next ones do not", () => {
  const cast = build("call-lightning", { preview: circle(3000, 3000, 2700), facts: { strike: { x: 3600, y: 3000 } }, zoneId: "zone" });
  const [clouds, rain, strike] = cast.layers;
  assert.deepEqual(clips(cast), ["e-storm-clouds", "e-storm-rain", "e-storm-strike"]);
  assert.deepEqual([clouds.layer, rain.layer, clouds.attachedTo, rain.attachedTo], ["DRAWING", "ATTACHMENT", "zone", "zone"]);
  assert.deepEqual(clouds.center, rain.center);
  assert.deepEqual([clouds.delay, rain.delay, clouds.offsetMs, rain.offsetMs], [0, 0, undefined, undefined]);
  assert.deepEqual(drawn(clouds), drawn(rain));
  assert.equal(Math.round(strike.rotation * 10) / 10, 73.9, "east of the centre: the bolt comes from outside");
  assert.equal(frame(strike, 60), 65);
  assert.ok(cast.layers.every((layer) => animationClipArea(layer, "call-lightning") === null), "walls do not cut the sky");
  const next = build("call-lightning", { facts: { cue: "strike", strike: { x: 3000, y: 3600 }, cloud: { x: 3000, y: 3000 } } });
  assert.deepEqual([clips(next), next.layers[0].delay, Math.round(next.layers[0].rotation * 10) / 10], [["e-storm-strike"], 0, 163.9]);
});

test("a loop that follows its growth starts where that ends, at its first frame", () => {
  const sleet = build("sleet-storm", { preview: circle(900, 900, 1200), zoneId: "zone" });
  assert.deepEqual(clips(sleet), ["e-blackice-grows", "e-blackice", "e-sleet"]);
  assert.ok(sleet.layers.every((layer) => layer.layer === "DRAWING"), "under the tokens");
  assert.deepEqual([frame(sleet.layers[0]), frame(sleet.layers[1]), sleet.layers[1].offsetMs], [1, 26, 2000]);
  const vest = build("xanathar-investitura-del-ghiaccio", { targets: [] });
  assert.deepEqual(vest.layers.map((l) => [name(l), l.layer, l.attachedTo]), [["e-ice-aura-grows", "DRAWING", "caster"], ["e-ice-aura", "DRAWING", "caster"],
    ["e-ice-mantle-grows", "ATTACHMENT", "caster"], ["e-ice-mantle", "ATTACHMENT", "caster"]]);
});

test("Chain Lightning reaches the first creature, then forks from it", () => {
  const rat = at("rat", 1500), bat = at("bat", 675, 675);
  const chain = build("chain-lightning", { targets: [ogre, wolf, rat, bat] });
  assert.deepEqual(clips(chain), ["e-chain-stem", "e-chain-fork-a", "e-chain-fork-b", "e-chain-fork-c"]);
  assert.deepEqual(chain.layers.map((l) => l.struck), [["ogre"], ["wolf"], ["rat"], ["bat"]]);
  assert.ok(chain.layers.slice(1).every((l) => l.source.x === ogre.center.x && l.delay === 1000));
});

test("a wall of ice stands on its panels; one that breaks leaves its frigid air", () => {
  const child = (id, childKind, childIndex, x) => ({ id, metadata: { [ZONE]: { role: "subzone", spellId: "wall-of-ice", parentInstanceId: "cast", childKind, childIndex,
    geometry: { start: { x, y: 0 }, end: { x: x + 300, y: 0 } } } } });
  const items = [child("p1", "panel", 1, 0), child("p2", "panel", 2, 300), child("v3", "frigid-air", 3, 600), child("b1", "bar", 1, 0)];
  const facts = icePanels(items, "cast", ZONE);
  assert.deepEqual([facts.panels.map((p) => p.id), facts.veils.map((p) => p.id)], [["p1", "p2"], ["v3"]]);
  const wall = build("wall-of-ice", { targets: [], facts, preview: { type: "line", start: { x: 0, y: 0 }, end: { x: 900, y: 0 }, dpi: 150 }, zoneId: "zone" });
  assert.deepEqual(clips(wall), ["e-ice-panel-grows", "e-ice-panel-grows", "e-ice-panel", "e-ice-panel", "e-ice-veil"].sort((a, b) => clips(wall).indexOf(a) - clips(wall).indexOf(b)));
  assert.deepEqual(drawn(wall.layers[0]), [3, 1.5]);
  const breach = build("wall-of-ice", { targets: [], facts: { cue: "breach", panels: [facts.panels[0]], veils: [facts.veils[0]] }, zoneId: "zone" });
  assert.deepEqual(clips(breach), ["e-ice-veil", "e-ice-fracture"]);
});

test("the two ice wall shells share the same area, grow for 26 frames and leave one loop", () => {
  for (const placementChoice of ["dome", "globe"]) {
    const event = build("wall-of-ice", { targets: [], preview: circle(825,375,300), zoneId: "zone", placementChoice });
    const stem = "e-ice-" + placementChoice;
    assert.deepEqual(clips(event), [stem + "-grows", stem]);
    assert.deepEqual(event.layers.map(frameOf => frame(frameOf)), [2,28]);
    for (const layer of event.layers) {
      assert.deepEqual(drawn(layer), [6,6]);
      assert.deepEqual(layer.center, { x:825,y:375 });
      assert.equal(layer.attachedTo,"zone");
    }
    assert.deepEqual(event.layers.filter(l => l.persistent).map(name), [stem]);
  }
});

test("Thunder Step leaves from where the caster was, arrives where it goes, its passenger too", () => {
  const preview = { type: "circle", origin: { x: 150, y: 150 }, destination: { x: 900, y: 600 }, start: { x: 900, y: 600 }, end: { x: 900, y: 600 } };
  const alone = build("xanathar-passo-del-tuono", { preview });
  assert.deepEqual(alone.layers.map((l) => [name(l), l.center.x, frame(l)]), [["e-step-vanish", 150, 7], ["e-step-return", 900, 10], ["e-step-boom", 150, 12]]);
  // Gone and back on the fifteenth frame, when the token moves.
  assert.deepEqual(alone.layers.slice(0, 2).map((l) => frame(l) + Math.round(l.effect.accentMs * 30 / 1000)), [15, 15]);
  const two = build("xanathar-passo-del-tuono", { preview, facts: { passenger: { origin: { x: 300, y: 150 }, destination: { x: 1050, y: 600 } } } });
  assert.deepEqual(clips(two).filter((clip) => clip === "e-step-vanish").length, 2);
});

test("the creatures struck take their colour at the contact frame, the others never", () => {
  const storm = build("ice-storm", { targets: [ogre, wolf], preview: circle(900, 300, 600), facts: { outcomes: { ogre: "failed", wolf: "immune" } } });
  const hail = find(storm, "e-hail");
  assert.deepEqual(hitReactions({ layer: hail, url: "/vfx/e-hail-A.webm", playAt: 1000 }), [{ tokenId: "ogre", color: "#a8dcff", at: 1000 + 23000 / 30 }]);
  assert.deepEqual(hitReactions({ layer: find(storm, "e-hail-drift"), playAt: 1000, targetIds: ["ogre"], area: true }), []);
});

test("later moments: what each active action, reminder and turn shows", () => {
  const placement = { start: { x: 10, y: 20 }, end: { x: 30, y: 20 } };
  const act = (actionId, more = {}) => elementAction({ actionId, instanceId: "i", placement, targetIds: ["ogre"], ...more });
  assert.deepEqual(act("call-lightning-strike").facts, { cue: "strike", outcomes: {}, strike: placement.start, cloudOf: "i" });
  assert.equal(act("ice-investiture-cone").preview, placement);
  assert.equal(act("witch-bolt-repeat").facts.cue, "pulse");
  assert.deepEqual(act("storm-sphere-lightning", { attacks: [{ targetId: "wolf", attackOutcome: "miss" }] }).facts, { cue: "squall", outcomes: { wolf: "miss" }, zoneOf: "i" });
  assert.deepEqual(act("lightning-arrow-area", { directHit: { targetId: "wolf" } }).targetIds, ["wolf", "ogre"]);
  assert.equal(act("sunbeam-line"), null);
  // Lightning Arrow ends with its burst, and its window may go first: the coordinator shows it from the history.
  const history = { actionId: "lightning-arrow-area", spellId: "phb2014-freccia-folgorante", instanceId: "i", casterId: "caster", targetIds: ["wolf"],
    outcomes: { wolf: "passed" }, directHit: { targetId: "ogre", attackOutcome: "hit" }, causality: { targets: [{ id: "ogre", outcome: "hit" }, { id: "wolf", outcome: "passed", requestedDamage: 4 }] } };
  const arrow = committedStrike(history);
  assert.deepEqual([arrow.targetIds, arrow.facts.cue, arrow.impactIds, arrow.persistent, arrow.eventId], [["ogre", "wolf"], "arrow", ["ogre", "wolf"], false, "i:arrow"]);
  const burst = build(arrow.spellId, { facts: arrow.facts, targets: [ogre, wolf] });
  assert.deepEqual(clips(burst), ["e-arrow-comet", "e-arrow-burst"]);
  assert.deepEqual(find(burst, "e-arrow-burst").center, ogre.center);
  assert.equal(committedStrike({ ...history, directHit: null }), undefined);
  const burn = (spellId, amount = 5) => reminderVisual({ spellId, resolution: {} }, { activationId: "a", targetId: "ogre", sourceId: "caster", damage: { amount } }, []);
  assert.equal(burn("acid-arrow").facts.cue, "etch");
  assert.equal(burn("tasha-lama-roboante").facts.cue, "boom");
  assert.equal(burn("acid-arrow", 0), undefined);
  // The real reminder of a pill carries no spell of its own: the pill on the creature says it.
  const pill = { id: "ogre", metadata: { [META]: { conditions: { instances: [{ id: "pill", spellId: "acid-arrow", effectId: "acid-arrow-delayed-acid" }] } } } };
  const ends = (instanceId) => reminderVisual({ resolution: { effect: { instanceId } } }, { activationId: "a", targetId: "ogre", sourceId: "caster", damage: { amount: 5 } }, [pill]);
  assert.deepEqual([ends("pill").spellId, ends("pill").facts.cue, ends("other")], ["acid-arrow", "etch", undefined]);
  for (const id of ["acid-arrow", "xanathar-sfera-al-vetriolo", "tasha-miscela-caustica-di-tasha"]) assert.equal(build(id, { facts: burn(id).facts }).layers.length, 1, id);
  const druid = { id: "druid", metadata: { [META]: { [`${ID}/concentration`]: { s: { spellId: "storm-of-vengeance", instanceId: "s", appliedAt: { round: 2 } } } } } };
  const turn = (round, actorId = "druid") => turnVisuals([{ phase: "start", actorId, turnKey: `${round}:0:${actorId}` }], [druid]).map((e) => e.facts.cue);
  assert.deepEqual([4, 5, 6, 7].map((round) => turn(round)), [[], ["hail"], ["gale"], []]);
  assert.deepEqual(turn(5, "ogre"), []);
});

test("Armor of Agathys answers a melee hit on its wearer, while it lasts", () => {
  const wearer = { id: "w", metadata: { [META]: { [`${ID}/spells`]: [{ spellId: "phb2014-armatura-di-agathys", instanceId: "a", casterId: "w" }] } } };
  const recoil = agathysVisual("ogre", wearer, "melee", "hit", "blow");
  assert.deepEqual([recoil.casterId, recoil.targetIds, recoil.facts.cue], ["w", ["ogre"], "recoil"]);
  assert.deepEqual(clips(build("phb2014-armatura-di-agathys", { facts: recoil.facts })), ["e-recoil"]);
  for (const args of [["ogre", wearer, "ranged", "hit", "b"], ["ogre", wearer, "melee", "miss", "b"], ["ogre", { id: "w" }, "melee", "hit", "b"]]) assert.equal(agathysVisual(...args), null);
});

test("whom an area spell shows: everyone it was resolved on, but the immune, and a cantrip's saved", () => {
  const resolved = { spellTargetIds: [], passedIds: ["b"], immuneIds: ["c"] };
  assert.deepEqual(areaVisualTargets("ice-storm", resolved, ["a", "b", "c"]), ["a", "b"]);
  assert.deepEqual(areaVisualTargets("acid-splash", resolved, ["a", "b"]), ["a"]);
  assert.deepEqual(areaVisualTargets("tasha-lenza-elettrizzante", resolved, ["b"]), ["b"]);
  assert.equal(areaVisualFacts({ spell: { id: "ray-of-frost" }, command: { outcomes: { attack: "miss" }, targeting: { targetIds: ["a"] } } }).outcomes.a, "miss");
});

test("a reopened window finds the loops again: the acid that still has to burn, the storm's wind, a zone that moved", () => {
  const items = [{ id: "ogre", metadata: { [META]: { conditions: { instances: [{ id: "c1", effectId: "acid-arrow-delayed-acid", sourceId: "caster" }] } } } },
    { id: "druid", metadata: { [META]: { [`${ID}/concentration`]: { s: { spellId: "storm-of-vengeance", instanceId: "s", targets: [], appliedAt: { round: 1 } } } } } },
    { id: "root", position: { x: 300, y: 0 }, metadata: { [ZONE]: { role: "root", instanceId: "s", spellId: "storm-of-vengeance", casterId: "druid" },
      [EMBERS_ZONE_VISUAL_KEY]: { preview: { type: "circle", start: { x: 0, y: 0 }, end: { x: 900, y: 0 } }, zonePosition: { x: 0, y: 0 } } } }];
  const read = (currentRound) => activeMatchedVisualLifecycles(items, { isSpellVisual: () => true, currentRound, zoneMetaKey: ZONE });
  const film = read(1).find((entry) => entry.film);
  assert.deepEqual([film.lifecycleId, film.spellId, film.targetIds], ["c1:film", "acid-arrow", ["ogre"]]);
  const again = rehydrationLayers(build("acid-arrow", { facts: film.facts }).layers);
  assert.deepEqual(again.map(name), ["e-acid-film"]);
  assert.deepEqual([4, 5, 10, 11].map((round) => read(round).find((entry) => entry.spellId === "storm-of-vengeance").facts?.cue), [undefined, "gale", "gale", undefined]);
  assert.deepEqual(zoneRootVisual(items, "s", ZONE).preview.start, { x: 300, y: 0 });
});
