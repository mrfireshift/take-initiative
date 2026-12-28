import test from "node:test";
import assert from "node:assert/strict";
import { reset, cleanup, token, meta, sdk, items, failNextWrite, apply } from "../test-support/sharedHpHarness.js";
import { publicRays } from "../src/visualAudience.js";
import { ID } from "../src/constants.js";
import { getSpellDefinition } from "../src/spells-srd.js";
import { getSpellResolutionAction, buildSpellActiveResolutionPayload } from "../src/spellActiveResolutionCore.js";
import { buildSpellUnifiedPanelContract, createSpellPanelSession } from "../src/spellUnifiedPanelCore.js";
import { twinContract, twinAttackSession } from "../src/metamagicTwinned.js";
import { buildSpellUnifiedAreaCommand } from "../src/spellUnifiedAreaAdapter.js";
import { activeMatchedVisualLifecycles, EMBERS_ZONE_VISUAL_KEY, rehydrationLayers } from "../src/embersVisualRehydrationCore.js";
import { buildMatchedVisualEvent } from "../src/embersMatchedVisualCore.js";
import { hitReactions } from "../src/animationReactionCore.js";
import { elementAction } from "../src/partySecondary.js";
import { AOE_AREA_META_KEY } from "../src/aoeStyle.js";
const { currentSceneEpoch } = await import("../src/sceneEpoch.js");
const { executeSpellAreaResolution } = await import("../src/spellAreaResolutionExecutor.js");
const { executeSpellActiveResolution } = await import("../src/spellApplicationExecutor.js");

const bolt = "phb2014-dardo-stregato", frost = "ray-of-frost";
const vest = "xanathar-investitura-del-ghiaccio", storm = "xanathar-sfera-della-tempesta";
const zone = ID+"/spellStaticZone", spells = ID+"/spells", conc = ID+"/concentration";
const casterId = "a", instanceId = "parent", zoneItemId = "root";
const at = (x,y=75) => ({x,y});
const gridScale = {unit:"m",multiplier:1.5};
const bounds = center => ({center, width:150,height:150,
  min:{x:center.x-75,y:center.y-75},max:{x:center.x+75,y:center.y+75}});
