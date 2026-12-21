import test from "node:test";
import assert from "node:assert/strict";
import { cleanup } from "../test-support/sharedHpHarness.js";
import { getEnabledClassFeatures } from "../src/classFeatureCatalog.js";
import { encodeInitiativeCardRegistryForRoom,decodeInitiativeCardRegistryFromRoom } from "../src/initiativeCardRegistryCore.js";
const {sanitizeInitiativeCard,mergeInitiativeCardFields}=await import("../src/initiativeCards.js");
test.after(cleanup);
const card=(rogue,bard=0)=>({
  characterBuild:[{classId:"ladro",level:rogue},...(bard?[{classId:"bardo",level:bard}]:[])],
  abilityModifiers:{dex:4,wis:2,int:-1},
  classExpertise:{ladro:["percezione","arnesi","indagare","furtivita"],bardo:["intuizione","percezione","storia","natura"]},
});
const skills=await import("../src/classExpertise.js");
const view=profile=>skills.expertiseView(profile,getEnabledClassFeatures(profile));

test("L1 · Maestria separa le soglie e non somma due volte la competenza o Factotum",()=>{
  const early=view(card(5,3));
  assert.deepEqual(early.limits,{ladro:2,bardo:2});
  assert.equal(early.proficiency,3);
  assert.deepEqual(early.choices.map(r=>r.id),["percezione","arnesi","intuizione"]);
  assert.equal(early.choices[0].bonus,8);
  assert.equal(early.choices[0].passive,18);
  assert.equal(early.choices[2].passive,18);
  assert.match(early.warnings.join(" "),/Percezione/);
  const later=view(card(6,9));
  assert.deepEqual(later.limits,{ladro:4,bardo:2});
  assert.equal(later.choices.find(r=>r.id==="indagare").passive,19);
  assert.deepEqual(view(card(6,10)).limits,{ladro:4,bardo:4});
  const disabled=view({...card(10,10),classFeaturesConfigured:true,enabledClassFeatureIds:["bardo-maestria"]});
  assert.deepEqual(disabled.limits,{ladro:0,bardo:4});
  assert.ok(!disabled.choices.some(r=>r.id==="arnesi"));
});

test("L1 · la scheda conserva le scelte dopo un calo di livello, senza riscrivere le passive",()=>{
  const base=card(6,10);
  const sheet=sanitizeInitiativeCard({...base,passivePerception:27});
  assert.deepEqual(sheet.classExpertise,base.classExpertise);
  const low=mergeInitiativeCardFields(sheet,{characterBuild:card(2).characterBuild});
  assert.equal(low.passivePerception,27);
  assert.deepEqual(low.classExpertise,base.classExpertise);
  assert.equal(view(low).choices.length,2);
  const registry={a:{profile:low,updatedAt:10}};
  const restored=decodeInitiativeCardRegistryFromRoom(encodeInitiativeCardRegistryForRoom(registry));
  assert.deepEqual(restored.a.profile.classExpertise,base.classExpertise);
  assert.ok(!Object.hasOwn(sanitizeInitiativeCard({}),"classExpertise"));
  assert.deepEqual(sanitizeInitiativeCard({classExpertise:{ladro:["arnesi","arnesi","__proto__"],bardo:["arnesi","storia"]}}).classExpertise,
    {ladro:["arnesi"],bardo:["storia"]});
  assert.deepEqual(mergeInitiativeCardFields(sheet,{classExpertise:{}}).classExpertise,{});
});

test("L1 · Dote Affidabile sul dado delle prove competenti, anche con modificatore alternativo",()=>{
  const check=(profile,roll,ability,expert)=>skills.proficientCheck(profile,view(profile),{roll,ability,expert});
  assert.equal(check(card(10,2),1,"dex","arnesi").total,13);
  assert.equal(check(card(11),1,"dex","arnesi").total,22);
  assert.equal(check(card(11),9,"int","arnesi").total,17);
  assert.equal(check(card(11),14,"wis").total,20);
  assert.equal(check(card(11),2,"wis").total,16);
  assert.equal(check(card(11),2,"wis","storia"),null);
  for (const roll of ["",0,1.5,21]) assert.equal(check(card(11),roll,"wis"),null);
  assert.equal(check(card(11),15,"str"),null);
  assert.equal(view({...card(11),abilityModifiers:{}}).choices[0].passive,null);
  assert.equal(check({...card(11),classFeaturesConfigured:true,enabledClassFeatureIds:["ladro-maestria"]},1,"dex","arnesi").total,13);
});

test("L1 · Survivalista concede Natura e Sopravvivenza una sola volta",()=>{
  const scout={...card(3),characterBuild:[{classId:"ladro",subclassId:"ladro-esploratore",level:3}],
    classExpertise:{ladro:["natura","percezione"]}};
  const info=view(scout);
  assert.equal(info.choices.length,3);
  assert.equal(info.choices.find(r=>r.id==="natura").bonus,3);
  assert.equal(info.choices.find(r=>r.id==="sopravvivenza").bonus,6);
  assert.match(info.warnings.join(" "),/Natura/);
});
