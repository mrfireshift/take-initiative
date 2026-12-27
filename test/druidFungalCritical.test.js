import test from "node:test";
import assert from "node:assert/strict";
import {pcAttackPreview,buildPcAttackMutation} from "../src/pcAttackCore.js";
import {pcAttackTargetNotes} from "../src/pcAttackTurnActionCore.js";
const key="com.thebigpicture.initiative/meta";
const creature=(id,card)=>({id,name:id,layer:"CHARACTER",type:"IMAGE",metadata:{[key]:{
  hp:120,hpMax:120,inInitiative:true,attitude:id==="r"?"pc":"enemy",initiativeCard:card,
}}});
const rogue=level=>creature("r",{characterBuild:[{classId:"ladro",level,subclassId:"ladro-assassino"}],abilityModifiers:{dex:4}});
const action={id:"arma",kind:"attack",label:"Pugnale",range:"melee",sneakWeapon:"finesse",
  components:[{id:"c1",type:"piercing",formula:"1d4+4"}]};
const targetItem=creature("t",{}), turnState={order:["r","t"],round:1,current:0};
const assassin={targetId:"t",turnKey:"1:0:r",actionId:"arma",spellId:"",save:"failed"};
const base={action,sourceItem:rogue(17),targetItem,turnState,assassin,componentAmounts:{c1:7},amounts:{c1:7},
  outcome:"critical",attackInstanceId:"ambush"};
import { fungalCriticalGuard } from "../src/druidFungalBody.js";
const druid=(level=14,conditions=[])=>{
  const item=creature("t",{characterBuild:[{classId:"druido",subclassId:"druido-circolo-delle-spore",level}]});
  item.metadata[key].conditions={instances:conditions};
  return item;
};
test("DR7b · il critico già dichiarato deve essere ricalcolato con dadi normali",()=>{
  const args={...base,assassin:null,targetItem:druid()};
  assert.match(pcAttackPreview(args).blocker,/Corpo Fungino/);
  assert.throws(()=>buildPcAttackMutation(args),/Corpo Fungino/);
  assert.equal(pcAttackPreview({...args,outcome:"hit"}).total,7);
  assert.equal(buildPcAttackMutation({...args,outcome:"hit"}).change.afterHP,113);
});
test("DR7b · l’incapacità anche indiretta consente il critico, il veleno non c’entra",()=>{
  for (const condition of ["Incapacitato","Paralizzato","Stordito","Privo di sensi"]) {
    const targetItem=druid(14,[{condition,active:true}]);
    assert.ok(!fungalCriticalGuard(targetItem));
    assert.equal(pcAttackPreview({...base,targetItem,assassin:null}).total,7);
  }
  assert.ok(fungalCriticalGuard(druid(14,[{condition:"Stordito",active:false}])));
  assert.ok(!fungalCriticalGuard(druid(13)));
  const disabled=druid();
  Object.assign(disabled.metadata[key].initiativeCard,{classFeaturesConfigured:true,enabledClassFeatureIds:[]});
  assert.ok(!fungalCriticalGuard(disabled));
});
test("DR7b · Colpo Mortale raddoppia il danno anche quando il critico di Assassinare diventa normale",()=>{
  const args={...base,assassin:{...assassin,negated:true},outcome:"hit",targetItem:druid()};
  assert.equal(pcAttackPreview(args).total,14);
  assert.equal(buildPcAttackMutation(args).change.afterHP,106);
});
