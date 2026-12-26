import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,apply,damage,meta,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {CLERIC_CHANNEL,ORDER_DEMAND,orderSave} from "../src/clericOptions.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const card={characterBuild:[{classId:"chierico",level:17,subclassId:"chierico-dominio-dell-ordine"}],abilityModifiers:{wis:3}};
const turn=(round=1)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["c","a","b"],round,current:0}});
async function setup(){
  await reset([token("c",{attitude:"pc",inInitiative:true,initiativeCard:card}),
    token("a",{creatureType:"bestia"}),token("b",{creatureType:"plant"}),token("other",{creatureType:"undead"})]);
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  await turn();
}
const charm=targetIds=>activateClassFeature({sourceId:"c",featureId:ORDER_DEMAND,targetIds,mode:targetIds.length?"failed-targets":"no-targets"});
const active=id=>meta(id).conditions?.instances?.some(c=>c.effectId===ORDER_DEMAND && c.active!==false);
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("CH9a · bersagli, vista, durata e fine individuale al danno",async()=>{
  await setup();
  assert.match(orderSave(card),/CD 17/);
  meta("a").conditions={instances:[{id:"blind",condition:"Accecato",active:true}]};
  meta("a").conditions.instances.push({id:"deaf",condition:"Assordato",active:true});
  await assert.rejects(charm(["a"]),/né sente/);
  meta("a").conditions.instances.pop();
  meta("b").conditions={instances:[{id:"deaf",condition:"Assordato",active:true}]};
  const {instance}=await charm(["a","b"]);
  assert.ok(instance);
  assert.equal(meta("a").conditions.instances.find(c=>c.effectId===ORDER_DEMAND).expiry.mode,"turn-end");
  assert.equal(meta("c").classFeatureState.resources[CLERIC_CHANNEL].current,1);
  assert.ok(active("a") && active("b"));
  await apply([damage("a",1)],{operationId:"hit-a"});
  assert.ok(!active("a") && active("b"));
  await undo();
  assert.ok(active("a") && active("b"));
});
test("CH9a · il gruppo supera il tiro, nessun effetto, azione e un solo Incanalare",async()=>{
  await setup();
  await charm([]);
  assert.equal(meta("c").classFeatureState.instances.length,0);
  assert.equal(meta("c").classFeatureState.resources[CLERIC_CHANNEL].current,1);
  assert.equal(meta("c").pcAttackState.monkTurn.actionFeature,ORDER_DEMAND);
  await assert.rejects(charm(["a"]),/Azione/);
  await undo();
  assert.ok(!meta("c").pcAttackState);
});
