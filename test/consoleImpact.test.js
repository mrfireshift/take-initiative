import test from "node:test";
import assert from "node:assert/strict";
import { struckTargets, areaImpacts, featureImpactTimings, impactBatch } from "../src/consoleImpactCore.js";

test("confirmed hits, including zero HP loss, secondary, burst and a save for half", () => {
  assert.deepEqual(struckTargets([{id:"a", outcome:"hit", appliedHpDelta:0}, {id:"b", outcome:"critical"},
    {id:"c", outcome:"secondary"}, {id:"d", outcome:"burst"}, {id:"e", outcome:"passed", requestedDamage:4},
    {id:"f", outcome:"passed"}, {id:"g", outcome:"immune"}, {id:"h", outcome:"miss"},
    {id:"i", appliedHpDelta:-40}, {id:"a", outcome:"hit"}]), ["a","b","c","d","e"]);
});

test("area includes self and temporary HP, excludes healing, immunity and an unaffected bystander", () => {
  const entries = ["caster","ally","saved","immune"].map(id => ({item:{id}, outcome:id,
    change:{mode:id==="ally"?"heal":"damage", requested:4, hpDelta:0}}));
  assert.deepEqual(areaImpacts({entries, command:{targeting:{targetIds:["caster","ally","saved","escaped","immune","held"]},
    outcomes:{byTarget:{held:"failed", escaped:"passed", immune:"immune"}}}, effectSubjectIds:["held"]}), ["caster","saved","held"]);
});

test("every token once, earliest contact, default without a clip, no extra target from the video", () => {
  const ids = Array.from({length:50}, (_,i)=>String(i));
  const result = impactBatch([...ids,"0"], [{ tokenId:"0", at:1500 }, {tokenId:"0",at:1300,color:"#ffeecc"},
    {tokenId:"x",at:1120}], 1000);
  assert.equal(result.length, 50);
  assert.deepEqual(result[0], { tokenId:"0", at:1300, color:"#ffeecc" });
  assert.equal(result[49].at, 1090);
});

test("a blow of a class feature colours its target as it lands, the others as their clips start", () => {
  const phases = [{ accent: 9 }];
  assert.deepEqual(featureImpactTimings(["a"], 1000, { strike: "target", phases }), [{ tokenId: "a", at: 1300 }]);
  assert.deepEqual(featureImpactTimings(["a", "b"], 1000, { phases }), [{ tokenId: "a", at: 1000 }, { tokenId: "b", at: 1000 }]);
  assert.deepEqual(featureImpactTimings(["a"], undefined, { strike: "target", phases }), [], "no clips: at once");
});
