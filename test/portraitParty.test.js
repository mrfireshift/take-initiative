import test from "node:test";
import assert from "node:assert/strict";
import { partyMotion } from "../src/platform/vtt/portraitParty.js";
import { portraitMotion } from "../src/platform/vtt/portraitMotion.js";
import { visualTransitionCueFromEvent } from "../src/tokenLooksCore.js";
import { buildMatchedVisualEvent } from "../src/embersMatchedVisualCore.js";
import { spellDirections } from "../src/spellDirection.js";
import { confirmedDoor } from "../src/partyResults.js";
import { stepPace } from "../src/catalogueFacts.js";

const caster = { id: "c", center: { x: 10, y: 30 }, diameter: 150 };
const saved = { id: "s", center: { x: 250, y: 30 }, diameter: 130 };
const subject = { id: "t", center: { x: 520, y: 290 }, diameter: 210 };
const other = { id: "o", center: { x: 640, y: 320 }, diameter: 150 };
const actors = new Map([caster, saved, subject, other].map(a => [a.id, a]));

function gate(mode, targets, outcomes) {
  return buildMatchedVisualEvent({
    spellId: "banishment", mode, lifecycleId: "instance", sceneDpi: 150,
    casterId: caster.id, caster, targets, targetIds: targets.map(a => a.id), facts: { outcomes },
  });
}

function track(event, layer, extra = {}) {
  const targets = event.targetIds.map(id => actors.get(id)).filter(Boolean);
  return partyMotion({
    event, layer, clip: layer.effectId, actors, caster, targets, target: actors.get(layer.targetId) || targets[0],
    layers: event.layers, cell: event.dpi, ...extra,
  });
}

test("Esilio · l'ingresso è riservato ai TS falliti e la scala segue il varco locale", () => {
  for (const result of ["passed", "immune", undefined]) {
    assert.equal(gate("start", [subject], { t: result }), null);
  }
  const ev = gate("start", [saved, subject, other], { s: "passed", t: "failed", o: "failed" });
  assert.equal(ev.layers.length, 2);
  const tracks = ev.layers.flatMap(layer => track(ev, layer));
  assert.deepEqual(tracks.map(t => t.id), ["t", "o"]);
  for (const { keys, sustain } of tracks) {
    assert.equal(sustain, undefined);
    assert.equal(keys.length, 47);
    assert.deepEqual([0, 12, 23, 46].map(f => keys[f][4]), [1, 1, .2, .2]);
    for (const [i, key] of keys.entries()) {
      // F7 of the preview is the gate's first frame. Opacity is driven by tokenLooks.
      const k = Math.max(0, Math.min(1, (30 - (i + 7)) / 11));
      assert.deepEqual(key.slice(0, 4), [i, 0, 0, 1]);
      assert.ok(Math.abs(key[4] - (.2 + .8 * k ** 2 * (3 - 2 * k))) < 1e-12);
    }
  }
});

test("Esilio · il rientro di un solo soggetto parte con l'inversione del portale", () => {
  const ev = gate("end", [subject]);
  const [back] = ev.layers.flatMap(layer => track(ev, layer));
  assert.equal(back.id, subject.id);
  assert.deepEqual([0, 23, 34, 46].map(i => back.keys[i][4]), [.2, .2, 1, 1]);
  const opening = gate("start", [subject], { t: "failed" });
  const [away] = track(opening, opening.layers[0]);
  for (const [i, x, y, alpha, scale] of back.keys) {
    assert.deepEqual([x, y, alpha], [0, 0, 1]);
    assert.equal(scale, away.keys[46 - i][4]);
  }
  assert.deepEqual(gate("end", []).layers, []);
});

test("Esilio · nessun ripiego sul primo token o sul lanciatore se manca il destinatario", () => {
  const ev = gate("start", [saved, subject], { s: "passed", t: "failed" });
  const [layer] = ev.layers;
  for (const targetId of ["", "hidden", undefined]) assert.deepEqual(track(ev, { ...layer, targetId }), []);
  assert.deepEqual(track(ev, layer, { actors: new Map([[saved.id, saved]]) }), []);
  assert.deepEqual(track(ev, layer, { actors: undefined }), []);
  assert.deepEqual(track(ev, { ...layer, restored: true }), []);
  assert.deepEqual(track({ ...ev, mode: "end" }, layer), []);
});

