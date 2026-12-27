import test from "node:test";
import assert from "node:assert/strict";
import {ID} from "../src/constants.js";
import {bossActionTargets} from "../src/bossActionsViewCore.js";
import {classifySceneItemChanges} from "../src/sceneItemChangeDispatcherCore.js";
import {planIncrementalTrackerItemRender,followingOwner} from "../src/initiativeIncrementalRenderCore.js";
import {currentAfterOrderChange,expandParagonEntries,sortByInitiative} from "../src/initiativeOrderCore.js";

const key=ID+"/meta";
function pet(hp=35,link={sourceId:"d",instanceId:"cast"}) {
  return {id:"fire",type:"IMAGE",layer:"CHARACTER",metadata:{[key]:{hp,hpMax:35,wildfireSpirit:link}}};
}
test("DR9d · la pedina entra ed esce, i PF aggiornano solo la sua scheda",()=>{
  const plan=(a,b)=>planIncrementalTrackerItemRender(classifySceneItemChanges(a,b));
  assert.equal(plan([],[pet()]).mode,"full");
  assert.equal(plan([pet()],[]).mode,"full");
  assert.equal(plan([pet()],[pet(15)]).mode,"cards");
  assert.equal(followingOwner(pet().metadata[key]),"d");
  assert.ok(!followingOwner(pet(35,{sourceId:"d"}).metadata[key]));
});
test("DR9d · console PG e mostri includono lo spirito nei bersagli senza duplicarlo",()=>{
  assert.deepEqual(bossActionTargets([pet()],"attacker").map(i=>i.id),["fire"]);
  assert.deepEqual(bossActionTargets([pet()],"fire"),[]);
  assert.deepEqual(bossActionTargets([pet(35,{sourceId:"d"})],"attacker"),[]);
});
test("DR9d · il turno segue quello del Druido e la rimozione mantiene il turno del bersaglio",()=>{
  const state={order:["d","a","b","a::p1","__LAIR__"],round:4};
  const follower={id:"fire",initiative:20,dancingAfter:followingOwner(pet().metadata[key])};
  const entries=[{id:"d",initiative:20},{id:"a",initiative:20,paragonActions:2},{id:"b",initiative:20},follower,{id:"__LAIR__",initiative:20}];
  const next=sortByInitiative(expandParagonEntries(entries,state),state).map(e=>e.id);
  assert.deepEqual(next,["d","fire","a","b","a::p1","__LAIR__"]);
  for(const id of state.order){
    const live=currentAfterOrderChange(state.order,state.order.indexOf(id),next,state.round);
    assert.equal(next[live.current],id);
    const removed=currentAfterOrderChange(next,live.current,state.order,state.round);
    assert.equal(state.order[removed.current],id);
    assert.equal(removed.round,4);
  }
});
