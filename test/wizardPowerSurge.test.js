import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
const {shortRestClassFeatureResources,takeGroupRest,resetClassFeatureResources,adjustClassFeatureResource}=await import("../src/classFeatureRuntime.js");
const {getEnabledClassFeatures,CLASS_FEATURE_RESOURCE_POOL_BY_ID:pools}=await import("../src/classFeatureCatalog.js");
const {classFeatureResourceEntries,planClassFeatureSpecialRefresh}=await import("../src/classFeatureCore.js");
test.after(cleanup);
const featureId="mago-magia-della-guerra-impulso-di-potere",poolId=featureId+"-usi";
const wizard=(id,current,{level=6,int=4,disabled=false,subclassId="mago-magia-della-guerra"}={})=>{
  const initiativeCard={characterBuild:[{classId:"mago",subclassId,level},{classId:"guerriero",level:8}],
    abilityModifiers:{int},...(disabled?{classFeaturesConfigured:true,enabledClassFeatureIds:[]}:{})};
  return token(id,{attitude:"pc",hp:8,hpMax:20,initiativeCard,
    classFeatureState:{resources:current===undefined?{}:{[poolId]:{current,maximum:4}}}});
};
const entry=(id="m")=>{
  const {initiativeCard:card,classFeatureState}=meta(id);
  return classFeatureResourceEntries(classFeatureState,getEnabledClassFeatures(card),pools,card.characterBuild,card.abilityModifiers)
    .find(x=>x.pool.id===poolId);
};
test("MG8e · dopo la pianificazione un cambio di riserva o di scuola invalida il recupero",async()=>{
  await reset([wizard("m",2)]);
  const {gainPowerSurges}=await import("../src/wizardWarMagic.js");
  const {planClassFeatureStateMutations}=await import("../src/classFeatureStateMutationCore.js");
  const metadataKey="com.thebigpicture.initiative/meta";
  const item={id:"m",metadata:{[metadataKey]:meta("m")}};
  const gain=gainPowerSurges(item,1);
  assert.equal(gain.adjustment.delta,1);
  const plan=()=>planClassFeatureStateMutations([item],[gain],{metadataKey});
  assert.equal(plan().patches.length,1);
  meta("m").classFeatureState.resources[poolId].current=3;
  assert.equal(plan().status,"conflict");
  meta("m").classFeatureState.resources[poolId].current=2;
  meta("m").initiativeCard.characterBuild[0].subclassId="mago-scuola-di-illusione";
  assert.equal(plan().status,"conflict");
  assert.equal(gainPowerSurges(item,1),null);
});

test("MG8e · Dissolvi Magie e due impulsi nella stessa operazione. Annulla ricrea gli incantesimi",async()=>{
  const harness=await import("../test-support/sharedHpHarness.js");
  const {buildSpellUnifiedPanelContract}=await import("../src/spellUnifiedPanelCore.js");
  const {buildSpellAreaResolutionCommand}=await import("../src/spellAreaResolutionCommandCore.js");
  const {buildSpellAreaResolutionExecutionPlan}=await import("../src/spellAreaResolutionExecutor.js");
  const spells="com.thebigpicture.initiative/spells";
  const active=[{spellId:"haste",instanceId:"h",name:"Velocità"},{spellId:"mage-armor",instanceId:"a",name:"Armatura Magica"},
    {spellId:"hold-monster",instanceId:"k",name:"Blocca Mostri"}];
  await reset([wizard("m"),token("t",{hp:20,hpMax:20,[spells]:active})]);
  const {apply,items}=harness;
  const spellId="dispel-magic",sceneEpoch=currentSceneEpoch(),slotLevel=3;
  const command=buildSpellAreaResolutionCommand({
    contract:buildSpellUnifiedPanelContract({spellId,phase:"cast",castContext:{slotLevel}}),
    spellId,phase:"cast",source:{kind:"cast",sceneEpoch},casterId:"m",slotLevel,
    targetIds:["t"],candidateTargetIds:["t"],outcomes:{},targetContexts:{t:{"dispel:k":"failed"}},
    targetLocked:true,sceneEpoch,currentSceneEpoch:sceneEpoch,validateSpatial:false});
  assert.equal(command.valid,true,JSON.stringify(command.errors));
  const plan=await buildSpellAreaResolutionExecutionPlan(command,{
    sceneEpoch,isCurrent:()=>true,readItems:async ids=>items.filter(i=>ids.includes(i.id)),readAllItems:async()=>items,
    readSceneMetadata:async()=>({}),getInitiativeActorId:async()=>null,createSpellInstanceId:()=>"dispel"});
  assert.notEqual(plan.valid,false,JSON.stringify(plan.errors));
  await apply(plan.effectOperations,{kind:"spell",sourceId:"m",targetIds:["t"],commandId:"war-dispel"});
  assert.equal(entry().current,3);
  assert.deepEqual(meta("t")[spells].map(s=>s.instanceId),["k"]);
  assert.equal((await history.getHistoryEntries()).length,1);
  await undo();
  assert.equal(entry().current,1);
  // Undo reattaches the removed instances after the effects that never ended.
  const sorted=list=>[...list].sort((a,b)=>a.instanceId.localeCompare(b.instanceId));
  assert.deepEqual(sorted(meta("t")[spells]),sorted(active));
});

