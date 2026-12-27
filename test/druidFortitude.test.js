import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,sdk,history,items,apply} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {ID} from "../src/constants.js";
const {activateClassFeature,deactivateClassFeature}=await import("../src/classFeatureRuntime.js");
test.after(cleanup);
const turn=(round=1,current=0)=>sdk.scene.setMetadata({[ID+"/state"]:{order:["d","a"],round,current}});
const id="druido-circolo-delle-spore-infestazione-fungina";
const pool=id+"-usi";
const dead={id:"dead",condition:"Morto",active:true,type:"manual"};
async function setup(data={}) {
  const characterBuild=[{classId:"druido",level:6,subclassId:"druido-circolo-delle-spore"}];
  const corpse={attitude:"enemy",inInitiative:true,hp:0,hpMax:18,creatureType:"beast",
    initiativeCard:{monster:{tokenSize:"small"}},conditions:{instances:[dead]},...data};
  await reset([token("d",{attitude:"pc",inInitiative:true,initiativeCard:{characterBuild,abilityModifiers:{wis:3}},hp:17,hpMax:31}),
    token("a",structuredClone(corpse)),token("b",structuredClone(corpse))]);
  items[0].position={x:0,y:0};items[1].position={x:200,y:0};items[2].position={x:100,y:0};
  sdk.scene.items.getItemBounds=async()=>null;
  sdk.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
  await turn(1,1);
}
const use=(targetId="a",params={})=>activateClassFeature({sourceId:"d",featureId:id,targetIds:[targetId],...params});
const pill=()=>meta("a").conditions?.instances?.find(i=>i.effectId===id && i.active!==false);
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const isDead=()=>meta("a").conditions.instances.some(c=>c.condition==="Morto" && c.active!==false);
import {bossActionTargets} from "../src/bossActionsViewCore.js";
import {askFortitude} from "../src/druidFortitude.js";
test("DR7i5 · la console può colpire lo zombi fuori iniziativa solo finché dura la forma",async()=>{
  await setup({inInitiative:false});
  const visible=()=>bossActionTargets(items,"d").some(i=>i.id==="a");
  assert.equal(visible(),false);
  const {instance}=await use();
  assert.equal(visible(),true);
  assert.equal(meta("a").inInitiative,false);
  await deactivateClassFeature("d",instance.instanceId);
  assert.equal(visible(),false);
});

const damage=(extra={})=>[{type:"hp:set",updates:[{itemId:"a",hp:0,hpMax:22,hpIntent:{mode:"damage",amount:5,eventId:"ferita",...extra}}]}];
const hit=(outcome="hit",type="bludgeoning")=>({history:{kind:"pc-attack",label:"Colpo",payload:{causality:{targets:[
  {id:"a",outcome,damageComponents:[{type,amount:5}]}]}}}});
const ask=(ops,options,answer)=>askFortitude(sdk,ops,options,async(_api,opts)=>answer(opts));

test("DR7i5 · la CD include i danni in eccesso e il successo mantiene la forma a 1 PF",async()=>{
  await setup();await use();
  const ops=damage(),options=hit();
  const saves=await ask(ops,options,opts=>{
    assert.equal(opts.actorId,"a");assert.match(opts.subject,/CD 10/);return true;
  });
  assert.equal(saves.length,1);
  const result=await apply(ops,{...options,fortitudeSaves:saves});
  assert.equal(result.status,"applied");
  assert.deepEqual([meta("a").hp,meta("a").hpMax,isDead(),!!pill()],[1,22,false,true]);
  assert.ok(result.plan.reactionRecords.some(r=>r.kind==="undead-fortitude"));
  assert.equal(ops[0].updates[0].hp,0);
});
test("DR7i5 · fallimento e annullamento, nessuna risposta equivale a nessun comando",async()=>{
  await setup();await use();
  assert.equal(await ask(damage(),{},()=>null),null);
  const saves=await ask(damage(),{},o=>{assert.match(o.subject,/radios/i);return false});
  await apply(damage(),{fortitudeSaves:saves});
  assert.deepEqual([meta("a").hp,!!pill(),isDead()],[0,false,true]);
  await undo();
  assert.deepEqual([meta("a").hp,!!pill(),isDead()],[1,true,false]);
});
test("DR7i5 · critico, radiosi, morte diretta, riposo e PF manuali non aprono la domanda",async()=>{
  await setup();await use();
  for (const [ops,opt] of [[damage(),hit("critical")],[damage(),hit("hit","radiant")],[damage({critical:true}),{}],
    [damage({instantDeath:true}),{}],[damage({mode:"rest"}),{}],[damage({mode:"set"}),{}]]) {
    assert.deepEqual(await ask(ops,opt,()=>assert.fail("domanda estranea")),[]);
  }
  for (const [spellId,attackOutcome] of [["guiding-bolt","hit"],["fire-bolt","critical"]]) {
    const cause={cause:{spellId},action:{attackOutcome},targets:[{id:"a"}]};
    assert.deepEqual(await ask(damage(),{history:{payload:{causality:cause}}},()=>assert.fail("domanda estranea")),[]);
  }
  const opts=hit("hit","radiant");
  await apply(damage(),opts);
  assert.deepEqual([meta("a").hp,!!pill(),isDead()],[0,false,true]);
});
test("DR7i5 · il tiro di una forma precedente non si applica al nuovo corpo o a danni diversi",async()=>{
  await setup();await use();
  const saves=await ask(damage(),{},()=>true);
  for (const [ops,answers] of [[damage({amount:7}),saves],[damage(),[{...saves[0],instanceId:"passata"}]]]){
    const result=await apply(ops,{fortitudeSaves:answers});
    assert.notEqual(result.status,"applied");
    assert.deepEqual([meta("a").hp,!!pill()],[1,true]);
  }
});
test("DR7i5 · scrittura con patch e PF multipli, successo e Annulla",async()=>{
  await setup();await use();
  await apply([{type:"hp:set",updates:[{itemId:"a",hp:4,hpMax:22,hpIntent:{mode:"heal",amount:3,eventId:"cura"}}]}]);
  const options={metadataPatches:[{id:"a",fields:{hp:{expected:{present:true,value:4},value:0}},hpIntent:damage()[0].updates[0].hpIntent}]};
  const saves=await ask([],options,()=>true);
  assert.equal(saves.length,1);
  const result=await apply([],{...options,fortitudeSaves:saves});
  assert.equal(result.status,"applied");
  assert.deepEqual([meta("a").hp,!!pill()],[1,true]);
  await undo();
  assert.deepEqual([meta("a").hp,!!pill()],[4,true]);
});
test("DR7i5 · Interdizione alla Morte protegge lo zombi prima che termini la forma",async()=>{
  await setup();await use();
  meta("a").conditions.instances.push({id:"ward",condition:"Interdizione alla Morte",active:true,mechanics:{deathWard:true}});
  assert.deepEqual(await ask(damage(),{},()=>assert.fail("domanda estranea")),[]);
  await apply(damage());
  assert.deepEqual([meta("a").hp,!!pill(),meta("a").conditions.instances.some(i=>i.id==="ward")],[1,true,false]);
});
