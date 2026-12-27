import test from "node:test";
import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {druidCoverage} from "../src/druidCoverage.js";
import {cleanup} from "../test-support/sharedHpHarness.js";
import {auditClass} from "../scripts/audit-class2014.mjs";
import descriptions from "../src/classFeatureDescriptionsData.js";
import {getEnabledClassFeatures,CLASS_FEATURES,CLASS_FEATURE_SUBCLASSES} from "../src/classFeatureCatalog.js";
import {optionalDruidFeatures} from "../src/druidOptions.js";
const {sanitizeInitiativeCard,mergeInitiativeCardFields}=await import("../src/initiativeCards.js");
test.after(cleanup);

test("DR10 · ogni voce ha una descrizione leggibile anche senza il pacchetto privato",()=>{
  const rows=CLASS_FEATURES.filter(f=>f.classId==="druido" && ["phb2014","xanathar","tasha"].includes(f.source));
  assert.equal(rows.length,59);
  assert.deepEqual(rows.filter(f=>!(descriptions[f.id] || f.description)?.trim()).map(f=>f.id),[]);
});

test("DR10 · i sette circoli e le tre opzioni hanno riscontri nei 140 profili",async()=>{
  const report=await auditClass("druido");
  assert.deepEqual(report.problems,[]);
  assert.equal(report.profiles,140);
  assert.deepEqual(report.sources.map(s=>[s.imported,s.catalog,s.subclasses,s.additional.length]),[
    [27,27,2,0],[12,12,2,0],[17,20,3,3]]);
  assert.deepEqual(report.sources.map(s=>s.coverage),[
    {Meccanica:23,Scelta:2,Ausilio:2},{Meccanica:10,Ausilio:2},{Meccanica:18,Scelta:2}]);
  assert.deepEqual([...report.sources[2].additional].sort(),optionalDruidFeatures.map(f=>f.id).sort());
  for (const row of report.rows) {
    for(const file of druidCoverage(row).files) assert.ok(existsSync(new URL("../src/"+file,import.meta.url)),file);
  }
});

test("DR10 · importazione, cambi di circolo, riduzione di livello e multiclasse",()=>{
  const circles=CLASS_FEATURE_SUBCLASSES.filter(s=>s.classId==="druido" && ["phb2014","xanathar","tasha"].includes(s.source));
  const build=(subclassId,level=14)=>[{classId:"druido",subclassId,level},{classId:"guerriero",level:20-level}];
  const features=card=>getEnabledClassFeatures(card).filter(f=>f.classId==="druido");
  const imported=sanitizeInitiativeCard(JSON.parse(JSON.stringify({characterBuild:build(circles[0].id),abilityModifiers:{wis:3}})));
  let card=imported;
  for (const circle of [...circles.slice(1),circles[0]]) {
    card=mergeInitiativeCardFields(card,{characterBuild:build(circle.id)});
    const enabled=features(card);
    assert.ok(enabled.some(f=>f.subclassId===circle.id && f.minimumLevel===14));
    assert.ok(enabled.every(f=>!f.subclassId || f.subclassId===circle.id));
    assert.ok(!enabled.some(f=>optionalDruidFeatures.some(o=>o.id===f.id)));
    const low=mergeInitiativeCardFields(card,{characterBuild:build(circle.id,1)});
    assert.ok(features(low).every(f=>f.minimumLevel===1));
  }
  assert.deepEqual(features(card).map(f=>f.id),features(imported).map(f=>f.id));
});
