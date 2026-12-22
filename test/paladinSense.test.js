import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,items,meta,history,sdk,setRole,apply } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { ID } from "../src/constants.js";
import { AOE_AREA_META_KEY } from "../src/aoeStyle.js";
const runtime=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const featureId="paladino-percezione-del-divino",pool="paladino-percezione-divino-usi";
const start=current=>sdk.scene.setMetadata({[ID+"/state"]:{round:1,current,order:["p","t"]}});
async function scene() {
  const initiativeCard={characterBuild:[{classId:"paladino",level:1}],abilityModifiers:{cha:2}};
  await reset([token("p",{attitude:"pc",inInitiative:true,initiativeCard}),
    token("Segreto",{creatureType:"Non morto"}),token("t",{creatureType:"fiend"}),
    token("b",{creatureType:"beast"}),token("c",{initiativeCard:{monster:{type:"celestial"}}}),
    {...token("a",{creatureType:"undead"}),attachedTo:"p"}]);
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  items.find(i=>i.id==="Segreto").position.x=1200;
  items.find(i=>i.id==="c").position.y=1300;
  await start(0);
}
const use=()=>runtime.activateClassFeature({sourceId:"p",featureId});
const scan=()=>runtime.divineSenseReport("p");

test("P1a · azione e usi del Paladino, rapporto locale aggiornabile senza identità, Undo",async()=>{
  await scene();
  await start(1);
  await assert.rejects(use(),/turno/i);
  await start(0);
  await use();
  assert.equal(meta("p").pcAttackState.monkTurn.actionFeature,featureId);
  assert.equal(meta("p").classFeatureState.resources[pool].current,2);
  assert.deepEqual(await scan(),["non morto · 12 a destra","immondo · stessa posizione"]);
  items.find(i=>i.id==="Segreto").position.x=1500;
  items.find(i=>i.id==="c").position.y=-100;
  assert.deepEqual(await scan(),["immondo · stessa posizione","celestiale · 1 in alto"]);
  setRole("PLAYER");
  try { await assert.rejects(scan(),/GM/); } finally { setRole("GM"); }
  assert.equal(meta("p").classFeatureState.resources[pool].current,2);
  assert.doesNotMatch(JSON.stringify(meta("p")),/Segreto|immondo|celestiale/);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.ok(!meta("p").pcAttackState);
  await assert.rejects(scan(),/attiva/i);
});

test("P1a · un’area di Santificare può intersecare il raggio anche con origine esterna",async()=>{
  await scene();
  await use();
  const zone={id:"z",position:{x:0,y:0},metadata:{
    [ID+"/spellStaticZone"]:{instanceId:"h",spellId:"hallow",role:"root"},
    [AOE_AREA_META_KEY]:{type:"circle",start:{x:1400,y:0},end:{x:1900,y:0},dpi:100}
  }};
  items.push(zone);
  assert.match((await scan()).join(" "),/Santificare/);
  zone.position.x=900;
  assert.doesNotMatch((await scan()).join(" "),/Santificare/);
});

test("P1b · Salute Divina dal 3° livello di Paladino blocca le malattie, non i veleni",async()=>{
  for (const [level,disabled,immune] of [[2,false,false],[3,false,true],[3,true,false]]) {
    const initiativeCard={characterBuild:[{classId:"paladino",level},{classId:"ladro",level:5}],
      ...(disabled?{classFeaturesConfigured:true,enabledClassFeatureIds:[featureId]}:{})};
    await reset([token("p",{attitude:"pc",initiativeCard})]);
    await apply([{mechanics:{disease:true}},{effectId:"contagion-test"},{}].map((options,i)=>({
      type:"condition:add",targetIds:["p"],conditionName:i===2?"Avvelenato":"Malattia",instanceIds:{p:"i"+i},options
    })));
    assert.deepEqual(meta("p").conditions.instances.map(i=>i.id),immune?["i2"]:["i0","i1","i2"]);
  }
});

test("E4 · Sensi Ferini a 9 m, nessuna identità o spesa, verifica del GM e della griglia",async()=>{
  await reset([token("r",{initiativeCard:{characterBuild:[{classId:"ranger",level:18}]}}),
    token("Segreto",{conditions:{instances:[{id:"invis",condition:"Invisibile",active:true}]}})]);
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  items[1].position.x=600;
  const scan=()=>runtime.feralReport("r");
  assert.deepEqual(await scan(),["6 a destra"]);
  items[1].position.x=700;
  assert.deepEqual(await scan(),[]);
  assert.equal(meta("r").classFeatureState,undefined);
  sdk.scene.grid.getDpi=async()=>0;
  await assert.rejects(scan(),/scala/);
  setRole("PLAYER");
  try {await assert.rejects(scan(),/GM/);} finally {setRole("GM");}
});

test("E4 · un altro effetto di Percezione non autorizza il vecchio rapporto",async()=>{
  await scene();await use();
  await assert.rejects(runtime.divineSenseReport("p","scaduto"),/attiva/);
  assert.equal(meta("p").classFeatureState.resources[pool].current,2);
});
