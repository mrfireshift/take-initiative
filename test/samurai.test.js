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
