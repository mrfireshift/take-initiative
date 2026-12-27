import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,sdk,history,apply} from "../test-support/sharedHpHarness.js";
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
async function setup() {
  const characterBuild=[{classId:"druido",level:5,subclassId:"druido-circolo-delle-stelle"}];
  await reset([token("d",{attitude:"pc",hp:28,hpMax:36,initiativeCard:{characterBuild,abilityModifiers:{wis:3}}}),
    token("b",{attitude:"ally",hp:10,hpMax:14})]);
  await turn();
}
test("DR8c · costo, turno, durata e congedo senza altre azioni",async()=>{
  await setup();
  await turn(1,1);
  await assert.rejects(cast("arciere"),/turno/);
  assert.equal(uses()??2,2);
  await turn();
  const {instance}=await cast("arciere");
  assert.equal(instance.expiresRound,100);
  assert.equal(bonus(),"starry");
  assert.equal(uses(),1);
  assert.equal(stars().length,1);
  assert.deepEqual([meta("d").hp,meta("d").hpMax],[28,36]);
  await assert.rejects(cast("calice"),/bonus/);
  assert.equal(uses(),1);
  await deactivateClassFeature("d",instance.instanceId);
  assert.equal(stars().length,0);
  assert.equal(bonus(),"starry");
  await shortRestClassFeatureResources("d");
  assert.equal(uses()??2,2);
});
test("DR8c · una nuova Forma Siderale sostituisce la precedente e ricomincia la durata",async()=>{
  await setup();
  const first=(await cast("drago")).instance;
  await turn(3);
  const next=(await cast("calice")).instance;
  assert.equal(next.expiresRound,102);
  assert.deepEqual(active().map(i=>i.instanceId),[next.instanceId]);
  assert.deepEqual(stars().map(i=>i.displayLabel),["Forma Siderale · Calice"]);
  assert.equal(uses(),0);
  await undo();
  assert.deepEqual(active().map(i=>i.instanceId),[first.instanceId]);
  assert.deepEqual(stars().map(i=>i.displayLabel),["Forma Siderale · Drago"]);
  assert.equal(uses(),1);
});
for (const condition of ["Incapacitato","Stordito","Morto"]) test("DR8c · fine anticipata per "+condition,async()=>{
  await setup();
  await cast("drago");
  await turn(2);
  await apply([{type:"condition:add-instances",instancesByTarget:{d:[{id:"stop",type:"manual",active:true,condition}]}}]);
  assert.equal(stars().length,0);
  assert.equal(active().length,0);
  await assert.rejects(cast("calice"),/incapacitat|morto/i);
  await undo();
  assert.equal(stars().length,1);
  assert.equal(uses(),1);
});
