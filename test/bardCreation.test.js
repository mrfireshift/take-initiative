import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {ANIMATE_ITEM,CREATION,CREATE_ITEM,CRESCENDO} from "../src/bardOptions.js";
import {spellSlotStatus} from "../src/spellSlotCore.js";
import {getClassFeatureDefinition} from "../src/classFeatureCatalog.js";
const {activateClassFeature,shortRestClassFeatureResources,resetClassFeatureResources}=await import("../src/classFeatureRuntime.js");
const {pcAttackFeatureForm}=await import("../src/pcAttackFeatureFormCore.js");
test.after(cleanup);
const turn=(round=1,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["b","a"],round,current}});
const setup=async(level=3,other=[])=>{
  const initiativeCard={characterBuild:[{classId:"bardo",subclassId:CREATION,level},...other],abilityModifiers:{cha:3}};
  await reset([token("b",{initiativeCard,attitude:"pc",inInitiative:true}),token("a",{inInitiative:true}),token("second"),token("extra"),
    token("group"),token("part",{sharedHpSourceId:"group"})]);
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  await turn();
};
const make=params=>activateClassFeature({sourceId:"b",featureId:CREATE_ITEM,...params});
const state=()=>meta("b").classFeatureState;
const pool=CREATE_ITEM+"-usi";
const slots=()=>spellSlotStatus(meta("b").initiativeCard.characterBuild,state()?.resources);
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

const animate=(id,params)=>activateClassFeature({sourceId:"b",featureId:ANIMATE_ITEM,targetIds:[id],...params});
const dancing=id=>meta(id).conditions?.instances?.find(i=>i.effectId===ANIMATE_ITEM);

test("BD8d · azione, una sola pedina per un’ora e sostituzione reversibile con slot almeno di 3°",async()=>{
  await setup(6);
  await turn(1,1);
  await assert.rejects(animate("a"),/turno/);
  await turn();
  const first=await animate("a");
  assert.equal(first.instance.expiresRound,600);
  assert.equal(dancing("a").sourceId,"b");
  assert.equal(meta("b").pcAttackState.monkTurn.actionFeature,ANIMATE_ITEM);
  await assert.rejects(animate("second",{slotLevel:3}),/Azione/);
  await turn(2);
  await assert.rejects(animate("second",{slotLevel:2}),/3°/);
  await assert.rejects(animate("second"),/3°/);
  assert.ok(dancing("a"));
  await animate("second",{slotLevel:3});
  assert.equal(state().instances.filter(i=>i.featureId===ANIMATE_ITEM).length,1);
  assert.ok(dancing("second") && !dancing("a"));
  assert.equal(slots().find(s=>s.level===3).current,2);
  await undo();
  assert.ok(dancing("a") && !dancing("second"));
  assert.equal(slots().find(s=>s.level===3).current,3);
  assert.equal(state().resources[ANIMATE_ITEM+"-usi"].current,0);
  await animate("a",{slotLevel:3});
  assert.equal(meta("a").conditions.instances.filter(i=>i.effectId===ANIMATE_ITEM).length,1);
});

test("BD8d · nessuna spesa per personaggi, gruppi di PF o un altro oggetto già animato",async()=>{
  await setup(6);
  meta("second").initiativeCard=meta("b").initiativeCard;
  meta("extra").conditions={version:2,instances:[{id:"old",sourceId:"x",effectId:ANIMATE_ITEM,condition:"Creazione Animata"}]};
  for (const id of ["second","group","part","extra"])
    await assert.rejects(animate(id),/pedina libera/);
  assert.ok(!state()?.resources?.[ANIMATE_ITEM+"-usi"]);
  await animate("a");
});

test("BD8d · console con un solo bersaglio e costo separato dal Compimento",async()=>{
  await setup(6);
  const form=pcAttackFeatureForm(getClassFeatureDefinition(ANIMATE_ITEM),
    {resources:{[ANIMATE_ITEM]:[{current:0}]}},{spellSlots:slots(),card:meta("b").initiativeCard});
  assert.ok(form.selectionTargets);
  assert.equal(form.fields[0].options.length,2);
  const params={creationSlot:form.fields[0].options[1].value};
  assert.ok(form.request(params,"b",["a","second"]).error);
  assert.deepEqual(form.request(params,"b",["a"]).params,
    {sourceId:"b",featureId:ANIMATE_ITEM,targetIds:["a"],slotLevel:3,slotPact:false});
});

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