test("Esilio · il VTT sincronizza la scala con l'aspetto e non ripete l'ingresso dopo la ricarica", () => {
  for (const [mode, frame] of [["start", 12], ["end", 23]]) {
    const ev = mode === "start" ? gate(mode, [saved, subject], { s: "passed", t: "failed" }) : gate(mode, [subject]);
    const [layer] = ev.layers;
    const geometry = [saved, subject, caster];
    const cue = visualTransitionCueFromEvent(ev, 750);
    assert.deepEqual(cue.targetIds, [subject.id]);
    assert.equal(cue.kind, "absent");
    assert.equal(cue.mode, mode);
    assert.equal(cue.at, 750 + layer.delay + frame * 1000 / 30);
    assert.equal(cue.durationMs, 11 * 1000 / 30);
    assert.deepEqual(portraitMotion(ev, ev.layers, geometry).get(layer), track(ev, layer));
    assert.equal(portraitMotion(ev, ev.layers, [saved, caster]).size, 0);
    assert.equal(portraitMotion({ ...ev, eventId: "rehydrate:scene" }, ev.layers, geometry).size, 0);
  }
});

test("Le altre fasi del catalogo, comprese invisibilità, sosia e movimenti sul campo, non ricevono un secondo gesto", () => {
  const ev = gate("start", [subject], { t: "failed" });
  for (const { id, phases } of spellDirections) {
    if (id === "banishment") continue;
    for (const { id: effectId, phase } of phases) {
      assert.deepEqual(track({ ...ev, spellId: id, mode: phase === "end" ? "end" : "start" },
        { ...ev.layers[0], effectId }), [], id + "/" + effectId);
    }
  }
});

const doorId = "dimension-door", steelId = "xanathar-colpo-del-vento-dacciaio";
const passenger = { id:"p", center:{ x:10, y:180 }, diameter:150 };
const jump = (actor,x=600) => ({ id:actor.id, type:"token:teleport", beforePosition:actor.center,
  afterPosition:{ x:actor.center.x+x,y:actor.center.y } });
const doorContext = { spellId:doorId, casterId:caster.id, targetIds:[caster.id],
  preview:{ type:"circle", origin:caster.center, destination:{x:1,y:2} } };
const accepted = (...moves) => ({ status:"applied", committed:true, commitResult:{ sideEffectChanges:moves } });
const portal = context => buildMatchedVisualEvent({ ...context, caster, targets:[caster,passenger], sceneDpi:150 });
const all = (e,geometry=[caster,passenger]) => [...portraitMotion(e,e.layers,geometry).values()].flat();

test("Porta dimensionale · entrambi i viaggiatori, stesso varco e salto solo a spostamento confermato", () => {
  const committed=accepted(jump(passenger),jump(caster),jump(other));
  const result=confirmedDoor(doorContext,committed,passenger.id);
  assert.deepEqual(result.targetIds,["c","p"]);
  const event=portal(result);
  assert.deepEqual(event.targetIds,["c","p"]);
  assert.deepEqual(event.layers.map(l=>l.center),[{x:10,y:105},{x:610,y:105}]);
  assert.deepEqual(event.layers.map(l=>Math.round(l.delay*.03)),[5,17]);
  assert.equal(event.layers[0].radius,150*.67);
  const tracks=all(event);
  assert.deepEqual(tracks.map(t=>t.id),["c","p"]);
  for (const {keys} of tracks) {
    assert.equal(keys.length,30);
    assert.deepEqual([0,14,19,25,29].map(i=>keys[i][3]),[1,1,0,0,1]);
    for (const [f,x,y,a] of keys) {
      assert.deepEqual([x,y],[0,0]);
      const t=Math.max(0,Math.min(1,f<=19?(19-f)/5:(f-25)/4));
      assert.ok(Math.abs(a-t*t*(3-2*t))<1e-12);
    }
  }
  const arrived=all(event,[caster,passenger].map(t=>({...t,center:jump(t).afterPosition})));
  for (const {keys} of arrived) {
    assert.deepEqual(keys[0],[0,-600,0,1]);
    assert.deepEqual(keys[19],[19,-600,0,0]);
    assert.deepEqual(keys[20],[20,0,0,0]);
    assert.deepEqual(keys.at(-1),[29,0,0,1]);
  }
  assert.deepEqual(all(event,[caster]).map(t=>t.id),["c"]);
  assert.deepEqual(all(event,[{...caster,center:saved.center},passenger]).map(t=>t.id),["p"]);
  assert.deepEqual(all({...event,eventId:"rehydrate:scene"}),[]);
  assert.deepEqual(all({...event,layers:[event.layers[0]]}),[]);
  assert.deepEqual(all({...event,layers:[...event.layers,{slide:{id:"p"}}]}).map(t=>t.id),["c"]);
});

