import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,sdk,history} from "../test-support/sharedHpHarness.js";
import {ID} from "../src/constants.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
const PATH="stregone-magia-delle-ombre-camminare-nelle-ombre";
const {placeClassFeatureVisual}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const turn=(round,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["d","a"],round,current}});
async function setup(level=14) {
  const initiativeCard={characterBuild:[{classId:"stregone",level,subclassId:"stregone-magia-delle-ombre"}],abilityModifiers:{cha:3}};
  await reset([token("d",{attitude:"pc",inInitiative:true,initiativeCard}),
    {...token("a",{attitude:"ally",inInitiative:true}),position:{x:100,y:0}}]);
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.player.getSelection=async()=>[];
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  await turn(1);
}
const move=(x,other=false,options={})=>placeClassFeatureVisual({sourceId:"d",featureId:PATH,
  targetIds:other?["a"]:[],position:{x,y:0},...options});
const waitFor=async(index,x)=>{
  for(let n=0;n<100 && items[index].position.x!==x;n++) await new Promise(resolve=>setTimeout(resolve,35));
  assert.equal(items[index].position.x,x);
};
test("ST7e · solo lo Stregone, casella libera visibile entro 36 m e turno invariato",async()=>{
  await setup(13);
  await assert.rejects(move(300));
  await setup();
  await assert.rejects(move(300,false,{expectedTurn:"vecchio"}));
  await assert.rejects(move(2500),/36 m/);
  await assert.rejects(move(100),/occupata/);
  await assert.rejects(move(400,true));
  await turn(1,1);
  await assert.rejects(move(300));
  await turn(2);
  meta("d").conditions={instances:[{id:"blind",condition:"Accecato",active:true}]};
  await assert.rejects(move(300),/vedere/);
  assert.equal(items[0].position.x,0);
  assert.ok(!meta("d").pcAttackState?.monkTurn?.bonus);
});
test("ST7e · all’estremo della portata, Annulla restituisce posizione e azione bonus",async()=>{
  await setup();
  await move(2400);
  await waitFor(0,2400);
  assert.equal(meta("d").pcAttackState.monkTurn.bonus,"shadowWalk");
  await assert.rejects(move(800));
  assert.equal(items[1].position.x,100);
  const channel=ID+"/history-control";
  const off=sdk.broadcast.onMessage(channel,({data})=>{
    if (data.type==="suppress-history-undo" && data.requestId)
      return sdk.broadcast.sendMessage(channel+"-ack",{type:"suppress-history-undo-ack",requestId:data.requestId});
  });
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  off();
  assert.equal(items[0].position.x,0);
  assert.ok(!meta("d").pcAttackState?.monkTurn?.bonus);
});
