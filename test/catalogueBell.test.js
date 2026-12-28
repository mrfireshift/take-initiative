import test from "node:test";
import assert from "node:assert/strict";
import { reset, cleanup, token, meta, sdk, items, failNextWrite, apply } from "../test-support/sharedHpHarness.js";
import { ID } from "../src/constants.js";
import { buildSpellUnifiedPanelContract, createSpellPanelSession } from "../src/spellUnifiedPanelCore.js";
import { twinContract, twinAttackSession, twinCost } from "../src/metamagicTwinned.js";
import { buildSpellUnifiedAreaCommand } from "../src/spellUnifiedAreaAdapter.js";
import { activeMatchedVisualLifecycles, rehydrationLayers } from "../src/embersVisualRehydrationCore.js";
import { buildMatchedVisualEvent, matchedVisualLayerPlan } from "../src/embersMatchedVisualCore.js";
import { hitReactions } from "../src/animationReactionCore.js";
import { publicRays } from "../src/visualAudience.js";
import { flightPose, flightPath } from "../src/flight.js";
import { holdsBeacon, attackMarkFacts, attackMarks, compactBeacon, chill } from "../src/catalogueBellFacts.js";
import { consumedAdvantagePills } from "../src/attackAdvantagePillsCore.js";
const { currentSceneEpoch } = await import("../src/sceneEpoch.js");
const { executeSpellAreaResolution } = await import("../src/spellAreaResolutionExecutor.js");

const bolt = "guiding-bolt", toll = "xanathar-rintocco-dei-morti";
const zone = ID+"/spellStaticZone", spells = ID+"/spells";
const casterId = "a";
const at = (x,y=75) => ({x,y});
const gridScale = {unit:"m",multiplier:1.5};
const bounds = center => ({center, width:150,height:150,
  min:{x:center.x-75,y:center.y-75},max:{x:center.x+75,y:center.y+75}});
const order = ["a","b","c"];
const pos = {a:at(75),b:at(375),c:at(525)};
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
const cast = async (b,c=null) => {
  const spellId = bolt;
  const ordinary = buildSpellUnifiedPanelContract({spellId,phase:"cast"});
  const contract = c ? twinContract(ordinary) : ordinary;
  const targetIds = c ? ["b","c"] : ["b"];
  const initial = createSpellPanelSession({contract,casterId,targetIds,slotLevel:contract.presentation.slot.default,
    attackOutcome:b.outcome,hpValues:{damage:b.damage||0}});
  const session = c ? twinAttackSession(initial,new Map([["b",b],["c",c]]),spellId) : initial;
  const command = buildSpellUnifiedAreaCommand({contract,session,candidateTargetIds:targetIds,
    spatialValidation:{casterDistancesMeters:{b:3,c:4.5}},source:{operationId:"test"}});
  assert(command.valid,JSON.stringify(command.errors));
  return executeSpellAreaResolution(command,{isCurrent:()=>true,syncHPVisuals:async()=>{},
    getInitiativeActorId:async()=>casterId,emitMatchedSpellVisual:async event=>sent.push(event)});
};

const {createPcAttackRuntime}=await import("../src/pcAttackExecution.js");
async function shoot(spellId,row,sourceId="a",targetId="b",key="single",runMutation=undefined){
  const actionId=spellId===bolt?"book-attack:spell":"book-attack:cantrip";
  meta(sourceId).initiativeCard={...meta("a").initiativeCard,spellbook:{spellIds:[spellId]}};
  const runtime=createPcAttackRuntime({api:sdk,runMutation,postDamage:async()=>[],refreshLabels:async()=>[]});
  const p=await runtime.getPcAttackPresentation(sourceId,actionId);
  const c={sourceId,targetId,actionId,spellId,sceneIdentity:p.sceneIdentity,expectedAction:p.action,
    expectedDefenses:{},outcome:row.outcome,componentAmounts:row.damage?{c1:row.damage}:{},
    ...(spellId===bolt?{spellCast:{castId:key+"-bolt",slotLevel:1}}:{}),attackInstanceId:key};
  const r=await runtime.executePcAttack(c);
  await new Promise(resolve=>setImmediate(resolve));
  return r;
}

const {buildSpellUnifiedLifecycleRequest}=await import("../src/spellUnifiedLifecycleAdapter.js");
const {executeSpellApplication}=await import("../src/spellApplicationExecutor.js");
async function record(ids, overrides={}) {
  const panel=buildSpellUnifiedPanelContract({spellId:toll,phase:"cast"});
  assert.equal(twinCost(panel.spell,{},panel.presentation.targeting),1);
  const contract=ids.length===2?twinContract(panel):panel;
  const session=createSpellPanelSession({contract,casterId,targetIds:ids});
  const request=buildSpellUnifiedLifecycleRequest({contract,session});
  assert.equal(request.recordOnly,true);
  const result=await executeSpellApplication({...request,sceneEpoch:currentSceneEpoch(),...overrides});
  await new Promise(resolve=>setImmediate(resolve));
  return result;
}