test("Porta dimensionale · nessun salto inesistente, duplicato o con soggetto diverso", () => {
  const moved=accepted(jump(caster),jump(passenger));
  for (const result of [null,accepted(),accepted(jump(passenger)),accepted(jump(caster,0)),{...moved,committed:false},
    {...moved,status:"failed"},{...moved,duplicate:true}]) {
    assert.equal(confirmedDoor(doorContext,result,passenger.id),null);
  }
  const solo=portal(confirmedDoor(doorContext,accepted(jump(caster),jump(other)),passenger.id));
  assert.deepEqual(solo.layers.map(l=>l.center),[caster.center,jump(caster).afterPosition]);
  assert.deepEqual(all(solo).map(t=>t.id),["c"]);
  const guest=portal(confirmedDoor(doorContext,moved));
  assert.deepEqual(all(guest).map(t=>t.id),["c"]);
  const blocked=portal({...doorContext,targetIds:["c","p"],facts:{blocked:true,passengerId:"p"}});
  assert.deepEqual(blocked.layers.map(l=>l.effectId),["ti-dimension-door-0","ti-dimension-door-2","ti-dimension-door-2"]);
  assert.deepEqual(blocked.layers.map(l=>l.center),[{x:10,y:105},caster.center,passenger.center]);
  assert.deepEqual(blocked.layers.map(l=>Math.round(l.delay*.03)),[3,14,14]);
  assert.deepEqual(all(blocked),[]);
});

test("Vento d’Acciaio · lancio registrato, primo colpo, mancato e chiusura senza teletrasporto", () => {
  const resolve=facts=>buildMatchedVisualEvent({spellId:steelId,caster,casterId:"c",targets:[subject],
    targetIds:["t"],sceneDpi:150,facts});
  assert.deepEqual(all(resolve({recordOnly:true}),[caster,subject]),[]);
  const geometry=[caster,subject];
  for (const outcome of ["hit","critical","miss"]) {
    const facts={strike:true,first:true,opening:true,outcomes:{t:outcome}};
    const event=resolve(facts);
    const ordinary=event.layers.filter(l=>!l.portraitOnly);
    assert.deepEqual(ordinary.map(l=>l.effectId),[0,1,...(outcome==="miss"?[]:[2])].map(i=>"ti-"+steelId+"-"+i));
    const tracks=all(event,geometry);
    assert.equal(tracks.length,1);
    assert.equal(tracks[0].id,caster.id);
    assert.deepEqual([0,11,16,44,48].map(i=>tracks[0].keys[i][3]),[1,1,0,0,1]);
    assert.deepEqual(all({...event,layers:ordinary},geometry),[]);
    assert.deepEqual(all(event,[caster]),[]);
    assert.deepEqual(all(resolve({...facts,first:false}),geometry),[]);
    assert.deepEqual(all(resolve({...facts,opening:false}),geometry),[]);
    assert.deepEqual(all(resolve({...facts,outcomes:{}}),geometry),[]);
    assert.deepEqual(all({...event,layers:[...event.layers,{slide:{id:"c"}}]},geometry),[]);
  }
});

test("Vento d’Acciaio · solo il rientro sulla casella effettivamente raggiunta", () => {
  const destination={x:780,y:420};
  const ev=buildMatchedVisualEvent({spellId:steelId,caster,casterId:"c",targetIds:[],targets:[],
    sceneDpi:150,facts:{returnAt:destination}});
  assert.equal(ev.layers.length,1);
  assert.deepEqual(all(ev,[caster]),[]);
  const geometry=[{...caster,center:destination},subject];
  const [shown]=all(ev,geometry);
  assert.equal(shown.id,caster.id);
  assert.deepEqual([0,7,9,11,29].map(f=>shown.keys[f][3]),[0,0,.5,1,1]);
  assert(shown.keys.every(([,x,y])=>!x&&!y));
  assert.deepEqual(all({...ev,layers:[{...ev.layers[0],confirmedReturn:false}]},geometry),[]);
  assert.deepEqual(all({...ev,eventId:"rehydrate:x"},geometry),[]);
});

