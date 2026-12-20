import test from "node:test";
import assert from "node:assert/strict";
import { reset, cleanup, token, items, meta, sdk, history } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { monkAttackChoices, monkStrike, monkAttackLimit } from "../src/monkTurn.js";
const { sanitizeQuickAction } = await import("../src/quickActionsCore.js");
const { createPcAttackRuntime } = await import("../src/pcAttackExecution.js");
const { buildPcAttackMutation } = await import("../src/pcAttackCore.js");
const { buildPcTurnActionMutation } = await import("../src/pcAttackTurnActionCore.js");
const { activateClassFeature } = await import("../src/classFeatureRuntime.js");
const { runEffectsMutation, requireAppliedEffectsMutation } = await import("../src/effectsMutations.js");
test.after(cleanup);
const ki = "monaco-punti-ki";
const wind = "monaco-ki-passo-del-vento", patient = "monaco-ki-difesa-paziente", flurry = "monaco-ki-raffica-di-colpi";
const fist = {version:2,id:"x",kind:"attack",label:"X",targetMode:"selection",range:"melee",monkWeapon:"unarmed",
  components:[{id:"c1",type:"bludgeoning",formula:"1+1"}]};
const weapon = {...fist,id:"y",monkWeapon:"weapon",components:[{...fist.components[0],formula:"1d8+1"}]};
const card = {characterBuild:[{classId:"monaco",level:5}],abilityModifiers:{dex:3,str:1},monkEquipment:"martial",
  classFeaturesConfigured:true,enabledClassFeatureIds:["monaco-ki","monaco-arti-marziali","monaco-attacco-extra",wind,patient,flurry],
  quickActions:[fist,weapon]};
const turn = {order:["m","t"],current:0,round:2};
let serial=0;
async function scene() {
  await reset([token("m",{initiativeCard:card,attitude:"pc",hp:15,hpMax:15}),token("t",{hp:20,hpMax:20})]);
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":turn});
}
const balance = () => meta("m").classFeatureState?.resources?.[ki]?.current ?? 5;
const progress = () => meta("m").pcAttackState?.monkTurn;
const attack = (mode,action=fist,extra={}) => buildPcAttackMutation({sourceItem:items[0],targetItem:items[1],action,
  turnState:turn,attackInstanceId:"monk-"+(++serial),outcome:"miss",monkMode:mode,...extra});
const via = (kind,via) => buildPcTurnActionMutation({sourceItem:items[0],kind,turnState:turn,via,attackInstanceId:"via-"+(++serial)});
const apply = async plan => requireAppliedEffectsMutation(await runEffectsMutation(plan.operations,plan.options));
const undo = async () => history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("M3 · classificazione esplicita, formula facoltativa e progressione senza cumulo",()=>{
  assert.equal(sanitizeQuickAction(fist).monkWeapon,"unarmed");
  assert.equal(sanitizeQuickAction({...fist,monkWeapon:"no"}).monkWeapon,undefined);
  assert.equal(monkStrike(fist,card,"dex").components[0].formula,"1d6+3");
  assert.equal(monkStrike(fist,card,"str").attackBonus,4);
  assert.equal(monkStrike(weapon,card,"dex").components[0].formula,"1d8+3");
  assert.equal(monkStrike(weapon,card,"").components[0].formula,"1d8+1");
  assert.equal(monkStrike(fist,{...card,abilityModifiers:{}},"dex"),fist);
  assert.equal(monkStrike(weapon,{...card,characterBuild:[{classId:"monaco",level:17}]},"dex").components[0].formula,"1d10+3");
  const unusual = {...weapon,components:[{...weapon.components[0],formula:"2d4+1"}]};
  assert.equal(monkStrike(unusual,card,"dex"),unusual);
  for (const monkEquipment of ["shield","armor","other",""]) {
    assert.equal(monkStrike(fist,{...card,monkEquipment},"dex"),fist);
  }
  for (const [level,fighter,expected] of [[4,0,1],[5,0,2],[5,5,2],[5,11,3]]) {
    assert.equal(monkAttackLimit({...card,characterBuild:[{classId:"monaco",level},{classId:"guerriero",level:fighter}]}),expected);
  }
});

