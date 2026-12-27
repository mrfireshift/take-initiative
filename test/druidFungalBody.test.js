import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,items,apply} from "../test-support/sharedHpHarness.js";
const FUNGAL_BODY="druido-circolo-delle-spore-corpo-fungino";
const {pcAttackTargetConditionImmune}=await import("../src/pcAttackCore.js");
const {creatureConditionImmunities}=await import("../src/damageDefensesCore.js");
test.after(cleanup);
const spores="druido-circolo-delle-spore";
const card=(level,subclassId=spores)=>({characterBuild:[{classId:"druido",level,subclassId},{classId:"mago",level:20-level}]});
const immunity=["Accecato","Assordato","Spaventato","Avvelenato"];
test("DR7a · Corpo Fungino si attiva al 14° di classe e si può escludere",()=>{
  assert.deepEqual(creatureConditionImmunities(card(13)),[]);
  assert.deepEqual(creatureConditionImmunities(card(14)),immunity);
  assert.deepEqual(creatureConditionImmunities(card(14,"druido-circolo-della-luna")),[]);
  const disabled={...card(14),classFeaturesConfigured:true,enabledClassFeatureIds:[]};
  assert.deepEqual(creatureConditionImmunities(disabled),[]);
  assert.deepEqual(creatureConditionImmunities({...disabled,enabledClassFeatureIds:[FUNGAL_BODY]}),immunity);
});
test("DR7a · menu condizioni e console rispettano tutte e quattro le immunità anche se stordito",async()=>{
  await reset([token("d",{initiativeCard:card(14),conditions:{instances:[{id:"stun",condition:"Stordito",active:true}]}}),
    token("other",{initiativeCard:card(13)})]);
  for (const name of immunity) {
    assert.equal(pcAttackTargetConditionImmune(items[0],name),true);
    assert.equal(pcAttackTargetConditionImmune(items[1],name),false);
  }
  assert.equal(pcAttackTargetConditionImmune(items[0],"Affascinato"),false);
  await apply([...immunity,"Affascinato"].map(conditionName=>({type:"condition:add",conditionName,targetIds:["d","other"],options:{type:"manual"}})));
  const list=id=>meta(id).conditions.instances.map(i=>i.condition);
  assert.deepEqual(list("d").sort(),["Affascinato","Stordito"]);
  assert.deepEqual(list("other").sort(),[...immunity,"Affascinato"].sort());
});
