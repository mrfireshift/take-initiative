import test from "node:test";
import assert from "node:assert/strict";
import { reset, cleanup, token, meta, sdk, history } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { SHIELD } from "../src/monkOptions.js";
import { REBUKE } from "../src/warlockLinks.js";
import { INVOCATIONS, PACT } from "../src/warlockOptions.js";
const { sunShieldReaction, unarmedGrapple, resolvePactIntervention }=await import("../src/classFeatureRuntime.js");
const { applyRetaliationDamage }=await import("../src/attackReactionsRuntime.js");
const { runEffectsMutation, requireAppliedEffectsMutation }=await import("../src/effectsMutations.js");
test.after(cleanup);
const ward="mago-interdizione-arcana-pf";
const stats=()=>[meta("a").hp,meta("a").tempHp || 0,meta("a").classFeatureState.resources[ward].current];
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

async function scene(initiativeCard,type,current=3) {
  await reset([token("s",{initiativeCard,hp:18,hpMax:18,attitude:"pc",inInitiative:true}),
    token("a",{hp:20,hpMax:20,tempHp:1,inInitiative:true,attitude:"enemy",initiativeCard:{
      characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-abiurazione",level:9}],abilityModifiers:{int:4},
      damageDefenses:{resistances:[type]}},classFeatureState:{resources:{[ward]:{current,maximum:22}}}})]);
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":{order:["s","a"],current:0,round:2}});
}

test("MG4b15 · Scudo Solare consuma la reazione anche quando l’Interdizione assorbe tutto",async()=>{
  await scene({characterBuild:[{classId:"monaco",subclassId:"monaco-via-dell-anima-solare",level:17}],
    abilityModifiers:{wis:3},classFeaturesConfigured:true,enabledClassFeatureIds:[SHIELD]},"radiant",10);
  const react=()=>sunShieldReaction("s","a");
  assert.equal(await react(),0);
  assert.deepEqual(stats(),[20,1,2]);
  await assert.rejects(react(),/reazione/i);
  await undo();
  assert.deepEqual(stats(),[20,1,10]);
  assert.equal(await react(),0);
});

test("MG4b15 · la presa non può ripetere il danno assorbito nello stesso turno",async()=>{
  await scene({characterBuild:[{classId:"guerriero",level:5}],classFeaturesConfigured:true,
    enabledClassFeatureIds:["guerriero-stile-di-combattimento-unarmed-fighting"]},"bludgeoning");
  requireAppliedEffectsMutation(await runEffectsMutation([{type:"condition:add",targetIds:["a"],conditionName:"Afferrato",
    options:{sourceId:"s",type:"automatic",effectId:"presa"}}],{kind:"class-feature",targetIds:["s","a"]}));
  const hit=()=>unarmedGrapple({sourceId:"s",targetIds:["a"],value:4});
  assert.equal(await hit(),0);
  assert.deepEqual(stats(),[20,1,0]);
  await assert.rejects(hit(),/già/);
  await undo();
  assert.deepEqual(stats(),[20,1,3]);
  await hit();
});

test("MG4b15 · Castigo del Talismano applica la resistenza dopo la riserva",async()=>{
  await scene({characterBuild:[{classId:"warlock",level:12}],classFeaturesConfigured:true,
    enabledClassFeatureIds:[INVOCATIONS,REBUKE,PACT,PACT+"-patto-del-talismano"],
    spellbook:{pact:{wearer:"S",links:[{field:"wearer",id:"s",name:"S"}]}}},"psychic",2);
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  const cast=()=>resolvePactIntervention({sourceId:"s",targetId:"a",featureId:REBUKE});
  await cast();
  assert.deepEqual(stats(),[20,0,0]);
  await assert.rejects(cast(),/reazione/i);
  await undo();
  assert.deepEqual(stats(),[20,1,2]);
});

for (const current of [2,12]) test("MG4b15 · Armatura di Agathys, assorbimento e Annulla con riserva "+current,async()=>{
  await scene({},"cold",current);
  const result=await applyRetaliationDamage({attackerId:"a",amount:10,type:"cold",label:"Armatura di Agathys"});
  assert.equal(result.ok,true);
  assert.equal(result.damage,current===2?4:0);
  assert.match(result.message,/Interdizione/);
  assert.deepEqual(stats(),current===2?[17,0,0]:[20,1,2]);
  await undo();
  assert.deepEqual(stats(),[20,1,current]);
});
