import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getClassFeatureDefinition, getEnabledClassFeatures } from "../src/classFeatureCatalog.js";
import { pcAttackFeatureForm, pcAttackFeatureRequest, pcAttackFeatureState } from "../src/pcAttackFeatureFormCore.js";
import { pcAttackFeatureEntries } from "../src/pcAttackPickerCore.js";
const csv=new URL("../docs/superpowers/plans/2026-12-22-console-attacchi-capacita.csv",import.meta.url);
const audit=readFileSync(csv,"utf8").trim().split(/\r?\n/).map(row=>row.slice(1,-1).split('";"'));
const lot=name=>audit.filter(r=>r[0]===name).map(r=>getClassFeatureDefinition(r[14]));
function sample(feature,options={},overrides={}){
  const card={characterBuild:[{classId:feature.classId || "guerriero",subclassId:feature.subclassId,level:12}],
    abilityModifiers:{con:3},species:feature.speciesId?{id:feature.speciesId,ancestryId:feature.ancestryId}:undefined,...options.card};
  const state={...pcAttackFeatureState(card,null,getEnabledClassFeatures(card)),...overrides};
  const entry=pcAttackFeatureEntries(card).find(e=>e.featureId===feature.id);
  const form=pcAttackFeatureForm(feature,state,{sourceId:"pg",meta:{hp:12,hpMax:20},...options,card});
  const send=(values={},targetIds=[])=>pcAttackFeatureRequest(feature,form,values,{sourceId:"pg",targetIds});
  return {form,send,entry,state,card};
}

for(const feature of lot("C1")) test("C1 · "+feature.id,()=>{
  const {form,send,entry}=sample(feature);
  assert.equal(entry.mode,"activate");
  assert.equal(form.kind,"choice");
  assert.match(form.note,new RegExp(feature.id.includes("multiverso")?"8 PF":"15 PF"));
  const die=feature.id.endsWith("pelle-bestiale");
  assert.equal(form.fields.length,die?1:0);
  if(die) for(const value of ["",0,7]) assert.ok(send({value}).error);
  assert.deepEqual(send({value:"5"}).params,{featureId:feature.id,sourceId:"pg",requireInactive:true,...(die?{value:5}:{})});
  const state={activeFeatureIds:[feature.id],active:{[feature.id]:[{instanceId:"shift"}]},
    resources:{[feature.id]:[{current:0}]}};
  const active=sample(feature,{},state);
  if(feature.id.endsWith("passo-rapido")){
    assert.equal(active.form.kind,"no-opportunity");
    assert.equal(active.form.reaction,true);
    assert.ok(!active.form.disabledReason);
  } else assert.deepEqual(active.send().args,["pg","shift"]);
  assert.ok(sample(feature,{},{resources:state.resources}).form.disabledReason);
});

for(const feature of lot("C2")) test("C2 · "+feature.id,()=>{
  const {form,send,entry}=sample(feature,{card:{species:{id:feature.speciesId,ancestryId:feature.hpTrait.dice?"anima-radiosa":"protettore"}}});
  assert.equal(entry.mode,"activate");
  assert.equal(form.kind,"choice");
  assert.ok(form.selectionTargets && form.includeSource && form.selfFallback);
  const dice=Boolean(feature.hpTrait.dice);
  assert.match(form.note,dice?/4d4/:/12 PF/);
  if(dice) for(const value of ["",3,17]) assert.ok(send({value}).error);
  assert.ok(send({value:8},["pg","alleato"]).error);
  for(const ids of [[],["pg"],["alleato"]]){
    const req=send({value:8},ids);
    assert.equal(req.fn,"applySpeciesHpTrait");
    assert.deepEqual(req.params,{sourceId:"pg",featureId:feature.id,targetIds:ids.length?ids:["pg"],...(dice?{value:8}:{})});
  }
  assert.ok(sample(feature,{},{resources:{[feature.id]:[{current:0}]}}).send({value:8}).error);
});

for(const feature of lot("C3")) test("C3 · "+feature.id,()=>{
  const {form,entry,send}=sample(feature);
  assert.equal(entry.mode,"activate");
  assert.equal(form.kind,"choice");
  assert.ok(send().error);
  for(const outcome of ["hit","miss"]){
    const req=send({outcome});
    assert.equal(req.fn,"applySpeciesHpTrait");
    assert.deepEqual(req.params,{sourceId:"pg",featureId:feature.id,hit:outcome==="hit"});
  }
});

for(const feature of lot("C4")) test("C4 · "+feature.id,()=>{
  const card={characterBuild:[{classId:"barbaro",level:11}],species:{id:feature.speciesId || "mezzorco"}};
  const meta={initiativeCard:card,attitude:"pc",hp:0,hpMax:40,conditions:{instances:[{type:"class-feature",effectId:"barbaro-ira"}]}};
  const {form,entry,send}=sample(feature,{card,meta});
  assert.equal(entry.mode,"activate");
  assert.equal(form.kind,"choice");
  assert.ok(!form.disabledReason);
  for(const changed of [{hp:1},{conditions:{instances:[{condition:"Morto"}]}}])
    assert.ok(sample(feature,{card,meta:{...meta,...changed}}).form.disabledReason);
  if(feature.speciesId){
    assert.equal(send().fn,"applySpeciesHpTrait");
    assert.deepEqual(send().params,{sourceId:"pg",featureId:feature.id});
  }else{
    assert.match(form.note,/CD 10/);
    assert.ok(send().error);
    for(const save of ["passed","failed","decline"])
      assert.deepEqual(send({save}).args,["pg",save,10]);
    assert.ok(sample(feature,{card,meta:{...meta,conditions:{instances:[]}}}).form.disabledReason);
  }
});

for(const feature of lot("C5")) test("C5 · "+feature.id,()=>{
  const damagePreview={revision:"p",lastDamage:{entryId:"e",amount:6}};
  const {form,send,entry}=sample(feature,{damagePreview});
  assert.equal(entry.mode,"activate");
  assert.equal(form.kind,"choice");
  assert.match(form.note,/Cronologia.*6/);
  assert.ok(send().error);
  assert.ok(send({value:20}).error);
  const x=send({value:7});
  assert.equal(x.fn,"applySpeciesHpTrait");
  assert.deepEqual(x.params,{sourceId:"pg",featureId:feature.id,value:7,damage:6,expectedDamage:"p"});
  const manual=sample(feature,{damagePreview:{lastDamage:null,revision:"m"}});
  assert.ok(manual.send({value:6}).error);
  assert.equal(manual.send({value:6,damage:8}).params.damage,8);
  assert.ok(sample(feature,{damagePreview,reaction:{inCombat:true,used:true}}).form.disabledReason);
  assert.ok(sample(feature,{damagePreview:{corrected:true}}).form.disabledReason);
});
