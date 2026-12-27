import test from "node:test";
import assert from "node:assert/strict";
import {getAvailableClassFeatures,getEnabledClassFeatures} from "../src/classFeatureCatalog.js";
import {spellbookGroupsForProfile} from "../src/spellbookCatalog.js";
import {wizardFormulas,changeWizardCantrip} from "../src/wizardSpells.js";
import {WIZARD_FORMULAS,EXTRA_WIZARD} from "../src/wizardOptions.js";

const card=(level=3)=>({
  characterBuild:[{classId:"mago",level},{classId:"stregone",level:20-level}],
  classFeaturesConfigured:true,enabledClassFeatureIds:["mago-incantesimi","stregone-incantesimi",WIZARD_FORMULAS],
  spellbook:{
    spellIds:["fire-bolt","minor-illusion","light","mending","shield","detect-magic"],
    pinnedIds:["shield","fire-bolt"],manualIds:["mending"],unpreparedIds:["detect-magic"],
    classBySpell:{"fire-bolt":"mago","minor-illusion":"stregone",mending:"mago",shield:"mago","detect-magic":"mago"},
  },
});

test("MG2b · Formule per Trucchetti richiede il 3° da Mago e l’abilitazione facoltativa",()=>{
  assert.equal(wizardFormulas(card(2)),null);
  const pc=card();
  assert.ok(getAvailableClassFeatures(pc.characterBuild).some(f=>f.id===WIZARD_FORMULAS));
  const base={...pc,classFeaturesConfigured:false};
  assert.ok(!getEnabledClassFeatures(base).some(f=>f.id===WIZARD_FORMULAS));
  assert.equal(wizardFormulas(base),null);
  const {from,to}=wizardFormulas(pc);
  assert.deepEqual(from,["fire-bolt"]);
  assert.ok(to.includes("mage-hand") && !to.includes("shield") && !to.includes("minor-illusion"));
  assert.ok(!to.includes("tasha-scheggia-della-mente"));
  pc.enabledClassFeatureIds.push(EXTRA_WIZARD);
  assert.ok(wizardFormulas(pc).to.includes("tasha-scheggia-della-mente"));
});

test("MG2b · solo un trucchetto da Mago, senza perdere origine, preferiti, manuali o preparazione",()=>{
  const pc=card(),snapshot=structuredClone(pc);
  for(const from of ["light","mending","minor-illusion","shield","assente"])
    assert.equal(changeWizardCantrip(pc,from,"mage-hand"),null);
  for(const to of ["shield","mending","light","fire-bolt","magic-missile","tasha-scheggia-della-mente","assente"])
    assert.equal(changeWizardCantrip(pc,"fire-bolt",to),null);
  const book=changeWizardCantrip(pc,"fire-bolt","mage-hand");
  assert.deepEqual(pc,snapshot);
  assert.deepEqual(book.spellIds,["mage-hand",...pc.spellbook.spellIds.slice(1)]);
  assert.deepEqual(book.pinnedIds,["shield","mage-hand"]);
  assert.deepEqual(book.unpreparedIds,pc.spellbook.unpreparedIds);
  assert.deepEqual(book.manualIds,pc.spellbook.manualIds);
  assert.equal(book.classBySpell["mage-hand"],"mago");
  assert.ok(!Object.hasOwn(book.classBySpell,"fire-bolt"));
  assert.equal(book.classBySpell["minor-illusion"],"stregone");
  const ready=spellbookGroupsForProfile({...pc,spellbook:book}).flatMap(g=>g.spells);
  assert.ok(ready.some(s=>s.id==="mage-hand" && s.prepared && s.bookClass==="mago"));
  assert.ok(!ready.some(s=>s.id==="fire-bolt"));
  assert.equal(changeWizardCantrip({...pc,spellbook:book},"fire-bolt","ray-of-frost"),null);
});

test("MG2b · libro senza classe assegnata al Mago puro e protezione degli incantesimi di origine diversa",()=>{
  const pc=card();
  pc.characterBuild.length=1;
  assert.deepEqual(wizardFormulas(pc).from.sort(),["fire-bolt","light"]);
  pc.spellbook.spellIds=["shield"];
  assert.equal(wizardFormulas(pc),null);
});
