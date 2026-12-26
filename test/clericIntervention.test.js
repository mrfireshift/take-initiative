import test from "node:test";
import assert from "node:assert/strict";
import {cleanup,reset,token,sdk,meta,history,apply} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {INTERVENTION,interventionPool} from "../src/clericOptions.js";
import {getClassFeatureDefinition} from "../src/classFeatureCatalog.js";
const {activateClassFeature,deactivateClassFeature,shortRestClassFeatureResources,resetClassFeatureResources}=await import("../src/classFeatureRuntime.js");
const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
test.after(cleanup);
const turn=(round=1,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["c","a"],current,round}});
const invoke=mode=>activateClassFeature({sourceId:"c",featureId:INTERVENTION,mode});
async function setup(level=10) {
  const characterBuild=[{classId:"chierico",level}];
  if (level<20) characterBuild.push({classId:"guerriero",level:20-level});
  await reset([token("c",{attitude:"pc",inInitiative:true,initiativeCard:{characterBuild}}),token("a")]);
  await turn();
}
const state=()=>meta("c").classFeatureState;
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("CH2b · il fallimento impegna azione e uso fino al riposo lungo",async()=>{
  await setup();
  await assert.rejects(invoke(),/esito/);
  await turn(1,1);
  await assert.rejects(invoke("success"),/turno/);
  await turn();
  await invoke("failure");
  assert.equal(state().resources[interventionPool.id].current,0);
  assert.equal(state().instances.length,0);
  assert.equal(meta("c").pcAttackState.monkTurn.actionFeature,INTERVENTION);
  await undo();
  assert.ok(!meta("c").pcAttackState);
  await invoke("failure");
  await turn(2);
  await shortRestClassFeatureResources("c");
  await assert.rejects(invoke("success"),/riposo lungo/);
  await resetClassFeatureResources("c",{longRest:true});
  assert.equal(state().resources[interventionPool.id].current,1);
  await invoke("success");
});

test("CH2b · sette giorni di gioco non equivalgono a sette riposi. Scadenza decisa dal GM e Annulla",async()=>{
  await setup(19);
  const {instance}=await invoke("success");
  assert.equal(state().instances[0].expiresRound,null);
  assert.ok(!meta("c").conditions?.instances?.length);
  await undo();
  assert.ok(!state()?.instances?.length);
  const later=await invoke("success");
  assert.ok(later.instance.instanceId!==instance.instanceId);
  await turn(4);
  for(let i=0;i<7;i++) await resetClassFeatureResources("c",{longRest:true});
  await assert.rejects(invoke("failure"),/sette giorni/);
  await deactivateClassFeature("c",later.instance.instanceId);
  await invoke("failure");
  assert.equal(state().resources[interventionPool.id].current,0);
});

test("CH2b · solo al 20° da Chierico il successo è automatico. Nessun tiro se incapacitato",async()=>{
  const feature=getClassFeatureDefinition(INTERVENTION);
  await setup(19);
  const form=()=>pcAttackFeatureForm(feature,{},{card:meta("c").initiativeCard});
  assert.ok(pcAttackFeatureRequest(feature,form(),{},{sourceId:"c"}).error);
  await setup(20);
  assert.equal(form().fields.length,0);
  assert.equal(pcAttackFeatureRequest(feature,form(),{},{sourceId:"c"}).params.mode,"success");
  await invoke();
  assert.equal(state().instances.length,1);
  await setup();
  await apply([{type:"condition:add",targetIds:["c"],conditionName:"Incapacitato"}]);
  await assert.rejects(invoke("success"),/incapacitato/);
});
