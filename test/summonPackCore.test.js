import test from "node:test";
import assert from "node:assert/strict";
import {packOptions,fitsPack,packPlacement} from "../src/summonPackCore.js";
import {__groupKey} from "../src/initiativeOrderCore.js";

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
