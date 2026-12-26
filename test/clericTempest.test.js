import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,history,sdk} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {TEMPEST_WRATH,CLERIC_CHANNEL,wrathPool} from "../src/clericOptions.js";
import {ID} from "../src/constants.js";
const {tempestWrath,takeGroupRest}=await import("../src/classFeatureRuntime.js");
const {reactionPromptCandidates}=await import("../src/reactionPromptView.js");
test.after(cleanup);
const state={order:["e","c"],round:1,current:0};
const setup=async(level=6,meters=1.5)=>{
  const characterBuild=[{classId:"chierico",subclassId:"chierico-dominio-della-tempesta",level}];
  await reset([token("c",{attitude:"pc",inInitiative:true,initiativeCard:{characterBuild,abilityModifiers:{wis:3}}}),
    token("e",{inInitiative:true,hp:30,hpMax:30,initiativeCard:{damageDefenses:{resistances:["thunder"]}}})]);
  await sdk.scene.setMetadata({[ID+"/state"]:state});
  sdk.scene.items.getItemBounds=async([id])=>{
    const x=id==="c"?0:meters*100;
    return {min:{x,y:0},max:{x:x+150,y:150},center:{x:x+75,y:75},width:150,height:150};
  };
  sdk.scene.grid={getDpi:async()=>150,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
};
const offers=()=>reactionPromptCandidates({items,state,distance:()=>1.5,
  event:{trigger:"hit",attackerId:"e",targetIds:["c"],attackRoll:true}},"after").filter(c=>c.featureId===TEMPEST_WRATH);
const strike=(extra={})=>tempestWrath("c","e",{element:"thunder",save:"passed",roll:11,...extra});
const uses=id=>meta("c").classFeatureState?.resources?.[id]?.current;
test("CH7c · TS e resistenza dimezzano separatamente. Una spesa, una reazione e un solo Annulla",async()=>{
  await setup();
  assert.ok(offers()[0].maximize);
  assert.match(offers()[0].short,/CD 14/);
  await strike();
  assert.equal(meta("e").hp,28);
  assert.equal(uses(wrathPool.id),2);
  assert.equal(uses(CLERIC_CHANNEL) ?? 2,2);
  await assert.rejects(strike(),/reazione/);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("e").hp,30);
  assert.equal(uses(wrathPool.id) ?? 3,3);
  assert.equal(offers().length,1);
});
test("CH7c · Collera Distruttiva spende un secondo uso distinto e rispetta il riposo breve",async()=>{
  await setup();
  await strike({roll:null,save:"failed",maximize:true,element:"lightning"});
  assert.equal(meta("e").hp,14);
  assert.equal(uses(wrathPool.id),2);
  assert.equal(uses(CLERIC_CHANNEL),1);
  await takeGroupRest({sourceIds:["c"],longRest:false});
  assert.equal(uses(CLERIC_CHANNEL),2);
  assert.equal(uses(wrathPool.id),2);
  await takeGroupRest({sourceIds:["c"],longRest:true});
  assert.equal(uses(wrathPool.id),3);
});
test("CH7c · vincoli di livello, 2d8, vista e distanza",async()=>{
  await setup(1);
  assert.ok(!offers()[0].maximize);
  await assert.rejects(strike({maximize:true}),/Distruttiva/);
  await assert.rejects(strike({roll:17}),/2d8/);
  meta("c").conditions={instances:[{id:"blind",condition:"Accecato",active:true}]};
  assert.equal(offers().length,0);
  await assert.rejects(strike(),/vedere/);
  await setup(6,6);
  await assert.rejects(strike(),/1,5 m/);
  assert.equal(meta("e").hp,30);
});
