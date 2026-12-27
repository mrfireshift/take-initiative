import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {FAITHFUL_SUMMONS} from "../src/druidOptions.js";
const {activateClassFeature,deactivateClassFeature,takeGroupRest}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const summon=()=>activateClassFeature({sourceId:"d",featureId:FAITHFUL_SUMMONS});
const remaining=()=>meta("d").classFeatureState?.resources?.[FAITHFUL_SUMMONS+"-usi"]?.current ?? 1;
async function setup(level=14,hp=0,condition=""){
  const characterBuild=[{classId:"druido",level,subclassId:"druido-circolo-del-pastore"},{classId:"mago",level:5}];
  await reset([token("d",{hp,hpMax:55,attitude:"pc",inInitiative:true,initiativeCard:{characterBuild},
    conditions:{instances:condition?[{condition,id:"cause",active:true}]:[]}}),token("a")]);
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["d","a"],round:1,current:1}});
}
test("DR6f3 · fuori turno a zero PF, senza azione, slot o concentrazione, un solo Annulla",async()=>{
  await setup();
  const {instance}=await summon();
  assert.equal(instance.expiresRound,600);
  assert.equal(remaining(),0);
  assert.equal(meta("d").hp,0);
  assert.ok(!meta("d").pcAttackState?.monkTurn);
  assert.ok(!Object.keys(meta("d").classFeatureState.resources).some(key=>key.startsWith("spell-slot")));
  assert.ok(meta("d").conditions.instances.some(c=>c.effectId===FAITHFUL_SUMMONS));
  await assert.rejects(summon());
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(remaining(),1);
  assert.ok(!meta("d").conditions?.instances?.some(c=>c.effectId===FAITHFUL_SUMMONS));
});
test("DR6f3 · incapacità indiretta, congedo e ricarica al solo riposo lungo",async()=>{
  await setup(14,32,"Stordito");
  const {instance}=await summon();
  await deactivateClassFeature("d",instance.instanceId);
  assert.ok(!meta("d").conditions.instances.some(c=>c.effectId===FAITHFUL_SUMMONS));
  assert.equal(remaining(),0);
  await takeGroupRest({sourceIds:["d"],longRest:false});
  assert.equal(remaining(),0);
  await takeGroupRest({sourceIds:["d"],longRest:true});
  assert.equal(remaining(),1);
});
test("DR6f3 · nessuna spesa senza innesco, alla morte o prima del 14°",async()=>{
  for (const [level,hp,condition] of [[14,22,""],[14,0,"Morto"],[13,0,""]]) {
    await setup(level,hp,condition);
    await assert.rejects(summon());
    assert.equal(remaining(),1);
  }
});
