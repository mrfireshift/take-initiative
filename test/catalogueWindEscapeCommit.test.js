import test from "node:test";
import assert from "node:assert/strict";
import { reset, cleanup, token, meta, sdk, history, items, failNextWrite, apply } from "../test-support/sharedHpHarness.js";
const { ID } = await import("../src/constants.js");
const { AOE_AREA_META_KEY } = await import("../src/aoeStyle.js");
const { currentSceneEpoch } = await import("../src/sceneEpoch.js");
const { hostAnimation, platformName } = await import("#platform");
const { sphere, wind, waterPill } = await import("../src/catalogueWindEscape.js");
const { buildMatchedVisualEvent } = await import("../src/embersMatchedVisualCore.js");
const { portraitMotion } = await import("../src/platform/vtt/portraitMotion.js");
const { escapeView } = await import("../src/platform/vtt/portraitEscape.js");
const { EMBERS_ZONE_VISUAL_KEY } = await import("../src/embersVisualRehydrationCore.js");
const key = ID + "/spellStaticZone", instance = "zone-instance", zoneId = "zone";
const casterId = "caster", targetId = "ogre";
const gridScale = {unit:"m",multiplier:1.5};
const pos = { x:225,y:225 }, origin = {x:300,y:300};
const vtt = platformName === "vtt";
const bounds = center => ({center, width:150,height:150,
  min:{x:center.x-75,y:center.y-75},max:{x:center.x+75,y:center.y+75}});
const root = spellId => ({ id:zoneId, type:"SHAPE", layer:"DRAWING", position:origin, visible:true,
  metadata:{
    [EMBERS_ZONE_VISUAL_KEY]:{spellId,casterId,instanceId:instance,zonePosition:origin,preview:{type:"circle",start:origin,end:{x:450,y:300},dpi:150}},
    [key]:{role:"root",casterId,instanceId:instance,spellId,ruleId:spellId+":cast"},
    [AOE_AREA_META_KEY]:{type:"circle",start:origin,end:{x:450,y:300},dpi:150,gridOrigin:origin,basePosition:origin},
  } });
const actor = (id,position,conditions=[]) => ({...token(id,{conditions:{version:2,instances:conditions}}),
  visible:true, position, image:{width:150,height:150},grid:{dpi:150},scale:{x:1,y:1}});
const held = {id:"held",active:true,targetId,condition:"Trattenuto",type:"spell",spellId:sphere,sourceId:casterId,
  parentEffectId:instance,effectId:waterPill,expiry:{mode:"manual"},mechanics:{carriage:{capacity:4,largeUnits:4,
    exitOnSave:true,fallWithinSquares:1},landing:{fall:"on-exit"}}};
