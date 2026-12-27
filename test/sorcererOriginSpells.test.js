import test from "node:test";
import assert from "node:assert/strict";
import {getSpellDefinition} from "../src/spells-srd.js";
import {sanitizeSpellbook,hasSpellbook} from "../src/spellbookCore.js";
import {subclassGrantedSpells,originSpellChoices,replaceOriginSpell} from "../src/subclassSpellsCatalog.js";
import {sorcererSpellStatus} from "../src/sorcererSpells.js";
const aberrant="stregone-mente-aberrante",clock="stregone-anima-meccanica";
const build=(subclassId,level=9,spellbook={})=>({characterBuild:[{classId:"stregone",subclassId,level}],spellbook});
const ids=p=>subclassGrantedSpells(p).map(s=>s.spellId);
const hadar="phb2014-braccia-di-hadar",hex="phb2014-sortilegio",agathys="phb2014-armatura-di-agathys";
test("ST9a · due origini e 40 livelli, ogni opzione è di pari livello e della scuola ammessa",()=>{
  for(const origin of [aberrant,clock]) for(let level=1;level<=20;level++){
    const p=build(origin,level),choices=originSpellChoices(p);
    assert.equal(choices.length,Math.min(5,Math.ceil(level/2))*2+(origin===aberrant?1:0));
    for (const row of choices) {
      assert.ok(row.options.length);
      assert.ok(!row.options.some(id=>ids(p).includes(id)));
      for(const id of row.options) {
        const spell=getSpellDefinition(id);
        assert.equal(spell.level,getSpellDefinition(row.original).level);
        assert.ok((origin===aberrant?["enchantment","divination","Ammaliamento","Divinazione"]:["abjuration","transmutation","Abiurazione","Trasmutazione"]).includes(spell.school||spell.italianReference?.school),id);
      }
    }
  }
});
test("ST9a · Sortilegio e Armatura di Agathys, senza consumare appresi, anche se il libro è vuoto",()=>{
  for(const [origin,original,id] of [[aberrant,hadar,hex],[clock,"alarm",agathys]]){
    const p=build(origin,2);
    const book=replaceOriginSpell(p,original,id);
    assert.ok(hasSpellbook(book));
    p.spellbook=sanitizeSpellbook(JSON.parse(JSON.stringify(book)));
    assert.ok(ids(p).includes(id) && !ids(p).includes(original));
    assert.equal(sorcererSpellStatus(p).count,0);
    assert.equal(replaceOriginSpell(p,original,origin===clock?hex:agathys),null);
    const reset=replaceOriginSpell(p,original,original);
    assert.ok(reset && !hasSpellbook(reset));
  }
});
test("ST9a · limiti per classe, duplicati, importazione e correzione di una scheda di alto livello",()=>{
  const p=build(aberrant,1);
  assert.equal(replaceOriginSpell(p,hadar,"command"),null);
  assert.equal(replaceOriginSpell(p,hadar,"detect-thoughts"),null);
  assert.equal(replaceOriginSpell(p,hadar,"shield"),null);
  p.spellbook=replaceOriginSpell(p,hadar,hex);
  assert.equal(replaceOriginSpell(p,"phb2014-sussurri-dissonanti","sleep"),null);
  p.characterBuild[0].level=2;
  assert.ok(replaceOriginSpell(p,"phb2014-sussurri-dissonanti","sleep"));
  assert.equal(replaceOriginSpell(p,"phb2014-sussurri-dissonanti",hex),null);
  const old=build(aberrant,5,{sorcererOrigin:{[hadar]:"fireball",alarm:agathys}});
  assert.ok(ids(old).includes(hadar) && !ids(old).includes(agathys));
  const high=build(clock,9);
  high.spellbook=replaceOriginSpell(high,"wall-of-force","xanathar-trasmutare-roccia");
  assert.ok(ids(high).includes("xanathar-trasmutare-roccia"));
  assert.equal(replaceOriginSpell(high,"greater-restoration","passwall"),null);
  high.characterBuild[0].level=10;
  assert.ok(replaceOriginSpell(high,"greater-restoration","passwall"));
});
test("ST9a · il cambio non cancella la copia di un’altra classe",()=>{
  const p=build(aberrant,2,{spellIds:[hadar],classBySpell:{[hadar]:"warlock"}});
  p.characterBuild.push({classId:"warlock",level:3});
  const book=replaceOriginSpell(p,hadar,"sleep");
  assert.deepEqual(book.spellIds,[hadar]);
  assert.equal(book.classBySpell[hadar],"warlock");
  assert.equal(originSpellChoices(build("stregone-anima-divina")).length,0);
});
