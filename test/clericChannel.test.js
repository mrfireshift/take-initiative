import test from "node:test";
import assert from "node:assert/strict";
import {cleanup,reset,token,sdk,meta,history,apply} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {getEnabledClassFeatures,getClassFeatureResourcePool} from "../src/classFeatureCatalog.js";
import {resolveClassFeatureResourceMaximum} from "../src/classFeatureCore.js";
import {CLERIC_CHANNEL,CLERIC_HARNESS,clericHarnessPool} from "../src/clericOptions.js";
import {HARNESS,HARNESS_POOL,PALADIN_CHANNEL} from "../src/paladinOptions.js";
const {activateClassFeature,shortRestClassFeatureResources,resetClassFeatureResources}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const turn=(round=1,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["c","a"],current,round}});
const use=(slotLevel=1,slotPact=false,featureId=CLERIC_HARNESS)=>activateClassFeature({sourceId:"c",featureId,slotLevel,slotPact});
async function setup(level=6,other=[],resources={"spell-slot-1":{current:0,maximum:4}}) {
  const initiativeCard={characterBuild:[{classId:"chierico",level},...other],abilityModifiers:{wis:3},
    classFeaturesConfigured:true,enabledClassFeatureIds:["chierico-incantesimi","chierico-incanalare-divinita",CLERIC_HARNESS,HARNESS]};
  await reset([token("c",{attitude:"pc",inInitiative:true,initiativeCard,classFeatureState:{version:1,resources}}),token("a")]);
  await turn();
}
const current=id=>meta("c").classFeatureState.resources[id]?.current;
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("CH2a · Incanalare e l’opzione separata crescono al 2°, 6° e 18° da Chierico",()=>{
  for(let level=2;level<=20;level++){
    const characterBuild=[{classId:"chierico",level}];
    assert.ok(!getEnabledClassFeatures({characterBuild}).some(f=>f.id===CLERIC_HARNESS));
    for (const pool of [clericHarnessPool,getClassFeatureResourcePool(CLERIC_CHANNEL)]) {
      assert.equal(resolveClassFeatureResourceMaximum(pool,characterBuild).maximum,level>=18?3:level>=6?2:1);
    }
  }
});

test("CH2a · l’azione bonus, lo slot e le due spese si annullano insieme. Riposi distinti",async()=>{
  await setup();
  await turn(1,1);
  await assert.rejects(use(),/turno/);
  await turn();
  await assert.rejects(use(2),/slot/);
  await use();
  assert.equal(current(CLERIC_CHANNEL),1);
  assert.equal(current(clericHarnessPool.id),1);
  assert.equal(current("spell-slot-1"),1);
  assert.equal(meta("c").pcAttackState.monkTurn.bonus,"harness");
  await assert.rejects(use(),/bonus/);
  await undo();
  assert.ok(!meta("c").pcAttackState);
  assert.ok(current(CLERIC_CHANNEL)==null);
  assert.equal(current("spell-slot-1"),0);
  await use();
  await shortRestClassFeatureResources("c");
  assert.equal(current(CLERIC_CHANNEL),2);
  assert.equal(current(clericHarnessPool.id),1);
  await turn(2);
  await use();
  assert.equal(current(clericHarnessPool.id),0);
  await turn(3);
  await assert.rejects(use());
  assert.equal(current(CLERIC_CHANNEL),1);
  await resetClassFeatureResources("c",{longRest:true});
  assert.equal(current(clericHarnessPool.id),2);
  assert.equal(current(CLERIC_CHANNEL),2);
});

test("CH2a · un’unica riserva di Incanalare fra Chierico e Paladino, limite di recupero per classe",async()=>{
  await setup(6,[{classId:"paladino",level:3}]);
  await use();
  assert.equal(current(PALADIN_CHANNEL),1);
  assert.equal(current(CLERIC_CHANNEL),1);
  assert.equal(current(clericHarnessPool.id),1);
  await turn(2);
  await use(1,false,HARNESS);
  assert.equal(current(HARNESS_POOL),0);
  assert.equal(current(clericHarnessPool.id),1);
  assert.equal(current(CLERIC_CHANNEL),0);
  assert.equal(current(PALADIN_CHANNEL),0);
  await turn(3);
  await assert.rejects(use());
  await shortRestClassFeatureResources("c");
  assert.equal(current(PALADIN_CHANNEL),2);
  assert.equal(current(CLERIC_CHANNEL),2);
  assert.equal(current(HARNESS_POOL),0);
});

test("CH2a · metà competenza totale per eccesso. Slot del Patto distinto e incapacità",async()=>{
  await setup(2,[{classId:"warlock",level:3}],{"spell-slot-pact":{current:0,maximum:2}});
  await assert.rejects(use(2),/slot/);
  await use(2,true);
  assert.equal(current("spell-slot-pact"),1);
  await setup(2,[{classId:"warlock",level:5}],{"spell-slot-pact":{current:0,maximum:2}});
  await assert.rejects(use(3,true),/slot/);
  await setup(2);
  await apply([{type:"condition:add",targetIds:["c"],conditionName:"Incapacitato"}]);
  await assert.rejects(use(),/incapacitato/);
  assert.equal(current("spell-slot-1"),0);
});
