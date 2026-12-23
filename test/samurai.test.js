import test from "node:test";
import assert from "node:assert/strict";
import { reset,cleanup,token,items,meta,history,sdk } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { classChoiceStatus } from "../src/classChoiceCore.js";
import { derivedCharacterStats } from "../src/characterDerivedStatsCore.js";
import { relentlessOperation } from "../src/battleMaster.js";
const {activateClassFeature,regainSuperiority}=await import("../src/classFeatureRuntime.js");
const {buildPcAttackMutation}=await import("../src/pcAttackCore.js");
const {runEffectsMutation,requireAppliedEffectsMutation}=await import("../src/effectsMutations.js");
test.after(cleanup);
const samurai="guerriero-samurai", spirit=samurai+"-spirito-combattivo", skill=samurai+"-competenza-bonus",
  court=samurai+"-cortigiano-elegante", tireless=samurai+"-spirito-instancabile", rapid=samurai+"-colpo-rapido",
  surge="guerriero-azione-impetuosa", pool=spirit+"-usi";
const sword={id:"sword",kind:"attack",targetMode:"selection",label:"Spada",range:"melee",
  components:[{id:"c1",type:"slashing",formula:"1d8+4"}]};
const card=(level=15,more=[])=>({characterBuild:[{classId:"guerriero",subclassId:samurai,level}],
  abilityModifiers:{str:4,con:2,wis:2,int:-1,cha:1},classFeaturesConfigured:true,
  enabledClassFeatureIds:[spirit,skill,court,tireless,rapid,surge,...more],quickActions:[sword]});
const turn={order:["f","t","u"],current:0,round:2},stateKey="com.thebigpicture.initiative/state";
async function scene(level,overrides={}) {
  await reset([token("f",{initiativeCard:card(level),hp:18,hpMax:40,inInitiative:true,attitude:"pc",...overrides}),
    token("t",{attitude:"enemy",inInitiative:true}),token("u",{attitude:"enemy",inInitiative:true})]);
  await sdk.scene.setMetadata({[stateKey]:turn});
}
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const use=featureId=>activateClassFeature({sourceId:"f",featureId});
const current=()=>meta("f").classFeatureState.resources[pool].current;
const plan=(mode,extra={})=>buildPcAttackMutation({action:sword,sourceItem:items[0],targetItem:items[1],turnState:turn,
  outcome:"miss",componentAmounts:{},attackInstanceId:mode,monkMode:mode,...extra});
const apply=async p=>requireAppliedEffectsMutation(await runEffectsMutation(p.operations,p.options));
test("G8a · competenza e Cortigiano, TS alternativo solo se già competente, livelli e Persuasione",async()=>{
  const {courtierPersuasion}=await import("../src/characterDerivedStatsCore.js");
  const c=card(7,[skill+"-persuasione",court+"-int"]);
  assert.equal(classChoiceStatus(c).get(skill).count,1);
  assert.equal(derivedCharacterStats(c).savingThrows.wis,5);
  assert.equal(derivedCharacterStats(c).savingThrows.int,-1);
  assert.equal(courtierPersuasion(c).bonus,6);
  assert.equal(derivedCharacterStats(card(6)).savingThrows.wis,2);
  assert.equal(derivedCharacterStats({...c,enabledClassFeatureIds:[]}).savingThrows.wis,2);
  c.characterBuild.unshift({classId:"chierico",level:1});
  assert.equal(derivedCharacterStats(c).savingThrows.int,2);
  assert.equal(classChoiceStatus(card(7)).get(court)?.warnings.length || 0,0);
  assert.ok(classChoiceStatus({...c,enabledClassFeatureIds:[court]}).get(court).warnings.length);
});
test("G8a · Spirito, PF temporanei, scadenza, azione bonus unica e Annulla",async()=>{
  for (const [lv,initial,expected] of [[3,1,5],[9,9,9],[10,2,10],[14,2,10],[15,11,15]]) {
    await scene(lv,{tempHp:initial});
    await use(spirit);
    assert.equal(meta("f").hp,18);
    assert.equal(meta("f").tempHp,expected);
    assert.equal(meta("f").pcAttackState.monkTurn.bonus,"spirit");
    assert.equal(current(),2);
    const pill=meta("f").conditions.instances.find(c=>c.effectId===spirit);
    assert.equal(pill.expiry.mode,"turn-end");
    assert.ok(!pill.expiry.anchor);
    await assert.rejects(use(spirit));
    await undo();
    assert.equal(meta("f").tempHp,initial);
    assert.ok(!meta("f").pcAttackState?.monkTurn);
  }
  await sdk.scene.setMetadata({[stateKey]:{...turn,current:1}});
  await assert.rejects(use(spirit),/turno/);
});
test("G8a · Spirito Instancabile recupera solo da zero",async()=>{
  const empty={classFeatureState:{version:1,resources:{[pool]:{current:0,maximum:3}}}};
  await scene(9,empty);
  assert.equal(relentlessOperation(items[0],tireless),null);
  await scene(10,empty);
  await regainSuperiority("f",tireless);
  assert.equal(current(),1);
  await assert.rejects(regainSuperiority("f",tireless));
  await undo();
  assert.equal(current(),0);
});
test("G8a · Colpo Rapido una volta fra le due azioni, anche dopo mancato, stesso bersaglio e Annulla",async()=>{
  await scene(14);
  assert.throws(()=>plan("rapid"));
  await scene(15);
  assert.throws(()=>plan("rapid-extra"));
  assert.throws(()=>plan("rapid-surge"));
  assert.throws(()=>plan("rapid",{turnState:{...turn,current:1}}));
  await apply(plan("rapid"));
  assert.equal(meta("f").pcAttackState.monkTurn.attacks,1);
  assert.throws(()=>plan("rapid-extra",{targetItem:items[2]}));
  assert.throws(()=>plan("rapid"));
  await apply(plan("rapid-extra"));
  assert.equal(meta("f").pcAttackState.monkTurn.attacks,1);
  assert.throws(()=>plan("rapid-extra"));
  await undo();
  assert.ok(plan("rapid-extra"));
  await undo();
  await use(surge);
  await apply(plan("rapid-surge"));
  assert.equal(meta("f").pcAttackState.monkTurn.surgeAttacks,1);
  assert.throws(()=>plan("rapid"));
  assert.ok(plan("rapid-extra"));
});

