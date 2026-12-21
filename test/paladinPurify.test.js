import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,meta,history,sdk } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { ID } from "../src/constants.js";
const runtime=await import("../src/classFeatureRuntime.js");
const {getClassFeatureDefinition}=await import("../src/classFeatureCatalog.js");
test.after(cleanup);
const id="paladino-tocco-purificatore",pool=getClassFeatureDefinition(id).resourceCosts[0].poolId;
const spells=ID+"/spells";
const turn=current=>sdk.scene.setMetadata({[ID+"/state"]:{round:2,current,order:["p","t"]}});
async function scene() {
  const initiativeCard={characterBuild:[{classId:"paladino",level:14}],abilityModifiers:{cha:3}};
  const bane=instanceId=>({spellId:"bane",name:"Anatema",instanceId,casterId:"m"});
  await reset([token("p",{attitude:"pc",inInitiative:true,initiativeCard}),
    token("t",{[spells]:[bane("one"),bane("two")]}),token("u",{[spells]:[bane("two")]}),token("m")]);
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  sdk.scene.items.getItemBounds=async()=>null;
  await turn(0);
}
const use=spellInstanceId=>runtime.purifyClassFeatureSpell({sourceId:"p",targetIds:["t"],spellInstanceId,spellName:"Anatema"});
const ids=t=>meta(t)[spells].map(s=>s.instanceId);
test("P1d · la scelta scaduta non ricade su un incantesimo omonimo",async()=>{
  await scene();
  await assert.rejects(use("gone"));
  assert.deepEqual(ids("t"),["one","two"]);
  assert.ok(!meta("p").pcAttackState);
  assert.ok(!meta("p").classFeatureState?.resources?.[pool]);
});
test("P1d · una sola creatura e un solo effetto, azione e uso annullabili",async()=>{
  await scene();
  await turn(1);
  await assert.rejects(use("two"),/turno/);
  await turn(0);
  await use("two");
  assert.deepEqual(ids("t"),["one"]);
  assert.deepEqual(ids("u"),["two"]);
  assert.equal(meta("p").pcAttackState.monkTurn.actionFeature,id);
  assert.equal(meta("p").classFeatureState.resources[pool].current,2);
  await assert.rejects(use("one"),/Azione/);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.deepEqual(ids("t"),["one","two"]);
  assert.ok(!meta("p").pcAttackState);
  assert.ok(!meta("p").classFeatureState?.resources?.[pool]);
});
