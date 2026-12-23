import test from "node:test";
import assert from "node:assert/strict";
import { reset, cleanup, token, items, meta, sdk, history } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { KENSEI, WEAPONS, SHOT, PARRY, BLADE_STRIKE, SHARPEN, ACCURACY, BRUSH } from "../src/monkOptions.js";
import { monkStrike } from "../src/monkTurn.js";
import { kenseiTraining, kenseiWeapon, kenseiBonus } from "../src/monkKensei.js";
import { targetArmorClassEffects } from "../src/pcAttackTargetFactsCore.js";
const { sanitizeInitiativeCard } = await import("../src/initiativeCards.js");
const { buildPcAttackMutation, pcAttackPreview, pcAttackKiWeapon, pcAttackActivationOptions } = await import("../src/pcAttackCore.js");
const { activateClassFeature } = await import("../src/classFeatureRuntime.js");
const { runEffectsMutation, requireAppliedEffectsMutation } = await import("../src/effectsMutations.js");
test.after(cleanup);
const ki="monaco-punti-ki";
const fist={id:"x",kind:"attack",label:"Pugno",targetMode:"selection",range:"melee",monkWeapon:"unarmed",
  components:[{id:"c1",type:"bludgeoning",formula:"1+1"}]};
const blade={...fist,id:"b",label:"Lama",monkWeapon:undefined,kenseiWeapon:"Spada lunga",attackBonus:8,
  components:[{id:"c1",type:"slashing",formula:"1d8+1"}]};
const bow={...blade,id:"z",label:"Arco",kenseiWeapon:"Arco lungo",range:"ranged",
  components:[{id:"c1",type:"piercing",formula:"1d8+1"}]};
const card=level=>({characterBuild:[{classId:"monaco",subclassId:"monaco-via-del-kensei",level}],
  classFeaturesConfigured:true,monkEquipment:"martial",abilityModifiers:{dex:3},
  monkKensei:{weapons:["Spada lunga","Arco lungo","Arco corto","Ascia","Pugnale"],brush:"painter"},
  enabledClassFeatureIds:["monaco-ki","monaco-arti-marziali",KENSEI,WEAPONS,SHOT,PARRY,BLADE_STRIKE,SHARPEN,ACCURACY,BRUSH],
  quickActions:[fist,blade,bow,{...blade,id:"m1",kenseiFixed:true}]});
const turn={order:["m","t"],current:0,round:2};
let serial=0;
async function scene(level=17) {
  await reset([token("m",{initiativeCard:sanitizeInitiativeCard(card(level)),attitude:"pc",hp:18,hpMax:18,inInitiative:true}),
    token("t",{hp:40,hpMax:40,inInitiative:true,attitude:"enemy"})]);
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":turn});
}
const balance=()=>meta("m").classFeatureState.resources[ki].current;
const args=(action,extra={})=>({sourceItem:items[0],targetItem:items[1],action,turnState:turn,
  attackInstanceId:"monk-"+(++serial),outcome:"hit",componentAmounts:{c1:7},amounts:{c1:7},...extra});
