import test from "node:test";
import assert from "node:assert/strict";
import { cleanup } from "../test-support/sharedHpHarness.js";
import { getEnabledClassFeatures } from "../src/classFeatureCatalog.js";
import { expertiseView, proficientCheck } from "../src/classExpertise.js";
import { encodeInitiativeCardRegistryForRoom, decodeInitiativeCardRegistryFromRoom } from "../src/initiativeCardRegistryCore.js";
const {sanitizeInitiativeCard,mergeInitiativeCardFields}=await import("../src/initiativeCards.js");
test.after(cleanup);
const {rangerTrainingView,enemyMatch}=await import("../src/rangerTraining.js");
const build=level=>[{classId:"ranger",level},{classId:"ladro",level:20-level}];
const choices={terrains:["forest","mountain","desert"],enemies:[
  {type:"undead",language:" Infernale "},{type:"humanoid",first:"Orco",second:"Gnoll"},{type:"dragon"}]};
const card=(level,extra={})=>sanitizeInitiativeCard({characterBuild:build(level),rangerTraining:choices,
  abilityModifiers:{wis:3,int:1,dex:2},...extra});
const view=c=>rangerTrainingView(c,getEnabledClassFeatures(c));

test("R1 · Nemico Prescelto ed Esploratore Nato hanno soglie distinte anche in multiclasse",()=>{
  for (const [level,enemies,terrains] of [[1,1,1],[5,1,1],[6,2,2],[9,2,2],[10,2,3],[13,2,3],[14,3,3]]) {
    const data=view(card(level));
    assert.deepEqual([data.enemies.length,data.terrains.length],[enemies,terrains]);
    assert.deepEqual(data.warnings,[]);
  }
  const revised=card(14,{characterBuild:[{classId:"ranger-revised",level:14}]});
  assert.equal(view(revised).enemies.length,0);
  assert.equal(view(revised).terrains.length,0);
  const off=view(card(14,{classFeaturesConfigured:true,enabledClassFeatureIds:["ranger-esploratore-nato"]}));
  assert.equal(off.enemies.length,0);
  assert.equal(off.terrains.length,3);
});

test("R1 · scelte nel registro, livelli sospesi e dati importati incompleti",()=>{
  const base=card(14);
  const low=mergeInitiativeCardFields(base,{characterBuild:build(1)});
  const room=decodeInitiativeCardRegistryFromRoom(encodeInitiativeCardRegistryForRoom({r:{profile:low,updatedAt:10}}));
  const recovered=mergeInitiativeCardFields(room.r.profile,{characterBuild:build(14)});
  assert.deepEqual(recovered.rangerTraining,base.rangerTraining);
  assert.equal(view(recovered).enemies[0].language,"Infernale");
  const invalid=card(14,{rangerTraining:{terrains:["forest","forest","__proto__"],
    enemies:[{type:"humanoid",first:"Orco",second:"orco"},{type:"unknown"},null]}});
  assert.deepEqual(view(invalid).terrains,["forest"]);
  assert.equal(view(invalid).enemies.length,0);
  assert.ok(view(invalid).warnings.length>=2);
  assert.deepEqual(mergeInitiativeCardFields(base,{rangerTraining:{}}).rangerTraining,{});
});

test("R1 · il tipo noto consente la verifica, per gli umanoidi serve la stirpe",()=>{
  const data=view(card(14));
  assert.equal(enemyMatch(data,{creatureType:"Non morto"}),true);
  assert.equal(enemyMatch(data,{initiativeCard:{monster:{type:"dragon"}}}),true);
  assert.equal(enemyMatch(data,{creatureType:"bestia"}),false);
  assert.equal(enemyMatch(data,{creatureType:"umanoide (orco)"}),true);
  assert.equal(enemyMatch(data,{creatureType:"humanoid"}),null);
  assert.equal(enemyMatch(data,{}),null);
});

test("R1 · terreno prescelto raddoppia la competenza di abilità Int e Sag una sola volta",()=>{
  const c=card(8,{classExpertise:{ladro:["percezione","arnesi"]}});
  const info=expertiseView(c,getEnabledClassFeatures(c));
  const check=(terrain,ability="wis",expert="")=>proficientCheck(c,info,{roll:14,ability,expert,terrain}).bonus;
  assert.equal(check("forest"),15);
  assert.equal(check("forest","int"),13);
  assert.equal(check("forest","dex"),8);
  assert.equal(check("desert"),9);
  assert.equal(check("forest","wis","percezione"),15);
  assert.equal(check("forest","wis","none"),3);
  assert.equal(check("forest","int","arnesi"),13);
  assert.equal(check(""),9);
});

test("R0 · archetipi e incantesimi aggiuntivi del Ranger 2014 a tutti i livelli",async()=>{
  const {subclassGrantedSpells}=await import("../src/subclassSpellsCatalog.js");
  const {CLASS_FEATURE_SUBCLASSES}=await import("../src/classFeatureCatalog.js");
  const {getSpellDefinition}=await import("../src/spells-srd.js");
  const tables={
    "cacciatore":[],
    "signore-delle-bestie":[],
    "cacciatore-delle-tenebre":["disguise-self","rope-trick","fear","greater-invisibility","seeming"],
    "uccisore-di-mostri":["protection-from-evil-and-good","zone-of-truth","magic-circle","banishment","hold-monster"],
    "viandante-dell-orizzonte":["protection-from-evil-and-good","misty-step","haste","banishment","teleportation-circle"],
    "viandante-fatato":["charm-person","misty-step","dispel-magic","dimension-door","mislead"],
    "custode-degli-sciami":["faerie-fire","web","gaseous-form","arcane-eye","insect-plague"],
  };
  const names=CLASS_FEATURE_SUBCLASSES.filter(s=>s.classId==="ranger" && ["phb2014","xanathar","tasha"].includes(s.source));
  assert.deepEqual(names.map(s=>s.id).sort(),Object.keys(tables).map(key=>"ranger-"+key).sort());
  for (const [id,spells] of Object.entries(tables)) {
    const expected=spells.map((spellId,i)=>[spellId,[3,5,9,13,17][i]]);
    if (id==="viandante-fatato") expected.push(["tasha-evoca-folletto",11]);
    if (id==="custode-degli-sciami") expected.push(["mage-hand",3]);
    for (let level=1;level<=20;level++) {
      const characterBuild=[{classId:"ranger",level,subclassId:"ranger-"+id}];
      const actual=subclassGrantedSpells({characterBuild});
      assert.ok(actual.every(s=>s.classId==="ranger" && getSpellDefinition(s.spellId)));
      assert.deepEqual(actual.map(s=>[s.spellId,s.classLevel]).sort(),expected.filter(([,n])=>n<=level).sort(),id+" "+level);
    }
  }
});
