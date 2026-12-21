import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
const {executePcAttack}=await import("../src/pcAttackExecution.js");
const {pcAttackPreview,buildPcAttackMutation}=await import("../src/pcAttackCore.js");
const {activateClassFeature,shortRestClassFeatureResources,resetClassFeatureResources}=await import("../src/classFeatureRuntime.js");
const {expertiseView,proficientCheck}=await import("../src/classExpertise.js");
const {increaseMilestones}=await import("../src/classProgression.js");
const {getEnabledClassFeatures}=await import("../src/classFeatureCatalog.js");
test.after(cleanup); // isolated scene
const id="ladro-colpo-di-fortuna", pool=id+"-usi";
const action={kind:"attack",id:"arma",label:"Arco",range:"ranged",components:[{id:"c1",type:"piercing",formula:"1d8"}]};
async function scene(level=20) {
  const initiativeCard={characterBuild:[{classId:"ladro",level}],quickActions:[action],abilityModifiers:{dex:4}};
  await reset([token("r",{hp:25,initiativeCard,inInitiative:true,attitude:"pc"}),
    token("t",{hp:30,hpMax:30,inInitiative:true,attitude:"enemy"})]);
}
const stroke={actionId:"arma",targetId:"t",spellId:""};
const args=()=>({sourceItem:items[0],targetItem:items[1],action,outcome:"hit",componentAmounts:{c1:7},amounts:{c1:7},attackInstanceId:"luck",stroke});
const run=attackInstanceId=>executePcAttack({sourceId:"r",actionId:"arma",targetId:"t",outcome:"hit",componentAmounts:{c1:7},attackInstanceId,stroke});

test("L3b · solo un attacco mancato diventa colpito. Rifiuta critici, cambio bersaglio e livelli inferiori",async()=>{
  await scene(19);
  assert.match(pcAttackPreview(args()).blocker,/Colpo di Fortuna/);
  await scene();
  assert.ok(pcAttackPreview(args()).ready);
  for (const extra of [{outcome:"miss"},{outcome:"critical"},{stroke:{...stroke,targetId:"x"}},{stroke:{...stroke,actionId:"y"}}]) {
    assert.match(pcAttackPreview({...args(),...extra}).blocker,/Colpo di Fortuna/);
    assert.throws(()=>buildPcAttackMutation({...args(),...extra}),/Colpo di Fortuna/);
  }
});

test("L3b · lo stesso comando spende l’uso e sottrae PF. Un secondo tentativo si ferma, Annulla ripristina entrambi",async()=>{
  await scene();
  await run("luck1");
  assert.equal(meta("t").hp,23);
  assert.equal(meta("r").classFeatureState.resources[pool].current,0);
  await assert.rejects(run("luck2"),/Colpo di Fortuna/);
  assert.equal(meta("t").hp,23);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("t").hp,30);
  assert.ok(pcAttackPreview(args()).ready);
});

test("L3b · la prova fallita usa 20 anche senza competenza e condivide la riserva dell’attacco",async()=>{
  await scene();
  const card=meta("r").initiativeCard,view=expertiseView(card,getEnabledClassFeatures(card));
  const check=expert=>proficientCheck(card,view,{roll:20,ability:"dex",expert});
  assert.equal(check("").total,30);
  assert.equal(check("none").total,24);
  assert.equal(proficientCheck(card,view,{roll:1,ability:"dex",expert:"none"}).total,5);
  assert.deepEqual(increaseMilestones(card,getEnabledClassFeatures(card)),[{classId:"ladro",levels:[4,8,10,12,16,19]}]);
  await activateClassFeature({sourceId:"r",featureId:id});
  assert.match(pcAttackPreview(args()).blocker,/Colpo di Fortuna/);
  for (const rest of [shortRestClassFeatureResources,resetClassFeatureResources]) {
    await rest("r");
    assert.ok(pcAttackPreview(args()).ready);
    await activateClassFeature({sourceId:"r",featureId:id});
    assert.match(pcAttackPreview(args()).blocker,/Colpo di Fortuna/);
  }
});
