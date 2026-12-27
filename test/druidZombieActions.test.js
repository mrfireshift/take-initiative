import test from "node:test";
import assert from "node:assert/strict";
import {ID} from "../src/constants.js";
import {INFEST} from "../src/druidOptions.js";
import {spellGrantedActionsForItem} from "../src/spellGrantedActionsCore.js";
import {monkAttackPlan} from "../src/monkTurn.js";
import {pcTurnActionBlocker} from "../src/pcAttackTurnActionCore.js";
import {pcManeuverBlocker} from "../src/pcAttackManeuverCore.js";
import {pcAttackPreview,buildPcAttackMutation} from "../src/pcAttackCore.js";
const key=ID+"/meta";
const turnState={order:["d","z","b"],round:1,current:1};
function actors(){
  const slam={id:"slam",label:"Schianto",kind:"attack",range:"melee",attackBonus:3,components:[{id:"slam",type:"bludgeoning",formula:"1d6+1"}]};
  const form={type:"undead",name:"Zombi",actions:[slam]};
  const effect={active:true,effectId:INFEST,id:"anim",sourceId:"d",mechanics:{transformation:{form,kind:"monster-form"}}};
  const sourceItem={id:"z",name:"Sergente",type:"IMAGE",layer:"CHARACTER",metadata:{[key]:{hp:1,hpMax:22,conditions:{instances:[effect]}}}};
  const targetItem={id:"b",name:"Nemico",type:"IMAGE",layer:"CHARACTER",metadata:{[key]:{hp:12,hpMax:12}}};
  const action=spellGrantedActionsForItem(sourceItem)[0];
  return {sourceItem,targetItem,turnState,action,outcome:"miss",attackInstanceId:"slam-1"};
}
test("DR7i4 · uno Schianto anche se manca, nuovo attacco al turno successivo",()=>{
  const args=actors(),{sourceItem,action}=args;
  assert.ok(action);
  const plan=monkAttackPlan(sourceItem,turnState,action,"");
  assert.equal(plan.next?.attacks,1);
  assert.doesNotThrow(()=>buildPcAttackMutation(args));
  sourceItem.metadata[key].pcAttackState={monkTurn:plan.next};
  assert.match(pcAttackPreview(args).blocker,/Schianto/);
  assert.throws(()=>buildPcAttackMutation(args),/Schianto/);
  assert.equal(monkAttackPlan(sourceItem,{...turnState,round:2},action,"").next?.attacks,1);
  assert.equal(monkAttackPlan(sourceItem,{...turnState,current:2},action,"",true).next,undefined);
});
test("DR7i4 · niente azioni generiche, manovre o armi della creatura originale",()=>{
  const args=actors(),{sourceItem,action}=args;
  assert.match(pcTurnActionBlocker({...args,kind:"dash"}),/Schianto/);
  assert.match(pcManeuverBlocker({...args,kind:"shove"}),/Schianto/);
  assert.match(monkAttackPlan(sourceItem,turnState,{...action,id:"old-slam"},"").reason,/Schianto/);
  sourceItem.metadata[key].conditions.instances[0].active=false;
  assert.ok(!pcTurnActionBlocker({...args,kind:"dash"}));
  assert.ok(!monkAttackPlan(sourceItem,turnState,action,"").next);
});
