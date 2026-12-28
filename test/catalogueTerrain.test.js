import test from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import { visualAudience } from "../src/visualAudience.js";
import { terrainOptions,terrainRehearsal } from "../src/catalogueTerrainStudio.js";
import { terrain,terrainScores,terrainLayers,terrainSample } from "../src/catalogueTerrain.js";
import { dustPush,terrainClamp,terrainLifecycles,terrainObserver,terrainReminder } from "../src/catalogueTerrainFacts.js";
import { coverTerrainHand } from "../src/catalogueTerrainPlayback.js";
import { compileDirections,directionFor } from "../src/spellDirection.js";
import { buildMatchedVisualEvent,isMatchedSpellVisualSpell,matchedVisualLayerPlan } from "../src/embersMatchedVisualCore.js";
import { embersItemGeometry } from "../src/embersGeometryCore.js";
import { activeMatchedVisualLifecycles,rehydrationLayers,EMBERS_ZONE_VISUAL_KEY } from "../src/embersVisualRehydrationCore.js";
const { devil, gust, radiance, hand } = terrain;
const { effects } = compileDirections(terrainScores);
const zoneKey = ID + "/spellStaticZone", pieceKey = ID + "/spellBoardToken", meta = ID + "/meta";
const caster = { id:"caster",center:{ x:100,y:100 },diameter:100 };
const a = { id:"a",center:{ x:500,y:100 },diameter:100 };
const b = { id:"b",center:{ x:400,y:200 },diameter:100 };
const root = { id:"root",center:{ x:400,y:100 },diameter:100 };
const preview = { type:"circle",start:root.center,end:{x:500,y:100},dpi:100 };
const liveActors = [caster,a,b,root];
function draw(id, facts, more = {}) {
  const score = terrainScores.find(s => s.id === id);
  return terrainLayers({ score,effects,casterId:caster.id,source:caster.center,zoneId:root.id,
    mode:"start",placement:preview.start,targets:[a],dpi:100,facts,...more });
}
const ready = { status:"applied",commandId:"commit" };
const isSpell = id => Object.values(terrain).includes(id);
function piece(instanceId = "hand1", id = "root") {
  return { id,position:root.center,metadata:{ [pieceKey]:{
    kind:"spell-board-token",spellId:hand,casterId:caster.id,instanceId } } };
}
function pill(spellId, parentEffectId, id = "condition") {
  return { id,spellId,parentEffectId,sourceId:caster.id,
    effectId:spellId === hand ? "maximilian-earth-grasp-restrained" : "sickening-radiance-no-invisibility" };
}
const character = (actor,...conditions) => ({ ...actor,position:actor.center,layer:"CHARACTER",
  metadata:{ [meta]:{ conditions:{ instances:conditions } } } });
function zone(spellId, instanceId = "area", dx = 0) {
  return { id:root.id,position:{ x:dx,y:0 },metadata:{
    [zoneKey]:{ role:"root",instanceId,spellId,casterId:caster.id },
    [EMBERS_ZONE_VISUAL_KEY]:{ version:1,preview,zonePosition:{ x:0,y:0 } } } };
}
const cloud = (parentId = root.id) => ({ id:"cloud",metadata:{ [zoneKey]:{ role:"subzone",
  instanceId:"area",spellId:devil,casterId:caster.id,parentId,subzoneType:"dust-cloud",expiresTurnKey:"2:1:caster" } } });
function address(spellId, targetIds = []) {
  return { spellId,casterId:caster.id,zoneId:root.id,lifecycleId:"area",preview,targetIds };
}
const shown = entries => new Map(entries.map(e=>[e.lifecycleId,[e]]));
const film = layer => layer.effectId.split("--")[0];

