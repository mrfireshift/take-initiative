import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,history,sdk} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {getClassFeatureDefinition}=await import("../src/classFeatureCatalog.js");
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
const {pcAttackRiderOptions,pcAttackPreview}=await import("../src/pcAttackCore.js");
test.after(cleanup);
const sub="ladro-indagatore",featureId=sub+"-combattimento-intuitivo",feature=getClassFeatureDefinition(featureId);
const turn=round=>({round,current:0,order:["r","t","u"]});
const start=round=>sdk.scene.setMetadata({[ID+"/state"]:turn(round)});
const card=level=>({characterBuild:[{classId:"ladro",level,subclassId:sub}],abilityModifiers:{int:2,wis:3}});
async function scene(level=17) {
  await reset([token("r",{hp:25,inInitiative:true,initiativeCard:card(level),attitude:"pc"}),
    ...["t","u"].map(id=>token(id,{hp:50,inInitiative:true,attitude:"enemy"}))]);
  await start(1);
}
const item=id=>items.find(actor=>actor.id===id);
const study=(id,insight,deception)=>activateClassFeature({sourceId:"r",featureId,targetIds:[id],contest:{insight,deception}});
const weapon={kind:"attack",id:"arma",label:"Pugnale",range:"melee",targetMode:"selection",sneakWeapon:"finesse",
  components:[{id:"c1",type:"piercing",formula:"1d4+3"}]};
const context=(id,round=1)=>({sourceItem:item("r"),targetItem:item(id),turnState:turn(round),action:weapon});
const sneak=(...args)=>pcAttackRiderOptions(context(...args)).find(o=>o.id==="ladro-attacco-furtivo");
test("L7a · prova contrapposta dalla console, pareggio e seconda azione bonus",async()=>{
  await scene();
  const form=pcAttackFeatureForm(feature,{},card(17));
  const request=values=>pcAttackFeatureRequest(feature,form,values,{sourceId:"r",targetIds:["t"]});
  assert.ok(request({insight:"",deception:9}).error);
  const tie=request({insight:"9",deception:"9"});
  assert.deepEqual(tie.params.contest,{insight:9,deception:9});
  await activateClassFeature(tie.params);
  assert.equal(meta("r").pcAttackState.monkTurn.bonus,"study");
  assert.doesNotMatch(sneak("t").warning,/Combattimento Intuitivo/);
  await assert.rejects(study("t",20,9),/bonus/i);
});
test("L7a · 10 round e +3d6 dal 17° anche nella convalida del critico",async()=>{
  await scene(16);
  await study("t",17,15);
  assert.equal(sneak("t").dice,"8d6");
  assert.match(sneak("t").warning,/Combattimento Intuitivo/);
  await scene();
  await study("t",9,8);
  assert.equal(sneak("t",10).dice,"12d6");
  assert.equal(sneak("u").dice,"9d6");
  assert.equal(sneak("t",11).dice,"9d6");
  const crit=amount=>pcAttackPreview({...context("t"),outcome:"critical",amounts:{c1:6},componentAmounts:{c1:6},
    riders:[{id:"ladro-attacco-furtivo",type:"piercing",amount}]}).blocker;
  assert.match(crit(23),/24d6/);
  assert.ok(!crit(24));
});
test("L7a · solo un successo cambia bersaglio, annulla ripristina quello precedente",async()=>{
  await scene();
  await study("t",13,10);
  await start(2);
  await study("u",9,10);
  assert.equal(sneak("t",2).dice,"12d6");
  assert.equal(sneak("u",2).dice,"9d6");
  await start(3);
  await study("u",16,1);
  assert.ok(!meta("t").conditions?.instances?.some(c=>c.effectId===featureId));
  assert.equal(sneak("t",3).dice,"9d6");
  assert.equal(sneak("u",3).dice,"12d6");
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(sneak("t",3).dice,"12d6");
  assert.equal(sneak("u",3).dice,"9d6");
});

test("L7a · conferma dalla scheda, rinnovo e avversario incapacitato",async()=>{
  await scene(3);
  const mark=()=>activateClassFeature({sourceId:"r",featureId,targetIds:["t"]});
  await mark();
  await start(2);
  await mark();
  assert.equal(meta("r").classFeatureState.instances.length,1);
  assert.equal(meta("t").conditions.instances.filter(c=>c.effectId===featureId).length,1);
  assert.match(sneak("t",11).warning,/Combattimento Intuitivo/);
  await start(3);
  await sdk.scene.items.updateItems(["u"],([u])=>{u.metadata[ID+"/meta"].hp=0;});
  await assert.rejects(study("u",16,1),/incapacitate/);
  assert.match(sneak("t",3).warning,/Combattimento Intuitivo/);
});
