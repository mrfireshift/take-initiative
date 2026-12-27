import test from "node:test";
import assert from "node:assert/strict";
import {cleanup} from "../test-support/sharedHpHarness.js";
const {buildSpellUnifiedPanelContract,createSpellPanelSession}=await import("../src/spellUnifiedPanelCore.js");
const {buildUnifiedPanelViewModel}=await import("../src/spellUnifiedPanelViewCore.js");
const {improvedAbjuration}=await import("../src/wizardOptions.js");
test.after(cleanup);
const id="mago-scuola-di-abiurazione-abiurazione-migliorata";
const mage=(level=10,subclassId="mago-scuola-di-abiurazione")=>({characterBuild:[{classId:"mago",subclassId,level},{classId:"guerriero",level:4}]});
test("MG4a · soglia di classe, competenza complessiva e disattivazione esplicita",()=>{
  assert.equal(improvedAbjuration(mage()),5);
  assert.equal(improvedAbjuration(mage(9)),0);
  assert.equal(improvedAbjuration(mage(10,"mago-scuola-di-divinazione")),0);
  assert.equal(improvedAbjuration({...mage(),classFeaturesConfigured:true,enabledClassFeatureIds:[]}),0);
  assert.equal(improvedAbjuration({...mage(),classFeaturesConfigured:true,enabledClassFeatureIds:[id]}),5);
});

function context(slotLevel,bonus=5,dispelSpells=[4,5,3].map(level=>({name:"Magia",level,instanceId:"spell-"+level}))){
  const contract=buildSpellUnifiedPanelContract({spellId:"dispel-magic",phase:"cast",castContext:{slotLevel}});
  const session=createSpellPanelSession({contract,casterId:"caster",slotLevel,targetIds:["a"]});
  return buildUnifiedPanelViewModel({contract,session,targetCandidates:[
    {key:"caster",label:"Mago",improvedAbjuration:bonus,dispelSpells:[]},
    {key:"a",label:"A",dispelSpells,improvedAbjuration:6}
  ]}).targets.context;
}
test("MG4a · solo gli effetti sopra lo slot, bonus del lanciatore e nessun menu per un esito automatico",()=>{
  const low=context(3);
  assert.equal(low.visible,true);
  assert.match(low.label,/\+5/);
  const fields=low.targets[0].fields;
  assert.deepEqual(fields.map(f=>f.label),["Magia · CD 14","Magia · CD 15"]);
  assert.notEqual(fields[0].id,fields[1].id);
  assert.deepEqual(fields[0].options.map(o=>o.value),["","passed","failed"]);
  assert.equal(context(4).targets[0].fields[0].id,fields[1].id);
  assert.equal(context(5).visible,false);
  assert.equal(context(3,5,[]).visible,false);
  assert.doesNotMatch(context(3,0).label,/competenza/i);
});
