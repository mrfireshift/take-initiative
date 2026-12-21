import test from "node:test";
import assert from "node:assert/strict";
import { reset, cleanup, token, items, meta, history } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { fightingStyleDamage, defenseAC, rollGreatWeapon } from "../src/fightingStyle.js";
import { weaponAttackBonusSuggestion } from "../src/abilityModifiersCore.js";
const { pcAttackAction, pcAttackPreview, pcAttackRollBonus, buildPcAttackMutation } = await import("../src/pcAttackCore.js");
const { reactionCandidates } = await import("../src/reactionCandidatesCore.js");
const { runEffectsMutation, requireAppliedEffectsMutation } = await import("../src/effectsMutations.js");
test.after(cleanup);
const style=(id,role="guerriero")=>role+"-stile-di-combattimento-"+id;
const card=(ids=[],feats=[])=>({characterBuild:[{classId:"guerriero",level:5},{classId:"paladino",level:2}],
  classFeaturesConfigured:true,enabledClassFeatureIds:ids,abilityModifiers:{str:4,dex:3},feats});
const feat=id=>card([],[{id:"rudimenti-da-guerriero",choice:{optionIds:[id]}}]);
const action=(fightingStyle,formula="1d8+4")=>({id:"s",kind:"attack",targetMode:"selection",label:"Spada",range:"melee",
  fightingStyle,components:[{id:"c1",formula,type:"slashing"}]});

test("G2 · Duellare una volta sola prima delle difese, anche sul critico, e Annulla",async()=>{
  const profile=card([style("duellare"),style("duellare","paladino")]);
  await reset([token("f",{initiativeCard:profile,attitude:"pc"}),token("t",{hp:30,hpMax:30,attitude:"enemy"})]);
  const request={sourceItem:items[0],targetItem:items[1],action:action("duel"),amounts:{c1:12},outcome:"critical",attackInstanceId:"g2"};
  assert.equal(pcAttackPreview(request).total,14);
  assert.equal(pcAttackPreview({...request,action:action("")}).total,12);
  const plan=buildPcAttackMutation({...request,componentAmounts:request.amounts});
  requireAppliedEffectsMutation(await runEffectsMutation(plan.operations,plan.options));
  assert.equal(meta("t").hp,16);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("t").hp,30);
});
test("G2 · Armi Possenti ritira solo i primi 1 o 2, raddoppia solo i dadi al critico",()=>{
  const rolls=[1,2,4,5,1,6];
  const result=rollGreatWeapon("2d6+3",true,sides=>{assert.equal(sides,6);return rolls.shift()});
  assert.equal(result.total,19);
  assert.deepEqual(result.original,[1,2,4,5]);
  assert.deepEqual(result.final,[1,6,4,5]);
  for(const formula of ["2d6+1d8","d20","potere","0d8"])assert.equal(rollGreatWeapon(formula,false),null);
});
test("G2 · scelta della seconda arma, modificatore mancante e bonus già riportato",()=>{
  const profile=feat("combattere-con-due-armi");
  const strike=pcAttackAction(action("off-dex","1d6"));
  assert.equal(fightingStyleDamage(profile,strike).bonus,3);
  assert.equal(pcAttackRollBonus(strike,profile),6);
  assert.equal(fightingStyleDamage({...profile,abilityModifiers:{dex:-2}},strike).bonus,-2);
  assert.ok(fightingStyleDamage({...profile,abilityModifiers:{}},strike).reason);
  assert.equal(fightingStyleDamage(card(),strike).bonus,0);
  assert.equal(fightingStyleDamage(profile,action("")).bonus,0);
  assert.equal(pcAttackAction({...strike,monkWeapon:"unarmed"}).fightingStyle,undefined);
  assert.equal(pcAttackAction(action("impossibile")).fightingStyle,undefined);
});
test("G2 · Tiro in scheda e console anche da talento, Difesa richiede la base",()=>{
  for(const profile of [feat("tiro"),card([style("tiro")])]){
    const bow={...action("","1d8+3"),range:"ranged"};
    assert.equal(pcAttackRollBonus(bow,profile),8);
    assert.equal(pcAttackRollBonus({...bow,attackBonus:4},profile),4);
    assert.equal(weaponAttackBonusSuggestion(profile,"ranged").bonus,8);
    assert.equal(weaponAttackBonusSuggestion(profile,"melee").bonus,7);
  }
  assert.equal(defenseAC(feat("difesa"),"15"),16);
  assert.equal(defenseAC(card(),"15"),null);
  assert.equal(defenseAC(feat("difesa"),""),null);
});
test("G2 · Protezione richiede un altro bersaglio vicino e un tiro per colpire",async()=>{
  await reset([token("f",{attitude:"pc",initiativeCard:feat("protezione")}),token("p",{attitude:"pc"}),token("o",{attitude:"enemy"})]);
  const reactions=(target,meters,attackRoll=true)=>reactionCandidates({trigger:"hit",attackerId:"o",targetIds:[target],attackRoll,range:"ranged"},
    {items,state:{order:["o","f","p"],current:0,round:2},distance:()=>meters}).candidates.map(c=>c.reactionId);
  assert.deepEqual(reactions("p",1.5),["protection"]);
  assert.deepEqual(reactions("f",1.5),[]);
  assert.deepEqual(reactions("p",3),[]);
  assert.deepEqual(reactions("p",1.5,false),[]);
});
