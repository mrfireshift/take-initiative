import test from "node:test";
import assert from "node:assert/strict";
import {expandParagonEntries,sortByInitiative,sanitizeState} from "../src/initiativeOrderCore.js";
import {advanceInitiativeState} from "../src/initiativeRenderCore.js";
import {currentInitiativeTurnKey} from "../src/turnBoundaryCore.js";
import {initiativeTurnCreatureId} from "../src/reactionTrackerCore.js";
import {resolveSpeedCheckTurn} from "../src/speedCheckCore.js";
import {cleanup} from "../test-support/sharedHpHarness.js";
test.after(cleanup);
const thief={id:"r",name:"R",attitude:"pc",initiative:9,thiefReflexes:true};
const foe={id:"e",name:"E",initiative:2};
const entries=[thief,foe],state={round:1,current:0,order:["r","e"]};

test("L4b · solo un Furfante dal 17° non sorpreso ottiene Riflessi",async()=>{
  const {hasReflexes}=await import("../src/rogueThief.js");
  const card=level=>({characterBuild:[{classId:"ladro",level,subclassId:"ladro-furfante"}]});
  assert.equal(hasReflexes(card(16)),false);
  assert.equal(hasReflexes(card(17)),true);
  assert.equal(hasReflexes(card(17),[{condition:"Sorpreso",active:true}]),false);
  assert.equal(hasReflexes({...card(17),classFeaturesConfigured:true,enabledClassFeatureIds:[]}),false);
});

test("L4b · iniziativa −10 anche negativa, stesso token con una nuova chiave, niente duplicazioni per Paragon",()=>{
  const sorted=sortByInitiative(expandParagonEntries(entries,{...state,paragonInits:{r:[20,15]}}),state);
  assert.deepEqual(sorted.map(e=>[e.id,e.initiative]),[["r",9],["e",2],["r::p1",-1]]);
  assert.ok(sorted[2].reflexTurn);
  const extra={...state,current:2,order:sorted.map(e=>e.id)};
  assert.equal(initiativeTurnCreatureId(extra),"r");
  assert.equal(resolveSpeedCheckTurn(extra).actorId,"r");
  assert.notEqual(currentInitiativeTurnKey(state),currentInitiativeTurnKey(extra));
  assert.deepEqual(expandParagonEntries(entries,{...state,round:2}),entries);
  const boss=expandParagonEntries([{...thief,paragonActions:2}],{...state,paragonInits:{r:[15,4]}});
  assert.deepEqual(boss.map(e=>e.initiative),[15,4]);
  assert.ok(!boss[1].reflexTurn);
});

test("L4b · attraversare il cambio di round mantiene il primo attore, anche tornando indietro con azioni epiche",async()=>{
  const {restoreReflexOrder}=await import("../src/initiativeOrderCore.js");
  const epic="__EPIC__::b::after::r";
  const first={...state,order:["r",epic,"e","r::p1",epic+"::p1"],current:4};
  const wrapped=advanceInitiativeState(first,1);
  const round2=sanitizeState(wrapped,new Map([["r",thief],["e",foe],[epic,{id:epic,isEpicAction:true}]]));
  assert.deepEqual(round2.order,["r",epic,"e"]);
  assert.equal(round2.current,0);
  assert.equal(round2.round,2);
  const back=restoreReflexOrder(round2,new Map(entries.map(e=>[e.id,e])));
  assert.deepEqual(advanceInitiativeState(back,-1).order,first.order);
  assert.equal(advanceInitiativeState(back,-1).current,4);
  assert.deepEqual(restoreReflexOrder(back,new Map(entries.map(e=>[e.id,e]))).order,first.order);
});
