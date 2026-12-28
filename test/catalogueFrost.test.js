import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { buildSpellCausality } from "../src/combatLogCausalityCore.js";
import { buildMatchedVisualEvent, matchedVisualLayerPlan } from "../src/embersMatchedVisualCore.js";
import { activeMatchedVisualLifecycles, rehydrationLayers } from "../src/embersVisualRehydrationCore.js";
import { visualAudience } from "../src/visualAudience.js";
import { flightPose, flightPath } from "../src/flight.js";
import { frostId as spellId } from "../src/catalogueFrost.js";
import { frostChanges, frostDeposit, frostObserver, heldFrost, holdsFrost, launchedFrost } from "../src/catalogueFrostFacts.js";
import { frostPanel } from "../src/catalogueFrostPanel.js";
import { GROUND, groundPatch, groundRemains, eraseGround } from "../src/catalogueGround.js";

const casterId="maga", friend="mira", foe="ogre", instanceId="globo-1";
const at = (id,x) => ({ id, center:{x,y:75}, diameter:150 });
const people=[at(casterId,75),at(friend,375),at(foe,525)];
const center={ x:975,y:75 };
const preview={ type:"circle", start:center, end:{x:2775,y:75},dpi:150 };
const context={ spellId,casterId,preview,eventId:instanceId,lifecycleId:instanceId,targetIds:[foe] };
const command = (later=true) => ({ commandId:"ultima",spell:{ casterId,spellId,phase:later?"resolve":"cast" },
  source:later?{kind:"prepared-resolution",parentInstanceId:instanceId}:{kind:"cast"},
  placement:{status:"confirmed",preview} });
const globe = (holder) => ({ instanceId,spellId,casterId,castContext:{phase:"prepare",...(holder?{holder:{id:holder}}:{})} });
const item = (entry,ground=[]) => ({id:casterId,metadata:{[ID+"/meta"]:{[ID+"/spells"]:entry?[entry]:[],[GROUND]:ground}}});
const commit = (before,after) => ({ status:"applied",commandId:"uno",changes:[{ id:casterId,
  before:{spells:before?[before]:[]},after:{spells:after?[after]:[]} }] });
const history = (transfer=false) => ({causality:buildSpellCausality({spellId,casterId,instanceId,phase:"prepare",
  eventType:transfer?"active-action":"prepare",...(transfer?{action:{id:"freezing-sphere-hand-over"}}:{})})});
const build = (e, actors=people) => buildMatchedVisualEvent({ ...e,sceneDpi:150,
  caster:actors.find(a=>a.id===casterId),targets:actors.filter(a=>e.targetIds.includes(a.id)) });
const clips = e => (e?.layers || []).map(l=>l.effect.asset.split("/").pop());
const live = (items,currentRound=1) => activeMatchedVisualLifecycles(items,{currentRound,isSpellVisual:id=>id===spellId});
const plan = l => matchedVisualLayerPlan(l,150);
const frame = f => f*1000/30;
const water = { casterId,phase:"resolve",of:instanceId,...center };
const turn = { round:4,order:[casterId,friend,foe],current:0 };

test("Mano iniziale solo per Trattieni il globo effettivamente applicato",()=>{
  const delta=commit(null,globe());
  const [event]=frostChanges(delta,history());
  assert.deepEqual(event.targetIds,[casterId]);
  assert.notEqual(event.eventId,instanceId);
  const scene=build(event);
  assert.deepEqual(clips(scene),["e-frost-held-A.webm"]);
  const [orb]=scene.layers;
  assert.equal(orb.attachedTo,"target");
  assert.equal(orb.targetId,casterId);
  assert.equal(orb.persistent,true);
  assert.deepEqual(orb.shift,{x:72,y:-18});
  assert.equal(orb.delay,frame(2));
  assert.equal(orb.effect.fadeInMs,frame(7));
  assert.equal(plan(orb).duration,1600);
  assert.equal(holdsFrost([item(globe())],orb.frost),true);
  assert.equal(holdsFrost([item(globe(friend))],orb.frost),false);
  assert.equal(holdsFrost([item(null)],orb.frost),false);
  assert.equal(build({ ...context,preview:null }),null);
  for (const bad of [{...delta,status:"failed"},{...delta,duplicate:true},commit(globe(),globe()),commit(globe(),null)])
    assert.deepEqual(frostChanges(bad,history()),[]);
  const ready={...globe(),castContext:{phase:"prepare",readied:true}};
  assert.deepEqual(frostChanges(commit(null,ready),history()),[]);
  assert.deepEqual(live([item(ready)]),[]);
  assert.equal(heldFrost({...globe(),casterId:friend},casterId),undefined);
});

