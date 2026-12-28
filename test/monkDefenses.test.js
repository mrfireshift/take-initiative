import test from "node:test";
import assert from "node:assert/strict";
import { reset, cleanup, token, items, meta, sdk, history } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { zoneFallConditionOperation } from "../src/zoneLandingCore.js";
import { normalizeDeferredEffect } from "../src/spellLifecycleContracts.js";
const { buildDeferredEffectResolution, buildReminderResolutionPlan } = await import("../src/reminderResolutionCore.js");
const { createPcAttackRuntime } = await import("../src/pcAttackExecution.js");
const { pcAttackPreview, pcAttackAreaPreview, buildPcAttackMutation } = await import("../src/pcAttackCore.js");
const { reactionCandidates } = await import("../src/reactionCandidatesCore.js");
const { hasReactionUsed } = await import("../src/reactionTrackerCore.js");
const { resolveReminder } = await import("../src/reminderResolution.js");
test.after(cleanup);
const ki="monaco-punti-ki", stun="monaco-colpo-stordente";
const missile="monaco-deviare-proiettili";
const fist={kind:"attack",id:"x",label:"X",targetMode:"selection",range:"melee",monkWeapon:"unarmed",
  components:[{id:"c1",type:"bludgeoning",formula:"1d6+3"}]};
const bow={...fist,id:"y",label:"Arco",range:"ranged",monkWeapon:undefined,components:[{id:"c1",type:"piercing",formula:"1d8+3"}]};
const turn={order:["t","m"],current:0,round:2};
const card=level=>({characterBuild:[{classId:"monaco",level},{classId:"mago",level:1}],abilityModifiers:{dex:3,wis:3},
  quickActions:[fist],monkEquipment:"martial",classFeaturesConfigured:true,
  enabledClassFeatureIds:[missile,stun,"monaco-colpi-ki-potenziati","monaco-caduta-lenta","monaco-ki","monaco-arti-marziali","monaco-elusione"]});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
async function scene(level=5,original=bow) {
  await reset([token("m",{initiativeCard:card(level),attitude:"pc",hp:32,hpMax:32}),
    token("t",{hp:42,hpMax:42,attitude:"enemy",initiativeCard:{quickActions:[original]}})]);
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":turn});
}
function fall() {
  const operation=zoneFallConditionOperation({targetId:"m",heightText:"15 m",dice:5});
  const deferredEffect=normalizeDeferredEffect(operation.options.deferredEffect);
  const instance={id:"drop",condition:operation.conditionName,active:true,effectId:"zone-fall",deferredEffects:[deferredEffect],
    expiry:{mode:"manual"},manualRemoval:true};
  meta("m").conditions={version:2,instances:[instance]};
  const resolution=buildDeferredEffectResolution({item:items[0],instance,deferredEffect,activationId:"fall-m"});
  return {activationId:"fall-m",resolution,targets:[{id:"m"}]};
}
const balance=()=>meta("m").classFeatureState?.resources?.[ki]?.current;
const runtime=()=>createPcAttackRuntime({api:sdk,refreshLabels:async()=>{},postDamage:async()=>[]});

test("M4 · Caduta Lenta riduce prima delle difese, Prono solo con danno residuo",async()=>{
  await scene(4);
  const notice=fall();
  const plan=damageRoll=>buildReminderResolutionPlan({notice,items,outcome:"confirmed",damageRoll,slowFall:true,
    sceneMetadata:{"com.thebigpicture.initiative/state":turn}});
  assert.equal(plan(23).damage.amount,3);
  assert.equal(plan(12).damage.amount,0);
  assert.ok(!plan(12).operations.some(o=>o.conditionName==="Prono"));
  meta("m").initiativeCard.damageDefenses={resistances:["bludgeoning"]};
  assert.equal(plan(23).damage.amount,1);
  meta("m").initiativeCard=card(3);
  assert.notEqual(plan(23).status,"ready");
  meta("m").initiativeCard=card(4);
  const applied=await resolveReminder({notice,outcome:"confirmed",damageRoll:23,slowFall:true});
  assert.equal(applied.status,"applied",applied.message);
  assert.equal(meta("m").hp,29);
  assert.ok(hasReactionUsed(meta("m").conditions));
  assert.ok(meta("m").conditions.instances.some(c=>c.condition==="Prono"));
  await undo();
  assert.equal(meta("m").hp,32);
  assert.ok(!hasReactionUsed(meta("m").conditions));
  assert.equal(meta("m").conditions.instances[0].id,"drop");
});

