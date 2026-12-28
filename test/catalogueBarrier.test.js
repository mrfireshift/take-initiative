import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { GATE, GLOBE, SPHERE, WALL } from "../src/catalogueBarrier.js";
import {
  GATE_TURN, barrierRoot, barrierPreview, barrierSpells, brokenBarrier, gateAction, showGateAction,
} from "../src/catalogueBarrierFacts.js";
import { appendBarrierControls, consumeBarrierBreak, excludedGlobe, gateTurn } from "../src/catalogueBarrierControls.js";
import { barrierCutMs, holdMissingWall, turnGate } from "../src/catalogueBarrierPlayback.js";
import { catalogueFacts } from "../src/catalogueFacts.js";
import { buildMatchedVisualEvent, matchedVisualLayerPlan, isMatchedSpellVisualSpell } from "../src/embersMatchedVisualCore.js";
import { activeMatchedVisualLifecycles, rehydrationLayers } from "../src/embersVisualRehydrationCore.js";
import { directionFor } from "../src/spellDirection.js";
import { buildEffectsMutationPlan } from "../src/effectsMutationCore.js";
import { buildSpellApplicationIntent, buildSpellApplicationPlan } from "../src/spellApplicationPlanCore.js";
import { getSpellDefinition } from "../src/spells-srd.js";
import { getSpellAreaRules } from "../src/spellAreaRules.js";
import { staticSpellZoneMetadata, staticSpellZoneOwnerOperation, SPELL_STATIC_ZONE_META_KEY as ZONE } from "../src/spellStaticZoneCore.js";
import { spellChildZoneMetadata } from "../src/spellChildZoneCore.js";
import { buildSpellUnifiedPanelContract } from "../src/spellUnifiedPanelCore.js";
import { publicWall, wallSurface, visualAnchors } from "../src/visualAudience.js";
import { rehearsal, catalog } from "../src/studioDirection.js";

const META = ID + "/meta", SPELLS = ID + "/spells", AOE = ID + "/aoeArea";
const mage = "mage", subject = "hero", source = "enemy", cast = "cast-49", dpi = 100;
const pt = (x,y=0) => ({ x,y });
const actor = (id,x,y=0,spells=[]) => ({ id,position:pt(x,y),type:"IMAGE",layer:"CHARACTER",
  metadata:{ [META]:{ [SPELLS]:spells } } });
const geom = (id,x,y=0,diameter=dpi) => ({ id,center:pt(x,y),diameter });
const rule = spellId => getSpellAreaRules(spellId).find(q => q.id.endsWith(":cast"));
const op = { instanceId:cast, casterId:mage };
const ongoing = spellId => ({ lifecycleId:cast,casterId:mage,spellId });
const build = (spellId, args = {}) => buildMatchedVisualEvent({ ...ongoing(spellId),
  sceneDpi:dpi, caster:geom(mage,0), ...args });
const restore = items => activeMatchedVisualLifecycles(items,{ isSpellVisual:isMatchedSpellVisualSpell,zoneMetaKey:ZONE });
const films = event => (event?.layers || []).map(layer => layer.effectId.split("--")[0]);
const frames = ms => Math.round(ms * .03);

function zone(spellId,x=0,far=false) {
  const shape = spellId === WALL
    ? { type:"line", start:pt(x,-200),end:pt(x,200),dpi }
    : { type:"circle", start:pt(x),end:pt(x + (spellId === GLOBE ? 200 : 100)),dpi };
  const id = far ? "second" : "root";
  return { id,type:"PATH",position:pt(0), metadata:{
    [ZONE]:far ? spellChildZoneMetadata({ spellId, casterId:mage, parentInstanceId:cast,
      parentZoneId:"root",childKind:"portal",activationId:"opening",geometry:shape })
      : staticSpellZoneMetadata({ ...op,spellId,ruleId:rule(spellId).id }),
    [AOE]:{ ...shape,basePosition:pt(0) },
  } };
}

function owner(spellId) {
  const effect = staticSpellZoneOwnerOperation({ ...op,spell:getSpellDefinition(spellId),
    rule:rule(spellId), trackConcentration:true });
  const result = buildEffectsMutationPlan([{id:mage}],[effect]);
  return actor(mage,-400,0,result.changes[0].after.spells);
}

function shell() {
  const spell = getSpellDefinition(SPHERE);
  const intent = buildSpellApplicationIntent({ spell, casterId:mage, targetIds:[subject],enteredName:spell.name,turns:10 });
  const plan = buildSpellApplicationPlan({ intent, instanceId:cast, casterName:"Mage" });
  const result = buildEffectsMutationPlan([{id:mage},{id:subject}],plan.operations);
  const target = result.changes.find(change => change.id === subject);
  return { target:actor(subject,200,0,target.after.spells), result:{ ...result, status:"applied" } };
}

