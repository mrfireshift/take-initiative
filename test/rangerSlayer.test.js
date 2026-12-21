import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,history,sdk,effects} from "../test-support/sharedHpHarness.js";
import {ID} from "../src/constants.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
const {buildPcAttackMutation,pcAttackPreview}=await import("../src/pcAttackCore.js");
test.after(cleanup);
const key=ID+"/meta",turnState={round:4,current:0,order:["r","t"]};
const action={id:"spada",label:"Spada",kind:"attack",range:"melee",components:[{type:"slashing",formula:"1d8+3"}]};
const damage={mode:"damage",targetId:"t"};
function sample(level=20,type="undead") {
  const initiativeCard={characterBuild:[{classId:"ranger",level}],abilityModifiers:{wis:4},
    rangerTraining:{enemies:[{type:"undead"},{type:"dragon"},{type:"beast"}]},quickActions:[action]};
  const sourceItem=token("r",{initiativeCard,inInitiative:true,hp:30,attitude:"pc"});
  const targetItem=token("t",{creatureType:type,hp:25,hpMax:25,initiativeCard:{armorClass:15}});
  return {sourceItem,targetItem,turnState,action,amounts:{c1:7},componentAmounts:{c1:7},attackInstanceId:"slayer",
    outcome:"hit",foeSlayer:damage};
}
test("R4 · solo al 20° e nel proprio turno, niente conferma in deroga a un tipo noto",()=>{
  assert.throws(()=>buildPcAttackMutation(sample(19)),/Sterminatore/);
  assert.throws(()=>buildPcAttackMutation({...sample(),turnState:{...turnState,current:1}}),/turno/);
  assert.throws(()=>buildPcAttackMutation({...sample(20,"fiend"),foeSlayer:{...damage,confirmed:true}}),/Nemico/);
  assert.throws(()=>buildPcAttackMutation(sample(20,"")),/onferma/);
  assert.ok(buildPcAttackMutation({...sample(20,""),foeSlayer:{...damage,confirmed:true}}));
  assert.throws(()=>buildPcAttackMutation({...sample(),foeSlayer:{...damage,targetId:"x"}}),/bersaglio/);
});
test("R4 · correzione contro CA, anche se non basta, senza bonus ai danni",()=>{
  const base=sample();
  const foeSlayer={mode:"attack",total:11,targetId:"t"};
  const result=buildPcAttackMutation({...base,foeSlayer});
  assert.equal(result.change.afterHP,18);
  assert.deepEqual(result.options.sceneMetadataPreconditions.map(c=>c.field),["round","current"]);
  assert.equal(result.options.history.payload.causality.foeSlayer.corrected,15);
  assert.throws(()=>buildPcAttackMutation({...base,foeSlayer,outcome:"miss"}),/esito/);
  const miss=buildPcAttackMutation({...base,foeSlayer:{...foeSlayer,total:10},outcome:"miss",componentAmounts:{}});
  assert.ok(miss.options.metadataPatches[0].fields.pcAttackState.value.monkTurn.foeSlayer);
  assert.throws(()=>buildPcAttackMutation({...base,outcome:"miss"}),/danni/);
});
test("R4 · sul critico Saggezza una sola volta prima della resistenza, uso annullabile",async()=>{
  const request=sample();
  const defenses={resistances:["slashing"],immunities:[],vulnerabilities:[]};
  request.targetItem.metadata[key].initiativeCard.damageDefenses=defenses;
  request.expectedDefenses=defenses;
  request.outcome="critical";
  assert.equal(pcAttackPreview(request).total,5);
  const result=buildPcAttackMutation(request);
  assert.equal(result.change.afterHP,20);
  await reset([request.sourceItem,request.targetItem]);
  await sdk.scene.setMetadata({[ID+"/state"]:turnState});
  await effects.runEffectsMutation(result.operations,result.options);
  assert.equal(meta("t").hp,20);
  const next={...request,sourceItem:token("r",meta("r")),attackInstanceId:"again"};
  assert.throws(()=>buildPcAttackMutation(next),/già/);
  assert.ok(buildPcAttackMutation({...next,turnState:{...turnState,round:5}}));
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("t").hp,25);
  assert.ok(!meta("r").pcAttackState?.monkTurn?.foeSlayer);
});

test("R4 · senza CA il tavolo decide l’esito, nessuna assistenza con capacità disattivata",()=>{
  const base=sample();
  const foeSlayer={mode:"attack",targetId:"t",total:9};
  delete base.targetItem.metadata[key].initiativeCard.armorClass;
  for (const outcome of ["hit","miss"]) {
    const plan=buildPcAttackMutation({...base,outcome,foeSlayer,componentAmounts:outcome==="hit"?base.componentAmounts:{}});
    assert.equal(plan.options.history.payload.causality.foeSlayer.ac,null);
    assert.equal(plan.options.history.payload.causality.foeSlayer.corrected,13);
  }
  Object.assign(base.sourceItem.metadata[key].initiativeCard,{classFeaturesConfigured:true,enabledClassFeatureIds:[]});
  assert.equal(pcAttackPreview({...base,foeSlayer}).ready,false);
  assert.throws(()=>buildPcAttackMutation({...base,foeSlayer}),/non disponibile/);
});
