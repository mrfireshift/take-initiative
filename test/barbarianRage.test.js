import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,items,meta,history,sdk } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { ID } from "../src/constants.js";
import { effectDamageDefensesForItem } from "../src/damageDefensesCore.js";
const runtime=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const rage="barbaro-ira", frenzy="barbaro-cammino-del-berserker-frenesia", pool=rage+"-usi";
const turn={order:["b","t"],current:0,round:4},stateKey=ID+"/state",off={...turn,current:1};
const setTurn=state=>sdk.scene.setMetadata({[stateKey]:state});
async function scene(level=15,barbarianEquipment="bare") {
  const initiativeCard={characterBuild:[{classId:"barbaro",level,subclassId:"barbaro-cammino-del-berserker"}],
    barbarianEquipment,classFeaturesConfigured:true,enabledClassFeatureIds:[rage,rage+"-persistente",frenzy]};
  await reset([token("b",{initiativeCard,hp:18,hpMax:40,inInitiative:true,attitude:"pc"}),
    token("t",{hp:42,hpMax:42,attitude:"enemy",inInitiative:true})]);
  await setTurn(turn);
}
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const use=(featureId=rage)=>runtime.activateClassFeature({sourceId:"b",featureId});
const current=()=>meta("b").classFeatureState?.resources?.[pool]?.current;
const active=()=>meta("b").classFeatureState?.instances?.find(i=>i.featureId===rage);
const resistant=()=>effectDamageDefensesForItem(items[0],ID+"/meta")?.resistances?.includes("piercing")??false;

test("BA2a · dieci round anche dal 15°, un’azione bonus, una spesa, riposi e Annulla",async()=>{
  for (const [level,uses] of [[1,2],[3,3],[6,4],[12,5],[15,5],[17,6],[20,Infinity]]) {
    await scene(level);
    await use();
    assert.equal(active().expiresRound,13);
    assert.equal(current()??Infinity,uses-1);
    assert.equal(meta("b").pcAttackState?.monkTurn.bonus,"rage");
    assert.equal(resistant(),true);
    await undo();
    assert.equal(active(),undefined);
    assert.equal(resistant(),false);
    assert.equal(meta("b").pcAttackState?.monkTurn,undefined);
    assert.equal(current(),undefined);
  }
  await scene(3);
  await use();
  await runtime.shortRestClassFeatureResources("b");
  assert.equal(current(),2);
  await runtime.resetClassFeatureResources("b");
  assert.equal(current()??3,3);
});

test("BA2a · stop volontario con azione bonus, distinta dalla rimozione del GM",async()=>{
  await scene(15,"heavy");
  await setTurn(off);
  await assert.rejects(use(),/turno/);
  assert.equal(current(),undefined);
  await setTurn(turn);
  await use();
  assert.equal(resistant(),false);
  const id=active().instanceId;
  const stop=()=>runtime.deactivateClassFeature("b",id,{voluntary:true});
  await assert.rejects(stop(),/bonus/);
  await setTurn({...turn,round:5});
  await stop();
  assert.equal(active(),undefined);
  assert.equal(current(),4);
  await assert.rejects(use(),/bonus/);
  await undo();
  assert.equal(active().instanceId,id);
  await runtime.deactivateClassFeature("b",id);
  await use();
  assert.equal(current(),3);
});

test("BA2a · Frenesia fa partire il genitore e paga una sola Ira",async()=>{
  await scene(3);
  await use(frenzy);
  assert.equal(current(),2);
  assert.equal(meta("b").pcAttackState?.monkTurn.bonus,"rage");
  const child=meta("b").classFeatureState.instances.find(i=>i.featureId===frenzy);
  assert.equal(child.parentInstanceId,active().instanceId);
  await runtime.deactivateClassFeature("b",active().instanceId,{automatic:true});
  assert.equal(meta("b").classFeatureState.instances.length,0);
});
