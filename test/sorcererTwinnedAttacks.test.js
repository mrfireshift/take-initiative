import test from "node:test";
import assert from "node:assert/strict";
import {reset,cleanup,token,meta,sdk} from "../test-support/sharedHpHarness.js";
import {planSpellCastCost} from "../src/spellSlotSpendCore.js";
import {getClassFeatureResourcePool} from "../src/classFeatureCatalog.js";
import {ID} from "../src/constants.js";
import {twinContract,twinAttackSession} from "../src/metamagicTwinned.js";
import {buildSpellUnifiedPanelContract,createSpellPanelSession} from "../src/spellUnifiedPanelCore.js";
import {buildSpellUnifiedAreaCommand} from "../src/spellUnifiedAreaAdapter.js";
import {buildUnifiedPanelViewModel} from "../src/spellUnifiedPanelViewCore.js";
const {executeSpellAreaResolution,spellAreaCausality}=await import("../src/spellAreaResolutionExecutor.js");
test.after(cleanup);
const characterBuild=[{classId:"stregone",level:5}];
async function setup(spores=false) {
  const fungal={characterBuild:[{classId:"druido",level:14,subclassId:"druido-circolo-delle-spore"}]};
  await reset(["a","b","c"].map(id=>token(id,{attitude:id==="a"?"pc":"enemy",hp:30,hpMax:30,inInitiative:true,
    ...(id==="a"?{initiativeCard:{characterBuild}}:{}),
    ...(id==="c" && spores?{initiativeCard:fungal}:{})})));
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["a","b","c"],round:1,current:0}});
  sdk.scene.items.getItemBounds=async()=>({min:{x:0,y:0},max:{x:150,y:150},center:{x:75,y:75},width:150,height:150});
  sdk.scene.grid={getDpi:async()=>150,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})};
}
function prepare(first,second,spellId="guiding-bolt",outcomes={}) {
  const contract=twinContract(buildSpellUnifiedPanelContract({spellId,phase:"cast"}));
  const targetIds=["b","c"];
  const session=twinAttackSession(createSpellPanelSession({contract,casterId:"a",targetIds,
    slotLevel:contract.presentation.slot.default,outcomes}),new Map([["b",first],["c",second]]),spellId);
  const model=buildUnifiedPanelViewModel({contract,session,targetCandidates:targetIds.map(key=>({key,label:key,hp:30,hpMax:30}))});
  const command=buildSpellUnifiedAreaCommand({contract,session,candidateTargetIds:targetIds,spatialValidation:{casterDistancesMeters:{b:3,c:4}},source:{operationId:"test"}});
  return {model,command};
}
const execute=command=>executeSpellAreaResolution(command,{extraOperations:[
  planSpellCastCost({sourceId:"a",characterBuild,spellLevel:1,slotLevel:1}).operation,
  {type:"class-feature:adjust-resource",sourceId:"a",operationId:"twinned",characterBuild,
    pool:getClassFeatureResourcePool("stregone-punti-stregoneria"),adjustment:{delta:-1},requireAvailable:true}],
  isCurrent:()=>true,syncHPVisuals:async()=>{},
  emitMatchedSpellVisual:async()=>{},getInitiativeActorId:async()=>"a"});