const order = ["a","b","c"];
const pos = {a:at(75),b:at(375),c:at(525),root:at(1125)};
const turn = round => sdk.scene.setMetadata({[ID+"/state"]:{order,round,current:0}});
const sent = [], received = [];
let stop = () => {};
test.after(() => {stop();cleanup()});
const names = rows => rows.map(layer=>layer.effect.asset.split("/").pop().replace(".webm",""));
const who = layers => layers.map(layer=>layer.targetId);
const anchor = id => ({id,diameter:150,center:pos[id]});
const build = (event,mode="start") => buildMatchedVisualEvent({
  eventId:"now",sceneDpi:150,gridScale,...event,mode,caster:anchor("a"),
  targets:event.targetIds.map(anchor)
});
const read = spell => activeMatchedVisualLifecycles(items,{zoneMetaKey:zone,isSpellVisual:id=>id===spell});
const setup = async () => {
  stop();
  await reset(order.map(id=>({...token(id,{hp:30,hpMax:30,inInitiative:true,
    attitude:id==="a"?"pc":"enemy", ...(id==="a"?{initiativeCard:{characterBuild:[{classId:"stregone",level:5}]}}:{})}),
    visible:true,position:pos[id],image:{width:150,height:150},grid:{dpi:150},scale:{x:1,y:1}})));
  await turn(1);
  sdk.scene.items.getItemBounds=async([id])=>bounds(pos[id]);
  sdk.scene.grid={getDpi:async()=>150,getScale:async()=>({parsed:gridScale})};
  sent.length=0;received.length=0;
  stop=sdk.broadcast.onMessage(ID+"/embers-matched-visual",m=>received.push(m.data));
};
const hit={outcome:"hit",damage:6}, crit={outcome:"critical",damage:12}, miss={outcome:"miss"};
const failed = ({outcome}) => outcome==="miss"?"immune":"failed";
const cast = async (spellId,b,c=null) => {
  const ordinary = buildSpellUnifiedPanelContract({spellId,phase:"cast"});
  const contract = c ? twinContract(ordinary) : ordinary;
  const targetIds = c ? ["b","c"] : ["b"];
  const outcomes = spellId!==bolt ? {} : c ? {b:failed(b),c:failed(c)}
    : {b:failed(b)};
  const initial = createSpellPanelSession({contract,casterId,targetIds,slotLevel:contract.presentation.slot.default,
    outcomes,attackOutcome:spellId===frost?b.outcome:"",hpValues:{damage:b.damage||0}});
  const session = c ? twinAttackSession(initial,new Map([["b",b],["c",c]]),spellId) : initial;
  const command = buildSpellUnifiedAreaCommand({contract,session,candidateTargetIds:targetIds,
    spatialValidation:{casterDistancesMeters:{b:3,c:4.5}},source:{operationId:"test"}});
  assert(command.valid,JSON.stringify(command.errors));
  return executeSpellAreaResolution(command,{isCurrent:()=>true,syncHPVisuals:async()=>{},
    getInitiativeActorId:async()=>casterId,emitMatchedSpellVisual:async event=>sent.push(event)});
};
const active = (spellId,actionId,group,options) => {
  const action = getSpellResolutionAction(spellId,actionId);
  const sceneEpoch = currentSceneEpoch();
  const payload = buildSpellActiveResolutionPayload({spell:getSpellDefinition(spellId),action,
    group:{casterId,instanceId,...group},sceneEpoch,turnKey:"2:0:a",...(spellId===storm?{zoneItemId}:{})});
  return executeSpellActiveResolution({payload,sceneEpoch,isCurrent:()=>true,
    commandId:"command-"+sdk.room.id,...options});
};
const pulse = ids => {
  const parent = meta(ids[0])[spells][0];
  return active(bolt,"witch-bolt-repeat",{instanceId:parent.instanceId,castContext:parent.castContext,targetIds:ids,
    effectInstances:ids.map(itemId=>({itemId,effectId:"witch-bolt-link"}))},
    {targetIds:ids,damageRoll:5,outcomes:Object.fromEntries(ids.map(id=>[id,"failed"]))});
};
const seed = async spellId => {
  await setup();
  const castContext = {slotLevel:spellId===storm?4:6};
  const parent = {instanceId,casterId,spellId,castContext};
  meta("a")[conc]={active:{...parent,targets:[]}};
  if(spellId===storm) {
    const start=pos.root;
    const preview={type:"circle",start,end:at(start.x+600),dpi:150,gridOrigin:at(0,0)};
    items.push({id:zoneItemId,type:"SHAPE",layer:"DRAWING",position:start,visible:true,metadata:{
      [EMBERS_ZONE_VISUAL_KEY]:{...parent,zonePosition:start,preview},
      [zone]:{...parent,role:"root",ruleId:spellId+":cast"},
      [AOE_AREA_META_KEY]:{...preview,basePosition:start}
    }});
  } else meta("a")[spells]=[parent];
  await turn(2);
  return {castContext};
};
const cone = {type:"cone",start:at(150),end:at(600),gridOrigin:at(0,0),dpi:150};

