import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {DREAM_WALKER as WALKER} from "../src/druidOptions.js";
import {pcAttackFeatureSpellRequest} from "../src/pcAttackFeatureSpellCore.js";

const {activateClassFeature,resetClassFeatureResources,shortRestClassFeatureResources}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
test("DR5c · il consumo al tavolo blocca Scrutare fino al riposo lungo e si annulla",async()=>{
  const card={characterBuild:[{classId:"druido",level:14,subclassId:"druido-circolo-dei-sogni"}],abilityModifiers:{wis:4}};
  await reset([token("d",{attitude:"pc",initiativeCard:card})]);
  const cast=()=>pcAttackFeatureSpellRequest({featureId:WALKER,sourceId:"d",spellId:"scrying",card,
    resources:meta("d").classFeatureState?.resources});
  const spend=()=>activateClassFeature({sourceId:"d",featureId:WALKER});
  assert.ok(cast().request);
  await spend();
  assert.ok(cast().error);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.ok(cast().request);
  await spend();
  await shortRestClassFeatureResources("d");
  assert.ok(cast().error);
  await assert.rejects(spend());
  await resetClassFeatureResources("d",{longRest:true});
  assert.ok(cast().request);
});