function removal(token, sideEffectChanges=[]) {
  const operations = [{ type:"spell:remove-instance",instanceId:cast,targetIds:[token.id] }];
  const plan = buildEffectsMutationPlan([{id:token.id, spells:token.metadata[META][SPELLS]}],operations);
  return { status:"applied", operations, plan, changes:plan.changes, commitResult:{ sideEffectChanges } };
}

test("I tre spartiti e il muro espongono i master locali in studio attraverso la regia effettiva", () => {
  const actors = [geom(mage,0),geom(subject,400)];
  for (const id of [GATE,GLOBE,SPHERE,WALL]) {
    const score = directionFor(id);
    assert.ok(score?.catalogue && score.concentration);
    assert.equal(score.variant,id === GATE || id === WALL ? "C" : "A");
    const seen = new Set();
    for (const {value:option} of catalog.find(s => s.id === id).options) {
      const event = rehearsal({id,option,dpi,actors,selected:[subject]});
      if (option === "saved") { assert.equal(event,null); continue; }
      for (const layer of event.layers) {
        const plan = matchedVisualLayerPlan(layer,dpi);
        assert.equal(plan.url,"/vfx/" + layer.effectId.split("--")[0] + ".webm");
        seen.add(layer.effectId);
      }
    }
    assert.deepEqual(seen,new Set(score.phases.map(p => p.id)));
  }
});

test("Globo fermo sul sito, anche se il mago si sposta. Solo esclusione attestata e provenienza esterna", () => {
  const caster = owner(GLOBE), root = zone(GLOBE);
  const [spell] = barrierSpells(caster);
  assert.notEqual(rule(GLOBE).zonePolicy.followCaster,true);
  assert.equal(barrierRoot([root],spell),root);
  const initial = build(GLOBE,{zoneId:root.id,preview:barrierPreview(root)});
  const [globe] = initial.layers;
  assert.equal(globe.layer,"DRAWING");
  assert.equal(globe.attachedTo,"zone");
  assert.equal(frames(globe.delay),1);
  assert.equal(frames(globe.effect.fadeInMs),14);
  assert.equal(build(GLOBE,{preview:barrierPreview(root)}),null);
  caster.position=pt(400);
  const [entry] = restore([caster,root]);
  const resumed = build(GLOBE,{ ...entry,caster:geom(mage,400) });
  assert.deepEqual(films(resumed),["s-protection-globe-A"]);
  assert.deepEqual(resumed.layers[0].center,pt(0));
  assert.equal(resumed.layers[0].delay,0);
  assert.deepEqual(restore([caster]),[]);
  const enemy=actor(source,0,-410);
  assert.equal(excludedGlobe(spell,root,actor(source,200),"x"),null);
  assert.equal(excludedGlobe(spell,root,{...enemy,visible:false},"x"),null);
  const cue = excludedGlobe(spell,root,enemy,"x");
  const lamp = build(GLOBE,{...cue,caster:geom(source,0,-410)});
  assert.deepEqual(films(lamp),["s-protection-refraction-A"]);
  assert.deepEqual(lamp.layers[0].center,pt(0,-200));
  assert.equal(lamp.layers[0].rotation,90);
  assert.equal(frames(lamp.layers[0].effect.accentMs),5);
  assert.equal(build(GLOBE,{...cue,caster:geom(source,0,-180)}),null);
  assert.equal(build(GLOBE,{...cue,caster:geom(source,0,-410),facts:{cue:"excluded"}}),null);
  assert.deepEqual(films(build(GLOBE,{mode:"end"})),[]);
});

