import test from "node:test";
import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {cleanup} from "../test-support/sharedHpHarness.js";
import {auditClass} from "../scripts/audit-class2014.mjs";
import descriptions from "../src/classFeatureDescriptionsData.js";
import {getEnabledClassFeatures,CLASS_FEATURES,CLASS_FEATURE_SUBCLASSES} from "../src/classFeatureCatalog.js";
import {optionalSorcererFeatures} from "../src/sorcererOptions.js";
const {sanitizeInitiativeCard,mergeInitiativeCardFields}=await import("../src/initiativeCards.js");
test.after(cleanup);

test("ST10 · ogni voce ha una descrizione leggibile anche senza il pacchetto privato",()=>{
  const rows=CLASS_FEATURES.filter(f=>f.classId==="stregone" && ["phb2014","xanathar","tasha"].includes(f.source));
  assert.equal(rows.length,61);
  assert.deepEqual(rows.filter(f=>!(descriptions[f.id] || f.description)?.trim()).map(f=>f.id),[]);
});

test("ST10 · le sette origini e le cinque opzioni hanno riscontri nei 140 profili",async()=>{
  const {sorcererCoverage}=await import("../src/sorcererCoverage.js");
  const report=await auditClass("stregone");
  assert.deepEqual(report.problems,[]);
  assert.equal(report.profiles,140);
  assert.deepEqual(report.sources.map(s=>[s.imported,s.catalog,s.subclasses,s.additional.length]),[
    [24,24,2,0],[21,21,3,0],[11,16,2,5]]);
  assert.deepEqual(report.sources.map(s=>s.coverage),[
    {Meccanica:20,Scelta:4},{Meccanica:18,Ausilio:2,Scelta:1},{Meccanica:15,Scelta:1}]);
  assert.deepEqual([...report.sources[2].additional].sort(),optionalSorcererFeatures.map(f=>f.id).sort());
  for (const row of report.rows) {
    for(const file of sorcererCoverage(row).files) assert.ok(existsSync(new URL("../src/"+file,import.meta.url)),file);
  }
});

test("ST10 · importazione, cambi di origine, riduzione di livello e multiclasse",()=>{
  const origins=CLASS_FEATURE_SUBCLASSES.filter(s=>s.classId==="stregone" && ["phb2014","xanathar","tasha"].includes(s.source));
  const build=(subclassId,level=18)=>[{classId:"stregone",subclassId,level},{classId:"guerriero",level:20-level}];
  const features=card=>getEnabledClassFeatures(card).filter(f=>f.classId==="stregone");
  const imported=sanitizeInitiativeCard(JSON.parse(JSON.stringify({characterBuild:build(origins[0].id),abilityModifiers:{cha:3}})));
  let card=imported;
  for (const origin of [...origins.slice(1),origins[0]]) {
    card=mergeInitiativeCardFields(card,{characterBuild:build(origin.id)});
    const enabled=features(card);
    assert.ok(enabled.some(f=>f.subclassId===origin.id && f.minimumLevel===18));
    assert.ok(enabled.every(f=>!f.subclassId || f.subclassId===origin.id));
    assert.ok(!enabled.some(f=>optionalSorcererFeatures.some(o=>o.id===f.id)));
    const low=mergeInitiativeCardFields(card,{characterBuild:build(origin.id,1)});
    assert.ok(features(low).every(f=>f.minimumLevel===1));
  }
  assert.deepEqual(features(card).map(f=>f.id),features(imported).map(f=>f.id));
});