const position = () => items.find(i=>i.id===targetId).position;
const sdkWrite = sdk.scene.items.updateItems;
async function setup(spellId,conditions=[]) {
  await reset([actor(casterId,{x:975,y:975}),actor(targetId,pos,conditions),root(spellId)]);
  meta(casterId)[ID+"/concentration"] = {active:{instanceId:instance,spellId,casterId,targets:[targetId]}};
  sdk.scene.grid = {getDpi:async()=>150,getScale:async()=>({parsed:gridScale})};
  sdk.scene.items.getItemBounds = async ([id]) => bounds(items.find(i=>i.id===id).position);
  globalThis.window = {__tivttHost:{contractVersion:"1.59",sdk,clock:Date.now,animation:{hit(){},shake(){}}}};
  assert.equal(!!hostAnimation()?.escapeView,vtt);
}
async function waterTest(release) {
  await setup(sphere,release ? [held] : []);
  const messages = [], shots = [];
  const off = sdk.broadcast.onMessage(ID+"/portrait-water-exit",m=>messages.push(m.data));
  const observer = escapeView.listen(sdk,{current:currentSceneEpoch,clock:Date.now,
    active:id=>!id||id===instance,show:args=>shots.push(args)});
  // Match the static zone controller's acknowledgement when the coordinator
  // asks it to suspend ordinary movement processing for a history undo.
  const unbind = sdk.broadcast.onMessage(ID+"/history-control",async({data})=>{
    if(data?.type==="suppress-history-undo" && data.requestId)
      await sdk.broadcast.sendMessage(ID+"/history-control-ack",{type:"suppress-history-undo-ack",requestId:data.requestId});
  });
  observer.observe(items);
  sdk.scene.items.updateItems = async (...args) => {await sdkWrite(...args);observer.observe(items)};
  const kind = release ? "reminder-resolution" : "save-resolution";
  const issue = () => apply(release ? [{type:"condition:remove-instances",
    removals:[{itemId:targetId,instanceId:"held"}]}] : [],{kind,label:"Sfera",targetIds:[targetId],
      commandId:"command-water-"+sdk.room.id,history:{kind,label:"Sfera",payload:{outcome:"passed"}},
      sideEffects:[{type:"token:eject-from-zone",instanceId:instance,targetIds:[targetId],spellName:"Sfera Acquea"}]});
  return {issue,messages,shots,stop(){observer.stop();off();unbind();sdk.scene.items.updateItems=sdkWrite}};
}
const previousWindow = globalThis.window;
test.after(()=>{cleanup();if(previousWindow)globalThis.window=previousWindow;else delete globalThis.window});
const { turbineRestrainedOperations } = await import("../src/xanatharTurbineCore.js");
const { buildEffectsMutationPlan } = await import("../src/effectsMutationCore.js");
const { planEffectSaveReminderNotices } = await import("../src/effectSaveReminderCore.js");
const { resolveReminder } = await import("../src/reminderResolution.js");
const { getSpellResolutionAction } = await import("../src/spellActiveResolutionCore.js");
const { executeSpellActiveResolution } = await import("../src/spellApplicationExecutor.js");
const bearing = {targetId,total:3,degrees:90};
async function windTest() {
  const ops = turbineRestrainedOperations({targetIds:[targetId],parentEffectId:instance,sourceId:casterId,sourceName:"Caster"})
    .map(op => op.type==="condition:add" ? {...op,instanceIds:{[targetId]:"held"}} : op);
  const applied = buildEffectsMutationPlan([casterId,targetId].map(id=>({id,name:id,spells:[],concentrations:{},conditions:[]})),ops);
  await setup(wind,applied.states.find(x=>x.id===targetId).conditions);
  const state = current => ({order:[casterId,targetId],current,round:1});
  await sdk.scene.setMetadata({[ID+"/state"]:state(1)});
  const [notice] = planEffectSaveReminderNotices({items,previousInitiativeState:state(0),initiativeState:state(1),includeCurrentTurnStart:false});
  const events = [];
  const stop = sdk.broadcast.onMessage(ID+"/embers-matched-visual",m=>events.push(m.data));
  return {notice,events,stop};
}
const {buildSpellActiveResolutionPayload}=await import("../src/spellActiveResolutionCore.js");
const {getSpellDefinition}=await import("../src/spells-srd.js");
function windPopup(outcome,windBearing) {
 const action=getSpellResolutionAction(wind,"xanathar-turbine-escape");
 const payload=buildSpellActiveResolutionPayload({spell:getSpellDefinition(wind),action,
 group:{casterId,instanceId:instance,castContext:{slotLevel:7},effectInstances:[{itemId:targetId,effectId:"xanathar-turbine-restrained"}]},
 sceneEpoch:currentSceneEpoch(),zoneItemId:zoneId});
 return executeSpellActiveResolution({payload,sceneEpoch:currentSceneEpoch(),targetIds:[targetId],outcomes:{[targetId]:outcome},
  saveAbility:"dex",windBearing,commandId:"test-wind-"+sdk.room.id});
}
function tracksFor(event) {
  const people = items.filter(t=>t.layer==="CHARACTER").map(t=>({id:t.id,center:t.position,diameter:150}));
  assert.equal(event.mode,"start");
  assert.deepEqual(event.targetIds,[targetId]);
  assert.equal(event.zoneId,zoneId);
  assert.equal(event.layers.length,1);
  const [layer] = event.layers;
  assert.ok(layer.portraitOnly && layer.oneShot && !layer.persistent);
  const tracks = portraitMotion(event,event.layers,people);
  assert.equal(tracks.size,1);
  const single = tracks.get(layer);
  assert.deepEqual(single.map(t=>t.id),[targetId]);
  return single[0].keys;
}

