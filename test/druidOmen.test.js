import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,history,sdk} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {takeGroupRest,activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {reactionCandidates}=await import("../src/reactionCandidatesCore.js");
test.after(cleanup);
const featureId="druido-circolo-delle-stelle-profezia-cosmica";
const state={order:["a","e","d"],round:1,current:0};
const uses=()=>meta("d").classFeatureState?.resources?.[featureId+"-usi"]?.current ?? 6;
const spend=(extra={})=>activateClassFeature({sourceId:"d",featureId,...extra});
const offers=(attackerId="a",meters=9,extra={})=>reactionCandidates({
  trigger:"targeted",attackerId,targetIds:[attackerId==="e"?"a":"e"],attackRoll:true,...extra},
  {state,items,distance:()=>meters}).candidates.filter(c=>c.featureId===featureId);
async function setup(level=6) {
  const characterBuild=[{classId:"druido",level,subclassId:"druido-circolo-delle-stelle"},{classId:"mago",level:20-level}];
  await reset([token("d",{attitude:"pc",inInitiative:true,initiativeCard:{characterBuild}}),
    token("a",{attitude:"ally",inInitiative:true}),token("e",{attitude:"enemy",inInitiative:true})]);
  await sdk.scene.setMetadata({[ID+"/state"]:state});
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
}
test("DR8g · prima del tiro per colpire, anche ostile o proprio, dal 6° da druido",async()=>{
  await setup(5);
  assert.equal(offers().length,0);
  await setup();
  for (const id of ["a","e","d"]) assert.deepEqual(offers(id)[0]?.targetIds,[id]);
  const group=offers("e",9,{groupAttack:true,targetIds:["a","d"]});
  assert.deepEqual(group.map(c=>c.protectedId).sort(),["a","d"]);
  const {reactionPromptEffectText}=await import("../src/reactionPromptView.js");
  assert.match(reactionPromptEffectText(group[0],items),/tiro di e contro [ad]/);
  assert.equal(offers("a",9.1).length,0);
  assert.equal(offers("a",3,{trigger:"hit"}).length,0);
  assert.equal(offers("a",3,{attackRoll:false}).length,0);
  meta("d").conditions={instances:[{id:"b",active:true,condition:"Accecato"}]};
  assert.equal(offers().length,0);
  await assert.rejects(spend(),/vedere|visibile/);
  assert.equal(uses(),6);
});
test("DR8g · la conferma verifica nuovamente bersaglio, gittata e reazione. Annulla li ripristina",async()=>{
  await setup();
  const roll=(id="a")=>spend({mode:"attack-roll",targetIds:[id]});
  await assert.rejects(roll("gone"),/visibile|bersaglio/);
  items[1].position.x=900;
  await assert.rejects(roll(),/9 m/);
  items[1].position.x=500;
  await assert.rejects(spend({spendReaction:false}),/reazione/);
  assert.equal(uses(),6);
  await roll();
  assert.equal(uses(),5);
  assert.equal(offers().length,0);
  await assert.rejects(roll(),/reazione/i);
  assert.equal(uses(),5);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(offers().length,1);
  assert.equal(uses(),6);
});
test("DR8g · prova o TS al tavolo, usi da competenza totale e recupero solo lungo",async()=>{
  await setup();
  await spend();
  assert.equal(uses(),5);
  await takeGroupRest({sourceIds:["d"],longRest:false});
  assert.equal(uses(),5);
  await takeGroupRest({sourceIds:["d"],longRest:true});
  assert.equal(uses(),6);
});