// Dynamic imports share the renderer. Bind the same isolated SDK to every
// scoped mock so that test order cannot change the active board.
function makeRoom() {
  const items=[caster,passenger,subject].map(actor=>({id:actor.id,name:actor.id,type:"IMAGE",layer:"CHARACTER",position:actor.center,metadata:{}}));
  const local=new Map(), rendered=[],events=[];
  const image=img=>{
    const item={id:"visual-"+(rendered.length+1),type:"IMAGE",image:img};
    const builder=new Proxy({},{get:(_,key)=>key==="build"?()=>structuredClone(item):v=>{item[key]=v;return builder;}});
    return builder;
  };
  const sdk={
    onReady(){},room:{id:"room",getMetadata:async()=>({})},
    player:{getRole:async()=>"GM",getId:async()=>"gm"},
    broadcast:{onMessage:()=>()=>{},sendMessage:async(channel,event,opts)=>{if(event?.layers)events.push({event,opts});}},
    scene:{
      isReady:async()=>true,onReadyChange:()=>()=>{},getMetadata:async()=>({}),onMetadataChange:()=>()=>{},
      items:{onChange:()=>()=>{},getItems:async ids=>items.filter(i=>typeof ids==="function"?ids(i):!ids||ids.includes(i.id)),
        getItemBounds:async ([id])=>{
          const {x,y}=items.find(i=>i.id===id).position;
          return {center:{x,y},min:{x:x-75,y:y-75},max:{x:x+75,y:y+75},width:150,height:150};
        }},
      grid:{getDpi:async()=>150,getScale:async()=>({parsed:{multiplier:1.5,unit:"m"}})},
      local:{getItems:async predicate=>[...local.values()].filter(i=>!predicate||predicate(i)),
        addItems:async list=>list.forEach(item=>{rendered.push(item);local.set(item.id,item);}),
        deleteItems:async ids=>ids.forEach(id=>local.delete(id)),
        updateItems:async (ids,update)=>update(ids.map(id=>local.get(id)).filter(Boolean))},
    },
  };
  return {sdk,image,items,local,rendered,events,reads:sdk.scene.items.getItems};
}
const room=makeRoom();
function mockSdk(t) {
  const {sdk,image}=room;
  t.mock.module("@owlbear-rodeo/sdk",{exports:{
    default:sdk,buildPath:image,buildImage:image,buildShape:image,buildLabel:image,buildText:image,Command:class Command{},
  }});
  room.events.length=room.rendered.length=0;
  return room;
}

test("Vento d’Acciaio e Porta dimensionale · il renderer locale separa le tracce dai film visibili", async t => {
  const prior=Object.getOwnPropertyDescriptor(globalThis,"window");
  const {sdk,items,local,rendered,events}=mockSdk(t);
  const renderer=await import("../src/embersMatchedVisualRenderer.js");
  const {platformName}=await import("#platform");
  const vtt=platformName==="vtt";
  const stamp=Date.now();
  const host={contractVersion:"1.57",sdk,clock:()=>stamp,animation:{hit:()=>true,shake:()=>true}};
  try {
    Object.defineProperty(globalThis,"window",{configurable:true,value:{__tivttHost:host}});
    const trip=confirmedDoor(doorContext,accepted(jump(caster),jump(passenger)),"p");
    const guest=items.find(a=>a.id==="p");
    guest.visible=false;
    try {
      assert((await renderer.emitMatchedSpellVisual({...trip,eventId:"hidden"})).sent);
      assert.equal(events.pop().opts.destination,"LOCAL");
    } finally { delete guest.visible; }
    renderer.mountEmbersMatchedVisualRenderer();
    const cast=await renderer.emitMatchedSpellVisual({spellId:steelId,casterId:"c",targetIds:["t"],eventId:"1",
      facts:{opening:true,strike:true,first:true,outcomes:{t:"hit"}}});
    const door=await renderer.emitMatchedSpellVisual({...trip,eventId:"2"});
    assert(cast.sent&&door.sent,JSON.stringify({cast,door}));
    assert.equal(events.length,2);
    assert(events.every(e=>e.opts.destination==="ALL"));
    assert(events.every(e=>e.event.layers.every(l=>!l.portraitMotion)));
    for(let i=0;i<80&&rendered.length<(vtt?6:5);i++)await new Promise(r=>setTimeout(r,25));
    const timing=i=>i.metadata["take-initiative-vtt/animation"];
    const visible=rendered.filter(i=>!timing(i)?.portraitOnly);
    assert.deepEqual(visible.map(i=>i.image.url.split("/").at(-1)).sort(),["p-cleft-A.webm","p-contact-A.webm","p-flourish-A.webm","p-swing-A.webm","p-unfold-A.webm"]);
    const extra=rendered.filter(i=>timing(i)?.portraitOnly);
    assert.equal(extra.length,vtt?1:0);
    if(vtt) {
      const [carrier]=extra;
      assert.equal(carrier.opacity,0);
      assert.deepEqual(timing(carrier).portraitMotion.map(t=>[t.id,t.keys.length]),[["c",49]]);
      const gate=visible.find(i=>i.image.url.includes("cleft"));
      assert.deepEqual(timing(gate).portraitMotion.map(t=>[t.id,t.keys.length]),[["c",30],["p",30]]);
      // The token moves at F27 of the scene, while both portraits are
      // entirely inside the veil. The VTT lead must also apply to the clip.
      const frame=spellDirections.find(d=>d.id===doorId).teleport;
      const moveAt=stamp+stepPace(frame,host.clock).move;
      const behind=Math.round((moveAt-timing(gate).startAt)*.03);
      assert.equal(behind,22);
      assert(timing(gate).portraitMotion.every(t=>t.keys[behind][3]===0));
      assert.equal(visible.filter(i=>timing(i)?.portraitMotion).length,1);
    } else assert(rendered.every(i=>!timing(i)));
  } finally {
    await renderer.unmountEmbersMatchedVisualRenderer();
    if(prior)Object.defineProperty(globalThis,"window",prior);
    else delete globalThis.window;
  }
  assert.equal(local.size,0);
});

