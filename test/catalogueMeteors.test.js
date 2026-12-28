import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { buildMatchedVisualEvent } from "../src/embersMatchedVisualCore.js";
import { extractUndoVisualReconciliation as undo } from "../src/embersUndoVisualCore.js";
import { activeMatchedVisualLifecycles, rehydrationLayers } from "../src/embersVisualRehydrationCore.js";
import { emberTurn } from "../src/fireLayers.js";
import {
  meteors, meteorEnd, meteorObserver, missingMeteors, remainingMeteors, restoredMeteors, nearestMeteor, launchMeteor
} from "../src/catalogueMeteors.js";

const casterId="wizard", instanceId="melf-1", action={ spellId:meteors, casterId,instanceId,actionId:"melf-meteor" };
const state = (remaining,total=8,extra={}) => ({
  spells:remaining ? [{ spellId:meteors, instanceId,casterId,castContext:{uses:{key:"meteors",remaining,total}},...extra }] : [],
});
const applied = (before,after) => ({ status:"applied", changes:[{id:casterId,before,after}] });
const item = left => ({ id:casterId,metadata:{ [ID+"/meta"]:{ [ID+"/spells"]:state(left).spells } } });
const target = (x=825,y=75) => ({ type:"circle", start:{x,y}, end:{x:x+150,y}, radius:150,dpi:150 });
const build = (facts={},preview=null,mode="start") => buildMatchedVisualEvent({
  spellId:meteors, caster:{ id:casterId,center:{x:75,y:75},diameter:150 },casterId, targets:[],targetIds:[],
  eventId:"meteor",lifecycleId:instanceId,sceneDpi:150,gridScale:{multiplier:1.5,unit:"m"},facts,preview,mode,
}).layers;
const live = (remaining=7) => build({embers:remaining}).filter(l=>l.persistent)
  .map(l=>({ effectId:l.effectId,loop:true,playAt:100,turn:l.rotation,ember:l.ember,attachmentId:casterId }));
const mod = n => ((n%360)+360)%360;
const near = (x,y) => assert.ok(Math.abs(x-y)<1e-6,`${x} ≠ ${y}`);

test("Melf, prima scarica e accensioni sfalsate come in fire-family/008, anche negli slot alti",()=>{
  for (const slotLevel of [3,4,9]) {
    const layers=build({slotLevel},target(75,825));
    const loops=layers.filter(l=>l.persistent), raised=layers.filter(l=>!l.persistent && l.ember!=null);
    assert.equal(loops.length,slotLevel*2-1);
    assert.equal(raised.length,slotLevel*2);
    assert.equal(raised[0].rotation,90);
    for (const loop of loops) {
      const first=raised.find(l=>l.ember===loop.ember);
      near(loop.delay-first.delay,1000);
      assert.equal(first.rotation,loop.rotation);
      near(mod(loop.rotation-(loop.delay-1000)*.09),mod(emberTurn(loop.ember)));
    }
    const last=meteorEnd(build({},null,"end"),live(loops.length),1100,false);
    assert.equal(last.length,loops.length);
    assert.ok(last.every(l=>!l.persistent && l.rotation===emberTurn(l.ember)+90));
  }
});

test("Ogni meteora richiede un consumo reale sulla stessa istanza e sul suo titolare",()=>{
  const spent=applied(state(7),state(6));
  assert.equal(remainingMeteors(spent,action),6);
  assert.equal(remainingMeteors(applied(state(1),state(0)),action),0);
  for (const invalid of [{...spent,duplicate:true},{...spent,status:"failed"},applied(state(7),state(5)),
    applied(state(6),state(7)),applied(state(6),state(0)),applied(state(6),state(5,6)),
    applied(state(6),state(5,8,{casterId:"wrong"}))]) assert.equal(remainingMeteors(invalid,action),null);
  for (const k of ["casterId","instanceId","spellId","actionId"]) assert.equal(remainingMeteors(spent,{...action,[k]:"wrong"}),null);
  assert.deepEqual(meteorEnd(build({},null,"end"),live(1),1100,true),[]);
  assert.deepEqual(meteorEnd([],live(7),1100,false),[]);
});

