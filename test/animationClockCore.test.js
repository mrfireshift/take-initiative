// AN-1 of the VTT (docs/STUDIO_ANIMAZIONI_INCANTESIMI.md): the animations on the host's common clock.
import { test } from "node:test";
import assert from "node:assert/strict";
import { openingLead, ANIMATION_META_KEY, PREPARE_AHEAD_MS, layerSchedule, remainingLife, timingMetadata } from "../src/animationClockCore.js";
import { ANIMATION_META_KEY as HOST_KEY } from "../src/platform/vtt/hostContractCore.js";

test("opening a cast does not wait a full look-ahead window", () => {
  assert.equal(openingLead({}), 0);
  assert.equal(openingLead({ prepare: true }), 120);
  assert.equal(openingLead({ prepare: true, short: true }), 280);
  assert.equal(openingLead({ together: true, spellId: "spiritual-weapon" }), 500);
  assert.equal(openingLead({ together: true, spellId: "entangle" }), 2050);
  assert.equal(openingLead({ crossing: true }), 350);
  // A return to a persistent area has no new sprout.
  assert.equal(openingLead({ spellId: "entangle" }), 0);
  const startAt = 5000 + openingLead({ short: true });
  assert.deepEqual(layerSchedule({ startAt, delay: 1400, now: 5000 }), { wait: 680, playAt: 6680 });
});

test("the key is the host's", () => {
  assert.equal(ANIMATION_META_KEY, HOST_KEY);
});

test("without a clock (Owlbear) the timings are today's", () => {
  assert.deepEqual(layerSchedule({ startAt: null, delay: 1500, now: null }), { wait: 1500, playAt: null });
  assert.deepEqual(layerSchedule({ startAt: 5000, delay: 1500, now: null }), { wait: 1500, playAt: null });
  assert.equal(remainingLife({ duration: 4000 }), 4000);
  assert.deepEqual(timingMetadata(null), {});
});

test("with the clock: each layer plays at startAt + delay, its item made ahead", () => {
  assert.deepEqual(layerSchedule({ startAt: 10_000, delay: 2200, now: 10_000 }), { wait: 2200 - PREPARE_AHEAD_MS, playAt: 12_200 });
  // A layer without delay, or a window that got the event late: made at once, playing where the clock says.
  assert.deepEqual(layerSchedule({ startAt: 10_000, delay: 0, now: 10_050 }), { wait: 0, playAt: 10_000 });
  assert.deepEqual(layerSchedule({ startAt: 10_000, delay: 300, now: 10_900 }), { wait: 0, playAt: 10_300 });
});

test("with the clock the item lasts from when it plays to its end, in every window", () => {
  assert.equal(remainingLife({ duration: 4000, playAt: 12_000, now: 11_000 }), 5000);
  assert.equal(remainingLife({ duration: 4000, playAt: 12_000, now: 13_000 }), 3000);
  assert.ok(remainingLife({ duration: 4000, playAt: 12_000, now: 17_000 }) <= 0);
});

test("the item says when it plays; a loop says it loops", () => {
  assert.deepEqual(timingMetadata(12_000), { [ANIMATION_META_KEY]: { startAt: 12_000 } });
  assert.deepEqual(timingMetadata(12_000, true), { [ANIMATION_META_KEY]: { startAt: 12_000, loop: true } });
});
