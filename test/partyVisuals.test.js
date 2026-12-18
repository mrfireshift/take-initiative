import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { buildMatchedVisualEvent, matchedVisualAssetUrls, matchedVisualLayerPlan } from "../src/embersMatchedVisualCore.js";
import { hitReactions } from "../src/animationReactionCore.js";
import { rehydrationLayers } from "../src/embersVisualRehydrationCore.js";

const tokens = ["self", "one", "two", "three", "other"].map((id, i) => ({
  id, center: { x: 150 * i, y: 120 }, diameter: i === 2 ? 300 : 150,
}));
const cast = (spellId, targetIds, targets = tokens) => buildMatchedVisualEvent({
  spellId, caster: tokens[0], casterId: "self", lifecycleId: "cast", sceneDpi: 150, targets, targetIds,
});

test("Bless follows selected tokens, including self and extra targets at higher levels", () => {
  const ids = ["one", "self", "two", "three"];
  const { layers } = cast("bless", [...ids, "one"]);
  assert.deepEqual(layers.map(l => l.targetId), [...ids, ...ids]);
  for (const layer of layers) {
    const plan = matchedVisualLayerPlan(layer, 150);
    const token = tokens.find(t => t.id === layer.targetId);
    assert.deepEqual(plan.position, token.center);
    assert.equal(layer.attachedTo, "target");
    assert.equal(plan.width * plan.scale * 150 / layer.effect.dpi, token.diameter * 2);
    assert.deepEqual(plan.offset, { x: 0.5, y: 0.5 });
    assert.equal(plan.url, layer.persistent ? "/vfx/grace-A.webm" : "/vfx/choir-A.webm");
    assert.equal(plan.duration, layer.persistent ? 1800 : 55 * 1000 / 30);
    assert.equal(layer.delay, layer.persistent ? 1000 : 0);
    if (layer.persistent) assert.equal(layer.effect.fadeInMs, 16 * 1000 / 30);
    assert.deepEqual(hitReactions({ layer, url: plan.url, loop: layer.persistent, playAt: 0 }), []);
  }
  assert.deepEqual(rehydrationLayers(layers).map(l => [l.targetId, l.delay, l.effectId]),
    ids.map(id => [id, 0, "blessLoop"]));
  assert.equal(cast("bless", ["gone"]), null);
  assert.equal(cast("bless", [], []), null);
});

test("Shield of Faith has one moving field, also for self, never a substitute for a missing token", () => {
  const { layers } = cast("shield-of-faith", ["two", "one"]);
  assert.equal(layers.length, 1);
  const [field] = layers;
  assert.equal(field.targetId, "two");
  assert.equal(field.persistent, true);
  assert.equal(field.delay, 0);
  assert.equal(field.effect.fadeInMs, 500);
  const plan = matchedVisualLayerPlan(field, 150);
  assert.equal(plan.url, "/vfx/faith-A.webm");
  assert.equal(plan.duration, 2000);
  assert.equal(plan.width * plan.scale * 150 / field.effect.dpi, 750);
  assert.equal(cast("shield-of-faith", ["gone"], []), null);
  assert.equal(cast("shield-of-faith", [], []).layers[0].targetId, "self");
});

test("Party Special masters are shipped with both builds and excluded from JB2A prefetch", () => {
  const hashes = {
    choir: "1eccf5454ca3805ec333ebbc3266d29f1f414d3e6a086235566b7167c22578e5",
    grace: "2d18e2408add7bf3386396839ae29ec74a1a44f952bcd2581cafa09a777659f4",
    faith: "3252a970fc12f63b5489547dddc5908e62737ed4588810116bc4beb5c0f6e7f0",
  };
  for (const [name, hash] of Object.entries(hashes)) {
    const bytes = readFileSync(new URL("../public/vfx/" + name + "-A.webm", import.meta.url));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), hash);
  }
  assert.ok(!matchedVisualAssetUrls().some(url => /Bless_01|MarkerShieldRampart|\/vfx\//.test(url)));
});