test("Il dardo parte dalla brace rivolta al punto scelto e non consuma due volte al rientro",()=>{
  const entries=live(), facts={cue:"meteor",of:instanceId,embers:6};
  const [layer,burst]=build(facts,target());
  const nearest=nearestMeteor(entries,layer,1100);
  assert.equal(nearest.ember,4);
  launchMeteor(layer,nearest,1100);
  const a=(emberTurn(4)+90)*Math.PI/180;
  near(layer.flight.from.x,75+105*Math.cos(a));
  near(layer.flight.from.y,75+105*Math.sin(a));
  assert.deepEqual(layer.flight.to,burst.center);
  assert.deepEqual(layer.center,layer.flight.from);
  near(layer.flight.ms,300);
  near(burst.delay,8000/30);
  nearest.departing=true;
  assert.equal(nearestMeteor(entries,layer,1100),undefined);
  assert.deepEqual(meteorEnd(build({},null,"end"),entries,1100,false).map(e=>e.ember),[0,1,2,3,5,6]);
  const self=build(facts,target(75,75));
  assert.equal(self.length,1);
  assert.equal(self[0].of,instanceId);
  assert.equal(self[0].embers,6);
  assert.ok(!self[0].flight);
});

test("Annulla dopo più lanci ripristina solo la quantità mancante, conservando i superstiti non consecutivi",()=>{
  for (const left of [1,2,5]) {
    const before=state(left), after=state(left+1);
    const other={spellId:"bless",instanceId:"other",casterId};
    before.spells.push(other); after.spells.push(other);
    const plan=undo(applied(before,after));
    assert.deepEqual(plan.restored,[{ lifecycleId:instanceId,casterId,targetIds:[casterId],partial:true }]);
    assert.deepEqual(plan.removed,[]);
    const shown=live().slice(-left);
    const [life]=activeMatchedVisualLifecycles([item(left+1)],{isSpellVisual:id=>id===meteors});
    const layers=rehydrationLayers(build(life.facts),{shown});
    const missing=missingMeteors(life,shown);
    assert.equal(missing,1);
    const add=restoredMeteors(layers,missing,shown,1100);
    assert.equal(add.length,1);
    near(add[0].rotation,emberTurn(add[0].ember)+90);
    assert.ok(add[0].persistent && !add[0].delay);
    assert.equal(missingMeteors(life,[...shown,...add]),0);
    assert.equal(missingMeteors({...life,spellId:"bless"},shown),0);
  }
  for (const [a,b] of [[state(7),state(6)],[state(5),state(5)],[state(5),state(6,10)],
    [state(5),state(6,8,{casterId:"other"})]]) assert.deepEqual(undo(applied(a,b)).restored,[]);
});

test("Senza ricevere la traiettoria, il cliente allinea solo il numero. Annulla e cambio scena invalidano i controlli in coda",()=>{
  let checks=[], hidden=0, restored=0, loops=live(), pending=true;
  const observe=meteorObserver({schedule:fn=>checks.push(fn),pending:()=>pending,entries:()=>loops,
    leave:entry=>{entry.leaving=true;hidden++},rehydrate:()=>restored++});
  const flush=()=>checks.splice(0).forEach(check=>check());
  observe([item(7)],1); observe([item(6)],1); flush();
  assert.equal(hidden,0);
  pending=false;flush();
  assert.equal(hidden,1);
  observe([item(5)],1); observe([item(7)],1);flush();
  assert.deepEqual([hidden,restored],[1,1]);
  observe([item(4)],1); loops=[]; observe([item(5)],2); flush();
  assert.deepEqual([hidden,restored],[1,1]);
  observe([item(4)],2); observe([item(0)],2); flush();
  assert.deepEqual([hidden,restored],[1,1]);
  // Prima modifica ricevuta dopo il rientro. Il bersaglio è nascosto e
  // non è stata ricevuta alcuna traiettoria o informazione sul suo verso.
  loops=live(5); observe([item(4)],3); flush();
  assert.deepEqual([hidden,restored],[2,1]);
});