test("Cinque regie, otto master scelti, tempi dal proprio evento", () => {
  assert.deepEqual(new Set(terrainScores.flatMap(s=>s.phases.map(p=>p.clip))),
    new Set(["s-wind-jet-A","s-wind-devil-A","s-wind-cloud-A","s-wind-puff-A","s-radiant-radium-B","s-radiant-trace-B","s-earth-grasp-A","s-earth-clamp-A"]));
  for (const [id,clip,frames] of [[devil,"s-wind-devil-A",2],[gust,"s-wind-puff-A",8],
      [radiance,"s-radiant-radium-B",1],[hand,"s-earth-grasp-A",2]]) {
    const [layer] = draw(id,terrainSample(id,a.id));
    assert.equal(film(layer),clip);
    assert.equal(layer.delay,frames*1000/30);
    assert.equal(matchedVisualLayerPlan(layer,100).url,"/vfx/"+clip+".webm");
    assert.deepEqual(draw(id,terrainSample(id,a.id),{ mode:"end" }),[]);
  }
});

test("Folata – stesso soffio su TS superato, nessuna spinta su esiti dubbi o modalità diverse", () => {
  const blow = outcome => draw(gust,{ outcomes:{ a:outcome } });
  const [yes] = blow("failed"), [resisted] = blow("passed");
  assert.deepEqual(yes.shiftIds,["a"]);
  assert.equal(yes.attachedTo,"target");
  assert.equal(yes.rotation,0);
  assert.equal(film(resisted),film(yes));
  assert.equal(resisted.shiftIds,undefined);
  assert.equal(yes.slide,undefined);
  for (const outcome of [undefined,"miss","immune"]) assert.deepEqual(blow(outcome),[]);
  assert.deepEqual(draw(gust,{ outcomes:{ a:"failed" } },{ choice:"object" }),[]);
  assert.deepEqual(draw(gust,{ restoring:true,outcomes:{ a:"failed" } }),[]);
});

test("Diavoletto – il centro della zona traslata alimenta due cicli indipendenti", () => {
  const rootItem=zone(devil,"area",200);
  const base=[address(devil,["a","b"])];
  assert.equal(terrainLifecycles(base,[rootItem],zoneKey,isSpell).length,1);
  assert.equal(terrainLifecycles(base,[rootItem,cloud("other")],zoneKey,isSpell).length,1);
  const moved = { ...base[0],preview:{ ...preview,start:{ x:600,y:100 } } };
  const full = terrainLifecycles([moved],[rootItem,cloud()],zoneKey,isSpell);
  assert.equal(full.length,2);
  assert.notEqual(full[0].lifecycleId,full[1].lifecycleId);
  for(const entry of full) {
    const [layer] = draw(entry.spellId,entry.facts,{ placement:entry.preview.start });
    assert.equal(layer.attachedTo,"zone");
    assert.equal(layer.delay,0);
    assert.equal(layer.persistent,true);
    assert.deepEqual(layer.center,{ x:600,y:100 });
    assert.deepEqual(entry.targetIds,[]);
    assert.equal(layer.radius,50);
  }
  const clock = terrainObserver();
  clock.reconcile(full,shown(full),1);
  assert.equal(clock.observe([rootItem],zoneKey,1),true);
  assert.deepEqual(clock.reconcile([moved],shown(full),1),[{ id:full[1].lifecycleId,quiet:false }]);
  assert.deepEqual(draw(devil,{ active:true },{ zoneId:"" }),[]);
  assert.deepEqual(draw(devil,{ cue:"cloud" },{ placement:null }),[]);
});