const last="guerriero-samurai-forza-di-fronte-alla-morte";
const start=damage=>activateClassFeature({sourceId:"f",featureId:last,damage});
const end=async()=> (await import("../src/classFeatureRuntime.js")).finishSamuraiTurn("f");
const strike=(amount,id="hurt")=>apply(buildPcAttackMutation({action:sword,sourceItem:items[1],targetItem:items[0],
  turnState:{...turn,current:1},outcome:"hit",componentAmounts:{c1:amount},attackInstanceId:id}));
const pill=name=>meta("f").conditions?.instances?.some(c=>c.active!==false && c.condition===name) || false;
const off={...turn,current:1};
async function samuraiAtRisk(overrides={}) {
  await scene(18,{initiativeCard:card(18,[last,"guerriero-recuperare-energie"]),...overrides});
  await sdk.scene.setMetadata({[stateKey]:off});
}
test("G8b · danno registrato, reazione, danni a zero, fine turno, Annulla",async()=>{
  await samuraiAtRisk();
  const before=structuredClone(items[0]);
  await strike(19);
  assert.ok(pill("Privo di sensi"));
  const {samuraiNotice}=await import("../src/classFeatureReminderCore.js");
  assert.ok(samuraiNotice(before,items[0],"test","turn"));
  await start();
  assert.ok(pill("Forza di Fronte alla Morte"));
  assert.ok(pill("Reazione usata"));
  assert.ok(!pill("Privo di sensi"));
  assert.ok(!samuraiNotice(before,items[0],"test","turn"));
  assert.equal(meta("f").classFeatureState.resources[last+"-usi"].current,0);
  assert.equal((await sdk.scene.getMetadata())[stateKey].current,1);
  await apply(plan("attack",{turnState:off}));
  assert.equal(meta("f").pcAttackState.monkTurn.attacks,1);
  await strike(3,"more");
  assert.equal(meta("f").deathSaves.failures,1);
  assert.ok(!pill("Privo di sensi"));
  await end();
  assert.ok(pill("Privo di sensi"));
  assert.ok(!pill("Forza di Fronte alla Morte"));
  assert.throws(()=>plan("attack",{turnState:off}));
  await undo();
  assert.ok(!pill("Privo di sensi"));
  assert.ok(pill("Forza di Fronte alla Morte"));
});
test("G8b · danno al tavolo, limiti, PF temporanei, recupero e fine turno da cosciente",async()=>{
  await samuraiAtRisk({tempHp:3});
  await assert.rejects(start(20),/0 PF/);
  await assert.rejects(start(61),/morte/i);
  await start(21);
  assert.equal(meta("f").hp,0);
  await use(spirit);
  assert.ok(pill("Spirito Combattivo"));
  await end();
  assert.ok(!pill("Spirito Combattivo"));
  assert.ok(!meta("f").classFeatureState.instances.some(c=>c.featureId===spirit));
  await undo();
  await undo();
  assert.ok(!meta("f").tempHp);
  assert.ok(!pill("Privo di sensi"));
  await undo();
  assert.equal(meta("f").hp,18);
  assert.equal(meta("f").tempHp,3);
  assert.ok(!pill("Reazione usata"));
  await start(21);
  await activateClassFeature({sourceId:"f",featureId:"guerriero-recuperare-energie",value:4});
  await end();
  assert.equal(meta("f").hp,22);
  assert.ok(!pill("Privo di sensi"));
  assert.ok(!pill("Forza di Fronte alla Morte"));
});
test("G8b · concentrazione mantenuta finché cosciente, con CD anche a zero",async()=>{
  const {concentrationSaveWarningsForItems}=await import("../src/concentrationSaveReminderCore.js");
  const key="com.thebigpicture.initiative/concentration";
  await samuraiAtRisk({[key]:{web:{name:"Ragnatela",instanceId:"w",targets:["f"]}}});
  await start(24);
  assert.ok(meta("f")[key]?.web);
  const notices=concentrationSaveWarningsForItems({items,changes:[{itemId:"f",damage:24}],eventId:"hit"});
  assert.equal(notices[0]?.dc,12);
  await end();
  assert.ok(!meta("f")[key]?.web);
});
test("G8b · morte istantanea, tre fallimenti e reazione già spesa",async()=>{
  await samuraiAtRisk();
  await strike(60);
  assert.ok(pill("Morto"));
  await assert.rejects(start());
  await samuraiAtRisk({conditions:{instances:[{id:"r",condition:"Reazione usata",active:true}]}});
  await assert.rejects(start(20),/reazione/);
  assert.equal(meta("f").hp,18);
  await samuraiAtRisk();
  await start(20);
  for (const id of ["one","two","three"]) await strike(2,id);
  assert.ok(pill("Morto"));
  assert.ok(!pill("Privo di sensi"));
  assert.throws(()=>plan("attack",{turnState:off}));
  await end();
  assert.ok(!pill("Privo di sensi"));
});
test("G8b · conteggi separati se il Samurai interrompe il suo turno",async()=>{
  await samuraiAtRisk();
  await sdk.scene.setMetadata({[stateKey]:turn});
  await apply(plan("attack"));
  await start(19);
  assert.equal(meta("f").pcAttackState.monkTurn.attacks,0);
  await apply(plan("attack",{attackInstanceId:"extra"}));
  await apply(plan("attack",{attackInstanceId:"extra-2"}));
  await end();
  assert.equal(meta("f").pcAttackState.monkTurn.attacks,1);
});