test("Porta dimensionale · il comando della stanza consegna solo gli spostamenti effettuati, dopo la conferma", async t => {
  const {reads,items}=mockSdk(t);
  const { buildSpellUnifiedPanelContract }=await import("../src/spellUnifiedPanelCore.js");
  const { buildSpellAreaResolutionCommand }=await import("../src/spellAreaResolutionCommandCore.js");
  const { executeSpellAreaResolution }=await import("../src/spellAreaResolutionExecutor.js");
  const destination=jump(caster).afterPosition;
  const command=buildSpellAreaResolutionCommand({
    contract:buildSpellUnifiedPanelContract({spellId:doorId}),spellId:doorId,phase:"cast",
    commandId:"d",source:{kind:"cast",sceneEpoch:1,commandId:"d"},sceneEpoch:1,currentSceneEpoch:1,
    casterId:"c",passengerId:"p",passenger:items[1],targetIds:["p"],targetLocked:true,
    placement:{status:"confirmed",confirmed:true,targetLocked:true,ruleId:"dimension-door:cast",
      spellId:doorId,casterId:"c",preview:{type:"square",start:{x:535,y:-45},end:{x:685,y:105},
        position:destination,gridOrigin:{x:0,y:0},dpi:150,targetIds:[]}},
    validateSpatial:true,spatialValidation:{passengerAdjacent:true,passengerRelativeOffset:{x:0,y:150}},
  });
  assert.equal(command.valid,true);
  for(const outcome of ["both","caster","none","duplicate","rejected"]) {
    const order=[],sent=[];
    const result=await executeSpellAreaResolution(command,{
      sceneEpoch:1,isCurrent:()=>true,readItems:reads,readAllItems:async()=>items,
      getStaticZoneItems:async()=>[],getBoardTokenItems:async()=>[],buildStaticZoneItems:()=>[],
      getHistoryEntries:async()=>[],runEffectsMutation:async (ops,options)=>{
        const moves=options.sideEffects.filter(s=>s.type==="token:teleport");
        order.push("mutation");
        assert.deepEqual(moves.map(m=>m.targetId),["c","p"]);
        assert(moves.every(m=>[900,1250].includes(m.pace?.move)));
        if(outcome==="rejected")throw Error("Conflitto");
        const sideEffectChanges=moves.filter(m=>outcome==="both"||outcome==="duplicate"||
          outcome==="caster"&&m.targetId==="c").map(m=>({type:m.type,id:m.targetId,afterPosition:m.position,
            beforePosition:items.find(i=>i.id===m.targetId).position}));
        return {status:"applied",committed:true,duplicate:outcome==="duplicate",changedIds:[],sideEffectChanges};
      },
      emitMatchedSpellVisual:async event=>{order.push("visual");sent.push(event);},
    });
    const send=outcome==="both"||outcome==="caster";
    assert.deepEqual(order,send?["mutation","visual"]:["mutation"],JSON.stringify(result.errors));
    assert.deepEqual(result.visualEvents.map(x=>x.phase),send?["post-commit"]:[]);
    if(send) {
      assert.deepEqual(sent[0].targetIds,outcome==="both"?["c","p"]:["c"]);
      assert.deepEqual(all(portal(sent[0])).map(k=>k.id),sent[0].targetIds);
    }
  }
});

