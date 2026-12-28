import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,sdk,history,apply} from "../test-support/sharedHpHarness.js";
import {ID} from "../src/constants.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
const {activateClassFeature,deactivateClassFeature,shortRestClassFeatureResources}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const id="druido-circolo-delle-stelle-forma-siderale";
const uses=()=>meta("d").classFeatureState?.resources?.["druido-forma-selvatica-usi"]?.current;
const stars=()=>meta("d").conditions?.instances?.filter(c=>c.effectId===id && c.active!==false)||[];
const active=()=>meta("d").classFeatureState?.instances?.filter(i=>i.featureId===id)||[];
const bonus=()=>meta("d").pcAttackState?.monkTurn?.bonus;
const cast=choiceId=>activateClassFeature({sourceId:"d",featureId:id,choiceId});
const turn=(round=1,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["d","b"],round,current}});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
async function setup(level=5) {
  const characterBuild=[{classId:"druido",level,subclassId:"druido-circolo-delle-stelle"}];
  await reset([token("d",{attitude:"pc",hp:28,hpMax:36,initiativeCard:{characterBuild,abilityModifiers:{wis:3}}}),
    token("b",{attitude:"ally",hp:10,hpMax:14})]);
  await turn();
  items[0].position={x:0,y:0};items[1].position={x:100,y:0};
}

import {starArrow} from "../src/druidStars.js";
import {monkAttackChoices} from "../src/monkTurn.js";
const {buildPcAttackMutation,pcAttackPreview,pcAttackResolvedAction}=await import("../src/pcAttackCore.js");
let serial=0;
const state=(round=1,current=0)=>({order:["d","b"],round,current});
const shot=(turnState=state(),outcome="hit",extra={})=>({action:starArrow(items[0],turnState),turnState,
  sourceItem:items[0],targetItem:items[1],outcome,componentAmounts:outcome==="miss"?{}:{c1:8},
  attackInstanceId:"arrow-"+(++serial),...extra});
const fire=async args=>{
  const plan=buildPcAttackMutation(args);
  const result=await apply(plan.operations,plan.options);
  assert.equal(result.status,"applied",JSON.stringify(result.conflicts));
};
test("R04 · Freccia Siderale solo a segno, distanza, riservatezza e Annulla",async t=>{
  await setup(10);
  sdk.scene.grid={getDpi:async()=>150,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  const {createPcAttackRuntime}=await import("../src/pcAttackExecution.js");
  const runtime=createPcAttackRuntime({api:sdk,refreshLabels:async()=>{},postDamage:async()=>[]});
  const events=[];
  const send=sdk.broadcast.sendMessage;
  sdk.broadcast.sendMessage=async(channel,data,options)=>{
    if(data.spellId===id+"-arciere") events.push({data,destination:options?.destination});
    return send(channel,data,options);
  };
  t.after(()=>{sdk.broadcast.sendMessage=send;});
  await cast("arciere");
  const shoot=async outcome=>{
    const request=shot(state(),outcome);
    await runtime.executePcAttack({...request,sourceId:"d",targetId:"b",actionId:request.action.id});
    await new Promise(resolve=>setImmediate(resolve));
  };
  await shoot("miss");
  await undo();
  await shoot("hit");
  await undo();
  items[1].position.x=1050;
  items[1].visible=false;
  await shoot("critical");
  await undo();
  assert.equal(meta("b").hp,10);
  assert.deepEqual(events.map(event=>event.destination),["ALL","LOCAL"]);
  for(const {data} of events) {
    assert.deepEqual(data.targetIds,["b"]);
    assert.deepEqual(data.layers.map(layer=>layer.effect.asset),["/vfx/f-star-arrow-leaves-A.webm","/vfx/f-star-arrow-hits-A.webm"]);
  }
  assert.ok(events[1].data.layers[1].delay>events[0].data.layers[1].delay);
});

test("DR8d · solo Arciere concede l’attacco, Saggezza e dadi al livello di classe",async()=>{
  for (const level of [2,9,10,20]){
    await setup(level);
    if(level<20)meta("d").initiativeCard.characterBuild.push({classId:"guerriero",level:20-level});
    assert.equal(starArrow(items[0],state()),null);
    await cast("arciere");
    const action=pcAttackResolvedAction(shot().action);
    assert.ok(action,"Arciere di livello "+level);
    assert.deepEqual([action.attackBonus,action.spellAttack,action.range,action.rangeFeet.normal],[9,true,"ranged",60]);
    assert.deepEqual([action.components[0].type,action.components[0].formula],["radiant",level<10?"1d8+3":"2d8+3"]);
    assert.deepEqual(monkAttackChoices(items[0],state(),action),[]);
    assert.equal(starArrow(items[0],state(101)),null);
  }
  await setup();
  await cast("calice");
  assert.equal(starArrow(items[0],state()),null);
});
test("DR8d · primo colpo incluso, secondo turno con il bonus, danno e Annulla",async()=>{
  await setup();
  await cast("arciere");
  await fire(shot());
  assert.equal(meta("b").hp,2);
  assert.equal(uses(),1);
  assert.throws(()=>buildPcAttackMutation(shot()),/bonus|Arciere/i);
  assert.match(pcAttackPreview(shot()).blocker,/bonus|Arciere/i);
  await undo();
  assert.equal(meta("b").hp,10);
  assert.equal(bonus(),"starry");
  assert.equal(uses(),1);
  await fire(shot(state(),"miss"));
  assert.throws(()=>buildPcAttackMutation(shot()),/bonus|Arciere/i);
  assert.throws(()=>buildPcAttackMutation(shot(state(1,1))),/turno/);
  await turn(2);
  await fire(shot(state(2)));
  assert.equal(bonus(),"starArrow");
  assert.throws(()=>buildPcAttackMutation(shot(state(2))),/bonus|Arciere/i);
  assert.equal(meta("b").hp,2);
});
test("DR8d · nessuna reazione, nessun Attacco Extra, freccia scaduta al congedo",async()=>{
  await setup();
  const {instance}=await cast("arciere");
  const stale=shot().action;
  for (const extra of [{monkMode:"attack"},{useReaction:true}]){
    assert.throws(()=>buildPcAttackMutation(shot(state(),"hit",extra)),/Arciere|bonus/i);
  }
  await deactivateClassFeature("d",instance.instanceId);
  assert.equal(starArrow(items[0],state()),null);
  assert.throws(()=>buildPcAttackMutation(shot(state(),"hit",{action:stale})),/Arciere/);
});
