import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,history,sdk} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {useReactionFeature}=await import("../src/reactionFeatureRuntime.js");
const {reactionPromptCandidates}=await import("../src/reactionPromptView.js");
test.after(cleanup);
const featureId="stregone-stregoneria-della-tempesta-furia-della-tempesta";
const state={order:["e","s"],round:1,current:0};
const setup=async(level=14)=>{
  const characterBuild=[{classId:"stregone",subclassId:"stregone-stregoneria-della-tempesta",level},{classId:"mago",level:3}];
  await reset([token("s",{attitude:"pc",hp:16,hpMax:20,inInitiative:true,initiativeCard:{characterBuild,abilityModifiers:{cha:3}}}),
    {...token("e",{attitude:"enemy",inInitiative:true,hp:30,hpMax:30}),position:{x:150,y:0}}]);
  await sdk.scene.setMetadata({[ID+"/state"]:state});
  sdk.player.getRole=async()=>"GM";
  sdk.scene.grid={getDpi:async()=>150,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
};
const offers=(range="melee")=>reactionPromptCandidates({items,state,distance:()=>1.5,
  event:{trigger:"hit",attackerId:"e",targetIds:["s"],attackRoll:true,range}},"after").filter(c=>c.featureId===featureId);
const strike=stormSave=>useReactionFeature({sourceId:"s",featureId,visualTargetIds:["e"],stormSave});
test("ST8c · solo colpi in mischia, CD sul Carisma e competenza totale, danni sul solo livello di Stregone",async()=>{
  await setup(13);
  assert.equal(offers().length,0);
  await setup();
  assert.equal(offers("ranged").length,0);
  assert.match(offers()[0].short,/CD 17/);
  const result=await strike("passed");
  assert.ok(result.ok,result.message);
  assert.equal(meta("e").hp,16);
  assert.equal(items[1].position.x,150);
  assert.equal(offers().length,0);
  assert.ok(!(await strike("3")).ok);
  assert.equal(meta("e").hp,16);
});
test("ST8c · resistenza, spinta scelta in linea retta e Annulla di spinta, danni e reazione",async()=>{
  await setup();
  meta("e").initiativeCard={damageDefenses:{resistances:["lightning"]}};
  const result=await strike("6");
  assert.ok(result.ok,result.message);
  assert.equal(meta("e").hp,23);
  assert.equal(items[1].position.x,150);
  const {pushChoices,pushQueue}=await import("../src/spellPushCore.js");
  const {commitPush}=await import("../src/spellPush.js");
  const grid={dpi:150,type:"SQUARE",multiplier:5,unit:"ft",measurement:"CHEBYSHEV"};
  const first=(await history.getHistoryEntries()).at(-1).id;
  for (const remaining of [6,4.5,3,1.5]) {
    const [row]=pushQueue(items);
    assert.equal(row.push.remaining,remaining);
    assert.deepEqual(pushChoices(row,grid).filter(c=>!c.disabled).map(c=>c.icon),["e"]);
    await commitPush(row,"e",grid,false,currentSceneEpoch());
  }
  assert.equal(items[1].position.x,750);
  assert.deepEqual(pushQueue(items),[]);
  const channel=ID+"/history-control";
  const off=sdk.broadcast.onMessage(channel,({data})=>{
    if (data.type==="suppress-history-undo" && data.requestId)
      return sdk.broadcast.sendMessage(channel+"-ack",{type:"suppress-history-undo-ack",requestId:data.requestId});
  });
  await history.undoHistoryThrough(first,{sceneEpoch:currentSceneEpoch()});
  off();
  assert.deepEqual(pushQueue(items),[]);
  assert.equal(items[1].position.x,150);
  assert.equal(meta("e").hp,30);
  assert.equal(offers().length,1);
});
test("ST8c · nessuna spesa su scelta errata, TS fallito anche senza spinta",async()=>{
  await setup();
  for (const invalid of ["","7.5","other"]) assert.ok(!(await strike(invalid)).ok);
  assert.equal(offers().length,1);
  assert.ok((await strike("0")).ok);
  assert.equal(items[1].position.x,150);
  assert.equal(meta("e").hp,16);
});
