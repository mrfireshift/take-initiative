import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,history,sdk,apply,items} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {activateClassFeature,shortRestClassFeatureResources,resetClassFeatureResources}=await import("../src/classFeatureRuntime.js");
const {partyGlanceRows}=await import("../src/partyGlanceCore.js");
const {pcAttackTargetSaveBonus}=await import("../src/pcAttackCore.js");
const {naturalOutcome,pcAttackTargetFacts}=await import("../src/pcAttackTargetFactsCore.js");
const {CONCENTRATION_KEY,concentrationSaveWarningsForItems}=await import("../src/concentrationSaveReminderCore.js");
test.after(cleanup);
const id="mago-canto-della-lama-melodia-della-lama",pool=id+"-usi";
const setup=async(int=4,profile={})=>{
  const characterBuild=[{classId:"mago",subclassId:"mago-canto-della-lama",level:10},{classId:"guerriero",level:5}];
  await reset([token("m",{hp:21,hpMax:21,attitude:"pc",inInitiative:true,
    initiativeCard:{characterBuild,armorClass:16,savingThrows:{con:2},abilityModifiers:{int},...profile},
    [CONCENTRATION_KEY]:{volare:{name:"Volare",instanceId:"spell",spellId:"fly"}}}),token("a",{hp:10,hpMax:10})]);
  sdk.player.getRole=async()=>"GM";
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["m","a"],current:0,round:1}});
};
const start=()=>activateClassFeature({sourceId:"m",featureId:id});
const remaining=()=>meta("m").classFeatureState?.resources?.[pool]?.current??5;
const active=()=>meta("m").classFeatureState?.instances?.some(c=>c.featureId===id)||false;
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const defense=()=>{
  const item=items.find(i=>i.id==="m");
  const ac=partyGlanceRows([item],{profileOf:()=>meta("m").initiativeCard})[0].armorClass;
  const facts=pcAttackTargetFacts({targetItem:item,attackBonus:6,rollsToHit:true});
  const save=pcAttackTargetSaveBonus(item,"con");
  const concentration=concentrationSaveWarningsForItems({items:[item],changes:[{itemId:"m",damage:3}]})[0].notice.saveHint.bonus;
  return [ac,facts.need,naturalOutcome(10,{targetItem:item,attackBonus:6}),save,concentration];
};
test("MG8h · competenza totale, azione bonus, CA e solo concentrazione, Annulla e riposi",async()=>{
  await setup();
  assert.deepEqual(defense(),[16,"Serve 10+","hit",2,2]);
  await start();
  assert.equal(remaining(),4);
  assert.equal(meta("m").pcAttackState.monkTurn.bonus,"bladesong");
  assert.deepEqual(defense(),[20,"Serve 14+","miss",2,6]);
  assert.equal(meta("m").initiativeCard.armorClass,16);
  await undo();
  assert.deepEqual(defense(),[16,"Serve 10+","hit",2,2]);
  assert.equal(remaining(),5);
  await start();
  await shortRestClassFeatureResources("m");
  assert.equal(remaining(),4);
  await resetClassFeatureResources("m",{longRest:true});
  assert.equal(remaining(),5);
});
for (const condition of ["Stordito","Morto"]) test("MG8h · minimo uno, termina se "+condition,async()=>{
  await setup(-1);
  await start();
  assert.deepEqual(defense(),[17,"Serve 11+","miss",2,3]);
  await apply([{type:"condition:add-instances",instancesByTarget:{m:[{id:"stop",type:"manual",active:true,condition}]}}]);
  assert.equal(active(),false);
  assert.equal(remaining(),4);
  await undo();
  assert.equal(active(),true);
});
test("MG8h · senza usi, fuori turno o con scudo noto non si attiva",async()=>{
  for (const [classId,equipment] of [["monaco","monkEquipment"],["barbaro","barbarianEquipment"]]) {
    await setup(3,{[equipment]:"shield",characterBuild:[{classId:"mago",level:5,subclassId:"mago-canto-della-lama"},{classId,level:2}]});
    await assert.rejects(start(),/scudo/i);
    assert.equal(active(),false);
  }
  await setup();
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["m","a"],current:1,round:1}});
  await assert.rejects(start(),/turno/);
  assert.equal(remaining(),5);
  await setup();
  meta("m").classFeatureState={resources:{[pool]:{current:0,maximum:5}}};
  await assert.rejects(start());
  assert.equal(active(),false);
});
test("MG8h · armatura pesante nota impedisce l’attivazione",async()=>{
  await setup(3,{barbarianEquipment:"heavy",characterBuild:[{classId:"mago",level:4,subclassId:"mago-canto-della-lama"},{classId:"barbaro",level:1}]});
  await assert.rejects(start(),/armatura/i);
  assert.equal(active(),false);
});
