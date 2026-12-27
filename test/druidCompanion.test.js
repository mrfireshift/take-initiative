import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {WILD_COMPANION,WILD_USES} from "../src/druidOptions.js";
import {getAvailableClassFeatures,getEnabledClassFeatures} from "../src/classFeatureCatalog.js";
const {activateClassFeature,takeGroupRest}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const build=level=>[{classId:"druido",level},...(level<20?[{classId:"warlock",level:20-level}]:[])];
const summon=()=>activateClassFeature({sourceId:"d",featureId:WILD_COMPANION});
const turn=current=>sdk.scene.setMetadata({[ID+"/state"]:{order:["d","a"],round:1,current}});
const pool=()=>meta("d").classFeatureState?.resources?.[WILD_USES];
async function setup(level){
  const initiativeCard={characterBuild:build(level),classFeaturesConfigured:true,
    enabledClassFeatureIds:[WILD_COMPANION,"druido-forma-selvatica","druido-incantesimi","druido-arcidruido"]};
  await reset([token("d",{attitude:"pc",inInitiative:true,initiativeCard,hp:15,hpMax:22}),token("a")]);
  await turn(0);
}
test("DR2b · opzione del 2° separata, un uso e una sola azione, senza slot o trasformazione",async()=>{
  for(const level of [1,2,7,20]){
    const pc={characterBuild:build(level)};
    assert.equal(getAvailableClassFeatures(pc.characterBuild).some(f=>f.id===WILD_COMPANION),level>=2);
    assert.ok(!getEnabledClassFeatures(pc).some(f=>f.id===WILD_COMPANION));
  }
  await setup(7);
  await turn(1);
  await assert.rejects(summon(),/turno/);
  assert.equal(pool(),undefined);
  await turn(0);
  const {instance}=await summon();
  assert.equal(instance.expiresRound,1800);
  assert.equal(meta("d").pcAttackState.monkTurn.actionFeature,WILD_COMPANION);
  assert.equal(pool().current,1);
  assert.equal(meta("d").hp,15);
  assert.ok(!meta("d").classFeatureState.resources["spell-slot-1"]);
  assert.ok(meta("d").conditions.instances.some(c=>c.effectId===WILD_COMPANION && !c.mechanics?.transformation));
  await assert.rejects(summon(),/azione già usata/i);
  assert.equal(pool().current,1);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(pool()?.current??2,2);
  assert.ok(!meta("d").pcAttackState?.monkTurn?.actionFeature);
  assert.ok(!meta("d").conditions?.instances?.some(c=>c.effectId===WILD_COMPANION));
});
test("DR2b · riposo breve e lungo ripristinano la stessa riserva, illimitata al 20°",async()=>{
  for(const longRest of [false,true]){
    await setup(2);
    const {instance}=await summon();
    assert.equal(instance.expiresRound,600);
    assert.equal(pool().current,1);
    await takeGroupRest({sourceIds:["d"],longRest});
    assert.equal(pool().current,2);
  }
  await setup(20);
  assert.equal((await summon()).instance.expiresRound,6000);
  assert.equal(pool().unlimited,true);
});
test("DR2b · il lancio richiede l’opzione e resta incompatibile con Ira",async()=>{
  await setup(4);
  meta("d").conditions={instances:[{type:"class-feature",effectId:"barbaro-ira",id:"rage",active:true}]};
  await assert.rejects(summon(),/Ira/);
  meta("d").conditions={instances:[]};
  meta("d").initiativeCard.enabledClassFeatureIds=["druido-forma-selvatica"];
  await assert.rejects(summon());
  assert.equal(pool(),undefined);
});
