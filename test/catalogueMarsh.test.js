import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ID } from "../src/constants.js";
import { getSpellAreaRules } from "../src/spellAreaRules.js";
import { zoneTriggerNoticesFromActivation } from "../src/zoneTriggerNoticeCore.js";
import { buildReminderResolutionPlan } from "../src/reminderResolutionCore.js";
import { visualHpWrite } from "../src/catalogueFacts.js";
import { ebony, mire, marshScores, marshLayers } from "../src/catalogueMarsh.js";
import { marshHolds, marshLifecycles, marshGripLive, marshPanel, marshReminder } from "../src/catalogueMarshFacts.js";
import { marshObserver, mirePosition } from "../src/catalogueMarshPlayback.js";
import { zoneVisualMetadata, zoneRootVisual, EMBERS_ZONE_VISUAL_KEY,
  activeMatchedVisualLifecycles, rehydrationLayers } from "../src/embersVisualRehydrationCore.js";
import { compileDirections } from "../src/spellDirection.js";
import { matchedVisualLayerPlan, isMatchedSpellVisualSpell, buildMatchedVisualEvent,
  matchedVisualAssetUrls } from "../src/embersMatchedVisualCore.js";
import { prepareLocalGesture } from "../src/catalogueGesturesPlayback.js";
import { reminderVisual } from "../src/partySecondary.js";
import { animationClipArea } from "../src/areaWallsCore.js";

const meta = ID + "/meta", marker = ID + "/spellStaticZone";
const point = (x,y) => ({x,y});
const parent = "parent", actor = "beast", caster = "mage", zoneId = "zone";
const area = { spellId:ebony, casterId:caster, instanceId:parent, role:"root" };
const fixture = (kind = "save-on-entry", outcome = "failed", pills = [], extra = []) => {
  const triggerId = ebony + "-" + kind;
  const trigger = getSpellAreaRules(ebony).flatMap(r => r.zonePolicy?.triggers || []).find(t => t.id === triggerId);
  const a = { ...trigger, ...area, triggerId, id:"hit", zoneItemId:zoneId, targetIds:[actor,...extra] };
  const root = { id:zoneId, metadata:{ [marker]:{ ...area, triggerRuntime:{ pending:[a] } } } };
  const enemy = id => ({ id, name:id, metadata:{ [meta]:{ hp:30, hpMax:30, conditions:{ instances:pills } } } });
  const items = [{ id:caster, name:"Maga", metadata:{ [meta]:{ initiativeCard:{ spellSaveDC:15 } } } },
    root,enemy(actor),...extra.map(enemy)];
  const notices = zoneTriggerNoticesFromActivation(a,new Map(items.map(item => [item.id,item])));
  const notice = notices[0];
  const plan = buildReminderResolutionPlan({ notice, items, outcome, damageRoll:9 });
  return { notice, plan, items, notices, a };
};

const {effects} = compileDirections(marshScores);
function layers(id,args = {}) {
  return marshLayers({ score:marshScores.find(row => row.id===id), effects, mode:"start", casterId:caster,
    targets:[{ id:actor, center:point(90,240) }], placement:point(450,360), zoneId, dpi:150, ...args });
}
const key = layer => layer.effect.asset.split("/").at(-1).slice(0,-5);
function mutation({ plan, items }, overrides = {}) {
  const operation = plan.operations.find(op => op.type==="condition:add");
  const conditions = items[2].metadata[meta].conditions.instances;
  const applied = operation && { ...operation.options, id:"new", active:true, condition:operation.conditionName };
  const change = { ...visualHpWrite(actor,{hp:30},{hp:plan.hpChange?.after ?? 30}),
    before:{conditions}, after:{ conditions:applied ? [...conditions,applied] : conditions }, ...overrides };
  return { status:"applied", committed:true, changes:[change] };
}
function cue(f,m = mutation(f)) { return marshReminder(f.notice,f.plan,f.items,m); }