const hit={outcome:"hit",damage:6}, critical={outcome:"critical",damage:12}, miss={outcome:"miss"};
test("ST3i10 · Flusso di Energia Negativa distingue danni e PF temporanei su due creature",async()=>{
  for (const [b,c] of [["failed","immune"],["immune","passed"],["immune","immune"],["passed","failed"]]) {
    await setup();
    const spellId="xanathar-flusso-di-energia-negativa";
    const contract=twinContract(buildSpellUnifiedPanelContract({spellId,phase:"cast"}));
    const session=createSpellPanelSession({contract,casterId:"a",targetIds:["b","c"],
      slotLevel:5,outcomes:{b,c},hpValues:{damage:13}});
    const model=buildUnifiedPanelViewModel({contract,session,targetCandidates:["b","c"].map(key=>({key,label:key,hp:30,hpMax:30}))});
    const command=buildSpellUnifiedAreaCommand({contract,session,candidateTargetIds:["b","c"],
      spatialValidation:{casterDistancesMeters:{b:3,c:4}}});
    assert.ok(command.valid,JSON.stringify(command.errors));
    const result=await executeSpellAreaResolution(command,{isCurrent:()=>true,syncHPVisuals:async()=>{},
      emitMatchedSpellVisual:async()=>{},getInitiativeActorId:async()=>"a"});
    assert.equal(result.status,"applied",JSON.stringify(result.errors));
    for (const [i,id] of ["b","c"].entries()){
      const outcome={b,c}[id];
      const hp={failed:17,passed:24,immune:30}[outcome];
      const temp=outcome==="immune"?6:0;
      const preview=model.effects.preview.targets[i];
      assert.deepEqual([preview.afterHP,preview.change.afterTempHp||0],[hp,temp]);
      assert.deepEqual([meta(id).hp,meta(id).tempHp||0],[hp,temp]);
    }
  }
});
test("ST3i10 · Duello Obbligato applica le restrizioni ai soli TS falliti",async()=>{
  for (const c of ["failed","passed"]) {
    await setup();
    const spellId="phb2014-duello-obbligato";
    const contract=twinContract(buildSpellUnifiedPanelContract({spellId,phase:"cast"}));
    const session=createSpellPanelSession({contract,casterId:"a",targetIds:["b","c"],slotLevel:1,outcomes:{b:"failed",c}});
    const command=buildSpellUnifiedAreaCommand({contract,session,candidateTargetIds:["b","c"],
      spatialValidation:{casterDistancesMeters:{b:3,c:4}}});
    assert.ok(command.valid,JSON.stringify(command.errors));
    const result=await execute(command);
    assert.equal(result.status,"applied",JSON.stringify(result.errors));
    const restricted=id=>JSON.stringify(meta(id).conditions||{}).includes("compelled-duel-restrictions");
    assert.equal(restricted("b"),true);
    assert.equal(restricted("c"),c==="failed");
    assert.equal(Object.keys(meta("a")[ID+"/concentration"]||{}).length,1);
  }
});
test("ST3i9 · Dardo Stregato lega solo i bersagli colpiti e ripete con una sola azione",async()=>{
  const {getSpellDefinition}=await import("../src/spells-srd.js");
  const {getSpellResolutionAction,buildSpellActiveResolutionPayload}=await import("../src/spellActiveResolutionCore.js");
  const {validateSpellActiveResolutionCommit}=await import("../src/spellActiveResolutionValidation.js");
  const spell=getSpellDefinition("phb2014-dardo-stregato");
  const action=getSpellResolutionAction(spell.id,"witch-bolt-repeat");
  for (const [b,c] of [["failed","failed"],["failed","immune"],["immune","failed"],["immune","immune"]]) {
    await setup();
    const {command}=prepare(hit,critical,spell.id,{b,c});
    assert.ok(command.valid,JSON.stringify(command.errors));
    const result=await execute(command);
    assert.equal(result.status,"applied",JSON.stringify(result.errors));
    assert.deepEqual([meta("b").hp,meta("c").hp],[b==="immune"?30:24,c==="immune"?30:18]);
    const links=["b","c"].filter(id=>JSON.stringify(meta(id).conditions||{}).includes("witch-bolt-link"));
    assert.deepEqual(links,["b","c"].filter(id=>({b,c})[id]==="failed"));
    if (!links.length) {
      assert.equal(Object.keys(meta("a")[ID+"/concentration"]||{}).length,0);
      continue;
    }
    const parent=meta(links[0])[ID+"/spells"].find(s=>s.spellId===spell.id);
    const group={casterId:"a",instanceId:parent.instanceId,targetIds:links,
      effectInstances:links.map(itemId=>({itemId,effectId:"witch-bolt-link"}))};
    const payload=buildSpellActiveResolutionPayload({spell,action,group,sceneEpoch:1,turnKey:"2:0:a"});
    assert.deepEqual(payload.linkedTargetIds||[payload.linkedTargetId],links);
    const check=targetIds=>validateSpellActiveResolutionCommit({payload,targetIds,
      damageRoll:6,outcomes:Object.fromEntries(targetIds.map(id=>[id,"failed"]))});
    const valid=await check(links);
    assert.equal(valid.valid,true,JSON.stringify(valid.errors));
    assert.equal((await check(links.length===2?["b"]:["b","c"])).valid,false);
    if(links.length===2){
      const invalid=await validateSpellActiveResolutionCommit({
        payload:{...payload,linkedTargetIds:["b","d"]},targetIds:links,
        damageRoll:6,outcomes:{b:"failed",c:"failed"}});
      assert.ok(invalid.errors.includes("target-required-effect-missing"));
      const save=await validateSpellActiveResolutionCommit({
        payload,targetIds:links,damageRoll:6,outcomes:{b:"failed",c:"passed"}});
      assert.ok(save.errors.includes("outcomes-incomplete"));
      const bounds=sdk.scene.items.getItemBounds;
      sdk.scene.items.getItemBounds=async ids=>ids[0]==="c"?{center:{x:4000,y:75},width:150,height:150}:bounds(ids);
      assert.ok((await check(links)).errors.includes("target-out-of-range"));
      sdk.scene.items.getItemBounds=bounds;
    }
  }
});
test("ST3i8 · Raggio di Infermità separa mancato, critico, danno e TS",async()=>{
  for (const [first,second] of [["failed","passed"],["immune","failed"],["passed","immune"],["immune","immune"]]) {
    await setup();
    const {command,model}=prepare(hit,critical,"phb2014-raggio-di-infermita",{b:first,c:second});
    assert.ok(command.valid,JSON.stringify(command.errors));
    assert.deepEqual(command.outcomes.byTarget,{b:first,c:second});
    const hp=[first==="immune"?30:24,second==="immune"?30:18];
    assert.deepEqual(model.effects.preview.targets.map(x=>x.afterHP),hp);
    assert.equal(model.effects.fields.length,hp.filter(x=>x!==30).length);
    const result=await execute(command);
    assert.equal(result.status,"applied",JSON.stringify(result.errors));
    assert.deepEqual([meta("b").hp,meta("c").hp],hp);
    assert.equal(JSON.stringify(meta("b").conditions||{}).includes("Avvelenato"),first==="failed");
    assert.equal(JSON.stringify(meta("c").conditions||{}).includes("Avvelenato"),second==="failed");
    assert.equal(meta("a").classFeatureState.resources["spell-slot-1"].current,3);
  }
});
test("ST3i8 · Raggio di Indebolimento conserva solo il collegamento sul colpito",async()=>{
  await setup();
  const contract=twinContract(buildSpellUnifiedPanelContract({spellId:"ray-of-enfeeblement",phase:"cast"}));
  const session=createSpellPanelSession({contract,casterId:"a",targetIds:["b","c"],slotLevel:2,outcomes:{b:"failed",c:"immune"}});
  const command=buildSpellUnifiedAreaCommand({contract,session,candidateTargetIds:["b","c"],
    spatialValidation:{casterDistancesMeters:{b:3,c:4}}});
  assert.ok(command.valid,JSON.stringify(command.errors));
  const result=await executeSpellAreaResolution(command,{isCurrent:()=>true,syncHPVisuals:async()=>{},
    emitMatchedSpellVisual:async()=>{},getInitiativeActorId:async()=>"a"});
  assert.equal(result.status,"applied",JSON.stringify(result.errors));
  assert.ok(meta("b")[ID+"/spells"]?.some(s=>s.spellId==="ray-of-enfeeblement"));
  assert.ok(!meta("c")[ID+"/spells"]?.some(s=>s.spellId==="ray-of-enfeeblement"));
  assert.equal(Object.keys(meta("a")[ID+"/concentration"]||{}).length,1);
});
test("ST3i4 · esiti e importi distinti, effetto solo sul colpo",async()=>{
  for(const [first,second] of [[miss,hit],[hit,miss],[hit,critical],[miss,miss]]) {
    await setup();
    const {model,command}=prepare(first,second);
    assert.ok(command.valid,JSON.stringify(command.errors));
    assert.deepEqual(model.effects.preview.targets.map(x=>x.afterHP),[30-(first.damage||0),30-(second.damage||0)]);
    const log=spellAreaCausality({command,spell:{id:"guiding-bolt"},entries:[],allItems:await sdk.scene.items.getItems()});
    assert.equal(log.attackOutcome,undefined);
    assert.equal(log.damageRoll,undefined);
    assert.deepEqual(log.targets.map(t=>[t.outcome,t.requestedDamage]),[first,second].map(r=>[r.outcome,r.damage||0]));
    const result=await execute(command);
    assert.equal(result.status,"applied",JSON.stringify(result.errors));
    const resources=meta("a").classFeatureState.resources;
    assert.equal(resources["spell-slot-1"].current,3);
    assert.equal(resources["stregone-punti-stregoneria"].current,4);
    for(const [id,row] of [["b",first],["c",second]]) {
      assert.equal(meta(id).hp,30-(row.damage||0));
      assert.equal(JSON.stringify(meta(id).conditions||{}).includes("guiding-bolt-next-attack-advantage"),row!==miss);
    }
  }
});
test("ST3i4 · nessun esito ereditato e nessun danno implicito",()=>{
  for(const id of ["guiding-bolt","chill-touch","ray-of-frost"]) {
    for(const row of [{},{outcome:"hit"},{outcome:"critical",damage:-1}]) {
      const {command,model}=prepare(hit,row,id);
      assert.equal(command.valid,false);
      assert.equal(model.workflow.disabled,true);
    }
    assert.equal(prepare(hit,critical,id).model.effects.fields.length,2);
  }
});
test("ST3i4 · Corpo Fungino sul secondo bersaglio blocca tutto il lancio",async()=>{
  await setup(true);
  const result=await execute(prepare(hit,critical).command);
  assert.match(JSON.stringify(result.errors),/Corpo Fungino/);
  assert.deepEqual([meta("b").hp,meta("c").hp],[30,30]);
});
