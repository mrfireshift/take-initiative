import test from "node:test";
import assert from "node:assert/strict";
import { reset, cleanup, token, items, meta, sdk, history } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
const { createPcAttackRuntime } = await import("../src/pcAttackExecution.js");
const { attackTargetReactions } = await import("../src/attackReactionsCore.js");
const { planReactionSpend } = await import("../src/reactionTrackerCore.js");
const { activateClassFeature, takeGroupRest, shortRestClassFeatureResources } = await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const hand="monaco-via-della-mano-aperta", heal=hand+"-integrita-del-corpo", ward=hand+"-tranquillita",
  technique=hand+"-tecnica-della-mano-aperta", palm=hand+"-palmo-tremante";
const fist={kind:"attack",id:"x",label:"Pugno",targetMode:"selection",range:"melee",monkWeapon:"unarmed",
  components:[{id:"c1",type:"bludgeoning",formula:"1d6+3"}]};
const turn={order:["m","t","u"],current:0,round:2};
let serial=0;
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
async function scene(level) {
  const card={characterBuild:[{classId:"monaco",level,subclassId:hand},{classId:"mago",level:1}],
    abilityModifiers:{dex:3,wis:3},spellSaveDC:12,monkEquipment:"martial",
    quickActions:[fist,{...fist,id:"y",monkWeapon:"weapon"}],classFeaturesConfigured:true,
    enabledClassFeatureIds:[heal,ward,technique,palm,"monaco-ki","monaco-ki-raffica-di-colpi","monaco-arti-marziali"]};
  await reset([token("m",{initiativeCard:card,attitude:"pc",hp:8,hpMax:30,tempHp:4}),
    token("t",{hp:42,hpMax:42,attitude:"enemy"}),token("u",{hp:33,hpMax:33,attitude:"enemy"})]);
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":turn});
  return createPcAttackRuntime({api:sdk,refreshLabels:async()=>{},postDamage:async()=>[]});
}
const hit=(api,monkMode,activation,extra={})=>api.executePcAttack({sourceId:"m",targetId:"t",actionId:"x",outcome:"hit",
  attackInstanceId:"hand-"+(++serial),monkMode,componentAmounts:{c1:2},activations:activation?[activation]:[],...extra});
const marked=id=>meta(id).conditions?.instances?.filter(c=>c.effectId===palm)||[];
const ki=()=>meta("m").classFeatureState?.resources?.["monaco-punti-ki"]?.current;
const use=featureId=>activateClassFeature({sourceId:"m",featureId,targetIds:["m"]});
const rest=()=>takeGroupRest({sourceIds:["m"],longRest:true});

test("M5 · Integrità del Corpo usa il livello di classe, mantiene i temporanei e recupera al riposo lungo",async t=>{
  await scene(6);
  const visuals=[];
  t.after(sdk.broadcast.onMessage("com.thebigpicture.initiative/embers-matched-visual",({data})=>{
    if(data.spellId===heal) visuals.push(data.layers.map(layer=>layer.effect.asset));
  }));
  await use(heal);
  assert.deepEqual([meta("m").hp,meta("m").tempHp],[26,4]);
  await undo();
  assert.equal(meta("m").hp,8);
  meta("m").hp=19;
  await use(heal);
  assert.equal(meta("m").hp,30);
  meta("m").hp=8;
  await shortRestClassFeatureResources("m");
  await assert.rejects(use(heal));
  await rest();
  meta("m").hp=8;
  await use(heal);
  assert.equal(meta("m").hp,26);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(visuals,Array(3).fill(["/vfx/f-monk-cura-A.webm"]));
});

