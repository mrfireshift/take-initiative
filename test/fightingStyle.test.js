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
const superior=style("superior-technique");
const technique="tecnica-superiore-";
const die=technique+"dado-usi";
test("G4e · una sola tecnica con d6 e CD anche tramite Rudimenti, senza il Maestro di Battaglia",async()=>{
  const {getEnabledClassFeatures,getClassFeatureDefinition,featBorrowedCandidates}=await import("../src/classFeatureCatalog.js");
  const {pcAttackActivationOptions}=await import("../src/pcAttackCore.js");
  const {classChoiceStatus}=await import("../src/classChoiceCore.js");
  const id=technique+"attacco-minaccioso";
  const borrowed={...feat("superior-technique"),characterBuild:[{classId:"ladro",level:7}]};
  borrowed.feats[0].choice.technique="attacco-minaccioso";
  const list=c=>getEnabledClassFeatures(c).filter(f=>f.id.startsWith(technique));
  assert.equal(list(card([id])).length,0);
  assert.equal(list(card([superior,id,technique+"parata"])).length,1);
  assert.match(classChoiceStatus(card([superior])).get("guerriero-stile-di-combattimento").warnings.join(),/manovra/);
  for (const {slug} of featBorrowedCandidates("adepto-marziale")) {
    const record=getClassFeatureDefinition(technique+slug);
    assert.deepEqual(record.resourceCosts,[{poolId:die,amount:1}]);
    assert.equal(record.minimumLevel,1);
    const original=getClassFeatureDefinition(record.sourceFeatureId);
    assert.deepEqual([record.source,record.page],[original.source,original.page]);
  }
  for(const profile of [borrowed,card([superior,id])]) {
    assert.deepEqual(list(profile).map(f=>f.id),[id]);
    await reset([token("f",{initiativeCard:profile,attitude:"pc"}),token("t",{attitude:"enemy"})]);
    const [option]=pcAttackActivationOptions({action:action(""),sourceItem:items[0],targetItem:items[1],outcome:"hit",turnState:{round:2,order:["f","t"],current:0}}).filter(o=>o.id===id);
    assert.equal(option.dice,"1d6");
    assert.equal(option.save.dc,15);
    assert.equal(option.resources[0].current,1);
  }
});
test("G4e · la tecnica ha un dado indipendente e torna anche al riposo breve",async()=>{
  const {activateClassFeature,shortRestClassFeatureResources}=await import("../src/classFeatureRuntime.js");
  const id=technique+"scarto-elusivo";
  const profile=card([superior,id],[{id:"adepto-marziale",choice:{optionIds:["incoraggiamento"]}}]);
  await reset([token("f",{initiativeCard:profile,attitude:"pc"})]);
  const use=value=>activateClassFeature({sourceId:"f",featureId:id,value});
  await assert.rejects(use(7),/d6/);
  await use(5);
  assert.equal(meta("f").classFeatureState.resources[die].current,0);
  assert.equal(meta("f").classFeatureState.resources["talento-adepto-marziale-dado-usi"],undefined);
  await assert.rejects(use(2));
  await shortRestClassFeatureResources("f");
  await use(1);
});

test("G4d · vista cieca, armi da lancio, Versatilità al 4° solo se scelta",async()=>{
  const {characterSenses}=await import("../src/tokenSensesCore.js");
  const {getEnabledClassFeatures}=await import("../src/classFeatureCatalog.js");
  const versatility="guerriero-martial-versatility";
  assert.equal(characterSenses(feat("blind-fighting")).blindsight,3);
  assert.equal(characterSenses(card([style("blind-fighting")])).blindsight,3);
  const ranged=pcAttackAction({...action("thrown"),range:"ranged"});
  assert.equal(fightingStyleDamage(feat("thrown-weapon-fighting"),ranged).bonus,2);
  assert.equal(fightingStyleDamage(card([style("thrown-weapon-fighting")]),action("thrown")).bonus,0);
  assert.equal(fightingStyleDamage(card(),ranged).bonus,0);
  const got=c=>getEnabledClassFeatures(c).some(f=>f.id===versatility);
  assert.equal(got(card([versatility])),true);
  assert.equal(got({...card([versatility]),characterBuild:[{classId:"guerriero",level:3}]}),false);
  assert.equal(got({...card(),classFeaturesConfigured:false}),false);
});

