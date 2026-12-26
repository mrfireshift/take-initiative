import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,apply,meta,items,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {WHISPERS_COLLEGE,WHISPER_BLADES} from "../src/bardWhispers.js";
const {adjustClassFeatureResource}=await import("../src/classFeatureRuntime.js");
const {buildPcAttackMutation,pcAttackActivationOptions}=await import("../src/pcAttackCore.js");
const {runEffectsMutation,requireAppliedEffectsMutation}=await import("../src/effectsMutations.js");
test.after(cleanup);
const turn={order:["b","a"],current:0,round:2};
const sword={id:"blade",kind:"attack",targetMode:"selection",label:"Spada",range:"melee",components:[{id:"c1",type:"slashing",formula:"1d8+4"}]};
const profile=level=>({characterBuild:[{classId:"bardo",subclassId:WHISPERS_COLLEGE,level}],abilityModifiers:{cha:3,dex:4}});
const setup=async level=>{
  await reset([token("b",{attitude:"pc",inInitiative:true,initiativeCard:profile(level)}),token("a",{inInitiative:true})]);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
};

const pool="bardo-ispirazione-bardica-usi";
const context=(turnState=turn)=>({sourceItem:items[0],targetItem:items[1],action:sword,turnState,outcome:"hit",componentAmounts:{c1:1},
  expectedDefenses:{},attackInstanceId:"sting",activations:[{id:WHISPER_BLADES,type:"psychic",amount:8}]});
const blades=(extra={})=>pcAttackActivationOptions({...context(),...extra}).find(o=>o.id===WHISPER_BLADES);
const commit=async p=>requireAppliedEffectsMutation(await runEffectsMutation(p.operations,p.options));
const spend=()=>adjustClassFeatureResource("b",pool,{delta:-1},{featureId:WHISPER_BLADES});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("BD7a · progressione delle Lame, bersaglio e turno del Bardo",async()=>{
  for (const [level,dice] of [[3,"2d6"],[4,"2d6"],[5,"3d6"],[9,"3d6"],[10,"5d6"],[15,"8d6"],[20,"8d6"]]){
    await setup(level);
    assert.deepEqual([blades().dice,blades().available],[dice,true]);
    for (const more of [{turnState:{...turn,current:1}},{outcome:"miss"},{action:{...sword,spellAttack:true}},
      {action:{...sword,monkWeapon:"unarmed"}}]){
      assert.equal(blades(more).available,false);
      assert.throws(()=>buildPcAttackMutation({...context(),...more}));
    }
  }
});

test("BD7a · un solo uso nel round anche dopo una reazione, con ripristino da Annulla",async()=>{
  await setup(5);
  await commit(buildPcAttackMutation(context()));
  assert.equal(meta("b").classFeatureState.resources[pool].current,2);
  assert.equal(blades().available,false);
  await assert.rejects(spend(),/round/);
  const reactionTurn={...turn,current:1};
  await sdk.scene.setMetadata({[ID+"/state"]:reactionTurn});
  await commit(buildPcAttackMutation({...context(reactionTurn),attackInstanceId:"reaction",activations:[]}));
  assert.equal(blades({turnState:{order:["a","b"],current:1,round:2}}).available,false);
  assert.equal(blades({turnState:{...turn,round:3}}).available,true);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
  await undo();
  await undo();
  assert.ok(blades().available);
});

test("BD7a · un colpo risolto al tavolo occupa lo stesso uso e non infligge danni",async()=>{
  await setup(3);
  const hp=meta("a").hp;
  await spend();
  assert.equal(meta("b").classFeatureState.resources[pool].current,2);
  assert.equal(meta("a").hp,hp);
  assert.throws(()=>buildPcAttackMutation(context()),/round/);
  await undo();
  assert.ok(blades().available);
  await sdk.scene.setMetadata({[ID+"/state"]:{...turn,current:1}});
  await assert.rejects(spend(),/turno/);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
  await spend();
  await assert.rejects(spend(),/round/);
  assert.equal(blades().available,false);
});
