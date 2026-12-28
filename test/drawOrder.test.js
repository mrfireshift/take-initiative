// What overlaps on the map has one order, at every cast and in every window. Equal heights would fall to the random id of
// the items. The orders below are the approved studies' (E:\Take Initiative VTT\vfx, INT-21).
import test from "node:test";
import assert from "node:assert/strict";
import { BLOWS, compileDirections, directed, directionFor, featureDirections, spellDirections } from "../src/spellDirection.js";
import { buildMatchedVisualEvent, layerHeight } from "../src/embersMatchedVisualCore.js";

const scores = [...spellDirections, ...featureDirections];
const height = (p) => layerHeight({ effect: directed.effects[p.id], z: p.z, persistent: p.phase === "loop" }, p.phase === "end" ? "end" : "start");
const heights = new Map(scores.flatMap((score) => score.phases.map((p) => [p.id, height(p)])));
// The same clip may belong to several phases: each entry is the id of a phase.
const rises = (...ids) => ids.reduce((low, id) => {
  assert.ok(heights.has(id), `no phase ${id}`);
  if (low) assert.ok(heights.get(low) < heights.get(id), `${id} lies over ${low}`);
  return id;
}, "");

test("every phase of every score has a height of its own, with room for the layers of an event", () => {
  const all = [...heights.values()].sort((a, b) => a - b);
  assert.ok(all.length > 600);
  all.forEach((value, i) => assert.ok(!i || value - all[i - 1] >= 50, String(value)));
  for (const [id, effect] of Object.entries(directed.effects)) assert.ok(Number.isInteger(effect.order) && effect.order < 2 * BLOWS, id);
  assert.ok(scores.reduce((count, score) => count + score.phases.length, 0) < BLOWS, "the loops stay under the blows");
});

test("the later phase lies over the earlier one, unless z says otherwise", () => {
  for (const { id, phases } of scores) {
    phases.forEach((p, i) => phases.slice(i + 1).forEach((later) => {
      if ((p.z || 0) === (later.z || 0)) assert.ok(height(p) < height(later), `${id}: ${later.id} over ${p.id}`);
    }));
  }
});

test("a blow lies over every loop, its own spell's and another's", () => {
  const loops = scores.flatMap((score) => score.phases.filter((p) => p.phase === "loop" && !p.z).map(height));
  for (const { id, phases } of scores) {
    const last = phases.map((p) => p.phase).lastIndexOf("loop");
    for (const p of phases.slice(last + 1)) if (!(p.z < 0)) assert.ok(height(p) > Math.max(...loops), `${id}: ${p.id}`);
  }
  // Fireball draws by itself, at 900000: over the loops too.
  assert.ok(Math.max(...loops) < 900000);
  // The clips without a score: the same.
  assert.ok(layerHeight({ persistent: true }) < layerHeight({ persistent: false }));
});

test("a new score needs no order of its own: the compiler gives it one", () => {
  const phase = (id, kind) => ({ id, clip: `${id}-A`, phase: kind, side: 480, frames: 30 });
  const { effects } = compileDirections([{ id: "new", phases: [phase("opens", "impact"), phase("stays", "loop"), phase("hits", "impact"), phase("ends", "end")] }]);
  const [opens, stays, hits, ends] = ["opens", "stays", "hits", "ends"].map((id) => layerHeight({ effect: effects[id] }));
  assert.ok(opens < stays && stays < hits && hits < ends);
});

test("the approved orders: the classes", () => {
  rises("f-voice-B", "f-gift-B", "f-die-B", "f-spent-B");
  rises("f-monk-vertigine-A", "f-monk-capogiro-A", "f-monk-palmo-dolore-A-stun");
  rises("f-dawn-A", "f-undark-A", "f-sunstruck-A");
  rises("f-dusk-A", "f-twilight-A", "f-solace-A");
  rises("f-gauntlet-A", "f-cow-A", "f-cowed-A");
  rises("f-planar-A", "f-planar-held-A", "f-planar-mark-A", "f-planar-marked-A", "f-planar-cast-A", "f-planar-flies-A", "f-planar-strike-A");
  rises("f-swarm-leaves-A-bites-far", "f-swarm-flies-A-bites", "f-swarm-flies-A-bites-back", "f-swarm-bites-A", "f-swarm-bites-A-far", "f-swarm-returns-A-bites-far");
  rises("f-swarm-flies-A-pushes", "f-swarm-flies-A-pushes-back", "f-swarm-pushes-A", "f-swarm-returns-A-pushes");
  rises("f-silver-darts-A", "f-silver-darts-held-A", "f-silver-leaves-A", "f-silver-flies-A", "f-silver-darts-A-next", "f-silver-darts-held-A-next", "f-silver-strike-A");
});

test("the approved orders: what starts with Rage lies over it", () => {
  const joined = featureDirections.filter((score) => score.joins);
  assert.ok(joined.length >= 4);
  for (const score of joined) for (const p of score.phases) rises("f-rage-A", "f-raging-A", p.id);
});

test("the approved orders: the spells", () => {
  const phase = (id, clip) => directionFor(id).phases.find((p) => p.clip === clip).id;
  const clips = (id, ...names) => rises(...names.map((clip) => phase(id, clip)));
  clips("warding-bond", "p-thread-B", "p-circlet-B", "p-transfer-B");
  clips("xanathar-colpo-dello-zefiro", "v-zephyr-run-A", "v-zephyr-cut-A");
  clips("xanathar-colpo-dello-zefiro", "v-zephyr-run-A", "v-zephyr-miss-A");
  clips("wall-of-ice", "e-ice-panel-grows-A", "e-ice-panel-A", "e-ice-veil-A", "e-ice-fracture-A");
  clips("acid-arrow", "e-acid-arrow-A", "e-acid-splinter-A", "e-acid-film-A", "e-acid-etch-A");
  clips("bless", "choir-A", "grace-A");
  clips("hunters-mark", "v-mark-write-R", "v-mark-sign-R", "v-mark-strike-R");
  for (const burst of ["fire-palla-scoppio", "v-glyph-shock", "v-glyph-ice", "v-glyph-acid", "v-glyph-peal", "v-glyph-release"]) clips("glyph-of-warding", "v-glyph-seal-A", `${burst}-A`);
});

test("the same clip several times in one event: each copy keeps its place", () => {
  const panels = [0, 1, 2, 3].map((i) => ({ id: `panel-${i}`, index: i + 1, start: { x: 300 * i, y: 0 }, end: { x: 300 * i + 300, y: 0 } }));
  const { layers } = buildMatchedVisualEvent({ spellId: "wall-of-ice", caster: { x: 0, y: 600 }, casterId: "mage", sceneDpi: 150, zoneId: "zone",
    preview: { type: "line", start: { x: 0, y: 0 }, end: { x: 1200, y: 0 }, dpi: 150 }, facts: { panels } });
  assert.equal(layers.length, 8);
  const drawn = layers.map((layer, place) => layerHeight(layer, "start", place));
  assert.deepEqual(drawn, [...new Set(drawn)].sort((a, b) => a - b));
});
