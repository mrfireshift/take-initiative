import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,items,meta,history,sdk } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { ID } from "../src/constants.js";
const runtime=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const wild="barbaro-cammino-della-magia-selvaggia";
const awareness=wild+"-consapevolezza-magica";
const turn={order:["b","t"],current:0,round:4};
const setTurn=state=>sdk.scene.setMetadata({[ID+"/state"]:state});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
async function scene(level=3,features=[awareness]) {
  const initiativeCard={characterBuild:[{classId:"barbaro",level,subclassId:wild}],
    classFeaturesConfigured:true,enabledClassFeatureIds:["barbaro-ira",...features]};
  await reset([token("b",{initiativeCard,inInitiative:true,attitude:"pc"}),
    token("t",{[ID+"/spells"]:[{spellId:"bless"}],inInitiative:true})]);
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  sdk.scene.items.getItemBounds=async([id])=>{
    const x=items.find(i=>i.id===id).position.x;
    return {center:{x,y:0},min:{x:x-50,y:-50},max:{x:x+50,y:50},width:100,height:100};
  };
  await setTurn(turn);
}
const use=(featureId=awareness,options={})=>runtime.activateClassFeature({sourceId:"b",featureId,...options});
const uses=id=>meta("b").classFeatureState?.resources?.[id+"-usi"]?.current;
test("BA9b1 · rileva solo le scuole entro 18 m, consuma azione e uso, scade al prossimo fine turno",async()=>{
  await scene();
  await setTurn({...turn,current:1});
  await assert.rejects(use(),/turno/);
  await setTurn(turn);
  await use();
  assert.equal(uses(awareness),1);
  assert.equal(meta("b").pcAttackState.monkTurn.actionFeature,awareness);
  assert.match(JSON.stringify(meta("b").conditions),/turn-end.*next-turn/);
  await assert.rejects(use(),/usata|attiva/);
  items[1].position.x=1200;
  assert.deepEqual(await runtime.magicSchoolsNearby("b"),["t · Ammaliamento"]);
  items[1].position.x=1500;
  assert.deepEqual(await runtime.magicSchoolsNearby("b"),[]);
  await undo();
  assert.equal(uses(awareness),undefined);
  assert.equal(meta("b").pcAttackState?.monkTurn,undefined);
  await assert.rejects(runtime.magicSchoolsNearby("b"),/attiva/);
});
