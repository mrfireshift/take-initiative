import test from "node:test";
import assert from "node:assert/strict";
import {sanitizeSpellbook} from "../src/spellbookCore.js";
import {spellbookGroupsForProfile,spellbookPreparation,spellbookRitualCastable,spellbookTrackerQuickActions} from "../src/spellbookCatalog.js";
import {mergeImportedSpellbook} from "../src/characterSheetImportCore.js";
import {paladinSpellStatus} from "../src/paladinSpells.js";
import {rangerSpellStatus} from "../src/rangerSpells.js";

const build=classId=>[{classId:"paladino",level:2},{classId,level:5}];
const profile=(classId,classBySpell)=>({
  characterBuild:build(classId),abilityModifiers:{cha:0,int:3},
  spellbook:{spellIds:Object.keys(classBySpell),classBySpell},
});
const spells=pc=>spellbookGroupsForProfile(pc).flatMap(g=>g.spells);

test("P3c · origine solo per incantesimi presenti e classi valide, conservata negli import",()=>{
  const base={pinnedIds:[],spellIds:["bless","hex"],classBySpell:{bless:"paladino",hex:"warlock"}};
  assert.deepEqual(sanitizeSpellbook({...base,classBySpell:{...base.classBySpell,aid:"paladino"}}),base);
  assert.deepEqual(sanitizeSpellbook({...base,classBySpell:{bless:"inventata",hex:["warlock"]}}),{spellIds:base.spellIds,pinnedIds:[]});
  assert.deepEqual(mergeImportedSpellbook(base,{spellIds:["hex"]},"replace").classBySpell,{hex:"warlock"});
  assert.deepEqual(mergeImportedSpellbook(base,{spellIds:["hex"]}).classBySpell,base.classBySpell);
});

test("P3c · un conosciuto non occupa preparazioni e rimane lanciabile anche con una vecchia spunta",()=>{
  for (const classId of ["warlock","stregone","bardo","ranger"]) {
    const pc=profile(classId,{bless:"paladino","detect-magic":classId});
    pc.spellbook.unpreparedIds=["detect-magic"];
    const known=spells(pc).find(s=>s.id==="detect-magic");
    assert.ok(known.prepared && known.known);
    assert.equal(spellbookPreparation(pc).prepared,1);
    assert.equal(paladinSpellStatus(pc).count,1);
    assert.equal(spellbookRitualCastable(pc,known),classId==="bardo");
    assert.ok(spellbookTrackerQuickActions(pc).some(a=>a.id==="book:detect-magic"));
    if (classId==="ranger") assert.equal(rangerSpellStatus(pc).count,1);
  }
});

test("P3c · limite del Paladino indipendente dal Mago, rituali attribuiti alla classe corretta",()=>{
  const pc=profile("mago",{bless:"paladino","detect-magic":"paladino",alarm:"mago"});
  pc.spellbook.unpreparedIds=["alarm"];
  const prep=spellbookPreparation(pc);
  assert.deepEqual(prep.classes.map(c=>[c.prepared,c.limit]),[[2,1],[0,8]]);
  assert.ok(prep.prepared<prep.limit && prep.over);
  assert.match(paladinSpellStatus(pc).summary,/Superato/);
  const ritual=id=>spellbookRitualCastable(pc,spells(pc).find(s=>s.id===id));
  assert.equal(ritual("detect-magic"),false);
  assert.equal(ritual("alarm"),true);
});

test("P3c · libro misto senza assegnazione e classe non più attiva mantengono le preparazioni precedenti",()=>{
  const pc=profile("mago",{bless:"paladino",alarm:"bardo","detect-magic":""});
  pc.spellbook.unpreparedIds=["alarm"];
  assert.equal(spellbookPreparation(pc).prepared,2);
  assert.equal(spellbookPreparation(pc).unassigned,1);
  assert.equal(spells(pc).find(s=>s.id==="alarm").prepared,false);
  assert.match(paladinSpellStatus(pc).summary,/condiviso/i);
});
