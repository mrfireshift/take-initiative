import test from "node:test";
import assert from "node:assert/strict";
import {cleanup,token,reset,sdk,items,META_KEY as key} from "../test-support/sharedHpHarness.js";
const {monkAttackChoices}=await import("../src/monkTurn.js");
const {buildPcAttackMutation,pcAttackPreview}=await import("../src/pcAttackCore.js");
const {reactionCandidates}=await import("../src/reactionCandidatesCore.js");
test.after(cleanup);
const bow={id:"bow",kind:"attack",label:"Arco",range:"ranged",components:[{type:"piercing",formula:"1d8+3"}]};
const profile=(subclassId,level,extra={})=>({characterBuild:[{classId:"ranger-revised",level,subclassId}],abilityModifiers:{dex:3,wis:2},quickActions:[bow],...extra});
const state={order:["r","t","u"],round:1,current:0};
function scene(card) {
  return {sourceItem:token("r",{attitude:"pc",inInitiative:true,initiativeCard:card}),targetItem:token("t",{hp:50,hpMax:50}),
    action:bow,turnState:{...state},outcome:"hit",componentAmounts:{c1:7},amounts:{c1:7},attackInstanceId:"shot"};
}
const choices=s=>monkAttackChoices(s.sourceItem,s.turnState,s.action,s.targetItem).map(c=>c.id);
function shoot(s,monkMode,options={}) {
  const result=buildPcAttackMutation({...s,monkMode,...options});
  s.sourceItem.metadata[key].pcAttackState=result.options.metadataPatches.find(p=>p.id==="r").fields.pcAttackState.value;
  return result;
}

import {UA_HUNTER as h,hordeDistance} from "../src/rangerHunter.js";
import {escapeHorde,steelWill,hunterDefenseOperations} from "../src/rangerHunterDefense.js";
import {actorHasEvasion} from "../src/damageDefensesCore.js";
const prey="preda-del-cacciatore-",tactic="tattiche-difensive-",superior="difesa-superiore-del-cacciatore-";
const build=(choice,level=15)=>profile(h,level,{classFeaturesConfigured:true,enabledClassFeatureIds:[h+"-"+choice,h+"-attacco-extra"]});
test("RR6 · Preda, colossi feriti, orda e taglia del gigante",async()=>{
  const col=scene(build(prey+"sterminatore-di-colossi"));
  const {pcAttackRiderOptions}=await import("../src/pcAttackCore.js");
  col.targetItem.metadata[key].hp=40;
  assert.ok(pcAttackRiderOptions(col).some(o=>o.id===h+"-"+prey+"sterminatore-di-colossi"));
  const s=scene(build(prey+"devastatore-dell-orda",3));
  shoot(s,"attack");
  assert.ok(!choices(s).includes("horde"));
  s.targetItem=token("u",{hp:40});
  assert.ok(choices(s).includes("horde"));
  assert.throws(()=>hordeDistance(s.sourceItem,{},s.targetItem,bow,()=>2,()=>1),/1,5/);
  shoot(s,"horde");
  assert.ok(!choices(s).includes("horde"));
  const giant=scene(build(prey+"uccisore-di-giganti",3));
  giant.turnState.current=1;
  assert.ok(choices(giant).includes("giant-killer"));
  giant.targetItem.metadata[key].initiativeCard={monster:{tokenSize:"medium"}};
  assert.ok(!choices(giant).includes("giant-killer"));
});
test("RR6 · le tre tattiche e soglie",()=>{
  const r=(choice,l)=>scene(build(tactic+choice,l)).sourceItem;
  assert.ok(escapeHorde(r("sfuggire-all-orda",7)));
  assert.ok(!escapeHorde(r("sfuggire-all-orda",6)));
  assert.ok(steelWill(r("volonta-di-acciaio").metadata[key]));
  const [op]=hunterDefenseOperations(token("a",{}),r("difesa-dal-multiattacco"),{actorId:"a"},"hit","x");
  assert.equal(op.options.mechanics.hunterDefense,"a");
  assert.equal(op.options.expiry.mode,"turn-end");
});
test("RR6 · Raffica e Turbinante con bersagli distinti, azione registrata UA",()=>{
  for (const [mode,option] of [["volley","raffica"],["whirlwind","attacco-turbinante"]]) {
    const s=scene(build("multiattacco-"+option,11));
    if(mode==="whirlwind") {
      s.action={...bow,range:"melee"};
      s.sourceItem.metadata[key].initiativeCard.quickActions=[s.action];
    }
    assert.ok(choices(s).includes(mode));
    shoot(s,mode,{volleyCenter:{x:1,y:2}});
    assert.ok(!choices(s).includes(mode));
    assert.equal(s.sourceItem.metadata[key].pcAttackState.monkTurn.actionFeature,h+"-multiattacco-"+option);
    s.targetItem=token("u",{hp:30});
    assert.ok(choices(s).includes(mode));
  }
});
test("RR6 · Elusione, Opporsi alla Marea e Schivata Prodigiosa",()=>{
  assert.equal(actorHasEvasion(build(superior+"elusione")),true);
  for(const [option,trigger,id] of [["opporsi-alla-marea","miss","stand-against-the-tide"],["schivata-prodigiosa","hit","uncanny-dodge"]]){
    const s=scene(build(superior+option));
    s.targetItem.metadata[key].attitude="enemy";
    const ctx={items:[s.sourceItem,s.targetItem,token("u",{attitude:"pc"})],state:{...state,current:1},distance:()=>1};
    assert.ok(reactionCandidates({trigger,attackerId:"t",targetIds:["r"],range:"melee",attackRoll:true},ctx).candidates.some(c=>c.reactionId===id));
  }
});
