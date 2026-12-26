import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,sdk,items,effects,history} from "../test-support/sharedHpHarness.js";
import {GRAVE_PATH,CLERIC_CHANNEL} from "../src/clericOptions.js";
import {ID} from "../src/constants.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
const {pcAttackPreview,buildPcAttackMutation}=await import("../src/pcAttackCore.js");
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {graveAttack,graveHit,attackDefensesFor}=await import("../src/damageDefensesCore.js");
test.after(cleanup);
const key=ID+"/meta";
const sword={id:"blade",kind:"attack",targetMode:"selection",label:"Spada",range:"melee",attackBonus:6,
  components:[{id:"c1",formula:"1d8+3",type:"slashing"}]};
const setup=async(damageDefenses={},attitude="ally")=>{
  await reset([token("c",{attitude:"pc",inInitiative:true,initiativeCard:{characterBuild:[
      {classId:"chierico",level:2,subclassId:"chierico-dominio-della-tomba"}]}}),
    token("a",{attitude,hp:30,hpMax:30,inInitiative:true,initiativeCard:{quickActions:[sword]}}),
    token("b",{attitude:"enemy",hp:30,hpMax:30,inInitiative:true,initiativeCard:{damageDefenses}})]);
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["c","a","b"],round:1,current:0}});
  sdk.scene.items.getItemBounds=async()=>({min:{x:0,y:0},max:{x:150,y:150},center:{x:75,y:75},width:150,height:150});
  sdk.scene.grid={getDpi:async()=>150,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
};
const use=()=>activateClassFeature({sourceId:"c",featureId:GRAVE_PATH,targetIds:["b"]});
const options=(outcome="hit")=>({action:sword,sourceItem:items[1],targetItem:items[2],outcome,amounts:{c1:5}});
const apply=async(outcome="hit")=>{
  const plan=buildPcAttackMutation({...options(outcome),componentAmounts:{c1:5},attackInstanceId:"grave-"+outcome});
  effects.requireAppliedEffectsMutation(await effects.runEffectsMutation(plan.operations,plan.options));
};
const marked=()=>graveAttack(items[0],items[2],key);
const active=()=>meta("c").classFeatureState.instances.some(c=>c.featureId===GRAVE_PATH && c.active!==false);
test("CH8f · solo il primo colpo alleato, con rimozione sulla fonte e Annulla",async()=>{
  await setup();
  await use();
  assert.ok(active());
  assert.equal(meta("c").classFeatureState.resources[CLERIC_CHANNEL].current,0);
  assert.equal(pcAttackPreview(options()).total,10);
  await apply("miss");
  assert.ok(marked());
  await apply();
  assert.equal(meta("b").hp,20);
  assert.ok(!marked());
  assert.ok(!active());
  assert.equal(pcAttackPreview(options()).total,5);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("b").hp,30);
  assert.ok(marked() && active());
});
test("CH8f · niente vulnerabilità su TS o attaccante ostile",async()=>{
  await setup({},"enemy");
  await use();
  assert.deepEqual(attackDefensesFor({},null,items[2],key,[],items[0]),{});
  assert.deepEqual(graveHit(null,items[2],key,"hit"),[]);
  assert.equal(pcAttackPreview(options()).total,5);
  await apply();
  assert.equal(meta("b").hp,25);
  assert.ok(marked());
});
test("CH8f · resistenza prima della vulnerabilità, immunità prevalente e un solo raddoppio",async()=>{
  for (const [field,total] of [["resistances",4],["immunities",0],["vulnerabilities",10]]) {
    await setup({[field]:["slashing"]},"pc");
    await use();
    assert.equal(pcAttackPreview(options("critical")).total,total,field);
    await apply("critical");
    assert.equal(meta("b").hp,30-total);
    assert.ok(!marked());
  }
});
test("CH8f · impedisce l’azione fuori turno o con Accecato",async()=>{
  await setup();
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["c","a","b"],round:1,current:1}});
  await assert.rejects(use());
  await setup();
  meta("c").conditions={instances:[{id:"blind",condition:"Accecato",active:true}]};
  await assert.rejects(use(),/vedere/);
});
