import test from "node:test";
import assert from "node:assert/strict";
import {cleanup,token,reset,sdk,items,META_KEY as key} from "../test-support/sharedHpHarness.js";
const {monkAttackChoices}=await import("../src/monkTurn.js");
const {buildPcAttackMutation,pcAttackPreview}=await import("../src/pcAttackCore.js");
const {reactionCandidates}=await import("../src/reactionCandidatesCore.js");
test.after(cleanup);
const bow={id:"bow",kind:"attack",label:"Arco",range:"ranged",components:[{type:"piercing",formula:"1d8+3"}]};
const profile=(subclassId,level,extra={})=>({characterBuild:[{classId:"ranger-revised",level,subclassId}],abilityModifiers:{dex:3,wis:2},quickActions:[bow],...extra});
const state={order:["r","t","u"],round:1,current:0};
function scene(card) {
  return {sourceItem:token("r",{attitude:"pc",inInitiative:true,initiativeCard:card}),targetItem:token("t",{hp:50,hpMax:50}),
    action:bow,turnState:{...state},outcome:"hit",componentAmounts:{c1:7},amounts:{c1:7},attackInstanceId:"shot"};
}
const choices=s=>monkAttackChoices(s.sourceItem,s.turnState,s.action,s.targetItem).map(c=>c.id);
function shoot(s,monkMode,options={}) {
  const result=buildPcAttackMutation({...s,monkMode,...options});
  s.sourceItem.metadata[key].pcAttackState=result.options.metadataPatches.find(p=>p.id==="r").fields.pcAttackState.value;
  return result;
}

import {ambushMovement,DEEP,SCOUT} from "../src/rangerGloom.js";
import {derivedCharacterStats} from "../src/characterDerivedStatsCore.js";
import {characterSenses} from "../src/tokenSensesCore.js";
import {umbralNote} from "../src/rangerSenses.js";
test("RR5 · apertura UA 2/3 attacchi, nessun d8, solo nel primo turno",()=>{
  for (const level of [3,5]) {
    const s=scene(profile(DEEP,level));
    assert.ok(!choices(s).includes("ua-scout"));
    shoot(s,"attack");
    if (level===5) shoot(s,"attack");
    assert.ok(choices(s).includes("ua-scout"));
    assert.equal(shoot(s,"ua-scout").change.afterHP,43);
    assert.ok(!choices(s).includes("ua-scout"));
    s.turnState.round++;
    shoot(s,"attack");
    assert.ok(!choices(s).includes("ua-scout"));
  }
  assert.equal(ambushMovement([],[{id:SCOUT}],"r","1:0:r")[0].mechanics.movement.addMeters,3);
  assert.deepEqual(ambushMovement([],[{id:SCOUT}],"r","2:0:r"),[]);
});
test("RR5 · sensi, rilevamento e TS Saggezza",()=>{
  const s=scene(profile(DEEP,7));
  assert.equal(characterSenses(profile(DEEP,3)).darkvision,27);
  assert.equal(characterSenses(profile(DEEP,3,{species:{id:"elfo",ancestryId:"drow"}})).darkvision,45);
  assert.match(umbralNote(s.sourceItem,s.targetItem,{light:"dim"}),/fioca/);
  assert.equal(umbralNote(s.sourceItem,s.targetItem,{light:"bright"}),"");
  assert.equal(derivedCharacterStats(profile(DEEP,7)).savingThrows.wis,5);
  assert.equal(derivedCharacterStats(profile(DEEP,6)).savingThrows.wis,2);
});
test("RR5 · Raffica dopo errore una volta per turno e reazione senza vantaggio",async()=>{
  const s=scene(profile(DEEP,15));
  shoot(s,"attack",{outcome:"miss",componentAmounts:{}});
  assert.ok(choices(s).includes("ua-flurry"));
  shoot(s,"ua-flurry",{outcome:"miss",componentAmounts:{}});
  assert.ok(!choices(s).includes("ua-flurry"));
  await reset([s.sourceItem,s.targetItem]);
  const find=advantage=>reactionCandidates({trigger:"targeted",attackerId:"t",targetIds:["r"],attackRoll:true,advantage},
    {items,state:{...state,current:1}}).candidates.some(c=>c.reactionId==="shadowy-dodge");
  assert.ok(find(false));
  assert.ok(!find(true));
});
