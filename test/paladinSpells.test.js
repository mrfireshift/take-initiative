import test from "node:test";
import assert from "node:assert/strict";
import {getSpellDefinition} from "../src/spells-srd.js";
import {paladinSpellStatus,paladinSpells} from "../src/paladinSpells.js";
import {spellbookPreparation} from "../src/spellbookCatalog.js";

const profile=(level,spellIds=[])=>({
  characterBuild:[{classId:"paladino",level}],abilityModifiers:{cha:3},spellbook:{spellIds},
});

test("P3b · lista PHB e Xanathar, soglie da Paladino dal 2° al 20° e minimo di un preparato",()=>{
  assert.equal(paladinSpellStatus(profile(1)),null);
  assert.equal(paladinSpellStatus({...profile(5),classFeaturesConfigured:true,enabledClassFeatureIds:[]}),null);
  assert.equal(new Set(paladinSpells).size,48);
  for (const id of paladinSpells) assert.equal(getSpellDefinition(id)?.id,id);
  assert.equal(paladinSpells.filter(id=>id.startsWith("xanathar-")).length,3);
  for (let level=2;level<=20;level++) {
    const row=paladinSpellStatus(profile(level));
    assert.deepEqual([row.maximum,row.limit],[Math.ceil(level/4),3+Math.floor(level/2)]);
    assert.equal(row.choices.length,[16,24,34,41,48][row.maximum-1]);
    assert.ok(!row.choices.includes("warding-bond"));
  }
  assert.equal(paladinSpellStatus({...profile(2),abilityModifiers:{cha:-2}}).limit,1);
  assert.equal(paladinSpellStatus({...profile(2),abilityModifiers:{}}).limit,null);
});

test("P3b · giuramento, manuali, trucchetti e preparazione effettiva nella scheda",()=>{
  const pc=profile(5,["aid","bless","bless","light","fireball","sanctuary","revivify","warding-bond"]);
  pc.characterBuild[0].subclassId="paladino-giuramento-di-devozione";
  pc.spellbook.unpreparedIds=["bless","sanctuary"];
  pc.spellbook.manualIds=["fireball"];
  const row=paladinSpellStatus(pc);
  assert.equal(row.count,spellbookPreparation(pc).prepared);
  assert.equal(row.count,4);
  assert.deepEqual(row.outside,["warding-bond"]);
  assert.deepEqual(row.tooHigh,["revivify"]);
  for (const id of ["aid","bless","lesser-restoration","sanctuary"]) assert.ok(!row.choices.includes(id));
  assert.match(row.summary,/4\/5/);
});

test("P3b · slot condivisi e del Patto non sbloccano altri livelli della lista",()=>{
  for (const classId of ["mago","ranger","warlock"]) {
    const pc=profile(4,["fireball","bless"]);
    pc.characterBuild.push({classId,level:10});
    const row=paladinSpellStatus(pc);
    assert.ok(row.shared && row.maximum===1 && !row.choices.includes("aid"));
    assert.deepEqual(row.outside,[]);
    assert.deepEqual(row.tooHigh,[]);
    assert.match(row.summary,/condiviso/i);
  }
});
