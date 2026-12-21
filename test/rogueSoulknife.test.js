import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,history,sdk,apply} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {classFeatureResourceStatus} from "../src/classFeatureCatalog.js";
const runtime=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const sub="ladro-lama-spirituale",power=sub+"-potere-psionico",knack=power+"-abilita-psicorinforzata",
  dice=power+"-usi",recover=power+"-recupero";
const turn={round:1,current:0,order:["r","t","u"]};
const start=(current,round=1)=>sdk.scene.setMetadata({[ID+"/state"]:{...turn,current,round}});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
async function scene(level=3,other=[],resources={}) {
  const initiativeCard={characterBuild:[{classId:"ladro",level,subclassId:sub},...other],abilityModifiers:{dex:3}};
  await reset([token("r",{hp:25,inInitiative:true,initiativeCard,attitude:"pc",classFeatureState:{resources}}),
    token("t",{hp:10,inInitiative:true}),token("u",{hp:9,inInitiative:true})]);
  await start(0);
}
const current=(poolId=dice)=>classFeatureResourceStatus({resourceCosts:[{poolId,amount:1}]},meta("r").initiativeCard,meta("r").classFeatureState).entries[0].current;
const regain=()=>runtime.usePsiPower("r",power);
const boost=(roll,dc=16,total=12)=>runtime.activateClassFeature({sourceId:"r",featureId:knack,psiCheck:{roll,dc,total}});

test("L9g · Abilità Psicorinforzata paga soltanto per la prova recuperata. Dado di classe, riserva sul livello totale",async()=>{
  for (const [level,size] of [[3,6],[5,8],[11,10],[17,12]]) {
    await scene(level,[{classId:"guerriero",level:3,subclassId:"guerriero-guerriero-psionico"}]);
    const maximum=current();
    if (level===3) assert.equal(maximum,6);
    await assert.rejects(boost(size+1),/dado/i);
    await assert.rejects(boost(4,12),/fallita/);
    await boost(3);
    assert.equal(current(),maximum);
    await boost(size);
    assert.equal(current(),maximum-1);
    assert.equal(current("guerriero-guerriero-psionico-potere-psionico-usi"),maximum);
    await undo();
    assert.equal(current(),maximum);
  }
  await scene(3,[],{[dice]:{current:0}});
  await assert.rejects(boost(3));
});

test("L9g · Il recupero del Ladro usa un bonus e si rinnova al riposo breve, i dadi al lungo",async()=>{
  await scene();
  await assert.rejects(regain());
  await boost(4);
  await boost(5);
  await start(1);
  await assert.rejects(regain());
  await start(0);
  await regain();
  assert.equal(current(),3);
  assert.equal(current(recover),0);
  assert.equal(meta("r").pcAttackState.monkTurn.bonus,"recover");
  await undo();
  assert.equal(current(),2);
  assert.equal(current(recover),1);
  await regain();
  await start(0,2);
  await assert.rejects(regain());
  await runtime.shortRestClassFeatureResources("r");
  assert.equal(current(),3);
  assert.equal(current(recover),1);
  await runtime.resetClassFeatureResources("r");
  assert.equal(current(),4);
});

const whispers=power+"-sussurri-psichici",veil=sub+"-velo-psichico";
const link=(targetIds,value)=>runtime.activateClassFeature({sourceId:"r",featureId:whispers,targetIds,value});
const pill=(id,feature)=>meta(id).conditions?.instances?.find(i=>i.effectId===feature && i.active!==false);

test("L9h · Sussurri Psichici, un’azione per collegare più creature per tante ore quanto il dado",async()=>{
  await scene(3);
  await assert.rejects(link(["r"],2));
  await assert.rejects(link(["t"],7),/dado/i);
  await start(1);
  await assert.rejects(link(["t"],3),/turno/);
  await start(0);
  await link(["t","u"],4);
  assert.equal(current(),4);
  assert.equal(current(whispers+"-usi"),0);
  assert.equal(meta("r").pcAttackState.monkTurn.actionFeature,whispers);
  const instance=meta("r").classFeatureState.instances.find(i=>i.featureId===whispers);
  assert.equal(instance.expiresRound,2400);
  assert.ok(pill("t",whispers) && pill("u",whispers));
  await apply([{type:"condition:remove-instances",removals:[{itemId:"t",instanceId:pill("t",whispers).id}]}],
    {kind:"condition",targetIds:["t"]});
  assert.ok(!pill("t",whispers) && pill("u",whispers));
  assert.deepEqual(meta("r").classFeatureState.instances.find(i=>i.featureId===whispers).targetIds,["u"]);
  await undo();
  assert.ok(pill("t",whispers) && pill("u",whispers));
});

test("L9h · Sussurri richiedono un dado disponibile. Il primo uso è gratuito e si rinnova solo al riposo lungo",async()=>{
  await scene(3,[],{[dice]:{current:0}});
  await assert.rejects(link(["t"],4),/dado/i);
  await scene(3);
  await link(["t"],2);
  await assert.rejects(link(["u"],2),/azione/i);
  await start(0,2);
  await runtime.shortRestClassFeatureResources("r");
  await link(["u"],5);
  assert.equal(current(),3);
  await undo();
  assert.equal(current(),4);
  assert.ok(pill("t",whispers) && !pill("u",whispers));
  await runtime.resetClassFeatureResources("r");
  assert.equal(current(whispers+"-usi"),1);
});

test("L9h · Velo Psichico usa l’azione, poi un dado al riuso. Non occorre il bonus per interromperlo",async()=>{
  const hide=()=>runtime.activateClassFeature({sourceId:"r",featureId:veil});
  await scene(13);
  await hide();
  assert.equal(meta("r").pcAttackState.monkTurn.actionFeature,veil);
  assert.equal(current(),10);
  await runtime.deactivateClassFeature("r",pill("r",veil).parentEffectId);
  await start(0,2);
  await hide();
  assert.equal(current(),9);
  assert.equal(current(veil+"-usi"),0);
  await undo();
  assert.equal(current(),10);
  assert.ok(!pill("r",veil));
});

test("L9h · La distanza dei Sussurri sospende la comunicazione senza cancellare il collegamento",async()=>{
  const {whisperPartners}=await import("../src/soulknife.js");
  const instance={sourceId:"r",targetIds:["t","u","v"]};
  const items=[token("r"),token("t"),token("u")];
  const result=whisperPartners(instance,items,(_,b)=>b.id==="t"?1500:1501);
  assert.deepEqual(result,["t · in portata","u · oltre 1,5 km","Creatura · distanza da verificare"]);
  assert.equal(instance.targetIds.length,3);
});
