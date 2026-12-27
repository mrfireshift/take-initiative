import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,apply,meta,items,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {activateClassFeature,deactivateClassFeature}=await import("../src/classFeatureRuntime.js");
const {CLASS_FEATURE_BY_ID}=await import("../src/classFeatureCatalog.js");
const {CLASS_FEATURE_AURA_META_KEY,collectActiveClassFeatureAuras,classFeatureAuraTargetIds,classFeatureAuraMembershipPlan}=await import("../src/classFeatureAuraCore.js");
const {buildCircleArea}=await import("../src/aoeGeometryCore.js");
const {planClassFeatureAuraReminder}=await import("../src/classFeatureAuraReminderCore.js");
const {buildReminderResolutionPlan}=await import("../src/reminderResolutionCore.js");
test.after(cleanup);
const id="stregone-discendenza-draconica-presenza-draconica",key=ID+"/meta",conc=ID+"/concentration";
const build=[{classId:"stregone",level:18,subclassId:"stregone-discendenza-draconica"},{classId:"mago",level:2}];
const state=(current=0,round=1)=>({order:["s","a","b"],round,current});
const turn=(...args)=>sdk.scene.setMetadata({[ID+"/state"]:state(...args)});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
async function setup(){
  const initiativeCard={characterBuild:build,abilityModifiers:{cha:4,int:1},spellSaveDC:15};
  await reset([token("s",{attitude:"pc",inInitiative:true,initiativeCard,hp:17,hpMax:31}),
    token("a",{attitude:"enemy"}),token("b",{attitude:"ally"}),token("n",{attitude:"neutral"})]);
  sdk.player.getId=async()=>"gm";
  await turn();
}
const cast=(choiceId="paura",askPresence)=>activateClassFeature({sourceId:"s",featureId:id,choiceId,askPresence});
const auraOf=()=>collectActiveClassFeatureAuras(items,{metaKey:key,featureById:CLASS_FEATURE_BY_ID,currentRound:1}).find(a=>a.featureId===id);
const points=()=>meta("s").classFeatureState?.resources?.["stregone-punti-stregoneria"]?.current;
const zone=runtime=>({id:"zone",metadata:{[CLASS_FEATURE_AURA_META_KEY]:{triggerRuntime:runtime}}});
const save=(aura,current,runtime,round=1)=>planClassFeatureAuraReminder({aura,desiredTargetIds:["a"],
  auraItem:zone(runtime),itemsById:new Map(items.map(t=>[t.id,t])),areaPosition:{x:0,y:0},initiativeState:state(current,round)});
const plan=(start,outcome)=>buildReminderResolutionPlan({notice:start.notices[0],items:[zone(start.runtime),...items],outcome});
const conditions=()=>meta("a").conditions?.instances || [];
const nextSave=aura=>save(aura,1,save(aura,0).runtime);

test("ST4f · azione, cinque punti, concentrazione e annullamento",async()=>{
  await setup();
  await turn(1);
  await assert.rejects(cast(),/turno/);
  assert.ok(!points()&&!auraOf());
  await turn();
  const {instance}=await cast();
  assert.equal(points(),13);
  assert.equal(meta("s").pcAttackState.monkTurn.actionFeature,id);
  assert.equal(instance.expiresRound,10);
  assert.equal(Object.values(meta("s")[conc])[0].instanceId,instance.instanceId);
  await deactivateClassFeature("s",instance.instanceId);
  assert.ok(!auraOf()&&!Object.values(meta("s")[conc]||{}).length);
  await undo();
  assert.ok(auraOf());
  await undo();
  assert.ok(!auraOf()&&!points()&&!meta("s").pcAttackState?.monkTurn);
});
test("ST4f · il cambio di concentrazione richiede conferma ed è annullabile",async()=>{
  await setup();
  const {spellLifecycleOperations}=await import("../src/spellLifecycleOperationsCore.js");
  await apply(spellLifecycleOperations({casterId:"s",targetIds:["s"],spellId:"heroism",name:"Eroismo",
    concentration:true,turns:10,instanceId:"before",appliedAt:{round:1,phase:"turn",turnKey:"1:0:s"}}),{operationId:"old"});
  const active=()=>Object.values(meta("s")[conc]||{}).map(c=>c.instanceId);
  await assert.rejects(cast("paura",async()=>null),/annullat/i);
  assert.ok(!points()&&!auraOf());
  assert.deepEqual(active(),["before"]);
  await cast("paura",async()=>true);
  assert.deepEqual(active(),[auraOf().instanceId]);
  await undo();
  assert.ok(!points()&&!auraOf());
  assert.deepEqual(active(),["before"]);
});
for (const [choice,condition] of [["paura","Spaventato"],["venerazione","Affascinato"]])
test("ST4f · "+condition+" a inizio turno fino alla fine della concentrazione",async()=>{
  await setup();
  await cast(choice);
  const aura=auraOf();
  const targets=classFeatureAuraTargetIds({aura,metaKey:key,area:buildCircleArea({x:0,y:0},{x:18,y:0},1,{x:0,y:0}),
    candidates:items.map(item=>({item,bounds:{min:{x:1,y:0},max:{x:2,y:1}}}))});
  assert.deepEqual(targets,["a"]);
  assert.deepEqual(classFeatureAuraMembershipPlan({aura,items,desiredTargetIds:targets,metaKey:key}).operations,[]);
  const start=nextSave(aura);
  assert.equal(start.notices.length,1);
  const [notice]=start.notices;
  assert.equal(notice.resolution.save.ability,"wis");
  assert.equal(notice.resolution.save.dc,18);
  assert.equal(save(aura,1,start.runtime).notices.length,0);
  const failure=plan(start,"failed");
  assert.equal(failure.status,"ready");
  await apply(failure.operations,{operationId:"fear"});
  const effect=conditions().find(c=>c.parentEffectId===aura.instanceId);
  assert.equal(effect.condition,condition);
  assert.equal(effect.sourceId,"s");
  const repeat=save(aura,1,save(aura,0,start.runtime,2).runtime,2);
  assert.equal(repeat.notices.length,1);
  assert.ok(!plan(repeat,"failed").operations.some(op=>op.type==="condition:add"));
  assert.deepEqual(classFeatureAuraMembershipPlan({aura,items,desiredTargetIds:[],metaKey:key}).operations,[]);
  await apply([{type:"concentration:break",casterIds:["s"]}],{operationId:"broken"});
  assert.ok(!auraOf()&&!conditions().some(c=>c.id===effect.id));
  assert.equal(plan(start,"failed").status,"stale");
  await undo();
  assert.ok(auraOf()&&conditions().some(c=>c.id===effect.id));
});

test("ST4f · successo, immunità 24 ore solo verso lo stesso Stregone anche cambiando scelta",async()=>{
  await setup();await cast();
  const aura=auraOf(),start=nextSave(aura);
  const success=plan(start,"passed");
  assert.equal(success.status,"ready");
  await apply(success.operations,{operationId:"immune"});
  const immunity=conditions().find(c=>c.effectId===id+":immune");
  assert.equal(immunity.sourceId,"s");
  assert.equal(nextSave(aura).notices.length,0);
  assert.equal(plan(start,"failed").status,"stale");
  await deactivateClassFeature("s",aura.instanceId);
  await turn(0,2);
  await cast("venerazione");
  assert.equal(nextSave(auraOf()).notices.length,0);
  const current=conditions().find(c=>c.effectId===id+":immune");
  current.sourceId="other";
  assert.equal(nextSave(auraOf()).notices.length,1);
});
