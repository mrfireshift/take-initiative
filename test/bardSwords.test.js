import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,apply,meta,items,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {SWORDS,SWORD_STYLE,FLOURISH} from "../src/bardSwords.js";
import {classChoiceStatus} from "../src/classChoiceCore.js";
import {fightingStyleDamage} from "../src/fightingStyle.js";
import {monkAttackChoices} from "../src/monkTurn.js";
import {resolveMovementProfile} from "../src/movementProfileCore.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {buildPcAttackMutation,pcAttackActivationOptions}=await import("../src/pcAttackCore.js");
const {runEffectsMutation,requireAppliedEffectsMutation}=await import("../src/effectsMutations.js");
test.after(cleanup);
const turn={order:["b","a"],current:0,round:2};
const sword={id:"blade",kind:"attack",targetMode:"selection",label:"Spada",range:"melee",components:[{id:"c1",type:"slashing",formula:"1d8+4"}]};
const profile=level=>({characterBuild:[{classId:"bardo",subclassId:SWORDS,level}],abilityModifiers:{cha:3,dex:4}});
const setup=async (level,classes=[])=>{
  const card=profile(level);
  card.characterBuild.push(...classes);
  await reset([token("b",{attitude:"pc",inInitiative:true,initiativeCard:card}),token("a",{inInitiative:true})]);
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
};
const options=()=>monkAttackChoices(items[0],turn,sword).map(c=>c.id);
const attack=(id,mode="attack")=>buildPcAttackMutation({action:sword,sourceItem:items[0],targetItem:items[1],turnState:turn,
  outcome:"miss",monkMode:mode,attackInstanceId:id});
const commit=async p=>requireAppliedEffectsMutation(await runEffectsMutation(p.operations,p.options));
const speed=()=>resolveMovementProfile(9,meta("b").conditions?.instances).speedMeters;

const def=FLOURISH+"-virtuosismo-difensivo",mobile=FLOURISH+"-virtuosismo-mobile",pool="bardo-ispirazione-bardica-usi";
const context=()=>({action:sword,monkMode:"attack",sourceItem:items[0],targetItem:items[1],turnState:turn,
  outcome:"hit",componentAmounts:{c1:2},expectedDefenses:{},attackInstanceId:"blade-hit"});
const strike=(id,masterDie=false,more={})=>buildPcAttackMutation({...context(),activations:[{id,masterDie,type:"slashing",amount:4}],...more});
const optionsFor=(more={})=>pcAttackActivationOptions({...context(),...more}).filter(a=>a.group==="virtuosismo");

test("BD6b · solo con un’arma, nel proprio turno e sull’azione Attacco",async()=>{
  await setup(6);
  assert.equal(optionsFor().filter(o=>o.available).length,3);
  for (const more of [{monkMode:""},{monkMode:"bonus"},{outcome:"miss"},{turnState:null},{turnState:{...turn,current:1}},
    {action:{...sword,spellAttack:true}},{action:{...sword,monkWeapon:"unarmed"}}]){
    assert.ok(optionsFor(more).every(o=>!o.available));
    assert.throws(()=>strike(mobile,false,more));
  }
  assert.throws(()=>strike(def,true),/Maestro/);
});

test("BD6b · limite condiviso tra Virtuosismi e Azione Impetuosa, ripristinato da Annulla",async()=>{
  await setup(6,[{classId:"guerriero",level:2}]);
  await commit(strike(mobile));
  assert.equal(meta("b").classFeatureState.resources[pool].current,2);
  assert.ok(optionsFor().every(o=>!o.available));
  assert.throws(()=>strike(def),/Già usato/);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.ok(optionsFor().every(o=>o.available));
  await commit(strike(def,false,{attackInstanceId:"guard"}));
  assert.ok(optionsFor().every(o=>!o.available));
  await activateClassFeature({sourceId:"b",featureId:"guerriero-azione-impetuosa"});
  assert.throws(()=>strike(mobile,false,{monkMode:"surge"}),/Già usato/);
  assert.ok(optionsFor({turnState:{...turn,round:3}}).find(o=>o.id===mobile).available);
});

test("BD6b · il Maestro sceglie 1d6 anche a riserva vuota o spende il dado normale",async()=>{
  for (const id of [mobile,def]) {
    await setup(14);
    const paid=strike(id);
    assert.equal(paid.causality.activations[0].dice,"1d10");
    await commit(paid);
    assert.equal(meta("b").classFeatureState.resources[pool].current,2);
    await setup(14);
    meta("b").classFeatureState={version:1,resources:{[pool]:{current:0,maximum:3,unlimited:false}},instances:[]};
    assert.equal(optionsFor().find(o=>o.id===id).available,false);
    const free=optionsFor({masterDice:[id]}).find(o=>o.id===id);
    assert.deepEqual([free.available,free.dice,free.canPay],[true,"1d6",false]);
    const plan=strike(id,true);
    assert.equal(plan.causality.activations[0].dice,"1d6");
    await commit(plan);
    assert.equal(meta("b").classFeatureState.resources[pool].current,0);
    assert.throws(()=>strike(mobile,true),/Già usato/);
  }
});

