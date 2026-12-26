import test from "node:test";
import assert from "node:assert/strict";
import {pairGroups,unpair,availability,claim,validSlots,validAlternatives,alternative,checkRosterEdit} from "../src/adventure/arrivals.js";

const at={scene:"A",floor:"terra"};
const plan={party:4,source:"book",base:"first",digest:"edition",index:3,rows:[
  {key:"a",name:"Guardia",count:2,reserve:false},
  {key:"b",name:"Capitano",count:1,reserve:false},
  {key:"c",name:"Staffetta",count:4,reserve:true},
]};
const state=()=>({cards:{a:{plan:structuredClone(plan)},b:{plan:structuredClone(plan)},c:{plan:structuredClone(plan)}}});
const a={id:"a",reserve:true},b={id:"b",reserve:false};
const receipt=(data,reserve,at,ids)=>({slots:data.slots,signature:data.signature,reserve,ids,...at});

test("in più tempi · solo le righe rimaste, indipendentemente dal piano",()=>{
  const data=state();
  const first=claim(data,"a",plan,false,at,[1]);
  assert.deepEqual(first.members.map(m=>m.name),["Capitano"]);
  const ticket=receipt(first,false,at,["token"]);
  assert.ok(validSlots(ticket));
  data.cards.a.receipts=[ticket];
  assert.throws(()=>claim(data,"a",plan,false,at,[1]),/righe/);
  assert.throws(()=>claim(data,"a",plan,false,at,[0,0]),/righe/);
  const next=claim(data,"a",plan,false,{...at,floor:"sopra"});
  assert.deepEqual(next.slots,[0]);
  assert.deepEqual(claim(data,"a",plan,true,at).slots,[0]);
  assert.deepEqual(claim(data,"a",plan,false,{...at,scene:"B"}).slots,[0,1]);
  const changed=structuredClone(plan);
  changed.rows[0].stamp="aggiornato";
  checkRosterEdit(data.cards.a,changed);
  changed.rows.reverse();
  assert.throws(()=>checkRosterEdit(data.cards.a,changed),/in parte/);
  assert.throws(()=>checkRosterEdit(data.cards.a,null),/in parte/);
  data.cards.a.receipts.push(receipt(next,false,at,["p","q"]));
  assert.throws(()=>claim(data,"a",plan,false,at),/già inviato/);
  checkRosterEdit(data.cards.a,changed);
});

test("stesso presidio, quantità diverse · una sola posa in entrambe le direzioni",()=>{
  const data=state();
  pairGroups(data,a,b);
  assert.ok(validAlternatives(data.alternatives,new Set(["a","b"])));
  assert.equal(availability(data,"a",plan,true,at).rows.length,1);
  assert.equal(availability(data,"b",plan,false,at).rows.length,2);
  assert.throws(()=>pairGroups(data,a,{id:"c",reserve:false}),/Scollega/);
  data.cards.a.receipts=[receipt(claim(data,"a",plan,true,at),true,at,["x"])];
  assert.throws(()=>claim(data,"b",plan,false,at),/altro gruppo/);
  assert.deepEqual(claim(data,"b",plan,true,at).slots,[0]);
  data.cards.a.receipts=[];
  data.cards.b.receipts=[receipt(claim(data,"b",plan,false,at,[0]),false,at,["x"])];
  assert.throws(()=>claim(data,"a",plan,true,at),/altro gruppo/);
  assert.equal(alternative(data,"a",true).id,"b");
  assert.deepEqual(claim(data,"b",plan,false,at).slots,[1]);
  unpair(data,"b",false);
  assert.equal(alternative(data,"a",true),null);
  assert.deepEqual(claim(data,"a",plan,true,at).slots,[0]);
});

test("un cambio di fonte, colonna o composizione richiede di verificare le alternative",()=>{
  const data=state();
  pairGroups(data,a,b);
  data.cards.b.plan.rows[1].count++;
  assert.equal(alternative(data,"a",true).review,true);
  assert.throws(()=>claim(data,"a",plan,true,at),/alternativa/);
  pairGroups(data,a,b);
  assert.equal(alternative(data,"a",true).review,false);
  data.cards.a.plan.digest="nuovo";
  assert.throws(()=>claim(data,"b",plan,false,at),/alternativa/);
  assert.throws(()=>pairGroups(data,b,{id:"b",reserve:true}),/diversa/);
  assert.equal(validAlternatives([...data.alternatives,...data.alternatives],new Set(["a","b"])),false);
  assert.equal(validAlternatives(data.alternatives,new Set(["a","c"])),false);
  assert.equal(validSlots({slots:[0,0],signature:"0".repeat(64)}),false);
  assert.equal(validSlots({slots:[0]}),false);
  assert.equal(validSlots({}),true);
});

test("le vecchie pose sono ancora valide e chiudono il gruppo intero",()=>{
  const data=state();
  data.cards.a.receipts=[{...at,reserve:false,ids:["token"]}];
  assert.equal(availability(data,"a",plan,false,at).pending.length,0);
  assert.throws(()=>claim(data,"a",plan,false,at),/già inviato/);
});