test("I due varchi hanno centro, verso, fase e ciclo indipendenti. Nessuna riapertura di un figlio sostituito", async () => {
  const caster=owner(GATE), root=zone(GATE), child=zone(GATE,500,true);
  const items = [caster,root,child];
  const payload = { ...op, spellId:GATE, actionId:"arcane-gate-far-portal" };
  const result={ status:"applied",commitResult:{ sideEffectChanges:[{ id:child.id, before:null,after:child }] } };
  const input={payload,result,items,eventId:"ch"};
  assert.equal(gateAction({...input,result:{status:"applied"}}),null);
  assert.equal(gateAction({...input,result:{...result,committed:false}}),null);
  assert.equal(gateAction({...input,result:{...result,duplicate:true}}),null);
  assert.equal(gateAction({...input,items:[caster,root]}),null);
  assert.equal(gateAction({...input,items:[caster,root,{...child,id:"new"}]}),null);
  const sent=[];
  const api={scene:{items:{getItems:async()=>items}}};
  await showGateAction(api,e=>sent.push(e),payload,result,[],"ch",7,()=>false);
  assert.equal(sent.length,0);
  await showGateAction(api,e=>sent.push(e),payload,result,[],"ch",7,()=>true);
  assert.equal(sent.length,1);
  assert.equal(sent[0].sceneEpoch,7);
  const far=build(GATE,sent[0]).layers[0];
  assert.equal(far.targetId,child.id);
  assert.equal(far.rotation,180);
  assert.equal(frames(far.offsetMs),39);
  assert.equal(frames(far.fadeOutMs),12);
  assert.equal(frames(far.effect.fadeInMs),14);
  root.position=pt(40,70);
  const [near,second]=restore(items);
  assert.equal(near.lifecycleId,cast);
  assert.equal(second.lifecycleId,sent[0].lifecycleId);
  assert.deepEqual(build(GATE,near).layers[0].center,pt(40,70));
  assert.deepEqual(build(GATE,second).layers[0].center,pt(500));
  assert.deepEqual(restore([caster,child]),[]);
  assert.equal(restore([caster,root]).length,1);
  assert.equal(restore([caster,root,{...child,visible:false}]).length,1);
});

test("La rotazione GM interpola solo il filmato locale. Ricaricamento sull’angolo finale e stop all’uscita", async () => {
  const caster=owner(GATE), items=[caster,zone(GATE),zone(GATE,600,true)];
  const [spell]=barrierSpells(caster);
  const prior=structuredClone(items);
  assert.equal(gateTurn(caster,spell,"near",0),false);
  assert.equal(gateTurn(caster,{...spell,instanceId:"expired"},"near",90),false);
  assert.deepEqual(items,prior);
  assert.ok(gateTurn(caster,spell,"both",90));
  assert.ok(gateTurn(caster,spell,"far",-45));
  assert.deepEqual(restore(items).map(e=>build(GATE,e).layers[0].rotation),[90,225]);
  assert.deepEqual(caster.metadata[GATE_TURN],{instanceId:cast,near:90,far:225});
  const queue=[], film={id:"local-ring",position:pt(0),rotation:0};
  const local={updateItems:async(ids,update)=>{assert.deepEqual(ids,[film.id]);update([film]);}};
  const entry={itemId:film.id,gate:{...op,far:false,rotation:0}};
  let frame=0;
  const animate=()=>turnGate(local,entry,items,fn=>queue.push(fn),()=>true,()=>frame*1000/30);
  animate(); animate();
  assert.equal(queue.length,1);
  frame=4; await queue.shift()(); assert.ok(Math.abs(film.rotation-90*.15625)<1e-8);
  frame=16; await queue.shift()(); assert.equal(film.rotation,90);
  assert.equal(queue.length,0);
  assert.ok(gateTurn(caster,spell,"near",45)); animate();
  entry.leaving=true;
  frame=32; await queue.shift()(); assert.equal(film.rotation,90);
  delete caster.metadata[GATE_TURN];
  assert.deepEqual(items,prior);
});

test("Solo Attraversa e un teletrasporto riuscito accendono i due impulsi, anche a ritroso", () => {
  const caster=owner(GATE), items=[caster,zone(GATE),zone(GATE,500,true)];
  const payload = { ...op, spellId:GATE, action:{id:"arcane-gate-traverse"} };
  const change={id:subject,type:"token:teleport",beforePosition:pt(500,-100),afterPosition:pt(0,100)};
  const result={ status:"applied",sideEffectChanges:[change] };
  const input={payload,result,items,eventId:"tr",targetIds:[subject]};
  for (const invalid of [{payload:{...payload,action:null}}, {result:{...result,status:"failed"}},
    {result:{...result,duplicate:true}}, {items:[caster,items[1]]}, {targetIds:[mage]},
    {result:{...result,sideEffectChanges:[{...change,type:"token:move"}]}},
    {result:{...result,sideEffectChanges:[{...change,afterPosition:change.beforePosition}]}}]) {
    assert.equal(gateAction({...input,...invalid}),null);
  }
  const cue=gateAction(input);
  const event=build(GATE,{...cue,targets:[geom(subject,0,100)]});
  assert.deepEqual(films(event),["s-spatial-transit-C","s-spatial-transit-C"]);
  assert.deepEqual(event.layers.map(l=>[l.gateSide,l.rotation,l.center.x,frames(l.delay + l.effect.accentMs)]),
    [["in",180,500,9],["out",0,0,11]]);
  assert.ok(event.layers.every(l=>l.oneShot && !l.persistent && l.targetId===subject));
  assert.deepEqual(rehydrationLayers(event.layers,{hasPreview:true}),[]);
  assert.equal(build(GATE,{...cue,targets:[geom(source,0,100)]}),null);
});