const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("MG8d · prima apertura, soglia e massimo da Intelligenza, minimo uno",async()=>{
  await reset([wizard("m"),wizard("low",undefined,{level:5}),wizard("off",undefined,{disabled:true}),
    wizard("other",undefined,{subclassId:"mago-scuola-di-illusione"}),wizard("negative",undefined,{int:-1})]);
  assert.equal(entry().current,1);
  assert.equal(entry().maximum,4);
  for(const id of ["low","off","other"]) assert.equal(entry(id),undefined);
  assert.equal(entry("negative").maximum,1);
  await adjustClassFeatureResource("m",poolId,{delta:1});
  assert.equal(entry().current,2);
  await adjustClassFeatureResource("m",poolId,{delta:9});
  assert.equal(entry().current,4);
  await adjustClassFeatureResource("m",poolId,{reset:true});
  assert.equal(entry().current,1);
  // Manual adjustments record History on the recovery lane after the write.
  for(let n=0;n<100 && (await history.getHistoryEntries()).length<3;n++) await new Promise(done=>setTimeout(done,10));
  assert.equal((await history.getHistoryEntries()).length,3);
  await undo();
  assert.equal(entry().current,4);
});

for (const group of [false,true]) for (const longRest of [false,true])
test("MG8d · riposo "+(longRest?"lungo":"breve")+(group?" di gruppo":" singolo")+" e Annulla",async()=>{
  for (const current of [0,1,3]) {
    await reset([wizard("m",current),wizard("off",3,{disabled:true}),wizard("other",2,{level:5})]);
    if (group) await takeGroupRest({sourceIds:["m","m","off","other"],longRest});
    else if (longRest) await resetClassFeatureResources("m",{longRest:true});
    else await shortRestClassFeatureResources("m");
    const expected=longRest || current===0 ? 1 : current;
    assert.equal(entry().current,expected);
    assert.equal(meta("off").classFeatureState.resources[poolId].current,3);
    assert.equal(meta("other").classFeatureState.resources[poolId].current,2);
    if(expected!==current) {
      await undo();
      assert.equal(entry().current,current);
    }
  }
});

test("MG8d · il recupero breve ricontrolla la riserva al momento della scrittura",async()=>{
  await reset([wizard("m",2)]);
  const {initiativeCard:card,classFeatureState}=meta("m");
  const plan=planClassFeatureSpecialRefresh(classFeatureState,pools.get(poolId),card.characterBuild,{},card.abilityModifiers);
  assert.equal(plan.refresh.onlyWhenEmpty,true);
  assert.equal(plan.changed,false);
  assert.equal(plan.state.resources[poolId].current,2);
});
