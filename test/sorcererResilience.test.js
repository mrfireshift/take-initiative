import test from "node:test";
import assert from "node:assert/strict";
import { draconicAC } from "../src/characterDerivedStatsCore.js";
import { CLASS_FEATURE_BY_ID } from "../src/classFeatureCatalog.js";
import { parseCharacterSheetImport } from "../src/characterSheetImportCore.js";
const subclassId="stregone-discendenza-draconica",resilience=subclassId+"-resilienza-draconica";
const build=[{classId:"stregone",level:1,subclassId},{classId:"monaco",level:19}];
const profile={characterBuild:build,abilityModifiers:{dex:3,con:4,wis:5},monkEquipment:"martial"};
test("ST4d · CA senza armatura indipendente da Monaco, Barbaro e livello complessivo",()=>{
  assert.equal(draconicAC(profile),16);
  assert.equal(draconicAC({...profile,abilityModifiers:{dex:-1}}),12);
  assert.equal(draconicAC({...profile,monkEquipment:"shield"}),18);
  assert.equal(draconicAC({...profile,monkEquipment:"armor"}),null);
  const barb={...profile,characterBuild:[{classId:"barbaro",level:3},build[0]],barbarianEquipment:"shield"};
  assert.equal(draconicAC(barb),18);
  assert.equal(draconicAC({...barb,barbarianEquipment:"heavy"}),null);
  assert.equal(draconicAC({...barb,barbarianEquipment:"armor"}),null);
  assert.equal(draconicAC({...profile,characterBuild:[build[0]],monkEquipment:"armor"}),16);
  assert.match(CLASS_FEATURE_BY_ID.get(resilience).description,/1 PF.*livello da Stregone/);
});
test("ST4d · nessuna proposta se manca Des, se manca il privilegio o se la CA salvata è almeno pari",()=>{
  for(const extra of [{abilityModifiers:{}},{monster:{source:"manual"}},{classFeaturesConfigured:true,enabledClassFeatureIds:[]},
    {characterBuild:[build[1]]},{armorClass:16},{armorClass:19}]){
    assert.equal(draconicAC({...profile,...extra}),null,JSON.stringify(extra));
  }
  assert.equal(draconicAC({...profile,classFeaturesConfigured:true,enabledClassFeatureIds:[resilience],armorClass:14}),16);
});
test("ST4d · la CA importata rimane un totale e i PF dei PG restano sul token",()=>{
  const result=parseCharacterSheetImport(JSON.stringify({name:"Alessia",armorClass:17,classes:build,hp:22,hpMax:25}));
  assert.equal(result.sections.stats.armorClass,17);
  assert.equal(result.hitPoints,undefined);
  assert.equal(draconicAC({...profile,...result.sections.stats}),null);
});