test("Sfera dopo applicazione effettiva, mai su sola concentrazione o salvezza riuscita. Il guscio segue il bersaglio", () => {
  const panel=buildSpellUnifiedPanelContract({spellId:SPHERE});
  assert.equal(panel.presentation.outcomes.save.onlyIfUnwilling,true);
  const {target,result}=shell();
  const inputs = { ...op,spellId:SPHERE,targetIds:[subject] };
  const args = { targetIds:[subject],targets:[geom(subject,200)] };
  const facts = catalogueFacts(inputs,result);
  const event=build(SPHERE,{ ...args,facts });
  assert.deepEqual(films(event),["s-force-wrap-A","s-force-orb-A"]);
  assert.deepEqual(event.layers.map(l=>[l.attachedTo,l.targetId,frames(l.delay)]),[["target",subject,0],["target",subject,4]]);
  assert.equal(frames(event.layers[1].fadeOutMs),16);
  for (const next of [catalogueFacts(inputs,{...result,duplicate:true}),
    catalogueFacts(inputs,{...result,status:"rejected"}),
    {...facts,applied:[]}, {...facts,outcomes:{[subject]:"passed"}}, {...facts,outcomes:{[subject]:"immune"}}]) {
    assert.equal(build(SPHERE,{...args,facts:next}),null);
  }
  const [entry]=restore([target]);
  const replay=build(SPHERE,{...entry, targets:[geom(subject,630,20,180)]});
  assert.deepEqual(films(replay),["s-force-orb-A"]);
  assert.deepEqual(replay.layers[0].center,pt(630,20));
  assert.equal(replay.layers[0].radius,90);
  assert.equal(replay.layers[0].delay,0);
  assert.deepEqual(films(build(SPHERE,{...args,mode:"end",facts})),[]);
  const concentration=actor(mage,0);
  concentration.metadata[META][ID+"/concentration"]={ cast:{...op,spellId:SPHERE,targets:[subject]} };
  assert.deepEqual(restore([concentration]),[]);
});

test("Disintegrazione richiede la causa confermata e la rimozione manuale della stessa istanza", () => {
  const {target}=shell();
  const mutation=removal(target), entry=ongoing(SPHERE);
  const cue={...op,owner:subject,source,spellId:SPHERE,until:61000};
  const confirm=(m=mutation,c=cue,now=4000)=>brokenBarrier(entry,m,c,now);
  assert.equal(confirm(mutation,null),null);
  assert.equal(confirm(mutation,cue,61001),null);
  assert.equal(confirm(mutation,{...cue,instanceId:"other"}),null);
  assert.equal(confirm(mutation,{...cue,owner:mage}),null);
  for (const invalid of [{status:"rejected"},{duplicate:true},{committed:false},{changes:[]},
    {changes:mutation.changes.map(c=>({...c,after:{}}))},
    {operations:[{type:"effects:tick-round"},...mutation.operations]},
    {operations:[{type:"concentration:break",reference:cast}]},
    {changes:mutation.changes.map(c=>({...c,after:c.before}))}]) {
    assert.equal(confirm({...mutation,...invalid}),null);
  }
  const signal=confirm();
  const event=build(SPHERE,{...signal,mode:"end",targets:[geom(subject,200)]});
  assert.deepEqual(films(event),["s-force-thread-A","s-force-fracture-A"]);
  const [beam,fracture]=event.layers;
  assert.ok(Math.abs(beam.source.x-37.2)<1e-8);
  assert.deepEqual(beam.destination,pt(140));
  assert.equal(beam.barrierBreak,true);
  assert.equal(frames(beam.effect.accentMs),7);
  assert.deepEqual(fracture.center,pt(200));
  assert.equal(fracture.rotation,0);
  assert.equal(frames(fracture.delay+fracture.effect.accentMs),12);
  assert.deepEqual(films(build(SPHERE,{...signal,mode:"end",targets:[geom(subject,0)]})),[]);
  assert.deepEqual(films(build(SPHERE,{...signal,targets:[geom(subject,200)]})),[]);
});