test("Consegna in quindici fotogrammi, ricezione e ritorno al mago",()=>{
  const [send,receive]=frostChanges(commit(globe(),globe(friend)),history(true));
  assert.notEqual(send.lifecycleId,receive.lifecycleId);
  const [path]=build(send).layers;
  assert.equal(path.persistent,false);
  assert.equal(path.oneShot,true);
  assert.equal(plan(path).duration,frame(15));
  assert.deepEqual(flightPose(path.flight,0),{x:147,y:57,rotation:0});
  assert.deepEqual(flightPose(path.flight,125),{x:171.375,y:57,rotation:0});
  assert.deepEqual(flightPose(path.flight,500),{x:303,y:57,rotation:0});
  assert.deepEqual(flightPath(path.flight).path.at(-1),{x:156,y:0,rotation:0});
  const [arrive]=build(receive).layers;
  assert.equal(arrive.targetId,friend);
  assert.equal(arrive.delay,frame(15));
  assert.equal(arrive.effect.fadeInMs,0);
  assert.deepEqual(arrive.shift,{x:-72,y:-18});
  const [back,recover]=frostChanges(commit(globe(friend),globe()),history(true));
  assert.equal(recover.facts.holder,casterId);
  assert.deepEqual(build(back).layers[0].flight.to,path.flight.from);
  assert.deepEqual(frostChanges(commit(globe(),globe()),history(true)),[]);
  assert.deepEqual(frostChanges(commit(globe(),globe(friend)),history()),[]);
  assert.deepEqual(frostChanges(commit(globe(friend),null),history(true)),[]);
});

test("Il passaggio non rivela il detentore precedente nascosto e la ripresa non ripete la consegna",()=>{
  const [send,receive]=frostChanges(commit(globe(friend),globe(foe)),history(true));
  const items=[item(globe(foe)),{id:friend,visible:false},{id:foe}];
  const audience=e=>visualAudience({},build(e),items).remote;
  assert.equal(audience(send),null);
  assert.ok(audience(receive));
  items[2].visible=false;
  assert.equal(audience(receive),null);
  const [held]=live(items);
  assert.deepEqual(held.targetIds,[foe]);
  assert.equal(held.facts.restoring,true);
  const [loop]=rehydrationLayers(build(held).layers);
  assert.equal(loop.delay,0);
  assert.equal(loop.targetId,foe);
  assert.deepEqual(rehydrationLayers(build(held).layers,{shown:[loop]}),[]);
  assert.equal(build(send,people.filter(p=>p.id!==friend)),null);
  const observer=frostObserver();
  assert.ok(observer.observe(items,1));
  assert.equal(observer.observe(items,1),false);
  const old=new Map([[held.lifecycleId,[{attachmentId:friend}]]]);
  assert.deepEqual(observer.reconcile([held],old),[{id:held.lifecycleId,refresh:true}]);
  assert.deepEqual(observer.reconcile(live([item(globe(friend))]),old),[]);
  assert.deepEqual(observer.reconcile([],old),[{id:held.lifecycleId,refresh:false}]);
});

test("Unico scoppio dal detentore al commit. Il lanciatore del globo non è una vittima aggiuntiva",()=>{
  const cmd=command();
  cmd.spell.castContext={holder:{id:foe}};
  const event=launchedFrost(context,cmd,commit(globe(friend),null),false);
  assert.notEqual(event.eventId,instanceId);
  const scene=build(event);
  assert.deepEqual(clips(scene),["e-pearl-A.webm","e-pressure-A.webm"]);
  const [shot,burst]=scene.layers;
  assert.deepEqual(shot.flight.from,{x:303,y:57});
  assert.deepEqual(shot.flight.to,center);
  assert.equal(shot.flight.ms,400);
  assert.equal(burst.delay,400);
  assert.deepEqual(burst.struck,[foe]);
  assert.deepEqual(burst.center,center);
  assert.equal(plan(burst).height/32,32);
  assert.equal(visualAudience({},scene,[{id:casterId},{id:friend,visible:false},{id:foe}]).remote,null);
  assert.equal(build(event,people.filter(p=>p.id!==friend)),null);
  const direct=launchedFrost(context,command(false),null,false);
  assert.deepEqual(build(direct).layers[0].flight.from,people[0].center);
  assert.deepEqual(clips(build(direct)),["e-pearl-A.webm","e-pressure-A.webm"]);
  assert.equal(build({...direct,mode:"end"}).layers.length,0);
});

