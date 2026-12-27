import test from "node:test";
import assert from "node:assert/strict";
import {ID} from "../src/constants.js";
import {INFEST} from "../src/druidOptions.js";
import {classifySceneItemChanges} from "../src/sceneItemChangeDispatcherCore.js";
import {planIncrementalTrackerItemRender,followingOwner} from "../src/initiativeIncrementalRenderCore.js";
import {currentAfterOrderChange,expandParagonEntries,sortByInitiative} from "../src/initiativeOrderCore.js";

const key=ID+"/meta";
function body(id,owner,hp=1) {
  const mechanics={transformation:{form:{name:"Zombi",type:"undead"}}};
  return {id,layer:"CHARACTER",metadata:{[key]:{hp,hpMax:22,conditions:{version:2,instances:
    owner?[{id:"anim-"+id,sourceId:owner,effectId:INFEST,active:true,mechanics}]:[]}}}};
}
test("DR7i3 · il cadavere entra ed esce con la forma, un semplice appunto non lo sposta",()=>{
  const plan=(a,b)=>planIncrementalTrackerItemRender(classifySceneItemChanges([a],[b]));
  const before=body("z","",0),after=body("z","d");
  assert.equal(plan(before,after).mode,"full");
  assert.equal(plan(after,before).mode,"full");
  assert.equal(plan(after,body("z","d",2)).mode,"cards");
  assert.equal(followingOwner(after.metadata[key]),"d");
  delete after.metadata[key].conditions.instances[0].mechanics;
  assert.ok(!followingOwner(after.metadata[key]));
});
test("DR7i3 · più zombi restano dopo il Druido, nessun cambio al turno in corso",()=>{
  const state={order:["z","a","d","b","a::p1","__LAIR__"],round:4};
  const followers=["z","y"].map(id=>({id,initiative:20,dancingAfter:followingOwner(body(id,"d").metadata[key])}));
  const entries=[{id:"a",initiative:20,paragonActions:2},{id:"d",initiative:20},{id:"b",initiative:20},...followers,{id:"__LAIR__",initiative:20}];
  const order=sortByInitiative(expandParagonEntries(entries,state),state).map(e=>e.id);
  assert.deepEqual(order.slice(0,2),["a","d"]);
  assert.deepEqual(order.slice(2,4).sort(),["y","z"]);
  assert.deepEqual(order.slice(4),["b","a::p1","__LAIR__"]);
  for(const id of ["a","d","b","a::p1","__LAIR__"]){
    const live=currentAfterOrderChange(state.order,state.order.indexOf(id),order,state.round);
    assert.equal(order[live.current],id);
    assert.equal(live.round,4);
  }
});
