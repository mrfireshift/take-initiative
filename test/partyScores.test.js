import test from "node:test";
import assert from "node:assert/strict";
import { statSync } from "node:fs";
import { buildSpellUnifiedPanelContract, createSpellPanelSession } from "../src/spellUnifiedPanelCore.js";
import { catalog, preview, rehearsal } from "../src/studioDirection.js";
import { partyScores } from "../src/partyScores.js";
import { buildMatchedVisualEvent } from "../src/embersMatchedVisualCore.js";
import { areaVisualFacts, reactionVisuals } from "../src/partyResults.js";
const actors = ["m","one","two","three"].map((id,i)=>({id,center:{ x:100+i*200,y:300 },diameter:100}));
function params(id, option = "") {
  const score = catalog.find(s => s.id === id);
  return { id, option, actors, dpi: 100, selected: score.selfOnly ? ["m"] : ["one","two"], slot: score.level };
}
test("Spirit Guardians · both ashes follow the caster, with radiant as the default", () => {
  const spellId = "spirit-guardians";
  const contract = buildSpellUnifiedPanelContract({ spellId });
  assert.equal(contract.presentation.placement.policy, "automatic");
  assert.equal(contract.presentation.variant.required, false);
  assert.deepEqual(contract.presentation.variant.options.map(o => o.value), ["radiant", "necrotic"]);
  assert.equal(createSpellPanelSession({ contract, spellId }).variant, "radiant");
  for (const [placementChoice, affinity] of [["", "dawn"], ["radiant", "dawn"], ["necrotic", "dusk"]]) {
    const event = buildMatchedVisualEvent({
      spellId, caster: actors[0], casterId: "m", sceneDpi: 100, placementChoice, targets: [],
    });
    assert.deepEqual(event.layers.map(l => l.effect.asset), ["/vfx/p-procession-" + affinity + "-C.webm"]);
    assert.equal(event.layers[0].persistent, true);
    assert.deepEqual(event.layers[0].center, actors[0].center);
  }
});
test("Committed phases stay independent of the rehearsal timeline", () => {
  const layers = (spellId, facts, targets = [actors[1]]) => buildMatchedVisualEvent({
    spellId, caster: actors[0], casterId: "m", targets, facts, sceneDpi: 100,
  })?.layers || [];
  const steel = "xanathar-colpo-del-vento-dacciaio";
  assert.deepEqual(layers(steel, { strike: true, first: false, outcomes: { one: "miss" } })
    .map(l => [l.effect.asset, l.delay]), [["/vfx/p-swing-A.webm", 0]]);
  assert.equal(layers(steel, { strike: true, first: true, outcomes: { one: "hit" } }).length, 3);
  assert.deepEqual(layers(steel, { returnAt: actors[3].center }, []).map(l => l.center), [actors[3].center]);
  const snare = "phb2014-colpo-intrappolante";
  assert.equal(layers(snare, { cue: "restrain", outcomes: { one: "passed" } }).length, 0);
  assert.equal(layers(snare, { cue: "restrain", outcomes: { one: "failed" } })[0].targetId, "one");
  assert.equal(layers("harm", areaVisualFacts({ reducedIds: ["one"] })).length, 2);
});
for (const score of partyScores) test("Studio and game · " + score.id, () => {
  const entry = catalog.find(s => s.id === score.id);
  const seen = new Set();
  for (const opt of entry.options) {
    const input = params(score.id,opt.value);
    const layers = rehearsal(input)?.layers || [];
    const clips = preview(input);
    assert.equal(clips.length,layers.length);
    for (const [i,c] of clips.entries()) {
      seen.add(c.id);
      assert.equal(c.url,layers[i].effect.asset);
      assert.ok(statSync(new URL("../public"+c.url,import.meta.url)).size > 100);
      assert.ok(c.duration > 0 && c.start >= 0);
      assert.ok(c.width > 0 && c.height > 0 && [c.x,c.y,c.rotation,c.offsetX,c.offsetY].every(Number.isFinite));
    }
  }
  assert.deepEqual([...seen].sort(),score.phases.map(p=>p.id).sort());
});
test("Committed results only, no ward at cast, no damage on a miss and no healing on a full target", () => {
  assert.equal(rehearsal(params("death-ward")),null);
  assert.equal(reactionVisuals([{kind:"death-ward",id:"one"}])[0].facts.cue,"consumed");
  assert.equal(preview(params("mass-healing-word","noHeal")).length,1);
  assert.equal(preview(params("hold-person","saved")).length,0);
  assert.equal(preview(params("harm","saved")).length,1);
  assert.equal(preview(params("xanathar-colpo-del-vento-dacciaio","missed")).filter(c=>c.url.includes("contact")).length,0);
  const facts=areaVisualFacts({entries:actors.slice(1).map((item,i)=>({item,change:{hp:10,afterHP:i===1?20:10}}))});
  const result=buildMatchedVisualEvent({spellId:"mass-healing-word",caster:actors[0],casterId:"m",targets:actors.slice(1),facts});
  assert.deepEqual(result.layers.map(l=>l.targetId || "m"),["m","two","two"]);
});
test("Areas use nominal radii, rays stretch only on their axis, independent of recipient size",()=>{
  assert.equal(preview(params("spirit-guardians"))[0].width,800);
  assert.equal(preview(params("silence"))[0].width,1000);
  assert.equal(preview(params("sunburst"))[0].width,3000);
  const ray = preview(params("sunbeam")).find(c=>c.phase==="travel");
  assert.equal(ray.width,1400);
  assert.equal(ray.height,300);
  assert.equal(ray.offsetX,100);
  const first=preview(params("warding-bond")).find(c=>c.url.includes("thread"));
  assert.ok(Math.abs(first.height - 200) < 1e-8);
  assert.equal(first.rotation,180);
});
