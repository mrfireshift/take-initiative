import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { GROUND, groundPatch, groundRemains, groundMask, groundSignature, eraseGround } from "../src/catalogueGround.js";
import { extractUndoVisualReconciliation } from "../src/embersUndoVisualCore.js";
import { activeMatchedVisualLifecycles } from "../src/embersVisualRehydrationCore.js";

const point={x:125,y:300};
const make = value => ({id:"witch",metadata:{[ID+"/meta"]:{[GROUND]:value}}});
const shot = { spellId:"xanathar-eruzione-terrestre", lifecycleId:"one", casterId:"witch",
  preview:{ start:point, end:{ x:725,y:900 }, type:"square" } };
const created = groundPatch(make(),shot).fields[GROUND].value;

test("instantaneous terrain can keep several independent deposits and never replays their damage", () => {
  const item = make(created);
  const two = groundPatch(item,{...shot,lifecycleId:"two"}).fields[GROUND];
  assert.deepEqual(two.expected,{ present:true,value:created });
  assert.equal(groundPatch(item, shot), undefined);
  for (const extra of [{zoneId:"root"},{casterId:"other"},{lifecycleId:""},{spellId:"fireball"},
    {preview:{start:{x:Infinity,y:20}}}]) assert.equal(groundPatch(item,{...shot,...extra}),undefined);
  assert.deepEqual(activeMatchedVisualLifecycles([make(two.value)],{isSpellVisual:id=>id===shot.spellId}).map(l=>[l.lifecycleId,l.facts.restoring,l.targetIds]),
    [["one",true,[]],["two",true,[]]]);
  assert.deepEqual(eraseGround(make(two.value),"two").fields[GROUND].value,created);
  assert.deepEqual(groundRemains(item)[0].preview.start,point);
});

test("cleared squares are removed only once and clearing the last removes the whole illustration", () => {
  let item = make(created);
  assert.equal(groundSignature([item],"witch","one"),"");
  assert.equal(groundSignature([item],"ghost","one"),null);
  for(const cell of [-1,16,2.4,null]) assert.equal(eraseGround(item,"one",cell),undefined);
  for(let i=15;i>0;i--){
    item=make(eraseGround(item,"one",i).fields[GROUND].value);
    assert.equal(eraseGround(item,"one",i),undefined);
  }
  assert.deepEqual(groundMask(shot.spellId,[0,3,-2,16,0,2]),{side:4,span:7,holes:[0,2,3]});
  assert.equal(eraseGround(item,"one",0).fields[GROUND].mode,"delete");
  assert.deepEqual(groundRemains(make([null, {}, {...created[0],spellId:"other"}])),[]);
});

test("undoing a deposit removes without an outro and undoing its erasure restores only that image", () => {
  const slot = v=>v?{present:true,value:v}:{present:false};
  const undo = (from,to)=>extractUndoVisualReconciliation({status:"applied",changes:[
    { id:"witch",metadataFields:{[GROUND]:true},beforeMetadata:{[GROUND]:slot(from)},afterMetadata:{[GROUND]:slot(to)} },
  ]});
  assert.deepEqual(undo(created, null).removed.map(r=>r.lifecycleId),["one"]);
  assert.deepEqual(undo(null, created).restored.map(r=>r.lifecycleId),["one"]);
  assert.equal(undo(created,created).rehydrate,false);
  const cleared = eraseGround(make(created),"one",7).fields[GROUND].value;
  assert.equal(undo(cleared,created).rehydrate,true);
});
