import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,sdk,history,apply} from "../test-support/sharedHpHarness.js";
import {currentSceneEpoch} from "../src/sceneEpoch.js";
import {askFortitude} from "../src/druidFortitude.js";
import {classFeatureResourceRefreshEvents} from "../src/classFeatureCore.js";
import {getClassFeatureResourcePool} from "../src/classFeatureCatalog.js";
import {ID} from "../src/constants.js";
test.after(cleanup);
const id="stregone-magia-delle-ombre-forza-della-tomba",pool=id+"-usi";
const remaining=()=>meta("a").classFeatureState.resources[pool].current;
async function setup(current=1,extra={}) {
  const characterBuild=[{classId:"stregone",level:1,subclassId:"stregone-magia-delle-ombre"},{classId:"mago",level:19}];
  await reset([token("d",{attitude:"enemy",inInitiative:true,hp:17,hpMax:31}),
    token("a",{attitude:"pc",inInitiative:true,hp:4,hpMax:22,initiativeCard:{characterBuild},
      classFeatureState:{resources:{[pool]:{current},"spell-slot-1":{current:2}}},...extra}),
    token("b",{attitude:"pc",hp:12,hpMax:12})]);
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["d","a"],round:1,current:0}});
}
const undo=async()=>history.undoHistoryThrough((await history.getHistoryEntries()).at(-1).id,{sceneEpoch:currentSceneEpoch()});
const damage=(extra={})=>[{type:"hp:set",updates:[{itemId:"a",hp:0,hpMax:22,hpIntent:{mode:"damage",amount:9,eventId:"ferita",...extra}}]}];
const hit=(outcome="hit",type="bludgeoning")=>({history:{kind:"pc-attack",label:"Colpo",payload:{causality:{targets:[
  {id:"a",outcome,damageComponents:[{type,amount:9}]}]}}}});
const ask=(answer,opt=hit(),ops=damage())=>askFortitude(sdk,ops,opt,async(_api,opts)=>answer(opts));
test("ST7c · riposo lungo e aggiornamento diretto dei PF condividono la stessa risorsa",async()=>{
  await setup();
  assert.deepEqual(classFeatureResourceRefreshEvents(getClassFeatureResourcePool(pool),meta("a").initiativeCard.characterBuild),["riposo_lungo"]);
  const opts={metadataPatches:[{id:"a",fields:{hp:{expected:{present:true,value:4},value:0}},hpIntent:damage()[0].updates[0].hpIntent}]};
  const saves=await ask(()=>true,opts,[]);
  const result=await apply([],{...opts,fortitudeSaves:saves});
  assert.equal(result.status,"applied",result.reason);
  assert.deepEqual([meta("a").hp,remaining()],[1,0]);
  await undo();
  assert.deepEqual([meta("a").hp,remaining()],[4,1]);
});
test("ST7c · il primo successo a 1 PF spende un uso, Annulla ripristina PF e uso",async()=>{
  await setup();
  const saves=await ask(opts=>{
    assert.equal(opts.title,"Forza della Tomba");assert.equal(opts.subject,"TS Carisma CD 14");return true;
  });
  assert.equal(saves.length,1);
  const result=await apply(damage(),{...hit(),fortitudeSaves:saves});
  assert.equal(result.status,"applied",result.reason);
  assert.deepEqual([meta("a").hp,remaining(),meta("a").classFeatureState.resources["spell-slot-1"].current],[1,0,2]);
  assert.ok(result.plan.reactionRecords.some(r=>r.kind==="strength-of-the-grave"));
  assert.deepEqual(await ask(()=>assert.fail("già speso")),[]);
  await undo();
  assert.deepEqual([meta("a").hp,remaining()],[4,1]);
});
test("ST7c · fallimento o rinuncia conservano la risorsa, chiudere annulla tutto",async()=>{
  await setup();
  assert.equal(await ask(()=>null),null);
  const saves=await ask(opts=>{assert.match(opts.subject,/radios/i);return false},{});
  assert.equal(saves.length,1);
  await apply(damage(),{fortitudeSaves:saves});
  assert.deepEqual([meta("a").hp,remaining()],[0,1]);
});
test("ST7c · niente TS su critici, radiosi, danni non letali, altre classi o Interdizione",async()=>{
  await setup();
  const never=()=>assert.fail("nessuna domanda");
  for (const [opt,ops] of [[hit("critical")],[hit("hit","radiant")],[{},damage({damageType:"radiant"})],
    [{},damage({critical:true})],[{},damage({mode:"set"})],[{},[{type:"hp:set",updates:[{...damage()[0].updates[0],hp:1}]}]]])
    assert.deepEqual(await ask(never,opt,ops),[]);
  for (const extra of [{initiativeCard:{}},{conditions:{instances:[{id:"ward",condition:"Interdizione alla Morte",active:true,mechanics:{deathWard:true}}]}}]){
    await setup(1,extra);
    assert.deepEqual(await ask(never),[]);
  }
});
test("ST7c · un uso consumato nel frattempo impedisce di salvare il bersaglio",async()=>{
  await setup();
  const saves=await ask(()=>true);
  meta("a").classFeatureState.resources[pool].current=0;
  const result=await apply(damage(),{...hit(),fortitudeSaves:saves});
  assert.equal(result.status,"conflict");
  assert.equal(meta("a").hp,4);
});
const {buildSpellUnifiedPanelContract}=await import("../src/spellUnifiedPanelCore.js");
const {buildSpellAreaResolutionCommand}=await import("../src/spellAreaResolutionCommandCore.js");
const {executeSpellAreaResolution}=await import("../src/spellAreaResolutionExecutor.js");


async function cast(askFortitude,targets=["a","b"]) {
  const spellId="fireball",slotLevel=3;
  const contract=buildSpellUnifiedPanelContract({spellId,phase:"cast",castContext:{slotLevel}});
  const command=buildSpellAreaResolutionCommand({contract,spellId,phase:"cast",casterId:"d",slotLevel,
    placement:{status:"confirmed",spellId,ruleId:"fireball:cast",casterId:"d",
      preview:{start:{x:0,y:0},end:{x:3,y:0},gridOrigin:{x:0,y:0},targetIds:targets}},
    outcomes:Object.fromEntries(targets.map(id=>[id,"failed"])),hpAmount:7,validateSpatial:false});
  assert.equal(command.valid,true,JSON.stringify(command.errors));
  return executeSpellAreaResolution(command,{
    getItems:sdk.scene.items.getItems,updateItems:sdk.scene.items.updateItems,deleteItems:sdk.scene.items.deleteItems,
    getSceneMetadata:sdk.scene.getMetadata,setSceneMetadata:sdk.scene.setMetadata,currentSceneEpoch,
    isCurrent:()=>true,syncHPVisuals:async()=>{},emitFireballVisual:async()=>{},emitMatchedSpellVisual:async()=>{},
    withItemMetaHistory:history.withItemMetaHistory,askFortitude,
  });
}

test("ST7c · Palla di Fuoco propone il TS al solo Stregone, con consumo e Annulla",async()=>{
  await setup();
  const calls=[];
  const result=await cast(async(_,q)=>{calls.push(q);return true});
  assert.equal(result.status,"applied",JSON.stringify(result.errors));
  assert.deepEqual(calls.map(c=>[c.actorId,c.subject]),[["a","TS Carisma CD 12"]]);
  assert.deepEqual([meta("a").hp,remaining(),meta("b").hp],[1,0,5]);
  await undo();
  assert.deepEqual([meta("a").hp,remaining(),meta("b").hp],[4,1,12]);
});
