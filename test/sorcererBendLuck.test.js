import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,history,sdk} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {takeGroupRest,activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {reactionCandidates}=await import("../src/reactionCandidatesCore.js");
test.after(cleanup);
const featureId="stregone-magia-selvaggia-piegare-la-fortuna";
const state={order:["a","e","d"],round:1,current:0};
const uses=()=>meta("d").classFeatureState?.resources?.["stregone-punti-stregoneria"]?.current ?? 6;
const spend=(extra={})=>activateClassFeature({sourceId:"d",featureId,...extra});
const offers=(attackerId="a",meters=60,extra={})=>reactionCandidates({
  trigger:"targeted",attackerId,targetIds:[attackerId==="e"?"a":"e"],attackRoll:true,...extra},
  {state,items,distance:()=>meters}).candidates.filter(c=>c.featureId===featureId);
async function setup(level=6) {
  const characterBuild=[{classId:"stregone",level,subclassId:"stregone-magia-selvaggia"},{classId:"mago",level:20-level}];
  await reset([token("d",{attitude:"pc",inInitiative:true,initiativeCard:{characterBuild}}),
    token("a",{attitude:"ally",inInitiative:true}),token("e",{attitude:"enemy",inInitiative:true})]);
  await sdk.scene.setMetadata({[ID+"/state"]:state});
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
}
const {pcAttackFeatureForm}=await import("../src/pcAttackFeatureFormCore.js");
const {CLASS_FEATURE_BY_ID}=await import("../src/classFeatureCatalog.js");
const form=(points,used=false)=>pcAttackFeatureForm(CLASS_FEATURE_BY_ID.get(featureId),
  {resources:{[featureId]:[{poolId:"stregone-punti-stregoneria",current:points}]}},{item:items[0],reaction:{used}});
const roll=id=>spend({mode:"attack-roll",targetIds:[id]});
test("ST5c · d4 dopo il tiro di un altro, alleato o avversario visibile, prima dell’esito",async()=>{
  await setup(5);
  assert.equal(offers().length,0);
  await setup();
  for (const id of ["a","e"]) assert.deepEqual(offers(id)[0]?.targetIds,[id]);
  assert.equal(offers("d").length,0);
  assert.equal(offers("e",6,{attackRoll:false}).length,0);
  assert.equal(offers("e",6,{trigger:"hit"}).length,0);
  const group=offers("e",60,{groupAttack:true,targetIds:["a","d"]});
  assert.deepEqual(group.map(c=>c.protectedId).sort(),["a","d"]);
  const {reactionPromptEffectText}=await import("../src/reactionPromptView.js");
  assert.match(reactionPromptEffectText(group[0],items),/1d4.*tiro di e contro [ad]/);
  await assert.rejects(roll("d"),/altra/);
  await assert.rejects(roll("missing"),/altra/);
  await assert.rejects(spend({spendReaction:false}),/reazione/);
  meta("d").conditions={instances:[{id:"b",active:true,condition:"Accecato"}]};
  assert.equal(offers().length,0);
  await assert.rejects(roll("a"),/vedere|visibile/);
  assert.equal(uses(),6);
});
test("ST5c · reazione e due punti in un solo comando, anche sulla prova o sul TS fisico",async()=>{
  await setup();
  assert.equal(form(2).call,"activateClassFeature");
  assert.match(form(1).disabledReason,/punti/i);
  assert.match(form(2,true).disabledReason,/reazione/i);
  await roll("e");
  assert.equal(uses(),4);
  assert.equal(offers().length,0);
  await assert.rejects(spend(),/reazione/i);
  assert.equal(uses(),4);
  const log=await history.getHistoryEntries();
  assert.equal(log.length,1);
  await history.undoHistoryThrough(log[0].id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(uses(),6);
  assert.equal(offers().length,1);
  await spend();
  assert.equal(uses(),4);
  assert.equal(offers().length,0);
  await takeGroupRest({sourceIds:["d"],longRest:true});
  assert.equal(uses(),6);
});
test("ST5c · punti insufficienti e incapacitato non spendono la reazione",async()=>{
  await setup();
  meta("d").classFeatureState={resources:{"stregone-punti-stregoneria":{current:1,maximum:6}}};
  assert.equal(offers().length,0);
  await assert.rejects(spend());
  assert.equal(uses(),1);
  assert.equal((await history.getHistoryEntries()).length,0);
  await setup();
  meta("d").conditions={instances:[{id:"i",active:true,condition:"Incapacitato"}]};
  assert.equal(offers().length,0);
  await assert.rejects(spend());
  assert.equal(uses(),6);
});