test("the public catalogue routes both fields to local VP9 files, including the Owlbear transition",()=>{
  const assets = new Set();
  for (const id of [mire,ebony]) {
    assert(isMatchedSpellVisualSpell(id));
    const preview={ type:id===mire?"circle":"square", start:point(150,150), end:point(750,750), dpi:150 };
    const params={ spellId:id, casterId:caster, lifecycleId:parent, preview, zoneId, eventId:parent };
    const start=buildMatchedVisualEvent(params);
    for (const layer of start.layers) {
      assert.deepEqual(layer.center,id===mire?preview.start:point(450,450));
      assets.add(layer.effect.asset);
      if (layer.offsetMs) {
        const item={image:{url:layer.effect.asset}};
        prepareLocalGesture(item,layer);
        assert.equal(item.image.url,layer.effect.asset+"#t="+layer.offsetMs/1000);
      }
    }
    assert.equal(buildMatchedVisualEvent({...params,zoneId:""}),null);
    assert.equal(buildMatchedVisualEvent({...params,preview:null}),null);
    assert.deepEqual(buildMatchedVisualEvent({...params,mode:"end"}).layers,[]);
  }
  const f=fixture(), m=mutation(f);
  const response=reminderVisual(f.notice,f.plan,f.items,m);
  assert.deepEqual(response,cue(f,m));
  const scene={targets:[{id:actor,center:point(240,450),diameter:150}],sceneDpi:150};
  for (const layer of buildMatchedVisualEvent({...scene,...response}).layers) assets.add(layer.effect.asset);
  assert.equal(assets.size,5);
  for (const asset of assets) {
    assert.match(asset,/^\/vfx\/s-marsh-[a-z-]+-A\.webm$/);
    assert(readFileSync(new URL("../public"+asset,import.meta.url)).includes(Buffer.from("V_VP9")));
  }
  assert(!matchedVisualAssetUrls().some(url=>/cloudkill|black[_-]?tentacles/i.test(url)));
});

test("scene recovery reads a translated field and a linked condition, never a repeated impact",()=>{
  const f=fixture(), m=mutation(f), held=m.changes[0].after.conditions;
  f.items[2].metadata[meta].conditions={instances:held};
  const owner=f.items[1];
  owner.position=point(300,-150);
  owner.metadata[EMBERS_ZONE_VISUAL_KEY]=zoneVisualMetadata({ preview:{
    type:"square",start:point(150,150),end:point(750,750),dpi:150 },zonePosition:point(0,0) });
  const options={zoneMetaKey:marker,isSpellVisual:isMatchedSpellVisualSpell};
  const restored=()=>activeMatchedVisualLifecycles(f.items,options).flatMap(entry=>{
    const event=buildMatchedVisualEvent({ ...entry,targets:entry.targetIds.length
      ? [{id:actor,center:point(240,450),diameter:150}] : [],sceneDpi:150 });
    return rehydrationLayers(event.layers,{hasPreview:!!entry.preview});
  });
  const [floor,grip,...remaining]=restored();
  assert.equal(key(floor),"s-marsh-ebony-A");
  assert.deepEqual(floor.center,point(750,300));
  assert.equal(key(grip),"s-marsh-bind-A");
  assert.equal(grip.targetId,actor);
  assert.equal(remaining.length,0);
  held[0].active=false;
  assert.deepEqual(restored().map(key),["s-marsh-ebony-A"]);
  held[0].active=true;
  f.items.splice(1,1);
  assert.deepEqual(restored(),[]);
});

test("two committed fields keep their square padding, grid scale and separate clocks",() => {
  const [a] = layers(mire), [b,c] = layers(ebony);
  assert.deepEqual([a,b,c].map(key),["s-marsh-mire-A","s-marsh-ebony-entry-A","s-marsh-ebony-A"]);
  for (const [layer,cells] of [[a,10],[b,6],[c,6]]) {
    const plan = matchedVisualLayerPlan(layer,150);
    assert.equal(plan.width / layer.effect.dpi * plan.scale,cells);
    assert.deepEqual(plan.position,point(450,360));
    assert.equal(layer.layer,"DRAWING");
    assert.equal(layer.attachedTo,"zone");
    assert(!layer.targetId);
  }
  assert.equal(18 * 1000 / 30,a.effect.fadeInMs);
  assert.equal(21 * 1000 / 30,a.fadeOutMs);
  assert(a.persistent && a.drift);
  assert(!c.drift && b.oneShot && !b.effect.fadeInMs);
  assert(c.persistent && c.offsetMs === c.delay && c.delay === matchedVisualLayerPlan(b,150).duration);
  assert.equal(animationClipArea(a,mire).block,"spread");
  assert.equal(animationClipArea(b,ebony).block,"movement");
  const metric = layers(ebony,{ gridScale:{ multiplier:3,unit:"m" } })[0];
  const imperial = layers(ebony,{ gridScale:{ multiplier:10,unit:"ft" } })[0];
  assert.equal(metric.radius,37.5);
  assert.equal(metric.radius,imperial.radius);
  for (const id of [mire,ebony]) {
    const [loop,...rest] = layers(id,{ facts:{ restoring:true } });
    assert(loop.persistent && !loop.delay && !rest.length);
    for (const args of [{placement:null},{zoneId:""},{mode:"end"},{casterId:""},{facts:{cue:"unrelated"}}])
      assert.deepEqual(layers(id,args),[]);
  }
});