test("Diavoletto – solo fine turno e TS fallito, mai una seconda colonna", () => {
  const activation = { spellId:devil,casterId:"caster",instanceId:"area",
    triggerId:"dust-devil-save-on-turn-end",targetIds:["a","b"] };
  const notice = { spellId:devil,resolution:{ activation } };
  const plan = { activationId:"turn-3",targetId:"a",outcome:"failed" };
  const event = terrainReminder(notice,plan,ready);
  assert.deepEqual(event,dustPush({ ...activation,activationId:"turn-3",outcomes:{ a:"failed",b:"passed" } }));
  assert.notEqual(event.lifecycleId,"area");
  assert.equal(event.facts.zoneOf,"area");
  assert.deepEqual(event.targetIds,["a"]);
  const layers = draw(devil,event.facts);
  assert.equal(layers.length,1);
  assert.equal(layers[0].portraitOnly,true);
  assert.equal(layers[0].portraitFrames,38);
  assert.equal(layers[0].persistent,false);
  assert.deepEqual(rehydrationLayers(layers,{ hasPreview:true }),[]);
  assert.equal(terrainReminder(notice,{ ...plan,outcome:"passed" },ready),undefined);
  assert.equal(terrainReminder(notice,plan,{ ...ready,duplicate:true }),undefined);
  assert.equal(terrainReminder(notice,plan,{ status:"rejected" }),undefined);
  assert.equal(dustPush({ ...activation,activationId:"turn-3",triggerId:"enter",outcomes:{ a:"failed" } }),undefined);
});

test("Fulgore – un solo alone anche dopo più TS falliti e anche fuori zona", () => {
  const exposed = character(a,pill(radiance,"area","first"),pill(radiance,"area","again"));
  const absent = character(b,pill(radiance,"another"),{ ...pill(radiance,"area"),active:false });
  const scene = [zone(radiance),exposed,absent];
  const base = [address(radiance,["a","b"])];
  const entries = terrainLifecycles(base,scene,zoneKey,isSpell);
  assert.equal(entries.length,2);
  assert.deepEqual(entries[0].targetIds,[]);
  assert.deepEqual(entries[1].targetIds,["a"]);
  assert.equal(draw(radiance,entries[0].facts)[0].layer,"DRAWING");
  const distant = { ...a,center:{ x:1400,y:300 } };
  const [trace] = draw(radiance,entries[1].facts,{ targets:[distant,b],zoneId:"",placement:null });
  assert.equal(film(trace),"s-radiant-trace-B");
  assert.equal(trace.attachedTo,"target");
  assert.deepEqual(trace.center,distant.center);
  assert.deepEqual(rehydrationLayers([trace]),[trace]);
  assert.equal(terrainLifecycles(base,[zone(radiance),absent],zoneKey,isSpell).length,1);
  assert.equal(terrainLifecycles([],scene.slice(1),zoneKey,isSpell).length,0);
  assert.deepEqual(draw(radiance,{ cue:"trace",damaged:["a"] }),[]);
});

test("Stretta – pezzo e trattenuto della stessa istanza, orientamento, fermo e rilascio inverso", () => {
  const subject = character(a,pill(hand,"hand1"));
  const get = (...items) => terrainLifecycles([],items,zoneKey,isSpell);
  assert.equal(get(piece(),character(a)).length,0);
  assert.equal(get(piece("another"),subject).length,0);
  assert.equal(get(piece(),character(a,{ ...pill(hand,"hand1"),sourceId:"other" })).length,0);
  const [live] = get(piece(),subject);
  assert.deepEqual(live.targetIds,["a","root"]);
  const [restored] = draw(hand,live.facts,{ targets:[a,root],placement:null });
  assert.ok(restored.hold && restored.restored && restored.persistent);
  assert.equal(restored.attachedTo,"zone");
  assert.deepEqual(restored.source,root.center);
  assert.deepEqual(restored.destination,a.center);
  assert.equal(restored.outro.reverse,true);
  assert.equal(restored.outro.hold,false);
  assert.equal(restored.outro.duration,1100);
  assert.equal(restored.outro.offsetMs,7*1000/30);
  assert.deepEqual(rehydrationLayers([restored]),[restored]);
  const diagonal = { ...a,center:{ x:500,y:200 } };
  const [cross] = draw(hand,live.facts,{ targets:[diagonal,root] });
  const plan=matchedVisualLayerPlan(cross,100);
  assert.equal(plan.rotation,45);
  assert.ok(Math.abs(plan.scaleX-Math.SQRT2)<1e-8);
  assert.equal(plan.scaleY,1);
  assert.deepEqual(draw(hand,live.facts,{ targets:[{ ...a,center:{ x:1000,y:100 } },root] }),[]);
  assert.deepEqual(draw(hand,live.facts,{ targets:[a],zoneId:"" }),[]);
  assert.deepEqual(draw(hand,{ cue:"grasp",outcomes:{ a:"failed" } }),[]);
});

