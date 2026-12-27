import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,apply,damage,meta,items,sdk,history,META_KEY} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const oath="paladino-giuramento-di-conquista",presence=oath+"-incanalare-divinita-presenza-conquistatrice";
const channel="paladino-incanalare-divinita-usi";
const turn={order:["p","a","b"],current:0,round:1};
const card=level=>({characterBuild:[{classId:"paladino",subclassId:oath,level}],abilityModifiers:{cha:3}});
async function setup(level=7) {
  await reset([token("p",{attitude:"pc",inInitiative:true,initiativeCard:card(level)}),
    token("a",{inInitiative:true}),token("b",{inInitiative:true})]);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
}
const fear=(targetIds,mode="failed-targets")=>activateClassFeature({sourceId:"p",featureId:presence,targetIds,mode});
const scared=id=>meta(id).conditions?.instances?.find(i=>i.effectId===presence);
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("P7a · Presenza Conquistatrice spende l’azione e un uso anche senza fallimenti",async()=>{
  await setup();
  await fear([],"no-targets");
  assert.equal(meta("p").pcAttackState.monkTurn.actionFeature,presence);
  assert.equal(meta("p").classFeatureState.resources[channel].current,0);
  assert.ok(!scared("a") && !scared("p") && !meta("p").classFeatureState.instances.length);
  await undo();
  assert.ok(!meta("p").pcAttackState && !meta("p").classFeatureState?.resources?.[channel]);
});

test("P7a · Presenza verifica le immunità e permette un TS a fine turno per ciascun bersaglio",async()=>{
  await setup();
  meta("b").initiativeCard={monster:{conditionImmunities:["Spaventato"]}};
  await assert.rejects(fear(["a","b"]),/immune/i);
  assert.ok(!scared("a") && !meta("p").pcAttackState);
  delete meta("b").initiativeCard;
  await fear(["a","b"]);
  for (const id of ["a","b"]) {
    assert.equal(scared(id).saveReminder.dc,14);
    assert.equal(scared(id).saveReminder.timing,"turn-end");
    assert.equal(scared(id).sourceId,"p");
  }
  await apply([{type:"condition:remove-instances",removals:[{itemId:"a",instanceId:scared("a").id}]}],{operationId:"save-a"});
  assert.ok(!scared("a") && scared("b"));
  await undo();
  assert.ok(scared("a") && scared("b"));
});

const auraId=oath+"-aura-di-conquista";
const {CLASS_FEATURE_BY_ID}=await import("../src/classFeatureCatalog.js");
const {collectActiveClassFeatureAuras,classFeatureAuraTargetIds,classFeatureAuraIsPassive,classFeatureAuraEndsOnSourceCondition,
  classFeatureAuraMembershipPlan,CLASS_FEATURE_AURA_META_KEY}=await import("../src/classFeatureAuraCore.js");
const {buildCircleArea}=await import("../src/aoeGeometryCore.js");
const {planClassFeatureAuraReminder}=await import("../src/classFeatureAuraReminderCore.js");
const {buildReminderResolutionPlan}=await import("../src/reminderResolutionCore.js");

test("P7b · la velocità si azzera solo se si teme il Paladino, finché la paura è attiva",async()=>{
  for (const [level,radius] of [[7,3],[17,3],[18,9]]) {
    await setup(level);
    await fear(["a","b"]);
    scared("b").sourceId="altro";
    await activateClassFeature({sourceId:"p",featureId:auraId});
    const build=[...card(level).characterBuild,{classId:"guerriero",level:20-level}];
    const [aura]=collectActiveClassFeatureAuras(items,{metaKey:META_KEY,featureById:CLASS_FEATURE_BY_ID,
      currentRound:1,characterBuildBySourceId:new Map([["p",build]])});
    assert.equal(aura.radiusMeters,radius);
    assert.ok(classFeatureAuraIsPassive(aura));
    assert.ok(classFeatureAuraEndsOnSourceCondition(aura,[{name:"Stordito"}]));
    const targets=()=>classFeatureAuraTargetIds({aura,metaKey:META_KEY,
      area:buildCircleArea({x:0,y:0},{x:radius,y:0},1,{x:0,y:0}),
      candidates:items.map(item=>({item,bounds:{min:{x:1,y:0},max:{x:2,y:1}}}))});
    assert.deepEqual(targets(),["a"]);
    const plan=classFeatureAuraMembershipPlan({aura,items:items,desiredTargetIds:targets(),metaKey:META_KEY});
    await apply(plan.operations,{operationId:"aura"});
    const effect=meta("a").conditions.instances.find(c=>c.effectId===auraId+":area");
    const {resolveMovementProfile}=await import("../src/movementProfileCore.js");
    assert.equal(resolveMovementProfile(9,[effect],["longstrider"]).speedMeters,0);
    const remind=(current,runtime,prior=[])=>planClassFeatureAuraReminder({aura,desiredTargetIds:targets(),
      auraItem:{id:"zone",metadata:{[CLASS_FEATURE_AURA_META_KEY]:{triggerRuntime:runtime}}},
      itemsById:new Map(items.map(t=>[t.id,t])),areaPosition:{x:0,y:0},initiativeState:{...turn,current},
      priorConquestTargets:prior});
    const initial=remind(0);
    const start=remind(1,initial.runtime);
    assert.equal(start.notices.length,1);
    const [notice]=start.notices;
    const points=Math.floor(level/2);
    assert.equal(notice.resolution.activation.resolutionData.suggestedAmount,points);
    assert.equal(remind(1,start.runtime).notices.length,0);
    assert.equal(remind(1,initial.runtime,["a"]).notices.length,0);
    const zone={id:"zone",metadata:{[CLASS_FEATURE_AURA_META_KEY]:{triggerRuntime:start.runtime}}};
    meta("a").initiativeCard={damageDefenses:{resistances:["psychic"]}};
    const result=buildReminderResolutionPlan({notice,items:[zone,...items],outcome:"confirmed",damageRoll:points});
    assert.equal(result.status,"ready");
    assert.equal(result.hpChange.after,meta("a").hp-Math.floor(points/2));
    meta("a").conditions.instances.push({effectId:"paladino-aura-di-coraggio:area",mechanics:{conditionImmunities:["Spaventato"]}});
    assert.deepEqual(targets(),[]);
    meta("a").conditions.instances.pop();
    assert.deepEqual(targets(),["a"]);
    scared("a").active=false;
    assert.deepEqual(targets(),[]);
  }
});

