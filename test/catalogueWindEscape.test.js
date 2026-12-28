import test from "node:test";
import assert from "node:assert/strict";
import { escapeReminder, windEscape, escapeLayers, wind, sphere, waterPill } from "../src/catalogueWindEscape.js";
import { exitsOf, waterQueue } from "../src/catalogueWindEscapeWater.js";
import { readWind } from "../src/catalogueWindEscapePanel.js";
import { escapeMotion, escapeView } from "../src/platform/vtt/portraitEscape.js";
import { directionFor } from "../src/spellDirection.js";
import { ID } from "../src/constants.js";
import { buildEffectsMutationPlan } from "../src/effectsMutationCore.js";
import { turbineRestrainedOperations } from "../src/xanatharTurbineCore.js";
import { buildReminderResolutionPlan } from "../src/reminderResolutionCore.js";
import { planEffectSaveReminderNotices } from "../src/effectSaveReminderCore.js";
const meta = ID + "/meta", zone = ID + "/spellStaticZone", instance = "zone-instance";
const casterId = "caster", targetId = "ogre";
const token = (id,x=0,y=0) => ({ id, name:id, layer:"CHARACTER", type:"IMAGE", visible:true, position:{x,y},
  spells:[], concentrations:{}, conditions:[], metadata:{[meta]:{conditions:[]}} });
const caster = token(casterId), ogre = token(targetId,150,300);
function captured() {
  const ops = turbineRestrainedOperations({targetIds:[targetId],parentEffectId:instance,sourceId:casterId,sourceName:"Caster"})
    .map(op => op.type === "condition:add" ? {...op,instanceIds:{[targetId]:"held"}} : op);
  const applied = buildEffectsMutationPlan([caster,ogre],ops);
  const conditions = applied.states.find(x => x.id === targetId).conditions;
  const items = [caster,{...ogre,metadata:{[meta]:{conditions}}}];
  const state = current => ({ order:[casterId,targetId],current,round:1 });
  const [notice] = planEffectSaveReminderNotices({items,previousInitiativeState:state(0),initiativeState:state(1),includeCurrentTurnStart:false});
  const passed = buildReminderResolutionPlan({notice,items,outcome:"passed",now:20});
  const released = buildEffectsMutationPlan(applied.states,passed.operations);
  const mutation = { status:"applied", commandId:"command", changes:released.changes };
  return { notice,items,mutation,outcome:"passed",targetId,input:{targetId,total:3,degrees:90} };
}

const from = { x:150, y:300 }, to = { x:75, y:150 };
const point = (actual,expected) => assert.ok(Math.abs(actual-expected) < .00001, actual+" vs "+expected);

function layers(spellId, facts, gridScale = {unit:"m",multiplier:1.5}) {
  const score = directionFor(spellId);
  const target = {id:targetId,center:facts.escape.expected};
  const media = score.phases[0];
  const effects = {[media.id]:{asset:media.clip+".webm"}};
  const layers = escapeLayers({score,effects,facts,gridScale,mode:"start",targets:[target],dpi:150,zoneId:"root"});
  assert.equal(layers.length,1);
  const [layer] = layers;
  assert(layer.oneShot && layer.portraitOnly && !layer.persistent && !layer.slide);
  const event = {zoneId:"root",mode:"start",spellId,casterId,targetIds:[targetId],layers};
  const input = {event,layer,clip:media.clip,layers,target};
  return {input,tracks:escapeMotion(input)};
}

test("Turbine uses the confirmed removal of the precise restraint, in a real reminder and an action",()=>{
  const args = captured();
  assert(escapeReminder(args.notice));
  const result = windEscape(args);
  assert.deepEqual(result.targetIds,[targetId]);
  assert.equal(result.spellId,wind);
  assert.equal(result.casterId,casterId);
  assert.equal(result.facts.zoneOf,instance);
  assert.equal(result.persistent,false);
  const payload = { casterId, instanceId:instance, spellId:wind, actionId:wind+"-escape" };
  assert.deepEqual(windEscape({...args,notice:null,payload}),result);
  for (const edit of [{instanceId:"other"},{actionId:"cancel"},{casterId:"other"}])
    assert.equal(windEscape({...args,notice:null,payload:{...payload,...edit}}),undefined);
  const next = structuredClone(args);
  next.notice.resolution.effect.instanceId = "different";
  assert.equal(windEscape(next),undefined);
});

