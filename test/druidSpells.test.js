import test from "node:test";
import assert from "node:assert/strict";
import {getAvailableClassFeatures,getEnabledClassFeatures} from "../src/classFeatureCatalog.js";
import {getSpellDefinition} from "../src/spells-srd.js";
import {druidSpells,druidSpellStatus} from "../src/druidSpells.js";
import {EXTRA_DRUID,extraDruidSpells,DRUID_VERSATILITY} from "../src/druidOptions.js";
import {spellbookGroupsForProfile,spellbookPreparation,spellbookRitualCastable} from "../src/spellbookCatalog.js";
const profile=(level,spellIds=[],subclassId="")=>({
  characterBuild:[{classId:"druido",level,subclassId}],abilityModifiers:{wis:3},spellbook:{spellIds},
});
const withExtra=pc=>({...pc,classFeaturesConfigured:true,enabledClassFeatureIds:["druido-incantesimi",EXTRA_DRUID]});
const land="druido-circolo-della-terra";
test("DR1 · lista PHB e Xanathar, soglie e due opzioni indipendenti",()=>{
  assert.equal(new Set([...druidSpells,...extraDruidSpells]).size,166);
  for(const id of [...druidSpells,...extraDruidSpells]) assert.equal(getSpellDefinition(id)?.id,id);
  assert.equal(druidSpells.filter(id=>id.startsWith("xanathar-")).length,40);
  for(let level=1;level<=20;level++){
    const pc=profile(level),row=druidSpellStatus(pc);
    assert.deepEqual([row.limit,row.maximum,row.cantripLimit],[level+3,Math.min(9,Math.ceil(level/2)),level>=10?4:level>=4?3:2]);
    assert.equal(row.choices.length,[39,62,79,99,117,133,139,146,150][row.maximum-1]);
    assert.deepEqual(row.choices.filter(id=>extraDruidSpells.includes(id)),[]);
    const more=druidSpellStatus(withExtra(pc));
    assert.deepEqual(more.choices.filter(id=>extraDruidSpells.includes(id)),
      extraDruidSpells.filter(id=>getSpellDefinition(id).level<=row.maximum));
    assert.equal(getAvailableClassFeatures(pc.characterBuild).some(f=>f.id===DRUID_VERSATILITY),level>=4);
    assert.ok(!getEnabledClassFeatures(withExtra(pc)).some(f=>f.id===DRUID_VERSATILITY));
    assert.equal(druidSpellStatus(profile(level,[],land)).cantripLimit,row.cantripLimit+Number(level>=2));
  }
  assert.equal(druidSpellStatus({...profile(1),abilityModifiers:{wis:-2}}).limit,1);
  assert.equal(druidSpellStatus({...profile(1),abilityModifiers:{}}).limit,null);
  assert.equal(druidSpellStatus({characterBuild:[{classId:"mago",level:20}]}),null);
  assert.equal(druidSpellStatus({...profile(6),classFeaturesConfigured:true,enabledClassFeatureIds:[]}),null);
});
test("DR1 · Terra concede un trucchetto in più, Spore concede Tocco Gelido fuori dal limite",()=>{
  const ids=["guidance","produce-flame","shillelagh"];
  assert.match(druidSpellStatus(profile(2,ids)).summary,/trucchetti/);
  assert.equal(druidSpellStatus(profile(2,ids,land)).summary,"");
  const pc=profile(3,["chill-touch","guidance","produce-flame","detect-magic","entangle","fireball"],"druido-circolo-delle-spore");
  pc.spellbook.unpreparedIds=["detect-magic","gentle-repose"];
  pc.spellbook.manualIds=["fireball"];
  const status=druidSpellStatus(pc);
  assert.equal(status.count,2);
  assert.equal(status.count,spellbookPreparation(pc).prepared);
  assert.equal(status.cantrips,2);
  assert.equal(status.summary,"");
  const ritual=id=>spellbookRitualCastable(pc,spellbookGroupsForProfile(pc).flatMap(g=>g.spells).find(s=>s.id===id));
  assert.equal(ritual("gentle-repose"),true);
  assert.equal(ritual("detect-magic"),false);
  pc.spellbook.unpreparedIds=[];
  assert.equal(ritual("detect-magic"),true);
  const fire=druidSpellStatus(profile(2,[],"druido-circolo-della-fiamma"));
  assert.equal(fire.count,0);
  assert.ok(!fire.choices.includes("cure-wounds"));
});
test("DR1 · la preparazione segue i livelli della classe di origine, anche con Magia del Patto",()=>{
  for(const classId of ["mago","warlock","chierico"]){
    const pc=profile(2,["fireball","moonbeam","entangle","magic-missile"]);
    pc.characterBuild.push({classId,level:18});
    pc.spellbook.classBySpell={fireball:classId,moonbeam:"druido",entangle:"druido","magic-missile":"druido"};
    const row=druidSpellStatus(pc);
    assert.equal(row.count,3);
    assert.ok(row.maximum===1 && !row.choices.includes("heat-metal"));
    assert.deepEqual(row.tooHigh,["moonbeam"]);
    assert.deepEqual(row.outside,["magic-missile"]);
    assert.match(row.summary,/Druido/);
  }
  assert.match(druidSpellStatus({...profile(1,["entangle","goodberry"]),abilityModifiers:{wis:-1}}).summary,/Troppi incantesimi/);
});