test("P7c · Intimorire Sprezzante si risolve nel colpo a distanza, anche se critico e con resistenza",async()=>{
  await setup(15);
  await assert.rejects(activateClassFeature({sourceId:"p",featureId:oath+"-intimorire-sprezzante"}),/ritorsione/);
  meta("a").attitude="pc";
  meta("a").initiativeCard={damageDefenses:{resistances:["psychic"]},
    quickActions:[{id:"arrow",kind:"attack",targetMode:"selection",label:"Freccia",range:"ranged",
      attackBonus:7,components:[{type:"piercing",formula:"1d8+4"}]}]};
  await sdk.scene.setMetadata({[ID+"/state"]:{...turn,current:1}});
  const {createPcAttackRuntime}=await import("../src/pcAttackExecution.js");
  const visuals=[];
  const attacks=createPcAttackRuntime({postDamage:async()=>[],refreshLabels:async()=>{},emitFeature:async v=>visuals.push(v)});
  const {sceneIdentity}=await attacks.getPcAttackPresentation("a","arrow");
  const strike=outcome=>attacks.executePcAttack({sourceId:"a",targetId:"p",actionId:"arrow",sceneIdentity,
    attackInstanceId:"rebuke-"+outcome,outcome,componentAmounts:outcome==="miss"?{}:{c1:8}});
  await strike("miss");
  assert.equal(meta("a").hp,300);
  const result=await strike("critical");
  assert.equal(result.attackDamage,8);
  assert.equal(meta("a").hp,299);
  assert.equal(meta("p").hp,292);
  assert.ok(result.followUps.some(t=>t.includes("Intimorire Sprezzante") && t.includes("1 danno psichico")));
  assert.equal((await strike("critical")).duplicate,true);
  assert.deepEqual(visuals.filter(v=>v.featureId===oath+"-intimorire-sprezzante").map(v=>[v.casterId,v.targetIds]),[["p",["a"]]]);
  assert.equal(meta("a").hp,299);
  await undo();
  assert.equal(meta("a").hp,300);
  assert.equal(meta("p").hp,300);
});

test("P7d · Conquistatore Invincibile spende l’azione, concede il terzo attacco e abbassa la soglia solo in mischia",async()=>{
  const {monkAttackLimit,monkAttackChoices}=await import("../src/monkTurn.js");
  const {weaponCritical}=await import("../src/fighterCore.js");
  const {buildPcAttackMutation}=await import("../src/pcAttackCore.js");
  const {runEffectsMutation,requireAppliedEffectsMutation}=await import("../src/effectsMutations.js");
  const action={id:"blade",kind:"attack",targetMode:"selection",label:"Spada",range:"melee",components:[{id:"c1",formula:"1d8+3",type:"slashing"}]};
  const featureId=oath+"-conquistatore-invincibile";
  const conquer=()=>activateClassFeature({sourceId:"p",featureId});
  const canAttack=state=>monkAttackChoices(items[0],state,action,items[1]).some(c=>c.id==="attack");
  await setup(20);
  assert.equal(weaponCritical(items[0],action),20);
  await conquer();
  assert.ok(!canAttack(turn));
  assert.equal(meta("p").classFeatureState.resources[featureId+"-usi"].current,0);
  assert.equal(monkAttackLimit(card(20),items[0]),3);
  assert.equal(weaponCritical(items[0],action),19);
  for (const patch of [{range:"ranged"},{spellAttack:true},{spell:{}},{cantrip:{}},{save:{}}])
    assert.equal(weaponCritical(items[0],{...action,...patch}),20);
  await undo();
  assert.ok(canAttack(turn));
  assert.equal(monkAttackLimit(card(20),items[0]),2);
  assert.equal(weaponCritical(items[0],action),20);
  await conquer();
  const next={...turn,round:2};
  await sdk.scene.setMetadata({[ID+"/state"]:next});
  for (let i=1;i<=3;i++) {
    assert.ok(canAttack(next));
    const plan=buildPcAttackMutation({sourceItem:items[0],targetItem:items[1],turnState:next,
      action,monkMode:"attack",outcome:"miss",componentAmounts:{},attackInstanceId:"conquer-"+i});
    requireAppliedEffectsMutation(await runEffectsMutation(plan.operations,plan.options));
  }
  assert.ok(!canAttack(next));
  await undo();
  assert.ok(canAttack(next));
});
