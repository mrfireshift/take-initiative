import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,items,meta,history,sdk } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { ID } from "../src/constants.js";
import { defenseAC, fightingStyles, fightingStyleDamage } from "../src/fightingStyle.js";
const { canCountAttacks, monkAttackLimit, monkAttackChoices }=await import("../src/monkTurn.js");
const { buildPcAttackMutation }=await import("../src/pcAttackCore.js");
const { reactionCandidates }=await import("../src/reactionCandidatesCore.js");
const { applyLayOnHands }=await import("../src/classFeatureRuntime.js");
const { runEffectsMutation,requireAppliedEffectsMutation }=await import("../src/effectsMutations.js");
test.after(cleanup);
const style=name=>"paladino-stile-di-combattimento-"+name;
const card=(level,...styles)=>({characterBuild:[{classId:"paladino",level}],...(styles.length?
  {classFeaturesConfigured:true,enabledClassFeatureIds:styles.map(style)}:{})});
const action={id:"blade",kind:"attack",targetMode:"selection",label:"Spada",range:"melee",components:[{id:"c1",formula:"1d8+3",type:"slashing"}]};
const turnState={order:["p","t"],current:0,round:1};

test("P2c · una scelta dal 2°, Difesa, Duellare, armi possenti e Protezione",async()=>{
  assert.equal(fightingStyles(card(1,"difesa")).size,0);
  assert.equal(fightingStyles(card(2,"difesa","duellare")).size,1);
  assert.equal(defenseAC(card(2,"difesa"),16),17);
  assert.equal(fightingStyleDamage(card(2,"duellare"),{...action,fightingStyle:"duel"}).bonus,2);
  assert.ok(fightingStyleDamage(card(2,"combattere-con-armi-possenti"),{...action,fightingStyle:"great"}).great);
  await reset([token("p",{attitude:"pc",initiativeCard:card(2,"protezione")}),token("t",{attitude:"enemy"}),token("a",{attitude:"pc"})]);
  const protects=meters=>reactionCandidates({trigger:"hit",attackerId:"t",targetIds:["a"],attackRoll:true,range:"melee"},
    {items,state:{...turnState,current:1},distance:()=>meters}).candidates.map(c=>c.reactionId);
  assert.deepEqual(protects(1.5),["protection"]);
  assert.deepEqual(protects(3),[]);
});
test("P2c · l’azione Attacco esclude la cura dal primo livello, e viceversa. Annulla riapre l’azione",async()=>{
  for (const level of [1,4,5,11,20]) {
    const profile=card(level);
    assert.ok(canCountAttacks(profile));
    assert.equal(monkAttackLimit(profile),level>=5?2:1);
  }
  assert.equal(monkAttackLimit({characterBuild:[...card(5).characterBuild,{classId:"barbaro",level:5}]}),2);
  await reset([token("p",{attitude:"pc",inInitiative:true,initiativeCard:card(1)}),token("t",{attitude:"enemy",inInitiative:true})]);
  await sdk.scene.setMetadata({[ID+"/state"]:turnState});
  const registered=()=>monkAttackChoices(items[0],turnState,action,items[1]).some(c=>c.id==="attack");
  assert.ok(registered());
  const plan=buildPcAttackMutation({sourceItem:items[0],targetItem:items[1],turnState,action,monkMode:"attack",
    outcome:"miss",componentAmounts:{},attackInstanceId:"pal-miss"});
  requireAppliedEffectsMutation(await runEffectsMutation(plan.operations,plan.options));
  assert.equal(meta("p").pcAttackState.monkTurn.attacks,1);
  assert.ok(!registered());
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  const heal=()=>applyLayOnHands({sourceId:"p",targetIds:["p"],value:2});
  await assert.rejects(heal(),/Azione/);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.ok(registered());
  await heal();
  assert.ok(!registered());
  assert.equal(meta("p").hp,302);
});
