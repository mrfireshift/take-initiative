import test from "node:test";
import assert from "node:assert/strict";
import {cleanup} from "../test-support/sharedHpHarness.js";
import {auditClass} from "../scripts/audit-class2014.mjs";
import {getEnabledClassFeatures} from "../src/classFeatureCatalog.js";
import {subclassGrantedSpells} from "../src/subclassSpellsCatalog.js";
import {expertiseView} from "../src/classExpertise.js";
const {sanitizeInitiativeCard,mergeInitiativeCardFields}=await import("../src/initiativeCards.js");
test.after(cleanup);

test("R12 · sette archetipi e 140 profili coprono le voci importate e le opzioni aggiunte",async()=>{
  const report=await auditClass("ranger");
  assert.deepEqual(report.problems,[]);
  assert.equal(report.profiles,140);
  assert.deepEqual(report.sources.map(s=>[s.imported,s.catalog,s.subclasses,s.additional.length]),[
    [36,36,2,0],[15,17,3,2],[14,31,2,17]]);
  assert.deepEqual(report.sources.map(s=>s.coverage),[
    {Meccanica:27,Scelta:7,Ausilio:2},{Meccanica:14,Scelta:2,Ausilio:1},{Meccanica:28,Scelta:1,Ausilio:2}]);
  assert.ok(report.rows.every(r=>r.notes && r.files.length && ["Meccanica","Scelta","Ausilio"].includes(r.coverage)));
});

test("R12 · la competenza e gli incantesimi del Viandante seguono l’archetipo dopo importazione",()=>{
  const build=subclassId=>[{classId:"ranger",subclassId,level:15},{classId:"ladro",level:5}];
  const fey=build("ranger-viandante-fatato");
  const imported=sanitizeInitiativeCard(JSON.parse(JSON.stringify({characterBuild:fey,abilityModifiers:{wis:3,cha:1},
    rangerTraining:{feySkill:"inganno"}})));
  const has=(card,id)=>subclassGrantedSpells(card).some(s=>s.spellId===id);
  const bonus=card=>expertiseView(card,getEnabledClassFeatures(card)).choices.find(c=>c.id==="inganno")?.bonus;
  assert.equal(bonus(imported),10);
  assert.ok(has(imported,"tasha-evoca-folletto"));
  const swarm=mergeInitiativeCardFields(imported,{characterBuild:build("ranger-custode-degli-sciami")});
  assert.ok(!has(swarm,"tasha-evoca-folletto"));
  assert.ok(has(swarm,"mage-hand"));
  assert.notEqual(bonus(swarm),10);
  const restored=mergeInitiativeCardFields(swarm,{characterBuild:fey});
  assert.equal(bonus(restored),10);
  assert.ok(!has(restored,"mage-hand"));
});
