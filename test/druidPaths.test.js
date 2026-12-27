import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,sdk,history} from "../test-support/sharedHpHarness.js";
import {ID} from "../src/constants.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {HIDDEN_PATHS as PATH} from "../src/druidOptions.js";
const {placeClassFeatureVisual,activateClassFeature,shortRestClassFeatureResources,resetClassFeatureResources}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const turn=(round,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["d","a"],round,current}});
async function setup(wis=2,level=10) {
  const initiativeCard={characterBuild:[{classId:"druido",level,subclassId:"druido-circolo-dei-sogni"}],abilityModifiers:{wis}};
  await reset([token("d",{attitude:"pc",inInitiative:true,initiativeCard}),
    {...token("a",{attitude:"ally",inInitiative:true}),position:{x:100,y:0}}]);
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.player.getSelection=async()=>[];
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  await turn(1);
}
const move=(x,other=false,options={})=>placeClassFeatureVisual({sourceId:"d",featureId:PATH+(other?"-alleato":""),
  targetIds:other?["a"]:[],position:{x,y:0},...options});
const uses=()=>meta("d").classFeatureState?.resources?.[PATH+"-usi"]?.current;
const waitFor=async(index,x)=>{
  for(let n=0;n<100 && items[index].position.x!==x;n++) await new Promise(resolve=>setTimeout(resolve,35));
  assert.equal(items[index].position.x,x);
};
test("DR5b · due modalità con gli stessi usi, azioni distinte, portata dalla creatura spostata",async()=>{
  await setup();
  await move(700,true);
  await waitFor(1,700);
  assert.equal(uses(),1);
  assert.equal(meta("d").pcAttackState.monkTurn.actionFeature,PATH);
  assert.equal(items[0].position.x,0);
  await move(1200);
  await waitFor(0,1200);
  assert.equal(uses(),0);
  assert.equal(meta("d").pcAttackState.monkTurn.bonus,"hiddenPaths");
  await turn(2);
  await assert.rejects(move(200));
  await shortRestClassFeatureResources("d");
  assert.equal(uses(),0);
  await resetClassFeatureResources("d",{longRest:true});
  assert.equal(uses()??2,2);
});
test("DR5b · turno, contatto, portata, consenso al tavolo, destinazione e livello",async()=>{
  await setup(3,9);
  await assert.rejects(move(300),/disponibile/);
  await setup();
  await assert.rejects(move(300,false,{expectedTurn:"vecchio"}),/Turno/);
  await assert.rejects(move(1300),/18 m/);
  await assert.rejects(move(800,true),/9 m/);
  await assert.rejects(move(100),/occupata/);
  await assert.rejects(move(0,true),/occupata/);
  await assert.rejects(move(300,true,{targetIds:["d"]}),/contatto/);
  await assert.rejects(move(300,false,{targetIds:["a"]}),/selezione/);
  items[1].position.x=200;
  await assert.rejects(move(300,true),/contatto/);
  await turn(1,1);
  await assert.rejects(move(300),/turno/);
  await assert.rejects(activateClassFeature({sourceId:"d",featureId:PATH}),/destinazione/);
  assert.equal(uses(),undefined);
  assert.ok(!meta("d").pcAttackState);
});
test("DR5b · Saggezza negativa, minimo uno e Annulla ripristina uso, azione e pedina",async()=>{
  await setup(-1);
  await move(400,true);
  await waitFor(1,400);
  assert.equal(uses(),0);
  const channel=ID+"/history-control";
  const off=sdk.broadcast.onMessage(channel,({data})=>{
    if (data.type==="suppress-history-undo" && data.requestId)
      return sdk.broadcast.sendMessage(channel+"-ack",{type:"suppress-history-undo-ack",requestId:data.requestId});
  });
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  off();
  assert.equal(items[1].position.x,100);
  assert.equal(uses()??1,1);
  assert.ok(!meta("d").pcAttackState?.monkTurn?.actionFeature);
});