const pill = (id,effectId) => meta(id).conditions?.instances?.find(row=>row.effectId===effectId);
const replay = event => rehydrationLayers(build(event).layers,{hasPreview:!!event.preview,shown:[]});
const zero = {outcome:"hit",damage:0};
for (const spellId of [frost,bolt]) test(spellId+" uses one confirmed outcome per creature even at zero damage",async()=>{
  for (const pair of [[hit],[miss],[hit,miss],[miss,crit],[hit,crit],[miss,miss],[zero,miss]]) {
    await setup();
    const result = await cast(spellId,...pair);
    assert.equal(result.status,"applied",JSON.stringify(result.errors));
    assert.equal(sent.length,1);
    const targets = ["b","c"].slice(0,pair.length);
    assert.deepEqual(sent[0].targetIds,targets);
    const event = build(sent[0]);
    const links = [];
    for (const [index,id] of targets.entries()) {
      const row = pair[index], landed = row.outcome!=="miss", icy = spellId===frost;
      assert.equal(meta(id).hp,30-(row.damage||0));
      const layers = event.layers.filter(layer=>layer.targetId===id);
      assert.deepEqual(names(layers),[icy?"e-frost-ray-A":"e-witch-ignition-A",
        ...(landed?[icy?"e-frost-etch-A":"e-witch-tether-A"]:[])]);
      const [ray,second] = layers;
      assert.deepEqual(ray.source,pos.a);
      if (!landed) {
        assert(ray.quiet);
        assert.notDeepEqual(ray.destination,pos[id]);
        assert.deepEqual(hitReactions({layer:ray,playAt:1000,targetIds:targets}),[]);
        assert(!pill(id,icy?"speed-reduced":"witch-bolt-link"));
        continue;
      }
      assert.deepEqual(ray.destination,pos[id]);
      assert.deepEqual(ray.struck,[id]);
      assert.equal(second.delay,icy?7000/30:300);
      if (icy) {
        const slow = pill(id,"speed-reduced");
        assert.equal(slow.mechanics.movement.addMeters,-3);
        assert.equal(slow.expiry.actorId,"a");
        assert(!second.persistent);
      } else {
        links.push(id);
        assert(pill(id,"witch-bolt-link"));
        assert(second.tether && second.forward && second.persistent);
        assert.deepEqual(second.destination,pos[id]);
      }
    }
    if (spellId!==bolt) continue;
    const live = read(bolt);
    assert.equal(live.length,links.length?1:0);
    if (!links.length) continue;
    const [instance] = live;
    assert.deepEqual(instance.targetIds,links);
    const restored = replay(instance);
    assert.deepEqual(who(restored),links);
    assert.deepEqual(names(restored),links.map(()=>"e-witch-tether-A"));
    const end = build(instance,"end");
    assert.deepEqual(who(end.layers),links);
    assert.deepEqual(names(end.layers),links.map(()=>"e-witch-sever-A"));
  }
});

test("one committed pulse reaches every live link, once, and leaves each bond in place", async()=>{
  for(const rows of [[hit,crit],[miss,hit],[hit,miss]]) {
    await setup();
    await cast(bolt,...rows);
    await turn(2);
    const [instance] = read(bolt);
    const ids = instance.targetIds;
    if (ids.length===2) await assert.rejects(pulse(["b"]),/target-required-effect-missing/);
    assert.equal(received.length,0);
    const result = await pulse(ids);
    assert.equal(result.status,"applied");
    assert.equal(received.length,1);
    const [event] = received;
    assert.deepEqual(event.targetIds,ids);
    assert.deepEqual(who(event.layers),ids);
    assert.deepEqual(names(event.layers),ids.map(()=>"e-witch-pulse-A"));
    for (const layer of event.layers) {
      assert(!layer.persistent);
      assert.deepEqual(layer.source,pos.a);
      assert.deepEqual(layer.destination,pos[layer.targetId]);
      assert.deepEqual(layer.struck,[layer.targetId]);
    }
    assert((await pulse(ids)).duplicate);
    assert.equal(received.length,1);
    assert.deepEqual(read(bolt),[instance]);
    assert.deepEqual([meta("b").hp,meta("c").hp],rows.map(r=>r===miss?30:30-r.damage-5));
  }
});

test("a failed cast or repeat cannot show a link or pulse",async()=>{
  await setup();
  failNextWrite();
  assert.equal((await cast(bolt,hit,hit)).status,"failed");
  assert.deepEqual(sent,[]);
  assert.deepEqual(read(bolt),[]);
  await setup();
  await cast(bolt,hit,hit);
  await turn(2);
  failNextWrite();
  await assert.rejects(pulse(["b","c"]),/injected SDK failure/);
  assert.deepEqual(received,[]);
  assert.deepEqual([meta("b").hp,meta("c").hp],[24,24]);
});

