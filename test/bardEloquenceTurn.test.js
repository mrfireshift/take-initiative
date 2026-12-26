import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,sdk,history,apply,items} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {ELOQUENCE,UNSETTLING} from "../src/bardOptions.js";
import {INSPIRATION} from "../src/bardInspiration.js";
import {classSaveHints} from "../src/barbarianCore.js";
const {activateClassFeature,spendBardicInspirationDie}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const turn=(round=1,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["b","a","second"],round,current}});
const setup=async(level=5,cha=3)=>{
  const initiativeCard={characterBuild:[{classId:"bardo",subclassId:ELOQUENCE,level}],abilityModifiers:{cha}};
  await reset([token("b",{initiativeCard,attitude:"pc",inInitiative:true}),token("a",{inInitiative:true}),token("second"),
    {...token("far"),position:{x:2000,y:0}}]);
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  await turn();
};
const state=()=>meta("b").classFeatureState;
const pool=INSPIRATION+"-usi";
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const words=(value=4,id="a")=>activateClassFeature({sourceId:"b",featureId:UNSETTLING,targetIds:[id],value});

test("BD9a · Parole Inquietanti usa il bonus e il dado, avvisa sul TS, la conferma rimuove il malus",async()=>{
  await setup();
  await assert.rejects(words(9));
  await assert.rejects(words(4,"far"),/portata/);
  const {instance}=await words(8);
  assert.equal(state().resources[pool].current,2);
  assert.equal(meta("b").pcAttackState.monkTurn.bonus,"unsettling");
  await assert.rejects(activateClassFeature({sourceId:"b",featureId:INSPIRATION,targetIds:["second"]}),/bonus/);
  const hints=classSaveHints(meta("a"));
  for (const ability of ["str","dex","con","int","wis","cha"]) assert.match(hints[ability],/−8/);
  await spendBardicInspirationDie("b",instance.instanceId);
  assert.equal(classSaveHints(meta("a")).dex,undefined);
  await undo();
  assert.match(classSaveHints(meta("a")).dex,/−8/);
  await undo();
  assert.ok(!state()?.resources?.[pool]);
  assert.ok(!meta("b").pcAttackState);
});

test("BD9a · niente spesa fuori turno o con Accecato, nessun requisito di udito",async()=>{
  await setup(3);
  await turn(1,1);
  await assert.rejects(words(),/turno/);
  await turn();
  await apply([{type:"condition:add",targetIds:["b"],conditionName:"Accecato"}]);
  await assert.rejects(words(),/vedere/);
  await setup(3);
  await apply([{type:"condition:add",targetIds:["a"],conditionName:"Assordato"}]);
  await words(6);
  assert.match(classSaveHints(meta("a")).wis,/−6/);
  const boundary={actorId:"b",phase:"start",turnKey:"2:0:b"};
  await apply([{type:"effects:tick-boundaries",targetIds:["a","b"],boundaries:[boundary]}],
    {kind:"effects:tick-boundaries",targetIds:["a","b"],commandId:"words"});
  assert.ok(!classSaveHints(meta("a")).wis);
});
