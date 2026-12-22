import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { reset, cleanup, token, items, meta, sdk, setRole } from "../test-support/sharedHpHarness.js";
import { ID } from "../src/constants.js";
import { rogue as R, rogueScores } from "../src/rogueScores.js";
import { flightPose, flightPath } from "../src/flight.js";
import { rogueStrikes } from "../src/rogueAttackVisual.js";

const { activateClassFeature, deactivateClassFeature, changeTrinket } = await import("../src/classFeatureRuntime.js");
const { buildMatchedVisualEvent, matchedVisualLayerPlan, EMBERS_MATCHED_VISUAL_CHANNEL } = await import("../src/embersMatchedVisualCore.js");
const { activeMatchedVisualLifecycles } = await import("../src/embersVisualRehydrationCore.js");
const { createPcAttackRuntime } = await import("../src/pcAttackExecution.js");
const { visiblePartyLayers } = await import("../src/partyView.js");
const { resolveRogueCue } = await import("../src/rogueView.js");
const { portraitPoses } = await import("../src/roguePortrait.js");
const { bladeId } = await import("../src/soulknife.js");
const turn = (current = 0, round = 1) => sdk.scene.setMetadata({ [ID+"/state"]: { order:["r","t","u"], current, round } });
const sleep = n => new Promise(resolve => setTimeout(resolve, n));
const events = [];
const send = sdk.broadcast.sendMessage;
sdk.broadcast.sendMessage = async (channel, data, options) => {
  if (channel === EMBERS_MATCHED_VISUAL_CHANNEL) events.push({ ...structuredClone(data), to: options.destination });
  return send(channel,data,options);
};
sdk.player.getId = async () => "owner";
sdk.scene.grid = { getDpi: async () => 100, getScale: async () => ({ parsed: { multiplier:5, unit:"ft" } }) };
test.after(cleanup);
const weapon = { id:"arma", kind:"attack", label:"Pugnale", range:"melee", sneakWeapon:"finesse",
  components:[{id:"c1",type:"piercing",formula:"1d4+4"}] };
