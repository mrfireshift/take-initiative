import test from "node:test";
import assert from "node:assert/strict";
import { reset,token,cleanup,items,meta,sdk } from "../test-support/sharedHpHarness.js";
import { getAvailableClassFeatures } from "../src/classFeatureCatalog.js";
import { classChoiceStatus } from "../src/classChoiceCore.js";
import { movementReactionEvents } from "../src/opportunityAttackCore.js";
import { reactionCandidates } from "../src/reactionCandidatesCore.js";
import { MANEUVER, SUPERIORITY, adjustedRoll } from "../src/battleMaster.js";
const { buildPcAttackMutation, pcAttackActivationOptions }=await import("../src/pcAttackCore.js");
const { createPcAttackRuntime }=await import("../src/pcAttackExecution.js");
test.after(cleanup);
const move=name=>MANEUVER+"-"+name;
const own={round:1,current:0,order:["f","t"]};
const other={...own,current:1};
const sword={id:"x",kind:"attack",targetMode:"selection",label:"Spada",range:"melee",components:[{id:"c1",type:"slashing",formula:"1d8+4"}]};
const build=[{classId:"guerriero",level:5,subclassId:"guerriero-maestro-di-battaglia"}];
const fighter=(names,extra={})=>token("f",{initiativeCard:{characterBuild:build,classFeaturesConfigured:true,
  enabledClassFeatureIds:[MANEUVER,...names.map(move)],quickActions:[sword]},attitude:"pc",hp:42,hpMax:50,...extra});
const foe=token("t",{attitude:"enemy",hp:60,hpMax:60});
function plan(name,request={},extra={}) {
  return buildPcAttackMutation({sourceItem:fighter([name]),targetItem:foe,action:sword,
    attackInstanceId:"move-"+name,turnState:own,activations:[{id:move(name),...request}],outcome:"miss",...extra});
}
const patch=plan=>plan.options.metadataPatches.find(p=>p.id==="f").fields;
test("G4b · Attacco Preciso e Colpo Guidato correggono il totale senza cambiare il d20",()=>{
  assert.equal(adjustedRoll("13","+1d10","6"),19);
  assert.equal(adjustedRoll("13","+1d6","7"),null);
  assert.equal(adjustedRoll("13","+10",""),23);
  assert.equal(adjustedRoll("13","-5",""),8);
  assert.equal(adjustedRoll("","+1d12","2"),null);
});
test("G4b · sette manovre di Tasha nello stesso gruppo di scelte",()=>{
  const all=getAvailableClassFeatures(build).filter(f=>f.parentFeatureId===MANEUVER);
  assert.equal(all.filter(f=>f.source==="tasha").length,7);
  assert.equal(all.length,23);
  const choice=classChoiceStatus({characterBuild:build,enabledClassFeatureIds:[MANEUVER,...all.map(f=>f.id)]}).get(MANEUVER);
  assert.equal(choice.limit,3);
  assert.equal(choice.count,23);
});
test("G4b · Finta e Affondo prima del tiro, anche quando si manca",()=>{
  for (const id of ["attacco-con-finta","attacco-con-affondo","replica","brace","quick-toss"]) {
    const reaction=["replica","brace"].includes(id);
    const result=plan(id,{}, {turnState:reaction?other:own,action:id==="quick-toss"?{...sword,range:"ranged"}:sword});
    assert.equal(patch(result).classFeatureState.value.resources[SUPERIORITY].current,3);
    assert.equal(result.change,null);
    if (["attacco-con-finta","quick-toss"].includes(id)) assert.ok(patch(result).pcAttackState.value.monkTurn.bonus);
  }
  assert.throws(()=>plan("attacco-con-finta",{},{sourceItem:fighter(["attacco-con-finta"],{
    pcAttackState:{monkTurn:{turnKey:"1:0:f",bonus:"windHeal",attacks:0}}})}),/bonus/);
});
test("G4b · Colpo Afferrante usa un’azione bonus, la prova non aumenta i danni",()=>{
  const args={outcome:"hit",componentAmounts:{c1:6},monkMode:"attack"};
  const result=plan("grappling-strike",{choice:"held"},args);
  assert.equal(result.change.afterHP,54);
  assert.equal(result.operations.find(op=>op.conditionName==="Afferrato").options.sourceId,"f");
  assert.equal(patch(result).pcAttackState.value.monkTurn.attacks,1);
  assert.ok(patch(result).pcAttackState.value.monkTurn.bonus);
  assert.ok(!plan("grappling-strike",{choice:"free"},args).operations.some(op=>op.conditionName==="Afferrato"));
  assert.throws(()=>plan("grappling-strike",{},args),/scegli/);
});
test("G4b · Brace all’ingresso in portata anche sotto Disimpegno, un’unica reazione",async()=>{
  const mover=token("t",{attitude:"enemy",hp:60,hpMax:60,conditions:{instances:[{condition:"Disimpegno",active:true}]}});
  const actor=fighter(["brace"]);
  const events=movementReactionEvents({mover,others:[actor],path:[{x:3,y:0},{x:1.5,y:0}],distance:(_r,t)=>t.position.x});
  const reactions=events.flatMap(event=>reactionCandidates(event,{state:other,items:[mover,actor],options:{triggers:{move:true}}}).candidates);
  assert.deepEqual(reactions.map(r=>r.featureId),[move("brace")]);
  await reset([actor,mover]);
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":other});
  const runtime=createPcAttackRuntime({postDamage:async()=>[],refreshLabels:async()=>{}});
  const {sceneIdentity}=await runtime.getPcAttackPresentation("f","x");
  await runtime.executePcAttack({sourceId:"f",actionId:"x",attackInstanceId:"brace",sceneIdentity,targetId:"t",outcome:"miss",activations:[{id:move("brace")}]});
  assert.equal(meta("f").conditions.instances.filter(c=>c.condition==="Reazione usata").length,1);
  const option=pcAttackActivationOptions({action:sword,sourceItem:items[0],targetItem:items[1],turnState:other}).find(o=>o.id===move("brace"));
  assert.equal(option.available,false);
});
test("G4b · Attacco con Spinta controlla la distanza prima del comando",()=>{
  const args={outcome:"hit",componentAmounts:{c1:6}};
  const use=pushMeters=>plan("attacco-con-spinta",{type:"slashing",amount:5,saveOutcome:"failed",pushMeters},args);
  assert.throws(()=>use(6),/4,5/);
  assert.equal(use(4.5).change.afterHP,49);
});
