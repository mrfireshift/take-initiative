import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,items,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {PRESERVE_LIFE,CLERIC_CHANNEL} from "../src/clericOptions.js";
import {getClassFeatureDefinition} from "../src/classFeatureCatalog.js";
import {pcAttackFeatureForm,pcAttackFeatureRequest} from "../src/pcAttackFeatureFormCore.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const turnState={order:["c","a","b"],current:0,round:1};
const setup=async()=>{
  const initiativeCard={characterBuild:[{classId:"chierico",level:6,subclassId:"chierico-dominio-della-vita"},
    {classId:"mago",level:14}]};
  await reset([token("c",{attitude:"pc",inInitiative:true,initiativeCard,hp:3,hpMax:41}),
    token("a",{hp:0,hpMax:51,inInitiative:true,attitude:"pc"}),
    token("b",{hp:5,hpMax:40,tempHp:8,inInitiative:true}),
    token("other",{hp:1,hpMax:50,creatureType:"undead"}),
    {...token("far",{hp:1,hpMax:40}),position:{x:2000,y:0}}]);
  await sdk.scene.setMetadata({[ID+"/state"]:turnState});
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
};
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const request=split=>{
  const feature=getClassFeatureDefinition(PRESERVE_LIFE);
  const targetIds=Object.keys(split);
  const form=pcAttackFeatureForm(feature,{},{item:items[0],card:meta("c").initiativeCard,turnState,creatures:items,
    selectedItems:items.filter(i=>targetIds.includes(i.id))});
  const values=Object.fromEntries(Object.entries(split).map(([id,n])=>["heal-"+id,String(n)]));
  return pcAttackFeatureRequest(feature,form,values,{sourceId:"c",targetIds});
};
const use=split=>activateClassFeature({sourceId:"c",featureId:PRESERVE_LIFE,targetIds:Object.keys(split),
  healing:Object.entries(split).map(([id,amount])=>({id,amount,hp:meta(id)?.hp,hpMax:meta(id)?.hpMax}))});
test("CH5a · distribuisce 30 PF al 6° anche multiclasse. Un’azione, una spesa, un Annulla",async()=>{
  await setup();
  const previous=(await history.getHistoryEntries()).length;
  const r=request({c:9,a:12,b:9});
  assert.equal(r.fn,"activateClassFeature",r.error);
  await activateClassFeature(r.params);
  assert.deepEqual([meta("c").hp,meta("a").hp,meta("b").hp,meta("b").tempHp],[12,12,14,8]);
  assert.equal(meta("c").classFeatureState.resources[CLERIC_CHANNEL].current,1);
  assert.equal(meta("c").pcAttackState.monkTurn.actionFeature,PRESERVE_LIFE);
  assert.equal((await history.getHistoryEntries()).length,previous+1);
  await assert.rejects(use({a:1}),/Azione/);
  await undo();
  assert.deepEqual([meta("c").hp,meta("a").hp,meta("b").hp],[3,0,5]);
  assert.ok(!meta("c").pcAttackState);
});

test("CH5a · tetto per creatura, totale, costrutti, non morti e distanza",async()=>{
  await setup();
  assert.match(request({a:20,b:11}).error,/30/);
  assert.match(request({a:26}).error,/max 25/);
  await assert.rejects(use({a:26}),/metà/);
  await assert.rejects(use({a:15,c:16}),/riserva/);
  await assert.rejects(use({a:1,other:1}),/metà/);
  meta("other").creatureType="construct";
  await assert.rejects(use({other:1}),/metà/);
  await assert.rejects(use({far:1}),/portata/);
  assert.ok(!meta("c").pcAttackState && meta("a").hp===0);
  await use({a:25});
  assert.equal(meta("a").hp,25);
});

test("CH5a · cambio dei PF, selezione, turno e doppio destinatario collegato",async()=>{
  await setup();
  const r=request({a:4,b:9});
  meta("a").hp=2;
  await assert.rejects(activateClassFeature(r.params),/cambiati/);
  await assert.rejects(activateClassFeature({...r.params,targetIds:["b"]}),/destinatari/);
  meta("b").sharedHpSourceId="a";
  await assert.rejects(use({a:4,b:4}),/condivisi/);
  await sdk.scene.setMetadata({[ID+"/state"]:{...turnState,current:1}});
  await assert.rejects(use({a:4}),/turno/);
  assert.ok(!meta("c").pcAttackState && meta("b").hp===5);
});