async function scene(sub, current = 0, extra = {}) {
  const initiativeCard = { characterBuild: [{classId:"ladro",level:17,subclassId:"ladro-"+sub}],
    abilityModifiers:{dex:4,cha:3,int:4,wis:3}, quickActions:[weapon] };
  await reset([token("r",{attitude:"pc",inInitiative:true,initiativeCard,assignedPlayer:{id:"owner"},...extra}),
    {...token("t",{inInitiative:true,initiativeCard:{spellbook:{spellIds:["scorching-ray"]}}}),position:{x:100,y:0}},
    {...token("u",{inInitiative:true,attitude:"ally"}),position:{x:300,y:0}}]);
  await turn(current);
  events.length = 0;
}
const use = (featureId, extra = {}) => activateClassFeature({sourceId:"r",featureId,...extra});
const clips = event => event.layers.map(l => l.effect.asset.slice("/vfx/f-rogue-".length,-7));
const frames = event => event.layers.map(l => Math.round(l.delay*.03));
async function seen(spellId, mode = "start") {
  for (let i=0;i<80;i++) {
    const event=events.find(e=>e.spellId===spellId && e.mode===mode);
    if (event) return event;
    await sleep(10);
  }
  assert.fail(spellId+" "+mode+" missing, received "+JSON.stringify(events.map(e=>e.spellId)));
}
const caster={id:"r",center:{x:0,y:0},diameter:100};
const build = (spellId, facts = {}, x = 500, mode="start") => buildMatchedVisualEvent({
  spellId, casterId:"r", caster, targetIds:["t"], targets:[{id:"t",center:{x,y:0},diameter:100}], sceneDpi:100,
  preview:{type:"circle",start:{x,y:0},destination:{x,y:0},origin:caster.center}, eventId:"attack", lifecycleId:"l", mode, facts,
});
test("15 schede, 35 WebM locali e un solo stocco sulla ferita della 013", () => {
  assert.equal(rogueScores.length,15);
  const files = new Set(rogueScores.flatMap(s=>s.phases.map(p=>p.clip)));
  assert.equal(files.size,35);
  for (const file of files) {
    const data=readFileSync(new URL("../public/vfx/"+file+".webm",import.meta.url));
    assert.equal(data.subarray(0,4).toString("hex"),"1a45dfa3");
    assert.ok(data.length<1e6);
  }
  const hit=build(R.sneak,{},-100);
  assert.deepEqual(clips(hit),["incisione","stocco"]);
  assert.ok(hit.layers.every(l=>l.mirror && l.targetId==="t" && Math.round(l.effect.accentMs*.03)===16));
  const plan=matchedVisualLayerPlan(hit.layers[1],100);
  assert.equal(plan.offset.x*plan.height,400);
});
test("Armi rigide, punta sul contatto della ferita e stessa traiettoria nei due lettori", () => {
  for(const [element,contact,angle] of [["melee",40,-.54],["ranged",50,.36],["second",61,-.36]]) {
    for(const x of [-860,108,350]) {
      const hit=build(R.blades,{element,sneak:true},x);
      const [cut,weapon]=hit.layers;
      assert.equal(clips(hit)[0],"incisione");
      assert.equal(hit.layers.length,2);
      assert.equal(frames(hit)[0]+16,contact);
      const plan=matchedVisualLayerPlan(weapon,100);
      assert.equal(plan.scale,1);
      const {flight}=weapon, sign=Math.sign(x);
      const pos=flightPose(flight,contact*1000/30);
      const tip=1.27*45*Math.cos(element==="melee"?.09:.175);
      assert.ok(Math.abs(pos.x+sign*Math.cos(angle)*tip-(x+cut.shift.x-sign*.55*45))<.001);
      assert.ok(Math.abs(pos.y+Math.sin(angle)*tip-(cut.shift.y+.235*45))<.001);
      const {path}=flightPath(flight);
      assert.ok(path.length<=64);
      assert.ok(Math.abs(path[0].y-path[6].y)>1);
      const end=flightPose(flight,flight.ms);
      assert.ok(Math.abs(flight.from.x+sign*path.at(-1).x-end.x)<.001);
      assert.deepEqual(clips(build(R.blades,{element},x)).slice(-1),["impulso"]);
    }
  }
  for(const x of [100,1200,-500]) {
    const event=build(R.steal,{},x);
    assert.deepEqual(frames(event),[0,0,46]);
    assert.deepEqual(clips(event),["furto-strappo","furto-volo","furto-presa"]);
    const f=event.layers[1].flight;
    assert.equal(matchedVisualLayerPlan(event.layers[1],100).scale,1);
    assert.ok(Math.abs(flightPose(f,29*1000/30).x-x+Math.sign(x)*250)<.001);
    assert.ok(Math.abs(flightPose(f,58*1000/30).x-Math.sign(x)*250)<.001);
  }
});
test("I passi immaginati e il distacco del ritratto sono temporanei", () => {
  const [a,b]=portraitPoses("studio-ciclo",20);
  assert.ok(a[1]<0 && a[2]>0 && b[2]===0);
  const [left,right]=portraitPoses("mente-entra",14);
  assert.equal(left[0],-right[0]);
  assert.ok(left[2]>.35);
  for(const [key,end] of [["cammino-fine",25],["mente-fine",25],["studio-ciclo",116],["velo-entra",42]]) {
    assert.ok(portraitPoses(key,end).every(([, ,alpha])=>alpha<.001));
  }
});
test("Un solo gesto per sorpresa, salvezza e immunità", () => {
  const action={id:"arma",attackOutcome:"critical"};
  const cause={action,riders:[{featureId:R.sneak,amount:17}],targets:[{id:"t",requestedDamage:20}]};
  const picks=more=>rogueStrikes({...cause,...more},"t").map(row=>row.featureId);
  assert.deepEqual(picks({}),[R.sneak]);
  assert.deepEqual(picks({assassin:{surprised:true,critical:true,save:"failed"}}),[R.death]);
  assert.deepEqual(picks({assassin:{surprised:true,critical:true,save:"passed"}}),[R.ambush]);
  assert.deepEqual(picks({targets:[{id:"t",requestedDamage:0}]}),[]);
  assert.deepEqual(picks({action:{...action,attackOutcome:"miss"}}),[]);
});
const hit = async (attackInstanceId,extra={}) => {
  const runtime=createPcAttackRuntime();
  const request={attackInstanceId,sourceId:"r",targetId:"t",actionId:"arma",outcome:"hit",componentAmounts:{c1:6},
    expectedDefenses:{},riders:[{id:R.sneak,type:"piercing",amount:16}],...extra};
  await runtime.executePcAttack(request);
  return () => runtime.executePcAttack(request);
};
test("La console sovrappone solo la ferita e solo il TS fallito apre la frattura",async()=>{
  for(const saveOutcome of ["failed","passed"]) {
    await scene("lama-spirituale");
    const again=await hit("mind-"+saveOutcome,{actionId:bladeId("melee"),monkMode:"attack",
      riders:[{id:R.sneak,type:"psychic",amount:16}],activations:[{id:R.rend,saveOutcome}]});
    assert.deepEqual(clips(await seen(R.blades)),["incisione","lama-mischia"]);
    if(saveOutcome==="failed") {
      const fracture=await seen(R.rend);
      assert.deepEqual(frames(fracture),[41,77]);
      assert.equal(fracture.lifecycleId,meta("t").conditions.instances.find(c=>c.effectId===R.rend).parentEffectId);
    }
    await again();
    await sleep(25);
    assert.equal(events.filter(e=>e.spellId===R.blades).length,1);
    assert.equal(events.some(e=>e.spellId===R.rend),saveOutcome==="failed");
    assert.ok(!events.some(e=>e.spellId===R.sneak));
  }
});
test("La console applica il varco al primo colpo e il soffio solo tra le vittime",async()=>{
  await scene("esploratore");
  await hit("first");
  const mark=await seen(R.opening);
  assert.deepEqual(frames(mark),[17,53]);
  assert.equal(mark.layers[1].attachedTo,"target");
  for (const alsoFirst of [true,false]) {
    await scene("fantasma");
    await hit("wails-"+alsoFirst,{expectedSecondaryDefenses:{},activations:[{id:R.wails,type:"necrotic",amount:9,secondaryTargetId:"u",alsoFirst}]});
    const event=await seen(R.wails);
    assert.deepEqual(event.layers[0].source,{x:100,y:0});
    assert.deepEqual(event.layers[0].destination,{x:300,y:0});
    assert.deepEqual(event.layers.slice(1).map(l=>l.targetId),alsoFirst?["t","u"]:["u"]);
  }
});
test("Spavalderia segue la vittima anche dopo la riconnessione e tace al pareggio",async()=>{
  for(const [id,prefix] of [["t","sfida"],["u","fascino"]]) {
    await scene("spadaccino");
    await use(R.panache,{choiceId:"auto",targetIds:[id],contest:{persuasion:18,insight:10}});
    const event=await seen(R.panache);
    assert.deepEqual(clips(event),[prefix+"-entra",prefix+"-ciclo"]);
    assert.ok(event.layers.every(l=>l.targetId===id));
    const active=activeMatchedVisualLifecycles(items,{isFeatureVisual:x=>x===R.panache,isSpellVisual:()=>false});
    assert.deepEqual(clips(build(R.panache,active[0].facts)),clips(event));
  }
  await scene("spadaccino");
  await use(R.panache,{choiceId:"auto",targetIds:["t"],contest:{persuasion:10,insight:10}});
  await sleep(25);
  assert.ok(!events.some(e=>e.spellId===R.panache));
});
test("Ingresso e uscita seguono l’istanza, nessun ciclo del Velo",async()=>{
  for (const [sub,id] of [["fantasma",R.ghost],["lama-spirituale",R.veil]]) {
    await scene(sub);
    await use(id);
    const start=await seen(id);
    assert.equal(start.layers.filter(l=>l.persistent).length,id===R.ghost?1:0);
    await turn(0,2);
    await deactivateClassFeature("r",start.lifecycleId,{voluntary:id===R.ghost});
    const end=await seen(id,"end");
    assert.equal(end.lifecycleId,start.lifecycleId);
    assert.deepEqual(clips(end),[id===R.ghost?"cammino-fine":"velo-esce"]);
    items[0].visible=false;
    setRole("PLAYER");
    assert.deepEqual(await visiblePartyLayers(end,end.layers),[]);
    setRole("GM");
  }
});
test("Il teletrasporto usa la destinazione autorizzata, la negazione non ruba",async()=>{
  await scene("lama-spirituale");
  await assert.rejects(use(R.leap,{position:{x:100,y:0},value:4}),/occupat/);
  await use(R.leap,{position:{x:600,y:0},value:4});
  const leap=await seen(R.leap);
  assert.deepEqual(frames(leap),[47,0,49]);
  assert.equal(leap.layers[0].center.x,600);
  assert.equal(leap.layers[2].destination.x,600);
  assert.equal(events.filter(e=>e.spellId===R.leap).length,1);
  for (const spellMode of ["steal","deny"]) {
    await scene("mistificatore-arcano",1);
    await use(R.steal,{targetIds:["t"],spellId:"scorching-ray",spellMode,spellLevelConfirmed:true});
    if (spellMode==="steal") assert.equal((await seen(R.steal)).layers.length,3);
    await sleep(25);
    assert.equal(events.some(e=>e.spellId===R.steal),spellMode==="steal");
  }
});
test("Lettura e distrazione private, senza bersaglio né coordinate nel segnale remoto",async()=>{
  for (const [sub,id] of [["indagatore",R.study],["mistificatore-arcano",R.trick]]) {
    await scene(sub);
    await use(id,{targetIds:["t"],contest:{insight:17,deception:6}});
    const event=await seen(id);
    assert.equal(event.to,"LOCAL");
    const cue=events.find(e=>e.privateCue);
    assert.ok(cue && !cue.layers && !cue.targetIds && !cue.spellId);
    const resolved=await resolveRogueCue(cue,1,input=>({event:input}));
    assert.equal(resolved.spellId,id);
    assert.deepEqual(resolved.targetIds,["t"]);
    setRole("PLAYER");
    assert.equal((await visiblePartyLayers(event,event.layers)).length,event.layers.length);
    items[1].visible=false;
    assert.deepEqual(await visiblePartyLayers(event,event.layers),[]);
    assert.equal(await resolveRogueCue({...cue,player:"other"},1,()=>assert.fail()),null);
    setRole("GM");
  }
  await scene("indagatore");
  await use(R.study,{targetIds:["t"],contest:{insight:5,deception:6}});
  await sleep(25);
  assert.ok(!events.some(e=>e.spellId===R.study));
});
test("Pegni solo a cattura e domanda, mai nomi o posizioni dello spirito",async()=>{
  await scene("fantasma",1);
  await changeTrinket("r",{action:"capture",spirit:"Eco riservata"});
  assert.deepEqual(clips(await seen(R.tokens)),["pegno"]);
  const id=meta("r").phantomTrinkets[0].id;
  await changeTrinket("r",{action:"leave",id});
  await turn();
  await changeTrinket("r",{action:"ask",id});
  await sleep(50);
  assert.deepEqual(events.filter(e=>e.spellId===R.tokens).map(clips),[["pegno"],["domanda"]]);
  assert.ok(!JSON.stringify(events).includes("Eco riservata"));
});