const dart="s-mark-dart-A", flash="s-mark-sunburst-R", beacon="s-mark-beacon-A", bell="s-mark-passing-R", skull="s-mark-blight-R";
const expire=(phase,id,round)=>apply([{type:"effects:tick-boundaries",targetIds:order,
  boundaries:[{phase,actorId:id,turnKey:round+":"+order.indexOf(id)+":"+id}]}]);
const replay = () => read(bolt).flatMap(x=>rehydrationLayers(build(x).layers,{hasPreview:false,shown:[]}));
const own = id => items.find(i=>i.id===id);
const pills = (item,attacker="a") => consumedAdvantagePills({attackerItem:own(attacker),targetItem:item,items});
const admitted = ["failed","passed"];
const strike = (l) => hitReactions({layer:l,playAt:l.delay,duration:l.duration,loop:l.persistent});

test("Dardo Tracciante · il volo di 14 frame è lineare e l'impatto coincide con l'arrivo",async()=>{
  await setup();
  pos.b=at(375,225);
  try {
    assert.equal((await cast(hit)).status,"applied");
    const {layers} = build(sent[0]);
    assert.deepEqual(names(layers),[dart,flash,beacon]);
    const [flight,burst,sign]=layers;
    const plan=matchedVisualLayerPlan(flight,150);
    assert.deepEqual(plan.position,pos.a);
    assert.deepEqual(plan.offset,{x:1,y:.5});
    assert.equal(plan.scale,1);
    assert.equal(plan.duration,600);
    const angle=Math.atan2(150,300)*180/Math.PI;
    assert.equal(plan.rotation,angle);
    assert.equal(burst.rotation,angle);
    const path=flightPath(flight.flight,plan.scale);
    assert.deepEqual(path.path.at(-1),{x:300,y:150,rotation:angle});
    assert.deepEqual(flightPose(flight.flight,path.travelMs/2),{x:225,y:150,rotation:angle});
    assert.equal(flight.effect.fadeInMs,100);
    assert.equal(flight.fadeOutMs,4000/30);
    assert.equal(sign.effect.fadeInMs,4000/30);
    assert.equal(sign.fadeOutMs,200);
    assert.equal(sign.delay,14000/30);
    assert.equal(burst.delay,400);
    assert.deepEqual(layers.flatMap(strike).map(x=>[x.tokenId,x.at]),[["b",sign.delay]]);
    assert.equal(sign.beacon,meta("b").conditions.instances[0].id);
    assert.deepEqual(names(replay()),[beacon]);
  } finally {pos.b=at(375);}
});

test("Dardo · il mancato e i danni pari a zero distinguono tiro, contatto e vantaggio reale",async()=>{
  for (const row of [miss,{outcome:"hit",damage:0}]) {
    await setup();
    await cast(row);
    const {layers}=build(sent[0]);
    assert.equal(meta("b").hp,30);
    assert.deepEqual(names(layers),row===miss?[dart]:[dart,flash,beacon]);
    assert.equal(layers.flatMap(strike).length,row===miss?0:1);
    assert.deepEqual(names(replay()),row===miss?[]:[beacon]);
  }
  const cue={spellId:bolt,targetIds:["b"],casterId};
  assert.equal(build(cue),null);
  const contact=build({...cue,facts:{outcomes:{b:"hit"},applied:["b"]}});
  assert.deepEqual(names(contact.layers),[dart,flash]);
  const md=meta("b").conditions.instances[0];
  const change={id:"b",before:{conditions:[md]},after:{conditions:[md]}};
  assert.deepEqual(attackMarkFacts([change],"x","a",new Set(["b"]),{b:"hit"},bolt).applied,[]);
});

test("Dardo Raddoppiato · gli esiti reali e i destinatari nascosti restano separati",async()=>{
  for(const rows of [[hit,miss],[miss,crit],[hit,crit],[miss,miss]]) {
    await setup();
    assert.equal((await cast(...rows)).status,"applied");
    const event=build(sent[0]);
    const recipients=["b","c"].filter((_,i)=>rows[i]!==miss);
    assert.deepEqual(who(event.layers.filter(l=>l.persistent)),recipients);
    assert.deepEqual(event.layers.flatMap(strike).map(x=>x.tokenId),recipients);
    assert.deepEqual(who(replay()),recipients);
    own("c").visible=false;
    const publicShot=publicRays(event,items);
    assert.deepEqual(publicShot.targetIds,["b"]);
    assert.deepEqual(names(publicShot.layers),rows[0]===miss?[dart]:[dart,flash,beacon]);
    assert(!JSON.stringify(publicShot.layers).includes('"targetId":"c"'));
    own("a").visible=false;
    assert.equal(publicRays(event,items),null);
  }
  await setup();
  failNextWrite();
  assert.equal((await cast(hit,crit)).status,"failed");
  assert.deepEqual(sent,[]);
  assert.deepEqual(replay(),[]);
});

