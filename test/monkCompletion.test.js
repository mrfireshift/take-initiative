import test from "node:test";
import assert from "node:assert/strict";
import { cleanup } from "../test-support/sharedHpHarness.js";
import { ID } from "../src/constants.js";
import { auditMonk } from "../scripts/audit-monk2014.mjs";
import { VISAGE, ARMS, AWAKENED, KENSEI, WEAPONS, BRUSH } from "../src/monkOptions.js";
import { kenseiTraining, kenseiWeapon } from "../src/monkKensei.js";
import { tokenSensesOf } from "../src/tokenSensesCore.js";
import { getEnabledClassFeatures } from "../src/classFeatureCatalog.js";
const { sanitizeInitiativeCard, mergeInitiativeCardFields } = await import("../src/initiativeCards.js");
test.after(cleanup);
const build=subclassId=>[{classId:"monaco",level:17,subclassId}];
const path="monaco-via-del-se-astrale";
const sight=VISAGE+"-vista-astrale";
const meta=ID+"/meta";

test("M10 · Parata e Affilare la Lama richiedono un’arma, senza attivazione generica",async()=>{
  const { pcAttackFeatureForm } = await import("../src/pcAttackFeatureFormCore.js");
  const { getClassFeatureDefinition } = await import("../src/classFeatureCatalog.js");
  const { PARRY, SHARPEN } = await import("../src/monkOptions.js");
  for (const id of [PARRY,SHARPEN]) {
    const form=pcAttackFeatureForm(getClassFeatureDefinition(id));
    assert.equal(form.kind,"reference");
    assert.match(form.note,/arma/);
  }
});

test("M10 · 83 voci con esito e indicazione, incluse quattro aggiunte distinte",async()=>{
  const report=await auditMonk();
  assert.equal(report.rows.length,83);
  assert.deepEqual(report.problems,[]);
  assert.deepEqual(report.sources.map(s=>s.coverage),[
    {Meccanica:41,Scelta:4,Ausilio:4},{Meccanica:14,Scelta:2,Ausilio:1},{Meccanica:14,Ausilio:3},
  ]);
  assert.equal(report.sources[2].additional.length,4);
  assert.ok(report.rows.every(row=>row.coverage && row.notes && row.files.length));
});

test("M10 · Vista Astrale con Volto attivo o risveglio, anche al cambio di tradizione",()=>{
  const card={characterBuild:build(path),classFeaturesConfigured:true,enabledClassFeatureIds:[VISAGE,ARMS,AWAKENED,sight]};
  const sense=(effectId,changes={},active=true)=>tokenSensesOf({id:"m",metadata:{[meta]:{
    initiativeCard:{...card,...changes},conditions:{instances:[{sourceId:"m",effectId,active}]}}}});
  for (const id of [VISAGE,AWAKENED]) {
    assert.equal(sense(id)?.devilsSight,36);
    assert.equal(sense(id,{},false),null);
    assert.equal(sense(id,{characterBuild:build("monaco-via-del-kensei")}),null);
    assert.equal(sense(id,{enabledClassFeatureIds:[id]}),null);
  }
  assert.equal(sense(ARMS),null);
});

test("M10 · importazione, cambio di tradizione e ritorno al Kensei conservano le scelte",()=>{
  const old=JSON.parse(JSON.stringify({classFeaturesConfigured:true,characterBuild:build("monaco-via-del-kensei"),
    enabledClassFeatureIds:[KENSEI,WEAPONS,BRUSH],monkKensei:{weapons:["Lancia","Arco lungo"],brush:"painter"},
    quickActions:[{id:"s",kind:"attack",targetMode:"selection",label:"Lancia",range:"melee",kenseiWeapon:"Lancia",
      components:[{id:"c1",type:"piercing",formula:"1d6+3"}]}]}));
  const card=sanitizeInitiativeCard(old);
  assert.ok(kenseiWeapon(card.quickActions[0],card));
  const changed=mergeInitiativeCardFields(card,{characterBuild:build(path)});
  assert.equal(kenseiWeapon(changed.quickActions[0],changed),false);
  assert.equal(getEnabledClassFeatures(changed).some(f=>f.id===WEAPONS),false);
  const back=mergeInitiativeCardFields(changed,{characterBuild:old.characterBuild});
  assert.deepEqual(kenseiTraining(back).weapons,old.monkKensei.weapons);
  assert.equal(kenseiTraining(back).brush,"painter");
  assert.ok(kenseiWeapon(back.quickActions[0],back));
});