test("an entry or a turn save can seize only its own resolved target",() => {
  for (const trigger of ["save-on-entry","save-on-turn-start"]) {
    const f = fixture(trigger,"failed",[],["bystander"]);
    assert.equal(f.plan.status,"ready");
    assert.equal(f.plan.hpChange.after,21);
    const m = mutation(f), hit = cue(f,m);
    assert(hit?.lifecycleId.startsWith("ebony:"));
    assert.deepEqual(hit.targetIds,[actor]);
    const [hold,pressure] = layers(ebony,hit);
    assert.equal(key(hold),"s-marsh-bind-A");
    assert.equal(key(pressure),"s-marsh-crush-A");
    assert.equal(hold.delay,7000/30);
    assert.equal(pressure.effect.accentMs,8000/30);
    assert(pressure.effect.order > hold.effect.order);
    assert.equal(hold.effect.fadeInMs,6000/30);
    assert.equal(hold.fadeOutMs,7000/30);
    for (const l of [pressure,hold]) {
      assert.equal(l.targetId,actor);
      assert.equal(l.attachedTo,"target");
      assert.deepEqual(l.center,point(90,240));
      assert.equal(animationClipArea(l,ebony),null);
    }
    assert(!marshGripLive(f.items,hit,hold));
    f.items[2].metadata[meta].conditions.instances=m.changes[0].after.conditions;
    assert(marshGripLive(f.items,hit,hold));
    assert(!marshGripLive(f.items,{...hit,casterId:"elsewhere"},hold));
    assert.equal(cue(f,{...m,duplicate:true}),undefined);
    assert.equal(cue(f,{...m,committed:false}),undefined);
    assert.equal(cue(f,{...m,status:"rejected"}),undefined);
    assert.equal(cue({...f,plan:{...f.plan,activationId:"wrong"}},m),undefined);
    assert.equal(cue({...f,plan:{...f.plan,sourceId:"wrong"}},m),undefined);
    assert.equal(cue(fixture(trigger,"passed")),undefined);
    assert.equal(cue(fixture(trigger,"immune")),undefined);
  }
});

test("HP and the restraint are independently confirmed, including temporary HP",() => {
  const f = fixture(), none = visualHpWrite(actor,{hp:30},{hp:30});
  const noPill = {after:{conditions:[]}};
  assert.equal(cue(f,mutation(f,{...none,...noPill})),undefined);
  assert.deepEqual(layers(ebony,cue(f,mutation(f,none))).map(key),["s-marsh-bind-A"]);
  const temp = visualHpWrite(actor,{hp:30,tempHp:9},{hp:30,tempHp:0});
  assert.deepEqual(layers(ebony,cue(f,mutation(f,{...temp,...noPill}))).map(key),["s-marsh-crush-A"]);
});

test("automatic damage compresses only the occupant restrained by this instance",() => {
  const pill = mutation(fixture()).changes[0].after.conditions[0];
  const repeat = p => fixture("restrained-damage-on-turn-start","confirmed",[p]);
  const event = cue(repeat(pill));
  assert.equal(event.persistent,false);
  assert.deepEqual(layers(ebony,event).map(key),["s-marsh-crush-A"]);
  for (const diff of [{condition:"Prono"},{effectId:"other"},{sourceId:"other"},{active:false},
    {parentEffectId:"other"},{spellId:"web"},{id:""}]) assert.equal(cue(repeat({...pill,...diff})),undefined);
  const own = repeat(pill);
  assert.equal(cue(own,mutation(own,visualHpWrite(actor,{hp:30},{hp:30}))),undefined);
});

test("trigger resolved in the area panel uses the committed recipient, never the template",() => {
  const f=fixture(), m=mutation(f);
  const plan={ spell:{id:ebony}, caster:f.items[0], spellInstanceId:parent, triggerRootItems:[f.items[1]],
    requestedZoneTrigger:f.a, entries:[{item:f.items[2]}], visualOutcomes:{[actor]:"failed"},
    command:{targeting:{targetIds:[actor,"other"]}} };
  assert.deepEqual(marshPanel(plan,m),[cue(f,m)]);
  assert.deepEqual(marshPanel({...plan,requestedZoneTrigger:null},m),[]);
  assert.deepEqual(marshPanel({...plan,visualOutcomes:{[actor]:"passed"}},m),[]);
  assert.deepEqual(marshPanel({...plan,spell:{id:mire}},m),[]);
  assert.deepEqual(marshPanel(plan,{...m,duplicate:true}),[]);
  assert.equal(marshPanel(plan,null,[visualHpWrite(actor,{hp:30},{hp:29})])[0].persistent,false);
});

