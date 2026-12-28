import test from "node:test";
import assert from "node:assert/strict";
import { catalogueScores } from "../src/catalogueScores.js";
import { readFileSync } from "node:fs";
import { compileDirections, spellDirections } from "../src/spellDirection.js";
import { catalog, limit, preview } from "../src/studioDirection.js";
import { buildMatchedVisualEvent, matchedVisualLayerPlan } from "../src/embersMatchedVisualCore.js";
import { hitReactions } from "../src/animationReactionCore.js";
import { rehydrationLayers } from "../src/embersVisualRehydrationCore.js";

const actors = ["m", "a", "b", "c", "d"].map((id, i) => ({ id, center: { x: 150 * i, y: 120 }, diameter: i === 1 ? 300 : 150 }));
const cast = (spellId, targetIds, targets = actors) => buildMatchedVisualEvent({
  spellId, caster: actors[0], casterId: "m", targetIds, targets, sceneDpi: 150, lifecycleId: "instance",
});
test("A cast cannot redirect a missing target to the caster, a bystander or a second choice", () => {
  for (const id of ["aid", "protection-from-evil-and-good", "shield-of-faith", "spare-the-dying", "tasha-fortezza-della-mente"]) {
    assert.equal(cast(id, ["gone"]), null);
  }
  assert.equal(cast("shield-of-faith", ["gone", "a"]), null);
  assert.equal(cast("spare-the-dying", ["m"]), null);
  assert.deepEqual(cast("see-invisibility", ["a"]).layers.map(l => l.targetId), ["m","m"]);
  assert.deepEqual(cast("aid", ["a","b","a","c","d"]).targetIds, ["a","b","c"]);
  assert.equal(cast("protection-from-evil-and-good", ["m", "a"]).layers.length, 1);
});
test("Preview and live event share the exact WebM, scale, timing, attachment and restoration", () => {
  assert.equal(catalog.length, 150 + catalogueScores.length);
  for (const score of catalog.slice(47,54)) {
    const event = cast(score.id, ["a"]);
    const clips = preview({ id: score.id, actors, selected: ["a"], dpi: 150, slot: score.level });
    assert.equal(clips.length, event.layers.length);
    assert.ok(clips.length);
    assert.deepEqual(rehydrationLayers(event.layers).map(l => l.effectId), clips.filter(c => c.loop).map(c => c.id));
    clips.forEach((c,i) => {
      const layer = event.layers[i];
      const plan = matchedVisualLayerPlan(layer, 150);
      assert.equal(c.url, plan.url);
      assert.equal(c.start, layer.delay);
      assert.equal(c.duration, plan.duration);
      assert.equal(c.x, score.selfOnly ? 0 : 150);
      assert.equal(layer.attachedTo, "target");
      assert.deepEqual(hitReactions({ layer, url: plan.url, playAt: 0 }), []);
      assert.match(c.url, /^\/vfx\/[a-z-]+-[A-C]\.webm$/);
      assert.ok(readFileSync(new URL("../public" + c.url, import.meta.url)).length);
    });
  }
});
test("Selected references use relative frame markers and the actual canvas density", () => {
  const show = id => preview({ id, actors, selected: ["a"], dpi: 150, slot: 3 });
  assert.equal(show("aid")[1].start, 20 * 1000 / 30);
  assert.equal(show("aid")[1].fade, 13 * 1000 / 30);
  assert.equal(show("see-invisibility")[1].start, 1200);
  assert.equal(show("see-invisibility")[0].url, "/vfx/iris-C.webm");
  assert.equal(show("spare-the-dying")[0].accent, 800);
  assert.equal(show("spare-the-dying")[0].loop, false);
  assert.equal(show("tasha-fortezza-della-mente")[0].width, 750);
  assert.equal(show("protection-from-evil-and-good")[0].start, 100);
  assert.equal(limit("aid", 7), 3);
  assert.equal(limit("bless", 2), 4);
  assert.equal(limit("tasha-fortezza-della-mente", 4), 2);
});
test("Compiler rejects conflicting names and broken media, splits the end from the start", () => {
  const base = spellDirections[0].phases[0];
  const compile = (...phases) => compileDirections([{ id: "demo", phases }]);
  assert.throws(() => compile(base, base));
  for (const field of [{ at: -1 }, { frames: 0 }, { accent: 90 }, { clip: "../other" }, { phase: "travel" }]) {
    assert.throws(() => compile({ ...base, ...field }));
  }
  const score = compile({ ...base, phase: "travel", width: 900, distance: 600 }, { ...base, id: "end", phase: "end" });
  assert.equal(score.starts.demo[0].kind, "target");
  assert.equal(score.ends.demo[0].effectId, "end");
});
