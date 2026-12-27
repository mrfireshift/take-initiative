import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,items,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {PEACE_BOND} from "../src/clericOptions.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const card={characterBuild:[{classId:"chierico",level:17,subclassId:"chierico-dominio-della-pace"}],abilityModifiers:{wis:3}};
const turn=(round=1)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["c","a","b"],round,current:0}});
async function setup(){
  await reset([token("c",{attitude:"pc",inInitiative:true,initiativeCard:card}),
    token("a"),token("b")]);
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  await turn();
}
const {sharedBond,bondHint}=await import("../src/clericPeace.js");
const {pcAttackTargetNotes}=await import("../src/pcAttackTurnActionCore.js");
const cast=(...targetIds)=>activateClassFeature({sourceId:"c",featureId:PEACE_BOND,targetIds});
const active=(id,f)=>meta(id).conditions?.instances?.find(c=>c.effectId===f && c.active!==false);
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

const {PROTECTIVE_BOND}=await import("../src/clericOptions.js");
const {reactionPromptCandidates}=await import("../src/reactionPromptView.js");
const {createPcAttackRuntime}=await import("../src/pcAttackExecution.js");
const protect={reactionId:"protective-bond",reactorId:"a",reactorName:"A",targetId:"c",featureId:PROTECTIVE_BOND};
async function prepare(level){
  await setup();
  meta("c").initiativeCard={...card,characterBuild:[{...card.characterBuild[0],level}]};
  for (const i of items) {
    Object.assign(meta(i.id),{inInitiative:true,attitude:i.id==="b"?"enemy":"pc"});
    i.position={x:i.id==="a"?100:0,y:0};
  }
  meta("b").initiativeCard={quickActions:[{id:"arrow",kind:"attack",targetMode:"selection",label:"Freccia",range:"ranged",
    attackBonus:7,components:[{type:"piercing",formula:"1d8+4"}]}]};
  await cast("c","a");
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["c","a","b"],round:1,current:2}});
}

test("CH9f · la reazione spetta anche a chi è legato senza essere Chierico, entro 9 o 18 m",async()=>{
  for(const [level,limit] of [[5,0],[6,9],[17,18]]) {
    await prepare(level);
    const offer=meters=>reactionPromptCandidates({event:{trigger:"damage",attackerId:"b",targetIds:["c"]},
      items,state:{order:["c","a","b"],round:1,current:2},distance:()=>meters},"before")
      .find(c=>c.reactionId===protect.reactionId && c.reactorId==="a");
    if (limit) assert.equal(offer(limit)?.protectedId,"c");
    assert.ok(!offer(limit+1));
    active("a",PEACE_BOND).parentEffectId="altro";
    assert.ok(!offer(1));
  }
});
test("CH9f · difese del protettore, resistenza senza raddoppio, reazione e Annulla",async()=>{
  for(const [level,resists,amount] of [[6,false,9],[6,true,4],[17,false,4],[17,true,4]]) {
    await prepare(level);
    meta("c").initiativeCard.damageDefenses={resistances:["piercing"]};
    meta("a").initiativeCard={damageDefenses:{resistances:resists?["piercing"]:[]}};
    meta("a").tempHp=1;
    const damaged=[];
    const runtime=createPcAttackRuntime({postDamage:async({item})=>{damaged.push(item.id);return [];},refreshLabels:async()=>{},emitFeature:async()=>{}});
    const {sceneIdentity}=await runtime.getPcAttackPresentation("b","arrow");
    const strike=id=>runtime.executePcAttack({sourceId:"b",targetId:"c",actionId:"arrow",sceneIdentity,
      attackInstanceId:id,outcome:"hit",componentAmounts:{c1:9},damageReactions:[protect]});
    const other=items.find(i=>i.id==="a");
    other.position.x=2500;
    await assert.rejects(strike("far"),/legame/i);
    other.position.x=100;
    const done=await strike("one");
    assert.ok(done.transferText.includes("A · "+amount+" danni"));
    assert.deepEqual([meta("c").hp,meta("a").hp,meta("a").tempHp || 0],[300,301-amount,0]);
    assert.deepEqual(damaged,["a"]);
    await assert.rejects(strike("again"),/reazione/);
    await undo();
    assert.deepEqual([meta("a").hp,meta("a").tempHp],[300,1]);
    assert.ok(!meta("a").conditions.instances.some(c=>c.condition==="Reazione usata"));
  }
});

