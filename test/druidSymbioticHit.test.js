import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,sdk,items,effects,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {SYMBIOSIS} from "../src/druidOptions.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {pcAttackPreview,buildPcAttackMutation}=await import("../src/pcAttackCore.js");
test.after(cleanup);
const action={id:"blade",kind:"attack",targetMode:"selection",label:"Spada",range:"melee",attackBonus:6,
  components:[{id:"c1",formula:"1d8+3",type:"slashing"}]};
async function setup(resistances=[]) {
  await reset([token("d",{attitude:"pc",inInitiative:true,hp:17,hpMax:31,initiativeCard:{quickActions:[action],
    characterBuild:[{classId:"druido",level:7,subclassId:"druido-circolo-delle-spore"}]}}),
    token("b",{attitude:"enemy",inInitiative:true,hp:30,hpMax:30,initiativeCard:{damageDefenses:{resistances}}})]);
  const turn=round=>sdk.scene.setMetadata({[ID+"/state"]:{order:["d","b"],round,current:0}});
  await turn(1);
  const {instance}=await activateClassFeature({sourceId:"d",featureId:SYMBIOSIS});
  await turn(2);
  return {sourceItem:items[0],targetItem:items[1],action,outcome:"hit",attackInstanceId:"blade-spores",
    amounts:{c1:6},componentAmounts:{c1:6},symbioticRoll:{id:instance.instanceId,amount:5},turnState:{round:2,order:["d","b"],current:0}};
}
test("DR7f · il d6 è necrotico, separato dai danni dell’arma e dalle sue resistenze",async()=>{
  const args=await setup(["necrotic"]);
  assert.equal(pcAttackPreview(args).total,8);
  const hit=buildPcAttackMutation(args);
  assert.equal(hit.change.afterHP,22);
  effects.requireAppliedEffectsMutation(await effects.runEffectsMutation(hit.operations,hit.options));
  assert.equal(meta("b").hp,22);
  assert.equal(meta("d").tempHp,28);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("b").hp,30);
});
test("DR7f · due dadi sul critico, anche a mani nude, con limiti e verifica dell’istanza",async()=>{
  const args=await setup();
  const roll=amount=>({...args.symbioticRoll,amount});
  assert.throws(()=>buildPcAttackMutation({...args,symbioticRoll:roll(7)}),/Simbiotica/);
  assert.throws(()=>buildPcAttackMutation({...args,symbioticRoll:undefined}),/Simbiotica/);
  const crit={...args,outcome:"critical",action:{...action,monkWeapon:"unarmed"}};
  assert.equal(buildPcAttackMutation({...crit,symbioticRoll:roll(12)}).change.afterHP,12);
  assert.throws(()=>buildPcAttackMutation({...crit,symbioticRoll:roll(1)}),/Simbiotica/);
  assert.throws(()=>buildPcAttackMutation({...args,symbioticRoll:{id:"old",amount:5}}),/Simbiotica/);
  meta("d").tempHpSource="new";
  assert.throws(()=>buildPcAttackMutation(args),/Simbiotica/);
  assert.equal(pcAttackPreview({...args,symbioticRoll:null}).total,6);
});
test("DR7f · nessun dado su mancati, attacchi a distanza o attacchi con incantesimo",async()=>{
  const args=await setup();
  const miss={...args,outcome:"miss",componentAmounts:{},symbioticRoll:null};
  assert.deepEqual(buildPcAttackMutation(miss).operations.filter(o=>o.type==="hp:set"),[]);
  for (const other of [{...action,range:"ranged"},{...action,spellAttack:true}]) {
    assert.equal(pcAttackPreview({...args,action:other,symbioticRoll:null}).total,6);
    assert.throws(()=>buildPcAttackMutation({...args,action:other}),/Simbiotica/);
  }
});