test("M5 · Tranquillità dal riposo lungo, CD Sag e termine su attacco mancato",async()=>{
  const api=await scene(11);
  const check=()=>attackTargetReactions({target:items[0],attacker:items[1],items,attack:{roll:true}}).sanctuary;
  await shortRestClassFeatureResources("m");
  assert.equal(check(),null);
  await rest();
  assert.match(check()?.short||"",/CD 15/);
  await rest();
  assert.equal(meta("m").conditions.instances.filter(c=>c.effectId===ward).length,1);
  await hit(api,"attack",null,{outcome:"miss",componentAmounts:{}});
  assert.equal(check(),null);
  await undo();
  assert.ok(check());
});

test("Regia · ogni colpo della Raffica segue la propria conferma e vittima",async t=>{
  const api=await scene(6);
  const films=[];
  t.after(sdk.broadcast.onMessage("com.thebigpicture.initiative/embers-matched-visual",({data})=>{
    if(data.spellId==="monaco-ki-raffica-di-colpi") films.push(data.layers.map(l=>[l.effectId,l.targetId]));
  }));
  await hit(api,"attack");
  await hit(api,"flurry");
  await hit(api,"flurry",null,{targetId:"u"});
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(films,[[["f-monk-raffica-diretto-A","t"]],[["f-monk-raffica-incrocio-A","u"]]]);
});

test("M5 · Tecnica solo sui due colpi della Raffica guidata, impedisce reazioni e consuma un solo ki",async()=>{
  const api=await scene(6);
  const block={id:technique,choice:"no-reactions"};
  await assert.rejects(hit(api,"attack",block),/Raffica/);
  await hit(api,"attack");
  await hit(api,"flurry",block);
  assert.ok(planReactionSpend({casterId:"t",conditions:meta("t").conditions,initiativeState:turn}).alreadyUsed);
  await hit(api,"flurry",{id:technique,choice:"prone",saveOutcome:"failed"});
  assert.ok(meta("t").conditions.instances.some(c=>c.condition==="Prono"));
  assert.equal(ki(),5);
});

test("M5 · spinta fino a tre quadretti solo su TS fallito e Annulla riporta il bersaglio",async()=>{
  const api=await scene(6);
  const channel="com.thebigpicture.initiative/history-control";
  const off=sdk.broadcast.onMessage(channel,({data})=>data.requestId
    && sdk.broadcast.sendMessage(channel+"-ack",{type:"suppress-history-undo-ack",requestId:data.requestId}));
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  items[0].position={x:0,y:0};
  items[1].position={x:100,y:0};
  const push={id:technique,choice:"push",pushMeters:4.5};
  await hit(api,"attack");
  await hit(api,"flurry",{...push,saveOutcome:"passed"});
  assert.equal(items[1].position.x,100);
  await hit(api,"flurry",{...push,saveOutcome:"failed"});
  assert.equal(items[1].position.x,400);
  await undo();
  off();
  assert.equal(items[1].position.x,100);
});

test("M5 · Palmo Tremante richiede il pugno, sostituisce le vibrazioni e separa la spesa dalla risoluzione",async t=>{
  const api=await scene(17);
  const films=[];
  t.after(sdk.broadcast.onMessage("com.thebigpicture.initiative/embers-matched-visual",({data})=>{
    if(data.spellId===palm) films.push([data.casterId,data.targetIds,data.layers.map(l=>l.effectId)]);
  }));
  await assert.rejects(hit(api,"attack",{id:palm},{actionId:"y"}),/senz/);
  await hit(api,"attack",{id:palm});
  await hit(api,"attack",{id:palm},{targetId:"u"});
  assert.equal(marked("t").length,0);
  assert.equal(marked("u").length,1);
  assert.equal(ki(),11);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(films,[]);
  await api.endQuiveringPalm({sourceId:"m",targetId:"u",outcome:"failed",attackInstanceId:"end",samePlane:true});
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(films,[["u",["u"],["f-monk-tremore-A"]]]);
  assert.equal(meta("u").hp,0);
  await undo();
  assert.equal(marked("u").length,1);
  assert.equal(ki(),11);
  assert.equal(meta("u").hp,31);
});
