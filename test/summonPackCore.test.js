import test from "node:test";
import assert from "node:assert/strict";
import {packOptions,fitsPack,packPlacement} from "../src/summonPackCore.js";
import {__groupKey} from "../src/initiativeOrderCore.js";

test("E4.4 · quantità per tipo, slot e rinnovo",()=>{
  for(const slot of [3,4,5,6,7,8,9]){
    assert.equal(packOptions("animate-dead",slot,{renew:true})[0].count,4+2*(slot-3));
    for(const id of ["animate-dead","xanathar-servitore-minuscolo"])
      assert.equal(packOptions(id,slot)[0].count,1+2*(slot-3));
    if(slot>=5)assert.equal(packOptions("xanathar-danza-macabra",slot)[0].count,5+2*(slot-5));
  }
  assert.deepEqual([6,7,8,9].map(n=>packOptions("create-undead",n).map(o=>o.count)),[[3],[4],[5,2,2],[6,3,3,2]]);
});

test("E4.3 · d6 fisico, GS dei demoni e talismano del diavolo",()=>{
  const lesser="xanathar-evoca-demoni-minori";
  assert.deepEqual(packOptions(lesser,4),[]);
  for(const [roll,count] of [[1,2],[2,2],[3,4],[4,4],[5,8],[6,8]]){
    assert.deepEqual([3,5,6,7,8,9].map(n=>packOptions(lesser,n,{roll})[0].count),[1,1,2,2,3,3].map(m=>m*count));
  }
  const devil={type:"fiend",cr:7,tags:["devil"]};
  assert.ok(!fitsPack(devil,packOptions("xanathar-richiamo-infernale",5)[0]));
  assert.ok(fitsPack(devil,packOptions("xanathar-richiamo-infernale",5,{talisman:true})[0]));
  assert.ok(!fitsPack(devil,packOptions("xanathar-evoca-demone-maggiore",9)[0]));
});

test("E4.2 · fasce dei gruppi e limiti del Celestiale 2014",()=>{
  for(const id of ["conjure-woodland-beings","conjure-minor-elementals"]){
    assert.deepEqual([4,5,6,7,8,9].map(n=>packOptions(id,n)[3].count),[8,8,16,16,24,24]);
  }
  for(const slot of [7,8,9]){
    const [option]=packOptions("conjure-celestial",slot);
    assert.equal(fitsPack({type:"celestial",cr:5},option),slot===9);
    assert.ok(fitsPack({type:"celestial",cr:4},option));
    assert.ok(!fitsPack({type:"fey",cr:2},option));
  }
  assert.deepEqual(packOptions("tasha-evoca-celestiale",9),[]);
});

test("E4.1 · fasce, slot intermedi e iniziativa indipendente di due branchi",()=>{
  for(const [i,n] of [8,8,16,16,24,24,32].entries()){
    const options=packOptions("conjure-animals",i+3);
    assert.deepEqual(options.map(o=>o.count),[n/8,n/4,n/2,n]);
    assert.deepEqual(options.map(o=>o.cap),[2,1,.5,.25]);
    assert.ok(fitsPack({type:"beast",cr:.25},options[3]));
    assert.ok(!fitsPack({type:"beast",cr:.5},options[3]));
  }
  assert.equal(packPlacement("conjure-animals:pack").placement.range.value,18);
  const a={name:"(1) Wolf",summonGroup:"A"};
  assert.equal(__groupKey(a),__groupKey({...a,name:"(2) Badger"}));
  assert.notEqual(__groupKey(a),__groupKey({...a,summonGroup:"B"}));
  assert.notEqual(__groupKey(a),__groupKey({name:"(1) Wolf"}));
});
