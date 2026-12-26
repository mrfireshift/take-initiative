import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,history,sdk} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {WARDING_FLARE,flarePool} from "../src/clericOptions.js";
import {ID} from "../src/constants.js";
const {takeGroupRest}=await import("../src/classFeatureRuntime.js");
const {reactionPromptCandidates}=await import("../src/reactionPromptView.js");
test.after(cleanup);
const state={order:["e","c","a"],round:1,current:0};
const setup=async(level=6,meters=1.5)=>{
  const characterBuild=[{classId:"chierico",subclassId:"chierico-dominio-della-luce",level}];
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
const {MONSTER_PROFILE_FIELD}=await import("../src/monsterProfileCore.js");
const offers=(target="a",meters=9,extra={})=>reactionPromptCandidates({items,state,distance:(_,item)=>item.id==="e"?meters:30,
  event:{trigger:"targeted",attackerId:"e",targetIds:[target],attackRoll:true,...extra}},"before").filter(c=>c.featureId===WARDING_FLARE);
const flare=(protectedId="a")=>useReactionFeature({sourceId:"c",featureId:WARDING_FLARE,visualTargetIds:["e"],protectedId});
const current=()=>meta("c").classFeatureState?.resources?.[flarePool.id]?.current;
test("CH7f · Lampo Migliorato misura dal nemico, non dall’alleato",async()=>{
  await setup(5);
  assert.equal(offers("c").length,1);
  assert.equal(offers().length,0);
  assert.equal((await flare()).ok,false);
  await setup();
  assert.equal(offers().length,1);
  assert.equal(offers("a",10).length,0);
  assert.equal(offers("a",9,{trigger:"hit"}).length,0);
  assert.equal(offers("a",9,{attackRoll:false}).length,0);
  meta("e").initiativeCard[MONSTER_PROFILE_FIELD]={conditionImmunities:["Accecato"]};
  assert.equal(offers().length,0);
  assert.equal((await flare()).ok,false);
  await setup(6,12);
  assert.equal((await flare()).ok,false);
});
test("CH7f · una reazione e un uso. Annulla, riposi e visibilità",async()=>{
  await setup();
  const result=await flare();
  assert.ok(result.ok,result.message);
  assert.equal(current(),2);
  assert.equal(offers().length,0);
  assert.equal((await flare()).ok,false);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(offers().length,1);
  assert.equal(current() ?? 3,3);
  assert.ok((await flare()).ok);
  await takeGroupRest({sourceIds:["c"],longRest:false});
  assert.equal(current(),2);
  await takeGroupRest({sourceIds:["c"],longRest:true});
  assert.equal(current(),3);
  meta("c").conditions={instances:[{id:"blind",condition:"Accecato",active:true}]};
  assert.equal(offers().length,0);
});
test("CH7f · la reazione guidata passa bersaglio e danno alla Collera, senza seconda spesa",async()=>{
  const calls=[];
  const request={element:"lightning",save:"passed",roll:7};
  const result=await useReactionFeature({sourceId:"c",featureId:"chierico-dominio-della-tempesta-collera-della-tempesta",
    visualTargetIds:["e"],wrath:request,runtime:{tempestWrath:(...args)=>{calls.push(args);return "Ok";}}});
  assert.ok(result.ok);
  assert.deepEqual(calls,[["c","e",request]]);
});
