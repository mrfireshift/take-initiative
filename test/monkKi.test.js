import test from "node:test";
import assert from "node:assert/strict";
import { reset, cleanup, token, meta, history, sdk } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { monkSummary } from "../src/monkCore.js";
const { activateClassFeature, resetClassFeatureResources, shortRestClassFeatureResources, takeGroupRest } =
  await import("../src/classFeatureRuntime.js");

test.after(cleanup);
const ki = "monaco-punti-ki";
const featureId = "monaco-ki-raffica-di-colpi";
const card = (level) => ({ characterBuild:[{classId:"monaco", level},{classId:"mago",level:4}],
  abilityModifiers:{wis:3}, classFeaturesConfigured:true, enabledClassFeatureIds:["monaco-ki",featureId] });
const monk = id => token(id,{initiativeCard:card(5),attitude:"pc",hp:8,hpMax:10,
  classFeatureState:{version:1,resources:{[ki]:{current:1,maximum:5}},instances:[]}});
const balance = id => meta(id).classFeatureState.resources[ki].current;
const undo = async () => history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("M1 · livello di classe, competenza totale e Saggezza assente",()=>{
  assert.equal(monkSummary({}),null);
  for (const [level,die] of [[1,4],[2,4],[4,4],[5,6],[10,6],[11,8],[16,8],[17,10]]) {
    const data = monkSummary(card(level));
    assert.equal(data.die,"1d"+die);
    assert.equal(data.maximum,level===1 ? 0 : level);
  }
  assert.equal(monkSummary(card(1)).dc,null);
  assert.equal(monkSummary({...card(2),abilityModifiers:{}}).dc,null);
  assert.deepEqual(monkSummary(card(5),{resources:{[ki]:{current:0,maximum:4}}}),
    {level:5,die:"1d6",maximum:5,current:0,dc:15});
});

test("M1 · ultimo ki, seconda spesa respinta, annullamento e rilettura",async()=>{
  await reset([monk("m")]);
  // The manual recharge/spend path outside initiative. In combat see monkTurn.test.js.
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":{order:[]}});
  const spend = () => activateClassFeature({sourceId:"m",featureId});
  await spend();
  assert.equal(balance("m"),0);
  await assert.rejects(spend);
  assert.equal(balance("m"),0);
  await undo();
  assert.equal(monkSummary(card(5),meta("m").classFeatureState).current,1);
});

for (const longRest of [false,true]) test("M1 · meditazione individuale e di gruppo, riposo "+(longRest?"lungo":"breve"),async()=>{
  await reset([monk("m"),monk("n")]);
  const rest = longRest ? resetClassFeatureResources : shortRestClassFeatureResources;
  await rest("m",{meditated:false});
  assert.equal(balance("m"),1);
  await rest("m",{meditated:true});
  assert.equal(balance("m"),5);
  await undo();
  await takeGroupRest({sourceIds:["m","n"],longRest,meditatedIds:["n"],recovered:{m:1}});
  assert.deepEqual([balance("m"),balance("n"),meta("m").hp],[1,5,longRest?10:9]);
  await undo();
  assert.deepEqual([balance("m"),balance("n"),meta("m").hp],[1,1,8]);
});
