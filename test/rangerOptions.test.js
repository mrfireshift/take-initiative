import test from "node:test";
import assert from "node:assert/strict";
import { cleanup } from "../test-support/sharedHpHarness.js";
import { getEnabledClassFeatures, getAvailableClassFeatures } from "../src/classFeatureCatalog.js";
import { classFeaturePassiveMovementMechanics } from "../src/classFeatureCore.js";
import { resolveMovementProfile } from "../src/movementProfileCore.js";
import { expertiseView, proficientCheck } from "../src/classExpertise.js";
import { encodeInitiativeCardRegistryForRoom, decodeInitiativeCardRegistryFromRoom } from "../src/initiativeCardRegistryCore.js";
const {sanitizeInitiativeCard}=await import("../src/initiativeCards.js");
import { NATURAL, rangerTrainingView } from "../src/rangerTraining.js";
test.after(cleanup);
const deft="ranger-deft-explorer";
const profile=(level,ids,extra={})=>sanitizeInitiativeCard({characterBuild:[{classId:"ranger",level}],
  ...(ids?{classFeaturesConfigured:true,enabledClassFeatureIds:ids}:{}),
  abilityModifiers:{wis:3,dex:2},classExpertise:{ranger:["arnesi","percezione","natura"]},
  rangerTraining:{terrains:["forest"],languages:[" Silvano ","Elfico","Draconico"]},...extra});
const ids=card=>getEnabledClassFeatures(card).map(f=>f.id);

test("R9a · Esploratore Esperto è facoltativo, sostituisce solo Esploratore Nato e lascia intatto Revised",()=>{
  assert.equal(getAvailableClassFeatures([{classId:"ranger",level:1}]).find(f=>f.id===deft)?.defaultEnabled,false);
  assert.ok(ids(profile(20)).includes(NATURAL));
  assert.ok(!ids(profile(20)).includes(deft));
  const both=profile(1,[deft,NATURAL,"ranger-nemico-prescelto"]);
  assert.ok(!ids(both).includes(NATURAL));
  assert.ok(ids(both).includes("ranger-nemico-prescelto"));
  assert.ok(!ids(profile(20,[deft],{characterBuild:[{classId:"ranger-revised",level:20}]})).includes(deft));
});

test("R9a · una sola abilità, bonus complessivo, due lingue e terreni conservati nel registro",()=>{
  const base=profile(6,[NATURAL,deft],{characterBuild:[{classId:"ranger",level:6},{classId:"ladro",level:4}]});
  const c=decodeInitiativeCardRegistryFromRoom(encodeInitiativeCardRegistryForRoom({r:{profile:base,updatedAt:10}})).r.profile;
  const info=expertiseView(c,getEnabledClassFeatures(c));
  assert.deepEqual(info.training.terrains,[]);
  assert.deepEqual(info.training.languages,["Silvano","Elfico"]);
  assert.deepEqual(info.choices.map(s=>s.id),["percezione"]);
  assert.equal(info.choices[0].passive,21);
  assert.equal(proficientCheck(c,info,{roll:14,ability:"wis",expert:"percezione"}).bonus,11);
  const old=expertiseView(c,getEnabledClassFeatures({...c,enabledClassFeatureIds:[NATURAL]}));
  assert.deepEqual(old.training.terrains,["forest"]);
  assert.equal(old.choices.length,0);
  assert.ok(!old.training.languages?.length);
  const dup=profile(1,[deft],{rangerTraining:{languages:["Elfico","elfico"]}});
  assert.ok(rangerTrainingView(dup,getEnabledClassFeatures(dup)).warnings.some(w=>w.includes("lingue")));
});

