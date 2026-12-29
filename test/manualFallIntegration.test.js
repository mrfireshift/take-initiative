import test from "node:test";
import assert from "node:assert/strict";
import { reset, cleanup, token, items, meta, sdk, history } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
const { writeElevationForItems } = await import("../src/distance3d.js");
const { buildDeferredEffectResolution } = await import("../src/reminderResolutionCore.js");
const { resolveReminder } = await import("../src/reminderResolution.js");
test.after(cleanup);
sdk.scene.grid = { getScale: async () => ({ parsed: { multiplier: 1.5, unit: "m" } }), getDpi: async () => 150 };
const falls = id => (meta(id).conditions?.instances || []).filter(c => c.effectId === "zone-fall");

test("Imposta quota su più token usa il dislivello di ciascuno, anche in volo. Ignora lascia la quota e i PF intatti", async () => {
  await reset([token("a",{elevation:9,initiativeCard:{monster:{speeds:{fly:12}}}}),
    token("b",{elevation:4.5}),token("c",{elevation:1.5}),token("d",{elevation:6})]);
  await writeElevationForItems(["a","b","c","d","a"],3,true);
  assert.deepEqual(["a","b","c","d"].map(id=>falls(id).map(f=>f.condition)),[["Caduta da 6 m"],[],[],["Caduta da 3 m"]]);
  assert.ok(items.every(item=>item.metadata.foreign==="keep" && meta(item.id).climbing));
  await writeElevationForItems(["a"],3,null);
  assert.equal(falls("a").length,1);
  const instance=falls("a")[0];
  const activationId="manual-fall-a";
  const resolution=buildDeferredEffectResolution({item:items[0],instance,deferredEffect:instance.deferredEffects[0],activationId});
  assert.deepEqual(resolution.activation.resolutionData.manualFall,{from:"9 m",to:"3 m"});
  const notice={activationId,resolution,targets:[{id:"a"}]};
  const result=await resolveReminder({notice,outcome:"ignore",damageRoll:""});
  assert.equal(result.status,"applied",result.message);
  assert.deepEqual([meta("a").hp,meta("a").elevation,falls("a").length,falls("d").length],[300,3,0,1]);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(falls("a").length,1);
  assert.equal(meta("a").hp,300);
});
