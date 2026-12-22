import test from "node:test";
import assert from "node:assert/strict";
import { cleanup, token, META_KEY } from "../test-support/sharedHpHarness.js";
import { getEnabledClassFeatures } from "../src/classFeatureCatalog.js";
import { rangerTrainingView } from "../src/rangerTraining.js";
import { expertiseView, proficientCheck } from "../src/classExpertise.js";
import { encodeInitiativeCardRegistryForRoom, decodeInitiativeCardRegistryFromRoom } from "../src/initiativeCardRegistryCore.js";
const {sanitizeInitiativeCard,mergeInitiativeCardFields}=await import("../src/initiativeCards.js");
const {buildPcAttackMutation,pcAttackPreview}=await import("../src/pcAttackCore.js");
const {pcAttackTargetNotes}=await import("../src/pcAttackTurnActionCore.js");
const {revisedWeaponBonus,greaterSaveNote}=await import("../src/rangerRevised.js");
test.after(cleanup);

test("RR1 · fonti, tipi incerti, attacchi magici e componente secondaria",()=>{
  const {sourceItem,targetItem}=hit(6);
  for (const excluded of [{save:"dex"},{spellAttack:true},{cantrip:{}},{source:{kind:"spell"}},{mode:"auto"}])
    assert.equal(revisedWeaponBonus(sourceItem,targetItem,{...weapon,...excluded}),0);
  assert.equal(greaterSaveNote(sourceItem,targetItem),"");
  const multi={...weapon,components:[...weapon.components,{type:"fire",formula:"1d4"}]};
  const req=hit(6,"undead",{quickActions:[multi]});
  req.action=multi;
  req.componentAmounts=req.amounts={c1:7,c2:3};
  assert.equal(pcAttackPreview(req).total,14);
  assert.equal(buildPcAttackMutation(req).change.afterHP,16);
  delete targetItem.metadata[META_KEY].creatureType;
  targetItem.metadata[META_KEY].initiativeCard.monster={type:{type:"undead",tags:["vampire"]}};
  assert.equal(revisedWeaponBonus(sourceItem,targetItem,weapon),4);
  targetItem.metadata[META_KEY].initiativeCard.monster.type={type:{choose:["fiend","undead"]}};
  assert.equal(revisedWeaponBonus(sourceItem,targetItem,weapon),0);
});
const weapon={id:"spada",label:"Spada",kind:"attack",range:"melee",components:[{type:"slashing",formula:"1d8+3"}]};
const revised=[{type:"undead",language:" Abissale "},{type:"fiend",language:"Infernale"}];
const card=(level,extra={})=>sanitizeInitiativeCard({characterBuild:[{classId:"ranger-revised",level}],rangerTraining:{revised},
  abilityModifiers:{wis:3,int:1},quickActions:[weapon],...extra});
const view=c=>rangerTrainingView(c,getEnabledClassFeatures(c));
function hit(level,type="undead",extra={}) {
  const sourceItem=token("r",{initiativeCard:card(level,extra),inInitiative:true,hp:30,attitude:"pc"});
  const targetItem=token("t",{creatureType:type,hp:30,hpMax:30,initiativeCard:{armorClass:15}});
  return {sourceItem,targetItem,turnState:{round:2,current:0,order:["r","t"]},action:weapon,amounts:{c1:7},componentAmounts:{c1:7},attackInstanceId:"rr",outcome:"hit"};
}

test("RR1 · due liste e due lingue indipendenti dal PHB, persistenti anche abbassando il livello",()=>{
  const base=card(6,{rangerTraining:{revised,enemies:[{type:"dragon"}]}});
  const low=mergeInitiativeCardFields(base,{characterBuild:[{classId:"ranger-revised",level:5},{classId:"ladro",level:2}]});
  const room=decodeInitiativeCardRegistryFromRoom(encodeInitiativeCardRegistryForRoom({r:{profile:low,updatedAt:10}}));
  const recovered=mergeInitiativeCardFields(room.r.profile,{characterBuild:base.characterBuild});
  assert.equal(view(low).revised.enemies.length,1);
  assert.deepEqual(view(recovered).revised.enemies,[{type:"undead",language:"Abissale"},{type:"fiend",language:"Infernale"}]);
  assert.deepEqual(view(recovered).enemies,[]);
  const phb=view(mergeInitiativeCardFields(recovered,{characterBuild:[{classId:"ranger",level:6}]}));
  assert.equal(phb.revised,undefined);
  assert.equal(phb.enemies[0].type,"dragon");
  assert.deepEqual(view(card(14,{rangerTraining:{revised:[{type:"fiend"},{type:"undead"}]}})).revised.enemies,[]);
});

test("RR1 · danno a ciascun colpo, mai ai tipi ignoti, intera categoria umanoidi",()=>{
  for (const [level,type,bonus] of [[1,"undead",2],[5,"non morto",2],[6,"undead",4],[6,"fiend",4],[5,"fiend",0],[14,"beast",0],[20,"",0]]) {
    const req=hit(level,type);
    assert.equal(pcAttackPreview(req).total,7+bonus);
    assert.equal(buildPcAttackMutation(req).change.afterHP,23-bonus);
  }
  assert.equal(pcAttackPreview(hit(5,"humanoid (elf)",{rangerTraining:{revised:[{type:"humanoid"}]}})).total,9);
  const off=hit(6,"undead",{classFeaturesConfigured:true,enabledClassFeatureIds:[]});
  assert.equal(pcAttackPreview(off).total,7);
  const phb=hit(6,"undead",{characterBuild:[{classId:"ranger",level:6}]});
  assert.equal(pcAttackPreview(phb).total,7);
});

test("RR1 · critico e resistenza non moltiplicano il bonus fisso",()=>{
  const req=hit(6);
  const defenses={resistances:["slashing"],immunities:[],vulnerabilities:[]};
  req.targetItem.metadata[META_KEY].initiativeCard.damageDefenses=defenses;
  req.expectedDefenses=defenses;
  req.outcome="critical";
  assert.equal(pcAttackPreview(req).total,5);
  assert.equal(buildPcAttackMutation(req).change.afterHP,25);
  const miss=buildPcAttackMutation({...req,outcome:"miss",componentAmounts:{}});
  assert.equal(miss.options.history.payload.causality.revisedEnemy,undefined);
});

test("RR1 · vantaggio ai TS solo contro il tipo migliorato",()=>{
  const hint=(level,type)=>{const req=hit(level,type);return pcAttackTargetNotes({attack:{save:"dex"},targetItem:req.sourceItem,sourceItem:req.targetItem}).join(" ");};
  assert.match(hint(6,"fiend"),/Nemico Prescelto Migliorato/);
  assert.doesNotMatch(hint(5,"fiend")+hint(6,"undead"),/Nemico Prescelto Migliorato/);
});

test("RR1 · vantaggio solo per tracce e ricordi pertinenti, senza obbligo di competenza",()=>{
  const c=card(6),info=expertiseView(c,getEnabledClassFeatures(c));
  const check=(ability,enemy="undead",expert="none")=>proficientCheck(c,info,{ability,expert,roll:4,enemy,secondRoll:17});
  assert.equal(check("wis").total,20);
  assert.equal(check("int","fiend").total,18);
  assert.equal(check("wis","beast"),null);
  assert.equal(check("wis","").total,7);
});
