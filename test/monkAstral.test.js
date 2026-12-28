import test from "node:test";
import assert from "node:assert/strict";
import { reset, cleanup, token, items, meta, sdk, history } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { ARMS, VISAGE, BODY, AWAKENED } from "../src/monkOptions.js";
import { astralFist, astralState } from "../src/monkAstral.js";
import { targetArmorClassEffects } from "../src/pcAttackTargetFactsCore.js";
import { reactionCandidates } from "../src/reactionCandidatesCore.js";
import { planReactionFeatureSpend } from "../src/reactionFeatureRuntime.js";
const { buildPcAttackMutation, pcAttackActivationOptions } = await import("../src/pcAttackCore.js");
const { activateClassFeature } = await import("../src/classFeatureRuntime.js");
const { runEffectsMutation, requireAppliedEffectsMutation } = await import("../src/effectsMutations.js");
test.after(cleanup);
const ki="monaco-punti-ki";
const turn={order:["m","t"],current:0,round:2};
let serial=0;
async function scene(level=17) {
  const card={characterBuild:[{classId:"monaco",subclassId:"monaco-via-del-se-astrale",level}],
    abilityModifiers:{wis:4,dex:3},monkEquipment:"martial",classFeaturesConfigured:true,
    enabledClassFeatureIds:["monaco-ki","monaco-arti-marziali","monaco-attacco-extra",ARMS,VISAGE,BODY,AWAKENED]};
  await reset([token("m",{initiativeCard:card,attitude:"pc",hp:8,hpMax:18,inInitiative:true}),
    token("t",{hp:40,hpMax:40,inInitiative:true,attitude:"enemy"})]);
  items[0].position={x:0,y:0};
  items[1].position={x:200,y:0};
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":turn});
}
const summon=(featureId,extra={})=>activateClassFeature({sourceId:"m",featureId,...extra});
const balance=()=>meta("m").classFeatureState?.resources[ki]?.current;
const fist=()=>astralFist(items[0],turn);
const args=()=>({sourceItem:items[0],targetItem:items[1],turnState:turn,attackInstanceId:"monk-"+(++serial),
  action:fist(),monkMode:"attack",outcome:"hit",componentAmounts:{c1:2}});
const attack=(extra={})=>buildPcAttackMutation({...args(),...extra});
const apply=async plan=>requireAppliedEffectsMutation(await runEffectsMutation(plan.operations,plan.options));
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const ready=()=>reactionCandidates({trigger:"damage",attackerId:"t",targetIds:["m"],damageTypes:["fire"]},
  {items,state:turn,options:{actors:{pcs:true,npcs:true}}}).candidates.some(c=>c.featureId===BODY);
const reaction=extra=>planReactionFeatureSpend({reactorItem:items[0],initiativeState:turn,
  reaction:{reactorId:"m",reactionId:"deflect-energy",featureId:BODY,amount:8,die:4,...extra}});

test("Regia · evocazione congiunta, nessun Volto aggiuntivo sopra il Corpo",async t=>{
  await scene(11);
  const films=[];
  t.after(sdk.broadcast.onMessage("com.thebigpicture.initiative/embers-matched-visual",({data})=>{
    if([ARMS,VISAGE,BODY].includes(data.spellId)) films.push(data.spellId);
  }));
  await summon(ARMS,{withVisage:true});
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(films.sort(),[ARMS,BODY].sort());
});

test("M9f · Braccia o Volto isolati, costo congiunto, prerequisiti del Corpo e riduzione",async()=>{
  for (const id of [ARMS,VISAGE]) {
    await scene();
    await summon(id);
    assert.equal(balance(),16);
    assert.equal(!!fist(),id===ARMS);
    assert.equal(ready(),false);
    assert.equal(reaction().ok,false);
    await assert.rejects(summon(id===ARMS?VISAGE:ARMS),/bonus/);
  }
  await scene(5);
  await assert.rejects(summon(ARMS,{withVisage:true}),/Volto/);
  await scene(10);
  await summon(ARMS,{withVisage:true});
  assert.equal(ready(),false);
  await scene(11);
  await summon(ARMS,{withVisage:true});
  assert.equal(balance(),9);
  assert.equal(ready(),true);
  assert.equal(reaction().ok,true);
  assert.equal(reaction({amount:19}).ok,false);
  assert.equal(astralState(items[0]).body,true);
  const {activeClassFeatureInstances} = await import("../src/classFeatureCore.js");
  assert.equal(activeClassFeatureInstances(meta("m").classFeatureState,101).length,2);
  assert.equal(activeClassFeatureInstances(meta("m").classFeatureState,102).length,0);
  assert.equal(astralFist(items[0],{...turn,round:102}),null);
  await undo();
  assert.equal(fist(),null);
});

test("M9f · evocazione, TS Des dei bersagli scelti entro 3 m, danni e ki nello stesso comando",async()=>{
  await scene(6);
  const burst={failedIds:["t"],roll:9};
  items[1].position.x=500;
  await assert.rejects(summon(ARMS,{burst}),/3 m/);
  items[1].position.x=200;
  await assert.rejects(summon(ARMS,{burst:{...burst,roll:13}}),/2d6/);
  await summon(ARMS,{burst});
  assert.equal(meta("t").hp,31);
  assert.equal(balance(),5);
  assert.equal(fist().attackBonus,7);
  assert.equal(fist().reachFeet,10);
  assert.equal(astralFist(items[0],{...turn,current:1}).reachFeet,5);
  assert.deepEqual(fist().components,[{id:"c1",formula:"1d6+4",type:"force"}]);
  await undo();
  assert.equal(meta("t").hp,40);
  assert.equal(fist(),null);
});

test("M9f · risveglio, CA, tre attacchi solo astrali, danno potenziato una volta",async()=>{
  await scene();
  await summon(AWAKENED);
  assert.equal(balance(),12);
  assert.equal(ready(),true);
  assert.equal(targetArmorClassEffects(meta("m")).some(e=>e.bonus===2),true);
  const empowered={activations:[{id:BODY,type:"force",amount:6}]};
  await apply(attack(empowered));
  assert.equal(meta("t").hp,32);
  assert.throws(()=>attack(empowered),/turno/);
  await apply(attack());
  const ordinary={action:{...fist(),id:"ordinary"}};
  assert.throws(()=>attack(ordinary),/conclus/);
  await apply(attack());
  assert.throws(()=>attack(),/conclus/);
  await scene();
  await summon(AWAKENED);
  await apply(attack(ordinary));
  await apply(attack());
  assert.throws(()=>attack(),/conclus/);
});

test("M9f · risveglio a Saggezza negativa, minimo 1 e nessun bonus di livello",async()=>{
  await scene();
  await summon(AWAKENED);
  meta("m").initiativeCard.abilityModifiers.wis=-2;
  assert.equal(reaction({amount:1,die:1}).ok,true);
  assert.equal(reaction({amount:16,die:1}).ok,false);
});

test("M9f · incapacità e 0 PF rimuovono la forma, Annulla la recupera",async()=>{
  for (const operation of [{type:"condition:add",targetIds:["m"],conditionName:"Stordito",instanceIds:{m:"stop"}},
    {type:"hp:set",updates:[{itemId:"m",hp:0,hpMax:18}]}]) {
    await scene();
    await summon(AWAKENED);
    assert.ok(fist());
    await apply({operations:[operation],options:{kind:"condition",targetIds:["m"],label:"Stop"}});
    assert.equal(fist(),null);
    assert.equal(meta("m").conditions.instances.some(c=>c.effectId===AWAKENED),false);
    await undo();
    assert.ok(fist());
  }
});
