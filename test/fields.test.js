import { test } from "node:test";
import assert from "node:assert/strict";
import { buildMatchedVisualEvent } from "../src/embersMatchedVisualCore.js";
import { rehydrationLayers } from "../src/embersVisualRehydrationCore.js";
import { rehearsal } from "../src/studioDirection.js";

const actors = ["caster", "one", "two"].map((id, i) => ({ id, center: { x: 150 * i, y: 120 }, diameter: 150 }));
const square = { type: "square", start: { x: 300, y: 300 }, end: { x: 600, y: 600 } };
function cast(spellId, preview, outcomes = {}) {
  return buildMatchedVisualEvent({
    spellId, casterId: "caster", caster: actors[0], sceneDpi: 150, targets: actors.slice(1), targetIds: ["one", "two"],
    preview, facts: { outcomes }, zoneId: "zone", lifecycleId: "life", eventId: "cast",
  })?.layers || [];
}
const names = layers => layers.map(l => l.effectId);
const reload = layers => rehydrationLayers(layers, { hasPreview: true });
test("fog has a single fixed loop above the static opaque zone and scales with the actual cast", () => {
  const start = { x: 700, y: 40 };
  assert.deepEqual(cast("fog-cloud"), []);
  for (const slot of [1, 2, 5]) {
    const radius = slot * 600;
    const layers = cast("fog-cloud", { type: "circle", start, radius });
    assert.deepEqual(names(layers), ["u-bank-R"]);
    const [fog] = reload(layers);
    assert.deepEqual(fog.center, start);
    assert.equal(fog.attachedTo, "zone");
    assert.equal(fog.layer, "NOTE");
    assert.equal(fog.radius, radius);
    assert.equal(fog.effect.variants[0].duration, 3200);
    assert.equal(rehearsal({ id: "fog-cloud", slot, actors, selected: [], dpi: 150 }).layers[0].radius, radius);
  }
});
test("grease spreads once, reloads the pool and only splashes on a failed save", () => {
  const mixed = { one: "failed", two: "passed" };
  const layers = cast("grease", square, mixed);
  assert.deepEqual(names(layers), ["u-spill-A", "u-oil-A", "u-slip-A"]);
  assert.deepEqual(layers[1].center, { x: 450, y: 450 });
  assert.equal(layers[1].radius, 150);
  assert.equal(layers[1].delay, layers[0].effect.variants[0].duration);
  assert.equal(layers[2].targetId, "one");
  assert.deepEqual(names(reload(layers)), ["u-oil-A"]);
  assert.deepEqual(names(cast("grease", null, mixed)), ["u-slip-A"]);
  for (const one of ["passed", "immune", undefined]) {
    assert.deepEqual(names(cast("grease", square, { one })), ["u-spill-A", "u-oil-A"]);
    assert.deepEqual(cast("grease", null, { one }), []);
  }
});
test("faerie fire illuminates its cube once, with a separate delayed outline for an affected subject", () => {
  const layers = cast("faerie-fire", square, { one: "passed", two: "failed" });
  assert.deepEqual(layers.map((l) => l.effect.asset.slice(5, -5)), ["fire-luminescenza-pulviscolo-A", "fire-luminescenza-bordo-A", "v-faerie-outline-C"]);
  assert.equal(layers[0].targetId, undefined);
  assert.deepEqual(layers.slice(1).map((l) => [l.targetId, Math.round(l.delay * 30 / 1000)]), [["two", 9], ["two", 45]]);
  assert.deepEqual(names(reload(layers)), ["e-faerie-fire-2"]);
  assert.deepEqual(names(cast("faerie-fire", square, { one: "immune", two: "passed" })), ["e-faerie-fire-0"]);
  assert.deepEqual(names(cast("faerie-fire", null, { one: "immune", two: "passed" })), []);
});
