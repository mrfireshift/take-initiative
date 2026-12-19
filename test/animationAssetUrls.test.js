// F3-D9 of the VTT (take-initiative-vtt, docs/PIANO_FASE_3.md): the clips Take Initiative's animations can ask for,
// handed to the VTT's host, which keeps them ahead of play.
import test from "node:test";
import assert from "node:assert/strict";
import { EMBERS_ASSET_BASE_URL, matchedVisualAssetUrls } from "../src/embersMatchedVisualCore.js";
import { FIREBALL_ASSET_BASE_URL, fireballAssetUrls } from "../src/fireballVisualCore.js";
import { cacheAnimations } from "../src/platform/obr/index.js";

test("every clip of the matched visuals once, on JB2A's free library, each variant and suffix", () => {
  const urls = matchedVisualAssetUrls();
  // Local utility and action clips replace the older remote variants.
  assert.equal(urls.length, 117);
  assert.ok(!urls.some(url => url.includes("/Detect_Magic/")));
  assert.equal(new Set(urls).size, urls.length);
  for (const url of urls) {
    assert.ok(url.startsWith(`${EMBERS_ASSET_BASE_URL}/`), url);
    assert.match(url, /^https:\/\/[^ ]+_[^/ ]+\.webm$/);
  }
  assert.ok(!urls.some(url => url.includes("/Sacred_Flame/")));
});

test("Fireball's clips: the explosion and the five beams", () => {
  const urls = fireballAssetUrls();
  assert.equal(urls.length, 6);
  assert.ok(urls.every((url) => url.startsWith(`${FIREBALL_ASSET_BASE_URL}/3rd_Level/Fireball/`) && url.endsWith(".webm")));
});

test("on Owlbear nothing is kept: the browser reads the clips from JB2A", async () => {
  assert.equal(await cacheAnimations(["x"]), null);
});
