import test from "node:test";
import assert from "node:assert/strict";
import {getAvailableClassFeatures,CLASS_FEATURE_SUBCLASSES} from "../src/classFeatureCatalog.js";
import {subclassGrantedSpells} from "../src/subclassSpellsCatalog.js";
import {getSpellDefinition} from "../src/spells-srd.js";

// Number of entries granted at each origin threshold, including choices.
const origins=[
  ["discendenza-draconica","phb2014",2,1],["magia-selvaggia","phb2014",2,1],
  ["anima-divina","xanathar",7,1],["magia-delle-ombre","xanathar",2,1],
  ["stregoneria-della-tempesta","xanathar",2,2],
  ["mente-aberrante","tasha",2,2],["anima-meccanica","tasha",2,1],
];
const build=(origin,level)=>[{classId:"stregone",level,subclassId:"stregone-"+origin},
  ...(level<20?[{classId:"mago",level:20-level}]:[])];
const spells={
  "mente-aberrante":[
    "phb2014-braccia-di-hadar phb2014-sussurri-dissonanti tasha-scheggia-della-mente",
    "calm-emotions detect-thoughts","phb2014-fame-di-hadar sending",
    "black-tentacles tasha-evoca-aberrazione","telepathic-bond telekinesis",
  ],
  "anima-meccanica":[
    "alarm protection-from-evil-and-good","aid lesser-restoration","dispel-magic protection-from-energy",
    "freedom-of-movement tasha-evoca-costrutto","greater-restoration wall-of-force",
  ],
};

test("ST0 · sette origini del 2014 e dei supplementi",()=>{
  assert.deepEqual(CLASS_FEATURE_SUBCLASSES.filter(s=>s.classId==="stregone" && ["phb2014","xanathar","tasha"].includes(s.source))
    .map(s=>s.id).sort(),origins.map(([key])=>"stregone-"+key).sort());
});
for(const [key,source,first,sixth] of origins) test("ST0 · "+key+" dal 1° al 20° con eventuali livelli da Mago",()=>{
  for(let level=1;level<=20;level++){
    const characterBuild=build(key,level);
    const rows=getAvailableClassFeatures(characterBuild).filter(f=>f.classId==="stregone" && f.subclassId);
    assert.ok(rows.every(f=>f.source===source && f.subclassId==="stregone-"+key));
    const expected=[...Array(first).fill(1),...Array(sixth).fill(6),14,18].filter(n=>n<=level);
    assert.deepEqual(rows.map(f=>f.minimumLevel).sort((a,b)=>a-b),expected);
    if(!spells[key])continue;
    const grants=subclassGrantedSpells({characterBuild}).filter(g=>g.classId==="stregone");
    const required=spells[key].flatMap((ids,i)=>i*2+1>level?[]:ids.split(" ").map(id=>id+"@"+(2*i+1)));
    assert.deepEqual(grants.map(g=>g.spellId+"@"+g.classLevel).sort(),required.sort());
    for(const g of grants)assert.ok(getSpellDefinition(g.spellId),g.spellId);
  }
});
