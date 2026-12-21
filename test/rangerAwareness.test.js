import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,items,meta,history,sdk,setRole } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { ID } from "../src/constants.js";
const runtime=await import("../src/classFeatureRuntime.js");
const {activeClassFeatureInstances}=await import("../src/classFeatureCore.js");
test.after(cleanup);
const id="ranger-consapevolezza-primordiale";
const start=(round,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{round,current,order:["r","t"]}});
async function scene(level=5) {
  const initiativeCard={characterBuild:[{classId:"ranger",level},{classId:"warlock",level:3}],
    rangerTraining:{terrains:["forest"]}};
  await reset([token("r",{attitude:"pc",inInitiative:true,initiativeCard}),
    token("t",{creatureType:"Non morto"}),token("u",{creatureType:"undead"}),
    token("b",{creatureType:"Beast"}),token("d",{initiativeCard:{monster:{type:"dragon"}}})]);
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  items.find(i=>i.id==="d").position.x=110000;
  await start(3);
}
const use=(slotLevel,extra={})=>runtime.activateClassFeature({sourceId:"r",featureId:id,slotLevel,...extra});
const state=()=>meta("r").classFeatureState;

test("R2a · azione e slot da incantatore, niente Patto, durata e annullamento",async()=>{
  await scene();
  await assert.rejects(use(2,{slotPact:true}),/slot/i);
  await assert.rejects(use(3),/slot/i);
  await start(3,1);
  await assert.rejects(use(1),/turno/i);
  assert.ok(!state()?.instances?.length);
  await start(3);
  await use(2);
  assert.equal(meta("r").pcAttackState.monkTurn.actionFeature,id);
  assert.equal(state().resources["spell-slot-2"].current,1);
  assert.equal(activeClassFeatureInstances(state(),22).length,1);
  assert.equal(activeClassFeatureInstances(state(),23).length,0);
  await assert.rejects(use(1),/azione|attiva/i);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.ok(!state()?.instances?.length);
  assert.ok(!state()?.resources?.["spell-slot-2"]);
  assert.ok(!meta("r").pcAttackState);
});

test("R2a · nel rapporto solo tipi percepiti in portata, senza contare creature o rivelare posizioni",async()=>{
  await scene();
  await use(1);
  const scan=terrain=>runtime.primevalReport("r",terrain);
  assert.deepEqual(await scan(""),["non morto"]);
  assert.deepEqual(await scan("forest"),["drago","non morto"]);
  await assert.rejects(scan("mountain"),/terreno/i);
  setRole("PLAYER");
  try { await assert.rejects(scan(""),/GM/); } finally { setRole("GM"); }
  await start(13);
  await assert.rejects(scan("forest"),/attiva/i);
});

test("R2a · nessuna spesa al 2° o senza slot del livello richiesto",async()=>{
  await scene(2);
  await assert.rejects(use(1));
  await scene(3);
  meta("r").classFeatureState={resources:{"spell-slot-1":{current:0}}};
  await assert.rejects(use(1),/slot/i);
  assert.ok(!meta("r").pcAttackState);
});
