import test from "node:test";
import assert from "node:assert/strict";
import {getSpellDefinition} from "../src/spells-srd.js";
import {getEnabledClassFeatures,getAvailableClassFeatures} from "../src/classFeatureCatalog.js";
import {EXTRA_CLERIC,CLERIC_VERSATILITY,extraClericSpells} from "../src/clericOptions.js";
import {clericSpells,clericSpellStatus} from "../src/clericSpells.js";
import {spellbookGroupsForProfile,spellbookPreparation,spellbookRitualCastable} from "../src/spellbookCatalog.js";
const profile=(level,spellIds=[],subclassId="")=>({
  characterBuild:[{classId:"chierico",level,subclassId}],abilityModifiers:{wis:3},spellbook:{spellIds},
});
test("CH7e · Luce è aggiuntiva, una sola volta anche se già sul libro",()=>{
  for (const known of [[],["light"]]) {
    const pc=profile(1,["guidance","sacred-flame","thaumaturgy",...known],"chierico-dominio-della-luce");
    const rows=()=>spellbookGroupsForProfile(pc).flatMap(g=>g.spells).filter(s=>s.id==="light");
    assert.equal(rows().length,1);
    assert.ok(rows()[0].granted && rows()[0].prepared);
    assert.equal(clericSpellStatus(pc).cantrips,3);
    assert.ok(!clericSpellStatus(pc).choices.includes("light"));
    pc.characterBuild.push({classId:"guerriero",level:3,subclassId:"guerriero-arciere-arcano"});
    assert.equal(rows().length,1);
    pc.characterBuild[0].subclassId="chierico-dominio-della-vita";
    assert.equal(rows().length,known.length);
  }
});
test("CH8c · Salvare i Morenti è aggiuntivo, una sola volta anche se già sul libro",()=>{
  const feature=getEnabledClassFeatures(profile(1,[],"chierico-dominio-della-tomba")).find(f=>f.grantedCantrip==="spare-the-dying");
  assert.equal(feature.activation.primary,"passiva");
  assert.equal(feature.quickActionEligible,false);
  for (const known of [[],["spare-the-dying"]]) {
    const pc=profile(1,["guidance","sacred-flame","thaumaturgy",...known],"chierico-dominio-della-tomba");
    const rows=()=>spellbookGroupsForProfile(pc).flatMap(g=>g.spells).filter(s=>s.id==="spare-the-dying");
    assert.equal(rows().length,1);
    assert.ok(rows()[0].granted && rows()[0].prepared);
    assert.equal(clericSpellStatus(pc).cantrips,3);
    assert.ok(!clericSpellStatus(pc).choices.includes("spare-the-dying"));
    pc.characterBuild.push({classId:"guerriero",level:3,subclassId:"guerriero-arciere-arcano"});
    assert.equal(rows().length,1);
    pc.characterBuild[0].subclassId="chierico-dominio-della-vita";
    assert.equal(rows().length,known.length);
  }
});
test("CH6d · Accolito non consuma un posto, anche con una scelta comune alle due liste",async()=>{
  const {acolyteCast}=await import("../src/clericNature.js");
  const pc=profile(1,["guidance","light","sacred-flame"],"chierico-dominio-della-natura");
  assert.ok(clericSpellStatus(pc).choices.includes("produce-flame"));
  pc.spellbook.spellIds.push("produce-flame");
  assert.equal(clericSpellStatus(pc).cantrips,3);
  assert.deepEqual(clericSpellStatus(pc).warnings,[]);
  assert.equal(acolyteCast(pc,"produce-flame"),true);
  assert.ok(!clericSpellStatus(pc).choices.includes("poison-spray"));
  pc.spellbook.spellIds.push("poison-spray");
  assert.equal(clericSpellStatus(pc).outside.length,1);
  pc.spellbook.spellIds=["light","sacred-flame","thaumaturgy","guidance"];
  assert.equal(clericSpellStatus(pc).cantrips,3);
  assert.equal(acolyteCast(pc,"guidance"),true);
  assert.equal(acolyteCast(withExtra(pc),"guidance"),false);
});

