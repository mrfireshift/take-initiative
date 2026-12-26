import test from "node:test";
import assert from "node:assert/strict";
import { receiptLocations, otherLevels } from "../src/adventure/roster.js";

const at={scene:"castle",floor:"ground",x:12,y:15};
const levels={ground:"ground",floors:[
  {id:"below",name:"Cripta"},{id:"ground",name:"Cortile"},{id:"above",name:"Torre"},
],items:{a:"above",b:"below",d:"below",ghost:"old"}};
const receipt={scene:"castle",floor:"below",ids:["a","b","c","d","missing","ghost"]};
const live=["a","b","c","d","extra","ghost"].map(id=>({id}));

test("la ricevuta segue i presenti anche dopo un trasferimento o una divisione fra piani",()=>{
  const result=receiptLocations(receipt,live,at,levels);
  assert.deepEqual(result.map(r=>[r.floor,r.label,r.items.map(i=>i.id)]),[
    ["ground","Cortile",["c"]],["below","Cripta",["b","d"]],["above","Torre",["a"]],
  ]);
  assert.equal(result[1].items[0],live[1]);
  assert.equal(result.flatMap(r=>r.items).some(i=>i.id==="extra" || i.id==="ghost"),false);
  assert.deepEqual(receiptLocations(receipt,live,{...at,scene:"other"},levels),[]);
  assert.deepEqual(receiptLocations(receipt,[],at,levels),[]);
});

test("in un ambiente a piano singolo rimane la selezione delle sole pedine vive",()=>{
  const [only]=receiptLocations({...receipt,floor:""},live.slice(0,2),{...at,floor:""},null);
  assert.deepEqual(only.items,live.slice(0,2));
  assert.equal(only.floor,"");
});

test("prima di inviare lontano dalla stanza distingue le altre scene e i punti in sospeso",()=>{
  const card={locations:[
    {...at,floor:"above",level:"Torre"}, {...at,floor:"above",level:"Torre"},
    {...at,floor:"below",level:"Cripta"}, {...at,scene:"other",level:"Segreta"},
    {...at,review:true,level:"Cortile"},
  ]};
  assert.deepEqual(otherLevels(card,at),["Torre","Cripta"]);
  assert.deepEqual(otherLevels(card,{...at,floor:"above"}),[]);
  assert.deepEqual(otherLevels(card,{...at,scene:"third"}),[]);
  assert.deepEqual(otherLevels({},at),[]);
  assert.deepEqual(otherLevels(card,null),[]);
});
