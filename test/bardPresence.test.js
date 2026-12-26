import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,apply,meta,items,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {UNBREAKABLE} from "../src/bardSongs.js";
import {majestyAttempt,majestySources} from "../src/bardPresence.js";
const {activateClassFeature,shortRestClassFeatureResources}=await import("../src/classFeatureRuntime.js");
const {attackTargetReactions}=await import("../src/attackReactionsCore.js");
const {recordMajestySave}=await import("../src/attackReactionsRuntime.js");
const {buildPcAttackMutation}=await import("../src/pcAttackCore.js");
const {requireAppliedEffectsMutation}=await import("../src/effectsMutations.js");
test.after(cleanup);
const turn={order:["b","a","c"],current:0,round:2},later={...turn,current:1};
const card={characterBuild:[{classId:"bardo",subclassId:"bardo-collegio-dell-incanto",level:14}],abilityModifiers:{cha:3}};
const setTurn=async t=>sdk.scene.setMetadata({[ID+"/state"]:t});
const start=()=>activateClassFeature({sourceId:"b",featureId:UNBREAKABLE});
async function setup(){
  await reset([token("b",{attitude:"pc",inInitiative:true,initiativeCard:card}),token("a",{inInitiative:true}),token("c",{inInitiative:true})]);
  await setTurn(turn);
  await start();
  await setTurn(later);
}
const active=()=>meta("b").classFeatureState?.instances?.some(i=>i.featureId===UNBREAKABLE);
const row=()=>attackTargetReactions({target:items[0],attacker:items[1],turnState:later,attack:{roll:true}}).majesty;
const tick=async(phase,actorId,turnKey)=>requireAppliedEffectsMutation(await apply([{type:"effects:tick-boundaries",targetIds:["a","b"],
  boundaries:[{phase,actorId,turnKey}]}]));
const use=()=>meta("b").classFeatureState?.resources?.[UNBREAKABLE+"-usi"]?.current;
test("BD5d · azione bonus, incapacità, ricarica al riposo breve",async()=>{
  await setup();
  assert.ok(active());
  assert.equal(use(),0);
  assert.equal(meta("b").pcAttackState.monkTurn.bonus,"presence");
  requireAppliedEffectsMutation(await apply([{type:"condition:add",conditionName:"Stordito",targetIds:["b"]}]));
  assert.ok(!active());
  assert.ok(!row());
  await shortRestClassFeatureResources("b");
  assert.equal(use(),1);
  await setTurn({...turn,round:3});
  await assert.rejects(start(),/incapacitato/);
});
test("BD5d · fallimento contro il Bardo, altri bersagli liberi e Annulla",async()=>{
  await setup();
  const offer=row();
  assert.match(offer.short,/CD 16/);
  assert.ok(!attackTargetReactions({target:items[0],attacker:items[1],turnState:later,attack:{roll:false}}).majesty);
  await recordMajestySave(offer,false);
  assert.ok(row().blocked);
  const action={id:"blade",kind:"attack",targetMode:"selection",label:"Spada",range:"melee",components:[{id:"c1",type:"slashing",formula:"1d8+4"}]};
  const plan=targetItem=>buildPcAttackMutation({action,sourceItem:items[1],targetItem,turnState:later,outcome:"miss",attackInstanceId:"blade"});
  assert.throws(()=>plan(items[0]),/Maestà/);
  assert.ok(plan(items[2]));
  await assert.rejects(recordMajestySave(offer,true));
  assert.ok(majestyAttempt(items[2],items[0],later)?.key);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(row().key,offer.key);
  await setTurn({...later,current:2});
  await assert.rejects(recordMajestySave(offer,true));
});

test("BD5d · successo una volta nel turno, svantaggio per tutto e solo il turno seguente del Bardo",async()=>{
  await setup();
  await recordMajestySave(row(),true);
  assert.ok(!row());
  assert.ok(majestyAttempt(items[1],items[0],{...later,current:2})?.key);
  assert.deepEqual(majestySources(items[1]),[]);
  await tick("start","b","3:0:b");
  assert.deepEqual(majestySources(items[1]),["b"]);
  assert.deepEqual(majestySources(items[2]),[]);
  await tick("end","b","3:0:b");
  assert.deepEqual(majestySources(items[1]),[]);
});
