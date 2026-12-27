import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,items,meta,sdk,history,META_KEY} from "../test-support/sharedHpHarness.js";
import {ID} from "../src/constants.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
const {attackTargetReactions}=await import("../src/attackReactionsCore.js");
const {recordNatureSanctuary}=await import("../src/attackReactionsRuntime.js");
test.after(cleanup);
const terra="druido-circolo-della-terra";
const person=(level=14,more={},id="d")=>token(id,{attitude:"pc",inInitiative:true,initiativeCard:{
  characterBuild:[{classId:"druido",level,subclassId:terra},{classId:"mago",level:6}],abilityModifiers:{wis:4,int:5},...more}});
const attacker=creatureType=>token("m",{inInitiative:true,attitude:"enemy",creatureType});
const turn={order:["m","d","e"],round:1,current:0};
const ask=(a,t,roll=true,state=turn)=>attackTargetReactions({target:t,attacker:a,attack:{roll},turnState:state}).natureSanctuary;
test("DR4d · ogni attacco della bestia o del vegetale richiede il TS, anche se il Druido ha altre classi",()=>{
  for (const type of ["beast","bestia","plant","vegetale"]) {
    const row=ask(attacker(type),person());
    assert.match(row?.short||"",/TS Saggezza CD 18/,type);
    assert.equal(row.attackerId,"m");
    assert.equal(row.targetId,"d");
    assert.equal(ask(attacker(type),person(),false),undefined);
    assert.equal(ask(attacker(type),person(13)),undefined);
    assert.equal(ask(attacker(type),person(14,{classFeaturesConfigured:true,enabledClassFeatureIds:[]})),undefined);
    assert.equal(ask(attacker(type),person(14,{characterBuild:[{classId:"druido",level:20,subclassId:"druido-circolo-della-luna"}]})),undefined);
  }
  for(const type of ["elemental","fey","humanoid","", {type:{choose:["beast","humanoid"]}}])
    assert.equal(ask(attacker(type),person()),undefined);
});
async function prepare(){
  await reset([attacker("beast"),person(),person(14,{},"e")]);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
  return ask(items[0],items[1]);
}
test("DR4d · TS superato, immunità personale per 24 ore di gioco, Annulla e fonti distinte",async()=>{
  const row=await prepare();
  await recordNatureSanctuary(row);
  const c=meta("m").conditions.instances[0];
  assert.equal(c.sourceId,"d");
  assert.match(c.effectDetail,/24 ore/);
  assert.equal(ask(items[0],items[1]),undefined);
  assert.ok(ask(items[0],items[2]));
  await assert.rejects(recordNatureSanctuary(row),/Rifugio/);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.ok(ask(items[0],items[1]));
  assert.equal(meta("m").pcAttackState,undefined);
});
test("DR4d · rifiuta cambio di tipo, turno o CD tra apertura e conferma",async()=>{
  const row=await prepare();
  const data=items[0].metadata[META_KEY];
  data.creatureType="fiend";
  await assert.rejects(recordNatureSanctuary(row),/Rifugio/);
  data.creatureType="beast";
  meta("d").initiativeCard.abilityModifiers.wis=1;
  await assert.rejects(recordNatureSanctuary(row),/Rifugio/);
  meta("d").initiativeCard.abilityModifiers.wis=4;
  await sdk.scene.setMetadata({[ID+"/state"]:{...turn,current:1}});
  await assert.rejects(recordNatureSanctuary(row),/Rifugio/);
  assert.ok(!meta("m").conditions?.instances?.length);
});
