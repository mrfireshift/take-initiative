import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,sdk,history,items} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {activateClassFeature,shortRestClassFeatureResources,resetClassFeatureResources}=await import("../src/classFeatureRuntime.js");
const {getClassFeatureDefinition}=await import("../src/classFeatureCatalog.js");
const {pcAttackFeatureForm}=await import("../src/pcAttackFeatureFormCore.js");
test.after(cleanup);
const id="stregone-anima-divina-recupero-ultraterreno";
const pool=id+"-usi";
const state=(round=1,current=0)=>({order:["s","a"],round,current});
const turn=(...args)=>sdk.scene.setMetadata({[ID+"/state"]:state(...args)});
async function setup(hp=10,hpMax=21,extra={}){
  const characterBuild=[{classId:"stregone",level:18,subclassId:"stregone-anima-divina"},{classId:"mago",level:2}];
  await reset([token("s",{attitude:"pc",inInitiative:true,initiativeCard:{characterBuild},hp,hpMax,tempHp:3,...extra}),token("a")]);
  await turn();
}
const uses=()=>meta("s").classFeatureState?.resources?.[pool]?.current??1;
const cast=()=>activateClassFeature({sourceId:"s",featureId:id});
const bonus=()=>meta("s").pcAttackState?.monkTurn?.bonus;
const form=()=>pcAttackFeatureForm(getClassFeatureDefinition(id),{},{item:items[0],sourceId:"s",card:meta("s").initiativeCard,turnState:state()});
test("ST6d · metà esatta non basta, neanche da incapacitato o con la bonus usata",async()=>{
  for (const [hp,max,extra] of [[10,20],[11,21],[0,21],[8,21,{conditions:{instances:[{id:"stun",active:true,condition:"Stordito"}]}}]]){
    await setup(hp,max,extra);
    assert.ok(form().disabledReason);
    await assert.rejects(cast());
    assert.equal(uses(),1);
    assert.ok(!bonus());
  }
  await setup();
  await turn(1,1);
  await assert.rejects(cast(),/turno/);
  await turn();
  await activateClassFeature({sourceId:"s",featureId:"stregone-anima-divina-ali-ultraterrene"});
  await assert.rejects(cast(),/bonus/);
  assert.equal(uses(),1);
});
test("ST6d · 10 su 21, recupero arrotondato per difetto, un solo Annulla",async()=>{
  await setup();
  assert.match(form().label,/10 PF/);
  await cast();
  assert.deepEqual([meta("s").hp,meta("s").hpMax,meta("s").tempHp,bonus(),uses()],[20,21,3,"unearthlyRecovery",0]);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("s").hp,10);
  assert.ok(!bonus());
  assert.equal(uses(),1);
});
test("ST6d · solo il riposo lungo ripristina Recupero Ultraterreno",async()=>{
  await setup(1,20);
  await cast();
  assert.equal(meta("s").hp,11);
  await shortRestClassFeatureResources("s");
  assert.equal(uses(),0);
  await resetClassFeatureResources("s",{longRest:true});
  assert.equal(uses(),1);
});
