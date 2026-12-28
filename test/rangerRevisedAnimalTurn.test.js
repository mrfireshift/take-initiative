import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,history,items,sdk,META_KEY as key} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {animalStats,animalLink,UA_BEAST,ANIMAL} from "../src/revisedBond.js";
const runtime=await import("../src/classFeatureRuntime.js");
const {pcAttackTargetSaveBonus,pcAttackPreview,buildPcAttackMutation}=await import("../src/pcAttackCore.js");
const {companionStrike}=await import("../src/rangerCompanion.js");
const {reviveAnimal}=await import("../src/rangerPrimalRevival.js");
test.after(cleanup);
const config={base:2,trained:["Furtività","Percezione"],die:8,originalDice:2,attackAbility:"dex"};
const bite={id:"bite",label:"Morso",kind:"attack",range:"melee",attackBonus:4,components:[{type:"piercing",formula:"2d4+2"}]};
const card=level=>({characterBuild:[{classId:"ranger-revised",level,subclassId:UA_BEAST}],rangerTraining:{revised:[{type:"undead"},{type:"fiend"}]}});
const bond=(animalConfig=config,sourceId="r")=>runtime.activateClassFeature({featureId:ANIMAL,sourceId,targetIds:["b"],animalConfig});
const item=id=>items.find(i=>i.id===id);
async function scene(level=6,hp=6) {
  await reset([token("r",{attitude:"pc",initiativeCard:card(level)}),token("s",{initiativeCard:card(level)}),
    token("b",{attitude:"ally",hp,hpMax:11,creatureType:"bestia",initiativeCard:{armorClass:13,quickActions:[bite],
    monster:{tokenSize:"medium",cr:"1/4"},abilityModifiers:{dex:2,con:1},savingThrows:{dex:4}}}),
    token("t",{creatureType:"undead",hp:40,hpMax:40}),token("u",{hp:30,hpMax:30})]);
}
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

import { ID } from "../src/constants.js";
import { SUPERIOR_UA } from "../src/revisedBond.js";
const {classSaveHints}=await import("../src/barbarianCore.js");
const {createPcAttackRuntime}=await import("../src/pcAttackExecution.js");
const {reactionCandidates}=await import("../src/reactionCandidatesCore.js");
const {planReactionFeatureSpend}=await import("../src/reactionFeatureRuntime.js");
const {hasReactionUsed}=await import("../src/reactionTrackerCore.js");
const state={round:1,current:0,order:["r","b","t","u"]};
async function setup(level,current=0,emitFeature){
  await scene(level);
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  for (const id of state.order) {meta(id).inInitiative=true;item(id).position={x:["r","b"].includes(id)?0:100,y:0};}
  await sdk.scene.setMetadata({[ID+"/state"]:{...state,current}});
  await bond();
  const api=createPcAttackRuntime({api:sdk,postDamage:async()=>[],emitVisual:async()=>({sent:true}),emitFeature});
  return async(monkMode,targetId="t")=>{
    const p=await api.getPcAttackPresentation("b","bite");
    return api.executePcAttack({sourceId:"b",actionId:"bite",targetId,sceneIdentity:p.sceneIdentity,expectedAction:p.action,
      expectedDefenses:{},outcome:"hit",componentAmounts:{c1:6},monkMode});
  };
}
test("RR8 · Attacco Coordinato richiede un’azione del padrone e spende solo la reazione della bestia",async()=>{
  const attack=await setup(5);
  await assert.rejects(attack("ua-coordinated"),/azione Attacco/);
  meta("r").pcAttackState={version:1,monkTurn:{turnKey:"1:0:r",attacks:1}};
  await attack("ua-coordinated");
  assert.ok(hasReactionUsed(meta("b").conditions));
  assert.ok(!hasReactionUsed(meta("r").conditions));
  await assert.rejects(attack("ua-coordinated"));
  await undo();
  assert.ok(!hasReactionUsed(meta("b").conditions));
});
test("RR8 · Tempesta su bersagli distinti, portata e tiri indipendenti",async()=>{
  const visuals=[];
  const attack=await setup(11,1,async event=>visuals.push(event));
  await attack("ua-storm");
  await assert.rejects(attack("ua-storm"),/già attaccato/);
  assert.deepEqual(visuals.map(v=>[v.casterId,v.featureId,v.targetIds]),[["b",UA_BEAST+"-tempesta-di-artigli-e-zanne",["t"]]]);
  item("u").position.x=500;
  await assert.rejects(attack("ua-storm","u"),/portata/);
  item("u").position.x=100;
  await attack("ua-storm","u");
  assert.ok(meta("u").hp<30 && meta("t").hp<40);
  assert.ok(!hasReactionUsed(meta("b").conditions));
});
test("RR8 · difese sul compagno, mai sul Ranger",async()=>{
  await setup(6);
  assert.ok(!classSaveHints(meta("b")).wis);
  await setup(15);
  assert.equal(Object.keys(classSaveHints(meta("b"))).length,6);
  const event={trigger:"hit",attackerId:"t",targetIds:["r","b"],attackRoll:true};
  const ctx={items,state:{...state,current:2},options:{actors:{npcs:true}}};
  const choices=reactionCandidates(event,ctx).candidates.filter(c=>c.featureId===SUPERIOR_UA);
  assert.deepEqual(choices.map(c=>c.reactorId),["b"]);
  const reaction={reactionId:"uncanny-dodge",featureId:SUPERIOR_UA,reactorId:"b",targetId:"b"};
  assert.ok(planReactionFeatureSpend({reactorItem:item("b"),reaction,initiativeState:ctx.state}).ok);
  assert.ok(!planReactionFeatureSpend({reactorItem:item("r"),reaction:{...reaction,targetId:"r",reactorId:"r"},initiativeState:ctx.state}).ok);
});