test("M3 · due attacchi, due colpi della Raffica, un solo ki, annullamento anche del danno",async()=>{
  await scene();
  await apply(attack("attack",weapon));
  await apply(attack("attack"));
  assert.throws(()=>attack("attack"),/Attacco/);
  assert.throws(()=>attack("flurry",weapon),/senz.armi/);
  await apply(attack("flurry",fist,{outcome:"hit",componentAmounts:{c1:4}}));
  assert.deepEqual([balance(),meta("t").hp],[4,16]);
  await apply(attack("flurry"));
  assert.equal(balance(),4);
  assert.throws(()=>attack("flurry"),/Raffica|bonus/);
  assert.throws(()=>via("dash",wind),/bonus/);
  await undo();
  await undo();
  assert.deepEqual([balance(),meta("t").hp,progress().attacks],[5,20,2]);
  await apply(attack("bonus"));
  assert.equal(balance(),5);
  assert.throws(()=>attack("bonus"),/bonus/);
  assert.throws(()=>attack("flurry"),/bonus/);
});

test("M3 · attacco isolato o reazione non danno altri attacchi",async()=>{
  await scene();
  await apply(attack(""));
  assert.equal(progress(),undefined);
  assert.throws(()=>attack("bonus"),/Attacco/);
  assert.throws(()=>attack("attack",fist,{useReaction:true}),/reazione/);
  assert.throws(()=>attack("attack",fist,{turnState:{...turn,current:1}}),/turno/);
  await apply(attack("attack"));
  await apply(attack(""));
  assert.equal(progress().attacks,1);
  assert.throws(()=>attack("flurry"),/subito/);
  assert.deepEqual(monkAttackChoices(items[0],{...turn,round:3},fist).map(o=>o.id),["attack"]);
});

test("M3 · il ritentativo con la stessa identità non spende ki e non avanza la sequenza",async()=>{
  await scene();
  await apply(attack("attack"));
  const runtime = createPcAttackRuntime({api:sdk,refreshLabels:async()=>{}});
  const request = {sourceId:"m",actionId:"x",targetId:"t",attackInstanceId:"retry-monk",outcome:"miss",
    monkMode:"flurry",monkAbility:"dex"};
  await runtime.executePcAttack(request);
  assert.equal((await runtime.executePcAttack(request)).duplicate,true);
  assert.deepEqual([balance(),progress().flurryHits],[4,1]);
  await assert.rejects(runtime.executePcAttack({...request,monkMode:"bonus"}),/decisioni/);
});

test("M3 · ki esaurito, arma non idonea e cambio di equipaggiamento",async()=>{
  await scene();
  meta("m").classFeatureState={version:1,resources:{[ki]:{current:0,maximum:5}},instances:[]};
  await apply(attack("attack",{...weapon,monkWeapon:undefined}));
  assert.throws(()=>attack("flurry"),/Ki/);
  assert.throws(()=>attack("bonus"),/Attacco/);
  await apply(attack("attack"));
  meta("m").initiativeCard.monkEquipment="shield";
  assert.throws(()=>attack("bonus"),/equipaggiamento/);
  assert.throws(()=>attack("",fist,{monkAbility:"dex"}),/equipaggiamento/);
  assert.equal(balance(),0);
});

test("M3 · la Difesa dalla scheda occupa il bonus, Annulla lo restituisce",async()=>{
  await scene();
  await activateClassFeature({sourceId:"m",featureId:patient});
  assert.equal(progress().bonus,"patient");
  assert.equal(balance(),4);
  assert.throws(()=>via("dash",wind),/bonus/);
  await undo();
  assert.equal(balance(),5);
  assert.equal(progress(),undefined);
  await apply(via("disengage",wind));
  assert.equal(progress().bonus,"wind");
});

test("M3 · Passo e Difesa competono con Raffica, anche dalla scheda",async()=>{
  for (const [kind,id] of [["dash",wind],["disengage",wind],["dodge",patient]]) {
    await scene();
    const plan = via(kind,id);
    if (kind==="dodge") assert.equal(plan.operations.find(o=>o.type==="condition:add").options.expiry.mode,"turn-start");
    await apply(plan);
    await apply(attack("attack"));
    assert.equal(balance(),4);
    if (kind==="dash") assert.equal(meta("m").pcAttackState.turnActions.dashes,1);
    assert.throws(()=>attack("flurry"),/bonus/);
    await assert.rejects(activateClassFeature({sourceId:"m",featureId:flurry}),/bonus/);
  }
  await scene();
  await assert.rejects(activateClassFeature({sourceId:"m",featureId:flurry}),/Attacco/);
  await apply(attack("attack"));
  await apply(attack("attack"));
  await activateClassFeature({sourceId:"m",featureId:flurry});
  await apply(attack("flurry"));
  await apply(attack("flurry"));
  assert.equal(balance(),4);
  await assert.rejects(activateClassFeature({sourceId:"m",featureId:patient}),/bonus/);
});
