import { mock,test } from "node:test";
import assert from "node:assert/strict";
mock.module("@owlbear-rodeo/sdk",{exports:{default:{onReady(){}},buildLabel(){},buildPath(){},buildShape(){},buildImage(){},buildText(){},Command:class{}}});
const {summonBook}=await import("../src/summonBestiary.js");
const wolf={name:"Wolf",source:"MM",type:"beast",size:["M"],cr:"1/4",hp:{average:11,formula:"2d8 + 2"},ac:[13],hasToken:true};
test("E4.0 · solo MM 2014, niente sciami, schede distinte e PF indipendenti",async()=>{
  const book=summonBook([wolf,{...wolf,source:"XMM"},{...wolf,name:"Pack",type:{type:"beast",swarmSize:"T"}}]);
  assert.equal(book.index.size,1);
  const ref="Wolf|MM";
  assert.equal(book.index.get(ref).cr,.25);
  const batch=await book.prepare(Array.from({length:32},(_,i)=>({id:String(i),ref})));
  assert.equal(new Set(batch.map(m=>m.actor.actorProfileId)).size,32);
  batch[0].actor.hp=0;
  assert.equal(batch[1].actor.hp,11);
  assert.equal(batch[1].actor.initiativeCard.armorClass,13);
  assert.equal(batch[1].cells,1);
  await assert.rejects(book.prepare([{id:"1",ref},{id:"2",ref:"Wolf|XMM"}]));
  await assert.rejects(book.prepare([{id:"1",ref},{id:"1",ref}]));
});
