import test from "node:test";
import assert from "node:assert/strict";
import {getEnabledClassFeatures} from "../src/classFeatureCatalog.js";
import {subclassGrantedSpells} from "../src/subclassSpellsCatalog.js";

const oaths={
  "degli-antichi":"phb2014-colpo-intrappolante speak-with-animals moonbeam misty-step plant-growth protection-from-energy ice-storm stoneskin commune-with-nature tree-stride",
  "di-devozione":"protection-from-evil-and-good sanctuary lesser-restoration zone-of-truth beacon-of-hope dispel-magic freedom-of-movement guardian-of-faith commune flame-strike",
  "di-vendetta":"bane hunters-mark hold-person misty-step haste protection-from-energy banishment dimension-door hold-monster scrying",
  "di-conquista":"phb2014-armatura-di-agathys command hold-person spiritual-weapon bestow-curse fear dominate-beast stoneskin cloudkill dominate-person",
  "di-redenzione":"sanctuary sleep calm-emotions hold-person counterspell hypnotic-pattern resilient-sphere stoneskin hold-monster wall-of-force",
  "di-gloria":"guiding-bolt heroism enhance-ability magic-weapon haste protection-from-energy compulsion freedom-of-movement commune flame-strike",
  "delle-sentinelle":"alarm detect-magic moonbeam see-invisibility counterspell nondetection phb2014-aura-di-purezza banishment hold-monster scrying"
};

for (const [oath,list] of Object.entries(oaths)) {
  test("P0 · soglie dei dieci incantesimi e accesso al giuramento "+oath,()=>{
    const subclassId="paladino-giuramento-"+oath;
    for(let level=1;level<=20;level++) {
      const characterBuild=[{classId:"paladino",subclassId,level}];
      if (level<20) characterBuild.push({classId:"guerriero",level:20-level});
      const features=getEnabledClassFeatures({characterBuild}).filter(f=>f.classId==="paladino" && f.subclassId);
      assert.equal(features.length>0,level>=3);
      assert.ok(features.every(f=>f.subclassId===subclassId && f.minimumLevel<=level));
      const expected=[3,5,9,13,17].filter(l=>level>=l).length*2;
      const actual=subclassGrantedSpells({characterBuild}).filter(s=>s.classId==="paladino");
      assert.deepEqual(actual.map(s=>s.spellId).sort(),list.split(" ").slice(0,expected).sort(),"livello "+level);
    }
  });
}
