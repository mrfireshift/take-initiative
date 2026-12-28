import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { pushPatches, pushQueue, pushChoices, pushTransition, PUSH_FIELD } from "../src/spellPushCore.js";

const key = ID + "/meta";
const actor = (id,x,y=0) => ({ id, position:{x,y},metadata:{[key]:{hp:12}} });
const mage = actor("mage",0);
const orc = actor("orc",100);
const grid = { dpi:100, multiplier:1.5, unit:"m", type:"SQUARE", measurement:"CHEBYSHEV" };
const wave = { spellId:"thunderwave", caster:mage, failedIds:["mage","orc","orc","b"], items:[mage,orc,actor("b",200),actor("saved",300)], eventId:"a" };
const gust = { ...wave, spellId:"gust-of-wind", trigger:{ triggerId:"gust-of-wind-save-on-turn-start", activationId:"turn",zoneItemId:"line" },
  roots:[{id:"line", metadata:{[ID+"/aoeArea"]:{start:{x:0,y:0},end:{x:0,y:-800}}}}] };
function prepared(source=wave){
  const patches = pushPatches(source);
  return source.items.map(i => {
    const field = patches.find(p=>p.id===i.id)?.fields[PUSH_FIELD];
    return field ? {...i,metadata:{[key]:{hp:12,[PUSH_FIELD]:field.value}}} : i;
  });
}
const allowed = (r,g=grid,free=false) => pushChoices(r,g,free).filter(b=>!b.disabled).map(b=>b.icon);
test("wave: failed creatures only, no duplicate, retains original source and target order",()=>{
  const items = prepared();
  const q = pushQueue(items);
  assert.deepEqual(q.map(r=>r.item.id),["orc","b"]);
  assert.deepEqual(pushPatches({...wave,items}),[]);
  assert.deepEqual(allowed(q[0]),["ne","e","se"]);
  assert.equal(allowed(q[0],grid,true).length,8);
  assert.equal(pushChoices(q[0],grid).find(b=>b.suggested).icon,"e");
  assert.deepEqual(pushPatches({...wave,failedIds:[]}),[]);
});
test("gust: no cast prompt, only the turn-start save, constrained to the line",()=>{
  assert.deepEqual(pushPatches({...gust,trigger:null}),[]);
  assert.deepEqual(pushPatches({...gust,trigger:{triggerId:"other"}}),[]);
  let row=pushQueue(prepared(gust))[0];
  for (const remaining of [4.5,3,1.5]){
    assert.equal(row.push.remaining,remaining);
    assert.deepEqual(allowed(row),["n"]);
    const next=pushTransition(row,"n",grid);
    row=pushQueue([next])[0];
  }
  assert.equal(row,undefined);
});
test("diagonal costs accumulate in feet, preserving the token's offset. No excess distance",()=>{
  const g={...grid,unit:"ft",multiplier:5,measurement:"ALTERNATING"};
  const row=pushQueue(prepared())[0];
  const next=pushTransition(row,"ne",g);
  assert.deepEqual(next.position,{x:200,y:-100});
  const step=pushQueue([next])[0];
  assert.ok(!allowed(step,g).includes("ne"));
  assert.throws(()=>pushTransition(step,"ne",g));
  assert.deepEqual(pushQueue([pushTransition(step,"stop",g)]),[]);
  assert.equal(next.metadata[key].hp,12);
  assert.deepEqual(allowed(row,{...g,type:"HEX_VERTICAL"}),[]);
  assert.deepEqual(allowed(row,{...g,measurement:"MANHATTAN"}),["ne","e","se"]);
  assert.equal(pushChoices(row,{...g,measurement:"MANHATTAN"}).find(b=>b.icon==="ne").cost,3);
});
test("manual move suspends the pending step. A token copied to a different id inherits no request",()=>{
  const row=pushQueue(prepared())[0];
  assert.deepEqual(pushQueue([{...row.item,id:"copy"}]),[]);
  const moved=pushQueue([{...row.item,position:{x:300,y:0}}])[0];
  assert.deepEqual(allowed(moved),[]);
  assert.throws(()=>pushTransition(moved,"e",grid));
  assert.deepEqual(pushQueue([pushTransition(moved,"stop",grid)]),[]);
});