test("CH6d · contano solo i trucchetti assegnati al Chierico in multiclasse",async()=>{
  const {acolyteCast}=await import("../src/clericNature.js");
  const pc=profile(3,["produce-flame","poison-spray"],"chierico-dominio-della-natura");
  pc.characterBuild.push({classId:"mago",level:17});
  pc.spellbook.classBySpell={"produce-flame":"chierico","poison-spray":"mago"};
  assert.equal(acolyteCast(pc,"produce-flame"),true);
  assert.equal(acolyteCast(pc,"poison-spray"),false);
  assert.deepEqual(clericSpellStatus(pc).warnings,[]);
  assert.equal(clericSpellStatus(pc).cantrips,0);
  assert.ok(!clericSpellStatus(profile(3)).choices.includes("produce-flame"));
});

const withExtra=pc=>({...pc,classFeaturesConfigured:true,enabledClassFeatureIds:["chierico-incantesimi",EXTRA_CLERIC]});
const grants=pc=>spellbookGroupsForProfile(pc).flatMap(g=>g.spells);

test("CH1b · lista, soglie da Chierico e opzioni di Tasha indipendenti",()=>{
  assert.equal(new Set([...clericSpells,...extraClericSpells]).size,121);
  for (const id of [...clericSpells,...extraClericSpells]) assert.equal(getSpellDefinition(id)?.id,id);
  assert.equal(clericSpells.filter(id=>id.startsWith("xanathar-")).length,7);
  for(let level=1;level<=20;level++) {
    const pc=profile(level);
    const row=clericSpellStatus(pc);
    assert.deepEqual([row.limit,row.maximum],[level+3,Math.min(9,Math.ceil(level/2))]);
    assert.equal(row.choices.length,[25,42,63,71,86,96,105,109,113][row.maximum-1]);
    assert.deepEqual(row.choices.filter(id=>extraClericSpells.includes(id)),[]);
    const more=clericSpellStatus(withExtra(pc));
    assert.deepEqual(more.choices.filter(id=>extraClericSpells.includes(id)),
      extraClericSpells.filter(id=>getSpellDefinition(id).level<=row.maximum));
    assert.equal(getAvailableClassFeatures(pc.characterBuild).some(f=>f.id===CLERIC_VERSATILITY),level>=4);
    assert.ok(!getEnabledClassFeatures(withExtra(pc)).some(f=>f.id===CLERIC_VERSATILITY));
  }
  assert.equal(clericSpellStatus({...profile(1),abilityModifiers:{wis:-2}}).limit,1);
  assert.equal(clericSpellStatus({...profile(1),abilityModifiers:{}}).limit,null);
  assert.equal(clericSpellStatus({characterBuild:[{classId:"mago",level:20}]}),null);
  assert.equal(clericSpellStatus({...profile(6),classFeaturesConfigured:true,enabledClassFeatureIds:[]}),null);
});

test("CH1b · rituali preparati, concessioni di dominio bloccate e trucchetti fuori dal limite",()=>{
  const pc=profile(3,["identify","detect-magic","bless","light","guidance","mending","resistance","fireball"],
    "chierico-dominio-della-conoscenza");
  pc.spellbook.unpreparedIds=["identify","detect-magic"];
  pc.spellbook.manualIds=["fireball"];
  const status=clericSpellStatus(pc);
  assert.equal(status.count,2);
  assert.equal(status.count,spellbookPreparation(pc).prepared);
  assert.equal(status.cantrips,4);
  assert.match(status.summary,/trucchetti/);
  assert.deepEqual(status.outside,[]);
  assert.deepEqual(status.tooHigh,[]);
  assert.ok(!status.choices.includes("augury"));
  const ritual=id=>spellbookRitualCastable(pc,grants(pc).find(s=>s.id===id));
  assert.equal(ritual("identify"),true);
  assert.equal(ritual("detect-magic"),false);
  pc.spellbook.unpreparedIds=[];
  assert.equal(ritual("detect-magic"),true);
});

test("CH1b · slot condivisi e del Patto non concedono magie più alte né alterano la classe di origine",()=>{
  for (const classId of ["mago","warlock","bardo"]) {
    const pc=profile(2,["fireball","revivify","bless","magic-missile"]);
    pc.characterBuild.push({classId,level:12});
    pc.spellbook.classBySpell={fireball:classId,revivify:"chierico",bless:"chierico","magic-missile":"chierico"};
    const row=clericSpellStatus(pc);
    assert.equal(row.count,3);
    assert.ok(row.maximum===1 && !row.choices.includes("aid"));
    assert.deepEqual(row.tooHigh,["revivify"]);
    assert.deepEqual(row.outside,["magic-missile"]);
    assert.match(row.summary,/Chierico/);
  }
});