const attack=(...input)=>buildPcAttackMutation(args(...input));
const apply=async plan=>requireAppliedEffectsMutation(await runEffectsMutation(plan.operations,plan.options));
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("M9c · tipi e strumenti in scheda, soglie, Arti Marziali e armi magiche",()=>{
  for(const [level,n] of [[3,2],[6,3],[11,4],[17,5]]) {
    const clean=sanitizeInitiativeCard(card(level));
    assert.deepEqual(clean.monkKensei,card(level).monkKensei);
    assert.equal(kenseiTraining(clean).weapons.length,n);
    assert.equal(clean.quickActions[3].kenseiFixed,true);
    assert.equal(kenseiWeapon(clean.quickActions[2],clean),true);
    assert.equal(kenseiWeapon({...blade,kenseiWeapon:"Spadone"},clean),false);
    assert.equal(pcAttackKiWeapon(blade,clean),level>=6);
    assert.equal(monkStrike(blade,clean,"dex").components[0].formula,level===17?"1d10+3":"1d8+3");
  }
});
test("M9c · Parata richiede il pugno durante Attacco e un’arma impugnata",async()=>{
  await scene();
  assert.throws(()=>attack(blade,{monkMode:"attack",parryId:"b"}),/Parata/);
  assert.throws(()=>attack(fist,{monkMode:"attack",parryId:"z"}),/Parata/);
  await apply(attack(fist,{monkMode:"attack",parryId:"b",outcome:"miss",componentAmounts:{}}));
  assert.equal(targetArmorClassEffects(meta("m"))[0].bonus,2);
  assert.equal(meta("m").conditions.instances.find(c=>c.effectId===PARRY).expiry.mode,"turn-start");
  await undo();
  assert.deepEqual(targetArmorClassEffects(meta("m")),[]);
});
test("M9c · Tiro aggiunge il d4 all’arma a distanza, Colpo Abile esige arma e turno",async()=>{
  await scene();
  await activateClassFeature({sourceId:"m",featureId:SHOT});
  const opts=(action,turnState=turn)=>pcAttackActivationOptions(args(action,{turnState})).find(o=>o.id===BLADE_STRIKE);
  assert.ok(opts(bow).available);
  assert.ok(!opts(fist)?.available);
  assert.ok(!opts(bow,{...turn,current:1})?.available);
  assert.throws(()=>attack(bow),/d4/);
  assert.throws(()=>attack(blade,{shotRoll:3}),/Tiro del Kensei/);
  assert.equal(pcAttackPreview(args(bow,{shotRoll:3})).total,10);
  await apply(attack(bow,{shotRoll:3}));
  assert.equal(meta("t").hp,30);
  assert.equal(meta("m").pcAttackState.monkTurn.bonus,"shot");
});
test("M9c · Affilare la Lama, costo, limite, vincolo sull’arma e scadenza",async()=>{
  await scene();
  const use=(weaponId,value)=>activateClassFeature({sourceId:"m",featureId:SHARPEN,weaponId,value});
  await assert.rejects(use("b",4));
  await assert.rejects(use("m1",2));
  await use("b",3);
  assert.equal(balance(),14);
  assert.equal(kenseiBonus(items[0],blade),3);
  assert.equal(kenseiBonus(items[0],bow),0);
  assert.equal(meta("m").conditions.instances.find(c=>c.effectId===SHARPEN).expiry.remaining,10);
  assert.equal(pcAttackPreview(args(blade)).total,10);
  await apply(attack(blade));
  assert.equal(meta("t").hp,30);
  await assert.rejects(use("z",1),/bonus/);
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":{...turn,round:3}});
  await use("z",1);
  assert.equal(kenseiBonus(items[0],blade),0);
  assert.equal(kenseiBonus(items[0],bow),1);
  await undo();
  assert.equal(kenseiBonus(items[0],blade),3);
});
test("M9c · Precisione anche su arma da monaco ordinaria, una volta nel proprio turno",async()=>{
  await scene();
  assert.throws(()=>attack(fist,{accuracy:true}),/Precisione/);
  await apply(attack({...blade,monkWeapon:"weapon",kenseiWeapon:undefined},{accuracy:true,outcome:"miss",componentAmounts:{}}));
  assert.throws(()=>attack(bow,{accuracy:true}),/Precisione/);
  await undo();
  assert.doesNotThrow(()=>attack(bow,{accuracy:true}));
});

test("B1 · una conferma tardiva della console non affila due volte fuori iniziativa",async()=>{
  await scene(11);
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":{order:[],current:0,round:1}});
  const command={sourceId:"m",featureId:SHARPEN,weaponId:"b",value:3,requireInactive:true};
  await activateClassFeature(command);
  assert.equal(balance(),8);
  await assert.rejects(activateClassFeature(command),/già attiv/);
  assert.equal(balance(),8);
  assert.equal(kenseiBonus(items[0],blade),3);
  await undo();
  assert.equal(kenseiBonus(items[0],blade),0);
});