test("Stretta – attivazione, trasferimento, uscita, Undo e nuova scena hanno tempi diversi", () => {
  const clock=terrainObserver(), first=[piece(),character(a,pill(hand,"hand1"))];
  const get = items=>terrainLifecycles([],items,zoneKey,isSpell);
  const old = get(first);
  clock.reconcile([],new Map(),1);
  assert.equal(clock.observe(first,zoneKey,1),true);
  clock.reconcile(old,new Map(),1);
  assert.equal(old[0].facts.restoring,false);
  assert.equal(draw(hand,old[0].facts)[0].restored,undefined);
  assert.equal(clock.observe(first,zoneKey,1),false);
  const current=get(first);
  clock.reconcile(current,shown(old),1);
  assert.equal(current[0].facts.restoring,true);
  const second=[piece(),character(a),character(b,pill(hand,"hand1","next"))];
  const moved=get(second);
  assert.equal(clock.observe(second,zoneKey,1),true);
  assert.deepEqual(clock.reconcile(moved,shown(old),1),[{ id:old[0].lifecycleId,quiet:false }]);
  assert.equal(moved[0].facts.restoring,false);
  assert.equal(moved[0].facts.afterRelease,true);
  assert.deepEqual(moved[0].targetIds,["b","root"]);
  clock.observe(first,zoneKey,1,true);
  const undone=get(first);
  assert.deepEqual(clock.reconcile(undone,shown(moved),1),[{ id:moved[0].lifecycleId,quiet:true }]);
  assert.equal(undone[0].facts.restoring,true);
  clock.observe(second,zoneKey,2);
  const loaded=get(second);
  clock.reconcile(loaded,new Map(),2);
  assert.equal(loaded[0].facts.restoring,true);
  clock.observe([piece()],zoneKey,2);
  assert.deepEqual(clock.reconcile([],shown(loaded),2),[{ id:loaded[0].lifecycleId,quiet:false }]);
});

test("Trascinamento manuale – la vecchia posa cessa senza inventare una seconda presa", () => {
  const clock=terrainObserver();
  const subject=character(a,pill(hand,"hand1"));
  const scene=[piece(),subject];
  const initial=live(scene);
  clock.reconcile(initial,new Map(),1,scene);
  const nextRoot={ ...piece(),position:{ x:900,y:100 } };
  const moved=[nextRoot,subject];
  assert.equal(clock.observe(moved,zoneKey,1),true);
  const rows=live(moved);
  assert.deepEqual(clock.reconcile(rows,shown(initial),1,moved),[
    { id:initial[0].lifecycleId,quiet:true,refresh:true }]);
  assert.equal(rows[0].facts.restoring,true);
  assert.deepEqual(draw(hand,rows[0].facts,{ targets:[a,{ ...root,center:nextRoot.position }] }),[]);
  assert.equal(clock.observe(moved,zoneKey,1),false);
  assert.equal(clock.observe(scene,zoneKey,1),true);
  const returned=live(scene);
  clock.reconcile(returned,new Map(),1,scene);
  assert.equal(returned[0].facts.restoring,true);
  assert.equal(draw(hand,returned[0].facts,{ targets:[a,root] })[0].restored,true);
  clock.observe([piece()],zoneKey,1);
  assert.deepEqual(clock.reconcile([],new Map(),1,[piece()]),[
    { id:initial[0].lifecycleId,quiet:false }]);
});

