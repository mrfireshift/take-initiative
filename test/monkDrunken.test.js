import test from "node:test";
import assert from "node:assert/strict";
import { reset, cleanup, token, items, meta, sdk, history } from "../test-support/sharedHpHarness.js";
import { currentSceneEpoch } from "../src/sceneEpoch.js";
import { DRUNKEN, SWAY, LUCK, FRENZY, DRUNKEN_TRAINING } from "../src/monkOptions.js";
import { redirectChoices } from "../src/reactionCandidatesCore.js";
import { resolveMovementProfile } from "../src/movementProfileCore.js";
import { reactionPromptCandidates } from "../src/reactionPromptView.js";
const { buildPcAttackMutation } = await import("../src/pcAttackCore.js");
const { activateClassFeature } = await import("../src/classFeatureRuntime.js");
const { runEffectsMutation, requireAppliedEffectsMutation } = await import("../src/effectsMutations.js");
test.after(cleanup);
const ki="monaco-punti-ki", flurry="monaco-ki-raffica-di-colpi";
const fist={id:"x",kind:"attack",label:"Pugno",targetMode:"selection",range:"melee",monkWeapon:"unarmed",
  components:[{id:"c1",type:"bludgeoning",formula:"1+1"}]};
const turn={order:["m","t","s","a","b","c"],current:0,round:2};
let serial=0;
async function scene(level=17) {
  const card={characterBuild:[{classId:"monaco",subclassId:"monaco-via-del-maestro-ubriaco",level}],
    classFeaturesConfigured:true,enabledClassFeatureIds:["monaco-ki","monaco-arti-marziali",flurry,DRUNKEN_TRAINING,DRUNKEN,SWAY,LUCK,FRENZY],
    quickActions:[fist]};
  await reset([token("m",{initiativeCard:card,attitude:"pc",hp:18,hpMax:18,inInitiative:true}),
    ...turn.order.slice(1).map(id=>token(id,{hp:20,hpMax:20,inInitiative:true,attitude:"enemy"}))]);
  await sdk.scene.setMetadata({"com.thebigpicture.initiative/state":turn});
}
const balance=()=>meta("m").classFeatureState.resources[ki].current;
const attack=(mode,n=1,extra={})=>buildPcAttackMutation({sourceItem:items[0],targetItem:items[n],action:fist,
  turnState:turn,attackInstanceId:"monk-"+(++serial),outcome:"miss",monkMode:mode,...extra});
const apply=async plan=>requireAppliedEffectsMutation(await runEffectsMutation(plan.operations,plan.options));
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});

test("M9b · tecnica con la prima spesa, cinque bersagli diversi, nessun cumulo",async()=>{
  await scene();
  await apply(attack("attack"));
  for (let n=1;n<=5;n++) {
    await apply(attack("flurry",n));
    assert.equal(balance(),16);
    const pills=meta("m").conditions.instances.filter(c=>c.effectId===DRUNKEN);
    assert.equal(pills.length,1);
    assert.equal(pills[0].expiry.mode,"turn-end");
    assert.equal(resolveMovementProfile(12,pills).speedMeters,15);
    if(n===2) assert.throws(()=>attack("flurry",1),/divers/);
  }
  assert.throws(()=>attack("flurry",1),/conclusa/);
  await undo();
  assert.equal(meta("m").pcAttackState.monkTurn.flurryHits,4);
});
test("M9b · due colpi ordinari sullo stesso avversario chiudono la Raffica, anche dalla scheda",async()=>{
  await scene();
  await apply(attack("attack"));
  await activateClassFeature({sourceId:"m",featureId:flurry});
  assert.equal(meta("m").conditions.instances.filter(c=>c.effectId===DRUNKEN).length,1);
  await apply(attack("flurry"));
  await apply(attack("flurry"));
  assert.equal(balance(),16);
  assert.throws(()=>attack("flurry",2),/conclusa/);
  await scene(16);
  for(const [mode,n] of [["attack",1],["flurry",1],["flurry",2]]) await apply(attack(mode,n));
  assert.throws(()=>attack("flurry",3),/conclusa/);
});
test("M9b · deviazione su bersaglio vicino al Monaco e diverso dall’attaccante",async()=>{
  await scene();
  const distance=(a,b)=>a.id==="m" && b.id==="s" ? 1.5 : 6;
  const event={trigger:"miss",range:"melee",attackerId:"t",targetIds:["m"],attackRoll:true};
  const choices=redirectChoices(items,"m","t",distance);
  assert.deepEqual(choices.map(i=>i.id),["s"]);
  assert.deepEqual(redirectChoices(items,"m","t",()=>null),[]);
  const list=reactionPromptCandidates({event,items,state:turn,distance},"before");
  assert.ok(list.some(c=>c.reactionId==="redirect-attack"));
  assert.ok(!reactionPromptCandidates({event:{...event,range:"ranged"},items,state:turn,distance},"before")
    .some(c=>c.reactionId==="redirect-attack"));
});
test("M9b · controlla di nuovo posizione, ki e reazione quando il GM conferma",async()=>{
  await scene();
  const {useRedirect} = await import("../src/reactionFeatureRuntime.js");
  const api={...sdk,scene:{...sdk.scene,grid:{getDpi:async()=>150,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})}}};
  const candidate={attackerId:"t",reactorId:"m",featureId:SWAY,redirectId:"s"};
  items[2].position.x=900;
  assert.equal((await useRedirect(candidate,api)).ok,false);
  items[2].position.x=150;
  const result=await useRedirect(candidate,api);
  assert.ok(result.ok,result.message);
  assert.equal(balance(),16);
  assert.equal((await useRedirect(candidate,api)).ok,false);
  assert.equal(balance(),16);
});

test("M9b · 2 ki per togliere lo svantaggio sul singolo tiro per colpire",async()=>{
  await scene(11);
  await apply(attack("attack",1,{drunkLuck:true}));
  assert.equal(balance(),9);
  await apply(attack("attack"));
  assert.equal(balance(),9);
  await scene(10);
  assert.throws(()=>attack("attack",1,{drunkLuck:true}),/Fortuna/);
});
