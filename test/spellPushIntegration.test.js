import test from "node:test";
import assert from "node:assert/strict";
import { reset, cleanup, token, meta, sdk, items, history, failNextWrite, effects } from "../test-support/sharedHpHarness.js";
import { ID } from "../src/constants.js";
import { pushQueue, pushChoices, PUSH_FIELD } from "../src/spellPushCore.js";
import { buildSpellUnifiedPanelContract } from "../src/spellUnifiedPanelCore.js";
import { buildSpellAreaResolutionCommand } from "../src/spellAreaResolutionCommandCore.js";
import { vttUndoTarget } from "../src/historyVttUndoCore.js";

const { executeSpellAreaResolution } = await import("../src/spellAreaResolutionExecutor.js");
const { currentSceneEpoch } = await import("../src/sceneEpoch.js");
const { commitPush } = await import("../src/spellPush.js");
const { zoneTriggerNoticesFromActivation } = await import("../src/zoneTriggerNoticeCore.js");
const { resolveReminder } = await import("../src/reminderResolution.js");
const grid={type:"SQUARE",dpi:150,unit:"m",multiplier:1.5,measurement:"CHEBYSHEV"};
const point=(x,y=0)=>({x,y});
async function setup(extra=[]) {
  await reset(["a","b","c"].map((id,i)=>({...token(id,{inInitiative:true,hp:30,hpMax:30}),visible:id!=="b",
    position:point(150*i),grid:{dpi:150},image:{width:150,height:150},scale:{x:1,y:1}})).concat(extra));
  sdk.scene.grid={getDpi:async()=>150,getScale:async()=>({parsed:grid})};
  sdk.scene.items.getItemBounds=async([id])=>{
    const center=items.find(i=>i.id===id).position;
    return {center,min:point(center.x-75,-75),max:point(center.x+75,75),width:150,height:150};
  };
  await sdk.scene.setMetadata({[ID+"/state"]:{order:["a","b","c"],current:0,round:1}});
  await history.mountMovementHistoryWatcher();
}
test.after(cleanup);
const undo=async()=>{
  const entry=vttUndoTarget(await history.getHistoryEntries());
  assert.ok(entry);
  const result=await history.undoHistoryThrough(entry.id);
  assert.equal(result.status,"applied",JSON.stringify(result));
};
test("Folata e Frusta di spine · il lancio registrato ha una sola coda e il proprio Undo",async()=>{
  const {executeSpellCastRecord}=await import("../src/spellCastRecord.js");
  for (const [id,castContext,mode] of [
    ["xanathar-folata",{gustVisual:{casterId:"a",targetId:"c",outcome:"failed"}},"away"],
    ["phb2014-frusta-di-spine",{thornVisual:{spellId:"phb2014-frusta-di-spine",casterId:"a",ids:["c"],picks:{0:"hit"}}},"closer"],
  ]) {
    await setup();
    const request={spell:{id},casterId:"a",targetIds:["c"],commandId:"cast-"+id,castContext};
    await executeSpellCastRecord(request);
    const [row]=pushQueue(items);
    assert.equal(row.push.mode,mode);
    assert.equal(meta("c")[PUSH_FIELD].length,1);
    assert.equal(meta("c").hp,30);
    await commitPush(row,mode==="away"?"e":"w",grid,false,currentSceneEpoch());
    assert.equal(items[2].position.x,mode==="away"?450:150);
    await undo();
    assert.equal(items[2].position.x,300);
    await undo();
    assert.deepEqual(pushQueue(items),[]);
  }
});

