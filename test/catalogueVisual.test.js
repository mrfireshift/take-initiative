import test from "node:test";
import assert from "node:assert/strict";
import { buildMatchedVisualEvent } from "../src/embersMatchedVisualCore.js";

const token = (id, x, diameter = 150) => ({ id, center: { x, y: 75 }, diameter });
const caster = token("source", 75), a = token("a", 975), b = token("b", -825);
const layers = (spellId, facts = {}, targets = [a], extra = {}) => buildMatchedVisualEvent({
  spellId, casterId: caster.id, caster, targets, targetIds: targets.map(t => t.id), eventId: "cast",
  lifecycleId: "cast", sceneDpi: 150, gridScale: { multiplier: 1.5, unit: "m" }, facts, ...extra,
})?.layers || [];
const names = rows => rows.map(l => l.effect.asset.slice(5, -5));

test("R02 · one radiant accent on the chosen creature, no second hit or loop", () => {
  const id = "chierico-colpi-benedetti";
  const films = layers(id, { damaged: ["b"] }, [b]);
  assert.deepEqual(names(films), ["f-smite-radiant-A"]);
  assert.equal(films[0].targetId, "b");
  assert.equal(films[0].effect.feedback, false);
  assert.equal(films[0].persistent, false);
  assert.deepEqual(layers(id, {}, [b]), []);
  assert.deepEqual(layers(id, { damaged: ["a"] }, [b]), []);
});

test("Fiery Teleportation shows just the confirmed burns, without a second spirit or a second movement", () => {
  const spirit = "druido-circolo-della-fiamma-evocare-spirito-della-fiamma";
  const films = layers(spirit, {travel:true,damaged:["b"]}, [a,b]);
  assert.deepEqual(names(films),["f-wildfire-burns-A"]);
  assert.equal(films[0].targetId,"b");
  assert.deepEqual(layers(spirit,{travel:true}),[]);
});
