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
    const used=sample(feature,{reaction:{inCombat:true,used:true}},state);
    assert.match(used.form.disabledReason,/Reazione/);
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
    const stable={...meta,conditions:{instances:[{id:"s",condition:"Stabile",active:true}]}};
    assert.ok(sample(feature,{card,meta:stable}).form.disabledReason);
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

test("C6 · danno necessario solo se mancano ancora i PF da sottrarre, conclusione dopo ricarica",async()=>{
  const feature=lot("C6")[0];
  const {currentInitiativeTurnKey}=await import("../src/turnBoundaryCore.js");
  const turnState={order:["altro","pg"],current:0,round:2},turnKey=currentInitiativeTurnKey(turnState);
  const card={characterBuild:[{classId:"guerriero",subclassId:"guerriero-samurai",level:18}]};
  const get=(hp,instances=[])=>{
    const meta={attitude:"pc",hp,hpMax:40,tempHp:hp?2:0,initiativeCard:card,conditions:{version:2,instances}};
    return sample(feature,{card,meta,item:{id:"pg",metadata:{"com.thebigpicture.initiative/meta":meta}},turnState});
  };
  const draft=get(15);
  assert.equal(draft.entry.mode,"activate");
  assert.equal(draft.form.kind,"choice");
  for(const damage of ["",16,57]) assert.ok(draft.send({damage}).error);
  assert.deepEqual(draft.send({damage:18}).params,{sourceId:"pg",featureId:feature.id,damage:18,
    expectedSamurai:{turnKey,hp:15,tempHp:2}});
  const recorded=get(0);
  assert.equal(recorded.form.fields.length,0);
  assert.equal(Object.hasOwn(recorded.send({damage:18}).params,"damage"),false);
  for(const hp of [0,5]){
    const active=get(hp,[{effectId:feature.id,id:"extra",appliedAt:{turnKey}}]);
    assert.equal(active.form.label,"Concludi turno extra");
    assert.equal(active.send().fn,"finishSamuraiTurn");
    assert.deepEqual(active.send().args,["pg","extra",turnKey]);
  }
});