test("Stritola – entrambi gli esiti di un nuovo TS, solo sul trattenuto attuale", async () => {
  const api = (...items) => ({ scene:{ items:{ getItems:async filter=>items.filter(filter) } } });
  const subject = character(a,pill(hand,"hand1"));
  const payload = { spellId:hand,action:{ id:"maximilian-earth-grasp-crush" },instanceId:"hand1",casterId:"caster" };
  const call = { payload,mutation:ready,targetId:"a",outcome:"failed" };
  for (const outcome of ["passed","failed"]) {
    const event=await terrainClamp(api(subject,piece()),{ ...call,outcome });
    assert.equal(event.persistent,false);
    assert.deepEqual(event.targetIds,["a","root"]);
    const [clamp]=draw(hand,event.facts,{targets:[a,root]});
    assert.equal(film(clamp),"s-earth-clamp-A");
    assert.equal(clamp.oneShot,true);
    assert.equal(clamp.terrainHand,true);
    assert.deepEqual(clamp.struck,["a"]);
    assert.equal(clamp.effect.accentMs,8*1000/30);
  }
  for(const rows of [[piece(),character(a)],[subject],[piece("other"),subject]])
    assert.equal(await terrainClamp(api(...rows),call),undefined);
  for(const extra of [{ outcome:"immune" },{ mutation:{ ...ready,duplicate:true } },{ mutation:{ status:"rejected" } }])
    assert.equal(await terrainClamp(api(piece(),subject),{ ...call,...extra }),undefined);
});

test("Owlbear – Stritola sospende solo il video locale, anche con due azioni ravvicinate", () => {
  const item = { id:"video",visible:true };
  const api = { updateItems:async (ids,edit)=>{ assert.deepEqual(ids,["video"]); edit([item]); } };
  const active=new Map([["held",[{ itemId:item.id,attachmentId:"root",targetId:"a",
    outro:{ event:{ lifecycleId:"held" },layer:{ terrainHand:true,hold:true } } }]]]);
  const hide = id=>coverTerrainHand(api,active,{ zoneId:"root" },{ targetId:id,terrainHand:true },()=>true);
  assert.equal(hide("b"),undefined);
  const end=hide("a"), another=hide("a");
  assert.equal(item.visible,false);
  end();end();
  assert.equal(item.visible,false);
  another();
  assert.equal(item.visible,true);
  const finish=hide("a");
  active.clear();finish();
  assert.equal(item.visible,false);
});

function live(items) {
  return activeMatchedVisualLifecycles(items,{ zoneMetaKey:zoneKey,isSpellVisual:isSpell });
}
function sceneEvent(entry) {
  return buildMatchedVisualEvent({ ...entry,caster,sceneDpi:100,targets:liveActors.filter(t=>entry.targetIds.includes(t.id)),
    eventId:"rehydrate:"+entry.lifecycleId });
}

test("Cicli dal VTT – la radice spostata, la nube e l’alone hanno ancore, pubblico e scadenze distinti", () => {
  const dust = [character(caster),zone(devil,"area",200),cloud()];
  const rows = live(dust);
  assert.equal(rows.length,2);
  for (const [i,row] of rows.entries()) {
    assert.equal(directionFor(row.spellId).terrain,true);
    const event=sceneEvent(row);
    const layers=rehydrationLayers(event.layers,{ hasPreview:!!row.preview });
    assert.equal(layers.length,1);
    const [layer]=layers;
    assert.equal(film(layer),i ? "s-wind-cloud-A" : "s-wind-devil-A");
    assert.deepEqual(layer.center,{ x:600,y:100 });
    assert.equal(layer.delay,0);
    assert.deepEqual(rehydrationLayers(event.layers,{ hasPreview:true,shown:layers }),[]);
  }
  const sources=[character(caster),zone(radiance),character(a,pill(radiance,"area")),character(b,pill(radiance,"area"))];
  const set=live(sources);
  assert.equal(set.length,3);
  const items=sources.map(t=>t.id===b.id?{ ...t,visible:false }:t);
  const views=set.map(row=>visualAudience(directionFor(row.spellId),sceneEvent(row),items));
  assert.deepEqual(views[0].remote.targetIds,[]);
  assert.deepEqual(views[1].remote.targetIds,["a"]);
  assert.equal(views[2].remote,null);
  assert.equal(live(sources.slice(0,2)).length,1);
  assert.equal(live(sources.filter(t=>t.id!==root.id)).length,0);
});