for (const release of [false,true]) test("real sphere ejection, "+(release ? "end-turn save" : "collision")+" and Undo ("+platformName+")", async()=>{
  const q = await waterTest(release);
  try {
    const result = await q.issue();
    assert.equal(result.status,"applied");
    assert.deepEqual(position(),{x:75,y:75});
    assert(!(meta(targetId).conditions?.instances || []).some(c=>c.id==="held"));
    assert.deepEqual(meta(casterId)[ID+"/concentration"].active.targets,[targetId]);
    const commands = result.plan.preparedSideEffects.filter(s=>s.id===targetId&&s.type==="token:teleport");
    assert.equal(commands.length,1);
    assert.ok(commands[0].skipAnimation && commands[0].preserveVisibility);
    assert.equal(q.messages.length,vtt?1:0);
    assert.equal(q.shots.length,q.messages.length);
    if (vtt) {
      const [m] = q.messages;
      const duration = release ? 10 : 11;
      assert.deepEqual([m.origin,m.expected,m.frames],[pos,position(),duration]);
      const [shot] = q.shots;
      const event = buildMatchedVisualEvent({...shot,eventId:shot.resolvedEventId,lifecycleId:shot.resolvedLifecycleId,
        caster:{center:items[0].position},targets:[{id:targetId,center:position(),diameter:150}],
        gridScale,sceneDpi:150,zoneId,preview:items[2].metadata[EMBERS_ZONE_VISUAL_KEY].preview});
      const keys = tracksFor(event);
      assert.deepEqual([keys[0],keys.at(-1)],[[0,150,150],[duration,0,0]]);
    }
    const duplicate = await q.issue();
    assert.equal(duplicate.status,"applied");
    assert.equal(q.messages.length,vtt?1:0);
    const undo = await history.undoHistoryThrough(result.historyEntryId,{sceneEpoch:currentSceneEpoch()});
    assert.equal(undo.status,"applied");
    assert.deepEqual(position(),pos);
    assert.equal((meta(targetId).conditions?.instances || []).length,release?1:0);
    assert.equal(q.shots.length,vtt?1:0);
    assert.equal(q.messages.length,q.shots.length);
  } finally {q.stop()}
});

test("a failed sphere condition write cannot preview an ejection", async()=>{
  const q = await waterTest(true);
  try {
    failNextWrite();
    const result = await q.issue();
    assert.notEqual(result.status,"applied");
    assert.deepEqual(position(),pos);
    assert.equal(meta(targetId).conditions.instances[0].id,"held");
    assert.deepEqual(q.messages,[]);
    assert.deepEqual(q.shots,[]);
  } finally {q.stop()}
});

for (const panel of [true,false]) test("Turbine via "+(panel?"active action":"start-turn reminder")+" ("+platformName+")", async()=>{
  for (const [outcome,input,play] of [["failed",bearing,false],["passed",undefined,false],
    ["passed",{...bearing,targetId:casterId},false],["passed",bearing,true]]) {
    const w = await windTest();
    try {
      const result = panel ? await windPopup(outcome,input)
        : await resolveReminder({notice:w.notice,windBearing:input,outcome});
      assert.equal(result.status,"applied");
      assert.deepEqual(position(),pos);
      assert.equal((meta(targetId).conditions?.instances || []).length,outcome==="failed"?1:0);
      assert.equal(meta(casterId)[ID+"/concentration"].active.instanceId,instance);
      assert.equal(w.events.length,vtt && play?1:0);
      if (w.events.length) {
        const keys = tracksFor(w.events[0]);
        assert.equal(keys[17][1],900);
        assert.deepEqual(keys.at(-1),[57,0,0]);
      }
      const historyText = JSON.stringify(await history.getHistoryEntries());
      assert(!/windBearing|wind-release|portraitOnly/.test(historyText));
      assert(!/windBearing|wind-release|portraitOnly/.test(JSON.stringify(items)));
    } finally {w.stop()}
  }
});
