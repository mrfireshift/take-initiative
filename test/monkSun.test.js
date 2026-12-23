import test from "node:test";
import assert from "node:assert/strict";
import { reset, cleanup, token, items, meta, sdk, history } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { ARC, BOLT, BURST, SHIELD, FUELED } from "../src/monkOptions.js";
import { sunBolt, monkAttackChoices } from "../src/monkTurn.js";
import { speciesSpellCast, speciesSpellActionId, planSpeciesSpellCost } from "../src/speciesInnateSpellCore.js";
import { reactionCandidates } from "../src/reactionCandidatesCore.js";
import { useReactionFeature } from "../src/reactionFeatureRuntime.js";
const { buildPcAttackMutation, pcAttackBreathActionsForCard, pcAttackResolvedAction, buildPcAttackAreaMutation } = await import("../src/pcAttackCore.js");
const { toggleSunShield } = await import("../src/classFeatureRuntime.js");
const { runEffectsMutation, requireAppliedEffectsMutation } = await import("../src/effectsMutations.js");
test.after(cleanup);
const ki="monaco-punti-ki";
const card=level=>({characterBuild:[{classId:"monaco",subclassId:"monaco-via-dell-anima-solare",level}],
  classFeaturesConfigured:true,abilityModifiers:{dex:4,wis:3},enabledClassFeatureIds:["monaco-ki",BOLT,ARC,BURST,SHIELD,FUELED]});
const turn={order:["m","t"],current:0,round:2};
let serial=0;
async function scene(level=17) {
  await reset([token("m",{initiativeCard:card(level),attitude:"pc",hp:18,hpMax:18,inInitiative:true}),
    token("t",{hp:40,hpMax:40,inInitiative:true,attitude:"enemy",initiativeCard:{damageDefenses:{resistances:["radiant"]}}})]);
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":turn});
}
const balance=()=>meta("m").classFeatureState?.resources[ki]?.current ?? meta("m").initiativeCard.characterBuild[0].level;
const args=()=>({sourceItem:items[0],targetItem:items[1],turnState:turn,attackInstanceId:"monk-"+(++serial),
  outcome:"hit",componentAmounts:{c1:8}});
const attack=monkMode=>buildPcAttackMutation({...args(),action:sunBolt(meta("m").initiativeCard),monkMode});
const apply=async plan=>requireAppliedEffectsMutation(await runEffectsMutation(plan.operations,plan.options));
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("M9d · Dardo del Sole Radioso, due attacchi bonus con un solo ki",async()=>{
  assert.equal(sunBolt(card(2)),null);
  await scene(5);
  const bolt=pcAttackResolvedAction(sunBolt(card(5)));
  assert.equal(bolt.attackBonus,7);
  assert.equal(bolt.components[0].formula,"1d6+4");
  assert.equal(bolt.rangeFeet.normal,30);
  assert.throws(()=>attack("sun"),/Dardo/);
  await apply(attack("attack"));
  assert.deepEqual(monkAttackChoices(items[0],turn,bolt).map(c=>c.id),["attack","sun"]);
  await apply(attack("attack"));
  await apply(attack("sun"));
  await apply(attack("sun"));
  assert.equal(balance(),4);
  assert.throws(()=>attack("sun"),/conclus/);
  await undo();
  assert.equal(balance(),4);
  await undo();
  assert.equal(balance(),5);
});

test("M9d · Onda Incandescente dopo Attacco, tetto sul costo totale e azione bonus unica",async()=>{
  await scene(11);
  const cast=slotLevel=>speciesSpellCast({actionId:speciesSpellActionId(ARC),card:card(11),spellId:"burning-hands",slotLevel});
  assert.equal(cast(5),null);
  const use=()=>apply({operations:[planSpeciesSpellCost({cast:cast(4),sourceId:"m",card:card(11)}).operation],
    options:{kind:"class-feature",targetIds:["m"],label:"Onda"}});
  await assert.rejects(use);
  await apply(attack("attack"));
  await use();
  assert.equal(balance(),6);
  assert.equal(meta("m").pcAttackState.monkTurn.bonus,"arc");
  assert.throws(()=>attack("sun"),/bonus/);
  await assert.rejects(use);
  await undo();
  assert.equal(balance(),11);
});

test("M9d · Esplosione, sfera a punto, TS Cos su Sag, da 0 a 3 ki",async()=>{
  await scene(11);
  const actions=pcAttackBreathActionsForCard(card(11));
  assert.deepEqual(actions.map(a=>a.components[0].formula),["2d6","4d6","6d6","8d6"]);
  assert.equal(pcAttackBreathActionsForCard(card(10)).length,0);
  const action=actions[3];
  assert.equal(pcAttackResolvedAction(action).area.sizeFeet,20);
  const plan=buildPcAttackAreaMutation({...args(),action,members:[{item:items[1],outcome:"failed"}]});
  assert.equal(plan.causality.breath.spent[0].amount,3);
  assert.equal(plan.causality.breath.half,false);
  assert.equal(plan.causality.breath.dice,"8d6");
  await apply(plan);
  assert.equal(balance(),8);
  assert.equal(meta("m").pcAttackState.monkTurn.kiAction,true);
  assert.equal(meta("t").hp,36);
  await undo();
  assert.equal(meta("t").hp,40);
});

test("M9d · Scudo Solare, solo in mischia con luce accesa, resistenza e Annulla",async()=>{
  await scene();
  const ready=range=>reactionCandidates({trigger:"hit",attackerId:"t",targetIds:["m"],range,attackRoll:true},
    {items,state:turn,options:{actors:{pcs:true,npcs:true}}}).candidates.some(c=>c.featureId===SHIELD);
  assert.equal(ready("ranged"),false);
  assert.equal(ready("melee"),true);
  await toggleSunShield("m");
  assert.equal(ready("melee"),false);
  await assert.rejects(()=>toggleSunShield("m"),/bonus/);
  await undo();
  assert.equal(ready("melee"),true);
  const result=await useReactionFeature({sourceId:"m",featureId:SHIELD,visualTargetIds:["t"]});
  assert.ok(result.ok,result.message);
  assert.equal(meta("t").hp,36);
  assert.equal(ready("melee"),false);
  await undo();
  assert.equal(meta("t").hp,40);
  assert.equal(ready("melee"),true);
});

test("B4 · il cambio di luce già avvenuto non viene invertito da una conferma tardiva",async()=>{
  await scene();
  await assert.rejects(toggleSunShield("m",{expectedOff:true}),/luce.*cambiat/i);
  await toggleSunShield("m",{expectedOff:false});
  await assert.rejects(toggleSunShield("m",{expectedOff:false}),/luce.*cambiat/i);
});
