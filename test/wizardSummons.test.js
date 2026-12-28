import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,history,sdk,setRole} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
const {protectWizardSummons}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const id="mago-scuola-di-evocazione-evocazioni-perduranti";
async function setup(level=14,profile={}) {
  const characterBuild=[{classId:"mago",level,subclassId:"mago-scuola-di-evocazione"},{classId:"druido",level:5}];
  await reset([token("mage",{attitude:"pc",inInitiative:true,initiativeCard:{characterBuild,...profile}}),
    token("imp",{hp:6,hpMax:10,tempHp:8}),token("wolf",{hp:14,hpMax:14}),token("old",{tempHp:34}),
    token("locked",{tempHp:6,tempHpSource:"form",conditions:{instances:[
      {id:"form",active:true,condition:"Forma",mechanics:{tempHpLocked:true}}]}})]);
  sdk.player.getSelection=async()=>["mage","imp","wolf","imp","old"];
}
const totals=()=>["mage","imp","wolf","old"].map(k=>meta(k).tempHp || 0);
test("MG5i · due evocazioni, nessun cumulo e un solo Annulla",async()=>{
  await setup();
  await protectWizardSummons("mage");
  assert.deepEqual(totals(),[0,30,30,34]);
  assert.deepEqual([meta("imp").hp,meta("imp").hpMax],[6,10]);
  assert.equal(items.find(i=>i.id==="imp").metadata.foreign,"keep");
  await assert.rejects(protectWizardSummons("mage"),/temporanei/);
  const rows=await history.getHistoryEntries();
  assert.equal(rows.length,1);
  await history.undoHistoryThrough(rows.at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.deepEqual(totals(),[0,8,0,34]);
});
test("MG5i · niente ripiego sul Mago, su una selezione cambiata o su pedine mancanti",async()=>{
  await setup();
  for(const ids of [[],["mage"],["imp","missing"]]){
    sdk.player.getSelection=async()=>ids;
    await assert.rejects(protectWizardSummons("mage"),/Seleziona/);
  }
  let reads=0;
  sdk.player.getSelection=async()=>++reads===1?["imp"]:["wolf"];
  await assert.rejects(protectWizardSummons("mage"),/cambiat/);
  assert.deepEqual(totals(),[0,8,0,34]);
});
test("MG5i · livello di classe, scelta esplicita e ruolo",async()=>{
  await setup(13);
  await assert.rejects(protectWizardSummons("mage"),/disponibile/);
  await setup(14,{classFeaturesConfigured:true,enabledClassFeatureIds:[]});
  await assert.rejects(protectWizardSummons("mage"),/disponibile/);
  await setup(14,{classFeaturesConfigured:true,enabledClassFeatureIds:[id]});
  setRole("PLAYER");
  try {await assert.rejects(protectWizardSummons("mage"),/GM/);} finally {setRole("GM");}
  await protectWizardSummons("mage");
  assert.deepEqual(totals(),[0,30,30,34]);
});
test("MG5i · la nuova riserva perde il vecchio legame, Annulla lo restituisce",async()=>{
  await setup();
  meta("imp").tempHpSource="prima";
  sdk.player.getSelection=async()=>["imp"];
  await protectWizardSummons("mage");
  assert.equal(meta("imp").tempHp,30);
  assert.equal(meta("imp").tempHpSource,undefined);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.deepEqual([meta("imp").tempHp,meta("imp").tempHpSource],[8,"prima"]);
});
test("MG5i · una trasformazione con PF vincolati mantiene la riserva",async()=>{
  await setup();
  sdk.player.getSelection=async()=>["locked","imp"];
  await protectWizardSummons("mage");
  assert.deepEqual([meta("locked").tempHp,meta("locked").tempHpSource,meta("imp").tempHp],[6,"form",30]);
});
