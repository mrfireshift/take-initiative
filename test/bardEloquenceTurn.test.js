import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,sdk,history,apply,items} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {spellSlotStatus} from "../src/spellSlotCore.js";
import {getClassFeatureDefinition} from "../src/classFeatureCatalog.js";
import {pcAttackFeatureForm,pcAttackFeatureRequest} from "../src/pcAttackFeatureFormCore.js";
import {ELOQUENCE,SPEECH,UNSETTLING} from "../src/bardOptions.js";
import {INSPIRATION} from "../src/bardInspiration.js";
import {classSaveHints} from "../src/barbarianCore.js";
const {activateClassFeature,spendBardicInspirationDie}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const turn=(round=1,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["b","a","second"],round,current}});
const setup=async(level=5,cha=3,other=[])=>{
  const initiativeCard={characterBuild:[{classId:"bardo",subclassId:ELOQUENCE,level},...other],abilityModifiers:{cha}};
  await reset([token("b",{initiativeCard,attitude:"pc",inInitiative:true}),token("a",{inInitiative:true}),token("second"),
    {...token("far"),position:{x:2000,y:0}}]);
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  await turn();
};
const state=()=>meta("b").classFeatureState;
const pool=INSPIRATION+"-usi";
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const speech=(targetIds,params)=>activateClassFeature({sourceId:"b",featureId:SPEECH,targetIds,...params});
const slots=()=>spellSlotStatus(meta("b").initiativeCard.characterBuild,state()?.resources || {});
const daily=SPEECH+"-usi";
test("BD9b · destinatari espliciti entro 18 m, Carisma minimo uno e nessun costo per selezioni incomplete",async()=>{
  await setup(6,-1);
  await assert.rejects(speech([]));
  await assert.rejects(speech(["a","second"]),/Carisma/);
  await assert.rejects(speech(["a","missing"]),/disponibile/);
  await assert.rejects(speech(["far"]),/portata/);
  await assert.rejects(speech(["a"],{slotLevel:1}),/gratuito/);
  assert.ok(!state()?.resources?.[daily]);
  await turn(1,1);
  await assert.rejects(speech(["a"]),/turno/);
  await turn();
  const {instance}=await speech(["a","a"]);
  assert.deepEqual(instance.targetIds,["a"]);
  assert.equal(instance.expiresRound,600);
  assert.equal(meta("b").pcAttackState.monkTurn.actionFeature,SPEECH);
  assert.equal(state().resources[daily].current,0);
  await assert.rejects(speech(["second"],{slotLevel:1}),/Azione/);
  await turn(2);
  await assert.rejects(speech(["second"],{mode:"slot",slotConfirmed:true}),/slot/);
  await assert.rejects(speech(["second"],{slotLevel:4}),/slot/);
  await speech(["second"],{slotLevel:1});
  assert.equal(slots()[0].current,3);
  assert.deepEqual(state().instances.map(i=>i.expiresRound),[600,601]);
  await undo();
  assert.equal(slots()[0].current,4);
  assert.equal(state().instances.length,1);
  assert.ok(!meta("second").conditions?.instances?.length);
  await undo();
  assert.ok(!state()?.resources?.[daily]);
});

test("BD9b · Carisma include il Bardo se scelto e la console distingue lo slot del Patto",async()=>{
  await setup(6,2,[{classId:"warlock",level:3}]);
  await assert.rejects(speech(["b","a","second"]),/Carisma/);
  await speech(["b","a"]);
  await turn(2);
  const feature=getClassFeatureDefinition(SPEECH);
  const form=spellSlots=>pcAttackFeatureForm(feature,{resources:{[SPEECH]:[{current:0}]}},
    {spellSlots,card:meta("b").initiativeCard});
  assert.match(form([]).disabledReason,/slot/);
  const paid=form(slots());
  const pact=paid.fields[0].options.find(o=>o.label.includes("Patto"));
  const request=pcAttackFeatureRequest(feature,paid,{slot:pact.value},{sourceId:"b",targetIds:["second"]});
  assert.deepEqual(request.params,{sourceId:"b",featureId:SPEECH,targetIds:["second"],slotLevel:2,slotPact:true});
  await activateClassFeature(request.params);
  assert.equal(slots().find(s=>s.pact).current,1);
  assert.equal(slots().find(s=>!s.pact && s.level===2).current,3);
});

const words=(value=4,id="a")=>activateClassFeature({sourceId:"b",featureId:UNSETTLING,targetIds:[id],value});

test("BD9a · Parole Inquietanti usa il bonus e il dado, avvisa sul TS, la conferma rimuove il malus",async()=>{
  await setup();
  await assert.rejects(words(9));
  await assert.rejects(words(4,"far"),/portata/);
  const {instance}=await words(8);
  assert.equal(state().resources[pool].current,2);
  assert.equal(meta("b").pcAttackState.monkTurn.bonus,"unsettling");
  await assert.rejects(activateClassFeature({sourceId:"b",featureId:INSPIRATION,targetIds:["second"]}),/bonus/);
  const hints=classSaveHints(meta("a"));
  for (const ability of ["str","dex","con","int","wis","cha"]) assert.match(hints[ability],/−8/);
  await spendBardicInspirationDie("b",instance.instanceId);
  assert.equal(classSaveHints(meta("a")).dex,undefined);
  await undo();
  assert.match(classSaveHints(meta("a")).dex,/−8/);
  await undo();
  assert.ok(!state()?.resources?.[pool]);
  assert.ok(!meta("b").pcAttackState);
});

test("BD9a · niente spesa fuori turno o con Accecato, nessun requisito di udito",async()=>{
  await setup(3);
  await turn(1,1);
  await assert.rejects(words(),/turno/);
  await turn();
  await apply([{type:"condition:add",targetIds:["b"],conditionName:"Accecato"}]);
  await assert.rejects(words(),/vedere/);
  await setup(3);
  await apply([{type:"condition:add",targetIds:["a"],conditionName:"Assordato"}]);
  await words(6);
  assert.match(classSaveHints(meta("a")).wis,/−6/);
  const boundary={actorId:"b",phase:"start",turnKey:"2:0:b"};
  await apply([{type:"effects:tick-boundaries",targetIds:["a","b"],boundaries:[boundary]}],
    {kind:"effects:tick-boundaries",targetIds:["a","b"],commandId:"words"});
  assert.ok(!classSaveHints(meta("a")).wis);
});
