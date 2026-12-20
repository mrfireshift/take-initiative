// F3-D9 of the VTT (take-initiative-vtt, docs/PIANO_FASE_3.md): the clips Take Initiative's animations can ask for,
// handed to the VTT's host, which keeps them ahead of play.
import test from "node:test";
import assert from "node:assert/strict";
import { EMBERS_ASSET_BASE_URL, matchedVisualAssetUrls } from "../src/embersMatchedVisualCore.js";
import { cacheAnimations } from "../src/platform/obr/index.js";

test("every clip of the matched visuals once, on JB2A's free library, each variant and suffix", () => {
  const urls = matchedVisualAssetUrls();
  // Local utility and action clips replace the older remote variants; Eldritch Blast is local since INT-23.
  assert.equal(urls.length, 52);
  assert.ok(!urls.some(url => url.includes("/Detect_Magic/")));
  assert.equal(new Set(urls).size, urls.length);
  for (const url of urls) {
    assert.ok(url.startsWith(`${EMBERS_ASSET_BASE_URL}/`), url);
    assert.match(url, /^https:\/\/[^ ]+_[^/ ]+\.webm$/);
  }
  assert.ok(!urls.some(url => url.includes("/Sacred_Flame/")));
});

test("on Owlbear nothing is kept: the browser reads the clips from JB2A", async () => {
  assert.equal(await cacheAnimations(["x"]), null);
});
