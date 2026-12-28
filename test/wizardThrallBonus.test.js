import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,history,sdk,apply,setRole} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
const {markWizardThralls}=await import("../src/classFeatureRuntime.js");
const {thrallMark,thrallDamage}=await import("../src/wizardThralls.js");
const {pcAttackPreview,buildPcAttackMutation}=await import("../src/pcAttackCore.js");
test.after(cleanup);
const weapon={id:"spada",label:"Spada",kind:"attack",range:"melee",components:[{type:"slashing",formula:"1d8+3"},{type:"cold",formula:"1d4"}]};
const setup=async(level=6)=>{
  const characterBuild=[{classId:"mago",subclassId:"mago-scuola-di-negromanzia",level},{classId:"guerriero",level:4}];
  const creature=(id,type,hp)=>token(id,{creatureType:type,hp,hpMax:16,initiativeCard:{quickActions:[weapon]}});
  await reset([token("w",{attitude:"pc",hp:16,hpMax:16,initiativeCard:{characterBuild}}),
    creature("a","non morto",16),creature("b","undead",10),creature("c","umanoide",12)]);
  sdk.player.getSelection=async()=>["a","b"];
};
const byId=id=>items.find(i=>i.id===id);
const hp=id=>[meta(id).hp,meta(id).hpMax];
test("MG7e · massimo al livello da Mago, competenza totale, nessun cumulo e Annulla di gruppo",async()=>{
  await setup();
  await markWizardThralls("w");
  assert.deepEqual(hp("a"),[22,22]);
  assert.deepEqual(hp("b"),[10,22]);
  assert.deepEqual(hp("w"),[16,16]);
  assert.equal(thrallMark(meta("a")).sourceId,"w");
  assert.equal(thrallDamage(byId("a"),weapon),4);
  await assert.rejects(markWizardThralls("w"),/già/);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.deepEqual(hp("a"),[16,16]);
  assert.deepEqual(hp("b"),[10,16]);
  assert.equal(thrallDamage(byId("a"),weapon),0);
});
test("MG7e · un solo bonus ai danni dell’arma, anche sul critico. Fine del beneficio",async()=>{
  await setup();
  await markWizardThralls("w");
  const sourceItem=byId("a");
  for(const excluded of [{spellAttack:true},{spell:{}},{save:"dex"},{cantrip:{}},{breath:true},{source:{kind:"spell"}}])
    assert.equal(thrallDamage(sourceItem,{...weapon,...excluded}),0);
  const targetItem=token("t",{creatureType:"humanoid",hp:30,hpMax:30,initiativeCard:{armorClass:15}});
  const req={sourceItem,targetItem,turnState:{round:2,current:0,order:["a","t"]},action:weapon,amounts:{c1:7,c2:3},
    componentAmounts:{c1:7,c2:3},attackInstanceId:"thrall",outcome:"critical"};
  assert.equal(pcAttackPreview(req).total,14);
  assert.equal(buildPcAttackMutation(req).change.afterHP,16);
  assert.equal(buildPcAttackMutation({...req,outcome:"miss",componentAmounts:{}}).options.history.payload.causality.thrallBonus,undefined);
  await apply([{type:"condition:remove-instances",removals:[{itemId:"a",instanceId:thrallMark(meta("a")).id}]}]);
  assert.equal(meta("a").hpMax,16);
  assert.equal(thrallDamage(byId("a"),weapon),0);
});
test("MG7e · GM, livello, gruppo misto e selezione vuota",async()=>{
  await setup(5);
  await assert.rejects(markWizardThralls("w"),/disponibile/);
  await setup();
  setRole("PLAYER");
  try {await assert.rejects(markWizardThralls("w"),/GM/);} finally {setRole("GM");}
  sdk.player.getSelection=async()=>["a","c"];
  await assert.rejects(markWizardThralls("w"),/non morto/);
  sdk.player.getSelection=async()=>["w"];
  await assert.rejects(markWizardThralls("w"),/Seleziona/);
  assert.deepEqual(hp("a"),[16,16]);
});