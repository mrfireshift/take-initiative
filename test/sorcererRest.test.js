import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
const {shortRestClassFeatureResources,takeGroupRest,resetClassFeatureResources}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const points="stregone-punti-stregoneria";
function sorcerer(id,current,level=20,disabled=false) {
  const characterBuild=[{classId:"stregone",level,subclassId:"stregone-magia-selvaggia"}];
  if(level<20)characterBuild.push({classId:"warlock",level:20-level});
  const initiativeCard={characterBuild,...(disabled?{classFeaturesConfigured:true,enabledClassFeatureIds:["stregone-fonte-di-magia"]}:{})};
  return token(id,{attitude:"pc",hp:8,hpMax:20,initiativeCard,
    classFeatureState:{resources:{[points]:{current},"spell-slot-1":{current:0}}}});
}
const value=id=>meta(id).classFeatureState.resources[points].current;
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("ST2a · il riposo breve recupera quattro punti al 20° e conserva gli slot",async()=>{
  await reset([sorcerer("s",13)]);
  await shortRestClassFeatureResources("s");
  assert.equal(value("s"),17);
  assert.equal(meta("s").classFeatureState.resources["spell-slot-1"].current,0);
  await undo();
  assert.equal(value("s"),13);
  await resetClassFeatureResources("s",{longRest:true});
  assert.equal(value("s"),20);
});

test("ST2a · il gruppo include una sola volta chi recupera, entro il massimo, e Annulla ripristina anche i PF",async()=>{
  await reset([sorcerer("s",18),sorcerer("b",7,19),sorcerer("c",14,20,true),sorcerer("d",9)]);
  const result=await takeGroupRest({sourceIds:["s","s","b","c"],recovered:{s:6}});
  assert.deepEqual(["s","b","c","d"].map(value),[20,7,14,9]);
  assert.equal(result.restoredIds.filter(id=>id==="s").length,1);
  assert.equal(meta("s").hp,14);
  await undo();
  assert.equal(meta("s").hp,8);
  assert.equal(value("s"),18);
});

test("ST2a · a riserva piena il riposo non spende né aggiunge punti",async()=>{
  await reset([sorcerer("s",20)]);
  await shortRestClassFeatureResources("s");
  assert.equal(value("s"),20);
});