test("M4 · Stordente solo su colpo in mischia, spesa anche se il TS Cos riesce",async()=>{
  await scene();
  const hit=(saveOutcome,outcome="hit",action=fist)=>buildPcAttackMutation({sourceItem:items[0],targetItem:items[1],action,
    turnState:{...turn,current:1},outcome,attackInstanceId:"stun",componentAmounts:{c1:4},activations:[{id:stun,saveOutcome}]});
  assert.throws(()=>hit("failed","miss"));
  assert.throws(()=>hit("failed","hit",bow));
  for (const result of ["passed","failed"]) {
    const plan=hit(result);
    const state=plan.options.metadataPatches[0].fields.classFeatureState.value;
    assert.equal(state.resources[ki].current,4);
    const pill=plan.operations.find(op=>op.type==="condition:add-instances")?.instancesByTarget.t[0];
    if (result==="passed") assert.equal(pill,undefined);
    else {
      assert.equal(pill.condition,"Stordito");
      assert.equal(pill.expiry.mode,"turn-end");
      assert.equal(pill.expiry.actor,"source");
      assert.equal(pill.sourceId,"m");
    }
  }
});

test("M4 · solo il pugno dal 6° supera le resistenze non magiche, con deroga del GM",async()=>{
  await scene(5);
  meta("t").initiativeCard={damageDefenses:{resistances:["bludgeoning"]},monster:{source:"5etools",nonmagicalDefenses:{types:["bludgeoning"]}}};
  const hit=(action=fist,reappliedDefenses=[])=>pcAttackPreview({sourceItem:items[0],targetItem:items[1],action,
    outcome:"hit",amounts:{c1:10},reappliedDefenses}).total;
  assert.equal(hit(),5);
  meta("m").initiativeCard=card(6);
  assert.equal(hit(),10);
  assert.equal(hit({...fist,monkWeapon:"weapon"}),5);
  assert.equal(hit(fist,["bludgeoning"]),5);
});

test("M4 · Elusione su un bersaglio, solo TS Des per metà",async()=>{
  await scene(7);
  const hit=(save,outcome)=>pcAttackAreaPreview({sourceItem:items[1],members:[{item:items[0],outcome}],action:{...bow,save,saveDC:14,saveHalf:true},
    amounts:{c1:23}}).total;
  assert.deepEqual([hit("dex","passed"),hit("dex","failed"),hit("con","passed")],[0,11,11]);
  meta("m").initiativeCard=card(6);
  assert.equal(hit("dex","failed"),23);
});

const deflection={featureId:missile,reactionId:"deflect-missiles",reactorId:"m",targetId:"m",amount:12,die:4,catchMissile:true};
const fire=(api,amount=10,reaction=deflection)=>api.executePcAttack({sourceId:"t",targetId:"m",actionId:"y",outcome:"hit",
  attackInstanceId:"arrow",componentAmounts:{c1:amount},damageReactions:[reaction]});

