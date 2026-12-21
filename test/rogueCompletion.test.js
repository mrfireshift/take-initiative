import test from "node:test";
import assert from "node:assert/strict";
import { cleanup } from "../test-support/sharedHpHarness.js";
import { getEnabledClassFeatures } from "../src/classFeatureCatalog.js";
import { expertiseView, WHISPERS } from "../src/classExpertise.js";
import { AIM } from "../src/rogueAim.js";
import { TRINKETS, GHOST_WALK, COMPANION } from "../src/phantom.js";
import { PSI_TELEPORT, REND } from "../src/soulknife.js";
const {sanitizeInitiativeCard,mergeInitiativeCardFields}=await import("../src/initiativeCards.js");
test.after(cleanup);
const build=(sub,level)=>[{classId:"ladro",level,subclassId:"ladro-"+sub},{classId:"guerriero",level:20-level}];
const enabled=card=>new Set(getEnabledClassFeatures(card).map(f=>f.id));

test("L10 · dopo importazione la scelta del Fantasma resta salvata ma non passa alla Lama Spirituale",()=>{
  const data={characterBuild:build("fantasma",17),classExpertise:{whisper:{skill:"tool",tool:"Strumenti da fabbro"}},
    enabledClassFeatureIds:[WHISPERS,TRINKETS,GHOST_WALK,COMPANION,AIM,PSI_TELEPORT,REND],classFeaturesConfigured:true};
  const card=sanitizeInitiativeCard(JSON.parse(JSON.stringify(data)));
  assert.deepEqual(enabled(card),new Set([WHISPERS,TRINKETS,GHOST_WALK,COMPANION,AIM]));
  const changed=mergeInitiativeCardFields(card,{characterBuild:build("lama-spirituale",9)});
  assert.deepEqual(enabled(changed),new Set([AIM,PSI_TELEPORT]));
  assert.equal(expertiseView(changed,getEnabledClassFeatures(changed)).choices.length,0);
  const restored=mergeInitiativeCardFields(changed,{characterBuild:build("fantasma",8)});
  assert.deepEqual(enabled(restored),new Set([WHISPERS,AIM]));
  assert.equal(expertiseView(restored,getEnabledClassFeatures(restored)).choices[0].name,"Strumenti da fabbro");
  assert.ok(!enabled({characterBuild:card.characterBuild}).has(AIM));
});

test("L10 · i tre manuali coprono 64 voci e nove archetipi per venti livelli",async()=>{
  const {auditClass}=await import("../scripts/audit-class2014.mjs");
  const report=await auditClass("ladro");
  assert.deepEqual(report.problems,[]);
  assert.equal(report.profiles,180);
  assert.deepEqual(report.sources.map(s=>s.coverage),[
    {Meccanica:22,Ausilio:5,Scelta:1},{Meccanica:19,Ausilio:1,Scelta:1},{Meccanica:14,Scelta:1},
  ]);
  assert.deepEqual(report.sources.map(s=>[s.imported,s.catalog,s.subclasses,s.additional]),
    [[28,28,3,[]],[21,21,4,[]],[14,15,2,[AIM]]]);
  assert.ok(report.rows.every(row=>row.notes && row.files.length && ["Scelta","Ausilio","Meccanica"].includes(row.coverage)));
});

test("L10 · i confronti della scheda sono presenti in console e richiedono i due totali",async()=>{
  const {rogueContest}=await import("../src/rogueCoverage.js");
  const {buildClassFeatureQuickActions}=await import("../src/classFeatureCatalog.js");
  const {pcAttackFeatureForm}=await import("../src/pcAttackFeatureFormCore.js");
  for (const [sub,id,fields] of [["indagatore","combattimento-intuitivo",["insight","deception"]],
    ["spadaccino","spavalderia",["persuasion","insight"]]]) {
    const card={characterBuild:build(sub,13)};
    const [feature]=getEnabledClassFeatures(card).filter(f=>rogueContest(f.id));
    assert.equal(feature.id,"ladro-"+sub+"-"+id);
    assert.ok(buildClassFeatureQuickActions(card).some(a=>a.featureId===feature.id));
    const form=pcAttackFeatureForm(feature);
    assert.ok(form.selectionTargets);
    assert.deepEqual(form.fields.filter(f=>f.type==="number").map(f=>f.id),fields);
  }
});

test("L10 · la seconda lama nel selettore indica il costo effettivo in azioni",async()=>{
  const {pcAttackPickerEntries}=await import("../src/pcAttackPickerCore.js");
  const {bladeId}=await import("../src/soulknife.js");
  const card={characterBuild:build("lama-spirituale",17)};
  const grantedActions=[false,true].map(bonus=>({id:bladeId("melee",bonus),label:"Lama",kind:"attack",
    range:"melee",targetMode:"selection",magical:true,components:[{id:"c1",type:"psychic",formula:bonus?"1d4":"1d6"}]}));
  const options=pcAttackPickerEntries(card,{grantedActions});
  assert.equal(options.find(e=>e.actionId===grantedActions[1].id).activation,"azione bonus");
  assert.ok(options.find(e=>e.actionId===grantedActions[1].id).magical);
  assert.notEqual(options.find(e=>e.actionId===grantedActions[0].id).activation,"azione bonus");
});
