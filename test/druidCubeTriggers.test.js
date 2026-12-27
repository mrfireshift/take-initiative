import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,sdk,history,items} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const turn=(round=1,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["d","a"],round,current}});
async function setup(tempHp=0){
  const characterBuild=[{classId:"druido",level:10,subclassId:"druido-circolo-delle-spore"}];
  await reset([token("d",{attitude:"pc",inInitiative:true,initiativeCard:{characterBuild},hp:17,hpMax:31,tempHp}),token("a",{hp:22,hpMax:22,tempHp:2,initiativeCard:{damageDefenses:{resistances:["necrotic"]}}}),token("b",{hp:12,hpMax:12})]);
  items[0].position={x:0,y:0};
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  await turn();
  await activate();
  await cast(100);
  items[1].position={x:100,y:0};
  await turn(1,1);
}
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const entity="druido-circolo-delle-spore-entita-simbiotica";
const activate=()=>activateClassFeature({sourceId:"d",featureId:entity});
const id="druido-circolo-delle-spore-diffusione-di-spore";
const cube=()=>meta("d").classFeatureState?.instances?.find(i=>i.featureId===id);
const cast=(x,opts={})=>activateClassFeature({sourceId:"d",featureId:id,position:{x,y:0},...opts});
const hit=async(targetIds=["a"],roll=12,options={})=>{
  const {resolveCube}=await import("../src/druidHaloRuntime.js");
  return resolveCube({sourceId:"d",targetIds,roll,expectedCube:cube()?.instanceId,...options});
};

const state={order:["d","a"],round:1,current:1};
const get=async(path=null,s=state)=>{
  const {cubeTriggers}=await import("../src/druidCube.js");
  return cubeTriggers(items,s,items[1],path);
};
test("DR7h4 · inizio turno nel cubo e immunità a un secondo danno nello stesso turno",async()=>{
  await setup();
  assert.equal((await get()).length,1);
  assert.equal((await get())[0].halo.dice,"2d8");
  assert.equal((await get(null,{...state,current:0})).length,0);
  await hit();
  assert.equal((await get()).length,0);
  await undo();
  assert.equal((await get()).length,1);
  meta("a").elevation=4.5;
  assert.equal((await get()).length,0);
});
test("DR7h4 · ingresso, uscita, attraversamento anche tra due punti e movimento interno",async()=>{
  await setup();
  const path=(...xs)=>get(xs.map(x=>({x,y:0})));
  assert.equal((await path(0,100)).length,1);
  assert.equal((await path(0,300)).length,1);
  assert.equal((await path(100,300)).length,0);
  assert.equal((await path(100,200)).length,0);
  assert.equal((await path(100,300,200)).length,1);
  assert.equal((await get([{x:0,y:300},{x:500,y:300}])).length,0);
  assert.equal((await get([{x:0,y:0},{x:100,y:0}],{...state,current:0})).length,1);
});
test("DR7h4 · la casella del Druido è valida anche senza reazione disponibile",async()=>{
  await setup();
  items[0].position={x:200,y:100};
  meta("d").conditions.instances.push({id:"rx",condition:"Reazione usata",active:true});
  const {cubeTriggers}=await import("../src/druidCube.js");
  assert.equal(cubeTriggers(items,{...state,current:0},items[0],null).length,1);
  assert.equal(cubeTriggers(items,state,items[1],null).length,1);
  meta("d").tempHp=0;
  assert.equal(cubeTriggers(items,state,items[1],null).length,0);
});
