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
test("Il compagno Revised conserva la sua iniziativa e non riceve ordini PHB",async()=>{
  await scene();
  await bond();
  const {rangerTrackerCompanions}=await import("../src/rangerCompanionTracker.js");
  const {companionPanelModel}=await import("../src/companionConsole.js");
  assert.equal(rangerTrackerCompanions(items,{isGM:true}).size,0);
  assert.equal(companionPanelModel({item:item("b"),companionOwner:item("r")},{}),null);
});
async function scene(level=6,hp=6) {
  await reset([token("r",{attitude:"pc",initiativeCard:card(level)}),token("s",{initiativeCard:card(level)}),
    token("b",{attitude:"ally",hp,hpMax:11,creatureType:"bestia",initiativeCard:{armorClass:13,quickActions:[bite],
    monster:{tokenSize:"medium",cr:"1/4"},abilityModifiers:{dex:2,con:1},savingThrows:{dex:4}}}),
    token("t",{creatureType:"undead",hp:40,hpMax:40}),token("u",{hp:30,hpMax:30})]);
}
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("RR7 · crescita e rimozione reversibili, tutti i TS, nemici condivisi, niente doppia competenza",async()=>{
  await scene();
  await bond();
  const id=animalLink(meta("b")).parentEffectId;
  assert.equal(meta("b").hpMax,29);
  assert.equal(meta("b").hp,6);
  assert.equal(pcAttackTargetSaveBonus(item("b"),"dex"),5);
  assert.equal(pcAttackTargetSaveBonus(item("b"),"con"),4);
  assert.equal(companionStrike(bite,item("b")).attackBonus,5);
  const req={action:bite,sourceItem:item("b"),targetItem:item("t"),outcome:"hit",attackInstanceId:"bite",amounts:{c1:6},componentAmounts:{c1:6}};
  assert.equal(pcAttackPreview(req).total,13);
  assert.equal(buildPcAttackMutation(req).change.afterHP,27);
  await assert.rejects(bond(config,"s"));
  await assert.rejects(bond());
  meta("r").initiativeCard=card(9);
  assert.ok(await runtime.syncRangerCompanion("r"));
  assert.equal(meta("b").hpMax,47);
  assert.equal(animalStats(meta("b")).bonus,4);
  assert.equal(await runtime.syncRangerCompanion("r"),false);
  await runtime.deactivateClassFeature("r",id);
  assert.equal(meta("b").hpMax,11);
  assert.equal(meta("b").hp,6);
  assert.equal(companionStrike(bite,item("b")).attackBonus,4);
});
test("RR7 · abilità distinte, aumenti e dadi individuali, annullamento",async()=>{
  await scene(4);
  await assert.rejects(bond({...config,trained:["Furtività","Furtività"]}));
  await bond({...config,asi:["dex","dex"],scores:[12,15,12,3,12,6],rolls:[7]});
  assert.equal(meta("b").hpMax,19);
  assert.equal(pcAttackTargetSaveBonus(item("b"),"dex"),5);
  assert.equal(companionStrike(bite,item("b")).attackBonus,5);
  await undo();
  assert.ok(!animalLink(meta("b")));
  assert.equal(meta("b").hpMax,11);
});
test("RR7 · rituale di recupero controllato e annullabile",async()=>{
  await scene(3,0);
  await bond();
  const id=animalLink(meta("b")).parentEffectId;
  await assert.rejects(reviveAnimal("r",id,false));
  await reviveAnimal("r",id,true);
  assert.equal(meta("b").hp,11);
  await assert.rejects(reviveAnimal("r",id,true));
  await undo();
  assert.equal(meta("b").hp,0);
});