test("Una cancellazione, una replica o una risoluzione senza rimozione non autorizzano il lancio",()=>{
  const cmd=command(), change=commit(globe(friend),null);
  for (const bad of [null,{...change,duplicate:true},{...change,status:"failed"},commit(null,null),
    commit(globe(friend),globe(friend)),commit({...globe(),instanceId:"altro"},null),
    commit({...globe(),castContext:{phase:"prepare",holder:{}}},null)])
    assert.equal(launchedFrost(context,cmd,bad,false),null);
  for (const bad of [{...cmd,placement:null},{...cmd,source:{kind:"cancel"}},
    {...cmd,source:{kind:"prepared-resolution",parentInstanceId:"altro"}},
    {...cmd,placement:{...cmd.placement,status:"pending"}}])
    assert.equal(launchedFrost(context,bad,change,false),null);
});

test("Solo la conferma di acqua al centro esatto produce una lastra persistente con vita propria",()=>{
  const cmd=command(), change=commit(globe(friend),null);
  for (const bad of [null,{...water,x:0},{...water,of:"altro"},{...water,casterId:foe},{...water,phase:"cast"}])
    assert.equal(frostDeposit(cmd,context,bad,turn),undefined);
  assert.equal(groundPatch(item(),context,"water"),undefined);
  const frost=frostDeposit(cmd,context,water,turn);
  assert.notEqual(frost.lifecycleId,instanceId);
  const patch=groundPatch(item(),frost,"water");
  assert.deepEqual(Object.keys(patch.fields),[GROUND]);
  const stored=item(null,patch.fields[GROUND].value);
  assert.equal(groundPatch(stored,frost,"water"),undefined);
  const event=launchedFrost(context,cmd,change,true);
  assert.equal(event.lifecycleId,frost.lifecycleId);
  const scene=build(event);
  assert.deepEqual(clips(scene),["e-pearl-A.webm","e-pressure-A.webm","e-frost-lake-grows-A.webm","e-frost-lake-A.webm"]);
  const [, ,grow,cycle]=scene.layers;
  assert.equal(grow.delay,frame(12));
  assert.equal(plan(grow).duration,frame(25));
  assert.equal(cycle.delay,frame(37));
  assert.equal(plan(cycle).duration,frame(60));
  assert.equal(plan(cycle).height/cycle.effect.dpi,8);
  assert.equal(cycle.layer,"DRAWING");
  assert.equal(cycle.deposit,true);
  assert.equal(cycle.persistent,true);
  const [restored]=live([stored],13);
  assert.deepEqual(clips(build(restored)),["e-frost-lake-A.webm"]);
  assert.deepEqual(rehydrationLayers(build(restored).layers)[0].center,center);
  assert.equal(eraseGround(stored,frost.lifecycleId,0),undefined);
  assert.equal(eraseGround(stored,frost.lifecycleId).fields[GROUND].mode,"delete");
  const watch=frostObserver();
  watch.observe([stored],1);
  watch.tick(turn);
  const shown=new Map([[frost.lifecycleId,[cycle]]]);
  assert.deepEqual(watch.reconcile([restored],shown),[]);
  assert.equal(watch.tick({round:14}),true);
  assert.deepEqual(live([stored],14),[]);
  assert.deepEqual(watch.reconcile([],shown),[{id:frost.lifecycleId,refresh:false}]);
  assert.deepEqual(live([stored],3),[]);
  assert.equal(groundRemains(stored,4).length,1);
});

test("Il centro confermato vale anche con area vuota. Fuori iniziativa la lastra si rimuove a mano",()=>{
  const cmd=command(false);
  const area={...context,targetIds:[]};
  const lake=frostDeposit(cmd,area,{...water,phase:"cast",of:""}, {round:1,order:[]});
  const patch=groundPatch(item(),lake,"water");
  const [sheet]=live([item(null,patch.fields[GROUND].value)],70);
  assert.ok(sheet?.facts?.lake);
  const event=launchedFrost(area,cmd,null,true);
  assert.equal(build(event).layers[1].struck,undefined);
  assert.deepEqual(sheet.targetIds,[]);
});

test("L'opzione visiva non sopravvive a cambio di posa, di fase o a un secondo invio",()=>{
  let input;
  const panel=frostPanel({createElement:tag=>tag==="input" ? (input={}) : {append(){}}},
    {querySelector:()=>({after(){}})});
  const session={casterId,phase:"resolve",activeConcentration:{instanceId},placement:{confirmed:true,preview}};
  const state={contract:{spell:{id:spellId}},session};
  const choose=()=>{panel.render(state);assert.equal(input.checked,false);input.checked=true;input.onchange()};
  panel.render(state);
  assert.equal(panel.consume(state),null);
  choose();
  assert.equal(panel.consume(state).of,instanceId);
  assert.equal(panel.consume(state),null);
  choose();
  session.placement.requestId="nuova";
  assert.equal(panel.consume(state),null);
  choose();
  session.phase="prepare";
  assert.equal(panel.consume(state),null);
});
