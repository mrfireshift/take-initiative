import test from "node:test";
import assert from "node:assert/strict";
import {cleanup} from "../test-support/sharedHpHarness.js";
import {auditClass} from "../scripts/audit-class2014.mjs";
import {getEnabledClassFeatures} from "../src/classFeatureCatalog.js";
import {subclassGrantedSpells} from "../src/subclassSpellsCatalog.js";
import {optionalPaladinFeatures} from "../src/paladinOptions.js";
import {WATCHERS_WILL,VIGILANT} from "../src/paladinWatchers.js";
import {GLORIOUS,LEGEND,MORTAL_BULWARK} from "../src/paladinGlory.js";
const {sanitizeInitiativeCard,mergeInitiativeCardFields}=await import("../src/initiativeCards.js");
test.after(cleanup);

test("P10 · sette giuramenti, 140 profili e sei opzioni aggiuntive distinte dalle 56 voci importate",async()=>{
  const report=await auditClass("paladino");
  assert.deepEqual(report.problems,[]);
  assert.equal(report.profiles,140);
  assert.deepEqual(report.sources.map(s=>[s.imported,s.catalog,s.subclasses,s.additional.length]),[
    [32,32,3,0],[12,12,2,0],[12,18,2,6]]);
  assert.deepEqual(report.sources.map(s=>s.coverage),[
    {Meccanica:28,Scelta:2,Ausilio:2},{Meccanica:10,Scelta:2},{Meccanica:14,Scelta:3,Ausilio:1}]);
  assert.ok(report.rows.every(r=>r.notes && r.files.length && ["Meccanica","Scelta","Ausilio"].includes(r.coverage)));
  assert.deepEqual([...report.sources[2].additional].sort(),optionalPaladinFeatures.map(f=>f.id).sort());
});

test("P10 · importazione, cambio di giuramento e ritorno non mescolano incantesimi e capacità",()=>{
  const build=(subclassId,level=15)=>[{classId:"paladino",subclassId:"paladino-giuramento-"+subclassId,level},
    {classId:"guerriero",level:20-level}];
  const imported=sanitizeInitiativeCard(JSON.parse(JSON.stringify({characterBuild:build("delle-sentinelle"),abilityModifiers:{cha:3}})));
  const ids=card=>getEnabledClassFeatures(card).map(feature=>feature.id);
  const known=card=>subclassGrantedSpells(card).filter(s=>s.classId==="paladino").map(s=>s.spellId).sort();
  const watchers=ids(imported);
  assert.ok(watchers.includes(WATCHERS_WILL) && watchers.includes(VIGILANT));
  assert.ok(!watchers.includes(MORTAL_BULWARK) && !watchers.includes(GLORIOUS));
  assert.ok(optionalPaladinFeatures.every(f=>!watchers.includes(f.id)));
  assert.equal(known(imported).length,8);
  assert.ok(known(imported).includes("counterspell"));
  const glory=mergeInitiativeCardFields(imported,{characterBuild:build("di-gloria")});
  assert.ok(ids(glory).includes(GLORIOUS) && !ids(glory).includes(LEGEND));
  assert.ok(!ids(glory).includes(VIGILANT) && !ids(glory).includes(WATCHERS_WILL));
  assert.ok(known(glory).includes("haste") && !known(glory).includes("counterspell"));
  const restored=mergeInitiativeCardFields(glory,{characterBuild:build("delle-sentinelle")});
  assert.deepEqual(ids(restored),watchers);
  assert.deepEqual(known(restored),known(imported));
  const below=mergeInitiativeCardFields(imported,{characterBuild:build("delle-sentinelle",2)});
  assert.deepEqual(known(below),[]);
  assert.ok(!ids(below).includes(WATCHERS_WILL));
});