test("no escape on failed check, no optional result, another token, duplicate, pending move or real teleport",()=>{
  const args = captured();
  for (const edit of [{outcome:"failed"},{outcome:"immune"},{targetId:"other"},{input:null},
    ...[{targetId:"other"},{total:2},{total:19},{total:3.5},{degrees:-1},{degrees:360},{degrees:Infinity}]
      .map(fields=>({input:{...args.input,...fields}}))]) assert.equal(windEscape({...args,...edit}),undefined);
  for (const edit of [{status:"rejected"},{duplicate:true},{historyRecovered:true},{changes:[]},
    {sideEffectsPending:[{}]},{commitResult:{sideEffectsPending:[{}]}},
    {commitResult:{sideEffectChanges:[{type:"token:teleport",id:targetId}]}},
    {plan:{preparedSideEffects:[{type:"token:move",targetId}]}}])
    assert.equal(windEscape({...args,mutation:{...args.mutation,...edit}}),undefined);
  args.mutation.changes[0].after.conditions = args.mutation.changes[0].before.conditions;
  assert.equal(windEscape(args),undefined);
});

test("Turbine checks an explicit heading and a die total, with no fallback east or zero",()=>{
  const values = [5,0];
  const box = {dataset:{windEscape:targetId}, querySelector:name=>({valueAsNumber:values[+name.includes("degrees")]})};
  const parent = {querySelector:()=>box};
  assert.deepEqual(readWind(parent,targetId),{targetId,total:5,degrees:0});
  assert.equal(readWind(parent,"other"),undefined);
  values[1] = NaN;
  assert.equal(readWind(parent,targetId),undefined);
  values[1] = 45; values[0] = NaN;
  assert.equal(readWind(parent,targetId),undefined);
});

test("Whirlwind F58–75: studio timing for a 30 ft throw east, other headings and a different scene scale",()=>{
  const {facts} = windEscape(captured());
  const {tracks} = layers(wind,facts);
  assert.equal(tracks.length,1);
  const [{id,keys}] = tracks;
  assert.equal(id,targetId);
  for (let f=0;f<=17;f++) {
    const t = f/17;
    assert.equal(keys[f][0],f);
    point(keys[f][1],900*t*t*(3-2*t));
    point(keys[f][2],0);
  }
  point(keys.at(-2)[1],900);
  assert.deepEqual(keys.at(-1),[57,0,0]);
  const left = {...facts,escape:{...facts.escape,total:4,degrees:270}};
  const west = layers(wind,left,{unit:"ft",multiplier:10}).tracks[0].keys;
  point(west[17][1],-600);
  point(west[17][2],0);
  const diagonal = {...facts,escape:{...facts.escape,total:18,degrees:45}};
  const [,,y] = layers(wind,diagonal).tracks[0].keys[17];
  point(y,-36*150*Math.SQRT1_2);
});

function waterSetup(release = true) {
  const held = {id:"held",active:true,targetId,effectId:waterPill,parentEffectId:instance};
  const conditions = release ? [held] : [];
  const root = {id:"root",metadata:{[zone]:{instanceId:instance,spellId:sphere,casterId,role:"root"}}};
  const target = {...ogre,metadata:{[meta]:{conditions:{instances:conditions}}}};
  const items = [caster,target,root];
  const free = {...ogre,position:to};
  const moved = [caster,free,root];
  const plan = {changes:release ? [{id:targetId,before:{conditions},after:{conditions:[]}}] : []};
  const command = { commandId:"command",kind:"reminder-resolution",history:{payload:{outcome:"passed"}} };
  const descriptors = [{type:"token:eject-from-zone",instanceId:instance,targetIds:[targetId]}];
  const prepared = [{id:targetId, type:"token:teleport",skipAnimation:true,preserveVisibility:true,
    beforePosition:from,afterPosition:to}];
  return {items,moved,plan,command,descriptors,prepared};
}
const exits = ({plan,command,descriptors,items,prepared}) => exitsOf(plan,command,descriptors,items,prepared);

test("only explicit ejections of an existing sphere, no placement, spill, carriage, ignored or missing write",()=>{
  const w = waterSetup();
  const [exit] = exits(w);
  assert.equal(exit.destination,"ALL");
  assert.equal(exit.data.frames,10);
  assert.equal(exits(waterSetup(false))[0].data.frames,11);
  for (const edit of [{prepared:[]},{descriptors:[]},{command:{...w.command,history:{payload:{outcome:"failed"}}}},
    {plan:{...w.plan,carriageEjections:[{targetId}]}},{items:w.items.slice(0,2)},
    {items:w.items.map(t=>t.id===targetId ? {...t,attachedTo:"carrier"} : t)},{plan:{changes:[]}},
    ...[{skipAnimation:false},{preserveVisibility:false},{afterPosition:from}].map(m=>({prepared:[{...w.prepared[0],...m}]}))])
    assert.deepEqual(exits({...w,...edit}),[]);
  for (const t of [casterId,targetId]) {
    const hidden = {...w,items:w.items.map(i=>i.id===t ? {...i,visible:false} : i)};
    assert.equal(exits(hidden)[0].destination,"LOCAL");
  }
});

