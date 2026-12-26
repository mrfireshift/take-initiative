import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,apply,damage,meta,items,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {CLERIC_CHANNEL,CHARM_NATURE,natureSave} from "../src/clericOptions.js";
const {activateClassFeature,commandNature}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const card={characterBuild:[{classId:"chierico",level:17,subclassId:"chierico-dominio-della-natura"}],abilityModifiers:{wis:3}};
const turn=(round=1)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["c","a","b"],round,current:0}});
async function setup(){
  await reset([token("c",{attitude:"pc",inInitiative:true,initiativeCard:card}),
    token("a",{creatureType:"bestia"}),token("b",{creatureType:"plant"}),token("other",{creatureType:"undead"})]);
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  await turn();
}
const charm=targetIds=>activateClassFeature({sourceId:"c",featureId:CHARM_NATURE,targetIds,mode:targetIds.length?"failed-targets":"no-targets"});
const active=id=>meta(id).conditions?.instances?.some(c=>c.effectId===CHARM_NATURE && c.active!==false);
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("CH6f · un ordine per tutti, nel turno del Chierico. Annulla restituisce la sola azione bonus",async()=>{
  await setup();
  await charm(["a","b"]);
  await assert.rejects(commandNature("c","stale"),/turno/);
  const uses=meta("c").classFeatureState.resources[CLERIC_CHANNEL].current;
  await commandNature("c","1:0:c");
  assert.equal(meta("c").pcAttackState.monkTurn.bonus,"natureOrder");
  assert.equal(meta("c").classFeatureState.resources[CLERIC_CHANNEL].current,uses);
  await assert.rejects(commandNature("c","1:0:c"),/bonus/);
  await undo();
  assert.ok(!meta("c").pcAttackState.monkTurn.bonus);
  assert.ok(active("a") && active("b"));
  await turn(11);
  await assert.rejects(commandNature("c","11:0:c"),/affascinata/);
});

test("CH6f · fine del fascino e sordità escludono gli ordini",async()=>{
  await setup();
  await charm(["a","b"]);
  await apply([damage("a",1)],{operationId:"hit-a"});
  meta("b").conditions.instances.push({id:"deaf",condition:"Assordato",type:"manual",active:true});
  await assert.rejects(commandNature("c","1:0:c"),/sentirti/);
  assert.ok(!meta("c").pcAttackState.monkTurn.bonus);
});

test("CH6e · bersagli, vista, durata e fine individuale al danno",async()=>{
  await setup();
  assert.match(natureSave(card),/CD 17/);
  await assert.rejects(charm(["other"]),/bestie/);
  meta("a").conditions={instances:[{id:"blind",condition:"Accecato",active:true}]};
  await assert.rejects(charm(["a"]),/vede/);
  meta("a").conditions.instances=[];
  const {instance}=await charm(["a","b"]);
  assert.equal(instance.expiresRound,10);
  assert.equal(meta("c").classFeatureState.resources[CLERIC_CHANNEL].current,1);
  assert.ok(active("a") && active("b"));
  await apply([damage("a",1)],{operationId:"hit-a"});
  assert.ok(!active("a") && active("b"));
  await undo();
  assert.ok(active("a") && active("b"));
});
test("CH6e · il gruppo supera il tiro, nessun effetto, azione e un solo Incanalare",async()=>{
  await setup();
  await charm([]);
  assert.equal(meta("c").classFeatureState.instances.length,0);
  assert.equal(meta("c").classFeatureState.resources[CLERIC_CHANNEL].current,1);
  assert.equal(meta("c").pcAttackState.monkTurn.actionFeature,CHARM_NATURE);
  await assert.rejects(charm(["a"]),/Azione/);
  await undo();
  assert.ok(!meta("c").pcAttackState);
});
