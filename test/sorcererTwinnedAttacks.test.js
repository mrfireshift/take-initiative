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
function prepare(first,second,spellId="guiding-bolt") {
  const contract=twinContract(buildSpellUnifiedPanelContract({spellId,phase:"cast"}));
  const targetIds=["b","c"];
  const session=twinAttackSession(createSpellPanelSession({contract,casterId:"a",targetIds,
    slotLevel:contract.presentation.slot.default}),new Map([["b",first],["c",second]]));
  const model=buildUnifiedPanelViewModel({contract,session,targetCandidates:targetIds.map(key=>({key,label:key,hp:30,hpMax:30}))});
  const command=buildSpellUnifiedAreaCommand({contract,session,candidateTargetIds:targetIds,source:{operationId:"test"}});
  return {model,command};
}
const execute=command=>executeSpellAreaResolution(command,{extraOperations:[
  planSpellCastCost({sourceId:"a",characterBuild,spellLevel:1,slotLevel:1}).operation,
  {type:"class-feature:adjust-resource",sourceId:"a",operationId:"twinned",characterBuild,
    pool:getClassFeatureResourcePool("stregone-punti-stregoneria"),adjustment:{delta:-1},requireAvailable:true}],
  isCurrent:()=>true,syncHPVisuals:async()=>{},
  emitMatchedSpellVisual:async()=>{},getInitiativeActorId:async()=>"a"});
const hit={outcome:"hit",damage:6}, critical={outcome:"critical",damage:12}, miss={outcome:"miss"};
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
