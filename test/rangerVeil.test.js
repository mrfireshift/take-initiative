import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,meta,history,sdk,items,effects } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { ID } from "../src/constants.js";
import { getEnabledClassFeatures } from "../src/classFeatureCatalog.js";
import { canCamouflage } from "../src/rangerCamouflage.js";
import { pcAttackLinkEnds } from "../src/pcAttackCore.js";
const runtime=await import("../src/classFeatureRuntime.js");
const veil="ranger-natures-veil",original="ranger-nascondersi-in-piena-vista";
const activate=()=>runtime.activateClassFeature({sourceId:"r",featureId:veil});
const order=["r","t"], source=()=>items.find(i=>i.id==="r");
const pill=()=>meta("r").conditions?.instances?.find(i=>i.effectId===veil);
const uses=()=>meta("r").classFeatureState?.resources?.[veil+"-usi"]?.current;
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
async function start(level=10,configured=true,current=0) {
  const card={characterBuild:[{classId:"ranger",level},{classId:"ladro",level:3}],
    classFeaturesConfigured:configured,enabledClassFeatureIds:[original,veil]};
  await reset([token("r",{attitude:"pc",inInitiative:true,initiativeCard:card}),token("t",{})]);
  await sdk.scene.setMetadata({[ID+"/state"]:{round:3,current,order}});
  return getEnabledClassFeatures(card).map(f=>f.id);
}
test.after(cleanup);
test("R9e · Velo della Natura sostituisce il mimetismo solo su scelta, dal 10° e nel proprio turno",async()=>{
  assert.ok(!(await start(9)).includes(veil));
  await assert.rejects(activate());
  assert.ok((await start(10,false)).includes(original));
  assert.ok(canCamouflage(source()));
  await assert.rejects(activate());
  const ids=await start(10,true,1);
  assert.ok(ids.includes(veil) && !ids.includes(original));
  assert.ok(!canCamouflage(source()));
  await assert.rejects(activate(),/turno/);
  assert.equal(uses(),undefined);
});
test("R9e · bonus, Annulla, invisibilità anche dopo l’attacco fino al proprio turno e riposo lungo",async()=>{
  await start();
  await activate();
  assert.equal(pill()?.condition,"Invisibile");
  assert.equal(uses(),4);
  assert.ok(meta("r").pcAttackState.monkTurn.bonus);
  await assert.rejects(activate());
  await undo();
  assert.ok(!pill() && !meta("r").pcAttackState?.monkTurn?.bonus);
  assert.equal(uses(),undefined);
  await activate();
  assert.deepEqual(pcAttackLinkEnds({sourceItem:source(),targetItem:items[1],attackRoll:true}),[]);
  for (const [phase,actorId,turnKey] of [["end","r","3:0:r"],["start","t","3:1:t"],["end","t","3:1:t"],["start","r","4:0:r"]]) {
    await effects.advanceTurnBoundaryEffects(order,[{phase,actorId,turnKey}]);
    assert.equal(!!pill(),turnKey!=="4:0:r",turnKey);
  }
  await runtime.shortRestClassFeatureResources("r");
  assert.equal(uses(),4);
  await runtime.takeGroupRest({sourceIds:["r"],longRest:true});
  assert.equal(uses(),5);
  await undo();
  assert.equal(uses(),4);
});
