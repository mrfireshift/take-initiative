import test from "node:test";
import assert from "node:assert/strict";
import { cleanup } from "../test-support/sharedHpHarness.js";
import { ID } from "../src/constants.js";
import { tokenSensesOf } from "../src/tokenSensesCore.js";
import { actorHasEvasion } from "../src/damageDefensesCore.js";
import { derivedCharacterStats } from "../src/characterDerivedStatsCore.js";
import { reactionCandidates } from "../src/reactionCandidatesCore.js";
const {planReactionFeatureSpend}=await import("../src/reactionFeatureRuntime.js");
const {pcAttackTargetNotes}=await import("../src/pcAttackTurnActionCore.js");
const {totemAttackNotes}=await import("../src/pcAttackCore.js");
test.after(cleanup);
const key=ID+"/meta";
const actor=(level,conditions=[],extra={})=>({id:"l",name:"L",layer:"CHARACTER",type:"IMAGE",metadata:{[key]:{
  hp:20,attitude:"pc",inInitiative:true,conditions:{instances:conditions.map(condition=>({condition,id:condition,active:true}))},
  initiativeCard:{characterBuild:[{classId:"ladro",level}],abilityModifiers:{dex:3,wis:2},...extra},
}}});
const attacker={...actor(3,["Nascosto"]),id:"a"};
attacker.metadata[key].attitude="enemy";
const state={order:["a","l"],round:1,current:0};

test("L3a · Elusione e Mente Sfuggente seguono il livello da Ladro",()=>{
  const card=n=>actor(n).metadata[key].initiativeCard;
  assert.ok(!actorHasEvasion(card(6)));
  assert.ok(actorHasEvasion(card(7)));
  assert.ok(!derivedCharacterStats(card(14)).proficientSaves.includes("wis"));
  assert.ok(derivedCharacterStats(card(15)).proficientSaves.includes("wis"));
});

test("L3a · la sordità sospende solo il senso del Ladro, senza cancellare correzioni o Combattere alla Cieca",()=>{
  assert.equal(tokenSensesOf(actor(13))?.blindsight,undefined);
  assert.equal(tokenSensesOf(actor(14))?.blindsight,3);
  assert.equal(tokenSensesOf(actor(14,["Assordato"]))?.blindsight,undefined);
  assert.equal(tokenSensesOf(actor(14,["Assordato"],{senses:{blindsight:6}}))?.blindsight,6);
  const blind="guerriero-stile-di-combattimento-blind-fighting";
  assert.equal(tokenSensesOf(actor(14,["Assordato"],{characterBuild:[{classId:"ladro",level:14},{classId:"guerriero",level:1}],
    classFeaturesConfigured:true,enabledClassFeatureIds:[blind,"ladro-percezione-cieca"]}))?.blindsight,3);
});

test("L3a · Inafferrabile esclude il vantaggio finché il Ladro non è incapacitato",()=>{
  const notes=targetItem=>pcAttackTargetNotes({attack:{range:"melee"},targetItem,sourceItem:attacker}).join(" ");
  assert.match(notes(actor(17)),/Nascosto.*vantaggio/);
  assert.match(notes(actor(18)),/Inafferrabile/);
  assert.doesNotMatch(notes(actor(18)),/Nascosto: vantaggio/);
  assert.match(notes(actor(18,["Stordito"])),/Nascosto.*vantaggio/);
  assert.doesNotMatch(notes(actor(18,[],{classFeaturesConfigured:true,enabledClassFeatureIds:[]})),/Inafferrabile/);
  assert.match(totemAttackNotes(attacker,actor(18),"melee").join(" "),/Inafferrabile/);
});

test("L3a · Schivata Prodigiosa ricontrolla reazione, bersaglio e vista prima della spesa",()=>{
  const event={trigger:"hit",attackerId:"a",targetIds:["l"],attackRoll:true,range:"melee"};
  const candidate=item=>reactionCandidates(event,{items:[attacker,item],state}).candidates.find(c=>c.reactionId==="uncanny-dodge");
  const reaction={...candidate(actor(5)),targetId:"l"};
  assert.equal(reaction.featureId,"ladro-schivata-prodigiosa");
  const spend=(reactorItem,r=reaction)=>planReactionFeatureSpend({reactorItem,reaction:r,initiativeState:state});
  assert.ok(spend(actor(5)).ok);
  for (const condition of ["Accecato","Privo di sensi","Reazione usata"]) {
    assert.equal(candidate(actor(14,[condition])),undefined);
    assert.ok(!spend(actor(14,[condition])).ok);
  }
  assert.ok(!spend(actor(5),{...reaction,targetId:"a"}).ok);
  assert.ok(candidate(actor(14,["Accecato"],{senses:{blindsight:6}})));
  assert.ok(!planReactionFeatureSpend({reactorItem:actor(5),reaction,reactions:[reaction,reaction],initiativeState:state}).ok);
});
