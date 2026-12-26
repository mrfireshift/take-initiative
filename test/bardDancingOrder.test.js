import test from "node:test";
import assert from "node:assert/strict";
import {ID} from "../src/constants.js";
import {ANIMATE_ITEM} from "../src/bardOptions.js";
import {classifySceneItemChanges} from "../src/sceneItemChangeDispatcherCore.js";
import {planIncrementalTrackerItemRender} from "../src/initiativeIncrementalRenderCore.js";
import {currentAfterOrderChange,expandParagonEntries,sortByInitiative} from "../src/initiativeOrderCore.js";

test("BD8f · spostare la pedina da prima a dopo il Bardo non restituisce l’azione",async()=>{
  const {classActionTurn}=await import("../src/monkTurn.js");
  const bard={id:"b",metadata:{[ID+"/meta"]:{pcAttackState:{monkTurn:{turnKey:"1:1:b",actionFeature:ANIMATE_ITEM}}}}};
  const turn={order:["b","item","b::p1"],round:1,current:0};
  assert.throws(()=>classActionTurn(bard,turn,"new"),/già usata/);
  assert.equal(classActionTurn(bard,{...turn,round:2},"new").actionFeature,"new");
  assert.equal(classActionTurn(bard,{...turn,current:2},"new").actionFeature,"new");
});

test("BD8f · subito dopo il Bardo, altri pari merito e turni virtuali conservati",()=>{
  const base=["a","b","c"].map(id=>({id,initiative:20}));
  const state={order:["a","b","c","__LAIR__"],round:1};
  const item={id:"z",initiative:20,dancingAfter:"b"};
  const entries=[{...base[0],paragonActions:2},...base.slice(1),item,{id:"__LAIR__",initiative:20}];
  for (const order of [state.order,["z",...state.order],[...state.order,"z"]]) {
    const sorted=sortByInitiative(expandParagonEntries(entries,state),{order}).map(e=>e.id);
    assert.deepEqual(sorted,["a","b","z","c","a::p1","__LAIR__"]);
    assert.deepEqual(currentAfterOrderChange(order,order.indexOf("b"),sorted,3),{current:1,round:3});
    assert.deepEqual(currentAfterOrderChange(sorted,2,state.order,3),{current:2,round:3});
  }
  assert.deepEqual(sortByInitiative([item,...base.filter(e=>e.id!=="b")],state).map(e=>e.id),["a","c","z"]);
});

test("BD8f · animazione e fine riconciliano, i PF aggiornano soltanto la riga",()=>{
  const item=(sourceId="",hp=8)=>({id:"chair",type:"IMAGE",layer:"CHARACTER",name:"Sedia",metadata:{
    [ID+"/meta"]:{hp,hpMax:8,conditions:{version:2,instances:sourceId?[{id:"anim",sourceId,effectId:ANIMATE_ITEM}]:[]}}
  }});
  const plan=(a,b)=>planIncrementalTrackerItemRender(classifySceneItemChanges([a],[b]));
  assert.equal(plan(item(),item("b")).mode,"full");
  assert.equal(plan(item("b"),item()).mode,"full");
  assert.equal(plan(item("b"),item("c")).mode,"full");
  assert.deepEqual(plan(item("b"),item("b",5)),{mode:"cards",itemIds:["chair"]});
  assert.equal(plan(item(),item("",5)).mode,"none");
});