test("no invented impact, target, bond, or attack without the committed facts",()=>{
  const params = {spellId:bolt,casterId,targetIds:["b","c"]};
  const only = build({...params,facts:{outcomes:{b:"failed"},applied:[]}});
  assert.deepEqual(who(only.layers),["b"]);
  assert.deepEqual(names(only.layers),["e-witch-ignition-A"]);
  const miss = build({...params,facts:{outcomes:{b:"immune"}}});
  assert.deepEqual(names(miss.layers),["e-witch-ignition-A"]);
  assert.deepEqual(miss.layers,build({...params,facts:{outcomes:{b:"passed"}}}).layers);
  assert(!build({...params,facts:{outcomes:{b:"pending"}}})?.layers?.length);
  assert(!build({...params,spellId:frost,facts:{outcomes:{}}})?.layers?.length);
  const pulse = {actionId:"witch-bolt-repeat",instanceId};
  assert.equal(elementAction(pulse),null);
  assert.equal(elementAction({...pulse,targetIds:["a","b","c"]}),null);
  const boltAction = {actionId:"storm-sphere-lightning",instanceId,targetIds:["b"]};
  assert.equal(elementAction(boltAction),null);
  assert.equal(elementAction({...boltAction,attackOutcome:"pending"}),null);
  assert.equal(elementAction({...boltAction,attackOutcome:"hit",instanceId:""}),null);
});

test("the cone is a single action; the aura and mantle survive both saves and rehydrate alone",async()=>{
  const group = await seed(vest);
  const [instance] = read(vest);
  const first = build(instance);
  assert.deepEqual(names(first.layers),["e-ice-aura-grows-A","e-ice-aura-A","e-ice-mantle-grows-A","e-ice-mantle-A"]);
  assert(first.layers.every(layer=>layer.attachedTo==="caster"));
  const value = await active(vest,"ice-investiture-cone",group,{targetIds:["b","c"],
    outcomes:{b:"failed",c:"passed"},placement:cone,damageRoll:10});
  assert.equal(value.status,"applied");
  assert.deepEqual([meta("b").hp,meta("c").hp],[20,25]);
  const slow = pill("b","ice-investiture-slow");
  assert.equal(slow.mechanics.movement.multiplier,.5);
  assert.equal(slow.expiry.actorId,"a");
  assert(!pill("c","ice-investiture-slow"));
  assert.equal(received.length,1);
  const [{layers}] = received;
  assert.deepEqual(names(layers),["e-vest-cone-A"]);
  const [layer] = layers;
  assert.deepEqual(layer.center,cone.start);
  assert.equal(layer.rotation,0);
  assert.deepEqual(layer.struck,["b","c"]);
  assert(!layer.persistent);
  assert.deepEqual(names(replay(read(vest)[0])),["e-ice-aura-A","e-ice-mantle-A"]);
});

test("the sphere's bonus bolt originates at the zone and distinguishes a miss, hit and critical hit",async()=>{
  for (const outcome of ["miss","hit","critical"]) {
    const group = await seed(storm);
    const before = read(storm)[0];
    const damageRoll = outcome==="miss"?0:outcome==="hit"?9:15;
    const value = await active(storm,"storm-sphere-lightning",group,{targetIds:["b"],attackOutcome:outcome,damageRoll});
    assert.equal(value.status,"applied");
    assert.equal(meta("b").hp,30-damageRoll);
    assert.equal(received.length,1);
    const [{layers,zoneId}] = received;
    assert.equal(zoneId,zoneItemId);
    assert.deepEqual(names(layers),["e-storm-squall-A"]);
    const [ray] = layers;
    assert.equal(ray.targetId,"b");
    assert.deepEqual(ray.source,pos.root);
    assert(!ray.persistent);
    if (outcome==="miss") {
      assert.notDeepEqual(ray.destination,pos.b);
      assert(ray.quiet);
      assert.deepEqual(hitReactions({layer:ray,playAt:1000,targetIds:["b"]}),[]);
    } else {
      assert.deepEqual(ray.struck,["b"]);
      assert.deepEqual(ray.destination,pos.b);
    }
    assert.deepEqual(read(storm),[before]);
    assert.deepEqual(names(replay(before)),["e-storm-sphere-A"]);
  }
});

