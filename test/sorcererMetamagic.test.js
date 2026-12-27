import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {getAvailableClassFeatures,getEnabledClassFeatures,featBorrowedCandidates} from "../src/classFeatureCatalog.js";
import {classChoiceStatus} from "../src/classChoiceCore.js";
import {parseCharacterSheetImport} from "../src/characterSheetImportCore.js";
const {activateClassFeature,resetClassFeatureResources}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const parent="stregone-metamagia",points="stregone-punti-stregoneria",feat="adepto-di-metamagia";
const borrowed="talento-"+feat,featPoints=borrowed+"-punti-usi";
const choices=["incantesimo-mirato","incantesimo-trasmutato"];
const profile=level=>({characterBuild:[{classId:"stregone",level}],classFeaturesConfigured:true,
  enabledClassFeatureIds:[parent,"stregone-fonte-di-magia",...choices.map(slug=>parent+"-"+slug)]});

test("ST3c2 · classe e talento si leggono anche in assenza dei pacchetti privati",async()=>{
  const {classFeatureDescription,loadClassFeatureDescriptions}=await import("../src/classFeatureDescriptions.js");
  const {getClassFeatureDefinition}=await import("../src/classFeatureCatalog.js");
  await loadClassFeatureDescriptions();
  const pc=profile(20);
  const variants=getAvailableClassFeatures(pc.characterBuild).filter(f=>f.parentFeatureId===parent);
  assert.equal(variants.length,10);
  assert.match(classFeatureDescription(getClassFeatureDefinition(parent)),/10°.*17°/);
  for(const option of variants){
    const text=classFeatureDescription(option);
    const copy=getClassFeatureDefinition(option.id.replace(parent,borrowed));
    assert.ok(text.length>45,option.name);
    assert.equal(classFeatureDescription(copy),text);
    if(option.id.endsWith("-distante"))assert.match(text,/1,5 m.*9 m/);
    if(option.id.endsWith("-preciso"))assert.match(text,/effetti del successo/);
  }
});

test("ST3a · dieci opzioni, due scelte al 3°, tre al 10° e quattro al 17°",()=>{
  for(let level=1;level<=20;level++){
    const pc=profile(level);
    const available=getAvailableClassFeatures(pc.characterBuild).filter(f=>f.parentFeatureId===parent);
    assert.equal(available.length,level>=3?10:0);
    const status=classChoiceStatus(pc).get(parent);
    assert.equal(status?.limit,level<3?undefined:level<10?2:level<17?3:4);
    if(level<3)continue;
    assert.equal(status.count,2);
    const active=getEnabledClassFeatures(pc).filter(f=>f.parentFeatureId===parent);
    assert.deepEqual(active.map(f=>f.name).sort(),["Incantesimo Mirato","Incantesimo Trasmutato"]);
    assert.ok(active.every(f=>f.source==="tasha" && !f.defaultEnabled));
    assert.equal(getEnabledClassFeatures({characterBuild:pc.characterBuild}).filter(f=>f.parentFeatureId===parent).length,0);
  }
});

test("ST3a · il talento importa per nome e usa soltanto la propria riserva",async()=>{
  const parsed=parseCharacterSheetImport(JSON.stringify({name:"Ada",feats:[{name:"Metamagic Adept",metamagic:["Incantesimo Mirato","Incantesimo Trasmutato"]}]}));
  assert.deepEqual(parsed.unresolved,[]);
  assert.deepEqual(parsed.sections.feats,[{id:feat,choice:{optionIds:choices}}]);
  assert.equal(featBorrowedCandidates(feat).length,10);
  const card={characterBuild:[{classId:"mago",level:9}],feats:parsed.sections.feats};
  await reset([token("ada",{attitude:"pc",hp:8,hpMax:10,initiativeCard:card})]);
  const use=slug=>activateClassFeature({sourceId:"ada",featureId:borrowed+"-"+slug});
  await use(choices[0]);
  const resources=()=>meta("ada").classFeatureState.resources;
  assert.equal(resources()[featPoints].current,0);
  assert.equal(resources()[points],undefined);
  await assert.rejects(use(choices[1]));
  await resetClassFeatureResources("ada",{longRest:true});
  await use(choices[1]);
  assert.equal(resources()[featPoints].current,1);
});

test("ST3a · Mirato costa due punti, Trasmutato uno, Annulla non tocca la scelta",async()=>{
  await reset([token("ada",{attitude:"pc",hp:8,hpMax:10,initiativeCard:profile(3)})]);
  const use=slug=>activateClassFeature({sourceId:"ada",featureId:parent+"-"+slug});
  await use(choices[0]);
  const current=()=>meta("ada").classFeatureState.resources[points].current;
  assert.equal(current(),1);
  await use(choices[1]);
  assert.equal(current(),0);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(current(),1);
  assert.ok(getEnabledClassFeatures(meta("ada").initiativeCard).some(f=>f.id===parent+"-"+choices[1]));
});
