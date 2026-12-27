import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,apply,meta,META_KEY} from "../test-support/sharedHpHarness.js";
import {diseaseImmune, classFeaturePassiveDamageDefenses} from "../src/damageDefensesCore.js";
const {totemAttackNotes,pcAttackTargetConditionImmune}=await import("../src/pcAttackCore.js");
test.after(cleanup);
const terra="druido-circolo-della-terra";
const person=(level=10,more={})=>token("d",{attitude:"pc",initiativeCard:{
  characterBuild:[{classId:"druido",level,subclassId:terra},{classId:"mago",level:10}],...more}});
const attacker=creatureType=>token("m",{attitude:"enemy",creatureType});
test("DR4c · Interdizione della Natura distingue malattie, veleno e origine della paura o dello charme",()=>{
  const target=person();
  const card=target.metadata[META_KEY].initiativeCard;
  assert.equal(diseaseImmune(card),true);
  assert.ok(classFeaturePassiveDamageDefenses(card).immunities.includes("poison"));
  assert.equal(pcAttackTargetConditionImmune(target,"Avvelenato"),true);
  for(const type of ["elemental","elementale","fey","folletto"]) {
    const source=attacker(type);
    for(const name of ["Affascinato","Spaventato"]) {
      assert.equal(pcAttackTargetConditionImmune(target,name,source),true,type);
      for(const other of [person(9),person(10,{classFeaturesConfigured:true,enabledClassFeatureIds:[]}),
        person(10,{characterBuild:[{classId:"druido",level:20,subclassId:"druido-circolo-della-luna"}]})]) {
        assert.equal(pcAttackTargetConditionImmune(other,name,source),false);
        assert.equal(diseaseImmune(other.metadata[META_KEY].initiativeCard),false);
      }
    }
    assert.equal(pcAttackTargetConditionImmune(target,"Posseduto",source),false);
    assert.doesNotMatch(totemAttackNotes(source,target,"ranged").join(" "),/Svantaggio/);
  }
  for(const type of ["aberration","fiend","celestial","undead","beast","",{type:{choose:["fey","undead"]}}]) {
    assert.equal(pcAttackTargetConditionImmune(target,"Spaventato",attacker(type)),false);
    assert.equal(pcAttackTargetConditionImmune(target,"Affascinato",attacker(type)),false);
  }
});
test("DR4c · applicazione singola e multipla, con origine mista e malattia marcata",async()=>{
  await reset([person(),attacker("elementale"),token("h",{creatureType:"umanoide"})]);
  const add=sourceId=>({type:"condition:add",targetIds:["d"],conditionName:"Affascinato",options:{sourceId}});
  await apply([add("m"),add("h"),{type:"condition:add-instances",instancesByTarget:{d:[
    {condition:"Spaventato",sourceId:"m",id:"fear"},{condition:"Prono",sourceId:"m",id:"prone"},
    {condition:"Avvelenato",sourceId:"h",id:"poison"},{condition:"Febbre",id:"ill",mechanics:{disease:true}},
  ]}}],{operationId:"land"});
  assert.deepEqual(meta("d").conditions.instances.map(i=>[i.condition,i.sourceId]),[["Affascinato","h"],["Prono","m"]]);
  assert.equal(meta("d").natureWard,undefined);
});
test("DR4c · la riga del bersaglio avverte solo contro incantesimi e fonti pertinenti",async()=>{
  const {createSpellUnifiedPanelSceneProvider}=await import("../src/spellUnifiedPanelSceneProvider.js");
  const {buildSpellUnifiedPanelContract,createSpellPanelSession}=await import("../src/spellUnifiedPanelCore.js");
  const {buildUnifiedPanelViewModel}=await import("../src/spellUnifiedPanelViewCore.js");
  const provider=createSpellUnifiedPanelSceneProvider({});
  const hint=(spellId,type,level=10)=>{
    const contract=buildSpellUnifiedPanelContract({spellId});
    const session=createSpellPanelSession({contract,casterId:"m"});
    const view=buildUnifiedPanelViewModel({contract,session,casterOptions:[{value:"m",label:"Mago"}],
      targetCandidates:[attacker(type),person(level)].map(item=>provider.targetCandidate(item))});
    return JSON.stringify(view.targets).includes("Interdizione della Natura");
  };
  assert.ok(hint("charm-person","fey") && hint("fear","elementale"));
  assert.ok(!hint("charm-person","fey",9) && !hint("fear","undead") && !hint("web","fey"));
});
test("DR4c · niente incantesimo residuo o effetto dipendente, preserva altri bersagli e condizioni",async()=>{
  const {natureWardResolution}=await import("../src/druidOptions.js");
  const targets=["d","h"];
  for (const [spellId,names] of [
    ["charm-person",["Affascinato"]],["hypnotic-pattern",["Affascinato","Incapacitato"]],
    ["modify-memory",["Affascinato","Incapacitato"]],["fear",["Spaventato","Paura: deve fuggire"]],
    ["phb2014-corona-di-follia",["Affascinato","Azione: attacco imposto"]]
  ]) {
    const original={spellId,spellTargetIds:targets,conditionApplications:names.map(conditionName=>({conditionName,targetIds:targets}))};
    const filter=r=>natureWardResolution(r,"fey",new Set(["d"]));
    const result=filter(original);
    assert.deepEqual(result.spellTargetIds,["h"]);
    assert.deepEqual(result.conditionApplications.map(a=>a.targetIds),names.map(()=>["h"]));
    assert.equal(natureWardResolution(original,"beast",new Set(["d"])),original);
    const mixed=filter({...original,conditionApplications:[...original.conditionApplications,{conditionName:"Prono",targetIds:targets}]});
    assert.deepEqual(mixed.spellTargetIds,targets);
    assert.deepEqual(mixed.conditionApplications.at(-1).targetIds,targets);
    assert.deepEqual(original.spellTargetIds,["d","h"]);
  }
});
