import test from "node:test";
import assert from "node:assert/strict";
import {cleanup} from "../test-support/sharedHpHarness.js";
import {auditClass} from "../scripts/audit-class2014.mjs";
import {getEnabledClassFeatures,CLASS_FEATURE_SUBCLASSES} from "../src/classFeatureCatalog.js";
import {optionalBardFeatures} from "../src/bardOptions.js";
const {sanitizeInitiativeCard,mergeInitiativeCardFields}=await import("../src/initiativeCards.js");
test.after(cleanup);

test("BD10 · tutte le voci importate e le tre opzioni hanno riscontri nei 140 profili",async()=>{
  const report=await auditClass("bardo");
  assert.deepEqual(report.problems,[]);
  assert.equal(report.profiles,140);
  assert.deepEqual(report.sources.map(s=>[s.imported,s.catalog,s.subclasses,s.additional.length]),[
    [19,19,2,0],[18,18,3,0],[9,12,2,3]]);
  assert.deepEqual(report.sources.map(s=>s.coverage),[
    {Meccanica:13,Scelta:3,Ausilio:3},{Meccanica:15,Scelta:2,Ausilio:1},{Meccanica:8,Scelta:1,Ausilio:3}]);
  assert.deepEqual([...report.sources[2].additional].sort(),optionalBardFeatures.map(f=>f.id).sort());
});

test("BD10 · importazione, sette cambi di collegio e ritorno al livello 2 in multiclasse",()=>{
  const colleges=CLASS_FEATURE_SUBCLASSES.filter(s=>s.classId==="bardo" && ["phb2014","xanathar","tasha"].includes(s.source));
  const build=(subclassId,level=14)=>[{classId:"bardo",subclassId,level},{classId:"guerriero",level:20-level}];
  const features=card=>getEnabledClassFeatures(card).filter(f=>f.classId==="bardo");
  const imported=sanitizeInitiativeCard(JSON.parse(JSON.stringify({characterBuild:build(colleges[0].id),abilityModifiers:{cha:3}})));
  let card=imported;
  for (const college of [...colleges.slice(1),colleges[0]]) {
    card=mergeInitiativeCardFields(card,{characterBuild:build(college.id)});
    const enabled=features(card);
    assert.ok(enabled.some(f=>f.subclassId===college.id));
    assert.ok(enabled.every(f=>!f.subclassId || f.subclassId===college.id));
    assert.ok(!enabled.some(f=>optionalBardFeatures.some(o=>o.id===f.id)));
  }
  assert.deepEqual(features(card).map(f=>f.id),features(imported).map(f=>f.id));
  const low=mergeInitiativeCardFields(card,{characterBuild:build(colleges[0].id,2)});
  assert.ok(features(low).every(f=>!f.subclassId && f.minimumLevel<=2));
});
