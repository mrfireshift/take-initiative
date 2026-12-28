import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {spellSlotStatus} from "../src/spellSlotCore.js";
import {arcaneRecoveryChoices} from "../src/druidRecovery.js";
const {shortRestClassFeatureResources,takeGroupRest,resetClassFeatureResources}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const use="mago-recupero-arcano-usi";
const natural="druido-recupero-naturale-usi";
const card=(level=5)=>({characterBuild:[{classId:"mago",level},...(level<=12?[
  {classId:"druido",level:5,subclassId:"druido-circolo-della-terra"},{classId:"warlock",level:3}]:[])]});
const slots=Object.fromEntries(spellSlotStatus(card(20).characterBuild).map(s=>[s.poolId,{current:0}]));
const setup=(resources=slots)=>reset([token("m",{attitude:"pc",hp:13,hpMax:22,initiativeCard:card(),classFeatureState:{resources}})]);
const state=()=>meta("m").classFeatureState;
const current=id=>state().resources[id]?.current;
const first="spell-slot-1",second="spell-slot-2";
const keys=(profile,resources=slots)=>arcaneRecoveryChoices(profile,{resources}).map(c=>c.value).sort();

test("MG5e · Saturazione Magica resta dopo il riposo breve, si azzera nel lungo individuale e di gruppo",async()=>{
  const id="mago-saturazione-magica-usi";
  const initiativeCard={characterBuild:[{classId:"mago",level:14,subclassId:"mago-scuola-di-invocazione"}]};
  await reset([token("m",{attitude:"pc",hp:13,hpMax:22,initiativeCard,classFeatureState:{resources:{[id]:{current:2}}}})]);
  await shortRestClassFeatureResources("m");
  assert.equal(current(id),2);
  await takeGroupRest({sourceIds:["m"],longRest:true});
  assert.equal(current(id),undefined);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(current(id),2);
  await resetClassFeatureResources("m",{longRest:true});
  assert.equal(current(id),undefined);
});

test("MG4b · solo il riposo lungo fa svanire l’Interdizione, anche a zero. Il gruppo conserva un solo Annulla",async()=>{
  const id="mago-interdizione-arcana-pf";
  const initiativeCard={characterBuild:[{classId:"mago",level:5,subclassId:"mago-scuola-di-abiurazione"}],abilityModifiers:{int:4}};
  for (const hp of [0,9]) {
    await reset([token("m",{attitude:"pc",hp:13,hpMax:22,initiativeCard,classFeatureState:{resources:{[id]:{current:hp,maximum:14}}}})]);
    await shortRestClassFeatureResources("m");
    assert.equal(current(id),hp);
    await takeGroupRest({sourceIds:["m"],longRest:true});
    assert.equal(current(id),undefined);
    assert.equal(meta("m").hp,22);
    await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
    assert.equal(current(id),hp);
    assert.equal(meta("m").hp,13);
    await resetClassFeatureResources("m",{longRest:true});
    assert.equal(current(id),undefined);
  }
});