test("Cicli dal VTT – la mano si ricostruisce solo per una presa attiva e non ripete la chiusura", () => {
  const scene=[character(caster),piece(),character(a,pill(hand,"hand1"))];
  const [held]=live(scene);
  const event=sceneEvent(held);
  assert.equal(event.spellId,hand);
  assert.equal(event.zoneId,"root");
  assert.deepEqual(event.targetIds,["a","root"]);
  const [pose]=rehydrationLayers(event.layers,{ hasPreview:false });
  assert.equal(pose.hold,true);
  assert.equal(pose.restored,true);
  assert.equal(pose.outro.reverse,true);
  assert.equal(pose.effect.variants[0].distance,176);
  assert.deepEqual(pose.source,root.center);
  assert.equal(visualAudience(directionFor(hand),event,scene.map(t=>t.id==="root"?{ ...t,visible:false }:t)).remote,null);
  assert.equal(live(scene.slice(0,2)).length,0);
});

test("Lancio con pedina – chiusura solo alla prima presa adiacente, nessun asse sulla stessa casella", () => {
  // Coordinate del provino di stanza. I dati della concentrazione appartengono
  // al lanciatore, la presa al bersaglio e la posizione alla pedina autonoma.
  const mage=character({ id:caster.id,center:{ x:375,y:525 } });
  mage.metadata[meta][ID+"/spells"]=[{ spellId:hand,casterId:caster.id,instanceId:"hand1",
    turns:10,conc:true,castContext:{ boardToken:true,slotLevel:2 } }];
  const ogre=character({ id:"ogre",center:{ x:1275,y:525 } },
    { ...pill(hand,"hand1"),condition:"Trattenuto",active:true,targetId:"ogre" });
  const list=items=>activeMatchedVisualLifecycles(items,{ zoneMetaKey:zoneKey,isSpellVisual:isMatchedSpellVisualSpell });
  for (const x of [1275,1125]) {
    const board={ ...piece(),position:{ x,y:525 } };
    const scene=[mage,ogre,board];
    const observe=terrainObserver();
    observe.reconcile([],new Map(),1,[mage]);
    assert.equal(observe.observe(scene,zoneKey,1),true);
    for (const epoch of [1,2]) {
      const entries=list(scene);
      assert.equal(entries.length,1);
      observe.reconcile(entries,new Map(),epoch,scene);
      const [entry]=entries;
      assert.equal(entry.facts.restoring,epoch===2);
      const [source,...targets]=scene.map(item=>embersItemGeometry(item,null,150));
      const event=buildMatchedVisualEvent({ ...entry,caster:source,sceneDpi:150,targets,
        eventId:"rehydrate:"+entry.lifecycleId+":"+epoch });
      if (x===1275) {
        assert.equal(event,null);
        continue;
      }
      const [layer]=rehydrationLayers(event.layers);
      assert.deepEqual(layer.source,board.position);
      assert.deepEqual(layer.destination,ogre.position);
      assert.equal(layer.delay,epoch===1 ? 2*1000/30 : 0);
      assert.equal(!!layer.restored,epoch===2);
      assert.equal(layer.hold,true);
    }
  }
});

test("Studio – le scelte sintetiche usano le otto clip approvate", () => {
  const seen=new Set();
  for (const id of Object.values(terrain)) for(const { value } of terrainOptions(id)) {
    const event=terrainRehearsal({ id,actors:liveActors,selected:["a"],dpi:100,option:value });
    assert.ok(event.layers.length);
    for(const layer of event.layers) seen.add(film(layer));
  }
  assert.equal(seen.size,8);
});