test("Onda tonante: lancio reale, TS misti, scrittura rifiutata, due passi, tre Undo",async()=>{
  await setup();
  const spellId="thunderwave",targetIds=["b","c"],epoch=currentSceneEpoch();
  const command=buildSpellAreaResolutionCommand({
    contract:buildSpellUnifiedPanelContract({spellId,phase:"cast"}),spellId,phase:"cast",
    source:{kind:"cast",sceneEpoch:epoch},casterId:"a",slotLevel:1,targetIds,candidateTargetIds:targetIds,
    outcomes:{b:"failed",c:"passed"},targetLocked:true,hp:{mode:"damage",amount:10},
    sceneEpoch:epoch,currentSceneEpoch:epoch,validateSpatial:false,
    placement:{status:"confirmed",confirmed:true,ruleId:"thunderwave:cast",spellId,casterId:"a",targetLocked:true,targetIds,
      preview:{type:"cube",start:point(0),end:point(450),gridOrigin:point(0),dpi:150,targetIds,targetLocked:true}},
  });
  assert.ok(command.valid,JSON.stringify(command.errors));
  const result=await executeSpellAreaResolution(command,{syncHPVisuals:async()=>{},validateSpatial:async()=>({valid:true}),
    getInitiativeActorId:async()=>"a",emitMatchedSpellVisual:async()=>{}});
  assert.equal(result.status,"applied",JSON.stringify(result));
  assert.deepEqual(pushQueue(items).map(row=>row.item.id),["b"]);
  assert.equal(meta("b").hp,20);
  assert.equal(meta("c").hp,25);
  const step=()=>commitPush(pushQueue(items)[0],"e",grid,false,epoch);
  failNextWrite();
  await assert.rejects(step(),/injected/);
  assert.equal((await history.getHistoryEntries()).length,1);
  await step();await step();
  assert.equal(items[1].position.x,450);
  assert.equal(meta("b")[PUSH_FIELD],undefined);
  assert.deepEqual((await history.getHistoryEntries()).map(e=>e.kind),["save-resolution","spell-push","spell-push"]);
  await undo();
  assert.equal(items[1].position.x,300);
  assert.equal(pushQueue(items)[0].push.remaining,1.5);
  await undo();
  assert.equal(items[1].position.x,150);
  assert.equal(pushQueue(items)[0].push.remaining,3);
  assert.equal(meta("b").hp,20);
  assert.equal(items[1].visible,false);
  await undo();
  assert.deepEqual(pushQueue(items),[]);
  assert.equal(meta("b").hp,30);
  assert.equal(meta("c").hp,30);
});
test("Folata di vento: promemoria risolto, linea attiva, ostacolo e ripristino",async()=>{
  const a={id:"gust-first",zoneItemId:"line",instanceId:"wind1",spellId:"gust-of-wind",casterId:"a",
    event:"turn-start",resolution:"manual-save",ability:"str",targetIds:["b"],triggerId:"gust-of-wind-save-on-turn-start"};
  const zone=ID+"/spellStaticZone";
  await setup([{id:"line",name:"Folata di vento",position:point(0),metadata:{
    [zone]:{role:"root",casterId:"a",instanceId:a.instanceId,spellId:a.spellId,triggerRuntime:{pending:[a]}},
    [ID+"/aoeArea"]:{type:"line",start:point(0),end:point(0,1800),dpi:150},
  }}]);
  const [notice]=zoneTriggerNoticesFromActivation(a,new Map(items.map(item=>[item.id,item])));
  const result=await resolveReminder({notice,outcome:"failed"});
  await effects.flushPendingEffectsHistory();
  const [row]=pushQueue(items);
  assert.ok(row,JSON.stringify(result));
  assert.equal(row.push.remaining,4.5);
  assert.deepEqual(pushChoices(row,grid).filter(c=>!c.disabled).map(c=>c.icon),["s"]);
  await commitPush(row,"stop",grid,false,currentSceneEpoch());
  assert.deepEqual(pushQueue(items),[]);
  await undo();
  assert.equal(pushQueue(items)[0].push.remaining,4.5);
  await undo();
  assert.deepEqual(pushQueue(items),[]);
  assert.equal(items[3].metadata[zone].triggerRuntime.pending.length,1);
});
