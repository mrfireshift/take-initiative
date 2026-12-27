import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,history,sdk} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {takeGroupRest,activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {getClassFeatureDefinition}=await import("../src/classFeatureCatalog.js");
const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
test.after(cleanup);
const featureId="stregone-anima-meccanica-ripristino-dell-equilibrio";
const state={order:["a","e","d"],round:1,current:0};
const uses=()=>meta("d").classFeatureState?.resources?.[featureId+"-usi"]?.current ?? 6;
const spend=(targetIds=[],extra={})=>activateClassFeature({sourceId:"d",featureId,targetIds,...extra});
async function setup(level=1){
  const characterBuild=[{classId:"stregone",level,subclassId:"stregone-anima-meccanica"},{classId:"mago",level:20-level}];
  await reset([token("d",{attitude:"pc",inInitiative:true,initiativeCard:{characterBuild}}),
    {...token("a",{attitude:"ally",inInitiative:true}),position:{x:1200,y:0}},
    {...token("e",{attitude:"enemy",inInitiative:true}),position:{x:1300,y:0}}]);
  await sdk.scene.setMetadata({[ID+"/state"]:state});
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  sdk.scene.items.getItemBounds=async()=>null;
}
test("ST9g · chi tira è visibile entro 18 m, una reazione e un uso, Annulla ripristina entrambi",async()=>{
  await setup();
  await assert.rejects(spend(["e"]));
  await assert.rejects(spend(["a","e"]));
  await assert.rejects(spend(["gone"]));
  await assert.rejects(spend(["a"],{spendReaction:false}));
  assert.equal(uses(),6);
  await spend(["a"]);
  assert.equal(uses(),5);
  await assert.rejects(spend(["a"]),/reazione/i);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(uses(),6);
  await spend(["d"]);
  assert.equal(uses(),5);
  await takeGroupRest({sourceIds:["d"],longRest:false});
  assert.equal(uses(),5);
  await takeGroupRest({sourceIds:["d"],longRest:true});
  assert.equal(uses(),6);
});
test("ST9g · un tiro al tavolo, blocco per cecità, incapacitato e riserva esaurita",async()=>{
  const feature=getClassFeatureDefinition(featureId);
  for (const condition of ["Accecato","Stordito"]) {
    await setup();
    meta("d").conditions={instances:[{id:"block",active:true,condition}]};
    await assert.rejects(spend(["a"]));
    assert.ok(pcAttackFeatureForm(feature,{},{item:items[0],turnState:state}).disabledReason);
    assert.equal(uses(),6);
  }
  await setup();
  const form=pcAttackFeatureForm(feature,{},{item:items[0],turnState:state});
  assert.equal(form.label,"Normalizza tiro");
  const req=pcAttackFeatureRequest(feature,form,{},{sourceId:"d",targetIds:["a"]});
  assert.deepEqual(req.params.targetIds,["a"]);
  await activateClassFeature(req.params);
  assert.equal(uses(),5);
  await setup();
  meta("d").classFeatureState={resources:{[featureId+"-usi"]:{current:0}}};
  await assert.rejects(spend());
  assert.equal(uses(),0);
});
