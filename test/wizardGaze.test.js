import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,apply,damage,meta,items,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {hasEffectiveCondition,getEffectiveConditionInstances} from "../src/conditionRulesCore.js";
import {resolveMovementProfile} from "../src/movementProfileCore.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {requireAppliedEffectsMutation}=await import("../src/effectsMutations.js");
test.after(cleanup);
const gaze="mago-scuola-di-ammaliamento-sguardo-ipnotico";
const setup=async()=>{
  const card={characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-ammaliamento",level:2}],abilityModifiers:{int:3}};
  await reset([token("m",{attitude:"pc",inInitiative:true,initiativeCard:card}),token("a",{inInitiative:true}),token("b",{inInitiative:true})]);
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["m","a","b"],current:0,round:2}});
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
};
const use=(...targetIds)=>activateClassFeature({sourceId:"m",featureId:gaze,mode:"failed",targetIds});
const conditions=(id="a")=>meta(id).conditions?.instances??[];
const set=(id,...names)=>{meta(id).conditions={version:2,instances:names.map((condition,i)=>({id:"old-"+i,condition,active:true}))};};

test("MG6a · lo Sguardo incapacita solo durante il fascino. Danno e Annulla non lasciano condizioni separate",async()=>{
  await setup();
  await use("a");
  const [charm]=conditions();
  assert.equal(charm.effectId,gaze);
  assert.equal(charm.condition,"Affascinato");
  assert.deepEqual(charm.expiry,{mode:"turn-end",actor:"source",actorId:"m",remaining:1,anchor:"next-turn"});
  assert.equal(resolveMovementProfile(9,conditions()).speedMeters,0);
  assert.ok(hasEffectiveCondition(conditions(),"Incapacitato"));
  assert.equal(conditions().length,1);
  assert.ok(!hasEffectiveCondition([{...charm,effectId:"altro"}],"Incapacitato"));
  assert.ok(!hasEffectiveCondition([{...charm,active:false}],"Incapacitato"));
  const both=getEffectiveConditionInstances([charm,{id:"stun",condition:"Stordito"}]);
  assert.equal(both.filter(i=>i.condition==="Incapacitato").length,1);
  requireAppliedEffectsMutation(await apply([damage("a",1)]));
  assert.ok(!hasEffectiveCondition(conditions(),"Incapacitato"));
  assert.ok(!hasEffectiveCondition(conditions(),"Affascinato"));
  assert.equal(resolveMovementProfile(9,conditions()).speedMeters,9);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.ok(hasEffectiveCondition(conditions(),"Incapacitato"));
});

test("MG6a · il Mago deve agire e vedere, il bersaglio vedere o sentire. Immunità, distanza e selezione",async()=>{
  await setup();
  await assert.rejects(use("m"));
  await assert.rejects(use("a","b"));
  items[1].position.x=500;
  await assert.rejects(use("a"));
  items[1].position.x=0;
  set("m","Incapacitato");
  await assert.rejects(use("a"),/incapacitato/);
  set("m","Accecato");
  await assert.rejects(use("a"),/vedere/);
  set("m");
  meta("a").initiativeCard={monster:{conditionImmunities:["Affascinato"]}};
  await assert.rejects(use("a"),/immune/);
  meta("a").initiativeCard={};
  set("a","Assordato","Accecato");
  await assert.rejects(use("a"),/sente/);
  assert.ok(!conditions().some(c=>c.effectId===gaze));
  for (const sense of ["Assordato","Accecato"]) {
    await setup();
    set("a",sense);
    await use("a");
    assert.ok(conditions().some(c=>c.effectId===gaze));
  }
});