function queueFixture(release=true) {
  const w = waterSetup(release), shots = [], sent = [], queue = waterQueue();
  let deliver;
  const api = {broadcast:{
    onMessage:(channel,fn)=>{deliver=fn;return ()=>{deliver=null;};},
    async sendMessage(channel,data,where) {sent.push({channel,data,where});deliver({data});},
  }};
  const scope = { now:1000,epoch:1,open:true };
  const observer = queue.listen(api,{clock:()=>scope.now, current:()=>scope.epoch,active:()=>scope.open,
    show:(args,at)=>shots.push({args,at})});
  const arm = () => queue.arm(api,w.plan,scope.now);
  observer.observe(w.items);
  queue.remember(w.plan,w.command,w.descriptors,w.items,w.prepared);
  return {...w,shots,sent,observer,scope,arm};
}

test("only an observed matching movement starts the portrait clock, never a message or the condition alone",()=>{
  for (const release of [true,false]) {
    const q = queueFixture(release);
    assert.deepEqual(q.sent,[]);
    q.arm();
    q.arm();
    assert.equal(q.sent.length,1);
    q.observer.observe([caster,ogre,q.items[2]]);
    assert.equal(q.shots.length,0);
    q.scope.now += 16;
    q.observer.observe(q.moved);
    q.observer.observe(q.moved);
    assert.equal(q.shots.length,1);
    const [{args,at}] = q.shots;
    assert.equal(at,1016);
    assert.equal(args.spellId,sphere);
    assert.deepEqual(args.targetIds,[targetId]);
    const [{keys}] = layers(sphere,args.facts).tracks;
    const duration = release ? 10 : 11;
    assert.equal(keys.length,duration+1);
    for (const [f,x,y] of keys) {
      const t = f/duration, k = 1-t*t*(3-2*t);
      point(x,(from.x-to.x)*k);
      point(y,(from.y-to.y)*k);
    }
    assert.deepEqual(keys.at(-1),[duration,0,0]);
    q.observer.stop();
  }
});

test("a stale or late delivery, another move, removal, history replay or scene switch cannot play a second exit",()=>{
  for (const pre of [q=>q.observer.observe(q.moved,{origin:"undo"}),q=>q.observer.observe(q.moved,{origin:"redo"}),
    q=>q.observer.observe([caster,{...ogre,position:{x:333,y:444}},q.items[2]]),q=>q.observer.observe(q.items.slice(0,2)),
    q=>q.scope.epoch++,q=>q.scope.now+=1800,q=>q.scope.open=false,
    q=>q.observer.observe([caster,{...q.items[1],position:to},q.items[2]])]) {
    const q = queueFixture();
    q.arm();
    pre(q);
    q.observer.observe(q.moved);
    assert.deepEqual(q.shots,[]);
    q.observer.stop();
  }
  const late = queueFixture();
  late.observer.observe(late.moved);
  late.arm();
  late.observer.observe(late.moved);
  assert.deepEqual(late.shots,[]);
  late.observer.stop();
});

test("cancel the gesture on a real move, no replay or simultaneous slide, never move the caster",()=>{
  const {input} = layers(wind,windEscape(captured()).facts);
  const {layer,event,target} = input;
  for (const edit of [{layer:{...layer,restored:true}},{layer:{...layer,persistent:true}},
    {target:{...target,id:casterId}},{event:{...event,mode:"end"}},{event:{...event,eventId:"rehydrate:cmd"}},
    {target:{...target,visible:false}},{layers:[layer,{slide:{id:targetId}}]},
    {layer:{...layer,escape:{...layer.escape,total:0}}},{clip:"s-wind-devil-A"},{layer:{...layer,portraitOnly:false}}])
    assert.deepEqual(escapeMotion({...input,...edit}),[]);
  let changed,stops=0;
  const off = escapeView.watch({scene:{items:{onChange:fn=>{changed=fn;return ()=>{changed=null;};}}}},event,layer,()=>stops++);
  const w = waterSetup();
  changed(w.items);
  assert.equal(stops,0);
  changed(w.moved);
  assert.equal(stops,1);
  off();
  assert.equal(changed,null);
});