test("Muro di forza pubblico, contatto calcolato sulla geometria realmente rimossa", () => {
  const caster=owner(WALL),root=zone(WALL,300);
  const cue={...op,owner:mage,source,spellId:WALL,until:61000};
  const surface=build(WALL,{zoneId:root.id,preview:barrierPreview(root)});
  assert.equal(wallSurface(surface),true);
  assert.deepEqual(visualAnchors(publicWall(surface,[{...caster,visible:false}])),[]);
  assert.equal(brokenBarrier(ongoing(WALL),removal(caster),cue,5000),null);
  root.position=pt(50,10);
  const mutation=removal(caster,[{id:root.id,before:root,after:null}]);
  const signal=brokenBarrier(ongoing(WALL),mutation,cue,5000);
  const event=build(WALL,{...signal,mode:"end",caster:geom(source,0,-280)});
  assert.deepEqual(films(event),["s-force-thread-C"]);
  assert.deepEqual(event.layers[0].destination,pt(350,-190));
  assert.equal(wallSurface(event),false);
  assert.deepEqual(visualAnchors(event),[source]);
  const cap=build(WALL,{...signal,mode:"end",
    preview:{type:"circle",start:pt(300),end:pt(300,200),radius:200,dpi}});
  assert.deepEqual(cap.layers[0].destination,pt(100));
});

test("La scomparsa della zona aspetta F8 senza doppia uscita dopo una fine esplicita o un annullamento", () => {
  const queue=[],gone=[],entry={zoneId:"root"};
  let live=true;
  const observe=items=>holdMissingWall(entry,items,(f,ms)=>queue.push([f,ms]),()=>live,e=>gone.push(e));
  assert.equal(observe([]),true);
  assert.equal(observe([]),true);
  assert.equal(queue.length,1);
  assert.equal(queue[0][1],barrierCutMs);
  assert.equal(frames(barrierCutMs),8);
  assert.equal(observe([{id:"root"}]),false);
  queue.shift()[0]();
  assert.deepEqual(gone,[]);
  observe([]); live=false;
  queue.shift()[0]();
  assert.deepEqual(gone,[]);
  observe([{id:"root"}]); live=true;
  observe([]);
  queue.shift()[0]();
  assert.deepEqual(gone,[entry]);
});

test("Conferma GM facoltativa, locale alla stanza e consumata una volta. Nessuna regola viene scritta", async () => {
  const prior = new Map(), storage = new Map(), controls = [];
  function replace(key, value) {
    prior.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
    Object.defineProperty(globalThis,key,{value,configurable:true});
  }
  try {
    replace("document",{createElement:()=>({dataset:{},append:(...children)=>controls.push(...children)})});
    replace("localStorage",{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)??null,removeItem:k=>storage.delete(k)});
    const {target}=shell(),enemy=actor(source,-400),items=[target,enemy];
    const record = structuredClone(items);
    let role="PLAYER";
    const api={room:{id:"room"},player:{getId:async()=>"host",getSelection:async()=>[source],getRole:async()=>role},
      scene:{items:{getItems:async ids=>items.filter(t=>!ids || ids.includes(t.id))}}};
    const arm = async () => {
      controls.length=0;
      appendBarrierControls({appendChild:()=>{}},target,()=>true,{api,send:()=>assert.fail("effetto prematuro")});
      assert.equal(controls[0].dataset.spellCue,"barrier-"+SPHERE);
      await controls[0].onclick();
    };
    const close = (mutation=removal(target))=>consumeBarrierBreak(api,ongoing(SPHERE),mutation,()=>true);
    await arm(); assert.equal(storage.size,0);
    role="GM";
    await arm(); assert.equal(storage.size,1);
    await arm(); assert.equal(storage.size,0);
    await arm();
    api.room.id="second-room"; assert.equal(await close(),null);
    api.room.id="room";
    assert.equal(await close({...removal(target),duplicate:true}),null);
    const signal=await close();
    assert.equal(signal.casterId,source);
    assert.deepEqual(signal.targetIds,[subject]);
    assert.equal(signal.partial,false);
    assert.equal(await close(),null);
    await arm();
    assert.equal(await close({...removal(target),operations:[{type:"effects:tick-boundaries"}]}),null);
    assert.equal(await close(),null);
    await arm();
    enemy.visible=false;
    assert.equal(await close(),null);
    delete enemy.visible;
    assert.equal(storage.size,0);
    assert.deepEqual(items,record);
  } finally {
    for(const [key,descriptor] of prior) {
      if (descriptor) Object.defineProperty(globalThis,key,descriptor);
      else delete globalThis[key];
    }
  }
});