test("ending one bond releases only its target, then the remaining link can pulse and close",async()=>{
  await setup();
  await cast(bolt,hit,crit);
  await turn(2);
  const [instance]=read(bolt);
  const close=partial=>apply([{type:partial?"concentration:break-targets":"concentration:break",
    casterIds:["a"],reference:instance.lifecycleId,...(partial?{targetIds:["b"]}:{}),reason:"manual"}],
    {commandId:"close-"+partial,kind:"spell",targetIds:["b","c"]});
  assert.equal((await close(true)).status,"applied");
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(received.length,1);
  assert(received[0].partial);
  assert.deepEqual(received[0].targetIds,["b"]);
  assert.deepEqual(names(received[0].layers),["e-witch-sever-A"]);
  assert.deepEqual(who(replay(read(bolt)[0])),["c"]);
  assert.equal((await pulse(["c"])).status,"applied");
  assert.deepEqual([meta("b").hp,meta("c").hp],[24,13]);
  assert.equal((await close(false)).status,"applied");
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(received.map(v=>[v.mode,v.targetIds,names(v.layers)]),[
    ["end",["b"],["e-witch-sever-A"]],["start",["c"],["e-witch-pulse-A"]],["end",["c"],["e-witch-sever-A"]]]);
  assert.deepEqual(read(bolt),[]);
});

test("a public ray carries no recipient, trajectory or impact from a second hidden creature",async()=>{
  for (const id of [frost,bolt]) for(const veil of ["b","c"]) {
    await setup();
    await cast(id,hit,miss);
    const castEvent = build(sent[0]);
    const hidden = items.find(t=>t.id===veil);
    hidden.visible = false;
    const visibleId = veil==="b"?"c":"b";
    const publicView = publicRays(castEvent,items);
    assert.deepEqual(publicView.targetIds,[visibleId]);
    assert.deepEqual(names(publicView.layers),visibleId==="c"
      ?[id===frost?"e-frost-ray-A":"e-witch-ignition-A"]
      :id===frost?["e-frost-ray-A","e-frost-etch-A"]:["e-witch-ignition-A","e-witch-tether-A"]);
    assert(publicView.layers.every(l=>l.targetId===visibleId&&!l.struck?.includes(veil)));
    assert.deepEqual(castEvent.targetIds,["b","c"]);
    items.find(t=>t.id==="a").visible=false;
    assert.equal(publicRays(castEvent,items),null);
  }
});

test("the cantrip console and spell panel agree on a miss, hit and critical hit",async()=>{
  const {createPcAttackRuntime}=await import("../src/pcAttackExecution.js");
  for (const row of [miss,hit,crit]) {
    await setup();
    meta("a").initiativeCard.spellbook={spellIds:[frost]};
    const actionId="book-attack:cantrip";
    const runtime=createPcAttackRuntime({api:sdk,postDamage:async()=>[],refreshLabels:async()=>[]});
    const p=await runtime.getPcAttackPresentation("a",actionId);
    const command={sourceId:"a",targetId:"b",actionId,spellId:frost,sceneIdentity:p.sceneIdentity,
      expectedAction:p.action,expectedDefenses:{},outcome:row.outcome,
      componentAmounts:row.damage?{c1:row.damage}:{},attackInstanceId:"ray-"+row.outcome};
    assert.equal((await runtime.executePcAttack(command)).status,"applied");
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(meta("b").hp,30-(row.damage||0));
    assert.equal(!!pill("b","speed-reduced"),row!==miss);
    assert.equal(received.length,1);
    const [{layers}] = received;
    assert.deepEqual(names(layers),row===miss?["e-frost-ray-A"]:["e-frost-ray-A","e-frost-etch-A"]);
    assert.equal(!!layers[0].quiet,row===miss);
    assert(layers.every(l=>l.targetId==="b"&&!l.persistent));
  }
});
