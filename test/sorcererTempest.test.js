import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,sdk,history} from "../test-support/sharedHpHarness.js";
import {ID} from "../src/constants.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
const PATH="stregone-stregoneria-della-tempesta-magia-tempestosa";
const {placeClassFeatureVisual}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const turn=(round,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["d","a"],round,current}});
async function setup(level=1) {
  const initiativeCard={characterBuild:[{classId:"stregone",level,subclassId:"stregone-stregoneria-della-tempesta"}],abilityModifiers:{cha:3}};
  await reset([token("d",{attitude:"pc",inInitiative:true,initiativeCard}),
    {...token("a",{attitude:"ally",inInitiative:true}),position:{x:100,y:0}}]);
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.player.getSelection=async()=>[];
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  await turn(1);
}
const move=(x,other=false,options={})=>placeClassFeatureVisual({sourceId:"d",featureId:PATH,
  targetIds:other?["a"]:[],position:{x,y:0},...options});
const waitFor=async(index,x)=>{
  for(let n=0;n<100 && items[index].position.x!==x;n++) await new Promise(resolve=>setTimeout(resolve,35));
  assert.equal(items[index].position.x,x);
};
test("ST8a · solo lo Stregone, casella libera entro 3 m e turno invariato",async()=>{

  await setup();
  await assert.rejects(move(200,false,{expectedTurn:"vecchio"}));
  await assert.rejects(move(300),/3 m/);
  await assert.rejects(move(100),/occupata/);
  await assert.rejects(move(200,true));
  await turn(1,1);
  await assert.rejects(move(200));
  await turn(2);
  meta("d").conditions={instances:[{id:"stun",condition:"Stordito",active:true}]};
  await assert.rejects(move(200),/agire/);
  assert.equal(items[0].position.x,0);
  assert.ok(!meta("d").pcAttackState?.monkTurn?.bonus);
});
test("ST8a · all’estremo della portata, Annulla restituisce posizione e azione bonus",async()=>{
  await setup();
  await move(200);
  await waitFor(0,200);
  assert.equal(meta("d").pcAttackState.monkTurn.bonus,"tempestuousMagic");
  await assert.rejects(move(0));
  assert.equal(items[1].position.x,100);
  const channel=ID+"/history-control";
  const off=sdk.broadcast.onMessage(channel,({data})=>{
    if (data.type==="suppress-history-undo" && data.requestId)
      return sdk.broadcast.sendMessage(channel+"-ack",{type:"suppress-history-undo-ack",requestId:data.requestId});
  });
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  off();
  assert.equal(items[0].position.x,0);
  assert.ok(!meta("d").pcAttackState?.monkTurn?.bonus);
});

test("ST8a · Vola nella console Attacchi usa lo stesso spostamento della scheda e nessuna immunità per il resto del turno",async()=>{
  await setup();
  const {getClassFeatureDefinition}=await import("../src/classFeatureCatalog.js");
  const {pcAttackFeatureForm,pcAttackFeatureRequest,pcAttackFeatureUsable}=await import("../src/pcAttackFeatureFormCore.js");
  const {pcNoOpportunitySpec}=await import("../src/pcAttackTurnActionViaCore.js");
  const flight=getClassFeatureDefinition(PATH);
  assert.equal(pcNoOpportunitySpec(PATH),null);
  assert.equal(pcAttackFeatureUsable(flight),true);
  const form=()=>pcAttackFeatureForm(flight,{},{item:items[0],turnState:{round:1,current:0,order:["d","a"]}});
  assert.equal(form().label,"Vola");
  assert.match(form().note,/prima o dopo/);
  const request=pcAttackFeatureRequest(flight,form(),{},{sourceId:"d"});
  assert.equal(request.fn,"placeClassFeatureVisual");
  assert.equal(request.cell.meters,3);
  await placeClassFeatureVisual({...request.params,position:{x:-100,y:0}});
  await waitFor(0,-100);
  assert.match(form().disabledReason,/bonus/);
  assert.ok(!JSON.stringify(meta("d")).includes("Movimento: no AdO"));
});
