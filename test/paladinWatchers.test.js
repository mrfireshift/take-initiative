import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,items,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {WATCHERS_WILL as will} from "../src/paladinWatchers.js";
import {classSaveNote} from "../src/barbarianCore.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const channel="paladino-incanalare-divinita-usi";
const setup=async({cha=2,conditions={},current=0}={})=>{
  const initiativeCard={characterBuild:[{classId:"paladino",subclassId:"paladino-giuramento-delle-sentinelle",level:3}],
    abilityModifiers:{cha}};
  await reset([token("p",{attitude:"pc",inInitiative:true,initiativeCard,conditions}),
    {...token("a"),position:{x:600,y:0}},token("b"),token("c"),{...token("far"),position:{x:900,y:0}}]);
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["p","a"],current,round:2}});
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
};
const use=targetIds=>activateClassFeature({sourceId:"p",featureId:will,targetIds});
const affected=()=>items.filter(t=>meta(t.id).conditions?.instances?.some(c=>c.effectId===will)).map(t=>t.id);

test("P9d · Volontà include sempre il Paladino, dura dieci round e accompagna solo i tre TS mentali",async()=>{
  await setup();
  const result=await use(["a","a","b"]);
  assert.deepEqual(affected(),["p","a","b"]);
  assert.equal(meta("p").pcAttackState.monkTurn.actionFeature,will);
  assert.equal(meta("p").classFeatureState.resources[channel].current,0);
  assert.equal(result.instance.expiresRound,11);
  for (const item of items) {
    for(const ability of ["int","wis","cha"]) assert.equal(classSaveNote(item,ability),
      ["p","a","b"].includes(item.id)?"vant. (Volontà della Sentinella)":"");
    for(const ability of ["str","dex","con"]) assert.equal(classSaveNote(item,ability),"");
  }
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.deepEqual(affected(),[]);
  assert.ok(!meta("p").pcAttackState?.monkTurn?.actionFeature);
  await use([]);
  assert.deepEqual(affected(),["p"]);
});

test("P9d · selezione invalida senza costi, almeno un altro beneficiario con Carisma negativo",async()=>{
  await setup({cha:-1});
  await assert.rejects(use(["a","b"]),/Carisma/);
  await assert.rejects(use(["a","missing"]),/disponibile/);
  await assert.rejects(use(["far"]),/distanza|portata|raggio|lontan/i);
  assert.deepEqual(affected(),[]);
  assert.ok(!meta("p").pcAttackState);
  await use(["p","a"]);
  assert.deepEqual(affected(),["p","a"]);
});

test("P9d · fuori turno, incapacitato e accecato",async()=>{
  await setup({current:1});
  await assert.rejects(use([]),/turno/);
  for (const condition of ["Incapacitato","Accecato"]) {
    await setup({conditions:{instances:[{id:"status",condition,active:true}]}});
    await assert.rejects(use(["a"]),/incapacitat|vedere/i);
    assert.ok(!meta("p").pcAttackState);
  }
  await use([]);
  assert.deepEqual(affected(),["p"]);
});