test("restoration isolates each grip, releases independently and stops with the root",() => {
  const f=fixture(), m=mutation(f), held=m.changes[0].after.conditions[0];
  const second=structuredClone(f.items[2]);
  second.id="second";
  second.metadata[meta].conditions.instances=[{...held,id:"2"}];
  f.items[2].metadata[meta].conditions.instances=[held,{...held,id:"wrong",sourceId:"other"}];
  f.items.push(second);
  const ground={...area,zoneId,lifecycleId:parent,targetIds:[actor,"second"],preview:{start:point(10,30)}};
  const subject={spellId:"other",lifecycleId:"unrelated"};
  const restore=()=>marshLifecycles([ground,subject],f.items,marker,()=>true);
  const [areaEntry,extra,first,other]=restore();
  assert.equal(extra,subject);
  assert.deepEqual(areaEntry.targetIds,[]);
  assert.equal(first.lifecycleId,cue(f,m).lifecycleId);
  assert.notEqual(first.lifecycleId,other.lifecycleId);
  assert.deepEqual(layers(ebony,first).map(key),["s-marsh-bind-A"]);
  assert.equal(layers(ebony,first)[0].delay,0);
  const view=marshObserver({zoneKey:marker});
  assert(view.observe(f.items,1).added);
  assert(!view.observe(f.items,1).added);
  held.active=false;
  assert.deepEqual(view.observe(f.items,1).removed,[first.lifecycleId]);
  assert.deepEqual(restore(),[areaEntry,extra,other]);
  held.active=true;
  assert(view.observe(f.items,1,true).added);
  const shown=marshHolds(f.items);
  f.items.splice(1,1);
  assert.deepEqual(view.observe(f.items,1).removed,[first.lifecycleId,other.lifecycleId]);
  assert.equal(marshHolds(f.items).size,0);
  assert.equal(view.stale([extra],shown).length,2);
  assert.deepEqual(marshLifecycles([{...ground,zoneId:""}],f.items,marker,()=>true),[]);
});

test("F66–91 drift moves only the local loop, follows reversals and never animates Undo",async()=>{
  const from=point(300,600), end=point(600,600);
  const ms=25*1000/30;
  assert.deepEqual(mirePosition(from,end,ms/4),point(346.875,600));
  assert.deepEqual(mirePosition(from,end,ms),end);
  const visual=zoneVisualMetadata({ preview:{start:from,type:"circle",radius:600},zonePosition:point(0,0) });
  const owner={id:zoneId,position:point(0,0),metadata:{
    [marker]:{ ...area,spellId:mire },[EMBERS_ZONE_VISUAL_KEY]:visual }};
  const overlay={id:"local",position:from};
  const queue=[];
  let now=0,updates=0;
  const api={scene:{items:{getItems:async()=>[owner]},local:{updateItems:async(ids,fn)=>{
    assert.deepEqual(ids,["local"]);updates++;fn([overlay]);
  }}}};
  const view=marshObserver({ zoneKey:marker, place:zoneRootVisual, now:()=>now, schedule:task=>queue.push(task) });
  const stop=view.follow(api,{zoneId,lifecycleId:parent},overlay,()=>true);
  await Promise.resolve();
  const advance=async t=>{
    now=t;await Promise.resolve();
    for(const job of queue.splice(0))await job();
  };
  view.observe([owner],5);
  assert.equal(updates,0);
  owner.position=point(300,0);view.observe([owner],5);
  await advance(ms/2);
  assert.deepEqual(overlay.position,point(450,600));
  assert.deepEqual(owner.position,point(300,0));
  view.observe([owner],5);
  await advance(ms);
  assert.deepEqual(overlay.position,end);
  owner.position=point(0,0);view.observe([owner],5);
  await advance(ms*1.5);
  assert.deepEqual(overlay.position,point(450,600));
  owner.position=point(300,0);view.observe([owner],5);
  await advance(ms*3);
  assert.deepEqual(overlay.position,end);
  owner.position=point(0,0);view.observe([owner],5,true);
  assert.deepEqual(overlay.position,from);
  stop();const count=updates;
  owner.position=point(300,0);view.observe([owner],5);
  await advance(ms*5);
  assert.equal(updates,count);
  assert.deepEqual(visual.preview.start,from);
});
