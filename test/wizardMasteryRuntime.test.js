import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {signaturePools} from "../src/wizardOptions.js";
import {wizardBookFields} from "../src/wizardSpells.js";
const {pcAttackSpellSlotPlan}=await import("../src/pcAttackExecution.js");
const {buildPcReadiedSpellMutation}=await import("../src/pcAttackTurnActionCore.js");
const {takeGroupRest,resetClassFeatureResources}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);

const profile={characterBuild:[{classId:"mago",level:20}],
  spellbook:{spellIds:["shield","scorching-ray","fireball","counterspell"],mastery:{1:"shield",2:"scorching-ray"},
    signature:{1:"fireball",2:"counterspell"},unpreparedIds:["fireball","counterspell"]}};
const [first,second]=signaturePools.map(p=>p.id);
const source=()=>token("m",{attitude:"pc",hp:13,hpMax:22,initiativeCard:profile,
  classFeatureState:{resources:{"spell-slot-2":{current:0}}}});

test("MG2c · prima registrazione, raggi successivi, preparazione e rilascio",async()=>{
  const item=source();
  const spell={spellId:"scorching-ray",level:2,slotLevel:2,firstOfCast:true};
  assert.equal(pcAttackSpellSlotPlan(item,spell).reason,"wizard");
  assert.equal(pcAttackSpellSlotPlan(item,{...spell,slotLevel:3}).spend.poolId,"spell-slot-3");
  assert.equal(pcAttackSpellSlotPlan(item,{...spell,firstOfCast:false}),null);
  assert.equal(pcAttackSpellSlotPlan(item,{...spell,readiedRelease:true}),null);
  const hold=spellId=>buildPcReadiedSpellMutation({sourceItem:item,spellId,instanceId:"hold",attackInstanceId:"cast",
    turnState:{current:0,round:1,order:["m","other"]}});
  const pool=plan=>plan.operations.filter(op=>op.pool).map(op=>op.pool.id);
  assert.deepEqual(pool(hold("scorching-ray")),[]);
  assert.deepEqual(pool(hold("fireball")),[first]);
});

test("MG2c · i menu propongono solo gli incantesimi del livello giusto, senza ripetere l’altro Personale",()=>{
  const rows=wizardBookFields(profile);
  assert.deepEqual(rows.map(r=>r.options.map(s=>s.id)),[["shield"],["scorching-ray"],["fireball"],["counterspell"]]);
  assert.deepEqual(wizardBookFields({...profile,characterBuild:[{classId:"mago",level:17}]}),[]);
});

test("MG2c · riposi, stato indipendente e Annulla di gruppo",async()=>{
  const spent={current:0,maximum:1};
  await reset([token("m",{attitude:"pc",hp:13,hpMax:22,initiativeCard:profile,
    classFeatureState:{resources:{[first]:spent,[second]:spent,"spell-slot-3":spent}}})]);
  const current=id=>meta("m").classFeatureState.resources[id]?.current ?? 1;
  await takeGroupRest({sourceIds:["m"]});
  assert.equal(current(first),1);
  assert.equal(current(second),1);
  assert.equal(current("spell-slot-3"),0);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(current(first),0);
  assert.equal(current(second),0);
  await resetClassFeatureResources("m",{longRest:true});
  assert.equal(current(first),1);
  assert.equal(current(second),1);
  assert.equal(current("spell-slot-3"),3);
});