test("C6 · rifiuta l’avvio su una diversa iniziativa e la conclusione di un’altra istanza",async()=>{
  const {currentInitiativeTurnKey}=await import("../src/turnBoundaryCore.js");
  const {samuraiMarker}=await import("../src/samuraiTurn.js");
  const {finishSamuraiTurn}=await import("../src/classFeatureRuntime.js");
  await samuraiAtRisk();
  const turnKey=currentInitiativeTurnKey(off);
  const begin=()=>activateClassFeature({sourceId:"f",featureId:last,damage:20,expectedSamurai:{turnKey,hp:18,tempHp:0}});
  const moved={...off,order:["f","u","t"]};
  await sdk.scene.setMetadata({[stateKey]:moved});
  await assert.rejects(begin(),/cambiat/);
  assert.equal(meta("f").hp,18);
  await sdk.scene.setMetadata({[stateKey]:off});
  await begin();
  const marker=samuraiMarker(items[0]);
  await assert.rejects(finishSamuraiTurn("f","altra",turnKey));
  await sdk.scene.setMetadata({[stateKey]:moved});
  await assert.rejects(finishSamuraiTurn("f",marker.id,turnKey));
  assert.equal(samuraiMarker(items[0]).id,marker.id);
  const close=()=>finishSamuraiTurn("f",marker.id,currentInitiativeTurnKey(moved));
  const results=await Promise.allSettled([close(),close()]);
  assert.equal(results.filter(r=>r.status==="fulfilled").length,1);
  assert.ok(pill("Privo di sensi"));
  assert.equal(meta("f").hp,0);
  assert.deepEqual((await sdk.scene.getMetadata())[stateKey],moved);
});

test("C6 · dopo stabilizzazione o tiri contro morte non si apre un nuovo turno extra",async()=>{
  for(const extra of [{deathSaves:{successes:1,failures:0}},{conditions:{version:2,instances:[{id:"s",condition:"Stabile",active:true}]}}]){
    await samuraiAtRisk({hp:0,...extra});
    await assert.rejects(start());
  }
});
