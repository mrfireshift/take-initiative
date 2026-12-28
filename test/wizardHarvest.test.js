import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,history,sdk,setRole} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {harvestSpellKill}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const state={order:["e","c"],round:1,current:0};
const turn=current=>sdk.scene.setMetadata({[ID+"/state"]:{...state,current}});
const setup=async(type="humanoid",level=2)=>{
  const characterBuild=[{classId:"mago",subclassId:"mago-scuola-di-negromanzia",level}];
  await reset([token("c",{attitude:"pc",inInitiative:true,hp:3,hpMax:18,tempHp:5,initiativeCard:{characterBuild},
    pcAttackState:{version:1,riderUses:[{turnKey:"1:0:e",riderId:"other"}]}}),
    token("e",{inInitiative:true,attitude:"enemy",hp:0,hpMax:45,creatureType:type})]);
  await turn(0);
  sdk.player.getSelection=async()=>["e"];
};
const use=(ask=async()=>"1")=>harvestSpellKill("c",ask);
test("MG7a · conferma la morte, cura anche nel turno altrui, conserva PF temporanei e limite con Annulla",async()=>{
  await setup();
  await use(async q=>{
    assert.equal(q.field.value,"1");
    assert.equal(q.field.options.length,18);
    assert.match(q.subject,/morte/);
    return "3n";
  });
  assert.equal(meta("c").hp,12);
  assert.equal(meta("c").tempHp,5);
  assert.equal(meta("e").hp,0);
  assert.equal(meta("c").pcAttackState.riderUses.length,2);
  await assert.rejects(use(),/turno/);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("c").hp,3);
  assert.equal(meta("c").pcAttackState.riderUses.length,1);
  await use();
  assert.equal(meta("c").hp,5);
  await turn(1);
  await use(async()=>"9");
  assert.equal(meta("c").hp,18);
});
test("MG7a · niente costrutti, non morti, trucchetti, morti presunte o privilegi assenti",async()=>{
  for(const type of ["construct","undead"]){
    await setup(type);
    await assert.rejects(use(),/costrutt/i);
  }
  await setup("humanoid",1);
  await assert.rejects(use(),/Raccolto/);
  await setup();
  for(const id of ["0","10","n","1x"])await assert.rejects(use(async()=>id),/livello/);
  meta("e").hp=2;
  await assert.rejects(use(),/0 PF/);
  assert.equal(meta("c").hp,3);
});
test("MG7a · domanda annullata, selezione, permessi, turno o PF cambiati non curano",async()=>{
  await setup();
  await assert.rejects(use(async()=>null),e=>e.cancelled);
  await assert.rejects(use(async()=>{setRole("PLAYER");return "1"}),/GM/);
  setRole("GM");
  await assert.rejects(use(async()=>{await turn(1);return "1"}),/cambiat/);
  await assert.rejects(use(async()=>{sdk.player.getSelection=async()=>[];return "1"}),/0 PF/);
  await setup();
  await assert.rejects(use(async()=>{meta("e").hp=1;return "1"}),/0 PF/);
  assert.equal(meta("c").hp,3);
});
