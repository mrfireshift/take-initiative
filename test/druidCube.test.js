import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,sdk,history,items} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {activateClassFeature,placeClassFeatureVisual}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const turn=(round=1,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["d","a"],round,current}});
const state=()=>meta("d").pcAttackState?.monkTurn;
async function setup(tempHp=0){
  const characterBuild=[{classId:"druido",level:10,subclassId:"druido-circolo-delle-spore"}];
  await reset([token("d",{attitude:"pc",inInitiative:true,initiativeCard:{characterBuild},hp:17,hpMax:31,tempHp}),token("a")]);
  items[0].position={x:0,y:0};
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  await turn();
  await activate();
}
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const entity="druido-circolo-delle-spore-entita-simbiotica";
const activate=()=>activateClassFeature({sourceId:"d",featureId:entity});
const id="druido-circolo-delle-spore-diffusione-di-spore";
const cube=()=>meta("d").classFeatureState?.instances?.find(i=>i.featureId===id);
const cloud=()=>meta("d").conditions?.instances?.find(i=>i.effectId===id && i.active!==false);
const {activeFeatureStays}=await import("../src/embersVisualRehydrationCore.js");
test("DR7h2 · anche la console chiede la casella e il congedo costa il bonus",async()=>{
  await setup();
  const {getClassFeatureDefinition}=await import("../src/classFeatureCatalog.js");
  const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
  const feature=getClassFeatureDefinition(id);
  const form=pcAttackFeatureForm(feature,{activeFeatureIds:[entity]},{item:items[0],sourceId:"d",card:meta("d").initiativeCard,turnState:{round:1,current:0,order:["d","a"]}});
  const req=pcAttackFeatureRequest(feature,form,{},{sourceId:"d"});
  assert.equal(form.disabledReason,"");
  assert.ok(form.cube);
  assert.equal(req.cell?.meters,9);
  assert.equal(req.params.expectedCube,"");
  await activateClassFeature({...req.params,position:{x:200,y:0}});
  const end=pcAttackFeatureRequest(feature,{kind:"end",instanceId:cube().instanceId},{},{sourceId:"d"});
  assert.equal(end.args[2].voluntary,true);
});
const cast=(x,opts={})=>activateClassFeature({sourceId:"d",featureId:id,position:{x,y:0},...opts});
const stays=()=>activeFeatureStays(items[0]).filter(s=>s.featureId===id);
test("DR7h2 · prima casella entro 9 m, sostituzione e Annulla ricostruiscono un solo cubo",async()=>{
  await setup();
  await cast(600,{expectedTurn:"1:0:d"});
  const old=cube().instanceId;
  const before=structuredClone(meta("d").conditions);
  const oldStay=stays()[0].instanceId;
  assert.equal(cloud().mechanics?.cube?.parentId,old);
  assert.deepEqual(stays().map(s=>s.point),[{x:650,y:50}]);
  await assert.rejects(cast(200),/bonus/i);
  await turn(2);
  await cast(200,{expectedTurn:"2:0:d",expectedCube:old});
  assert.equal(cube().expiresRound,11);
  assert.notEqual(cube().instanceId,old);
  const {extractUndoVisualReconciliation}=await import("../src/embersUndoVisualCore.js");
  const plan=extractUndoVisualReconciliation({status:"applied",changes:[
    {id:"d",before:{conditions:meta("d").conditions},after:{conditions:before}}
  ]});
  assert.ok(plan.removed.some(e=>e.lifecycleId===stays()[0].instanceId));
  assert.ok(plan.restored.some(e=>e.lifecycleId===oldStay));
  assert.deepEqual(stays().map(s=>s.point),[{x:250,y:50}]);
  assert.equal(meta("d").conditions.instances.filter(c=>c.effectId===id).length,1);
  await undo();
  assert.equal(cube()?.instanceId,old);
  assert.deepEqual(stays().map(s=>s.point),[{x:650,y:50}]);
  await cast(100);
});
test("DR7h2 · posizione e conferme non valide non toccano stato e azione",async()=>{
  await setup();
  await assert.rejects(cast(700),/9 m/);
  await assert.rejects(cast(100,{expectedTurn:"3:0:d"}),/urn/);
  await assert.rejects(cast(100,{expectedCube:"inesistente"}),/cub/i);
  assert.ok(!state().bonus && !cube());
  await cast(100);
  await turn(2);
  await assert.rejects(placeClassFeatureVisual({sourceId:"d",featureId:id,position:{x:200,y:0}}),/bonus/i);
  await assert.rejects(cast(700),/9 m/);
  assert.deepEqual(stays().map(s=>s.point),[{x:150,y:50}]);
});
