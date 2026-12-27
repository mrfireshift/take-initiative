import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,sdk,history,apply} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {WILD_SHAPE,WILD_USES,ELEMENTAL_SHAPE} from "../src/druidOptions.js";
import {getClassFeatureDefinition} from "../src/classFeatureCatalog.js";
const {activateClassFeature,deactivateClassFeature}=await import("../src/classFeatureRuntime.js");
const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
test.after(cleanup);
const turn=(round=1,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["d","a"],round,current}});
const state=()=>meta("d").pcAttackState?.monkTurn;
const uses=()=>meta("d").classFeatureState?.resources?.[WILD_USES]?.current;
const form={name:"Wolf",ref:"Wolf|MM",source:"5etools",type:"beast",cr:"1/4",size:"medium",
  hitPoints:{average:11,formula:"2d8+2"},armorClass:13,speeds:{walk:12},actions:[]};
async function setup(moon=false){
  const characterBuild=[{classId:"druido",level:10,subclassId:"druido-circolo-della-"+(moon?"luna":"terra")}];
  await reset([token("d",{attitude:"pc",inInitiative:true,initiativeCard:{characterBuild},hp:17,hpMax:31}),token("a")]);
  await turn();
}
const use=(params={})=>activateClassFeature({sourceId:"d",featureId:WILD_SHAPE,transformationForm:form,...params});
const revert=id=>deactivateClassFeature("d",id,{voluntary:true});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
test("DR2d · sonno o morte con PF residui fanno tornare il Druido, anche fuori turno",async()=>{
  for(const name of ["Privo di sensi","Morto"]){
    await setup();
    const {instance}=await use();
    await turn(1,1);
    await apply([{type:"condition:add",targetIds:["d"],conditionName:name}]);
    assert.deepEqual([meta("d").hp,meta("d").hpMax],[17,31],name);
    assert.ok(meta("d").conditions.instances.some(c=>c.condition===name));
    assert.ok(!meta("d").conditions.instances.some(c=>c.effectId===WILD_SHAPE));
    assert.ok(!meta("d").classFeatureState.instances.some(c=>c.instanceId===instance.instanceId));
    assert.ok(!state().bonus);
    assert.equal(uses(),1);
    await undo();
    assert.equal(meta("d").hp,11);
    assert.ok(meta("d").classFeatureState.instances.some(c=>c.instanceId===instance.instanceId));
    assert.ok(!meta("d").conditions.instances.some(c=>c.condition===name));
  }
});
test("DR2d · stordimento senza perdita di sensi mantiene la forma",async()=>{
  await setup();
  await use();
  await apply([{type:"condition:add",targetIds:["d"],conditionName:"Stordito"}]);
  assert.equal(meta("d").hp,11);
  assert.ok(meta("d").conditions.instances.some(c=>c.effectId===WILD_SHAPE));
});
test("DR2c · azione per la forma, bonus per il ritorno volontario e Annulla separati",async()=>{
  await setup();
  await turn(1,1);
  await assert.rejects(use(),/turno/);
  assert.equal(uses(),undefined);
  await turn();
  const {instance}=await use();
  assert.equal(state().actionFeature,WILD_SHAPE);
  assert.equal(meta("d").hp,11);
  assert.equal(uses(),1);
  const feature=getClassFeatureDefinition(WILD_SHAPE);
  const menu=pcAttackFeatureForm(feature,{active:{[WILD_SHAPE]:[instance]}},{card:meta("d").initiativeCard});
  assert.match(menu.label,/bonus/);
  const request=pcAttackFeatureRequest(feature,menu,{},{sourceId:"d"});
  assert.deepEqual(request.args,["d",instance.instanceId,{voluntary:true}]);
  await deactivateClassFeature(...request.args);
  assert.equal(state().bonus,"endShape");
  assert.deepEqual([meta("d").hp,meta("d").hpMax],[17,31]);
  await undo();
  assert.equal(meta("d").hp,11);
  assert.ok(!state().bonus);
  assert.equal(state().actionFeature,WILD_SHAPE);
  await undo();
  assert.ok(!state()?.actionFeature);
  assert.equal(uses()??2,2);
  assert.deepEqual([meta("d").hp,meta("d").hpMax],[17,31]);
});
test("DR2c · Luna entra con il bonus, il ritorno volontario attende il prossimo turno",async()=>{
  await setup(true);
  const {instance}=await use();
  assert.equal(state().bonus,"wildShape");
  assert.ok(!state().actionFeature);
  await assert.rejects(revert(instance.instanceId),/bonus/);
  await turn(1,1);
  await assert.rejects(revert(instance.instanceId),/turno/);
  assert.equal(meta("d").hp,11);
  await turn(2);
  await revert(instance.instanceId);
  assert.equal(state().bonus,"endShape");
  assert.equal(meta("d").hp,17);
});
test("DR2c · fuori turno la scadenza automatica ripristina i PF senza usare il bonus",async()=>{
  await setup();
  const {instance}=await use();
  await turn(1,1);
  await deactivateClassFeature("d",instance.instanceId,{automatic:true});
  assert.equal(meta("d").hp,17);
  assert.ok(!state()?.bonus);
});
test("DR2c · forma elementale, due usi e un’azione senza perdere il bonus",async()=>{
  await setup(true);
  await use({featureId:ELEMENTAL_SHAPE,transformationForm:{...form,name:"Fire Elemental",ref:"Fire Elemental|MM",type:"elemental",cr:"5"}});
  assert.equal(uses(),0);
  assert.equal(state().actionFeature,ELEMENTAL_SHAPE);
  assert.ok(!state().bonus);
});
