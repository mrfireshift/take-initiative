// AN-4 of the VTT: which tokens an animation tints, when, and which spells shake the window.
import test from "node:test";
import assert from "node:assert/strict";
import { HIT_AFTER_MS, hitReactions, shakeReaction } from "../src/animationReactionCore.js";

const FIRE = "https://assets.example/jb2a/FireBolt_01_Regular_Orange_30ft_1600x400.webm";

test("a projectile tints its target halfway through its clip, in the clip's colour", () => {
  assert.deepEqual(hitReactions({ layer: { kind: "target", targetId: "t1" }, url: FIRE, casterId: "c", playAt: 1000, duration: 1600 }),
    [{ tokenId: "t1", color: "#ff8a3d", at: 1800 }]);
  // Bounds: never before 150 ms, never after 1.2 s.
  assert.equal(hitReactions({ layer: { kind: "target", targetId: "t1" }, url: FIRE, playAt: 0, duration: 100 })[0].at, 150);
  assert.equal(hitReactions({ layer: { kind: "target", targetId: "t1" }, url: FIRE, playAt: 0, duration: 9000 })[0].at, 1200);
});

test("a clip on a creature tints it at once; on the caster, or a loop, nothing", () => {
  assert.deepEqual(hitReactions({ layer: { kind: "circle", anchor: "target", targetId: "t1" }, url: "x/SacredFlameTarget_01_Regular_Yellow_400x400.webm", casterId: "c", playAt: 0 }),
    [{ tokenId: "t1", color: "#ffd36b", at: HIT_AFTER_MS }]);
  assert.deepEqual(hitReactions({ layer: { kind: "circle", anchor: "target", targetId: "c" }, url: FIRE, casterId: "c", playAt: 0 }), []);
  assert.deepEqual(hitReactions({ layer: { kind: "circle", anchor: "caster", targetId: "t1" }, url: FIRE, playAt: 0 }), []);
  assert.deepEqual(hitReactions({ layer: { kind: "target", targetId: "t1" }, url: FIRE, playAt: 0, loop: true }), []);
  assert.deepEqual(hitReactions({ layer: { kind: "target", targetId: "t1" }, url: FIRE, playAt: null }), []);
});

test("an area tints each of its targets as it bursts, but not its caster; a clip with no colour is white", () => {
  assert.deepEqual(hitReactions({ layer: { kind: "circle", anchor: "area" }, url: "x/Darkness_01_Black_600x600.webm", casterId: "c", targetIds: ["a", "c", "b", "a"], playAt: 500, area: true }),
    [{ tokenId: "a", color: "#ffffff", at: 500 + HIT_AFTER_MS }, { tokenId: "b", color: "#ffffff", at: 500 + HIT_AFTER_MS }]);
});

test("only the big spells' areas shake, once they burst", () => {
  assert.deepEqual(shakeReaction({ spellId: "fireball", playAt: 1000, area: true }), { strength: 0.8, at: 1000 + HIT_AFTER_MS });
  assert.deepEqual(shakeReaction({ spellId: "lightning-bolt", playAt: 0, area: true }), { strength: 0.5, at: HIT_AFTER_MS });
  assert.equal(shakeReaction({ spellId: "fireball", playAt: 0, area: false }), null);
  assert.equal(shakeReaction({ spellId: "cone-of-cold", playAt: 0, area: true }), null);
  assert.equal(shakeReaction({ spellId: "earthquake", playAt: 0, area: true, loop: true }), null);
});
