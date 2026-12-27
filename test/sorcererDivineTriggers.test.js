import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,sdk,history,items} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {activateClassFeature,shortRestClassFeatureResources}=await import("../src/classFeatureRuntime.js");
const {getClassFeatureDefinition}=await import("../src/classFeatureCatalog.js");
const {pcAttackFeatureForm}=await import("../src/pcAttackFeatureFormCore.js");
test.after(cleanup);
const id="stregone-anima-divina-guarigione-potenziata";
const favor="stregone-anima-divina-prescelto-dagli-dei";
const pool="stregone-punti-stregoneria";
const state=(round=1,current=1)=>({order:["s","a"],round,current});
const turn=(...args)=>sdk.scene.setMetadata({[ID+"/state"]:state(...args)});
async function setup(extra={}){
  const characterBuild=[{classId:"stregone",level:6,subclassId:"stregone-anima-divina"}];
  await reset([token("s",{attitude:"pc",inInitiative:true,initiativeCard:{characterBuild},hp:10,hpMax:21,...extra}),token("a")]);
  await turn();
}
const uses=()=>meta("s").classFeatureState?.resources?.[pool]?.current??6;
const cast=(featureId=id)=>activateClassFeature({sourceId:"s",featureId});
const form=()=>pcAttackFeatureForm(getClassFeatureDefinition(id),meta("s").classFeatureState||{},{item:items[0],sourceId:"s",card:meta("s").initiativeCard,turnState:state()});
test("ST6e · un uso nel turno altrui, nessuna reazione, Annulla e cambio di turno",async()=>{
  await setup();
  await cast();
  assert.equal(uses(),5);
  assert.equal(meta("s").hp,10);
  assert.ok(!meta("s").pcAttackState?.monkTurn?.bonus);
  assert.match(form().disabledReason,/turno/);
  await assert.rejects(cast(),/turno/);
  assert.equal(uses(),5);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(uses(),6);
  await cast();
  await turn(2,0);
  await cast();
  assert.equal(uses(),4);
});
test("ST6e · incapacitazione impedisce il rilancio, nessun limite persistente fuori iniziativa",async()=>{
  await setup({conditions:{instances:[{id:"stun",active:true,condition:"Stordito"}]}});
  await assert.rejects(cast(),/incapacitat/);
  assert.equal(uses(),6);
  await setup();
  await sdk.scene.setMetadata({[ID+"/state"]:{order:[],current:0,round:1}});
  await cast();
  await cast();
  assert.equal(uses(),4);
});
test("ST6e · Prescelto dopo un tiro fisico, un uso per riposo breve o lungo",async()=>{
  await setup();
  await cast(favor);
  assert.equal(meta("s").classFeatureState.resources[favor+"-usi"].current,0);
  await assert.rejects(cast(favor));
  await shortRestClassFeatureResources("s");
  assert.equal(meta("s").classFeatureState.resources[favor+"-usi"].current,1);
  assert.equal(uses(),6);
});
