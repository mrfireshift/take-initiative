import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,sdk,history,items,apply} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {activateClassFeature,deactivateClassFeature}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const turn=(round=1,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["d","a"],round,current}});
const id="druido-circolo-delle-spore-infestazione-fungina";
const pool=id+"-usi";
const dead={id:"dead",condition:"Morto",active:true,type:"manual"};
async function setup(data={}) {
  const characterBuild=[{classId:"druido",level:6,subclassId:"druido-circolo-delle-spore"}];
  const corpse={attitude:"enemy",inInitiative:true,hp:0,hpMax:18,creatureType:"beast",
    initiativeCard:{monster:{tokenSize:"small"}},conditions:{instances:[dead]},...data};
  await reset([token("d",{attitude:"pc",inInitiative:true,initiativeCard:{characterBuild,abilityModifiers:{wis:3}},hp:17,hpMax:31}),
    token("a",structuredClone(corpse)),token("b",structuredClone(corpse))]);
  items[0].position={x:0,y:0};items[1].position={x:200,y:0};items[2].position={x:100,y:0};
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  await turn(1,1);
}
const use=(targetId="a",params={})=>activateClassFeature({sourceId:"d",featureId:id,targetIds:[targetId],...params});
const left=()=>meta("d").classFeatureState?.resources?.[pool]?.current;
const pill=()=>meta("a").conditions?.instances?.find(i=>i.effectId===id && i.active!==false);
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const {activeTransformation}=await import("../src/transformationFormsCore.js");
const isDead=()=>meta("a").conditions.instances.some(c=>c.condition==="Morto" && c.active!==false);
test("DR7i2 · lo zombi parte con un solo PF, conserva la scheda originale, scade e si annulla",async()=>{
  await setup();
  const card=structuredClone(meta("a").initiativeCard);
  const {instance}=await use();
  const form=activeTransformation(meta("a"))?.form;
  assert.equal(form?.type,"undead");
  assert.equal(form.armorClass,8);
  assert.equal(form.actions.length,1);
  assert.equal(form.actions[0].range,"melee");
  assert.equal(form.speeds.walk,6);
  assert.deepEqual([meta("a").hp,meta("a").hpMax,isDead()],[1,22,false]);
  assert.deepEqual(meta("a").initiativeCard,card);
  assert.equal(pill()?.mechanics?.transformation?.stash?.hp,0);
  await deactivateClassFeature("d",instance.instanceId);
  assert.deepEqual([meta("a").hp,meta("a").hpMax,isDead()],[0,18,true]);
  await undo();
  assert.deepEqual([meta("a").hp,meta("a").hpMax,isDead()],[1,22,false]);
  await undo();
  assert.deepEqual([meta("a").hp,meta("a").hpMax,isDead()],[0,18,true]);
  assert.equal(left(),undefined);
});
test("DR7i2 · a zero PF il corpo riprende il suo massimo e resta morto",async()=>{
  await setup();
  await use();
  await apply([{type:"hp:set",updates:[{itemId:"a",hp:0,hpMax:22,hpIntent:{mode:"damage",amount:5,eventId:"ferita"}}]}]);
  assert.deepEqual([meta("a").hp,meta("a").hpMax,isDead(),!!pill()],[0,18,true,false]);
  await undo();
  assert.deepEqual([meta("a").hp,meta("a").hpMax,isDead(),!!pill()],[1,22,false,true]);
});
test("DR7i2 · un collegamento boss non scambia scheda e PF",async()=>{
  await setup({initiativeCard:{monster:{tokenSize:"medium"},bossActionBinding:{id:"boss"}}});
  await use();
  assert.equal(activeTransformation(meta("a")),null);
  assert.equal(meta("a").hp,0);
  assert.ok(pill());
});