test("MG1 · contano solo i livelli da Mago e gli slot ordinari spesi fino al quinto",()=>{
  assert.deepEqual(keys(card(1)),["1"]);
  assert.deepEqual(keys(card(4)),["1","1+1","2"]);
  assert.deepEqual(keys(card()),["1","1+1","1+1+1","1+2","2","3"]);
  assert.deepEqual(keys(card(),{[first]:{current:3}}),["1"]);
  assert.deepEqual(keys(card(),{}),[]);
  assert.deepEqual(keys(card(),{...slots,[use]:{current:0}}),[]);
  assert.deepEqual(keys({...card(),classFeaturesConfigured:true,enabledClassFeatureIds:[]}),[]);
  assert.deepEqual(keys({characterBuild:card().characterBuild.slice(1)}),[]);
  assert.ok(keys(card(20)).includes("5+5") && !keys(card(20)).some(k=>/[6-9]/.test(k)));
});
test("MG1 · riposo breve, rinuncia, Patto, limite e ripristino al riposo lungo",async()=>{
  await setup();
  await shortRestClassFeatureResources("m");
  assert.equal(current(first),0);
  assert.ok(keys(card(),state().resources).length);
  await assert.rejects(shortRestClassFeatureResources("m",{arcaneRecovery:"2+2"}),/Recupero Arcano/);
  const rest=()=>shortRestClassFeatureResources("m",{arcaneRecovery:"1+2"});
  await rest();
  assert.equal(current(first),1);
  assert.equal(current(second),1);
  assert.equal(current(use),0);
  assert.equal(spellSlotStatus(card().characterBuild,state().resources).find(s=>s.pact).current,2);
  await assert.rejects(rest(),/Recupero Arcano/);
  await resetClassFeatureResources("m",{longRest:true});
  assert.deepEqual(keys(card(),{...state().resources,[first]:{current:3}}),["1"]);
});
test("MG1 · i due recuperi condividono solo gli slot mancanti, un unico Annulla di gruppo",async()=>{
  await setup({[first]:{current:3},[second]:{current:2}});
  const group=choice=>takeGroupRest({sourceIds:["m"],naturalRecovery:{m:"1"},arcaneRecovery:{m:choice},recovered:{m:4}});
  await assert.rejects(group("1"),/Recupero Arcano/);
  assert.equal(current(first),3);
  assert.equal(meta("m").hp,13);
  await group("2");
  assert.equal(current(first),4);
  assert.equal(current(second),3);
  assert.equal(current(use),0);
  assert.equal(current(natural),0);
  assert.equal(meta("m").hp,17);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(current(first),3);
  assert.equal(current(second),2);
  assert.equal(meta("m").hp,13);
  assert.deepEqual(keys(card(),state().resources),["1","1+2","2"]);
});
test("MG1 · due recuperi distinti possono colmare due slot dello stesso livello",async()=>{
  await setup({[first]:{current:2}});
  await shortRestClassFeatureResources("m",{naturalRecovery:"1",arcaneRecovery:"1"});
  assert.equal(current(first),4);
  assert.equal(current(use),0);
  assert.equal(current(natural),0);
});
test("MG1 · Mago puro, slot ripristinato nel frattempo e riposo senza altre risorse",async()=>{
  const profile={characterBuild:[{classId:"mago",level:1}]};
  await reset([token("m",{attitude:"pc",hp:7,hpMax:7,initiativeCard:profile,
    classFeatureState:{resources:{[first]:{current:1}}}})]);
  const group=()=>takeGroupRest({sourceIds:["m"],arcaneRecovery:{m:"1"}});
  await group();
  assert.equal(current(first),2);
  assert.equal(current(use),0);
  await resetClassFeatureResources("m",{longRest:true});
  await assert.rejects(group(),/Recupero Arcano/);
  assert.equal(current(first),2);
  assert.equal(current(use),1);
});

test("MG1 · prima di proporre il secondo recupero si sottraggono le scelte del Druido",()=>{
  const resources={[first]:{current:3},[second]:{current:2}};
  assert.deepEqual(arcaneRecoveryChoices(card(),{resources},"1").map(c=>c.value),["2"]);
  assert.deepEqual(arcaneRecoveryChoices(card(),{resources},"1+2"),[]);
  assert.equal(resources[first].current,3);
  assert.equal(resources[second].current,2);
});

test("MG1 · la console Attacchi lascia entrambi i recuperi al riposo breve",async()=>{
  const {pcAttackFeatureEntries}=await import("../src/pcAttackPickerCore.js");
  const {pcAttackFeatureForm,pcAttackFeatureSpendable}=await import("../src/pcAttackFeatureFormCore.js");
  const {getEnabledClassFeatures}=await import("../src/classFeatureCatalog.js");
  const profile=card();
  const entries=pcAttackFeatureEntries(profile);
  for(const id of ["mago-recupero-arcano","druido-circolo-della-terra-recupero-naturale"]){
    const feature=getEnabledClassFeatures(profile).find(f=>f.id===id);
    assert.equal(pcAttackFeatureSpendable(feature),false,id);
    assert.equal(entries.find(e=>e.featureId===id).mode,"reference",id);
    assert.equal(pcAttackFeatureForm(feature).kind,"reference",id);
  }
});
