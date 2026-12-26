import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {CREATION,CREATE_ITEM,CRESCENDO} from "../src/bardOptions.js";
import {spellSlotStatus} from "../src/spellSlotCore.js";
import {getClassFeatureDefinition} from "../src/classFeatureCatalog.js";
const {activateClassFeature,shortRestClassFeatureResources,resetClassFeatureResources}=await import("../src/classFeatureRuntime.js");
const {pcAttackFeatureForm}=await import("../src/pcAttackFeatureFormCore.js");
test.after(cleanup);
const turn=(round=1,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["b","a"],round,current}});
const setup=async(level=3,other=[])=>{
  const initiativeCard={characterBuild:[{classId:"bardo",subclassId:CREATION,level},...other],abilityModifiers:{cha:3}};
  await reset([token("b",{initiativeCard,attitude:"pc",inInitiative:true}),token("a",{inInitiative:true})]);
  await turn();
};
const make=params=>activateClassFeature({sourceId:"b",featureId:CREATE_ITEM,...params});
const state=()=>meta("b").classFeatureState;
const pool=CREATE_ITEM+"-usi";
const slots=()=>spellSlotStatus(meta("b").initiativeCard.characterBuild,state()?.resources);
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("BD8c · azione nel turno giusto, uso gratuito, sostituzione con slot e Annulla",async()=>{
  await setup();
  await turn(1,1);
  await assert.rejects(make(),/turno/);
  await turn();
  await assert.rejects(make({slotLevel:2}),/gratuito/);
  const {instance}=await make();
  assert.equal(instance.expiresRound,1200);
  assert.equal(state().resources[pool].current,0);
  assert.equal(meta("b").pcAttackState.monkTurn.actionFeature,CREATE_ITEM);
  await assert.rejects(make({slotLevel:2}),/Azione/);
  await turn(2);
  for(const params of [{},{slotLevel:1},{slotLevel:2,slotPact:true},{slotLevel:3}])
    await assert.rejects(make(params),/slot/);
  const second=await make({slotLevel:2});
  assert.deepEqual(state().instances.map(i=>i.instanceId),[second.instance.instanceId]);
  assert.equal(slots().find(s=>s.level===2).current,1);
  await undo();
  assert.deepEqual(state().instances.map(i=>i.instanceId),[instance.instanceId]);
  assert.equal(slots().find(s=>s.level===2).current,2);
  await shortRestClassFeatureResources("b");
  assert.equal(state().resources[pool].current,0);
  await resetClassFeatureResources("b");
  assert.ok(state().resources[pool]?.current!==0);
});

test("BD8c · Crescendo conserva scadenze separate, durata sulla competenza totale e slot del Patto distinto",async()=>{
  await setup(14,[{classId:"warlock",level:3}]);
  await make();
  await turn(4);
  await make({slotLevel:2,slotPact:true});
  assert.deepEqual(state().instances.map(i=>i.expiresRound),[3600,3603]);
  assert.equal(slots().find(s=>s.pact).current,1);
  assert.equal(slots().find(s=>!s.pact && s.level===2).current,3);
  assert.equal(getClassFeatureDefinition(CRESCENDO).activation.primary,"passiva");
});

test("BD8c · in console si sceglie lo slot solo dopo l’uso gratuito",async()=>{
  await setup(3,[{classId:"warlock",level:3}]);
  const form=(current,spellSlots=slots())=>pcAttackFeatureForm(getClassFeatureDefinition(CREATE_ITEM),
    {resources:{[CREATE_ITEM]:[{current}]}},{spellSlots,card:meta("b").initiativeCard});
  assert.equal(form(1).fields.length,0);
  assert.match(form(0,[]).disabledReason,/slot/);
  const paid=form(0);
  assert.equal(paid.fields[0].options.length,3);
  const pact=paid.fields[0].options.find(o=>o.label.includes("Patto"));
  assert.deepEqual(paid.request({creationSlot:pact.value},"b").params,
    {sourceId:"b",featureId:CREATE_ITEM,slotLevel:2,slotPact:true});
});
