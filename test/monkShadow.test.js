import test from "node:test";
import assert from "node:assert/strict";
import { reset, cleanup, token, items, meta, sdk, history } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
const { speciesSpellActionId, speciesSpellCast, planSpeciesSpellCost } = await import("../src/speciesInnateSpellCore.js");
const { planSpellCastCost } = await import("../src/spellSlotSpendCore.js");
const { getClassFeatureDefinition } = await import("../src/classFeatureCatalog.js");
const { createPcAttackRuntime } = await import("../src/pcAttackExecution.js");
const { applySpeciesTeleport } = await import("../src/classFeatureRuntime.js");
const { speciesTeleportRuleId } = await import("../src/speciesTeleportCore.js");
const { reactionCandidates } = await import("../src/reactionCandidatesCore.js");
const { runEffectsMutation, requireAppliedEffectsMutation } = await import("../src/effectsMutations.js");
const { monkCastEnds } = await import("../src/monkHandCore.js");
test.after(cleanup);
const path="monaco-via-dell-ombra", arts=path+"-arti-dell-ombra", step=path+"-passo-dell-ombra",
  cloak=path+"-manto-di-ombre", opportunity=path+"-opportunista", ki="monaco-punti-ki";
const turn={order:["m","t","a"],current:0,round:2};
const card=level=>({characterBuild:[{classId:"monaco",level,subclassId:path},{classId:"mago",level:3}],
  quickActions:["melee","ranged"].map(range=>({kind:"attack",id:range,label:range,targetMode:"selection",range,
    components:[{id:"c1",type:"piercing",formula:"1d6+3"}]})),
  abilityModifiers:{dex:3,wis:3,int:1},spellbook:{spellIds:["darkness"]},classFeaturesConfigured:true,
  enabledClassFeatureIds:[arts,step,cloak,opportunity,"monaco-ki","monaco-ki-difesa-paziente"]});
async function scene(level) {
  await reset([token("m",{initiativeCard:card(level),attitude:"pc",hp:8,hpMax:30}),
    token("t",{hp:42,hpMax:42,attitude:"enemy"}),token("a",{hp:33,hpMax:33,attitude:"pc"})]);
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":turn});
}
const cast=(spellId,level=3,resources={})=>speciesSpellCast({actionId:speciesSpellActionId(arts),card:card(level),resources,spellId});
const cost=c=>planSpeciesSpellCost({cast:c,sourceId:"m",card:card(3)});
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("M6 · quattro Arti a 2 ki, Illusione Minore gratis e nessun altro incantesimo",()=>{
  assert.equal(cast("darkness",2),null);
  assert.equal(cast("fireball"),null);
  for (const id of ["darkness","darkvision","silence","pass-without-trace","minor-illusion"]) {
    const c=cast(id);
    assert.ok(c,id);
    assert.equal(c.dc,14);
    assert.equal(c.ability,"wis");
    const free=id==="minor-illusion";
    assert.equal(c.slotLevel,free?0:2);
    assert.equal(cost(c).operation?.adjustment.delta??0,free?0:-2);
    assert.equal(cost(cast(id,3,{[ki]:{current:1,maximum:3}})).exhausted,!free);
    assert.equal(cost(c).slotOperation,undefined);
  }
});

test("M6 · Oscurità del Monaco e del Mago addebitano solo la rispettiva fonte, con Annulla",async()=>{
  await scene(3);
  const slot=planSpellCastCost({sourceId:"m",source:"standard",characterBuild:card(3).characterBuild,spellLevel:2});
  assert.ok(slot.operation);
  assert.notEqual(slot.operation.pool.id,ki);
  const charge=cost(cast("darkness"));
  requireAppliedEffectsMutation(await runEffectsMutation([charge.operation],{kind:"class-feature",label:"Ombra",targetIds:["m"]}));
  assert.equal(meta("m").classFeatureState.resources[ki].current,1);
  assert.equal(meta("m").classFeatureState.resources[slot.operation.pool.id],undefined);
  await undo();
  assert.equal(meta("m").classFeatureState?.resources?.[ki],undefined);
  assert.deepEqual(meta("m").initiativeCard.spellbook.spellIds,["darkness"]);
});

test("M6 · Passo dell’Ombra muove il token, blocca una seconda azione bonus e si consuma al primo tiro in mischia",async t=>{
  await scene(6);
  const films=[];
  t.after(sdk.broadcast.onMessage("com.thebigpicture.initiative/embers-matched-visual",({data})=>{
    if (data.spellId===step && data.mode==="start") films.push(data.layers.map(l=>[l.effectId,l.center.x]));
  }));
  assert.equal(speciesTeleportRuleId(getClassFeatureDefinition(step)),"boss-action-area:teleport:60ft");
  items[0].position={x:0,y:0};
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  const move=x=>applySpeciesTeleport({sourceId:"m",featureId:step,position:{x,y:0}});
  await assert.rejects(move(1400),/18/);
  await move(700);
  for (let i=0; i<80 && items[0].position.x!==700; i++) await new Promise(resolve=>setTimeout(resolve,50));
  assert.equal(items[0].position.x,700);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(films,[[["f-monk-parte-A",0],["f-monk-arriva-A",700]]]);
  await assert.rejects(move(800),/bonus/);
  assert.equal(meta("m").pcAttackState.monkTurn.bonus,"shadow");
  const advantage=()=>meta("m").conditions?.instances.some(c=>c.effectId===step);
  assert.ok(advantage());
  const api=createPcAttackRuntime({api:sdk,refreshLabels:async()=>{},postDamage:async()=>[]});
  const miss=actionId=>api.executePcAttack({sourceId:"m",targetId:"t",actionId,outcome:"miss",attackInstanceId:actionId});
  await miss("ranged");
  assert.ok(advantage());
  await miss("melee");
  assert.ok(!advantage());
  await undo();
  assert.ok(advantage());
});

test("M6 · un lancio toglie il Manto e preserva le altre invisibilità e la protezione se non ostile",async()=>{
  await scene(11);
  const ward="monaco-via-della-mano-aperta-tranquillita";
  meta("m").conditions={instances:[cloak,"altra",ward].map(id=>({id,effectId:id,active:true}))};
  const removed=hostile=>monkCastEnds(items[0],hostile).flatMap(op=>op.removals.map(r=>r.instanceId));
  assert.deepEqual(removed(false),[cloak]);
  assert.deepEqual(removed(true),[cloak,ward]);
});

test("M6 · Opportunista reagisce solo al colpo altrui sul bersaglio vicino",async()=>{
  await scene(17);
  const candidate=(attackerId,distance,trigger="hit")=>reactionCandidates({attackerId,trigger,targetIds:["t"],attackRoll:true},
    {items,state:{...turn,current:2},distance:(a,b)=>a.id==="t"||b.id==="t"?distance:20}).candidates.find(c=>c.featureId===opportunity);
  assert.deepEqual(candidate("a",1.5)?.targetIds,["t"]);
  assert.equal(candidate("a",1.6),undefined);
  assert.equal(candidate("m",1),undefined);
  assert.equal(candidate("a",1,"miss"),undefined);
});