test("Vento d’Acciaio · il teletrasporto della console richiede il movimento della fonte di questo lancio", async t => {
  mockSdk(t);
  const {createPcAttackRuntime}=await import("../src/pcAttackExecution.js");
  const {PC_ATTACK_STATE_FIELD}=await import("../src/pcAttackCore.js");
  const {currentInitiativeTurnKey}=await import("../src/turnBoundaryCore.js");
  const {ID}=await import("../src/constants.js");
  const turn={round:2,current:0,order:["c","t"]};
  const spellCast={castId:"acciaio",spellId:steelId,slotLevel:5,index:1,total:5,targetIds:["t"],
    turnKey:currentInitiativeTurnKey(turn),leapPending:false,teleportPending:true};
  const scene=[caster,subject].map(({id,center})=>({id,name:id,position:center,layer:"CHARACTER",type:"IMAGE",
    metadata:{[ID+"/meta"]:{hp:30,hpMax:30,...(id==="c"?{[PC_ATTACK_STATE_FIELD]:{version:1,spellCast}}:{})}}}));
  const api={player:{getRole:async()=>"GM"},scene:{
    getMetadata:async()=>({[ID+"/state"]:turn}),grid:{getDpi:async()=>150},
    items:{
      getItems:async ids=>scene.filter(i=>!ids||ids.includes(i.id)),
      getItemBounds:async ([id])=>{
        const {x,y}=scene.find(i=>i.id===id).position;
        return {min:{x:x-75,y:y-75},max:{x:x+75,y:y+75}};
      },
    },
  }};
  const commit=accepted(jump(caster));
  for (const result of [accepted(),accepted(jump(subject)),accepted(jump(caster,0)),{...commit,duplicate:true},commit]) {
    const sent=[];
    const runtime=createPcAttackRuntime({api,getEpoch:()=>1,isCurrentEpoch:()=>true,
      getSceneContext:async()=>({sceneIdentity:"scene"}),runMutation:async()=>result,
      requireApplied:r=>r,emitVisual:async v=>{sent.push(v);}});
    await runtime.executePcAttackSpellTeleport({sourceId:"c",castId:"acciaio",position:jump(caster).afterPosition});
    assert.equal(sent.length,result===commit?1:0);
    if(sent.length) {
      assert.deepEqual(sent[0].facts,{returnAt:jump(caster).afterPosition});
      assert.deepEqual(sent[0].targetIds,[]);
      assert.equal(sent[0].casterId,"c");
    }
  }

  // Leave the prior spell and start a fresh turn. Whether the first weapon
  // attack misses or hits is decided by the actual attack command.
  const source=scene[0].metadata[ID+"/meta"];
  delete source[PC_ATTACK_STATE_FIELD];
  source.initiativeCard={characterBuild:[{classId:"mago",level:10}],spellbook:{spellIds:[steelId]}};
  for(const [i,outcome] of ["miss","hit","duplicate"].entries()) {
    const sent=[];
    const runtime=createPcAttackRuntime({api,getEpoch:()=>1,isCurrentEpoch:()=>true,
      getSceneContext:async()=>({sceneIdentity:"scene"}),
      runMutation:async()=>({status:"applied",committed:true,duplicate:outcome==="duplicate",changedIds:["t"]}),
      requireApplied:r=>r,emitVisual:async v=>{sent.push(v);},postDamage:async()=>{},refreshLabels:async()=>{}});
    await runtime.executePcAttack({sourceId:"c",targetId:"t",actionId:"book-attack:spell",
      attackInstanceId:"colpo-"+i,spellId:steelId,expectedDefenses:{},castWithoutSlot:true,
      componentAmounts:outcome==="hit"?{c1:12}:{},outcome:outcome==="hit"?"hit":"miss",
      spellCast:{castId:"acciaio-"+i,slotLevel:5}});
    assert.equal(sent.length,outcome==="duplicate"?0:1);
    if(sent.length) {
      assert.equal(sent[0].facts.opening,true);
      assert.equal(sent[0].facts.outcomes.t,outcome);
      const event=buildMatchedVisualEvent({...sent[0],caster,targets:[subject],sceneDpi:150});
      assert.deepEqual(all(event,[caster,subject]).map(t=>t.id),["c"]);
      assert.equal(event.layers.some(l=>l.effectId.endsWith("-2")),outcome==="hit");
    }
  }
});
