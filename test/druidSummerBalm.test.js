import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,sdk,history} from "../test-support/sharedHpHarness.js";
import {ID} from "../src/constants.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {SUMMER_BALM} from "../src/druidOptions.js";
import {getClassFeatureDefinition} from "../src/classFeatureCatalog.js";
const {activateClassFeature,resetClassFeatureResources,shortRestClassFeatureResources}=await import("../src/classFeatureRuntime.js");
const {pcAttackFeatureForm,pcAttackFeatureRequest}=await import("../src/pcAttackFeatureFormCore.js");
test.after(cleanup);
const pool=SUMMER_BALM+"-usi";
const turn={order:["d","a"],round:1,current:0};
const card={characterBuild:[{classId:"druido",subclassId:"druido-circolo-dei-sogni",level:5},{classId:"mago",level:15}]};
const setTurn=(round,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{...turn,round,current}});
async function setup(extra={}){
  await reset([token("d",{attitude:"pc",inInitiative:true,initiativeCard:card}),token("a",{attitude:"ally",hp:4,hpMax:16,inInitiative:true,...extra})]);
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  await setTurn(1);
}
const spend=(n=2,value=9,overrides={})=>activateClassFeature({sourceId:"d",featureId:SUMMER_BALM,
  targetIds:["a"],resourceValues:{[pool]:n},visibleTarget:true,value,...overrides});
const remaining=()=>meta("d").classFeatureState?.resources?.[pool]?.current;
test("DR5a · la console limita i dadi ai livelli da Druido e una sola creatura",async()=>{
  await setup();
  const feature=getClassFeatureDefinition(SUMMER_BALM);
  const form=pcAttackFeatureForm(feature,{resources:{[SUMMER_BALM]:[{poolId:pool,current:4}]}},
    {item:items[0],sourceId:"d",card,turnState:turn,selectedItems:[items[1]],creatures:items});
  assert.equal(form.kind,"choice");
  assert.equal(form.fields.find(f=>f.id==="dice").max,2);
  const request=(values,ids=["a"])=>pcAttackFeatureRequest(feature,form,{dice:"2",value:"9",visibleTarget:true,...values},{sourceId:"d",targetIds:ids});
  assert.ok(request({dice:"3"}).error);
  assert.ok(request({dice:"1",value:"8"}).error);
  assert.ok(request({},["d"]).error);
  assert.ok(request({},["a","b"]).error);
  const pending=request({}).params;
  await setTurn(2);
  await assert.rejects(activateClassFeature(pending),/Turno cambiato/);
  assert.equal(remaining()??5,5);
  assert.equal(meta("a").hp,4);
  await setTurn(1);
  await activateClassFeature(pending);
  assert.equal(remaining(),3);
  assert.equal(meta("a").hp,13);
  assert.equal(meta("a").tempHp,2);
  assert.equal(meta("d").pcAttackState.monkTurn.bonus,"summerBalm");
  await assert.rejects(spend(),/bonus/);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("a").hp,4);
  assert.ok(!meta("a").tempHp);
  assert.equal(remaining()??5,5);
  assert.ok(!meta("d").pcAttackState?.monkTurn?.bonus);
});
test("V04 · Balsamo segue la cura registrata anche senza selezione sulla mappa",async()=>{
  const films=[];
  const stop=sdk.broadcast.onMessage(ID+"/embers-matched-visual",({data})=>{
    if (data.spellId===SUMMER_BALM) films.push(data.layers.map(l=>[l.effectId,l.targetId]));
  });
  try {
    for (const hp of [4,16]) {
      await setup({hp});
      sdk.scene.items.getItemBounds=async ([key])=>({center:items.find(t=>t.id===key).position,width:100,height:100});
      await spend();
      await new Promise(resolve=>setTimeout(resolve,60));
    }
    assert.deepEqual(films,[[["f-balm-A-summer","a"]]]);
  } finally { stop(); }
});

test("DR5a · limite, avversario, visibilità, turno, PF al massimo e temporanei maggiori",async()=>{
  await setup({tempHp:7,hp:15});
  await assert.rejects(spend(3,9),/dadi/);
  await assert.rejects(spend(2,13),/totale/);
  await assert.rejects(spend(2,1),/totale/);
  await assert.rejects(spend(2,9,{visibleTarget:false}),/visibile/);
  await assert.rejects(spend(2,9,{targetIds:["d"]}));
  items[1].position.x=2600;
  await assert.rejects(spend());
  items[1].position.x=0;
  meta("a").attitude="enemy";
  await assert.rejects(spend(),/alleat/);
  meta("a").attitude="ally";
  await setTurn(1,1);
  await assert.rejects(spend(),/turno/);
  await setTurn(2);
  await spend();
  assert.equal(meta("a").hp,16);
  assert.equal(meta("a").tempHp,7);
  assert.equal(remaining(),3);
  await shortRestClassFeatureResources("d");
  assert.equal(remaining(),3);
  await resetClassFeatureResources("d",{longRest:true});
  assert.equal(remaining()??5,5);
});
test("DR5a · anche a PF massimi ottieni i temporanei, a zero PF recuperi le forze",async()=>{
  await setup({hp:16});
  await spend();
  assert.equal(meta("a").hp,16);
  assert.equal(meta("a").tempHp,2);
  await setup({hp:0});
  await spend(1,4);
  assert.equal(meta("a").hp,4);
  assert.equal(meta("a").tempHp,1);
  assert.equal(remaining(),4);
});
test("DR5a · non permette di spendere più dadi di quelli rimasti",async()=>{
  await setup();
  await spend(2,2);
  await setTurn(2);
  await spend(2,2);
  await setTurn(3);
  assert.equal(remaining(),1);
  await assert.rejects(spend(2,2));
  assert.equal(remaining(),1);
  assert.equal(meta("a").hp,8);
  await spend(1,6);
  assert.equal(remaining(),0);
  assert.equal(meta("a").hp,14);
});
