import test from "node:test";
import assert from "node:assert/strict";
import {spellbookGroupsForProfile,spellbookPreparation,wizardSchoolBook} from "../src/spellbookCatalog.js";
import {wizardBookFields} from "../src/wizardSpells.js";

const school="mago-scuola-di-negromanzia",id="animate-dead";
const pc=(level=6,subclassId=school)=>({characterBuild:[{classId:"mago",subclassId,level}],abilityModifiers:{int:4},
  spellbook:{spellIds:["light","shield","detect-magic"],pinnedIds:["shield"],unpreparedIds:["detect-magic"]}});
const rows=card=>spellbookGroupsForProfile(card).flatMap(g=>g.spells).filter(s=>s.id===id);
test("MG7c · Animare Morti entra nel libro solo dal 6° da Negromante, senza preparazione gratuita",()=>{
  for (const card of [pc(5),pc(6,"mago-scuola-di-illusione"),{...pc(),classFeaturesConfigured:true,enabledClassFeatureIds:["mago-incantesimi"]}])
    assert.deepEqual(rows(card),[]);
  const card=pc(),copy=structuredClone(card);
  const [spell]=rows(card);
  assert.equal(spell.bookClass,"mago");
  assert.equal(spell.prepared,false);
  assert.ok(!spell.granted);
  assert.equal(spellbookPreparation(card).prepared,1);
  assert.deepEqual(card,copy);
  const book=wizardSchoolBook(card);
  assert.deepEqual(book.pinnedIds,["shield"]);
  assert.deepEqual(book.unpreparedIds,["detect-magic",id]);
  const prepared={...card,spellbook:{...book,unpreparedIds:["detect-magic"]}};
  assert.equal(rows(prepared)[0].prepared,true);
  assert.equal(spellbookPreparation(prepared).prepared,2);
  assert.deepEqual(wizardSchoolBook(prepared),prepared.spellbook);
});
test("MG7c · in multiclasse conserva origine, preferiti e preparazione del libro precedente",()=>{
  const card=pc();
  card.characterBuild.push({classId:"chierico",level:5});
  assert.equal(rows(card)[0].bookClass,"mago");
  card.spellbook.spellIds.push(id);
  card.spellbook.pinnedIds.push(id);
  card.spellbook.classBySpell={[id]:"chierico"};
  assert.equal(rows(card).length,1);
  assert.equal(rows(card)[0].bookClass,"chierico");
  assert.equal(rows(card)[0].prepared,true);
  assert.equal(rows(card)[0].pinned,true);
  assert.deepEqual(wizardSchoolBook(card),card.spellbook);
});
test("MG7c · il libro può iniziare vuoto e il nuovo incantesimo è eleggibile come Personale",()=>{
  const card=pc(20);
  delete card.spellbook;
  assert.equal(rows(card).length,1);
  assert.ok(wizardBookFields(card).some(field=>field.key==="signature" && field.options.some(s=>s.id===id)));
});