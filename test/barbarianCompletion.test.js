import test from "node:test";
import assert from "node:assert/strict";
import { cleanup } from "../test-support/sharedHpHarness.js";
import { BEAST,FORM,HUNT } from "../src/beastForm.js";
import { KNOWLEDGE,POUNCE } from "../src/barbarianOptions.js";
import { getEnabledClassFeatures,getClassFeatureDefinition } from "../src/classFeatureCatalog.js";
const {sanitizeInitiativeCard,mergeInitiativeCardFields}=await import("../src/initiativeCards.js");
test.after(cleanup);
const build=level=>[{classId:"barbaro",level,subclassId:BEAST},{classId:"ladro",level:20-level}];
const enabled=card=>getEnabledClassFeatures(card).map(f=>f.id);

test("BA10 · la Bestia propone Forma e Caccia senza imporle né attivare le opzioni di Tasha",()=>{
  for (const level of [3,13,14,19]) {
    const ids=enabled({characterBuild:build(level)});
    assert.ok(ids.includes(FORM));
    assert.equal(ids.includes(HUNT),level>=14);
    for (const id of [KNOWLEDGE,POUNCE]) assert.ok(!ids.includes(id));
  }
  for (const id of [FORM,HUNT]) assert.ok(!getClassFeatureDefinition("barbaro-ira").autoActivateFeatureIds.includes(id));
  const card=sanitizeInitiativeCard(JSON.parse(JSON.stringify({characterBuild:build(15),classFeaturesConfigured:true,
    enabledClassFeatureIds:["barbaro-ira",HUNT,POUNCE]})));
  assert.ok(!enabled(card).includes(FORM));
  assert.ok(enabled(card).includes(HUNT));
  assert.ok(enabled(card).includes(POUNCE));
  assert.ok(!enabled(mergeInitiativeCardFields(card,{characterBuild:build(13)})).includes(HUNT));
});

test("BA10 · tre fonti, sette cammini e venti livelli, sei etichette totemiche e otto risultati",async()=>{
  const {auditClass}=await import("../scripts/audit-class2014.mjs");
  const report=await auditClass("barbaro");
  assert.deepEqual(report.problems,[]);
  assert.equal(report.profiles,140);
  assert.deepEqual(report.sources.map(s=>[s.imported,s.catalog,s.additional.length]),[[32,32,0],[16,16,0],[20,28,8]]);
  assert.deepEqual(report.sources.map(s=>s.coverage),[
    {Meccanica:26,Scelta:4,Ausilio:2},
    {Meccanica:15,Ausilio:1},
    {Meccanica:21,Scelta:7},
  ]);
  assert.ok(report.rows.every(row=>row.notes && row.files.length && row.coverage!=="Scheda"));
});
