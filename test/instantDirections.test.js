import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildMatchedVisualEvent, matchedVisualAssetUrls, matchedVisualLayerPlan } from "../src/embersMatchedVisualCore.js";
import { preview } from "../src/studioDirection.js";
import { areaVisualFacts, areaVisualTargets } from "../src/partyResults.js";

const actors = ["c", "a", "b"].map((id,i) => ({ id, center: { x: 120*i, y: 120 }, diameter: 120 }));
const cast = (spellId, facts, more = {}) => buildMatchedVisualEvent({
  spellId, casterId: "c", caster: actors[0], targets: actors.slice(1), targetIds: ["a","b"], sceneDpi: 120, facts, ...more,
})?.layers || [];
const timing = layers => layers.map(l => [l.attachedTo, l.targetId || "", Math.round((l.delay+l.effect.accentMs)*.03)]);

test("Mockery keeps the caster gesture on a save and the right recipient when twinned", () => {
  const subjects = (failedIds) => areaVisualTargets("vicious-mockery", { failedIds, spellTargetIds: [] }, ["a","b"]);
  assert.deepEqual(subjects([]), ["a","b"]);
  assert.deepEqual(subjects(["b"]), ["b"]);
  assert.deepEqual(subjects(["a","b"]), ["a","b"]);
  const facts = areaVisualFacts({spell:{id:"vicious-mockery"},command:{
    targeting:{twinnedSave:true, targetIds:["a","b"]}, outcomes:{byTarget:{a:"failed",b:"failed"}}
  }}, {}, []);
  assert.deepEqual(timing(cast("vicious-mockery",facts)), [["caster","",15],["target","a",24],["target","b",24]]);
});

test("Mockery only strikes on an explicit failed save, without a loop", () => {
  for (const result of [undefined, "immune", "passed", "failed"]) {
    const layers = cast("vicious-mockery", { outcomes: { a: result, b: "failed" } });
    assert.deepEqual(timing(layers), [["caster","",15], ...(result === "failed" ? [["target","a",24]] : [])]);
    assert.ok(layers.every(l => !l.persistent));
    assert.equal(matchedVisualLayerPlan(layers[0],120).offset.y,418/672);
  }
});
test("Actual HP gain gates both single-target cures, including self-casts", () => {
  for (const id of ["cure-wounds","healing-word"]) {
    assert.deepEqual(areaVisualTargets(id, { immuneIds: ["b"] }, ["a","b"]), ["a"]);
    const facts = afterHP => areaVisualFacts({entries:[{item:actors[1], change:{hp:10, afterHP}}]});
    const voice = id === "healing-word" ? [["caster","",11]] : [];
    const accent = voice.length ? 22 : 20;
    assert.deepEqual(timing(cast(id, facts(10))), voice);
    assert.deepEqual(timing(cast(id, facts(11))), [...voice, ["target","a",accent], ["target","a",accent]]);
    const self = cast(id,{healed:["c"]},{targetIds:["c"], targets:[actors[0]]});
    assert.ok(self.length >= 2 && self.every(l => l.center.x === 0));
  }
});
test("Shatter requires a point, places two transient layers under the tokens and scales to the template", () => {
  assert.deepEqual(cast("shatter",{}),[]);
  const start = {x:425,y:333};
  const layers = cast("shatter",{}, {targetIds:[], targets:[], preview:{type:"circle", start, end:start, radius:240}});
  assert.equal(layers.length,2);
  for (const l of layers) {
    assert.deepEqual(l.center,start);
    assert.equal(l.layer,"DRAWING");
    assert.equal(l.radius,240);
    assert.equal(l.persistent,false);
    assert.equal(l.attachedTo,"");
    const plan = matchedVisualLayerPlan(l,120);
    assert.equal(plan.scale*plan.width*120/l.effect.dpi,720);
  }
});
test("All four scores use only the approved local clips in studio and retire the old downloads", () => {
  const urls = new Set();
  for (const id of ["vicious-mockery","cure-wounds","healing-word","shatter"]) {
    for (const clip of preview({id, actors, selected:["a"], dpi:120})) {
      assert.match(clip.url,/^\/vfx\/b-.+-R\.webm$/);
      assert.equal(readFileSync("public"+clip.url).readUInt32BE(),0x1a45dfa3);
      urls.add(clip.url);
    }
  }
  assert.equal(urls.size,8);
  assert.ok(!matchedVisualAssetUrls().some(s => /CureWounds_|Shatter_01_Blue|DizzyStars_|CastSound01_01_Regular_PinkTeal/.test(s)));
});
