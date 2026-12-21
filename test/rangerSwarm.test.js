import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,history,sdk,apply} from "../test-support/sharedHpHarness.js";
const {currentSceneEpoch}=await import("../src/sceneEpoch.js");
const {ID}=await import("../src/constants.js");
const runtime=await import("../src/classFeatureRuntime.js");
const subclassId="ranger-custode-degli-sciami",tide=subclassId+"-marea-avvolgente";
const pool=tide+"-usi";
async function prepare(level=7,other=[]) {
  const initiativeCard={characterBuild:[{classId:"ranger",level,subclassId},...other],abilityModifiers:{wis:3}};
  await reset([token("r",{attitude:"pc",inInitiative:true,initiativeCard}),token("t",{attitude:"enemy"})]);
  await turn(1);
}
const turn=(round,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["r","t"],round,current}});
const activate=()=>runtime.activateClassFeature({sourceId:"r",featureId:tide});
const flying=()=>meta("r").conditions?.instances?.some(c=>c.effectId===tide);
const uses=()=>meta("r").classFeatureState?.resources?.[pool]?.current;
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
test.after(cleanup);
test("R11g · Marea Avvolgente spende azione bonus e uso per competenza totale, anche in multiclasse",async()=>{
  await prepare(6,[{classId:"ladro",level:3}]);
  await assert.rejects(activate());
  await prepare(7,[{classId:"ladro",level:2}]);
  await turn(1,1);
  await assert.rejects(activate(),/turno/);
  await turn(2);
  await activate();
  assert.ok(flying());
  assert.equal(uses(),3);
  assert.ok(meta("r").pcAttackState?.monkTurn?.bonus);
  await undo();
  assert.ok(!flying());
  assert.ok(!meta("r").pcAttackState?.monkTurn?.bonus);
  for(let i=0;i<4;i++) {
    await turn(3+i);
    await activate();
    const live=meta("r").classFeatureState.instances.find(i=>i.featureId===tide);
    await runtime.deactivateClassFeature("r",live.instanceId);
    await assert.rejects(activate());
    assert.equal(uses(),3-i);
  }
  await turn(8);
  await runtime.shortRestClassFeatureResources("r");
  assert.equal(uses(),0);
  await assert.rejects(activate());
  await runtime.takeGroupRest({sourceIds:["r"],longRest:true});
  await activate();
  assert.equal(uses(),3);
});
test("R11g · incapacitato termina il volo, Annulla lo restituisce",async()=>{
  await prepare();
  await activate();
  await apply([{type:"condition:add",targetIds:["r"],conditionName:"Stordito",instanceIds:{r:"stunned"},
    options:{type:"automatic",sourceId:"t",manualRemoval:true,expiry:{mode:"manual"}}},{type:"condition:automate",subjectIds:["r"]}]);
  assert.ok(!flying());
  assert.equal(uses(),2);
  assert.ok(!meta("r").classFeatureState?.instances?.some(i=>i.featureId===tide));
  await turn(2);
  await assert.rejects(activate(),/incapacitato/);
  await undo();
  assert.ok(flying());
});
