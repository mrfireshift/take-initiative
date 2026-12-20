import test from "node:test";
import assert from "node:assert/strict";
import { repellingMove, REPELLING, SHADOWS, GAZE, renewalState, shadowEnds } from "../src/warlockCombat.js";
import { planShadowMovementNotices } from "../src/compulsionMovementReminderCore.js";

test("W8: spinta facoltativa per raggio, solo sul bersaglio colpito", () => {
  const w={id:"w",position:{x:10,y:15}}, t={id:"t",position:{x:100,y:135}};
  const move=(meters,applied=true)=>repellingMove({source:w,target:t,meters,dpi:150,scale:{parsed:{unit:"ft",multiplier:5}},
    activations:[{featureId:REPELLING,effect:{applied}}]});
  assert.equal(move(0),null);
  assert.equal(move(3,false),null);
  assert.deepEqual(move(3).position,{x:280,y:375});
  assert.equal(move(3).targetId,"t");
  assert.deepEqual(move(1.5).position,{x:190,y:255});
  assert.throws(()=>move(4),/3 m/);
  t.position=w.position;
  assert.throws(()=>move(3),/direzione/);
});

test("W8: rinnovo dello Sguardo senza perdita delle altre capacità", () => {
  const state={instances:[{featureId:GAZE,instanceId:"old",sourceId:"w",targetIds:["w"],startedRound:1},
    {featureId:SHADOWS,instanceId:"other",sourceId:"w",targetIds:["w"],startedRound:1}]};
  const next=renewalState(state,GAZE,"old");
  assert.deepEqual(next.instances.map(i=>i.instanceId),["other"]);
  assert.throws(()=>renewalState(state,GAZE,"other"));
  assert.throws(()=>renewalState(state,SHADOWS,"other"));
  assert.equal(state.instances.length,2);
});

test("W8: movimento richiede conferma, azione rimuove solo le proprie Ombre", () => {
  const pill={id:"s",effectId:SHADOWS,sourceId:"w",active:true,condition:"Invisibile",parentEffectId:"p",type:"class-feature"};
  const item={id:"w",name:"Nox",metadata:{"com.thebigpicture.initiative/meta":{conditions:{version:2,instances:[pill,{...pill,id:"i",effectId:"invisibility"}]}}}};
  const changedRecords=[{after:{id:"w"},flags:{movement:true}}];
  assert.equal(planShadowMovementNotices({items:[item],changedRecords}).length,1);
  assert.deepEqual(shadowEnds(item)[0].removals,[{itemId:"w",instanceId:"s"}]);
  pill.active=false;
  assert.equal(planShadowMovementNotices({items:[item],changedRecords}).length,0);
  assert.deepEqual(shadowEnds(item),[]);
});
