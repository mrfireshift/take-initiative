import test from "node:test";
import assert from "node:assert/strict";
import { reset, cleanup, token, items, meta, sdk, history } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { getClassFeatureDefinition, getEnabledClassFeatures } from "../src/classFeatureCatalog.js";
import { SECOND_WIND, SURGE, INDOMITABLE, increaseMilestones } from "../src/classProgression.js";
import { monkAttackChoices, monkAttackLimit } from "../src/monkTurn.js";
import { pcAttackFeatureForm, pcAttackFeatureRequest } from "../src/pcAttackFeatureFormCore.js";
const { buildPcAttackMutation } = await import("../src/pcAttackCore.js");
const { activateClassFeature } = await import("../src/classFeatureRuntime.js");
const { runEffectsMutation, requireAppliedEffectsMutation } = await import("../src/effectsMutations.js");
test.after(cleanup);
const turn={order:["f","t"],current:0,round:2};
let serial=0;
const sword={id:"x",kind:"attack",label:"Spada",targetMode:"selection",range:"melee",components:[{id:"c1",type:"slashing",formula:"1d8+4"}]};
const card=(level,extra=[])=>({characterBuild:[{classId:"guerriero",level},...extra],quickActions:[sword]});
async function scene(level=17,extra=[]) {
  await reset([token("f",{initiativeCard:card(level,extra),attitude:"pc",hp:8,hpMax:48,tempHp:3,inInitiative:true}),
    token("t",{hp:80,hpMax:80,inInitiative:true,attitude:"enemy"})]);
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":turn});
}
const balance=id=>meta("f").classFeatureState?.resources[id+"-usi"]?.current;
const attack=(monkMode="attack",extra={})=>buildPcAttackMutation({sourceItem:items[0],targetItem:items[1],turnState:turn,
  attackInstanceId:"fighter-"+(++serial),action:sword,monkMode,outcome:"miss",...extra});
const apply=async plan=>requireAppliedEffectsMutation(await runEffectsMutation(plan.operations,plan.options));
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const use=(featureId,value)=>activateClassFeature({sourceId:"f",featureId,value});

test("G1 · aumenti di classe, Attacco Extra senza cumulo, anche oltre il PHB",()=>{
  for (const [level,count] of [[1,1],[4,1],[5,2],[10,2],[11,3],[19,3],[20,4]]) assert.equal(monkAttackLimit(card(level)),count);
  for(const [classId,subclassId,level] of [["barbaro","",5],["monaco","",5],["paladino","",5],["ranger","",5],
    ["bardo","bardo-collegio-del-valore",6],["bardo","bardo-collegio-delle-spade",6],["mago","mago-canto-della-lama",6]]) {
    const other={classId,subclassId,level};
    assert.equal(monkAttackLimit(card(1,[{...other,level:level-1}])),1);
    assert.equal(monkAttackLimit(card(1,[other])),2);
    assert.equal(monkAttackLimit(card(5,[other])),2);
  }
  const levels=build=>increaseMilestones(build,getEnabledClassFeatures(build)).map(row=>row.levels);
  assert.deepEqual(levels(card(20)),[[4,6,8,12,14,16,19]]);
  assert.deepEqual(levels(card(6,[{classId:"ladro",level:10}])),[[4,6],[4,8,10]]);
  assert.deepEqual(levels(card(3,[{classId:"mago",level:3}])),[]);
});

test("G1 · Recuperare Energie dalla console, d10 + Guerriero, PF temporanei e Annulla",async()=>{
  await scene(3,[{classId:"mago",level:6}]);
  const feature=getClassFeatureDefinition(SECOND_WIND);
  const form=pcAttackFeatureForm(feature,{},{characterBuild:card(3).characterBuild});
  assert.equal(form.fields[0].max,10);
  assert.ok(pcAttackFeatureRequest(feature,form,{value:11},{sourceId:"f"}).error);
  const req=pcAttackFeatureRequest(feature,form,{value:"6"},{sourceId:"f"});
  await activateClassFeature(req.params);
  assert.deepEqual([meta("f").hp,meta("f").tempHp,balance(SECOND_WIND)],[17,3,0]);
  assert.equal(meta("f").pcAttackState.monkTurn.bonus,"windHeal");
  await assert.rejects(use(SECOND_WIND,3));
  await undo();
  assert.equal(meta("f").hp,8);
  assert.notEqual(balance(SECOND_WIND),0);
  await assert.rejects(use(SECOND_WIND,0),/d10/);
});

test("G1 · azione aggiuntiva distinta, una per turno al 17°, Annulla e cambio turno",async()=>{
  await scene();
  assert.throws(()=>attack("surge"),/Impetuosa/);
  assert.throws(()=>attack("attack",{useReaction:true}));
  for(let n=0;n<3;n++) await apply(attack());
  assert.throws(()=>attack(),/conclusa/);
  await use(SURGE);
  assert.equal(balance(SURGE),1);
  await assert.rejects(use(SURGE),/turno/);
  assert.deepEqual(monkAttackChoices(items[0],turn,sword).map(x=>x.id),["surge"]);
  for(let n=0;n<3;n++) await apply(attack("surge"));
  assert.throws(()=>attack("surge"),/conclusa/);
  await undo();
  assert.equal(meta("f").pcAttackState.monkTurn.surgeAttacks,2);
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":{...turn,round:3}});
  await use(SURGE);
  assert.equal(balance(SURGE),0);
  await undo();
  assert.equal(balance(SURGE),1);
  assert.equal(meta("f").pcAttackState.monkTurn.surgeAttacks,2);
});
test("G1 · Indomito e Azione Impetuosa contano gli usi ai livelli di classe",async()=>{
  for (const [level,uses,surges] of [[9,1,1],[12,1,1],[13,2,1],[16,2,1],[17,3,2]]) {
    await scene(level);
    await use(INDOMITABLE);
    assert.equal(balance(INDOMITABLE),uses-1);
    await use(SURGE);
    assert.equal(balance(SURGE),surges-1);
  }
});
