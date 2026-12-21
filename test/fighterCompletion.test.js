import test from "node:test";
import assert from "node:assert/strict";
import { cleanup } from "../test-support/sharedHpHarness.js";
import { ID } from "../src/constants.js";
import { CARVER, KNIGHT, STONE } from "../src/runeKnight.js";
import { PSI } from "../src/psiWarrior.js";
import { BOND, bondedWeapons } from "../src/classProgression.js";
import { getEnabledClassFeatures } from "../src/classFeatureCatalog.js";
import { tokenSensesOf } from "../src/tokenSensesCore.js";
const {sanitizeInitiativeCard,mergeInitiativeCardFields}=await import("../src/initiativeCards.js");
test.after(cleanup);
const build=(subclassId,level=17)=>[{classId:"guerriero",level,subclassId}];

test("G10 · la scurovisione di Pietra segue la scelta della runa, non i suoi usi",()=>{
  const base={characterBuild:build(KNIGHT),classFeaturesConfigured:true,enabledClassFeatureIds:[CARVER,STONE]};
  const sense=card=>tokenSensesOf({id:"f",metadata:{[ID+"/meta"]:{initiativeCard:card,
    classFeatureState:{resources:{[STONE+"-usi"]:{current:0,maximum:2}}}}}})?.darkvision;
  const card=sanitizeInitiativeCard(JSON.parse(JSON.stringify(base)));
  assert.equal(sense(card),36);
  assert.equal(sense({...card,enabledClassFeatureIds:[CARVER]}),undefined);
  assert.equal(sense({...card,characterBuild:build(PSI)}),undefined);
  assert.equal(sense({...card,characterBuild:[...build(KNIGHT,2),{classId:"ladro",level:18}]}),undefined);
  assert.equal(sense({...card,senses:{darkvision:18}}),18);
});

test("G10 · il cambio di archetipo conserva l'arma importata, il richiamo richiede Arma Vincolata",()=>{
  const card=sanitizeInitiativeCard(JSON.parse(JSON.stringify({characterBuild:build("guerriero-cavaliere-mistico"),
    classFeaturesConfigured:true,enabledClassFeatureIds:[BOND],
    quickActions:[{id:"s",kind:"attack",targetMode:"selection",label:"Spada",range:"melee",bondedWeapon:true,
      components:[{id:"c1",type:"slashing",formula:"1d8+3"}]}]})));
  assert.equal(bondedWeapons(card.quickActions)[0].id,"s");
  const changed=mergeInitiativeCardFields(card,{characterBuild:build(PSI)});
  assert.ok(!getEnabledClassFeatures(changed).some(f=>f.id===BOND));
  const back=mergeInitiativeCardFields(changed,{characterBuild:card.characterBuild});
  assert.equal(bondedWeapons(back.quickActions)[0].id,"s");
});

test("G10 · tre fonti, otto archetipi e venti livelli, ogni voce documentata",async()=>{
  const {auditClass}=await import("../scripts/audit-class2014.mjs");
  const report=await auditClass("guerriero");
  assert.deepEqual(report.problems,[]);
  assert.equal(report.profiles,160);
  assert.deepEqual(report.sources.map(s=>[s.imported,s.catalog,s.additional.length]),[[46,46,0],[26,43,17],[21,34,13]]);
  assert.deepEqual(report.sources.map(s=>s.coverage),[
    {Meccanica:41,Scelta:4,Ausilio:1},
    {Meccanica:21,Scelta:21,Ausilio:1},
    {Meccanica:31,Scelta:2,Ausilio:1},
  ]);
  assert.ok(report.rows.every(row=>row.notes && row.files.length && row.coverage!=="Solo scheda"));
});
