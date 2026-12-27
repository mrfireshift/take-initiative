import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,history,sdk,apply} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {MIGHTY_SUMMONER,shepherdSummon} from "../src/druidOptions.js";
const {markShepherdSummons}=await import("../src/classFeatureRuntime.js");
const {shepherdWeapon}=await import("../src/pcAttackCore.js");
test.after(cleanup);
const setup=async(level=6)=>{
  const characterBuild=[{classId:"druido",level,subclassId:"druido-circolo-del-pastore"},{classId:"mago",level:9}];
  const creature=(id,type,formula)=>token(id,{creatureType:type,hp:10,hpMax:16,initiativeCard:{monster:{type,hitPoints:{value:16,formula}}}});
  await reset([token("d",{attitude:"pc",inInitiative:true,initiativeCard:{characterBuild}}),
    creature("wolf","bestia","3d8 + 3"),creature("sprite","folletto","1d4"),creature("enemy","umanoide","5d8")]);
  sdk.player.getSelection=async()=>["wolf","sprite"];
};
const hp=id=>[meta(id).hp,meta(id).hpMax];
test("DR6f · un solo collegamento per evocazione, 2 PF per DV e Annulla di gruppo",async()=>{
  await setup();
  await markShepherdSummons("d");
  assert.deepEqual(hp("wolf"),[16,22]);
  assert.deepEqual(hp("sprite"),[12,18]);
  assert.deepEqual(hp("enemy"),[10,16]);
  assert.equal(shepherdSummon(meta("wolf")).sourceId,"d");
  assert.equal(shepherdSummon(meta("sprite")).effectId,MIGHTY_SUMMONER);
  await assert.rejects(markShepherdSummons("d"),/già/);
  assert.deepEqual(hp("wolf"),[16,22]);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.deepEqual(hp("wolf"),[10,16]);
  assert.deepEqual(hp("sprite"),[10,16]);
  assert.ok(!shepherdSummon(meta("wolf")));
});
test("DR6f · rimuovere il legame ripristina il massimo e non lascia un’arma magica",async()=>{
  await setup();
  await markShepherdSummons("d");
  const instanceId=shepherdSummon(meta("wolf")).id;
  await apply([{type:"condition:remove-instances",removals:[{itemId:"wolf",instanceId}]}]);
  assert.equal(meta("wolf").hpMax,16);
  assert.ok(!shepherdSummon(meta("wolf")));
  assert.deepEqual(hp("sprite"),[12,18]);
});
test("DR6f · la selezione mista non applica benefici parziali, la soglia è di classe",async()=>{
  await setup(5);
  await assert.rejects(markShepherdSummons("d"),/non disponibile/);
  await setup();
  sdk.player.getSelection=async()=>["wolf","enemy"];
  await assert.rejects(markShepherdSummons("d"),/bestia/);
  assert.deepEqual(hp("wolf"),[10,16]);
  assert.ok(!shepherdSummon(meta("wolf")));
});
test("DR6f · armi naturali della sola evocazione, mai spade, incantesimi o TS",async()=>{
  await setup();
  const wolf=items.find(i=>i.id==="wolf");
  const bite={id:"bite",label:"Morso",range:"melee"};
  assert.equal(shepherdWeapon(bite,wolf),false);
  await markShepherdSummons("d");
  const current=items.find(i=>i.id==="wolf");
  for (const label of ["Morso","Claws","Artigli","Zoccoli","Bite (wolf form)"]) assert.ok(shepherdWeapon({...bite,label},current),label);
  for (const opt of [{label:"Spada"},{spell:true},{save:"str"},{cantrip:true}]) assert.equal(shepherdWeapon({...bite,...opt},current),false);
  shepherdSummon(meta("wolf")).active=false;
  assert.equal(shepherdWeapon(bite,current),false);
});
