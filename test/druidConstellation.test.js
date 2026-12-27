import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,sdk,history} from "../test-support/sharedHpHarness.js";
import {ID} from "../src/constants.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
const {activateClassFeature,changeConstellation}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const id="druido-circolo-delle-stelle-forma-siderale";
const active=()=>meta("d").classFeatureState?.instances?.filter(i=>i.featureId===id)||[];
const cast=choiceId=>activateClassFeature({sourceId:"d",featureId:id,choiceId});
const turn=(round=1,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["d","b"],round,current}});
async function setup(level=5) {
  const characterBuild=[{classId:"druido",level,subclassId:"druido-circolo-delle-stelle"},...(level<20?[{classId:"mago",level:20-level}]:[])];
  await reset([token("d",{attitude:"pc",hp:28,hpMax:36,initiativeCard:{characterBuild,speed:9,abilityModifiers:{wis:3}}}),
    token("b",{attitude:"ally",hp:10,hpMax:14})]);
  await turn();
  items[0].position={x:0,y:0};items[1].position={x:100,y:0};
}

const {starArrow,dragonFlight}=await import("../src/druidStars.js");
const state=(round=2)=>({order:["d","b"],round,current:0});
const change=(choiceId="arciere",key="2:0:d",instanceId=active()[0].instanceId)=>
  changeConstellation("d",instanceId,choiceId,key);
const pill=()=>meta("d").conditions.instances.find(c=>c.effectId===id);
const uses=()=>meta("d").classFeatureState.resources["druido-forma-selvatica-usi"]?.current;
test("DR8h · cambio libero a inizio turno, invariati scadenza, usi, identità e azione bonus",async()=>{
  await setup(10);
  await cast("drago");
  const prior=active()[0],initial=structuredClone(pill());
  await assert.rejects(change("arciere","1:0:d"),/inizio/);
  await turn(2);
  assert.ok(dragonFlight(items[0]));
  const before=structuredClone(meta("d").pcAttackState);
  await change();
  assert.deepEqual(active(),[{...prior,choiceId:"arciere"}]);
  assert.equal(uses(),1);
  assert.equal(dragonFlight(items[0]),null);
  assert.ok(starArrow(items[0],state()));
  assert.equal(pill().id,initial.id);
  assert.deepEqual(pill().expiry,initial.expiry);
  assert.match(pill().displayLabel,/Arciere/);
  assert.deepEqual(meta("d").pcAttackState.monkTurn,before.monkTurn);
  await assert.rejects(change("calice"),/inizio/);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(active()[0].choiceId,"drago");
  assert.deepEqual(pill(),initial);
  await change("calice");
  assert.equal(active()[0].choiceId,"calice");
  await turn(3);
  await change("arciere","3:0:d");
  assert.equal(uses(),1);
});
test("DR8h · niente cambio prima del decimo da druido, su un altro turno, dopo aver agito o essersi mossi",async()=>{
  await setup(9);
  await cast("drago");
  await turn(2);
  await assert.rejects(change(),/inizio/);
  await setup(10);
  await cast("drago");
  await turn(2,1);
  await assert.rejects(change("arciere","2:1:b"),/inizio/);
  await turn(2);
  await assert.rejects(change("arciere","1:0:d"),/inizio/);
  await assert.rejects(change("arciere","2:0:d","old"),/inizio/);
  await assert.rejects(change("drago"),/diversa/);
  await assert.rejects(change("estranea"),/diversa/);
  meta("d").speedCheckMovement={turnKey:"2:0:d",totalMeters:1.5};
  await assert.rejects(change(),/inizio/);
  delete meta("d").speedCheckMovement;
  for (const action of [{attacks:1},{bonus:"jump"},{actionFeature:"any"}]) {
    meta("d").pcAttackState.monkTurn={turnKey:"2:0:d",...action};
    await assert.rejects(change(),/inizio/);
  }
  assert.equal(active()[0].choiceId,"drago");
  assert.equal(uses(),1);
});
test("DR8h · al 20° il cambio conserva Manto di Stelle e non lascia una seconda condizione",async()=>{
  await setup(20);
  await cast("drago");
  await turn(2);
  const old=meta("d").conditions.instances.map(c=>c.id);
  await change();
  assert.deepEqual(meta("d").conditions.instances.map(c=>c.id),old);
  assert.equal(active()[0].choiceId,"arciere");
  assert.ok(starArrow(items[0],state()));
});
