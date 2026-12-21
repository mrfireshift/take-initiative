import test from "node:test";
import assert from "node:assert/strict";
import { spellbookGroupsForProfile, spellbookRitualCastable, spellbookTrackerQuickActions } from "../src/spellbookCatalog.js";
import { classChoiceStatus } from "../src/classChoiceCore.js";

const path="barbaro-cammino-del-combattente-totemico";
const seeker=path+"-cercatore-di-spiriti", walker=path+"-viandante-spirituale";
const barbarian=level=>({characterBuild:[{classId:"barbaro",level,subclassId:path}]});
const book=card=>spellbookGroupsForProfile(card).flatMap(group=>group.spells);
const animals="speak-with-animals", sense="phb2014-percezione-delle-bestie", nature="commune-with-nature";

test("BA6a · due rituali al 3° e il terzo al 10°, anche senza un libro salvato",()=>{
  assert.deepEqual(book(barbarian(2)),[]);
  for (const level of [3,9,10,20]) {
    const card=barbarian(level);
    const expected=level<10?[animals,sense]:[animals,sense,nature];
    assert.deepEqual(book(card).map(s=>s.id),expected);
    assert.ok(book(card).every(s=>s.prepared && s.ritualOnly && spellbookRitualCastable(card,s)));
    assert.ok(book(card)[1].concentration);
    const actions=spellbookTrackerQuickActions(card);
    assert.deepEqual(actions.map(a=>a.spellId),expected);
    assert.ok(actions.every(a=>a.cost==="free" && a.label.includes("rituale")));
  }
});

test("BA6a · privilegi disattivabili separatamente, nessun rituale per un altro cammino",()=>{
  const card={...barbarian(10),classFeaturesConfigured:true,enabledClassFeatureIds:[walker]};
  assert.deepEqual(book(card).map(s=>s.id),[nature]);
  card.enabledClassFeatureIds=[seeker];
  assert.deepEqual(book(card).map(s=>s.id),[animals,sense]);
  card.characterBuild[0].subclassId="barbaro-cammino-del-berserker";
  assert.deepEqual(book(card),[]);
});

test("BA6a · il Ranger conserva il lancio normale e guadagna il rituale senza doppioni",()=>{
  const card=barbarian(3);
  card.characterBuild.push({classId:"ranger",level:5});
  card.spellbook={spellIds:[animals]};
  assert.equal(book(card).filter(s=>s.id===animals).length,1);
  const spell=book(card)[0];
  assert.ok(!spell.ritualOnly && spell.prepared && spellbookRitualCastable(card,spell));
});

test("BA6a · tre scelte indipendenti, si può ripetere l’animale ma non sceglierne due nello stesso gruppo",()=>{
  const card=barbarian(14);
  const groups=["spirito-totemico","aspetto-della-bestia","sintonia-totemica"].map(id=>path+"-"+id);
  card.enabledClassFeatureIds=groups.map((id,i)=>id+(i===1?"-lupo":"-orso"));
  for (const id of groups) assert.deepEqual(classChoiceStatus(card).get(id),{count:1,limit:1,warnings:[]});
  card.enabledClassFeatureIds.push(groups[0]+"-aquila");
  assert.ok(classChoiceStatus(card).get(groups[0]).warnings.length);
  card.characterBuild[0].level=5;
  assert.equal(classChoiceStatus(card).size,1);
});
