import test from "node:test";
import assert from "node:assert/strict";
import { sorcererSpellStatus, replaceDivineSpell } from "../src/sorcererSpells.js";
import { subclassGrantedSpells } from "../src/subclassSpellsCatalog.js";
import { spellbookGroupsForProfile } from "../src/spellbookCatalog.js";
import { sanitizeSpellbook,hasSpellbook } from "../src/spellbookCore.js";
const divine="stregone-anima-divina-magia-divina";
const profile=(affinity,level=1)=>({
  characterBuild:[{classId:"stregone",subclassId:"stregone-anima-divina",level}],
  enabledClassFeatureIds:["stregone-incantesimi",divine,divine+"-"+affinity],
  classFeaturesConfigured:true,
});
test("ST6b · solo un incantesimo di livello accessibile del Chierico, con nuova lettura e ripristino",()=>{
  const pc=profile("caos",2);
  pc.characterBuild.push({classId:"warlock",level:18});
  for (const id of ["sacred-flame","shield","spiritual-weapon","missing","bane"])
    assert.equal(replaceDivineSpell(pc,id),null,id);
  const book=replaceDivineSpell(pc,"guiding-bolt");
  assert.ok(hasSpellbook(book));
  assert.deepEqual(book.spellIds,[]);
  const changed={...pc,spellbook:sanitizeSpellbook(book)};
  assert.deepEqual(granted(changed),["guiding-bolt"]);
  assert.ok(sorcererSpellStatus(changed).choices.includes("bane"));
  assert.equal(sorcererSpellStatus(changed).count,0);
  assert.deepEqual(granted({...changed,...profile("legge",2)}),["bless"]);
  assert.deepEqual(granted({...changed,...profile("caos")}),["bane"]);
  const reset=replaceDivineSpell(changed,"bane");
  assert.deepEqual(reset,{spellIds:[],pinnedIds:[]});
  assert.equal(hasSpellbook(reset),false);
  assert.equal(replaceDivineSpell(profile("caos"),"guiding-bolt"),null);
});
test("ST6b · il nuovo incantesimo rispetta il livello da Stregone anche in importazione",()=>{
  const pc=profile("legge",3);
  const spellbook=replaceDivineSpell(pc,"spiritual-weapon");
  assert.deepEqual(granted({...pc,spellbook}),["spiritual-weapon"]);
  assert.deepEqual(granted({...profile("legge",2),spellbook}),["bless"]);
  for(const spellId of ["shield","sacred-flame","wish","unknown"]){
    const tampered={...spellbook,divineMagic:{...spellbook.divineMagic,spellId}};
    assert.deepEqual(granted({...pc,spellbook:tampered}),["bless"]);
  }
});
test("ST6b · rimuove il duplicato importato, preserva il libro altrui e le scelte manuali",()=>{
  const pc={...profile("bene",3),spellbook:{spellIds:["cure-wounds","bane"],pinnedIds:["cure-wounds"]}};
  const original=structuredClone(pc);
  assert.equal(replaceDivineSpell(pc,"bane"),null);
  const book=replaceDivineSpell(pc,"guiding-bolt");
  assert.deepEqual(book.spellIds,["bane"]);
  assert.deepEqual(book.pinnedIds,[]);
  assert.deepEqual(pc,original);
  pc.characterBuild.push({classId:"chierico",level:1});
  for (const extra of [{},{classBySpell:{"cure-wounds":"chierico"}},{manualIds:["cure-wounds"]}]) {
    const changed=replaceDivineSpell({...pc,spellbook:{...pc.spellbook,...extra}},"guiding-bolt");
    assert.deepEqual(changed.spellIds,pc.spellbook.spellIds);
  }
});
const granted=pc=>subclassGrantedSpells(pc).filter(g=>g.classId==="stregone").map(g=>g.spellId);
for(const [choice,id] of Object.entries({bene:"cure-wounds",male:"inflict-wounds",legge:"bless",caos:"bane",neutralita:"protection-from-evil-and-good"})){
  test("ST6a · "+choice+" dà un incantesimo aggiuntivo, anche se già importato",()=>{
    const pc=profile(choice);
    assert.deepEqual(granted(pc),[id]);
    pc.spellbook={spellIds:[id,"guiding-bolt","shield","sacred-flame"],unpreparedIds:[id]};
    const row=sorcererSpellStatus(pc);
    assert.equal(row.count,2);
    assert.equal(row.cantrips,1);
    assert.deepEqual(row.warnings,[]);
    const spell=spellbookGroupsForProfile(pc).flatMap(g=>g.spells).filter(s=>s.id===id);
    assert.equal(spell.length,1);
    assert.ok(spell[0].prepared && spell[0].granted);
    assert.ok(!row.choices.includes(id));
  });
}
test("ST6a · Chierico con livello da Stregone, senza ereditare le opzioni del Chierico",()=>{
  const pc=profile("caos",2);
  pc.characterBuild.push({classId:"mago",level:18});
  const list=sorcererSpellStatus(pc).choices;
  assert.ok(list.includes("guiding-bolt") && list.includes("sacred-flame"));
  assert.equal(list.length,new Set(list).size);
  assert.ok(!list.includes("spiritual-weapon"));
  pc.characterBuild[0].level=3;
  pc.characterBuild[1].level=17;
  assert.ok(sorcererSpellStatus(pc).choices.includes("spiritual-weapon"));
});
test("ST6a · nessuna affinità implicita e nessuna concessione con privilegio disattivato o altra origine",()=>{
  const pc=profile("bene");
  delete pc.enabledClassFeatureIds;
  delete pc.classFeaturesConfigured;
  assert.deepEqual(granted(pc),[]);
  assert.ok(sorcererSpellStatus(pc).choices.includes("inflict-wounds"));
  for (const other of [{...profile("bene"),enabledClassFeatureIds:["stregone-incantesimi",divine+"-bene"]},
    {...profile("bene"),characterBuild:[{classId:"stregone",level:1,subclassId:"stregone-magia-selvaggia"}]}]){
    assert.deepEqual(granted(other),[]);
    assert.ok(!sorcererSpellStatus(other).choices.includes("guiding-bolt"));
  }
});
