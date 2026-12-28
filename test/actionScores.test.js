import { test } from "node:test";
import assert from "node:assert/strict";
import { animationClipArea } from "../src/areaWallsCore.js";
import { ID } from "../src/constants.js";
import { buildMatchedVisualEvent } from "../src/embersMatchedVisualCore.js";
import { flightPose, flightPath } from "../src/flight.js";
import { areaVisualFacts } from "../src/partyResults.js";
import { activeMatchedVisualLifecycles } from "../src/embersVisualRehydrationCore.js";
import { preview } from "../src/studioDirection.js";
const actors = ["caster","one","two"].map((id, i) => ({ id, center: { x: 900*i, y: 120 }, diameter: 150 }));
const cast = (spellId, facts = {}, targets = actors.slice(1)) => buildMatchedVisualEvent({
  spellId, casterId: "caster", caster: actors[0], sceneDpi: 150, targets, targetIds: targets.map(t => t.id),
  eventId: "cast", lifecycleId: "life", facts, preview: { start: { x: 300, y: 300 }, radius: 300, type: "circle" },
})?.layers || [];
const names = layers => layers.map(l => l.effectId);

test("only committed hits touch the target and a held flame remains distinct", () => {
  for (const [id, cast1, thrown] of [["shocking-grasp",2,1],["produce-flame",3,2],["fire-bolt",2,1]]) {
    const hit = cast(id, { outcomes: { one: "hit" } });
    const miss = cast(id, { outcomes: { one: "miss" } });
    assert.equal(hit.length, cast1, id);
    assert.equal(miss.length, thrown, id);
    assert.equal(hit.at(-1).targetId, "one");
    const flying = miss.find(l => l.flight);
    if (flying) {
      assert.notDeepEqual(flying.flight.to, actors[1].center);
      assert.equal(animationClipArea(hit[0], id), null);
    }
  }
  assert.deepEqual(cast("produce-flame").map(l => l.effect.asset), ["/vfx/fire-mano-accensione-A.webm","/vfx/fire-mano-ciclo-A.webm"]);
  assert.equal(cast("shocking-grasp", { outcomes: { one: "critical" } })[1].delay, 14000/60);
});

test("hand throw decelerates, falls, and meets the target on both clocks", () => {
  const [, projectile, impact] = cast("produce-flame", { outcomes: { one: "critical" } });
  const f = projectile.flight;
  assert.equal(f.ms, impact.delay);
  const mid = flightPose(f, f.ms/2), end = flightPose(f, f.ms);
  assert.ok(mid.x > (f.from.x + f.to.x)/2 && mid.y < (f.from.y + f.to.y)/2);
  assert.equal(end.x, f.to.x);
  assert.equal(end.y, f.to.y);
  assert.ok(end.rotation > mid.rotation);
  const near = cast("produce-flame", { outcomes: { one: "hit" } }, [{ ...actors[1], center: { x: 150, y: 120 } }]);
  assert.ok(near[1].flight.ms < f.ms);
  const studio = preview({ id: "produce-flame", actors, selected: ["one"], dpi: 150 });
  assert.deepEqual(studio[1].path, flightPath(f).path);
  assert.equal(studio[2].start, f.ms);
});
test("missiles respect per-target assignment, synchronized impact and Shield", () => {
  const facts = areaVisualFacts({ entries: actors.slice(1).map((item,i) => ({
    item, change: { magicMissile: { darts: i+1, shielded: !i } },
  })) });
  const layers = cast("magic-missile", facts);
  assert.equal(layers.filter(l => l.effectId === "u-dart-A").length, 3);
  assert.deepEqual(names(layers.filter(l => l.targetId === "one")), ["u-dart-A","u-block-A"]);
  assert.equal(layers.filter(l => l.effectId === "u-glass-A").length, 2);
  for (const layer of layers) assert.ok(Math.abs(layer.delay + layer.effect.accentMs - 500) < .001);
  assert.equal(cast("magic-missile").length, 0);
  assert.deepEqual(names(cast("shield")), ["u-guard-A"]);
  assert.deepEqual(names(cast("shield", {cue:"parry"})), ["u-parry-A"]);
});
test("terrain survives saves, restraint and charm follow failed saves only", () => {
  const facts = { outcomes: { one: "passed", two: "failed" } };
  const layers = cast("entangle", facts);
  assert.deepEqual(layers.map(l => l.targetId), [undefined,undefined,"two","two"]);
  assert.deepEqual(layers.slice(0,2).map(l=>l.layer),["DRAWING","DRAWING"]);
  assert.equal(layers[1].delay,1400);
  assert.equal(layers[3].delay,37000/30);
  assert.deepEqual(cast("charm-person",facts).map(l => l.targetId),["two"]);
  assert.equal(cast("mage-armor")[0].targetId,"one");
});
test("separate utility cues never simulate consumption or announce an unconfirmed object", () => {
  assert.deepEqual(names(cast("goodberry")), ["u-fruit-A"]);
  assert.deepEqual(names(cast("goodberry",{cue:"eat"})), ["u-eat-A"]);
  assert.deepEqual(names(cast("guidance",{cue:"spend"})), ["u-choose-A"]);
  assert.deepEqual(names(cast("light")), []);
  assert.deepEqual(names(cast("light",{cue:"kindle"})), ["u-kindle-A"]);
  for (const facts of [{},{cue:"reveal"}]) assert.equal(cast("detect-magic",facts)[0].privateCaster,true);
});
test("late clients skip spent and covered effects and the owner of the area", () => {
  const meta = { [ID+"/spells"]: ["guidance","light","produce-flame","entangle"].map(spellId => ({
    spellId, instanceId: spellId, casterId: "caster", castContext: { staticZoneOwner: true },
  })) };
  const metadata = { [ID+"/meta"]:meta,[ID+"/guidanceSpent"]:"guidance",[ID+"/flameThrown"]:"produce-flame",
    [ID+"/lightVisual"]:{ instanceId:"light", targetId:"one", covered:true } };
  const read = () => activeMatchedVisualLifecycles([{id:"caster",metadata},{id:"one"}],{isSpellVisual:()=>true});
  assert.equal(read().length,0);
  metadata[ID+"/lightVisual"].covered=false;
  assert.deepEqual(read().map(e => e.targetIds),[["one"]]);
});
