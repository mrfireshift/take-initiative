import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,sdk,history,items} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {WILD_SHAPE,WILD_USES} from "../src/druidOptions.js";
const {activateClassFeature,placeClassFeatureVisual}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const turn=(round=1,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["d","a"],round,current}});
const state=()=>meta("d").pcAttackState?.monkTurn;
async function setup(tempHp=0){
  const characterBuild=[{classId:"druido",level:10,subclassId:"druido-circolo-delle-spore"}];
  await reset([token("d",{attitude:"pc",inInitiative:true,initiativeCard:{characterBuild},hp:17,hpMax:31,tempHp}),token("a",{hp:22,hpMax:22,tempHp:2,initiativeCard:{damageDefenses:{resistances:["necrotic"]}}}),token("b",{hp:12,hpMax:12})]);
  items[0].position={x:0,y:0};
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  await turn();
  await activate();
  await cast(100);
}
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const entity="druido-circolo-delle-spore-entita-simbiotica";
const activate=()=>activateClassFeature({sourceId:"d",featureId:entity});
const id="druido-circolo-delle-spore-diffusione-di-spore";
const cube=()=>meta("d").classFeatureState?.instances?.find(i=>i.featureId===id);
const cloud=()=>meta("d").conditions?.instances?.find(i=>i.effectId===id && i.active!==false);
const {activeFeatureStays}=await import("../src/embersVisualRehydrationCore.js");
const cast=(x,opts={})=>activateClassFeature({sourceId:"d",featureId:id,position:{x,y:0},...opts});
const stays=()=>activeFeatureStays(items[0]).filter(s=>s.featureId===id);
const hit=async(targetIds=["a"],roll=12,options={})=>{
  const {resolveCube}=await import("../src/druidHaloRuntime.js");
  return resolveCube({sourceId:"d",targetIds,roll,expectedCube:cube()?.instanceId,...options});
};
test("MG4b18 · Diffusione conserva il limite anche sul bersaglio interamente protetto",async()=>{
  await setup();
  const ward="mago-interdizione-arcana-pf";
  const equip=(target,current)=>{
    target.initiativeCard={...target.initiativeCard,characterBuild:[{classId:"mago",level:9,subclassId:"mago-scuola-di-abiurazione"}],abilityModifiers:{int:4}};
    target.classFeatureState={resources:{[ward]:{current,maximum:22}}};
  };
  equip(meta("a"),4);
  equip(meta("b"),14);
  const values=()=>["a","b"].map(id=>[meta(id).hp,meta(id).classFeatureState.resources[ward].current]);
  await hit(["a","b"],12);
  assert.deepEqual(values(),[[20,0],[12,2]]);
  await assert.rejects(hit(["b"],5),/già/);
  await undo();
  assert.deepEqual(values(),[[22,4],[12,14]]);
  assert.equal(meta("a").tempHp,2);
  await hit(["b"],5);
  assert.equal(meta("b").classFeatureState.resources[ward].current,9);
});

test("DR7h3 · un solo danno per turno e per bersaglio, PF temporanei e Annulla",async()=>{
  await setup();
  await hit();
  assert.equal(meta("a").hp,18);
  assert.ok(!meta("a").tempHp);
  assert.ok(!meta("d").conditions.instances.some(c=>/Reazione usata/.test(c.condition)));
  await assert.rejects(hit(["b","a"]),/già/);
  assert.equal(meta("b").hp,12);
  await hit(["b"],5);
  assert.equal(meta("b").hp,7);
  await undo();
  assert.equal(meta("b").hp,12);
  await undo();
  assert.equal(meta("a").hp,22);
  assert.equal(meta("a").tempHp,2);
  await hit(["a","b"],6);
  assert.equal(meta("a").hp,21);
  assert.equal(meta("b").hp,6);
  await turn(1,1);
  await hit(["a"]);
  assert.equal(meta("a").hp,15);
});
test("DR7h3 · nessuna spesa su tiro impossibile, vecchio cubo o turno scaduto",async()=>{
  await setup();
  await assert.rejects(hit(["a"],17),/2d8/);
  await assert.rejects(hit(["a"],12,{expectedCube:"inesistente"}),/cub/i);
  await assert.rejects(hit(["a"],12,{expectedTurn:"2:0:d"}),/turno/i);
  assert.equal(meta("a").hp,22);
  await turn(2);
  await hit();
  await cast(300);
  await assert.rejects(hit(),/già/);
  assert.equal(meta("a").hp,18);
});
test("DR7h3 · può colpire il Druido, esaurire Entità e ripristinarla con Annulla",async()=>{
  await setup();
  meta("d").tempHp=3;
  await hit(["d"],8);
  assert.equal(meta("d").hp,12);
  assert.ok(!cloud() && !cube());
  await undo();
  assert.equal(meta("d").hp,17);
  assert.equal(meta("d").tempHp,3);
  assert.ok(cloud() && cube());
});
