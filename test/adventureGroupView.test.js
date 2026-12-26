import test from "node:test";
import assert from "node:assert/strict";
import {groupPoint} from "../src/adventure/groupView.js";

const at={scene:"one",floor:"first",x:335,y:450};
const box={left:22,top:56,width:340,height:780};
const piece=(x,y,n=1)=>({type:"IMAGE",image:{width:80,height:80},grid:{dpi:80},
  position:{x,y},scale:{x:n,y:n}});
const transform=async({x,y})=>({x:x*.2+20,y:y*.2+50});
const tokens=[piece(1500,2000),piece(1650,2000),piece(1800,2150)];

test("il passaggio al tracker richiama il centro delle pedine coperte, solo nella stessa scena e sullo stesso piano",async()=>{
  assert.deepEqual(await groupPoint(tokens,150,transform,at,at,box),{scene:"one",floor:"first",x:1650,y:2075});
  for (const active of [null,{...at,scene:"two"},{...at,floor:"second"}]) {
    assert.equal(await groupPoint(tokens,150,transform,at,active,box),null);
  }
  assert.equal(await groupPoint([],150,transform,at,at,box),null);
});

test("rispetta una vista già libera, il tracker compatto e le impronte delle taglie maggiori",async()=>{
  for (const frame of [null,{}, {...box,left:670},{...box,top:740,height:130}]) {
    assert.equal(await groupPoint(tokens,150,transform,at,at,frame),null);
  }
  const visible=[piece(1820,2100)];
  assert.equal(await groupPoint(visible,150,transform,at,at,box),null);
  assert.deepEqual(await groupPoint([piece(1820,2100,2)],150,transform,at,at,box),{scene:"one",floor:"first",x:1820,y:2100});
  assert.deepEqual(await groupPoint(visible,150,transform,at,at),{scene:"one",floor:"first",x:1820,y:2100});
  assert.equal(await groupPoint([piece(Infinity,2100)],150,transform,at,at),null);
});