test("Consumo T2 · solo la condizione autonoma di Dardo o la sua versione collegata",async()=>{
  await setup();
  await cast(hit);
  assert.equal(pills(own("b"),"c").length,1);
  const detached=structuredClone(own("b"));
  const c=detached.metadata[ID+"/meta"].conditions.instances[0];
  for (const variant of [{effectId:"other"},{spellId:"other"},{spellId:""},{active:false},{parentEffectId:"unknown"}]) {
    const item=structuredClone(detached);
    Object.assign(item.metadata[ID+"/meta"].conditions.instances[0],variant);
    assert.deepEqual(pills(item),[]);
    assert(!holdsBeacon(item,c.id));
  }
  await setup();
  await shoot(bolt,hit);
  const linked=meta("b").conditions.instances[0];
  assert.equal(linked.parentEffectId,meta("b")[spells][0].instanceId);
  assert(holdsBeacon(own("b"),linked.id));
  assert.equal(pills(own("b"))[0].instance.id,linked.id);
  delete meta("b")[spells];
  assert(!holdsBeacon(own("b"),linked.id));
  assert.deepEqual(pills(own("b")),[]);
});

test("Dardo · il TS non consuma il segno, il successivo attacco di un'altra creatura lo consuma anche a vuoto",async()=>{
  for(const via of ["panel","console"]) {
    await setup();
    if(via==="panel") await cast(hit,crit);
    else await shoot(bolt,crit);
    const [first]=replay();
    assert(holdsBeacon(own("b"),first.beacon));
    assert.deepEqual(names(via==="panel"?build(sent[0]).layers.slice(0,3):received[0].layers),[dart,flash,beacon]);
    await shoot(toll,{outcome:"passed"},"c","b","save");
    assert(holdsBeacon(own("b"),first.beacon));
    assert.equal((await shoot("ray-of-frost",miss,"c","b","swing")).status,"applied");
    assert(!holdsBeacon(own("b"),first.beacon));
    assert.deepEqual(who(replay()),via==="panel"?["c"]:[]);
  }
});

test("Dardo · entrambi i formati scadono alla fine del turno successivo del lanciatore",async()=>{
  for(const via of ["panel","console"]) {
    await setup();
    if(via==="panel") await cast(hit);
    else await shoot(bolt,hit);
    const [sign]=replay();
    for(const boundary of [["end","a",1],["end","c",1],["start","a",2]]) {
      await expire(...boundary);
      assert(holdsBeacon(own("b"),sign.beacon));
      assert.equal(replay()[0].beacon,sign.beacon);
    }
    await expire("end","a",2);
    assert(!holdsBeacon(own("b"),sign.beacon));
    assert.deepEqual(replay(),[]);
  }
});

test("Dardo · la console mostra il solo proiettile sul mancato",async()=>{
  await setup();
  await shoot(bolt,miss);
  assert.deepEqual(names(received[0].layers),[dart]);
  assert.deepEqual(replay(),[]);
});

test("Rintocco · la registrazione senza esito mostra soltanto la campana sul bersaglio scelto",async()=>{
  for(const ids of [[],["b"],["b","c"]]) {
    await setup();
    await record(ids);
    if(!ids.length) {assert.deepEqual(received,[]);continue;}
    const [event]=received;
    assert.deepEqual(names(event.layers),ids.map(()=>bell));
    assert.deepEqual(who(event.layers),ids);
    assert.deepEqual(event.layers.flatMap(strike),[]);
    assert.deepEqual(read(toll),[]);
    own("c").visible=false;
    assert.deepEqual(who(publicRays(event,items).layers),["b"]);
    assert.equal(meta("b").hp,30);
  }
});

test("Rintocco · scelta facoltativa, prevalenza degli esiti nativi e cambio di bersaglio",async()=>{
  for (const [ids,saveOutcomes,skulls] of [
    [["b","c"],{},["b"]],
    [["b","c"],{b:"passed",c:"failed"},["c"]],
    [["c","b"],{},[]],
    [["c"],{},[]],
  ]) {
    await setup();
    const cantripVisual={spellId:toll,casterId,ids:["b","c"],picks:{b:"failed",c:"passed"}};
    await record(ids,{castContext:{cantripVisual},saveOutcomes});
    const [event] = received;
    const heads=event.layers.filter(l=>names([l])[0]===skull);
    assert.deepEqual(who(heads),skulls);
    assert.equal(event.layers.length,ids.length+skulls.length);
    assert(event.layers.every(l=>[bell,skull].includes(names([l])[0])));
    assert.deepEqual([meta("b").hp,meta("c").hp],[30,30]);
    own("c").visible=false;
    const visible=publicRays(event,items);
    assert.deepEqual((visible?.layers || []).filter(l=>l.struck).flatMap(l=>l.struck),skulls.filter(id=>id==="b"));
  }
});

