import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,meta,history,sdk } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { ID } from "../src/constants.js";
import { getEnabledClassFeatures } from "../src/classFeatureCatalog.js";
const runtime=await import("../src/classFeatureRuntime.js");
const deft="ranger-deft-explorer",tireless=deft+"-instancabile",pool=tireless+"-usi";
const activate=value=>runtime.activateClassFeature({sourceId:"r",featureId:tireless,value});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
async function start(level=10,options={}) {
  const card={characterBuild:[{classId:"ranger",level},{classId:"guerriero",level:3}],abilityModifiers:{wis:3},
    classFeaturesConfigured:true,enabledClassFeatureIds:[deft],exhaustion:2,...options};
  await reset([token("r",{attitude:"pc",inInitiative:true,tempHp:2,initiativeCard:card,
    conditions:{instances:[{id:"old",condition:"Indebolimento",level:2,active:true,expiry:{mode:"manual"}},
      {id:"spell",condition:"Indebolimento",exhaustionContribution:true,level:1,active:true,expiry:{mode:"manual"}}]}})]);
  await sdk.scene.setMetadata({[ID+"/state"]:{round:2,order:["r","u"],current:0}});
  return card;
}
test.after(cleanup);
test("R9b · Instancabile dipende dall’opzione, conta i livelli da Ranger per l’accesso e il totale per gli usi",async()=>{
  for (const card of [await start(9),await start(10,{enabledClassFeatureIds:[tireless]})])
    assert.ok(!getEnabledClassFeatures(card).some(f=>f.id===tireless));
  await assert.rejects(activate(4));
  assert.ok(getEnabledClassFeatures(await start()).some(f=>f.id===tireless));
  for (const value of [0,9,null,1.1]) await assert.rejects(activate(value),/1d8/);
  await activate(4);
  assert.equal(meta("r").tempHp,7);
  assert.equal(meta("r").pcAttackState.monkTurn.actionFeature,tireless);
  assert.equal(meta("r").classFeatureState.resources[pool].current,4);
  await assert.rejects(activate(5),/azione già usata/i);
  await undo();
  assert.equal(meta("r").tempHp,2);
  assert.ok(!meta("r").pcAttackState?.monkTurn?.actionFeature);
  assert.ok(!meta("r").classFeatureState?.resources?.[pool]);
});
test("R9b · minimo uno, nessun cumulo e nessuna spesa senza Saggezza",async()=>{
  await start(10,{abilityModifiers:{}});
  await assert.rejects(activate(4),/modificatore|Saggezza/i);
  await start(10,{abilityModifiers:{wis:-3}});
  await activate(1);
  assert.equal(meta("r").tempHp,2);
  await undo();
  delete meta("r").tempHp;
  await activate(1);
  assert.equal(meta("r").tempHp,1);
});
test("R9b · riposo breve personale e di gruppo, un livello base in meno, nessun effetto sulla magia né sugli usi",async()=>{
  for (const group of [false,true]) {
    await start();
    await activate(6);
    const rest=()=>group?runtime.takeGroupRest({sourceIds:["r"]}):runtime.shortRestClassFeatureResources("r");
    await rest();
    const level=()=>meta("r").conditions.instances.find(p=>p.id==="old")?.level;
    assert.equal(level(),1);
    assert.equal(meta("r").initiativeCard.exhaustion,1);
    assert.equal(meta("r").classFeatureState.resources[pool].current,4);
    await undo();
    assert.equal(level(),2);
    assert.equal(meta("r").initiativeCard.exhaustion,2);
    await rest();await rest();await rest();
    assert.equal(level(),undefined);
    assert.equal(meta("r").initiativeCard.exhaustion,0);
    assert.equal(meta("r").conditions.instances.find(p=>p.id==="spell").level,1);
    await runtime.resetClassFeatureResources("r");
    assert.equal(meta("r").classFeatureState.resources[pool]?.current ?? 5,5);
  }
  await start(9);
  await runtime.shortRestClassFeatureResources("r");
  assert.equal(meta("r").initiativeCard.exhaustion,2);
});
