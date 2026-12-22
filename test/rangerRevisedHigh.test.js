import test from "node:test";
import assert from "node:assert/strict";
import {cleanup,token,META_KEY as key} from "../test-support/sharedHpHarness.js";
const {buildPcAttackMutation}=await import("../src/pcAttackCore.js");
test.after(cleanup);
const bow={id:"bow",kind:"attack",label:"Arco",range:"ranged",components:[{type:"piercing",formula:"1d8+3"}]};
const profile=(subclassId,level,extra={})=>({characterBuild:[{classId:"ranger-revised",level,subclassId}],abilityModifiers:{dex:3,wis:2},quickActions:[bow],...extra});
const state={order:["r","t","u"],round:1,current:0};
function scene(card) {
  return {sourceItem:token("r",{attitude:"pc",inInitiative:true,initiativeCard:card}),targetItem:token("t",{hp:50,hpMax:50}),
    action:bow,turnState:{...state},outcome:"hit",componentAmounts:{c1:7},amounts:{c1:7},attackInstanceId:"shot"};
}
function shoot(s,monkMode,options={}) {
  const result=buildPcAttackMutation({...s,monkMode,...options});
  s.sourceItem.metadata[key].pcAttackState=result.options.metadataPatches.find(p=>p.id==="r").fields.pcAttackState.value;
  return result;
}

const {buildPcTurnActionMutation}=await import("../src/pcAttackTurnActionCore.js");
const {camouflageChanges,revisedPerception}=await import("../src/rangerCamouflage.js");
const {feralSenses,detectsInvisible}=await import("../src/rangerSenses.js");
const {UA_HUNTER}=await import("../src/rangerHunter.js");
const ranger=level=>scene(profile(UA_HUNTER,level)).sourceItem;
const act=(sourceItem,kind,via,camouflage=false)=>buildPcTurnActionMutation({sourceItem,kind,
  via:via?"ranger-revised-"+via:"",turnState:state,stealth:12,camouflage,attackInstanceId:kind});

test("RR9 · Passo Veloce e Svanire condividono la stessa azione bonus",()=>{
  assert.throws(()=>act(ranger(7),"dash","passo-veloce"));
  assert.throws(()=>act(ranger(13),"hide","svanire"));
  for (const [kind,via] of [["dash","passo-veloce"],["hide","svanire"]]) {
    const source=ranger(14);
    source.metadata[key].pcAttackState=act(source,kind,via).options.metadataPatches[0].fields.pcAttackState.value;
    for (const [k,v] of [["dash","passo-veloce"],["hide","svanire"]])
      assert.throws(()=>act(source,k,v),/bonus/i);
  }
});
test("RR9 · −10 alla Percezione finché immobile e nascosto, anche dopo una reazione",()=>{
  assert.throws(()=>act(ranger(9),"hide","",true),/Vista/);
  const source=ranger(14);
  const hide=act(source,"hide","svanire",true).operations.find(op=>op.conditionName==="Nascosto");
  assert.match(hide.options.displayLabel,/12 · Percezione −10/);
  const hidden={id:"hide",condition:"Nascosto",...hide.options};
  source.metadata[key].conditions={instances:[hidden]};
  assert.deepEqual(revisedPerception(source,15),{adjusted:5,stealth:12});
  const condition=conditionName=>({type:"condition:add",targetIds:["r"],conditionName});
  assert.equal(camouflageChanges([source],{},[condition("Reazione usata")]),null);
  for (const [cmd,ops] of [[{kind:"camouflage-move",targetIds:["r"]},[]],[{},[condition("Prono")]]]) {
    const [after]=camouflageChanges([source],cmd,ops).instancesByTarget.r;
    assert.equal(after.mechanics.camouflage,undefined);
    assert.equal(after.displayLabel,"Nascosto · Furtività 12");
  }
  source.metadata[key].conditions.instances=[];
  assert.equal(revisedPerception(source,15),null);
});
test("RR9 · Sensi Ferini a 18, posizione solo entro 9 m, con udito e vista",()=>{
  assert.equal(feralSenses(ranger(17)),false);
  const source=ranger(18),target=token("x",{conditions:{instances:[{id:"i",condition:"Invisibile"}]}});
  source.position={x:0,y:0};target.position={x:9,y:0};
  assert.equal(detectsInvisible(source,target,()=>9),true);
  assert.equal(detectsInvisible(source,target,()=>9.1),false);
  for(const condition of ["Assordato","Accecato"]) {
    source.metadata[key].conditions={instances:[{id:"a",condition}]};
    assert.equal(detectsInvisible(source,target,()=>9),false);
  }
});
test("RR9 · Sterminatore contro qualunque tipo, Saggezza al tiro oppure ai danni una volta nel proprio turno",()=>{
  const base=scene(profile(UA_HUNTER,20));
  base.targetItem.metadata[key].creatureType="construct";
  base.targetItem.metadata[key].initiativeCard={armorClass:15};
  const damage={foeSlayer:{mode:"damage",targetId:"t"}};
  assert.throws(()=>shoot(scene(profile(UA_HUNTER,19)),"",damage),/20/);
  assert.throws(()=>shoot({...base,turnState:{...state,current:1}},"",damage),/turno/);
  const hit=shoot(base,"",{foeSlayer:{mode:"attack",targetId:"t",total:13}});
  assert.equal(hit.options.history.payload.causality.foeSlayer.corrected,15);
  assert.equal(hit.change.afterHP,43);
  assert.throws(()=>shoot(base,"",damage),/già usato/);
  base.turnState.round++;
  assert.equal(shoot(base,"",damage).change.afterHP,41);
});
