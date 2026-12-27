import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,items,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {CLERIC_CHANNEL} from "../src/clericOptions.js";
import {getClassFeatureDefinition} from "../src/classFeatureCatalog.js";
import {pcAttackFeatureForm,pcAttackFeatureRequest} from "../src/pcAttackFeatureFormCore.js";
import { BALM } from "../src/clericOptions.js";
const {createPcAttackRuntime}=await import("../src/pcAttackExecution.js");
test.after(cleanup);
const turnState={order:["c","a","b"],current:0,round:1};
const setup=async()=>{
  const initiativeCard={characterBuild:[{classId:"chierico",level:6,subclassId:"chierico-dominio-della-pace"},
    {classId:"mago",level:14}],abilityModifiers:{wis:3}};
  await reset([token("c",{attitude:"pc",inInitiative:true,initiativeCard,hp:3,hpMax:41}),
    token("a",{hp:0,hpMax:51,inInitiative:true,attitude:"pc"}),
    token("b",{hp:5,hpMax:40,tempHp:8,inInitiative:true}),
    token("other",{hp:1,hpMax:50,creatureType:"undead"}),
    {...token("far",{hp:1,hpMax:40}),position:{x:2000,y:0}}]);
  await sdk.scene.setMetadata({[ID+"/state"]:turnState});
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
};
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const request=split=>{
  const feature=getClassFeatureDefinition(BALM);
  const targetIds=Object.keys(split);
  const form=pcAttackFeatureForm(feature,{},{item:items[0],card:meta("c").initiativeCard,turnState,creatures:items,
    selectedItems:items.filter(i=>targetIds.includes(i.id))});
  const values=Object.fromEntries(Object.entries(split).map(([id,n])=>["balm-"+id,String(n)]));
  return pcAttackFeatureRequest(feature,form,values,{sourceId:"c",targetIds});
};
async function start(){
  const runtime=createPcAttackRuntime({postDamage:async()=>[],refreshLabels:async()=>{}});
  return (req,id="passaggio")=>runtime.executePcNoOpportunity({sourceId:"c",attackInstanceId:id,...req});
}
test("CH9e · movimento, cure a più creature e un solo Incanalare con Annulla",async()=>{
  await setup();
  const cast=await start();
  const req=request({a:5,b:12});
  assert.equal(req.noOpportunity?.balm.length,2,JSON.stringify(req));
  await cast(req.noOpportunity);
  assert.deepEqual([meta("c").hp,meta("a").hp,meta("b").hp,meta("b").tempHp],[3,8,20,8]);
  assert.equal(meta("c").pcAttackState.monkTurn.actionFeature,BALM);
  assert.equal(meta("c").classFeatureState.resources[CLERIC_CHANNEL].current,1);
  await assert.rejects(cast(req.noOpportunity,"ancora"),/azione/i);
  await undo();
  assert.deepEqual([meta("a").hp,meta("b").hp],[0,5]);
  assert.ok(!meta("c").pcAttackState);
});
test("CH9e · controllo tiro, cambio PF e doppio destinatario, minimo un PF",async()=>{
  await setup();
  const cast=await start();
  assert.ok(request({a:13}).error);
  const old=request({b:7}).noOpportunity;
  meta("b").hp=4;
  await assert.rejects(cast(old),/Verifica/);
  const linked=request({a:6,b:5}).noOpportunity;
  meta("b").sharedHpSourceId="a";
  await assert.rejects(cast(linked),/gruppo/);
  meta("c").initiativeCard.abilityModifiers.wis=-4;
  await cast(request({a:2}).noOpportunity);
  assert.equal(meta("a").hp,1);
});
test("CH9e · Balsamo permette di muoversi anche senza curare",async()=>{
  await setup();
  const cast=await start();
  const req=request({});
  assert.deepEqual(req.noOpportunity?.balm,[]);
  await cast(req.noOpportunity);
  assert.equal(meta("c").pcAttackState.monkTurn.actionFeature,BALM);
});