test("M4 · Deviare Proiettili esclude gli incantesimi e controlla il dado e la reazione",async()=>{
  await scene();
  const offered=weaponAttack=>reactionCandidates({trigger:"hit",attackerId:"t",targetIds:["m"],range:"ranged",attackRoll:true,weaponAttack},
    {items,state:turn}).candidates.some(row=>row.reactionId==="deflect-missiles");
  assert.ok(offered(true));
  assert.ok(!offered(false));
  const api=runtime();
  await assert.rejects(fire(api,15,{...deflection,die:11}));
  await fire(api,15);
  assert.equal(meta("m").hp,29);
  assert.ok(hasReactionUsed(meta("m").conditions));
  assert.equal(balance(),undefined);
  assert.ok(!(await api.getPcAttackPresentation("m","")).picker.some(e=>e.actionId.startsWith("missile:")));
  const used=structuredClone(meta("m").conditions.instances);
  const notice=fall();
  meta("m").conditions.instances.push(...used);
  assert.notEqual(buildReminderResolutionPlan({notice,items,outcome:"confirmed",damageRoll:23,slowFall:true,
    sceneMetadata:{"com.thebigpicture.initiative/state":turn}}).status,"ready");
});

test("Regia · freccia fermata, presa esplicita e rilancio sul bersaglio scelto",async t=>{
  await scene();
  const api=runtime(), clips=[];
  items[0].position={x:0,y:0};
  items[1].position={x:300,y:0};
  t.after(sdk.broadcast.onMessage("com.thebigpicture.initiative/embers-matched-visual",({data})=>{
    if(data.spellId===missile) clips.push(...data.layers.map(l=>l.effectId));
  }));
  await fire(api);
  const action=(await api.getPcAttackPresentation("m","")).picker.find(e=>e.actionId.startsWith("missile:"));
  await api.executePcAttack({sourceId:"m",actionId:action.actionId,targetId:"t",outcome:"hit",componentAmounts:{c1:3},attackInstanceId:"return-hit"});
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(clips,["f-monk-presa-A","f-monk-rilancio-A"]);
});

test("M4 · la console ricontrolla tipo, attore, tiro e turno prima di concedere il rilancio",async()=>{
  for (const invalid of [{spellAttack:true},{range:"melee"}]) {
    await scene(5,{...bow,...invalid});
    await assert.rejects(fire(runtime()),/arma a distanza/);
    assert.equal(meta("m").hp,32);
    assert.ok(!hasReactionUsed(meta("m").conditions));
  }
  await scene();
  const api=runtime();
  await assert.rejects(fire(api,8,{...deflection,amount:20}),/d10/);
  await fire(api);
  const action=(await api.getPcAttackPresentation("m","")).picker.find(e=>e.actionId.startsWith("missile:"));
  const {action:shot}=await api.getPcAttackPresentation("m",action.actionId);
  assert.equal(shot.attackBonus,6);
  assert.equal(shot.components[0].formula,"1d6+3");
  assert.deepEqual(shot.rangeFeet,{normal:20,long:60});
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":{...turn,current:1}});
  await assert.rejects(api.executePcAttack({sourceId:"m",actionId:action.actionId,targetId:"t",outcome:"miss",
    attackInstanceId:"late"}),/Rilancio/);
  assert.equal(balance(),undefined);
});

test("M4 · il rilancio richiede la presa, costa un ki al tiro e non una seconda reazione",async()=>{
  for (const catchMissile of [false,true]) {
    await scene();
    const api=runtime();
    await fire(api,10,{...deflection,catchMissile});
    assert.equal(meta("m").hp,32);
    assert.equal(balance(),undefined);
    const ready=async()=> (await api.getPcAttackPresentation("m","")).picker.find(e=>e.actionId.startsWith("missile:"));
    const action=await ready();
    assert.equal(!!action,catchMissile);
    if(!action) continue;
    const request={sourceId:"m",targetId:"t",actionId:action.actionId,outcome:"miss",attackInstanceId:"return"};
    const before=meta("m").conditions.instances.length;
    await api.executePcAttack(request);
    assert.equal(balance(),4);
    assert.equal(meta("m").conditions.instances.length,before-1);
    assert.ok(hasReactionUsed(meta("m").conditions));
    assert.equal(await ready(),undefined);
    await assert.rejects(api.executePcAttack({...request,attackInstanceId:"again"}));
    await undo();
    assert.equal(balance(),undefined);
    assert.ok(await ready());
  }
});