test("G4d · Intercettazione richiede un altro bersaglio, applica d10 e competenza, una reazione",async()=>{
  const {planReactionFeatureSpend}=await import("../src/reactionFeatureRuntime.js");
  const {adjustForDamageReactions}=await import("../src/damageReactionCore.js");
  await reset([token("f",{attitude:"pc",initiativeCard:feat("interception")}),token("p",{attitude:"pc"}),token("o",{attitude:"enemy"})]);
  const state={order:["o","f","p"],current:0,round:2};
  const reactions=(target,meters)=>reactionCandidates({trigger:"hit",attackerId:"o",targetIds:[target],attackRoll:true,range:"ranged"},
    {items,state,distance:()=>meters}).candidates.map(c=>c.reactionId);
  assert.deepEqual(reactions("p",1.5),["interception"]);
  assert.deepEqual(reactions("f",1.5),[]);
  assert.deepEqual(reactions("p",3),[]);
  const row={reactionId:"interception",reactorId:"f",featureId:"talento-rudimenti-da-guerriero-interception",die:4,amount:"7"};
  const spend=reaction=>planReactionFeatureSpend({reactorItem:items[0],reaction,initiativeState:state});
  assert.equal(spend({...row,amount:8}).ok,false);
  assert.equal(spend({...row,die:11,amount:14}).ok,false);
  const plan=spend(row);
  assert.equal(plan.ok,true);
  assert.equal(plan.operations.filter(op=>op.type==="condition:add").length,1);
  const reduced=adjustForDamageReactions({components:[{id:"c",type:"slashing"}],inputs:{c:5},reactions:[row]});
  assert.equal(reduced.records[0].amount,5);
  requireAppliedEffectsMutation(await runEffectsMutation(plan.operations,{kind:"class-feature",targetIds:["f"]}));
  assert.equal(spend(row).ok,false);
});

test("G4d · d6 e d8 senz’armi in Attacchi, danno della presa una volta a turno e Annulla",async()=>{
  const {createPcAttackRuntime}=await import("../src/pcAttackExecution.js");
  const {unarmedGrapple}=await import("../src/classFeatureRuntime.js");
  const {sdk}=await import("../test-support/sharedHpHarness.js");
  await reset([token("f",{initiativeCard:card([style("unarmed-fighting")]),attitude:"pc",inInitiative:true}),
    token("p",{attitude:"enemy",hp:8,hpMax:10,tempHp:2,inInitiative:true})]);
  const state={order:["f","p"],current:0,round:1};
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":state});
  const runtime=createPcAttackRuntime({postDamage:async()=>[],refreshLabels:async()=>{}});
  for (const n of [6,8]) {
    const {action,picker}=await runtime.getPcAttackPresentation("f","unarmed-style-"+n);
    assert.ok(picker.some(entry=>entry.actionId===action.id));
    assert.equal(action.attackBonus,7);
    assert.equal(action.components[0].formula,"1d"+n+"+4");
    assert.equal(action.monkWeapon,"unarmed");
  }
  const hit=value=>unarmedGrapple({sourceId:"f",targetIds:["p"],value});
  await assert.rejects(hit(3),/afferrat/i);
  requireAppliedEffectsMutation(await runEffectsMutation([{type:"condition:add",targetIds:["p"],conditionName:"Afferrato",
    options:{sourceId:"f",type:"automatic",effectId:"presa"}}],{kind:"class-feature",targetIds:["f","p"]}));
  await assert.rejects(hit(5),/d4/);
  await hit(4);
  assert.equal(meta("p").hp,6);
  await assert.rejects(hit(3),/già/);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("p").hp,8);
  assert.equal(meta("p").tempHp,2);
  await hit(3);
  assert.equal(meta("p").hp,7);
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