test("Rintocco · console, campana in entrambi gli esiti del TS, teschio R2 solo se fallito",async()=>{
  for(const outcome of admitted) {
    await setup();
    const damage=outcome==="failed"?4:0;
    await shoot(toll,{outcome,damage});
    const [{layers}] = received;
    assert.deepEqual(names(layers),damage?[bell,skull]:[bell]);
    const [knell]=layers;
    assert.equal(knell.delay,0);
    assert.equal(knell.effect.accentMs,800);
    assert.equal(knell.persistent,false);
    assert.equal(knell.attachedTo,"target");
    if (damage) {
      assert.equal(layers[1].delay,800);
      assert.equal(layers[1].effect.accentMs,400);
      assert.equal(layers[1].effect.dpi,160);
      assert.equal(layers[1].effect.variants[0].width,440);
      assert.equal(layers[1].effect.variants[0].duration,50000/30);
    }
    assert.deepEqual(layers.flatMap(strike).map(x=>[x.tokenId,x.at]),damage?[["b",1200]]:[]);
    assert.equal(meta("b").hp,30-damage);
  }
  assert.equal(build({spellId:toll,casterId,targetIds:["b"],facts:{}}),null);
});

test("Dardo · il popup riceve la conferma compatta del coordinatore e illumina il segno effettivo",async()=>{
  // Separate module state: the PC popup must go through the message channel,
  // while the background held by sharedHpHarness alone owns the coordinator.
  const popup=await import("../src/effectsMutations.js?bell-popup");
  await setup();
  const previous=globalThis.location.pathname;
  let receivedChange, clasp;
  try {
    globalThis.location.pathname="/pc-attack.html";
    await shoot(bolt,hit,"a","b","compact",async (ops,options)=>{
      const result=await popup.runEffectsMutation(ops,options);
      receivedChange=result.changes.find(c=>c.id==="b");
      return result;
    });
    await shoot(chill,hit,"a","c","cantrip",async (ops,options)=>{
      const result=await popup.runEffectsMutation(ops,options);
      clasp=result.changes.find(c=>c.id==="c");
      return result;
    });
  } finally { globalThis.location.pathname=previous; }
  const [pill]=meta("b").conditions.instances;
  const [chilled]=meta("c").conditions.instances;
  assert.equal(clasp.after,undefined);
  assert.deepEqual(clasp.attackVisual.clasp,{id:chilled.id,instanceId:chilled.parentEffectId});
  assert(!clasp.attackVisual.beacon);
  assert(!receivedChange.attackVisual.clasp);
  assert.deepEqual(attackMarkFacts([clasp],chilled.parentEffectId,"a",new Set(["c"]),{c:"hit"},chill).applied,["c"]);
  assert.equal(receivedChange.before,undefined);
  assert.equal(receivedChange.after,undefined);
  assert.deepEqual(receivedChange.attackVisual.beacon,{id:pill.id,instanceId:pill.parentEffectId});
  assert.deepEqual(names(received[0].layers),[dart,flash,beacon]);
  assert.equal(received[0].layers[2].beacon,pill.id);
  assert.deepEqual(attackMarkFacts([receivedChange],"different","a",new Set(["b"]),{b:"hit"},bolt).applied,[]);
  const after={conditions:[pill],spells:meta("b")[spells]};
  assert.equal(compactBeacon({id:"b",before:after,after}),undefined);
});

test("Segni · esclude condizioni sospese, derivate e con sorgente incoerente",async()=>{
  await setup();
  await shoot(bolt,hit);
  const pill=meta("b").conditions.instances[0], parent=meta("b")[spells];
  const suspension={id:"rage",effectId:"barbaro-ira",condition:"Ira",mechanics:{conditionImmunities:[pill.condition]}};
  assert.deepEqual(attackMarks([pill,suspension],parent,"b"),[]);
  assert.deepEqual(attackMarks([{...pill,derived:true}],parent,"b"),[]);
  assert.deepEqual(attackMarks([{...pill,sourceId:"c"}],parent,"b"),[]);
  assert.deepEqual(attackMarks([pill],parent,"c"),[]);
  assert.equal(attackMarks([pill,{...suspension,active:false}],parent,"b")[0].id,pill.id);
});