test("BD6c · Difensivo usa il risultato fisico nella CA fino all’inizio del turno seguente",async()=>{
  const {targetEffectiveArmorClass,targetArmorClassEffects}=await import("../src/pcAttackTargetFactsCore.js");
  const ac=()=>targetEffectiveArmorClass(16,targetArmorClassEffects(meta("b"))).armorClass;
  await setup(14);
  assert.throws(()=>strike(def,true,{activations:[{id:def,masterDie:true,type:"slashing",amount:7}]}),/1d6/);
  await commit(strike(def,true));
  assert.equal(ac(),20);
  for(const [phase,actorId,turnKey,expected] of [["end","b","2:0:b",20],["start","a","2:1:a",20],["start","b","3:0:b",16]]){
    requireAppliedEffectsMutation(await apply([{type:"effects:tick-boundaries",targetIds:["b"],boundaries:[{phase,actorId,turnKey}]}]));
    assert.equal(ac(),expected);
  }
  await setup(6);
  await commit(strike(def,false,{outcome:"critical",activations:[{id:def,type:"slashing",amount:10}]}));
  assert.equal(ac(),26);
});

test("BD6c · Mobile offre la reazione solo se rimane disponibile",async()=>{
  await setup(6);
  const {planReactionSpend}=await import("../src/reactionTrackerCore.js");
  requireAppliedEffectsMutation(await apply(planReactionSpend({casterId:"b",initiativeState:turn}).operations));
  assert.equal(optionsFor().find(o=>o.id===mobile).canFollow,false);
  assert.throws(()=>strike(mobile,false,{activations:[{id:mobile,type:"slashing",amount:4,follow:true}]}),/Reazione/);
  await commit(strike(mobile));
});

test("BD6a · uno stile dal terzo, niente cumulo con un secondo stile uguale",()=>{
  const duel=SWORD_STYLE+"-duellare",off=SWORD_STYLE+"-combattere-con-due-armi";
  const card={...profile(3),classFeaturesConfigured:true,enabledClassFeatureIds:[SWORD_STYLE]};
  const status=()=>classChoiceStatus(card).get(SWORD_STYLE);
  assert.match(status().warnings.join(),/Manca/);
  card.enabledClassFeatureIds.push(duel);
  assert.deepEqual(status().warnings,[]);
  assert.equal(fightingStyleDamage(card,{...sword,fightingStyle:"duel"}).bonus,2);
  card.enabledClassFeatureIds.push(off);
  assert.match(status().warnings.join(),/eccesso/);
  assert.equal(fightingStyleDamage(card,{...sword,fightingStyle:"off-dex"}).bonus,4);
  card.characterBuild.push({classId:"guerriero",level:1});
  card.enabledClassFeatureIds.push("guerriero-stile-di-combattimento-duellare");
  assert.match(status().warnings.join(),/già scelto/);
  assert.equal(fightingStyleDamage(card,{...sword,fightingStyle:"duel"}).bonus,2);
});

test("BD6a · Attacco anche mancato, velocità una volta sola e fine turno",async()=>{
  for (const level of [3,5,6,14]){
    await setup(level);
    assert.ok(options().includes("attack"));
    await commit(attack("first"));
    assert.equal(speed(),12);
    assert.equal(options().includes("attack"),level>=6);
    await assert.rejects(activateClassFeature({sourceId:"b",featureId:FLOURISH}),/già applicata/);
    if (level>=6) await commit(attack("second"));
    assert.equal(speed(),12);
    assert.equal(options().includes("attack"),false);
    requireAppliedEffectsMutation(await apply([{type:"effects:tick-boundaries",targetIds:["b"],
      boundaries:[{phase:"end",actorId:"b",turnKey:"2:0:b"}]}]));
    assert.equal(speed(),9);
  }
});

test("BD6a · Azione Impetuosa riapre gli attacchi senza raddoppiare la velocità",async()=>{
  await setup(6,[{classId:"guerriero",level:2}]);
  await commit(attack("first"));
  await commit(attack("second"));
  await activateClassFeature({sourceId:"b",featureId:"guerriero-azione-impetuosa"});
  assert.ok(options().includes("surge"));
  await commit(attack("third","surge"));
  await commit(attack("fourth","surge"));
  assert.equal(speed(),12);
  assert.equal(options().includes("surge"),false);
});

test("BD6a · nessun bonus per un attacco isolato. Annulla restituisce l’azione e la velocità",async()=>{
  await setup(3);
  await commit(attack("loose",""));
  assert.equal(speed(),9);
  await commit(attack("first"));
  assert.equal(speed(),12);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(speed(),9);
  assert.ok(options().includes("attack"));
});
