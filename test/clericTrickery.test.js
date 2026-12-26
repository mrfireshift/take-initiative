import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,apply,meta,items,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {CLERIC_CHANNEL,DUPLICITY,TRICKSTER,TRICKERY_CLOAK} from "../src/clericOptions.js";
const {activateClassFeature,deactivateClassFeature,moveDuplicate}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const card={characterBuild:[{classId:"chierico",level:17,subclassId:"chierico-dominio-dell-inganno"}],abilityModifiers:{wis:3}};
const turn=(round=1)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["c","a","b"],round,current:0}});
async function setup(){
  await reset([token("c",{attitude:"pc",inInitiative:true,initiativeCard:card}),
    token("a"),token("b")]);
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  await turn();
}
const conc=ID+"/concentration";
test("CH6h · il duplicato occupa la concentrazione e termina quando si spezza",async()=>{
  await setup();
  await assert.rejects(activateClassFeature({sourceId:"c",featureId:DUPLICITY,duplicateFocus:"old"}),/concentrazione/);
  const {instance}=await cast(DUPLICITY);
  assert.equal(instance.expiresRound,10);
  assert.equal(meta("c").pcAttackState.monkTurn.actionFeature,DUPLICITY);
  assert.equal(meta("c").classFeatureState.resources[CLERIC_CHANNEL].current,1);
  assert.equal(Object.values(meta("c")[conc])[0].instanceId,instance.instanceId);
  await apply([{type:"concentration:break",casterIds:["c"]}],{operationId:"broken"});
  assert.ok(!active("c",DUPLICITY));
  assert.equal(meta("c").classFeatureState.instances.length,0);
  await undo();
  assert.ok(active("c",DUPLICITY));
  assert.equal(Object.values(meta("c")[conc])[0].instanceId,instance.instanceId);
});
test("CH6h · chiudere il duplicato libera la concentrazione",async()=>{
  await setup();
  const {instance}=await cast(DUPLICITY);
  await deactivateClassFeature("c",instance.instanceId);
  assert.equal(Object.keys(meta("c")[conc] || {}).length,0);
  assert.ok(!active("c",DUPLICITY));
});

test("CH6i · una sola azione bonus per tutte le copie, Annulla non interrompe la concentrazione",async()=>{
  await setup();
  const {instance}=await cast(DUPLICITY);
  const move=(turn="1:0:c")=>moveDuplicate("c",instance.instanceId,turn);
  await assert.rejects(move("old"),/turno/);
  await move();
  assert.equal(meta("c").pcAttackState.monkTurn.bonus,"moveCopy");
  assert.equal(meta("c").classFeatureState.resources[CLERIC_CHANNEL].current,1);
  await assert.rejects(move(),/bonus/);
  await undo();
  assert.ok(!meta("c").pcAttackState.monkTurn.bonus);
  assert.equal(Object.values(meta("c")[conc])[0].instanceId,instance.instanceId);
  await turn(11);
  await assert.rejects(move("11:0:c"),/attivo/);
});

const {monkCastEnds}=await import("../src/monkHandCore.js");
const cast=(featureId,id="c")=>activateClassFeature({sourceId:"c",featureId,targetIds:[id]});
const active=(id,f)=>meta(id).conditions?.instances?.find(c=>c.effectId===f && c.active!==false);
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("CH6g · Benedizione tocca un altro e termina al riuso, Annulla ripristina il primo bersaglio",async()=>{
  await setup();
  await assert.rejects(cast(TRICKSTER));
  const {instance}=await cast(TRICKSTER,"a");
  assert.equal(instance.expiresRound,600);
  assert.ok(active("a",TRICKSTER));
  await assert.rejects(cast(TRICKSTER,"b"),/azione/i);
  await turn(2);
  await cast(TRICKSTER,"b");
  assert.ok(!active("a",TRICKSTER) && active("b",TRICKSTER));
  await undo();
  assert.ok(active("a",TRICKSTER) && !active("b",TRICKSTER));
});
test("CH6g · Manto fino a fine turno successivo, anche un lancio non ostile lo interrompe da solo",async()=>{
  await setup();
  await cast(TRICKERY_CLOAK);
  const pill=active("c",TRICKERY_CLOAK);
  assert.equal(pill.expiry.mode,"turn-end");
  assert.equal(pill.expiry.anchor,"next-turn");
  assert.equal(meta("c").classFeatureState.resources[CLERIC_CHANNEL].current,1);
  assert.equal(meta("c").pcAttackState.monkTurn.actionFeature,TRICKERY_CLOAK);
  meta("c").conditions.instances.push({id:"other",condition:"Invisibile",type:"manual",active:true});
  const ops=monkCastEnds(items.find(i=>i.id==="c"),false);
  assert.deepEqual(ops[0].removals,[{itemId:"c",instanceId:pill.id}]);
  await apply(ops,{operationId:"cast"});
  assert.ok(!active("c",TRICKERY_CLOAK));
  assert.ok(meta("c").conditions.instances.some(c=>c.id==="other"));
  assert.equal(meta("c").classFeatureState.instances.length,0);
  await undo();
  assert.ok(active("c",TRICKERY_CLOAK));
});
