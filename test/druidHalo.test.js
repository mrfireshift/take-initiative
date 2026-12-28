import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,sdk,items,history} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
import {SYMBIOSIS} from "../src/druidOptions.js";
const {activateClassFeature}=await import("../src/classFeatureRuntime.js");
const {reactionPromptCandidates}=await import("../src/reactionPromptView.js");
const {movementReactionEvents}=await import("../src/opportunityAttackCore.js");
test.after(cleanup);
const state={order:["d","b"],round:1,current:1};
const options={enabled:true,triggers:{move:true}};
const event={trigger:"move-enter",moverId:"b",reactorIds:["d"]};
const distance=(a,b)=>Math.abs(a.position.x-b.position.x)*1.5/100;
async function setup(level=10,active=false) {
  await reset([token("d",{attitude:"pc",inInitiative:true,hp:22,hpMax:31,initiativeCard:{abilityModifiers:{wis:3},
    characterBuild:[{classId:"druido",level,subclassId:"druido-circolo-delle-spore"}]}}),
    token("b",{attitude:"enemy",inInitiative:true,hp:30,hpMax:30,tempHp:2,initiativeCard:{damageDefenses:{resistances:["necrotic"]}}})]);
  items[0].position={x:0,y:0};items[1].position={x:100,y:0};
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  if(active) {
    await sdk.scene.setMetadata({[ID+"/state"]:{...state,current:0}});
    await activateClassFeature({sourceId:"d",featureId:SYMBIOSIS});
  }
  await sdk.scene.setMetadata({[ID+"/state"]:state});
}
const current=()=>reactionPromptCandidates({event,items,state,options,distance},"after").find(c=>c.reactionId==="halo-of-spores");
test("DR7g · dado per livello, due dadi solo con Entità Simbiotica",async()=>{
  for (const [level,sides] of [[2,4],[5,4],[6,6],[9,6],[10,8],[13,8],[14,10],[20,10]]) {
    await setup(level);
    assert.equal(current()?.halo?.dice,"1d"+sides);
  }
  await setup(10,true);
  assert.equal(current()?.halo?.dice,"2d8");
  assert.match(current().short,/CD 15/);
  meta("d").conditions.instances.push({id:"cube",condition:"Diffusione di Spore",effectId:"druido-circolo-delle-spore-diffusione-di-spore",active:true});
  assert.equal(current(),undefined);
});
test("DR7g · un nuovo spazio entro tre metri, vista e movimento degli alleati",async()=>{
  await setup();
  const events=movementReactionEvents({mover:items[1],path:[{x:200,y:0},{x:100,y:0}],others:[items[0]],distance});
  assert.ok(events.some(e=>e.trigger==="move-enter"));
  meta("b").attitude="ally";
  assert.ok(current());
  meta("d").conditions={instances:[{id:"s",condition:"Accecato",active:true}]};
  assert.equal(current(),undefined);
});
const use=async roll=>{
  const {resolveHalo}=await import("../src/druidHaloRuntime.js");
  return resolveHalo({sourceId:"d",targetId:"b",turn:"1:1",roll,options});
};
test("MG4b18 · Alone di Spore, reazione e riserva ma nessuna perdita di PF temporanei",async()=>{
  await setup(10,true);
  const ward="mago-interdizione-arcana-pf";
  const equip=(target,current)=>{
    target.initiativeCard={...target.initiativeCard,characterBuild:[{classId:"mago",level:9,subclassId:"mago-scuola-di-abiurazione"}],abilityModifiers:{int:4}};
    target.classFeatureState={resources:{[ward]:{current,maximum:22}}};
  };
  equip(meta("b"),15);
  await use(13);
  assert.equal(meta("b").tempHp,2);
  assert.equal(meta("b").classFeatureState.resources[ward].current,2);
  assert.equal(current(),undefined);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("b").classFeatureState.resources[ward].current,15);
  assert.ok(current());
});

test("DR7g · tiro superato, danni con resistenza, PF temporanei e Annulla",async()=>{
  await setup(10,true);
  await use("passed");
  assert.equal(meta("b").hp,30);
  assert.equal(current(),undefined);
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.ok(current());
  await use(13);
  assert.equal(meta("b").hp,26);
  assert.ok(!meta("b").tempHp);
  await assert.rejects(use(8));
  await history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
  assert.equal(meta("b").hp,30);
  assert.equal(meta("b").tempHp,2);
  assert.ok(current());
});
test("DR7g · risultato impossibile, fuori portata e turno scaduto non pagano la reazione",async()=>{
  await setup();
  await assert.rejects(use(9),/danni/);
  items[1].position.x=500;
  await assert.rejects(use(4),/disponibile/);
  items[1].position.x=100;
  await sdk.scene.setMetadata({[ID+"/state"]:{...state,round:2}});
  await assert.rejects(use(4),/disponibile/);
  assert.equal(meta("b").hp,30);
  assert.ok(current());
});
test("DR7g2 · solo il turno reale appena iniziato e le altre creature entro tre metri",async()=>{
  await setup();
  const {haloStartEvent}=await import("../src/reactionMoveWatcher.js");
  const start={phase:"start",turnKey:"1:1:b",actorId:"b"};
  const find=(s=state,b=start)=>haloStartEvent(b,items,s,distance);
  assert.deepEqual(find(),{...event,startTurn:true});
  assert.equal(find({...state,round:2}),null);
  assert.equal(find(state,{...start,phase:"end"}),null);
  assert.equal(find({...state,order:["d","b::p2"]},{...start,turnKey:"1:1:b::p2"}),null);
  assert.equal(find({...state,current:0},{...start,actorId:"d",turnKey:"1:0:d"}),null);
  items[1].position.x=200;
  assert.ok(find());
  items[1].position.x=300;
  assert.equal(find(),null);
  assert.equal(haloStartEvent(start,items,state,()=>null),null);
});
test("DR7g2 · l’avviso segue l’opzione Movimento e la reazione disponibile",async()=>{
  await setup();
  const {haloStartEvent}=await import("../src/reactionMoveWatcher.js");
  const atStart=haloStartEvent({phase:"start",turnKey:"1:1:b",actorId:"b"},items,state,distance);
  const list=opts=>reactionPromptCandidates({event:atStart,items,state,options:opts,distance},"after");
  assert.equal(list({enabled:true,triggers:{move:false}}).length,0);
  assert.equal(list(options).length,1);
  assert.match(JSON.stringify(list(options)[0]),/inizia il turno/);
  await use("passed");
  assert.equal(list(options).length,0);
});