test("MG4b12 · la riserva è di chi protegge e precede la resistenza di Legame Espansivo",async()=>{
  const pool="mago-interdizione-arcana-pf";
  for(const [level,current,loss,after] of [[6,5,4,0],[17,5,2,0],[17,12,0,3]]) {
    await prepare(level);
    meta("a").initiativeCard={characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-abiurazione",level:9}],abilityModifiers:{int:4}};
    meta("a").classFeatureState={resources:{[pool]:{current,maximum:22}}};
    const damaged=[];
    const runtime=createPcAttackRuntime({postDamage:async({item})=>{damaged.push(item.id);return [];},refreshLabels:async()=>{},emitFeature:async()=>{}});
    const {sceneIdentity}=await runtime.getPcAttackPresentation("b","arrow");
    await runtime.executePcAttack({sourceId:"b",targetId:"c",actionId:"arrow",sceneIdentity,
      attackInstanceId:"ward-"+level+"-"+current,outcome:"hit",componentAmounts:{c1:9},damageReactions:[protect]});
    const state=()=>[meta("c").hp,meta("a").hp,meta("a").classFeatureState.resources[pool].current,
      meta("a").conditions.instances.some(c=>c.condition==="Reazione usata")];
    assert.deepEqual(state(),[300,300-loss,after,true]);
    assert.deepEqual(damaged,loss?["a"]:[]);
    await undo();
    assert.deepEqual(state(),[300,300,current,false]);
  }
});

test("CH9d · vicinanza fra membri, uso comune, riattivazione e Annulla",async()=>{
  await setup();
  const {instance}=await cast("a","b");
  assert.equal(instance.expiresRound,100);
  assert.equal(meta("c").pcAttackState.monkTurn.actionFeature,PEACE_BOND);
  const [c,a,b]=["c","a","b"].map(id=>items.find(i=>i.id===id));
  assert.ok(sharedBond(a,b,()=>18));
  assert.equal(sharedBond(a,b,()=>18.1),null);
  assert.equal(sharedBond(a,c,()=>1),null);
  assert.equal(sharedBond(a,a,()=>0),null);
  assert.equal(sharedBond(a,b,()=>null),null);
  const args={attack:{kind:"attack",range:"melee"},targetItem:c,sourceItem:a,items,distance:()=>18};
  assert.ok(pcAttackTargetNotes(args).some(n=>n.includes("1d4")));
  assert.ok(!pcAttackTargetNotes({...args,distance:()=>19}).some(n=>n.includes("1d4")));
  await assert.rejects(cast("a","c"),/azione/i);
  await turn(2);
  await cast("a","c");
  assert.ok(!active("b",PEACE_BOND) && active("c",PEACE_BOND));
  await undo();
  assert.ok(active("b",PEACE_BOND) && !active("c",PEACE_BOND));
  assert.equal(meta("c").classFeatureState.resources[PEACE_BOND+"-usi"].current,5);
});
test("CH9d · massimo da livello totale, portata da dominio e solo nello stesso legame",async()=>{
  await setup();
  meta("c").initiativeCard={...card,characterBuild:[{...card.characterBuild[0],level:1}]};
  await assert.rejects(cast("c","a","b"));
  await assert.rejects(cast("a","assente"));
  meta("c").initiativeCard.characterBuild.push({classId:"guerriero",level:16});
  await cast("c","a","b");
  const a=items.find(i=>i.id==="a");
  assert.match(bondHint(a,items,()=>9),/1d4/);
  assert.equal(bondHint(a,items,()=>9.1),"");
  const b=items.find(i=>i.id==="b");
  active("b",PEACE_BOND).parentEffectId="nuovo";
  assert.equal(sharedBond(a,b,()=>1),null);
});
