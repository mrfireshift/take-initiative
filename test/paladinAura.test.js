import test from "node:test";
import assert from "node:assert/strict";
import {ID} from "../src/constants.js";
import {CLASS_FEATURE_CATALOG} from "../src/classFeatureCatalog.js";
import {collectActiveClassFeatureAuras,classFeatureAuraMembershipPlan} from "../src/classFeatureAuraCore.js";
import {pcAttackTargetSaveBonus,pcAttackTargetConditionImmune} from "../src/pcAttackCore.js";
import {buildEffectsMutationPlan} from "../src/effectsMutationCore.js";
import {hasEffectiveCondition} from "../src/conditionRulesCore.js";
import {concentrationSaveWarningsForItems} from "../src/concentrationSaveReminderCore.js";

const metaKey=ID+"/meta";
const featureById=new Map(CLASS_FEATURE_CATALOG.features.map(f=>[f.id,f]));
function membership(cha,kind="protezione",id="pal",conditions=[]) {
  const instance={featureId:kind==="devozione"?"paladino-giuramento-di-devozione-aura-di-devozione":"paladino-aura-di-"+kind,instanceId:id+"-aura",sourceId:id,targetIds:[id],startedRound:1};
  const source={id,metadata:{[metaKey]:{classFeatureState:{instances:[instance]},initiativeCard:{abilityModifiers:{cha}}}}};
  const [aura]=collectActiveClassFeatureAuras([source],{metaKey,featureById,currentRound:1});
  return classFeatureAuraMembershipPlan({aura,items:[source,ally(conditions)],desiredTargetIds:["ally"],metaKey}).operations;
}
const ally=conditions=>({id:"ally",name:"Alleato",metadata:{[metaKey]:{
  hp:12,hpMax:12,conditions:{instances:conditions},initiativeCard:{savingThrows:{con:3,wis:0}},
  [ID+"/concentration"]:{anatema:{name:"Anatema",instanceId:"bane"}},
}}});
function effects(operations,conditions=[]) {
  const plan=buildEffectsMutationPlan([{id:"ally",conditions,spells:[],concentrations:{}}],operations.map((op,i)=>({...op,instanceIds:{ally:"instance-"+i},createdAt:100})));
  return plan.states.find(s=>s.id==="ally").conditions;
}

test("P4 · due fonti, conta la più forte anche a concentrazione e resta l’altra quando esce",()=>{
  const both=effects([...membership(2),...membership(4,"protezione","other")]);
  assert.equal(both.length,2);
  assert.equal(pcAttackTargetSaveBonus(ally(both),"con"),7);
  assert.equal(pcAttackTargetSaveBonus(ally(both),"wis"),4);
  assert.equal(pcAttackTargetSaveBonus(ally(both),"str"),null);
  const [warning]=concentrationSaveWarningsForItems({items:[ally(both)],changes:[{itemId:"ally",damage:3}],eventId:"p4"});
  assert.match(JSON.stringify(warning),/bonus":7/);
  assert.equal(pcAttackTargetSaveBonus(ally(both.filter(c=>c.sourceId==="pal")),"con"),5);
});

test("P4 · Carisma negativo, ignoto e modificato con bersaglio fermo",()=>{
  const first=effects(membership(-1));
  assert.equal(pcAttackTargetSaveBonus(ally(first),"con"),4);
  assert.deepEqual(membership(-1,"protezione","pal",first),[]);
  const updated=effects(membership(3,"protezione","pal",first),first);
  assert.equal(updated.length,1);
  assert.equal(pcAttackTargetSaveBonus(ally(updated),"con"),6);
  assert.equal(pcAttackTargetSaveBonus(ally(effects(membership(null))),"con"),3);
});

test("P4 · Coraggio ferma una nuova paura e sospende quella preesistente senza cancellarla",()=>{
  const fear={id:"fear",active:true,condition:"Spaventato",expiry:{mode:"manual"}};
  const inside=effects(membership(2,"coraggio"),[fear]);
  assert.ok(pcAttackTargetConditionImmune(ally(inside),"Spaventato"));
  assert.equal(hasEffectiveCondition(inside,"Spaventato"),false);
  assert.equal(hasEffectiveCondition(inside.filter(c=>c.id==="fear"),"Spaventato"),true);
  const blocked=effects([...membership(2,"coraggio"),{type:"condition:add",targetIds:["ally"],conditionName:"Spaventato"}]);
  assert.ok(!blocked.some(c=>c.condition==="Spaventato"));
});

test("P5a · Devozione sospende il fascino e lascia intatte le altre condizioni",()=>{
  const existing=[{id:"charm",active:true,condition:"Affascinato"},{id:"fear",active:true,condition:"Spaventato"}];
  const inside=effects(membership(3,"devozione"),existing);
  assert.ok(pcAttackTargetConditionImmune(ally(inside),"Affascinato"));
  assert.equal(hasEffectiveCondition(inside,"Affascinato"),false);
  assert.equal(hasEffectiveCondition(inside,"Spaventato"),true);
  assert.equal(hasEffectiveCondition(inside.filter(c=>c.id==="charm"),"Affascinato"),true);
});
