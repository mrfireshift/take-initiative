import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,history,sdk,apply} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {activateClassFeature,shortRestClassFeatureResources,takeGroupRest,resetClassFeatureResources}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const eye="mago-scuola-di-divinazione-terzo-occhio";
const portent="mago-scuola-di-divinazione-portento";
const turn=(current=0,round=1)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["m","a"],round,current}});
const setup=async(level=14,combat=true)=>{
  const characterBuild=[{classId:"mago",subclassId:"mago-scuola-di-divinazione",level}];
  await reset([token("m",{attitude:"pc",hp:16,hpMax:20,inInitiative:combat,initiativeCard:{characterBuild}}),
    token("a",{attitude:"ally",hp:12,hpMax:12})]);
  sdk.player.getRole=async()=>"GM";
  if(combat) await turn();
  else await sdk.scene.setMetadata({[ID+"/state"]:{order:[]}});
};
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const use=()=>activateClassFeature({sourceId:"m",featureId:portent});
const open=()=>activateClassFeature({sourceId:"m",featureId:eye,choiceId:"invisibilita"});
const state=()=>meta("m").classFeatureState;
const remaining=()=>state()?.resources?.["mago-portento-dadi"]?.current;
const active=()=>state()?.instances?.some(i=>i.featureId===eye) || false;
const pill=()=>meta("m").conditions?.instances?.some(c=>c.effectId===eye) || false;

test("MG3a · Portento prima del tiro, una volta per turno anche altrui, Annulla e cambio di round",async()=>{
  await setup();
  await assert.rejects(activateClassFeature({sourceId:"m",featureId:portent,expectedTurn:"passato"}),/Turno cambiato/);
  await use();
  assert.equal(remaining(),2);
  await assert.rejects(use(),/Portento.*turno/);
  assert.equal(remaining(),2);
  await undo();
  await use();
  await turn(1);
  await use();
  assert.equal(remaining(),1);
  await assert.rejects(use(),/Portento.*turno/);
  await turn(0,2);
  await use();
  assert.equal(remaining(),0);
  await turn(1,2);
  await assert.rejects(use(),/esaurit/);
});

test("MG3a · due risultati anche uguali sono due usi, niente blocco fuori iniziativa, solo il riposo lungo li restituisce",async()=>{
  await setup(13,false);
  await use();
  await use();
  assert.equal(remaining(),0);
  await shortRestClassFeatureResources("m");
  assert.equal(remaining(),0);
  await resetClassFeatureResources("m",{longRest:true});
  assert.equal(remaining(),2);
  await use();
  assert.equal(remaining(),1);
});

for (const condition of ["Stordito","Morto"]) test("MG3a · Terzo Occhio termina se il Mago è "+condition,async()=>{
  await setup();
  await open();
  assert.ok(pill() && active());
  await apply([{type:"condition:add-instances",instancesByTarget:{m:[{id:"stop",type:"manual",active:true,condition}]}}]);
  assert.equal(pill(),false);
  assert.equal(active(),false);
  await undo();
  assert.ok(pill() && active());
});

for (const group of [false,true]) for (const longRest of [false,true]) test("MG3a · Terzo Occhio, riposo "+(longRest?"lungo":"breve")+(group?" di gruppo":" singolo"),async()=>{
  await setup();
  await open();
  if (group) await takeGroupRest({sourceIds:["m"],longRest});
  else if (longRest) await resetClassFeatureResources("m",{longRest});
  else await shortRestClassFeatureResources("m");
  assert.equal(pill(),false);
  assert.equal(active(),false);
  await undo();
  assert.ok(pill() && active());
});
