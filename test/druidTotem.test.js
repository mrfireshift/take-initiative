import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,sdk,history,apply} from "../test-support/sharedHpHarness.js";
import {ID} from "../src/constants.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {getClassFeatureDefinition} from "../src/classFeatureCatalog.js";
const {activateClassFeature,placeClassFeatureVisual,shortRestClassFeatureResources,deactivateClassFeature}=await import("../src/classFeatureRuntime.js");
const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
const PATH="druido-circolo-del-pastore";
const TOTEM=PATH+"-totem-spirituale";
test.after(cleanup);
const card={characterBuild:[{classId:"druido",level:5,subclassId:PATH},{classId:"mago",level:15}]};
const turn=(round,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["d","a"],round,current}});
async function setup() {
  await reset([token("d",{attitude:"pc",inInitiative:true,initiativeCard:card}),
    {...token("a",{attitude:"ally",inInitiative:true}),position:{x:100,y:0}}]);
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.player.getSelection=async()=>["a"];
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  await turn(1);
}
const use=(choiceId="falco",options={})=>activateClassFeature({featureId:TOTEM,sourceId:"d",choiceId,position:{x:200,y:0},...options});
const spirit=()=>meta("d").conditions.instances.find(c=>c.effectId===TOTEM)?.mechanics?.spirit;
const move=(x,options={})=>placeClassFeatureVisual({sourceId:"d",featureId:TOTEM,position:{x,y:0},...options});
test("DR6b · bersagli entro 9 m dal punto, nessuna spesa fuori raggio o senza punto",async()=>{
  await setup();
  await assert.rejects(use("orso",{position:null}),/punto/);
  await assert.rejects(use("orso",{position:{x:1300,y:0}}),/18 m/);
  await assert.rejects(use("orso",{position:{x:800,y:0},targetIds:["a"]}),/9 m/);
  assert.ok(!active());
  assert.equal(uses()??1,1);
  assert.ok(!meta("a").tempHp);
  assert.ok(!meta("d").pcAttackState?.monkTurn?.bonus);
  await use("orso",{position:{x:700,y:0},targetIds:["a"]});
  assert.equal(meta("a").tempHp,10);
  assert.ok(!meta("d").tempHp);
  assert.equal(spirit().point.x,700);
  await undo();
  assert.ok(!active());
  assert.ok(!meta("a").tempHp);
});
test("DR6b · l’aura è circolare e tiene conto di altezza e unità della griglia",async()=>{
  for (const [unit,multiplier] of [["ft",5],["m",1.5]]) {
    await setup();
    sdk.scene.grid.getScale=async()=>({parsed:{multiplier,unit}});
    await assert.rejects(use("orso",{position:{x:600,y:500},targetIds:["a"]}),/9 m/);
    meta("a").elevation=multiplier*5;
    await assert.rejects(use("orso",{position:{x:600,y:0},targetIds:["a"]}),/9 m/);
    meta("a").elevation=multiplier*3;
    await use("orso",{position:{x:600,y:0},targetIds:["a"]});
    assert.equal(meta("a").tempHp,10);
  }
});
test("DR6b · senza selezione il Druido fuori dall’aura non ottiene PF temporanei",async()=>{
  await setup();
  await use("orso",{position:{x:1200,y:0},targetIds:[]});
  assert.ok(!meta("d").tempHp && !meta("a").tempHp);
  assert.equal(spirit().point.x,1200);
});
test("DR6b · lo spostamento parte dallo spirito e non rinnova durata o PF temporanei",async()=>{
  await setup();
  await use("orso");
  const before=structuredClone(active());
  await assert.rejects(move(300),/bonus/);
  await turn(2);
  await assert.rejects(move(1500),/18 m/);
  await assert.rejects(move(300,{expectedSpirit:"old"}),/Totem/);
  await assert.rejects(move(300,{expectedTurn:"old"}),/Turno/);
  meta("a").tempHp=3;
  const beforeMove=structuredClone(meta("d").conditions);
  await move(1400);
  const {extractUndoVisualReconciliation}=await import("../src/embersUndoVisualCore.js");
  const undoPlan=extractUndoVisualReconciliation({status:"applied",changes:[
    {id:"d",before:{conditions:meta("d").conditions},after:{conditions:beforeMove}}
  ]});
  assert.ok(undoPlan.removed.some(e=>e.lifecycleId===spirit().instanceId));
  assert.ok(undoPlan.restored.some(e=>e.lifecycleId===beforeMove.instances.find(c=>c.effectId===TOTEM).mechanics.spirit.instanceId));
  assert.equal(meta("a").tempHp,3);
  assert.equal(meta("d").pcAttackState.monkTurn.bonus,"spiritTotem");
  assert.deepEqual(active(),before);
  assert.equal(spirit().point.x,1400);
  await undo();
  assert.equal(spirit().point.x,200);
  assert.equal(uses(),0);
  await move(1200);
  assert.equal(spirit().point.x,1200);
});
test("DR6b · la console richiede la mappa e salva la selezione prima del clic",async()=>{
  await setup();
  const feature=getClassFeatureDefinition(TOTEM);
  const form=pcAttackFeatureForm(feature,{},{card,item:items[0],sourceId:"d",turnState:{round:1,current:0,order:["d","a"]}});
  const req=pcAttackFeatureRequest(feature,form,{choice:"orso"},{sourceId:"d",targetIds:["d","a"]});
  assert.equal(req.cell.meters,18);
  assert.ok(form.totem && form.includeSource);
  assert.deepEqual(req.params.targetIds,["d","a"]);
  await activateClassFeature({...req.params,position:{x:200,y:0}});
  assert.equal(meta("d").tempHp,10);
  assert.equal(meta("a").tempHp,10);
});
const uses=()=>meta("d").classFeatureState?.resources?.[TOTEM+"-usi"]?.current;
const active=()=>meta("d").classFeatureState?.instances?.find(i=>i.featureId===TOTEM);
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
test("DR6a · solo nel turno del Druido, un'azione bonus e un uso per riposo",async()=>{
  await setup();
  await turn(1,1);
  await assert.rejects(use(),/turno/);
  const form=pcAttackFeatureForm(getClassFeatureDefinition(TOTEM),{},{card,item:items[0],sourceId:"d",turnState:{round:1,current:1,order:["d","a"]}});
  assert.match(form.disabledReason,/turno/);
  await turn(2);
  await assert.rejects(use("orso",{expectedTurn:"vecchio"}),/Turno/);
  await use();
  assert.equal(uses(),0);
  assert.equal(meta("d").pcAttackState?.monkTurn?.bonus,"spiritTotem");
  assert.equal(active().choiceId,"falco");
  await deactivateClassFeature("d",active().instanceId);
  await turn(3);
  await assert.rejects(use("unicorno"));
  await shortRestClassFeatureResources("d");
  await use("unicorno");
  assert.equal(active().choiceId,"unicorno");
  await undo();
  assert.ok(!active());
  assert.equal(uses()??1,1);
});
test("DR6a · incapacità e morte chiudono il Totem ma lasciano i PF temporanei dell’Orso",async()=>{
  for (const name of ["Stordito","Privo di sensi","Morto"]) {
    await setup();
    await use("orso");
    assert.equal(meta("a").tempHp,10);
    await turn(1,1);
    await apply([{type:"condition:add",targetIds:["d"],conditionName:name}]);
    assert.ok(!active(),name);
    assert.ok(!meta("d").conditions.instances.some(c=>c.effectId===TOTEM));
    assert.equal(meta("a").tempHp,10);
    assert.equal(uses(),0);
    await undo();
    assert.equal(active().choiceId,"orso");
    assert.equal(meta("a").tempHp,10);
  }
});
test("DR6a · nessuna spesa se il Druido è incapacitato",async()=>{
  await setup();
  await apply([{type:"condition:add",targetIds:["d"],conditionName:"Stordito"}]);
  await assert.rejects(use("orso"),/incapacitato/);
  assert.equal(uses()??1,1);
  assert.ok(!meta("a").tempHp);
});