test("R9a · dal 6° la velocità a piedi aumenta di 1,5 m, nuoto e scalata seguono il passo, il volo resta invariato",()=>{
  const speed=(level,extra=[])=>{
    const c=profile(level,[deft]);
    const rules=getEnabledClassFeatures(c).map(f=>classFeaturePassiveMovementMechanics(f,c)).filter(Boolean);
    return resolveMovementProfile(9,[...rules,...extra].map((movement,i)=>({id:"m"+i,condition:"Velocità "+i,mechanics:{movement}}))).modes;
  };
  assert.equal(speed(5).walk.speedMeters,9);
  assert.ok(!speed(5).swim);
  for (const id of ["walk","swim","climb"]) assert.equal(speed(6)[id].speedMeters,10.5);
  const fast=speed(6,[{addMeters:3,appliesTo:["walk"]},{modes:{fly:{grantMeters:12},swim:{grantMeters:15}}}]);
  assert.equal(fast.walk.speedMeters,13.5);
  assert.equal(fast.swim.speedMeters,15);
  assert.equal(fast.climb.speedMeters,13.5);
  assert.equal(fast.fly.speedMeters,12);
});

const style="ranger-stile-di-combattimento",druidic=style+"-druidic-warrior";
test("R9c · tre stili opzionali dal 2°, scelta unica, vista cieca e danni a distanza",async()=>{
  const {characterSenses}=await import("../src/tokenSensesCore.js");
  const {fightingStyleDamage}=await import("../src/fightingStyle.js");
  const {classChoiceStatus}=await import("../src/classChoiceCore.js");
  const blind=style+"-blind-fighting",thrown=style+"-thrown-weapon-fighting";
  for (const id of [blind,thrown,druidic,"ranger-focus-druidico"]) {
    assert.ok(!ids(profile(1,[id])).includes(id));
    assert.ok(!ids(profile(2)).includes(id));
    assert.ok(ids(profile(2,[id])).includes(id));
  }
  assert.equal(characterSenses(profile(2,[blind])).blindsight,3);
  assert.equal(fightingStyleDamage(profile(2,[thrown]),{range:"ranged",fightingStyle:"thrown"}).bonus,2);
  assert.equal(ids(profile(2,[blind,druidic])).filter(id=>id.startsWith(style+"-")).length,1);
  assert.equal(classChoiceStatus(profile(2,[])).get(style).limit,1);
  const also=profile(2,[blind,blind.replace("ranger","guerriero")],{characterBuild:[{classId:"ranger",level:2},{classId:"guerriero",level:1}]});
  assert.match(classChoiceStatus(also).get(style).warnings.join(" "),/già/);
  const versatility="ranger-martial-versatility";
  assert.ok(!ids(profile(3,[versatility])).includes(versatility));
  assert.ok(ids(profile(4,[versatility])).includes(versatility));
});

test("R9c · Guerriero Druidico concede due trucchetti da Druido con Saggezza, inattivi al cambio stile",async()=>{
  const {subclassGrantedSpells}=await import("../src/subclassSpellsCatalog.js");
  const {pcAttackSaveDC,pcAttackRollBonus}=await import("../src/pcAttackCore.js");
  const {getSpellDefinition}=await import("../src/spells-srd.js");
  const {druidCantrips}=await import("../src/rangerOptions.js");
  assert.equal(new Set(druidCantrips).size,18);
  for(const id of druidCantrips) assert.equal(getSpellDefinition(id)?.level,0,id);
  const c=profile(2,[druidic,"ranger-incantesimi"],{
    characterBuild:[{classId:"ranger",level:2},{classId:"mago",level:5}],
    rangerTraining:{cantrips:["fire-bolt","produce-flame","produce-flame","poison-spray","guidance"]},
    spellSaveDC:18,spellAttackBonus:10});
  const spells=subclassGrantedSpells(c);
  assert.deepEqual(spells.map(s=>s.spellId),["produce-flame","poison-spray"]);
  assert.equal(pcAttackSaveDC({cantrip:{spellId:"poison-spray"}},c),14);
  assert.equal(pcAttackRollBonus({cantrip:{spellId:"produce-flame"}},c),6);
  assert.equal(pcAttackSaveDC({cantrip:{spellId:"fire-bolt"}},c),18);
  const prior={...c,enabledClassFeatureIds:[style+"-difesa"]};
  assert.equal(subclassGrantedSpells(prior).length,0);
  assert.equal(pcAttackSaveDC({cantrip:{spellId:"poison-spray"}},prior),18);
});
