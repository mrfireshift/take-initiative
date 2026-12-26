import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,items,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {LEGEND,MORTAL_BULWARK} from "../src/paladinGlory.js";
const {activateClassFeature,deactivateClassFeature,legendReroll,shortRestClassFeatureResources,resetClassFeatureResources}=await import("../src/classFeatureRuntime.js");
const {legendHit}=await import("../src/paladinCapstone.js");
const {pcAttackFeatureForm,pcAttackFeatureRequest,pcAttackFeatureState}=await import("../src/pcAttackFeatureFormCore.js");
const {getClassFeatureDefinition}=await import("../src/classFeatureCatalog.js");
const {spellSlotStatus}=await import("../src/spellSlotCore.js");
const turn={order:["p","a"],current:0,round:1};
const state=()=>meta("p").classFeatureState;
const current=pool=>state()?.resources?.[pool]?.current;
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
async function setup(id=LEGEND,resources={}) {
  const profile={characterBuild:[{classId:"paladino",level:20,subclassId:getClassFeatureDefinition(id).subclassId}],abilityModifiers:{cha:4}};
  await reset([token("p",{attitude:"pc",inInitiative:true,initiativeCard:profile,classFeatureState:{version:1,resources}}),token("a")]);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
  return profile;
}
test.after(cleanup);
for (const id of [LEGEND,MORTAL_BULWARK]) {
  const pool=id+"-usi";
  const activate=slotLevel=>activateClassFeature({sourceId:"p",featureId:id,slotLevel});
  test("P9c · "+id+" · uso giornaliero e slot di 5° separati, riposi e Annulla",async()=>{
    const profile=await setup(id);
    await assert.rejects(activate(5),/giornaliero/);
    await activate();
    assert.equal(current(pool),0);
    assert.ok(!current("spell-slot-5"));
    assert.equal(state().instances[0].expiresRound,10);
    assert.equal(meta("p").pcAttackState.monkTurn.bonus,id===LEGEND?"legend":"mortalBulwark");
    await assert.rejects(activate(5),/attiva/);
    await deactivateClassFeature("p",state().instances[0].instanceId);
    await assert.rejects(activate(5),/bonus/);
    await sdk.scene.setMetadata({[ID+"/state"]:{...turn,round:2}});
    await assert.rejects(activate(),/slot/);
    await assert.rejects(activate(4),/slot/);
    const feature=getClassFeatureDefinition(id);
    const form=pcAttackFeatureForm(feature,pcAttackFeatureState(profile,state(),[feature],2),
      {characterBuild:profile.characterBuild,spellSlots:spellSlotStatus(profile.characterBuild,state().resources)});
    assert.match(form.label,/slot 5°/);
    const {params}=pcAttackFeatureRequest(feature,form,{}, {sourceId:"p"});
    await activateClassFeature(params);
    assert.equal(current(pool),0);
    assert.equal(current("spell-slot-5"),1);
    await undo();
    assert.equal(state().instances.length,0);
    assert.equal(current(pool),0);
    assert.ok(current("spell-slot-5")==null || current("spell-slot-5")===2);
    await activate(5);
    await shortRestClassFeatureResources("p");
    assert.equal(current(pool),0);
    assert.equal(current("spell-slot-5"),1);
    await resetClassFeatureResources("p",{longRest:true});
    assert.equal(current(pool),1);
    assert.equal(current("spell-slot-5"),2);
    await setup(id,{[pool]:{current:0,maximum:1},"spell-slot-5":{current:0,maximum:2}});
    await assert.rejects(activate(5),/slot/);
    assert.ok(!meta("p").pcAttackState);
  });
}

test("P9c · ripetizione del TS solo con Leggenda attiva, correzione solo con arma nel proprio turno",async()=>{
  await setup();
  const action={kind:"attack",id:"sword",range:"melee"};
  const eligible=(t=turn,a=action)=>legendHit(items[0],t,a);
  assert.ok(!eligible());
  await assert.rejects(legendReroll("p"),/Leggenda/);
  await activateClassFeature({sourceId:"p",featureId:LEGEND});
  assert.ok(eligible());
  assert.ok(!eligible({...turn,current:1}));
  assert.ok(!eligible({...turn,round:11}));
  for(const key of ["spell","cantrip","spellAttack","save","mode"]) assert.ok(!eligible(turn,{...action,[key]:true}));
  await sdk.scene.setMetadata({[ID+"/state"]:{...turn,current:1}});
  await legendReroll("p");
  await assert.rejects(legendReroll("p"),/reazione/);
  await undo();
  assert.ok(!meta("p").conditions.instances.some(i=>i.condition==="Reazione usata"));
  assert.equal(current(LEGEND+"-usi"),0);
});
