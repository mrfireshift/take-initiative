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