const {resetClassFeatureResources,shortRestClassFeatureResources}=await import("../src/classFeatureRuntime.js");
const {actorStateFromMeta,actorStateRestoreMeta}=await import("../src/actorStateArchiveCore.js");
const {getClassFeatureDefinition}=await import("../src/classFeatureCatalog.js");
const {pcAttackFeatureForm,pcAttackFeatureRequest,pcAttackFeatureState}=await import("../src/pcAttackFeatureFormCore.js");
const later=(round,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["m","a","b"],round,current}});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const form=(round,values={})=>{
  const card=meta("m").initiativeCard, feature=getClassFeatureDefinition(gaze);
  const state=pcAttackFeatureState(card,meta("m").classFeatureState,[feature],round);
  const view=pcAttackFeatureForm(feature,state,{values,item:items[0],sourceId:"m",card,turnState:{round,current:0,order:["m","a","b"]}});
  return {view,request:pcAttackFeatureRequest(feature,view,values,{sourceId:"m",targetIds:["a"]})};
};
test("MG6b · TS superato, azione, Annulla, archivio e riposi. Un’altra creatura resta valida",async()=>{
  await setup();
  const {view,request}=form(2,{mode:"passed"});
  assert.match(view.note,/CD 13/);
  assert.equal(request.params.mode,"passed");
  await activateClassFeature(request.params);
  assert.equal(conditions().length,0);
  assert.equal(meta("m").pcAttackState.monkTurn.actionFeature,gaze);
  assert.deepEqual(meta("m").hypnoticGazeExcluded,["token:a"]);
  const saved=actorStateFromMeta(meta("m"));
  assert.deepEqual(actorStateRestoreMeta({},saved).hypnoticGazeExcluded,["token:a"]);
  await undo();
  assert.ok(!meta("m").hypnoticGazeExcluded);
  await activateClassFeature(request.params);
  await assert.rejects(use("b"),/Azione/);
  await later(3);
  await assert.rejects(activateClassFeature(request.params),/Turno/);
  await shortRestClassFeatureResources("m");
  await assert.rejects(use("a"),/riposo lungo/);
  await use("b");
  assert.ok(conditions("b").some(c=>c.effectId===gaze));
  await resetClassFeatureResources("m",{longRest:true});
  assert.ok(!meta("m").hypnoticGazeExcluded);
  assert.ok(!conditions("b").some(c=>c.effectId===gaze));
  await later(4);
  await use("a");
});
test("T09 · due rinnovi e Annulla mantengono lo stesso ciclo, il danno lo chiude",async t=>{
  await setup();
  const {activeMatchedVisualLifecycles}=await import("../src/embersVisualRehydrationCore.js");
  const events=[];
  t.after(sdk.broadcast.onMessage(ID+"/embers-matched-visual",({data})=>{
    if (data.spellId===gaze) events.push(data);
  }));
  const current=()=>activeMatchedVisualLifecycles(items,{isFeatureVisual:id=>id===gaze});
  await use("a");
  const [first]=current();
  for (const round of [3,4]) {
    await later(round);
    await activateClassFeature({sourceId:"m",featureId:gaze,renewInstanceId:conditions()[0].parentEffectId});
    assert.deepEqual(current(),[first]);
  }
  await undo();
  assert.deepEqual(current(),[first]);
  requireAppliedEffectsMutation(await apply([damage("a",1)]));
  assert.deepEqual(current(),[]);
  await undo();
  assert.deepEqual(current(),[first]);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(events.map(event=>[event.mode,event.lifecycleId]),[["start",first.lifecycleId],["end",first.lifecycleId]]);
});

test("MG6b · Mantieni spende la nuova azione senza ripetere il TS. Danno, cambio turno e rinnovo obsoleto",async()=>{
  await setup();
  await use("a");
  const old=conditions()[0].parentEffectId;
  const renew=()=>activateClassFeature({sourceId:"m",featureId:gaze,renewInstanceId:old});
  assert.equal(form(2).view.label,"Termina");
  await assert.rejects(renew());
  await later(2,1);
  await assert.rejects(renew());
  await later(3);
  set("m","Accecato");
  const {view,request}=form(3,{follow:"keep:"+old});
  assert.equal(view.label,"Mantieni");
  assert.equal(request.params.renewInstanceId,old);
  assert.ok(!request.params.targetIds);
  await activateClassFeature(request.params);
  assert.equal(conditions().length,1);
  assert.notEqual(conditions()[0].parentEffectId,old);
  assert.equal(meta("m").pcAttackState.monkTurn.actionFeature,gaze);
  await undo();
  assert.equal(conditions()[0].parentEffectId,old);
  requireAppliedEffectsMutation(await apply([damage("a",1)]));
  await assert.rejects(renew());
  await assert.rejects(use("a"),/vedere/);
  set("m");
  await assert.rejects(use("a"),/riposo lungo/);
});
