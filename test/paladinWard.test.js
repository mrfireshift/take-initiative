import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,apply,meta,META_KEY} from "../test-support/sharedHpHarness.js";
const {totemAttackNotes,pcAttackTargetConditionImmune}=await import("../src/pcAttackCore.js");
const {planEffectSaveReminderNotices}=await import("../src/effectSaveReminderCore.js");
test.after(cleanup);
const oath="paladino-giuramento-di-devozione";
const pal=(level=15,more={})=>token("p",{attitude:"pc",initiativeCard:{characterBuild:[{classId:"paladino",subclassId:oath,level}],...more}});
const attacker=creatureType=>token("m",{attitude:"enemy",creatureType});
const hint=(source,target)=>totemAttackNotes(source,target,"ranged").join(" ");

test("P5b · Purezza di Spirito dal 15° copre i sei tipi e le tre condizioni, senza estendersi a ogni effetto",()=>{
  for (const type of ["aberration","celestiale","elemental","folletto","fiend","non morto"]) {
    const source=attacker(type);
    const target=pal();
    assert.match(hint(source,target),/Svantaggio.*Purezza/);
    for (const name of ["Spaventato","Affascinato","Posseduto"]) assert.equal(pcAttackTargetConditionImmune(target,name,source),true);
    assert.equal(pcAttackTargetConditionImmune(target,"Avvelenato",source),false);
    assert.equal(pcAttackTargetConditionImmune(pal(14),"Affascinato",source),false);
    assert.equal(pcAttackTargetConditionImmune(pal(15,{classFeaturesConfigured:true,enabledClassFeatureIds:[]}),"Spaventato",source),false);
  }
  assert.equal(hint(attacker("humanoid"),pal()),"");
  assert.match(hint(attacker(""),pal()),/verifica/i);
  assert.equal(pcAttackTargetConditionImmune(pal(),"Affascinato",attacker("")),false);
});

test("P5b · il coordinatore rifiuta i nuovi effetti anche in gruppo e conserva quelli con origine diversa",async()=>{
  await reset([pal(),attacker("fiend"),token("h",{creatureType:"humanoid"})]);
  const add=sourceId=>({type:"condition:add",targetIds:["p"],conditionName:"Affascinato",options:{sourceId}});
  await apply([add("m"),add("h"),{type:"condition:add-instances",instancesByTarget:{p:[
    {condition:"Spaventato",sourceId:"m",id:"fear"},{condition:"Prono",sourceId:"m",id:"prone"},
  ]}}],{operationId:"purity"});
  assert.deepEqual(meta("p").conditions.instances.map(i=>[i.condition,i.sourceId]),[["Affascinato","h"],["Prono","m"]]);
});

test("P5b · un effetto già presente conserva il suo TS con vantaggio contro la fonte protetta",()=>{
  const target=pal();
  target.metadata[META_KEY].conditions={instances:[{id:"old",condition:"Affascinato",sourceId:"m",active:true,
    saveReminder:{timing:"turn-end",ability:"wis",dc:15,success:"remove-effect"}}]};
  const order=["p","m"];
  const notices=type=>planEffectSaveReminderNotices({items:[target,attacker(type)],
    previousInitiativeState:{order,current:0,round:1},initiativeState:{order,current:1,round:1}});
  assert.match(notices("undead")[0].instruction,/vantaggio.*Purezza/i);
  assert.doesNotMatch(notices("beast")[0].instruction,/Purezza/);
});

test("P5b · il beneficio identico dell’incantesimo termina quando la protezione cessa",()=>{
  const target=pal(1);
  const pill={condition:"Protezione",effectId:"protection-from-evil-and-good-ward"};
  target.metadata[META_KEY].conditions={instances:[pill]};
  const source=attacker("fiend");
  assert.ok(pcAttackTargetConditionImmune(target,"Affascinato",source));
  pill.active=false;
  assert.equal(pcAttackTargetConditionImmune(target,"Affascinato",source),false);
});
