import assert from "node:assert/strict";
import test from "node:test";
import { platformName, stageDesk } from "#platform";
import { currentSceneEpoch, invalidateSceneEpoch, markSceneEpochReady } from "../src/sceneEpoch.js";
import { manualStageCue, watchCastCue } from "../src/stageCue.js";

test("A7: the GM's gestures are unique, a duplicate cast has the same opaque ID, and Owlbear stays silent", async t => {
  const previous = globalThis.window;
  t.after(() => {
    markSceneEpochReady();
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  });
  const seen = [];
  const anchors = [];
  const host = { contractVersion: "1.63", sdk: {}, clock: () => 4444 };
  globalThis.window = { __tivttHost: host };
  assert.equal(stageDesk(), null);
  host.reportStageCue = (cue, actors) => { seen.push(cue); anchors.push(actors); };
  assert.equal(manualStageCue("vfx"), false);
  for (const kind of ["story", "story", "boss"]) assert.equal(manualStageCue(kind), platformName === "vtt");
  const result = { sent: true, sceneEpoch: currentSceneEpoch(), publicImpactAt: 5555, privateName: "secret" };
  const spellIds = ["fireball", "fireball", "ray-of-frost", "lightning-bolt", "shatter", "cure-wounds"];
  for (const spellId of spellIds) watchCastCue(spellId, "secret/" + spellId, Promise.resolve(result));
  await Promise.resolve();
  if (platformName === "obr") {
    assert.equal(stageDesk(), null);
    assert.deepEqual(seen, []);
    return;
  }
  assert.equal(new Set(seen.slice(0, 3).map(cue => cue.id)).size, 3);
  assert.deepEqual(seen.slice(0, 3).map(({ id, ...cue }) => cue),
    ["story", "story", "boss"].map(kind => ({ kind, at: 4444 })));
  assert.deepEqual(seen.slice(3).map(({ id, ...cue }) => cue),
    ["fire", "fire", "ice", "lightning", "impact", "magic"].map(timbre => ({ kind: "vfx", timbre, at: 5555 })));
  for (const cue of seen) assert.match(cue.id, /^[0-9a-f]{32}$/);
  assert.equal(seen[3].id, seen[4].id);
  assert.notEqual(seen[3].id, seen[5].id);
  assert.ok(anchors.every(ids => !ids));
  watchCastCue("ray-of-frost", "single", { ...result, publicActorsOnly: true }, ["mage", "mage", "target"]);
  watchCastCue("shatter", "area", result, ["mage", "target"]);
  await Promise.resolve();
  assert.deepEqual(anchors.slice(-2), [["mage", "target"], undefined]);
  assert.ok(!JSON.stringify(seen).includes("mage"));
  seen.length = 0;
  watchCastCue("fireball", "local", { ...result, publicImpactAt: undefined });
  watchCastCue("fireball", "failed", { ...result, sent: false });
  watchCastCue("fireball", "", result);
  watchCastCue("fireball", "aborted", Promise.reject(new Error("aborted")));
  await Promise.resolve();
  watchCastCue("fireball", "old-scene", result);
  invalidateSceneEpoch();
  await Promise.resolve();
  const oldDesk = stageDesk();
  delete host.reportStageCue;
  assert.equal(oldDesk({}), false);
  host.reportStageCue = () => { throw Error("desk closed"); };
  assert.equal(manualStageCue("boss"), false);
  host.contractVersion = "2.0";
  assert.equal(stageDesk(), null);
  assert.deepEqual(seen, []);
});
