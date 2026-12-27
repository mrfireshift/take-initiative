import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,history,sceneMetadata} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {getAvailableClassFeatures,getEnabledClassFeatures} from "../src/classFeatureCatalog.js";
const {activateClassFeature,shortRestClassFeatureResources,resetClassFeatureResources}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const sourceId="s",featureId="stregone-guida-magica",points="stregone-punti-stregoneria";
function card(level=5,enabled=true){
  return {characterBuild:[{classId:"stregone",level},{classId:"mago",level:20-level}],
    ...(enabled?{classFeaturesConfigured:true,enabledClassFeatureIds:["stregone-fonte-di-magia",featureId]}:{})};
}
const setup=async(level=5,enabled=true)=>{
  await reset([token(sourceId,{attitude:"pc",hp:8,hpMax:20,initiativeCard:card(level,enabled),
    classFeatureState:{resources:{[points]:{current:1}}}}),token("other")]);
  sceneMetadata["com.thebigpicture.initiative/state"].order=["other",sourceId];
};
const use=()=>activateClassFeature({sourceId,featureId});
const current=()=>meta(sourceId).classFeatureState.resources[points].current;

test("ST2d · Guida Magica dal 5° livello di classe, facoltativa e indipendente",async()=>{
  for(const [level,enabled] of [[4,true],[5,false],[5,true]]){
    const c=card(level,enabled);
    assert.equal(getAvailableClassFeatures(c.characterBuild).some(f=>f.id===featureId),level>=5);
    assert.equal(getEnabledClassFeatures(c).some(f=>f.id===featureId),level>=5 && enabled);
    if(level<5 || !enabled){
      await setup(level,enabled);
      await assert.rejects(use());
      assert.equal(current(),1);
    }
  }
});

test("ST2d · un punto dopo la prova fisica, anche fuori turno, senza azioni o condizioni aggiuntive",async()=>{
  await setup();
  await use();
  assert.equal(current(),0);
  assert.equal(meta(sourceId).pcAttackState?.monkTurn,undefined);
  assert.equal(meta(sourceId).classFeatureState.instances?.length ?? 0,0);
  await assert.rejects(use());
  assert.equal(current(),0);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(current(),1);
  await use();
  await shortRestClassFeatureResources(sourceId);
  assert.equal(current(),0);
  await resetClassFeatureResources(sourceId,{longRest:true});
  assert.equal(current(),5);
});
