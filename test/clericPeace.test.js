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
