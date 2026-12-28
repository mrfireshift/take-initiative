// F3-D9 of the VTT (take-initiative-vtt, docs/PIANO_FASE_3.md): the clips Take Initiative's animations can ask for,
// handed to the VTT's host, which keeps them ahead of play.
import test from "node:test";
import assert from "node:assert/strict";
import { directed } from "../src/spellDirection.js";
import { effectAssetUrl, matchedVisualAssetUrls, matchedVisualLayerPlan } from "../src/embersMatchedVisualCore.js";
import { cacheAnimations } from "../src/platform/obr/index.js";

test("all approved scores use local clips, including at preload", () => {
  assert.deepEqual(matchedVisualAssetUrls(), []);
  for (const effect of Object.values(directed.effects)) assert.match(effectAssetUrl(effect), /^\/vfx\/.+\.webm$/);
});

test("old event payloads cannot reconstruct a remote video address", () => {
  const effect = {basename:"retired", variants:[{suffixes:["01"], distance:150}]};
  assert.equal(effectAssetUrl(effect, effect.variants[0]), "");
  for (const kind of ["circle","line"]) assert.equal(matchedVisualLayerPlan({kind,effect},150),null);
});

test("the Owlbear adapter does not request host preloading", async () => {
  assert.equal(await cacheAnimations(["x"]), null);
});
