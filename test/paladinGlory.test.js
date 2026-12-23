import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,apply,meta,items,sdk,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {ATHLETE,INSPIRING,ALACRITY} from "../src/paladinGlory.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {requireAppliedEffectsMutation}=await import("../src/effectsMutations.js");
const {resolveItemMovementProfile}=await import("../src/movementProfileItemCore.js");
test.after(cleanup);
const oath="paladino-giuramento-di-gloria";
const card=level=>({characterBuild:[{classId:"paladino",level,subclassId:oath}],abilityModifiers:{str:4,cha:3}});
const turn={order:["p","a","b"],current:0,round:1};
const channel="paladino-incanalare-divinita-usi";
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
async function setup(level=7) {
  await reset([token("p",{attitude:"pc",inInitiative:true,initiativeCard:card(level)}),
    token("a",{attitude:"ally",inInitiative:true}),token("b",{attitude:"enemy",inInitiative:true})]);
  items[1].position.x=100;
  await sdk.scene.setMetadata({[ID+"/state"]:turn});
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
}
const activate=featureId=>activateClassFeature({sourceId:"p",featureId});

test("P9a · Atleta Impareggiabile costa il bonus e un uso comune per dieci minuti",async()=>{
  await setup(3);
  await activate(INSPIRING);
  assert.equal(meta("p").pcAttackState.monkTurn.bonus,"inspiring");
  assert.equal(meta("p").classFeatureState.resources[channel].current,0);
  await undo();
  await activate(ATHLETE);
  const p=meta("p");
  assert.equal(p.classFeatureState.resources[channel].current,0);
  assert.equal(p.pcAttackState.monkTurn.bonus,"athlete");
  assert.equal(p.classFeatureState.instances.find(i=>i.featureId===ATHLETE).expiresRound,100);
  await undo();
  assert.ok(!meta("p").pcAttackState);
  assert.ok(!meta("p").classFeatureState?.resources?.[channel]);
});

const tick=async(phase,actorId="a",n=1)=>{
  const ids=["p","a","b"];
  const event={phase,actorId,turnKey:n+":1:"+actorId};
  return requireAppliedEffectsMutation(await apply([{type:"effects:tick-boundaries",targetIds:ids,boundaries:[event]}],
    {kind:"effects:tick-boundaries",targetIds:ids,commandId:"speed-"+phase+actorId+n}));
};
const speed=index=>resolveItemMovementProfile(items[index],9).speedMeters;

test("P9a · Alacrità personale, partenza nell’aura, uscita, fine turno, Annulla e ingresso tardivo",async()=>{
  await setup();
  assert.equal(speed(0),12);
  await activate(ALACRITY);
  assert.equal(speed(0),12);
  assert.equal(speed(1),9);
  await tick("start");
  assert.equal(speed(1),12);
  items[1].position.x=900;
  assert.equal(speed(1),12);
  await tick("end");
  assert.equal(speed(1),9);
  await undo();
  assert.equal(speed(1),12);
  await tick("end","a",2);
  await tick("start","a",3);
  items[1].position.x=100;
  assert.equal(speed(1),9);
  await tick("start","b",4);
  assert.equal(speed(2),9);
});

test("P9a · Alacrità dal 18° arriva a 3 m, non a 4,5 m. Una fonte incapacitata non aiuta gli alleati",async()=>{
  for (const [level,cells,stunned,expected] of [[17,2,false,9],[18,2,false,12],[18,3,false,9],[20,1,true,9]]) {
    await setup(level);
    items[1].position.x=cells*100;
    await activate(ALACRITY);
    if (stunned) meta("p").conditions=[{condition:"Stordito",active:true}];
    await tick("start");
    assert.equal(speed(1),expected,JSON.stringify([level,cells,stunned]));
  }
});
