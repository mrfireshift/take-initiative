import test from "node:test";
import assert from "node:assert/strict";
import {getSpellDefinition} from "../src/spells-srd.js";
import {getEnabledClassFeatures} from "../src/classFeatureCatalog.js";
import {spellbookGroupsForProfile,spellbookPreparation,spellbookRitualCastable} from "../src/spellbookCatalog.js";
import {extraWizardSpells, wizardSpells, wizardSpellStatus} from "../src/wizardSpells.js";
import {EXTRA_WIZARD} from "../src/wizardOptions.js";

const card=(level,second)=>({
  characterBuild:[{classId:"mago",level},...(second?[{classId:second,level:20-level}]:[])],
  abilityModifiers:{int:3,wis:1},
});
const withExtra=profile=>({...profile,classFeaturesConfigured:true,enabledClassFeatureIds:["mago-incantesimi",EXTRA_WIZARD]});
const spell=(pc,id)=>spellbookGroupsForProfile(pc).flatMap(g=>g.spells).find(s=>s.id===id);

test("MG2a · lista ordinaria del Mago, 23 opzioni di Tasha distinte e disattivate in partenza",()=>{
  const base=card(20),extra=withExtra(base);
  assert.equal(wizardSpells.length,292);
  assert.equal(new Set([...wizardSpells,...extraWizardSpells]).size,315);
  for(const id of [...wizardSpells,...extraWizardSpells]) assert.ok(getSpellDefinition(id),id);
  assert.deepEqual(extraWizardSpells.map(id=>getSpellDefinition(id).level),[0,0,0,0,0,1,2,2,2,3,3,3,3,3,3,4,4,4,4,6,6,7,9]);
  assert.ok(!getEnabledClassFeatures(base).some(f=>f.id===EXTRA_WIZARD));
  assert.deepEqual(wizardSpellStatus(base).choices,wizardSpells);
  const added=wizardSpellStatus(extra).choices.filter(id=>!wizardSpells.includes(id));
  assert.deepEqual(added,extraWizardSpells);
  assert.deepEqual(spellbookGroupsForProfile(extra),[]);
  assert.equal(wizardSpellStatus({characterBuild:[{classId:"stregone",level:20}]}),null);
  assert.equal(wizardSpellStatus({...base,classFeaturesConfigured:true,enabledClassFeatureIds:[EXTRA_WIZARD]}),null);
});
test("MG2a · il livello da Mago governa il libro anche quando il multiclasse ha slot superiori",()=>{
  for (let level=1;level<=20;level++){
    const pc=card(level,level<20?"chierico":null);
    const status=wizardSpellStatus(withExtra(pc));
    assert.equal(status.maximum,Math.min(9,Math.ceil(level/2)));
    assert.equal(status.cantripLimit,level>=10?5:level>=4?4:3);
    assert.equal(status.limit,level+3);
    assert.equal(status.choices.includes("augury"),level>=3);
    assert.equal(status.choices.includes("xanathar-danza-macabra"),level>=9);
    assert.equal(status.choices.includes("wish"),level>=17);
    assert.ok(status.choices.every(id=>getSpellDefinition(id).level<=status.maximum));
  }
});
test("MG2a · un rituale senza origine non diventa da Mago per il solo multiclasse",()=>{
  const id="detect-magic";
  const can=(pc,origin,prepared=false)=>{
    const profile={...pc,spellbook:{spellIds:[id],classBySpell:{[id]:origin},unpreparedIds:prepared?[]:[id]}};
    return spellbookRitualCastable(profile,spell(profile,id));
  };
  assert.equal(can(card(3),""),true);
  assert.equal(can(card(3,"guerriero"),""),true);
  const mixed=card(3,"chierico");
  assert.equal(can(mixed,""),false);
  assert.equal(can(mixed,"mago"),true);
  assert.equal(can(mixed,"chierico"),false);
  assert.equal(can(mixed,"chierico",true),true);
  assert.equal(can(card(3,"stregone"),"stregone",true),false);
  assert.equal(can(card(3,"warlock"),""),false);
});
test("MG2a · avvisi locali senza eliminare acquisizioni manuali, preparazioni o magie delle altre classi",()=>{
  const pc=card(2,"chierico");
  const classBySpell={augury:"mago","magic-missile":"mago","cure-wounds":"chierico","fireball":"mago","faerie-fire":"mago"};
  pc.spellbook={spellIds:Object.keys(classBySpell),classBySpell,unpreparedIds:["fireball","augury"],manualIds:["faerie-fire"]};
  const before=structuredClone(pc);
  const status=wizardSpellStatus(pc);
  assert.deepEqual(status.tooHigh.sort(),["augury","fireball"]);
  assert.deepEqual(status.outside,["augury"]);
  assert.ok(!status.choices.includes("magic-missile"));
  assert.equal(spellbookPreparation(pc).classes.find(c=>c.classId==="mago").prepared,2);
  assert.deepEqual(wizardSpellStatus(withExtra(pc)).outside,[]);
  assert.deepEqual(pc,before);
});
