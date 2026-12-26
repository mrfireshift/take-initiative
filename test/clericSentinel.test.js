import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,history,sdk} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {GRAVE_SENTINEL,sentinelPool} from "../src/clericOptions.js";
import {ID} from "../src/constants.js";
const {takeGroupRest}=await import("../src/classFeatureRuntime.js");
const {reactionPromptCandidates}=await import("../src/reactionPromptView.js");
test.after(cleanup);
const state={order:["e","c","a"],round:1,current:0};
const setup=async(level=6,meters=1.5)=>{
  const characterBuild=[{classId:"chierico",subclassId:"chierico-dominio-della-tomba",level}];
  await reset([token("c",{attitude:"pc",inInitiative:true,initiativeCard:{characterBuild,abilityModifiers:{wis:3}}}),
    token("a",{attitude:"ally",inInitiative:true}),token("e",{inInitiative:true,hp:30,hpMax:30,initiativeCard:{damageDefenses:{resistances:["thunder"]}}})]);
  await sdk.scene.setMetadata({[ID+"/state"]:state});
  sdk.scene.items.getItemBounds=async([id])=>{
    const x=id==="c"?0:meters*100;
    return {min:{x,y:0},max:{x:x+150,y:150},center:{x:x+75,y:75},width:150,height:150};
  };
  sdk.scene.grid={getDpi:async()=>150,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
};
const {useReactionFeature}=await import("../src/reactionFeatureRuntime.js");
const offers=(target="a",meters=9,extra={})=>reactionPromptCandidates({items,state,distance:()=>meters,
  event:{trigger:"hit",critical:true,attackerId:"e",targetIds:[target],attackRoll:true,...extra}},"before").filter(c=>c.featureId===GRAVE_SENTINEL);
const protect=(protectedId="a")=>useReactionFeature({sourceId:"c",featureId:GRAVE_SENTINEL,visualTargetIds:[protectedId],protectedId});
const current=()=>meta("c").classFeatureState?.resources?.[sentinelPool.id]?.current;
test("CH8h · critico su sé o alleato visibile entro 9 m",async()=>{
  await setup(5);
  assert.equal(offers("c").length,0);
  await setup();
  assert.equal(offers("c").length,1);
  assert.equal(offers().length,1);
  assert.equal(offers("a",10).length,0);
  assert.equal(offers("a",9,{critical:false}).length,0);
  meta("a").attitude="enemy";
  assert.equal(offers().length,0);
  assert.equal((await protect()).ok,false);
  await setup(6,12);
  assert.equal((await protect()).ok,false);
});
test("CH8h · una reazione e un uso. Annulla, riposi e visibilità",async()=>{
  await setup();
  const result=await protect();
  assert.ok(result.ok,result.message);
  assert.equal(current(),2);
  assert.equal(offers().length,0);
  assert.equal((await protect()).ok,false);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(offers().length,1);
  assert.equal(current() ?? 3,3);
  assert.ok((await protect()).ok);
  await takeGroupRest({sourceIds:["c"],longRest:false});
  assert.equal(current(),2);
  await takeGroupRest({sourceIds:["c"],longRest:true});
  assert.equal(current(),3);
  meta("c").conditions={instances:[{id:"blind",condition:"Accecato",active:true}]};
  assert.equal(offers().length,0);
});
